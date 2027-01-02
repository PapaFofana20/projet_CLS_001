// Zone conversationnelle épurée : fond uni légèrement teinté, séparateurs de
// date fins, grandes respirations verticales entre les tours de parole
// (conception type Claude/ChatGPT) et défilement intelligent.

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/utils/cn";
import { GlobeLoader } from "@/components/ui/GlobeLoader";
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
  userName?: string;
  /** Compositeur « hero » affiché sous les salutations tant qu'aucune conversation n'est lancée. */
  heroInput?: ReactNode;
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
  onRegenerate, isDark, searchQuery = "", userName, heroInput,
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
    <div className="flex justify-center px-4 pb-2 pt-4 sm:pt-6">
      <p className="inline-flex max-w-[520px] items-center gap-1.5 rounded-full border border-forest/10 bg-white px-3 py-1.5 text-center text-[11.5px] leading-snug text-neutral-500">
        <LockIcon className="shrink-0 text-forest/50" />
        <span>Messages privés · Classora IA peut se tromper, vérifiez les informations importantes.</span>
      </p>
    </div>
  );

  if (loadingConversation) {
    return (
      <div className="wa-chat-bg flex flex-1 flex-col items-center justify-center gap-4 p-8" role="status" aria-label="Chargement de la conversation">
        <AIAvatar className="size-16" />
        <GlobeLoader size={24} className="globe-loader--slow" />
        <p className="text-sm font-medium text-neutral-500">Chargement de la conversation…</p>
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="wa-chat-bg flex flex-1 flex-col overflow-y-auto">
        {notice}
        <AIWelcome capabilities={capabilities}>{heroInput}</AIWelcome>
      </div>
    );
  }

  return (
    <div ref={scrollRef} onScroll={onScroll} className="wa-chat-bg flex-1 overflow-y-auto">
      <div className={cn("mx-auto max-w-[860px] px-3 pb-16 sm:px-6 sm:pb-8")}>
        {notice}
        {!visible.length && query && (
          <p className="py-10 text-center text-sm text-neutral-500">Aucun message ne correspond à « {searchQuery.trim()} ».</p>
        )}
        {visible.map((message, index) => {
          const previous = visible[index - 1];
          const newDay = !previous || dateKey(previous.createdAt ?? previous.created_at) !== dateKey(message.createdAt ?? message.created_at);
          const showGap = !previous || previous.role !== message.role || newDay || minutesBetween(message.createdAt ?? message.created_at, previous.createdAt ?? previous.created_at) > 10;
          const highlight = Boolean(query) && message.content.toLowerCase().includes(query);

          return (
            <div key={message.id}>
              {newDay && !query && (
                <div className="relative my-5 flex items-center justify-center" aria-hidden="true">
                  <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-forest/10" />
                  <span className="relative z-10 rounded-full bg-[#fcfdfb] px-4 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                    {dayLabel(message.createdAt ?? message.created_at)}
                  </span>
                </div>
              )}
              {message.stopped ? (
                <div className="flex justify-center py-2">
                  <span className="rounded-lg bg-mist px-3 py-1 text-[11px] text-neutral-500">
                    Génération arrêtée · réponse non enregistrée
                  </span>
                </div>
              ) : (
                <div className={cn(showGap ? "mt-7 sm:mt-9" : "mt-2.5")}>
                  <AIMessage
                    message={message}
                    streaming={streaming && index === visible.length - 1 && message.role === "assistant"}
                    isLastAssistant={message.id === lastAssistantId}
                    canRegenerate={canRegenerate}
                    onRegenerate={onRegenerate}
                    isDark={isDark}
                    showAvatar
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
