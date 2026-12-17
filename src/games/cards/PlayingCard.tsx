import React from 'react';
import { Card, isRedSuit, suitSymbol } from './cardEngine';
import { useTheme } from '../../theme/ThemeContext';
import { ThemeId } from '../../theme/themes';

export interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  disabled?: boolean;
  small?: boolean;
  animate?: boolean;
  className?: string;
  onClick?: () => void;
}

interface CardFaceThemeStyle {
  containerBg: string;
  borderDefault: string;
  borderSelected: string;
  redSuitColor: string;
  blackSuitColor: string;
  innerFrameClass?: string;
  rankFontFamily?: string;
}

const CARD_FACE_STYLES: Record<ThemeId, CardFaceThemeStyle> = {
  emerald: {
    containerBg: 'bg-white',
    borderDefault: 'ring-1 ring-slate-300 shadow-md',
    borderSelected: 'ring-3 ring-amber-400 -translate-y-2.5 shadow-lg shadow-amber-500/30',
    redSuitColor: 'text-rose-600',
    blackSuitColor: 'text-slate-900',
    innerFrameClass: 'border border-emerald-900/10',
  },
  wood: {
    containerBg: 'bg-[#fbf5e9]',
    borderDefault: 'ring-1 ring-[#b08968] border border-[#d4a373]/70 shadow-md shadow-amber-950/30',
    borderSelected: 'ring-3 ring-amber-400 -translate-y-2.5 shadow-lg shadow-amber-500/35',
    redSuitColor: 'text-[#9f1239]',
    blackSuitColor: 'text-[#2c1810]',
    innerFrameClass: 'border border-[#b08968]/35',
    rankFontFamily: '"Playfair Display", Georgia, serif',
  },
  whiskey: {
    containerBg: 'bg-[#fdf8ec]',
    borderDefault: 'ring-1 ring-[#92400e]/85 border border-[#b45309]/60 shadow-md shadow-black/45',
    borderSelected: 'ring-3 ring-amber-400 -translate-y-2.5 shadow-lg shadow-amber-500/40',
    redSuitColor: 'text-[#991b1b]',
    blackSuitColor: 'text-[#1c0f0a]',
    innerFrameClass: 'border border-[#b45309]/35',
    rankFontFamily: '"Cinzel", Georgia, serif',
  },
  cowboy: {
    containerBg: 'bg-[#fbf5e9]',
    borderDefault: 'ring-1 ring-[#9a3412]/80 border border-[#b45309]/60 shadow-md shadow-amber-950/35',
    borderSelected: 'ring-3 ring-amber-400 -translate-y-2.5 shadow-lg shadow-amber-500/35',
    redSuitColor: 'text-[#b91c1c]',
    blackSuitColor: 'text-[#27130a]',
    innerFrameClass: 'border border-dashed border-[#b45309]/40',
  },
  space: {
    containerBg: 'bg-gradient-to-br from-slate-900 via-[#0d152d] to-slate-950',
    borderDefault: 'ring-1 ring-cyan-400/60 shadow-[0_0_12px_rgba(6,182,212,0.22)]',
    borderSelected: 'ring-2 ring-cyan-300 -translate-y-2.5 shadow-[0_0_16px_rgba(34,211,238,0.55)]',
    redSuitColor: 'text-rose-400 drop-shadow-[0_0_4px_rgba(251,113,133,0.45)]',
    blackSuitColor: 'text-cyan-100 drop-shadow-[0_0_4px_rgba(165,243,252,0.35)]',
    innerFrameClass: 'border border-cyan-400/25',
    rankFontFamily: '"Orbitron", ui-sans-serif, sans-serif',
  },
  anime: {
    containerBg: 'bg-[#fff5fa]',
    borderDefault: 'border-2 border-slate-950 shadow-[3px_3px_0_#ec4899]',
    borderSelected: 'border-2 border-slate-950 ring-2 ring-sky-400 -translate-y-2.5 shadow-[4px_4px_0_#38bdf8]',
    redSuitColor: 'text-pink-600',
    blackSuitColor: 'text-indigo-950',
    innerFrameClass: 'border border-sky-400/35',
    rankFontFamily: '"Orbitron", ui-sans-serif, sans-serif',
  },
  turkish: {
    containerBg: 'bg-[#fdf9ef]',
    borderDefault: 'ring-1 ring-[#0891b2]/70 border border-[#d97706]/55 shadow-md shadow-sky-950/25',
    borderSelected: 'ring-3 ring-amber-400 -translate-y-2.5 shadow-lg shadow-amber-500/35',
    redSuitColor: 'text-[#b91c1c]',
    blackSuitColor: 'text-[#0c2d48]',
    innerFrameClass: 'border border-[#0891b2]/35',
    rankFontFamily: '"Cinzel", Georgia, serif',
  },
  pixel: {
    containerBg: 'bg-[#fefce8]',
    borderDefault: 'border-2 border-black shadow-[3px_3px_0_#000]',
    borderSelected: 'border-2 border-black ring-2 ring-yellow-400 -translate-y-2.5 shadow-[3px_3px_0_#facc15]',
    redSuitColor: 'text-red-600',
    blackSuitColor: 'text-slate-950',
    rankFontFamily: '"Silkscreen", monospace',
  },
};

