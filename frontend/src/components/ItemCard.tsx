import React, { useRef } from "react";
import { Flame, MoreHorizontal, Plus, ZoomIn } from "lucide-react";
import { useI18n } from "../context/I18nContext";
import { resolveMediaUrl } from "../imageUtils";
import type { ShoppingItem } from "../types";
import { ProductIcon } from "./ProductIcon";

interface Props {
  item: ShoppingItem;
  onToggle: (item: ShoppingItem) => Promise<void>;
  onEdit: (item: ShoppingItem) => void;
  onZoomImage?: (payload: { url: string; title: string }) => void;
}

/**
 * Tarjeta Visual Grid Pro (Estilo A — Ilustraciones Flat Duotone + Foto real opcional):
 * - Si el producto tiene foto, muestra la miniatura real y un botón rápido de lupa para verla a pantalla completa.
 * - 1 toque marca como comprado; pulsación larga o "⋯" abre el editor inferior.
 */
export function ItemCard({ item, onToggle, onEdit, onZoomImage }: Props) {
  const { t } = useI18n();
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const photoUrl = resolveMediaUrl(item.image_url);

  function startPress() {
    longPressTriggered.current = false;
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      onEdit(item);
    }, 420);
  }

  function cancelPress() {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handleClick() {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    onToggle(item);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(item);
        }
      }}
      onPointerDown={startPress}
      onPointerUp={cancelPress}
      onPointerLeave={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(e) => {
        e.preventDefault();
        onEdit(item);
      }}
      className={`group relative rounded-2xl border px-3.5 py-4 min-h-[128px] transition select-none flex flex-col items-center justify-center text-center cursor-pointer active:scale-[0.96] ${
        item.is_urgent
          ? "bg-gradient-to-b from-rose-950/75 to-slate-900 border-rose-500/70 shadow-md shadow-rose-500/10"
          : "bg-slate-900/95 border-slate-800/90 hover:border-emerald-500/50 shadow-sm"
      }`}
    >
      {/* Indicador vectorial de urgente arriba izquierda */}
      {item.is_urgent && (
        <span
          title={t.urgentLabel}
          className="absolute top-2.5 left-2.5 w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center"
        >
          <Flame className="w-3.5 h-3.5" />
        </span>
      )}

      {/* Badge limpio de cantidad arriba derecha */}
      {item.specification && (
        <span
          className={`absolute top-2.5 right-2.5 max-w-[65%] truncate px-2 py-0.5 rounded-full text-[11px] font-bold ${
            item.is_urgent
              ? "bg-rose-500/20 text-rose-300"
              : "bg-emerald-500/15 text-emerald-400"
          }`}
        >
          {item.specification}
        </span>
      )}

      {/* Foto real del producto o ilustración vectorial plana propia */}
      {photoUrl ? (
        <div className="mt-2 mb-2">
          <img
            src={photoUrl}
            alt={item.name}
            loading="lazy"
            className="w-16 h-16 rounded-2xl object-cover shadow-md border border-slate-700/70 bg-slate-950"
          />
        </div>
      ) : (
        <div className="mt-2 mb-2 drop-shadow-sm">
          <ProductIcon name={item.name} category={item.category} className="w-12 h-12" />
        </div>
      )}

      {/* Nombre del producto */}
      <span className="text-[14px] font-semibold leading-snug text-white line-clamp-2 px-1">
        {item.name}
      </span>

      {/* Lupa rápida en la esquina inferior izquierda cuando el producto tiene foto */}
      {photoUrl && onZoomImage && (
        <button
          type="button"
          title={t.zoomPhotoTitle}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onZoomImage({ url: photoUrl, title: item.name });
          }}
          className="absolute bottom-1.5 left-1.5 w-8 h-8 rounded-xl text-emerald-400 hover:bg-emerald-500/15 flex items-center justify-center transition cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
      )}

      {/* Botón discreto de editar en la esquina inferior derecha */}
      <button
        type="button"
        title={t.editTitle}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onEdit(item);
        }}
        className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-xl text-slate-600 hover:text-slate-200 hover:bg-slate-800/80 flex items-center justify-center transition cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
    </div>
  );
}

/**
 * Chip compacto para productos comprados recientemente: 1 toque lo devuelve a la lista.
 */
export function PurchasedChip({
  item,
  onToggle,
}: {
  item: ShoppingItem;
  onToggle: (item: ShoppingItem) => Promise<void>;
}) {
  const photoUrl = resolveMediaUrl(item.image_url);
  return (
    <button
      type="button"
      onClick={() => onToggle(item)}
      className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-900/85 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 text-xs font-medium text-slate-200 transition active:scale-95 cursor-pointer"
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={item.name}
          loading="lazy"
          className="w-5 h-5 rounded-md object-cover shrink-0 bg-slate-950"
        />
      ) : (
        <ProductIcon name={item.name} category={item.category} className="w-5 h-5" />
      )}
      <span>{item.name}</span>
      {item.specification && (
        <span className="text-[11px] text-slate-500">({item.specification})</span>
      )}
      <Plus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
    </button>
  );
}
