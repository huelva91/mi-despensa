import { Capacitor } from "@capacitor/core";
import type {
  AuthConfig,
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
  // En navegador web usa el mismo origen
  return "";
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
      "Configura primero la URL del servidor (ej. http://192.168.1.128:8081)."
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
        `Tiempo de espera agotado conectando con ${baseUrl || "el servidor"}. Comprueba que estás en el mismo Wi-Fi.`
      );
    }
    throw new ApiError(
      0,
      `No se pudo conectar con ${baseUrl || "el servidor"}. Revisa el Wi-Fi y la URL del servidor.`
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

  // Evita que un fallback HTML (ej. index.html de Capacitor localhost) pase como respuesta JSON válida
  if (
    typeof data !== "object" ||
    data === null ||
    (contentType && !contentType.toLowerCase().includes("json"))
  ) {
    throw new ApiError(
      502,
      `Respuesta inesperada de ${baseUrl || "localhost"} (no es JSON). Revisa la URL del servidor en "Servidor".`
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
    patch: Partial<
      Pick<ShoppingItem, "name" | "specification" | "category" | "icon" | "is_purchased">
    >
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
