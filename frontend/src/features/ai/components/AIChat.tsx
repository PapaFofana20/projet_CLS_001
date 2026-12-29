// Zone conversationnelle style WhatsApp : fond texturé, séparateur de date,
// bandeau de confidentialité, bulles groupées et défilement intelligent.

import { useEffect, useRef } from "react";
import { cn } from "@/utils/cn";
import { AIMessage } from "./AIMessage";
import { AIWelcome } from "./AIWelcome";
import { AIAvatar, LockIcon } from "./waIcons";
import type { AIMessage as Message, AICapabilities } from "../types/ai.types";

interface Props {
  messages: Message[];
  capabilities: AICapabilities | null;
  streaming: boolean;
  loadingConversation: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
  isDark: boolean;
  searchQuery?: string;
  onSuggestion?: (prompt: string) => void;
  userName?: string;
}

function dateKey(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toDateString() : d.toDateString();
}

function dayLabel(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
}

function minutesBetween(a?: string, b?: string): number {
  const toMs = (s?: string) => {
    if (!s) return Date.now();
    const t = new Date(s).getTime();
    return Number.isNaN(t) ? Date.now() : t;
  };
  return Math.abs(toMs(a) - toMs(b)) / 60_000;
}

export function AIChat({
  messages, capabilities, streaming, loadingConversation, canRegenerate,
  onRegenerate, isDark, searchQuery = "", onSuggestion, userName,
}: Props) {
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

  const query = searchQuery.trim().toLowerCase();
  const visible = query
    ? messages.filter((m) => m.content.toLowerCase().includes(query) || m.attachments?.some((a) => a.name.toLowerCase().includes(query)))
    : messages;
  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;

  const notice = (
    <div className="flex justify-center px-4 py-3">
      <p className="inline-flex max-w-[520px] items-center gap-1.5 rounded-lg bg-[#fff7d6] px-3 py-1.5 text-center text-[11.5px] leading-snug text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.1)]">
        <LockIcon className="shrink-0 text-[#8a6d3b]" />
        <span>Messages privés · Classora AI peut se tromper, vérifiez les informations importantes.</span>
      </p>
    </div>
  );

  if (loadingConversation) {
    return (
      <div className="wa-chat-bg flex flex-1 flex-col items-center justify-center gap-4 p-8" role="status" aria-label="Chargement de la conversation">
        <AIAvatar className="size-16" />
        <span className="animate-spin rounded-full border-4 border-[#00a884]/20 border-t-[#00a884] size-6" />
        <p className="text-sm font-medium text-[#54656f]">Chargement de la conversation…</p>
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="wa-chat-bg flex flex-1 flex-col overflow-y-auto">
        {notice}
        <AIWelcome capabilities={capabilities} onSelect={onSuggestion} />
      </div>
    );
  }

  return (
    <div ref={scrollRef} onScroll={onScroll} className="wa-chat-bg flex-1 overflow-y-auto">
      <div className={cn("mx-auto max-w-[1100px] pb-14 sm:pb-4")}>
        {notice}
        {!visible.length && query && (
          <p className="py-10 text-center text-sm text-[#54656f]">Aucun message ne correspond à « {searchQuery.trim()} ».</p>
        )}
        {visible.map((message, index) => {
          const previous = visible[index - 1];
          const newDay = !previous || dateKey(previous.createdAt ?? previous.created_at) !== dateKey(message.createdAt ?? message.created_at);
          const showAvatar = !previous || previous.role !== message.role || newDay || minutesBetween(message.createdAt ?? message.created_at, previous.createdAt ?? previous.created_at) > 10;
          const highlight = Boolean(query) && message.content.toLowerCase().includes(query);

          return (
            <div key={message.id}>
              {newDay && !query && (
                <div className="flex justify-center py-2">
                  <span className="rounded-lg bg-white/95 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.1)]">
                    {dayLabel(message.createdAt ?? message.created_at)}
                  </span>
                </div>
              )}
              {message.stopped ? (
                <div className="flex justify-center py-2">
                  <span className="rounded-lg bg-white/95 px-3 py-1 text-[11px] text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.1)]">
                    Génération arrêtée · réponse non enregistrée
                  </span>
                </div>
              ) : (
                <div className={cn("py-[3px] first:pt-0", showAvatar && "pt-1.5")}>
                  <AIMessage
                    message={message}
                    streaming={streaming && index === visible.length - 1 && message.role === "assistant"}
                    isLastAssistant={message.id === lastAssistantId}
                    canRegenerate={canRegenerate}
                    onRegenerate={onRegenerate}
                    isDark={isDark}
                    showAvatar={showAvatar}
                    pending={message.role === "user" && streaming && index === visible.length - 1}
                    highlight={highlight}
                    userName={userName}
                  />
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} className="h-2" />
      </div>
    </div>
  );
}
