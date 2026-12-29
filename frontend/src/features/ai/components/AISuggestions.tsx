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
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-left text-[13px] font-medium text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.14)] transition hover:bg-[#f7f5f2] disabled:opacity-50"
        >
          <span className="truncate">{prompt}</span>
          <Icon name="chevron_right" className="shrink-0 text-[16px] text-[#00a884]" />
        </button>
      ))}
    </div>
  );
}
