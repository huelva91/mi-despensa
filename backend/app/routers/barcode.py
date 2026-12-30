"""Consulta de códigos de barras mediante Open Food Facts (API gratuita)."""

import re
from typing import Dict

from fastapi import APIRouter, Depends, HTTPException
import httpx

from app.catalog import classify_item
from app.models import User
from app.schemas import BarcodeLookupOut
from app.security import get_current_user

router = APIRouter(prefix="/api/barcode", tags=["barcode"])

_barcode_cache: Dict[str, BarcodeLookupOut] = {}
_DIGITS_RE = re.compile(r"^\d{6,18}$")


async def _fetch_open_food_facts(code: str) -> dict | None:
    url = f"https://world.openfoodfacts.org/api/v2/product/{code}.json"
    params = {
        "fields": "product_name,product_name_es,generic_name_es,brands,quantity,image_front_small_url"
    }
    headers = {"User-Agent": "MiDespensa/1.0 (https://github.com/huelva91/mi-despensa)"}
    async with httpx.AsyncClient(timeout=6.0) as client:
        resp = await client.get(url, params=params, headers=headers)
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") != 1:
            return None
        return data.get("product") or None


@router.get("/{code}", response_model=BarcodeLookupOut)
async def lookup_barcode(
    code: str,
    _current_user: User = Depends(get_current_user),
) -> BarcodeLookupOut:
    clean = code.strip()
    if not _DIGITS_RE.match(clean):
        raise HTTPException(
            status_code=400, detail="Código de barras inválido (debe tener entre 6 y 18 dígitos)."
        )

    if clean in _barcode_cache:
        return _barcode_cache[clean]

    try:
        product = await _fetch_open_food_facts(clean)
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"No se pudo consultar Open Food Facts: {exc}",
        ) from exc

    if not product:
        return BarcodeLookupOut(barcode=clean, found=False)

    raw_name = (
        product.get("product_name_es")
        or product.get("product_name")
        or product.get("generic_name_es")
        or ""
    ).strip()
    brand = (product.get("brands") or "").split(",")[0].strip()
    quantity = (product.get("quantity") or "").strip()

    if not raw_name and brand:
        raw_name = brand

    if not raw_name:
        return BarcodeLookupOut(barcode=clean, found=False)

    category, icon = classify_item(raw_name)
    spec_parts = [p for p in (quantity, brand if brand.lower() not in raw_name.lower() else "") if p]
    spec = " · ".join(spec_parts)

    result = BarcodeLookupOut(
        barcode=clean,
        found=True,
        name=raw_name[0].upper() + raw_name[1:],
        brand=brand,
        specification=spec,
        category=category,
        icon=icon,
        image_url=product.get("image_front_small_url"),
    )
    if len(_barcode_cache) > 500:
        _barcode_cache.clear()
    _barcode_cache[clean] = result
    return result
