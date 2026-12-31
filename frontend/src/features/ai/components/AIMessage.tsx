// Message conversationnel épuré type Claude/ChatGPT, décliné dans la palette
// Classora : carte blanche arrondie pour l'IA avec étiquette « Classora IA »,
// pastille verte forêt pour l'utilisateur. Grandes respirations verticales,
// aucune « queue » de bulle, actions discrètes au survol.

import { useState } from "react";
import { cn } from "@/utils/cn";
import { AIMarkdown } from "./AIMarkdown";
import {
  AIAvatar,
  CopyIcon,
  DocumentIcon,
  DoubleCheckIcon,
  RefreshIcon,
  SingleCheckIcon,
  ThumbDownIcon,
  ThumbUpIcon,
} from "./waIcons";
import type { AIMessage as Message } from "../types/ai.types";

interface Props {
  message: Message;
  streaming?: boolean;
  isLastAssistant?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
  /** Conservé pour compatibilité de l'appelant (le thème n'affecte pas la carte). */
  isDark?: boolean;
  /** Conservé pour compatibilité : l'identité IA est répétée sur chaque message. */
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
  pending = false,
  highlight = false,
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
        "mt-1.5 flex items-center gap-0.5 pl-1 transition-opacity duration-150",
        isLastAssistant ? "opacity-100" : "pointer-events-none opacity-0 group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 group-focus-within/msg:pointer-events-auto group-focus-within/msg:opacity-100",
      )}
    >
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
        title={copied ? "Copié" : "Copier"}
        className="grid size-8 place-items-center rounded-lg text-neutral-400 transition hover:bg-lime-soft hover:text-forest"
      >
        <CopyIcon className={copied ? "text-forest" : undefined} />
      </button>
      {canRegenerate && onRegenerate && (
        <button
          type="button"
          onClick={onRegenerate}
          aria-label="Régénérer la réponse"
          title="Régénérer"
          className="grid size-8 place-items-center rounded-lg text-neutral-400 transition hover:bg-lime-soft hover:text-forest"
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
        className={cn("grid size-8 place-items-center rounded-lg transition hover:bg-lime-soft", rated === "up" ? "text-forest" : "text-neutral-400")}
      >
        <ThumbUpIcon />
      </button>
      <button
        type="button"
        onClick={() => setRated(rated === "down" ? null : "down")}
        aria-label="Évaluer négativement"
        aria-pressed={rated === "down"}
        title="Pas utile"
        className={cn("grid size-8 place-items-center rounded-lg transition hover:bg-red-50", rated === "down" ? "text-danger" : "text-neutral-400")}
      >
        <ThumbDownIcon />
      </button>
    </div>
  ) : null;

  const attachments = message.attachments?.length ? (
    <div className="mb-3 flex flex-col gap-2" aria-label="Pièces jointes">
      {message.attachments.map((a, i) => {
        const dataUrl = (a as { dataUrl?: string }).dataUrl;
        return a.kind === "image" && dataUrl ? (
          <a key={`${a.name}-${i}`} href={dataUrl} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-forest/10">
            <img src={dataUrl} alt={a.name} className="max-h-56 w-full max-w-[280px] object-cover" />
          </a>
        ) : (
          <div key={`${a.name}-${i}`} className={cn("flex min-w-[170px] max-w-[280px] items-center gap-2.5 rounded-xl px-3 py-2", isUser ? "bg-white/10" : "bg-mist")}>
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", isUser ? "bg-lime text-forest" : "bg-forest text-lime")}>
              <DocumentIcon />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-[13px] font-medium", isUser ? "text-white" : "text-forest")}>{a.name}</span>
              <span className={cn("block text-[11px]", isUser ? "text-lime/80" : "text-forest/60")}>Document</span>
            </span>
          </div>
        );
      })}
    </div>
  ) : null;

  return (
    <div className={cn("group/msg w-full", isUser ? "flex justify-end" : "flex flex-col items-start")}>
      {isUser ? (
        <div className={cn("min-w-0 max-w-[92%] sm:max-w-[78%] lg:max-w-[66%]")}>
          <div
            className={cn(
              "rounded-2xl rounded-br-sm bg-forest px-4 py-3 text-white shadow-[0_1px_3px_rgba(15,61,30,0.18)] ring-1 ring-black/5",
              highlight && "ring-2 ring-leaf",
            )}
          >
            {attachments}
            {streaming && !message.content ? (
              <div className="flex items-center gap-1 px-1 py-1.5" role="status" aria-label="Classora IA écrit">
                <span className="wa-typing-dot size-2 rounded-full bg-white/80" />
                <span className="wa-typing-dot size-2 rounded-full bg-white/80" />
                <span className="wa-typing-dot size-2 rounded-full bg-white/80" />
              </div>
            ) : message.content ? (
              <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.6]">{message.content}</p>
            ) : null}

            {!!time && !streaming && (
              <span className="mt-1.5 flex items-center justify-end gap-1 text-[10px] leading-none tabular-nums text-lime/80">
                <span>{time}</span>
                {pending ? <SingleCheckIcon className="text-white/70" /> : <DoubleCheckIcon className="text-lime" />}
              </span>
            )}
          </div>
          {rated && (
            <span className="mt-1 inline-flex rounded-full bg-white px-1.5 py-0.5 text-[11px] leading-none shadow-sm ring-1 ring-forest/10" title={rated === "up" ? "Utile" : "Pas utile"}>
              {rated === "up" ? "👍" : "👎"}
            </span>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 pl-1">
            <AIAvatar className="size-6 ring-1 ring-forest/10" />
            <span className="text-[12.5px] font-semibold tracking-tight text-forest">Classora IA</span>
          </div>

          <div className={cn("mt-2 min-w-0 max-w-[94%] sm:max-w-[92%] lg:max-w-[88%]")}>
            <div
              className={cn(
                "rounded-2xl border border-forest/[0.07] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,61,30,0.05)] sm:px-5",
                highlight && "ring-2 ring-leaf",
              )}
            >
              {attachments}
              {streaming && !message.content ? (
                <div className="flex items-center gap-1 px-1 py-1.5" role="status" aria-label="Classora IA écrit">
                  <span className="wa-typing-dot size-2 rounded-full bg-forest" />
                  <span className="wa-typing-dot size-2 rounded-full bg-forest" />
                  <span className="wa-typing-dot size-2 rounded-full bg-forest" />
                </div>
              ) : message.content ? (
                <div className={cn("wa-markdown", streaming && "opacity-90")}>
                  <AIMarkdown content={message.content} />
                </div>
              ) : null}

              {(!!time && !streaming) && (
                <div className="mt-2.5 flex items-center justify-end">
                  <span className="text-[10px] leading-none tabular-nums text-neutral-400">{time}</span>
                </div>
              )}
            </div>
            {actions}
          </div>
          {rated && (
            <span className="mt-1 inline-flex rounded-full bg-white px-1.5 py-0.5 text-[11px] leading-none shadow-sm ring-1 ring-forest/10" title={rated === "up" ? "Utile" : "Pas utile"}>
              {rated === "up" ? "👍" : "👎"}
            </span>
          )}
        </>
      )}
    </div>
  );
}
