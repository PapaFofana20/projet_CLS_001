// Suggestions de départ sous l'accueil : liste simple de lignes cliquables,
// façon ChatGPT/Gemini. Aucun titre ni carte décorative.

import { Icon } from "@/components/ui/Icon";

interface Props {
  suggestions: string[];
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}

export function AISuggestions({ suggestions, disabled, onSelect }: Props) {
  if (!suggestions.length) return null;
  return (
    <div className="mx-auto mt-8 w-full max-w-2xl">
      <ul className="divide-y divide-neutral-100 border-y border-neutral-100">
        {suggestions.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(prompt)}
              className="group flex w-full items-center gap-3 px-2 py-3 text-left text-[15px] text-neutral-600 transition hover:text-forest disabled:opacity-50"
            >
              <span className="min-w-0 flex-1 leading-snug">{prompt}</span>
              <Icon name="chevron_right" className="shrink-0 text-[18px] text-neutral-300 transition group-hover:translate-x-0.5 group-hover:text-leaf" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
