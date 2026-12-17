import React, { useId } from 'react';
import type { CharacterMood } from '../types';

export interface CharacterSvgProps {
  mood: CharacterMood;
  className?: string;
}

const getBodyAnimationClass = (mood: CharacterMood): string => {
  switch (mood) {
    case 'idle':
    case 'survived':
    case 'bluffing':
      return 'lb-idle-breath';
    case 'accusing':
      return 'lb-table-slam';
    case 'eliminated':
      return 'lb-eliminated-slump';
    case 'thinking':
    case 'sweating':
    case 'trigger':
      return '';
  }
};

export const WolfCharacter: React.FC<CharacterSvgProps> = ({ mood, className }) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const bgGlowId = `${uid}-bg-glow`;
  const rimCoolId = `${uid}-rim-cool`;
  const rimWarmId = `${uid}-rim-warm`;
  const suitGradId = `${uid}-suit-grad`;
  const lapelGradId = `${uid}-lapel-grad`;
  const pinstripeId = `${uid}-pinstripe`;
  const shirtGradId = `${uid}-shirt-grad`;
  const tieGradId = `${uid}-tie-grad`;
  const pocketSqId = `${uid}-pocket-sq`;
  const furDarkId = `${uid}-fur-dark`;
  const furMidId = `${uid}-fur-mid`;
  const furSilverId = `${uid}-fur-silver`;
  const snoutGradId = `${uid}-snout-grad`;
  const earInnerId = `${uid}-ear-inner`;
  const eyeGoldId = `${uid}-eye-gold`;
  const sweatGradId = `${uid}-sweat-grad`;
  const smokeGradId = `${uid}-smoke-grad`;
  const darkOverlayId = `${uid}-dark-overlay`;

  const isEliminated = mood === 'eliminated';
  const isAccusing = mood === 'accusing';
  const isBluffing = mood === 'bluffing';
  const isThinking = mood === 'thinking';
  const isSweating = mood === 'sweating';
  const isTrigger = mood === 'trigger';
  const isSurvived = mood === 'survived';

  const bodyAnimClass = getBodyAnimationClass(mood);
  const headAnimClass = isThinking ? 'lb-head-tilt' : '';
  const eyeAnimClass = isTrigger ? 'lb-eye-twitch' : '';

  const pupilRx = isAccusing || isSweating || isTrigger ? 2.1 : isThinking ? 2.6 : 2.9;
  const pupilRy = isAccusing || isTrigger ? 5.6 : isSweating ? 4.8 : 6.1;
  const gazeOffsetX = isThinking ? -2.1 : isBluffing ? 1.2 : 0;
  const gazeOffsetY = isThinking ? -1.1 : 0;

  return (
    <svg
      viewBox="0 0 220 240"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Kabadayı Kurt Toar"
    >
      <defs>
        {/* Noir bar backdrop & spotlight */}
        <radialGradient id={bgGlowId} cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor={isAccusing ? '#451a1d' : '#2a3342'} stopOpacity="0.92" />
          <stop offset="55%" stopColor="#141821" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#07080c" stopOpacity="1" />
        </radialGradient>

        {/* Cool moonlight / neon rim from left */}
        <linearGradient id={rimCoolId} x1="0%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#334155" stopOpacity="0" />
        </linearGradient>

        {/* Warm whiskey bar-lamp rim from right */}
        <linearGradient id={rimWarmId} x1="100%" y1="20%" x2="25%" y2="85%">
          <stop offset="0%" stopColor={isAccusing ? '#ef4444' : '#f59e0b'} stopOpacity="0.48" />
          <stop offset="100%" stopColor="#78350f" stopOpacity="0" />
        </linearGradient>

        {/* Mafia pinstripe suit */}
        <linearGradient id={suitGradId} x1="30" y1="155" x2="195" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262c38" />
          <stop offset="45%" stopColor="#151922" />
          <stop offset="100%" stopColor="#0a0c10" />
        </linearGradient>

        <linearGradient id={lapelGradId} x1="70" y1="154" x2="145" y2="235" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2e3645" />
          <stop offset="55%" stopColor="#191e28" />
          <stop offset="100%" stopColor="#0c0f14" />
        </linearGradient>

        <pattern id={pinstripeId} width="9" height="12" patternUnits="userSpaceOnUse">
          <line x1="2" y1="0" x2="2" y2="12" stroke="#94a3b8" strokeWidth="0.9" strokeOpacity="0.22" />
          <line x1="6.5" y1="0" x2="6.5" y2="12" stroke="#0b0e14" strokeWidth="0.6" strokeOpacity="0.45" />
        </pattern>

        <linearGradient id={shirtGradId} x1="110" y1="154" x2="110" y2="235" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#dce2ec" />
          <stop offset="55%" stopColor="#9aa5b5" />
          <stop offset="100%" stopColor="#4f5866" />
        </linearGradient>

        <linearGradient id={tieGradId} x1="110" y1="166" x2="110" y2="238" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7f1d1d" />
          <stop offset="48%" stopColor="#450a0a" />
          <stop offset="100%" stopColor="#1f0407" />
        </linearGradient>

        {/* Burgundy pocket square */}
        <linearGradient id={pocketSqId} x1="146" y1="186" x2="174" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#be123c" />
          <stop offset="55%" stopColor="#881337" />
          <stop offset="100%" stopColor="#3f0618" />
        </linearGradient>

        {/* Wolf fur gradients: dark charcoal & silver-grey */}
        <linearGradient id={furDarkId} x1="110" y1="28" x2="110" y2="165" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3f4a5a" />
          <stop offset="42%" stopColor="#262e3a" />
          <stop offset="82%" stopColor="#161b23" />
          <stop offset="100%" stopColor="#0d1016" />
        </linearGradient>

        <linearGradient id={furMidId} x1="110" y1="45" x2="110" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="55%" stopColor="#3e4959" />
          <stop offset="100%" stopColor="#1e2530" />
        </linearGradient>

        <linearGradient id={furSilverId} x1="110" y1="88" x2="110" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#dbe3ed" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        <linearGradient id={snoutGradId} x1="110" y1="90" x2="110" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="65%" stopColor="#64748b" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>

        <linearGradient id={earInnerId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#181c24" />
          <stop offset="65%" stopColor="#2c3340" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        {/* Sharp golden-amber wolf eyes */}
        <radialGradient id={eyeGoldId} cx="46%" cy="44%" r="58%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="48%" stopColor="#f59e0b" />
          <stop offset="85%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>

        {/* Sweat drop */}
        <linearGradient id={sweatGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#7dd3fc" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.7" />
        </linearGradient>

        {/* Noir bar smoke */}
        <linearGradient id={smokeGradId} x1="0%" y1="100%" x2="30%" y2="0%">
          <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.32" />
          <stop offset="60%" stopColor="#94a3b8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#64748b" stopOpacity="0" />
        </linearGradient>

        {/* Eliminated darkness overlay */}
        <radialGradient id={darkOverlayId} cx="50%" cy="44%" r="65%">
          <stop offset="0%" stopColor="#030407" stopOpacity="0.28" />
          <stop offset="70%" stopColor="#020305" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.88" />
        </radialGradient>
      </defs>

      {/* Atmospheric Noir Backdrop */}
      <rect width="220" height="240" rx="18" fill={`url(#${bgGlowId})`} />

      {/* Subtle Noir Bar Spotlight Beams */}
      <path d="M 35 0 L 185 0 L 210 240 L 10 240 Z" fill={`url(#${rimCoolId})`} opacity="0.2" />
      <ellipse cx="110" cy="112" rx="82" ry="74" fill={isAccusing ? '#7f1d1d' : '#f59e0b'} opacity={isAccusing ? 0.14 : 0.06} />

      {/* Main Animated Character Assembly */}
      <g className={bodyAnimClass} style={{ transformBox: 'fill-box' }}>
        {/* ======================== SUIT & SHOULDERS ======================== */}
        <g>
          {/* Jacket Silhouette */}
          <path
            d="M 16 240 C 20 198, 38 172, 74 162 L 110 156 L 146 162 C 182 172, 200 198, 204 240 Z"
            fill={`url(#${suitGradId})`}
          />

          {/* Pinstripe Texture Overlay on Suit */}
          <path
            d="M 16 240 C 20 198, 38 172, 74 162 L 110 156 L 146 162 C 182 172, 200 198, 204 240 Z"
            fill={`url(#${pinstripeId})`}
          />

          {/* Shoulder Noir Rim Lights */}
          <path
            d="M 18 238 C 23 200, 40 174, 74 164"
            stroke={`url(#${rimCoolId})`}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 202 238 C 197 200, 180 174, 146 164"
            stroke={`url(#${rimWarmId})`}
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Dress Shirt V-Opening */}
          <path d="M 86 160 L 110 232 L 134 160 Z" fill={`url(#${shirtGradId})`} />

          {/* Shirt Collar Flaps */}
          <path d="M 86 157 L 106 172 L 94 186 L 80 168 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
          <path d="M 134 157 L 114 172 L 126 186 L 140 168 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />

          {/* Burgundy Silk Tie & Brass Tie Clip */}
          <path d="M 103 168 L 117 168 L 114 181 L 106 181 Z" fill={`url(#${tieGradId})`} stroke="#2a0408" strokeWidth="0.7" />
          <path d="M 106 181 L 114 181 L 118 236 L 110 240 L 102 236 Z" fill={`url(#${tieGradId})`} />
          {/* Tie highlight & clip */}
          <path d="M 109 183 L 107 234" stroke="#fda4af" strokeOpacity="0.22" strokeWidth="1" />
          <rect x="104" y="203" width="13" height="2.6" rx="1" fill="#d97706" />
          <line x1="105" y1="204" x2="115" y2="204" stroke="#fde68a" strokeWidth="0.7" />

          {/* Mafia Peak Lapels */}
          <path
            d="M 86 157 L 64 166 L 74 186 L 62 192 L 106 238 L 93 185 Z"
            fill={`url(#${lapelGradId})`}
            stroke="#090b10"
            strokeWidth="1.2"
          />
          <path
            d="M 134 157 L 156 166 L 146 186 L 158 192 L 114 238 L 127 185 Z"
            fill={`url(#${lapelGradId})`}
            stroke="#090b10"
            strokeWidth="1.2"
          />
          {/* Lapel fine edge highlights */}
          <path d="M 65 167 L 74 186 L 63 192 L 104 235" stroke="#64748b" strokeOpacity="0.35" strokeWidth="0.9" />
          <path d="M 155 167 L 146 186 L 157 192 L 116 235" stroke="#94a3b8" strokeOpacity="0.28" strokeWidth="0.9" />

          {/* Chest Pocket & Burgundy Pocket Square (Bordo Cep Mendili) */}
          <g>
            {/* Folded two-peak burgundy silk */}
            <path
              d="M 148 205 L 146 189 L 156 196 L 163 185 L 172 195 L 170 205 Z"
              fill={`url(#${pocketSqId})`}
              stroke="#4c0519"
              strokeWidth="0.9"
            />
            {/* Silk fold creases */}
            <path d="M 156 196 L 157 205" stroke="#fda4af" strokeOpacity="0.35" strokeWidth="0.9" />
            <path d="M 163 186 L 162 204" stroke="#fb7185" strokeOpacity="0.3" strokeWidth="0.9" />
            <path d="M 146 189 L 154 195" stroke="#fecdd3" strokeOpacity="0.4" strokeWidth="0.8" />
            {/* Welt pocket lip */}
            <path d="M 144 205 L 173 203 L 173 208 L 144 210 Z" fill="#1e2430" stroke="#090b10" strokeWidth="0.9" />
          </g>

          {/* Neck & Silver-Grey Chest Fur Ruff */}
          <path
            d="M 85 144 L 135 144 L 132 164 L 118 176 L 110 183 L 102 176 L 88 164 Z"
            fill={`url(#${furDarkId})`}
          />
          <path
            d="M 93 150 L 99 164 L 104 160 L 110 176 L 116 160 L 121 164 L 127 150 Z"
            fill={`url(#${furSilverId})`}
          />
        </g>

        {/* ======================== HEAD & EXPRESSION GROUP ======================== */}
        <g className={headAnimClass} style={{ transformBox: 'fill-box', transformOrigin: '50% 84%' }}>
          {/* Pointed Wolf Ears (Sivri Kurt Kulakları) */}
          {/* Right Ear (Character's Left) */}
          <g>
            <path
              d="M 134 58 L 169 18 L 178 21 L 173 46 L 177 51 L 168 68 L 164 88 Z"
              fill={`url(#${furDarkId})`}
              stroke="#0c0f15"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Battle notch on ear rim */}
            <path d="M 174 37 L 170 40 L 174 43" fill="#0d1016" />
            {/* Inner ear shadow & silver ear tuft */}
            <path d="M 142 62 L 167 27 L 163 72 Z" fill={`url(#${earInnerId})`} />
            <path d="M 145 64 L 154 49 L 153 60 L 161 52 L 156 69 Z" fill="#94a3b8" opacity="0.72" />
            {/* Warm rim light on outer ear */}
            <path d="M 169 19 L 177 22 L 173 46" stroke={`url(#${rimWarmId})`} strokeWidth="1.6" />
          </g>

          {/* Left Ear (Character's Right) */}
          <g>
            <path
              d="M 86 58 L 51 18 L 42 21 L 47 46 L 43 51 L 52 68 L 56 88 Z"
              fill={`url(#${furDarkId})`}
              stroke="#0c0f15"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M 78 62 L 53 27 L 57 72 Z" fill={`url(#${earInnerId})`} />
            <path d="M 75 64 L 66 49 L 67 60 L 59 52 L 64 69 Z" fill="#94a3b8" opacity="0.78" />
            {/* Cool rim light */}
            <path d="M 51 19 L 43 22 L 47 46" stroke={`url(#${rimCoolId})`} strokeWidth="1.6" />
          </g>

          {/* Cranium & Broad Wolf Cheek Ruffs */}
          <path
            d="M 74 52
               L 92 43 L 103 48 L 110 40 L 117 48 L 128 43 L 146 52
               L 164 78
               L 179 98 L 168 106 L 176 118 L 161 125 L 165 137 L 142 145
               L 124 159 L 110 163 L 96 159
               L 78 145 L 55 137 L 59 125 L 44 118 L 52 106 L 41 98
               L 56 78 Z"
            fill={`url(#${furDarkId})`}
            stroke="#0b0e13"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Mid-tone Forehead & Temple Fur */}
          <path
            d="M 76 58 L 110 48 L 144 58 L 154 84 L 136 96 L 110 88 L 84 96 L 66 84 Z"
            fill={`url(#${furMidId})`}
            opacity="0.85"
          />

          {/* Silver-Grey Cheek Fur Markings */}
          <path
            d="M 50 105 L 74 102 L 86 116 L 82 142 L 60 133 L 64 122 L 49 116 Z"
            fill={`url(#${furSilverId})`}
            opacity="0.82"
          />
          <path
            d="M 170 105 L 146 102 L 134 116 L 138 142 L 160 133 L 156 122 L 171 116 Z"
            fill={`url(#${furSilverId})`}
            opacity="0.72"
          />

          {/* Fur Tuft Hatching & Cheek Contour Lines */}
          <path d="M 62 114 L 74 118 M 58 124 L 72 127 M 158 114 L 146 118 M 162 124 L 148 127" stroke="#1e293b" strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />
          <path d="M 102 52 L 106 64 M 118 52 L 114 64 M 110 48 L 110 66" stroke="#1e293b" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />

          {/* Lower Jaw & Silver-Grey Chin */}
          <path
            d="M 80 132 L 140 132 L 130 154 L 110 162 L 90 154 Z"
            fill={`url(#${furSilverId})`}
          />
          <path d="M 88 144 L 110 159 L 132 144 L 110 151 Z" fill="#334155" opacity="0.45" />

          {/* Snout Bridge & Muzzle */}
          <path
            d="M 96 84 L 124 84 L 134 126 C 134 138, 122 145, 110 145 C 98 145, 86 138, 86 126 Z"
            fill={`url(#${snoutGradId})`}
          />
          {/* Muzzle Silver Whisker Pads */}
          <path
            d="M 84 123 C 84 135, 96 142, 108 141 L 109 124 C 102 120, 91 118, 84 123 Z"
            fill="#cbd5e1"
          />
          <path
            d="M 136 123 C 136 135, 124 142, 112 141 L 111 124 C 118 120, 129 118, 136 123 Z"
            fill="#b0bccb"
          />
          {/* Snout Top Ridge Highlight & Side Shadows */}
          <path d="M 103 86 L 117 86 L 114 113 L 106 113 Z" fill="#94a3b8" opacity="0.55" />
          <path d="M 96 86 L 91 115 M 124 86 L 129 115" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />

          {/* Snarl Wrinkles on Snout Bridge when Accusing */}
          {isAccusing && (
            <g stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round">
              <path d="M 101 98 Q 110 95 119 98" />
              <path d="M 99 104 Q 110 101 121 104" />
              <path d="M 98 110 Q 110 107 122 110" />
            </g>
          )}

          {/* Chiseled Black Wolf Nose */}
          <path
            d="M 99 116 C 99 112, 121 112, 121 116 C 121 121, 114 127, 110 127 C 106 127, 99 121, 99 116 Z"
            fill="#090b10"
            stroke="#334155"
            strokeWidth="0.7"
          />
          {/* Nostrils & Wet Highlight */}
          <ellipse cx="105" cy="119" rx="2.1" ry="1.3" transform="rotate(-18 105 119)" fill="#020305" />
          <ellipse cx="115" cy="119" rx="2.1" ry="1.3" transform="rotate(18 115 119)" fill="#020305" />
          <path d="M 104 114.5 Q 110 113 116 114.5" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />

          {/* Philtrum line */}
          <line x1="110" y1="127" x2="110" y2="137" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />

          {/* ======================== EYES & EYEBROWS ======================== */}
          <g className={eyeAnimClass} style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}>
            {/* Dark Eye Socket Shadows */}
            <path d="M 70 86 L 99 88 L 96 102 L 73 99 Z" fill="#0f141c" opacity="0.88" />
            <path d="M 150 86 L 121 88 L 124 102 L 147 99 Z" fill="#0f141c" opacity="0.88" />

            {isEliminated ? (
              /* Eliminated X Eyes */
              <g stroke="#94a3b8" strokeWidth="2.8" strokeLinecap="round" opacity="0.85">
                <line x1="78" y1="88" x2="93" y2="99" />
                <line x1="93" y1="88" x2="78" y2="99" />
                <line x1="127" y1="88" x2="142" y2="99" />
                <line x1="142" y1="88" x2="127" y2="99" />
              </g>
            ) : (
              /* Sharp Golden-Amber Wolf Eyes */
              <g>
                {/* Viewer's Left Eye (Character's Right) */}
                <path
                  d={
                    isBluffing
                      ? 'M 74 91 Q 86 87 98 92 Q 87 99 74 91 Z'
                      : isAccusing || isThinking
                        ? 'M 74 90 Q 86 87 98 93 Q 86 98 74 90 Z'
                        : 'M 73 91 Q 86 84 98 92 Q 86 100 73 91 Z'
                  }
                  fill={`url(#${eyeGoldId})`}
                  stroke="#090b10"
                  strokeWidth="1.2"
                />
                {/* Viewer's Right Eye (Character's Left) */}
                <path
                  d={
                    isBluffing
                      ? 'M 122 92 Q 134 85 146 90 Q 134 99 122 92 Z'
                      : isAccusing || isThinking
                        ? 'M 122 93 Q 134 87 146 90 Q 134 98 122 93 Z'
                        : 'M 122 92 Q 134 84 147 91 Q 134 100 122 92 Z'
                  }
                  fill={`url(#${eyeGoldId})`}
                  stroke="#090b10"
                  strokeWidth="1.2"
                />

                {/* Sharp Pupils */}
                <ellipse
                  cx={86 + gazeOffsetX}
                  cy={92 + gazeOffsetY}
                  rx={pupilRx}
                  ry={pupilRy}
                  fill="#07080b"
                />
                <ellipse
                  cx={134 + gazeOffsetX}
                  cy={92 + gazeOffsetY}
                  rx={pupilRx}
                  ry={pupilRy}
                  fill="#07080b"
                />

                {/* Upper Eyelid Heavy Noir Shadow */}
                <path d="M 73 91 Q 86 86 98 92" stroke="#090c12" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M 122 92 Q 134 86 147 91" stroke="#090c12" strokeWidth="2.1" strokeLinecap="round" />

                {/* White Predatory Catchlights */}
                <circle cx={88.5 + gazeOffsetX * 0.6} cy={89.5 + gazeOffsetY * 0.6} r="1.45" fill="#fffbeb" />
                <circle cx={136.5 + gazeOffsetX * 0.6} cy={89.5 + gazeOffsetY * 0.6} r="1.45" fill="#fffbeb" />
              </g>
            )}

            {/* Expressive Wolf Brow Fur Ridges */}
            {isAccusing && (
              <g stroke="#cbd5e1" strokeWidth="2.3" strokeLinecap="round">
                <path d="M 70 81 L 98 89" />
                <path d="M 150 81 L 122 89" />
              </g>
            )}
            {isSweating && (
              <g stroke="#94a3b8" strokeWidth="2.1" strokeLinecap="round">
                <path d="M 71 87 Q 85 84 97 80" />
                <path d="M 149 87 Q 135 84 123 80" />
              </g>
            )}
            {isBluffing && (
              <g stroke="#cbd5e1" strokeWidth="2.2" strokeLinecap="round">
                <path d="M 71 85 Q 85 84 98 87" />
                <path d="M 122 85 Q 135 78 148 83" />
              </g>
            )}
            {isThinking && (
              <g stroke="#94a3b8" strokeWidth="2.1" strokeLinecap="round">
                <path d="M 71 83 L 98 87" />
                <path d="M 122 87 L 148 81" />
              </g>
            )}
            {(mood === 'idle' || isSurvived || isTrigger || isEliminated) && (
              <g stroke="#94a3b8" strokeWidth="2.1" strokeLinecap="round">
                <path d="M 70 84 Q 85 81 99 86" />
                <path d="M 121 86 Q 135 81 150 84" />
              </g>
            )}
          </g>

          {/* Signature Left Eyebrow Cut Scar (Sol kaş üstünde kesik yara izi) */}
          <g>
            {/* Dark scar indentation */}
            <path
              d="M 128 67 L 141 90"
              stroke="#0c0f15"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Pale pink-silver healed tissue */}
            <path
              d="M 128.5 67.5 L 140.5 89.5"
              stroke="#d6b4b8"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.9"
            />
            {/* Subtle suture/fur-parting cross marks */}
            <path
              d="M 130 74 L 135 71 M 134 81 L 139 78"
              stroke="#94a3b8"
              strokeWidth="0.9"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* ======================== MOUTH EXPRESSIONS ======================== */}
          {mood === 'idle' && (
            <g>
              <path
                d="M 94 138 Q 110 141 126 138"
                stroke="#0f172a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M 103 144 Q 110 145 117 144" stroke="#475569" strokeWidth="1.1" strokeLinecap="round" />
            </g>
          )}

          {isThinking && (
            <g>
              <path
                d="M 97 139 Q 110 137 121 140"
                stroke="#0f172a"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path d="M 118 137 L 122 142" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}

          {isBluffing && (
            /* Yarım Sırıtış (Asymmetrical Half-Smirk with Fang Glint) */
            <g>
              <path
                d="M 94 140 Q 112 142 130 133"
                stroke="#0f172a"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Smirk dimple */}
              <path d="M 129 130 Q 133 133 130 137" stroke="#1e293b" strokeWidth="1.4" strokeLinecap="round" />
              {/* Single sharp canine fang peeking at smirk corner */}
              <path d="M 120 137 L 124 135.5 L 122.5 142 Z" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
            </g>
          )}

          {isSurvived && (
            <g>
              <path
                d="M 95 139 Q 112 143 128 135"
                stroke="#0f172a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M 104 145 Q 110 146 116 145" stroke="#475569" strokeWidth="1.1" strokeLinecap="round" />
            </g>
          )}

          {isAccusing && (
            /* Hırlama (Fierce Snarl with Fangs) */
            <g>
              {/* Dark open snarl mouth */}
              <path
                d="M 88 138 Q 99 130 110 135 Q 121 130 132 138 Q 123 149 110 148 Q 97 149 88 138 Z"
                fill="#1a0609"
                stroke="#090b10"
                strokeWidth="1.4"
              />
              {/* Upper sharp fangs & incisors */}
              <path d="M 93 136 L 97 144 L 101 135 Z" fill="#f8fafc" />
              <path d="M 103 135 L 106 140 L 109 135 L 111 135 L 114 140 L 117 135 Z" fill="#e2e8f0" />
              <path d="M 119 135 L 123 144 L 127 136 Z" fill="#f8fafc" />
              {/* Lower fangs */}
              <path d="M 97 146 L 100 140 L 103 147 Z" fill="#cbd5e1" />
              <path d="M 117 147 L 120 140 L 123 146 Z" fill="#cbd5e1" />
              {/* Snarl lip curl */}
              <path d="M 87 138 Q 98 128 110 134 Q 122 128 133 138" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />
            </g>
          )}

          {(isSweating || isTrigger) && (
            /* Clenched tense grimace */
            <g>
              <path
                d="M 93 140 Q 102 137 110 139 Q 118 141 127 137"
                stroke="#0f172a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {isTrigger && (
                <path
                  d="M 96 139 L 124 139 L 122 142 L 98 142 Z"
                  fill="#e2e8f0"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
              )}
              <path d="M 91 137 L 93 143 M 127 135 L 129 141" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          )}

          {isEliminated && (
            <path
              d="M 97 140 Q 110 146 123 140 Q 110 143 97 140 Z"
              fill="#090b10"
              stroke="#1e293b"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          )}

          {/* ======================== SWEAT DROPS (Sweating) ======================== */}
          {isSweating && (
            <g>
              <g className="lb-sweat-drop" style={{ transformBox: 'fill-box', transformOrigin: '50% 0%' }}>
                <path
                  d="M 65 88 C 65 88, 61 95, 61 98 C 61 100.5, 62.8 102, 65 102 C 67.2 102, 69 100.5, 69 98 C 69 95, 65 88, 65 88 Z"
                  fill={`url(#${sweatGradId})`}
                  stroke="#bae6fd"
                  strokeWidth="0.6"
                />
                <circle cx="63.8" cy="97.5" r="1" fill="#ffffff" opacity="0.85" />
              </g>
              <g
                className="lb-sweat-drop"
                style={{ transformBox: 'fill-box', transformOrigin: '50% 0%', animationDelay: '0.72s' }}
              >
                <path
                  d="M 155 96 C 155 96, 152 101.5, 152 103.8 C 152 105.7, 153.3 107, 155 107 C 156.7 107, 158 105.7, 158 103.8 C 158 101.5, 155 96, 155 96 Z"
                  fill={`url(#${sweatGradId})`}
                  stroke="#bae6fd"
                  strokeWidth="0.5"
                />
              </g>
            </g>
          )}
        </g>

        {/* Subtle Noir Smoke Wisps in Idle & Survived */}
        {(mood === 'idle' || isSurvived) && (
          <g className="lb-smoke-rise" style={{ transformBox: 'fill-box', transformOrigin: '50% 80%' }}>
            <path
              d="M 148 168 C 142 152, 160 144, 154 128 C 149 116, 166 108, 161 92"
              stroke={`url(#${smokeGradId})`}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M 156 174 C 162 158, 148 148, 155 134"
              stroke={`url(#${smokeGradId})`}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>

      {/* Eliminated Noir Darkness Vignette */}
      {isEliminated && <rect width="220" height="240" rx="18" fill={`url(#${darkOverlayId})`} />}
    </svg>
  );
};

export default WolfCharacter;
