"""Esquemas Pydantic v2 de entrada/salida de la API REST."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    email: Optional[str] = None
    display_name: str
    avatar_url: Optional[str] = None
    has_google: bool = False


class AuthConfigOut(BaseModel):
    google_enabled: bool
    google_client_id: str = ""
    app_name: str


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=80)
    password: str = Field(min_length=4, max_length=128)
    email: Optional[str] = Field(default=None, max_length=255)
    display_name: Optional[str] = Field(default=None, max_length=120)


class GoogleLoginRequest(BaseModel):
    id_token: str = Field(min_length=10)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(default="", max_length=128)
    new_password: str = Field(min_length=4, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ShoppingListCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    icon: str = Field(default="🛒", max_length=16)
    color: str = Field(default="#10b981", max_length=20)


class ShoppingListUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    icon: Optional[str] = Field(default=None, max_length=16)
    color: Optional[str] = Field(default=None, max_length=20)
    is_default: Optional[bool] = None


class ShoppingListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    icon: str
    color: str
    is_default: bool
    pending_count: int = 0
    member_count: int = 1
    role: str = "owner"
    created_at: datetime


class ListMemberOut(BaseModel):
    user_id: str
    username: str
    display_name: str
    avatar_url: Optional[str] = None
    role: str


class ListInviteOut(BaseModel):
    code: str
    expires_at: datetime


class ListShareInfoOut(BaseModel):
    list_id: str
    list_name: str
    my_role: str
    members: List[ListMemberOut]
    active_invite: Optional[ListInviteOut] = None


class JoinListRequest(BaseModel):
    code: str = Field(min_length=4, max_length=32)


class ShoppingItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    specification: str = Field(default="", max_length=160)
    category: Optional[str] = Field(default=None, max_length=60)
    icon: Optional[str] = Field(default=None, max_length=16)
    image_url: Optional[str] = Field(default=None, max_length=500)
    is_urgent: bool = False


class SmartAddRequest(BaseModel):
    """Permite añadir uno o varios productos con lenguaje natural en español."""

    text: str = Field(min_length=1, max_length=500)


class ShoppingItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    specification: Optional[str] = Field(default=None, max_length=160)
    category: Optional[str] = Field(default=None, max_length=60)
    icon: Optional[str] = Field(default=None, max_length=16)
    image_url: Optional[str] = Field(default=None, max_length=500)
    is_purchased: Optional[bool] = None
    is_urgent: Optional[bool] = None


class ItemImageUploadRequest(BaseModel):
    image_data: str = Field(min_length=20, max_length=4_500_000)


class ShoppingItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    list_id: str
    name: str
    specification: str
    category: str
    icon: str
    image_url: Optional[str] = None
    is_purchased: bool
    is_urgent: bool = False
    created_at: datetime
    updated_at: datetime


class SmartAddResponse(BaseModel):
    added: List[ShoppingItemOut]


class FavoriteItemOut(BaseModel):
    name: str
    specification: str
    category: str
    icon: str
    times_added: int


class RecipeIngredientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    specification: str
    category: str
    icon: str


class RecipePackCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    icon: str = Field(default="🍳", max_length=16)
    ingredients_text: str = Field(min_length=1, max_length=1500)


class RecipePackOut(BaseModel):
    id: str
    name: str
    icon: str
    ingredients: List[RecipeIngredientOut]
    created_at: datetime


class ApplyRecipeRequest(BaseModel):
    list_id: str


class BarcodeLookupOut(BaseModel):
    barcode: str
    found: bool
    name: str = ""
    brand: str = ""
    specification: str = ""
    category: str = "Otros"
    icon: str = "🛍️"
    image_url: Optional[str] = None
