"""Lógica de negocio compartida entre API REST, WebSockets, Recetas, Favoritos y Alexa."""

from datetime import datetime, timezone
import re
from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.catalog import classify_item, normalize_text
from app.item_parser import parse_shopping_utterance
from app.models import (
    ItemStat,
    ListMember,
    RecipeIngredient,
    RecipePack,
    ShoppingItem,
    ShoppingList,
    User,
)
from app.realtime import realtime_manager

_TARGET_LIST_SUFFIX_RE = re.compile(
    r"^(?P<items>.+?)\s+(?:(?:a|en)\s+(?:(?:la|mi)\s+lista(?:\s+de)?\s+)?(?P<es_list>[\wáéíóúüñÁÉÍÓÚÜÑ ]{2,40})|(?:to|on|in)\s+(?:the\s+|my\s+)?(?:list\s+)?(?P<en_list>[\wáéíóúüñÁÉÍÓÚÜÑ ]{2,40}?)(?:\s+list)?)$",
    re.IGNORECASE,
)


async def get_list_member_user_ids(db: AsyncSession, list_id: str) -> List[str]:
    stmt = select(ListMember.user_id).where(ListMember.list_id == list_id)
    return list((await db.execute(stmt)).scalars().all())


async def notify_list_change(
    db: AsyncSession, list_id: str, event_type: str = "list_updated"
) -> None:
    user_ids = await get_list_member_user_ids(db, list_id)
    if user_ids:
        await realtime_manager.notify_users(user_ids, event_type, list_id=list_id)


async def ensure_user_default_list(db: AsyncSession, user: User) -> ShoppingList:
    """Devuelve la lista por defecto del usuario o crea 'Compra' si no tiene ninguna."""
    stmt = (
        select(ShoppingList)
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .where(ListMember.user_id == user.id)
        .order_by(ShoppingList.is_default.desc(), ShoppingList.created_at.asc())
    )
    result = await db.execute(stmt)
    existing = result.scalars().first()
    if existing:
        return existing

    new_list = ShoppingList(
        name="Compra",
        icon="🛒",
        color="#10b981",
        owner_id=user.id,
        is_default=True,
    )
    db.add(new_list)
    await db.flush()

    db.add(ListMember(list_id=new_list.id, user_id=user.id, role="owner"))
    await db.commit()
    await db.refresh(new_list)
    return new_list


async def ensure_starter_recipes(db: AsyncSession, user_id: str) -> None:
    """Crea 2 packs de ejemplo útiles la primera vez si el usuario aún no tiene recetas."""
    existing_count = (
        await db.execute(
            select(func.count(RecipePack.id)).where(RecipePack.user_id == user_id)
        )
    ).scalar_one()
    if existing_count > 0:
        return

    starters = [
        (
            "Tortilla de patatas",
            "🍳",
            [("Patatas", "1 kilo"), ("Huevos", "1 docena"), ("Cebolla", "2"), ("Aceite de oliva", "")],
        ),
        (
            "Básicos de la semana",
            "🧺",
            [("Leche", "2 litros"), ("Pan", "1 barra"), ("Huevos", "1 docena"), ("Tomates", "1 kilo"), ("Plátanos", "")],
        ),
    ]
    for title, icon, ingredients in starters:
        pack = RecipePack(
            user_id=user_id,
            name=title,
            normalized_name=normalize_text(title),
            icon=icon,
        )
        db.add(pack)
        await db.flush()
        for ing_name, ing_spec in ingredients:
            cat, ing_icon = classify_item(ing_name)
            db.add(
                RecipeIngredient(
                    recipe_id=pack.id,
                    name=ing_name,
                    specification=ing_spec,
                    category=cat,
                    icon=ing_icon,
                )
            )
    await db.commit()


