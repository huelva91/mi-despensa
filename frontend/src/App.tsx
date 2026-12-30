import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Settings, ShoppingBasket, Trash2 } from "lucide-react";
import { api } from "./api";
import { ItemCard } from "./components/ItemCard";
import { ListSelector } from "./components/ListSelector";
import { LoginScreen } from "./components/LoginScreen";
import { QuickAddBar } from "./components/QuickAddBar";
import { SettingsModal } from "./components/SettingsModal";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CATEGORIES, type ShoppingItem, type ShoppingList } from "./types";

const GROUP_BY_CATEGORY_KEY = "mi_despensa_group_by_category";

function Dashboard() {
  const { user } = useAuth();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [groupByCategory, setGroupByCategory] = useState<boolean>(
    () => localStorage.getItem(GROUP_BY_CATEGORY_KEY) === "true"
  );

  const handleToggleGroupByCategory = useCallback((enabled: boolean) => {
    setGroupByCategory(enabled);
    localStorage.setItem(GROUP_BY_CATEGORY_KEY, enabled ? "true" : "false");
  }, []);

  const loadLists = useCallback(async () => {
    const data = await api.getLists();
    setLists(data);
    setActiveListId((prev) => {
      if (prev && data.some((l) => l.id === prev)) return prev;
      return data[0]?.id ?? null;
    });
  }, []);

  const loadItems = useCallback(async (listId: string) => {
    const data = await api.getItems(listId);
    setItems(data);
  }, []);

  const syncAll = useCallback(
    async (silent = false) => {
      if (!silent) setSyncing(true);
      try {
        await loadLists();
        if (activeListId) {
          await loadItems(activeListId);
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error de sincronización");
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [activeListId, loadItems, loadLists]
  );

  useEffect(() => {
    loadLists().catch((err) =>
      setError(err instanceof Error ? err.message : "No se pudieron cargar las listas")
    );
  }, [loadLists]);

  useEffect(() => {
    if (!activeListId) return;
    loadItems(activeListId).catch((err) =>
      setError(err instanceof Error ? err.message : "No se pudieron cargar los productos")
    );
  }, [activeListId, loadItems]);

  // Sincronización periódica (los productos dictados a Alexa aparecen solos)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        syncAll(true);
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [syncAll]);

  const pendingItems = useMemo(() => items.filter((i) => !i.is_purchased), [items]);
  const purchasedItems = useMemo(() => items.filter((i) => i.is_purchased), [items]);

  const groupedPending = useMemo(() => {
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of pendingItems) {
      const list = groups.get(item.category) || [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      const ia = CATEGORIES.indexOf(a as (typeof CATEGORIES)[number]);
      const ib = CATEGORIES.indexOf(b as (typeof CATEGORIES)[number]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [pendingItems]);

  async function handleSmartAdd(text: string): Promise<ShoppingItem[]> {
    if (!activeListId) return [];
    setError(null);
    const res = await api.smartAddItems(activeListId, text);
    await syncAll(true);
    return res.added;
  }

  async function handleToggle(item: ShoppingItem) {
    if (!activeListId) return;
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, is_purchased: !it.is_purchased } : it
      )
    );
    await api.updateItem(activeListId, item.id, { is_purchased: !item.is_purchased });
    await loadLists();
  }

  async function handleUpdate(
    item: ShoppingItem,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category">>
  ) {
    if (!activeListId) return;
    const updated = await api.updateItem(activeListId, item.id, patch);
    setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
  }

  async function handleDeleteItem(item: ShoppingItem) {
    if (!activeListId) return;
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    await api.deleteItem(activeListId, item.id);
    await loadLists();
  }

  async function handleClearPurchased() {
    if (!activeListId) return;
    await api.clearPurchased(activeListId);
    setItems((prev) => prev.filter((it) => !it.is_purchased));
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-md border-b border-slate-900">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShoppingBasket className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-white">Mi Despensa</h1>
              <p className="text-[11px] text-slate-400">
                Hola, {user?.display_name || user?.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => syncAll(false)}
              title="Sincronizar ahora"
              className="p-2 rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-slate-900 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin text-emerald-400" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              title="Ajustes"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900 transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 pb-20">
        {error && (
          <div className="mb-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <ListSelector
          lists={lists}
          activeListId={activeListId}
          onSelect={setActiveListId}
          onCreate={handleCreateList}
          onDelete={handleDeleteList}
        />

        <QuickAddBar items={items} onAdd={handleSmartAdd} disabled={!activeListId} />

        {pendingItems.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-800 py-14 px-6 text-center">
            <p className="text-4xl mb-3">🛒</p>
            <p className="text-base font-semibold text-slate-200">Tu lista está vacía</p>
            <p className="text-sm text-slate-400 mt-1">
              Escribe varios productos arriba o pídeselo a Alexa:{" "}
              <span className="text-emerald-400">
                "Alexa, dile a mi despensa que añada leche y pan"
              </span>
            </p>
          </div>
        ) : groupByCategory ? (
          <div className="space-y-6">
            {groupedPending.map(([category, catItems]) => (
              <section key={category}>
                <div className="flex items-center justify-between mb-2.5 px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {category}
                  </h2>
                  <span className="text-xs text-slate-500">{catItems.length}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {catItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      onToggle={handleToggle}
                      onUpdate={handleUpdate}
                      onDelete={handleDeleteItem}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {pendingItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onToggle={handleToggle}
                onUpdate={handleUpdate}
                onDelete={handleDeleteItem}
              />
            ))}
          </div>
        )}

        {purchasedItems.length > 0 && (
          <section className="mt-10 pt-6 border-t border-slate-900">
            <div className="flex items-center justify-between mb-3 px-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Comprado recientemente ({purchasedItems.length}) — toca para volver a añadir
              </h2>
              <button
                type="button"
                onClick={handleClearPurchased}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpiar
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {purchasedItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  onToggle={handleToggle}
                  onUpdate={handleUpdate}
                  onDelete={handleDeleteItem}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {showSettings && (
        <SettingsModal
          groupByCategory={groupByCategory}
          onToggleGroupByCategory={handleToggleGroupByCategory}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Cargando Mi Despensa...
      </div>
    );
  }
  return user ? <Dashboard /> : <LoginScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );
}
