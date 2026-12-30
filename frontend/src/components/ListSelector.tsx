import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { ShoppingList } from "../types";

interface Props {
  lists: ShoppingList[];
  activeListId: string | null;
  onSelect: (id: string) => void;
  onCreate: (name: string, icon: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMOJI_CHOICES = ["🛒", "🏪", "💊", "🥬", "🥩", "🏠", "🐾", "🎉"];

export function ListSelector({
  lists,
  activeListId,
  onSelect,
  onCreate,
  onDelete,
}: Props) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🛒");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), icon);
    setName("");
    setCreating(false);
  }

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {lists.map((lst) => {
          const active = lst.id === activeListId;
          return (
            <div key={lst.id} className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => onSelect(lst.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20"
                    : "bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700"
                }`}
              >
                <span>{lst.icon}</span>
                <span>{lst.name}</span>
                {lst.pending_count > 0 && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                      active
                        ? "bg-slate-950/20 text-slate-950"
                        : "bg-slate-800 text-emerald-400"
                    }`}
                  >
                    {lst.pending_count}
                  </span>
                )}
              </button>

              {active && lists.length > 1 && (
                <button
                  type="button"
                  title="Eliminar lista"
                  onClick={() => {
                    if (window.confirm(`¿Eliminar la lista "${lst.name}"?`)) {
                      onDelete(lst.id);
                    }
                  }}
                  className="ml-1 p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-slate-900 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-2xl text-sm text-slate-400 hover:text-emerald-300 bg-slate-900/60 border border-dashed border-slate-700 hover:border-emerald-500/50 transition cursor-pointer"
        >
          {creating ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>Nueva</span>
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="mt-2.5 p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-2"
        >
          <div className="flex gap-1">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIcon(em)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-base cursor-pointer ${
                  icon === em
                    ? "bg-emerald-500/25 ring-1 ring-emerald-400"
                    : "hover:bg-slate-800"
                }`}
              >
                {em}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Farmacia, Mercadona..."
            className="flex-1 min-w-[160px] rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Crear
          </button>
        </form>
      )}
    </div>
  );
}
