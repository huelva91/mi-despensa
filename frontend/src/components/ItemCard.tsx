import React, { useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { CATEGORIES, type ShoppingItem } from "../types";

interface Props {
  item: ShoppingItem;
  onToggle: (item: ShoppingItem) => Promise<void>;
  onUpdate: (
    item: ShoppingItem,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category">>
  ) => Promise<void>;
  onDelete: (item: ShoppingItem) => Promise<void>;
}

export function ItemCard({ item, onToggle, onUpdate, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [spec, setSpec] = useState(item.specification);
  const [category, setCategory] = useState(item.category);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onUpdate(item, {
      name: name.trim(),
      specification: spec.trim(),
      category,
    });
    setEditing(false);
  }

  if (editing) {
    return (
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-slate-900 border border-emerald-500/60 p-3 flex flex-col gap-2"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
        />
        <input
          type="text"
          value={spec}
          onChange={(e) => setSpec(e.target.value)}
          placeholder="Cantidad o nota (ej. 2 litros)"
          className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs text-slate-300 focus:outline-none"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex justify-end gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            type="submit"
            className="p-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            <Check className="w-4 h-4" />
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`group relative rounded-2xl border p-3.5 transition select-none flex flex-col items-center text-center cursor-pointer active:scale-[0.97] ${
        item.is_purchased
          ? "bg-slate-900/40 border-slate-800/70 opacity-60 hover:opacity-90"
          : "bg-gradient-to-b from-slate-800/90 to-slate-900 border-slate-700/80 hover:border-emerald-500/60 shadow-md"
      }`}
      onClick={() => onToggle(item)}
    >
      <div
        className="absolute top-2 right-2 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          title="Editar"
          onClick={() => {
            setName(item.name);
            setSpec(item.specification);
            setCategory(item.category);
            setEditing(true);
          }}
          className="p-1 rounded-lg bg-slate-950/70 text-slate-400 hover:text-emerald-300 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Eliminar"
          onClick={() => onDelete(item)}
          className="p-1 rounded-lg bg-slate-950/70 text-slate-400 hover:text-rose-400 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <span className="text-3xl mb-1.5 leading-none">{item.icon}</span>
      <span
        className={`text-sm font-semibold leading-snug ${
          item.is_purchased ? "line-through text-slate-400" : "text-white"
        }`}
      >
        {item.name}
      </span>
      {item.specification && (
        <span className="mt-1 inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
          {item.specification}
        </span>
      )}
    </div>
  );
}
