import { useEffect, useLayoutEffect, useState } from "react";
import "./SplashScreenLime.css";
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
} from "./SplashDoodles";

interface SplashScreenLimeProps {
  /** Le splash est-il affiché (piloté par le bouton d'entrée dans l'interface). */
  visible: boolean;
  /** Appelé une fois le fondu de sortie terminé : c'est le moment de naviguer. */
  onClose: () => void;
  /** Durée d'entrée (ms). */
  enterDuration?: number;
  /** Durée de maintien (ms). */
  holdDuration?: number;
  /** Durée de sortie (ms). */
  exitDuration?: number;
}

/** ~4,6 s au total : entrée vive, maintien, sortie douce. */
const DEFAULT_ENTER_DURATION = 700;
const DEFAULT_HOLD_DURATION = 1800;
const DEFAULT_EXIT_DURATION = 1100;

/**
 * Teinte le chrome mobile en vert lime pendant le splash, pour qu'aucune
 * bande blanche n'apparaisse sur iPhone / Android en mode autonome.
 */
function setSplashTheme(): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.add("splash-lime-active");
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const replacement = meta.cloneNode(false) as HTMLMetaElement;
    replacement.setAttribute("content", "#c6f068");
    meta.replaceWith(replacement);
  });
  void document.documentElement.offsetHeight;
}

function restoreDefaultTheme(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("splash-lime-active");
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const replacement = meta.cloneNode(false) as HTMLMetaElement;
    replacement.setAttribute("content", meta.media.includes("dark") ? "#0a0a0a" : "#ffffff");
    meta.replaceWith(replacement);
  });
}

