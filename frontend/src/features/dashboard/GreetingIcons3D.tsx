// Icônes « 3D argile » du carrousel d'accueil : corps vert forêt, accents vert
// citron, formes épaisses arrondies, reflets doux et ombre portée — dans l'esprit
// des pictogrammes flottants du mockup. SVG : net à toute résolution, zéro requête.
type IconProps = { className?: string };

const ground = <ellipse cx="100" cy="166" rx="48" ry="9" fill="#03230F" opacity="0.38" />;

/** Bachelier : plateau forest, arête citron, gland citron. */
export function GraduationCap3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cap-body" x1="56" y1="58" x2="146" y2="158" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1C8242" />
          <stop offset="0.55" stopColor="#0E5A2C" />
          <stop offset="1" stopColor="#06331A" />
        </linearGradient>
        <linearGradient id="cap-lime" x1="40" y1="90" x2="160" y2="132" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="1" stopColor="#8FD644" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-10 100 102)">
        <path d="M58 108H142L136 145C132 153 117 158 100 158C83 158 68 153 64 145Z" fill="url(#cap-body)" />
        <path d="M58 108H142L140 118C124 126 76 126 60 118Z" fill="#06331A" opacity="0.45" />
        <path d="M100 54L166 94L100 130L34 94Z" fill="url(#cap-body)" />
        <path d="M100 54L166 94L100 104L34 94Z" fill="#FFFFFF" opacity="0.18" />
        <path d="M34 94L100 130L166 94" stroke="url(#cap-lime)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="100" cy="94" rx="8" ry="4.5" fill="url(#cap-lime)" />
        <path d="M100 96C124 98 141 107 151 122" stroke="url(#cap-lime)" strokeWidth="3" strokeLinecap="round" />
        <path d="M151 121V130" stroke="#B8FB54" strokeWidth="4" strokeLinecap="round" />
        <path d="M144 129H158L156 146H146Z" fill="url(#cap-lime)" />
        <path d="M148 130V146M152 130V146" stroke="#F2FFC6" strokeWidth="1.2" opacity="0.8" />
      </g>
    </svg>
  );
}

/** Cahier cartonné : couverture forest, élastique citron, pages claires. */
export function Book3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bk-cover" x1="54" y1="48" x2="140" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#218A47" />
          <stop offset="1" stopColor="#073B1D" />
        </linearGradient>
        <linearGradient id="bk-lime" x1="104" y1="48" x2="120" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="1" stopColor="#8FD644" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-8 100 104)">
        <rect x="64" y="54" width="88" height="102" rx="13" fill="#F1F6EC" />
        <path d="M140 66C147 66 152 72 152 79V131C152 138 147 143 140 143Z" fill="#D9E7D2" />
        <rect x="50" y="46" width="90" height="104" rx="13" fill="url(#bk-cover)" />
        <path d="M50 59C50 51 57 46 65 46H126C134 46 140 51 140 59V66H50Z" fill="#FFFFFF" opacity="0.18" />
        <path d="M50 59V137C50 145 57 150 64 150H68V46H64C57 46 50 51 50 59Z" fill="#042B15" opacity="0.55" />
        <rect x="104" y="46" width="11" height="104" fill="url(#bk-lime)" />
        <path d="M130 46H138C143 46 146 50 146 55V64H130Z" fill="url(#bk-lime)" />
        <rect x="68" y="86" width="26" height="4" rx="2" fill="#FFFFFF" opacity="0.65" />
        <rect x="68" y="98" width="20" height="4" rx="2" fill="#FFFFFF" opacity="0.45" />
      </g>
    </svg>
  );
}

/** Cartable forest avec bandeau citron, sangles et poche avant. */
export function Backpack3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bp-body" x1="58" y1="62" x2="142" y2="158" gradientUnits="userSpaceOnUse">
          <stop stopColor="#218A47" />
          <stop offset="0.55" stopColor="#0E5A2C" />
          <stop offset="1" stopColor="#06331A" />
        </linearGradient>
        <linearGradient id="bp-side" x1="138" y1="80" x2="160" y2="148" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0A4723" />
          <stop offset="1" stopColor="#042B15" />
        </linearGradient>
        <linearGradient id="bp-lime" x1="58" y1="104" x2="142" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="1" stopColor="#8FD644" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-8 100 104)">
        <path d="M74 74C60 58 60 38 76 34" stroke="#06331A" strokeWidth="9" strokeLinecap="round" />
        <path d="M126 74C140 58 140 38 124 34" stroke="#06331A" strokeWidth="9" strokeLinecap="round" />
        <path d="M86 52C86 41 114 41 114 52" stroke="url(#bp-lime)" strokeWidth="6" strokeLinecap="round" />
        <path d="M138 80C151 86 156 103 154 132C153 145 147 153 137 155L137 80Z" fill="url(#bp-side)" />
        <path d="M60 94C60 70 75 60 100 60C125 60 140 70 140 94V140C140 151 123 157 100 157C77 157 60 151 60 140Z" fill="url(#bp-body)" />
        <path d="M66 96C69 78 81 69 96 67" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.26" />
        <path d="M58 106C70 114 87 118 100 118C113 118 130 114 142 106" stroke="url(#bp-lime)" strokeWidth="6" strokeLinecap="round" />
        <path d="M74 92C76 78 86 70 100 70C114 70 124 78 126 92" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.16" />
        <path d="M78 126H122V137C122 145 113 150 100 150C87 150 78 145 78 137Z" fill="#0A4723" />
        <rect x="94" y="130" width="12" height="9" rx="2.5" fill="url(#bp-lime)" />
      </g>
    </svg>
  );
}

