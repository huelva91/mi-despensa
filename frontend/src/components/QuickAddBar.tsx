import React, { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, Plus, ScanBarcode, Sparkles } from "lucide-react";
import {
  rememberCustomProduct,
  searchPredictiveProducts,
  type CatalogEntry,
} from "../catalog";
import { useI18n } from "../context/I18nContext";
import type { ShoppingItem } from "../types";

interface Props {
  items: ShoppingItem[];
  onAdd: (text: string) => Promise<ShoppingItem[]>;
  onOpenBarcode?: () => void;
  disabled?: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/**
 * Barra flotante inferior al alcance del pulgar (Visual Grid Pro).
 * El desplegable de búsqueda predictiva (>= 2 letras) se abre hacia arriba.
 */
export function QuickAddBar({ items, onAdd, onOpenBarcode, disabled }: Props) {
  const { lang, t, translateCategory } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const SpeechRecognitionCtor =
    typeof window !== "undefined"
      ? (window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }).SpeechRecognition ||
        (window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }).webkitSpeechRecognition
      : undefined;

  const { suggestions, hasExactMatch } = useMemo(
    () => searchPredictiveProducts(text, items, 6, lang),
    [text, items, lang]
  );

  const cleanText = text.trim();
  const showDropdown = open && cleanText.length >= 2 && !busy;
  const showCreateCustom = showDropdown && !hasExactMatch;
  const totalOptions = suggestions.length + (showCreateCustom ? 1 : 0);

  useEffect(() => {
    setActiveIndex(-1);
  }, [text]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function submitText(raw: string) {
    const clean = raw.trim();
    if (!clean || busy || disabled) return;
    setBusy(true);
    setOpen(false);
    try {
      const added = await onAdd(clean);
      for (const item of added) {
        rememberCustomProduct(item);
      }
      setText("");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (showDropdown && activeIndex >= 0 && activeIndex < suggestions.length) {
      await submitText(suggestions[activeIndex].name);
      return;
    }
    await submitText(text);
  }

  async function handlePickSuggestion(entry: CatalogEntry) {
    await submitText(entry.name);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showDropdown || totalOptions === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalOptions);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? totalOptions - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  function startVoiceInput() {
    if (!SpeechRecognitionCtor || listening) return;
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = lang === "en" ? "en-US" : "es-ES";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setText(transcript);
        await submitText(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent pt-6 pb-3 px-3">
      <div ref={containerRef} className="relative max-w-3xl mx-auto pointer-events-auto">
        {showDropdown && (
          <div className="absolute left-0 right-0 bottom-full mb-2 z-40 max-h-[55vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl divide-y divide-slate-800/70">
            {suggestions.map((entry, idx) => (
              <button
                key={`${entry.name}-${idx}`}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handlePickSuggestion(entry)}
                className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                  activeIndex === idx ? "bg-slate-800" : "hover:bg-slate-800/70"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl leading-none shrink-0">{entry.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{entry.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {translateCategory(entry.category)}
                      {entry.isCustom ? t.savedByYou : ""}
                    </p>
                  </div>
                </div>
                {entry.alreadyPending ? (
                  <span className="shrink-0 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                    {t.inListBadge}
                  </span>
                ) : (
                  <Plus className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
              </button>
            ))}

            {showCreateCustom && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => submitText(cleanText)}
                className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                  activeIndex === suggestions.length
                    ? "bg-emerald-500/20"
                    : "bg-emerald-500/10 hover:bg-emerald-500/20"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-emerald-200 truncate">
                      {t.addCustomQuote(cleanText)}
                    </p>
                    <p className="text-[11px] text-emerald-300/75">
                      {suggestions.length === 0 ? t.newProductHint : t.customPhraseHint}
                    </p>
                  </div>
                </div>
                <Plus className="w-5 h-5 text-emerald-300 shrink-0" />
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="flex items-center gap-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-800 focus-within:border-emerald-500/80 rounded-2xl p-1.5 shadow-2xl">
            <input
              type="text"
              value={text}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setText(e.target.value);
                setOpen(true);
              }}
              onKeyDown={handleKeyDown}
              disabled={disabled || busy}
              autoComplete="off"
              placeholder={t.quickAddPlaceholder}
              className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />

            {onOpenBarcode && (
              <button
                type="button"
                onClick={onOpenBarcode}
                disabled={disabled}
                title={t.scanBarcodeTitle}
                className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-xl text-slate-300 hover:text-emerald-400 hover:bg-slate-800 transition cursor-pointer"
              >
                <ScanBarcode className="w-5 h-5" />
              </button>
            )}

            {SpeechRecognitionCtor && (
              <button
                type="button"
                onClick={startVoiceInput}
                title={t.voiceInputTitle}
                className={`shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-xl transition cursor-pointer ${
                  listening
                    ? "bg-rose-500 text-white animate-pulse"
                    : "bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25"
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}

            <button
              type="submit"
              disabled={!cleanText || busy || disabled}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 min-w-[44px] h-11 px-3 sm:px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-sm transition cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span className="hidden sm:inline">{t.addBtn}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
