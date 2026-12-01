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

/** Cartable d'enseignant : serviette lime à rabat, poignée et boucles forest. */
export function Backpack3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bp-body" x1="56" y1="68" x2="144" y2="158" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EEFFAF" />
          <stop offset="0.55" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#86D13A" />
        </linearGradient>
        <linearGradient id="bp-flap" x1="52" y1="62" x2="148" y2="126" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F2FFC0" />
          <stop offset="0.6" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#9BE145" />
        </linearGradient>
        <linearGradient id="bp-side" x1="140" y1="84" x2="160" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6CB62F" />
          <stop offset="1" stopColor="#3D8829" />
        </linearGradient>
      </defs>
      {ground}
      <g transform="rotate(-8 100 104)">
        {/* bandoulière et poignée */}
        <path d="M70 76C54 62 54 42 70 36" stroke="#0E5A2C" strokeWidth="8" strokeLinecap="round" />
        <path d="M130 76C146 62 146 42 130 36" stroke="#0E5A2C" strokeWidth="8" strokeLinecap="round" />
        <path d="M84 52C84 40 116 40 116 52" stroke="#0E5A2C" strokeWidth="7" strokeLinecap="round" />
        <path d="M88 49C93 45 107 45 112 49" stroke="#E2FF9B" strokeWidth="2" strokeLinecap="round" opacity="0.7" />

        {/* panneau latéral puis corps de la serviette */}
        <path d="M140 84C152 90 156 106 154 134C153 146 147 154 138 156L138 84Z" fill="url(#bp-side)" />
        <path d="M52 96C52 76 68 66 100 66C132 66 148 76 148 96V138C148 150 130 156 100 156C70 156 52 150 52 138Z" fill="url(#bp-body)" />

        {/* rabat */}
        <path d="M50 94C50 72 68 60 100 60C132 60 150 72 150 94V112C134 122 114 126 100 126C86 126 66 122 50 112Z" fill="url(#bp-flap)" />
        <path d="M50 112C66 122 86 126 100 126C114 126 134 122 150 112" stroke="#0E5A2C" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 80C66 68 78 64 92 63" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.5" />

        {/* sangles de fermeture et boucles forest */}
        <rect x="76" y="98" width="8" height="52" rx="4" fill="#0E5A2C" />
        <rect x="116" y="98" width="8" height="52" rx="4" fill="#0E5A2C" />
        <rect x="74" y="120" width="12" height="10" rx="2.5" fill="#0E5A2C" />
        <rect x="114" y="120" width="12" height="10" rx="2.5" fill="#0E5A2C" />
        <circle cx="80" cy="125" r="2" fill="#E2FF9B" />
        <circle cx="120" cy="125" r="2" fill="#E2FF9B" />

        {/* poche avant */}
        <path d="M80 132H120V142C120 149 111 153 100 153C89 153 80 149 80 142Z" fill="#86D13A" />
        <path d="M81 133H119" stroke="#0E5A2C" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
      </g>
    </svg>
  );
}

/** Globe lime : continents forest, méridiens discrets et anneau en deux plans. */
export function Globe3D({ className }: IconProps) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gl-sphere" cx="0" cy="0" r="1" gradientTransform="translate(76 70) rotate(55) scale(86)">
          <stop stopColor="#F0FFC0" />
          <stop offset="0.5" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#7BC93A" />
        </radialGradient>
        <linearGradient id="gl-shade" x1="70" y1="60" x2="150" y2="150" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0E5A2C" stopOpacity="0" />
          <stop offset="1" stopColor="#0E5A2C" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="gl-ring" x1="38" y1="122" x2="162" y2="82" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0E5A2C" />
          <stop offset="1" stopColor="#1C8242" />
        </linearGradient>
        <clipPath id="gl-clip"><circle cx="100" cy="102" r="52" /></clipPath>
        <clipPath id="gl-front"><rect x="0" y="103" width="200" height="97" /></clipPath>
      </defs>
      {ground}
      <g transform="rotate(-8 100 102)">
        <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3" opacity="0.55" />
        <g clipPath="url(#gl-clip)">
          <circle cx="100" cy="102" r="52" fill="url(#gl-sphere)" />

          {/* méridiens et parallèles */}
          <ellipse cx="100" cy="102" rx="21" ry="52" stroke="#0E5A2C" strokeWidth="1.5" opacity="0.3" />
          <ellipse cx="100" cy="102" rx="52" ry="20" stroke="#0E5A2C" strokeWidth="1.5" opacity="0.3" />
          <path d="M48 102H152" stroke="#0E5A2C" strokeWidth="1.5" opacity="0.3" />

          {/* continents */}
          <path d="M63 76C72 66 87 66 96 73C102 78 99 85 92 87C88 89 86 94 80 94C73 94 68 88 66 84C63 81 61 79 63 76Z" fill="#0E5A2C" opacity="0.9" />
          <path d="M105 68C116 64 130 68 135 76C139 82 133 87 126 86C121 85 118 90 112 88C106 86 103 78 105 68Z" fill="#0E5A2C" opacity="0.85" />
          <path d="M108 104C118 100 132 104 134 112C136 120 130 124 124 122C118 120 116 126 110 123C104 120 103 109 108 104Z" fill="#0E5A2C" opacity="0.9" />
          <path d="M92 116C99 112 106 116 106 123C106 130 101 136 95 134C90 132 86 125 88 120C89 118 90 117 92 116Z" fill="#0E5A2C" opacity="0.85" />
          <path d="M70 108C77 104 84 107 84 113C84 119 79 122 74 120C69 118 67 112 70 108Z" fill="#0E5A2C" opacity="0.75" />

          {/* ombre et reflet pour le volume */}
          <circle cx="100" cy="102" r="52" fill="url(#gl-shade)" />
          <ellipse cx="80" cy="76" rx="18" ry="9" transform="rotate(-28 80 76)" fill="#FFFFFF" opacity="0.35" />
        </g>
        <circle cx="100" cy="102" r="52" stroke="#0E5A2C" strokeWidth="1.5" opacity="0.55" />
        <g clipPath="url(#gl-front)">
          <ellipse cx="100" cy="102" rx="66" ry="24" transform="rotate(-18 100 102)" stroke="url(#gl-ring)" strokeWidth="3.5" />
        </g>
        <circle cx="160" cy="84" r="4.5" fill="#B8FB54" />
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
