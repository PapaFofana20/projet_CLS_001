// Bandeau d'installation PWA : même icône que l'onglet du navigateur, une
// phrase courte et un seul bouton vert fluo au texte vert foncé.
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { promptInstall } from "@/lib/pwa";
import { cn } from "@/utils/cn";

export function InstallBanner() {
  const { mode, dismiss } = useInstallPrompt();
  const { pathname } = useLocation();
  const [iosHelp, setIosHelp] = useState(false);

  if (mode === "none") return null;

  // Dans /app, la navigation mobile occupe déjà le bas de l'écran.
  const aboveNav = pathname.startsWith("/app");

  return (
    <aside
      aria-label="Installer Classora"
      className={cn(
        "no-print toast-enter fixed inset-x-4 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-3xl border border-forest/10 bg-white p-3.5 shadow-soft",
        aboveNav ? "bottom-[calc(7rem+env(safe-area-inset-bottom))]" : "bottom-[max(1rem,env(safe-area-inset-bottom))] md:bottom-6",
      )}
    >
      <img src="/favicon.svg?v=2" alt="" className="size-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug text-forest">
          {mode === "ios" && iosHelp
            ? "Appuyez sur Partager, puis sur « Sur l'écran d'accueil » dans Safari."
            : "Installer Classora en tant qu'application ?"}
        </p>
        <Button
          size="sm"
          className="mt-2 bg-lime text-forest"
          onClick={mode === "native" ? () => void promptInstall() : () => setIosHelp(true)}
        >
          Installer
        </Button>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Masquer le bandeau d'installation"
        className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-forest/5"
      >
        <Icon name="close" className="text-[18px]" />
      </button>
    </aside>
  );
}
