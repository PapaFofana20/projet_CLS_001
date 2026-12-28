// Zone conversationnelle : état d'accueil, messages, défilement intelligent.
// Lorsque aucune conversation n'est active, l'écran d'accueil s'affiche.

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/Brand";
import { cn } from "@/utils/cn";
import { AIMessage } from "./AIMessage";
import { AIWelcome } from "./AIWelcome";

import type { AIMessage as Message, AICapabilities } from "../types/ai.types";

interface Props {
  messages: Message[];
  capabilities: AICapabilities | null;
  streaming: boolean;
  loadingConversation: boolean;
  canRegenerate: boolean;
  onSuggestion: (prompt: string) => void;
  onRegenerate: () => void;
  isDark: boolean;
}

export function AIChat({ messages, capabilities, streaming, loadingConversation, canRegenerate, onSuggestion, onRegenerate, isDark }: Props) {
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
        <Avatar className="size-12 rounded-full bg-leaf/10 text-[--color-ink]" name="" aria-label="Classora IA" />
        <span className="animate-spin rounded-full border-4 border-forest/15 border-t-forest size-6" />
        <p className="text-sm font-semibold text-forest/70 dark:text-forest">Chargement de la conversation…</p>
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10 sm:px-6">
        <AIWelcome capabilities={capabilities} disabled={streaming} onSelect={onSuggestion} isDark={isDark} />
      </div>
    );
  }

  const lastAssistantIndex = messages.map((m) => m.role).lastIndexOf("assistant");
  return (
    <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
      <div className={cn("mx-auto max-w-3xl space-y-8 pt-2 pb-2")}>
        {messages.map((message, index) => (
          <AIMessage
            key={message.id}
            message={message}
            streaming={streaming && index === messages.length - 1 && message.role === "assistant"}
            isLastAssistant={index === lastAssistantIndex}
            canRegenerate={canRegenerate}
            onRegenerate={onRegenerate}
            isDark={isDark}
          />
        ))}
        <div ref={bottomRef} className="h-2" />
      </div>
    </div>
  );
}
