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
  created_at: string;
}

export interface ShoppingItem {
  id: string;
  list_id: string;
  name: string;
  specification: string;
  category: string;
  icon: string;
  is_purchased: boolean;
  created_at: string;
  updated_at: string;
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
