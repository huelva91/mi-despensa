"""Servidor OAuth 2.0 (Authorization Code Grant) para Alexa Account Linking nativo.

Permite que cualquier usuario vincule su cuenta de Mi Despensa (con Google o
usuario/contraseña) directamente desde la app de Amazon Alexa cuando publiques
la skill oficialmente.
"""

import base64
from datetime import datetime, timedelta, timezone
import html
import secrets
from typing import Optional
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Request, status
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import OAuthAuthorizationCode, User
from app.security import (
    create_access_token,
    decode_access_token,
    verify_google_id_token,
    verify_password,
)
from app.services import ensure_user_default_list

router = APIRouter(prefix="/oauth", tags=["oauth-alexa"])


def _detect_oauth_lang(request: Request, explicit_lang: str = "") -> str:
    if explicit_lang.lower().startswith("en"):
        return "en"
    if explicit_lang.lower().startswith("es"):
        return "es"
    accept = (request.headers.get("accept-language") or "").lower()
    en_idx = accept.find("en")
    es_idx = accept.find("es")
    if en_idx != -1 and (es_idx == -1 or en_idx < es_idx):
        return "en"
    return "es"


def _render_login_page(
    client_id: str,
    redirect_uri: str,
    state: str,
    error: str = "",
    lang: str = "es",
) -> str:
    settings = get_settings()
    is_en = lang == "en"
    title = "Link with Alexa · Lixta" if is_en else "Vincular con Alexa · Lixta"
    subtitle = (
        "Sign in to link your account with Amazon Alexa."
        if is_en
        else "Inicia sesión para vincular tu cuenta con Amazon Alexa."
    )
    divider_text = "or with username" if is_en else "o con usuario"
    user_label = "Username or email" if is_en else "Usuario o correo"
    pwd_label = "Password" if is_en else "Contraseña"
    submit_label = "Authorize & link Alexa" if is_en else "Autorizar y vincular Alexa"

    err_html = (
        f'<div class="err">{html.escape(error)}</div>' if error else ""
    )
    google_block = ""
    if settings.google_client_id:
        gid = html.escape(settings.google_client_id)
        google_block = f"""
        <script src="https://accounts.google.com/gsi/client" async defer></script>
        <div id="g_id_onload"
             data-client_id="{gid}"
             data-callback="onGoogleCredential"></div>
        <div class="g_id_signin" data-type="standard" data-size="large" data-width="300"></div>
        <div class="divider"><span>{divider_text}</span></div>
        <script>
          function onGoogleCredential(resp) {{
            document.getElementById('google_id_token').value = resp.credential;
            document.getElementById('oauthForm').submit();
          }}
        </script>
        """

    return f"""<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background:#020617; color:#f8fafc;
            display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:16px; }}
    .card {{ background:#0f172a; border:1px solid #1e293b; border-radius:20px; padding:28px;
             width:100%; max-width:360px; box-shadow:0 20px 50px rgba(0,0,0,.45); }}
    .brand {{ display:flex; align-items:center; gap:12px; margin-bottom:10px; }}
    h1 {{ margin:0; font-size:22px; letter-spacing:-0.02em; }}
    p {{ margin:0 0 20px; color:#94a3b8; font-size:14px; }}
    label {{ display:block; font-size:13px; color:#cbd5e1; margin-bottom:6px; }}
    input {{ width:100%; box-sizing:border-box; padding:10px 12px; border-radius:10px;
             border:1px solid #334155; background:#020617; color:#fff; margin-bottom:14px; font-size:15px; }}
    button {{ width:100%; padding:12px; border-radius:10px; border:0; background:#10b981;
              color:#052e16; font-weight:700; font-size:15px; cursor:pointer; }}
    .err {{ background:#7f1d1d; color:#fecaca; padding:10px 12px; border-radius:10px;
            margin-bottom:14px; font-size:13px; }}
    .divider {{ text-align:center; margin:16px 0; color:#64748b; font-size:12px; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="38" height="38">
        <defs>
          <linearGradient id="lbg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#047857"/><stop offset="50%" stop-color="#10b981"/><stop offset="100%" stop-color="#06b6d4"/>
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="30" fill="url(#lbg)"/>
        <path d="M32 34 L32 76 C32 88 43 94 53 87 L97 51" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="49" y="42" width="9.5" height="25" rx="4.75" fill="#d1fae5"/>
        <rect x="63.5" y="28" width="9.5" height="29" rx="4.75" fill="#ffffff"/>
        <rect x="78" y="34" width="9.5" height="14" rx="4.75" fill="#a5f3fc"/>
      </svg>
      <h1>Lixta</h1>
    </div>
    <p>{subtitle}</p>
    {err_html}
    {google_block}
    <form id="oauthForm" method="post" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="{html.escape(client_id)}" />
      <input type="hidden" name="redirect_uri" value="{html.escape(redirect_uri)}" />
      <input type="hidden" name="state" value="{html.escape(state)}" />
      <input type="hidden" name="lang" value="{html.escape(lang)}" />
      <input type="hidden" id="google_id_token" name="google_id_token" value="" />
      <label for="username">{user_label}</label>
      <input id="username" name="username" type="text" autocomplete="username" />
      <label for="password">{pwd_label}</label>
      <input id="password" name="password" type="password" autocomplete="current-password" />
      <button type="submit">{submit_label}</button>
    </form>
  </div>
</body>
</html>"""


@router.get("/authorize", response_class=HTMLResponse)
async def oauth_authorize_form(
    request: Request,
    client_id: str = Query(...),
    redirect_uri: str = Query(...),
    state: str = Query(""),
    response_type: str = Query("code"),
    lang: str = Query(""),
) -> HTMLResponse:
    settings = get_settings()
    if client_id != settings.alexa_oauth_client_id or response_type != "code":
        raise HTTPException(status_code=400, detail="Invalid OAuth request.")
    resolved_lang = _detect_oauth_lang(request, lang)
    return HTMLResponse(_render_login_page(client_id, redirect_uri, state, lang=resolved_lang))


