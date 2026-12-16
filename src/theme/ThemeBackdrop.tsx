import React from 'react';
import { useTheme } from './ThemeContext';
import type { ThemeId } from './themes';

const EmeraldBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="em-glow-top" cx="50%" cy="18%" r="58%">
        <stop offset="0%" stopColor="#10b981" stopOpacity="0.14" />
        <stop offset="55%" stopColor="#064e3b" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="em-hairline" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.22" />
        <stop offset="50%" stopColor="#10b981" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.18" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#em-glow-top)" />

    <rect
      x="24"
      y="24"
      width="1392"
      height="852"
      rx="16"
      stroke="url(#em-hairline)"
      strokeWidth="1"
      opacity="0.2"
    />

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.2">
        <path d="M 0 68 C 0 28, 28 0, 68 0" stroke="#fde68a" strokeWidth="1.2" />
        <path d="M 14 48 C 16 24, 24 16, 48 14" stroke="#10b981" strokeWidth="0.9" />
        <circle cx="12" cy="12" r="2" fill="#fbbf24" />
      </g>
    ))}
  </svg>
);

const WoodBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="wd-grain-light" cx="50%" cy="30%" r="62%">
        <stop offset="0%" stopColor="#d4a373" stopOpacity="0.12" />
        <stop offset="55%" stopColor="#7f4f24" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#1c0f0a" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#wd-grain-light)" />

    <g stroke="#d4a373" strokeOpacity="0.1" strokeWidth="1">
      <path d="M -40 185 Q 380 145, 760 190 T 1500 165" />
      <path d="M -40 725 Q 420 765, 840 715 T 1500 755" />
    </g>

    <rect
      x="26"
      y="26"
      width="1388"
      height="848"
      rx="10"
      stroke="#d4a373"
      strokeOpacity="0.18"
      strokeWidth="1"
    />

    {[
      'translate(26, 26)',
      'translate(1414, 26) scale(-1, 1)',
      'translate(26, 874) scale(1, -1)',
      'translate(1414, 874) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.22">
        <path d="M 0 56 L 0 0 L 56 0" stroke="#f5ebe0" strokeWidth="1.2" />
        <path d="M 12 42 L 12 12 L 42 12" stroke="#d4a373" strokeWidth="0.9" />
        <line x1="0" y1="28" x2="28" y2="0" stroke="#d4a373" strokeOpacity="0.6" strokeWidth="0.9" />
      </g>
    ))}
  </svg>
);

const WhiskeyBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="wh-amber-warmth" cx="18%" cy="76%" r="52%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.14" />
        <stop offset="50%" stopColor="#b45309" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#1a0f0a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="wh-amber-top" cx="82%" cy="18%" r="44%">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#1a0f0a" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#wh-amber-warmth)" />
    <rect width="1440" height="900" fill="url(#wh-amber-top)" />

    <rect
      x="24"
      y="24"
      width="1392"
      height="852"
      rx="8"
      stroke="#f59e0b"
      strokeOpacity="0.16"
      strokeWidth="1"
    />

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.22">
        <path d="M 0 72 L 0 0 L 72 0" stroke="#fde68a" strokeWidth="1.2" />
        <path d="M 12 56 L 12 22 L 22 22 L 22 12 L 56 12" stroke="#f59e0b" strokeWidth="0.9" />
      </g>
    ))}
  </svg>
);

const CowboyBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="cw-sunset" cx="50%" cy="28%" r="58%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.14" />
        <stop offset="52%" stopColor="#b45309" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#27130a" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#cw-sunset)" />

    <line
      x1="96"
      y1="790"
      x2="1344"
      y2="790"
      stroke="#f59e0b"
      strokeOpacity="0.12"
      strokeWidth="1"
    />

    <rect
      x="24"
      y="24"
      width="1392"
      height="852"
      rx="10"
      stroke="#f59e0b"
      strokeOpacity="0.16"
      strokeWidth="1"
    />

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.2">
        <path d="M 0 64 L 0 8 Q 0 0 8 0 L 64 0" stroke="#f59e0b" strokeWidth="1.2" />
        <path
          d="M 10 52 L 10 14 Q 10 10 14 10 L 52 10"
          stroke="#fef3c7"
          strokeDasharray="4 4"
          strokeWidth="0.9"
        />
      </g>
    ))}
  </svg>
);

const SpaceBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="sp-nebula-cyan" cx="22%" cy="22%" r="48%">
        <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.13" />
        <stop offset="55%" stopColor="#1e1b4b" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#050816" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sp-nebula-purple" cx="80%" cy="76%" r="48%">
        <stop offset="0%" stopColor="#c084fc" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#050816" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#sp-nebula-cyan)" />
    <rect width="1440" height="900" fill="url(#sp-nebula-purple)" />

    {/* Subtle architectural orbital arc */}
    <circle
      cx="720"
      cy="450"
      r="420"
      stroke="#22d3ee"
      strokeOpacity="0.1"
      strokeWidth="0.9"
      strokeDasharray="4 10"
    />

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.22">
        <path d="M 0 54 L 0 0 L 54 0" stroke="#22d3ee" strokeWidth="1.2" />
        <path d="M 10 30 L 10 10 L 30 10" stroke="#c084fc" strokeWidth="0.9" />
      </g>
    ))}

    <g fill="#cffafe">
      {[
        [150, 120, 1.1, 0.18],
        [420, 90, 1.2, 0.14],
        [980, 130, 1.1, 0.16],
        [1280, 220, 1.3, 0.2],
        [190, 680, 1.1, 0.16],
        [1220, 740, 1.2, 0.18],
      ].map(([cx, cy, r, op], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} opacity={op} />
      ))}
    </g>
  </svg>
);

const AnimeBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="an-glow-pink" cx="20%" cy="18%" r="52%">
        <stop offset="0%" stopColor="#ec4899" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="an-glow-blue" cx="84%" cy="82%" r="50%">
        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#an-glow-pink)" />
    <rect width="1440" height="900" fill="url(#an-glow-blue)" />

    <g stroke="#f472b6" strokeOpacity="0.12" strokeWidth="1">
      <line x1="0" y1="120" x2="180" y2="0" />
      <line x1="1260" y1="900" x2="1440" y2="780" stroke="#38bdf8" />
    </g>

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.22">
        <path d="M 0 56 L 0 0 L 56 0" stroke="#f472b6" strokeWidth="1.4" />
        <path d="M 10 34 L 10 10 L 34 10" stroke="#38bdf8" strokeWidth="1" />
      </g>
    ))}
  </svg>
);

const TurkishBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="tr-iznik-glow" cx="50%" cy="20%" r="58%">
        <stop offset="0%" stopColor="#0891b2" stopOpacity="0.15" />
        <stop offset="55%" stopColor="#0c2d48" stopOpacity="0.07" />
        <stop offset="100%" stopColor="#041220" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#tr-iznik-glow)" />

    <rect
      x="24"
      y="24"
      width="1392"
      height="852"
      rx="14"
      stroke="#fbbf24"
      strokeOpacity="0.18"
      strokeWidth="1"
    />
    <rect
      x="32"
      y="32"
      width="1376"
      height="836"
      rx="10"
      stroke="#06b6d4"
      strokeOpacity="0.12"
      strokeWidth="0.9"
    />

    {[
      [24, 24],
      [1416, 24],
      [24, 876],
      [1416, 876],
    ].map(([cx, cy], idx) => (
      <g key={idx} transform={`translate(${cx}, ${cy})`} opacity="0.18">
        <rect x="-32" y="-32" width="64" height="64" stroke="#fbbf24" strokeWidth="1" />
        <rect
          x="-32"
          y="-32"
          width="64"
          height="64"
          transform="rotate(45)"
          stroke="#06b6d4"
          strokeWidth="1"
        />
      </g>
    ))}
  </svg>
);

const PixelBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    shapeRendering="crispEdges"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <pattern id="px-grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" stroke="#4ade80" strokeOpacity="0.08" strokeWidth="1" />
      </pattern>
      <radialGradient id="px-crt-glow" cx="50%" cy="35%" r="58%">
        <stop offset="0%" stopColor="#22c55e" stopOpacity="0.11" />
        <stop offset="100%" stopColor="#111827" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#px-crt-glow)" />
    <rect width="1440" height="900" fill="url(#px-grid)" />

    <rect x="24" y="24" width="1392" height="852" stroke="#4ade80" strokeOpacity="0.18" strokeWidth="1.5" />

    {[
      'translate(24, 24)',
      'translate(1416, 24) scale(-1, 1)',
      'translate(24, 876) scale(1, -1)',
      'translate(1416, 876) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.22">
        <path d="M 0 48 L 0 0 L 48 0" stroke="#facc15" strokeWidth="2" />
        <rect x="8" y="8" width="6" height="6" fill="#4ade80" />
      </g>
    ))}
  </svg>
);

const SCENE_BY_THEME: Record<ThemeId, React.FC> = {
  emerald: EmeraldBackdrop,
  wood: WoodBackdrop,
  whiskey: WhiskeyBackdrop,
  cowboy: CowboyBackdrop,
  space: SpaceBackdrop,
  anime: AnimeBackdrop,
  turkish: TurkishBackdrop,
  pixel: PixelBackdrop,
};

export const ThemeBackdrop: React.FC = () => {
  const { themeId } = useTheme();
  const Scene = SCENE_BY_THEME[themeId] ?? EmeraldBackdrop;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <Scene />
      {/* Clean studio vignette so boards and cards take center stage */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 48%, rgba(2,6,23,0.46) 100%)',
        }}
      />
    </div>
  );
};

export default ThemeBackdrop;
