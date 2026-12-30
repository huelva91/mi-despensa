/**
 * Caché local y cola de sincronización offline para supermercados sin cobertura.
 */

import { api, ApiError } from "./api";
import type { ShoppingItem, ShoppingList } from "./types";

const LISTS_CACHE_KEY = "mi_despensa_cache_lists";
const ITEMS_CACHE_PREFIX = "mi_despensa_cache_items_";
const OFFLINE_QUEUE_KEY = "mi_despensa_offline_queue";

export type OfflineAction =
  | { type: "smart_add"; listId: string; text: string }
  | {
      type: "update_item";
      listId: string;
      itemId: string;
      patch: Partial<
        Pick<
          ShoppingItem,
          "name" | "specification" | "category" | "icon" | "is_purchased" | "is_urgent"
        >
      >;
    }
  | { type: "delete_item"; listId: string; itemId: string }
  | { type: "clear_purchased"; listId: string };

export function saveCachedLists(lists: ShoppingList[]): void {
  try {
    localStorage.setItem(LISTS_CACHE_KEY, JSON.stringify(lists));
  } catch {
    // ignore quota errors
  }
}

export function loadCachedLists(): ShoppingList[] {
  try {
    const raw = localStorage.getItem(LISTS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as ShoppingList[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedItems(listId: string, items: ShoppingItem[]): void {
  try {
    localStorage.setItem(`${ITEMS_CACHE_PREFIX}${listId}`, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function loadCachedItems(listId: string): ShoppingItem[] {
  try {
    const raw = localStorage.getItem(`${ITEMS_CACHE_PREFIX}${listId}`);
    return raw ? (JSON.parse(raw) as ShoppingItem[]) : [];
  } catch {
    return [];
  }
}

export function loadOfflineQueue(): OfflineAction[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineAction[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue: OfflineAction[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function enqueueOfflineAction(action: OfflineAction): number {
  const queue = loadOfflineQueue();
  queue.push(action);
  saveOfflineQueue(queue);
  return queue.length;
}

export function isNetworkOfflineError(err: unknown): boolean {
  if (!navigator.onLine) return true;
  if (err instanceof ApiError && err.status === 0) return true;
  return false;
}

/**
 * Reenvía las acciones pendientes en orden cuando vuelve la conexión.
 * Devuelve el número de acciones que siguen pendientes (0 = todo sincronizado).
 */
export async function flushOfflineQueue(): Promise<number> {
  const queue = loadOfflineQueue();
  if (queue.length === 0) return 0;

  const remaining: OfflineAction[] = [];
  let abortedForNetwork = false;

  for (let i = 0; i < queue.length; i++) {
    const action = queue[i];
    if (abortedForNetwork) {
      remaining.push(action);
      continue;
    }

    try {
      if (action.type === "smart_add") {
        await api.smartAddItems(action.listId, action.text);
      } else if (action.type === "update_item") {
        if (!action.itemId.startsWith("offline-")) {
          await api.updateItem(action.listId, action.itemId, action.patch);
        }
      } else if (action.type === "delete_item") {
        if (!action.itemId.startsWith("offline-")) {
          await api.deleteItem(action.listId, action.itemId);
        }
      } else if (action.type === "clear_purchased") {
        await api.clearPurchased(action.listId);
      }
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        abortedForNetwork = true;
        remaining.push(action);
      }
      // Si es 404/400 (ej. producto ya borrado por otro miembro), descartamos la acción obsoleta
    }
  }

  saveOfflineQueue(remaining);
  return remaining.length;
}
