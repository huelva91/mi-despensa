import type {
  AuthConfig,
  ShoppingItem,
  ShoppingList,
  TokenResponse,
  User,
} from "./types";

const TOKEN_STORAGE_KEY = "mi_despensa_token";
const SERVER_URL_STORAGE_KEY = "mi_despensa_server_url";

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
  const saved = (localStorage.getItem(SERVER_URL_STORAGE_KEY) || "").trim();
  if (saved) {
    return saved.replace(/\/+$/, "");
  }
  const envUrl = (import.meta.env.VITE_API_URL || "").trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }
  // En navegador web usa el mismo origen (Nginx hace proxy de /api)
  return "";
}

export function saveServerUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, "");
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
  const token = getSavedToken();

  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      "No se pudo conectar con el servidor. Revisa la URL de tu Raspberry Pi."
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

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

  return data as T;
}

export const api = {
  getAuthConfig: () => request<AuthConfig>("/api/auth/config"),

  login: (username: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  register: (username: string, password: string, displayName?: string, email?: string) =>
    request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username,
        password,
        display_name: displayName || undefined,
        email: email || undefined,
      }),
    }),

  loginWithGoogle: (idToken: string) =>
    request<TokenResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token: idToken }),
    }),

  getMe: () => request<User>("/api/auth/me"),

  getLists: () => request<ShoppingList[]>("/api/lists"),

  createList: (name: string, icon = "🛒", color = "#10b981") =>
    request<ShoppingList>("/api/lists", {
      method: "POST",
      body: JSON.stringify({ name, icon, color }),
    }),

  deleteList: (listId: string) =>
    request<void>(`/api/lists/${listId}`, { method: "DELETE" }),

  getItems: (listId: string) =>
    request<ShoppingItem[]>(`/api/lists/${listId}/items`),

  smartAddItems: (listId: string, text: string) =>
    request<{ added: ShoppingItem[] }>(`/api/lists/${listId}/items/smart`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  updateItem: (
    listId: string,
    itemId: string,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category" | "icon" | "is_purchased">>
  ) =>
    request<ShoppingItem>(`/api/lists/${listId}/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  deleteItem: (listId: string, itemId: string) =>
    request<void>(`/api/lists/${listId}/items/${itemId}`, {
      method: "DELETE",
    }),

  clearPurchased: (listId: string) =>
    request<void>(`/api/lists/${listId}/purchased`, {
      method: "DELETE",
    }),
};
