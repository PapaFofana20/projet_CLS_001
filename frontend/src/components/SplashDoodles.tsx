import { useId } from "react";

/**
 * Illustrations scolaires dessinées à la main pour le splash Classora.
 * Palette 100 % verte adaptée au fond vert profond : aucune couleur blanche ni étrangère.
 * Contours expressifs, coinçons arrondis, légères irrégularités et détails graphiques.
 */
const INK = "#0A3219";
const FOREST = "#1B7440";
const GREEN = "#26A34F";
const EMERALD = "#3EC971";
const LIGHT = "#8BE8AA";
const LIME = "#C6F068";
const PAPER = "#D2F3A0";

type DoodleProps = { outline?: boolean; className?: string };

const strokeMain = (outline: boolean) => (outline ? LIGHT : INK);
const strokeWidth = (outline: boolean) => (outline ? 2.4 : 2.9);

/** Cartable scolaire : anse, bretelles, poche avant, bande citron et coutures. */
export function BackpackDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  const w = strokeWidth(outline);
  const body = outline ? "none" : FOREST;
  const pocket = outline ? "none" : EMERALD;
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Bretelles & anse */}
      <path d="M36 44 C20 52 16 88 23 110" stroke={s} strokeWidth={w} />
      <path d="M84 44 C100 52 104 88 97 110" stroke={s} strokeWidth={w} />
      <path d="M47 28 C47 11 73 11 73 28" stroke={s} strokeWidth={w + 1.2} />
      <path d="M52 27 C52 17 68 17 68 27" stroke={outline ? LIME : LIGHT} strokeWidth="2" />
      {/* Corps légèrement irrégulier */}
      <path
        d="M27 46 C28 31 43 24 60 24 C78 24 93 31 94 46 L98 111 C99 126 85 132 60 132 C35 132 21 126 22 111 Z"
        fill={body}
        stroke={s}
        strokeWidth={w + 0.4}
      />
      <path d="M28 48 C40 39 80 39 92 48" stroke={outline ? LIME : LIGHT} strokeWidth="2.2" />
      <path d="M30 52 C38 46 82 46 90 52" stroke={s} strokeWidth="1.7" strokeDasharray="3 5" />
      {/* Fermeture & tirette */}
      <rect x="54" y="50" width="12" height="10" rx="3" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2" />
      <path d="M60 60 L60 69" stroke={outline ? LIME : LIME} strokeWidth="2.4" />
      {/* Poche avant arrondie */}
      <path
        d="M36 82 C37 74 83 74 84 82 L85 111 C85 121 35 121 35 111 Z"
        fill={pocket}
        stroke={s}
        strokeWidth={w}
      />
      <path d="M40 94 Q60 90 80 94 L80 102 Q60 98 40 102 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.8" />
      <path d="M40 109 Q60 106 80 109" stroke={outline ? LIME : INK} strokeWidth="1.7" strokeDasharray="4 5" />
      {/* Poches latérales & reflets */}
      <path d="M24 78 C18 82 18 100 25 104" stroke={s} strokeWidth="2.1" />
      <path d="M96 78 C102 82 102 100 95 104" stroke={s} strokeWidth="2.1" />
      <path d="M36 58 C34 66 34 72 35 76" stroke={outline ? LIGHT : LIGHT} strokeWidth="2" opacity="0.8" />
    </svg>
  );
}

/** Cahier spiralé : spirales, lignes manuscrites et bande citron. */
export function NotebookDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  const w = strokeWidth(outline);
  return (
    <svg viewBox="0 0 110 130" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M21 17 L87 13 Q92 13 92 19 L94 111 Q94 117 88 118 L22 120 Q16 120 16 114 Z"
        fill={outline ? "none" : PAPER}
        stroke={s}
        strokeWidth={w}
      />
      <path d="M25 17 L25 118" stroke={s} strokeWidth="1.8" />
      {/* Spirales métalliques */}
      {[26, 42, 58, 74, 90, 106].map((y) => (
        <path key={y} d={`M9 ${y} C16 ${y - 6} 24 ${y - 3} 19 ${y + 4} C15 ${y + 8} 11 ${y + 5} 13 ${y + 1}`} stroke={outline ? LIME : LIME} strokeWidth="2.6" />
      ))}
      {/* Lignes dessinées à la main */}
      <path d="M34 36 Q58 33 82 35 M34 50 Q56 48 81 49 M34 64 Q60 62 80 63 M34 78 Q55 76 83 77" stroke={outline ? LIGHT : GREEN} strokeWidth="2" />
      <path d="M34 92 Q50 90 66 91" stroke={outline ? LIGHT : GREEN} strokeWidth="2" />
      {/* Bande inférieure citron */}
      <path d="M21 104 L92 102 L93 114 L21 116 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2" />
      <path d="M72 26 L84 26 L84 34" stroke={outline ? LIME : EMERALD} strokeWidth="2.2" />
    </svg>
  );
}

