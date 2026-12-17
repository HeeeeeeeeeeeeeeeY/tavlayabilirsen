import type React from 'react';
import { useId } from 'react';
import type { CharacterMood } from '../types';

export interface CharacterSvgProps {
  mood: CharacterMood;
  className?: string;
}

export const RabbitCharacter: React.FC<CharacterSvgProps> = ({ mood, className }) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const isEliminated = mood === 'eliminated';
  const isAccusing = mood === 'accusing';
  const isSweating = mood === 'sweating';
  const isBluffing = mood === 'bluffing';
  const isThinking = mood === 'thinking';
  const isTrigger = mood === 'trigger';
  const isSurvived = mood === 'survived';

  // Subtle head/posture transforms per mood
  const headTransform = isAccusing
    ? 'translate(0, 4) scale(1.04)'
    : isThinking
      ? 'rotate(-4 120 150) translate(-2, -1)'
      : isBluffing
        ? 'rotate(3 120 150) translate(2, -2)'
        : isSweating
          ? 'translate(0, 3)'
          : isTrigger
            ? 'scale(1.02) translate(0, 1)'
            : isSurvived
              ? 'rotate(-2 120 150) translate(0, -3)'
              : isEliminated
                ? 'rotate(8 120 175) translate(3, 12)'
                : undefined;

  // Pupil offsets and sizes for expressive gaze
  const leftPupil = isThinking
    ? { cx: 88, cy: 132, r: 4.4 }
    : isBluffing
      ? { cx: 99, cy: 136, r: 4.2 }
      : isTrigger
        ? { cx: 94, cy: 138, r: 2.3 }
        : isSweating
          ? { cx: 93, cy: 140, r: 3.1 }
          : isAccusing
            ? { cx: 95, cy: 137, r: 3.0 }
            : isSurvived
              ? { cx: 94, cy: 136, r: 4.8 }
              : { cx: 95, cy: 138, r: 3.4 };

  const rightPupil = isThinking
    ? { cx: 143, cy: 136, r: 3.8 }
    : isBluffing
      ? { cx: 152, cy: 139, r: 3.8 }
      : isTrigger
        ? { cx: 148, cy: 140, r: 2.1 }
        : isSweating
          ? { cx: 147, cy: 141, r: 2.8 }
          : isAccusing
            ? { cx: 148, cy: 139, r: 2.9 }
            : isSurvived
              ? { cx: 148, cy: 138, r: 4.2 }
              : { cx: 148, cy: 140, r: 3.2 };

  const eyeTwitchClass = !isEliminated ? 'lb-eye-twitch' : undefined;
  const slamClass = isAccusing ? 'lb-table-slam' : undefined;

  const rimColor = isAccusing
    ? '#ef4444'
    : isTrigger
      ? '#f43f5e'
      : isSurvived
        ? '#f472b6'
        : isEliminated
          ? '#475569'
          : '#ec4899';

  return (
    <svg
      viewBox="0 0 240 280"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Delifişek Tavşan (Cupcake)"
    >
      <defs>
        {/* Noir smoky bar backdrop */}
        <radialGradient id={`${uid}-bg`} cx="50%" cy="38%" r="68%">
          <stop offset="0%" stopColor={isAccusing ? '#3b1018' : isTrigger ? '#360d1e' : '#241826'} />
          <stop offset="55%" stopColor="#130e16" />
          <stop offset="100%" stopColor="#070508" />
        </radialGradient>

        {/* Overhead warm amber bar spotlight */}
        <linearGradient id={`${uid}-spot`} x1="25%" y1="0%" x2="65%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity={isEliminated ? '0.06' : '0.22'} />
          <stop offset="45%" stopColor="#ec4899" stopOpacity={isEliminated ? '0.03' : '0.10'} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </linearGradient>

        {/* Dirty white-grey bar fur */}
        <linearGradient id={`${uid}-fur`} x1="18%" y1="10%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#eae5dc" />
          <stop offset="42%" stopColor="#c7c0b7" />
          <stop offset="78%" stopColor="#8b837b" />
          <stop offset="100%" stopColor="#4f4844" />
        </linearGradient>

        {/* Darker muzzle & cheek shadow fur */}
        <linearGradient id={`${uid}-fur-dark`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#ada59d" />
          <stop offset="65%" stopColor="#726a63" />
          <stop offset="100%" stopColor="#3c3633" />
        </linearGradient>

        {/* Bruised dusty-pink inner ear */}
        <linearGradient id={`${uid}-ear-inner`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#83455a" />
          <stop offset="55%" stopColor="#b0657d" />
          <stop offset="100%" stopColor="#58293a" />
        </linearGradient>

        {/* Grimy off-white bar shirt */}
        <linearGradient id={`${uid}-shirt`} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#d8d1c5" />
          <stop offset="55%" stopColor="#9d958b" />
          <stop offset="100%" stopColor="#4c4541" />
        </linearGradient>

        {/* Deep burgundy satin bow tie */}
        <linearGradient id={`${uid}-bowtie`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9f1239" />
          <stop offset="45%" stopColor="#6b0f22" />
          <stop offset="100%" stopColor="#360610" />
        </linearGradient>

        {/* Suspenders dark leather/fabric */}
        <linearGradient id={`${uid}-suspender`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1f171b" />
          <stop offset="50%" stopColor="#3d242d" />
          <stop offset="100%" stopColor="#161013" />
        </linearGradient>

        {/* Tarnished brass clip */}
        <linearGradient id={`${uid}-brass`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>

        {/* Crazed iris gradient */}
        <radialGradient id={`${uid}-iris`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#7c2d12" />
        </radialGradient>

        {/* Sweat droplet gradient */}
        <linearGradient id={`${uid}-sweat`} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="55%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>

        {/* Soft noir rim glow */}
        <filter id={`${uid}-glow`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Bottom noir vignette fade */}
        <linearGradient id={`${uid}-bottom-fade`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#070508" stopOpacity="0" />
          <stop offset="100%" stopColor="#070508" stopOpacity="0.55" />
        </linearGradient>

        {/* Smoke blur */}
        <filter id={`${uid}-smoke-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>

      {/* Background Noir Bar Vignette */}
      <rect width="240" height="280" rx="14" fill={`url(#${uid}-bg)`} />
      <polygon points="30,0 165,0 225,280 0,280" fill={`url(#${uid}-spot)`} />

      {/* Subtle bar neon tube aura behind Cupcake */}
      <ellipse
        cx="132"
        cy="132"
        rx="82"
        ry="92"
        fill={rimColor}
        opacity={isEliminated ? 0.04 : isSurvived || isAccusing ? 0.16 : 0.09}
      />

      {/* Noir cigarette smoke wisps */}
      {!isEliminated && (
        <g opacity={isThinking ? 0.42 : 0.24} filter={`url(#${uid}-smoke-blur)`}>
          <path
            d="M36 235 C22 195, 52 170, 32 132 C18 106, 46 82, 34 50"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M204 220 C216 184, 188 158, 206 122 C218 96, 195 70, 204 42"
            fill="none"
            stroke="#f9a8d4"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Main Character Group */}
      <g
        className={slamClass}
        opacity={isEliminated ? 0.62 : 1}
        style={isEliminated ? { filter: 'saturate(0.35) contrast(1.08)' } : undefined}
      >
        {/* Shoulders, Grimy Shirt & Suspenders */}
        <g id={`${uid}-torso`}>
          {/* Dark hunched coat/back silhouette */}
          <path
            d="M24 280 C26 232, 54 208, 92 204 L148 204 C186 208, 214 232, 216 280 Z"
            fill="#141014"
          />

          {/* Grimy bar shirt torso */}
          <path
            d="M44 280 C46 238, 66 212, 96 206 L144 206 C174 212, 194 238, 196 280 Z"
            fill={`url(#${uid}-shirt)`}
            stroke="#2a2224"
            strokeWidth="1.5"
          />

          {/* Shirt dirt/smoke smudges & button placket */}
          <path d="M120 218 L118 280" stroke="#5c534c" strokeWidth="1.6" strokeDasharray="3 1" />
          <circle cx="119" cy="244" r="2.2" fill="#3a322e" />
          <circle cx="119" cy="264" r="2.2" fill="#3a322e" />
          <ellipse cx="82" cy="248" rx="14" ry="8" fill="#5b524b" opacity="0.22" />
          <ellipse cx="154" cy="262" rx="12" ry="6" fill="#463e38" opacity="0.25" />

          {/* Furred neck emerging from collar */}
          <path
            d="M94 188 L146 188 L142 218 C130 226, 110 226, 98 218 Z"
            fill={`url(#${uid}-fur-dark)`}
          />
          {/* Neck fur tufts */}
          <path
            d="M98 204 L93 214 L106 216 L114 224 L122 217 L131 223 L139 214 L147 212 L141 201 Z"
            fill="#b6aea5"
            opacity="0.7"
          />

          {/* Rumpled shirt collar flaps */}
          <path
            d="M93 200 L82 222 L113 219 L106 202 Z"
            fill="#ded7cb"
            stroke="#3a312e"
            strokeWidth="1.4"
          />
          <path
            d="M147 200 L160 224 L126 218 L134 202 Z"
            fill="#cfc7bb"
            stroke="#3a312e"
            strokeWidth="1.4"
          />

          {/* Suspenders (Gömlek Askısı) */}
          <path
            d="M74 210 L88 207 L82 280 L64 280 Z"
            fill={`url(#${uid}-suspender)`}
            stroke="#0e0a0c"
            strokeWidth="1.2"
          />
          <path
            d="M166 210 L152 207 L158 280 L176 280 Z"
            fill={`url(#${uid}-suspender)`}
            stroke="#0e0a0c"
            strokeWidth="1.2"
          />
          {/* Suspender stitching / pinstripe */}
          <path d="M77 212 L71 280" stroke="#7f1d1d" strokeWidth="1.2" strokeDasharray="4 3" />
          <path d="M163 212 L169 280" stroke="#7f1d1d" strokeWidth="1.2" strokeDasharray="4 3" />
          {/* Brass clips */}
          <rect
            x="70"
            y="236"
            width="14"
            height="8"
            rx="1.5"
            transform="rotate(4 77 240)"
            fill={`url(#${uid}-brass)`}
            stroke="#291808"
            strokeWidth="1"
          />
          <rect
            x="156"
            y="236"
            width="14"
            height="8"
            rx="1.5"
            transform="rotate(-4 163 240)"
            fill={`url(#${uid}-brass)`}
            stroke="#291808"
            strokeWidth="1"
          />

          {/* Crooked Burgundy Bow Tie (Yamuk Bordo Papyon) */}
          <g transform="translate(120, 222) rotate(-11)">
            {/* Shadow under bow tie */}
            <ellipse cx="0" cy="4" rx="28" ry="10" fill="#000000" opacity="0.45" />
            {/* Left wing */}
            <path
              d="M-3 -3 L-27 -13 C-31 -5, -31 7, -26 14 L-3 4 Z"
              fill={`url(#${uid}-bowtie)`}
              stroke="#24050b"
              strokeWidth="1.4"
            />
            {/* Right wing (slightly droopier) */}
            <path
              d="M3 -3 L28 -11 C32 -2, 31 10, 25 16 L3 4 Z"
              fill={`url(#${uid}-bowtie)`}
              stroke="#24050b"
              strokeWidth="1.4"
            />
            {/* Satin crease lines */}
            <path d="M-7 -1 L-21 -6 M-7 2 L-20 8" stroke="#fb7185" strokeOpacity="0.35" strokeWidth="1" />
            <path d="M7 -1 L22 -5 M7 2 L21 9" stroke="#fb7185" strokeOpacity="0.3" strokeWidth="1" />
            {/* Center knot */}
            <rect
              x="-6"
              y="-6"
              width="12"
              height="13"
              rx="3"
              fill="#881337"
              stroke="#24050b"
              strokeWidth="1.4"
            />
            <path d="M-2 -4 L-2 5" stroke="#fda4af" strokeOpacity="0.3" strokeWidth="1.1" />
          </g>

          {/* Rim light edge along right shoulder */}
          <path
            d="M168 212 C188 224, 200 246, 203 280"
            fill="none"
            stroke={rimColor}
            strokeWidth="1.8"
            strokeOpacity={isEliminated ? 0.15 : 0.55}
          />
        </g>

        {/* Head, Ears, Eyes & Unhinged Grin */}
        <g transform={headTransform}>
          {/* === EARS === */}
          {/* Left Ear (Long upright, slightly ragged fur) */}
          <g transform={isSweating ? 'rotate(-7 92 98)' : isEliminated ? 'rotate(-16 92 98)' : undefined}>
            <path
              d="M84 102 C74 70, 66 36, 73 16 C77 7, 89 9, 95 22 C102 42, 102 74, 103 102 Z"
              fill={`url(#${uid}-fur)`}
              stroke="#231e1f"
              strokeWidth="1.8"
            />
            {/* Fur tufts on left ear edge */}
            <path d="M70 52 L64 46 L71 44 M73 30 L68 24 L74 23" fill="#cfc8bf" stroke="#231e1f" strokeWidth="1.2" />
            {/* Inner ear canal */}
            <path
              d="M86 95 C79 68, 75 40, 79 23 C82 18, 88 20, 91 30 C95 48, 95 72, 95 95 Z"
              fill={`url(#${uid}-ear-inner)`}
            />
            {/* Inner ear veins/shadow */}
            <path d="M84 40 C86 56, 87 72, 88 86" stroke="#3b1724" strokeWidth="1.1" opacity="0.55" fill="none" />
          </g>

          {/* Right Ear (Bent/crooked tip with V-shaped notch — çentikli & bükük) */}
          <g
            transform={
              isAccusing
                ? 'rotate(5 148 100)'
                : isSweating || isEliminated
                  ? 'rotate(14 148 100)'
                  : undefined
            }
          >
            {/* Base ascending shaft */}
            <path
              d="M137 102 C138 74, 141 44, 150 27 C154 20, 165 21, 168 31 C172 44, 168 72, 157 103 Z"
              fill={`url(#${uid}-fur)`}
              stroke="#231e1f"
              strokeWidth="1.8"
            />
            {/* Bent drooping tip with chewed/torn notch (çentik) */}
            <path
              d="M150 27 C157 17, 174 20, 187 34 L177 40 L186 47 C189 53, 183 58, 175 55 C168 51, 163 45, 159 42 Z"
              fill={`url(#${uid}-fur-dark)`}
              stroke="#231e1f"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Inner ear shadow */}
            <path
              d="M144 96 C145 72, 148 48, 154 34 C157 29, 162 32, 161 42 C160 58, 156 76, 151 96 Z"
              fill={`url(#${uid}-ear-inner)`}
            />
            {/* Crease line at the bend + neon rim highlight */}
            <path d="M152 32 C158 34, 164 38, 166 44" stroke="#2c2425" strokeWidth="1.6" fill="none" />
            <path
              d="M168 31 C171 45, 167 72, 157 100"
              fill="none"
              stroke={rimColor}
              strokeWidth="1.8"
              strokeOpacity={isEliminated ? 0.15 : 0.65}
            />
          </g>

          {/* === HEAD SILHOUETTE & DIRTY BAR FUR === */}
          <path
            d="M72 138 C64 114, 79 92, 120 92 C161 92, 176 114, 168 138 C178 148, 182 163, 171 174 C162 183, 154 196, 120 198 C86 196, 78 183, 69 174 C58 163, 62 148, 72 138 Z"
            fill={`url(#${uid}-fur)`}
            stroke="#231e1f"
            strokeWidth="2"
          />

          {/* Ragged Cheek & Forehead Fur Tufts */}
          <path
            d="M66 150 L56 155 L64 161 L55 167 L67 171"
            fill="#b6aea5"
            stroke="#231e1f"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M174 150 L184 155 L176 161 L185 167 L173 171"
            fill="#9b928a"
            stroke="#231e1f"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Forehead messy fur tuft */}
          <path
            d="M111 94 L115 84 L121 92 L127 83 L129 94"
            fill="#dad4cb"
            stroke="#231e1f"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Neon rim highlight along right cheek */}
          <path
            d="M158 106 C173 122, 178 148, 172 170"
            fill="none"
            stroke={rimColor}
            strokeWidth="2"
            strokeOpacity={isEliminated ? 0.15 : 0.7}
            filter={!isEliminated ? `url(#${uid}-glow)` : undefined}
          />

          {/* Dark sleep-deprived / smoky noir eye rings */}
          <ellipse cx="94" cy="140" rx="21" ry="18" fill="#463e42" opacity="0.58" />
          <ellipse cx="147" cy="141" rx="19" ry="14" fill="#3a3236" opacity="0.65" />

          {/* === ASYMMETRICAL CRAZED EYES === */}
          {isEliminated ? (
            /* Eliminated: X Eyes */
            <g id={`${uid}-eyes-eliminated`}>
              {/* Left sunken socket + X */}
              <ellipse cx="94" cy="138" rx="15" ry="14" fill="#1b151a" stroke="#0f0b0e" strokeWidth="1.6" />
              <path
                d="M84 128 L104 148 M104 128 L84 148"
                stroke="#cbd5e1"
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <path
                d="M84 128 L104 148 M104 128 L84 148"
                stroke="#991b1b"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Right sunken socket + X */}
              <ellipse cx="147" cy="140" rx="13" ry="10" fill="#1b151a" stroke="#0f0b0e" strokeWidth="1.6" />
              <path
                d="M138 133 L156 147 M156 133 L138 147"
                stroke="#cbd5e1"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
            </g>
          ) : (
            <g id={`${uid}-eyes-alive`}>
              {/* LEFT EYE: Huge, wide-open, bloodshot manic eye (.lb-eye-twitch) */}
              <g className={eyeTwitchClass}>
                <ellipse
                  cx="94"
                  cy="138"
                  rx={isSweating || isTrigger ? 17.5 : 16}
                  ry={isSurvived ? 12.5 : isSweating || isTrigger ? 17 : 15.5}
                  fill="#f8f4ed"
                  stroke="#1c1518"
                  strokeWidth="2"
                />
                {/* Bloodshot veins */}
                <path
                  d="M79 135 L85 137 M81 144 L86 142 M108 133 L103 136 M106 146 L101 143"
                  stroke="#dc2626"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity={isAccusing || isTrigger ? 0.9 : 0.65}
                />
                {/* Concentric crazed iris */}
                <circle cx={leftPupil.cx} cy={leftPupil.cy} r="7.5" fill={`url(#${uid}-iris)`} />
                <circle cx={leftPupil.cx} cy={leftPupil.cy} r={leftPupil.r} fill="#09070a" />
                {/* Sharp specular highlights */}
                <circle cx={leftPupil.cx - 2.6} cy={leftPupil.cy - 2.8} r="2.1" fill="#ffffff" />
                <circle cx={leftPupil.cx + 2.5} cy={leftPupil.cy + 2.2} r="1" fill="#fbcfe8" />

                {/* Survived manic upward cheek squint */}
                {isSurvived && (
                  <path
                    d="M78 145 Q94 139 110 145 L110 156 L78 156 Z"
                    fill={`url(#${uid}-fur)`}
                    stroke="#231e1f"
                    strokeWidth="1.6"
                  />
                )}
              </g>

              {/* RIGHT EYE: Narrowed/squinting twitchy eye (kısık çılgın göz) */}
              <g className={isSweating || isTrigger ? eyeTwitchClass : undefined}>
                {/* Narrowed sclera slit */}
                <path
                  d={
                    isAccusing
                      ? 'M131 138 Q148 130 164 137 Q148 148 131 138 Z'
                      : 'M132 140 Q148 133 163 139 Q148 147 132 140 Z'
                  }
                  fill="#f3ede3"
                  stroke="#1c1518"
                  strokeWidth="1.8"
                />
                {/* Bloodshot corner */}
                <path d="M157 139 L161 139" stroke="#dc2626" strokeWidth="1.2" />
                {/* Iris & pupil */}
                <circle cx={rightPupil.cx} cy={rightPupil.cy} r="5.6" fill={`url(#${uid}-iris)`} />
                <circle cx={rightPupil.cx} cy={rightPupil.cy} r={rightPupil.r} fill="#09070a" />
                <circle cx={rightPupil.cx - 1.8} cy={rightPupil.cy - 1.6} r="1.4" fill="#ffffff" />

                {/* Heavy drooping upper lid */}
                <path
                  d={
                    isAccusing
                      ? 'M129 135 Q148 128 166 135'
                      : 'M130 137 Q148 131 165 137'
                  }
                  fill="none"
                  stroke="#1f181b"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Baggy bruised under-eye crease */}
                <path
                  d="M134 147 Q148 152 161 146"
                  fill="none"
                  stroke="#52464b"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>
            </g>
          )}

          {/* Expressive Eyebrows & Scar */}
          <path
            d={
              isAccusing
                ? 'M76 116 L108 127'
                : isSweating
                  ? 'M75 123 Q90 112 108 119'
                  : isBluffing
                    ? 'M75 117 Q92 108 109 118'
                    : isThinking
                      ? 'M77 120 Q93 116 108 122'
                      : 'M76 119 Q92 111 108 121'
            }
            fill="none"
            stroke="#2a2224"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d={
              isAccusing
                ? 'M131 128 L164 117'
                : isSweating
                  ? 'M132 126 Q148 120 164 128'
                  : 'M132 130 Q148 124 165 127'
            }
            fill="none"
            stroke="#2a2224"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Jagged scar over right brow */}
          <path
            d="M153 116 L157 125 L154 132"
            fill="none"
            stroke="#7f1d1d"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* === SNOUT, NOSE & WHISKERS === */}
          {/* Swollen muzzle pads */}
          <ellipse cx="108" cy="161" rx="15" ry="11" fill="#d8d1c7" stroke="#2d2626" strokeWidth="1.3" />
          <ellipse cx="132" cy="161" rx="15" ry="11" fill="#cfc7bc" stroke="#2d2626" strokeWidth="1.3" />
          {/* Whisker dots */}
          <circle cx="102" cy="159" r="1.1" fill="#463e3b" />
          <circle cx="107" cy="163" r="1.1" fill="#463e3b" />
          <circle cx="99" cy="164" r="1.1" fill="#463e3b" />
          <circle cx="138" cy="159" r="1.1" fill="#463e3b" />
          <circle cx="133" cy="163" r="1.1" fill="#463e3b" />
          <circle cx="141" cy="164" r="1.1" fill="#463e3b" />

          {/* Crooked wild whiskers */}
          <path
            d="M99 160 C78 156, 62 158, 48 164 M98 165 C76 167, 62 172, 51 178"
            fill="none"
            stroke="#dcd5cb"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M141 160 C162 155, 178 157, 192 162 M142 165 C164 168, 178 174, 188 181"
            fill="none"
            stroke="#dcd5cb"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* Pink-grey rabbit nose */}
          <path
            d="M113 151 C116 147, 124 147, 127 151 C128 155, 122 159, 120 159 C118 159, 112 155, 113 151 Z"
            fill="#c06c84"
            stroke="#2b1b22"
            strokeWidth="1.4"
          />
          <ellipse cx="118" cy="151" rx="2.5" ry="1.2" fill="#fbcfe8" opacity="0.65" />

          {/* === CREEPY GRIN WITH FRONT BUCK TEETH === */}
          {isAccusing ? (
            /* Accusing: Furious wide-open snarl */
            <g id={`${uid}-mouth-accusing`}>
              <path
                d="M87 171 Q120 162 153 171 Q150 192 120 193 Q90 192 87 171 Z"
                fill="#1e070d"
                stroke="#1c1416"
                strokeWidth="2"
              />
              {/* Tongue */}
              <path d="M104 189 Q120 181 136 189 Q120 193 104 189 Z" fill="#9f1239" />
              {/* Prominent front buck teeth + side fangs */}
              <path d="M112 167 L112 179 L119 178 L119 167 Z" fill="#f3eee5" stroke="#2c2422" strokeWidth="1.1" />
              <path d="M121 167 L121 178 L128 179 L128 167 Z" fill="#ebe4d8" stroke="#2c2422" strokeWidth="1.1" />
              <polygon points="97,170 102,176 105,169" fill="#e5ddd0" />
              <polygon points="143,170 138,176 135,169" fill="#e5ddd0" />
              {/* Lower teeth */}
              <path d="M106 189 L109 184 L113 189 M127 189 L131 184 L134 189" fill="#d6cec0" />
            </g>
          ) : isSurvived ? (
            /* Survived: Manic cackling open mouth */
            <g id={`${uid}-mouth-survived`}>
              <path
                d="M86 168 Q120 171 154 166 Q148 193 120 194 Q92 193 86 168 Z"
                fill="#260912"
                stroke="#1c1416"
                strokeWidth="2"
              />
              <ellipse cx="120" cy="187" rx="14" ry="5" fill="#be185d" />
              {/* Big buck teeth */}
              <path d="M112 168 L112 180 L119 179 L119 168 Z" fill="#f7f3eb" stroke="#2c2422" strokeWidth="1.1" />
              <path d="M121 168 L121 179 L128 180 L128 168 Z" fill="#eee8dc" stroke="#2c2422" strokeWidth="1.1" />
              <path d="M97 169 L102 175 L107 169 M133 169 L138 175 L143 168" fill="#dfd7ca" />
            </g>
          ) : isSweating || isTrigger ? (
            /* Sweating / Trigger: Clenched jittery grimace with exposed buck teeth */
            <g id={`${uid}-mouth-tense`}>
              <path
                d="M88 173 Q120 166 152 173 Q149 186 120 186 Q91 186 88 173 Z"
                fill="#1a090e"
                stroke="#1c1416"
                strokeWidth="1.9"
              />
              {/* Clenched top & bottom teeth */}
              <path
                d="M95 173 L145 173 L142 183 L98 183 Z"
                fill="#ebe4d7"
                stroke="#2c2422"
                strokeWidth="1.2"
              />
              {/* Prominent center buck tooth split */}
              <path
                d="M112 171 L112 184 M120 171 L120 184 M128 171 L128 184 M104 173 L104 182 M136 173 L136 182"
                stroke="#322826"
                strokeWidth="1.2"
              />
              <path d="M97 178 L143 178" stroke="#453835" strokeWidth="1" />
            </g>
          ) : isThinking ? (
            /* Thinking: Crooked scheming smirk with one buck tooth peeking */
            <g id={`${uid}-mouth-thinking`}>
              <path
                d="M94 175 Q116 179 144 169"
                fill="none"
                stroke="#1c1416"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M141 166 Q146 170 144 174" fill="none" stroke="#1c1416" strokeWidth="1.6" />
              {/* Single peeking buck tooth */}
              <path
                d="M113 174 L113 181 L120 181 L120 174 Z"
                fill="#ebe4d8"
                stroke="#2c2422"
                strokeWidth="1.1"
              />
            </g>
          ) : isEliminated ? (
            /* Eliminated: Slack parted jaw with lifeless buck teeth */
            <g id={`${uid}-mouth-eliminated`}>
              <path
                d="M98 176 Q120 171 142 177 Q138 187 120 186 Q102 187 98 176 Z"
                fill="#180d11"
                stroke="#1c1416"
                strokeWidth="1.8"
              />
              <path d="M113 174 L113 182 L119 181 L119 174 Z" fill="#cfc7b9" stroke="#2c2422" strokeWidth="1" />
              <path d="M121 174 L121 181 L127 182 L127 174 Z" fill="#bfb7a9" stroke="#2c2422" strokeWidth="1" />
            </g>
          ) : (
            /* Idle & Bluffing: Iconic asymmetrical unhinged Cupcake grin with buck teeth */
            <g id={`${uid}-mouth-grin`}>
              <path
                d={
                  isBluffing
                    ? 'M86 167 Q122 185 157 161 Q148 188 120 187 Q93 186 86 167 Z'
                    : 'M89 170 Q121 184 152 165 Q145 186 120 185 Q96 184 89 170 Z'
                }
                fill="#1f070e"
                stroke="#1c1416"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Two large slightly chipped rabbit buck teeth */}
              <path
                d="M112 171 L112 183 L118 182 L119 172 Z"
                fill="#f4efe6"
                stroke="#2c2422"
                strokeWidth="1.1"
              />
              <path
                d="M121 172 L121 183 L128 181 L128 171 Z"
                fill="#e7dfd2"
                stroke="#2c2422"
                strokeWidth="1.1"
              />
              {/* Side teeth peeking in the stretched grin */}
              <path d="M101 172 L104 178 L108 173" fill="#dcd4c6" />
              <path d="M132 172 L136 177 L139 170" fill="#dcd4c6" />
              {/* Grin cheek creases */}
              <path d="M84 166 Q88 171 86 176" fill="none" stroke="#3a3030" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M155 160 Q158 166 153 171" fill="none" stroke="#3a3030" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          )}

          {/* Sweat Drops (.lb-sweat-drop) */}
          {isSweating && (
            <g id={`${uid}-sweat-drops`}>
              <path
                className="lb-sweat-drop"
                d="M74 106 C74 106, 68 117, 68 121 C68 124.5, 70.7 127, 74 127 C77.3 127, 80 124.5, 80 121 C80 117, 74 106, 74 106 Z"
                fill={`url(#${uid}-sweat)`}
                stroke="#0c4a6e"
                strokeWidth="1"
              />
              <circle cx="72.5" cy="120" r="1.4" fill="#ffffff" opacity="0.85" />

              <path
                className="lb-sweat-drop"
                d="M167 124 C167 124, 162 133, 162 136 C162 138.8, 164.2 141, 167 141 C169.8 141, 172 138.8, 172 136 C172 133, 167 124, 167 124 Z"
                fill={`url(#${uid}-sweat)`}
                stroke="#0c4a6e"
                strokeWidth="0.9"
              />
              <circle cx="165.8" cy="135.5" r="1.1" fill="#ffffff" opacity="0.85" />

              <path
                className="lb-sweat-drop"
                d="M84 156 C84 156, 80 163, 80 165.5 C80 167.8, 81.8 169.5, 84 169.5 C86.2 169.5, 88 167.8, 88 165.5 C88 163, 84 156, 84 156 Z"
                fill={`url(#${uid}-sweat)`}
                stroke="#0c4a6e"
                strokeWidth="0.8"
              />
            </g>
          )}

          {/* Mood Accent Overlays */}
          {isAccusing && (
            <g id={`${uid}-fx-accusing`} stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" opacity="0.9">
              <path d="M52 108 L63 114 M48 122 L60 123 M186 108 L175 114 M191 122 L179 123" />
              {/* Anger vein pop on forehead */}
              <path d="M132 103 L135 108 L130 111 M141 103 L138 108 L143 111" fill="none" strokeWidth="1.6" />
            </g>
          )}

          {isTrigger && (
            <g id={`${uid}-fx-trigger`} opacity="0.85">
              <circle cx="94" cy="138" r="24" fill="none" stroke="#f43f5e" strokeWidth="1.3" strokeDasharray="4 4" />
              <path d="M56 96 L68 106 M184 96 L172 106" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          )}

          {isSurvived && (
            <g id={`${uid}-fx-survived`} fill="#f472b6" opacity="0.9">
              <path d="M56 104 L59 111 L66 114 L59 117 L56 124 L53 117 L46 114 L53 111 Z" />
              <path d="M184 100 L186 105 L191 107 L186 109 L184 114 L182 109 L177 107 L182 105 Z" />
            </g>
          )}
        </g>

        {/* Accusing foreground slamming fist/paw silhouette */}
        {isAccusing && (
          <g id={`${uid}-slam-paw`}>
            <path
              d="M42 280 C40 258, 52 246, 68 248 C82 250, 90 264, 88 280 Z"
              fill={`url(#${uid}-fur-dark)`}
              stroke="#1f1719"
              strokeWidth="2"
            />
            <path d="M54 256 L58 268 M66 254 L68 268 M77 258 L77 270" stroke="#2c2325" strokeWidth="1.6" />
          </g>
        )}
      </g>

      {/* Bottom Noir Vignette Fade */}
      <rect x="0" y="232" width="240" height="48" rx="14" fill={`url(#${uid}-bottom-fade)`} />
    </svg>
  );
};

export default RabbitCharacter;
