import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CloudOff,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api, getWebSocketUrl } from "./api";
import { classifyLocalFallback } from "./catalog";
import { hapticLight, hapticMedium } from "./haptics";
import { BarcodeScannerModal } from "./components/BarcodeScannerModal";
import { FavoritesStrip } from "./components/FavoritesStrip";
import { ItemCard, PurchasedChip } from "./components/ItemCard";
import { ItemEditSheet } from "./components/ItemEditSheet";
import { ListSelector } from "./components/ListSelector";
import { LixtaLogo } from "./components/LixtaLogo";
import { LoginScreen } from "./components/LoginScreen";
import { QuickAddBar } from "./components/QuickAddBar";
import { RecipesModal } from "./components/RecipesModal";
import { SettingsModal } from "./components/SettingsModal";
import { ShareListModal } from "./components/ShareListModal";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { I18nProvider, useI18n } from "./context/I18nContext";
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  isNetworkOfflineError,
  loadCachedItems,
  loadCachedLists,
  loadOfflineQueue,
  saveCachedItems,
  saveCachedLists,
} from "./offline";
import {
  CATEGORIES,
  type FavoriteItem,
  type ShoppingItem,
  type ShoppingList,
} from "./types";

const GROUP_BY_CATEGORY_KEY = "mi_despensa_group_by_category";
const THEME_KEY = "mi_despensa_theme";
const KEEP_AWAKE_KEY = "mi_despensa_keep_awake";

