import React, { useRef, useState } from "react";
import {
  Camera,
  Check,
  Flame,
  Image as ImageIcon,
  Loader2,
  Minus,
  Plus,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../context/I18nContext";
import { compressImageToDataUrl, resolveMediaUrl } from "../imageUtils";
import { CATEGORIES, type ShoppingItem } from "../types";
import { ProductIcon } from "./ProductIcon";

interface Props {
  item: ShoppingItem;
  onSave: (
    item: ShoppingItem,
    patch: Partial<Pick<ShoppingItem, "name" | "specification" | "category" | "is_urgent">>
  ) => Promise<void>;
  onItemReplaced: (updated: ShoppingItem) => void;
  onZoomImage: (payload: { url: string; title: string }) => void;
  onDelete: (item: ShoppingItem) => Promise<void>;
  onClose: () => void;
}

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
  if (next <= 0) return rest ? `1 ${rest}` : "";
  if (!rest && next === 1) return "";
  const formatted = Number.isInteger(next) ? String(next) : String(next).replace(".", ",");
  return rest ? `${formatted} ${rest}` : formatted;
}

export function ItemEditSheet({
  item,
  onSave,
  onItemReplaced,
  onZoomImage,
  onDelete,
  onClose,
}: Props) {
  const { t, translateCategory } = useI18n();
  const [name, setName] = useState(item.name);
  const [spec, setSpec] = useState(item.specification);
  const [category, setCategory] = useState(item.category);
  const [urgent, setUrgent] = useState(item.is_urgent);
  const [imageUrl, setImageUrl] = useState<string | null>(item.image_url ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const resolvedPhotoUrl = resolveMediaUrl(imageUrl);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingPhoto(true);
    setPhotoError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 800, 0.8);
      const updated = await api.uploadItemImage(item.list_id, item.id, dataUrl);
      setImageUrl(updated.image_url ?? null);
      onItemReplaced(updated);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : t.photoUploadErr);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleRemovePhoto() {
    setUploadingPhoto(true);
    setPhotoError(null);
    try {
      const updated = await api.deleteItemImage(item.list_id, item.id);
      setImageUrl(null);
      onItemReplaced(updated);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : t.photoUploadErr);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(item, {
        name: name.trim(),
        specification: spec.trim(),
        category,
        is_urgent: urgent,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setSaving(true);
    try {
      await onDelete(item);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85dvh] overflow-y-auto bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 pb-7 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="w-10 h-1 rounded-full bg-slate-700 mx-auto sm:hidden -mt-1 mb-1" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
              {resolvedPhotoUrl ? (
                <img
                  src={resolvedPhotoUrl}
                  alt={name || item.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ProductIcon name={name || item.name} category={category} className="w-8 h-8" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">{t.editItemTitle}</h2>
              <p className="text-xs text-slate-400 truncate">{translateCategory(category)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inputs ocultos de cámara y galería */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Foto del producto para localizarlo en el súper */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-400">
            {t.photoLabel}
          </label>

          {resolvedPhotoUrl ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onZoomImage({ url: resolvedPhotoUrl, title: name || item.name })}
                className="relative w-full h-36 rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 group cursor-pointer block"
              >
                <img
                  src={resolvedPhotoUrl}
                  alt={name || item.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950/80 border border-slate-700 text-[11px] font-medium text-white">
                  <ZoomIn className="w-3.5 h-3.5 text-emerald-400" />
                  {t.zoomPhotoTitle}
                </span>
              </button>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-10 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-emerald-400" />
                  {t.cameraBtn}
                </button>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => galleryInputRef.current?.click()}
                  className="h-10 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-cyan-400" />
                  {t.galleryBtn}
                </button>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handleRemovePhoto}
                  className="h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-medium text-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.removePhotoBtn}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => cameraInputRef.current?.click()}
                className="h-11 rounded-2xl bg-slate-950 border border-dashed border-slate-700 hover:border-emerald-500/60 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                ) : (
                  <Camera className="w-4 h-4 text-emerald-400" />
                )}
                <span>{uploadingPhoto ? t.uploadingPhoto : t.cameraBtn}</span>
              </button>
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => galleryInputRef.current?.click()}
                className="h-11 rounded-2xl bg-slate-950 border border-dashed border-slate-700 hover:border-cyan-500/60 text-xs font-semibold text-slate-200 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-cyan-400" />
                <span>{t.galleryBtn}</span>
              </button>
            </div>
          )}

          {photoError && (
            <p className="text-xs text-rose-400">{photoError}</p>
          )}
        </div>

        {/* Nombre */}
        <div>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3 text-base font-semibold text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Cantidad / nota con botones grandes +/- */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            {t.quantityLabel}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpec((s) => stepSpecification(s, -1))}
              title={t.decreaseQtyTitle}
              className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 text-slate-200 hover:border-slate-600 active:scale-95 flex items-center justify-center cursor-pointer shrink-0"
            >
              <Minus className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={spec}
              onChange={(e) => setSpec(e.target.value)}
              placeholder={t.specPlaceholder}
              className="flex-1 min-w-0 h-12 rounded-2xl bg-slate-950 border border-slate-800 px-3.5 text-sm text-center font-medium text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => setSpec((s) => stepSpecification(s, 1))}
              title={t.increaseQtyTitle}
              className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 text-emerald-400 hover:border-emerald-500/50 active:scale-95 flex items-center justify-center cursor-pointer shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Pasillo + Urgente */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              {t.categoryLabel}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-11 rounded-2xl bg-slate-950 border border-slate-800 px-3 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {translateCategory(c)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={() => setUrgent((u) => !u)}
              className={`w-full h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 border transition cursor-pointer ${
                urgent
                  ? "bg-rose-500/20 border-rose-500/50 text-rose-300"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700"
              }`}
            >
              <Flame className="w-4 h-4" />
              {t.urgentLabel}
            </button>
          </div>
        </div>

        {/* Acciones: Borrar y Guardar */}
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving || uploadingPhoto}
            onClick={handleDelete}
            className="h-12 px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.deleteTitle}</span>
          </button>
          <button
            type="submit"
            disabled={saving || uploadingPhoto || !name.trim()}
            className="flex-1 h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-5 h-5" />
            <span>{t.saveChangesBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
