// En-tête discret de Classora AI : nom de l'assistant, menu mobile,
// nouvelle conversation. Fond blanc, sans sombre.
import { Icon } from "@/components/ui/Icon";
import type { AIConversation } from "../types/ai.types";

interface Props {
  activeConversation: AIConversation | undefined;
  onMenu: () => void;
  onNew: () => void;
}

export function AIHeader({ activeConversation, onMenu, onNew }: Props) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-4 border-b border-neutral-200">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Ouvrir l'historique Classora AI"
        className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-neutral-100 lg:hidden"
      >
        <Icon name="menu" />
      </button>

      <div className="min-w-0 flex-1 items-center">
        <span className="block truncate text-[15px] font-medium text-ink">
          {activeConversation?.title ?? "Classora AI"}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onNew}
          aria-label="Nouvelle conversation"
          title="Nouvelle conversation"
          className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-neutral-100 lg:hidden"
        >
          <Icon name="edit" className="text-[20px]" />
        </button>
      </div>
    </header>
  );
}
