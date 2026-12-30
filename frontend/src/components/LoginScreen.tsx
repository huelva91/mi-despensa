import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Globe, Server, WifiOff } from "lucide-react";
import { api, isNativeApp } from "../api";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { LixtaLogo } from "./LixtaLogo";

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
  const { lang, setLangPref, t } = useI18n();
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
          setError(err instanceof Error ? err.message : t.authError);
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
  }, [authConfig, loginWithGoogle, t.authError]);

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
      setError(err instanceof Error ? err.message : t.authError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <div className="relative w-full max-w-sm bg-slate-900/90 border border-slate-800 rounded-3xl p-7 shadow-2xl">
        <button
          type="button"
          onClick={() => setLangPref(lang === "es" ? "en" : "es")}
          title={t.languageLabel}
          className="absolute top-4 right-4 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white transition cursor-pointer"
        >
          <Globe className="w-3 h-3 text-emerald-400" />
          {lang.toUpperCase()}
        </button>

        <div className="flex flex-col items-center text-center mb-5">
          <LixtaLogo className="w-16 h-16 rounded-2xl shadow-lg shadow-emerald-500/20 mb-3" />
          <h1 className="text-2xl font-bold tracking-tight text-white">Lixta</h1>
          <p className="text-sm text-slate-400 mt-1">{t.loginSubtitle}</p>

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
                  ? t.connOk(serverUrl)
                  : connStatus === "error"
                  ? t.connErr(serverUrl)
                  : t.connChecking(serverUrl)}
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
              <span className="text-xs text-slate-500">{t.orWithUsername}</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>
          </div>
        ) : (
          <div className="mb-4 rounded-xl bg-slate-800/60 border border-slate-700/60 px-3 py-2 text-xs text-slate-400 text-center">
            {t.googleReadyHintBefore}{" "}
            <code className="text-emerald-300">GOOGLE_CLIENT_ID</code>{" "}
            {t.googleReadyHintMiddle} <code>.env</code> {t.googleReadyHintAfter}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                {t.displayNameLabel}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t.displayNamePlaceholder}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              {t.usernameLabel}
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
              {t.passwordLabel}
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
              ? t.signingIn
              : mode === "login"
              ? t.signIn
              : t.createAccount}
          </button>
        </form>

        {mode === "login" && (
          <p className="text-[11px] text-slate-500 text-center mt-3">
            {t.demoUserLabel}{" "}
            <span className="text-slate-300 font-mono">admin</span> ·{" "}
            {t.demoPassLabel}{" "}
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
            {mode === "login" ? t.createNewAccount : t.alreadyHaveAccount}
          </button>

          <button
            type="button"
            onClick={() => setShowServerBox((v) => !v)}
            className="flex items-center gap-1 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <Server className="w-3.5 h-3.5" />
            {t.serverBtn}
          </button>
        </div>

        {showServerBox && (
          <div className="mt-3 p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <label className="block text-[11px] text-slate-400">
              {t.serverUrlHelp}
            </label>
            <input
              type="text"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://pihole.tail07848c.ts.net"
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
              {t.saveAndTestConn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
