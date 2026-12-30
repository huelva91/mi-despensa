import React, { useState } from "react";
import { Check, Flame, Minus, Pencil, Plus, Trash2, X } from "lucide-react";
import { useI18n } from "../context/I18nContext";
import { CATEGORIES, type ShoppingItem } from "../types";

interface Props {
  item: ShoppingItem;
  onToggle: (item: ShoppingItem) => Promise<void>;
  onUpdate: (
    item: ShoppingItem,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category" | "is_urgent">>
  ) => Promise<void>;
  onDelete: (item: ShoppingItem) => Promise<void>;
}

/**
 * Incrementa o decrementa de forma inteligente la cantidad en `specification`:
 *  - "" +1 -> "2"
 *  - "2" +1 -> "3", "2" -1 -> ""
 *  - "2 litros" +1 -> "3 litros", "2 litros" -1 -> "1 litro"
 */
function stepSpecification(current: string, delta: 1 | -1): string {
  const trimmed = current.trim();
  if (!trimmed) {
    return delta > 0 ? "2" : "";
  }

  const match = trimmed.match(/^(\d+(?:[.,]\d+)?)(?:\s+(.*))?$/);
  if (!match) {
    return delta > 0 ? `2 ${trimmed}` : trimmed;
  }

  const num = parseFloat(match[1].replace(",", "."));
  const rest = (match[2] || "").trim();
  const next = Math.max(0, Math.round((num + delta) * 10) / 10);

  if (next <= 0) {
    return rest ? `1 ${rest}` : "";
  }
  if (!rest && next === 1) {
    return "";
  }

  const formattedNum = Number.isInteger(next) ? String(next) : String(next).replace(".", ",");
  return rest ? `${formattedNum} ${rest}` : formattedNum;
}

export function ItemCard({ item, onToggle, onUpdate, onDelete }: Props) {
  const { t, translateCategory } = useI18n();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [spec, setSpec] = useState(item.specification);
  const [category, setCategory] = useState(item.category);
  const [urgent, setUrgent] = useState(item.is_urgent);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onUpdate(item, {
      name: name.trim(),
      specification: spec.trim(),
      category,
      is_urgent: urgent,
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
          placeholder={t.specPlaceholder}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs text-slate-300 focus:outline-none"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {translateCategory(c)}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setUrgent((u) => !u)}
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-medium cursor-pointer ${
              urgent
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            <Flame className="w-4 h-4" />
            {t.urgentLabel}
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <Check className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`group relative rounded-2xl border p-3 transition select-none flex flex-col items-center text-center cursor-pointer active:scale-[0.98] ${
        item.is_purchased
          ? "bg-slate-900/40 border-slate-800/70 opacity-65 hover:opacity-95"
          : item.is_urgent
          ? "bg-gradient-to-b from-rose-950/70 to-slate-900 border-rose-500/60 hover:border-rose-400 shadow-md shadow-rose-500/10"
          : "bg-gradient-to-b from-slate-800/90 to-slate-900 border-slate-700/80 hover:border-emerald-500/60 shadow-md"
      }`}
      onClick={() => onToggle(item)}
    >
      {/* Fila superior con botones cómodos para el pulgar */}
      <div
        className="w-full flex items-center justify-between gap-1 mb-1"
        onClick={(e) => e.stopPropagation()}
      >
        {!item.is_purchased ? (
          <button
            type="button"
            title={item.is_urgent ? t.removeUrgentTitle : t.markUrgentTitle}
            onClick={() => onUpdate(item, { is_urgent: !item.is_urgent })}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition cursor-pointer ${
              item.is_urgent
                ? "bg-rose-500/25 text-rose-400 border border-rose-500/40"
                : "bg-slate-950/60 text-slate-400 hover:text-rose-400"
            }`}
          >
            <Flame className="w-4 h-4" />
          </button>
        ) : (
          <span className="w-9 h-9" />
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title={t.editTitle}
            onClick={() => {
              setName(item.name);
              setSpec(item.specification);
              setCategory(item.category);
              setUrgent(item.is_urgent);
              setEditing(true);
            }}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-950/70 text-slate-300 hover:text-emerald-300 cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            title={t.deleteTitle}
            onClick={() => onDelete(item)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-950/70 text-slate-300 hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <span className="text-3xl mb-1.5 leading-none">{item.icon}</span>
      <span
        className={`text-sm font-semibold leading-snug ${
          item.is_purchased ? "line-through text-slate-400" : "text-white"
        }`}
      >
        {item.name}
      </span>

      {!item.is_purchased ? (
        <div
          className="mt-2.5 flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title={t.decreaseQtyTitle}
            onClick={() =>
              onUpdate(item, {
                specification: stepSpecification(item.specification, -1),
              })
            }
            className="w-9 h-9 rounded-full bg-slate-950/80 border border-slate-700/80 text-slate-200 hover:text-white hover:border-slate-500 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold min-w-[38px] border ${
              item.specification
                ? item.is_urgent
                  ? "bg-rose-500/20 text-rose-200 border-rose-500/30"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                : "bg-slate-950/40 text-slate-300 border-slate-800"
            }`}
          >
            {item.specification || "1"}
          </span>

          <button
            type="button"
            title={t.increaseQtyTitle}
            onClick={() =>
              onUpdate(item, {
                specification: stepSpecification(item.specification, 1),
              })
            }
            className="w-9 h-9 rounded-full bg-slate-950/80 border border-slate-700/80 text-slate-200 hover:text-emerald-300 hover:border-emerald-500/60 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      ) : (
        item.specification && (
          <span className="mt-1.5 inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400">
            {item.specification}
          </span>
        )
      )}
    </div>
  );
}