/** Globe forest : continents citron et anneau clair en deux plans. */
export function Globe3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gl-sphere" cx="0" cy="0" r="1" gradientTransform="translate(76 70) rotate(55) scale(86)">
          <stop stopColor="#2E9450" />
          <stop offset="0.5" stopColor="#0E5A2C" />
          <stop offset="1" stopColor="#042B15" />
        </radialGradient>
        <linearGradient id="gl-shade" x1="70" y1="60" x2="150" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#021A0E" stopOpacity="0" />
          <stop offset="1" stopColor="#021A0E" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id="gl-ring" x1="38" y1="122" x2="162" y2="82" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8FD644" />
          <stop offset="1" stopColor="#E2FF9B" />
        </linearGradient>
        <clipPath id="gl-clip"><circle cx="100" cy="102" r="52" /></clipPath>
        <clipPath id="gl-front"><rect x="0" y="103" width="200" height="97" /></clipPath>
      </defs>
      {ground}
      <g transform="rotate(-8 100 102)">
        <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3" opacity="0.5" />
        <g clipPath="url(#gl-clip)">
          <circle cx="100" cy="102" r="52" fill="url(#gl-sphere)" />
          <ellipse cx="100" cy="102" rx="21" ry="52" stroke="#DFFF8C" strokeWidth="1.5" opacity="0.28" />
          <ellipse cx="100" cy="102" rx="52" ry="20" stroke="#DFFF8C" strokeWidth="1.5" opacity="0.28" />
          <path d="M74 80C82 70 96 71 101 78C105 85 99 91 92 89C86 87 79 91 75 85C72 81 72 83 74 80Z" fill="#B8FB54" opacity="0.85" />
          <path d="M110 112C117 106 128 110 128 118C128 125 122 128 118 132C113 136 108 131 106 125C104 119 106 114 110 112Z" fill="#B8FB54" opacity="0.75" />
          <path d="M84 122C90 118 98 120 100 126C101 132 96 136 90 134C85 132 82 126 84 122Z" fill="#B8FB54" opacity="0.6" />
          <circle cx="100" cy="102" r="52" fill="url(#gl-shade)" />
          <ellipse cx="80" cy="76" rx="18" ry="9" transform="rotate(-28 80 76)" fill="#FFFFFF" opacity="0.22" />
        </g>
        <circle cx="100" cy="102" r="52" stroke="#042B15" strokeWidth="1.5" opacity="0.6" />
        <g clipPath="url(#gl-front)">
          <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3.5" />
        </g>
        <circle cx="160" cy="84" r="4.5" fill="#E2FF9B" />
      </g>
    </svg>
  );
}

/** Étoile forest avec face citron et étincelles. */
export function Star3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="st-body" x1="60" y1="46" x2="140" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#218A47" />
          <stop offset="1" stopColor="#06331A" />
        </linearGradient>
        <linearGradient id="st-lime" x1="74" y1="56" x2="126" y2="128" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="1" stopColor="#8FD644" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-10 100 100)">
        <path d="M100 42L114 80L155 82L122 107L133 148L100 124L67 148L78 107L45 82L86 80Z" fill="url(#st-body)" />
        <path d="M100 55L110 84L140 86L116 104L124 134L100 116L76 134L84 104L60 86L90 84Z" fill="url(#st-lime)" />
        <path d="M100 55L110 84L100 96L90 84Z" fill="#FFFFFF" opacity="0.28" />
        <path d="M156 46V60M149 53H163" stroke="#B8FB54" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 128V138M39 133H49" stroke="#B8FB54" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Calendrier : page claire, grille forest, agrafes et bandeau citron. */
export function Calendar3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="cl-lime" x1="54" y1="58" x2="146" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="1" stopColor="#8FD644" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-10 100 104)">
        <rect x="74" y="44" width="11" height="26" rx="5.5" fill="url(#cl-lime)" />
        <rect x="115" y="44" width="11" height="26" rx="5.5" fill="url(#cl-lime)" />
        <rect x="52" y="56" width="96" height="100" rx="15" fill="#F4F8F0" />
        <path d="M52 71C52 63 59 56 67 56H133C141 56 148 63 148 71V80H52Z" fill="url(#cl-lime)" />
        <path d="M56 60C60 57 66 56 72 56H128" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3].map((col) => (
            <rect
              key={`${row}-${col}`}
              x={66 + col * 19}
              y={92 + row * 18}
              width="12"
              height="12"
              rx="4"
              fill={row === 1 && col === 2 ? "#B8FB54" : "#0E5A2C"}
              opacity={row === 1 && col === 2 ? 1 : 0.82}
            />
          )),
        )}
      </g>
    </svg>
  );
}
