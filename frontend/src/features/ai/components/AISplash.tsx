// Écran d'entrée de Classora IA : logo, message de bienvenue, mascotte et
// icônes de l'interface en couronne sur fond vert lime, affiché avant l'espace
// conversationnel Classora IA.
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

/** Durée totale du splash avant fermeture automatique (ms). */
const HOLD_DURATION = 2600;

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
 * Icônes de l'interface scolaire disposées en couronne autour de la zone
 * centrale (logo + mascotte + texte). Aucune ne recouvre le centre.
 */
const PLACEMENTS: ReadonlyArray<Placement> = [
  // Premier plan : plus gros, lumineux
  {
    key: "cap-near-top",
    x: "30%",
    y: "12%",
    w: 130,
    r: -5,
    d: 0.1,
    motion: "ai-float--tilt-slow",
    fd: -1.5,
    mx: "48%",
    my: "10%",
    ms: 0.6,
    art: <GraduationCapDoodle className="ai-doodle" />,
  },
  {
    key: "globe-near-right",
    x: "93%",
    y: "46%",
    w: 120,
    d: 0.06,
    motion: "ai-float--tilt-slow",
    fd: -2.5,
    mx: "84%",
    my: "18%",
    ms: 0.55,
    art: <GlobeDoodle className="ai-doodle" />,
  },
  {
    key: "openbook-near-bottom",
    x: "50%",
    y: "88%",
    w: 136,
    r: -3,
    d: 0.16,
    motion: "ai-float--book",
    fd: -1,
    mx: "50%",
    my: "90%",
    ms: 0.62,
    art: <OpenBookDoodle className="ai-doodle" />,
  },
  {
    key: "books-near-bl",
    x: "10%",
    y: "80%",
    w: 130,
    r: 6,
    d: 0.26,
    motion: "ai-float--book",
    fd: -4,
    mx: "12%",
    my: "66%",
    ms: 0.6,
    art: <StackedBooksDoodle className="ai-doodle" />,
  },
  {
    key: "bag-near-tl",
    x: "12%",
    y: "18%",
    w: 120,
    r: -8,
    d: 0.04,
    motion: "ai-float--bob",
    fd: -0.5,
    mx: "16%",
    my: "12%",
    ms: 0.65,
    art: <BackpackDoodle className="ai-doodle" />,
  },

  // Plan intermédiaire
  {
    key: "notebook-mid-left",
    x: "7%",
    y: "44%",
    w: 88,
    r: 6,
    o: 0.9,
    d: 0.12,
    motion: "ai-float--bob",
    fd: -2,
    mx: "10%",
    my: "40%",
    ms: 0.5,
    art: <NotebookDoodle className="ai-doodle" />,
  },
  {
    key: "pencil-mid-bl",
    x: "16%",
    y: "90%",
    w: 66,
    r: 24,
    o: 0.92,
    d: 0.22,
    motion: "ai-float--tilt",
    fd: -0.5,
    hideOnMobile: true,
    art: <PencilDoodle className="ai-doodle" />,
  },
  {
    key: "pencil-mid-tr",
    x: "84%",
    y: "26%",
    w: 66,
    r: -22,
    o: 0.92,
    d: 0.2,
    motion: "ai-float--tilt",
    fd: -3.5,
    mx: "86%",
    my: "42%",
    ms: 0.5,
    art: <PencilDoodle className="ai-doodle" />,
  },
  {
    key: "bulb-mid-left",
    x: "20%",
    y: "62%",
    w: 66,
    r: -8,
    o: 0.88,
    d: 0.34,
    motion: "ai-float--bulb",
    fd: -2.5,
    mx: "82%",
    my: "64%",
    ms: 0.5,
    art: <BulbDoodle className="ai-doodle" />,
  },
  {
    key: "atom-mid-right",
    x: "78%",
    y: "58%",
    w: 60,
    o: 0.58,
    d: 0.44,
    motion: "ai-float--twinkle",
    fd: -1,
    mx: "72%",
    my: "30%",
    ms: 0.55,
    art: <AtomDoodle className="ai-doodle" />,
  },

  // Arrière-plan : petits motifs translucides
  {
    key: "pi-far-top",
    x: "40%",
    y: "7%",
    w: 48,
    o: 0.6,
    d: 0.52,
    motion: "ai-float--twinkle",
    fd: -2,
    mx: "30%",
    my: "80%",
    ms: 0.6,
    art: <MathSymbolDoodle symbol="pi" className="ai-doodle" />,
  },
  {
    key: "star-far-tl",
    x: "28%",
    y: "36%",
    w: 32,
    o: 0.6,
    d: 0.58,
    motion: "ai-float--twinkle",
    fd: -0.5,
    mx: "32%",
    my: "24%",
    ms: 0.7,
    art: <SketchDoodle kind="star" className="ai-doodle" />,
  },
  {
    key: "star-far-br",
    x: "74%",
    y: "64%",
    w: 30,
    o: 0.55,
    d: 0.64,
    motion: "ai-float--twinkle",
    fd: -3,
    hideOnMobile: true,
    art: <SketchDoodle kind="star" className="ai-doodle" />,
  },
  {
    key: "squiggle-far-left",
    x: "12%",
    y: "55%",
    w: 50,
    o: 0.45,
    d: 0.68,
    motion: "ai-float--drift",
    fd: -14,
    mx: "8%",
    my: "28%",
    ms: 0.55,
    art: <SketchDoodle kind="squiggle" className="ai-doodle" />,
  },
];

export function AISplash({ onDone }: Props) {
  const [visible, setVisible] = useState(true);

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

  const handleClick = () => {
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
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <span className="sr-only">Chargement de Classora IA…</span>

      {/* Fond vert lime avec auras de profondeur */}
      <div className="ai-backdrop" aria-hidden="true">
        <span className="ai-aura ai-aura--a" />
        <span className="ai-aura ai-aura--b" />
        <span className="ai-texture" />
      </div>

      {/* Icônes de l'interface en couronne autour du centre */}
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

      {/* Centre : logo, mascotte et texte d'accueil */}
      <div className="ai-stage">
        <div className="ai-logo">
          <img
            src="/images/classora-ia.webp"
            alt="Classora IA"
            className="ai-logo-img"
          />
        </div>

        <div className="ai-mascot-stage" aria-hidden="true">
          <img
            src="/images/classora-ai-mascot.png"
            alt="Mascotte Classora IA"
            className="ai-mascot"
          />
        </div>

        <div className="ai-text">
          <h2 className="ai-title">Bienvenue sur <span className="ai-title-em">Classora IA</span></h2>
          <p className="ai-subtitle">
            Votre assistant intelligent pour l'école. Posez vos questions,
            obtenez des réponses et gagnez du temps.
          </p>
        </div>

        <p className="ai-hint" onClick={handleClick} onKeyDown={handleKeyDown} tabIndex={0} role="button" aria-label="Poursuivre vers Classora IA">
          Touchez pour continuer
        </p>
      </div>
    </div>
  );
}
