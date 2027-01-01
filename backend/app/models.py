"""Modelos ORM de Mi Despensa (multiusuario, listas compartidas, recetas, favoritos y OAuth Alexa)."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _new_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, nullable=True)
    display_name: Mapped[str] = mapped_column(String(120), default="")
    avatar_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    google_sub: Mapped[str | None] = mapped_column(String(128), unique=True, index=True, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    memberships: Mapped[list["ListMember"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class ShoppingList(Base):
    __tablename__ = "shopping_lists"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    icon: Mapped[str] = mapped_column(String(16), default="🛒")
    color: Mapped[str] = mapped_column(String(20), default="#10b981")
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    members: Mapped[list["ListMember"]] = relationship(
        back_populates="shopping_list", cascade="all, delete-orphan"
    )
    invites: Mapped[list["ListInvite"]] = relationship(
        back_populates="shopping_list", cascade="all, delete-orphan"
    )
    items: Mapped[list["ShoppingItem"]] = relationship(
        back_populates="shopping_list", cascade="all, delete-orphan"
    )


class ListMember(Base):
    """Miembros con acceso compartido a una lista de la compra."""

    __tablename__ = "list_members"
    __table_args__ = (
        UniqueConstraint("list_id", "user_id", name="uq_list_member"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    list_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("shopping_lists.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(20), default="owner")  # owner | editor
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    shopping_list: Mapped["ShoppingList"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship(back_populates="memberships")


class ListInvite(Base):
    """Códigos de invitación temporales para compartir listas en familia."""

    __tablename__ = "list_invites"

    code: Mapped[str] = mapped_column(String(24), primary_key=True)
    list_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("shopping_lists.id", ondelete="CASCADE"), index=True
    )
    created_by_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE")
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    shopping_list: Mapped["ShoppingList"] = relationship(back_populates="invites")


class ShoppingItem(Base):
    __tablename__ = "shopping_items"
    __table_args__ = (
        Index("ix_shopping_items_list_purchased", "list_id", "is_purchased"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    list_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("shopping_lists.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    normalized_name: Mapped[str] = mapped_column(String(160), index=True)
    specification: Mapped[str] = mapped_column(String(160), default="")
    category: Mapped[str] = mapped_column(String(60), default="Otros")
    icon: Mapped[str] = mapped_column(String(16), default="🛍️")
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_purchased: Mapped[bool] = mapped_column(Boolean, default=False)
    is_urgent: Mapped[bool] = mapped_column(Boolean, default=False)
    added_by_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    shopping_list: Mapped["ShoppingList"] = relationship(back_populates="items")


class ItemStat(Base):
    """Frecuencia de compra por usuario para la sección 'Lo de siempre'."""

    __tablename__ = "item_stats"
    __table_args__ = (
        UniqueConstraint("user_id", "normalized_name", name="uq_user_item_stat"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    normalized_name: Mapped[str] = mapped_column(String(160), index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    specification: Mapped[str] = mapped_column(String(160), default="")
    category: Mapped[str] = mapped_column(String(60), default="Otros")
    icon: Mapped[str] = mapped_column(String(16), default="🛍️")
    times_added: Mapped[int] = mapped_column(Integer, default=1)
    last_added_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class RecipePack(Base):
    """Receta o pack reutilizable de ingredientes (ej. 'Tortilla de patatas', 'Barbacoa')."""

    __tablename__ = "recipe_packs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    normalized_name: Mapped[str] = mapped_column(String(120), index=True)
    icon: Mapped[str] = mapped_column(String(16), default="🍳")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    ingredients: Mapped[list["RecipeIngredient"]] = relationship(
        back_populates="recipe", cascade="all, delete-orphan"
    )


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_new_uuid)
    recipe_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recipe_packs.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    specification: Mapped[str] = mapped_column(String(160), default="")
    category: Mapped[str] = mapped_column(String(60), default="Otros")
    icon: Mapped[str] = mapped_column(String(16), default="🛍️")

    recipe: Mapped["RecipePack"] = relationship(back_populates="ingredients")


class OAuthAuthorizationCode(Base):
    """Códigos temporales OAuth 2.0 para Alexa Account Linking nativo."""

    __tablename__ = "oauth_authorization_codes"

    code: Mapped[str] = mapped_column(String(128), primary_key=True)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    client_id: Mapped[str] = mapped_column(String(128), nullable=False)
    redirect_uri: Mapped[str] = mapped_column(String(512), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