interface CardBackShellConfig {
  outerClass: string;
  selectedClass: string;
  defaultRingClass: string;
  outerStyle?: React.CSSProperties;
}

const CARD_BACK_SHELLS: Record<ThemeId, CardBackShellConfig> = {
  emerald: {
    outerClass: 'bg-gradient-to-br from-emerald-950 via-[#0a243d] to-slate-950 shadow-md',
    selectedClass: 'ring-2 ring-amber-400 -translate-y-2',
    defaultRingClass: 'ring-1 ring-amber-300/30',
  },
  wood: {
    outerClass: 'shadow-md shadow-black/45',
    selectedClass: 'ring-2 ring-amber-400 -translate-y-2',
    defaultRingClass: 'ring-1 ring-[#d4a373]/45',
    outerStyle: {
      background:
        'repeating-linear-gradient(168deg, rgba(255,220,180,0.04) 0px, rgba(255,220,180,0.04) 2px, transparent 2px, transparent 7px), linear-gradient(155deg, #2b1810 0%, #58341e 38%, #3b2112 72%, #24130c 100%)',
    },
  },
  whiskey: {
    outerClass: 'shadow-md shadow-black/60',
    selectedClass: 'ring-2 ring-amber-400 -translate-y-2',
    defaultRingClass: 'ring-1 ring-amber-500/40',
    outerStyle: {
      background:
        'radial-gradient(rgba(251,191,36,0.06) 1px, transparent 1px), linear-gradient(150deg, #160b07 0%, #2d160c 48%, #1a0c07 100%)',
      backgroundSize: '5px 5px, 100% 100%',
    },
  },
  cowboy: {
    outerClass: 'shadow-md shadow-black/45',
    selectedClass: 'ring-2 ring-amber-400 -translate-y-2',
    defaultRingClass: 'ring-1 ring-amber-400/40',
    outerStyle: {
      background:
        'radial-gradient(circle at center, rgba(254,243,199,0.12) 1px, transparent 1px), linear-gradient(145deg, #431407 0%, #7f1d1d 50%, #5c2010 100%)',
      backgroundSize: '8px 8px, 100% 100%',
    },
  },
  space: {
    outerClass: 'shadow-[0_0_12px_rgba(6,182,212,0.28)]',
    selectedClass: 'ring-2 ring-cyan-300 -translate-y-2 shadow-[0_0_16px_rgba(34,211,238,0.6)]',
    defaultRingClass: 'ring-1 ring-cyan-400/45',
    outerStyle: {
      background:
        'radial-gradient(circle at 22% 20%, rgba(168,85,247,0.26), transparent 48%), radial-gradient(circle at 80% 80%, rgba(6,182,212,0.22), transparent 50%), linear-gradient(160deg, #050816 0%, #0f1333 55%, #050816 100%)',
    },
  },
  anime: {
    outerClass: 'border-2 border-slate-950 shadow-[3px_3px_0_#ec4899]',
    selectedClass: 'ring-2 ring-sky-400 -translate-y-2 shadow-[4px_4px_0_#38bdf8]',
    defaultRingClass: '',
    outerStyle: {
      background:
        'radial-gradient(rgba(255,255,255,0.22) 1.1px, transparent 1.1px), linear-gradient(145deg, #2e1065 0%, #831843 52%, #ec4899 100%)',
      backgroundSize: '5px 5px, 100% 100%',
    },
  },
  turkish: {
    outerClass: 'shadow-md shadow-sky-950/50',
    selectedClass: 'ring-2 ring-amber-400 -translate-y-2',
    defaultRingClass: 'ring-1 ring-amber-400/45',
    outerStyle: {
      background: 'linear-gradient(160deg, #0c2d48 0%, #0e7490 52%, #0c2d48 100%)',
    },
  },
  pixel: {
    outerClass: 'border-2 border-black shadow-[3px_3px_0_#000]',
    selectedClass: 'ring-2 ring-yellow-400 -translate-y-2 shadow-[3px_3px_0_#facc15]',
    defaultRingClass: '',
    outerStyle: {
      backgroundColor: '#111827',
      backgroundImage:
        'linear-gradient(45deg, #1f2937 25%, transparent 25%), linear-gradient(-45deg, #1f2937 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1f2937 75%), linear-gradient(-45deg, transparent 75%, #1f2937 75%)',
      backgroundSize: '8px 8px',
      backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
    },
  },
};

