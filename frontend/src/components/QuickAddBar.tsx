import React, { useState } from "react";
import { Mic, MicOff, Plus } from "lucide-react";

interface Props {
  onAdd: (text: string) => Promise<void>;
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

export function QuickAddBar({ onAdd, disabled }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || busy || disabled) return;
    setBusy(true);
    try {
      await onAdd(clean);
      setText("");
    } finally {
      setBusy(false);
    }
  }

  function startVoiceInput() {
    if (!SpeechRecognitionCtor || listening) return;
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "es-ES";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setText(transcript);
        setBusy(true);
        try {
          await onAdd(transcript);
          setText("");
        } finally {
          setBusy(false);
        }
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  return (
    <form onSubmit={handleSubmit} className="mb-6">
      <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 focus-within:border-emerald-500 rounded-2xl p-1.5 shadow-lg">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled || busy}
          placeholder="Ej. 2 litros de leche, pan y media docena de huevos..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
        />

        {SpeechRecognitionCtor && (
          <button
            type="button"
            onClick={startVoiceInput}
            title="Dictar por voz"
            className={`p-2.5 rounded-xl transition cursor-pointer ${
              listening
                ? "bg-rose-500 text-white animate-pulse"
                : "text-slate-400 hover:text-emerald-400 hover:bg-slate-800"
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}

        <button
          type="submit"
          disabled={!text.trim() || busy || disabled}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-sm transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Añadir</span>
        </button>
      </div>
    </form>
  );
}
