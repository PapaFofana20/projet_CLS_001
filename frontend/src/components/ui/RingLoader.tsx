// RingLoader — indicateur de chargement circulaire moderne qui remplace le
// spinner classique (animate-spin + bordure). Un anneau de fond discret sur
// lequel file un arc lumineux en dégradé, façon « comète » (tête brillante,
// traînée qui s'estompe) — le style des chargeurs premium (Vercel, Linear).
// 100 % CSS, aucune dépendance. La couleur de l'arc vient de `currentColor`,
// il s'adapte donc automatiquement à son contexte (boutons, texte, écrans).
//
// S'utilise en remplacement d'une icône : c'est un élément décoratif
// (aria-hidden) — le texte d'attente qui l'accompagne porte role="status".
import type { CSSProperties } from "react";
import { cn } from "@/utils/cn";

interface RingLoaderProps {
  /** Diamètre en px (le spinner d'origine faisait 16 px dans les boutons). */
  size?: number;
  className?: string;
}

export function RingLoader({ size = 20, className }: RingLoaderProps) {
  return (
    <span
      className={cn("ring-loader", className)}
      style={{ width: size, height: size, "--ring-thick": `${Math.max(1.5, size / 9)}px` } as CSSProperties}
      aria-hidden="true"
    >
      {/* Peau de la bague : repère statique sous l'arc en mouvement. */}
      <span className="ring-loader__track" />
      {/* L'arc « comète » : traînée estompée vers tête pleine, l'ensemble
          balaie la bague en rotation (variante lente = surveillances fines). */}
      <span className="ring-loader__arc" />
    </span>
  );
}
