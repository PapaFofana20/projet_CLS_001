// Écran d'accueil de la conversation : présentation sobre de Classora IA
// sur le fond WhatsApp, avec pastilles de suggestions pour démarrer.

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useCurrentUser } from "@/context/AuthContext";
import { greetingOf } from "@/features/dashboard/GreetingSection";
import { AISuggestions } from "./AISuggestions";
import { AIAvatar } from "./waIcons";
import type { AICapabilities } from "../types/ai.types";

interface AIWelcomeProps {
  capabilities: AICapabilities | null;
  onSelect?: (prompt: string) => void;
}

export function AIWelcome({ capabilities, onSelect }: AIWelcomeProps) {
  const user = useCurrentUser();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const fullName = `${user.firstName} ${user.lastName}`.trim() || "bienvenue";

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-14 pt-4 text-center">
      <AIAvatar className="size-24 shadow-[0_2px_8px_rgba(11,20,26,0.15)]" />
      <h1 className="mt-4 text-[22px] font-bold tracking-tight text-[#111b21]">Classora IA</h1>
      <p className="text-[13px] text-[#00a884]">en ligne</p>

      <div className="mt-8 max-w-md space-y-1">
        <p className="text-[20px] font-semibold text-[#111b21]">
          {greetingOf(now.getHours())}, {fullName}
        </p>
        <p className="text-[14px] text-[#54656f]">Comment puis-je vous aider aujourd’hui ?</p>
      </div>

      {capabilities && !capabilities.configured ? (
        <div className="mt-6 inline-flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#d92d20] shadow-sm">
          <Icon name="error" className="text-[18px]" />
          <span>Service IA non configuré côté serveur.</span>
        </div>
      ) : null}

      {capabilities?.suggestions?.length && onSelect ? (
        <AISuggestions suggestions={capabilities.suggestions} onSelect={onSelect} />
      ) : null}
    </div>
  );
}
