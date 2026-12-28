// Message conversationnel inspiré des interfaces IA modernes : bulles
// dessinées avec avatars, espacement respirant, actions contextuales
// discrètes mais visibles sur survol. La palette Classora (lime, forêt,
// mist, encre) est conservée.

import { useState } from "react";
import { Avatar } from "@/components/ui/Brand";
import { Icon } from "@/components/ui/Icon";
import { AIMarkdown } from "./AIMarkdown";
import { AIToolActivity } from "./AIToolActivity";
import type { AIMessage as Message } from "../types/ai.types";

const USER_AVATAR = "👤";
const ASSISTANT_AVATAR = "🤖";

interface Props {
  message: Message;
  streaming?: boolean;
  isLastAssistant?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
}

export function AIMessage({ message, streaming, isLastAssistant, canRegenerate, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);

  const getAvatar = (role: "user" | "assistant") => role === "user" ? USER_AVATAR : ASSISTANT_AVATAR;

  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end gap-2">
        {/* Avatar utilisateur à gauche du texte (petit, aligné) */}
        <Avatar className="size-3 flex-shrink-0 rounded-full bg-leaf text-[--color-ink]" name={getAvatar("user")} aria-hidden="true" />
        {!!message.attachments?.length && (
          <ul className="flex max-w-[85%] flex-wrap justify-end gap-2 sm:max-w-[75%]" aria-label="Pièces jointes">
            {message.attachments.map((a, i) => (
              <li key={`${a.name}-${i}`} className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-600 ring-1 ring-neutral-200">
                <span className="size-1.5 shrink-0 rounded-full bg-leaf" aria-hidden="true" />
                <span className="truncate">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
        {message.content && (
          <div className="max-w-[85%] rounded-xl bg-white px-4 py-3 sm:max-w-[75%] shadow-sm">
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

  const showActions =
    Boolean(message.content) && !streaming && isLastAssistant && !message.stopped;

  return (
    <div className="min-w-0 space-y-1.5">
      <AIToolActivity activities={message.tools ?? []} />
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
  );
}
