// Petite illustration « bachelier » en SVG dégradé : rendu 3D léger, sans asset externe.
// Les dégradés et l'ombre portée donnent du volume tout en restant dans la palette Classora.
export function GraduationCap3D({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gc-plateau" x1="36" y1="60" x2="162" y2="126" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E2FF9B" />
          <stop offset="0.45" stopColor="#B8FB54" />
          <stop offset="1" stopColor="#79C738" />
        </linearGradient>
        <linearGradient id="gc-corps" x1="64" y1="106" x2="136" y2="156" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A9E44C" />
          <stop offset="1" stopColor="#3D8829" />
        </linearGradient>
        <linearGradient id="gc-gland" x1="146" y1="98" x2="162" y2="148" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFC66E" />
          <stop offset="1" stopColor="#EE8A1E" />
        </linearGradient>
        <radialGradient id="gc-halo" cx="0" cy="0" r="1" gradientTransform="translate(100 100) rotate(90) scale(82)">
          <stop stopColor="#4CB572" stopOpacity="0.55" />
          <stop offset="1" stopColor="#0B3220" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* halo et ombre portée */}
      <circle cx="100" cy="100" r="82" fill="url(#gc-halo)" />
      <ellipse cx="100" cy="156" rx="45" ry="10" fill="#03230F" opacity="0.4" />

      {/* base du bachelier */}
      <path d="M56 106H144L136 143C132 151 116 156 100 156C84 156 68 151 64 143Z" fill="url(#gc-corps)" />
      <path d="M56 106H144L142 116C126 124 74 124 58 116Z" fill="#5DA92F" opacity="0.55" />

      {/* plateau supérieur */}
      <path d="M100 54L168 94L100 128L32 94Z" fill="url(#gc-plateau)" />
      <path d="M100 54L168 94L100 103L32 94Z" fill="#ECFFB4" opacity="0.42" />
      <path d="M32 94L100 128L100 134L32 100Z" fill="#6FB832" opacity="0.9" />
      <path d="M168 94L100 128L100 134L168 100Z" fill="#4E9628" opacity="0.92" />

      {/* bouton central */}
      <ellipse cx="100" cy="95" rx="8" ry="4.5" fill="#88D93A" />
      <ellipse cx="100" cy="93" rx="8" ry="4" fill="#D4FF82" />

      {/* cordon et gland orange */}
      <path d="M100 96C124 98 141 107 152 122" stroke="url(#gc-gland)" strokeWidth="3" strokeLinecap="round" />
      <path d="M152 121V130" stroke="#F3A12A" strokeWidth="4" strokeLinecap="round" />
      <path d="M144 129H160L158 147H146Z" fill="url(#gc-gland)" />
      <path d="M149 130V147M153 130V147M157 130V146" stroke="#FFD68D" strokeWidth="1.3" opacity="0.85" />
    </svg>
  );
}