const CardBackArt: React.FC<{ themeId: ThemeId; small: boolean }> = ({ themeId, small }) => {
  switch (themeId) {
    case 'emerald':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-amber-300/45 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.16)_1px,transparent_1px)] bg-[length:6px_6px] flex items-center justify-center relative">
          <svg
            viewBox="0 0 60 88"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <polygon
              points="30,6 54,44 30,82 6,44"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <polygon
              points="30,13 48,44 30,75 12,44"
              fill="none"
              stroke="#10b981"
              strokeOpacity="0.4"
              strokeWidth="1"
            />
          </svg>
          <span
            className={`relative text-amber-300/85 font-bold drop-shadow-[0_0_4px_rgba(251,191,36,0.35)] ${
              small ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
            }`}
          >
            ✦
          </span>
        </div>
      );

    case 'wood':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-[#d4a373]/55 flex items-center justify-center relative bg-black/15">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <rect
              x="4"
              y="4"
              width="52"
              height="80"
              rx="3"
              fill="none"
              stroke="#d4a373"
              strokeOpacity="0.5"
              strokeWidth="1"
            />
            {/* Corner brass studs */}
            <circle cx="8" cy="8" r="1.5" fill="#e6ccb2" fillOpacity="0.7" />
            <circle cx="52" cy="8" r="1.5" fill="#e6ccb2" fillOpacity="0.7" />
            <circle cx="8" cy="80" r="1.5" fill="#e6ccb2" fillOpacity="0.7" />
            <circle cx="52" cy="80" r="1.5" fill="#e6ccb2" fillOpacity="0.7" />
            {/* Carved brass medallion */}
            <circle
              cx="30"
              cy="44"
              r="16"
              fill="#3b2112"
              fillOpacity="0.65"
              stroke="#d4a373"
              strokeWidth="1.5"
            />
            <circle
              cx="30"
              cy="44"
              r="12"
              fill="none"
              stroke="#e6ccb2"
              strokeOpacity="0.65"
              strokeWidth="0.9"
              strokeDasharray="2 2"
            />
            <polygon
              points="30,30 33.5,40.5 44,44 33.5,47.5 30,58 26.5,47.5 16,44 26.5,40.5"
              fill="#d4a373"
              fillOpacity="0.9"
            />
            <circle cx="30" cy="44" r="2.8" fill="#3b2112" stroke="#f5ebe0" strokeWidth="0.8" />
          </svg>
        </div>
      );

    case 'whiskey':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-amber-500/50 flex items-center justify-center relative bg-black/25">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Art Deco stepped border */}
            <path
              d="M10 4 H50 L56 10 V78 L50 84 H10 L4 78 V10 Z"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.55"
              strokeWidth="1.1"
            />
            <path
              d="M14 8 H46 L52 14 V74 L46 80 H14 L8 74 V14 Z"
              fill="none"
              stroke="#d97706"
              strokeOpacity="0.4"
              strokeWidth="0.8"
            />
            {/* Art Deco sunburst lines */}
            <line x1="30" y1="10" x2="30" y2="20" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="1" />
            <line x1="30" y1="68" x2="30" y2="78" stroke="#fbbf24" strokeOpacity="0.45" strokeWidth="1" />
            {/* Diamond frame */}
            <polygon
              points="30,22 48,44 30,66 12,44"
              fill="#1c0f0a"
              fillOpacity="0.7"
              stroke="#fbbf24"
              strokeOpacity="0.65"
              strokeWidth="1.1"
            />
            {/* Whiskey rocks glass */}
            <polygon
              points="21,37 33,37 31,52 23,52"
              fill="none"
              stroke="#fde68a"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <polygon points="22.5,44 31.5,44 30.6,51 23.4,51" fill="#d97706" fillOpacity="0.85" />
            <rect
              x="25"
              y="41.5"
              width="4"
              height="4"
              transform="rotate(14 27 43.5)"
              fill="#fef3c7"
              fillOpacity="0.75"
            />
            {/* Cigar & amber ash tip */}
            <line
              x1="28"
              y1="56"
              x2="43"
              y2="46"
              stroke="#b45309"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <line
              x1="28"
              y1="56"
              x2="40"
              y2="48"
              stroke="#fde68a"
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <circle cx="43" cy="46" r="1.4" fill="#fb923c" />
            {/* Subtle smoke curl */}
            <path
              d="M44 43 C46 39, 41 37, 44 33"
              fill="none"
              stroke="#fde68a"
              strokeOpacity="0.5"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );

    case 'cowboy':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-dashed border-amber-300/60 flex items-center justify-center relative bg-black/15">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Bandana corner brackets */}
            <path d="M5 14 L5 5 L14 5" fill="none" stroke="#fde68a" strokeOpacity="0.65" strokeWidth="1.2" />
            <path d="M46 5 L55 5 L55 14" fill="none" stroke="#fde68a" strokeOpacity="0.65" strokeWidth="1.2" />
            <path d="M5 74 L5 83 L14 83" fill="none" stroke="#fde68a" strokeOpacity="0.65" strokeWidth="1.2" />
            <path d="M46 83 L55 83 L55 74" fill="none" stroke="#fde68a" strokeOpacity="0.65" strokeWidth="1.2" />
            {/* Outer badge ring */}
            <circle
              cx="30"
              cy="44"
              r="18"
              fill="#431407"
              fillOpacity="0.55"
              stroke="#f59e0b"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            {/* 5-point Sheriff Star */}
            <polygon
              points="30,27 34.4,37.8 46,38.8 37.2,46.4 39.8,57.8 30,51.6 20.2,57.8 22.8,46.4 14,38.8 25.6,37.8"
              fill="#fbbf24"
              fillOpacity="0.92"
              stroke="#fef3c7"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            {/* Sheriff star ball tips */}
            <circle cx="30" cy="27" r="1.7" fill="#fef3c7" />
            <circle cx="46" cy="38.8" r="1.7" fill="#fef3c7" />
            <circle cx="39.8" cy="57.8" r="1.7" fill="#fef3c7" />
            <circle cx="20.2" cy="57.8" r="1.7" fill="#fef3c7" />
            <circle cx="14" cy="38.8" r="1.7" fill="#fef3c7" />
            <circle cx="30" cy="44" r="4.5" fill="#7c2d12" stroke="#fef3c7" strokeWidth="0.9" />
          </svg>
        </div>
      );

    case 'space':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-cyan-400/35 flex items-center justify-center relative">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Starfield dots */}
            <circle cx="12" cy="14" r="0.9" fill="#cffafe" fillOpacity="0.8" />
            <circle cx="48" cy="17" r="1.1" fill="#e879f9" fillOpacity="0.85" />
            <circle cx="15" cy="70" r="1" fill="#22d3ee" fillOpacity="0.75" />
            <circle cx="47" cy="74" r="0.9" fill="#cffafe" fillOpacity="0.8" />
            <circle cx="30" cy="12" r="0.8" fill="#a855f7" fillOpacity="0.9" />
            {/* HUD corner brackets */}
            <path d="M5 13 V5 H13" fill="none" stroke="#22d3ee" strokeWidth="1.3" />
            <path d="M47 5 H55 V13" fill="none" stroke="#22d3ee" strokeWidth="1.3" />
            <path d="M5 75 V83 H13" fill="none" stroke="#a855f7" strokeWidth="1.3" />
            <path d="M47 83 H55 V75" fill="none" stroke="#a855f7" strokeWidth="1.3" />
            {/* Outer orbital trajectory */}
            <ellipse
              cx="30"
              cy="44"
              rx="20"
              ry="10"
              transform="rotate(-28 30 44)"
              fill="none"
              stroke="#a855f7"
              strokeOpacity="0.75"
              strokeWidth="1.2"
              strokeDasharray="3 2"
            />
            {/* Planet core */}
            <circle
              cx="30"
              cy="44"
              r="10"
              fill="#0f172a"
              stroke="#22d3ee"
              strokeWidth="1.6"
            />
            <path
              d="M22 41 C26 38, 34 38, 38 41"
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.65"
              strokeWidth="1"
            />
            {/* Front bright ring */}
            <ellipse
              cx="30"
              cy="44"
              rx="18"
              ry="6"
              transform="rotate(-18 30 44)"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1.4"
            />
            {/* Orbiting satellite */}
            <circle cx="46" cy="31" r="2.1" fill="#e879f9" />
          </svg>
        </div>
      );

    case 'anime':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-sky-300/75 flex items-center justify-center relative bg-indigo-950/30">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Dynamic comic speed corners */}
            <polygon points="4,4 16,4 4,16" fill="#38bdf8" fillOpacity="0.85" />
            <polygon points="56,84 44,84 56,72" fill="#f472b6" fillOpacity="0.85" />
            {/* Manga star halo */}
            <circle
              cx="30"
              cy="44"
              r="16"
              fill="none"
              stroke="#fde047"
              strokeOpacity="0.55"
              strokeWidth="1.1"
              strokeDasharray="4 2"
            />
            {/* Main 4-point sparkling manga star */}
            <polygon
              points="30,22 34.5,39.5 52,44 34.5,48.5 30,66 25.5,48.5 8,44 25.5,39.5"
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <polygon
              points="30,30 32.5,41.5 44,44 32.5,46.5 30,58 27.5,46.5 16,44 27.5,41.5"
              fill="#f472b6"
            />
            <circle cx="30" cy="44" r="3" fill="#fde047" />
            {/* Secondary sparkles */}
            <polygon
              points="15,24 16.5,27.5 20,29 16.5,30.5 15,34 13.5,30.5 10,29 13.5,27.5"
              fill="#38bdf8"
            />
            <polygon
              points="45,56 46.5,59.5 50,61 46.5,62.5 45,66 43.5,62.5 40,61 43.5,59.5"
              fill="#fde047"
            />
          </svg>
        </div>
      );

    case 'turkish':
      return (
        <div className="w-[84%] h-[86%] rounded-md border border-amber-400/70 flex items-center justify-center relative bg-[#0c2d48]/45">
          <svg
            viewBox="0 0 60 88"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Gold tezhip frame & corner arabesque */}
            <rect
              x="3.5"
              y="3.5"
              width="53"
              height="81"
              rx="3"
              fill="none"
              stroke="#fbbf24"
              strokeOpacity="0.7"
              strokeWidth="1"
            />
            <polygon points="30,7 34,11 30,15 26,11" fill="#fbbf24" fillOpacity="0.85" />
            <polygon points="30,73 34,77 30,81 26,77" fill="#fbbf24" fillOpacity="0.85" />
            <circle cx="8" cy="8" r="1.6" fill="#06b6d4" stroke="#fbbf24" strokeWidth="0.7" />
            <circle cx="52" cy="8" r="1.6" fill="#06b6d4" stroke="#fbbf24" strokeWidth="0.7" />
            <circle cx="8" cy="80" r="1.6" fill="#06b6d4" stroke="#fbbf24" strokeWidth="0.7" />
            <circle cx="52" cy="80" r="1.6" fill="#06b6d4" stroke="#fbbf24" strokeWidth="0.7" />
            {/* 8-pointed Seljuk Star (Rub el Hizb) */}
            <rect
              x="17"
              y="31"
              width="26"
              height="26"
              fill="#0891b2"
              fillOpacity="0.5"
              stroke="#fbbf24"
              strokeWidth="1.4"
            />
            <rect
              x="17"
              y="31"
              width="26"
              height="26"
              transform="rotate(45 30 44)"
              fill="#0c2d48"
              fillOpacity="0.65"
              stroke="#fbbf24"
              strokeWidth="1.4"
            />
            <circle cx="30" cy="44" r="6.5" fill="#b91c1c" stroke="#fbbf24" strokeWidth="1.2" />
            <circle cx="30" cy="44" r="2.3" fill="#fde68a" />
          </svg>
        </div>
      );

    case 'pixel':
      return (
        <div className="w-[84%] h-[86%] border-2 border-[#4ade80] flex items-center justify-center relative bg-[#0f172a]">
          <svg
            viewBox="0 0 24 32"
            shapeRendering="crispEdges"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Corner pixel dots */}
            <rect x="2" y="2" width="2" height="2" fill="#facc15" />
            <rect x="20" y="2" width="2" height="2" fill="#facc15" />
            <rect x="2" y="28" width="2" height="2" fill="#facc15" />
            <rect x="20" y="28" width="2" height="2" fill="#facc15" />
            {/* 8-bit stepped pixel shield / diamond */}
            <rect x="10" y="7" width="4" height="2" fill="#4ade80" />
            <rect x="8" y="9" width="8" height="2" fill="#4ade80" />
            <rect x="6" y="11" width="12" height="2" fill="#4ade80" />
            <rect x="5" y="13" width="14" height="6" fill="#22c55e" />
            <rect x="6" y="19" width="12" height="2" fill="#16a34a" />
            <rect x="8" y="21" width="8" height="2" fill="#16a34a" />
            <rect x="10" y="23" width="4" height="2" fill="#15803d" />
            {/* Inner pixel diamond */}
            <rect x="11" y="11" width="2" height="2" fill="#facc15" />
            <rect x="9" y="13" width="6" height="4" fill="#facc15" />
            <rect x="11" y="17" width="2" height="2" fill="#facc15" />
            <rect x="11" y="14" width="2" height="2" fill="#ef4444" />
          </svg>
        </div>
      );
  }
};

