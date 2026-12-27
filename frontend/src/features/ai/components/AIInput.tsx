// Barre de saisie premium : textarea auto-ajustable, Entrée / Maj+Entrée,
// envoi, arrêt de la génération, limite de taille et erreurs.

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
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const tooLong = value.length > MAX_CHARS;

  return (
    <div className="mx-auto w-full max-w-3xl">
      {error && (
        <div role="alert" className="mb-2 flex items-center gap-2 rounded-xl border border-danger/25 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          <Icon name="error" className="text-[18px]" />
          <span className="flex-1">{error}</span>
          {onDismissError && (
            <button type="button" onClick={onDismissError} aria-label="Fermer l'erreur" className="rounded-full p-1 hover:bg-danger/10">
              <Icon name="close" className="text-[16px]" />
            </button>
          )}
        </div>
      )}
      <div className={cn("rounded-2xl border border-forest/15 bg-white px-3 py-2.5 shadow-card transition focus-within:border-forest/40 focus-within:ring-4 focus-within:ring-lime/30", disabled && "opacity-60")}>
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
          placeholder="Posez votre question à Classora AI…"
          className="max-h-[200px] min-h-11 w-full resize-none bg-transparent px-2 py-2 text-sm leading-relaxed text-ink placeholder:text-neutral-400 focus:outline-none"
        />
        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <span className={cn("text-[11px] font-medium", tooLong ? "text-danger" : "text-neutral-400")}>
            {tooLong ? `${value.length} / ${MAX_CHARS} caractères` : "Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne"}
          </span>
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Arrêter la génération"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-forest px-4 text-xs font-bold text-white transition hover:bg-forest-600"
            >
              <Icon name="stop" className="text-[16px]" fill />
              Arrêter
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={disabled || !value.trim() || tooLong}
              aria-label="Envoyer le message"
              className="inline-flex size-10 items-center justify-center rounded-full bg-lime text-forest transition hover:bg-[#b8e553] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon name="arrow_upward" className="text-[22px]" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-neutral-400">
        Classora AI peut se tromper · vérifiez les informations importantes avant toute décision scolaire.
      </p>
    </div>
  );
}