async def get_user_lists_with_counts(
    db: AsyncSession, user_id: str
) -> List[Tuple[ShoppingList, int, int, str]]:
    pending_subq = (
        select(
            ShoppingItem.list_id,
            func.count(ShoppingItem.id).label("pending_cnt"),
        )
        .where(ShoppingItem.is_purchased.is_(False))
        .group_by(ShoppingItem.list_id)
        .subquery()
    )

    member_subq = (
        select(
            ListMember.list_id,
            func.count(ListMember.id).label("member_cnt"),
        )
        .group_by(ListMember.list_id)
        .subquery()
    )

    stmt = (
        select(
            ShoppingList,
            func.coalesce(pending_subq.c.pending_cnt, 0),
            func.coalesce(member_subq.c.member_cnt, 1),
            ListMember.role,
        )
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .outerjoin(pending_subq, pending_subq.c.list_id == ShoppingList.id)
        .outerjoin(member_subq, member_subq.c.list_id == ShoppingList.id)
        .where(ListMember.user_id == user_id)
        .order_by(ShoppingList.is_default.desc(), ShoppingList.created_at.asc())
    )
    result = await db.execute(stmt)
    return [(row[0], int(row[1]), int(row[2]), str(row[3])) for row in result.all()]


async def get_user_list_membership(
    db: AsyncSession, user_id: str, list_id: str
) -> Optional[Tuple[ShoppingList, ListMember]]:
    stmt = (
        select(ShoppingList, ListMember)
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .where(ListMember.user_id == user_id, ShoppingList.id == list_id)
    )
    row = (await db.execute(stmt)).first()
    return (row[0], row[1]) if row else None


async def get_user_list_by_id(
    db: AsyncSession, user_id: str, list_id: str
) -> Optional[ShoppingList]:
    pair = await get_user_list_membership(db, user_id, list_id)
    return pair[0] if pair else None


async def get_user_list_by_name_or_default(
    db: AsyncSession, user: User, list_name: str = ""
) -> ShoppingList:
    if list_name and list_name.strip():
        target = normalize_text(list_name)
        stmt = (
            select(ShoppingList)
            .join(ListMember, ListMember.list_id == ShoppingList.id)
            .where(ListMember.user_id == user.id)
        )
        lists = (await db.execute(stmt)).scalars().all()
        for lst in lists:
            if normalize_text(lst.name) == target:
                return lst
    return await ensure_user_default_list(db, user)


async def extract_target_list_from_utterance(
    db: AsyncSession, user: User, raw_text: str, explicit_list_name: str = ""
) -> Tuple[ShoppingList, str]:
    """Detecta si una frase dictada termina en 'a <nombre_lista>' (ej. 'ibuprofeno a farmacia').

    Solo extrae el sufijo si coincide con una lista real del usuario, para no romper
    productos como 'pollo a la plancha' o 'tomates en rama'.
    """
    if explicit_list_name.strip():
        lst = await get_user_list_by_name_or_default(db, user, explicit_list_name)
        return lst, raw_text

    stmt = (
        select(ShoppingList)
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .where(ListMember.user_id == user.id)
    )
    user_lists = list((await db.execute(stmt)).scalars().all())
    by_norm = {normalize_text(lst.name): lst for lst in user_lists}

    m = _TARGET_LIST_SUFFIX_RE.match(raw_text.strip())
    if m:
        raw_list = (m.group("es_list") or m.group("en_list") or "").strip()
        candidate = normalize_text(raw_list)
        if candidate in by_norm:
            return by_norm[candidate], m.group("items").strip()

    default_list = await ensure_user_default_list(db, user)
    return default_list, raw_text


async def _record_item_stat(
    db: AsyncSession,
    user_id: str,
    name: str,
    normalized_name: str,
    specification: str,
    category: str,
    icon: str,
) -> None:
    stmt = select(ItemStat).where(
        ItemStat.user_id == user_id,
        ItemStat.normalized_name == normalized_name,
    )
    stat = (await db.execute(stmt)).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if stat:
        stat.times_added += 1
        stat.name = name
        if specification:
            stat.specification = specification
        stat.category = category
        stat.icon = icon
        stat.last_added_at = now
    else:
        db.add(
            ItemStat(
                user_id=user_id,
                normalized_name=normalized_name,
                name=name,
                specification=specification,
                category=category,
                icon=icon,
                times_added=1,
                last_added_at=now,
            )
        )


