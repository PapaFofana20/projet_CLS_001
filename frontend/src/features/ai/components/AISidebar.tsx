// Panneau latéral Classora AI : nouvelle conversation, recherche, historique,
// renommage/suppression, paramètres IA et profil. Rétractable sur desktop,
// tiroir coulissant sur mobile.

import { useMemo, useState } from "react";
import { Logo, LogoMark, ProfileAvatar } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/utils/cn";
import { ROLE_LABELS } from "@/utils/permissions";
import type { AIConversation, AICapabilities } from "../types/ai.types";

interface Props {
  conversations: AIConversation[];
  activeId: string | null;
  capabilities: AICapabilities | null;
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
  conversations, activeId, capabilities, collapsed, drawerOpen,
  onToggleCollapse, onCloseDrawer, onNew, onSelect, onRename, onDelete,
}: Props) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? conversations.filter((c) => c.title.toLowerCase().includes(q)) : conversations;
    return list;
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
    <div className="flex h-full flex-col text-white">
      {/* Identité Classora AI */}
      <div className={cn("flex h-[68px] shrink-0 items-center gap-2", compact ? "justify-center px-3" : "px-4")}>
        {compact ? (
          <button type="button" onClick={onToggleCollapse} aria-label="Déplier le panneau Classora AI" className="grid size-11 place-items-center rounded-xl hover:bg-white/10">
            <LogoMark className="size-9" />
          </button>
        ) : (
          <>
            <Logo dark className="h-7" to="/app" />
            <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-forest">AI</span>
            <button
              type="button"
              onClick={drawerOpen ? onCloseDrawer : onToggleCollapse}
              aria-label={drawerOpen ? "Fermer le panneau" : "Réduire le panneau"}
              className="ml-auto grid size-8 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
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
          className={cn("flex min-h-11 items-center justify-center gap-2 rounded-full bg-lime text-sm font-bold text-forest transition hover:bg-[#b8e553]", compact ? "w-full px-0" : "w-full px-4")}
        >
          <Icon name="add" className="text-[20px]" />
          {!compact && "Nouvelle conversation"}
        </button>
      </div>

      {/* En-tête pliable de l'historique */}
      {!compact && (
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          aria-expanded={historyOpen}
          aria-controls="ai-history-panel"
          className="mx-3 mt-3 flex min-h-9 shrink-0 items-center justify-between rounded-xl px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <span>Historique</span>
          <Icon name="expand_more" className={cn("text-[18px] transition-transform duration-200", historyOpen && "rotate-180")} />
        </button>
      )}

      {/* Recherche + liste des conversations, repliables ensemble */}
      {!compact && (
        <div id="ai-history-panel" className={cn("min-h-0 flex-1 flex-col", historyOpen ? "flex" : "hidden")}>
          <div className="shrink-0 px-3 pt-3">
            <div className="flex min-h-10 items-center gap-2 rounded-xl bg-white/10 px-3">
              <Icon name="search" className="text-[18px] text-white/60" />
              <label htmlFor="ai-history-search" className="sr-only">Rechercher une conversation</label>
              <input
                id="ai-history-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher…"
                className="w-full min-w-0 bg-transparent py-2 text-xs text-white placeholder:text-white/50 focus:outline-none"
              />
            </div>
          </div>

          <nav aria-label="Historique des conversations" className="no-scrollbar mt-3 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3">
            {groups.length === 0 ? (
              !compact && <p className="px-3 py-6 text-center text-xs text-white/50">{search ? "Aucun résultat." : "Vos conversations apparaîtront ici."}</p>
            ) : groups.map(([label, items]) => (
              <div key={label} className="mb-3">
                {!compact && <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">{label}</p>}
                <ul className="space-y-0.5">
                  {items.map((c) => {
                    const active = activeId === c.id;
                    if (editingId === c.id) {
                      return (
                        <li key={c.id} className="px-1">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              onRename(c.id, editValue);
                              setEditingId(null);
                            }}
                            className="flex items-center gap-1 rounded-xl bg-white/10 p-1"
                          >
                            <input
                              autoFocus
                              value={editValue}
                              maxLength={100}
                              onChange={(e) => setEditValue(e.target.value)}
                              aria-label="Renommer la conversation"
                              className="min-w-0 flex-1 rounded-lg bg-forest-600 px-2 py-1 text-xs text-white focus:outline-none"
                            />
                            <button type="submit" aria-label="Enregistrer" className="grid size-7 place-items-center rounded-lg bg-lime text-forest"><Icon name="check" className="text-[16px]" /></button>
                            <button type="button" onClick={() => setEditingId(null)} aria-label="Annuler" className="grid size-7 place-items-center rounded-lg text-white/70"><Icon name="close" className="text-[16px]" /></button>
                          </form>
                        </li>
                      );
                    }
                    return (
                      <li key={c.id} className="relative">
                        {confirmDeleteId === c.id && !compact ? (
                          <div className="flex items-center gap-1 rounded-xl bg-danger/20 px-2 py-1.5 text-[11px]">
                            <span className="min-w-0 flex-1 truncate font-medium">Supprimer ?</span>
                            <button type="button" onClick={() => { onDelete(c.id); setConfirmDeleteId(null); }} className="rounded-lg bg-danger px-2 py-1 font-bold text-white">Oui</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg px-2 py-1 text-white/80">Non</button>
                          </div>
                        ) : (
                          <div className={cn("group flex items-center rounded-xl transition", active ? "bg-white/15" : "hover:bg-white/10")}>
                            <button
                              type="button"
                              onClick={() => { onSelect(c.id); onCloseDrawer(); }}
                              title={c.title}
                              aria-current={active ? "page" : undefined}
                              className={cn("flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left text-xs font-medium", compact ? "justify-center px-0" : "px-3")}
                            >
                              <Icon name="forum" className={cn("shrink-0 text-[17px]", active ? "text-lime" : "text-white/50")} />
                              {!compact && <span className="truncate">{c.title}</span>}
                            </button>
                            {!compact && (
                              <div className="flex shrink-0 items-center gap-0.5 pr-1 lg:hidden lg:group-hover:flex lg:group-focus-within:flex">
                                <button type="button" onClick={() => { setEditingId(c.id); setEditValue(c.title); }} aria-label={`Renommer ${c.title}`} className="grid size-7 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white">
                                  <Icon name="edit" className="text-[15px]" />
                                </button>
                                <button type="button" onClick={() => setConfirmDeleteId(c.id)} aria-label={`Supprimer ${c.title}`} className="grid size-7 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white">
                                  <Icon name="delete" className="text-[15px]" />
                                </button>
                              </div>
                            )}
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
      )}

      {/* Paramètres IA + profil */}
      <div className="shrink-0 space-y-2 border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Paramètres Classora AI"
          className={cn("flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-white/85 transition hover:bg-white/10", compact && "justify-center px-0")}
        >
          <Icon name="tune" className="text-[20px]" />
          {!compact && "Paramètres IA"}
        </button>
        {user && (
          <div className={cn("flex items-center gap-2.5 rounded-xl bg-white/5 p-2", compact && "justify-center")}>
            <ProfileAvatar size={34} />
            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">{user.firstName} {user.lastName}</p>
                <p className="truncate text-[11px] text-lime">{ROLE_LABELS[user.role] ?? user.role}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className={cn("no-print hidden h-full shrink-0 flex-col overflow-hidden rounded-3xl bg-forest shadow-card transition-[width] duration-200 lg:flex", collapsed ? "w-[76px]" : "w-[272px]")}>
        {content}
      </aside>
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-overlay lg:hidden">
          <div className="absolute inset-0 bg-forest/60 backdrop-blur-sm" onClick={onCloseDrawer} aria-hidden="true" />
          <aside role="dialog" aria-modal="true" aria-label="Historique Classora AI" className="absolute inset-y-0 left-0 w-[19rem] max-w-[88vw] overflow-hidden bg-forest pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-soft drawer-enter">
            {content}
          </aside>
        </div>
      )}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Paramètres Classora AI" size="md">
        <div className="space-y-4 text-sm text-ink">
          <div className="rounded-2xl bg-lime-pale p-4">
            <p className="font-bold text-forest">Profil actif : {capabilities?.roleLabel ?? ROLE_LABELS[user?.role ?? "eleve"]}</p>
            <p className="mt-1 text-xs text-forest/70">Les capacités et les données accessibles sont déterminées côté serveur à partir de votre compte authentifié.</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-forest/60">Outils disponibles</p>
            <div className="flex flex-wrap gap-1.5">
              {(capabilities?.tools ?? []).map((t) => (
                <span key={t.name} className="rounded-full bg-mist px-2.5 py-1 text-[11px] font-semibold text-forest">{t.name}</span>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-forest/10 p-4 text-xs leading-relaxed text-neutral-600">
            <p className="font-bold text-ink">Confidentialité</p>
            <p className="mt-1">L'historique est privé et limité à votre compte et à votre établissement. Les identités personnelles des élèves ne sont pas transmises au fournisseur IA : seules des références techniques anonymisées et des agrégats autorisés sont utilisés.</p>
          </div>
        </div>
      </Modal>
    </>
  );
}
