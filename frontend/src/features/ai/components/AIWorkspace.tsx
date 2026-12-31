// Espace conversationnel Classora AI : présentation style WhatsApp.
// Rail / liste des discussions + en-tête + zone de messages + compositeur.
// Toute la logique métier (API, historique, streaming, rôles) reste dans useClassoraAI.

import { useEffect, useState } from "react";
import { useClassoraAI } from "../hooks/useClassoraAI";
import { AISidebar } from "./AISidebar";
import { AIHeader } from "./AIHeader";
import { AIChat } from "./AIChat";
import { AIInput } from "./AIInput";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/context/ThemeContext";
import { useCurrentUser } from "@/context/AuthContext";

export function AIWorkspace() {
  const ai = useClassoraAI();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const user = useCurrentUser();
  const [collapsed, setCollapsed] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const userName = `${user.firstName} ${user.lastName}`.trim();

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
                serverTranscription={ai.capabilities?.transcription !== false}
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
            serverTranscription={ai.capabilities?.transcription !== false}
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
