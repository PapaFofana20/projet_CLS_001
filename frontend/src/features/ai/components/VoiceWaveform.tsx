// Visualiseur de voix pour l'enregistrement vocal Classora IA.
// Onde symétrique fluide composée de barres arrondies centrées, avec fondu
// progressif sur les bords — inspirée des interfaces vocales modernes
// (ChatGPT, Claude). Dessinée en canvas pour un rendu 60 fps net sur Retina.

import { useEffect, useRef } from "react";
import { cn } from "@/utils/cn";

interface VoiceWaveformProps {
  /** Niveaux audio normalisés (0-1), un par bande de fréquence. */
  levels: number[];
  /** Le visualiseur est-il actif (enregistrement en cours). */
  active?: boolean;
  className?: string;
}

/** Niveau minimal d'une barre au repos (effet de respiration). */
const IDLE_LEVEL = 0.07;

/** Barre verticale aux extrémités arrondies (capsule). */
function capsule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const r = Math.min(w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function VoiceWaveform({ levels, active = true, className }: VoiceWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelsRef = useRef(levels);
  levelsRef.current = levels;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frame = 0;
    let current: number[] = [];
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener("resize", resize);

    const startedAt = performance.now();

    const draw = (now: number) => {
      const t = (now - startedAt) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Barres de ~3 px espacées de ~6 px, centrées horizontalement.
      const barWidth = width < 200 ? 2.5 : 3;
      const gap = width < 200 ? 4.5 : 6;
      const count = Math.max(9, Math.min(72, Math.floor((width + gap) / (barWidth + gap))));
      if (current.length !== count) current = new Array(count).fill(active ? IDLE_LEVEL : 0);

      const bins = levelsRef.current;
      // La reconnaissance vocale du navigateur n'expose pas le flux audio :
      // dans ce cas on anime une onde organique de secours.
      const hasMic = active && bins.some((v) => v > 0.03);

      // Dégradé vertical : vert feuille sur les pointes, forêt au cœur.
      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, "#12a150");
      gradient.addColorStop(0.5, "#0f3d1e");
      gradient.addColorStop(1, "#12a150");
      ctx.fillStyle = gradient;

      const maxHeight = Math.max(4, height - 4);
      const minHeight = Math.min(4, maxHeight);
      const totalWidth = count * barWidth + (count - 1) * gap;
      const offsetX = (width - totalWidth) / 2;
      const half = (count - 1) / 2;

      for (let i = 0; i < count; i++) {
        const norm = half === 0 ? 0 : (i - half) / half; // -1 … 1
        const edge = Math.abs(norm);

        let target: number;
        if (!active) {
          target = 0;
        } else if (hasMic) {
          const bin = Math.min(bins.length - 1, Math.floor(edge * bins.length));
          target = Math.pow(bins[bin] ?? 0, 0.85) * (1 - 0.45 * edge);
        } else {
          target =
            0.17 +
            0.12 * Math.sin(t * 2.6 + norm * 5.2) +
            0.08 * Math.sin(t * 4.3 - norm * 8.4 + 1.7) +
            0.05 * Math.sin(t * 7.1 + norm * 3.1);
          target *= 1 - 0.35 * edge;
        }
        target = active ? Math.max(IDLE_LEVEL, Math.min(1, target)) : 0;

        // Montée réactive, retombée plus douce : mouvement fluide et naturel.
        const ease = target > current[i] ? 0.3 : 0.14;
        current[i] += (target - current[i]) * ease;

        const barHeight = minHeight + current[i] * (maxHeight - minHeight);
        const x = offsetX + i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        // Fondu progressif vers les extrémités pour un rendu aérien.
        ctx.globalAlpha = active ? 1 - 0.72 * Math.pow(edge, 1.7) : 0.25;
        capsule(ctx, x, y, barWidth, barHeight);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = window.requestAnimationFrame(draw);
    };

    frame = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [active]);

  if (typeof window === "undefined") return null;

  return (
    <div
      className={cn("relative h-10 w-full", className)}
      role="meter"
      aria-label="Niveau audio du microphone"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={Math.max(0, ...levels)}
    >
      <canvas ref={canvasRef} className="h-full w-full" aria-hidden="true" />
    </div>
  );
}
