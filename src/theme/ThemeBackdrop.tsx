import React from 'react';
import { useTheme } from './ThemeContext';
import type { ThemeId } from './themes';

const BACKDROP_STYLES = `
@keyframes tb-float-slow {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(6px, -10px, 0) rotate(6deg); }
}
@keyframes tb-smoke-rise {
  0% { transform: translate3d(0, 12px, 0) scaleX(0.96); opacity: 0.25; }
  50% { transform: translate3d(-6px, -8px, 0) scaleX(1.04); opacity: 0.52; }
  100% { transform: translate3d(4px, -28px, 0) scaleX(0.98); opacity: 0.18; }
}
@keyframes tb-twinkle {
  0%, 100% { opacity: 0.35; }
  50% { opacity: 0.95; }
}
@media (prefers-reduced-motion: reduce) {
  .tb-anim { animation: none !important; }
}
`;

const EmeraldBackdrop: React.FC = () => (
  <svg
    className="h-full w-full"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="em-glow-top" cx="50%" cy="15%" r="60%">
        <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
        <stop offset="55%" stopColor="#064e3b" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="em-gold-corner" cx="0%" cy="0%" r="100%">
        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="em-filigree" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.45" />
        <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#b45309" stopOpacity="0.35" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#em-glow-top)" />
    <circle cx="0" cy="0" r="340" fill="url(#em-gold-corner)" />
    <circle cx="1440" cy="900" r="360" fill="url(#em-gold-corner)" />

    {/* Outer fine double gold table border */}
    <rect
      x="22"
      y="22"
      width="1396"
      height="856"
      rx="18"
      stroke="url(#em-filigree)"
      strokeWidth="1.2"
      opacity="0.55"
    />
    <rect
      x="32"
      y="32"
      width="1376"
      height="836"
      rx="12"
      stroke="#fbbf24"
      strokeOpacity="0.18"
      strokeWidth="0.9"
      strokeDasharray="6 6"
    />

    {/* Corner filigree ornaments (4 mirrored corners) */}
    {[
      'translate(22, 22)',
      'translate(1418, 22) scale(-1, 1)',
      'translate(22, 878) scale(1, -1)',
      'translate(1418, 878) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.65">
        <path
          d="M 0 110 C 0 42, 42 0, 110 0 M 14 82 C 16 38, 38 16, 82 14"
          stroke="url(#em-filigree)"
          strokeWidth="1.5"
        />
        <path
          d="M 18 18 C 36 18, 42 36, 26 42 C 14 46, 12 28, 24 24"
          stroke="#fde68a"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <circle cx="14" cy="14" r="3.5" fill="#fbbf24" fillOpacity="0.48" />
        <polygon points="48,14 54,20 48,26 42,20" fill="#fbbf24" fillOpacity="0.28" />
        <polygon points="14,48 20,54 14,60 8,54" fill="#fbbf24" fillOpacity="0.28" />
      </g>
    ))}

    {/* Subtle golden felt dust sparkles */}
    <g fill="#fde68a">
      <circle className="tb-anim" style={{ animation: 'tb-twinkle 5s ease-in-out infinite' }} cx="240" cy="160" r="1.5" opacity="0.35" />
      <circle className="tb-anim" style={{ animation: 'tb-twinkle 6.5s ease-in-out 1s infinite' }} cx="1190" cy="180" r="1.8" opacity="0.3" />
      <circle className="tb-anim" style={{ animation: 'tb-twinkle 5.8s ease-in-out 2s infinite' }} cx="180" cy="720" r="1.4" opacity="0.28" />
      <circle className="tb-anim" style={{ animation: 'tb-twinkle 7s ease-in-out 0.5s infinite' }} cx="1260" cy="740" r="1.6" opacity="0.32" />
    </g>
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
      <radialGradient id="wd-grain-light" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#d4a373" stopOpacity="0.18" />
        <stop offset="55%" stopColor="#7f4f24" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#1c0f0a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="wd-brass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#f5ebe0" stopOpacity="0.42" />
        <stop offset="50%" stopColor="#d4a373" stopOpacity="0.25" />
        <stop offset="100%" stopColor="#9c6644" stopOpacity="0.35" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#wd-grain-light)" />

    {/* Organic wood-grain light contour lines */}
    <g stroke="#d4a373" strokeOpacity="0.09" strokeWidth="1.2">
      <path d="M -40 160 Q 380 110, 760 175 T 1500 140" />
      <path d="M -40 240 Q 420 205, 810 250 T 1500 220" />
      <path d="M -40 670 Q 360 720, 780 660 T 1500 710" />
      <path d="M -40 760 Q 430 810, 860 740 T 1500 790" />
    </g>

    {/* Brass marquetry frame */}
    <rect x="26" y="26" width="1388" height="848" rx="10" stroke="url(#wd-brass)" strokeWidth="1.4" opacity="0.5" />
    <rect x="38" y="38" width="1364" height="824" rx="6" stroke="#b08968" strokeOpacity="0.2" strokeWidth="0.9" />

    {/* Marquetry geometric diamond corner inlays */}
    {[
      'translate(26, 26)',
      'translate(1414, 26) scale(-1, 1)',
      'translate(26, 874) scale(1, -1)',
      'translate(1414, 874) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.58">
        <polygon points="0,0 115,0 0,115" fill="#d4a373" fillOpacity="0.06" />
        <polygon points="12,12 72,12 42,42 12,72" stroke="url(#wd-brass)" strokeWidth="1.2" />
        <polygon points="24,24 54,24 38,38 24,54" fill="#d4a373" fillOpacity="0.22" />
        <line x1="0" y1="92" x2="92" y2="0" stroke="#f5ebe0" strokeOpacity="0.26" strokeWidth="1" />
        <rect x="78" y="8" width="8" height="8" transform="rotate(45 82 12)" fill="#d4a373" fillOpacity="0.4" />
        <rect x="8" y="78" width="8" height="8" transform="rotate(45 12 82)" fill="#d4a373" fillOpacity="0.4" />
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
      <radialGradient id="wh-candle-left" cx="15%" cy="78%" r="48%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.24" />
        <stop offset="45%" stopColor="#b45309" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#1a0f0a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="wh-amber-top" cx="84%" cy="18%" r="42%">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.14" />
        <stop offset="55%" stopColor="#92400e" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#1a0f0a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="wh-smoke" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.24" />
        <stop offset="55%" stopColor="#d97706" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#fef3c7" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="wh-deco" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#b45309" stopOpacity="0.3" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#wh-candle-left)" />
    <rect width="1440" height="900" fill="url(#wh-amber-top)" />

    {/* Art Deco stepped corner lines */}
    {[
      'translate(20, 20)',
      'translate(1420, 20) scale(-1, 1)',
      'translate(20, 880) scale(1, -1)',
      'translate(1420, 880) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.6">
        <path d="M 0 130 L 0 0 L 130 0" stroke="url(#wh-deco)" strokeWidth="1.5" />
        <path d="M 14 108 L 14 28 L 28 28 L 28 14 L 108 14" stroke="#f59e0b" strokeOpacity="0.38" strokeWidth="1.1" />
        <path d="M 0 70 L 40 70 L 70 40 L 70 0" stroke="#fde68a" strokeOpacity="0.22" strokeWidth="1" />
        <line x1="0" y1="0" x2="54" y2="54" stroke="#fde68a" strokeOpacity="0.3" strokeWidth="1" />
        <polygon points="56,56 64,52 60,64" fill="#fbbf24" fillOpacity="0.35" />
      </g>
    ))}

    {/* Rising cigar smoke ribbons (left & right ambient wisps) */}
    <g className="tb-anim" style={{ animation: 'tb-smoke-rise 11s ease-in-out infinite' }}>
      <path
        d="M 135 880 C 110 780, 185 710, 145 610 C 105 510, 195 430, 140 315 C 100 230, 165 160, 130 85"
        stroke="url(#wh-smoke)"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.26"
      />
      <path
        d="M 155 880 C 185 790, 115 695, 165 590 C 205 505, 120 410, 172 300 C 200 240, 150 175, 165 110"
        stroke="url(#wh-smoke)"
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.32"
      />
    </g>
    <g className="tb-anim" style={{ animation: 'tb-smoke-rise 14s ease-in-out 2s infinite' }}>
      <path
        d="M 1305 890 C 1335 770, 1255 680, 1295 570 C 1330 475, 1245 390, 1295 270"
        stroke="url(#wh-smoke)"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.18"
      />
    </g>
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
      <radialGradient id="cw-sunset" cx="50%" cy="62%" r="60%">
        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
        <stop offset="48%" stopColor="#b45309" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#27130a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="cw-mesa" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7c2d12" stopOpacity="0.26" />
        <stop offset="100%" stopColor="#27130a" stopOpacity="0.45" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#cw-sunset)" />

    {/* Distant sunset ring */}
    <circle cx="720" cy="610" r="190" fill="#f59e0b" fillOpacity="0.06" stroke="#facc15" strokeOpacity="0.12" strokeWidth="1.2" />

    {/* Crimson Canyon / Mesa Silhouette along bottom */}
    <path
      d="M 0 900 L 0 740 L 120 740 L 165 680 L 290 680 L 340 755 L 480 755 L 540 790 L 890 790 L 950 730 L 1060 730 L 1110 660 L 1245 660 L 1295 735 L 1440 735 L 1440 900 Z"
      fill="url(#cw-mesa)"
    />
    <path
      d="M 0 900 L 0 810 L 230 810 L 290 835 L 620 835 L 700 815 L 1050 815 L 1140 785 L 1440 785 L 1440 900 Z"
      fill="#431407"
      fillOpacity="0.38"
    />

    {/* Sheriff Star watermark (top-right subtle emblem) */}
    <g transform="translate(1240, 145) scale(1.15)" opacity="0.16">
      <circle cx="0" cy="0" r="68" stroke="#facc15" strokeWidth="1.5" strokeDasharray="4 4" />
      <polygon
        points="0,-58 14,-18 56,-18 22,8 35,48 0,24 -35,48 -22,8 -56,-18 -14,-18"
        stroke="#facc15"
        strokeWidth="2"
        fill="#f59e0b"
        fillOpacity="0.14"
      />
      {[
        [0, -61],
        [59, -19],
        [37, 50],
        [-37, 50],
        [-59, -19],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="5" fill="#facc15" />
      ))}
    </g>

    {/* Western leather-stitched corner ornaments */}
    {[
      'translate(22, 22)',
      'translate(1418, 22) scale(-1, 1)',
      'translate(22, 878) scale(1, -1)',
      'translate(1418, 878) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.52">
        <path d="M 0 92 L 0 12 Q 0 0 12 0 L 92 0" stroke="#f59e0b" strokeOpacity="0.5" strokeWidth="1.4" />
        <path d="M 10 80 L 10 18 Q 10 10 18 10 L 80 10" stroke="#fef3c7" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="5 4" />
        <path d="M 20 20 Q 44 20 44 44 Q 20 44 20 20 Z" stroke="#facc15" strokeOpacity="0.4" strokeWidth="1.1" />
        <circle cx="16" cy="16" r="3" fill="#f59e0b" fillOpacity="0.5" />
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
      <radialGradient id="sp-nebula-cyan" cx="22%" cy="24%" r="48%">
        <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.18" />
        <stop offset="50%" stopColor="#1e1b4b" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#050816" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="sp-nebula-purple" cx="80%" cy="74%" r="48%">
        <stop offset="0%" stopColor="#c084fc" stopOpacity="0.18" />
        <stop offset="55%" stopColor="#4c1d95" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#050816" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="sp-planet" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#312e81" stopOpacity="0.25" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#sp-nebula-cyan)" />
    <rect width="1440" height="900" fill="url(#sp-nebula-purple)" />

    {/* HUD subtle coordinate grid & reticles */}
    <g stroke="#22d3ee" strokeOpacity="0.09" strokeWidth="0.9">
      <line x1="0" y1="180" x2="1440" y2="180" strokeDasharray="3 9" />
      <line x1="0" y1="720" x2="1440" y2="720" strokeDasharray="3 9" />
      <line x1="240" y1="0" x2="240" y2="900" strokeDasharray="3 9" />
      <line x1="1200" y1="0" x2="1200" y2="900" strokeDasharray="3 9" />
    </g>

    {/* HUD Corner brackets */}
    {[
      'translate(22, 22)',
      'translate(1418, 22) scale(-1, 1)',
      'translate(22, 878) scale(1, -1)',
      'translate(1418, 878) scale(-1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.52">
        <path d="M 0 64 L 0 0 L 64 0" stroke="#22d3ee" strokeWidth="1.5" />
        <path d="M 10 38 L 10 10 L 38 10" stroke="#c084fc" strokeOpacity="0.65" strokeWidth="1" />
        <circle cx="10" cy="10" r="2.2" fill="#22d3ee" />
      </g>
    ))}

    {/* Ringed Planet top-right */}
    <g transform="translate(1225, 165)" opacity="0.45">
      <circle cx="0" cy="0" r="54" fill="url(#sp-planet)" stroke="#22d3ee" strokeOpacity="0.35" strokeWidth="1" />
      <ellipse
        cx="0"
        cy="0"
        rx="105"
        ry="24"
        transform="rotate(-18)"
        stroke="#e879f9"
        strokeOpacity="0.45"
        strokeWidth="1.6"
      />
      <ellipse
        cx="0"
        cy="0"
        rx="88"
        ry="18"
        transform="rotate(-18)"
        stroke="#22d3ee"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeDasharray="6 4"
      />
    </g>

    {/* Starfield */}
    <g fill="#cffafe">
      {[
        [110, 95, 1.5, 0.7],
        [290, 140, 1.1, 0.45],
        [430, 82, 1.8, 0.65],
        [620, 120, 1.2, 0.4],
        [870, 75, 1.6, 0.6],
        [1020, 155, 1.2, 0.5],
        [1340, 320, 1.5, 0.55],
        [160, 410, 1.3, 0.45],
        [95, 630, 1.7, 0.65],
        [340, 790, 1.2, 0.45],
        [580, 820, 1.6, 0.5],
        [890, 770, 1.3, 0.4],
        [1140, 815, 1.9, 0.65],
        [1330, 690, 1.2, 0.5],
      ].map(([cx, cy, r, op], i) => (
        <circle
          key={i}
          className="tb-anim"
          style={{ animation: `tb-twinkle ${4 + (i % 4)}s ease-in-out ${(i % 5) * 0.6}s infinite` }}
          cx={cx}
          cy={cy}
          r={r}
          opacity={op}
        />
      ))}
    </g>

    {/* 4-point star sparkles */}
    <g fill="#e879f9" opacity="0.55">
      <path d="M 190 250 L 193 259 L 202 262 L 193 265 L 190 274 L 187 265 L 178 262 L 187 259 Z" />
      <path d="M 1290 540 L 1293 548 L 1301 551 L 1293 554 L 1290 562 L 1287 554 L 1279 551 L 1287 548 Z" />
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
      <radialGradient id="an-glow-pink" cx="18%" cy="18%" r="55%">
        <stop offset="0%" stopColor="#ec4899" stopOpacity="0.22" />
        <stop offset="55%" stopColor="#4c1d95" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="an-glow-blue" cx="85%" cy="82%" r="50%">
        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
      <pattern id="an-halftone" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="1.2" fill="#f472b6" fillOpacity="0.14" />
      </pattern>
    </defs>

    <rect width="1440" height="900" fill="url(#an-glow-pink)" />
    <rect width="1440" height="900" fill="url(#an-glow-blue)" />
    <rect width="1440" height="320" fill="url(#an-halftone)" opacity="0.5" />

    {/* Manga speed lines radiating from top-left and bottom-right corners */}
    <g stroke="#f472b6" strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round">
      <line x1="0" y1="0" x2="280" y2="55" />
      <line x1="0" y1="0" x2="230" y2="115" />
      <line x1="0" y1="0" x2="175" y2="185" />
      <line x1="0" y1="0" x2="105" y2="245" />
      <line x1="0" y1="0" x2="45" y2="290" />
    </g>
    <g stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="1.4" strokeLinecap="round">
      <line x1="1440" y1="900" x2="1150" y2="835" />
      <line x1="1440" y1="900" x2="1205" y2="775" />
      <line x1="1440" y1="900" x2="1265" y2="710" />
      <line x1="1440" y1="900" x2="1335" y2="650" />
      <line x1="1440" y1="900" x2="1395" y2="600" />
    </g>

    {/* Floating Sakura Petals */}
    {[
      { x: 165, y: 155, rot: -22, scale: 1.0, color: '#f472b6', dur: '7s' },
      { x: 340, y: 95, rot: 35, scale: 0.8, color: '#fbcfe8', dur: '8.5s' },
      { x: 1180, y: 140, rot: 18, scale: 1.15, color: '#f472b6', dur: '7.5s' },
      { x: 1310, y: 270, rot: -40, scale: 0.85, color: '#fdf2f8', dur: '9s' },
      { x: 120, y: 660, rot: 28, scale: 0.95, color: '#f472b6', dur: '8s' },
      { x: 265, y: 780, rot: -15, scale: 0.75, color: '#38bdf8', dur: '10s' },
      { x: 1140, y: 735, rot: 42, scale: 1.05, color: '#fbcfe8', dur: '7.8s' },
      { x: 960, y: 125, rot: -30, scale: 0.7, color: '#fbcfe8', dur: '9.2s' },
    ].map((petal, idx) => (
      <g
        key={idx}
        transform={`translate(${petal.x}, ${petal.y}) rotate(${petal.rot}) scale(${petal.scale})`}
        opacity="0.46"
      >
        <path
          className="tb-anim"
          style={{ animation: `tb-float-slow ${petal.dur} ease-in-out ${idx * 0.4}s infinite` }}
          d="M 0 -14 C 9 -8, 12 4, 0 14 C -12 4, -9 -8, 0 -14 M -2 -12 L 0 -6 L 2 -12"
          fill={petal.color}
          stroke="#fdf2f8"
          strokeOpacity="0.45"
          strokeWidth="0.9"
        />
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
      <radialGradient id="tr-iznik-glow" cx="50%" cy="22%" r="60%">
        <stop offset="0%" stopColor="#0891b2" stopOpacity="0.2" />
        <stop offset="55%" stopColor="#0c2d48" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#041220" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="tr-tezhip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.52" />
        <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#d97706" stopOpacity="0.45" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#tr-iznik-glow)" />

    {/* Gold Tezhip outer & inner border lines */}
    <rect x="20" y="20" width="1400" height="860" rx="14" stroke="url(#tr-tezhip)" strokeWidth="1.4" opacity="0.62" />
    <rect x="30" y="30" width="1380" height="840" rx="9" stroke="#06b6d4" strokeOpacity="0.28" strokeWidth="1" />

    {/* Iznik Tile 8-pointed Star Corner Medallions */}
    {[
      [20, 20],
      [1420, 20],
      [20, 880],
      [1420, 880],
    ].map(([cx, cy], idx) => (
      <g key={idx} transform={`translate(${cx}, ${cy})`} opacity="0.55">
        <circle cx="0" cy="0" r="88" stroke="url(#tr-tezhip)" strokeWidth="1.3" fill="#0891b2" fillOpacity="0.08" />
        <circle cx="0" cy="0" r="68" stroke="#06b6d4" strokeOpacity="0.42" strokeWidth="1" strokeDasharray="4 4" />
        <rect x="-42" y="-42" width="84" height="84" stroke="url(#tr-tezhip)" strokeWidth="1.2" />
        <rect x="-42" y="-42" width="84" height="84" transform="rotate(45)" stroke="url(#tr-tezhip)" strokeWidth="1.2" />
        <circle cx="0" cy="0" r="18" fill="#dc2626" fillOpacity="0.25" stroke="#fbbf24" strokeOpacity="0.55" strokeWidth="1.2" />
      </g>
    ))}

    {/* Anatolian Tulip (Lale) & Rumi Motif watermark at top-center & bottom-center */}
    {[
      'translate(720, 74)',
      'translate(720, 826) scale(1, -1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} opacity="0.42">
        {/* Stylized Tulip */}
        <path
          d="M 0 -28 C 12 -14, 14 4, 0 14 C -14 4, -12 -14, 0 -28 Z"
          fill="#dc2626"
          fillOpacity="0.26"
          stroke="#fbbf24"
          strokeWidth="1.2"
        />
        <path
          d="M -14 6 C -18 -10, -8 -20, -2 -16 M 14 6 C 18 -10, 8 -20, 2 -16"
          stroke="#06b6d4"
          strokeWidth="1.3"
        />
        {/* Rumi side curls */}
        <path
          d="M -18 10 C -45 10, -68 -6, -96 4 C -112 10, -104 22, -90 16"
          stroke="url(#tr-tezhip)"
          strokeWidth="1.3"
        />
        <path
          d="M 18 10 C 45 10, 68 -6, 96 4 C 112 10, 104 22, 90 16"
          stroke="url(#tr-tezhip)"
          strokeWidth="1.3"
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
        <path d="M 40 0 L 0 0 0 40" stroke="#4ade80" strokeOpacity="0.09" strokeWidth="1" />
      </pattern>
      <radialGradient id="px-crt-glow" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#22c55e" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#111827" stopOpacity="0" />
      </radialGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#px-crt-glow)" />
    <rect width="1440" height="900" fill="url(#px-grid)" />

    {/* Retro arcade frame border */}
    <rect x="20" y="20" width="1400" height="860" stroke="#4ade80" strokeOpacity="0.32" strokeWidth="2" />
    <rect x="28" y="28" width="1384" height="844" stroke="#facc15" strokeOpacity="0.16" strokeWidth="2" />

    {/* 8-bit Pixel Clouds */}
    {[
      { x: 110, y: 120, scale: 1 },
      { x: 1140, y: 160, scale: 0.9 },
    ].map((cloud, idx) => (
      <g key={idx} transform={`translate(${cloud.x}, ${cloud.y}) scale(${cloud.scale})`} fill="#d1fae5" fillOpacity="0.12">
        <rect x="24" y="0" width="48" height="12" />
        <rect x="12" y="12" width="84" height="12" />
        <rect x="0" y="24" width="108" height="16" />
      </g>
    ))}

    {/* 8-bit Pixel Hearts */}
    {[
      { x: 120, y: 740, color: '#ef4444' },
      { x: 1265, y: 740, color: '#ef4444' },
    ].map((heart, idx) => (
      <g key={idx} transform={`translate(${heart.x}, ${heart.y})`} fill={heart.color} fillOpacity="0.28">
        <rect x="8" y="0" width="16" height="8" />
        <rect x="32" y="0" width="16" height="8" />
        <rect x="0" y="8" width="56" height="16" />
        <rect x="8" y="24" width="40" height="8" />
        <rect x="16" y="32" width="24" height="8" />
        <rect x="24" y="40" width="8" height="8" />
      </g>
    ))}

    {/* 8-bit Pixel Stars */}
    {[
      { x: 290, y: 95, color: '#facc15' },
      { x: 720, y: 65, color: '#4ade80' },
      { x: 1080, y: 90, color: '#facc15' },
      { x: 240, y: 520, color: '#4ade80' },
      { x: 1210, y: 490, color: '#facc15' },
      { x: 460, y: 800, color: '#facc15' },
      { x: 960, y: 810, color: '#4ade80' },
    ].map((star, idx) => (
      <g
        key={idx}
        transform={`translate(${star.x}, ${star.y})`}
        fill={star.color}
        fillOpacity="0.34"
        className="tb-anim"
        style={{ animation: `tb-twinkle ${3.5 + (idx % 3)}s steps(2, end) ${idx * 0.4}s infinite` }}
      >
        <rect x="6" y="0" width="4" height="16" />
        <rect x="0" y="6" width="16" height="4" />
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
      <style>{BACKDROP_STYLES}</style>
      <Scene />
    </div>
  );
};

export default ThemeBackdrop;
