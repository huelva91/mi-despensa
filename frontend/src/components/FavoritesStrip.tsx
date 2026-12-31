import React from "react";
import { Plus, Star } from "lucide-react";
import { normalizeText } from "../catalog";
import { useI18n } from "../context/I18nContext";
import type { FavoriteItem, ShoppingItem } from "../types";
import { ProductIcon } from "./ProductIcon";

interface Props {
  favorites: FavoriteItem[];
  pendingItems: ShoppingItem[];
  onQuickAdd: (fav: FavoriteItem) => Promise<void>;
}

export function FavoritesStrip({ favorites, pendingItems, onQuickAdd }: Props) {
  const { t } = useI18n();
  const pendingNames = new Set(pendingItems.map((i) => normalizeText(i.name)));
  const available = favorites.filter((f) => !pendingNames.has(normalizeText(f.name)));

  if (available.length === 0) return null;

  return (
    <div className="mb-5">
      <div className="flex items-center gap-1.5 mb-2 px-1">
        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400/30" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.favoritesHeading}
        </span>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {available.map((fav) => (
          <button
            key={fav.name}
            type="button"
            onClick={() => onQuickAdd(fav)}
            className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 text-xs text-slate-200 transition active:scale-95 cursor-pointer"
          >
            <ProductIcon name={fav.name} category={fav.category} className="w-5 h-5" />
            <span className="font-medium">{fav.name}</span>
            {fav.specification && (
              <span className="text-[10px] text-slate-400">({fav.specification})</span>
            )}
            <Plus className="w-3 h-3 text-emerald-400" />
          </button>
        ))}
      </div>
    </div>
  );
}