/** Livres empilés : trois tomes avec tranches courbes et languettes citron. */
export function StackedBooksDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  const w = strokeWidth(outline);
  return (
    <svg viewBox="0 0 140 112" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Tome du bas */}
      <path d="M18 74 Q70 68 118 74 L120 94 Q70 102 20 95 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth={w} />
      <path d="M24 84 Q70 80 115 85 M24 90 Q70 86 115 91" stroke={outline ? LIGHT : LIGHT} strokeWidth="1.7" />
      <path d="M20 95 Q70 102 120 94 L118 99 Q70 107 20 100 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.8" />
      {/* Tome du milieu */}
      <path d="M24 48 Q72 42 114 49 L116 70 Q72 76 24 70 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth={w} />
      <path d="M28 58 Q72 54 111 60 M28 64 Q72 60 111 66" stroke={outline ? LIGHT : PAPER} strokeWidth="1.7" />
      <path d="M24 70 Q72 76 116 70 L114 75 Q72 81 26 75 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.8" />
      {/* Tome du haut */}
      <path d="M20 22 Q68 16 112 23 L114 44 Q68 50 20 44 Z" fill={outline ? "none" : GREEN} stroke={s} strokeWidth={w} />
      <path d="M32 27 L74 25 L74 36 L32 38 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.8" />
      <path d="M24 44 Q68 50 114 44 L112 49 Q68 55 22 49 Z" fill={outline ? "none" : PAPER} stroke={s} strokeWidth="1.7" />
      <path d="M100 28 Q105 34 100 40" stroke={outline ? LIME : LIGHT} strokeWidth="2" />
    </svg>
  );
}

/** Livre ouvert : pages courbées, lignes de texte et marque-page. */
export function OpenBookDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  const w = strokeWidth(outline);
  return (
    <svg viewBox="0 0 140 108" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M70 32 C48 20 24 20 10 28 L14 86 C32 78 54 78 70 90 Z" fill={outline ? "none" : PAPER} stroke={s} strokeWidth={w} />
      <path d="M70 32 C92 20 116 20 130 28 L126 86 C108 78 86 78 70 90 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth={w} />
      <path d="M70 32 L70 90" stroke={s} strokeWidth="2.2" />
      <path d="M22 40 Q42 34 62 42 M22 51 Q42 46 62 53 M22 62 Q42 57 62 64 M22 73 Q42 69 60 75" stroke={outline ? LIGHT : GREEN} strokeWidth="1.9" />
      <path d="M78 42 Q98 34 118 40 M78 53 Q98 46 118 51 M78 64 Q98 57 118 62 M80 75 Q98 69 116 73" stroke={outline ? LIGHT : FOREST} strokeWidth="1.9" />
      <path d="M14 86 C32 78 54 78 70 90 C86 78 108 78 126 86 L122 92 C104 86 86 86 70 96 C54 86 36 86 18 92 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="2" />
      <path d="M96 24 L104 24 L104 56 L100 51 L96 56 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="1.8" />
    </svg>
  );
}

