import React, { useId } from 'react';
import type { CharacterMood } from '../types';

export interface CharacterSvgProps {
  mood: CharacterMood;
  className?: string;
}

interface MoodVisualConfig {
  bodyClass: string;
  headClass: string;
  eyeClass: string;
  headTransform?: string;
  ambientColor: string;
  ambientOpacity: number;
  rimColor: string;
  eyeGlow: 'none' | 'red' | 'green';
  showSmoke: boolean;
  showSweat: boolean;
  showRevolver: boolean;
  isEliminated: boolean;
}

function getMoodConfig(mood: CharacterMood): MoodVisualConfig {
  switch (mood) {
    case 'idle':
      return {
        bodyClass: 'lb-idle-breath',
        headClass: '',
        eyeClass: '',
        ambientColor: '#f97316',
        ambientOpacity: 0.24,
        rimColor: '#fb923c',
        eyeGlow: 'none',
        showSmoke: true,
        showSweat: false,
        showRevolver: false,
        isEliminated: false,
      };
    case 'thinking':
      return {
        bodyClass: 'lb-idle-breath',
        headClass: 'lb-head-tilt',
        eyeClass: '',
        headTransform: 'rotate(-3.5 120 155)',
        ambientColor: '#f59e0b',
        ambientOpacity: 0.26,
        rimColor: '#fbbf24',
        eyeGlow: 'none',
        showSmoke: true,
        showSweat: false,
        showRevolver: false,
        isEliminated: false,
      };
    case 'bluffing':
      return {
        bodyClass: 'lb-idle-breath',
        headClass: '',
        eyeClass: 'lb-eye-twitch',
        headTransform: 'rotate(2 120 155)',
        ambientColor: '#ea580c',
        ambientOpacity: 0.34,
        rimColor: '#fdba74',
        eyeGlow: 'none',
        showSmoke: true,
        showSweat: false,
        showRevolver: false,
        isEliminated: false,
      };
    case 'accusing':
      return {
        bodyClass: 'lb-table-slam',
        headClass: '',
        eyeClass: '',
        headTransform: 'translate(0, -3) scale(1.03)',
        ambientColor: '#dc2626',
        ambientOpacity: 0.48,
        rimColor: '#f87171',
        eyeGlow: 'red',
        showSmoke: true,
        showSweat: false,
        showRevolver: false,
        isEliminated: false,
      };
    case 'sweating':
      return {
        bodyClass: '',
        headClass: '',
        eyeClass: '',
        ambientColor: '#0ea5e9',
        ambientOpacity: 0.22,
        rimColor: '#93c5fd',
        eyeGlow: 'none',
        showSmoke: true,
        showSweat: true,
        showRevolver: false,
        isEliminated: false,
      };
    case 'trigger':
      return {
        bodyClass: '',
        headClass: '',
        eyeClass: '',
        headTransform: 'rotate(3 120 155)',
        ambientColor: '#b91c1c',
        ambientOpacity: 0.38,
        rimColor: '#fca5a5',
        eyeGlow: 'none',
        showSmoke: true,
        showSweat: true,
        showRevolver: true,
        isEliminated: false,
      };
    case 'survived':
      return {
        bodyClass: 'lb-idle-breath',
        headClass: '',
        eyeClass: '',
        headTransform: 'rotate(-2 120 155)',
        ambientColor: '#10b981',
        ambientOpacity: 0.36,
        rimColor: '#6ee7b7',
        eyeGlow: 'green',
        showSmoke: true,
        showSweat: false,
        showRevolver: false,
        isEliminated: false,
      };
    case 'eliminated':
      return {
        bodyClass: '',
        headClass: '',
        eyeClass: '',
        headTransform: 'translate(0, 10) rotate(-10 120 165)',
        ambientColor: '#18181b',
        ambientOpacity: 0.15,
        rimColor: '#52525b',
        eyeGlow: 'none',
        showSmoke: false,
        showSweat: false,
        showRevolver: false,
        isEliminated: true,
      };
  }
}

