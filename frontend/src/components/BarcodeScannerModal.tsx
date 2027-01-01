import React, { useEffect, useRef, useState } from "react";
import { Camera, Plus, ScanBarcode, Search, X } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { api } from "../api";
import { useI18n } from "../context/I18nContext";
import type { BarcodeLookup } from "../types";
import { ProductIcon } from "./ProductIcon";

interface Props {
  activeListId: string | null;
  onAdded: () => Promise<void>;
  onClose: () => void;
}

const SCANNER_ELEMENT_ID = "lixta-barcode-reader";

export function BarcodeScannerModal({ activeListId, onAdded, onClose }: Props) {
  const { t, translateCategory } = useI18n();
  const [manualCode, setManualCode] = useState("");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<BarcodeLookup | null>(null);
  const [editName, setEditName] = useState("");
  const [editSpec, setEditSpec] = useState("");
  const [adding, setAdding] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<string>("");

  async function stopCamera() {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // ignore cleanup errors
      }
    }
  }

  async function lookupCode(code: string) {
    const clean = code.replace(/\D/g, "");
    if (clean.length < 6) return;
    setSearching(true);
    setResult(null);
    setCameraError(null);
    try {
      const data = await api.lookupBarcode(clean);
      setResult(data);
      setEditName(data.name);
      setEditSpec(data.specification);
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : t.barcodeErrLookup
      );
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    let active = true;
    const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 120 } },
        (decodedText) => {
          if (!active || decodedText === lastScannedRef.current) return;
          lastScannedRef.current = decodedText;
          setManualCode(decodedText);
          stopCamera();
          lookupCode(decodedText);
        },
        () => {
          // frame without barcode
        }
      )
      .catch(() => {
        if (active) {
          setCameraError(t.cameraError);
        }
      });

    return () => {
      active = false;
      stopCamera();
    };
  }, [t.cameraError]);

  async function handleAddToList(e: React.FormEvent) {
    e.preventDefault();
    if (!activeListId || !editName.trim()) return;
    setAdding(true);
    try {
      await api.addSingleItem(activeListId, {
        name: editName.trim(),
        specification: editSpec.trim(),
        category: result?.category,
        icon: result?.icon,
        image_url: result?.image_url || undefined,
      });
      await onAdded();
      onClose();
    } finally {
      setAdding(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-emerald-400" />
            {t.barcodeModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!result && (
          <div className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 min-h-[210px] flex flex-col items-center justify-center">
            <div id={SCANNER_ELEMENT_ID} className="w-full" />
            {cameraError && (
              <p className="p-4 text-xs text-amber-300 text-center flex items-center gap-1.5">
                <Camera className="w-4 h-4 shrink-0" />
                {cameraError}
              </p>
            )}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            stopCamera();
            lookupCode(manualCode);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder={t.barcodeInputPlaceholder}
            className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={searching || manualCode.trim().length < 6}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            {t.searchBtn}
          </button>
        </form>

        {searching && (
          <p className="text-xs text-slate-400 text-center py-2">
            {t.searchingBarcode}
          </p>
        )}

        {result && (
          <form
            onSubmit={handleAddToList}
            className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 space-y-3"
          >
            {result.found ? (
              <div className="flex items-center gap-3">
                {result.image_url ? (
                  <img
                    src={result.image_url}
                    alt={result.name}
                    className="w-14 h-14 rounded-xl object-cover bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
                    <ProductIcon name={result.name} category={result.category} className="w-10 h-10" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-emerald-400 font-semibold">
                    {t.productFound(translateCategory(result.category))}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    EAN {result.barcode}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-300">
                {t.productNotFound(result.barcode)}
              </p>
            )}

            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t.productNamePlaceholder}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              value={editSpec}
              onChange={(e) => setEditSpec(e.target.value)}
              placeholder={t.productSpecPlaceholder}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={adding || !editName.trim()}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {adding ? t.addingBtn : t.addToMyListBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
