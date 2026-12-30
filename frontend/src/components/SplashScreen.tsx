import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./SplashScreen.css";
import {
  AtomDoodle,
  BackpackDoodle,
  BulbDoodle,
  CalculatorDoodle,
  CompassDoodle,
  EnvelopeDoodle,
  FlaskDoodle,
  GlobeDoodle,
  GraduationCapDoodle,
  MathSymbolDoodle,
  NotebookDoodle,
  OpenBookDoodle,
  PaperDoodle,
  PaperPlaneDoodle,
  PenDoodle,
  PencilDoodle,
  RulerDoodle,
  SetSquareDoodle,
  SketchDoodle,
  StackedBooksDoodle,
} from "./SplashDoodles";

interface SplashScreenProps {
  /**
   * Affiche le splash à chaque montage, même si l'utilisateur l'a déjà vu.
   * Sans cette option, l'affichage est mémorisé dans localStorage.
   */
  forceShow?: boolean;
  /** Clé localStorage utilisée quand forceShow = false. */
  storageKey?: string;
  /** Durée de l'apparition du logo (ms). */
  enterDuration?: number;
  /** Durée de maintien du logo (ms). */
  holdDuration?: number;
  /** Durée du fondu de sortie (ms). */
  exitDuration?: number;
  /** Appelé quand le splash a terminé son animation de sortie (ou n'est pas affiché). */
  onDone?: () => void;
}

/** Durées par défaut : ~4,8 s, dont un fondu de sortie lent et progressif (1,8 s). */
const DEFAULT_ENTER_DURATION = 900;
const DEFAULT_HOLD_DURATION = 2100;
const DEFAULT_EXIT_DURATION = 1800;

/** Lecture défensive : localStorage peut être indisponible (navigation privée, quotas…). */
function hasSeenSplash(storageKey: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(storageKey) === "true";
  } catch {
    return false;
  }
}

const SPLASH_THEME_COLOR = "#0f3d1e";
const DEFAULT_THEME_LIGHT = "#ffffff";
const DEFAULT_THEME_DARK = "#0a0a0a";

/**
 * Remplace les balises theme-color plutôt que de muter leur attribut content :
 * Safari iOS ne réapplique pas toujours la couleur du chrome sur une mutation.
 * L'accès à offsetHeight force un recalcul des barres haute et basse.
 */
function setMetaThemeColors(colorFor: (meta: HTMLMetaElement) => string): void {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const replacement = meta.cloneNode(false) as HTMLMetaElement;
    replacement.setAttribute("content", colorFor(meta));
    meta.replaceWith(replacement);
  });
  void document.documentElement.offsetHeight;
}

/**
 * Teinte la barre d'état iOS / la barre d'outils Android en vert pendant le
 * splash : c'est ce qui supprime les bandes blanches au-dessus et en dessous
 * sur iPhone. Neutralise aussi tout fond blanc derrière le splash.
 */
export function activateSplashTheme(): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.add("splash-active");
  setMetaThemeColors(() => SPLASH_THEME_COLOR);
}

/** Restaure les couleurs de barre du site en synchronisant la transition avec le fondu du splash. */
export function restoreDefaultTheme(exitDuration = DEFAULT_EXIT_DURATION): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--sp-exit-duration", `${exitDuration}ms`);
  root.classList.remove("splash-active");
  setMetaThemeColors((meta) => (meta.media.includes("dark") ? DEFAULT_THEME_DARK : DEFAULT_THEME_LIGHT));
}

type Placement = {
  key: string;
  layer: "far" | "mid" | "near";
  x: string;
  y: string;
  w: number;
  r?: number;
  s?: number;
  o?: number;
  /** Délai d'apparition (s) pendant l'introduction. */
  d: number;
  motion: string;
  /** Décalage de phase du flottement continu (s). */
  fd?: number;
  mx?: string;
  my?: string;
  ms?: number;
  mr?: number;
  hideOnMobile?: boolean;
  art: React.ReactNode;
};