function Dashboard() {
  const { t, translateCategory } = useI18n();
  const [lists, setLists] = useState<ShoppingList[]>(() => loadCachedLists());
  const [activeListId, setActiveListId] = useState<string | null>(
    () => loadCachedLists()[0]?.id ?? null
  );
  const [items, setItems] = useState<ShoppingItem[]>(() => {
    const firstId = loadCachedLists()[0]?.id;
    return firstId ? loadCachedItems(firstId) : [];
  });
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [queuedCount, setQueuedCount] = useState(() => loadOfflineQueue().length);
  const [wsConnected, setWsConnected] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showRecipes, setShowRecipes] = useState(false);
  const [showBarcode, setShowBarcode] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [zoomImage, setZoomImage] = useState<{ url: string; title: string } | null>(null);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [shareListId, setShareListId] = useState<string | null>(null);
  const [groupByCategory, setGroupByCategory] = useState<boolean>(
    () => localStorage.getItem(GROUP_BY_CATEGORY_KEY) === "true"
  );
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"
  );
  const [keepAwake, setKeepAwake] = useState<boolean>(
    () => localStorage.getItem(KEEP_AWAKE_KEY) === "true"
  );

  const activeListIdRef = useRef<string | null>(activeListId);
  activeListIdRef.current = activeListId;

  const handleToggleGroupByCategory = useCallback((enabled: boolean) => {
    setGroupByCategory(enabled);
    localStorage.setItem(GROUP_BY_CATEGORY_KEY, enabled ? "true" : "false");
  }, []);

  const handleToggleTheme = useCallback((nextTheme: "dark" | "light") => {
    setTheme(nextTheme);
    localStorage.setItem(THEME_KEY, nextTheme);
  }, []);

  const handleToggleKeepAwake = useCallback((enabled: boolean) => {
    setKeepAwake(enabled);
    localStorage.setItem(KEEP_AWAKE_KEY, enabled ? "true" : "false");
  }, []);

  // Aplicar tema claro/oscuro en <html>
  useEffect(() => {
    document.documentElement.classList.toggle("light-theme", theme === "light");
  }, [theme]);

  // Mantener pantalla encendida (Screen Wake Lock API) para ir por el súper
  useEffect(() => {
    if (!keepAwake) return;
    type WakeLockSentinel = { release: () => Promise<void> };
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> };
    };
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        sentinel = await nav.wakeLock!.request("screen");
      } catch {
        // ignore if denied or unsupported
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") acquire();
    };
    acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [keepAwake]);

  const loadLists = useCallback(async () => {
    const data = await api.getLists();
    setLists(data);
    saveCachedLists(data);
    setActiveListId((prev) => {
      if (prev && data.some((l) => l.id === prev)) return prev;
      return data[0]?.id ?? null;
    });
    return data;
  }, []);

  const loadItems = useCallback(async (listId: string) => {
    const data = await api.getItems(listId);
    setItems(data);
    saveCachedItems(listId, data);
    return data;
  }, []);

  const syncAll = useCallback(
    async (silent = false) => {
      if (!silent) setSyncing(true);
      try {
        const remaining = await flushOfflineQueue();
        setQueuedCount(remaining);
        const freshLists = await loadLists();
        const targetId = activeListIdRef.current || freshLists[0]?.id;
        if (targetId) {
          await loadItems(targetId);
        }
        api
          .getFavorites()
          .then(setFavorites)
          .catch(() => {});
        setOffline(false);
        setError(null);
      } catch (err) {
        if (isNetworkOfflineError(err)) {
          setOffline(true);
        } else {
          setError(err instanceof Error ? err.message : "Error de sincronización");
        }
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [loadItems, loadLists]
  );

  // Detectar enlace de invitación ?join=XXXX-XXXX al abrir la app
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get("join");
    if (!joinCode) return;

    params.delete("join");
    const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
    window.history.replaceState({}, "", cleanUrl);

    api
      .joinList(joinCode)
      .then(async (joined) => {
        await loadLists();
        setActiveListId(joined.id);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "No se pudo unir con el código")
      );
  }, [loadLists]);

  useEffect(() => {
    syncAll(true);
  }, [syncAll]);

  useEffect(() => {
    if (!activeListId) return;
    const cached = loadCachedItems(activeListId);
    if (cached.length > 0) {
      setItems(cached);
    }
    loadItems(activeListId).catch((err) => {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
      } else {
        setError(err instanceof Error ? err.message : "No se pudieron cargar los productos");
      }
    });
  }, [activeListId, loadItems]);

  // Escuchar vuelta de cobertura (modo offline -> online)
  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      syncAll(true);
    };
    const onOffline = () => {
      setOffline(true);
      setWsConnected(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [syncAll]);

  // WebSocket en tiempo real (reconexión automática + ping)
  useEffect(() => {
    let ws: WebSocket | null = null;
    let closedByCleanup = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let retryDelay = 1500;

    function connect() {
      const wsUrl = getWebSocketUrl();
      if (!wsUrl || closedByCleanup) return;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        setWsConnected(true);
        setOffline(false);
        retryDelay = 1500;
        if (loadOfflineQueue().length > 0) {
          syncAll(true);
        }
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send("ping");
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        if (event.data === "pong") return;
        try {
          const msg = JSON.parse(event.data) as { type?: string; list_id?: string };
          if (msg.type === "lists_changed") {
            loadLists().catch(() => {});
          }
          if (
            msg.type === "items_changed" ||
            msg.type === "list_updated" ||
            msg.type === "lists_changed"
          ) {
            loadLists().catch(() => {});
            const currentId = activeListIdRef.current;
            if (currentId && (!msg.list_id || msg.list_id === currentId)) {
              loadItems(currentId).catch(() => {});
            }
          }
        } catch {
          // ignore non-json frames
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) window.clearInterval(pingTimer);
        if (!closedByCleanup) {
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    }

    function scheduleReconnect() {
      if (closedByCleanup) return;
      reconnectTimer = window.setTimeout(() => {
        retryDelay = Math.min(retryDelay * 1.6, 15000);
        connect();
      }, retryDelay);
    }

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      ws?.close();
    };
  }, [loadItems, loadLists, syncAll]);

  // Refresco de respaldo suave cada 20s solo si el WebSocket está desconectado
  useEffect(() => {
    if (wsConnected) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        syncAll(true);
      }
    }, 20000);
    return () => window.clearInterval(interval);
  }, [wsConnected, syncAll]);

  const pendingItems = useMemo(
    () =>
      items
        .filter((i) => !i.is_purchased)
        .sort((a, b) => Number(b.is_urgent) - Number(a.is_urgent)),
    [items]
  );
  const purchasedItems = useMemo(() => items.filter((i) => i.is_purchased), [items]);

  const groupedPending = useMemo(() => {
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of pendingItems) {
      const list = groups.get(item.category) || [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries()).sort(([a, itemsA], [b, itemsB]) => {
      const urgentA = itemsA.some((i) => i.is_urgent) ? 0 : 1;
      const urgentB = itemsB.some((i) => i.is_urgent) ? 0 : 1;
      if (urgentA !== urgentB) return urgentA - urgentB;
      const ia = CATEGORIES.indexOf(a as (typeof CATEGORIES)[number]);
      const ib = CATEGORIES.indexOf(b as (typeof CATEGORIES)[number]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [pendingItems]);

  async function handleSmartAdd(text: string): Promise<ShoppingItem[]> {
    if (!activeListId) return [];
    setError(null);
    try {
      const res = await api.smartAddItems(activeListId, text);
      await syncAll(true);
      return res.added;
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
        const now = new Date().toISOString();
        const fallback = classifyLocalFallback(text);
        const optimistic: ShoppingItem = {
          id: `offline-${Date.now()}`,
          list_id: activeListId,
          name: text.trim().charAt(0).toUpperCase() + text.trim().slice(1),
          specification: "",
          category: fallback.category,
          icon: fallback.icon,
          is_purchased: false,
          is_urgent: false,
          created_at: now,
          updated_at: now,
        };
        setItems((prev) => {
          const next = [optimistic, ...prev];
          saveCachedItems(activeListId, next);
          return next;
        });
        setQueuedCount(
          enqueueOfflineAction({ type: "smart_add", listId: activeListId, text })
        );
        return [optimistic];
      }
      setError(err instanceof Error ? err.message : "No se pudo añadir el producto");
      return [];
    }
  }

  async function handleToggle(item: ShoppingItem) {
    if (!activeListId) return;
    hapticLight();
    const nextPurchased = !item.is_purchased;
    const patch = {
      is_purchased: nextPurchased,
      ...(nextPurchased ? { is_urgent: false } : {}),
    };

    setItems((prev) => {
      const next = prev.map((it) => (it.id === item.id ? { ...it, ...patch } : it));
      saveCachedItems(activeListId, next);
      return next;
    });

    try {
      await api.updateItem(activeListId, item.id, patch);
      await loadLists();
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
        setQueuedCount(
          enqueueOfflineAction({
            type: "update_item",
            listId: activeListId,
            itemId: item.id,
            patch,
          })
        );
      } else {
        setError(err instanceof Error ? err.message : "Error al actualizar producto");
      }
    }
  }

  async function handleUpdate(
    item: ShoppingItem,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category" | "is_urgent">>
  ) {
    if (!activeListId) return;
    if (patch.is_urgent !== undefined) {
      hapticMedium();
    } else if (patch.specification !== undefined) {
      hapticLight();
    }
    setItems((prev) => {
      const next = prev.map((it) => (it.id === item.id ? { ...it, ...patch } : it));
      saveCachedItems(activeListId, next);
      return next;
    });

    try {
      const updated = await api.updateItem(activeListId, item.id, patch);
      setItems((prev) => {
        const next = prev.map((it) => (it.id === item.id ? updated : it));
        saveCachedItems(activeListId, next);
        return next;
      });
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
        setQueuedCount(
          enqueueOfflineAction({
            type: "update_item",
            listId: activeListId,
            itemId: item.id,
            patch,
          })
        );
      } else {
        setError(err instanceof Error ? err.message : "Error al editar producto");
      }
    }
  }

  async function handleDeleteItem(item: ShoppingItem) {
    if (!activeListId) return;
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== item.id);
      saveCachedItems(activeListId, next);
      return next;
    });
    try {
      await api.deleteItem(activeListId, item.id);
      await loadLists();
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
        setQueuedCount(
          enqueueOfflineAction({
            type: "delete_item",
            listId: activeListId,
            itemId: item.id,
          })
        );
      } else {
        setError(err instanceof Error ? err.message : "Error al eliminar producto");
      }
    }
  }

  async function handleClearPurchased() {
    if (!activeListId) return;
    setItems((prev) => {
      const next = prev.filter((it) => !it.is_purchased);
      saveCachedItems(activeListId, next);
      return next;
    });
    try {
      await api.clearPurchased(activeListId);
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        setOffline(true);
        setQueuedCount(
          enqueueOfflineAction({ type: "clear_purchased", listId: activeListId })
        );
      }
    }
  }

  async function handleCreateList(name: string, icon: string) {
    const created = await api.createList(name, icon);
    await loadLists();
    setActiveListId(created.id);
  }

  async function handleDeleteList(listId: string) {
    await api.deleteList(listId);
    await loadLists();
  }

  async function handleJoinList(code: string) {
    setError(null);
    try {
      const joined = await api.joinList(code);
      await loadLists();
      setActiveListId(joined.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código de invitación inválido");
    }
  }

  async function handleQuickAddFavorite(fav: FavoriteItem) {
    if (!activeListId) return;
    setError(null);
    try {
      await api.addSingleItem(activeListId, {
        name: fav.name,
        specification: fav.specification,
        category: fav.category,
        icon: fav.icon,
      });
      await syncAll(true);
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        await handleSmartAdd(
          fav.specification ? `${fav.specification} de ${fav.name}` : fav.name
        );
      } else {
        setError(err instanceof Error ? err.message : "No se pudo añadir el favorito");
      }
    }
  }

  const activeList = lists.find((l) => l.id === activeListId);
  const activeListName = activeList?.name || t.defaultListName;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Cabecera minimalista de una sola línea (Visual Grid Pro) */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-md border-b border-slate-900">
        <div className="max-w-3xl mx-auto px-3.5 h-15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <LixtaLogo className="w-9 h-9 rounded-xl shadow-sm shrink-0" />
            <ListSelector
              lists={lists}
              activeListId={activeListId}
              onSelect={setActiveListId}
              onCreate={handleCreateList}
              onDelete={handleDeleteList}
              onShare={setShareListId}
              onJoin={handleJoinList}
            />
            <button
              type="button"
              onClick={() => syncAll(false)}
              title={wsConnected && !offline ? t.liveSyncTitle : t.syncNowTitle}
              className="hidden xs:inline-flex sm:inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-semibold text-emerald-400 cursor-pointer shrink-0"
            >
              {syncing ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    wsConnected && !offline ? "bg-emerald-400" : "bg-slate-500"
                  }`}
                />
              )}
              <span>{t.liveBadge}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeListId && (
              <button
                type="button"
                onClick={() => setShareListId(activeListId)}
                title={t.shareListTitle}
                className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl bg-slate-900/70 border border-slate-800/80 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40 transition cursor-pointer"
              >
                <Users className="w-5 h-5" />
                {activeList && activeList.member_count > 1 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                    {activeList.member_count}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRecipes(true)}
              title={t.recipesTitle}
              className="inline-flex items-center justify-center gap-1.5 min-w-[44px] h-11 px-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 text-xs font-medium text-slate-200 hover:text-emerald-300 hover:border-emerald-500/40 transition cursor-pointer"
            >
              <BookOpen className="w-5 h-5 text-emerald-400" />
              <span className="hidden sm:inline">{t.recipesButton}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              title={t.settingsTitle}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-slate-900/70 border border-slate-800/80 text-slate-300 hover:text-white hover:border-slate-700 transition cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3.5 pt-3.5 pb-12">
        {offline && (
          <div className="mb-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <CloudOff className="w-4 h-4 shrink-0" />
              {t.offlineBanner}
              {queuedCount > 0 ? t.offlinePending(queuedCount) : ""}
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <QuickAddBar
          items={items}
          onAdd={handleSmartAdd}
          onOpenBarcode={() => setShowBarcode(true)}
          disabled={!activeListId}
        />

        {pendingItems.length === 0 ? (
          <div className="mb-5 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 py-3.5 px-4 flex items-center gap-3 text-left">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <p className="text-xs text-slate-400 leading-snug">
              <strong className="text-slate-100 font-semibold">{t.emptyTitle}.</strong>{" "}
              {t.emptyHintPrefix}{" "}
              <span className="text-emerald-400">{t.emptyAlexaExample}</span>
            </p>
          </div>
        ) : groupByCategory ? (
          <div className="space-y-6 mb-6">
            {groupedPending.map(([category, catItems]) => (
              <section key={category}>
                <div className="flex items-center justify-between mb-2.5 px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {translateCategory(category)}
                  </h2>
                  <span className="text-xs text-slate-500">{catItems.length}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {catItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      onToggle={handleToggle}
                      onEdit={setEditingItem}
                      onZoomImage={setZoomImage}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 mb-6">
            {pendingItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onToggle={handleToggle}
                onEdit={setEditingItem}
                onZoomImage={setZoomImage}
              />
            ))}
          </div>
        )}

        <FavoritesStrip
          favorites={favorites}
          pendingItems={pendingItems}
          onQuickAdd={handleQuickAddFavorite}
        />

        {purchasedItems.length > 0 && (
          <section className="mt-5 pt-4 border-t border-slate-900">
            <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t.purchasedHeader(purchasedItems.length)}
              </h2>
              <button
                type="button"
                onClick={handleClearPurchased}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium text-slate-300 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.clearPurchased}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {purchasedItems.map((item) => (
                <PurchasedChip
                  key={item.id}
                  item={item}
                  onToggle={handleToggle}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {editingItem && (
        <ItemEditSheet
          item={editingItem}
          onSave={handleUpdate}
          onItemReplaced={(updated) => {
            setItems((prev) => {
              const next = prev.map((it) => (it.id === updated.id ? updated : it));
              if (activeListId) saveCachedItems(activeListId, next);
              return next;
            });
            setEditingItem(updated);
          }}
          onZoomImage={setZoomImage}
          onDelete={handleDeleteItem}
          onClose={() => setEditingItem(null)}
        />
      )}

      {zoomImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setZoomImage(null)}
        >
          <div className="w-full max-w-lg flex items-center justify-between mb-3">
            <p className="text-base font-bold text-white truncate pr-3">{zoomImage.title}</p>
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="w-11 h-11 rounded-2xl bg-slate-900/90 border border-slate-700 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={zoomImage.url}
            alt={zoomImage.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[78dvh] rounded-3xl object-contain shadow-2xl border border-slate-800 bg-slate-950"
          />
        </div>
      )}

      {showSettings && (
        <SettingsModal
          groupByCategory={groupByCategory}
          onToggleGroupByCategory={handleToggleGroupByCategory}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          keepAwake={keepAwake}
          onToggleKeepAwake={handleToggleKeepAwake}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showRecipes && (
        <RecipesModal
          activeListId={activeListId}
          activeListName={activeListName}
          onApplied={() => syncAll(true)}
          onClose={() => setShowRecipes(false)}
        />
      )}

      {showBarcode && (
        <BarcodeScannerModal
          activeListId={activeListId}
          onAdded={() => syncAll(true)}
          onClose={() => setShowBarcode(false)}
        />
      )}

      {shareListId && (
        <ShareListModal
          listId={shareListId}
          onChanged={async () => {
            await loadLists();
          }}
          onClose={() => setShareListId(null)}
        />
      )}
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
        <LixtaLogo className="w-12 h-12 rounded-2xl animate-pulse" />
        <span>{t.loadingApp}</span>
      </div>
    );
  }
  return user ? <Dashboard /> : <LoginScreen />;
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <RootRouter />
      </AuthProvider>
    </I18nProvider>
  );
}
