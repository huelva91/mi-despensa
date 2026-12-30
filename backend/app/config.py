"""Configuración centralizada de Mi Despensa (via variables de entorno / .env)."""

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Mi Despensa"
    environment: str = "development"

    # Base de datos (PostgreSQL en Docker / Raspberry Pi, SQLite async para tests)
    database_url: str = (
        "postgresql+asyncpg://despensa:despensa_pass@db:5432/midespensa"
    )

    # Seguridad JWT
    jwt_secret_key: str = "cambia-este-secreto-en-produccion-mi-despensa-2026"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 días para pruebas cómodas

    # Usuario de prueba inicial
    seed_admin_username: str = "admin"
    seed_admin_password: str = "1234"
    seed_admin_email: str = "admin@midespensa.local"

    # Google OAuth 2.0 (añade tu Client ID de Google Cloud Console para activar Google Sign-In)
    google_client_id: str = ""

    # Amazon Alexa Skill nativa + Account Linking (OAuth 2.0)
    alexa_skill_id: str = ""
    alexa_verify_signature: bool = True
    alexa_oauth_client_id: str = "mi-despensa-alexa"
    alexa_oauth_client_secret: str = "cambia-este-secreto-oauth-alexa"
    # En pruebas locales sin Account Linking configurado, Alexa operará sobre este usuario.
    # En producción déjalo vacío ("") para exigir Account Linking obligatorio.
    alexa_dev_fallback_username: str = "admin"
    alexa_keep_session_open: bool = True
    alexa_max_items_to_read: int = 20

    # CORS (separado por comas; "*" permite pruebas cómodas desde Android Capacitor y LAN)
    cors_origins: str = "*"

    def cors_origin_list(self) -> List[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