/**
 * Composition organique en 3 plans autour d'une zone centrale dégagée.
 * Aucun objet ne recouvre le logo : les coordonnées sont réparties en couronne.
 */
const PLACEMENTS: ReadonlyArray<Placement> = [
  // ── Premier plan : illustrations plus grandes, lumineuses, aux angles ──
  {
    key: "bag-near-tl",
    layer: "near",
    x: "10%",
    y: "19%",
    w: 120,
    r: -8,
    d: 0.08,
    motion: "sp-float--bob",
    fd: -1.2,
    mx: "16%",
    my: "13%",
    ms: 0.7,
    art: <BackpackDoodle className="sp-doodle" />,
  },
  {
    key: "bag-near-br",
    layer: "near",
    x: "89%",
    y: "82%",
    w: 118,
    r: 8,
    d: 0.24,
    motion: "sp-float--bob-slow",
    fd: -3.4,
    mx: "85%",
    my: "88%",
    ms: 0.7,
    art: <BackpackDoodle className="sp-doodle" />,
  },
  {
    key: "cap-near-top",
    layer: "near",
    x: "32%",
    y: "11%",
    w: 134,
    r: -5,
    d: 0.18,
    motion: "sp-float--tilt-slow",
    fd: -2.1,
    mx: "50%",
    my: "8%",
    ms: 0.62,
    art: <GraduationCapDoodle className="sp-doodle" />,
  },
  {
    key: "calc-near-tr",
    layer: "near",
    x: "90%",
    y: "17%",
    w: 94,
    r: 7,
    d: 0.3,
    motion: "sp-float--bob-slow",
    fd: -4.2,
    hideOnMobile: true,
    art: <CalculatorDoodle className="sp-doodle" />,
  },
  {
    key: "openbook-near-bl",
    layer: "near",
    x: "50%",
    y: "89%",
    w: 138,
    r: -3,
    d: 0.22,
    motion: "sp-float--book",
    fd: -1.8,
    mx: "50%",
    my: "92%",
    ms: 0.68,
    art: <OpenBookDoodle className="sp-doodle" />,
  },
  {
    key: "globe-near-right",
    layer: "near",
    x: "92%",
    y: "48%",
    r: 0,
    w: 122,
    d: 0.12,
    motion: "sp-float--tilt-slow",
    fd: -3.1,
    mx: "85%",
    my: "16%",
    ms: 0.6,
    art: <GlobeDoodle className="sp-doodle" />,
  },
  {
    key: "books-near-bl",
    layer: "near",
    x: "11%",
    y: "81%",
    w: 132,
    r: 6,
    d: 0.36,
    motion: "sp-float--book",
    fd: -4.8,
    mx: "14%",
    my: "68%",
    ms: 0.66,
    art: <StackedBooksDoodle className="sp-doodle" />,
  },
  {
    key: "bulb-near-top",
    layer: "near",
    x: "67%",
    y: "10%",
    w: 72,
    r: 5,
    d: 0.28,
    motion: "sp-float--bulb",
    fd: -1.5,
    hideOnMobile: true,
    art: <BulbDoodle className="sp-doodle" />,
  },

  // ── Plan intermédiaire : objets moyens, animations variées ──
  {
    key: "notebook-mid-left",
    layer: "mid",
    x: "8%",
    y: "46%",
    w: 86,
    r: 6,
    o: 0.88,
    d: 0.14,
    motion: "sp-float--bob",
    fd: -2.8,
    mx: "12%",
    my: "42%",
    ms: 0.55,
    art: <NotebookDoodle className="sp-doodle" />,
  },
  {
    key: "ruler-mid-tl",
    layer: "mid",
    x: "23%",
    y: "28%",
    w: 122,
    r: -20,
    o: 0.86,
    d: 0.2,
    motion: "sp-float--slide",
    fd: -3.6,
    hideOnMobile: true,
    art: <RulerDoodle className="sp-doodle" />,
  },
  {
    key: "square-mid-br",
    layer: "mid",
    x: "83%",
    y: "74%",
    w: 94,
    r: 11,
    o: 0.85,
    d: 0.45,
    motion: "sp-float--slide",
    fd: -5.1,
    mx: "88%",
    my: "76%",
    ms: 0.52,
    art: <SetSquareDoodle className="sp-doodle" />,
  },
  {
    key: "pencil-mid-bl",
    layer: "mid",
    x: "22%",
    y: "90%",
    w: 66,
    r: 24,
    o: 0.9,
    d: 0.32,
    motion: "sp-float--tilt",
    fd: -1.4,
    hideOnMobile: true,
    art: <PencilDoodle className="sp-doodle" />,
  },
  {
    key: "pencil-mid-tr",
    layer: "mid",
    x: "78%",
    y: "27%",
    w: 66,
    r: -22,
    o: 0.9,
    d: 0.24,
    motion: "sp-float--tilt",
    fd: -4.4,
    mx: "88%",
    my: "42%",
    ms: 0.55,
    art: <PencilDoodle className="sp-doodle" />,
  },
  {
    key: "globe-mid-tl",
    layer: "mid",
    x: "3%",
    y: "6%",
    r: 0,
    w: 72,
    o: 0.68,
    d: 0.4,
    motion: "sp-float--tilt-slow",
    fd: -6.2,
    hideOnMobile: true,
    art: <GlobeDoodle outline className="sp-doodle" />,
  },
  {
    key: "calc-mid-left",
    layer: "mid",
    x: "6%",
    y: "64%",
    w: 82,
    r: -10,
    o: 0.82,
    d: 0.5,
    motion: "sp-float--bob-slow",
    fd: -2.2,
    mx: "15%",
    my: "85%",
    ms: 0.62,
    art: <CalculatorDoodle className="sp-doodle" />,
  },
  {
    key: "paper-mid-right",
    layer: "mid",
    x: "86%",
    y: "36%",
    w: 80,
    r: 9,
    o: 0.84,
    d: 0.46,
    motion: "sp-float--bob",
    fd: -5.7,
    hideOnMobile: true,
    art: <PaperDoodle className="sp-doodle" />,
  },
  {
    key: "cap-mid-bottom",
    layer: "mid",
    x: "73%",
    y: "89%",
    w: 106,
    r: 7,
    o: 0.82,
    d: 0.38,
    motion: "sp-float--tilt-slow",
    fd: -3.9,
    hideOnMobile: true,
    art: <GraduationCapDoodle outline className="sp-doodle" />,
  },
  {
    key: "compass-mid-top",
    layer: "mid",
    x: "52%",
    y: "9%",
    w: 80,
    r: 3,
    o: 0.84,
    d: 0.34,
    motion: "sp-float--bob",
    fd: -0.9,
    hideOnMobile: true,
    art: <CompassDoodle className="sp-doodle" />,
  },
  {
    key: "books-mid-right",
    layer: "mid",
    x: "96%",
    y: "65%",
    w: 90,
    r: -8,
    o: 0.78,
    d: 0.55,
    motion: "sp-float--book",
    fd: -2.6,
    hideOnMobile: true,
    art: <StackedBooksDoodle outline className="sp-doodle" />,
  },
  {
    key: "bulb-mid-left",
    layer: "mid",
    x: "20%",
    y: "63%",
    w: 66,
    r: -8,
    o: 0.86,
    d: 0.42,
    motion: "sp-float--bulb",
    fd: -3.3,
    mx: "85%",
    my: "66%",
    ms: 0.55,
    art: <BulbDoodle className="sp-doodle" />,
  },
  {
    key: "pen-mid-bottom",
    layer: "mid",
    x: "61%",
    y: "94%",
    w: 72,
    r: 64,
    o: 0.84,
    d: 0.48,
    motion: "sp-float--tilt",
    fd: -4.9,
    hideOnMobile: true,
    art: <PenDoodle className="sp-doodle" />,
  },
  {
    key: "envelope-mid-top",
    layer: "mid",
    x: "63%",
    y: "24%",
    w: 94,
    r: -10,
    o: 0.85,
    d: 0.36,
    motion: "sp-float--drift",
    fd: -7.4,
    hideOnMobile: true,
    art: <EnvelopeDoodle className="sp-doodle" />,
  },
  {
    key: "openbook-mid-tl",
    layer: "mid",
    x: "40%",
    y: "25%",
    w: 92,
    r: 10,
    o: 0.8,
    d: 0.52,
    motion: "sp-float--book",
    fd: -1.1,
    hideOnMobile: true,
    art: <OpenBookDoodle outline className="sp-doodle" />,
  },
  {
    key: "square-mid-left",
    layer: "mid",
    x: "4%",
    y: "30%",
    w: 76,
    r: -8,
    o: 0.76,
    d: 0.58,
    motion: "sp-float--slide",
    fd: -6.6,
    hideOnMobile: true,
    art: <SetSquareDoodle outline className="sp-doodle" />,
  },
  {
    key: "ruler-mid-bottom",
    layer: "mid",
    x: "37%",
    y: "96%",
    w: 124,
    r: -10,
    o: 0.82,
    d: 0.44,
    motion: "sp-float--slide",
    fd: -2.4,
    mx: "22%",
    my: "94%",
    ms: 0.5,
    art: <RulerDoodle className="sp-doodle" />,
  },

  // ── Arrière-plan : petits objets translucides et motifs esquissés ──
  {
    key: "bag-far-tr",
    layer: "far",
    x: "98%",
    y: "6%",
    w: 64,
    r: 12,
    s: 0.94,
    o: 0.4,
    d: 0.6,
    motion: "sp-float--drift-rev",
    fd: -9.2,
    hideOnMobile: true,
    art: <BackpackDoodle outline className="sp-doodle" />,
  },
  {
    key: "notebook-far-tl",
    layer: "far",
    x: "3%",
    y: "14%",
    w: 56,
    r: -14,
    o: 0.38,
    d: 0.66,
    motion: "sp-float--drift",
    fd: -12.4,
    hideOnMobile: true,
    art: <NotebookDoodle outline className="sp-doodle" />,
  },
  {
    key: "atom-right",
    layer: "far",
    x: "76%",
    y: "58%",
    w: 60,
    o: 0.54,
    d: 0.7,
    motion: "sp-float--twinkle",
    fd: -1.8,
    mx: "70%",
    my: "28%",
    ms: 0.6,
    art: <AtomDoodle className="sp-doodle" />,
  },
  {
    key: "flask-left",
    layer: "far",
    x: "5%",
    y: "93%",
    w: 54,
    o: 0.5,
    d: 0.72,
    motion: "sp-float--bob",
    fd: -5.5,
    hideOnMobile: true,
    art: <FlaskDoodle className="sp-doodle" />,
  },
  {
    key: "pi-top",
    layer: "far",
    x: "42%",
    y: "6%",
    w: 48,
    o: 0.6,
    d: 0.62,
    motion: "sp-float--twinkle",
    fd: -2.9,
    mx: "30%",
    my: "78%",
    ms: 0.6,
    art: <MathSymbolDoodle symbol="pi" className="sp-doodle" />,
  },
  {
    key: "sqrt-bottom",
    layer: "far",
    x: "58%",
    y: "76%",
    w: 50,
    o: 0.6,
    d: 0.76,
    motion: "sp-float--twinkle",
    fd: -4.1,
    hideOnMobile: true,
    art: <MathSymbolDoodle symbol="sqrt" className="sp-doodle" />,
  },
  {
    key: "star-tl",
    layer: "far",
    x: "30%",
    y: "38%",
    w: 32,
    o: 0.58,
    d: 0.64,
    motion: "sp-float--twinkle",
    fd: -0.7,
    mx: "34%",
    my: "26%",
    ms: 0.75,
    art: <SketchDoodle kind="star" className="sp-doodle" />,
  },
  {
    key: "star-br",
    layer: "far",
    x: "72%",
    y: "66%",
    w: 30,
    o: 0.52,
    d: 0.68,
    motion: "sp-float--twinkle",
    fd: -3.6,
    hideOnMobile: true,
    art: <SketchDoodle kind="star" className="sp-doodle" />,
  },
  {
    key: "squiggle-right",
    layer: "far",
    x: "93%",
    y: "56%",
    w: 52,
    o: 0.45,
    d: 0.74,
    motion: "sp-float--drift-rev",
    fd: -14.1,
    hideOnMobile: true,
    art: <SketchDoodle kind="squiggle" className="sp-doodle" />,
  },
  {
    key: "squiggle-left",
    layer: "far",
    x: "13%",
    y: "56%",
    w: 50,
    o: 0.42,
    d: 0.78,
    motion: "sp-float--drift",
    fd: -16.3,
    mx: "10%",
    my: "28%",
    ms: 0.6,
    art: <SketchDoodle kind="squiggle" className="sp-doodle" />,
  },
  {
    key: "spark-top",
    layer: "far",
    x: "75%",
    y: "6%",
    w: 28,
    o: 0.5,
    d: 0.82,
    motion: "sp-float--twinkle",
    fd: -2.2,
    hideOnMobile: true,
    art: <SketchDoodle kind="spark" className="sp-doodle" />,
  },
  {
    key: "plane-far-br",
    layer: "far",
    x: "97%",
    y: "95%",
    w: 60,
    r: -18,
    o: 0.4,
    d: 0.84,
    motion: "sp-float--drift-rev",
    fd: -11.7,
    hideOnMobile: true,
    art: <PaperPlaneDoodle className="sp-doodle" />,
  },
];

