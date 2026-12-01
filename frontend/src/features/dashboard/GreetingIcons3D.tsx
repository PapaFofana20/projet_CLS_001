// Icônes 3D complémentaires du carrousel d'accueil, dessinées en SVG dégradé
// pour rester nettes à toute résolution, légères et dans la palette Classora.
type IconProps = { className?: string };

const shadow = <ellipse cx="100" cy="158" rx="48" ry="10" fill="#03230F" opacity="0.38" />;

/** Livre ouvert au ruban orange. */
export function Book3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bk-cover" x1="48" y1="58" x2="148" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D6FF7D" />
          <stop offset="1" stopColor="#66B82D" />
        </linearGradient>
        <linearGradient id="bk-pages" x1="60" y1="66" x2="152" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D7E8D2" />
        </linearGradient>
        <linearGradient id="bk-ribbon" x1="108" y1="58" x2="120" y2="132" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFC66E" />
          <stop offset="1" stopColor="#EE8A1E" />
        </linearGradient>
      </defs>
      {shadow}
      <path d="M60 66H150C156 66 160 70 160 76V142C160 148 156 152 150 152H60Z" fill="url(#bk-pages)" />
      <path d="M48 58H140C146 58 150 62 150 68V138C150 144 146 148 140 148H48Z" fill="url(#bk-cover)" />
      <path d="M48 58H140C146 58 150 62 150 68V78H48Z" fill="#ECFFB4" opacity="0.35" />
      <path d="M48 58H63V148H48Z" fill="#3D8829" opacity="0.75" />
      <path d="M106 58H121V131L113.5 123L106 131Z" fill="url(#bk-ribbon)" />
      <rect x="72" y="92" width="24" height="4" rx="2" fill="#FFFFFF" opacity="0.75" />
      <rect x="72" y="104" width="18" height="4" rx="2" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

/** Cartable avec rabat, fermeture orange et bretelles. */
export function Backpack3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bp-body" x1="56" y1="62" x2="144" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C7FA67" />
          <stop offset="1" stopColor="#4C9A2A" />
        </linearGradient>
        <linearGradient id="bp-flap" x1="56" y1="64" x2="144" y2="106" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E1FF95" />
          <stop offset="1" stopColor="#82CC3B" />
        </linearGradient>
      </defs>
      {shadow}
      <path d="M74 70C62 54 62 40 76 36" stroke="#3D8829" strokeWidth="8" strokeLinecap="round" />
      <path d="M126 70C138 54 138 40 124 36" stroke="#3D8829" strokeWidth="8" strokeLinecap="round" />
      <rect x="56" y="62" width="88" height="90" rx="26" fill="url(#bp-body)" />
      <path d="M56 94C56 76 69 64 85 64H115C131 64 144 76 144 94V106H56Z" fill="url(#bp-flap)" />
      <rect x="76" y="119" width="48" height="27" rx="12" fill="#71BC31" opacity="0.85" />
      <path d="M60 106H140" stroke="#F4A22A" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="106" r="5" fill="#FFC66E" />
      <path d="M86 52C86 42 114 42 114 52" stroke="#4E9628" strokeWidth="6" strokeLinecap="round" />
      <path d="M62 74C68 68 78 66 86 66" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
    </svg>
  );
}

/** Globe terrestre stylisé avec anneau orange. */
export function Globe3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gl-sphere" cx="0" cy="0" r="1" gradientTransform="translate(84 78) rotate(60) scale(78)">
          <stop stopColor="#E9FFA6" />
          <stop offset="0.55" stopColor="#A9E44C" />
          <stop offset="1" stopColor="#4E9A2A" />
        </radialGradient>
        <linearGradient id="gl-ring" x1="40" y1="120" x2="160" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EE8A1E" />
          <stop offset="1" stopColor="#FFC66E" />
        </linearGradient>
      </defs>
      {shadow}
      <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3" />
      <circle cx="100" cy="102" r="52" fill="url(#gl-sphere)" />
      <ellipse cx="100" cy="102" rx="21" ry="52" stroke="#2F7A3A" strokeWidth="2" opacity="0.65" />
      <ellipse cx="100" cy="102" rx="52" ry="20" stroke="#2F7A3A" strokeWidth="2" opacity="0.65" />
      <path d="M48 102H152" stroke="#2F7A3A" strokeWidth="2" opacity="0.65" />
      <path d="M76 78C83 70 96 71 101 78C105 84 99 91 92 89C86 87 80 91 76 85C73 81 73 81 76 78Z" fill="#DFFF8C" opacity="0.55" />
      <path d="M110 111C117 106 128 110 128 118C128 124 122 127 118 131C113 135 108 130 106 124C104 118 106 113 110 111Z" fill="#DFFF8C" opacity="0.5" />
      <ellipse cx="82" cy="80" rx="17" ry="9" transform="rotate(-28 82 80)" fill="#F0FFC0" opacity="0.32" />
      <circle cx="158" cy="82" r="4" fill="#FFC66E" />
    </svg>
  );
}

/** Étoile dorée/lime avec petites étincelles. */
export function Star3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="st-star" x1="60" y1="46" x2="140" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6FF9C" />
          <stop offset="0.5" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#6CB62F" />
        </linearGradient>
      </defs>
      {shadow}
      <path d="M100 42L114 80L155 82L122 107L133 148L100 124L67 148L78 107L45 82L86 80Z" fill="url(#st-star)" />
      <path d="M100 42L114 80L100 96L86 80Z" fill="#F2FFC6" opacity="0.45" />
      <path d="M45 82L86 80L100 96L67 148Z" fill="#8FD244" opacity="0.5" />
      <path d="M155 82L114 80L100 96L133 148Z" fill="#4E9628" opacity="0.35" />
      <path d="M156 46V60M149 53H163" stroke="#FFC66E" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 128V138M39 133H49" stroke="#FFC66E" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** Crayon posé en diagonale, body orange et gomme citron. */
export function Pencil3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pc-body" x1="88" y1="60" x2="112" y2="140" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFD078" />
          <stop offset="1" stopColor="#EF8A1E" />
        </linearGradient>
      </defs>
      {shadow}
      <g transform="rotate(-35 100 102)">
        <rect x="88" y="48" width="24" height="94" rx="4" fill="url(#pc-body)" />
        <path d="M88 142L100 166L112 142Z" fill="#EFDDB4" />
        <path d="M96 154L100 166L104 154Z" fill="#26331F" />
        <rect x="88" y="60" width="24" height="9" fill="#C3C9B7" />
        <rect x="88" y="44" width="24" height="16" rx="7" fill="#B8FB54" />
        <rect x="93" y="74" width="4" height="62" rx="2" fill="#FFEBC2" opacity="0.65" />
      </g>
      <circle cx="152" cy="60" r="3.5" fill="#B8FB54" />
    </svg>
  );
}