export const FoxCharacter: React.FC<CharacterSvgProps> = ({ mood, className = '' }) => {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const cfg = getMoodConfig(mood);

  const ids = {
    bgGrad: `${uid}-bg`,
    ambientGlow: `${uid}-ambient`,
    furMain: `${uid}-fur-main`,
    furShadow: `${uid}-fur-shadow`,
    furEarInner: `${uid}-fur-inner`,
    creamFur: `${uid}-cream`,
    coatGrad: `${uid}-coat`,
    lapelGrad: `${uid}-lapel`,
    shirtGrad: `${uid}-shirt`,
    tieGrad: `${uid}-tie`,
    fedoraGrad: `${uid}-fedora`,
    fedoraBand: `${uid}-fedora-band`,
    amberIris: `${uid}-iris-amber`,
    redIris: `${uid}-iris-red`,
    greenIris: `${uid}-iris-green`,
    gunMetal: `${uid}-gun`,
    smokeGrad: `${uid}-smoke`,
    sweatGrad: `${uid}-sweat`,
    vignette: `${uid}-vignette`,
    elimVignette: `${uid}-elim-vignette`,
    glowFilter: `${uid}-glow`,
    grayscaleFilter: `${uid}-gray`,
  };

  const renderEyes = () => {
    if (mood === 'eliminated') {
      return (
        <g stroke="#1c1917" strokeWidth="3.2" strokeLinecap="round">
          {/* Left X Eye */}
          <path d="M 85 113 L 98 125 M 98 113 L 85 125" />
          {/* Right X Eye */}
          <path d="M 136 112 L 149 124 M 149 112 L 136 124" />
        </g>
      );
    }

    const irisFill =
      cfg.eyeGlow === 'red'
        ? `url(#${ids.redIris})`
        : cfg.eyeGlow === 'green'
          ? `url(#${ids.greenIris})`
          : `url(#${ids.amberIris})`;

    const glowAttr =
      cfg.eyeGlow !== 'none' ? { filter: `url(#${ids.glowFilter})` } : undefined;

    // Pupil dimensions adapt to mood (sweating/trigger dilate, idle/bluffing narrow slyly)
    const isDilated = mood === 'sweating' || mood === 'trigger';
    const isNarrow = mood === 'idle' || mood === 'bluffing' || mood === 'survived';
    const pupilRx = isDilated ? 3.9 : isNarrow ? 1.8 : 2.5;
    const pupilRy = isDilated ? 4.8 : isNarrow ? 4.4 : 4.6;
    const irisRadius = isDilated ? 6.2 : 5.6;

    // Eye gaze shift for thinking / trigger
    const pupilOffsetX = mood === 'thinking' ? 1.6 : mood === 'trigger' ? -2.2 : 0.4;
    const pupilOffsetY = mood === 'thinking' ? -0.6 : 0;

    // Upper eyelid droop for sly / relaxed expressions
    const lidClipDrop =
      mood === 'idle'
        ? 3.2
        : mood === 'bluffing'
          ? 2.8
          : mood === 'survived'
            ? 2.5
            : mood === 'accusing'
              ? 1.8
              : 0;

    return (
      <g className={cfg.eyeClass} {...glowAttr}>
        {/* Dark vulpine eye sockets / eyeliner */}
        <path
          d="M 79 117 Q 91 107 104 116 Q 94 126 79 117 Z"
          fill="#181210"
        />
        <path
          d="M 130 116 Q 144 107 156 116 Q 143 126 130 116 Z"
          fill="#181210"
        />

        {/* Sclera shadow */}
        <path
          d="M 81.5 117 Q 91.5 110 102 116.5 Q 93 124 81.5 117 Z"
          fill="#271d18"
        />
        <path
          d="M 132 116.5 Q 143.5 110 153.5 117 Q 142 124 132 116.5 Z"
          fill="#271d18"
        />

        {/* Irises */}
        <circle cx={92.5} cy={116.8} r={irisRadius} fill={irisFill} />
        <circle cx={142.5} cy={116.6} r={irisRadius} fill={irisFill} />

        {/* Subtle iris ring */}
        <circle
          cx={92.5}
          cy={116.8}
          r={irisRadius - 0.6}
          fill="none"
          stroke={cfg.eyeGlow === 'red' ? '#fecaca' : cfg.eyeGlow === 'green' ? '#a7f3d0' : '#fef08a'}
          strokeWidth="0.6"
          opacity="0.6"
        />
        <circle
          cx={142.5}
          cy={116.6}
          r={irisRadius - 0.6}
          fill="none"
          stroke={cfg.eyeGlow === 'red' ? '#fecaca' : cfg.eyeGlow === 'green' ? '#a7f3d0' : '#fef08a'}
          strokeWidth="0.6"
          opacity="0.6"
        />

        {/* Fox vertical slit / dilated pupils */}
        <ellipse
          cx={92.5 + pupilOffsetX}
          cy={116.8 + pupilOffsetY}
          rx={pupilRx}
          ry={pupilRy}
          fill="#090707"
        />
        <ellipse
          cx={142.5 + pupilOffsetX}
          cy={116.6 + pupilOffsetY}
          rx={pupilRx}
          ry={pupilRy}
          fill="#090707"
        />

        {/* Specular catchlights */}
        <circle cx={94.6} cy={114.3} r={1.4} fill="#ffffff" opacity="0.9" />
        <circle cx={144.6} cy={114.1} r={1.4} fill="#ffffff" opacity="0.9" />
        <circle cx={90.2} cy={118.4} r={0.65} fill="#ffffff" opacity="0.5" />
        <circle cx={140.2} cy={118.2} r={0.65} fill="#ffffff" opacity="0.5" />

        {/* Heavy upper eyelids (half-lidded sly look) */}
        {lidClipDrop > 0 && (
          <g fill="#7c2d12" stroke="#181210" strokeWidth="1.2">
            <path
              d={`M 78 116 Q 91 ${106 + lidClipDrop} 105 116 Q 92 ${111 + lidClipDrop} 78 116 Z`}
            />
            <path
              d={`M 129 116 Q 143 ${106 + lidClipDrop} 157 116 Q 143 ${111 + lidClipDrop} 129 116 Z`}
            />
          </g>
        )}
      </g>
    );
  };

  const renderEyebrows = () => {
    switch (mood) {
      case 'thinking':
        return (
          <g fill="none" stroke="#1c120d" strokeWidth="3.4" strokeLinecap="round">
            {/* Left brow lowered slightly, right brow arched high */}
            <path d="M 79 107 Q 90 104 103 108" />
            <path d="M 131 104 Q 144 96 157 103" />
          </g>
        );
      case 'accusing':
        return (
          <g fill="none" stroke="#140c09" strokeWidth="4" strokeLinecap="round">
            <path d="M 77 102 L 105 113" />
            <path d="M 158 102 L 130 113" />
          </g>
        );
      case 'sweating':
      case 'trigger':
        return (
          <g fill="none" stroke="#1c120d" strokeWidth="3.2" strokeLinecap="round">
            <path d="M 78 109 Q 90 101 104 106" />
            <path d="M 131 106 Q 145 101 157 109" />
          </g>
        );
      case 'bluffing':
        return (
          <g fill="none" stroke="#1c120d" strokeWidth="3.4" strokeLinecap="round">
            <path d="M 78 106 Q 91 101 104 108" />
            <path d="M 131 108 Q 144 101 157 106" />
          </g>
        );
      case 'eliminated':
        return (
          <g fill="none" stroke="#27272a" strokeWidth="2.8" strokeLinecap="round">
            <path d="M 80 108 Q 92 110 102 106" />
            <path d="M 132 106 Q 144 110 155 108" />
          </g>
        );
      case 'survived':
        return (
          <g fill="none" stroke="#1c120d" strokeWidth="3.2" strokeLinecap="round">
            <path d="M 79 105 Q 91 99 104 105" />
            <path d="M 131 105 Q 144 99 156 105" />
          </g>
        );
      case 'idle':
      default:
        return (
          <g fill="none" stroke="#1c120d" strokeWidth="3.4" strokeLinecap="round">
            <path d="M 79 106 Q 91 102 104 108" />
            <path d="M 131 108 Q 144 102 156 106" />
          </g>
        );
    }
  };

  const renderMouth = () => {
    switch (mood) {
      case 'bluffing':
        return (
          <g>
            {/* Sly wide grin with sharp canine */}
            <path
              d="M 101 154 Q 116 164 139 150 Q 126 166 101 154 Z"
              fill="#27120e"
              stroke="#1c120d"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 108 156 L 111 160 L 114 157 Z" fill="#f5f5f4" />
            <path d="M 129 155 L 132 159 L 134 153 Z" fill="#f5f5f4" />
          </g>
        );
      case 'accusing':
        return (
          <g>
            {/* Snarl showing bared fangs */}
            <path
              d="M 99 158 Q 117 148 136 157 Q 128 168 117 166 Q 105 167 99 158 Z"
              fill="#220909"
              stroke="#140808"
              strokeWidth="1.6"
            />
            {/* Upper & lower fangs */}
            <path d="M 104 156 L 107 162 L 110 155 Z" fill="#fafaf9" />
            <path d="M 124 155 L 127 162 L 130 156 Z" fill="#fafaf9" />
            <path d="M 111 165 L 114 160 L 117 165 Z" fill="#e7e5e4" />
            <path d="M 118 165 L 121 160 L 124 165 Z" fill="#e7e5e4" />
          </g>
        );
      case 'trigger':
        return (
          <g>
            {/* Clenched teeth under revolver tension */}
            <rect
              x="101"
              y="153"
              width="33"
              height="9.5"
              rx="4"
              fill="#f5f5f4"
              stroke="#1c120d"
              strokeWidth="1.8"
            />
            <line x1="101" y1="157.8" x2="134" y2="157.8" stroke="#44403c" strokeWidth="1.2" />
            <line x1="108" y1="153" x2="108" y2="162.5" stroke="#a8a29e" strokeWidth="1" />
            <line x1="114.5" y1="153" x2="114.5" y2="162.5" stroke="#a8a29e" strokeWidth="1" />
            <line x1="121" y1="153" x2="121" y2="162.5" stroke="#a8a29e" strokeWidth="1" />
            <line x1="127.5" y1="153" x2="127.5" y2="162.5" stroke="#a8a29e" strokeWidth="1" />
          </g>
        );
      case 'sweating':
        return (
          <path
            d="M 103 157 Q 111 154 118 157 Q 125 160 133 155"
            fill="none"
            stroke="#291712"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'survived':
        return (
          <g>
            <path
              d="M 103 154 Q 118 163 137 151"
              fill="none"
              stroke="#1c120d"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path d="M 129 154 L 132 158 L 134 152 Z" fill="#fafaf9" />
          </g>
        );
      case 'eliminated':
        return (
          <path
            d="M 105 157 Q 117 155 130 159"
            fill="none"
            stroke="#27272a"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      case 'thinking':
        return (
          <path
            d="M 105 156 Q 117 158 131 153"
            fill="none"
            stroke="#291712"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        );
      case 'idle':
      default:
        return (
          <path
            d="M 104 155 Q 118 160 134 152"
            fill="none"
            stroke="#291712"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <svg
      viewBox="0 0 240 260"
      className={className}
      role="img"
      aria-label="Kurnaz Tilki Scabby"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Dark smoky bar backdrop */}
        <radialGradient id={ids.bgGrad} cx="50%" cy="42%" r="62%">
          <stop offset="0%" stopColor="#2b160e" />
          <stop offset="55%" stopColor="#140c0a" />
          <stop offset="100%" stopColor="#070506" />
        </radialGradient>

        {/* Mood ambient backlight */}
        <radialGradient id={ids.ambientGlow} cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor={cfg.ambientColor} stopOpacity={cfg.ambientOpacity} />
          <stop offset="65%" stopColor={cfg.ambientColor} stopOpacity={cfg.ambientOpacity * 0.28} />
          <stop offset="100%" stopColor={cfg.ambientColor} stopOpacity="0" />
        </radialGradient>

        {/* Fox fur gradients (warm rust-orange to deep mahogany shadow) */}
        <linearGradient id={ids.furMain} x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="35%" stopColor="#ea580c" />
          <stop offset="78%" stopColor="#9a3412" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>

        <linearGradient id={ids.furShadow} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#c2410c" />
          <stop offset="55%" stopColor="#7c2d12" />
          <stop offset="100%" stopColor="#2a0f07" />
        </linearGradient>

        <linearGradient id={ids.furEarInner} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef3c7" />
          <stop offset="55%" stopColor="#d6d3d1" />
          <stop offset="100%" stopColor="#57534e" />
        </linearGradient>

        <linearGradient id={ids.creamFur} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="50%" stopColor="#e7e5e4" />
          <stop offset="100%" stopColor="#78716c" />
        </linearGradient>

        {/* Trenchcoat & suit */}
        <linearGradient id={ids.coatGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#292524" />
          <stop offset="45%" stopColor="#171413" />
          <stop offset="100%" stopColor="#090808" />
        </linearGradient>

        <linearGradient id={ids.lapelGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3f3a36" />
          <stop offset="60%" stopColor="#1c1917" />
          <stop offset="100%" stopColor="#0c0a09" />
        </linearGradient>

        <linearGradient id={ids.shirtGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f5f5f4" />
          <stop offset="100%" stopColor="#78716c" />
        </linearGradient>

        <linearGradient id={ids.tieGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7f1d1d" />
          <stop offset="55%" stopColor="#450a0a" />
          <stop offset="100%" stopColor="#1c0404" />
        </linearGradient>

        {/* Mafia Fedora */}
        <linearGradient id={ids.fedoraGrad} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#3f3a36" />
          <stop offset="45%" stopColor="#1c1917" />
          <stop offset="100%" stopColor="#090808" />
        </linearGradient>

        <linearGradient id={ids.fedoraBand} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="50%" stopColor="#450a0a" />
          <stop offset="100%" stopColor="#1f0505" />
        </linearGradient>

        {/* Irises */}
        <radialGradient id={ids.amberIris} cx="45%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </radialGradient>

        <radialGradient id={ids.redIris} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#fecaca" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>

        <radialGradient id={ids.greenIris} cx="45%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="50%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#065f46" />
        </radialGradient>

        {/* Revolver Gunmetal */}
        <linearGradient id={ids.gunMetal} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#94a3b8" />
          <stop offset="35%" stopColor="#334155" />
          <stop offset="75%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        {/* Rising smoke gradient */}
        <linearGradient id={ids.smokeGrad} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#e7e5e4" stopOpacity="0.6" />
          <stop offset="55%" stopColor="#cbd5e1" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0" />
        </linearGradient>

        {/* Sweat drop gradient */}
        <linearGradient id={ids.sweatGrad} x1="25%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>

        {/* Vignette overlays */}
        <radialGradient id={ids.vignette} cx="50%" cy="50%" r="58%">
          <stop offset="60%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.68" />
        </radialGradient>

        <radialGradient id={ids.elimVignette} cx="50%" cy="48%" r="52%">
          <stop offset="28%" stopColor="#000000" stopOpacity="0.05" />
          <stop offset="75%" stopColor="#000000" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.92" />
        </radialGradient>

        {/* Eye glow filter for accusing / survived */}
        <filter id={ids.glowFilter} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Grayscale + dimmed contrast filter for eliminated */}
        <filter id={ids.grayscaleFilter}>
          <feColorMatrix type="saturate" values="0.08" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="0.82" />
            <feFuncG type="linear" slope="0.82" />
            <feFuncB type="linear" slope="0.84" />
          </feComponentTransfer>
        </filter>
      </defs>

      {/* Main scene container (applies grayscale when eliminated) */}
      <g filter={cfg.isEliminated ? `url(#${ids.grayscaleFilter})` : undefined}>
        {/* Bar Background & Ambient Rim Halo */}
        <rect width="240" height="260" rx="18" fill={`url(#${ids.bgGrad})`} />
        <circle cx="120" cy="118" r="102" fill={`url(#${ids.ambientGlow})`} />

        {/* Subtle warm bar rim-arc on left */}
        <path
          d="M 28 245 Q 18 140 52 55"
          fill="none"
          stroke={cfg.rimColor}
          strokeWidth="1.5"
          strokeOpacity="0.16"
        />

        {/* Animated character body group */}
        <g className={cfg.bodyClass}>
          {/* === TRENCHCOAT & SUIT TORSO === */}
          <g>
            {/* Outer shoulders & coat body */}
            <path
              d="M 20 260 C 24 214, 48 186, 82 178 L 158 178 C 192 186, 216 214, 220 260 Z"
              fill={`url(#${ids.coatGrad})`}
            />

            {/* Dramatic left warm rim-light on coat shoulder */}
            <path
              d="M 22 258 C 26 215, 50 187, 82 179"
              fill="none"
              stroke={cfg.rimColor}
              strokeWidth="2.4"
              strokeOpacity="0.55"
              strokeLinecap="round"
            />

            {/* Coat fold shadows */}
            <path d="M 52 260 L 70 202 L 77 260 Z" fill="#090707" opacity="0.65" />
            <path d="M 188 260 L 170 202 L 163 260 Z" fill="#050404" opacity="0.7" />

            {/* Dress shirt V-front */}
            <path d="M 94 178 L 146 178 L 120 256 Z" fill={`url(#${ids.shirtGrad})`} />
            {/* Shirt collar wings */}
            <path
              d="M 93 177 L 114 195 L 99 201 Z"
              fill="#d6d3d1"
              stroke="#57534e"
              strokeWidth="0.8"
            />
            <path
              d="M 147 177 L 126 195 L 141 201 Z"
              fill="#a8a29e"
              stroke="#44403c"
              strokeWidth="0.8"
            />

            {/* Dark crimson-black necktie */}
            <path d="M 114 186 L 126 186 L 123 196 L 117 196 Z" fill={`url(#${ids.tieGrad})`} />
            <path d="M 117 195 L 123 195 L 128 248 L 120 260 L 112 248 Z" fill={`url(#${ids.tieGrad})`} />
            {/* Tie highlight & gold tie clip */}
            <path d="M 117 198 L 116 244" stroke="#b91c1c" strokeWidth="1" opacity="0.45" />
            <rect x="113.5" y="218" width="13.5" height="2.6" rx="1" fill="#f59e0b" opacity="0.88" />
            <circle cx="125" cy="219.3" r="0.8" fill="#fef3c7" />

            {/* High upturned trenchcoat collar & sharp lapels */}
            <path
              d="M 74 176 L 94 166 L 106 232 L 77 205 L 84 193 L 64 191 Z"
              fill={`url(#${ids.lapelGrad})`}
              stroke="#090707"
              strokeWidth="1.2"
            />
            <path
              d="M 166 176 L 146 166 L 134 232 L 163 205 L 156 193 L 176 191 Z"
              fill={`url(#${ids.lapelGrad})`}
              stroke="#090707"
              strokeWidth="1.2"
            />
            {/* Rim light along left upturned lapel */}
            <path
              d="M 74 176 L 94 166 L 101 200"
              fill="none"
              stroke={cfg.rimColor}
              strokeWidth="1.6"
              strokeOpacity="0.6"
              strokeLinecap="round"
            />

            {/* Neck fur tuft */}
            <path
              d="M 101 168 L 112 184 L 120 178 L 128 184 L 139 168 Z"
              fill={`url(#${ids.creamFur})`}
            />
          </g>

          {/* === HEAD GROUP (ears, fox face, fedora, cigarette, smoke) === */}
          <g className={cfg.headClass} transform={cfg.headTransform}>
            {/* --- LEFT EAR (with signature notch / çentik) --- */}
            <g>
              <path
                d="M 73 95 L 54 34 L 66 49 L 61 54 L 69 60 L 97 78 Z"
                fill={`url(#${ids.furMain})`}
                stroke="#291208"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Dark black ear tip */}
              <path d="M 54 34 L 66 49 L 61 54 L 64 56 L 59 59 Z" fill="#181210" />
              {/* Inner ear dark cavity + cream fur tufts */}
              <path d="M 74 87 L 63 50 L 91 77 Z" fill="#29140c" />
              <path
                d="M 74 84 L 68 62 L 77 73 L 75 64 L 87 78 Z"
                fill={`url(#${ids.furEarInner})`}
              />
              {/* Ear rim light */}
              <path
                d="M 55 36 L 72 91"
                fill="none"
                stroke={cfg.rimColor}
                strokeWidth="1.8"
                strokeOpacity="0.7"
                strokeLinecap="round"
              />
            </g>

            {/* --- RIGHT EAR --- */}
            <g>
              <path
                d="M 164 95 L 185 33 L 143 78 Z"
                fill={`url(#${ids.furShadow})`}
                stroke="#1c0d07"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Dark ear tip */}
              <path d="M 185 33 L 170 50 L 177 59 Z" fill="#120d0b" />
              {/* Inner ear cavity + fur tufts */}
              <path d="M 162 87 L 176 48 L 147 77 Z" fill="#23110a" />
              <path
                d="M 161 84 L 169 61 L 159 73 L 161 64 L 150 77 Z"
                fill={`url(#${ids.furEarInner})`}
                opacity="0.82"
              />
            </g>

            {/* --- MAIN HEAD & FLARED CHEEK FUR --- */}
            <path
              d="M 72 92
                 C 68 103, 62 114, 57 122
                 L 68 125 L 59 135 L 74 140
                 C 82 158, 102 172, 120 174
                 C 138 172, 158 158, 166 140
                 L 181 135 L 172 125 L 183 122
                 C 178 114, 172 103, 168 92
                 C 155 72, 85 72, 72 92 Z"
              fill={`url(#${ids.furMain})`}
              stroke="#2a0f07"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            {/* Right-side dramatic shadow plane on head */}
            <path
              d="M 124 77 C 154 78, 168 94, 174 121 L 181 135 L 166 140 C 158 158, 138 172, 120 174 L 122 140 Z"
              fill="#1c0b06"
              opacity="0.34"
            />

            {/* Cream lower cheeks & chin fur */}
            <path
              d="M 60 135 L 74 140 C 82 158, 102 172, 120 174 C 138 172, 158 158, 166 140 L 180 135 L 166 130 L 154 137 L 143 130 L 130 138 L 120 144 L 110 138 L 97 130 L 86 137 L 74 130 Z"
              fill={`url(#${ids.creamFur})`}
            />

            {/* Chin shadow under lower lip */}
            <path
              d="M 103 163 Q 120 174 137 163 Q 120 171 103 163 Z"
              fill="#57534e"
              opacity="0.45"
            />

            {/* Left cheek warm rim-light */}
            <path
              d="M 71 95 C 66 106, 61 115, 58 121 M 60 135 L 74 140 C 81 154, 96 165, 110 171"
              fill="none"
              stroke={cfg.rimColor}
              strokeWidth="1.8"
              strokeOpacity="0.68"
              strokeLinecap="round"
            />

            {/* Forehead shadow cast by fedora brim */}
            <path
              d="M 72 92 Q 120 105 168 92 L 166 84 Q 120 93 74 84 Z"
              fill="#0c0705"
              opacity="0.58"
            />

            {/* --- MAFIA FEDORA HAT --- */}
            <g transform="rotate(-5 120 75)">
              {/* Hat crown */}
              <path
                d="M 78 76 L 86 35 Q 103 30 120 35 Q 137 30 154 35 L 162 76 Z"
                fill={`url(#${ids.fedoraGrad})`}
                stroke="#090707"
                strokeWidth="1.3"
              />
              {/* Crown top crease shadow */}
              <path
                d="M 96 36 Q 120 43 144 36 Q 120 32 96 36 Z"
                fill="#090808"
                opacity="0.85"
              />
              {/* Hatband */}
              <path d="M 79 68 Q 120 74 161 68 L 162 76 Q 120 82 78 76 Z" fill={`url(#${ids.fedoraBand})`} />
              <path
                d="M 79 68 Q 120 74 161 68"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1"
                strokeOpacity="0.7"
              />
              {/* Curved brim */}
              <path
                d="M 50 78 Q 120 93 190 77 Q 158 68 120 72 Q 82 68 50 78 Z"
                fill={`url(#${ids.fedoraGrad})`}
                stroke="#090707"
                strokeWidth="1.2"
              />
              {/* Brim rim highlight */}
              <path
                d="M 51 78 Q 120 92 189 77"
                fill="none"
                stroke={cfg.rimColor}
                strokeWidth="1.4"
                strokeOpacity="0.55"
                strokeLinecap="round"
              />
            </g>

            {/* --- EYES & EYEBROWS --- */}
            {renderEyes()}
            {renderEyebrows()}

            {/* --- POINTED FOX SNOUT & NOSE --- */}
            <g>
              {/* Snout bridge */}
              <path
                d="M 109 114 L 131 114 L 128 140 L 120 147 L 112 140 Z"
                fill={`url(#${ids.furMain})`}
              />
              <path
                d="M 120 114 L 131 114 L 128 140 L 120 147 Z"
                fill="#431407"
                opacity="0.28"
              />
              {/* Snout bridge highlight */}
              <path
                d="M 114 118 L 115 137"
                stroke="#fdba74"
                strokeWidth="1.4"
                strokeOpacity="0.5"
                strokeLinecap="round"
              />

              {/* Muzzle pads */}
              <ellipse cx="109" cy="147" rx="11" ry="7" fill="#fafaf9" opacity="0.85" />
              <ellipse cx="131" cy="147" rx="11" ry="7" fill="#d6d3d1" opacity="0.8" />

              {/* Whisker dots & fine whiskers */}
              <g fill="#44403c" opacity="0.7">
                <circle cx="104" cy="146" r="0.9" />
                <circle cx="108" cy="148" r="0.9" />
                <circle cx="102" cy="149" r="0.9" />
                <circle cx="136" cy="146" r="0.9" />
                <circle cx="132" cy="148" r="0.9" />
                <circle cx="138" cy="149" r="0.9" />
              </g>
              <g stroke="#d6d3d1" strokeWidth="0.8" strokeOpacity="0.45" strokeLinecap="round">
                <path d="M 102 146 L 78 142" />
                <path d="M 101 149 L 76 150" />
                <path d="M 138 146 L 162 142" />
                <path d="M 139 149 L 164 150" />
              </g>

              {/* Faceted obsidian nose */}
              <path
                d="M 111 139 Q 120 135 129 139 L 122 149 Q 120 151 118 149 Z"
                fill="#09090b"
                stroke="#000000"
                strokeWidth="0.8"
              />
              {/* Nose specular */}
              <ellipse cx="117.5" cy="140" rx="3.2" ry="1.3" fill="#71717a" opacity="0.7" />
            </g>

            {/* --- MOUTH --- */}
            {renderMouth()}

            {/* --- CIGARETTE & RISING SMOKE --- */}
            <g transform={mood === 'eliminated' ? 'translate(0, 2) rotate(12 132 155)' : undefined}>
              {/* Cork filter */}
              <path
                d="M 130 153.5 L 140 156 L 139.2 159.3 L 129.2 156.8 Z"
                fill="#d97706"
                stroke="#451a03"
                strokeWidth="0.6"
              />
              {/* Paper shaft */}
              <path
                d="M 140 156 L 163 161.8 L 162.2 165.1 L 139.2 159.3 Z"
                fill="#f5f5f4"
                stroke="#78716c"
                strokeWidth="0.6"
              />
              {/* Ash tip */}
              <path d="M 162.5 161.7 L 165.5 162.5 L 164.7 165.8 L 161.7 165 Z" fill="#44403c" />

              {/* Glowing ember + rising smoke when alive */}
              {cfg.showSmoke && (
                <>
                  <circle cx="164.8" cy="164.1" r="2.2" fill="#ef4444" />
                  <circle cx="164.8" cy="164.1" r="4.2" fill="#f97316" opacity="0.45" />

                  <g className="lb-smoke-rise">
                    <path
                      d="M 165 161 C 169 148, 159 136, 167 122 C 174 109, 162 96, 168 82"
                      fill="none"
                      stroke={`url(#${ids.smokeGrad})`}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 166 159 C 161 146, 173 134, 164 118 C 157 105, 171 91, 163 76"
                      fill="none"
                      stroke={`url(#${ids.smokeGrad})`}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  </g>
                </>
              )}
            </g>

            {/* --- SWEAT DROPS (sweating / trigger) --- */}
            {cfg.showSweat && (
              <g className="lb-sweat-drop">
                <path
                  d="M 157 118 C 157 118, 162.5 126, 162.5 130 A 5.5 5.5 0 1 1 151.5 130 C 151.5 126, 157 118, 157 118 Z"
                  fill={`url(#${ids.sweatGrad})`}
                  stroke="#0c4a6e"
                  strokeWidth="0.9"
                />
                <ellipse cx="155" cy="129.5" rx="1.3" ry="2.2" fill="#ffffff" opacity="0.82" />
              </g>
            )}

            {/* --- REVOLVER PRESSED TO TEMPLE (trigger mood) --- */}
            {cfg.showRevolver && (
              <g transform="translate(0, 2)">
                {/* Gun barrel pointing at right temple */}
                <path
                  d="M 163 111 L 210 105 L 212 117 L 164 122 Z"
                  fill={`url(#${ids.gunMetal})`}
                  stroke="#020617"
                  strokeWidth="1.2"
                />
                {/* Top rib & front sight */}
                <path d="M 165 111 L 169 107 L 173 110.5 Z" fill="#64748b" />
                <line x1="164" y1="114.5" x2="209" y2="109" stroke="#cbd5e1" strokeWidth="1" opacity="0.55" />

                {/* Revolver cylinder */}
                <rect
                  x="194"
                  y="107"
                  width="22"
                  height="21"
                  rx="4"
                  transform="rotate(-7 205 117)"
                  fill={`url(#${ids.gunMetal})`}
                  stroke="#020617"
                  strokeWidth="1.2"
                />
                {/* Cylinder flutes */}
                <rect
                  x="197"
                  y="112"
                  width="15"
                  height="3.5"
                  rx="1.5"
                  transform="rotate(-7 204 114)"
                  fill="#0f172a"
                />
                <rect
                  x="198"
                  y="119"
                  width="15"
                  height="3.5"
                  rx="1.5"
                  transform="rotate(-7 205 121)"
                  fill="#0f172a"
                />

                {/* Hammer */}
                <path d="M 215 104 L 224 98 L 221 109 Z" fill="#475569" stroke="#020617" strokeWidth="1" />

                {/* Frame & trigger guard */}
                <path
                  d="M 208 124 L 226 122 L 234 152 L 216 155 Z"
                  fill="#1e293b"
                  stroke="#020617"
                  strokeWidth="1.1"
                />
                <path
                  d="M 197 127 Q 198 142 213 139"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="2.3"
                />

                {/* Fox paw gripping the revolver */}
                <path
                  d="M 212 126 C 228 124, 238 134, 237 154 L 214 158 C 208 147, 207 135, 212 126 Z"
                  fill={`url(#${ids.furShadow})`}
                  stroke="#1c0d07"
                  strokeWidth="1.2"
                />
                {/* Wrapped fingers & claws */}
                <rect x="206" y="131" width="14" height="5.5" rx="2.5" fill="#9a3412" stroke="#1c0d07" strokeWidth="0.9" />
                <rect x="205" y="138" width="15" height="5.5" rx="2.5" fill="#9a3412" stroke="#1c0d07" strokeWidth="0.9" />
                <rect x="207" y="145" width="14" height="5.5" rx="2.5" fill="#7c2d12" stroke="#1c0d07" strokeWidth="0.9" />
              </g>
            )}
          </g>
        </g>

        {/* Atmospheric bar vignette */}
        <rect
          width="240"
          height="260"
          rx="18"
          fill={cfg.isEliminated ? `url(#${ids.elimVignette})` : `url(#${ids.vignette})`}
          pointerEvents="none"
        />
      </g>
    </svg>
  );
};

export default FoxCharacter;
