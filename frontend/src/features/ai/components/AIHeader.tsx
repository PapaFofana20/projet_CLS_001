// En-tête de conversation : avatar et nom Classora IA, retour au tableau de
// bord sur mobile, accès aux discussions et recherche.

import { useEffect, useRef } from "react";
import { cn } from "@/utils/cn";
import { BackIcon, ChatIcon, CloseIcon, NewChatIcon, SearchIcon } from "./waIcons";

interface Props {
  onBack: () => void;
  onMenu: () => void;
  onNew: () => void;
  searchOpen: boolean;
  onSearchOpen: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCloseSearch: () => void;
}

export function AIHeader({
  onBack, onMenu, onNew, searchOpen, onSearchOpen, searchQuery, onSearchChange, onCloseSearch,
}: Props) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  return (
    <header className="shrink-0 border-b border-neutral-200/70 bg-white pt-[env(safe-area-inset-top)] md:pt-0">
      <div className="flex h-[60px] items-center gap-2 px-2 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Retour au tableau de bord"
          title="Retour au tableau de bord"
          className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-600 transition hover:bg-lime-soft hover:text-forest lg:hidden"
        >
          <BackIcon />
        </button>

        <div className="min-w-0 flex-1 pl-1">
          <img src="/images/classora-ia.webp" alt="Classora IA" width={668} height={104} className="h-[22px] w-auto object-contain" />
        </div>

        <div className="flex items-center gap-1 text-neutral-600">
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
