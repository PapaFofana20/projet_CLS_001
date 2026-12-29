// Écran d'entrée de Classora IA : logo, message de bienvenue et mascotte
// sur fond vert forêt, affiché brièvement avant l'espace conversationnel.
import { useEffect } from "react";

interface Props {
  onDone: () => void;
}

export function AISplash({ onDone }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 2200);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-forest px-6 py-10 text-white"
      onClick={onDone}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") onDone();
      }}
    >
      <div className="flex flex-col items-center gap-4 pt-6">
        <img
          src="/images/classora-ia.webp"
          alt="Classora IA"
          className="h-10 w-auto object-contain"
        />
        <div className="text-center">
          <p className="text-[26px] font-bold leading-tight sm:text-[32px]">
            Bienvenue sur Classora IA
          </p>
          <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-white/80">
            Votre assistant intelligent pour l'école. Posez vos questions,
            obtenez des réponses et gagnez du temps.
          </p>
        </div>
      </div>

      <img
        src="/images/classora-ai-mascot.png"
        alt="Mascotte Classora IA"
        className="max-h-[45vh] w-auto object-contain"
      />

      <p className="text-xs text-white/60">Touchez pour continuer</p>
    </div>
  );
}