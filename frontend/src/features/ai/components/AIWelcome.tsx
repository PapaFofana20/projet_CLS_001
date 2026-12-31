// Écran d'accueil de la conversation, très épuré : grande typographie
// forest, salutation personnalisée et compositeur élégant — référence aux
// pages d'accueil minimalistes de Claude/ChatGPT.

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { useCurrentUser } from "@/context/AuthContext";
import { greetingOf } from "@/features/dashboard/GreetingSection";
import { AIAvatar } from "./waIcons";
import type { AICapabilities } from "../types/ai.types";

interface AIWelcomeProps {
  capabilities: AICapabilities | null;
  /** Champ de première requête, placé juste sous les salutations. */
  children?: ReactNode;
}

export function AIWelcome({ capabilities, children }: AIWelcomeProps) {
  const user = useCurrentUser();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const fullName = user.firstName?.trim() || "bienvenue";

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8 pt-6 text-center">
      <AIAvatar className="size-20 shadow-[0_6px_24px_rgba(15,61,30,0.18)]" />

      <div className="mt-7 max-w-xl">
        <p className="text-[clamp(28px,6vw,44px)] font-bold leading-[1.1] tracking-tight text-forest">
          <span>{greetingOf(now.getHours())}, </span>{fullName}
        </p>
        <p className="mt-3 text-[15px] leading-relaxed text-neutral-500">
          Comment puis-je vous aider aujourd'hui ?
        </p>
      </div>

      {children && <div className="mt-8 w-full max-w-[760px]">{children}</div>}

      {capabilities && !capabilities.configured ? (
        <div className="mt-8 inline-flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2 text-xs font-semibold text-danger shadow-sm">
          <Icon name="error" className="text-[18px]" />
          <span>Service IA non configuré côté serveur.</span>
        </div>
      ) : null}
    </div>
  );
}
