// Zone conversationnelle : état d'accueil personnalisé, messages, défilement
// intelligent (on ne force le bas que si l'utilisateur y est déjà).

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import { AIMessage } from "./AIMessage";
import { AISuggestions } from "./AISuggestions";

import type { AIMessage as Message, AICapabilities } from "../types/ai.types";

interface Props {
  messages: Message[];
  capabilities: AICapabilities | null;
  streaming: boolean;
  loadingConversation: boolean;
  canRegenerate: boolean;
  onSuggestion: (prompt: string) => void;
  onRegenerate: () => void;
}

const WELCOME: Record<string, { title: string; subtitle: string }> = {
  directeur: {
    title: "Bonjour, Direction",
    subtitle: "Je peux analyser les indicateurs de votre établissement, préparer des rapports et vous aider à prendre du recul sur les résultats.",
  },
  professeur: {
    title: "Bonjour, Enseignant",
    subtitle: "Préparons ensemble vos cours, exercices et évaluations, ou analysons les résultats de vos classes.",
  },
  eleve: {
    title: "Bonjour ! Je suis votre tuteur",
    subtitle: "Explique-moi une notion, propose-moi des exercices ou construisons un plan de révision à ton rythme.",
  },
};

export function AIChat({ messages, capabilities, streaming, loadingConversation, canRegenerate, onSuggestion, onRegenerate }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const prevLengthRef = useRef(0);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  useEffect(() => {
    const last = messages[messages.length - 1];
    const newUserMessage = messages.length > prevLengthRef.current && last?.role === "user";
    if (nearBottomRef.current || newUserMessage) {
      bottomRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth", block: "end" });
      nearBottomRef.current = true;
    }
    prevLengthRef.current = messages.length;
  }, [messages, streaming]);

  if (loadingConversation) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8" role="status" aria-label="Chargement de la conversation">
        <Avatar className="size-12 rounded-full bg-leaf/10 text-leaf" name="" aria-label="Classora IA" />
        <span className="animate-spin rounded-full border-4 border-forest/15 border-t-forest size-6 mr-3" />
        <p className="text-sm font-semibold text-forest/70">Chargement de la conversation…</p>
      </div>
    );
  }

  if (!messages.length) {
    const group = capabilities?.role === "directeur" || capabilities?.role === "professeur" || capabilities?.role === "instituteur" || capabilities?.role === "eleve"
      ? capabilities.role === "directeur" ? "directeur" : capabilities.role === "eleve" ? "eleve" : "professeur"
      : "professeur";
    const intro = WELCOME[group]!;
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-3xl">
          <div className="text-center">
            <Avatar className="size-16 rounded-full bg-leaf text-[--color-ink]" name={intro.title?.charAt(0)} aria-label="Classora IA">
            </Avatar>
            <h1 className="text-[26px] font-medium tracking-tight text-ink sm:text-[32px]">{intro.title}</h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-neutral-500">{intro.subtitle}</p>
          </div>
          {capabilities && !capabilities.configured ? (
            <p className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-danger">
              <Icon name="error" className="text-[18px]" />
              Service IA non configuré côté serveur.
            </p>
          ) : (
            <AISuggestions
              suggestions={capabilities?.suggestions ?? []}
              disabled={streaming}
              onSelect={onSuggestion}
            />
          )}
        </div>
      </div>
    );
  }

  const lastAssistantIndex = messages.map((m) => m.role).lastIndexOf("assistant");
  return (
    <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
      <div className={cn("mx-auto max-w-3xl space-y-8 pt-2")}>
        {messages.map((message, index) => (
          <AIMessage
            key={message.id}
            message={message}
            streaming={streaming && index === messages.length - 1 && message.role === "assistant"}
            isLastAssistant={index === lastAssistantIndex}
            canRegenerate={canRegenerate}
            onRegenerate={onRegenerate}
          />
        ))}
        <div ref={bottomRef} className="h-2" />
      </div>
    </div>
  );
}
