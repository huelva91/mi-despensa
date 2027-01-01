"""Pruebas de integración completas de Mi Despensa (Auth, Google, Listas, OAuth y Alexa)."""

from datetime import datetime, timezone
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _alexa_envelope(
    req_type: str,
    intent_name: str = "",
    slots=None,
    access_token: str = "",
    locale: str = "es-ES",
):
    req = {
        "type": req_type,
        "requestId": "amzn1.echo-api.request.test",
        "timestamp": _now_iso(),
        "locale": locale,
    }
    if req_type == "IntentRequest":
        req["intent"] = {
            "name": intent_name,
            "confirmationStatus": "NONE",
            "slots": {
                k: {"name": k, "value": v, "confirmationStatus": "NONE"}
                for k, v in (slots or {}).items()
            },
        }
    user_obj = {"userId": "amzn1.ask.account.test"}
    if access_token:
        user_obj["accessToken"] = access_token

    return {
        "version": "1.0",
        "session": {
            "new": True,
            "sessionId": "amzn1.echo-api.session.test",
            "application": {"applicationId": "amzn1.ask.skill.test"},
            "user": user_obj,
        },
        "context": {
            "System": {
                "application": {"applicationId": "amzn1.ask.skill.test"},
                "user": user_obj,
                "device": {"deviceId": "dev-1", "supportedInterfaces": {}},
            }
        },
        "request": req,
    }