/** Crayon : gomme, virole, corps strié et pointe taillée. */
export function PencilDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 42 134" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 22 Q11 14 21 14 Q31 14 31 22 L31 36 L11 36 Z" fill={outline ? "none" : LIGHT} stroke={s} strokeWidth="2.6" />
      <path d="M11 36 L31 36 L31 44 L11 44 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.4" />
      <path d="M11 44 L31 44 L31 106 L11 106 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="2.8" />
      <path d="M11 44 L21 44 L21 106 L11 106 Z" fill={outline ? "none" : GREEN} opacity="0.65" />
      <path d="M16 48 L16 102" stroke={outline ? LIME : LIME} strokeWidth="1.9" />
      <path d="M11 106 L31 106 L21 128 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.6" />
      <path d="M18 119 L24 119 L21 128 Z" fill={outline ? "none" : INK} stroke={s} strokeWidth="1.4" />
      <path d="M26 52 L26 98" stroke={outline ? LIGHT : LIGHT} strokeWidth="1.5" opacity="0.8" />
    </svg>
  );
}

/** Stylo feutre : capuchon, clip et pointe. */
export function PenDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 42 134" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 12 Q21 8 29 12 L29 52 L13 52 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="2.6" />
      <path d="M28 16 Q35 17 34 24 L34 42" stroke={outline ? LIME : LIME} strokeWidth="2.6" />
      <path d="M13 52 L29 52 L29 110 Q21 116 13 110 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="2.6" />
      <path d="M13 66 L29 66 M13 72 L29 72" stroke={outline ? LIME : LIME} strokeWidth="2" />
      <path d="M17 110 L25 110 L21 128 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.4" />
      <path d="M18 82 L18 102" stroke={outline ? LIGHT : PAPER} strokeWidth="1.7" />
    </svg>
  );
}

/** Double décimètre : graduations irrégulières et trou de suspension. */
export function RulerDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 156 42" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 8 Q78 5 148 8 Q153 8 153 14 L153 29 Q153 35 148 35 Q78 38 8 35 Q3 35 3 29 L3 14 Q3 8 8 8 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.7" />
      {Array.from({ length: 13 }, (_, i) => {
        const x = 16 + i * 10;
        const h = i % 2 === 0 ? 13 : 8;
        return <path key={x} d={`M${x} 10 L${x - 0.5} ${10 + h}`} stroke={outline ? LIGHT : INK} strokeWidth="1.9" />;
      })}
      <circle cx="11" cy="21" r="3" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="1.6" />
      <path d="M22 29 Q78 31 138 28" stroke={outline ? LIME : EMERALD} strokeWidth="1.6" opacity="0.8" />
    </svg>
  );
}

/** Équerre : triangle ajouré avec graduations. */
export function SetSquareDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 124 124" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M14 110 L14 14 Q14 11 17 11 L112 106 Q115 109 112 110 Z M30 88 L30 42 L76 88 Z"
        fill={outline ? "none" : EMERALD}
        fillRule="evenodd"
        stroke={s}
        strokeWidth="2.8"
      />
      {[30, 44, 58, 72, 86, 100].map((y) => (
        <path key={y} d={`M16 ${y} L${y % 28 === 0 ? 26 : 22} ${y}`} stroke={outline ? LIME : INK} strokeWidth="1.8" />
      ))}
      {[34, 48, 62, 76, 90].map((x) => (
        <path key={x} d={`M${x} 108 L${x} ${x % 28 === 0 ? 98 : 102}`} stroke={outline ? LIME : INK} strokeWidth="1.8" />
      ))}
      <path d="M24 100 L92 100" stroke={outline ? LIME : LIME} strokeWidth="2.4" />
    </svg>
  );
}

/** Compas : charnière citron, deux branches et arc de tracé. */
export function CompassDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 100 136" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M50 24 L24 118" stroke={s} strokeWidth="5" />
      <path d="M50 24 L76 118" stroke={s} strokeWidth="5" />
      <path d="M50 28 L28 112" stroke={outline ? LIGHT : EMERALD} strokeWidth="2.4" />
      <path d="M50 28 L72 112" stroke={outline ? LIGHT : GREEN} strokeWidth="2.4" />
      <path d="M22 118 L26 108 L31 118 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2" />
      <path d="M70 118 L76 118 L73 128 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2" />
      <circle cx="50" cy="22" r="10" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.8" />
      <circle cx="50" cy="22" r="3.5" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="1.6" />
      <path d="M50 8 L50 12" stroke={s} strokeWidth="2.4" />
      <path d="M30 94 Q50 104 70 94" stroke={outline ? LIME : LIGHT} strokeWidth="1.8" strokeDasharray="3 5" />
    </svg>
  );
}

