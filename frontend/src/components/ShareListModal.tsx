import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Share2, UserMinus, Users, X } from "lucide-react";
import { api, getServerUrl } from "../api";
import { useAuth } from "../context/AuthContext";
import type { ListShareInfo } from "../types";

interface Props {
  listId: string;
  onChanged: () => Promise<void>;
  onClose: () => void;
}

export function ShareListModal({ listId, onChanged, onClose }: Props) {
  const { user } = useAuth();
  const [info, setInfo] = useState<ListShareInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getShareInfo(listId);
      setInfo(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar la lista compartida");
    } finally {
      setLoading(false);
    }
  }, [listId]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  async function handleGenerateInvite() {
    setBusy(true);
    setError(null);
    try {
      const inv = await api.createInvite(listId);
      setInfo((prev) => (prev ? { ...prev, active_invite: inv } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo generar el código");
    } finally {
      setBusy(false);
    }
  }

  function buildShareLink(code: string): string {
    const base = getServerUrl() || window.location.origin;
    return `${base}/?join=${encodeURIComponent(code)}`;
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  }

  async function handleNativeShare(code: string, listName: string) {
    const url = buildShareLink(code);
    const shareText = `Únete a mi lista «${listName}» en Mi Despensa con el código ${code}: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Lista ${listName} · Mi Despensa`,
          text: shareText,
          url,
        });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    await handleCopy(shareText);
  }

  async function handleRemoveMember(userId: string, name: string) {
    const isSelf = userId === user?.id;
    const msg = isSelf
      ? "¿Salir de esta lista compartida?"
      : `¿Quitar a ${name} de esta lista?`;
    if (!window.confirm(msg)) return;

    setBusy(true);
    try {
      await api.removeMember(listId, userId);
      await onChanged();
      if (isSelf) {
        onClose();
      } else {
        await loadInfo();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar el miembro");
    } finally {
      setBusy(false);
    }
  }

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
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Compartir {info?.list_name || "lista"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-400 py-6 text-center">Cargando miembros...</p>
        ) : info ? (
          <>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Miembros ({info.members.length})
              </p>
              <div className="space-y-1.5">
                {info.members.map((m) => {
                  const canRemove =
                    (info.my_role === "owner" && m.role !== "owner") ||
                    (m.user_id === user?.id && m.role !== "owner");
                  return (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0">
                          {m.display_name[0]?.toUpperCase() || "U"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {m.display_name}
                            {m.user_id === user?.id ? " (tú)" : ""}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            @{m.username} · {m.role === "owner" ? "Propietario" : "Miembro"}
                          </p>
                        </div>
                      </div>
                      {canRemove && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemoveMember(m.user_id, m.display_name)}
                          title={m.user_id === user?.id ? "Salir de la lista" : "Quitar"}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-900 cursor-pointer"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-300">
                  Invitar a un familiar
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateInvite}
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                  {info.active_invite ? "Nuevo código" : "Generar código"}
                </button>
              </div>

              {info.active_invite ? (
                <>
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-emerald-500/30">
                    <span className="font-mono text-lg font-bold tracking-widest text-emerald-300">
                      {info.active_invite.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(info.active_invite!.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleNativeShare(info.active_invite!.code, info.list_name)
                    }
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 text-sm cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    Enviar invitación (WhatsApp / Enlace)
                  </button>
                  <p className="text-[11px] text-slate-500 text-center">
                    Válido durante 7 días. La otra persona solo tiene que pulsar «Unirme» e
                    introducir el código.
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateInvite}
                  className="w-full rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold py-2.5 text-sm cursor-pointer"
                >
                  Generar código de invitación
                </button>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
