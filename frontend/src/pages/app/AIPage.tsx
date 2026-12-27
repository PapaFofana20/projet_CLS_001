// Page Classora AI : espace conversationnel protégé par les gardes de l'app.

import { usePageMeta } from "@/hooks/usePageMeta";
import { AIWorkspace } from "@/features/ai/components/AIWorkspace";

export default function AIPage() {
  usePageMeta({ title: "Classora AI" });
  return <AIWorkspace />;
}
