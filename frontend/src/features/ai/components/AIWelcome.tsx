// Écran d'accueil de la conversation : présentation sobre de Classora IA
// sur fond blanc, sans questions suggérées ni mention de présence.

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

  const fullName = `${user.firstName} ${user.lastName}`.trim() || "bienvenue";

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-6 pt-4 text-center">
      <AIAvatar className="size-24 shadow-[0_2px_8px_rgba(15,61,30,0.15)]" />

      <div className="mt-5 max-w-lg">
        <p className="text-[30px] font-bold leading-tight tracking-tight text-forest sm:text-[38px]">
          {greetingOf(now.getHours())}, {fullName}
        </p>
        <p className="mt-1 text-[18px] font-medium leading-snug text-forest/80 sm:text-[22px]">
          Comment puis-je vous aider aujourd’hui ?
        </p>
      </div>

      {children && <div className="mt-6 w-full">{children}</div>}

      {capabilities && !capabilities.configured ? (
        <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2 text-xs font-semibold text-danger shadow-sm">
          <Icon name="error" className="text-[18px]" />
          <span>Service IA non configuré côté serveur.</span>
        </div>
      ) : null}
    </div>
  );
}
