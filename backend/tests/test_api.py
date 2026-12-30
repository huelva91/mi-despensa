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


def _alexa_envelope(req_type: str, intent_name: str = "", slots=None, access_token: str = ""):
    req = {
        "type": req_type,
        "requestId": "amzn1.echo-api.request.test",
        "timestamp": _now_iso(),
        "locale": "es-ES",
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


class TestMiDespensaAPI(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        db_file = os.path.join(self.tmpdir.name, "test.db")

        os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_file}"
        os.environ["ALEXA_VERIFY_SIGNATURE"] = "false"
        os.environ["GOOGLE_CLIENT_ID"] = "test-google-client-id.apps.googleusercontent.com"
        os.environ["ALEXA_OAUTH_CLIENT_ID"] = "mi-despensa-alexa"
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
                "client_id": "mi-despensa-alexa",
                "redirect_uri": "https://pitangui.amazon.com/api/skill/link/M123",
                "state": "xyz-state",
                "response_type": "code",
            },
        )
        self.assertEqual(form_page.status_code, 200)
        self.assertIn("Mi Despensa", form_page.text)

        auth_resp = self.client.post(
            "/oauth/authorize",
            data={
                "client_id": "mi-despensa-alexa",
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
                "client_id": "mi-despensa-alexa",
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


if __name__ == "__main__":
    unittest.main()
