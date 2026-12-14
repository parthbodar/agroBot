import React from 'react';

export const AgroBotLogoMark: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const dims =
    size === 'lg'
      ? 'w-20 h-20 rounded-[22px]'
      : size === 'sm'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-[72px] h-[72px] rounded-[20px]';

  const iconDims = size === 'lg' ? 'w-10 h-10' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';

  return (
    <div
      className={`${dims} bg-[#1B4324] flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(27,67,36,0.45)] mx-auto select-none`}
    >
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconDims}
        aria-hidden="true"
      >
        <path
          d="M11 29C11 18.5 18 11 29.5 10.5C29 22 22 29 11 29Z"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 30.5C13.5 26.5 18.5 21.5 24 17.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

export const CornerBotanicalLeaves: React.FC<{ side?: 'left' | 'right'; className?: string }> = ({
  side = 'right',
  className = '',
}) => {
  const flip = side === 'left' ? 'scale-x-[-1]' : '';
  return (
    <svg
      viewBox="0 0 180 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none select-none ${flip} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`leafMain-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#92C758" />
          <stop offset="100%" stopColor="#468635" />
        </linearGradient>
        <linearGradient id={`leafSoft-${side}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C4E29B" />
          <stop offset="100%" stopColor="#72AF47" />
        </linearGradient>
      </defs>
      {/* Main branch stem */}
      <path
        d="M178 12C152 44 134 78 122 124"
        stroke="#4D893B"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Top soft leaf */}
      <path
        d="M168 4C144 10 130 28 134 52C158 46 174 28 168 4Z"
        fill={`url(#leafSoft-${side})`}
        opacity="0.72"
      />
      {/* Outer left outstretched leaf */}
      <path
        d="M142 54C108 42 84 54 78 78C110 88 134 78 142 54Z"
        fill={`url(#leafMain-${side})`}
        opacity="0.88"
      />
      <path
        d="M140 55C120 62 102 68 84 75"
        stroke="#2E6424"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.45"
      />
      {/* Mid right broad leaf */}
      <path
        d="M166 58C144 68 134 92 146 116C168 106 180 82 166 58Z"
        fill={`url(#leafMain-${side})`}
        opacity="0.92"
      />
      {/* Lower left accent leaf */}
      <path
        d="M132 102C106 98 90 112 92 132C118 136 134 122 132 102Z"
        fill={`url(#leafSoft-${side})`}
        opacity="0.82"
      />
      {/* Tiny lower sprig */}
      <path
        d="M158 120C140 124 132 140 140 156C156 150 166 136 158 120Z"
        fill={`url(#leafMain-${side})`}
        opacity="0.76"
      />
    </svg>
  );
};

export const RollingHillsFooter: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`w-full overflow-hidden pointer-events-none select-none leading-none ${className}`}>
    <svg
      viewBox="0 0 420 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-auto block"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hillBack" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#CBE4A9" />
          <stop offset="50%" stopColor="#D9ECC0" />
          <stop offset="100%" stopColor="#C1DF99" />
        </linearGradient>
        <linearGradient id="hillMid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7EBA4C" />
          <stop offset="50%" stopColor="#94CC62" />
          <stop offset="100%" stopColor="#6FB041" />
        </linearGradient>
        <linearGradient id="hillFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#356D2F" />
          <stop offset="100%" stopColor="#1D4725" />
        </linearGradient>
      </defs>
      {/* Back soft hill */}
      <path d="M0 44C85 24 162 42 238 52C306 60 364 32 420 26V96H0V44Z" fill="url(#hillBack)" />
      {/* Mid green hill */}
      <path d="M0 54C74 44 148 70 226 64C302 58 358 40 420 46V96H0V54Z" fill="url(#hillMid)" />
      {/* Center foreground mound */}
      <path d="M0 78C76 86 146 66 210 66C274 66 344 86 420 76V96H0V78Z" fill="url(#hillFront)" />
      {/* Center sprout */}
      <path d="M210 68V47" stroke="#285C2A" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M210 54C201 51 196 44 198 37C206 38 212 45 210 54Z" fill="#4C8B3A" />
      <path d="M210 52C219 49 224 42 222 35C214 36 208 43 210 52Z" fill="#356D2F" />
    </svg>
  </div>
);

