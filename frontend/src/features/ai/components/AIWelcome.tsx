// Écran d'accueil Classora AI : logo, salutation personnalisée par rôle
// et suggestions intelligentes de démarrage. Aucun contenu fictif.

import { useCurrentUser } from "@/context/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import type { AICapabilities } from "../types/ai.types";

const WELCOME_BY_ROLE: Record<string, { title: string; subtitle: string }> = {
  directeur: {
    title: "Bonjour, Direction",
    subtitle: "Analysez les résultats de votre établissement, préparez vos rapports et obtenez des recommandations intelligentes.",
  },
  professeur: {
    title: "Bonjour, Professeur",
    subtitle: "Préparez vos cours, analysez les résultats et facilitez votre suivi pédagogique.",
  },
  instituteur: {
    title: "Bonjour, Professeur",
    subtitle: "Préparez vos cours, analysez les résultats et facilitez votre suivi pédagogique.",
  },
  eleve: {
    title: "Bonjour !",
    subtitle: "Posez vos questions, révisez vos leçons et bénéficiez d'un accompagnement personnalisé.",
  },
  parent: {
    title: "Bonjour !",
    subtitle: "Suivez la scolarité de votre enfant et obtenez des explications adaptées.",
  },
};

interface AIWelcomeProps {
  capabilities: AICapabilities | null;
  disabled: boolean;
  onSelect: (prompt: string) => void;
  isDark: boolean;
}

export function AIWelcome({ capabilities, disabled, onSelect, isDark }: AIWelcomeProps) {
  const currentUser = useCurrentUser();
  const role = capabilities?.role ?? currentUser.role;
  const group = role === "directeur" ? "directeur" : role === "eleve" ? "eleve" : role === "parent" ? "parent" : "professeur";
  const intro = WELCOME_BY_ROLE[group]!;

  const suggestions = (capabilities?.suggestions ?? []).slice(0, 8);

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="text-center space-y-6">
          <div className="inline-flex items-center justify-center rounded-full bg-lime p-2">
            <img src="/images/logo-mark-lime.svg" alt="Classora IA" className="size-12" />
          </div>

          <h1 className="text-[32px] font-extrabold tracking-tight text-ink dark:text-f5f5f5 sm:text-[40px]" style={{ color: isDark ? "#f5f5f5" : "#111111" }}>
            {intro.title}
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-neutral-600 dark:text-a3a3a3" style={{ color: isDark ? "#a3a3a3" : "#737373" }}>
            {intro.subtitle}
          </p>

          {capabilities && !capabilities.configured ? (
            <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-danger dark:bg-red-50/20">
              <Icon name="error" className="text-[18px]" />
              <span style={{ color: isDark ? "#ef4444" : "#d92d20" }}>Service IA non configuré côté serveur.</span>
            </div>
          ) : suggestions.length ? (
            <div className="mt-8">
              <p className="px-4 mb-4 text-[12px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-a3a3a3">Suggestions</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 px-1">
                {suggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(prompt)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border border-white/60 bg-white px-4 py-4 text-left text-[13px] font-medium text-ink dark:text-f5f5f5 transition hover:bg-white/70 dark:hover:bg-white/10 dark:border-white/10 disabled:opacity-50",
                      disabled && "cursor-not-allowed",
                    )}
                    style={{ borderColor: isDark ? "#333333" : "rgba(255,255,255,0.6)" }}
                  >
                    <Icon name="auto_awesome" className="text-[19px] text-forest dark:text-lime" />
                    <span className="leading-snug">{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