/**
 * Splash Screen — Animated Educational Doodle System.
 * - Fond vert profond #0F3D1E / #13522E inchangé, logo Classora citron centré intact
 * - Illustrations scolaires dessinées à la main, palette 100 % verte, 3 plans de profondeur
 * - Introduction ~4,8 s (apparition progressive des objets puis du logo, fondu de sortie lent 1,8 s) + flottement continu
 * - Surcouche non bloquante pour le rendu immédiat de la page
 */
export function SplashScreen({
  forceShow = false,
  storageKey = "classora-splash-seen",
  enterDuration = DEFAULT_ENTER_DURATION,
  holdDuration = DEFAULT_HOLD_DURATION,
  exitDuration = DEFAULT_EXIT_DURATION,
  onDone,
}: SplashScreenProps) {
  // Initialisation paresseuse : si le splash a déjà été vu, il n'est jamais
  // rendu, même une frame (l'ancien useEffect laissait apparaître un flash).
  const [visible, setVisible] = useState(() => forceShow || !hasSeenSplash(storageKey));
  const [phase, setPhase] = useState<"enter" | "hold" | "exit">("enter");

  // Ref pour ne jamais redémarrer les minuteurs si le parent repasse une
  // nouvelle fonction à chaque rendu.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const totalDuration = enterDuration + holdDuration + exitDuration;

  // Avant la première peinture : barre d'état / barre d'outils en vert et
  // aucun fond blanc visible derrière le splash, iPhone comme Android.
  useLayoutEffect(() => {
    if (!visible) return;
    activateSplashTheme();
    return () => restoreDefaultTheme(exitDuration);
  }, [visible, exitDuration]);

  // Dès le début du fondu du splash, on rétablit les couleurs du site : les
  // bandes haute/basse iOS disparaissent en même temps que lui, pas après.
  useEffect(() => {
    if (visible && phase === "exit") {
      restoreDefaultTheme(exitDuration);
    }
  }, [visible, phase, exitDuration]);

  useEffect(() => {
    if (!visible) return;

    // Le splash est fixe : on bloque le défilement derrière pour éviter
    // d'atterrir au milieu de la page (souvent le footer) à la fin.
    // On compense la largeur de la barre de défilement retirée, sinon le
    // contenu se décale de ~15 px à l'instant où le splash disparaît.
    const bodyOverflow = document.body.style.overflow;
    const bodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    // Neutralise une éventuelle position de scroll restaurée par le navigateur
    // avant l'affichage du contenu.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });

    const timers = [
      window.setTimeout(() => setPhase("hold"), enterDuration),
      window.setTimeout(() => setPhase("exit"), enterDuration + holdDuration),
      window.setTimeout(() => {
        if (!forceShow) {
          try {
            window.localStorage.setItem(storageKey, "true");
          } catch {
            // Stockage indisponible : le splash se réaffichera, sans casser la page.
          }
        }
        setVisible(false);
      }, totalDuration),
    ];

    return () => {
      timers.forEach(window.clearTimeout);
      document.body.style.overflow = bodyOverflow;
      document.body.style.paddingRight = bodyPaddingRight;
    };
  }, [visible, forceShow, storageKey, enterDuration, holdDuration, totalDuration]);

  // Signale la fin du splash au parent : après l'animation de sortie, ou
  // immédiatement s'il n'est pas affiché (déjà vu sans forceShow).
  useEffect(() => {
    if (!visible) onDoneRef.current?.();
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      id="splash-screen"
      role="status"
      aria-live="polite"
      aria-label="Chargement de Classora"
      data-phase={phase}
      style={
        {
          opacity: phase === "exit" ? 0 : 1,
          transform: phase === "exit" ? "scale(1.015)" : "scale(1)",
          // Fondu progressif : ease-in-out = lent au démarrage, au milieu et à la fin.
          transition: `opacity ${exitDuration}ms cubic-bezier(0.65, 0, 0.35, 1), transform ${exitDuration}ms cubic-bezier(0.65, 0, 0.35, 1)`,
          "--sp-exit-duration": `${exitDuration}ms`,
        } as React.CSSProperties
      }
    >
      <span className="sr-only">Chargement de Classora…</span>

      {/* Arrière-plan : profondeur vert profond + micro-trame discrète */}
      <div className="sp-backdrop" aria-hidden="true">
        <span className="sp-aura sp-aura--a" />
        <span className="sp-aura sp-aura--b" />
        <span className="sp-texture" />
      </div>

      {/* Univers scolaire illustré : 3 plans autour du centre dégagé */}
      {PLACEMENTS.map((item) => (
        <div
          key={item.key}
          className={`sp-item sp-item--${item.layer}${item.hideOnMobile ? " sp-item--hide-sm" : ""}`}
          style={
            {
              "--x": item.x,
              "--y": item.y,
              "--w": `${item.w}px`,
              "--r": `${item.r ?? 0}deg`,
              "--s": item.s ?? 1,
              "--o": item.o ?? 0.92,
              "--d": `${item.d}s`,
              "--fd": `${item.fd ?? 0}s`,
              "--mx": item.mx,
              "--my": item.my,
              "--ms": item.ms,
              "--mr": item.mr !== undefined ? `${item.mr}deg` : undefined,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <div className="sp-item-in">
            <div className={`sp-float ${item.motion}`}>{item.art}</div>
          </div>
        </div>
      ))}

      {/* Logo : centre exact, taille et couleur d'origine, léger halo + balayage */}
      <div className="sp-logo-stage">
        <span className="sp-logo-halo" aria-hidden="true" />
        <div className="sp-logo-wrap" aria-hidden="true">
          <img
            src="/images/logo-lime.webp"
            alt=""
            width={480}
            height={103}
            fetchPriority="high"
            decoding="async"
            className="sp-logo-img"
          />
          <span className="sp-logo-sheen" />
        </div>
      </div>
    </div>
  );
}
