import React, { useId } from 'react';
import type { CharacterMood } from '../types';

export interface CharacterSvgProps {
  mood: CharacterMood;
  className?: string;
}

const MOOD_ROOT_ANIMATION: Record<CharacterMood, string> = {
  idle: 'lb-idle-breath',
  thinking: 'lb-head-tilt',
  bluffing: 'lb-idle-breath',
  accusing: 'lb-table-slam',
  sweating: 'lb-idle-breath',
  trigger: 'lb-idle-breath',
  survived: 'lb-idle-breath',
  eliminated: 'lb-eliminated-slump',
};

export const BoarCharacter: React.FC<CharacterSvgProps> = ({ mood, className = '' }) => {
  const rawId = useId();
  const uid = `boar-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const isEliminated = mood === 'eliminated';
  const isAccusing = mood === 'accusing';
  const isBluffing = mood === 'bluffing';
  const isThinking = mood === 'thinking';
  const isSweating = mood === 'sweating';
  const isTrigger = mood === 'trigger';
  const isSurvived = mood === 'survived';

  const rootAnimClass = MOOD_ROOT_ANIMATION[mood];

  // Eye geometry adjustments by mood
  const leftPupilOffset = isThinking ? -2.2 : isBluffing ? 1.5 : 0;
  const rightPupilOffset = isThinking ? -2.2 : isBluffing ? 1.5 : 0;
  const pupilRadius = isTrigger ? 2.1 : isSweating ? 2.5 : isAccusing ? 3.1 : 3.5;

  // Brow angle / height adjustments
  const browTransform = isAccusing
    ? 'translate(0, 3) rotate(0)'
    : isThinking
      ? 'translate(0, -1.5)'
      : isTrigger || isSweating
        ? 'translate(0, -1)'
        : isSurvived
          ? 'translate(0, -2)'
          : 'translate(0, 0)';

  return (
    <svg
      viewBox="0 0 240 240"
      role="img"
      aria-label={`Bristle Yaban Domuzu (${mood})`}
      className={`${rootAnimClass} ${className}`.trim()}
      style={{ overflow: 'visible' }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Dramatic Bar Ambient Spotlight */}
        <radialGradient id={`${uid}-bg-glow`} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor={isAccusing ? '#7f1d1d' : isTrigger ? '#581c1c' : '#3a2218'} stopOpacity="0.85" />
          <stop offset="55%" stopColor="#1b110f" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#090607" stopOpacity="0" />
        </radialGradient>

        {/* Fur / Head Base Shading: Dark Brown-Charcoal */}
        <radialGradient id={`${uid}-fur-main`} cx="45%" cy="35%" r="68%">
          <stop offset="0%" stopColor="#4f372b" />
          <stop offset="48%" stopColor="#31211a" />
          <stop offset="82%" stopColor="#1c1310" />
          <stop offset="100%" stopColor="#100a08" />
        </radialGradient>

        {/* Heavy Brow & Cheekbone Highlight */}
        <linearGradient id={`${uid}-fur-ridge`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6a4b3a" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#38251d" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#170f0c" />
        </linearGradient>

        {/* Snout Flesh Tone */}
        <radialGradient id={`${uid}-snout`} cx="46%" cy="32%" r="64%">
          <stop offset="0%" stopColor="#7a4c42" />
          <stop offset="45%" stopColor="#5a342d" />
          <stop offset="85%" stopColor="#381f1b" />
          <stop offset="100%" stopColor="#231210" />
        </radialGradient>

        {/* Snout Tip Wet Disc */}
        <radialGradient id={`${uid}-snout-tip`} cx="44%" cy="34%" r="65%">
          <stop offset="0%" stopColor="#8d554c" />
          <stop offset="55%" stopColor="#5c312b" />
          <stop offset="100%" stopColor="#2c1412" />
        </radialGradient>

        {/* Curved Ivory Tusk Gradient */}
        <linearGradient id={`${uid}-tusk`} x1="0%" y1="100%" x2="80%" y2="0%">
          <stop offset="0%" stopColor="#7c6345" />
          <stop offset="28%" stopColor="#cbb791" />
          <stop offset="68%" stopColor="#efe4ca" />
          <stop offset="100%" stopColor="#fffaf0" />
        </linearGradient>

        {/* Heavy Leather Vest */}
        <linearGradient id={`${uid}-leather`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#342a27" />
          <stop offset="45%" stopColor="#1c1615" />
          <stop offset="100%" stopColor="#0c0909" />
        </linearGradient>

        {/* Leather Lapel Sheen */}
        <linearGradient id={`${uid}-lapel`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4c3e39" />
          <stop offset="42%" stopColor="#241c1a" />
          <stop offset="100%" stopColor="#100c0b" />
        </linearGradient>

        {/* Undershirt Charcoal */}
        <linearGradient id={`${uid}-shirt`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#231e20" />
          <stop offset="100%" stopColor="#0c0a0b" />
        </linearGradient>

        {/* Cuban Gold Chain */}
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff2a6" />
          <stop offset="28%" stopColor="#f2be3d" />
          <stop offset="62%" stopColor="#b87914" />
          <stop offset="88%" stopColor="#f8cf5c" />
          <stop offset="100%" stopColor="#784b08" />
        </linearGradient>

        {/* Cigar Body */}
        <linearGradient id={`${uid}-cigar`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7c4a26" />
          <stop offset="50%" stopColor="#522c14" />
          <stop offset="100%" stopColor="#2a1408" />
        </linearGradient>

        {/* Glowing Ember */}
        <radialGradient id={`${uid}-ember`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="45%" stopColor="#ff7b1c" />
          <stop offset="85%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#3b0d0c" stopOpacity="0" />
        </radialGradient>

        {/* Sweat Drop Gradient */}
        <linearGradient id={`${uid}-sweat`} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.7" />
        </linearGradient>

        {/* Dramatic Drop Shadow */}
        <filter id={`${uid}-shadow`} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#000000" floodOpacity="0.68" />
        </filter>

        {/* Subtle Ember Bloom */}
        <filter id={`${uid}-ember-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Ambient Backdrop Halo */}
      <circle cx="120" cy="116" r="102" fill={`url(#${uid}-bg-glow)`} />

      {/* =====================================================================
          1. HEAVY SHOULDERS, LEATHER VEST & GOLD CHAIN
         ===================================================================== */}
      <g filter={`url(#${uid}-shadow)`}>
        {/* Massive Boar Neck & Trapezius Base */}
        <path
          d="M 52 198 C 56 164, 72 146, 88 140 L 152 140 C 168 146, 184 164, 188 198 Z"
          fill="#1b120e"
        />

        {/* Dark Undershirt */}
        <path
          d="M 74 166 Q 120 176 166 166 L 175 224 L 65 224 Z"
          fill={`url(#${uid}-shirt)`}
        />
        {/* Shirt Collar Crease & Chest Fur Shadow */}
        <path
          d="M 96 171 Q 120 190 144 171"
          fill="none"
          stroke="#070506"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M 108 175 L 112 184 M 120 178 L 120 187 M 132 175 L 128 184"
          stroke="#3b2820"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Heavy Leather Vest Left & Right Panels */}
        <path
          d="M 28 228 C 30 194, 42 170, 68 158 L 92 154 L 100 228 Z"
          fill={`url(#${uid}-leather)`}
          stroke="#090707"
          strokeWidth="2"
        />
        <path
          d="M 212 228 C 210 194, 198 170, 172 158 L 148 154 L 140 228 Z"
          fill={`url(#${uid}-leather)`}
          stroke="#090707"
          strokeWidth="2"
        />

        {/* Vest Shoulder Pads & Seam Stitching */}
        <path
          d="M 38 192 Q 55 170 76 164 M 202 192 Q 185 170 164 164"
          fill="none"
          stroke="#574640"
          strokeWidth="1.4"
          strokeDasharray="3 3"
          opacity="0.75"
        />

        {/* Heavy Folded Leather Lapels */}
        <path
          d="M 74 156 L 98 158 L 104 206 L 82 214 L 64 180 Z"
          fill={`url(#${uid}-lapel)`}
          stroke="#0c0908"
          strokeWidth="1.8"
        />
        <path
          d="M 166 156 L 142 158 L 136 206 L 158 214 L 176 180 Z"
          fill={`url(#${uid}-lapel)`}
          stroke="#0c0908"
          strokeWidth="1.8"
        />

        {/* Lapel Highlight Edge */}
        <path
          d="M 75 158 L 66 179 L 82 211"
          fill="none"
          stroke="#6e5a53"
          strokeWidth="1.2"
          opacity="0.65"
        />
        <path
          d="M 165 158 L 174 179 L 158 211"
          fill="none"
          stroke="#6e5a53"
          strokeWidth="1.2"
          opacity="0.65"
        />

        {/* Metal Studs / Rivets on Vest */}
        {[
          [73, 181],
          [81, 198],
          [167, 181],
          [159, 198],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="3.4" fill="#1b1817" />
            <circle cx={cx} cy={cy} r="2.4" fill="#9ca3af" />
            <circle cx={cx - 0.7} cy={cy - 0.7} r="0.9" fill="#f9fafb" />
          </g>
        ))}

        {/* Heavy Cuban Gold Chain */}
        <g>
          {/* Chain Drop Shadow */}
          <path
            d="M 88 164 Q 120 198 152 164"
            fill="none"
            stroke="#060404"
            strokeWidth="11"
            strokeLinecap="round"
            opacity="0.68"
          />
          {/* Interlocking Heavy Links */}
          <path
            d="M 89 162 Q 120 195 151 162"
            fill="none"
            stroke={`url(#${uid}-gold)`}
            strokeWidth="7.8"
            strokeLinecap="round"
          />
          <path
            d="M 91 164 Q 120 196 149 164"
            fill="none"
            stroke="#593506"
            strokeWidth="7.2"
            strokeDasharray="4 4"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M 91 161 Q 120 193 149 161"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.2"
            strokeDasharray="5 3"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Heavy Gold Medallion / Clasp Tag */}
          <rect
            x="114"
            y="177"
            width="12"
            height="14"
            rx="2.5"
            fill={`url(#${uid}-gold)`}
            stroke="#452703"
            strokeWidth="1.2"
          />
          <line x1="117" y1="181" x2="123" y2="181" stroke="#fef9c3" strokeWidth="1.1" opacity="0.85" />
        </g>
      </g>

      {/* =====================================================================
          2. EARS & BRISTLY MANE SILHOUETTE
         ===================================================================== */}
      <g filter={`url(#${uid}-shadow)`}>
        {/* Left Ear (with battle notch!) */}
        <path
          d="M 62 76 C 42 56, 30 34, 42 22 C 54 14, 72 34, 80 54 Z"
          fill="#261914"
          stroke="#0f0907"
          strokeWidth="2"
        />
        <path
          d="M 61 70 C 48 56, 40 38, 47 30 C 54 25, 66 38, 74 54 Z"
          fill="#4a2824"
        />
        {/* Ear Battle Notch */}
        <polygon points="36,36 44,38 39,45" fill="#0d0807" />
        <path d="M 37 36 L 44 38 L 40 44" fill="none" stroke="#150d0b" strokeWidth="1.4" />

        {/* Right Ear + Gold Ear Ring */}
        <path
          d="M 178 76 C 198 56, 210 34, 198 22 C 186 14, 168 34, 160 54 Z"
          fill="#261914"
          stroke="#0f0907"
          strokeWidth="2"
        />
        <path
          d="M 179 70 C 192 56, 200 38, 193 30 C 186 25, 174 38, 166 54 Z"
          fill="#42231f"
        />
        <circle
          cx="196"
          cy="49"
          r="5"
          fill="none"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="2.4"
        />

        {/* Spiky Charcoal-Brown Bristle Crest on Top of Head */}
        <path
          d="M 80 48 L 88 26 L 100 38 L 111 18 L 122 36 L 134 20 L 144 39 L 156 28 L 161 50 Z"
          fill="#1b120e"
          stroke="#0a0605"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M 94 42 L 111 24 L 120 38 L 133 26 L 144 43"
          fill="none"
          stroke="#593f32"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Main Muscular Boar Skull & Cheek Jowls */}
        <path
          d="M 60 88
             C 56 58, 82 36, 120 36
             C 158 36, 184 58, 180 88
             C 192 108, 194 134, 178 152
             C 164 166, 144 174, 120 174
             C 96 174, 76 166, 62 152
             C 46 134, 48 108, 60 88 Z"
          fill={`url(#${uid}-fur-main)`}
          stroke="#0b0706"
          strokeWidth="2.4"
        />

        {/* Coarse Cheek Bristle Tuft Strokes */}
        <path
          d="M 54 114 L 44 118 M 55 124 L 43 130 M 59 135 L 48 143
             M 186 114 L 196 118 M 185 124 L 197 130 M 181 135 L 192 143"
          stroke="#231712"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M 57 118 L 49 122 M 183 118 L 191 122"
          stroke="#5a4033"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.75"
        />

        {/* Dramatic Facial Rim Shadow Under Jowls */}
        <path
          d="M 64 148 C 82 167, 158 167, 176 148 C 162 162, 78 162, 64 148 Z"
          fill="#090504"
          opacity="0.82"
        />

        {/* Forehead Fur Wrinkles & Heavy Bone Plates */}
        <path
          d="M 74 70 C 92 54, 148 54, 166 70 C 154 61, 86 61, 74 70 Z"
          fill="#150d0a"
          opacity="0.78"
        />
        <path
          d="M 96 52 Q 120 46 144 52 M 102 60 Q 120 55 138 60"
          fill="none"
          stroke="#130c09"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Rim Highlight on Cranium */}
        <path
          d="M 76 52 Q 120 38 164 52"
          fill="none"
          stroke="#755543"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>

      {/* =====================================================================
          3. FIERCE EYES & HEAVY GLARING BROWS (MOOD-REACTIVE)
         ===================================================================== */}
      <g>
        {/* Deep Sunken Eye Sockets */}
        <ellipse cx="89" cy="88" rx="18" ry="12" fill="#120b09" opacity="0.92" />
        <ellipse cx="151" cy="88" rx="18" ry="12" fill="#120b09" opacity="0.92" />

        {/* Eye Twitch Wrapper for 'trigger' mood */}
        <g
          className={isTrigger ? 'lb-eye-twitch' : undefined}
          style={isTrigger ? { transformBox: 'fill-box' } : undefined}
        >
          {isEliminated ? (
            /* Eliminated: X Eyes */
            <g stroke="#e5e7eb" strokeWidth="3.2" strokeLinecap="round" opacity="0.88">
              <line x1="81" y1="81" x2="96" y2="94" />
              <line x1="96" y1="81" x2="81" y2="94" />
              <line x1="144" y1="81" x2="159" y2="94" />
              <line x1="159" y1="81" x2="144" y2="94" />
            </g>
          ) : (
            /* Living Eyes */
            <g>
              {/* Left Sclera */}
              <path
                d={
                  isAccusing
                    ? 'M 73 86 Q 89 76 104 88 Q 89 97 73 86 Z'
                    : isBluffing || isThinking
                      ? 'M 74 87 Q 89 81 103 88 Q 89 94 74 87 Z'
                      : 'M 74 87 Q 89 78 103 88 Q 89 96 74 87 Z'
                }
                fill={isAccusing || isTrigger ? '#fef2f2' : '#f3e7d3'}
                stroke="#0a0605"
                strokeWidth="1.5"
              />
              {/* Bloodshot Veins on Accusing / Trigger */}
              {(isAccusing || isTrigger || isSweating) && (
                <path
                  d="M 76 87 L 82 86 M 99 88 L 95 86"
                  stroke="#dc2626"
                  strokeWidth="0.9"
                  opacity="0.75"
                />
              )}
              {/* Left Iris & Pupil */}
              <circle
                cx={89 + leftPupilOffset}
                cy="87"
                r="5.6"
                fill={isAccusing ? '#b91c1c' : '#d97706'}
              />
              <circle cx={89 + leftPupilOffset} cy="87" r={pupilRadius} fill="#090505" />
              <circle cx={87.5 + leftPupilOffset} cy="85" r="1.4" fill="#fffbeb" opacity="0.92" />

              {/* Right Sclera */}
              <path
                d={
                  isAccusing
                    ? 'M 136 88 Q 151 76 167 86 Q 151 97 136 88 Z'
                    : isBluffing || isThinking
                      ? 'M 137 88 Q 151 81 166 87 Q 151 94 137 88 Z'
                      : 'M 137 88 Q 151 78 166 87 Q 151 96 137 88 Z'
                }
                fill={isAccusing || isTrigger ? '#fef2f2' : '#f3e7d3'}
                stroke="#0a0605"
                strokeWidth="1.5"
              />
              {(isAccusing || isTrigger || isSweating) && (
                <path
                  d="M 141 88 L 145 86 M 164 87 L 159 86"
                  stroke="#dc2626"
                  strokeWidth="0.9"
                  opacity="0.75"
                />
              )}
              {/* Right Iris & Pupil */}
              <circle
                cx={151 + rightPupilOffset}
                cy="87"
                r="5.6"
                fill={isAccusing ? '#b91c1c' : '#d97706'}
              />
              <circle cx={151 + rightPupilOffset} cy="87" r={pupilRadius} fill="#090505" />
              <circle cx={149.5 + rightPupilOffset} cy="85" r="1.4" fill="#fffbeb" opacity="0.92" />

              {/* Upper Eyelid Shadow */}
              <path
                d={
                  isBluffing
                    ? 'M 73 84 Q 89 83 104 87 M 136 87 Q 151 83 167 84'
                    : 'M 73 84 Q 89 78 104 86 M 136 86 Q 151 78 167 84'
                }
                fill="none"
                stroke="#180f0c"
                strokeWidth={isBluffing ? '3.5' : '2.2'}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* Heavy Furrowed Boar Brows */}
        <g transform={browTransform}>
          {/* Left Stern Brow Ridge */}
          <path
            d={
              isThinking
                ? 'M 66 76 Q 86 68 107 79 L 104 85 Q 84 77 67 82 Z'
                : isSweating || isTrigger
                  ? 'M 67 81 Q 87 72 106 75 L 104 82 Q 86 78 68 85 Z'
                  : 'M 65 73 Q 88 73 108 82 L 104 88 Q 86 81 66 80 Z'
            }
            fill={`url(#${uid}-fur-ridge)`}
            stroke="#0d0806"
            strokeWidth="1.6"
          />
          {/* Right Stern Brow Ridge */}
          <path
            d={
              isThinking
                ? 'M 174 71 Q 154 63 133 77 L 136 83 Q 154 72 173 78 Z'
                : isSweating || isTrigger
                  ? 'M 173 81 Q 153 72 134 75 L 136 82 Q 154 78 172 85 Z'
                  : 'M 175 73 Q 152 73 132 82 L 136 88 Q 154 81 174 80 Z'
            }
            fill={`url(#${uid}-fur-ridge)`}
            stroke="#0d0806"
            strokeWidth="1.6"
          />
          {/* Angry Glabella Furrows Between Eyes */}
          <path
            d="M 113 76 L 115 86 M 120 74 L 120 88 M 127 76 L 125 86"
            stroke="#0d0706"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>

        {/* Left Cheek Diagonal Old Scar (crossing brow to cheek) */}
        <path
          d="M 75 66 L 80 79 M 82 95 L 87 109"
          stroke="#8a5248"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M 76 66 L 81 79 M 83 95 L 88 109"
          stroke="#190e0c"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>

      {/* =====================================================================
          4. LOWER JAW, MOUTH, BARED TEETH & CURVED IVORY TUSKS
         ===================================================================== */}
      <g>
        {/* Dark Mouth Interior / Snarl */}
        {isAccusing ? (
          /* Accusing: Aggressive open snarl baring fangs/teeth */
          <g>
            <path
              d="M 80 136 Q 120 129 160 136 C 162 155, 144 165, 120 165 C 96 165, 78 155, 80 136 Z"
              fill="#1b0709"
              stroke="#0a0404"
              strokeWidth="2"
            />
            {/* Upper & Lower Bared Teeth */}
            <path
              d="M 92 137 L 97 145 L 103 137 L 109 145 L 115 137 L 121 145 L 127 137 L 133 145 L 139 137 L 145 145 L 149 137 Z"
              fill="#e7dec8"
              stroke="#4a3928"
              strokeWidth="0.9"
            />
            <path
              d="M 94 159 L 99 151 L 105 159 L 111 151 L 117 159 L 123 151 L 129 159 L 135 151 L 141 159 L 146 151 L 150 158 Z"
              fill="#dfd3b8"
              stroke="#4a3928"
              strokeWidth="0.9"
            />
            {/* Angry Tongue Shadow */}
            <ellipse cx="120" cy="153" rx="18" ry="5.5" fill="#7f1d1d" opacity="0.82" />
          </g>
        ) : isBluffing || isSurvived ? (
          /* Bluffing / Survived: Cocky Half-Smirk */
          <g>
            <path
              d="M 86 142 Q 120 150 154 136"
              fill="none"
              stroke="#120908"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 102 144 L 106 148 L 112 145 L 118 149 L 124 145 L 130 147"
              fill="#e5dcc5"
              stroke="#2d2018"
              strokeWidth="0.8"
            />
          </g>
        ) : isEliminated ? (
          /* Eliminated: Slack Open Grimace */
          <path
            d="M 92 145 Q 120 137 148 147 Q 134 156 120 156 Q 104 156 92 145 Z"
            fill="#140708"
            stroke="#0a0404"
            strokeWidth="1.8"
          />
        ) : (
          /* Idle / Thinking / Sweating / Trigger: Clenched Heavy Jaw */
          <g>
            <path
              d={
                isTrigger || isSweating
                  ? 'M 84 142 Q 120 136 156 142 Q 142 152 120 152 Q 98 152 84 142 Z'
                  : 'M 86 142 Q 120 147 154 142'
              }
              fill={isTrigger || isSweating ? '#1b090a' : 'none'}
              stroke="#100807"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            {(isTrigger || isSweating) && (
              <path
                d="M 96 143 L 103 149 L 110 143 L 117 149 L 124 143 L 131 149 L 138 143 L 144 148"
                fill="none"
                stroke="#e5dec9"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* Chin Bristles */}
        <path
          d="M 104 162 Q 120 167 136 162"
          fill="none"
          stroke="#120b09"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* LEFT HUGE CURVED IVORY TUSK */}
        <g>
          <path
            d="M 85 144 C 66 140, 53 123, 57 96 C 64 114, 75 129, 94 136 Z"
            fill={`url(#${uid}-tusk)`}
            stroke="#2a1e13"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Tusk Root Shadow & Surface Crack */}
          <path
            d="M 60 108 Q 66 123 86 138"
            fill="none"
            stroke="#8c7250"
            strokeWidth="1.1"
            opacity="0.65"
          />
          <path d="M 67 125 L 72 121" stroke="#523f2a" strokeWidth="1" opacity="0.7" />
        </g>

        {/* RIGHT HUGE CURVED IVORY TUSK (slightly chipped tip) */}
        <g>
          <path
            d="M 155 144 C 174 140, 187 123, 183 97 L 179 102 L 177 98 C 172 116, 163 129, 146 136 Z"
            fill={`url(#${uid}-tusk)`}
            stroke="#2a1e13"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M 180 108 Q 174 123 154 138"
            fill="none"
            stroke="#8c7250"
            strokeWidth="1.1"
            opacity="0.65"
          />
        </g>
      </g>

      {/* =====================================================================
          5. SCARRED BROAD BOAR SNOUT
         ===================================================================== */}
      <g filter={`url(#${uid}-shadow)`}>
        {/* Snout Bridge */}
        <path
          d="M 94 90 C 98 83, 142 83, 146 90 L 152 115 C 152 127, 138 133, 120 133 C 102 133, 88 127, 88 115 Z"
          fill={`url(#${uid}-snout)`}
          stroke="#190d0b"
          strokeWidth="2"
        />

        {/* Snout Bridge Wrinkle Creases */}
        <path
          d="M 105 93 Q 120 89 135 93 M 102 99 Q 120 96 138 99"
          fill="none"
          stroke="#261210"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.78"
        />

        {/* Broad Flared Snout Tip Disc */}
        <ellipse
          cx="120"
          cy="113"
          rx="26"
          ry="16"
          fill={`url(#${uid}-snout-tip)`}
          stroke="#1e0e0c"
          strokeWidth="2"
        />
        {/* Wet Specular Rim on Snout */}
        <path
          d="M 102 106 Q 120 99 138 106"
          fill="none"
          stroke="#b67d73"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Deep Flared Nostrils */}
        <ellipse
          cx="109"
          cy="113"
          rx="5.2"
          ry="6.8"
          transform="rotate(-14 109 113)"
          fill="#120606"
          stroke="#361816"
          strokeWidth="1.2"
        />
        <ellipse
          cx="131"
          cy="113"
          rx="5.2"
          ry="6.8"
          transform="rotate(14 131 113)"
          fill="#120606"
          stroke="#361816"
          strokeWidth="1.2"
        />

        {/* Prominent Stitched Scar Across Snout */}
        <path
          d="M 122 92 L 142 118"
          stroke="#a86b61"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d="M 122 92 L 142 118"
          stroke="#291110"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Scar Stitch Marks */}
        <path
          d="M 123 98 L 129 95 M 128 105 L 134 102 M 133 112 L 139 109"
          stroke="#210d0c"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </g>

      {/* =====================================================================
          6. THICK LIT CIGAR & RISING SMOKE (.lb-smoke-rise)
         ===================================================================== */}
      <g
        transform={
          isEliminated
            ? 'translate(4, 9) rotate(22 148 144)'
            : isAccusing
              ? 'translate(0, -1) rotate(-5 148 144)'
              : 'translate(0, 0)'
        }
      >
        {/* Cigar Shadow Against Jaw */}
        <path
          d="M 140 144 L 194 156"
          stroke="#060303"
          strokeWidth="9"
          strokeLinecap="round"
          opacity="0.52"
        />

        {/* Thick Rolled Cigar Body */}
        <path
          d="M 139 140 L 188 150 L 186 159 L 137 148 Z"
          fill={`url(#${uid}-cigar)`}
          stroke="#1b0c04"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Cigar Gold-Red Band */}
        <polygon
          points="151,142.5 159,144.2 157,152.7 149,151"
          fill="#991b1b"
          stroke="#f59e0b"
          strokeWidth="0.9"
        />
        {/* Wrapper Leaf Rib Lines */}
        <path
          d="M 164 145 L 162 153 M 174 147 L 172 156"
          stroke="#3b1d0b"
          strokeWidth="1"
          opacity="0.7"
        />

        {/* Ash & Lit Glowing Tip */}
        <path
          d="M 188 150 L 195 152 L 193 160 L 186 159 Z"
          fill={isEliminated ? '#4b5563' : '#6b7280'}
          stroke="#1f2937"
          strokeWidth="1"
        />
        {!isEliminated && (
          <g filter={`url(#${uid}-ember-glow)`}>
            <ellipse
              cx="194"
              cy="156"
              rx={isAccusing || isBluffing ? 4.4 : 3.4}
              ry={isAccusing || isBluffing ? 5.2 : 4.2}
              fill={`url(#${uid}-ember)`}
            />
            <circle cx="194" cy="156" r="1.8" fill="#fef08a" />
          </g>
        )}
      </g>

      {/* Animated Cigar Smoke Plumes */}
      {!isEliminated && (
        <g>
          <g
            className="lb-smoke-rise"
            style={{ transformBox: 'fill-box', animationDelay: '0s' }}
          >
            <path
              d="M 195 148 C 190 132, 206 122, 198 106 C 192 94, 208 84, 202 68"
              fill="none"
              stroke="#d6d3d1"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>
          <g
            className="lb-smoke-rise"
            style={{ transformBox: 'fill-box', animationDelay: '1.6s' }}
          >
            <path
              d="M 197 146 C 206 130, 192 114, 204 98 C 212 86, 196 72, 208 56"
              fill="none"
              stroke="#e7e5e4"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.32"
            />
          </g>
          {(isBluffing || isSurvived) && (
            <g
              className="lb-smoke-rise"
              style={{ transformBox: 'fill-box', animationDelay: '0.7s' }}
            >
              <ellipse cx="176" cy="126" rx="10" ry="6" fill="#e5e7eb" opacity="0.28" />
            </g>
          )}
        </g>
      )}

      {/* =====================================================================
          7. SWEAT DROPS (.lb-sweat-drop) FOR SWEATING / TRIGGER MOODS
         ===================================================================== */}
      {(isSweating || isTrigger) && (
        <g>
          <g
            className="lb-sweat-drop"
            style={{ transformBox: 'fill-box', animationDelay: '0s' }}
          >
            <path
              d="M 65 78 C 65 78, 70 86, 70 89.5 A 5 5 0 1 1 60 89.5 C 60 86, 65 78, 65 78 Z"
              fill={`url(#${uid}-sweat)`}
              stroke="#0369a1"
              strokeWidth="0.9"
            />
            <circle cx="63.5" cy="89" r="1.1" fill="#ffffff" opacity="0.85" />
          </g>

          {isSweating && (
            <g
              className="lb-sweat-drop"
              style={{ transformBox: 'fill-box', animationDelay: '0.8s' }}
            >
              <path
                d="M 171 92 C 171 92, 175 99, 175 102 A 4 4 0 1 1 167 102 C 167 99, 171 92, 171 92 Z"
                fill={`url(#${uid}-sweat)`}
                stroke="#0369a1"
                strokeWidth="0.8"
              />
              <circle cx="169.8" cy="101.5" r="0.9" fill="#ffffff" opacity="0.85" />
            </g>
          )}
        </g>
      )}

      {/* Subtle Anger / Tension Vein on Accusing or Trigger */}
      {(isAccusing || isTrigger) && (
        <g stroke="#ef4444" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8">
          <path d="M 155 56 L 152 62 L 146 60" />
          <path d="M 161 61 L 156 64 L 159 69" />
        </g>
      )}
    </svg>
  );
};

export default BoarCharacter;
