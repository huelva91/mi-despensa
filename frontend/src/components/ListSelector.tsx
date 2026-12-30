import React, { useState } from "react";
import { Plus, Trash2, UserPlus, Users, X } from "lucide-react";
import { useI18n } from "../context/I18nContext";
import type { ShoppingList } from "../types";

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
  const [panel, setPanel] = useState<"none" | "create" | "join">("none");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🛒");
  const [joinCode, setJoinCode] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim(), icon);
    setName("");
    setPanel("none");
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim() || joinBusy) return;
    setJoinBusy(true);
    try {
      await onJoin(joinCode.trim());
      setJoinCode("");
      setPanel("none");
    } finally {
      setJoinBusy(false);
    }
  }

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {lists.map((lst) => {
          const active = lst.id === activeListId;
          return (
            <div key={lst.id} className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onSelect(lst.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20"
                    : "bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-700"
                }`}
              >
                <span>{lst.icon}</span>
                <span>{lst.name}</span>
                {lst.member_count > 1 && (
                  <span
                    title={t.sharedTooltip(lst.member_count)}
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                      active ? "text-slate-950/75" : "text-slate-400"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    {lst.member_count}
                  </span>
                )}
                {lst.pending_count > 0 && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                      active
                        ? "bg-slate-950/20 text-slate-950"
                        : "bg-slate-800 text-emerald-400"
                    }`}
                  >
                    {lst.pending_count}
                  </span>
                )}
              </button>

              {active && (
                <>
                  <button
                    type="button"
                    title={t.shareListTitle}
                    onClick={() => onShare(lst.id)}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40 cursor-pointer"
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
                      className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setPanel((p) => (p === "create" ? "none" : "create"))}
          className="shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-sm text-slate-300 hover:text-emerald-300 bg-slate-900/60 border border-dashed border-slate-700 hover:border-emerald-500/50 transition cursor-pointer"
        >
          {panel === "create" ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{t.newListBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => setPanel((p) => (p === "join" ? "none" : "join"))}
          className="shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-sm text-slate-300 hover:text-emerald-300 bg-slate-900/60 border border-dashed border-slate-700 hover:border-emerald-500/50 transition cursor-pointer"
        >
          {panel === "join" ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          <span>{t.joinListBtn}</span>
        </button>
      </div>

      {panel === "create" && (
        <form
          onSubmit={handleCreate}
          className="mt-2.5 p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-2"
        >
          <div className="flex gap-1">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIcon(em)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-base cursor-pointer ${
                  icon === em
                    ? "bg-emerald-500/25 ring-1 ring-emerald-400"
                    : "hover:bg-slate-800"
                }`}
              >
                {em}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.newListPlaceholder}
            className="flex-1 min-w-[160px] rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            {t.createBtn}
          </button>
        </form>
      )}

      {panel === "join" && (
        <form
          onSubmit={handleJoin}
          className="mt-2.5 p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder={t.joinCodePlaceholder}
            className="flex-1 min-w-[180px] rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-sm font-mono uppercase tracking-wider text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={joinBusy || !joinCode.trim()}
            className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            {joinBusy ? t.joiningBtn : t.joinListBtn}
          </button>
        </form>
      )}
    </div>
  );
}
