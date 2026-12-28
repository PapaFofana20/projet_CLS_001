// Composer façon ChatGPT : zone de saisie arrondie, flèche d'envoi ↑
// intégrée en bas à droite, bouton stop pendant la génération.
// Aucun texte d'aide permanent (reste seulement le compteur si trop long).

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/utils/cn";

const MAX_CHARS = 4000;

interface Props {
  streaming: boolean;
  disabled?: boolean;
  error?: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
  onDismissError?: () => void;
}

export function AIInput({ streaming, disabled, error, onSend, onStop, onDismissError }: Props) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const submit = () => {
    const text = value.trim();
    if (!text || streaming || disabled || text.length > MAX_CHARS) return;
    setValue("");
    onSend(text);
    ref.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const tooLong = value.length > MAX_CHARS;
  const canSend = Boolean(value.trim()) && !tooLong && !disabled && !streaming;

  return (
    <div className="mx-auto w-full max-w-3xl">
      {error && (
        <div role="alert" className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-danger">
          <Icon name="error" className="shrink-0 text-[16px]" />
          <span className="flex-1">{error}</span>
          {onDismissError && (
            <button type="button" onClick={onDismissError} aria-label="Fermer l'erreur" className="rounded-full p-1 hover:bg-danger/10">
              <Icon name="close" className="text-[15px]" />
            </button>
          )}
        </div>
      )}
      <div
        className={cn(
          "rounded-[26px] border border-neutral-200 bg-white px-2.5 pb-2 pt-2.5 shadow-[0_2px_18px_rgba(10,50,25,0.07)] transition focus-within:border-neutral-300",
          disabled && "opacity-60",
        )}
      >
        <label htmlFor="classora-ai-input" className="sr-only">Votre message à Classora AI</label>
        <textarea
          id="classora-ai-input"
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          maxLength={MAX_CHARS + 200}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Message à Classora AI…"
          className="max-h-[200px] min-h-10 w-full resize-none bg-transparent px-2.5 py-1.5 text-[15px] leading-relaxed text-ink placeholder:text-neutral-400 focus:outline-none"
        />
        <div className="flex items-center justify-end gap-2 px-1.5">
          {tooLong && (
            <span className="mr-auto text-[11px] font-medium text-danger">
              {value.length} / {MAX_CHARS} caractères
            </span>
          )}
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Arrêter la génération"
              title="Arrêter la génération"
              className="grid size-9 place-items-center rounded-full border border-neutral-300 bg-white text-ink transition hover:bg-mist"
            >
              <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" /></svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label="Envoyer le message"
              title="Envoyer"
              className={cn(
                "grid size-9 place-items-center rounded-full transition",
                canSend ? "bg-forest text-white hover:bg-forest-600" : "cursor-not-allowed bg-neutral-100 text-neutral-300",
              )}
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-neutral-400">
        Classora AI peut se tromper · vérifiez les informations importantes.
      </p>
    </div>
  );
}
