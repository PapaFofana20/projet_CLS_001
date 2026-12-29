// En-tête de conversation : avatar et nom Classora IA, retour au tableau de
// bord sur mobile, accès aux discussions, recherche et menu d'actions.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { AIAvatar, BackIcon, ChatIcon, CloseIcon, MoreIcon, NewChatIcon, SearchIcon, SpeakerIcon } from "./waIcons";

interface Props {
  onBack: () => void;
  onMenu: () => void;
  onNew: () => void;
  searchOpen: boolean;
  onSearchOpen: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCloseSearch: () => void;
  speakOn: boolean;
  onToggleSpeak: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function AIHeader({
  onBack, onMenu, onNew, searchOpen, onSearchOpen, searchQuery, onSearchChange,
  onCloseSearch, speakOn, onToggleSpeak, isDark, onToggleTheme,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <header className="shrink-0 border-b border-neutral-200 bg-white pt-[env(safe-area-inset-top)] md:pt-0">
      <div className="flex h-[58px] items-center gap-2 px-2 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour au tableau de bord"
          title="Retour au tableau de bord"
          className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-600 transition hover:bg-lime-soft hover:text-forest lg:hidden"
        >
          <BackIcon />
        </button>

        <AIAvatar className="size-10" />

        <div className="min-w-0 flex-1 pl-1">
          <img src="/images/classora-ia.webp" alt="Classora IA" width={668} height={104} className="h-[22px] w-auto object-contain" />
        </div>

        <div className="flex items-center gap-0.5 text-neutral-600">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Ouvrir l'historique des conversations"
            title="Discussions"
            className="grid size-9 place-items-center rounded-full transition hover:bg-lime-soft hover:text-forest lg:hidden"
          >
            <ChatIcon />
          </button>
          <button
            type="button"
            onClick={searchOpen ? onCloseSearch : onSearchOpen}
            aria-label={searchOpen ? "Fermer la recherche" : "Rechercher dans la conversation"}
            title="Rechercher"
            className={cn("grid size-9 place-items-center rounded-full transition hover:bg-lime-soft hover:text-forest", searchOpen && "bg-lime-soft text-forest")}
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            onClick={onNew}
            aria-label="Nouvelle conversation"
            title="Nouvelle conversation"
            className="grid size-9 place-items-center rounded-full transition hover:bg-lime-soft hover:text-forest"
          >
            <NewChatIcon />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Plus d'options"
              aria-expanded={menuOpen}
              title="Menu"
              className="grid size-9 place-items-center rounded-full transition hover:bg-lime-soft hover:text-forest"
            >
              <MoreIcon />
            </button>
            {menuOpen && (
              <div role="menu" className="popover-enter absolute right-0 top-11 z-30 w-64 overflow-hidden rounded-xl bg-white py-1.5 shadow-soft ring-1 ring-forest/10">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onNew(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-ink hover:bg-lime-pale"
                >
                  <NewChatIcon className="size-4 text-neutral-500" />
                  Nouvelle conversation
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={speakOn}
                  onClick={() => { onToggleSpeak(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-ink hover:bg-lime-pale"
                >
                  <SpeakerIcon className={cn("size-4", speakOn ? "text-forest" : "text-neutral-500")} />
                  <span className="flex-1">Lire les réponses à voix haute</span>
                  {speakOn && <span className="text-[12px] font-semibold text-forest">Activé</span>}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onToggleTheme(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-ink hover:bg-lime-pale"
                >
                  <span aria-hidden="true" className="grid size-4 place-items-center text-[14px]">{isDark ? "☀" : "☾"}</span>
                  {isDark ? "Thème clair" : "Thème sombre"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {searchOpen && (
        <div className="flex items-center gap-2 border-t border-neutral-100 px-3 py-2 sm:px-4">
          <SearchIcon className="size-4 shrink-0 text-neutral-400" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onCloseSearch(); }}
            placeholder="Rechercher dans la conversation"
            aria-label="Rechercher dans la conversation"
            className="wa-input min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-neutral-400 focus:outline-none"
          />
          {searchQuery && (
            <button type="button" onClick={() => onSearchChange("")} aria-label="Effacer la recherche" className="grid size-7 place-items-center rounded-full text-neutral-400 hover:bg-lime-soft hover:text-forest">
              <CloseIcon className="size-4" />
            </button>
          )}
          <button type="button" onClick={onCloseSearch} aria-label="Fermer la recherche" className="grid size-7 place-items-center rounded-full text-neutral-400 hover:bg-lime-soft hover:text-forest">
            <CloseIcon className="size-4" />
          </button>
        </div>
      )}
    </header>
  );
}
