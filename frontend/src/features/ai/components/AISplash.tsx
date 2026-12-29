// Écran de splash « Classora IA » — design immersif, élégant et éducatif.
// Affiché avant l'espace conversationnel Classora IA : fond vert lime, icônes
// de l'interface en orbite, mascotte, logo et animations soignées.
import { useEffect, useLayoutEffect, useState } from "react";
import "./AISplash.css";
import {
  AtomDoodle,
  BackpackDoodle,
  BulbDoodle,
  GraduationCapDoodle,
  GlobeDoodle,
  MathSymbolDoodle,
  NotebookDoodle,
  OpenBookDoodle,
  PencilDoodle,
  SketchDoodle,
  StackedBooksDoodle,
} from "@/components/SplashDoodles";

interface Props {
  /** Appelé une fois le splash fermé (clic ou temporisateur). */
  onDone: () => void;
}

/** Durée totale avant fermeture automatique (ms). */
const HOLD_DURATION = 2800;

/** Délai d'apparition séquentielle des éléments du centre (ms). */
const CENTER_STAGGER = 140;

type Placement = {
  key: string;
  x: string;
  y: string;
  w: number;
  r?: number;
  o?: number;
  d: number;
  motion: string;
  fd?: number;
  mx?: string;
  my?: string;
  ms?: number;
  hideOnMobile?: boolean;
  art: React.ReactNode;
};

/**
 * Icônes de l'interface scolaire en orbite autour de la zone centrale.
 * Aucune ne recouvre le centre : elles forment une couronne aérée.
 */
const PLACEMENTS: ReadonlyArray<Placement> = [
  // Premier plan : plus gros, lumineux
  {
    key: "cap-orbit-top",
    x: "30%",
    y: "10%",
    w: 128,
    r: -5,
    d: 0.06,
    motion: "ai-orbit--tilt",
    fd: -1.2,
    mx: "48%",
    my: "9%",
    ms: 0.62,
    art: <GraduationCapDoodle className="ai-doodle" />,
  },
  {
    key: "globe-orbit-right",
    x: "94%",
    y: "46%",
    w: 122,
    d: 0.04,
    motion: "ai-orbit--tilt-slow",
    fd: -2,
    mx: "85%",
    my: "18%",
    ms: 0.58,
    art: <GlobeDoodle className="ai-doodle" />,
  },
  {
    key: "openbook-orbit-bottom",
    x: "50%",
    y: "90%",
    w: 140,
    r: -3,
    d: 0.14,
    motion: "ai-orbit--book",
    fd: -0.8,
    mx: "50%",
    my: "92%",
    ms: 0.64,
    art: <OpenBookDoodle className="ai-doodle" />,
  },
  {
    key: "books-orbit-bl",
    x: "10%",
    y: "80%",
    w: 132,
    r: 6,
    d: 0.22,
    motion: "ai-orbit--book",
    fd: -3.2,
    mx: "12%",
    my: "66%",
    ms: 0.62,
    art: <StackedBooksDoodle className="ai-doodle" />,
  },
  {
    key: "bag-orbit-tl",
    x: "13%",
    y: "17%",
    w: 120,
    r: -8,
    d: 0.02,
    motion: "ai-orbit--bob",
    fd: -0.4,
    mx: "17%",
    my: "12%",
    ms: 0.66,
    art: <BackpackDoodle className="ai-doodle" />,
  },

  // Plan intermédiaire
  {
    key: "notebook-orbit-left",
    x: "7%",
    y: "44%",
    w: 90,
    r: 6,
    o: 0.92,
    d: 0.1,
    motion: "ai-orbit--bob",
    fd: -1.8,
    mx: "10%",
    my: "40%",
    ms: 0.52,
    art: <NotebookDoodle className="ai-doodle" />,
  },
  {
    key: "pencil-orbit-bl",
    x: "15%",
    y: "91%",
    w: 68,
    r: 24,
    o: 0.94,
    d: 0.18,
    motion: "ai-orbit--tilt",
    fd: -0.6,
    hideOnMobile: true,
    art: <PencilDoodle className="ai-doodle" />,
  },
  {
    key: "pencil-orbit-tr",
    x: "85%",
    y: "25%",
    w: 68,
    r: -22,
    o: 0.94,
    d: 0.16,
    motion: "ai-orbit--tilt",
    fd: -3,
    mx: "87%",
    my: "42%",
    ms: 0.52,
    art: <PencilDoodle className="ai-doodle" />,
  },
  {
    key: "bulb-orbit-left",
    x: "20%",
    y: "63%",
    w: 68,
    r: -8,
    o: 0.9,
    d: 0.3,
    motion: "ai-orbit--bulb",
    fd: -2,
    mx: "83%",
    my: "64%",
    ms: 0.52,
    art: <BulbDoodle className="ai-doodle" />,
  },
  {
    key: "atom-orbit-right",
    x: "79%",
    y: "58%",
    w: 62,
    o: 0.6,
    d: 0.4,
    motion: "ai-orbit--twinkle",
    fd: -1,
    mx: "73%",
    my: "30%",
    ms: 0.58,
    art: <AtomDoodle className="ai-doodle" />,
  },

  // Arrière-plan : motifs translucides
  {
    key: "pi-bg-top",
    x: "40%",
    y: "7%",
    w: 50,
    o: 0.62,
    d: 0.48,
    motion: "ai-orbit--twinkle",
    fd: -1.8,
    mx: "30%",
    my: "80%",
    ms: 0.62,
    art: <MathSymbolDoodle symbol="pi" className="ai-doodle" />,
  },
  {
    key: "star-bg-tl",
    x: "27%",
    y: "36%",
    w: 34,
    o: 0.62,
    d: 0.54,
    motion: "ai-orbit--twinkle",
    fd: -0.4,
    mx: "31%",
    my: "24%",
    ms: 0.72,
    art: <SketchDoodle kind="star" className="ai-doodle" />,
  },
  {
    key: "star-bg-br",
    x: "75%",
    y: "65%",
    w: 32,
    o: 0.58,
    d: 0.6,
    motion: "ai-orbit--twinkle",
    fd: -2.8,
    hideOnMobile: true,
    art: <SketchDoodle kind="star" className="ai-doodle" />,
  },
  {
    key: "squiggle-bg-left",
    x: "11%",
    y: "55%",
    w: 52,
    o: 0.48,
    d: 0.64,
    motion: "ai-orbit--drift",
    fd: -13,
    mx: "7%",
    my: "28%",
    ms: 0.58,
    art: <SketchDoodle kind="squiggle" className="ai-doodle" />,
  },
];

