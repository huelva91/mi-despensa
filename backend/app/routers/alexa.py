"""Endpoint nativo bilingüe (ES/EN) de Amazon Alexa Skill para Lixta (POST /api/alexa).

Conecta directamente los comandos de voz de Alexa (es-ES, es-MX, en-US, en-GB, en-CA, en-AU...)
con la base de datos de Lixta:
  - LaunchRequest
  - AddItemsIntent (múltiples productos con cantidades y lista opcional)
  - ApplyRecipeIntent (añadir recetas/packs por voz)
  - ReadListIntent (consulta la lista pendiente en voz alta)
  - RemoveItemIntent (marca un producto como comprado por voz)
  - AMAZON.YesIntent / NoIntent / HelpIntent / CancelIntent / StopIntent / FallbackIntent
"""

import json
import logging
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.alexa_verifier import AlexaVerificationError, verify_alexa_https_request
from app.catalog import CATEGORY_ORDER
from app.config import get_settings
from app.database import get_db
from app.item_parser import format_item_for_speech, join_spoken_list
from app.models import ShoppingItem, User
from app.security import decode_access_token
from app.services import (
    add_items_from_natural_text,
    apply_recipe_to_list,
    extract_target_list_from_utterance,
    find_user_recipe_by_voice,
    get_user_list_by_name_or_default,
    mark_item_purchased_by_voice,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/alexa", tags=["alexa"])


def _detect_alexa_lang(req_obj: Dict[str, Any]) -> str:
    locale = str(req_obj.get("locale") or "es-ES").strip().lower()
    if locale.startswith("en"):
        return "en"
    return "es"


def _build_alexa_response(
    speech: str,
    *,
    reprompt: Optional[str] = None,
    should_end_session: bool = True,
    card_title: Optional[str] = None,
    card_content: Optional[str] = None,
    link_account_card: bool = False,
) -> Dict[str, Any]:
    resp: Dict[str, Any] = {
        "outputSpeech": {
            "type": "PlainText",
            "text": speech,
        },
        "shouldEndSession": should_end_session,
    }
    if reprompt:
        resp["reprompt"] = {
            "outputSpeech": {"type": "PlainText", "text": reprompt}
        }
    if link_account_card:
        resp["card"] = {"type": "LinkAccount"}
    elif card_title and card_content:
        resp["card"] = {
            "type": "Simple",
            "title": card_title,
            "content": card_content,
        }
    return {"version": "1.0", "response": resp}


async def _resolve_alexa_user(payload: Dict[str, Any], db: AsyncSession) -> Optional[User]:
    """Resuelve el usuario desde el OAuth accessToken de Alexa o el fallback de desarrollo."""
    access_token = (
        payload.get("context", {}).get("System", {}).get("user", {}).get("accessToken")
        or payload.get("session", {}).get("user", {}).get("accessToken")
    )
    if access_token:
        try:
            claims = decode_access_token(access_token)
            user_id = claims.get("sub")
            if user_id:
                user = (
                    await db.execute(
                        select(User).where(User.id == user_id, User.is_active.is_(True))
                    )
                ).scalar_one_or_none()
                if user:
                    return user
        except HTTPException:
            return None

    settings = get_settings()
    if settings.alexa_dev_fallback_username:
        return (
            await db.execute(
                select(User).where(
                    User.username == settings.alexa_dev_fallback_username,
                    User.is_active.is_(True),
                )
            )
        ).scalar_one_or_none()

    return None


def _get_slot(intent: Dict[str, Any], slot_name: str) -> str:
    slots = intent.get("slots") or {}
    slot = slots.get(slot_name) or {}
    return (slot.get("value") or "").strip()


@router.get("")
async def alexa_health() -> Dict[str, str]:
    return {"status": "ok", "service": "lixta-alexa"}


@router.post("")
async def alexa_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> JSONResponse:
    settings = get_settings()
    raw_bytes = await request.body()
    raw_body = raw_bytes.decode("utf-8")

    try:
        payload = json.loads(raw_body)
    except ValueError:
        return JSONResponse({"error": "Invalid JSON"}, status_code=400)

    try:
        verify_alexa_https_request(
            headers=request.headers,
            raw_body=raw_body,
            payload_dict=payload,
            expected_skill_id=settings.alexa_skill_id,
            verify_signature=settings.alexa_verify_signature,
        )
    except AlexaVerificationError as exc:
        logger.warning("Petición Alexa rechazada: %s", exc)
        return JSONResponse({"error": str(exc)}, status_code=400)

    req_obj = payload.get("request", {})
    req_type = req_obj.get("type", "")
    lang = _detect_alexa_lang(req_obj)
    is_en = lang == "en"
    is_new_session = bool(payload.get("session", {}).get("new", True))

    if req_type == "SessionEndedRequest":
        return JSONResponse({"version": "1.0", "response": {}})

    user = await _resolve_alexa_user(payload, db)
    if not user:
        return JSONResponse(
            _build_alexa_response(
                (
                    "To use Lixta, please link your account in the Alexa app."
                    if is_en
                    else "Para usar Lixta, vincula tu cuenta desde la aplicación de Alexa."
                ),
                should_end_session=True,
                link_account_card=True,
            )
        )

    if req_type == "LaunchRequest":
        speech = (
            "Hi, Lixta is ready. Tell me what you want to add, for example: "
            "add two liters of milk and bread, or ask what's on my list."
            if is_en
            else "Hola, Lixta está lista. "
            "Dime qué quieres añadir, por ejemplo: añade dos litros de leche y pan, "
            "o pregúntame qué hay en la lista."
        )
        reprompt = (
            "You can say: add eggs and tomatoes, or what's on my list."
            if is_en
            else "Puedes decir: añade huevos y tomates, o qué hay en la lista."
        )
        return JSONResponse(
            _build_alexa_response(
                speech,
                reprompt=reprompt,
                should_end_session=False,
                card_title="Lixta",
                card_content=speech,
            )
        )

    if req_type != "IntentRequest":
        return JSONResponse(
            _build_alexa_response(
                "I couldn't process that request."
                if is_en
                else "No he podido procesar esa petición.",
                should_end_session=True,
            )
        )

    intent = req_obj.get("intent") or {}
    intent_name = intent.get("name", "")

    if intent_name == "AddItemsIntent":
        raw_items = _get_slot(intent, "items")
        list_name = _get_slot(intent, "listName")
        target_list, cleaned_items = await extract_target_list_from_utterance(
            db, user, raw_items, list_name
        )
        added = await add_items_from_natural_text(db, target_list, user.id, cleaned_items)

        if not added:
            return JSONResponse(
                _build_alexa_response(
                    (
                        "I didn't catch what item you want to add. Try saying: add milk and bread."
                        if is_en
                        else "No he entendido qué producto quieres añadir. Prueba diciendo: añade leche y pan."
                    ),
                    reprompt=(
                        "Tell me what item you'd like to add."
                        if is_en
                        else "Dime qué producto quieres añadir."
                    ),
                    should_end_session=False,
                )
            )

        spoken = join_spoken_list(
            [format_item_for_speech(it.name, it.specification) for it in added],
            lang=lang,
        )
        if is_en:
            if len(added) == 1:
                base = f"I've added {spoken} to your {target_list.name} list."
            else:
                base = f"I've added {len(added)} items to your {target_list.name} list: {spoken}."
            card_title = f"Added to {target_list.name}"
            followup = "Anything else?"
            reprompt = "Would you like to add anything else? If you're done, just say no."
        else:
            if len(added) == 1:
                base = f"He añadido {spoken} a tu lista {target_list.name}."
            else:
                base = f"He añadido {len(added)} productos a tu lista {target_list.name}: {spoken}."
            card_title = f"Añadido a {target_list.name}"
            followup = "¿Quieres añadir algo más?"
            reprompt = "¿Quieres añadir algo más? Si ya terminaste, di no."

        card_lines = [
            f"• {it.icon} {it.name} ({it.specification})" if it.specification else f"• {it.icon} {it.name}"
            for it in added
        ]
        keep_open = settings.alexa_keep_session_open and not is_new_session
        if keep_open:
            return JSONResponse(
                _build_alexa_response(
                    f"{base} {followup}",
                    reprompt=reprompt,
                    should_end_session=False,
                    card_title=card_title,
                    card_content="\n".join(card_lines),
                )
            )
        return JSONResponse(
            _build_alexa_response(
                base,
                should_end_session=True,
                card_title=card_title,
                card_content="\n".join(card_lines),
            )
        )

    if intent_name == "ApplyRecipeIntent":
        raw_recipe = _get_slot(intent, "recipe")
        list_name = _get_slot(intent, "listName")
        target_list, cleaned_recipe = await extract_target_list_from_utterance(
            db, user, raw_recipe, list_name
        )
        recipe = await find_user_recipe_by_voice(db, user.id, cleaned_recipe)
        if not recipe:
            return JSONResponse(
                _build_alexa_response(
                    (
                        f"I couldn't find any recipe or pack called {cleaned_recipe or 'that'} in Lixta."
                        if is_en
                        else f"No encontré ninguna receta o pack llamado {cleaned_recipe or 'ese nombre'} en Lixta."
                    ),
                    should_end_session=is_new_session,
                )
            )

        added = await apply_recipe_to_list(db, recipe, target_list, user.id)
        spoken = join_spoken_list([it.name for it in added], lang=lang)
        if is_en:
            speech = (
                f"I've added all {len(added)} ingredients from {recipe.name} to your "
                f"{target_list.name} list: {spoken}."
            )
            card_title = f"Recipe: {recipe.name}"
        else:
            speech = (
                f"He añadido los {len(added)} ingredientes de {recipe.name} a tu lista "
                f"{target_list.name}: {spoken}."
            )
            card_title = f"Receta: {recipe.name}"

        return JSONResponse(
            _build_alexa_response(
                speech,
                should_end_session=is_new_session,
                card_title=card_title,
                card_content="\n".join(f"• {it.icon} {it.name}" for it in added),
            )
        )

    if intent_name == "ReadListIntent":
        list_name = _get_slot(intent, "listName")
        target_list = await get_user_list_by_name_or_default(db, user, list_name)
        stmt = select(ShoppingItem).where(
            ShoppingItem.list_id == target_list.id,
            ShoppingItem.is_purchased.is_(False),
        )
        items = list((await db.execute(stmt)).scalars().all())
        items.sort(
            key=lambda it: (
                not it.is_urgent,
                CATEGORY_ORDER.index(it.category)
                if it.category in CATEGORY_ORDER
                else len(CATEGORY_ORDER),
                it.normalized_name,
            )
        )

        if not items:
            if is_en:
                speech = f"Your {target_list.name} list is empty."
                card_content = "No pending items."
            else:
                speech = f"Tu lista {target_list.name} está vacía."
                card_content = "No hay productos pendientes."
        else:
            total = len(items)
            limit = max(1, settings.alexa_max_items_to_read)
            spoken = join_spoken_list(
                [format_item_for_speech(it.name, it.specification) for it in items[:limit]],
                lang=lang,
            )
            if is_en:
                if total == 1:
                    speech = f"You have 1 item on your {target_list.name} list: {spoken}."
                elif total <= limit:
                    speech = f"You have {total} items on your {target_list.name} list: {spoken}."
                else:
                    speech = (
                        f"You have {total} items on your {target_list.name} list. "
                        f"The first {limit} are: {spoken}, and {total - limit} more in the app."
                    )
            else:
                if total == 1:
                    speech = f"Tienes 1 producto en tu lista {target_list.name}: {spoken}."
                elif total <= limit:
                    speech = f"Tienes {total} productos en tu lista {target_list.name}: {spoken}."
                else:
                    speech = (
                        f"Tienes {total} productos en tu lista {target_list.name}. "
                        f"Los primeros {limit} son: {spoken}, y {total - limit} más en la aplicación."
                    )
            card_content = "\n".join(
                f"• {it.icon} {it.name} ({it.specification})" if it.specification else f"• {it.icon} {it.name}"
                for it in items
            )

        card_title = f"{target_list.name} list" if is_en else f"Lista {target_list.name}"
        if is_new_session:
            return JSONResponse(
                _build_alexa_response(
                    speech,
                    should_end_session=True,
                    card_title=card_title,
                    card_content=card_content,
                )
            )
        return JSONResponse(
            _build_alexa_response(
                f"{speech} {'Would you like to add anything else?' if is_en else '¿Quieres añadir algo más?'}",
                reprompt=(
                    "Would you like to add anything to the list?"
                    if is_en
                    else "¿Quieres añadir algo a la lista?"
                ),
                should_end_session=False,
                card_title=card_title,
                card_content=card_content,
            )
        )

    if intent_name == "RemoveItemIntent":
        raw_item = _get_slot(intent, "item")
        list_name = _get_slot(intent, "listName")
        target_list, cleaned_item = await extract_target_list_from_utterance(
            db, user, raw_item, list_name
        )
        matched = await mark_item_purchased_by_voice(db, target_list, cleaned_item)

        if matched:
            speech = (
                f"I've checked off {matched.name} on your {target_list.name} list."
                if is_en
                else f"He marcado {matched.name} como comprado en tu lista {target_list.name}."
            )
        else:
            speech = (
                f"I couldn't find {raw_item or 'that item'} on your {target_list.name} list."
                if is_en
                else f"No encontré {raw_item or 'ese producto'} pendiente en tu lista {target_list.name}."
            )

        return JSONResponse(
            _build_alexa_response(
                speech
                if is_new_session
                else f"{speech} {'Anything else?' if is_en else '¿Algo más?'}",
                reprompt=(
                    None
                    if is_new_session
                    else ("Do you need anything else?" if is_en else "¿Necesitas algo más?")
                ),
                should_end_session=is_new_session,
            )
        )

    if intent_name == "AMAZON.YesIntent":
        return JSONResponse(
            _build_alexa_response(
                (
                    "Tell me what you want to add, for example: add bread and eggs."
                    if is_en
                    else "Dime qué quieres añadir, por ejemplo: añade pan y huevos."
                ),
                reprompt=(
                    "What item would you like to add?"
                    if is_en
                    else "¿Qué producto quieres añadir?"
                ),
                should_end_session=False,
            )
        )

    if intent_name in ("AMAZON.NoIntent", "AMAZON.CancelIntent", "AMAZON.StopIntent"):
        return JSONResponse(
            _build_alexa_response(
                "All set! See you soon." if is_en else "¡Perfecto! Hasta luego.",
                should_end_session=True,
            )
        )

    if intent_name == "AMAZON.HelpIntent":
        return JSONResponse(
            _build_alexa_response(
                (
                    "You can add items by saying: add two liters of milk and bread; "
                    "check your list by saying: what's on my list; or check off items by saying: mark milk as bought."
                    if is_en
                    else "Puedes añadir productos diciendo: añade dos litros de leche y pan; "
                    "consultar diciendo: qué hay en la lista; o tachar diciendo: marca leche como comprada."
                ),
                reprompt=(
                    "What would you like to do with your list?"
                    if is_en
                    else "¿Qué quieres hacer con tu lista?"
                ),
                should_end_session=False,
            )
        )

    return JSONResponse(
        _build_alexa_response(
            (
                "I didn't quite catch that. Try saying: add milk and bread, or what's on my list."
                if is_en
                else "No te he entendido bien. Prueba diciendo: añade leche y pan, o qué hay en la lista."
            ),
            reprompt=(
                "Try saying, for example: add eggs."
                if is_en
                else "Dime, por ejemplo: añade huevos."
            ),
            should_end_session=False,
        )
    )
