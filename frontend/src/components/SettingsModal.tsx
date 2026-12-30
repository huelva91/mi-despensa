import React, { useState } from "react";
import { LayoutGrid, LogOut, Mic, Server, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface Props {
  groupByCategory: boolean;
  onToggleGroupByCategory: (enabled: boolean) => void;
  onClose: () => void;
}

export function SettingsModal({
  groupByCategory,
  onToggleGroupByCategory,
  onClose,
}: Props) {
  const { user, serverUrl, setServerUrl, logout } = useAuth();
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [saved, setSaved] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Ajustes</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-3">
          {user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.display_name}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
              {(user?.display_name || user?.username || "U")[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {user?.display_name || user?.username}
            </p>
            <p className="text-xs text-slate-400 truncate">
              @{user?.username} {user?.email ? `· ${user.email}` : ""}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 text-emerald-400 shrink-0" />
              Organizar por secciones
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Agrupa los productos por pasillos del supermercado
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={groupByCategory}
            onClick={() => onToggleGroupByCategory(!groupByCategory)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer ${
              groupByCategory ? "bg-emerald-500" : "bg-slate-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                groupByCategory ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Server className="w-3.5 h-3.5 text-emerald-400" />
            Servidor Raspberry Pi / API
          </label>
          <input
            type="text"
            value={draftUrl}
            onChange={(e) => {
              setDraftUrl(e.target.value);
              setSaved(false);
            }}
            placeholder="(Mismo origen en web) o http://192.168.1.128:8081"
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => {
              setServerUrl(draftUrl);
              setSaved(true);
            }}
            className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-emerald-300 py-2 cursor-pointer"
          >
            {saved ? "Guardado ✓" : "Guardar URL del servidor"}
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-200 space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5" /> Skill nativa de Amazon Alexa
          </p>
          <p className="text-emerald-200/80">
            Endpoint HTTPS: <code className="text-emerald-300">/api/alexa</code> · Account Linking
            OAuth 2.0: <code className="text-emerald-300">/oauth/authorize</code> y{" "}
            <code className="text-emerald-300">/oauth/token</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logout();
            onClose();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold py-2.5 text-sm cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
