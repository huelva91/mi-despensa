"""Lógica de negocio compartida entre la API REST y la Skill nativa de Alexa."""

from datetime import datetime, timezone
from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.catalog import classify_item, normalize_text
from app.item_parser import parse_shopping_utterance
from app.models import ListMember, ShoppingItem, ShoppingList, User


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


async def get_user_lists_with_counts(
    db: AsyncSession, user_id: str
) -> List[Tuple[ShoppingList, int]]:
    pending_subq = (
        select(
            ShoppingItem.list_id,
            func.count(ShoppingItem.id).label("cnt"),
        )
        .where(ShoppingItem.is_purchased.is_(False))
        .group_by(ShoppingItem.list_id)
        .subquery()
    )

    stmt = (
        select(ShoppingList, func.coalesce(pending_subq.c.cnt, 0))
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .outerjoin(pending_subq, pending_subq.c.list_id == ShoppingList.id)
        .where(ListMember.user_id == user_id)
        .order_by(ShoppingList.is_default.desc(), ShoppingList.created_at.asc())
    )
    result = await db.execute(stmt)
    return [(row[0], int(row[1])) for row in result.all()]


async def get_user_list_by_id(
    db: AsyncSession, user_id: str, list_id: str
) -> Optional[ShoppingList]:
    stmt = (
        select(ShoppingList)
        .join(ListMember, ListMember.list_id == ShoppingList.id)
        .where(ListMember.user_id == user_id, ShoppingList.id == list_id)
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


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


async def upsert_single_item(
    db: AsyncSession,
    shopping_list: ShoppingList,
    user_id: str,
    name: str,
    specification: str = "",
    category: Optional[str] = None,
    icon: Optional[str] = None,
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
    now = datetime.now(timezone.utc)

    if existing:
        existing.name = clean_name
        if clean_spec or existing.is_purchased:
            existing.specification = clean_spec
        if category:
            existing.category = category
        if icon:
            existing.icon = icon
        existing.is_purchased = False
        existing.updated_at = now
        await db.flush()
        return existing

    item = ShoppingItem(
        list_id=shopping_list.id,
        name=clean_name,
        normalized_name=norm,
        specification=clean_spec,
        category=category or auto_cat,
        icon=icon or auto_icon,
        is_purchased=False,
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
    return items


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
        matched.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(matched)
    return matched
