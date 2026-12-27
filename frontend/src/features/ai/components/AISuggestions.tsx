// Suggestions de prompts adaptées au profil authentifié (fournies par le backend).

import { Icon } from "@/components/ui/Icon";

interface Props {
  suggestions: string[];
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}

export function AISuggestions({ suggestions, disabled, onSelect }: Props) {
  if (!suggestions.length) return null;
  return (
    <div className="mx-auto mt-5 w-full max-w-3xl sm:mt-7">
      <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.14em] text-forest/50 sm:mb-3">Suggestions pour votre profil</p>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-2.5">
        {suggestions.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="group flex items-start gap-2.5 rounded-2xl border border-forest/10 bg-white p-3.5 text-left text-[13px] font-medium text-ink shadow-card transition hover:border-forest/25 hover:bg-lime-pale/60 active:scale-[0.99] disabled:opacity-50 sm:gap-3 sm:p-4 sm:text-sm"
          >
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-lime-soft text-forest">
              <Icon name="auto_awesome" className="text-[17px]" />
            </span>
            <span className="min-w-0 leading-snug">{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
