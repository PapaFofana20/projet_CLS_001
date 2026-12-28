// Sidebar latérale Classora AI, façon ChatGPT premium : fond clair,
// bouton « Nouvelle conversation », recherche, historique groupé par date.
// Rétractable sur desktop, tiroir coulissant sur mobile.
// (Ni paramètres inventés ni profil en double : ils vivent déjà dans le tableau de bord.)

import { useMemo, useState } from "react";
import { LogoMark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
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

function groupLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Récents";
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (date.getTime() >= startOfDay) return "Aujourd'hui";
  const weekAgo = startOfDay - 6 * 86_400_000;
  if (date.getTime() >= weekAgo) return "Cette semaine";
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

  const content = (
    <div className="flex h-full flex-col text-ink">
      {/* Barre supérieure : logo + repliage / fermeture */}
      <div className={cn("flex h-12 shrink-0 items-center", compact ? "justify-center px-2" : "px-3")}>
        {compact ? (
          <button type="button" onClick={onToggleCollapse} aria-label="Déplouer l'historique" className="grid size-10 place-items-center rounded-full transition hover:bg-white/70 dark:hover:bg-white/10">
            <LogoMark className="size-7" />
          </button>
        ) : (
          <>
            <img src="/images/classora-ia.webp" alt="Classora IA" width={668} height={104} className="h-5 w-auto" />
            <button
              type="button"
              onClick={drawerOpen ? onCloseDrawer : onToggleCollapse}
              aria-label={drawerOpen ? "Fermer l'historique" : "Replier l'historique"}
              className="ml-auto grid size-8 place-items-center rounded-full text-neutral-500 transition hover:bg-white/70 dark:hover:bg-white/10 hover:text-ink"
            >
              <Icon name={drawerOpen ? "close" : "chevron_left"} className="text-[20px]" />
            </button>
          </>
        )}
      </div>

      {/* Nouvelle conversation */}
      <div className={cn("shrink-0", compact ? "px-2" : "px-3")}>
        <button
          type="button"
          onClick={() => { onNew(); onCloseDrawer(); }}
          aria-label="Nouvelle conversation"
          title="Nouvelle conversation"
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-full bg-lime text-sm font-semibold text-forest transition hover:bg-[#b8e553]",
            compact ? "w-full px-0" : "w-full px-4",
          )}
        >
          <Icon name="add" className="text-[20px]" />
          {!compact && "Nouvelle conversation"}
        </button>
      </div>

      {/* Recherche */}
      {!compact && (
        <div className="shrink-0 px-3 pt-3">
          <div className="flex min-h-9 items-center gap-2 rounded-full bg-white px-3 dark:bg-[#212121]">
            <Icon name="search" className="shrink-0 text-[17px] text-neutral-400 dark:text-a3a3a3" />
            <label htmlFor="ai-history-search" className="sr-only">Rechercher une conversation</label>
            <input
              id="ai-history-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher des conversations"
              className="w-full min-w-0 bg-transparent py-1.5 text-[13px] text-ink dark:text-f5f5f5 placeholder:text-neutral-400 dark:placeholder-text-a3a3a3 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Historique groupé */}
      {!compact && (
        <nav aria-label="Historique des conversations" className="no-scrollbar mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3">
          {groups.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-neutral-400 dark:text-a3a3a3">{search ? "Aucun résultat." : "Vos conversations apparaîtront ici."}</p>
          ) : groups.map(([label, items]) => (
            <div key={label} className="mb-3">
              <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-neutral-400 dark:text-a3a3a3">{label}</p>
              <ul className="space-y-0.5">
                {items.map((c) => {
                  const active = activeId === c.id;
                  if (editingId === c.id) {
                    return (
                      <li key={c.id} className="px-1">
                        <form
                          onSubmit={(e) => { e.preventDefault(); onRename(c.id, editValue); setEditingId(null); }}
                          className="flex items-center gap-1 rounded-lg bg-white dark:bg-[#212121] p-1 shadow-sm"
                        >
                          <input
                            autoFocus
                            value={editValue}
                            maxLength={100}
                            onChange={(e) => setEditValue(e.target.value)}
                            aria-label="Renommer la conversation"
                            className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 text-[13px] text-ink dark:text-f5f5f5 focus:outline-none"
                          />
                          <button type="submit" aria-label="Enregistrer" className="grid size-7 shrink-0 place-items-center rounded-md bg-lime text-forest"><Icon name="check" className="text-[16px]" /></button>
                          <button type="button" onClick={() => setEditingId(null)} aria-label="Annuler" className="grid size-7 shrink-0 place-items-center rounded-md text-neutral-500 dark:text-a3a3a3 hover:bg-mist dark:hover:bg-white/10"><Icon name="close" className="text-[16px]" /></button>
                        </form>
                      </li>
                    );
                  }
                  return (
                    <li key={c.id} className="group relative">
                      {confirmDeleteId === c.id ? (
                        <div className="flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1.5 text-[12px] text-neutral-600 dark:bg-red-50/20 dark:text-neutral-400">
                          <span className="min-w-0 flex-1 truncate">Supprimer ?</span>
                          <button type="button" onClick={() => { onDelete(c.id); setConfirmDeleteId(null); }} className="rounded-md bg-danger px-2 py-1 font-semibold text-white">Oui</button>
                          <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-md px-2 py-1 text-neutral-500 dark:text-a3a3a3 hover:bg-white dark:hover:bg-white/10">Non</button>
                        </div>
                      ) : (
                        <div className={cn("flex items-center rounded-lg transition", active ? "bg-white dark:bg-[#212121] shadow-sm" : "hover:bg-white/60 dark:hover:bg-white/10")}>
                          <button
                            type="button"
                            onClick={() => { onSelect(c.id); onCloseDrawer(); }}
                            title={c.title}
                            aria-current={active ? "page" : undefined}
                            className={cn("min-w-0 flex-1 truncate px-3 py-2 text-left text-[13px]", active ? "font-medium text-ink dark:text-f5f5f5" : "text-neutral-600 dark:text-a3a3a3")}
                          >
                            {c.title}
                          </button>
                          <div className="flex shrink-0 items-center pr-1 transition lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                            <button type="button" onClick={() => { setEditingId(c.id); setEditValue(c.title); }} aria-label={`Renommer ${c.title}`} className="grid size-7 place-items-center rounded-md text-neutral-400 dark:text-a3a3a3 hover:bg-mist dark:hover:bg-white/10 hover:text-ink">
                              <Icon name="edit" className="text-[15px]" />
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(c.id)} aria-label={`Supprimer ${c.title}`} className="grid size-7 place-items-center rounded-md text-neutral-400 dark:text-a3a3a3 hover:bg-red-50 dark:hover:bg-red-50/20 hover:text-danger">
                              <Icon name="delete" className="text-[15px]" />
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
      )}
    </div>
  );

  return (
    <>
      <aside className={cn("no-print hidden h-full shrink-0 flex-col overflow-hidden border-r border-white/60 transition-[width] duration-200 lg:flex", collapsed ? "w-[72px]" : "w-[260px]")} style={{ borderColor: "rgba(255,255,255,0.6)" }}>
        {content}
      </aside>
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-overlay lg:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onCloseDrawer} aria-hidden="true" />
          <aside role="dialog" aria-modal="true" aria-label="Historique Classora AI" className="drawer-enter absolute inset-y-0 left-0 w-[19rem] max-w-[88vw] overflow-hidden bg-white dark:bg-[#171717] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-soft">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
