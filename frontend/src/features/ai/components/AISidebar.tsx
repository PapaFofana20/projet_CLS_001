// Liste des discussions façon WhatsApp : colonne d'icônes rétractable sur
// ordinateur, panneau blanc de conversations, recherche et actions par ligne.
// Sur mobile, la liste s'ouvre en tiroir depuis la gauche.

import { useMemo, useState } from "react";
import { cn } from "@/utils/cn";
import { AIAvatar, ChatIcon, ChevronLeftIcon, CloseIcon, DeleteIcon, EditIcon, NewChatIcon, SearchIcon } from "./waIcons";
import type { AIConversation } from "../types/ai.types";

interface Props {
  conversations: AIConversation[];
  activeId: string | null;
  collapsed: boolean;
  drawerOpen: boolean;
  onToggleCollapse: () => void;
  onCloseDrawer: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

function formatConversationDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const today = new Date();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return time;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}

function groupLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Récents";
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (d.getTime() >= startOfDay) return "Aujourd'hui";
  const weekAgo = startOfDay - 6 * 86_400_000;
  if (d.getTime() >= weekAgo) return "Cette semaine";
  return "Plus anciens";
}

export function AISidebar({
  conversations, activeId, collapsed, drawerOpen,
  onToggleCollapse, onCloseDrawer, onNew, onSelect, onRename, onDelete,
}: Props) {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? conversations.filter((c) => c.title.toLowerCase().includes(q)) : conversations;
  }, [conversations, search]);

  const groups = useMemo(() => {
    const map = new Map<string, AIConversation[]>();
    for (const c of filtered) {
      const label = groupLabel(c.updated_at);
      map.set(label, [...(map.get(label) ?? []), c]);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const compact = collapsed && !drawerOpen;

  const rail = (
    <div className="flex h-full w-full flex-col items-center gap-2 bg-[#f0f2f5] py-3">
      <button type="button" onClick={onToggleCollapse} aria-label="Afficher les discussions" title="Discussions" className="grid size-11 place-items-center rounded-full text-[#00a884] transition hover:bg-black/5">
        <ChatIcon className="size-6" />
      </button>
      <button type="button" onClick={() => { onNew(); onCloseDrawer(); }} aria-label="Nouvelle conversation" title="Nouvelle conversation" className="grid size-11 place-items-center rounded-full bg-[#00a884] text-white shadow-sm transition hover:bg-[#008f6f]">
        <NewChatIcon className="size-5" />
      </button>
      <div className="mt-auto">
        <AIAvatar className="size-9" />
      </div>
    </div>
  );

  const content = (
    <div className="flex h-full flex-col bg-[#f0f2f5]">
      <div className="flex h-[58px] shrink-0 items-center gap-2 px-4">
        <h2 className="min-w-0 flex-1 truncate text-[20px] font-bold text-[#111b21]">Discussions</h2>
        <button
          type="button"
          onClick={() => { onNew(); onCloseDrawer(); }}
          aria-label="Nouvelle conversation"
          title="Nouvelle conversation"
          className="grid size-9 place-items-center rounded-full bg-[#00a884] text-white shadow-sm transition hover:bg-[#008f6f]"
        >
          <NewChatIcon />
        </button>
        <button
          type="button"
          onClick={drawerOpen ? onCloseDrawer : onToggleCollapse}
          aria-label={drawerOpen ? "Fermer les discussions" : "Replier les discussions"}
          className="grid size-9 place-items-center rounded-full text-[#54656f] transition hover:bg-black/5"
        >
          {drawerOpen ? <CloseIcon /> : <ChevronLeftIcon />}
        </button>
      </div>

      <div className="shrink-0 px-3 pb-2.5">
        <div className="flex h-9 items-center gap-2 rounded-lg bg-white px-3 shadow-[0_1px_1px_rgba(11,20,26,0.08)]">
          <SearchIcon className="size-4 shrink-0 text-[#667781]" />
          <label htmlFor="ai-history-search" className="sr-only">Rechercher une conversation</label>
          <input
            id="ai-history-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une discussion"
            className="wa-input w-full min-w-0 bg-transparent text-[13px] text-[#111b21] placeholder:text-[#667781] focus:outline-none"
          />
        </div>
      </div>

      <nav aria-label="Historique des conversations" className="no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-white">
        {groups.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-[#667781]">
            {search ? "Aucune discussion trouvée." : "Vos discussions apparaîtront ici."}
          </p>
        ) : groups.map(([label, items]) => (
          <div key={label}>
            <p className="px-4 pb-1 pt-3 text-[11px] font-medium text-[#00a884]">{label}</p>
            <ul>
              {items.map((c) => {
                const active = activeId === c.id;
                if (editingId === c.id) {
                  return (
                    <li key={c.id} className="px-2 py-1">
                      <form
                        onSubmit={(e) => { e.preventDefault(); onRename(c.id, editValue); setEditingId(null); }}
                        className="flex items-center gap-1 rounded-lg bg-[#f0f2f5] px-2 py-1.5"
                      >
                        <input
                          autoFocus
                          value={editValue}
                          maxLength={100}
                          onChange={(e) => setEditValue(e.target.value)}
                          aria-label="Renommer la conversation"
                          className="min-w-0 flex-1 bg-transparent text-[13px] text-[#111b21] focus:outline-none"
                        />
                        <button type="submit" aria-label="Enregistrer" className="rounded-full bg-[#00a884] px-2 py-1 text-xs font-semibold text-white">OK</button>
                        <button type="button" onClick={() => setEditingId(null)} aria-label="Annuler" className="grid size-7 place-items-center rounded-full text-[#667781] hover:bg-black/5">
                          <CloseIcon className="size-4" />
                        </button>
                      </form>
                    </li>
                  );
                }
                return (
                  <li key={c.id} className="group relative">
                    {confirmDeleteId === c.id ? (
                      <div className="flex items-center gap-2 px-4 py-3 text-[12px] text-[#111b21]">
                        <span className="min-w-0 flex-1 truncate">Supprimer cette discussion ?</span>
                        <button type="button" onClick={() => { onDelete(c.id); setConfirmDeleteId(null); }} className="rounded-full bg-[#d92d20] px-2.5 py-1 font-semibold text-white">Oui</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-full px-2 py-1 text-[#667781] hover:bg-black/5">Non</button>
                      </div>
                    ) : (
                      <div className={cn("flex items-center gap-3 px-4 py-2.5 transition", active ? "bg-[#f0f2f5]" : "hover:bg-[#f8f8f8]")}>
                        <button
                          type="button"
                          onClick={() => { onSelect(c.id); onCloseDrawer(); }}
                          title={c.title}
                          aria-current={active ? "page" : undefined}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <AIAvatar className="size-11" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-[14.5px] font-semibold text-[#111b21]">{c.title}</span>
                              <span className="shrink-0 text-[10.5px] text-[#667781]">{formatConversationDate(c.updated_at)}</span>
                            </span>
                            <span className="mt-0.5 flex items-center justify-between gap-2">
                              <span className="truncate text-[12.5px] text-[#667781]">Discussion avec Classora IA</span>
                            </span>
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                          <button type="button" onClick={() => { setEditingId(c.id); setEditValue(c.title); }} aria-label={`Renommer ${c.title}`} className="grid size-7 place-items-center rounded-full text-[#667781] hover:bg-black/5">
                            <EditIcon className="size-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteId(c.id)} aria-label={`Supprimer ${c.title}`} className="grid size-7 place-items-center rounded-full text-[#667781] hover:bg-red-50 hover:text-[#d92d20]">
                            <DeleteIcon className="size-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className={cn("no-print hidden h-full shrink-0 overflow-hidden border-r border-[#e4e6eb] transition-[width] duration-200 lg:flex", collapsed ? "w-[72px]" : "w-[320px]")}
        onMouseEnter={() => { if (collapsed) onToggleCollapse(); }}
        onMouseLeave={() => { if (!collapsed) onToggleCollapse(); }}
      >
        {compact ? rail : content}
      </aside>
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-overlay lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={onCloseDrawer} aria-hidden="true" />
          <aside role="dialog" aria-modal="true" aria-label="Discussions Classora AI" className="drawer-enter absolute inset-y-0 left-0 w-[19rem] max-w-[88vw] overflow-hidden bg-[#f0f2f5] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-soft">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