class TestLixtaAPI(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_file = os.path.join(self.tmpdir.name, "test.db")

        os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_file}"
        os.environ["UPLOAD_DIR"] = os.path.join(self.tmpdir.name, "uploads")
        os.environ["ALEXA_VERIFY_SIGNATURE"] = "false"
        os.environ["GOOGLE_CLIENT_ID"] = "test-google-client-id.apps.googleusercontent.com"
        os.environ["ALEXA_OAUTH_CLIENT_ID"] = "lixta-alexa"
        os.environ["ALEXA_OAUTH_CLIENT_SECRET"] = "secret-oauth"
        os.environ["ALEXA_DEV_FALLBACK_USERNAME"] = "admin"

        from app.config import get_settings
        from app.database import reset_db_engine
        from app.main import create_app

        get_settings.cache_clear()
        reset_db_engine()
        self.app = create_app()
        self.client_ctx = TestClient(self.app)
        self.client = self.client_ctx.__enter__()

    def tearDown(self):
        self.client_ctx.__exit__(None, None, None)
        self.tmpdir.cleanup()

    def _login_admin(self) -> dict:
        resp = self.client.post(
            "/api/auth/login", json={"username": "admin", "password": "1234"}
        )
        self.assertEqual(resp.status_code, 200)
        token = resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_health_and_admin_seed_login(self):
        self.assertEqual(self.client.get("/api/health").json()["status"], "ok")

        bad = self.client.post(
            "/api/auth/login", json={"username": "admin", "password": "wrong"}
        )
        self.assertEqual(bad.status_code, 401)

        headers = self._login_admin()
        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["username"], "admin")

        bad_chg = self.client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "wrong", "new_password": "nueva-password"},
        )
        self.assertEqual(bad_chg.status_code, 400)

        ok_chg = self.client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "1234", "new_password": "nueva-password"},
        )
        self.assertEqual(ok_chg.status_code, 200)

        relogin = self.client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "nueva-password"},
        )
        self.assertEqual(relogin.status_code, 200)

    def test_google_auth_creates_user_and_default_list(self):
        fake_claims = {
            "sub": "google-uid-999",
            "email": "sergio@gmail.com",
            "name": "Sergio",
            "picture": "https://example.com/avatar.png",
            "email_verified": "true",
        }
        with patch(
            "app.routers.auth.verify_google_id_token",
            new=AsyncMock(return_value=fake_claims),
        ):
            resp = self.client.post(
                "/api/auth/google", json={"id_token": "fake-google-jwt-token-123456"}
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["user"]["email"], "sergio@gmail.com")
        self.assertTrue(data["user"]["has_google"])

        headers = {"Authorization": f"Bearer {data['access_token']}"}
        lists_resp = self.client.get("/api/lists", headers=headers)
        self.assertEqual(len(lists_resp.json()), 1)
        self.assertEqual(lists_resp.json()[0]["name"], "Compra")

    def test_lists_and_smart_spanish_items_crud(self):
        headers = self._login_admin()
        lists = self.client.get("/api/lists", headers=headers).json()
        self.assertEqual(len(lists), 1)
        list_id = lists[0]["id"]

        # Añadir múltiples productos con cantidades en español
        smart = self.client.post(
            f"/api/lists/{list_id}/items/smart",
            headers=headers,
            json={"text": "2 litros de leche desnatada, una barra de pan y media docena de huevos"},
        )
        self.assertEqual(smart.status_code, 201)
        added = smart.json()["added"]
        self.assertEqual(len(added), 3)

        by_name = {it["name"]: it for it in added}
        self.assertEqual(by_name["Leche desnatada"]["specification"], "2 litros")
        self.assertEqual(by_name["Leche desnatada"]["category"], "Lácteos y Huevos")
        self.assertEqual(by_name["Pan"]["specification"], "1 barra")
        self.assertEqual(by_name["Pan"]["category"], "Panadería")
        self.assertEqual(by_name["Huevos"]["specification"], "media docena")

        # Marcar Pan como comprado y limpiar comprados
        pan_id = by_name["Pan"]["id"]
        upd = self.client.patch(
            f"/api/lists/{list_id}/items/{pan_id}",
            headers=headers,
            json={"is_purchased": True},
        )
        self.assertTrue(upd.json()["is_purchased"])

        cleared = self.client.delete(f"/api/lists/{list_id}/purchased", headers=headers)
        self.assertEqual(cleared.status_code, 204)

        remaining = self.client.get(f"/api/lists/{list_id}/items", headers=headers).json()
        self.assertEqual(len(remaining), 2)

    def test_alexa_oauth_account_linking_and_voice_intents(self):
        # 1. Flujo completo OAuth 2.0 (Alexa Account Linking)
        form_page = self.client.get(
            "/oauth/authorize",
            params={
                "client_id": "lixta-alexa",
                "redirect_uri": "https://pitangui.amazon.com/api/skill/link/M123",
                "state": "xyz-state",
                "response_type": "code",
            },
        )
        self.assertEqual(form_page.status_code, 200)
        self.assertIn("Lixta", form_page.text)

        auth_resp = self.client.post(
            "/oauth/authorize",
            data={
                "client_id": "lixta-alexa",
                "redirect_uri": "https://pitangui.amazon.com/api/skill/link/M123",
                "state": "xyz-state",
                "username": "admin",
                "password": "1234",
            },
            follow_redirects=False,
        )
        self.assertEqual(auth_resp.status_code, 302)
        location = auth_resp.headers["location"]
        self.assertIn("code=", location)
        self.assertIn("state=xyz-state", location)
        code = location.split("code=")[1].split("&")[0]

        tok_resp = self.client.post(
            "/oauth/token",
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": "https://pitangui.amazon.com/api/skill/link/M123",
                "client_id": "lixta-alexa",
                "client_secret": "secret-oauth",
            },
        )
        self.assertEqual(tok_resp.status_code, 200)
        alexa_token = tok_resp.json()["access_token"]

        # 2. Invocar Alexa AddItemsIntent con el token OAuth
        add_resp = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest",
                "AddItemsIntent",
                {"items": "un kilo y medio de patatas y tomates"},
                access_token=alexa_token,
            ),
        )
        self.assertEqual(add_resp.status_code, 200)
        speech = add_resp.json()["response"]["outputSpeech"]["text"]
        self.assertIn("Patatas, 1 kilo y medio", speech)
        self.assertIn("Tomates", speech)

        # 3. Invocar ReadListIntent y confirmar que lee los productos de la DB
        read_resp = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest", "ReadListIntent", access_token=alexa_token
            ),
        )
        read_speech = read_resp.json()["response"]["outputSpeech"]["text"]
        self.assertIn("Tienes 2 productos", read_speech)
        self.assertIn("Patatas", read_speech)

        # 4. Invocar RemoveItemIntent ("marca tomates como comprado")
        rem_resp = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest",
                "RemoveItemIntent",
                {"item": "tomates"},
                access_token=alexa_token,
            ),
        )
        self.assertIn("marcado Tomates como comprado", rem_resp.json()["response"]["outputSpeech"]["text"])

    def test_shared_list_invite_join_urgent_and_websocket(self):
        admin_headers = self._login_admin()
        admin_lists = self.client.get("/api/lists", headers=admin_headers).json()
        list_id = admin_lists[0]["id"]

        # Crear código de invitación para compartir la lista
        inv = self.client.post(f"/api/lists/{list_id}/invite", headers=admin_headers)
        self.assertEqual(inv.status_code, 201)
        code = inv.json()["code"]

        # Registrar un segundo usuario (pareja/familiar) y unirse con el código
        reg = self.client.post(
            "/api/auth/register",
            json={"username": "pareja", "password": "abcd", "display_name": "Pareja"},
        )
        self.assertEqual(reg.status_code, 201)
        partner_token = reg.json()["access_token"]
        partner_headers = {"Authorization": f"Bearer {partner_token}"}

        joined = self.client.post(
            "/api/lists/join", headers=partner_headers, json={"code": code}
        )
        self.assertEqual(joined.status_code, 200)
        self.assertEqual(joined.json()["id"], list_id)
        self.assertEqual(joined.json()["member_count"], 2)

        # Conectar WebSocket del segundo usuario y comprobar que recibe cambios en tiempo real
        with self.client.websocket_connect(f"/api/ws?token={partner_token}") as ws:
            add_a = self.client.post(
                f"/api/lists/{list_id}/items",
                headers=admin_headers,
                json={"name": "Arroz", "specification": "1 kg", "is_urgent": False},
            )
            self.assertEqual(add_a.status_code, 201)
            msg = ws.receive_json()
            self.assertEqual(msg["type"], "items_changed")
            self.assertEqual(msg["list_id"], list_id)

            # Añadir producto urgente y verificar que aparece primero en la lista
            add_u = self.client.post(
                f"/api/lists/{list_id}/items",
                headers=admin_headers,
                json={"name": "Pañales", "specification": "", "is_urgent": True},
            )
            self.assertEqual(add_u.status_code, 201)
            ws.receive_json()

        items = self.client.get(f"/api/lists/{list_id}/items", headers=partner_headers).json()
        self.assertEqual(items[0]["name"], "Pañales")
        self.assertTrue(items[0]["is_urgent"])

    def test_recipes_favorites_barcode_and_alexa_multilist(self):
        headers = self._login_admin()
        default_list_id = self.client.get("/api/lists", headers=headers).json()[0]["id"]

        # 1. Recetas iniciales + crear y aplicar una receta nueva
        starter_recipes = self.client.get("/api/recipes", headers=headers).json()
        self.assertGreaterEqual(len(starter_recipes), 2)

        created_recipe = self.client.post(
            "/api/recipes",
            headers=headers,
            json={
                "name": "Barbacoa",
                "icon": "🔥",
                "ingredients_text": "2 kilos de chorizo\npan\ncerveza",
            },
        )
        self.assertEqual(created_recipe.status_code, 201)
        recipe_id = created_recipe.json()["id"]
        self.assertEqual(len(created_recipe.json()["ingredients"]), 3)

        applied = self.client.post(
            f"/api/recipes/{recipe_id}/apply",
            headers=headers,
            json={"list_id": default_list_id},
        )
        self.assertEqual(applied.status_code, 200)
        self.assertEqual(len(applied.json()["added"]), 3)

        # 2. Favoritos ('Lo de siempre') registra frecuencia de compra
        self.client.post(
            f"/api/lists/{default_list_id}/items",
            headers=headers,
            json={"name": "Pan", "specification": "1 barra"},
        )
        favs = self.client.get("/api/lists/favorites", headers=headers).json()
        self.assertEqual(favs[0]["name"], "Pan")
        self.assertGreaterEqual(favs[0]["times_added"], 2)

        # 3. Escáner de código de barras (Open Food Facts simulado)
        fake_product = {
            "product_name_es": "Leche semidesnatada",
            "brands": "Hacendado",
            "quantity": "1 L",
        }
        with patch(
            "app.routers.barcode._fetch_open_food_facts",
            new=AsyncMock(return_value=fake_product),
        ):
            bc = self.client.get("/api/barcode/8480000105301", headers=headers)
        self.assertEqual(bc.status_code, 200)
        self.assertTrue(bc.json()["found"])
        self.assertEqual(bc.json()["name"], "Leche semidesnatada")
        self.assertEqual(bc.json()["category"], "Lácteos y Huevos")

        # 4. Alexa multi-lista: 'ibuprofeno a farmacia'
        farmacia = self.client.post(
            "/api/lists", headers=headers, json={"name": "Farmacia", "icon": "💊"}
        ).json()
        alexa_multi = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest",
                "AddItemsIntent",
                {"items": "ibuprofeno a farmacia"},
            ),
        )
        self.assertIn("Farmacia", alexa_multi.json()["response"]["outputSpeech"]["text"])
        farm_items = self.client.get(
            f"/api/lists/{farmacia['id']}/items", headers=headers
        ).json()
        self.assertEqual([it["name"] for it in farm_items], ["Ibuprofeno"])

        # 5. Alexa ApplyRecipeIntent: 'tortilla de patatas'
        alexa_rec = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest",
                "ApplyRecipeIntent",
                {"recipe": "tortilla de patatas"},
            ),
        )
        self.assertIn("Tortilla de patatas", alexa_rec.json()["response"]["outputSpeech"]["text"])

    def test_english_bilingual_parser_alexa_and_oauth(self):
        headers = self._login_admin()
        lists = self.client.get("/api/lists", headers=headers).json()
        list_id = lists[0]["id"]

        # 1. Smart English natural-language parsing + English category auto-classification
        smart = self.client.post(
            f"/api/lists/{list_id}/items/smart",
            headers=headers,
            json={
                "text": "two liters of skim milk, a loaf of bread and half a dozen eggs, one and a half pounds of tomatoes and 3 apples"
            },
        )
        self.assertEqual(smart.status_code, 201)
        added = smart.json()["added"]
        self.assertEqual(len(added), 5)

        by_name = {it["name"]: it for it in added}
        self.assertEqual(by_name["Skim milk"]["specification"], "2 liters")
        self.assertEqual(by_name["Skim milk"]["category"], "Lácteos y Huevos")
        self.assertEqual(by_name["Bread"]["specification"], "1 loaf")
        self.assertEqual(by_name["Bread"]["category"], "Panadería")
        self.assertEqual(by_name["Eggs"]["specification"], "half a dozen")
        self.assertEqual(by_name["Eggs"]["category"], "Lácteos y Huevos")
        self.assertEqual(by_name["Tomatoes"]["specification"], "1 and a half pounds")
        self.assertEqual(by_name["Tomatoes"]["category"], "Frutas y Verduras")
        self.assertEqual(by_name["Apples"]["specification"], "3")
        self.assertEqual(by_name["Apples"]["category"], "Frutas y Verduras")

        # 2. Alexa en-US LaunchRequest
        launch = self.client.post(
            "/api/alexa",
            json=_alexa_envelope("LaunchRequest", locale="en-US"),
        )
        self.assertEqual(launch.status_code, 200)
        self.assertIn("Hi, Lixta is ready", launch.json()["response"]["outputSpeech"]["text"])

        # 3. Alexa en-US multi-list AddItemsIntent ('ibuprofen to the pharmacy list')
        pharmacy = self.client.post(
            "/api/lists", headers=headers, json={"name": "Pharmacy", "icon": "💊"}
        ).json()
        add_en = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest",
                "AddItemsIntent",
                {"items": "ibuprofen to the pharmacy list"},
                locale="en-US",
            ),
        )
        self.assertEqual(add_en.status_code, 200)
        self.assertIn("I've added Ibuprofen to your Pharmacy list", add_en.json()["response"]["outputSpeech"]["text"])
        ph_items = self.client.get(f"/api/lists/{pharmacy['id']}/items", headers=headers).json()
        self.assertEqual([it["name"] for it in ph_items], ["Ibuprofen"])

        # 4. Alexa en-US ReadListIntent & RemoveItemIntent
        read_en = self.client.post(
            "/api/alexa",
            json=_alexa_envelope("IntentRequest", "ReadListIntent", locale="en-US"),
        )
        self.assertIn("You have 5 items", read_en.json()["response"]["outputSpeech"]["text"])

        rem_en = self.client.post(
            "/api/alexa",
            json=_alexa_envelope(
                "IntentRequest", "RemoveItemIntent", {"item": "skim milk"}, locale="en-US"
            ),
        )
        self.assertIn("I've checked off Skim milk", rem_en.json()["response"]["outputSpeech"]["text"])

        # 5. Alexa OAuth page in English via Accept-Language header
        oauth_en = self.client.get(
            "/oauth/authorize",
            params={
                "client_id": "lixta-alexa",
                "redirect_uri": "https://pitangui.amazon.com/api/skill/link/M123",
                "state": "en-state",
                "response_type": "code",
            },
            headers={"Accept-Language": "en-US,en;q=0.9"},
        )
        self.assertEqual(oauth_en.status_code, 200)
        self.assertIn("Link with Alexa", oauth_en.text)
        self.assertIn("Authorize & link Alexa", oauth_en.text)

    def test_item_photo_upload_serve_and_delete(self):
        headers = self._login_admin()
        list_id = self.client.get("/api/lists", headers=headers).json()[0]["id"]

        created = self.client.post(
            f"/api/lists/{list_id}/items",
            headers=headers,
            json={"name": "Champú verde", "specification": "1 bote"},
        ).json()
        item_id = created["id"]
        self.assertIsNone(created["image_url"])

        # 1x1 valid PNG data URL
        tiny_png_b64 = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
        )
        up = self.client.post(
            f"/api/lists/{list_id}/items/{item_id}/image",
            headers=headers,
            json={"image_data": tiny_png_b64},
        )
        self.assertEqual(up.status_code, 200)
        img_url = up.json()["image_url"]
        self.assertTrue(img_url.startswith("/api/uploads/"))

        # Serve image directly
        served = self.client.get(img_url)
        self.assertEqual(served.status_code, 200)
        self.assertGreater(len(served.content), 20)

        # Remove image and verify file is deleted
        removed = self.client.delete(
            f"/api/lists/{list_id}/items/{item_id}/image",
            headers=headers,
        )
        self.assertEqual(removed.status_code, 200)
        self.assertIsNone(removed.json()["image_url"])
        self.assertEqual(self.client.get(img_url).status_code, 404)


if __name__ == "__main__":
    unittest.main()