const CardFaceOverlay: React.FC<{ themeId: ThemeId }> = ({ themeId }) => {
  switch (themeId) {
    case 'turkish':
      return (
        <div className="pointer-events-none absolute inset-1 rounded-[inherit] border border-[#0891b2]/35">
          <span className="absolute top-0.5 right-0.5 text-[7px] leading-none text-[#d97706]/80">✦</span>
          <span className="absolute bottom-0.5 left-0.5 text-[7px] leading-none text-[#d97706]/80">✦</span>
        </div>
      );
    case 'whiskey':
      return (
        <div className="pointer-events-none absolute inset-1 rounded-[inherit] border border-[#b45309]/30">
          <span className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-[#b45309]/60" />
          <span className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-[#b45309]/60" />
        </div>
      );
    case 'space':
      return (
        <div className="pointer-events-none absolute inset-1 rounded-[inherit] border border-cyan-400/20">
          <span className="absolute top-0 right-0 w-1.5 h-1.5 border-t border-r border-cyan-300/70" />
          <span className="absolute bottom-0 left-0 w-1.5 h-1.5 border-b border-l border-purple-400/70" />
        </div>
      );
    case 'anime':
      return (
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at top right, rgba(236,72,153,0.22), transparent 45%), radial-gradient(circle at bottom left, rgba(56,189,248,0.22), transparent 45%)',
          }}
        />
      );
    case 'pixel':
      return (
        <div className="pointer-events-none absolute inset-0">
          <span className="absolute top-0.5 right-0.5 w-1 h-1 bg-slate-950/20" />
          <span className="absolute bottom-0.5 left-0.5 w-1 h-1 bg-slate-950/20" />
        </div>
      );
    case 'wood':
    case 'cowboy':
    case 'emerald':
      return (
        <div
          className={`pointer-events-none absolute inset-1 rounded-[inherit] ${
            CARD_FACE_STYLES[themeId].innerFrameClass ?? ''
          }`}
        />
      );
  }
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  selected = false,
  disabled = false,
  small = false,
  animate = true,
  className = '',
  onClick,
}) => {
  const { themeId } = useTheme();
  const isPixel = themeId === 'pixel';

  const radiusClass = isPixel ? 'rounded-none' : small ? 'rounded-lg' : 'rounded-xl';

  const sizeClass = small
    ? `w-11 h-16 sm:w-13 sm:h-19 text-xs ${radiusClass}`
    : `w-14 h-20 sm:w-18 sm:h-26 md:w-20 md:h-28 text-sm sm:text-base ${radiusClass}`;

  const dealAnimClass = animate && !className.includes('animate-') ? 'animate-card-deal' : '';
  const baseMotionClass = `transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${dealAnimClass}`.trim();

  const interactiveClass =
    onClick && !disabled
      ? 'cursor-pointer hover:-translate-y-1.5 hover:shadow-xl active:scale-95'
      : '';

  if (faceDown || !card || card.faceUp === false) {
    const backShell = CARD_BACK_SHELLS[themeId];
    return (
      <button
        type="button"
        disabled={disabled || !onClick}
        onClick={onClick}
        style={backShell.outerStyle}
        className={`${sizeClass} ${baseMotionClass} ${interactiveClass} ${
          selected ? backShell.selectedClass : backShell.defaultRingClass
        } ${backShell.outerClass} relative shrink-0 select-none overflow-hidden flex items-center justify-center ${className}`}
      >
        {!isPixel && (
          <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/12 via-transparent to-black/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]" />
        )}
        <CardBackArt themeId={themeId} small={small} />
      </button>
    );
  }

  const faceStyle = CARD_FACE_STYLES[themeId];
  const red = isRedSuit(card.suit);
  const symbol = suitSymbol(card.suit);
  const colorClass = red ? faceStyle.redSuitColor : faceStyle.blackSuitColor;
  const rankStyle = faceStyle.rankFontFamily
    ? { fontFamily: faceStyle.rankFontFamily }
    : undefined;

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className={`${sizeClass} ${baseMotionClass} ${interactiveClass} ${
        selected ? faceStyle.borderSelected : faceStyle.borderDefault
      } ${
        disabled && onClick ? 'opacity-60 cursor-not-allowed' : ''
      } relative shrink-0 select-none overflow-hidden ${faceStyle.containerBg} ${colorClass} flex flex-col justify-between p-1 sm:p-1.5 font-bold ${className}`}
    >
      {!isPixel && (
        <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/25 via-transparent to-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),inset_0_-1px_2px_rgba(0,0,0,0.08)]" />
      )}
      <CardFaceOverlay themeId={themeId} />
      <div className="relative z-10 flex flex-col items-center leading-none self-start">
        <span className={small ? 'text-[11px]' : 'text-xs sm:text-sm'} style={rankStyle}>
          {card.rank}
        </span>
        <span className={`font-sans ${small ? 'text-[10px]' : 'text-[11px] sm:text-xs'}`}>
          {symbol}
        </span>
      </div>
      <div
        className={`relative z-10 self-center leading-none font-sans ${
          small ? 'text-lg' : 'text-2xl sm:text-3xl'
        }`}
      >
        {symbol}
      </div>
      <div className="relative z-10 flex flex-col items-center leading-none self-end rotate-180">
        <span className={small ? 'text-[11px]' : 'text-xs sm:text-sm'} style={rankStyle}>
          {card.rank}
        </span>
        <span className={`font-sans ${small ? 'text-[10px]' : 'text-[11px] sm:text-xs'}`}>
          {symbol}
        </span>
      </div>
    </button>
  );
};
