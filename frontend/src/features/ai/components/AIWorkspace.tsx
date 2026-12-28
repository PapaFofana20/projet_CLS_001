// Espace de travail Classora AI : sidebar claire + chat + composer.
// Rendu épuré façon ChatGPT/Gemini : pas de carte bordée, pas de sous-titres
// redondants, la conversation occupe toute la surface disponible.

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useClassoraAI } from "../hooks/useClassoraAI";
import { AISidebar } from "./AISidebar";
import { AIChat } from "./AIChat";
import { AIInput } from "./AIInput";

/** Retire la syntaxe Markdown pour une lecture vocale naturelle. */
function speechText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " bloc de code ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,4}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[*_`~]+/g, "")
    .replace(/\|/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1500);
}

export function AIWorkspace() {
  const ai = useClassoraAI();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const lastSpokenRef = useRef<string | null>(null);

  // Lecture vocale des réponses terminées (Web Speech API), si activée.
  useEffect(() => {
    if (!speakOn) {
      window.speechSynthesis?.cancel();
      return;
    }
    if (ai.streaming) return;
    const last = [...ai.messages].reverse().find((m) => m.role === "assistant" && m.content);
    if (!last || lastSpokenRef.current === last.id || !("speechSynthesis" in window)) return;
    lastSpokenRef.current = last.id;
    const utterance = new SpeechSynthesisUtterance(speechText(last.content));
    utterance.lang = "fr-FR";
    const french = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("fr"));
    if (french) utterance.voice = french;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [ai.messages, ai.streaming, speakOn]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  return (
    <div className="flex h-[calc(100svh-24px)] min-h-[520px] overflow-hidden bg-white">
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

      <section className="flex min-w-0 flex-1 flex-col bg-white" aria-label="Conversation Classora AI">
        <header className="flex h-14 shrink-0 items-center gap-1 px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Ouvrir l'historique Classora AI"
            className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-mist lg:hidden"
          >
            <Icon name="menu" />
          </button>
          {ai.conversations.find((c) => c.id === ai.activeId)?.title ? (
            <h2 className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">
              {ai.conversations.find((c) => c.id === ai.activeId)?.title}
            </h2>
          ) : (
            <span className="flex min-w-0 flex-1 items-center">
              <img src="/images/classora-ia.webp" alt="Classora IA" width={668} height={104} className="h-5 w-auto" />
            </span>
          )}
          {/* Sur mobile, la sidebar est dans le tiroir : ce bouton donne le même accès au nouveau chat. */}
          <button
            type="button"
            onClick={ai.newConversation}
            aria-label="Nouvelle conversation"
            title="Nouvelle conversation"
            className="grid size-9 place-items-center rounded-full text-neutral-600 transition hover:bg-mist lg:hidden"
          >
            <Icon name="edit" className="text-[20px]" />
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

        <div className="shrink-0 px-3 pb-3 pt-1 sm:px-6 sm:pb-4">
          <AIInput
            streaming={ai.streaming}
            disabled={ai.loading || ai.loadingConversation || (ai.capabilities !== null && !ai.capabilities.configured)}
            error={ai.error}
            speakOn={speakOn}
            onToggleSpeak={() => setSpeakOn((v) => !v)}
            onSend={(text, attachments) => void ai.sendMessage(text, attachments)}
            onStop={ai.stopGeneration}
            onDismissError={ai.clearError}
          />
        </div>
      </section>
    </div>
  );
}