export const SunlitFarmlandIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 440 310"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto block select-none pointer-events-none ${className}`}
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="farmSky" x1="220" y1="0" x2="220" y2="165" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F7FAF5" stopOpacity="0" />
        <stop offset="65%" stopColor="#F3F7E8" />
        <stop offset="100%" stopColor="#FAF3D5" />
      </linearGradient>
      <radialGradient id="morningSunGlow" cx="220" cy="118" r="95" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFBE0" />
        <stop offset="45%" stopColor="#FBEFA9" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#F7FAF5" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="farHill" x1="0" y1="90" x2="0" y2="170" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#D6E6C6" />
        <stop offset="100%" stopColor="#BFD9A6" />
      </linearGradient>
      <linearGradient id="midPasture" x1="220" y1="138" x2="220" y2="280" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#BCE07D" />
        <stop offset="55%" stopColor="#77B843" />
        <stop offset="100%" stopColor="#2F6A2D" />
      </linearGradient>
      <linearGradient id="soilFurrow" x1="220" y1="150" x2="220" y2="295" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#D9C88B" />
        <stop offset="100%" stopColor="#7E6B40" />
      </linearGradient>
      <linearGradient id="bottomWaveDark" x1="0" y1="255" x2="440" y2="310" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2A612B" />
        <stop offset="50%" stopColor="#1B4324" />
        <stop offset="100%" stopColor="#16371D" />
      </linearGradient>
    </defs>

    {/* Sky & sunrise glow */}
    <rect width="440" height="170" fill="url(#farmSky)" />
    <circle cx="220" cy="118" r="95" fill="url(#morningSunGlow)" />
    <circle cx="220" cy="118" r="30" fill="#FFFDF0" />

    {/* Soft clouds */}
    <path
      d="M20 76C20 69 27 65 34 67C38 60 49 60 54 67C60 66 66 71 65 76H20Z"
      fill="#E5EEDB"
      opacity="0.85"
    />
    <path
      d="M352 62C352 57 358 54 363 56C367 51 376 51 380 56C385 55 390 59 389 62H352Z"
      fill="#E5EEDB"
      opacity="0.7"
    />

    {/* Distant layered hills */}
    <path
      d="M0 118C52 94 102 102 154 122C194 137 248 134 294 114C344 92 396 96 440 114V165H0V118Z"
      fill="url(#farHill)"
    />
    <path
      d="M0 132C68 118 136 128 214 140C292 152 362 122 440 128V175H0V132Z"
      fill="#A4CE79"
    />

    {/* Right-side tree & farmhouse barn */}
    <g>
      {/* Tree trunk & canopy */}
      <rect x="383" y="106" width="8" height="36" rx="3" fill="#7D5836" />
      <circle cx="388" cy="92" r="24" fill="#5B9E38" />
      <circle cx="370" cy="100" r="18" fill="#72B547" />
      <circle cx="404" cy="102" r="17" fill="#46832C" />
      <circle cx="387" cy="80" r="15" fill="#82C554" />
      {/* Farmhouse barn */}
      <path d="M298 122L322 105L346 122V146H298V122Z" fill="#B87643" />
      <path d="M346 122L364 126V146H346V122Z" fill="#9A5F33" />
      <path d="M294 123L322 102L350 123" stroke="#7A4420" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M322 102L366 125" stroke="#69391A" strokeWidth="3.5" strokeLinecap="round" />
      {/* Barn windows & door */}
      <rect x="315" y="131" width="12" height="15" rx="1.5" fill="#6F3E1D" />
      <rect x="303" y="128" width="7" height="7" rx="1" fill="#F8F3D4" />
      <rect x="333" y="128" width="7" height="7" rx="1" fill="#F8F3D4" />
      <rect x="351" y="130" width="7" height="7" rx="1" fill="#EFE4B8" />
    </g>

    {/* Left-side classic farm tractor */}
    <g transform="translate(46, 108)">
      {/* Exhaust pipe */}
      <rect x="55" y="6" width="3" height="15" rx="1.5" fill="#3B4740" />
      {/* Cab frame */}
      <path d="M16 4H40L44 20H14L16 4Z" fill="#2A5B30" stroke="#1D4021" strokeWidth="1.8" />
      <rect x="19" y="7" width="18" height="11" rx="2" fill="#DCE9D5" />
      {/* Engine hood */}
      <rect x="36" y="16" width="28" height="14" rx="3" fill="#E3972D" />
      <rect x="38" y="18" width="24" height="4" rx="1.5" fill="#F4B84A" />
      <rect x="14" y="20" width="24" height="12" rx="2" fill="#234F29" />
      {/* Rear large wheel */}
      <circle cx="24" cy="31" r="11" fill="#232B26" />
      <circle cx="24" cy="31" r="5.5" fill="#E8A236" />
      <circle cx="24" cy="31" r="2" fill="#232B26" />
      {/* Front small wheel */}
      <circle cx="56" cy="35" r="7" fill="#232B26" />
      <circle cx="56" cy="35" r="3.4" fill="#E8A236" />
    </g>

    {/* Farmland sunlit perspective base */}
    <path d="M0 146H440V310H0V146Z" fill="url(#midPasture)" />

    {/* Perspective sunlit soil furrows radiating from horizon */}
    <g opacity="0.62">
      <polygon points="220,146 196,295 210,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 230,295 244,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 122,295 144,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 296,295 318,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 24,295 56,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 384,295 416,295" fill="url(#soilFurrow)" />
      <polygon points="220,146 -40,250 0,275" fill="url(#soilFurrow)" />
      <polygon points="220,146 440,275 480,250" fill="url(#soilFurrow)" />
    </g>

    {/* Perspective lush crop rows */}
    <g>
      <polygon points="220,146 210,296 230,296" fill="#468D34" />
      <polygon points="220,146 144,296 196,296" fill="#5AA63E" />
      <polygon points="220,146 244,296 296,296" fill="#529B3A" />
      <polygon points="220,146 56,296 122,296" fill="#3F8230" />
      <polygon points="220,146 318,296 384,296" fill="#3F8230" />
      <polygon points="220,146 0,256 24,296" fill="#2F6E2A" />
      <polygon points="220,146 416,296 440,256" fill="#2F6E2A" />
    </g>

    {/* Sunlit highlights along crop ridges */}
    <g stroke="#B8E46E" strokeLinecap="round" opacity="0.72">
      <line x1="220" y1="154" x2="220" y2="274" strokeWidth="3" strokeDasharray="7 9" />
      <line x1="216" y1="156" x2="170" y2="278" strokeWidth="4" strokeDasharray="8 10" />
      <line x1="224" y1="156" x2="270" y2="278" strokeWidth="4" strokeDasharray="8 10" />
      <line x1="210" y1="158" x2="90" y2="282" strokeWidth="5" strokeDasharray="9 11" />
      <line x1="230" y1="158" x2="350" y2="282" strokeWidth="5" strokeDasharray="9 11" />
      <line x1="204" y1="160" x2="14" y2="270" strokeWidth="5" strokeDasharray="9 12" />
      <line x1="236" y1="160" x2="426" y2="270" strokeWidth="5" strokeDasharray="9 12" />
    </g>

    {/* Soft golden haze near horizon */}
    <rect x="0" y="138" width="440" height="24" fill="url(#morningSunGlow)" opacity="0.5" />

    {/* Layered bottom organic hills framing the CTA */}
    <path
      d="M0 248C94 274 176 284 268 272C334 263 388 242 440 234V310H0V248Z"
      fill="#8DC85A"
      opacity="0.88"
    />
    <path
      d="M0 264C96 276 168 298 258 292C336 286 388 264 440 250V310H0V264Z"
      fill="url(#bottomWaveDark)"
    />
  </svg>
);
