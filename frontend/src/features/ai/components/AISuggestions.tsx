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
    <div className="mx-auto mt-7 w-full max-w-3xl">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-forest/50">Suggestions pour votre profil</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {suggestions.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="group flex items-start gap-3 rounded-2xl border border-forest/10 bg-white p-4 text-left text-sm font-medium text-ink shadow-card transition hover:border-forest/25 hover:bg-lime-pale/60 disabled:opacity-50"
          >
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-lime-soft text-forest">
              <Icon name="auto_awesome" className="text-[17px]" />
            </span>
            <span className="leading-snug">{prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
