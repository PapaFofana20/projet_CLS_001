// Écran d'accueil Classora AI : symbole, salutation personnalisée par prénom
// et heure (Bonjour / Bonsoir), texte d'aide en grand. Fond blanc, épuré.

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useCurrentUser } from "@/context/AuthContext";
import { greetingOf } from "@/features/dashboard/GreetingSection";
import type { AICapabilities } from "../types/ai.types";

interface AIWelcomeProps {
  capabilities: AICapabilities | null;
}

export function AIWelcome({ capabilities }: AIWelcomeProps) {
  const user = useCurrentUser();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const fullName = `${user.firstName} ${user.lastName}`.trim() || "bienvenue";
  const firstName = user.firstName || fullName;

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="text-center space-y-6">
          {/* Symbole Classora */}
          <div className="inline-flex items-center justify-center rounded-full bg-forest p-2">
            <img src="/images/logo-mark-lime.svg" alt="Classora IA" className="size-12" />
          </div>

          <h1 className="text-[34px] font-extrabold tracking-tight text-ink sm:text-[44px]">
            <span>{greetingOf(now.getHours())},</span>
            <br />
            <span className="mt-0.5 block text-forest">{firstName}</span>
          </h1>
          <p className="mt-2 max-w-md text-[20px] leading-relaxed text-ink sm:text-[24px]">
            Comment puis-je vous aider aujourd’hui ?
          </p>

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
