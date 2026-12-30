import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Server, ShoppingBasket, WifiOff } from "lucide-react";
import { api, isNativeApp } from "../api";
import { useAuth } from "../context/AuthContext";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: Record<string, string | number>
          ) => void;
        };
      };
    };
  }
}

export function LoginScreen() {
  const { authConfig, login, register, loginWithGoogle, serverUrl, setServerUrl } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showServerBox, setShowServerBox] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [connStatus, setConnStatus] = useState<"checking" | "ok" | "error">("checking");
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const native = isNativeApp();

  useEffect(() => {
    setDraftUrl(serverUrl);
    let cancelled = false;
    setConnStatus("checking");
    api
      .checkHealth()
      .then(() => {
        if (!cancelled) setConnStatus("ok");
      })
      .catch(() => {
        if (!cancelled) setConnStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [serverUrl]);

  useEffect(() => {
    if (!authConfig?.google_enabled || !authConfig.google_client_id) return;
    if (!window.google?.accounts?.id || !googleBtnRef.current) return;

    googleBtnRef.current.innerHTML = "";
    window.google.accounts.id.initialize({
      client_id: authConfig.google_client_id,
      callback: async (resp) => {
        setError(null);
        setSubmitting(true);
        try {
          await loginWithGoogle(resp.credential);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Error al entrar con Google");
        } finally {
          setSubmitting(false);
        }
      },
    });
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      width: 310,
      text: "continue_with",
    });
  }, [authConfig, loginWithGoogle]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(username, password);
      } else {
        await register(username, password, displayName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de autenticación");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-7 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
            <ShoppingBasket className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Mi Despensa</h1>
          <p className="text-sm text-slate-400 mt-1">
            Tu lista de la compra inteligente con Alexa
          </p>

          {native && (
            <button
              type="button"
              onClick={() => setShowServerBox((v) => !v)}
              className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                connStatus === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : connStatus === "error"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  : "bg-slate-800 border-slate-700 text-slate-400"
              }`}
            >
              {connStatus === "ok" ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span className="truncate max-w-[230px]">
                {connStatus === "ok"
                  ? `Conectado · ${serverUrl}`
                  : connStatus === "error"
                  ? `Sin conexión · ${serverUrl || "configurar"}`
                  : `Conectando a ${serverUrl}...`}
              </span>
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        {authConfig?.google_enabled ? (
          <div className="mb-5 flex flex-col items-center">
            <div ref={googleBtnRef} className="min-h-[44px]" />
            <div className="flex items-center gap-3 w-full my-4">
              <div className="h-px flex-1 bg-slate-800" />
              <span className="text-xs text-slate-500">o con usuario</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>
          </div>
        ) : (
          <div className="mb-4 rounded-xl bg-slate-800/60 border border-slate-700/60 px-3 py-2 text-xs text-slate-400 text-center">
            Google Auth listo — añade <code className="text-emerald-300">GOOGLE_CLIENT_ID</code> en{" "}
            <code>.env</code> para activar el botón de Google.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Nombre visible
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ej. Sergio"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Usuario
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-60 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
          >
            {submitting
              ? "Entrando..."
              : mode === "login"
              ? "Iniciar sesión"
              : "Crear cuenta"}
          </button>
        </form>

        {mode === "login" && (
          <p className="text-[11px] text-slate-500 text-center mt-3">
            Usuario de prueba: <span className="text-slate-300 font-mono">admin</span> · Contraseña:{" "}
            <span className="text-slate-300 font-mono">1234</span>
          </p>
        )}

        <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
            className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
          >
            {mode === "login" ? "Crear cuenta nueva" : "Ya tengo cuenta"}
          </button>

          <button
            type="button"
            onClick={() => setShowServerBox((v) => !v)}
            className="flex items-center gap-1 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" />
            Servidor
          </button>
        </div>

        {showServerBox && (
          <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <label className="block text-[11px] text-slate-400">
              URL de tu Raspberry Pi (Android APK / pruebas):
            </label>
            <input
              type="text"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="http://192.168.1.128:8081"
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => {
                setServerUrl(draftUrl);
                setShowServerBox(false);
                setError(null);
              }}
              className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-emerald-300 py-1.5 font-medium cursor-pointer"
            >
              Guardar y probar conexión
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
