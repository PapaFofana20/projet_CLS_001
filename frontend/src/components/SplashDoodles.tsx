import { useId } from "react";

/**
 * Illustrations scolaires du splash Classora — style 2D réaliste.
 * Chaque objet est dessiné comme un vrai objet : dégradés matière (cuir,
 * tissu, papier, verre, métal, bois), ombres portées, reflets et détails
 * fins (coutures, boutons, graduations, filament…). Palette naturelle,
 * harmonisée avec le fond vert forêt du splash.
 * La variante `outline` garde un tracé léger monochrome pour le fond.
 */
const INK = "#17251D";
const LIGHT = "#8BE8AA";
const LIME = "#C6F068";

type DoodleProps = { outline?: boolean; className?: string };

/** Ombre portée douce sous l'objet (ellipse en dégradé radial, sans filtre). */
function GroundShadow({ id, cx, cy, rx, ry }: { id: string; cx: number; cy: number; rx: number; ry: number }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000" stopOpacity="0.38" />
          <stop offset="65%" stopColor="#000" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Cartable : toile bleu nuit, sangles cuir, fermetures métal, coutures */
/* ------------------------------------------------------------------ */
export function BackpackDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-bp-${n}-${uid}`;
  const body = outline ? "none" : `url(#${g("body")})`;
  const pocket = outline ? "none" : `url(#${g("pocket")})`;
  const leather = outline ? "none" : `url(#${g("leather")})`;
  const s = outline ? LIGHT : INK;
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("body")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2E9E63" />
          <stop offset="45%" stopColor="#1B7440" />
          <stop offset="100%" stopColor="#0E4D2A" />
        </linearGradient>
        <linearGradient id={g("pocket")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C6F068" />
          <stop offset="55%" stopColor="#26A34F" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <linearGradient id={g("leather")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B7440" />
          <stop offset="100%" stopColor="#0E4D2A" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={60} cy={134} rx={42} ry={6} />}
      {/* Bretelles arrière qui dépassent */}
      <path d="M38 44 C22 52 17 90 25 112" stroke={outline ? LIGHT : "#0E4D2A"} strokeWidth={outline ? 2.4 : 6} />
      <path d="M82 44 C98 52 103 90 95 112" stroke={outline ? LIGHT : "#0E4D2A"} strokeWidth={outline ? 2.4 : 6} />
      {/* Poignée supérieure */}
      <path d="M47 27 C47 10 73 10 73 27" stroke={s} strokeWidth={outline ? 2.4 : 4} />
      <path d="M50 26 C50 15 70 15 70 26" stroke={outline ? LIME : "#14532D"} strokeWidth="1.8" />
      {/* Corps */}
      <path d="M27 46 C28 30 43 23 60 23 C77 23 92 30 93 46 L97 110 C98 126 84 132 60 132 C36 132 22 126 23 110 Z" fill={body} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {/* Reflet tissu à gauche, ombre à droite */}
      {!outline && (
        <>
          <path d="M34 44 C32 66 33 100 38 124 C31 118 28 108 29 52 C30 44 32 44 34 44 Z" fill="#FFF" opacity="0.16" />
          <path d="M88 50 C92 76 92 104 88 126 C94 118 96 104 94 62 C93 52 90 48 88 50 Z" fill="#000" opacity="0.18" />
        </>
      )}
      {/* Rabat supérieur cuir + coutures */}
      <path d="M28 48 C42 38 78 38 92 48 L93 62 C76 52 44 52 27 62 Z" fill={leather} stroke={s} strokeWidth={outline ? 2 : 1.8} />
      {!outline && <path d="M31 54 C45 45 75 45 89 54" stroke="#D2F3A0" strokeWidth="1.4" strokeDasharray="3 4" />}
      {/* Boucle métallique centrale */}
      <rect x="52" y="52" width="16" height="13" rx="3" fill={outline ? "none" : "#D2F3A0"} stroke={s} strokeWidth="1.7" />
      <rect x="56" y="55" width="8" height="7" rx="1.5" fill={outline ? "none" : "#26A34F"} stroke={s} strokeWidth="1.2" />
      <path d="M60 65 L60 74" stroke={outline ? LIME : "#D2F3A0"} strokeWidth="2.4" />
      {/* Poche avant en cuir */}
      <path d="M36 82 C37 74 83 74 84 82 L85 110 C85 121 35 121 35 110 Z" fill={pocket} stroke={s} strokeWidth={outline ? 2.4 : 2} />
      {!outline && (
        <>
          <path d="M41 84 C50 79 70 79 79 84" stroke="#D2F3A0" strokeWidth="1.5" opacity="0.9" />
          <path d="M60 88 L60 116" stroke="#14532D" strokeWidth="1.4" strokeDasharray="3 4" opacity="0.8" />
          <rect x="52" y="90" width="16" height="9" rx="2" fill="#14532D" stroke={INK} strokeWidth="1.3" />
          <circle cx="60" cy="94.5" r="2.2" fill="#C6F068" stroke={INK} strokeWidth="1" />
        </>
      )}
      {/* Poches latérales */}
      <path d="M24 80 C17 84 17 102 25 106 L27 92 Z" fill={leather} stroke={s} strokeWidth={outline ? 2 : 1.7} />
      <path d="M96 80 C103 84 103 102 95 106 L93 92 Z" fill={leather} stroke={s} strokeWidth={outline ? 2 : 1.7} />
      {/* Base cuir */}
      <path d="M24 118 C40 126 80 126 96 118 L97 122 C97 130 82 132 60 132 C38 132 23 130 23 122 Z" fill={outline ? "none" : "#0A3219"} opacity={outline ? 1 : 0.85} />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Enveloppe : papier crème, timbre, cachet postal, lignes d'adresse   */
/* ------------------------------------------------------------------- */
export function EnvelopeDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-env-${n}-${uid}`;
  const paper = outline ? "none" : `url(#${g("paper")})`;
  const flap = outline ? "none" : `url(#${g("flap")})`;
  const s = outline ? LIGHT : INK;
  return (
    <svg viewBox="0 0 150 104" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("paper")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7FEEC" />
          <stop offset="100%" stopColor="#D2F3A0" />
        </linearGradient>
        <linearGradient id={g("flap")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EAF9C8" />
          <stop offset="100%" stopColor="#B9E986" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={75} cy={98} rx={62} ry={6} />}
      <rect x="8" y="16" width="134" height="78" rx="6" fill={paper} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {/* Rabat fermé */}
      <path d="M10 22 L75 62 L140 22 L140 30 L75 70 L10 30 Z" fill="none" opacity="0" />
      <path d="M10 20 L75 64 L140 20 L140 34 L75 76 L10 34 Z" fill={flap} stroke={s} strokeWidth={outline ? 2 : 1.9} />
      {/* Plis latéraux en ombre douce */}
      {!outline && (
        <>
          <path d="M10 34 L62 68 L30 92 L10 92 Z" fill="#000" opacity="0.05" />
          <path d="M140 34 L88 68 L120 92 L140 92 Z" fill="#000" opacity="0.07" />
          <path d="M75 64 L63 72 L75 80 L87 72 Z" fill="#1B7440" stroke={INK} strokeWidth="1.2" transform="rotate(0 75 72)" opacity="0.92" />
        </>
      )}
      {/* Timbre */}
      <g transform="rotate(4 124 34)">
        <rect x="112" y="24" width="24" height="29" rx="2" fill={outline ? "none" : "#C6F068"} stroke={s} strokeWidth="1.6" strokeDasharray={outline ? undefined : "3 2.4"} />
        {!outline && (
          <>
            <circle cx="124" cy="35" r="5" fill="#EAF9C8" stroke={INK} strokeWidth="1" />
            <path d="M118 47 Q124 40 130 47 Z" fill="#2E5339" />
          </>
        )}
      </g>
      {/* Cachet postal */}
      {!outline && (
        <g opacity="0.55" stroke="#14532D" strokeWidth="1.3">
          <circle cx="104" cy="36" r="10" fill="none" />
          <path d="M84 30 Q96 34 104 32 M82 38 Q94 41 102 40 M86 45 Q97 47 103 45" fill="none" />
        </g>
      )}
      {/* Adresse manuscrite */}
      <path d="M34 74 Q56 71 82 73" stroke={outline ? LIGHT : "#1B7440"} strokeWidth="2" />
      <path d="M40 84 Q58 82 74 83" stroke={outline ? LIGHT : "#3EC971"} strokeWidth="1.8" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Cahier spiralé : papier crème, spirale métallique, page cornée      */
/* ------------------------------------------------------------------- */
export function NotebookDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-nb-${n}-${uid}`;
  const paper = outline ? "none" : `url(#${g("paper")})`;
  const s = outline ? LIGHT : INK;
  return (
    <svg viewBox="0 0 110 130" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("paper")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2FFD8" />
          <stop offset="85%" stopColor="#EAF9C8" />
          <stop offset="100%" stopColor="#B9E986" />
        </linearGradient>
        <linearGradient id={g("ring")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F2FFD8" />
          <stop offset="50%" stopColor="#26A34F" />
          <stop offset="100%" stopColor="#B9E986" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={55} cy={124} rx={42} ry={5} />}
      {/* Page */}
      <path d="M24 16 L86 12 Q92 12 92 18 L94 110 Q94 116 88 117 L25 120 Q19 120 19 114 Z" fill={paper} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      {!outline && <path d="M86 12 L92 18 L94 110 L90 116 L88 30 Z" fill="#000" opacity="0.06" />}
      <path d="M28 17 L28 118" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="1.6" />
      {/* Spirale métallique */}
      {[27, 43, 59, 75, 91, 107].map((y) => (
        <path key={y} d={`M10 ${y} C17 ${y - 7} 26 ${y - 4} 20 ${y + 4} C15 ${y + 8} 11 ${y + 5} 14 ${y + 1}`} stroke={outline ? LIME : `url(#${g("ring")})`} strokeWidth={outline ? 2.4 : 3} />
      ))}
      {/* Lignes d'écriture */}
      <path d="M36 36 Q58 33 82 35 M36 50 Q56 48 81 49 M36 64 Q60 62 80 63 M36 78 Q55 76 83 77" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="2" />
      <path d="M36 92 Q52 90 68 91" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="2" />
      {/* Coin de page replié */}
      {!outline && <path d="M92 104 L86 117 L94 110 Z" fill="#B9E986" stroke={INK} strokeWidth="1.2" />}
      {/* Bandeau bas */}
      <path d="M20 102 L93 100 L94 112 L20 116 Z" fill={outline ? "none" : "#1B7440"} stroke={s} strokeWidth="1.8" />
      {!outline && <path d="M20 102 L93 100 L93.4 104 L20 106 Z" fill="#FFF" opacity="0.18" />}
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Livres empilés : couvertures cuir reliées, pages crème, dorures     */
/* ------------------------------------------------------------------- */
export function StackedBooksDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-bk-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const cover = (id: string) => (outline ? "none" : `url(#${g(id)})`);
  return (
    <svg viewBox="0 0 140 118" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("red")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2E9E63" /><stop offset="100%" stopColor="#1B7440" /></linearGradient>
        <linearGradient id={g("green")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3E9B6A" /><stop offset="100%" stopColor="#22613F" /></linearGradient>
        <linearGradient id={g("blue")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2E9E63" /><stop offset="100%" stopColor="#14532D" /></linearGradient>
        <linearGradient id={g("pages")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F2FFD8" /><stop offset="100%" stopColor="#B9E986" /></linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={70} cy={112} rx={56} ry={5} />}
      {/* Tome du bas (rouge) */}
      <path d="M18 76 Q70 69 118 76 L120 94 Q70 103 20 96 Z" fill={cover("red")} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M22 84 Q70 78 116 85 M22 90 Q70 84 116 91" stroke={outline ? LIGHT : "#D2F3A0"} strokeWidth="1.5" opacity="0.85" />
      <path d="M20 96 Q70 103 120 95 L118 101 Q70 109 20 102 Z" fill={outline ? "none" : `url(#${g("pages")})`} stroke={s} strokeWidth="1.7" />
      {/* Tome du milieu (vert) */}
      <path d="M24 50 Q72 43 114 51 L116 71 Q72 78 24 71 Z" fill={cover("green")} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <rect x="34" y="52" width="42" height="10" rx="2" fill={outline ? "none" : "#C6F068"} stroke={s} strokeWidth="1.3" opacity={outline ? 1 : 0.95} />
      <path d="M28 66 Q72 61 111 67 M28 72 Q72 67 111 73" stroke={outline ? LIGHT : "#D2F3A0"} strokeWidth="1.4" opacity="0.8" />
      <path d="M24 71 Q72 78 116 71 L114 76 Q72 83 26 76 Z" fill={outline ? "none" : `url(#${g("pages")})`} stroke={s} strokeWidth="1.6" />
      {/* Tome du haut (bleu), légèrement incliné */}
      <path d="M22 24 Q68 17 112 25 L113 45 Q68 52 21 45 Z" fill={cover("blue")} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M30 30 L76 28 L76 39 L30 41 Z" fill={outline ? "none" : "#F2FFD8"} stroke={s} strokeWidth="1.4" />
      <path d="M34 34.5 L72 33.5" stroke={outline ? LIME : "#1B7440"} strokeWidth="1.6" />
      <path d="M21 45 Q68 52 113 45 L111 50 Q68 57 22 50 Z" fill={outline ? "none" : `url(#${g("pages")})`} stroke={s} strokeWidth="1.6" />
      {!outline && (
        <>
          <path d="M28 28 Q40 23 58 22" stroke="#FFF" strokeWidth="2" opacity="0.28" />
          <path d="M100 30 Q106 36 101 42" stroke="#C6F068" strokeWidth="1.8" />
        </>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Livre ouvert : pages crème ombrées au centre, couverture cuir       */
/* ------------------------------------------------------------------- */
export function OpenBookDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-ob-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const page = outline ? "none" : `url(#${g("page")})`;
  return (
    <svg viewBox="0 0 140 112" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("page")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F2FFD8" />
          <stop offset="48%" stopColor="#EAF9C8" />
          <stop offset="52%" stopColor="#B9E986" />
          <stop offset="100%" stopColor="#F7FEEC" />
        </linearGradient>
        <linearGradient id={g("cover")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B7440" />
          <stop offset="100%" stopColor="#0E4D2A" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={70} cy={104} rx={56} ry={5} />}
      <path d="M70 32 C48 20 24 20 10 28 L14 86 C32 78 54 78 70 90 Z" fill={page} stroke={s} strokeWidth={outline ? 2.4 : 2} />
      <path d="M70 32 C92 20 116 20 130 28 L126 86 C108 78 86 78 70 90 Z" fill={page} stroke={s} strokeWidth={outline ? 2.4 : 2} />
      {/* Ombre de la gouttière centrale */}
      {!outline && <path d="M64 34 L70 32 L76 34 L74 88 L70 90 L66 88 Z" fill="#1B7440" opacity="0.18" />}
      <path d="M70 32 L70 90" stroke={s} strokeWidth="2" />
      {/* Tranches de pages sous les pages visibles */}
      <path d="M16 82 C34 75 54 75 68 84 M124 82 C106 75 86 75 72 84" stroke={outline ? LIGHT : "#8FBC3F"} strokeWidth="1.4" opacity="0.9" />
      {/* Texte */}
      <path d="M22 40 Q42 34 62 42 M22 51 Q42 46 62 53 M22 62 Q42 57 62 64 M22 73 Q42 69 60 75" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="1.9" />
      <path d="M78 42 Q98 34 118 40 M78 53 Q98 46 118 51 M78 64 Q98 57 118 62 M80 75 Q98 69 116 73" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="1.9" />
      {/* Couverture */}
      <path d="M14 86 C32 78 54 78 70 90 C86 78 108 78 126 86 L122 94 C104 87 86 87 70 97 C54 87 36 87 18 94 Z" fill={outline ? "none" : `url(#${g("cover")})`} stroke={s} strokeWidth={outline ? 2.2 : 1.9} />
      {/* Marque-page ruban */}
      <path d="M96 23 L105 23 L105 57 L100.5 51.5 L96 57 Z" fill={outline ? "none" : "#1B7440"} stroke={s} strokeWidth="1.6" />
      {!outline && <path d="M98 25 L98 52" stroke="#D2F3A0" strokeWidth="1.2" opacity="0.7" />}
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Crayon hexagonal : bois taillé, mine graphite, gomme et virole      */
/* ------------------------------------------------------------------- */
export function PencilDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-pc-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const yellow = outline ? "none" : `url(#${g("yellow")})`;
  return (
    <svg viewBox="0 0 44 138" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("yellow")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8BE8AA" />
          <stop offset="45%" stopColor="#3EC971" />
          <stop offset="100%" stopColor="#26A34F" />
        </linearGradient>
        <linearGradient id={g("wood")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D2F3A0" />
          <stop offset="100%" stopColor="#B9E986" />
        </linearGradient>
      </defs>
      {/* Gomme */}
      <path d="M11 20 Q11 12 22 12 Q33 12 33 20 L33 34 L11 34 Z" fill={outline ? "none" : "#8BE8AA"} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && <path d="M14 19 Q15 15 20 14.5" stroke="#D2F3A0" strokeWidth="1.6" />}
      {/* Virole métallique striée */}
      <path d="M11 34 L33 34 L33 44 L11 44 Z" fill={outline ? "none" : "#8BE8AA"} stroke={s} strokeWidth={outline ? 2.4 : 2} />
      {!outline && <path d="M15 36 L15 42 M22 36 L22 42 M29 36 L29 42" stroke="#1B7440" strokeWidth="1.4" />}
      {/* Corps hexagonal : trois facettes */}
      <path d="M11 44 L33 44 L33 108 L11 108 Z" fill={yellow} stroke={s} strokeWidth={outline ? 2.4 : 2.3} />
      {!outline && (
        <>
          <path d="M18.5 44 L18.5 108" stroke="#1B7440" strokeWidth="1.6" />
          <path d="M25.5 44 L25.5 108" stroke="#D2F3A0" strokeWidth="1.6" />
          <path d="M14 50 L14 102" stroke="#F2FFD8" strokeWidth="1.6" opacity="0.85" />
        </>
      )}
      {/* Pointe bois + mine */}
      <path d="M11 108 L33 108 L22 131 Z" fill={outline ? "none" : `url(#${g("wood")})`} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      <path d="M17.5 120 L26.5 120 L22 131 Z" fill={outline ? "none" : "#0A3219"} stroke={s} strokeWidth="1.3" />
      {!outline && <path d="M20.5 127 L23.5 127 L22 131 Z" fill="#0A3219" />}
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Stylo feutre : capuchon, clip métal, encre visible, pointe          */
/* ------------------------------------------------------------------- */
export function PenDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-pn-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const body = outline ? "none" : `url(#${g("body")})`;
  return (
    <svg viewBox="0 0 46 138" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("body")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3EC971" />
          <stop offset="45%" stopColor="#1B7440" />
          <stop offset="100%" stopColor="#0E4D2A" />
        </linearGradient>
      </defs>
      <path d="M13 12 Q23 7 33 12 L33 52 L13 52 Z" fill={outline ? "none" : "#14532D"} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && <path d="M17 14 L17 48" stroke="#8BE8AA" strokeWidth="2" opacity="0.8" />}
      {/* Clip */}
      <path d="M31 17 Q39 18 38 26 L38 44" stroke={outline ? LIME : "#D2F3A0"} strokeWidth={outline ? 2.2 : 3} />
      {/* Corps */}
      <path d="M13 52 L33 52 L33 110 Q23 117 13 110 Z" fill={body} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && <path d="M17 58 L17 104" stroke="#8BE8AA" strokeWidth="2" opacity="0.75" />}
      <path d="M13 66 L33 66 M13 73 L33 73" stroke={outline ? LIME : "#8BE8AA"} strokeWidth="1.6" opacity="0.8" />
      {/* Pointe feutre */}
      <path d="M16 110 L30 110 L23 131 Z" fill={outline ? "none" : "#C6F068"} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M20 122 L26 122 L23 131 Z" fill={outline ? "none" : "#1B7440"} stroke={s} strokeWidth="1.2" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Règle en bois : graduations gravées, trou de suspension             */
/* ------------------------------------------------------------------- */
export function RulerDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-ru-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const wood = outline ? "none" : `url(#${g("wood")})`;
  return (
    <svg viewBox="0 0 156 42" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("wood")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C6F068" />
          <stop offset="55%" stopColor="#C6F068" />
          <stop offset="100%" stopColor="#26A34F" />
        </linearGradient>
      </defs>
      <path d="M8 8 Q78 5 148 8 Q153 8 153 14 L153 29 Q153 35 148 35 Q78 38 8 35 Q3 35 3 29 L3 14 Q3 8 8 8 Z" fill={wood} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && (
        <>
          <path d="M10 13 Q78 10 146 13" stroke="#D2F3A0" strokeWidth="1.6" opacity="0.8" />
          <path d="M12 30 Q78 33 144 30" stroke="#14532D" strokeWidth="1.3" opacity="0.5" />
          <path d="M40 20 Q44 18 48 20 M104 22 Q108 20 112 22" stroke="#26A34F" strokeWidth="1.2" opacity="0.7" />
        </>
      )}
      {/* Graduations gravées */}
      {Array.from({ length: 13 }, (_, i) => {
        const x = 18 + i * 10;
        const h = i % 2 === 0 ? 13 : 8;
        return (
          <g key={x}>
            <path d={`M${x} 10 L${x - 0.5} ${10 + h}`} stroke={outline ? LIGHT : "#0A3219"} strokeWidth={outline ? 1.8 : 1.6} />
            {i % 2 === 0 && !outline && <text x={x + 1.5} y={29} fontSize="6.5" fill="#0A3219" stroke="none" fontFamily="inherit">{i / 2 + 1}</text>}
          </g>
        );
      })}
      <circle cx="11" cy="21" r="3.2" fill={outline ? "none" : "#14532D"} stroke={s} strokeWidth="1.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Équerre : acrylique vert translucide, tranche épaisse, graduations  */
/* ------------------------------------------------------------------- */
export function SetSquareDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-sq-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const acrylic = outline ? "none" : `url(#${g("acrylic")})`;
  return (
    <svg viewBox="0 0 124 124" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("acrylic")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3EC971" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#2E9E63" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#1E7A48" stopOpacity="0.88" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={62} cy={116} rx={52} ry={5} />}
      {/* Tranche / épaisseur */}
      <path d="M19 112 L19 20 L114 110 Z" fill={outline ? "none" : "#14532D"} opacity={outline ? 1 : 0.55} transform="translate(5 4)" />
      <path d="M14 110 L14 14 Q14 11 17 11 L112 106 Q115 109 112 110 Z M30 88 L30 42 L76 88 Z" fill={acrylic} fillRule="evenodd" stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && <path d="M20 100 L92 100 L30 44" stroke="#D2F3A0" strokeWidth="2" opacity="0.55" />}
      {/* Graduations */}
      {[30, 44, 58, 72, 86, 100].map((y) => (
        <path key={y} d={`M16 ${y} L${y % 28 === 0 ? 26 : 22} ${y}`} stroke={outline ? LIGHT : "#0E3B21"} strokeWidth="1.7" />
      ))}
      {[34, 48, 62, 76, 90].map((x) => (
        <path key={x} d={`M${x} 108 L${x} ${x % 28 === 0 ? 98 : 102}`} stroke={outline ? LIGHT : "#0E3B21"} strokeWidth="1.7" />
      ))}
      <path d="M24 100 L92 100" stroke={outline ? LIME : "#0E3B21"} strokeWidth="2" opacity="0.75" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Compas : laiton et acier, charnière moletée, pointes                */
/* ------------------------------------------------------------------- */
export function CompassDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-cp-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const brass = outline ? "none" : `url(#${g("brass")})`;
  const steel = outline ? "none" : `url(#${g("steel")})`;
  return (
    <svg viewBox="0 0 104 140" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("brass")} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#C6F068" /><stop offset="55%" stopColor="#7FB069" /><stop offset="100%" stopColor="#14532D" /></linearGradient>
        <linearGradient id={g("steel")} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#EAF9C8" /><stop offset="55%" stopColor="#3EC971" /><stop offset="100%" stopColor="#1B7440" /></linearGradient>
      </defs>
      {/* Branches */}
      <path d="M52 26 L26 116" stroke={outline ? LIGHT : "#14532D"} strokeWidth={outline ? 2.4 : 7} />
      <path d="M52 26 L78 116" stroke={outline ? LIGHT : "#14532D"} strokeWidth={outline ? 2.4 : 7} />
      <path d="M52 28 L30 110" stroke={brass} strokeWidth="3.4" />
      <path d="M52 28 L74 110" stroke={brass} strokeWidth="3.4" />
      {!outline && <path d="M50 34 L32 104" stroke="#E3FFA8" strokeWidth="1.4" opacity="0.8" />}
      {/* Molette de réglage le long de la branche droite */}
      {!outline && (
        <>
          <path d="M62 66 L70 66" stroke={steel} strokeWidth="3" />
          <circle cx="66" cy="66" r="4" fill={steel} stroke={INK} strokeWidth="1.2" />
        </>
      )}
      {/* Pointes */}
      <path d="M21 118 L26 106 L32 118 Z" fill={outline ? "none" : "#0A3219"} stroke={s} strokeWidth="1.8" />
      <path d="M69 118 L79 118 L74 130 Z" fill={outline ? "none" : "#0A3219"} stroke={s} strokeWidth="1.8" />
      {/* Charnière */}
      <circle cx="52" cy="24" r="11" fill={brass} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <circle cx="52" cy="24" r="4" fill={outline ? "none" : "#14532D"} stroke={s} strokeWidth="1.3" />
      <path d="M52 8 L52 13" stroke={s} strokeWidth="2.4" />
      {!outline && <path d="M46 18 Q52 15 58 18" stroke="#E3FFA8" strokeWidth="1.6" opacity="0.9" />}
      {/* Arc de tracé */}
      <path d="M32 96 Q52 106 72 96" stroke={outline ? LIME : "#26A34F"} strokeWidth="1.6" strokeDasharray="3 5" opacity="0.75" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Calculatrice : boîtier charbon, écran LCD, touches en relief        */
/* ------------------------------------------------------------------- */
export function CalculatorDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-ca-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const body = outline ? "none" : `url(#${g("body")})`;
  const key = outline ? "none" : `url(#${g("key")})`;
  return (
    <svg viewBox="0 0 100 132" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("body")} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#1B7440" /><stop offset="55%" stopColor="#14532D" /><stop offset="100%" stopColor="#0A3219" /></linearGradient>
        <linearGradient id={g("key")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#F2FFD8" /><stop offset="100%" stopColor="#3EC971" /></linearGradient>
        <linearGradient id={g("lcd")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#D2F3A0" /><stop offset="100%" stopColor="#8FBC3F" /></linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={50} cy={128} rx={38} ry={4.5} />}
      <rect x="12" y="8" width="76" height="116" rx="13" fill={body} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {!outline && <path d="M20 14 Q16 60 20 116" stroke="#26A34F" strokeWidth="2.4" opacity="0.5" />}
      {/* Écran LCD */}
      <rect x="21" y="19" width="58" height="25" rx="5" fill={outline ? "none" : `url(#${g("lcd")})`} stroke={s} strokeWidth="2" />
      {!outline && <path d="M25 23 L52 23 L40 40 L25 40 Z" fill="#FFF" opacity="0.22" />}
      <path d="M28 33 L42 33 M50 33 L55 33 M62 33 L72 33" stroke={outline ? LIGHT : "#14532D"} strokeWidth="2.4" />
      {/* Touches */}
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2].map((col) => {
          const accent = row === 3 && col === 2;
          return (
            <g key={`${row}-${col}`}>
              <rect x={22 + col * 20} y={57 + row * 15} width="15" height="11" rx="3" fill={outline ? "none" : accent ? "#C6F068" : `url(#${g("key")})`} stroke={s} strokeWidth="1.5" />
              {!outline && <path d={`M${24 + col * 20} ${59 + row * 15} L${35 + col * 20} ${59 + row * 15}`} stroke="#FFF" strokeWidth="1.2" opacity="0.75" />}
            </g>
          );
        }),
      )}
      {/* Touche marche */}
      <circle cx="72" cy="51" r="3.4" fill={outline ? "none" : "#1B7440"} stroke={s} strokeWidth="1.3" />
      <path d="M22 50 L60 50" stroke={outline ? LIME : "#26A34F"} strokeWidth="1.6" opacity="0.8" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Globe : océans bleus, continents colorés, méridienne laiton, socle  */
/* ------------------------------------------------------------------- */
export function GlobeDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "").replace(/[^a-zA-Z0-9]/g, "");
  const clipId = `sp-globe-${uid}`;
  const g = (n: string) => `sp-gl-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const continents = (
    <g stroke={outline ? LIME : "#0A3219"} strokeWidth="1.4" strokeLinejoin="round">
      {/* Amérique du Nord */}
      <path d="M16 32 C20 22 34 20 40 26 C45 31 40 36 42 41 C44 47 37 55 30 53 C23 51 15 42 16 32 Z" fill={outline ? "none" : "#C6F068"} />
      {/* Amérique du Sud */}
      <path d="M42 54 C48 50 56 53 57 60 C58 68 52 77 47 75 C42 73 39 61 42 54 Z" fill={outline ? "none" : "#8FBC3F"} />
      {/* Europe / Afrique */}
      <path d="M70 24 C79 20 91 24 93 31 C94 37 88 40 84 38 C80 36 77 42 72 40 C67 38 65 28 70 24 Z" fill={outline ? "none" : "#D2F3A0"} />
      <path d="M76 48 C84 44 94 48 94 56 C94 64 86 72 80 68 C74 64 71 53 76 48 Z" fill={outline ? "none" : "#A8D94E"} />
      {/* Asie */}
      <path d="M88 56 C94 52 102 57 101 64 C100 70 93 73 89 68 C86 64 85 59 88 56 Z" fill={outline ? "none" : "#C6F068"} />
    </g>
  );
  return (
    <svg viewBox="0 0 132 152" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <clipPath id={clipId}>
          <circle cx="65" cy="62" r="46" />
        </clipPath>
        <radialGradient id={g("ocean")} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#8BE8AA" />
          <stop offset="45%" stopColor="#3EC971" />
          <stop offset="82%" stopColor="#26A34F" />
          <stop offset="100%" stopColor="#14532D" />
        </radialGradient>
        <linearGradient id={g("wood")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B7440" />
          <stop offset="100%" stopColor="#0E4D2A" />
        </linearGradient>
        <linearGradient id={g("brass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#C6F068" />
          <stop offset="55%" stopColor="#7FB069" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={65} cy={146} rx={40} ry={5} />}
      {/* Axe incliné + méridienne */}
      <path d="M58 8 L72 116" stroke={outline ? LIGHT : `url(#${g("brass")})`} strokeWidth={outline ? 2.2 : 3.4} />
      <circle cx="65" cy="62" r="46" fill={outline ? "none" : `url(#${g("ocean")})`} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      <g clipPath={`url(#${clipId})`}>
        <g className="sp-globe-roll">
          {continents}
          <g transform="translate(118 0)">{continents}</g>
        </g>
        {/* Ombre du bord droit de la sphère */}
        {!outline && <circle cx="65" cy="62" r="46" fill="none" stroke="#0A3219" strokeWidth="10" opacity="0.18" />}
        <path d="M42 18 Q52 62 42 106 M88 18 Q78 62 88 106" stroke={outline ? LIGHT : "#D2F3A0"} strokeWidth="1.5" opacity="0.65" />
        <path d="M20 48 Q65 40 110 48 M19 78 Q65 70 111 78" stroke={outline ? LIGHT : "#D2F3A0"} strokeWidth="1.4" opacity="0.5" />
      </g>
      {/* Reflet sur le verre */}
      {!outline && (
        <>
          <ellipse cx="46" cy="36" rx="16" ry="9" fill="#FFF" opacity="0.35" transform="rotate(-28 46 36)" />
          <path d="M32 78 Q44 96 62 102" stroke="#FFF" strokeWidth="2" opacity="0.18" />
        </>
      )}
      <circle cx="65" cy="62" r="46" stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {/* Socle bois */}
      <path d="M65 108 L65 128" stroke={outline ? LIGHT : "#0E4D2A"} strokeWidth="5" />
      <path d="M38 134 Q65 123 92 134 L95 141 L35 141 Z" fill={outline ? "none" : `url(#${g("wood")})`} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M42 133 Q65 126 88 133" stroke={outline ? LIME : "#C6F068"} strokeWidth="1.8" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Ampoule : verre soufflé, filament incandescent, culot métallique    */
/* ------------------------------------------------------------------- */
export function BulbDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-bu-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const glass = outline ? "none" : `url(#${g("glass")})`;
  return (
    <svg viewBox="0 0 96 138" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={g("glass")} cx="42%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#F2FFD8" />
          <stop offset="45%" stopColor="#C6F068" />
          <stop offset="80%" stopColor="#A8D94E" />
          <stop offset="100%" stopColor="#7FB069" />
        </radialGradient>
        <linearGradient id={g("metal")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#EAF9C8" />
          <stop offset="55%" stopColor="#3EC971" />
          <stop offset="100%" stopColor="#1B7440" />
        </linearGradient>
      </defs>
      {!outline && <circle cx="47" cy="46" r="38" fill="#C6F068" opacity="0.16" />}
      <path d="M47 13 C29 13 16 27 16 45 C16 60 28 68 31 82 L63 82 C66 68 78 60 78 45 C78 27 65 13 47 13 Z" fill={glass} stroke={s} strokeWidth={outline ? 2.4 : 2.2} />
      {/* Filament */}
      <path d="M39 76 L39 62 L44 55 L47 64 L50 55 L55 62 L55 76" stroke={outline ? LIME : "#14532D"} strokeWidth="2.3" />
      {!outline && <path d="M44 55 L47 64 L50 55" stroke="#F2FFD8" strokeWidth="1.1" />}
      {/* Reflet verre */}
      {!outline && <path d="M27 34 Q31 24 42 21" stroke="#FFF" strokeWidth="2.4" opacity="0.75" />}
      {/* Culot métallique */}
      <path d="M34 85 L60 85 L60 92 L34 92 Z" fill={outline ? "none" : `url(#${g("metal")})`} stroke={s} strokeWidth="1.9" />
      <path d="M35 98 L59 98 L57 106 L37 106 Z" fill={outline ? "none" : `url(#${g("metal")})`} stroke={s} strokeWidth="1.9" />
      <path d="M39 112 L55 112 Q52 121 47 122 Q42 121 39 112 Z" fill={outline ? "none" : "#0A3219"} stroke={s} strokeWidth="1.8" />
      {!outline && <circle cx="47" cy="117" r="2.4" fill="#C6F068" stroke={INK} strokeWidth="0.8" />}
      {/* Rayons */}
      <path d="M47 3 L47 8 M13 24 L8 19 M81 24 L86 19 M9 48 L3 48 M85 48 L91 48" stroke={outline ? LIME : "#C6F068"} strokeWidth="2.4" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Mortier de diplômé : tissu noir satiné, gland doré                  */
/* ------------------------------------------------------------------- */
export function GraduationCapDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-gc-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const board = outline ? "none" : `url(#${g("board")})`;
  const band = outline ? "none" : `url(#${g("band")})`;
  return (
    <svg viewBox="0 0 150 108" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("board")} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#2E9E63" /><stop offset="55%" stopColor="#1B7440" /><stop offset="100%" stopColor="#0A3219" /></linearGradient>
        <linearGradient id={g("band")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1B7440" /><stop offset="100%" stopColor="#0A3219" /></linearGradient>
        <linearGradient id={g("gold")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E3FFA8" /><stop offset="100%" stopColor="#7FB069" /></linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={75} cy={100} rx={58} ry={5} />}
      {/* Bandeau sous la coiffe */}
      <path d="M35 57 L35 79 Q75 99 115 79 L115 57 L75 77 Z" fill={band} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      {!outline && <path d="M41 68 Q75 86 109 68" stroke="#26A34F" strokeWidth="1.7" opacity="0.8" />}
      {/* Plateau carré en perspective */}
      <path d="M75 11 L141 43 L75 75 L9 43 Z" fill={board} stroke={s} strokeWidth={outline ? 2.6 : 2.3} />
      {!outline && (
        <>
          <path d="M75 20 L122 43 L75 66 L28 43 Z" fill="#FFF" opacity="0.06" />
          <path d="M24 40 L70 60" stroke="#3EC971" strokeWidth="1.6" opacity="0.6" />
        </>
      )}
      <circle cx="75" cy="43" r="4.4" fill={outline ? "none" : `url(#${g("gold")})`} stroke={s} strokeWidth="1.7" />
      {/* Gland doré */}
      <path d="M75 43 L130 46 L130 79" stroke={outline ? LIME : "#7FB069"} strokeWidth="2.4" />
      <path d="M122 77 L138 77 L136 94 Q130 99 124 94 Z" fill={outline ? "none" : `url(#${g("gold")})`} stroke={s} strokeWidth="1.9" />
      {!outline && <path d="M126 82 L126 92 M130 83 L130 93 M134 82 L134 92" stroke="#14532D" strokeWidth="1.3" />}
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Feuille de papier : fibre blanche, lignes, coin plié, étoile        */
/* ------------------------------------------------------------------- */
export function PaperDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-pa-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const paper = outline ? "none" : `url(#${g("paper")})`;
  return (
    <svg viewBox="0 0 104 128" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("paper")} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#F7FEEC" /><stop offset="100%" stopColor="#EAF9C8" /></linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={52} cy={122} rx={38} ry={4.5} />}
      <path d="M17 12 L68 10 L88 28 L86 112 Q60 117 19 114 Z" fill={paper} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M68 10 L68 27 L88 28" fill={outline ? "none" : "#B9E986"} stroke={s} strokeWidth="1.9" />
      {!outline && <path d="M20 112 Q52 115 84 111" stroke="#8FBC3F" strokeWidth="1.3" opacity="0.7" />}
      <path d="M29 43 Q51 41 75 42 M29 56 Q53 54 75 55 M29 69 Q51 67 73 68 M29 82 Q49 80 63 81" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="2" />
      <path d="M77 94 L80 100 L87 101 L82 105.5 L83 112 L77 108.5 L71 112 L72 105.5 L67 101 L74 100 Z" fill={outline ? "none" : "#C6F068"} stroke={s} strokeWidth="1.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------- */
/* Avion en papier : plis nets, ombres portées sur le papier           */
/* ------------------------------------------------------------------- */
export function PaperPlaneDoodle({ outline = false, className }: DoodleProps) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-pp-${n}-${uid}`;
  const s = outline ? LIGHT : INK;
  const top = outline ? "none" : `url(#${g("top")})`;
  const side = outline ? "none" : `url(#${g("side")})`;
  return (
    <svg viewBox="0 0 114 94" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("top")} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#F7FEEC" /><stop offset="100%" stopColor="#B9E986" /></linearGradient>
        <linearGradient id={g("side")} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8BE8AA" /><stop offset="100%" stopColor="#26A34F" /></linearGradient>
      </defs>
      {!outline && <GroundShadow id={g("sh")} cx={56} cy={90} rx={44} ry={4} />}
      <path d="M8 44 L104 9 L74 80 L52 57 Z" fill={top} stroke={s} strokeWidth={outline ? 2.4 : 2.1} />
      <path d="M52 57 L104 9 L47 70 Z" fill={side} stroke={s} strokeWidth={outline ? 2.2 : 1.9} />
      <path d="M47 70 L51 86 L59 71" fill={outline ? "none" : "#3EC971"} stroke={s} strokeWidth="1.9" />
      <path d="M8 44 L52 57" stroke={outline ? LIGHT : "#26A34F"} strokeWidth="1.7" />
      {!outline && <path d="M20 42 L84 18" stroke="#FFF" strokeWidth="2" opacity="0.8" />}
    </svg>
  );
}

/** Atome : orbitales métalliques colorées et électrons sphériques. */
export function AtomDoodle({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-at-${n}-${uid}`;
  return (
    <svg viewBox="0 0 104 104" className={className} aria-hidden="true" fill="none" strokeLinecap="round">
      <defs>
        <radialGradient id={g("nucleus")} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#E3FFA8" />
          <stop offset="60%" stopColor="#C6F068" />
          <stop offset="100%" stopColor="#7FB069" />
        </radialGradient>
        <radialGradient id={g("e1")} cx="38%" cy="32%" r="72%"><stop offset="0%" stopColor="#D2F3A0" /><stop offset="100%" stopColor="#2E9E63" /></radialGradient>
        <radialGradient id={g("e2")} cx="38%" cy="32%" r="72%"><stop offset="0%" stopColor="#C6F068" /><stop offset="100%" stopColor="#7CB342" /></radialGradient>
        <radialGradient id={g("e3")} cx="38%" cy="32%" r="72%"><stop offset="0%" stopColor="#F2FFD8" /><stop offset="100%" stopColor="#C6F068" /></radialGradient>
      </defs>
      <ellipse cx="52" cy="52" rx="42" ry="16" stroke="#3EC971" strokeWidth="2" opacity="0.85" />
      <ellipse cx="52" cy="52" rx="42" ry="16" transform="rotate(60 52 52)" stroke="#8BE8AA" strokeWidth="2" opacity="0.85" />
      <ellipse cx="52" cy="52" rx="42" ry="16" transform="rotate(-60 52 52)" stroke="#C6F068" strokeWidth="2" opacity="0.85" />
      <circle cx="52" cy="52" r="8" fill={`url(#${g("nucleus")})`} stroke={INK} strokeWidth="1.8" />
      <circle cx="94" cy="52" r="5" fill={`url(#${g("e1")})`} stroke={INK} strokeWidth="1.3" />
      <circle cx="31" cy="88" r="5" fill={`url(#${g("e2")})`} stroke={INK} strokeWidth="1.3" />
      <circle cx="31" cy="16" r="5" fill={`url(#${g("e3")})`} stroke={INK} strokeWidth="1.3" />
    </svg>
  );
}

/** Fiole de laboratoire en verre, liquide vert et bulles. */
export function FlaskDoodle({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `sp-fl-${n}-${uid}`;
  return (
    <svg viewBox="0 0 88 114" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <linearGradient id={g("glass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D2F3A0" stopOpacity="0.32" />
          <stop offset="30%" stopColor="#8BE8AA" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#3EC971" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={g("liquid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#57D98A" />
          <stop offset="100%" stopColor="#1E7A48" />
        </linearGradient>
      </defs>
      <path d="M34 12 L34 42 L16 85 Q12 98 25 100 L63 100 Q76 98 72 85 L54 42 L54 12 Z" fill={`url(#${g("glass")})`} stroke={LIGHT} strokeWidth="2.6" />
      <path d="M24 71 Q44 65 64 71 L69 86 Q71 98 58 98 L30 98 Q17 98 19 86 Z" fill={`url(#${g("liquid")})`} opacity="0.92" />
      <rect x="29" y="10" width="30" height="7" rx="2.5" fill="#C6F068" stroke={INK} strokeWidth="1.8" />
      <path d="M28 48 L28 82" stroke="#F2FFD8" strokeWidth="2.4" opacity="0.65" />
      <circle cx="36" cy="84" r="3.2" fill="#C6F068" stroke={INK} strokeWidth="0.9" />
      <circle cx="50" cy="78" r="2.5" fill="#C6F068" stroke={INK} strokeWidth="0.8" />
      <circle cx="45" cy="91" r="2" fill="#F2FFD8" stroke={INK} strokeWidth="0.8" />
      <circle cx="54" cy="88" r="1.5" fill="#C6F068" />
    </svg>
  );
}

/** Symboles mathématiques esquissés (π, √x, +, ×, Σ…). */
export function MathSymbolDoodle({ symbol, className }: { symbol: "pi" | "sqrt" | "sigma" | "plus" | "times" | "percent"; className?: string }) {
  const paths: Record<typeof symbol, React.ReactNode> = {
    pi: (
      <>
        <path d="M22 62 C22 62 26 42 28 30 L76 30" stroke={LIME} strokeWidth="4.2" />
        <path d="M36 58 Q40 34 42 30 M64 58 Q60 34 58 30" stroke="#3EC971" strokeWidth="4" />
        <path d="M18 66 Q48 62 80 66" stroke={LIGHT} strokeWidth="2.4" />
      </>
    ),
    sqrt: (
      <>
        <path d="M12 54 L26 54 L38 78 L56 28 L88 28" stroke={LIME} strokeWidth="4.2" />
        <path d="M62 22 L62 46 M84 48 Q72 38 62 48" stroke="#3EC971" strokeWidth="3.2" />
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
        <circle cx="30" cy="32" r="9" stroke="#3EC971" strokeWidth="3.2" />
        <circle cx="70" cy="68" r="9" stroke="#3EC971" strokeWidth="3.2" />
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
    heart: <path d="M50 82 C22 64 14 48 20 34 C26 20 44 20 50 36 C56 20 74 20 80 34 C86 48 78 64 50 82 Z" fill="#3EC971" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />,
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
