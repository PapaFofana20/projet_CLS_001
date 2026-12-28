// Message conversationnel style WhatsApp : bulles alignées,
// utilisateur à droite (vert forêt), assistant Léa à gauche (blanc).
// Coins arrondis spécifiques, timestamps et statuts de lecture.

import { useState } from "react";
import { LogoMark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";
import { AIMarkdown } from "./AIMarkdown";
import { AIToolActivity } from "./AIToolActivity";
import type { AIMessage as Message } from "../types/ai.types";

interface Props {
  message: Message;
  streaming?: boolean;
  isLastAssistant?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
  isDark: boolean;
}

function formatTime(dateStr?: string): string {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function AIMessage({ message, streaming, isLastAssistant, canRegenerate, onRegenerate, isDark }: Props) {
  const [copied, setCopied] = useState(false);
  const [rated, setRated] = useState<"up" | "down" | null>(null);

  const time = formatTime(message.createdAt ?? message.created_at);
  const isUser = message.role === "user";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const rate = (value: "up" | "down") => {
    setRated(value);
  };

  const showActions = Boolean(message.content) && !streaming && isLastAssistant && !message.stopped;

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1 px-2">
        {!!message.attachments?.length && (
          <ul className="flex max-w-[80%] flex-wrap gap-2 sm:max-w-[72%]" aria-label="Pièces jointes">
            {message.attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[200px] items-center gap-1.5 rounded-full border border-white/60 bg-white px-3 py-1 text-xs font-medium text-neutral-600" style={{ borderColor: isDark ? "#333333" : "rgba(255,255,255,0.6)" }}>
                <span className="size-1.5 shrink-0 rounded-full bg-forest" aria-hidden="true" />
                <span className="truncate">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
        {message.content && (
          <div className="max-w-[80%] rounded-2xl rounded-tr-none bg-forest px-4 py-3 sm:max-w-[72%] shadow-sm">
            <p className="whitespace-pre-wrap overflow-wrap-anywhere text-[15px] leading-relaxed text-white">{message.content}</p>
          </div>
        )}
        <div className="flex items-end gap-1 text-[11px] text-white/70">
          <span>{time}</span>
          <span>✓✓</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1 px-2">
      <AIToolActivity activities={message.tools ?? []} />
      <div className="flex items-center gap-2">
        <div className="shrink-0">
          <LogoMark className="size-4" alt="Classora AI" />
        </div>
        <span className="text-[11px] font-medium text-forest">Classora AI</span>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        {message.content ? (
          <div className={cn(
            "max-w-[80%] rounded-2xl rounded-tl-none bg-lime px-4 py-3 sm:max-w-[72%] shadow-sm border border-white/60 transition-colors duration-300",
            isDark ? "border-white/10" : undefined,
          )}>
            {streaming ? (
              <div className="flex items-center gap-2 py-2">
                <span className="size-2 animate-pulse rounded-full bg-forest/50" />
                <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:150ms]" />
                <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:300ms]" />
              </div>
            ) : (
              <AIMarkdown content={message.content} />
            )}
          </div>
        ) : streaming && !(message.tools?.length) ? (
          <div className="flex items-center gap-2 py-2">
            <span className="size-2 animate-pulse rounded-full bg-forest/50" />
            <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:150ms]" />
            <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:300ms]" />
          </div>
        ) : null}
        {message.stopped && (
          <p className="text-[11px] font-medium text-neutral-400 dark:text-a3a3a3">Génération arrêtée · réponse non enregistrée.</p>
        )}
        <div className="text-[11px] text-neutral-400 dark:text-a3a3a3">{time}</div>
        {showActions && (
          <div className="flex items-center gap-1.5 text-sm">
            <button
              type="button"
              onClick={copy}
              aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
              title={copied ? "Copié" : "Copier"}
              className="rounded-full bg-neutral-100 dark:bg-white/10 px-2.5 py-1.5 text-neutral-500 dark:text-a3a3a3 transition hover:bg-neutral-200 dark:hover:bg-white/20 hover:text-ink dark:hover:text-f5f5f5"
            >
              <Icon name={copied ? "check" : "content_copy"} className="text-[15px]" />
            </button>
            {canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="Régénérer la réponse"
                title="Régénérer"
                className="rounded-full bg-neutral-100 dark:bg-white/10 px-2.5 py-1.5 text-neutral-500 dark:text-a3a3a3 transition hover:bg-neutral-200 dark:hover:bg-white/20 hover:text-ink dark:hover:text-f5f5f5"
              >
                <Icon name="refresh" className="text-[15px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => rate("up")}
              aria-label="Évaluer positivement"
              title={rated === "up" ? "Utile" : "Utile"}
              className={cn(
                "rounded-full px-2.5 py-1.5 text-neutral-500 transition hover:text-forest",
                rated === "up" ? "text-forest bg-forest/10" : "hover:bg-neutral-100 dark:hover:bg-white/10",
              )}
            >
              <Icon name="thumb_up" className="text-[15px]" />
            </button>
            <button
              type="button"
              onClick={() => rate("down")}
              aria-label="Évaluer négativement"
              title={rated === "down" ? "Pas utile" : "Pas utile"}
              className={cn(
                "rounded-full px-2.5 py-1.5 text-neutral-500 transition hover:text-red-600",
                rated === "down" ? "text-red-600 bg-red-50" : "hover:bg-neutral-100 dark:hover:bg-white/10",
              )}
            >
              <Icon name="thumb_down" className="text-[15px]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
