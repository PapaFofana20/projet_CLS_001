// Suggestions de départ en pastilles cliquables, façon réponses rapides WhatsApp.

import { Icon } from "@/components/ui/Icon";

interface Props {
  suggestions: string[];
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}

export function AISuggestions({ suggestions, disabled, onSelect }: Props) {
  if (!suggestions.length) return null;
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2 px-2">
      {suggestions.slice(0, 5).map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-lime-pale px-3.5 py-2 text-left text-[13px] font-medium text-forest ring-1 ring-forest/10 transition hover:bg-lime-soft disabled:opacity-50"
        >
          <span className="truncate">{prompt}</span>
          <Icon name="chevron_right" className="shrink-0 text-[16px] text-forest" />
        </button>
      ))}
    </div>
  );
}
