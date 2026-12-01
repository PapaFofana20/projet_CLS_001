// PWA : enregistrement du service worker et capture du prompt d'installation.
// Ce module est importé au tout début de main.tsx : l'écouteur doit être posé
// avant que Chrome n'émette `beforeinstallprompt`.

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

type Listener = (event: BeforeInstallPromptEvent | null) => void;

const STORAGE_KEY = "classora:pwa-install";
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

let deferred: BeforeInstallPromptEvent | null = null;
let started = false;
const listeners = new Set<Listener>();

interface Prefs {
  dismissedAt?: number;
  installed?: boolean;
}

function readPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Prefs) : {};
  } catch {
    return {};
  }
}

function writePrefs(prefs: Prefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* stockage indisponible (mode privé, quota) : on ignore */
  }
}

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// iOS n'émet pas beforeinstallprompt : on affiche plutôt les instructions
// « Partager > Sur l'écran d'accueil ». iPadOS se déguise en Mac.
export function isIos(): boolean {
  const platform =
    (window.navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    window.navigator.platform;
  return /iPad|iPhone|iPod/.test(window.navigator.userAgent) || (platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}

export function isInstallSuppressed(): boolean {
  if (isStandalone()) return true;
  const prefs = readPrefs();
  if (prefs.installed) return true;
  return typeof prefs.dismissedAt === "number" && Date.now() - prefs.dismissedAt < COOLDOWN_MS;
}

export function markInstallDismissed() {
  writePrefs({ ...readPrefs(), dismissedAt: Date.now() });
}

export function markInstalled() {
  writePrefs({ ...readPrefs(), installed: true, dismissedAt: undefined });
}

function publish() {
  for (const listener of listeners) listener(deferred);
}

export function subscribeInstallPrompt(listener: Listener): () => void {
  listeners.add(listener);
  listener(deferred);
  return () => {
    listeners.delete(listener);
  };
}

/** Déclenche le dialogue natif et mémorise le choix de l'utilisateur. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const event = deferred;
  deferred = null;
  publish();

  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") markInstalled();
    else markInstallDismissed();
    return choice.outcome === "accepted";
  } catch {
    markInstallDismissed();
    return false;
  }
}

function deferRegistration(register: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(register, { timeout: 3000 });
  } else {
    window.setTimeout(register, 1500);
  }
}

export function startPwa(): void {
  if (started) return;
  started = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    // Empêche la mini-bande native de Chrome : c'est notre bandeau qui s'affiche.
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    publish();
  });

  window.addEventListener("appinstalled", () => {
    deferred = null;
    markInstalled();
    publish();
  });

  // En dev, Vite sert des modules non hashés : un service worker les mettrait
  // en cache et perturberait le HMR. En production, enregistrement différé.
  if (!import.meta.env.DEV && "serviceWorker" in navigator) {
    const register = () => {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    };
    if (document.readyState === "complete") deferRegistration(register);
    else window.addEventListener("load", () => deferRegistration(register), { once: true });
  }
}