/** Calculatrice : écran citron et clavier arrondi. */
export function CalculatorDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  const w = strokeWidth(outline);
  return (
    <svg viewBox="0 0 100 132" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect x="12" y="8" width="76" height="116" rx="13" fill={outline ? "none" : FOREST} stroke={s} strokeWidth={w + 0.3} />
      <rect x="21" y="19" width="58" height="24" rx="5" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.2" />
      <path d="M27 31 L40 31 M48 31 L53 31 M58 31 L70 31" stroke={outline ? LIGHT : FOREST} strokeWidth="2.2" />
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={22 + col * 20}
            y={53 + row * 15}
            width="15"
            height="11"
            rx="3"
            fill={outline ? "none" : row === 3 && col === 2 ? LIME : EMERALD}
            stroke={s}
            strokeWidth="1.7"
          />
        ))
      )}
      <path d="M22 47 L78 47" stroke={outline ? LIME : LIGHT} strokeWidth="1.5" opacity="0.7" />
    </svg>
  );
}

/** Globe terrestre : continents qui défilent lentement dans le disque, socle inclus. */
export function GlobeDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `sp-globe-${uid}`;
  const s = strokeMain(outline);
  const continentFill = outline ? "none" : LIME;
  const continents = (
    <g fill={continentFill} stroke={outline ? LIME : INK} strokeWidth="1.5" strokeLinejoin="round">
      <path d="M18 30 C24 22 36 22 40 28 C43 33 37 38 39 44 C41 50 34 58 27 55 C21 53 18 45 20 39 Z" />
      <path d="M45 48 C52 45 60 49 61 57 C62 64 56 72 51 71 C46 70 44 61 45 55 Z" />
      <path d="M72 24 C82 20 94 25 96 32 C97 38 90 42 85 40 C80 38 77 44 72 41 C68 38 69 28 72 24 Z" />
      <path d="M88 54 C94 51 100 56 98 63 C96 68 90 69 87 64 Z" />
    </g>
  );
  return (
    <svg viewBox="0 0 130 148" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id={clipId}>
          <circle cx="65" cy="62" r="46" />
        </clipPath>
      </defs>
      {/* Socle et axe */}
      <path d="M65 108 L65 128" stroke={s} strokeWidth="4" />
      <path d="M40 134 Q65 124 90 134 L92 139 L38 139 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="2.8" />
      <path d="M46 132 Q65 126 84 132" stroke={outline ? LIME : LIME} strokeWidth="2" />
      {/* Sphère */}
      <circle cx="65" cy="62" r="46" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="3" />
      <g clipPath={`url(#${clipId})`}>
        <g className="sp-globe-roll">
          {continents}
          <g transform="translate(116 0)">{continents}</g>
        </g>
        <path d="M42 18 Q52 62 42 106 M88 18 Q78 62 88 106" stroke={outline ? LIGHT : LIGHT} strokeWidth="1.7" opacity="0.7" />
        <path d="M20 48 Q65 40 110 48 M19 78 Q65 70 111 78" stroke={outline ? LIGHT : LIGHT} strokeWidth="1.5" opacity="0.55" />
      </g>
      <circle cx="65" cy="62" r="46" stroke={s} strokeWidth="3" />
      <path d="M30 38 Q42 24 58 20" stroke={outline ? LIME : LIGHT} strokeWidth="2.4" opacity="0.85" />
      <path d="M19 62 L11 62 M111 62 L119 62" stroke={s} strokeWidth="2.6" />
    </svg>
  );
}

