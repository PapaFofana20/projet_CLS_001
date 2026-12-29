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
    <div className="flex h-full w-full flex-col items-center gap-2 bg-lime-pale py-3">
      <button type="button" onClick={onToggleCollapse} aria-label="Afficher les discussions" title="Discussions" className="grid size-11 place-items-center rounded-full text-forest transition hover:bg-lime-soft">
        <ChatIcon className="size-6" />
      </button>
      <button type="button" onClick={() => { onNew(); onCloseDrawer(); }} aria-label="Nouvelle conversation" title="Nouvelle conversation" className="grid size-11 place-items-center rounded-full bg-forest text-lime shadow-sm transition hover:bg-forest-600">
        <NewChatIcon className="size-5" />
      </button>
      <div className="mt-auto">
        <AIAvatar className="size-8" />
      </div>
    </div>
  );

  const content = (
      <div className="flex h-full flex-col min-w-0 bg-lime-pale">
      <div className="flex h-[58px] shrink-0 items-center gap-2 px-4">
        <h2 className="min-w-0 flex-1 truncate text-[20px] font-bold text-ink">Discussions</h2>
        <button
          type="button"
          onClick={() => { onNew(); onCloseDrawer(); }}
          aria-label="Nouvelle conversation"
          title="Nouvelle conversation"
          className="grid size-9 place-items-center rounded-full bg-forest text-lime shadow-sm transition hover:bg-forest-600"
        >
          <NewChatIcon />
        </button>
        <button
          type="button"
          onClick={drawerOpen ? onCloseDrawer : onToggleCollapse}
          aria-label={drawerOpen ? "Fermer les discussions" : "Replier les discussions"}
          className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-lime-soft"
        >
          {drawerOpen ? <CloseIcon /> : <ChevronLeftIcon />}
        </button>
      </div>

      <div className="shrink-0 px-4 pb-3">
        <div className="flex h-10 items-center gap-2.5 rounded-lg border border-neutral-200 bg-mist px-3">
          <SearchIcon className="size-4 shrink-0 text-neutral-400" />
          <label htmlFor="ai-history-search" className="sr-only">Rechercher une conversation</label>
          <input
            id="ai-history-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une discussion"
            className="wa-input w-full min-w-0 bg-transparent text-[13px] text-ink placeholder:text-neutral-500 focus:outline-none"
          />
        </div>
      </div>

      <nav aria-label="Historique des conversations" className="no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-hidden bg-lime-pale">
        {groups.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-neutral-500">
            {search ? "Aucune discussion trouvée." : "Vos discussions apparaîtront ici."}
          </p>
        ) : groups.map(([label, items]) => (
          <div key={label} className="min-w-0 border-b border-neutral-200/40 [&:last-child]:border-0 pb-2">
            <p className="px-4 pb-1 pt-3 text-[11px] font-medium text-forest">{label}</p>
            <ul className="min-w-0">
              {items.map((c) => {
                const active = activeId === c.id;
                if (editingId === c.id) {
                  return (
                    <li key={c.id} className="px-2 py-1 min-w-0">
                      <form
                        onSubmit={(e) => { e.preventDefault(); onRename(c.id, editValue); setEditingId(null); }}
                        className="flex items-center gap-1 rounded-lg bg-lime-pale px-2 py-1.5"
                      >
                        <input
                          autoFocus
                          value={editValue}
                          maxLength={100}
                          onChange={(e) => setEditValue(e.target.value)}
                          aria-label="Renommer la conversation"
                          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink focus:outline-none"
                        />
                        <button type="submit" aria-label="Enregistrer" className="rounded-full bg-forest px-2 py-1 text-xs font-semibold text-lime">OK</button>
                        <button type="button" onClick={() => setEditingId(null)} aria-label="Annuler" className="grid size-7 place-items-center rounded-full text-neutral-500 hover:bg-lime-soft">
                          <CloseIcon className="size-4" />
                        </button>
                      </form>
                    </li>
                  );
                }
                return (
                  <li key={c.id} className="group relative">
                    {confirmDeleteId === c.id ? (
                      <div className="flex items-center gap-2 px-4 py-3 text-[12px] text-ink">
                        <span className="min-w-0 flex-1 truncate">Supprimer cette discussion ?</span>
                        <button type="button" onClick={() => { onDelete(c.id); setConfirmDeleteId(null); }} className="rounded-full bg-danger px-2.5 py-1 font-semibold text-white">Oui</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-full px-2 py-1 text-neutral-500 hover:bg-lime-soft">Non</button>
                      </div>
                    ) : (
                      <div className={cn("flex items-center gap-3 px-4 py-2.5 transition", active ? "bg-lime-soft" : "hover:bg-lime/20")}>
                        <button
                          type="button"
                          onClick={() => { onSelect(c.id); onCloseDrawer(); }}
                          title={c.title}
                          aria-current={active ? "page" : undefined}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="min-w-0 flex items-center justify-between gap-2">
                              <span className={cn("truncate text-[13px] font-semibold", active ? "text-forest" : "text-ink")}>{c.title}</span>
                              <span className="shrink-0 text-[10px] text-neutral-500">{formatConversationDate(c.updated_at)}</span>
                            </span>
                            <span className="mt-0.5 min-w-0 flex items-center justify-between gap-2">
                              <span className="truncate text-[11px] text-neutral-500">Discussion avec Classora IA</span>
                            </span>
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                          <button type="button" onClick={() => { setEditingId(c.id); setEditValue(c.title); }} aria-label={`Renommer ${c.title}`} className="grid size-7 place-items-center rounded-full text-neutral-500 hover:bg-lime-soft">
                            <EditIcon className="size-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteId(c.id)} aria-label={`Supprimer ${c.title}`} className="grid size-7 place-items-center rounded-full text-neutral-500 hover:bg-red-50 hover:text-danger">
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
        className={cn("no-print hidden h-full shrink-0 overflow-hidden border-r border-neutral-200 transition-[width] duration-200 lg:flex", collapsed ? "w-[72px]" : "w-[320px]")}
        onMouseEnter={() => { if (collapsed) onToggleCollapse(); }}
        onMouseLeave={() => { if (!collapsed) onToggleCollapse(); }}
      >
        {compact ? rail : content}
      </aside>
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-overlay lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={onCloseDrawer} aria-hidden="true" />
          <aside role="dialog" aria-modal="true" aria-label="Discussions Classora AI" className="drawer-enter absolute inset-y-0 left-0 w-[19rem] max-w-[88vw] overflow-hidden bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-soft">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
