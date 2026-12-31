import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useI18n } from "../context/I18nContext";
import type { ShoppingList } from "../types";
import { ListBadgeIcon } from "./ProductIcon";

interface Props {
  lists: ShoppingList[];
  activeListId: string | null;
  onSelect: (id: string) => void;
  onCreate: (name: string, icon: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onShare: (id: string) => void;
  onJoin: (code: string) => Promise<void>;
}

const EMOJI_CHOICES = ["🛒", "🏪", "💊", "🥬", "🥩", "🏠", "🐾", "🎉"];

/**
 * Selector de listas compacto integrado en la cabecera (Visual Grid Pro).
 * Al pulsar abre un panel limpio con todas tus listas, compartir, crear y unirme por código.
 */
export function ListSelector({
  lists,
  activeListId,
  onSelect,
  onCreate,
  onDelete,
  onShare,
  onJoin,
}: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"none" | "create" | "join">("none");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🛒");
  const [joinCode, setJoinCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);

  const activeList = lists.find((l) => l.id === activeListId) || lists[0];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), icon);
    setName("");
    setPanel("none");
    setOpen(false);
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim() || joinBusy) return;
    setJoinBusy(true);
    try {
      await onJoin(joinCode.trim());
      setJoinCode("");
      setPanel("none");
      setOpen(false);
    } finally {
      setJoinBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setPanel("none");
        }}
        className="flex items-center gap-1.5 min-h-[40px] px-2 py-1 -ml-1 rounded-xl hover:bg-slate-900/80 transition cursor-pointer max-w-[180px] sm:max-w-[240px]"
      >
        <span className="text-base font-bold tracking-tight text-white truncate">
          {activeList?.name || t.defaultListName}
        </span>
        {activeList && activeList.pending_count > 0 && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 shrink-0">
            {activeList.pending_count}
          </span>
        )}
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[85dvh] overflow-y-auto bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 pb-7 sm:p-6 shadow-2xl space-y-4"
            >
            <div className="w-10 h-1 rounded-full bg-slate-700 mx-auto sm:hidden -mt-1 mb-1" />

            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">{t.myListsHeading}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {lists.map((lst) => {
                const active = lst.id === activeListId;
                return (
                  <div
                    key={lst.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border transition ${
                      active
                        ? "bg-emerald-500/10 border-emerald-500/40"
                        : "bg-slate-950 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(lst.id);
                        setOpen(false);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left py-1 px-1 cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                        <ListBadgeIcon icon={lst.icon} name={lst.name} className="w-6 h-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                          {lst.name}
                          {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </p>
                        <p className="text-xs text-slate-400">
                          {lst.pending_count} ·{" "}
                          {lst.member_count > 1 ? t.sharedTooltip(lst.member_count) : t.roleOwner}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        title={t.shareListTitle}
                        onClick={() => {
                          setOpen(false);
                          onShare(lst.id);
                        }}
                        className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40 flex items-center justify-center cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                      </button>
                      {lists.length > 1 && (
                        <button
                          type="button"
                          title={lst.role === "owner" ? t.deleteListTitle : t.leaveListTitle}
                          onClick={() => {
                            const msg =
                              lst.role === "owner"
                                ? t.confirmDeleteList(lst.name)
                                : t.confirmLeaveList(lst.name);
                            if (window.confirm(msg)) {
                              onDelete(lst.id);
                            }
                          }}
                          className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPanel((p) => (p === "create" ? "none" : "create"))}
                className={`h-11 rounded-2xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                  panel === "create"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-200 border-slate-800 hover:border-emerald-500/40"
                }`}
              >
                <Plus className="w-4 h-4" />
                {t.newListBtn}
              </button>
              <button
                type="button"
                onClick={() => setPanel((p) => (p === "join" ? "none" : "join"))}
                className={`h-11 rounded-2xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                  panel === "join"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-200 border-slate-800 hover:border-emerald-500/40"
                }`}
              >
                <UserPlus className="w-4 h-4" />
                {t.joinListBtn}
              </button>
            </div>

            {panel === "create" && (
              <form
                onSubmit={handleCreate}
                className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/35 space-y-3"
              >
                <div className="flex gap-1.5 flex-wrap">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setIcon(em)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer ${
                        icon === em
                          ? "bg-emerald-500/25 ring-1 ring-emerald-400"
                          : "hover:bg-slate-800"
                      }`}
                    >
                      <ListBadgeIcon icon={em} className="w-6 h-6" />
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.newListPlaceholder}
                    className="flex-1 min-w-0 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer shrink-0"
                  >
                    {t.createBtn}
                  </button>
                </div>
              </form>
            )}

            {panel === "join" && (
              <form
                onSubmit={handleJoin}
                className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/35 flex gap-2"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t.joinCodePlaceholder}
                  className="flex-1 min-w-0 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm font-mono uppercase tracking-wider text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={joinBusy || !joinCode.trim()}
                  className="px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer shrink-0"
                >
                  {joinBusy ? t.joiningBtn : t.joinListBtn}
                </button>
              </form>
            )}
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