/** Ampoule d'idée : verre citron, filament et rayons lumineux. */
export function BulbDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 92 132" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M46 14 C29 14 17 27 17 44 C17 58 29 66 32 80 L60 80 C63 66 75 58 75 44 C75 27 63 14 46 14 Z"
        fill={outline ? "none" : LIME}
        stroke={s}
        strokeWidth="2.9"
      />
      <path d="M37 70 L37 60 L42 54 L46 62 L50 54 L55 60 L55 70" stroke={outline ? LIME : FOREST} strokeWidth="2.3" />
      <path d="M34 83 L58 83 L58 89 L34 89 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="2.4" />
      <path d="M35 95 L57 95 L55 104 L37 104 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="2.4" />
      <path d="M38 110 L54 110 Q51 118 46 119 Q41 118 38 110 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.2" />
      <path d="M46 4 L46 9 M14 24 L9 20 M78 24 L83 20 M10 48 L4 48 M82 48 L88 48" stroke={outline ? LIME : LIGHT} strokeWidth="2.4" />
      <path d="M28 34 Q32 25 42 22" stroke={outline ? LIGHT : PAPER} strokeWidth="2.2" />
    </svg>
  );
}

/** Toque de diplômé : mortier, ruban et gland. */
export function GraduationCapDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 146 104" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M33 56 L33 78 Q73 98 113 78 L113 56 L73 76 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="2.8" />
      <path d="M36 72 Q73 90 110 72" stroke={outline ? LIME : LIME} strokeWidth="2.2" />
      <path d="M73 12 L138 43 L73 74 L8 43 Z" fill={outline ? "none" : FOREST} stroke={s} strokeWidth="3" />
      <path d="M73 22 L120 43 L73 64 L26 43 Z" fill="none" stroke={outline ? LIME : LIGHT} strokeWidth="1.7" opacity="0.7" />
      <circle cx="73" cy="43" r="4" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.8" />
      <path d="M73 43 L128 46 L128 78" stroke={outline ? LIME : LIME} strokeWidth="2.4" />
      <path d="M122 76 L134 76 L132 92 Q128 96 124 92 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2" />
      <path d="M125 80 L125 90 M129 80 L129 90" stroke={outline ? LIGHT : FOREST} strokeWidth="1.3" />
    </svg>
  );
}

/** Feuille de papier : coin plié, lignes et petite étoile. */
export function PaperDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 100 124" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 12 L68 10 L86 28 L84 112 Q60 116 18 113 Z" fill={outline ? "none" : PAPER} stroke={s} strokeWidth="2.8" />
      <path d="M68 10 L68 27 L86 28" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.2" />
      <path d="M28 42 Q50 40 74 41 M28 55 Q52 53 74 54 M28 68 Q50 66 72 67 M28 81 Q48 79 62 80" stroke={outline ? LIGHT : GREEN} strokeWidth="2" />
      <path d="M76 94 L79 100 L86 101 L81 105 L82 112 L76 108 L70 112 L71 105 L66 101 L73 100 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="1.6" />
    </svg>
  );
}

/** Avion en papier, présent dans la référence illustrée. */
export function PaperPlaneDoodle({ outline = false, className }: DoodleProps) {
  const s = strokeMain(outline);
  return (
    <svg viewBox="0 0 110 90" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 44 L100 10 L72 78 L52 56 Z" fill={outline ? "none" : LIME} stroke={s} strokeWidth="2.7" />
      <path d="M52 56 L100 10 L46 68 Z" fill={outline ? "none" : EMERALD} stroke={s} strokeWidth="2.2" />
      <path d="M46 68 L50 84 L58 70" fill={outline ? "none" : GREEN} stroke={s} strokeWidth="2.2" />
      <path d="M8 44 L52 56" stroke={outline ? LIGHT : FOREST} strokeWidth="1.8" />
    </svg>
  );
}

/** Atome : orbitales dessinées à la main et noyau citron. */
export function AtomDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" strokeLinecap="round">
      <ellipse cx="50" cy="50" rx="40" ry="15" stroke={LIGHT} strokeWidth="2.2" />
      <ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(60 50 50)" stroke={EMERALD} strokeWidth="2.2" />
      <ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(-60 50 50)" stroke={LIME} strokeWidth="2.2" />
      <circle cx="50" cy="50" r="7" fill={LIME} stroke={INK} strokeWidth="2" />
    </svg>
  );
}

