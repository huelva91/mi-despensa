"""Endpoints REST para gestionar listas de la compra y productos."""

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.catalog import CATEGORY_ORDER, classify_item, normalize_text
from app.database import get_db
from app.models import ListMember, ShoppingItem, ShoppingList, User
from app.schemas import (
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
    get_user_list_by_id,
    get_user_lists_with_counts,
    upsert_single_item,
)

router = APIRouter(prefix="/api/lists", tags=["lists"])


def _category_rank(category: str) -> int:
    try:
        return CATEGORY_ORDER.index(category)
    except ValueError:
        return len(CATEGORY_ORDER)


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
            pending_count=cnt,
            created_at=lst.created_at,
        )
        for lst, cnt in rows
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

    return ShoppingListOut(
        id=new_list.id,
        name=new_list.name,
        icon=new_list.icon,
        color=new_list.color,
        is_default=new_list.is_default,
        pending_count=0,
        created_at=new_list.created_at,
    )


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
    rows = await get_user_lists_with_counts(db, current_user.id)
    cnt = next((c for l, c in rows if l.id == lst.id), 0)
    return ShoppingListOut(
        id=lst.id,
        name=lst.name,
        icon=lst.icon,
        color=lst.color,
        is_default=lst.is_default,
        pending_count=cnt,
        created_at=lst.created_at,
    )


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shopping_list(
    list_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    lst = await get_user_list_by_id(db, current_user.id, list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista no encontrada.")
    await db.delete(lst)
    await db.commit()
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
    )
    await db.commit()
    await db.refresh(item)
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
    if body.is_purchased is not None:
        item.is_purchased = body.is_purchased

    item.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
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

    await db.delete(item)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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
    return Response(status_code=status.HTTP_204_NO_CONTENT)
