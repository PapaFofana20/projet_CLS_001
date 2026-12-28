// Message conversationnel inspiré des interfaces IA modernes.
// Utilisateur : bulle droite sur fond vert forêt doux. Assistant : bulle gauche,
// petit logo Classora, actions discrètes (copier / régénérer) au survol.
// Fond blanc dominant, épuré.

import { useState } from "react";
import { LogoMark } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { AIMarkdown } from "./AIMarkdown";
import { AIToolActivity } from "./AIToolActivity";
import type { AIMessage as Message } from "../types/ai.types";

interface Props {
  message: Message;
  streaming?: boolean;
  isLastAssistant?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
}

export function AIMessage({ message, streaming, isLastAssistant, canRegenerate, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const showActions = Boolean(message.content) && !streaming && isLastAssistant && !message.stopped;

  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end gap-2 px-2">
        {!!message.attachments?.length && (
          <ul className="flex max-w-[85%] flex-wrap justify-end gap-2 sm:max-w-[75%]" aria-label="Pièces jointes">
            {message.attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                <span className="size-1.5 shrink-0 rounded-full bg-forest" aria-hidden="true" />
                <span className="truncate">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
        {message.content && (
          <div className="max-w-[85%] rounded-2xl bg-forest px-4 py-3 sm:max-w-[75%] shadow-sm">
            <p className="whitespace-pre-wrap overflow-wrap-anywhere text-[15px] leading-relaxed text-white">{message.content}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <AIToolActivity activities={message.tools ?? []} />
      <div className="flex gap-2">
        <div className="shrink-0">
          <LogoMark className="size-5" alt="Classora IA" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          {message.content ? (
            <AIMarkdown content={message.content} />
          ) : streaming && !(message.tools?.length) ? (
            <div className="flex items-center gap-2 py-2">
              <span className="size-2 animate-pulse rounded-full bg-forest/50" />
              <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:150ms]" />
              <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:300ms]" />
            </div>
          ) : null}
          {message.stopped && (
            <p className="text-[11px] font-medium text-neutral-400">Génération arrêtée · réponse non enregistrée.</p>
          )}
          {showActions && (
            <div className="flex items-center gap-1.5 text-sm">
              <button
                type="button"
                onClick={copy}
                aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
                title={copied ? "Copié" : "Copier"}
                className="rounded-full bg-neutral-100 px-2.5 py-1.5 text-neutral-500 transition hover:bg-neutral-200 hover:text-ink"
              >
                <Icon name={copied ? "check" : "content_copy"} className="text-[15px]" />
              </button>
              {canRegenerate && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  aria-label="Régénérer la réponse"
                  title="Régénérer"
                  className="rounded-full bg-neutral-100 px-2.5 py-1.5 text-neutral-500 transition hover:bg-neutral-200 hover:text-ink"
                >
                  <Icon name="refresh" className="text-[15px]" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
