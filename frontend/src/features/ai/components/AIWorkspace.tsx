// Espace de travail Classora AI : sidebar conversationnelle + chat + saisie.

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useClassoraAI } from "../hooks/useClassoraAI";
import { AISidebar } from "./AISidebar";
import { AIChat } from "./AIChat";
import { AIInput } from "./AIInput";

export function AIWorkspace() {
  const ai = useClassoraAI();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex h-[calc(100svh-12rem)] min-h-[520px] gap-3 overflow-hidden rounded-3xl border border-forest/10 bg-white shadow-card md:h-[calc(100svh-10rem)]">
      <AISidebar
        conversations={ai.conversations}
        activeId={ai.activeId}
        capabilities={ai.capabilities}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        onCloseDrawer={() => setDrawerOpen(false)}
        onNew={ai.newConversation}
        onSelect={(id) => void ai.selectConversation(id)}
        onRename={(id, title) => void ai.renameConversation(id, title)}
        onDelete={(id) => void ai.deleteConversation(id)}
      />

      <section className="flex min-w-0 flex-1 flex-col" aria-label="Conversation Classora AI">
        <header className="flex h-[68px] shrink-0 items-center gap-3 border-b border-forest/10 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Ouvrir l'historique Classora AI"
            className="grid size-10 place-items-center rounded-full bg-mist text-forest lg:hidden"
          >
            <Icon name="menu" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-extrabold text-forest sm:text-base">
              {ai.conversations.find((c) => c.id === ai.activeId)?.title ?? "Nouvelle conversation"}
            </h2>
            <p className="text-[11px] font-medium text-neutral-500">
              {ai.capabilities?.roleLabel ?? "Classora AI"} · assistant intégré à Classora
            </p>
          </div>
          <button
            type="button"
            onClick={ai.newConversation}
            aria-label="Nouvelle conversation"
            title="Nouvelle conversation"
            className="grid size-10 place-items-center rounded-full bg-mist text-forest transition hover:bg-lime-soft"
          >
            <Icon name="edit_square" className="text-[20px]" />
          </button>
        </header>

        <AIChat
          messages={ai.messages}
          capabilities={ai.capabilities}
          streaming={ai.streaming}
          loadingConversation={ai.loadingConversation}
          canRegenerate={ai.canRegenerate}
          onSuggestion={(prompt) => void ai.sendMessage(prompt)}
          onRegenerate={() => void ai.regenerate()}
        />

        <div className="shrink-0 border-t border-forest/5 bg-white px-4 pb-4 pt-3 sm:px-6">
          <AIInput
            streaming={ai.streaming}
            disabled={ai.loading || ai.loadingConversation || (ai.capabilities !== null && !ai.capabilities.configured)}
            error={ai.error}
            onSend={(text) => void ai.sendMessage(text)}
            onStop={ai.stopGeneration}
            onDismissError={ai.clearError}
          />
        </div>
      </section>
    </div>
  );
}
