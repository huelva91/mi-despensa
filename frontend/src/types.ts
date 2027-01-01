export interface User {
  id: string;
  username: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  has_google: boolean;
}

export interface AuthConfig {
  google_enabled: boolean;
  google_client_id: string;
  app_name: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ShoppingList {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_default: boolean;
  pending_count: number;
  member_count: number;
  role: string;
  created_at: string;
}

export interface ListMember {
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role: string;
}

export interface ListInvite {
  code: string;
  expires_at: string;
}

export interface ListShareInfo {
  list_id: string;
  list_name: string;
  my_role: string;
  members: ListMember[];
  active_invite: ListInvite | null;
}

export interface ShoppingItem {
  id: string;
  list_id: string;
  name: string;
  specification: string;
  category: string;
  icon: string;
  image_url?: string | null;
  is_purchased: boolean;
  is_urgent: boolean;
  created_at: string;
  updated_at: string;
}

export interface FavoriteItem {
  name: string;
  specification: string;
  category: string;
  icon: string;
  times_added: number;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  specification: string;
  category: string;
  icon: string;
}

export interface RecipePack {
  id: string;
  name: string;
  icon: string;
  ingredients: RecipeIngredient[];
  created_at: string;
}

export interface BarcodeLookup {
  barcode: string;
  found: boolean;
  name: string;
  brand: string;
  specification: string;
  category: string;
  icon: string;
  image_url: string | null;
}

export const CATEGORIES = [
  "Frutas y Verduras",
  "Panadería",
  "Lácteos y Huevos",
  "Carnes y Pescados",
  "Despensa",
  "Bebidas",
  "Congelados",
  "Limpieza y Hogar",
  "Higiene",
  "Otros",
] as const;
