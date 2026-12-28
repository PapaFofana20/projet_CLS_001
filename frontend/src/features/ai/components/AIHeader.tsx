// En-tête discret de Classora AI : nom de l'assistant, menu mobile,
// bascule clair/sombre et avatar utilisateur.
import { useAuth } from "@/context/AuthContext";
import { Icon } from "@/components/ui/Icon";
import type { AIConversation } from "../types/ai.types";

const SunIcon = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="5" />
    <path d="M12 1v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
  </svg>
);

const MoonIcon = (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
  </svg>
);

interface Props {
  activeConversation: AIConversation | undefined;
  onMenu: () => void;
  onNew: () => void;
  onToggleTheme: () => void;
  isDark: boolean;
}

export function AIHeader({ activeConversation, onMenu, onNew, onToggleTheme, isDark }: Props) {
  const { user } = useAuth();

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-4 border-b border-white/60 transition-colors duration-300" style={{ borderColor: isDark ? "#333333" : "rgba(255,255,255,0.6)" }}>
      <button
        type="button"
        onClick={onMenu}
        aria-label="Ouvrir l'historique Classora AI"
        className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-white/60 dark:hover:bg-white/10 lg:hidden"
        style={{ color: isDark ? "#a3a3a3" : "#737373" }}
      >
        <Icon name="menu" />
      </button>

      <div className="min-w-0 flex-1 items-center">
        <span className="block truncate text-[15px] font-medium text-ink dark:text-f5f5f5" style={{ color: isDark ? "#f5f5f5" : "#111111" }}>
          {activeConversation?.title ?? "Classora AI"}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
          title={isDark ? "Mode clair" : "Mode sombre"}
          className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-white/60 dark:hover:bg-white/10"
          style={{ color: isDark ? "#a3a3a3" : "#737373" }}
        >
          {isDark ? SunIcon : MoonIcon}
        </button>
        {user && (
          <button
            type="button"
            aria-label={`Profil de ${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "Profil utilisateur"}
            className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-white/60 dark:hover:bg-white/10"
            style={{ color: isDark ? "#a3a3a3" : "#737373" }}
          >
            <Icon name="account_circle" className="text-[20px]" />
          </button>
        )}
        <button
          type="button"
          onClick={onNew}
          aria-label="Nouvelle conversation"
          title="Nouvelle conversation"
          className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-white/60 dark:hover:bg-white/10 lg:hidden"
          style={{ color: isDark ? "#a3a3a3" : "#737373" }}
        >
          <Icon name="edit" className="text-[20px]" />
        </button>
      </div>
    </header>
  );
}
