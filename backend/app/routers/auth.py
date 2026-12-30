"""Endpoints de autenticación: usuario/contraseña (admin/1234), registro y Google Auth."""

import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import User
from app.schemas import (
    AuthConfigOut,
    ChangePasswordRequest,
    GoogleLoginRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
)
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_google_id_token,
    verify_password,
)
from app.services import ensure_user_default_list

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_to_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        email=user.email,
        display_name=user.display_name or user.username,
        avatar_url=user.avatar_url,
        has_google=bool(user.google_sub),
    )


@router.get("/config", response_model=AuthConfigOut)
async def auth_config() -> AuthConfigOut:
    """Devuelve si Google Auth está habilitado para que Web y Android muestren el botón."""
    settings = get_settings()
    return AuthConfigOut(
        google_enabled=bool(settings.google_client_id),
        google_client_id=settings.google_client_id,
        app_name=settings.app_name,
    )


@router.post("/login", response_model=TokenResponse)
async def login(
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    identifier = body.username.strip()
    stmt = select(User).where(
        or_(User.username == identifier, User.email == identifier.lower()),
        User.is_active.is_(True),
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos.",
        )

    await ensure_user_default_list(db, user)
    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=_user_to_out(user))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    username = body.username.strip().lower()
    email = body.email.strip().lower() if body.email else None

    existing = (
        await db.execute(
            select(User).where(
                or_(
                    User.username == username,
                    User.email == email if email else False,
                )
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una cuenta con ese usuario o correo.",
        )

    user = User(
        username=username,
        email=email,
        display_name=(body.display_name or username).strip(),
        password_hash=hash_password(body.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    await ensure_user_default_list(db, user)

    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=_user_to_out(user))


@router.post("/google", response_model=TokenResponse)
async def google_login(
    body: GoogleLoginRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Inicia sesión o registra automáticamente al usuario mediante Google Identity Services."""
    claims = await verify_google_id_token(body.id_token)
    google_sub = claims["sub"]
    email = (claims.get("email") or "").strip().lower()
    name = (claims.get("name") or email.split("@")[0] or "Usuario").strip()
    picture = claims.get("picture")

    stmt = select(User).where(
        or_(User.google_sub == google_sub, User.email == email if email else False)
    )
    user = (await db.execute(stmt)).scalar_one_or_none()

    if user:
        user.google_sub = google_sub
        if email and not user.email:
            user.email = email
        if picture:
            user.avatar_url = picture
        if name and not user.display_name:
            user.display_name = name
        await db.commit()
        await db.refresh(user)
    else:
        base_username = re.sub(r"[^a-z0-9_]", "", email.split("@")[0].lower()) or "usuario"
        candidate = base_username[:60]
        suffix = 1
        while (
            await db.execute(select(User).where(User.username == candidate))
        ).scalar_one_or_none():
            suffix += 1
            candidate = f"{base_username[:54]}_{suffix}"

        user = User(
            username=candidate,
            email=email or None,
            display_name=name,
            avatar_url=picture,
            google_sub=google_sub,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    await ensure_user_default_list(db, user)
    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=_user_to_out(user))


@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return _user_to_out(current_user)


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Cambia la contraseña del usuario autenticado (o establece una si entró con Google)."""
    if current_user.password_hash:
        if not verify_password(body.current_password, current_user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La contraseña actual no es correcta.",
            )

    current_user.password_hash = hash_password(body.new_password)
    await db.commit()
    return {"status": "ok"}
