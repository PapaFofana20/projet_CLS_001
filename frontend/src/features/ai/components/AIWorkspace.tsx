// Espace de travail Classora AI : refonte UI/UX minimaliste premium.
// Sidebar latérale (réduisable) + header discret + zone conversationnelle + compositeur.
// Toute la logique métier (API, historique, streaming, rôles) est conservée via useClassoraAI.

import { useEffect, useRef, useState } from "react";
import { useClassoraAI } from "../hooks/useClassoraAI";
import { AISidebar } from "./AISidebar";
import { AIChat } from "./AIChat";
import { AIInput } from "./AIInput";
import { AIHeader } from "./AIHeader";
import { useTheme } from "@/context/ThemeContext";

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
  const { theme, toggleTheme } = useTheme();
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

  const isDark = theme === "dark";

  return (
    <div
      className="flex h-[calc(100svh-24px)] min-h-[520px] overflow-hidden bg-white text-ink transition-colors duration-300"
      style={{
        backgroundColor: isDark ? "#171717" : "#ffffff",
        color: isDark ? "#f5f5f5" : "#111111",
      }}
    >
      <AISidebar
        conversations={ai.conversations}
        activeId={ai.activeId}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        onCloseDrawer={() => setDrawerOpen(false)}
        onNew={ai.newConversation}
        onSelect={(id) => void ai.selectConversation(id)}
        onRename={(id, title) => void ai.renameConversation(id, title)}
        onDelete={(id) => void ai.deleteConversation(id)}
      />

      <section className="flex min-w-0 flex-1 flex-col bg-white text-ink transition-colors duration-300" aria-label="Conversation Classora AI" style={{ backgroundColor: isDark ? "#171717" : "#ffffff", color: isDark ? "#f5f5f5" : "#111111" }}>
        <AIHeader
          activeConversation={ai.conversations.find((c) => c.id === ai.activeId)}
          onMenu={() => setDrawerOpen(true)}
          onNew={ai.newConversation}
          onToggleTheme={toggleTheme}
          isDark={isDark}
        />

        <div className="flex min-w-0 flex-1 overflow-hidden flex-col">
          <AIChat
            messages={ai.messages}
            capabilities={ai.capabilities}
            streaming={ai.streaming}
            loadingConversation={ai.loadingConversation}
            canRegenerate={ai.canRegenerate}
            onSuggestion={(prompt) => void ai.sendMessage(prompt)}
            onRegenerate={() => void ai.regenerate()}
            isDark={isDark}
          />
        </div>

        <div className="shrink-0 px-4 pb-4 pt-1">
          <AIInput
            streaming={ai.streaming}
            disabled={ai.loading || ai.loadingConversation || (ai.capabilities !== null && !ai.capabilities.configured)}
            error={ai.error}
            speakOn={speakOn}
            onToggleSpeak={() => setSpeakOn((v) => !v)}
            onSend={(text, attachments) => void ai.sendMessage(text, attachments)}
            onStop={ai.stopGeneration}
            onDismissError={ai.clearError}
            isDark={isDark}
          />
        </div>
      </section>
    </div>
  );
}