/** Mots du titre pour l'apparition séquentielle. */
const TITLE_WORDS = ["Bienvenue", "sur", "Classora", "IA"];

export function AISplash({ onDone }: Props) {
  const [visible, setVisible] = useState(true);
  const [revealed, setRevealed] = useState(false);

  // Teinte le chrome mobile en lime pendant le splash.
  useLayoutEffect(() => {
    if (!visible) return;
    document.documentElement.classList.add("ai-splash-active");
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      const replacement = meta.cloneNode(false) as HTMLMetaElement;
      replacement.setAttribute("content", "#c6f068");
      meta.replaceWith(replacement);
    });
    void document.documentElement.offsetHeight;
    return () => {
      document.documentElement.classList.remove("ai-splash-active");
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        const replacement = meta.cloneNode(false) as HTMLMetaElement;
        replacement.setAttribute(
          "content",
          meta.media.includes("dark") ? "#0a0a0a" : "#ffffff"
        );
        meta.replaceWith(replacement);
      });
    };
  }, [visible]);

  // Fermeture automatique après le maintien, ou immédiate au clic.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setVisible(false);
      window.setTimeout(onDone, 500);
    }, HOLD_DURATION);
    return () => window.clearTimeout(t);
  }, [onDone]);

  // Apparition séquentielle des mots du titre après le montage.
  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(() => setRevealed(true), CENTER_STAGGER);
    return () => window.clearTimeout(t);
  }, [visible]);

  const handleClose = () => {
    setVisible(false);
    window.setTimeout(onDone, 500);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
      setVisible(false);
      window.setTimeout(onDone, 500);
    }
  };

  if (!visible) return null;

  return (
    <div
      id="ai-splash"
      role="status"
      aria-live="polite"
      aria-label="Chargement de Classora IA"
      onClick={handleClose}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      data-revealed={revealed ? "true" : "false"}
    >
      <span className="sr-only">Chargement de Classora IA…</span>

      {/* Fond : dégradés concentriques + cercles décoratifs animés */}
      <div className="ai-backdrop" aria-hidden="true">
        <span className="ai-ring ai-ring--1" />
        <span className="ai-ring ai-ring--2" />
        <span className="ai-ring ai-ring--3" />
        <span className="ai-aura ai-aura--a" />
        <span className="ai-aura ai-aura--b" />
        <span className="ai-texture" />
      </div>

      {/* Icônes de l'interface en orbite autour du centre */}
      {PLACEMENTS.map((item) => (
        <div
          key={item.key}
          className={`ai-item${item.hideOnMobile ? " ai-item--hide-sm" : ""}`}
          style={
            {
              "--x": item.x,
              "--y": item.y,
              "--w": `${item.w}px`,
              "--r": `${item.r ?? 0}deg`,
              "--o": item.o ?? 0.95,
              "--d": `${item.d}s`,
              "--fd": `${item.fd ?? 0}s`,
              "--mx": item.mx,
              "--my": item.my,
              "--ms": item.ms,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <div className="ai-item-in">
            <div className={`ai-float ${item.motion}`}>{item.art}</div>
          </div>
        </div>
      ))}

      {/* Centre : logo, mascotte, texte et invitation */}
      <div className="ai-stage">
        <div className="ai-logo-stage">
          <span className="ai-logo-glow" aria-hidden="true" />
          <img
            src="/images/classora-ia.webp"
            alt="Classora IA"
            className="ai-logo-img"
          />
        </div>

        <div className="ai-mascot-stage" aria-hidden="true">
          <span className="ai-mascot-glow" aria-hidden="true" />
          <img
            src="/images/classora-ai-mascot.png"
            alt="Mascotte Classora IA"
            className="ai-mascot"
          />
        </div>

        <div className="ai-text">
          <h2 className="ai-title">
            {TITLE_WORDS.map((word, i) => (
              <span
                key={i}
                className={`ai-title-word ${revealed ? "in" : ""}`}
                style={{ transitionDelay: `${i * 120}ms` }}
              >
                {word}
              </span>
            ))}
          </h2>
          <p className="ai-subtitle">
            Votre assistant intelligent pour l’école. Posez vos questions,
            obtenez des réponses et gagnez du temps.
          </p>
        </div>

        <p
          className="ai-hint"
          onClick={handleClose}
          onKeyDown={handleKeyDown}
          tabIndex={0}
          role="button"
          aria-label="Poursuivre vers Classora IA"
        >
          Entrez dans Classora IA
        </p>
      </div>
    </div>
  );
}
