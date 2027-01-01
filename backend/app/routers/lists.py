"""Endpoints REST para gestionar listas de la compra, productos y listas compartidas."""

from datetime import datetime, timedelta, timezone
import secrets
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.catalog import CATEGORY_ORDER, classify_item, normalize_text
from app.database import get_db
from app.models import ItemStat, ListInvite, ListMember, ShoppingItem, ShoppingList, User
from app.realtime import realtime_manager
from app.schemas import (
    FavoriteItemOut,
    ItemImageUploadRequest,
    JoinListRequest,
    ListInviteOut,
    ListMemberOut,
    ListShareInfoOut,
    ShoppingItemCreate,
    ShoppingItemOut,
    ShoppingItemUpdate,
    ShoppingListCreate,
    ShoppingListOut,
    ShoppingListUpdate,
    SmartAddRequest,
    SmartAddResponse,
)
from app.security import get_current_user
from app.services import (
    add_items_from_natural_text,
    ensure_user_default_list,
    get_list_member_user_ids,
    get_user_list_by_id,
    get_user_list_membership,
    get_user_lists_with_counts,
    notify_list_change,
    upsert_single_item,
)
from app.uploads import delete_uploaded_image, save_base64_image

router = APIRouter(prefix="/api/lists", tags=["lists"])

_INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _generate_invite_code() -> str:
    part1 = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(4))
    part2 = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(4))
    return f"{part1}-{part2}"


def _category_rank(category: str) -> int:
    try:
        return CATEGORY_ORDER.index(category)
    except ValueError:
        return len(CATEGORY_ORDER)