/** Fiole de laboratoire avec bulles. */
export function FlaskDoodle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 84 110" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M33 12 L33 40 L16 84 Q12 96 24 98 L60 98 Q72 96 68 84 L51 40 L51 12" stroke={LIGHT} strokeWidth="2.8" />
      <path d="M29 12 L55 12" stroke={LIME} strokeWidth="3.2" />
      <path d="M24 70 Q42 64 60 70 L66 86 Q68 96 56 96 L28 96 Q16 96 18 86 Z" fill={EMERALD} opacity="0.9" />
      <circle cx="35" cy="82" r="3" fill={LIME} />
      <circle cx="48" cy="76" r="2.4" fill={LIME} />
      <circle cx="45" cy="89" r="2" fill={PAPER} />
      <path d="M26 48 L30 48" stroke={LIME} strokeWidth="2" />
    </svg>
  );
}

/** Symboles mathématiques esquissés (π, √x, +, ×, Σ…). */
export function MathSymbolDoodle({ symbol, className }: { symbol: "pi" | "sqrt" | "sigma" | "plus" | "times" | "percent"; className?: string }) {
  const paths: Record<typeof symbol, React.ReactNode> = {
    pi: (
      <>
        <path d="M22 62 C22 62 26 42 28 30 L76 30" stroke={LIME} strokeWidth="4.2" />
        <path d="M36 58 Q40 34 42 30 M64 58 Q60 34 58 30" stroke={EMERALD} strokeWidth="4" />
        <path d="M18 66 Q48 62 80 66" stroke={LIGHT} strokeWidth="2.4" />
      </>
    ),
    sqrt: (
      <>
        <path d="M12 54 L26 54 L38 78 L56 28 L88 28" stroke={LIME} strokeWidth="4.2" />
        <path d="M62 22 L62 46 M84 48 Q72 38 62 48" stroke={EMERALD} strokeWidth="3.2" />
      </>
    ),
    sigma: (
      <path d="M76 22 L30 22 L58 48 L30 74 L76 74" stroke={LIME} strokeWidth="4.2" />
    ),
    plus: (
      <>
        <path d="M50 20 L50 80 M20 50 L80 50" stroke={LIME} strokeWidth="4.4" />
        <path d="M46 24 L54 24" stroke={LIGHT} strokeWidth="2" />
      </>
    ),
    times: <path d="M24 24 L76 76 M76 24 L24 76" stroke={LIME} strokeWidth="4.4" />,
    percent: (
      <>
        <path d="M24 76 L76 24" stroke={LIME} strokeWidth="4" />
        <circle cx="30" cy="32" r="9" stroke={EMERALD} strokeWidth="3.2" />
        <circle cx="70" cy="68" r="9" stroke={EMERALD} strokeWidth="3.2" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {paths[symbol]}
    </svg>
  );
}

/** Petites étoiles, spirales et traits esquissés inspirés de la référence. */
export function SketchDoodle({ kind, className }: { kind: "star" | "squiggle" | "spark" | "heart" | "arrow"; className?: string }) {
  const content: Record<typeof kind, React.ReactNode> = {
    star: <path d="M50 10 L58 38 L86 38 L63 55 L71 84 L50 66 L29 84 L37 55 L14 38 L42 38 Z" fill={LIME} stroke={INK} strokeWidth="2" strokeLinejoin="round" />,
    squiggle: <path d="M12 60 C24 28 34 28 34 58 C34 80 48 80 50 54 C52 26 66 26 66 58 C66 82 82 78 90 52" stroke={LIME} strokeWidth="3" strokeLinecap="round" />,
    spark: (
      <>
        <path d="M50 14 L50 86 M14 50 L86 50" stroke={LIGHT} strokeWidth="3" strokeLinecap="round" />
        <path d="M26 26 L32 32 M74 26 L68 32 M26 74 L32 68 M74 74 L68 68" stroke={LIME} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
    heart: <path d="M50 82 C22 64 14 48 20 34 C26 20 44 20 50 36 C56 20 74 20 80 34 C86 48 78 64 50 82 Z" fill={EMERALD} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />,
    arrow: (
      <>
        <path d="M14 76 L30 52 L44 64 L66 30 L88 22" stroke={LIME} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M74 22 L88 22 L86 36" stroke={LIME} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none">
      {content[kind]}
    </svg>
  );
}