@router.post("/authorize")
async def oauth_authorize_submit(
    request: Request,
    client_id: str = Form(...),
    redirect_uri: str = Form(...),
    state: str = Form(""),
    lang: str = Form(""),
    username: str = Form(""),
    password: str = Form(""),
    google_id_token: str = Form(""),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if client_id != settings.alexa_oauth_client_id:
        raise HTTPException(status_code=400, detail="Invalid client_id.")
    resolved_lang = _detect_oauth_lang(request, lang)

    user: Optional[User] = None
    if google_id_token.strip():
        try:
            claims = await verify_google_id_token(google_id_token.strip())
            google_sub = claims["sub"]
            email = (claims.get("email") or "").strip().lower()
            user = (
                await db.execute(
                    select(User).where(
                        or_(
                            User.google_sub == google_sub,
                            User.email == email if email else False,
                        )
                    )
                )
            ).scalar_one_or_none()
            if not user:
                user = User(
                    username=(email.split("@")[0] or "usuario")[:60],
                    email=email or None,
                    display_name=claims.get("name") or "User",
                    avatar_url=claims.get("picture"),
                    google_sub=google_sub,
                )
                db.add(user)
                await db.commit()
                await db.refresh(user)
        except HTTPException:
            return HTMLResponse(
                _render_login_page(
                    client_id,
                    redirect_uri,
                    state,
                    (
                        "Could not verify your Google account."
                        if resolved_lang == "en"
                        else "No se pudo validar tu cuenta de Google."
                    ),
                    lang=resolved_lang,
                ),
                status_code=401,
            )
    else:
        ident = username.strip()
        candidate = (
            await db.execute(
                select(User).where(
                    or_(User.username == ident, User.email == ident.lower()),
                    User.is_active.is_(True),
                )
            )
        ).scalar_one_or_none()
        if candidate and verify_password(password, candidate.password_hash):
            user = candidate

    if not user:
        return HTMLResponse(
            _render_login_page(
                client_id,
                redirect_uri,
                state,
                (
                    "Invalid username or password."
                    if resolved_lang == "en"
                    else "Usuario o contraseña incorrectos."
                ),
                lang=resolved_lang,
            ),
            status_code=401,
        )

    await ensure_user_default_list(db, user)

    auth_code = secrets.token_urlsafe(32)
    db.add(
        OAuthAuthorizationCode(
            code=auth_code,
            user_id=user.id,
            client_id=client_id,
            redirect_uri=redirect_uri,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
            used=False,
        )
    )
    await db.commit()

    sep = "&" if "?" in redirect_uri else "?"
    params = urlencode({"code": auth_code, "state": state})
    return RedirectResponse(url=f"{redirect_uri}{sep}{params}", status_code=302)


def _extract_client_credentials(
    request: Request,
    form_client_id: Optional[str],
    form_client_secret: Optional[str],
) -> tuple[str, str]:
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("basic "):
        try:
            decoded = base64.b64decode(auth_header[6:].strip()).decode("utf-8")
            cid, csec = decoded.split(":", 1)
            return cid, csec
        except Exception:
            pass
    return (form_client_id or "", form_client_secret or "")


@router.post("/token")
async def oauth_token(
    request: Request,
    grant_type: str = Form(...),
    code: Optional[str] = Form(default=None),
    refresh_token: Optional[str] = Form(default=None),
    redirect_uri: Optional[str] = Form(default=None),
    client_id: Optional[str] = Form(default=None),
    client_secret: Optional[str] = Form(default=None),
    db: AsyncSession = Depends(get_db),
) -> JSONResponse:
    settings = get_settings()
    cid, csec = _extract_client_credentials(request, client_id, client_secret)
    if cid != settings.alexa_oauth_client_id or csec != settings.alexa_oauth_client_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales de cliente OAuth inválidas.",
        )

    if grant_type == "authorization_code":
        if not code:
            raise HTTPException(status_code=400, detail="Falta code.")
        row = (
            await db.execute(
                select(OAuthAuthorizationCode).where(OAuthAuthorizationCode.code == code)
            )
        ).scalar_one_or_none()
        now = datetime.now(timezone.utc)
        if not row or row.used:
            raise HTTPException(status_code=400, detail="Código OAuth inválido o ya usado.")
        expires_at = row.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < now:
            raise HTTPException(status_code=400, detail="Código OAuth caducado.")
        if redirect_uri and row.redirect_uri != redirect_uri:
            raise HTTPException(status_code=400, detail="redirect_uri no coincide.")

        row.used = True
        await db.commit()
        user_id = row.user_id

    elif grant_type == "refresh_token":
        if not refresh_token:
            raise HTTPException(status_code=400, detail="Falta refresh_token.")
        claims = decode_access_token(refresh_token)
        if claims.get("scope") != "alexa_refresh":
            raise HTTPException(status_code=400, detail="refresh_token inválido.")
        user_id = claims["sub"]
    else:
        raise HTTPException(status_code=400, detail="grant_type no soportado.")

    access_jwt = create_access_token(user_id, scope="alexa", expires_minutes=60 * 24)
    refresh_jwt = create_access_token(
        user_id, scope="alexa_refresh", expires_minutes=60 * 24 * 180
    )
    return JSONResponse(
        {
            "access_token": access_jwt,
            "token_type": "Bearer",
            "expires_in": 60 * 60 * 24,
            "refresh_token": refresh_jwt,
        }
    )
