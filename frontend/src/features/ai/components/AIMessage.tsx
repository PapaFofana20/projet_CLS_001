// Message conversationnel : bulle utilisateur distincte, réponse IA Markdown,
// outils utilisés, copie et régénération.

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { LogoMark } from "@/components/ui/Brand";
import { AIMarkdown } from "./AIMarkdown";
import { AIToolActivity } from "./AIToolActivity";
import { AIModelIndicator } from "./AIModelIndicator";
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

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-forest px-4 py-3 text-sm leading-relaxed text-white shadow-card sm:max-w-[75%]">
          <p className="whitespace-pre-wrap overflow-wrap-anywhere">{message.content}</p>
        </div>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-forest">
        <LogoMark className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-xs font-bold text-forest">Classora AI</span>
          {streaming ? (
            <span className="text-[11px] font-medium text-forest/50">répond…</span>
          ) : (
            <AIModelIndicator model={message.model} />
          )}
        </div>
        <AIToolActivity activities={message.tools ?? []} />
        {message.content ? (
          <AIMarkdown content={message.content} />
        ) : streaming && !(message.tools?.length) ? (
          <div className="flex items-center gap-1.5 py-2" aria-label="Génération en cours">
            <span className="size-1.5 animate-pulse rounded-full bg-forest/40" />
            <span className="size-1.5 animate-pulse rounded-full bg-forest/40 [animation-delay:150ms]" />
            <span className="size-1.5 animate-pulse rounded-full bg-forest/40 [animation-delay:300ms]" />
          </div>
        ) : null}
        {message.stopped && (
          <p className="mt-2 text-[11px] font-medium text-neutral-500">Génération arrêtée · réponse non enregistrée.</p>
        )}
        {message.content && !streaming && (
          <div className="mt-2 flex items-center gap-1">
            <button
              type="button"
              onClick={copy}
              aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-forest/60 transition hover:bg-lime-soft hover:text-forest"
            >
              <Icon name={copied ? "check" : "content_copy"} className="text-[16px]" />
              {copied ? "Copié" : "Copier"}
            </button>
            {isLastAssistant && canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="Régénérer la réponse"
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-forest/60 transition hover:bg-lime-soft hover:text-forest"
              >
                <Icon name="refresh" className="text-[16px]" />
                Régénérer
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
