// En-tête de conversation façon WhatsApp : avatar, nom et présence,
// recherche dans les messages et menu d'actions.

import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { AIAvatar, BackIcon, CloseIcon, MoreIcon, NewChatIcon, SearchIcon, SpeakerIcon } from "./waIcons";

interface Props {
  onMenu: () => void;
  onNew: () => void;
  streaming: boolean;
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
  onMenu, onNew, streaming, searchOpen, onSearchOpen, searchQuery, onSearchChange,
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
    <header className="shrink-0 bg-[#f0f2f5] shadow-[0_1px_0_rgba(11,20,26,0.08)]">
      <div className="flex h-[58px] items-center gap-2 px-2 sm:px-4">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Ouvrir l'historique des conversations"
          className="grid size-9 shrink-0 place-items-center rounded-full text-[#54656f] transition hover:bg-black/5 lg:hidden"
        >
          <BackIcon />
        </button>

        <AIAvatar className="size-10" />

        <div className="min-w-0 flex-1 pl-1">
          <p className="truncate text-[16px] font-semibold leading-tight text-[#111b21]">Classora IA</p>
          <p className={cn("truncate text-[12px] leading-tight", streaming ? "text-[#00a884]" : "text-[#667781]")}>
            {streaming ? "écrit…" : "en ligne"}
          </p>
        </div>

        <div className="flex items-center gap-0.5 text-[#54656f]">
          <button
            type="button"
            onClick={searchOpen ? onCloseSearch : onSearchOpen}
            aria-label={searchOpen ? "Fermer la recherche" : "Rechercher dans la conversation"}
            title="Rechercher"
            className={cn("grid size-9 place-items-center rounded-full transition hover:bg-black/5", searchOpen && "bg-black/5 text-[#00a884]")}
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            onClick={onNew}
            aria-label="Nouvelle conversation"
            title="Nouvelle conversation"
            className="grid size-9 place-items-center rounded-full transition hover:bg-black/5"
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
              className="grid size-9 place-items-center rounded-full transition hover:bg-black/5"
            >
              <MoreIcon />
            </button>
            {menuOpen && (
              <div role="menu" className="popover-enter absolute right-0 top-11 z-30 w-64 overflow-hidden rounded-xl bg-white py-1.5 shadow-[0_4px_20px_rgba(11,20,26,0.18)] ring-1 ring-black/5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onNew(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-[#111b21] hover:bg-[#f0f2f5]"
                >
                  <NewChatIcon className="size-4 text-[#54656f]" />
                  Nouvelle conversation
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={speakOn}
                  onClick={() => { onToggleSpeak(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-[#111b21] hover:bg-[#f0f2f5]"
                >
                  <SpeakerIcon className={cn("size-4", speakOn ? "text-[#00a884]" : "text-[#54656f]")} />
                  <span className="flex-1">Lire les réponses à voix haute</span>
                  {speakOn && <span className="text-[12px] font-semibold text-[#00a884]">Activé</span>}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onToggleTheme(); setMenuOpen(false); }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] text-[#111b21] hover:bg-[#f0f2f5]"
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
        <div className="flex items-center gap-2 border-t border-black/5 px-3 py-2 sm:px-4">
          <SearchIcon className="size-4 shrink-0 text-[#667781]" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onCloseSearch(); }}
            placeholder="Rechercher dans la conversation"
            aria-label="Rechercher dans la conversation"
            className="wa-input min-w-0 flex-1 bg-transparent text-[14px] text-[#111b21] placeholder:text-[#667781] focus:outline-none"
          />
          {searchQuery && (
            <button type="button" onClick={() => onSearchChange("")} aria-label="Effacer la recherche" className="grid size-7 place-items-center rounded-full text-[#667781] hover:bg-black/5">
              <CloseIcon className="size-4" />
            </button>
          )}
          <button type="button" onClick={onCloseSearch} aria-label="Fermer la recherche" className="grid size-7 place-items-center rounded-full text-[#667781] hover:bg-black/5">
            <CloseIcon className="size-4" />
          </button>
        </div>
      )}
    </header>
  );
}