type Placement = {
  key: string;
  layer: "far" | "mid" | "near";
  x: string;
  y: string;
  w: number;
  r?: number;
  /** Opacité de l'illustration (défaut 0,95). */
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
 * Couronne d'icônes scolaires autour de la zone centrale (logo + mascotte),
 * reprise de l'univers illustré de la page d'accueil.
 * Aucun objet ne recouvre le centre : les coordonnées forment un anneau.
 */
const PLACEMENTS: ReadonlyArray<Placement> = [
  // Premier plan : plus gros, lumineux
  {
    key: "bag-near-tl",
    layer: "near",
    x: "12%",
    y: "18%",
    w: 130,
    r: -8,
    d: 0.06,
    motion: "sl-float--bob",
    fd: -1,
    mx: "16%",
    my: "12%",
    ms: 0.65,
    art: <BackpackDoodle className="sl-doodle" />,
  },
  {
    key: "cap-near-top",
    layer: "near",
    x: "30%",
    y: "12%",
    w: 140,
    r: -5,
    d: 0.14,
    motion: "sl-float--tilt-slow",
    fd: -2,
    mx: "48%",
    my: "10%",
    ms: 0.6,
    art: <GraduationCapDoodle className="sl-doodle" />,
  },
  {
    key: "globe-near-right",
    layer: "near",
    x: "93%",
    y: "46%",
    w: 126,
    d: 0.1,
    motion: "sl-float--tilt-slow",
    fd: -3,
    mx: "84%",
    my: "18%",
    ms: 0.55,
    art: <GlobeDoodle className="sl-doodle" />,
  },
  {
    key: "openbook-near-bottom",
    layer: "near",
    x: "50%",
    y: "88%",
    w: 144,
    r: -3,
    d: 0.2,
    motion: "sl-float--book",
    fd: -1.5,
    mx: "50%",
    my: "90%",
    ms: 0.62,
    art: <OpenBookDoodle className="sl-doodle" />,
  },
  {
    key: "books-near-bl",
    layer: "near",
    x: "10%",
    y: "80%",
    w: 136,
    r: 6,
    d: 0.3,
    motion: "sl-float--book",
    fd: -4.5,
    mx: "12%",
    my: "66%",
    ms: 0.6,
    art: <StackedBooksDoodle className="sl-doodle" />,
  },

  // Plan intermédiaire
  {
    key: "notebook-mid-left",
    layer: "mid",
    x: "7%",
    y: "44%",
    w: 92,
    r: 6,
    o: 0.9,
    d: 0.12,
    motion: "sl-float--bob",
    fd: -2.5,
    mx: "10%",
    my: "40%",
    ms: 0.5,
    art: <NotebookDoodle className="sl-doodle" />,
  },
  {
    key: "pencil-mid-bl",
    layer: "mid",
    x: "18%",
    y: "90%",
    w: 70,
    r: 24,
    o: 0.92,
    d: 0.26,
    motion: "sl-float--tilt",
    fd: -1,
    hideOnMobile: true,
    art: <PencilDoodle className="sl-doodle" />,
  },
  {
    key: "pencil-mid-tr",
    layer: "mid",
    x: "82%",
    y: "26%",
    w: 70,
    r: -22,
    o: 0.92,
    d: 0.22,
    motion: "sl-float--tilt",
    fd: -4,
    mx: "86%",
    my: "42%",
    ms: 0.5,
    art: <PencilDoodle className="sl-doodle" />,
  },
  {
    key: "bulb-mid-left",
    layer: "mid",
    x: "20%",
    y: "62%",
    w: 70,
    r: -8,
    o: 0.88,
    d: 0.38,
    motion: "sl-float--bulb",
    fd: -3,
    mx: "82%",
    my: "64%",
    ms: 0.5,
    art: <BulbDoodle className="sl-doodle" />,
  },
  {
    key: "compass-mid-top",
    layer: "mid",
    x: "50%",
    y: "10%",
    w: 86,
    r: 3,
    o: 0.86,
    d: 0.32,
    motion: "sl-float--bob",
    fd: -0.5,
    hideOnMobile: true,
    art: <GlobeDoodle outline className="sl-doodle" />,
  },
  {
    key: "atom-mid-right",
    layer: "mid",
    x: "78%",
    y: "58%",
    w: 64,
    o: 0.58,
    d: 0.5,
    motion: "sl-float--twinkle",
    fd: -1.5,
    mx: "72%",
    my: "30%",
    ms: 0.55,
    art: <AtomDoodle className="sl-doodle" />,
  },

  // Arrière-plan : petits motifs translucides
  {
    key: "pi-far-top",
    layer: "far",
    x: "40%",
    y: "7%",
    w: 50,
    o: 0.6,
    d: 0.6,
    motion: "sl-float--twinkle",
    fd: -2.5,
    mx: "30%",
    my: "80%",
    ms: 0.6,
    art: <MathSymbolDoodle symbol="pi" className="sl-doodle" />,
  },
  {
    key: "star-far-tl",
    layer: "far",
    x: "28%",
    y: "36%",
    w: 34,
    o: 0.6,
    d: 0.66,
    motion: "sl-float--twinkle",
    fd: -0.5,
    mx: "32%",
    my: "24%",
    ms: 0.7,
    art: <SketchDoodle kind="star" className="sl-doodle" />,
  },
  {
    key: "star-far-br",
    layer: "far",
    x: "74%",
    y: "64%",
    w: 32,
    o: 0.55,
    d: 0.7,
    motion: "sl-float--twinkle",
    fd: -3.5,
    hideOnMobile: true,
    art: <SketchDoodle kind="star" className="sl-doodle" />,
  },
  {
    key: "squiggle-far-left",
    layer: "far",
    x: "12%",
    y: "55%",
    w: 52,
    o: 0.45,
    d: 0.76,
    motion: "sl-float--drift",
    fd: -15,
    mx: "8%",
    my: "28%",
    ms: 0.55,
    art: <SketchDoodle kind="squiggle" className="sl-doodle" />,
  },
];

/**
 * Splash Screen « Interface » — fond vert lime, texte forêt contrasté,
 * icônes de l'univers scolaire de l'accueil, mascotte Classora et animations.
 * Affiché au clic sur le bouton d'entrée dans l'interface, puis s'efface
 * pour laisser place à la page de destination.
 */
export function SplashScreenLime({
  visible,
  onClose,
  enterDuration = DEFAULT_ENTER_DURATION,
  holdDuration = DEFAULT_HOLD_DURATION,
  exitDuration = DEFAULT_EXIT_DURATION,
}: SplashScreenLimeProps) {
  const [shown, setShown] = useState(visible);
  const [phase, setPhase] = useState<"enter" | "hold" | "exit">("enter");

  const totalDuration = enterDuration + holdDuration + exitDuration;

  // À chaque passage à visible = true (clic sur le bouton d'entrée), le
  // splash se réaffiche : c'est un déclenchement utilisateur, pas un auto-show.
  useEffect(() => {
    if (visible) setShown(true);
  }, [visible]);

  useLayoutEffect(() => {
    if (!shown) return;
    setSplashTheme();
    return () => restoreDefaultTheme();
  }, [shown, exitDuration]);

  useEffect(() => {
    if (shown && phase === "exit") restoreDefaultTheme();
  }, [shown, phase, exitDuration]);

  useEffect(() => {
    if (!shown) return;

    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });

    const timers = [
      window.setTimeout(() => setPhase("hold"), enterDuration),
      window.setTimeout(() => setPhase("exit"), enterDuration + holdDuration),
      window.setTimeout(() => {
        setShown(false);
      }, totalDuration),
    ];

    return () => {
      timers.forEach(window.clearTimeout);
      document.body.style.overflow = bodyOverflow;
    };
  }, [shown, enterDuration, holdDuration, totalDuration]);

  useEffect(() => {
    if (!shown) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShown(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shown]);

  useEffect(() => {
    if (!shown || phase !== "exit") return;
    const t = window.setTimeout(() => onClose(), exitDuration);
    return () => window.clearTimeout(t);
  }, [shown, phase, exitDuration, onClose]);

  if (!shown) return null;

  return (
    <div
      id="splash-lime"
      role="status"
      aria-live="polite"
      aria-label="Chargement de l'interface Classora"
      data-phase={phase}
      style={
        {
          "--sl-exit-duration": `${exitDuration}ms`,
        } as React.CSSProperties
      }
      onClick={() => {
        if (phase !== "exit") setPhase("exit");
      }}
    >
      <span className="sr-only">Chargement de l'espace éducatif Classora…</span>

      {/* Fond vert lime avec profondeur en couches */}
      <div className="sl-backdrop" aria-hidden="true">
        <span className="sl-aura sl-aura--a" />
        <span className="sl-aura sl-aura--b" />
        <span className="sl-aura sl-aura--c" />
        <span className="sl-texture" />
      </div>

      {/* Icônes scolaires de la page d'accueil, en couronne autour du centre */}
      {PLACEMENTS.map((item) => (
        <div
          key={item.key}
          className={`sl-item sl-item--${item.layer}${item.hideOnMobile ? " sl-item--hide-sm" : ""}`}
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
          <div className="sl-item-in">
            <div className={`sl-float ${item.motion}`}>{item.art}</div>
          </div>
        </div>
      ))}

      {/* Centre : logo, mascotte et texte d'accueil */}
      <div className="sl-stage">
        <div className="sl-logo-stage">
          <span className="sl-logo-halo" aria-hidden="true" />
          <div className="sl-logo-wrap">
            <img
              src="/images/logo-lime.webp"
              alt="Classora"
              width={420}
              height={90}
              fetchPriority="high"
              decoding="async"
              className="sl-logo-img"
            />
            <span className="sl-logo-sheen" aria-hidden="true" />
          </div>
        </div>

        <div className="sl-mascot-stage" aria-hidden="true">
          <img
            src="/images/classora-ai-mascot.png"
            alt="Mascotte Classora"
            className="sl-mascot"
          />
        </div>

        <div className="sl-text">
          <h2 className="sl-title">Bienvenue sur <span className="sl-title-em">Classora</span></h2>
          <p className="sl-subtitle">
            Votre espace éducatif, inscriptions, notes et paiements en un seul endroit.
          </p>
        </div>

        <p className="sl-hint" aria-hidden="true">
          Touchez pour entrer
        </p>
      </div>
    </div>
  );
}
