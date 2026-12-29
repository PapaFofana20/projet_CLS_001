// Page Classora AI : espace conversationnel protégé par les gardes de l'app.
import { useState } from "react";
import { usePageMeta } from "@/hooks/usePageMeta";
import { AIWorkspace } from "@/features/ai/components/AIWorkspace";
import { AISplash } from "@/features/ai/components/AISplash";

export default function AIPage() {
  usePageMeta({ title: "Classora AI" });
  const [showSplash, setShowSplash] = useState(true);
  return (
    <>
      {showSplash && <AISplash onDone={() => setShowSplash(false)} />}
      {!showSplash && <AIWorkspace />}
    </>
  );
}