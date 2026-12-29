// Message conversationnel style WhatsApp : même bulle à queue et même
// géométrie pour les deux camps, vert clair pour l'utilisateur, blanc pour
// Classora AI. Heure et coches bleues intégrées dans la bulle.

import { useState } from "react";
import { cn } from "@/utils/cn";
import { AIMarkdown } from "./AIMarkdown";
import { AIToolActivity } from "./AIToolActivity";
import {
  AIAvatar,
  BubbleTail,
  CopyIcon,
  DocumentIcon,
  DoubleCheckIcon,
  RefreshIcon,
  SingleCheckIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  UserAvatar,
} from "./waIcons";
import type { AIMessage as Message } from "../types/ai.types";

interface Props {
  message: Message;
  streaming?: boolean;
  isLastAssistant?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
  /** Conservé pour compatibilité de l'appelant (le thème n'affecte pas la bulle WhatsApp). */
  isDark?: boolean;
  /** Afficher l'avatar uniquement sur le premier message d'un groupe consécutif. */
  showAvatar?: boolean;
  /** Message utilisateur en attente de réponse : une seule coche grise. */
  pending?: boolean;
  /** Surlignage lors d'une recherche dans la conversation. */
  highlight?: boolean;
  userName?: string;
}

function formatTime(dateStr?: string): string {
  if (!dateStr) return "";
  try {
    return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function AIMessage({
  message,
  streaming,
  isLastAssistant,
  canRegenerate,
  onRegenerate,
  showAvatar = true,
  pending = false,
  highlight = false,
  userName = "",
}: Props) {
  const [copied, setCopied] = useState(false);
  const [rated, setRated] = useState<"up" | "down" | null>(null);

  const time = formatTime(message.createdAt ?? message.created_at);
  const isUser = message.role === "user";
  const showActions = Boolean(message.content) && !streaming && !message.stopped && !isUser;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const actions = showActions ? (
    <div
      className={cn(
        "absolute -top-9 right-0 z-10 flex items-center gap-0.5 rounded-full bg-white p-1 shadow-[0_2px_8px_rgba(11,20,26,0.18)] ring-1 ring-black/5 transition-opacity duration-150 max-sm:top-full max-sm:mt-1.5",
        isLastAssistant ? "opacity-100" : "pointer-events-none opacity-0 group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 group-focus-within/msg:pointer-events-auto group-focus-within/msg:opacity-100",
      )}
    >
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
        title={copied ? "Copié" : "Copier"}
        className="grid size-8 place-items-center rounded-full text-[#54656f] transition hover:bg-[#f0f2f5] hover:text-[#00a884]"
      >
        <CopyIcon className={copied ? "text-[#00a884]" : undefined} />
      </button>
      {canRegenerate && onRegenerate && (
        <button
          type="button"
          onClick={onRegenerate}
          aria-label="Régénérer la réponse"
          title="Régénérer"
          className="grid size-8 place-items-center rounded-full text-[#54656f] transition hover:bg-[#f0f2f5] hover:text-[#00a884]"
        >
          <RefreshIcon />
        </button>
      )}
      <button
        type="button"
        onClick={() => setRated(rated === "up" ? null : "up")}
        aria-label="Évaluer positivement"
        aria-pressed={rated === "up"}
        title="Utile"
        className={cn(
          "grid size-8 place-items-center rounded-full transition hover:bg-[#f0f2f5]",
          rated === "up" ? "text-[#00a884]" : "text-[#54656f]",
        )}
      >
        <ThumbUpIcon />
      </button>
      <button
        type="button"
        onClick={() => setRated(rated === "down" ? null : "down")}
        aria-label="Évaluer négativement"
        aria-pressed={rated === "down"}
        title="Pas utile"
        className={cn(
          "grid size-8 place-items-center rounded-full transition hover:bg-[#f0f2f5]",
          rated === "down" ? "text-[#d92d20]" : "text-[#54656f]",
        )}
      >
        <ThumbDownIcon />
      </button>
    </div>
  ) : null;

  return (
    <div className={cn("group/msg flex w-full items-end gap-1.5 px-2 sm:px-6 lg:px-10", isUser ? "justify-end" : "justify-start", rated && "mb-2")}>
      {!isUser && showAvatar && <AIAvatar className="mb-0.5 size-7" />}

      <div className={cn("relative flex min-w-0 max-w-[86%] flex-col sm:max-w-[72%] lg:max-w-[62%]", isUser ? "items-end" : "items-start")}>
        {!isUser && <AIToolActivity activities={message.tools ?? []} />}
        {actions}

        <div
          className={cn(
            "wa-bubble relative min-w-0 max-w-full rounded-lg px-2.5 py-1.5 text-[#111b21]",
            isUser ? "rounded-tr-none bg-[#d9fdd3]" : "rounded-tl-none bg-white",
            highlight && "ring-2 ring-[#f2c744]",
          )}
        >
          <BubbleTail side={isUser ? "right" : "left"} className={isUser ? "text-[#d9fdd3]" : "text-white"} />

          {!!message.attachments?.length && (
            <div className="mb-1.5 flex flex-col gap-1.5" aria-label="Pièces jointes">
              {message.attachments.map((a, i) => {
                const dataUrl = (a as { dataUrl?: string }).dataUrl;
                return a.kind === "image" && dataUrl ? (
                  <a key={`${a.name}-${i}`} href={dataUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-md">
                    <img src={dataUrl} alt={a.name} className="max-h-56 w-full max-w-[260px] object-cover" />
                  </a>
                ) : (
                  <div key={`${a.name}-${i}`} className="flex min-w-[170px] max-w-[260px] items-center gap-2.5 rounded-md bg-black/[0.05] px-2.5 py-2">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#00a884]/15 text-[#008069]">
                      <DocumentIcon />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[#111b21]">{a.name}</span>
                      <span className="block text-[11px] text-[#667781]">Document</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {streaming && !message.content ? (
            <div className="flex items-center gap-1 px-1 py-1.5" role="status" aria-label="Classora AI écrit">
              <span className="wa-typing-dot size-2 rounded-full bg-[#667781]" />
              <span className="wa-typing-dot size-2 rounded-full bg-[#667781]" />
              <span className="wa-typing-dot size-2 rounded-full bg-[#667781]" />
            </div>
          ) : message.content ? (
            isUser ? (
              <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.45]">{message.content}</p>
            ) : (
              <div className={cn("wa-markdown", streaming && "opacity-90")}>
                <AIMarkdown content={message.content} />
              </div>
            )
          ) : null}

          {!!time && !streaming && (
            <span className="float-right ml-2 mt-1 inline-flex items-center gap-1 text-[10px] leading-none text-[#667781] tabular-nums">
              <span>{time}</span>
              {isUser &&
                (pending ? (
                  <SingleCheckIcon className="text-[#667781]" />
                ) : (
                  <DoubleCheckIcon className="text-[#53bdeb]" />
                ))}
            </span>
          )}
          <span className="block clear-both" />
        </div>

        {rated && (
          <span className="absolute -bottom-2.5 right-1 rounded-full bg-white px-1.5 py-0.5 text-[11px] leading-none shadow-[0_1px_4px_rgba(11,20,26,0.2)] ring-1 ring-black/5" title={rated === "up" ? "Utile" : "Pas utile"}>
            {rated === "up" ? "👍" : "👎"}
          </span>
        )}
      </div>

      {isUser && showAvatar && <UserAvatar name={userName} className="mb-0.5 size-7" />}
    </div>
  );
}
