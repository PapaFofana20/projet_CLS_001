// GlobeLoader — animation de chargement futuriste qui remplace le spinner
// circulaire classique (animate-spin + bordure). Une sphère verte Classora
// qui respire, enveloppée d'une orbite holographique : un anneau lumineux
// qui tourne avec son satellite. Léger, 100 % CSS, aucune dépendance.
//
// S'utilise en remplacement d'une icône : c'est un élément décoratif
// (aria-hidden) — le texte d'attente qui l'accompagne porte role="status".
import { cn } from "@/utils/cn";

interface GlobeLoaderProps {
  /** Diamètre en px (le spinner d'origine faisait 16 px dans les boutons). */
  size?: number;
  className?: string;
}

export function GlobeLoader({ size = 20, className }: GlobeLoaderProps) {
  return (
    <span
      className={cn("globe-loader", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Halo lumineux qui pulse derrière la sphère. */}
      <span className="globe-loader__halo" />
      {/* La sphère : dégradé radial aux couleurs de la marque. */}
      <span className="globe-loader__globe" />
      {/* L'orbite : anneau holographique + satellite, le tout en rotation. */}
      <span className="globe-loader__spin">
        <span className="globe-loader__ring" />
        <span className="globe-loader__sat" />
      </span>
    </span>
  );
}