@router.get("/favorites", response_model=List[FavoriteItemOut])
async def get_favorite_items(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[FavoriteItemOut]:
    """Devuelve los productos más frecuentes del usuario ('Lo de siempre')."""
    stmt = (
        select(ItemStat)
        .where(ItemStat.user_id == current_user.id)
        .order_by(ItemStat.times_added.desc(), ItemStat.last_added_at.desc())
        .limit(16)
    )
    rows = list((await db.execute(stmt)).scalars().all())
    return [
        FavoriteItemOut(
            name=r.name,
            specification=r.specification,
            category=r.category,
            icon=r.icon,
            times_added=r.times_added,
        )
        for r in rows
    ]


@router.get("", response_model=List[ShoppingListOut])
async def list_shopping_lists(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ShoppingListOut]:
    await ensure_user_default_list(db, current_user)
    rows = await get_user_lists_with_counts(db, current_user.id)
    return [
        ShoppingListOut(
            id=lst.id,
            name=lst.name,
            icon=lst.icon,
            color=lst.color,
            is_default=lst.is_default,
            pending_count=pending_cnt,
            member_count=member_cnt,
            role=role,
            created_at=lst.created_at,
        )
        for lst, pending_cnt, member_cnt, role in rows
    ]


@router.post("", response_model=ShoppingListOut, status_code=status.HTTP_201_CREATED)
async def create_shopping_list(
    body: ShoppingListCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingListOut:
    new_list = ShoppingList(
        name=body.name.strip(),
        icon=body.icon.strip() or "🛒",
        color=body.color.strip() or "#10b981",
        owner_id=current_user.id,
        is_default=False,
    )
    db.add(new_list)
    await db.flush()
    db.add(ListMember(list_id=new_list.id, user_id=current_user.id, role="owner"))
    await db.commit()
    await db.refresh(new_list)
    await realtime_manager.notify_users([current_user.id], "lists_changed", new_list.id)

    return ShoppingListOut(
        id=new_list.id,
        name=new_list.name,
        icon=new_list.icon,
        color=new_list.color,
        is_default=new_list.is_default,
        pending_count=0,
        member_count=1,
        role="owner",
        created_at=new_list.created_at,
    )


@router.post("/join", response_model=ShoppingListOut)
async def join_shared_list(
    body: JoinListRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingListOut:
    """Se une a una lista compartida mediante un código de invitación."""
    raw = body.code.strip().upper().replace(" ", "")
    candidates = {raw}
    if len(raw) == 8 and "-" not in raw:
        candidates.add(f"{raw[:4]}-{raw[4:]}")

    invite = (
        await db.execute(select(ListInvite).where(ListInvite.code.in_(candidates)))
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if not invite:
        raise HTTPException(status_code=404, detail="Código de invitación no válido.")

    expires_at = invite.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now:
        raise HTTPException(status_code=410, detail="El código de invitación ha caducado.")

    existing_member = (
        await db.execute(
            select(ListMember).where(
                ListMember.list_id == invite.list_id,
                ListMember.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()

    if not existing_member:
        db.add(ListMember(list_id=invite.list_id, user_id=current_user.id, role="editor"))
        await db.commit()

    await notify_list_change(db, invite.list_id, "lists_changed")

    rows = await get_user_lists_with_counts(db, current_user.id)
    for lst, pending_cnt, member_cnt, role in rows:
        if lst.id == invite.list_id:
            return ShoppingListOut(
                id=lst.id,
                name=lst.name,
                icon=lst.icon,
                color=lst.color,
                is_default=lst.is_default,
                pending_count=pending_cnt,
                member_count=member_cnt,
                role=role,
                created_at=lst.created_at,
            )
    raise HTTPException(status_code=404, detail="Lista no encontrada.")


@router.get("/{list_id}/share", response_model=ListShareInfoOut)
async def get_list_share_info(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ListShareInfoOut:
    pair = await get_user_list_membership(db, current_user.id, list_id)
    if not pair:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")
    lst, my_membership = pair

    stmt = (
        select(ListMember, User)
        .join(User, User.id == ListMember.user_id)
        .where(ListMember.list_id == lst.id)
        .order_by(ListMember.joined_at.asc())
    )
    members_rows = (await db.execute(stmt)).all()
    members = [
        ListMemberOut(
            user_id=user.id,
            username=user.username,
            display_name=user.display_name or user.username,
            avatar_url=user.avatar_url,
            role=membership.role,
        )
        for membership, user in members_rows
    ]

    now = datetime.now(timezone.utc)
    invite = (
        await db.execute(
            select(ListInvite)
            .where(ListInvite.list_id == lst.id)
            .order_by(ListInvite.created_at.desc())
        )
    ).scalars().first()

    active_invite = None
    if invite:
        exp = invite.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp > now:
            active_invite = ListInviteOut(code=invite.code, expires_at=exp)

    return ListShareInfoOut(
        list_id=lst.id,
        list_name=lst.name,
        my_role=my_membership.role,
        members=members,
        active_invite=active_invite,
    )


@router.post("/{list_id}/invite", response_model=ListInviteOut, status_code=status.HTTP_201_CREATED)
async def create_list_invite(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ListInviteOut:
    pair = await get_user_list_membership(db, current_user.id, list_id)
    if not pair:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")
    lst, _ = pair

    # Limpiar invitaciones anteriores de esta lista para mantener un código activo limpio
    await db.execute(delete(ListInvite).where(ListInvite.list_id == lst.id))

    code = _generate_invite_code()
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    invite = ListInvite(
        code=code,
        list_id=lst.id,
        created_by_id=current_user.id,
        expires_at=expires_at,
    )
    db.add(invite)
    await db.commit()
    return ListInviteOut(code=code, expires_at=expires_at)


@router.delete("/{list_id}/members/{member_user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_list_member(
    list_id: str,
    member_user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    pair = await get_user_list_membership(db, current_user.id, list_id)
    if not pair:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")
    lst, my_membership = pair

    if member_user_id != current_user.id and my_membership.role != "owner":
        raise HTTPException(
            status_code=403,
            detail="Solo el propietario puede expulsar a otros miembros.",
        )
    if member_user_id == lst.owner_id:
        raise HTTPException(
            status_code=400,
            detail="El propietario no puede salir de su propia lista; elimínala si ya no la necesitas.",
        )

    affected_users = await get_list_member_user_ids(db, lst.id)
    await db.execute(
        delete(ListMember).where(
            ListMember.list_id == lst.id,
            ListMember.user_id == member_user_id,
        )
    )
    await db.commit()
    await realtime_manager.notify_users(affected_users, "lists_changed", lst.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{list_id}", response_model=ShoppingListOut)
async def update_shopping_list(
    list_id: str,
    body: ShoppingListUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingListOut:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    if body.name is not None:
        lst.name = body.name.strip()
    if body.icon is not None:
        lst.icon = body.icon.strip() or lst.icon
    if body.color is not None:
        lst.color = body.color.strip() or lst.color
    if body.is_default:
        await db.execute(
            update(ShoppingList)
            .where(ShoppingList.owner_id == current_user.id)
            .values(is_default=False)
        )
        lst.is_default = True

    await db.commit()
    await db.refresh(lst)
    await notify_list_change(db, lst.id, "lists_changed")

    rows = await get_user_lists_with_counts(db, current_user.id)
    for l, pending_cnt, member_cnt, role in rows:
        if l.id == lst.id:
            return ShoppingListOut(
                id=l.id,
                name=l.name,
                icon=l.icon,
                color=l.color,
                is_default=l.is_default,
                pending_count=pending_cnt,
                member_count=member_cnt,
                role=role,
                created_at=l.created_at,
            )
    raise HTTPException(status_code=404, detail="Lista no encontrada.")


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shopping_list(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    pair = await get_user_list_membership(db, current_user.id, list_id)
    if not pair:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")
    lst, membership = pair

    affected_users = await get_list_member_user_ids(db, lst.id)
    if membership.role != "owner":
        # Si es miembro invitado, al pulsar eliminar simplemente abandona la lista compartida
        await db.delete(membership)
        await db.commit()
        await realtime_manager.notify_users(affected_users, "lists_changed", lst.id)
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    await db.delete(lst)
    await db.commit()
    await realtime_manager.notify_users(affected_users, "lists_changed", lst.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{list_id}/items", response_model=List[ShoppingItemOut])
async def get_list_items(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ShoppingItemOut]:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    stmt = select(ShoppingItem).where(ShoppingItem.list_id == lst.id)
    items = list((await db.execute(stmt)).scalars().all())
    items.sort(
        key=lambda it: (
            it.is_purchased,
            not it.is_urgent,
            _category_rank(it.category),
            it.normalized_name,
        )
    )
    return [ShoppingItemOut.model_validate(it) for it in items]


@router.post("/{list_id}/items", response_model=ShoppingItemOut, status_code=status.HTTP_201_CREATED)
async def add_single_item(
    list_id: str,
    body: ShoppingItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingItemOut:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    item = await upsert_single_item(
        db=db,
        shopping_list=lst,
        user_id=current_user.id,
        name=body.name,
        specification=body.specification,
        category=body.category,
        icon=body.icon,
        image_url=body.image_url,
        is_urgent=body.is_urgent,
    )
    await db.commit()
    await db.refresh(item)
    await notify_list_change(db, lst.id, "items_changed")
    return ShoppingItemOut.model_validate(item)


@router.post("/{list_id}/items/smart", response_model=SmartAddResponse, status_code=status.HTTP_201_CREATED)
async def smart_add_items(
    list_id: str,
    body: SmartAddRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SmartAddResponse:
    """Añade uno o varios productos desde texto natural (ej. '2 litros de leche y pan')."""
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    added = await add_items_from_natural_text(
        db=db,
        shopping_list=lst,
        user_id=current_user.id,
        raw_text=body.text,
    )
    if not added:
        raise HTTPException(status_code=400, detail="No se detectó ningún producto válido.")

    return SmartAddResponse(added=[ShoppingItemOut.model_validate(it) for it in added])


@router.patch("/{list_id}/items/{item_id}", response_model=ShoppingItemOut)
async def update_item(
    list_id: str,
    item_id: str,
    body: ShoppingItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingItemOut:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    item = (
        await db.execute(
            select(ShoppingItem).where(
                ShoppingItem.id == item_id, ShoppingItem.list_id == lst.id
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")

    if body.name is not None:
        item.name = body.name.strip()
        item.normalized_name = normalize_text(item.name)
        if body.category is None and body.icon is None:
            auto_cat, auto_icon = classify_item(item.name)
            item.category = auto_cat
            item.icon = auto_icon
    if body.specification is not None:
        item.specification = body.specification.strip()
    if body.category is not None:
        item.category = body.category.strip()
    if body.icon is not None:
        item.icon = body.icon.strip()
    if body.image_url is not None:
        clean_img = body.image_url.strip() or None
        if clean_img != item.image_url:
            delete_uploaded_image(item.image_url)
            item.image_url = clean_img
    if body.is_purchased is not None:
        item.is_purchased = body.is_purchased
        if body.is_purchased:
            item.is_urgent = False
    if body.is_urgent is not None:
        item.is_urgent = body.is_urgent

    item.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
    await notify_list_change(db, lst.id, "items_changed")
    return ShoppingItemOut.model_validate(item)


@router.delete("/{list_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(
    list_id: str,
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    item = (
        await db.execute(
            select(ShoppingItem).where(
                ShoppingItem.id == item_id, ShoppingItem.list_id == lst.id
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")

    old_img = item.image_url
    await db.delete(item)
    await db.commit()
    delete_uploaded_image(old_img)
    await notify_list_change(db, lst.id, "items_changed")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{list_id}/items/{item_id}/image", response_model=ShoppingItemOut)
async def upload_item_image(
    list_id: str,
    item_id: str,
    body: ItemImageUploadRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingItemOut:
    """Guarda una foto del producto para localizarlo fácilmente en el supermercado."""
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    item = (
        await db.execute(
            select(ShoppingItem).where(
                ShoppingItem.id == item_id, ShoppingItem.list_id == lst.id
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")

    try:
        new_url = save_base64_image(body.image_data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    old_url = item.image_url
    item.image_url = new_url
    item.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
    delete_uploaded_image(old_url)
    await notify_list_change(db, lst.id, "items_changed")
    return ShoppingItemOut.model_validate(item)


@router.delete("/{list_id}/items/{item_id}/image", response_model=ShoppingItemOut)
async def remove_item_image(
    list_id: str,
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ShoppingItemOut:
    """Elimina la foto personalizada de un producto."""
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    item = (
        await db.execute(
            select(ShoppingItem).where(
                ShoppingItem.id == item_id, ShoppingItem.list_id == lst.id
            )
        )
    ).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")

    old_url = item.image_url
    item.image_url = None
    item.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
    delete_uploaded_image(old_url)
    await notify_list_change(db, lst.id, "items_changed")
    return ShoppingItemOut.model_validate(item)


@router.delete("/{list_id}/purchased", status_code=status.HTTP_204_NO_CONTENT)
async def clear_purchased_items(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Elimina definitivamente todos los productos ya marcados como comprados."""
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")

    await db.execute(
        delete(ShoppingItem).where(
            ShoppingItem.list_id == lst.id,
            ShoppingItem.is_purchased.is_(True),
        )
    )
    await db.commit()
    await notify_list_change(db, lst.id, "items_changed")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