async def upsert_single_item(
    db: AsyncSession,
    shopping_list: ShoppingList,
    user_id: str,
    name: str,
    specification: str = "",
    category: Optional[str] = None,
    icon: Optional[str] = None,
    image_url: Optional[str] = None,
    is_urgent: bool = False,
) -> ShoppingItem:
    """Añade un producto o lo reactiva si ya existía en la lista (evita duplicados)."""
    clean_name = name.strip()
    clean_spec = specification.strip()
    norm = normalize_text(clean_name)

    stmt = select(ShoppingItem).where(
        ShoppingItem.list_id == shopping_list.id,
        ShoppingItem.normalized_name == norm,
    )
    existing = (await db.execute(stmt)).scalar_one_or_none()

    auto_cat, auto_icon = classify_item(clean_name)
    final_cat = category or auto_cat
    final_icon = icon or auto_icon
    now = datetime.now(timezone.utc)

    await _record_item_stat(
        db=db,
        user_id=user_id,
        name=clean_name,
        normalized_name=norm,
        specification=clean_spec,
        category=final_cat,
        icon=final_icon,
    )

    if existing:
        existing.name = clean_name
        if clean_spec or existing.is_purchased:
            existing.specification = clean_spec
        if category:
            existing.category = category
        if icon:
            existing.icon = icon
        if image_url:
            existing.image_url = image_url
        if is_urgent:
            existing.is_urgent = True
        existing.is_purchased = False
        existing.updated_at = now
        await db.flush()
        return existing

    item = ShoppingItem(
        list_id=shopping_list.id,
        name=clean_name,
        normalized_name=norm,
        specification=clean_spec,
        category=final_cat,
        icon=final_icon,
        image_url=image_url,
        is_purchased=False,
        is_urgent=is_urgent,
        added_by_id=user_id,
        created_at=now,
        updated_at=now,
    )
    db.add(item)
    await db.flush()
    return item


async def add_items_from_natural_text(
    db: AsyncSession,
    shopping_list: ShoppingList,
    user_id: str,
    raw_text: str,
) -> List[ShoppingItem]:
    parsed = parse_shopping_utterance(raw_text)
    if not parsed:
        return []

    items: List[ShoppingItem] = []
    for entry in parsed:
        item = await upsert_single_item(
            db=db,
            shopping_list=shopping_list,
            user_id=user_id,
            name=entry.name,
            specification=entry.specification,
        )
        items.append(item)
    await db.commit()
    for item in items:
        await db.refresh(item)
    await notify_list_change(db, shopping_list.id, "items_changed")
    return items


async def apply_recipe_to_list(
    db: AsyncSession,
    recipe: RecipePack,
    shopping_list: ShoppingList,
    user_id: str,
) -> List[ShoppingItem]:
    added: List[ShoppingItem] = []
    for ing in recipe.ingredients:
        item = await upsert_single_item(
            db=db,
            shopping_list=shopping_list,
            user_id=user_id,
            name=ing.name,
            specification=ing.specification,
            category=ing.category,
            icon=ing.icon,
        )
        added.append(item)
    await db.commit()
    for item in added:
        await db.refresh(item)
    await notify_list_change(db, shopping_list.id, "items_changed")
    return added


async def find_user_recipe_by_voice(
    db: AsyncSession, user_id: str, raw_query: str
) -> Optional[RecipePack]:
    target = normalize_text(raw_query)
    if not target:
        return None
    await ensure_starter_recipes(db, user_id)
    stmt = (
        select(RecipePack)
        .options(selectinload(RecipePack.ingredients))
        .where(RecipePack.user_id == user_id)
    )
    recipes = list((await db.execute(stmt)).scalars().all())
    for r in recipes:
        if r.normalized_name == target:
            return r
    for r in recipes:
        if target in r.normalized_name or r.normalized_name in target:
            return r
    return None


async def mark_item_purchased_by_voice(
    db: AsyncSession,
    shopping_list: ShoppingList,
    raw_query: str,
) -> Optional[ShoppingItem]:
    """Busca un producto pendiente por nombre normalizado y lo marca como comprado."""
    target = normalize_text(raw_query)
    if not target:
        return None

    stmt = select(ShoppingItem).where(
        ShoppingItem.list_id == shopping_list.id,
        ShoppingItem.is_purchased.is_(False),
    )
    pending = (await db.execute(stmt)).scalars().all()

    matched: Optional[ShoppingItem] = None
    for item in pending:
        if item.normalized_name == target:
            matched = item
            break
    if matched is None:
        for item in pending:
            if target in item.normalized_name or item.normalized_name in target:
                matched = item
                break

    if matched:
        matched.is_purchased = True
        matched.is_urgent = False
        matched.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(matched)
        await notify_list_change(db, shopping_list.id, "items_changed")
    return matched
