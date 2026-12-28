// Écran d'accueil Classora AI : symbole, salutation personnalisée par rôle.
// Fond blanc, épuré.

import { useCurrentUser } from "@/context/AuthContext";
import { Icon } from "@/components/ui/Icon";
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
}

export function AIWelcome({ capabilities }: AIWelcomeProps) {
  const currentUser = useCurrentUser();
  const role = capabilities?.role ?? currentUser.role;
  const group = role === "directeur" ? "directeur" : role === "eleve" ? "eleve" : role === "parent" ? "parent" : "professeur";
  const intro = WELCOME_BY_ROLE[group]!;

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="text-center space-y-6">
          {/* Symbole Classora */}
          <div className="inline-flex items-center justify-center rounded-full bg-forest p-2">
            <img src="/images/logo-mark-lime.svg" alt="Classora IA" className="size-12" />
          </div>

          <h1 className="text-[32px] font-extrabold tracking-tight text-ink sm:text-[40px]">{intro.title}</h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-neutral-600">{intro.subtitle}</p>

          {capabilities && !capabilities.configured ? (
            <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600">
              <Icon name="error" className="text-[18px]" />
              <span>Service IA non configuré côté serveur.</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
