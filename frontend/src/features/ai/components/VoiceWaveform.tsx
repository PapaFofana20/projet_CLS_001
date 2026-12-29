// Visualiseur de forme d'onde pour l'enregistrement vocal Classora IA.
// Affiche des barres verticales dont la hauteur reflète le niveau audio
// en temps réel (hauts et bas), style Claude / ChatGPT.
import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";

interface VoiceWaveformProps {
  /** Niveaux audio normalisés (0-1), un par barre. */
  levels: number[];
  /** Le visualiseur est-il actif (enregistrement en cours). */
  active?: boolean;
  className?: string;
}

/** Nombre de barres affichées. */
const BAR_COUNT = 20;

export function VoiceWaveform({ levels, active = true, className }: VoiceWaveformProps) {
  // Hauteurs interpolées pour un rendu plus fluide que les niveaux bruts.
  const [barHeights, setBarHeights] = useState<number[]>(new Array(BAR_COUNT).fill(0));
  const rafRef = useRef<number | null>(null);
  const levelsRef = useRef(levels);
  levelsRef.current = levels;

  useEffect(() => {
    if (!active) {
      setBarHeights(new Array(BAR_COUNT).fill(0));
      return;
    }

    const tick = () => {
      const current = barHeights;
      const target = levelsRef.current;
      const next = current.map((h, i) => h + ((target[i] ?? 0) - h) * 0.35);
      setBarHeights(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [active]);

  if (typeof window === "undefined") return null;

  return (
    <div
      className={cn(
        "flex items-end gap-1 h-10 w-full justify-center",
        className,
      )}
      aria-label="Niveau audio du microphone"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={Math.max(...levels)}
    >
      {Array.from({ length: BAR_COUNT }).map((_, i) => {
        const height = Math.max(2, Math.round((barHeights[i] ?? 0) * 40));
        const base = 4;
        const total = base + height;
        const delay = i * 15;
        return (
          <div
            key={i}
            className={cn(
              "w-1.5 shrink-0 rounded-sm transition-[height] duration-75 ease-out",
              active ? "bg-lime" : "bg-neutral-200",
            )}
            style={{
              height: `${total}px`,
              transform: `translateY(${40 - total}px)`,
              opacity: active ? 1 : 0.4,
              transitionDelay: active ? `${delay}ms` : "0ms",
            }}
            aria-hidden="true"
          />
        );
      })}
    </div>
  );
}
