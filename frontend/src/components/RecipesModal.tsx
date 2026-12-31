import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Check, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { api } from "../api";
import { useI18n } from "../context/I18nContext";
import type { RecipePack } from "../types";
import { ListBadgeIcon, ProductIcon } from "./ProductIcon";

interface Props {
  activeListId: string | null;
  activeListName: string;
  onApplied: () => Promise<void>;
  onClose: () => void;
}

const RECIPE_ICONS = ["🍳", "🥘", "🔥", "🥗", "🍝", "🧺", "🎂", "🌮"];

export function RecipesModal({
  activeListId,
  activeListName,
  onApplied,
  onClose,
}: Props) {
  const { t } = useI18n();
  const [recipes, setRecipes] = useState<RecipePack[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🍳");
  const [ingredientsText, setIngredientsText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = useCallback(async () => {
    setLoading(true);
    try {
      setRecipes(await api.getRecipes());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errLoadRecipes);
    } finally {
      setLoading(false);
    }
  }, [t.errLoadRecipes]);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !ingredientsText.trim()) return;
    setBusyId("create");
    setError(null);
    try {
      await api.createRecipe(name.trim(), icon, ingredientsText.trim());
      setName("");
      setIngredientsText("");
      setCreating(false);
      await loadRecipes();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errCreateRecipe);
    } finally {
      setBusyId(null);
    }
  }

  async function handleApply(recipe: RecipePack) {
    if (!activeListId) return;
    setBusyId(recipe.id);
    setError(null);
    try {
      await api.applyRecipe(recipe.id, activeListId);
      await onApplied();
      setAppliedId(recipe.id);
      window.setTimeout(() => setAppliedId(null), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errApplyRecipe);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(recipe: RecipePack) {
    if (!window.confirm(t.confirmDeleteRecipe(recipe.name))) return;
    setBusyId(recipe.id);
    try {
      await api.deleteRecipe(recipe.id);
      await loadRecipes();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86vh] flex flex-col bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              {t.recipesModalTitle}
            </h2>
            <p className="text-xs text-slate-400">
              {t.recipesModalSubtitle(activeListName)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="overflow-y-auto space-y-3 pr-1 flex-1">
          {creating ? (
            <form
              onSubmit={handleCreate}
              className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-3"
            >
              <div className="flex gap-1 flex-wrap">
                {RECIPE_ICONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setIcon(em)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                      icon === em ? "bg-emerald-500/25 ring-1 ring-emerald-400" : "hover:bg-slate-800"
                    }`}
                  >
                    <ListBadgeIcon icon={em} className="w-6 h-6" />
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.recipeNamePlaceholder}
                className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <textarea
                rows={4}
                required
                value={ingredientsText}
                onChange={(e) => setIngredientsText(e.target.value)}
                placeholder={t.recipeIngredientsPlaceholder}
                className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 text-xs text-slate-300 cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={busyId === "create"}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  {busyId === "create" ? t.savingBtn : t.savePackBtn}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl border border-dashed border-slate-700 hover:border-emerald-500/60 text-xs font-medium text-emerald-300 hover:bg-slate-950/60 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.createRecipeBtn}
            </button>
          )}

          {loading ? (
            <p className="text-center text-sm text-slate-400 py-8">{t.loadingRecipes}</p>
          ) : (
            recipes.map((recipe) => (
              <div
                key={recipe.id}
                className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      <ListBadgeIcon icon={recipe.icon} name={recipe.name} className="w-6 h-6" />
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{recipe.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!activeListId || busyId === recipe.id}
                      onClick={() => handleApply(recipe)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        appliedId === recipe.id
                          ? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/40"
                          : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                      }`}
                    >
                      {appliedId === recipe.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {t.addedBadge}
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5" />
                          {t.addCountBtn(recipe.ingredients.length)}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(recipe)}
                      title={t.deleteRecipeTitle}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-900 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {recipe.ingredients.map((ing) => (
                    <span
                      key={ing.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] text-slate-300"
                    >
                      <ProductIcon name={ing.name} category={ing.category} className="w-4 h-4" />
                      <span>{ing.name}</span>
                      {ing.specification && (
                        <span className="text-emerald-400/80">· {ing.specification}</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
