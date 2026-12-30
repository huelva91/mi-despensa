"""Endpoints REST para Recetas y Packs reutilizables de ingredientes."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.catalog import classify_item, normalize_text
from app.database import get_db
from app.item_parser import parse_shopping_utterance
from app.models import RecipeIngredient, RecipePack, User
from app.schemas import (
    ApplyRecipeRequest,
    RecipeIngredientOut,
    RecipePackCreate,
    RecipePackOut,
    ShoppingItemOut,
    SmartAddResponse,
)
from app.security import get_current_user
from app.services import (
    apply_recipe_to_list,
    ensure_starter_recipes,
    get_user_list_by_id,
)

router = APIRouter(prefix="/api/recipes", tags=["recipes"])


def _recipe_to_out(recipe: RecipePack) -> RecipePackOut:
    return RecipePackOut(
        id=recipe.id,
        name=recipe.name,
        icon=recipe.icon,
        ingredients=[
            RecipeIngredientOut.model_validate(ing) for ing in recipe.ingredients
        ],
        created_at=recipe.created_at,
    )


@router.get("", response_model=List[RecipePackOut])
async def list_recipes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[RecipePackOut]:
    await ensure_starter_recipes(db, current_user.id)
    stmt = (
        select(RecipePack)
        .options(selectinload(RecipePack.ingredients))
        .where(RecipePack.user_id == current_user.id)
        .order_by(RecipePack.created_at.desc())
    )
    recipes = list((await db.execute(stmt)).scalars().all())
    return [_recipe_to_out(r) for r in recipes]


@router.post("", response_model=RecipePackOut, status_code=status.HTTP_201_CREATED)
async def create_recipe(
    body: RecipePackCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RecipePackOut:
    # Acepta ingredientes separados por saltos de línea, comas o "y"
    normalized_text = ", ".join(
        line.strip() for line in body.ingredients_text.splitlines() if line.strip()
    )
    parsed = parse_shopping_utterance(normalized_text)
    if not parsed:
        raise HTTPException(
            status_code=400, detail="Añade al menos un ingrediente válido."
        )

    pack = RecipePack(
        user_id=current_user.id,
        name=body.name.strip(),
        normalized_name=normalize_text(body.name),
        icon=body.icon.strip() or "🍳",
    )
    db.add(pack)
    await db.flush()

    for entry in parsed:
        cat, icon = classify_item(entry.name)
        db.add(
            RecipeIngredient(
                recipe_id=pack.id,
                name=entry.name,
                specification=entry.specification,
                category=cat,
                icon=icon,
            )
        )

    await db.commit()
    loaded = (
        await db.execute(
            select(RecipePack)
            .options(selectinload(RecipePack.ingredients))
            .where(RecipePack.id == pack.id)
        )
    ).scalar_one()
    return _recipe_to_out(loaded)


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recipe(
    recipe_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    pack = (
        await db.execute(
            select(RecipePack).where(
                RecipePack.id == recipe_id, RecipePack.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not pack:
        raise HTTPException(status_code=404, detail="Receta no encontrada.")

    await db.delete(pack)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{recipe_id}/apply", response_model=SmartAddResponse)
async def apply_recipe(
    recipe_id: str,
    body: ApplyRecipeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SmartAddResponse:
    pack = (
        await db.execute(
            select(RecipePack)
            .options(selectinload(RecipePack.ingredients))
            .where(RecipePack.id == recipe_id, RecipePack.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not pack:
        raise HTTPException(status_code=404, detail="Receta no encontrada.")

    lst = await get_user_list_by_id(db, current_user.id, body.list_id)
    if not lst:
        raise HTTPException(status_code=404, detail="Lista de destino no encontrada.")

    added = await apply_recipe_to_list(db, pack, lst, current_user.id)
    return SmartAddResponse(added=[ShoppingItemOut.model_validate(it) for it in added])
