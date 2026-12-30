// Espace conversationnel Classora AI : présentation style WhatsApp.
// Rail / liste des discussions + en-tête + zone de messages + compositeur.
// Toute la logique métier (API, historique, streaming, rôles) reste dans useClassoraAI.

import { useEffect, useRef, useState } from "react";
import { useClassoraAI } from "../hooks/useClassoraAI";
import { AISidebar } from "./AISidebar";
import { AIHeader } from "./AIHeader";
import { AIChat } from "./AIChat";
import { AIInput } from "./AIInput";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/context/ThemeContext";
import { useCurrentUser } from "@/context/AuthContext";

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
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const user = useCurrentUser();
  const [collapsed, setCollapsed] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [speakOn, setSpeakOn] = useState(false);
  const lastSpokenRef = useRef<string | null>(null);

  const userName = `${user.firstName} ${user.lastName}`.trim();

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

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
  };

  // Force le fond blanc sur html/body pour éviter toute bande verte lime
  // qui pourrait transparaître sur mobile autour de l'interface IA.
  useEffect(() => {
    document.documentElement.style.backgroundColor = "white";
    document.body.style.backgroundColor = "white";
    return () => {
      document.documentElement.style.backgroundColor = "";
      document.body.style.backgroundColor = "";
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 flex min-h-0 flex-col overflow-hidden bg-white sm:flex-row lg:static lg:z-auto lg:h-[100dvh] lg:min-h-[520px]">
      <AISidebar
        conversations={ai.conversations}
        activeId={ai.activeId}
        collapsed={collapsed}
        drawerOpen={drawerOpen}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        onCloseDrawer={() => setDrawerOpen(false)}
        onNew={() => { ai.newConversation(); closeSearch(); }}
        onSelect={(id) => { void ai.selectConversation(id); closeSearch(); }}
        onRename={(id, title) => void ai.renameConversation(id, title)}
        onDelete={(id) => void ai.deleteConversation(id)}
      />

      <section className="flex min-w-0 flex-1 flex-col bg-white" aria-label="Conversation Classora AI">
        <AIHeader
          onBack={() => navigate("/app")}
          onMenu={() => setDrawerOpen(true)}
          onNew={() => { ai.newConversation(); closeSearch(); }}
          searchOpen={searchOpen}
          onSearchOpen={() => setSearchOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onCloseSearch={closeSearch}
          speakOn={speakOn}
          onToggleSpeak={() => setSpeakOn((v) => !v)}
          isDark={theme === "dark"}
          onToggleTheme={toggleTheme}
        />

        <AIChat
          messages={ai.messages}
          capabilities={ai.capabilities}
          streaming={ai.streaming}
          loadingConversation={ai.loadingConversation}
          canRegenerate={ai.canRegenerate}
          onRegenerate={() => void ai.regenerate()}
          isDark={theme === "dark"}
          searchQuery={searchQuery}
          userName={userName}
          heroInput={
            !ai.loadingConversation && ai.messages.length === 0 ? (
              <AIInput
                variant="hero"
                streaming={ai.streaming}
                disabled={ai.loading || (ai.capabilities !== null && !ai.capabilities.configured)}
                error={ai.error}
                onSend={(text, attachments) => void ai.sendMessage(text, attachments)}
                onStop={ai.stopGeneration}
                onDismissError={ai.clearError}
              />
            ) : undefined
          }
        />

        {ai.loadingConversation || ai.messages.length > 0 ? (
          <AIInput
            streaming={ai.streaming}
            disabled={ai.loading || ai.loadingConversation || (ai.capabilities !== null && !ai.capabilities.configured)}
            error={ai.error}
            onSend={(text, attachments) => void ai.sendMessage(text, attachments)}
            onStop={ai.stopGeneration}
            onDismissError={ai.clearError}
          />
        ) : null}
      </section>
    </div>
  );
}
