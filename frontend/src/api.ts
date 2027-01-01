import { Capacitor } from "@capacitor/core";
import type {
  AuthConfig,
  BarcodeLookup,
  FavoriteItem,
  ListInvite,
  ListShareInfo,
  RecipePack,
  ShoppingItem,
  ShoppingList,
  TokenResponse,
  User,
} from "./types";

const TOKEN_STORAGE_KEY = "mi_despensa_token";
const SERVER_URL_STORAGE_KEY = "mi_despensa_server_url";
const DEFAULT_NATIVE_API_URL = "https://pihole.tail07848c.ts.net";
const REQUEST_TIMEOUT_MS = 8000;

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export function getSavedToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function saveToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getServerUrl(): string {
  const saved = normalizeServerUrl(localStorage.getItem(SERVER_URL_STORAGE_KEY) || "");
  if (saved) {
    return saved;
  }
  const envUrl = normalizeServerUrl(import.meta.env.VITE_API_URL || "");
  if (envUrl) {
    return envUrl;
  }
  if (isNativeApp()) {
    return DEFAULT_NATIVE_API_URL;
  }
  return "";
}

export function getWebSocketUrl(): string | null {
  const token = getSavedToken();
  if (!token) return null;

  const base = getServerUrl();
  let wsBase: string;
  if (base) {
    wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  } else {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    wsBase = `${proto}//${window.location.host}`;
  }
  return `${wsBase}/api/ws?token=${encodeURIComponent(token)}`;
}

export function saveServerUrl(url: string): void {
  const clean = normalizeServerUrl(url);
  if (clean) {
    localStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(SERVER_URL_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getServerUrl();
  if (isNativeApp() && !baseUrl) {
    throw new ApiError(
      0,
      "Configura primero la URL del servidor (ej. https://pihole.tail07848c.ts.net)."
    );
  }

  const token = getSavedToken();
  const headers: Record<string, string> = {};
  if (options.headers) {
    const h = new Headers(options.headers);
    h.forEach((v, k) => {
      headers[k] = v;
    });
  }
  if (options.body && !headers["content-type"] && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  const fullUrl = `${baseUrl}${path}`;
  try {
    response = await fetch(fullUrl, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        0,
        `Tiempo de espera agotado conectando con ${baseUrl || "el servidor"}.`
      );
    }
    throw new ApiError(
      0,
      `Sin conexión con ${baseUrl || "el servidor"}.`
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const detail =
      typeof data === "object" && data !== null && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Error HTTP ${response.status}`;
    throw new ApiError(response.status, detail);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    (contentType && !contentType.toLowerCase().includes("json"))
  ) {
    throw new ApiError(
      502,
      `Respuesta inesperada de ${baseUrl || "localhost"} (no es JSON).`
    );
  }

  return data as T;
}

export const api = {
  checkHealth: () => request<{ status: string; app: string }>("/api/health"),

  getAuthConfig: () => request<AuthConfig>("/api/auth/config"),

  login: async (username: string, password: string) => {
    const res = await request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    if (!res?.access_token || !res?.user) {
      throw new ApiError(502, "El servidor no devolvió un token válido.");
    }
    return res;
  },

  register: async (
    username: string,
    password: string,
    displayName?: string,
    email?: string
  ) => {
    const res = await request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username,
        password,
        display_name: displayName || undefined,
        email: email || undefined,
      }),
    });
    if (!res?.access_token || !res?.user) {
      throw new ApiError(502, "El servidor no devolvió un token válido.");
    }
    return res;
  },

  loginWithGoogle: async (idToken: string) => {
    const res = await request<TokenResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token: idToken }),
    });
    if (!res?.access_token || !res?.user) {
      throw new ApiError(502, "El servidor no devolvió un token válido.");
    }
    return res;
  },

  getMe: () => request<User>("/api/auth/me"),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ status: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    }),

  getLists: () => request<ShoppingList[]>("/api/lists"),

  createList: (name: string, icon = "🛒", color = "#10b981") =>
    request<ShoppingList>("/api/lists", {
      method: "POST",
      body: JSON.stringify({ name, icon, color }),
    }),

  deleteList: (listId: string) =>
    request<void>(`/api/lists/${listId}`, { method: "DELETE" }),

  getShareInfo: (listId: string) =>
    request<ListShareInfo>(`/api/lists/${listId}/share`),

  createInvite: (listId: string) =>
    request<ListInvite>(`/api/lists/${listId}/invite`, { method: "POST" }),

  joinList: (code: string) =>
    request<ShoppingList>("/api/lists/join", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  removeMember: (listId: string, userId: string) =>
    request<void>(`/api/lists/${listId}/members/${userId}`, {
      method: "DELETE",
    }),

  getItems: (listId: string) =>
    request<ShoppingItem[]>(`/api/lists/${listId}/items`),

  getFavorites: () => request<FavoriteItem[]>("/api/lists/favorites"),

  addSingleItem: (
    listId: string,
    payload: {
      name: string;
      specification?: string;
      category?: string;
      icon?: string;
      image_url?: string | null;
      is_urgent?: boolean;
    }
  ) =>
    request<ShoppingItem>(`/api/lists/${listId}/items`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  smartAddItems: (listId: string, text: string) =>
    request<{ added: ShoppingItem[] }>(`/api/lists/${listId}/items/smart`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  updateItem: (
    listId: string,
    itemId: string,
    patch: Partial<
      Pick<
        ShoppingItem,
        "name" | "specification" | "category" | "icon" | "image_url" | "is_purchased" | "is_urgent"
      >
    >
  ) =>
    request<ShoppingItem>(`/api/lists/${listId}/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  uploadItemImage: (listId: string, itemId: string, imageData: string) =>
    request<ShoppingItem>(`/api/lists/${listId}/items/${itemId}/image`, {
      method: "POST",
      body: JSON.stringify({ image_data: imageData }),
    }),

  deleteItemImage: (listId: string, itemId: string) =>
    request<ShoppingItem>(`/api/lists/${listId}/items/${itemId}/image`, {
      method: "DELETE",
    }),

  deleteItem: (listId: string, itemId: string) =>
    request<void>(`/api/lists/${listId}/items/${itemId}`, {
      method: "DELETE",
    }),

  clearPurchased: (listId: string) =>
    request<void>(`/api/lists/${listId}/purchased`, {
      method: "DELETE",
    }),

  getRecipes: () => request<RecipePack[]>("/api/recipes"),

  createRecipe: (name: string, icon: string, ingredientsText: string) =>
    request<RecipePack>("/api/recipes", {
      method: "POST",
      body: JSON.stringify({ name, icon, ingredients_text: ingredientsText }),
    }),

  deleteRecipe: (recipeId: string) =>
    request<void>(`/api/recipes/${recipeId}`, { method: "DELETE" }),

  applyRecipe: (recipeId: string, listId: string) =>
    request<{ added: ShoppingItem[] }>(`/api/recipes/${recipeId}/apply`, {
      method: "POST",
      body: JSON.stringify({ list_id: listId }),
    }),

  lookupBarcode: (code: string) =>
    request<BarcodeLookup>(`/api/barcode/${encodeURIComponent(code)}`),
};
