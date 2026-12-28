// Message conversationnel façon ChatGPT : bulle claire à droite pour
// l'utilisateur, texte plein sans avatar ni nom pour l'assistant,
// actions icônes discrètes sous la dernière réponse uniquement.

import { useState } from "react";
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

  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {!!message.attachments?.length && (
          <ul className="flex max-w-[85%] flex-wrap justify-end gap-1.5 sm:max-w-[75%]" aria-label="Pièces jointes">
            {message.attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200">
                <span className="size-1.5 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                <span className="truncate">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
        {message.content && (
          <div className="max-w-[85%] rounded-[26px] bg-mist px-4 py-2.5 sm:max-w-[75%]">
            <p className="whitespace-pre-wrap overflow-wrap-anywhere text-[15px] leading-relaxed text-ink">{message.content}</p>
          </div>
        )}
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

  const showActions = Boolean(message.content) && !streaming && isLastAssistant;

  return (
    <div className="min-w-0">
      <AIToolActivity activities={message.tools ?? []} />
      {message.content ? (
        <AIMarkdown content={message.content} />
      ) : streaming && !(message.tools?.length) ? (
        <div className="flex items-center gap-1.5 py-2" aria-label="Génération en cours">
          <span className="size-2 animate-pulse rounded-full bg-forest/50" />
          <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:150ms]" />
          <span className="size-2 animate-pulse rounded-full bg-forest/50 [animation-delay:300ms]" />
        </div>
      ) : null}
      {message.stopped && (
        <p className="mt-2 text-[11px] font-medium text-neutral-400">Génération arrêtée · réponse non enregistrée.</p>
      )}
      {showActions && (
        <div className="mt-2 flex items-center gap-0.5">
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Réponse copiée" : "Copier la réponse"}
            title={copied ? "Copié" : "Copier"}
            className="grid size-8 place-items-center rounded-full text-neutral-400 transition hover:bg-mist hover:text-forest"
          >
            <Icon name={copied ? "check" : "content_copy"} className="text-[17px]" />
          </button>
          {canRegenerate && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              aria-label="Régénérer la réponse"
              title="Régénérer"
              className="grid size-8 place-items-center rounded-full text-neutral-400 transition hover:bg-mist hover:text-forest"
            >
              <Icon name="refresh" className="text-[17px]" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
