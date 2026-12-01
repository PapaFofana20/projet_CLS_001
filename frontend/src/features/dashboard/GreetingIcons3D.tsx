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

/** Cartable scolaire : face avant, panneau latéral, rabat, sangles et poche. */
export function Backpack3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bp-front" x1="62" y1="66" x2="136" y2="158" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D6FF7D" />
          <stop offset="0.55" stopColor="#8ED642" />
          <stop offset="1" stopColor="#3F8B2B" />
        </linearGradient>
        <linearGradient id="bp-side" x1="138" y1="80" x2="160" y2="146" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5FA82F" />
          <stop offset="1" stopColor="#265F1B" />
        </linearGradient>
        <linearGradient id="bp-flap" x1="62" y1="60" x2="138" y2="116" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECFFB4" />
          <stop offset="0.6" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#71BC31" />
        </linearGradient>
        <linearGradient id="bp-pocket" x1="78" y1="120" x2="122" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9CE04B" />
          <stop offset="1" stopColor="#4E9628" />
        </linearGradient>
      </defs>
      {shadow}

      {/* bretelles et anse, derrière le sac */}
      <path d="M74 74C60 58 60 38 76 34" stroke="#316F22" strokeWidth="9" strokeLinecap="round" />
      <path d="M126 74C140 58 140 38 124 34" stroke="#316F22" strokeWidth="9" strokeLinecap="round" />
      <path d="M86 52C86 41 114 41 114 52" stroke="#4E9628" strokeWidth="6" strokeLinecap="round" />
      <path d="M88 50C92 45 108 45 112 50" stroke="#B8FB54" strokeWidth="2" strokeLinecap="round" opacity="0.6" />

      {/* panneau latéral puis corps principal : le décalage donne du volume */}
      <path d="M138 80C151 86 156 103 154 132C153 145 147 153 137 155L137 80Z" fill="url(#bp-side)" />
      <path d="M60 94C60 70 75 60 100 60C125 60 140 70 140 94V140C140 151 123 157 100 157C77 157 60 151 60 140Z" fill="url(#bp-front)" />
      <path d="M64 98C67 79 79 70 96 68" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.35" />

      {/* rabat avec son galon */}
      <path d="M58 92C58 68 74 58 100 58C126 58 142 68 142 92V106C130 114 113 118 100 118C87 118 70 114 58 106Z" fill="url(#bp-flap)" />
      <path d="M58 106C70 114 87 118 100 118C113 118 130 114 142 106" stroke="#3D8829" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <path d="M66 80C73 68 84 64 96 63" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.4" />

      {/* sangles de fermeture et boucles */}
      <rect x="78" y="96" width="7" height="48" rx="3.5" fill="#316F22" opacity="0.9" />
      <rect x="115" y="96" width="7" height="48" rx="3.5" fill="#316F22" opacity="0.9" />
      <rect x="76" y="116" width="11" height="8" rx="2" fill="#F4A22A" />
      <rect x="113" y="116" width="11" height="8" rx="2" fill="#F4A22A" />

      {/* poche avant */}
      <path d="M78 126H122V137C122 145 113 150 100 150C87 150 78 145 78 137Z" fill="url(#bp-pocket)" />
      <path d="M79 127H121" stroke="#DFFF8C" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <circle cx="100" cy="136" r="3" fill="#FFC66E" />
    </svg>
  );
}

/** Globe terrestre : éclairage latéral, continentes et anneau en deux plans. */
export function Globe3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gl-sphere" cx="0" cy="0" r="1" gradientTransform="translate(76 70) rotate(55) scale(86)">
          <stop stopColor="#EDFFB6" />
          <stop offset="0.42" stopColor="#A9E44C" />
          <stop offset="1" stopColor="#2F7A24" />
        </radialGradient>
        <linearGradient id="gl-shade" x1="70" y1="60" x2="150" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#062115" stopOpacity="0" />
          <stop offset="1" stopColor="#062115" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="gl-ring" x1="38" y1="122" x2="162" y2="82" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EE8A1E" />
          <stop offset="1" stopColor="#FFC66E" />
        </linearGradient>
        <clipPath id="gl-sphere-clip"><circle cx="100" cy="102" r="52" /></clipPath>
        <clipPath id="gl-front"><rect x="0" y="103" width="200" height="97" /></clipPath>
      </defs>
      {shadow}

      {/* moitié arrière de l'anneau */}
      <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3" opacity="0.55" />

      <g clipPath="url(#gl-sphere-clip)">
        <circle cx="100" cy="102" r="52" fill="url(#gl-sphere)" />
        <ellipse cx="100" cy="102" rx="21" ry="52" stroke="#2F7A3A" strokeWidth="2" opacity="0.55" />
        <ellipse cx="100" cy="102" rx="52" ry="20" stroke="#2F7A3A" strokeWidth="2" opacity="0.55" />
        <path d="M48 102H152" stroke="#2F7A3A" strokeWidth="2" opacity="0.55" />
        <path d="M74 80C82 70 96 71 101 78C105 85 99 91 92 89C86 87 79 91 75 85C72 81 72 83 74 80Z" fill="#E2FF9B" opacity="0.7" />
        <path d="M110 112C117 106 128 110 128 118C128 125 122 128 118 132C113 136 108 131 106 125C104 119 106 114 110 112Z" fill="#E2FF9B" opacity="0.6" />
        <path d="M84 122C90 118 98 120 100 126C101 132 96 136 90 134C85 132 82 126 84 122Z" fill="#E2FF9B" opacity="0.45" />
        <circle cx="100" cy="102" r="52" fill="url(#gl-shade)" />
        <ellipse cx="80" cy="76" rx="18" ry="9" transform="rotate(-28 80 76)" fill="#FFFFFF" opacity="0.3" />
      </g>
      <circle cx="100" cy="102" r="52" stroke="#2F7A3A" strokeWidth="1.5" opacity="0.5" />

      {/* moitié avant de l'anneau, par-dessus la sphère */}
      <g clipPath="url(#gl-front)">
        <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3.5" />
      </g>
      <circle cx="160" cy="84" r="4.5" fill="#FFC66E" />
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
