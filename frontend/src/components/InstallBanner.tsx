// Bandeau d'installation PWA : prompt natif sur Chrome/Edge, instructions sur iOS.
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { promptInstall } from "@/lib/pwa";
import { cn } from "@/utils/cn";

export function InstallBanner() {
  const { mode, dismiss } = useInstallPrompt();
  const { pathname } = useLocation();

  if (mode === "none") return null;

  // Dans /app, la navigation mobile occupe déjà le bas de l'écran.
  const aboveNav = pathname.startsWith("/app");

  return (
    <aside
      aria-label="Installer Classora"
      className={cn(
        "no-print toast-enter fixed inset-x-4 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-3xl border border-forest/10 bg-white p-3.5 shadow-soft",
        aboveNav ? "bottom-[calc(7rem+env(safe-area-inset-bottom))]" : "bottom-[max(1rem,env(safe-area-inset-bottom))] md:bottom-6",
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lime text-forest">
        <Icon name="download" className="text-[22px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">Installer Classora</p>
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-600">
          {mode === "ios"
            ? "Appuyez sur Partager, puis sur « Sur l'écran d'accueil » pour l'ajouter à votre téléphone."
            : "Gardez Classora à portée de main, directement depuis votre menu d'applications."}
        </p>
        {mode === "native" ? (
          <Button size="sm" icon="download" className="mt-2.5" onClick={() => void promptInstall()}>
            Installer
          </Button>
        ) : (
          <button type="button" onClick={dismiss} className="mt-2 text-xs font-semibold text-forest underline">
            J'ai compris
          </button>
        )}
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
