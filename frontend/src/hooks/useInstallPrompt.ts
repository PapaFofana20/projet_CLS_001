// Décide quand afficher le bandeau d'installation et sous quelle forme.
import { useCallback, useEffect, useState } from "react";
import {
  isInstallSuppressed,
  isIos,
  markInstallDismissed,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa";

export type InstallMode = "native" | "ios" | "none";

export function useInstallPrompt(delayMs = 6000) {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [eligible, setEligible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => subscribeInstallPrompt(setEvent), []);

  useEffect(() => {
    if (isInstallSuppressed()) return;
    // Laisse le splash et le premier rendu respirer avant d'afficher le bandeau.
    const timer = window.setTimeout(() => setEligible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    markInstallDismissed();
  }, []);

  let mode: InstallMode = "none";
  if (!dismissed && eligible && !isInstallSuppressed()) {
    if (event) mode = "native";
    else if (isIos()) mode = "ios";
  }

  return { mode, dismiss };
}
