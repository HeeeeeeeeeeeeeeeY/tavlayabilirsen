import React, { useId } from 'react';
import type { LiarsCardRank, LiarsDeckCard } from '../types';

export interface BarCardProps {
  card?: LiarsDeckCard;
  faceDown?: boolean;
  selected?: boolean;
  disabled?: boolean;
  small?: boolean;
  revealStatus?: 'clean' | 'lie' | null;
  className?: string;
  onClick?: () => void;
}

interface RankConfig {
  corner: string;
  label: string;
  subLabel?: string;
  inkColor: string;
  accentColor: string;
  borderTint: string;
  isJoker: boolean;
}

const RANK_CONFIG: Record<LiarsCardRank, RankConfig> = {
  K: {
    corner: 'K',
    label: 'PAPAZ',
    inkColor: '#1f1612',
    accentColor: '#b45309',
    borderTint: 'rgba(180, 83, 9, 0.35)',
    isJoker: false,
  },
  Q: {
    corner: 'Q',
    label: 'KIZ',
    inkColor: '#6b1224',
    accentColor: '#9f1239',
    borderTint: 'rgba(159, 18, 57, 0.35)',
    isJoker: false,
  },
  A: {
    corner: 'A',
    label: 'AS',
    inkColor: '#181210',
    accentColor: '#991b1b',
    borderTint: 'rgba(68, 44, 24, 0.42)',
    isJoker: false,
  },
  JOKER: {
    corner: '★',
    label: 'JOKER',
    subLabel: 'HER MASADA',
    inkColor: '#581c87',
    accentColor: '#be123c',
    borderTint: 'rgba(126, 34, 206, 0.48)',
    isJoker: true,
  },
};

const CornerPip: React.FC<{ rank: LiarsCardRank; className?: string }> = ({ rank, className = 'w-3 h-3' }) => {
  switch (rank) {
    case 'K':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4L3 18zm1 2h16v2H4v-2z"
            fill="#b45309"
            stroke="#1f1612"
            strokeWidth="1.2"
          />
        </svg>
      );
    case 'Q':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 3l2.4 5.2L19 5.5l-1.8 9.5H6.8L5 5.5l4.6 2.7L12 3zM6 17h12v2.5H6V17z"
            fill="#881337"
            stroke="#4c0519"
            strokeWidth="1.1"
          />
        </svg>
      );
    case 'A':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 2C9 6.5 4 10.2 4 14.5A4.2 4.2 0 0 0 8.2 18.7c1.4 0 2.5-.7 3.1-1.6-.2 1.8-.9 3.3-2.3 4.4h6c-1.4-1.1-2.1-2.6-2.3-4.4.6.9 1.7 1.6 3.1 1.6A4.2 4.2 0 0 0 20 14.5C20 10.2 15 6.5 12 2z"
            fill="#181210"
          />
        </svg>
      );
    case 'JOKER':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            d="M12 2l2.6 6.2 6.4.6-4.8 4.2 1.5 6.3L12 16l-5.7 3.3 1.5-6.3L3 8.8l6.4-.6L12 2z"
            fill="#9333ea"
            stroke="#881337"
            strokeWidth="1.2"
          />
        </svg>
      );
  }
};

const KingEmblem: React.FC<{ uid: string }> = ({ uid }) => (
  <svg viewBox="0 0 80 86" className="w-full h-full drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fbbf24" />
        <stop offset="50%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </linearGradient>
    </defs>
    {/* Crossed dark blades behind */}
    <path d="M18 68L62 24M62 68L18 24" stroke="#2c1d16" strokeWidth="2.4" strokeLinecap="round" opacity="0.35" />
    {/* Royal Gold Crown */}
    <path
      d="M17 31L22 14L33 23L40 9L47 23L58 14L63 31Z"
      fill={`url(#${uid}-gold)`}
      stroke="#2a1a10"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <rect x="18" y="31" width="44" height="6" rx="1.5" fill="#92400e" stroke="#2a1a10" strokeWidth="1.6" />
    <circle cx="40" cy="9" r="2.3" fill="#dc2626" stroke="#2a1a10" strokeWidth="1" />
    <circle cx="22" cy="14" r="1.9" fill="#fbbf24" stroke="#2a1a10" strokeWidth="1" />
    <circle cx="58" cy="14" r="1.9" fill="#fbbf24" stroke="#2a1a10" strokeWidth="1" />
    <circle cx="40" cy="34" r="1.7" fill="#dc2626" />
    <circle cx="28" cy="34" r="1.3" fill="#fde68a" />
    <circle cx="52" cy="34" r="1.3" fill="#fde68a" />
    {/* Black/Crimson Skull */}
    <path
      d="M24 52c0-9.5 7-15 16-15s16 5.5 16 15c0 5-2.6 8.8-5.5 11v7.5c0 1.4-1.1 2.5-2.5 2.5H32c-1.4 0-2.5-1.1-2.5-2.5V63C26.6 60.8 24 57 24 52z"
      fill="#1e1512"
      stroke="#0e0908"
      strokeWidth="1.8"
    />
    {/* Crimson eye sockets */}
    <ellipse cx="33.5" cy="52.5" rx="4.2" ry="4.8" fill="#991b1b" />
    <ellipse cx="46.5" cy="52.5" rx="4.2" ry="4.8" fill="#991b1b" />
    <circle cx="33.5" cy="52.5" r="1.5" fill="#fca5a5" opacity="0.7" />
    <circle cx="46.5" cy="52.5" r="1.5" fill="#fca5a5" opacity="0.7" />
    {/* Nasal cavity & teeth */}
    <path d="M40 57.5l-2.6 4.8h5.2z" fill="#b45309" />
    <path d="M33 67.5v5M37.5 67.5v5.5M42.5 67.5v5.5M47 67.5v5" stroke="#d6b98c" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const QueenEmblem: React.FC<{ uid: string }> = ({ uid }) => (
  <svg viewBox="0 0 80 86" className="w-full h-full drop-shadow-[0_1px_1px_rgba(0,0,0,0.25)]" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-burgundy`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#be123c" />
        <stop offset="100%" stopColor="#4c0519" />
      </linearGradient>
      <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#cbd5e1" />
        <stop offset="50%" stopColor="#64748b" />
        <stop offset="100%" stopColor="#e2e8f0" />
      </linearGradient>
    </defs>
    {/* Ornate Dagger vertical */}
    <path
      d="M40 24L43.5 63L40 79L36.5 63Z"
      fill={`url(#${uid}-steel)`}
      stroke="#1e1b18"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M40 27v49" stroke="#334155" strokeWidth="0.9" opacity="0.6" />
    {/* Dagger crossguard */}
    <path d="M27 33c4 2 8 1.5 13 1.5s9 .5 13-1.5l-1.5 3.8H28.5z" fill="#b45309" stroke="#271810" strokeWidth="1.3" />
    {/* Burgundy Queen Tiara */}
    <path
      d="M20 26L25 12L33 20L40 7L47 20L55 12L60 26Z"
      fill={`url(#${uid}-burgundy)`}
      stroke="#2a0a12"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <rect x="21" y="25.5" width="38" height="4.5" rx="1.2" fill="#9f1239" stroke="#2a0a12" strokeWidth="1.3" />
    <circle cx="40" cy="7" r="2" fill="#fbbf24" />
    <circle cx="40" cy="27.7" r="1.5" fill="#fde68a" />
    {/* Crimson Rose around blade */}
    <g transform="translate(40, 52)">
      <path d="M-14 -3c-4-4-2-9 3-8 2-4 8-5 11-1 4-4 10-3 11 2 4 0 6 5 2 9 2 5-3 9-8 7-3 4-9 4-11 0-5 2-9-3-8-9z" fill="#881337" stroke="#2a0a12" strokeWidth="1.5" />
      <path d="M-7 -2c-2-3 2-6 6-4 3-3 8-1 7 3 2 3-1 7-5 6-3 2-7 0-8-5z" fill="#be123c" />
      <path d="M-3 -1c0-2 3-3 5-1 1 2-1 4-3 4s-2-1-2-3z" fill="#fda4af" opacity="0.7" />
      {/* Thorns */}
      <path d="M-15 6l-5 4M15 5l5 4" stroke="#14532d" strokeWidth="2" strokeLinecap="round" />
    </g>
  </svg>
);

const AceEmblem: React.FC<{ uid: string }> = ({ uid }) => (
  <svg viewBox="0 0 80 86" className="w-full h-full drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-spade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#29201b" />
        <stop offset="65%" stopColor="#120d0b" />
        <stop offset="100%" stopColor="#080504" />
      </linearGradient>
    </defs>
    {/* Underground Bar Filigree Scrollwork */}
    <path
      d="M14 43c-5-8 2-18 10-14M66 43c5-8-2-18-10-14M16 56c-4 6 2 14 10 11M64 56c4 6-2 14-10 11"
      fill="none"
      stroke="#78350f"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.65"
    />
    <path d="M12 43h56" stroke="#991b1b" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.55" />
    {/* Sharp Ace of Spades */}
    <path
      d="M40 8C31 24 14 35 14 50.5c0 8.8 6.6 15 14.5 15 4.8 0 8.4-2.2 10.3-5.2-.6 6.2-2.7 11.4-7.6 15.7h17.6c-4.9-4.3-7-9.5-7.6-15.7 1.9 3 5.5 5.2 10.3 5.2 7.9 0 14.5-6.2 14.5-15C66 35 49 24 40 8z"
      fill={`url(#${uid}-spade)`}
      stroke="#090605"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    {/* Inner Gold & Crimson Bar Ornament */}
    <path
      d="M40 21c-5.5 10-15 17-15 27.5 0 4.8 3.6 8 7.8 8 3 0 5.4-1.6 7.2-4.2 1.8 2.6 4.2 4.2 7.2 4.2 4.2 0 7.8-3.2 7.8-8C55 38 45.5 31 40 21z"
      fill="none"
      stroke="#d97706"
      strokeWidth="1.2"
      opacity="0.8"
    />
    <path d="M40 31l4.5 9-4.5 9-4.5-9z" fill="#991b1b" stroke="#fbbf24" strokeWidth="0.9" />
  </svg>
);

const JokerEmblem: React.FC<{ uid: string }> = ({ uid }) => (
  <svg viewBox="0 0 80 86" className="w-full h-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" aria-hidden="true">
    <defs>
      <linearGradient id={`${uid}-jester`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#9333ea" />
        <stop offset="55%" stopColor="#be123c" />
        <stop offset="100%" stopColor="#4c0519" />
      </linearGradient>
    </defs>
    {/* Aura ring */}
    <circle cx="40" cy="48" r="24" fill="none" stroke="#7e22ce" strokeWidth="1.3" strokeDasharray="3 3" opacity="0.5" />
    {/* Horned Devil / Jester Hat */}
    <path
      d="M21 37C16 21 10 15 6 16c4 7 6 15 9 23z"
      fill="#7e22ce"
      stroke="#1e0a24"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M59 37C64 21 70 15 74 16c-4 7-6 15-9 23z"
      fill="#be123c"
      stroke="#1e0a24"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M26 33L40 8L54 33Z"
      fill={`url(#${uid}-jester)`}
      stroke="#1e0a24"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="6" cy="16" r="2.6" fill="#fbbf24" stroke="#1e0a24" strokeWidth="1" />
    <circle cx="74" cy="16" r="2.6" fill="#fbbf24" stroke="#1e0a24" strokeWidth="1" />
    <circle cx="40" cy="8" r="2.6" fill="#fbbf24" stroke="#1e0a24" strokeWidth="1" />
    {/* Masked Devil/Clown Face */}
    <path
      d="M22 36c0-4 8-6 18-6s18 2 18 6v14c0 12-8.5 23-18 26-9.5-3-18-14-18-26V36z"
      fill="#1b0e1e"
      stroke="#581c87"
      strokeWidth="1.8"
    />
    {/* Split Crimson/Purple Mask Half */}
    <path
      d="M40 30c10 0 18 2 18 6v14c0 12-8.5 23-18 26V30z"
      fill="#4c0519"
      opacity="0.7"
    />
    {/* Sinister Glowing Eyes */}
    <path d="M27 45l8 3-7 3.5z" fill="#f59e0b" />
    <path d="M53 45l-8 3 7 3.5z" fill="#fb7185" />
    {/* Jester Grin */}
    <path
      d="M28 58c3.5 6 20.5 6 24 0-3.5 3-20.5 3-24 0z"
      fill="#e11d48"
      stroke="#fde68a"
      strokeWidth="1"
    />
    <path d="M33 59.5v3M40 60.5v3.5M47 59.5v3" stroke="#fef3c7" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const CardBackArt: React.FC<{ uid: string; small: boolean }> = ({ uid, small }) => (
  <div
    className="relative w-full h-full rounded-[inherit] overflow-hidden flex items-center justify-center"
    style={{
      background: 'linear-gradient(145deg, #431414 0%, #270b0c 52%, #140505 100%)',
      boxShadow: 'inset 0 0 18px rgba(0, 0, 0, 0.78)',
    }}
  >
    {/* Leather cross-hatch pattern */}
    <div
      className="absolute inset-0 opacity-25 pointer-events-none"
      style={{
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(180, 115, 58, 0.28) 0 1px, transparent 1px 8px), repeating-linear-gradient(-45deg, rgba(180, 115, 58, 0.28) 0 1px, transparent 1px 8px)',
      }}
    />
    {/* Aged edge wear vignette */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        background: 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(8, 2, 2, 0.75) 100%)',
      }}
    />
    {/* Inner antique brass border */}
    <div
      className={`absolute ${small ? 'inset-1.5 rounded-lg' : 'inset-2 rounded-lg'} border border-amber-700/55 pointer-events-none`}
    >
      <div className="absolute inset-[2px] rounded-[6px] border border-amber-500/20" />
    </div>

    {/* Crossed Skull & Revolver Silhouette SVG */}
    <svg
      viewBox="0 0 90 110"
      className={`relative z-10 ${small ? 'w-9 h-11' : 'w-14 h-16 sm:w-16 sm:h-20'} drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e5c898" />
          <stop offset="55%" stopColor="#b07d44" />
          <stop offset="100%" stopColor="#69431d" />
        </linearGradient>
      </defs>
      {/* Medallion ring */}
      <circle cx="45" cy="55" r="34" fill="rgba(22, 6, 6, 0.65)" stroke="#92400e" strokeWidth="1.5" opacity="0.9" />
      <circle cx="45" cy="55" r="29" fill="none" stroke="#d97706" strokeWidth="0.8" strokeDasharray="2.5 2.5" opacity="0.55" />

      {/* Left-to-right Revolver silhouette */}
      <g transform="translate(45,56) rotate(-34) translate(-45,-56)">
        <path
          d="M12 52h39v5H35l-4 6h-8l3-7-8 14-7-3 6-12c-2-1-5-1.5-5-3z"
          fill={`url(#${uid}-brass)`}
          stroke="#190707"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="33" y="50" width="12" height="9" rx="1.5" fill="#854d0e" stroke="#190707" strokeWidth="1.1" />
        <path d="M51 53.5h22v2.4H51z" fill={`url(#${uid}-brass)`} stroke="#190707" strokeWidth="1" />
      </g>

      {/* Mirrored Revolver silhouette */}
      <g transform="translate(45,56) scale(-1,1) rotate(-34) translate(-45,-56)">
        <path
          d="M12 52h39v5H35l-4 6h-8l3-7-8 14-7-3 6-12c-2-1-5-1.5-5-3z"
          fill={`url(#${uid}-brass)`}
          stroke="#190707"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="33" y="50" width="12" height="9" rx="1.5" fill="#854d0e" stroke="#190707" strokeWidth="1.1" />
        <path d="M51 53.5h22v2.4H51z" fill={`url(#${uid}-brass)`} stroke="#190707" strokeWidth="1" />
      </g>

      {/* Center Weathered Skull */}
      <path
        d="M31 49c0-9 6.2-15 14-15s14 6 14 15c0 4.8-2.2 8.2-4.8 10.2v6.3c0 1.3-1 2.2-2.2 2.2H38c-1.2 0-2.2-.9-2.2-2.2v-6.3C33.2 57.2 31 53.8 31 49z"
        fill="#e7d3ad"
        stroke="#1c0909"
        strokeWidth="1.8"
      />
      <ellipse cx="39.5" cy="49.5" rx="3.5" ry="4" fill="#1e0808" />
      <ellipse cx="50.5" cy="49.5" rx="3.5" ry="4" fill="#1e0808" />
      <path d="M45 53.5l-2 4h4z" fill="#2a0c0c" />
      <path d="M39 62.5v4.5M43 62.5v4.8M47 62.5v4.8M51 62.5v4.5" stroke="#2a0c0c" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  </div>
);

const RankEmblem: React.FC<{ rank: LiarsCardRank; uid: string }> = ({ rank, uid }) => {
  switch (rank) {
    case 'K':
      return <KingEmblem uid={uid} />;
    case 'Q':
      return <QueenEmblem uid={uid} />;
    case 'A':
      return <AceEmblem uid={uid} />;
    case 'JOKER':
      return <JokerEmblem uid={uid} />;
  }
};

export const BarCard: React.FC<BarCardProps> = ({
  card,
  faceDown = false,
  selected = false,
  disabled = false,
  small = false,
  revealStatus = null,
  className = '',
  onClick,
}) => {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const showBack = faceDown || !card;
  const isInteractive = Boolean(onClick) && !disabled;

  const sizeClasses = small
    ? 'w-[54px] h-[78px] sm:w-[62px] sm:h-[90px] rounded-lg'
    : 'w-[80px] h-[116px] sm:w-[94px] sm:h-[136px] rounded-xl';

  const interactionClasses = selected
    ? '-translate-y-3 sm:-translate-y-3.5 ring-2 ring-amber-400 border-amber-400 shadow-[0_12px_24px_rgba(245,158,11,0.45)]'
    : isInteractive
      ? 'hover:-translate-y-1.5 hover:shadow-[0_10px_20px_rgba(0,0,0,0.6)] cursor-pointer active:translate-y-0'
      : '';

  const disabledClasses = disabled ? 'opacity-50 grayscale-[25%] cursor-not-allowed' : '';

  const revealClasses =
    revealStatus === 'clean'
      ? 'ring-2 ring-emerald-500 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)]'
      : revealStatus === 'lie'
        ? 'ring-2 ring-red-500 border-red-500 shadow-[0_0_24px_rgba(239,68,68,0.65)]'
        : '';

  const baseBorderColor = selected
    ? 'border-amber-400'
    : revealStatus === 'clean'
      ? 'border-emerald-400'
      : revealStatus === 'lie'
        ? 'border-red-500'
        : showBack
          ? 'border-amber-900/70'
          : 'border-[#7c5832]/80';

  const cardInner = showBack ? (
    <CardBackArt uid={uid} small={small} />
  ) : (
    <CardFrontArt card={card} small={small} uid={uid} />
  );

  const revealOverlay =
    revealStatus === 'clean' ? (
      <div
        className={`pointer-events-none absolute z-20 ${
          small ? 'bottom-1 inset-x-1 py-0.5 text-[8px]' : 'bottom-2 inset-x-2 py-0.5 text-[10px]'
        } rounded bg-emerald-950/90 border border-emerald-400/80 text-emerald-300 font-black tracking-widest text-center shadow-md`}
      >
        TEMİZ
      </div>
    ) : revealStatus === 'lie' ? (
      <>
        <div className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] bg-red-600/15 animate-pulse" />
        <div
          className={`pointer-events-none absolute z-20 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 ${
            small ? 'px-1.5 py-0.5 text-[9px] border' : 'px-2.5 py-1 text-xs border-2'
          } rounded-sm bg-red-950/90 border-red-500 text-red-300 font-black tracking-[0.18em] shadow-[0_0_12px_rgba(239,68,68,0.75)] whitespace-nowrap`}
        >
          YALAN!
        </div>
      </>
    ) : null;

  const containerClasses = [
    'relative shrink-0 select-none border transition-all duration-200 ease-out shadow-[0_6px_14px_rgba(0,0,0,0.48)]',
    sizeClasses,
    baseBorderColor,
    interactionClasses,
    disabledClasses,
    revealClasses,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {cardInner}
      {revealOverlay}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={showBack ? 'Kapalı kart' : `${RANK_CONFIG[card.rank].label} kartı`}
        className={`${containerClasses} p-0 bg-transparent text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300`}
      >
        {content}
      </button>
    );
  }

  return <div className={containerClasses}>{content}</div>;
};

const CardFrontArt: React.FC<{ card: LiarsDeckCard; small: boolean; uid: string }> = ({ card, small, uid }) => {
  const cfg = RANK_CONFIG[card.rank];

  return (
    <div
      className="relative w-full h-full rounded-[inherit] overflow-hidden flex flex-col justify-between"
      style={{
        background: cfg.isJoker
          ? 'linear-gradient(155deg, #efe0d6 0%, #dfc2bc 48%, #c59b9c 100%)'
          : 'linear-gradient(155deg, #f5e8cc 0%, #e5cfa2 52%, #cda96e 100%)',
        boxShadow: 'inset 0 0 16px rgba(74, 45, 16, 0.36)',
      }}
    >
      {/* Aged parchment grain & tea-stain edge vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 22% 18%, rgba(255,250,235,0.4) 0%, transparent 45%), radial-gradient(circle at 82% 85%, rgba(92,53,19,0.24) 0%, transparent 50%), radial-gradient(circle at 50% 50%, transparent 54%, rgba(62,36,12,0.34) 100%)',
        }}
      />

      {/* Worn corners & hairline distress scratches */}
      <div className="pointer-events-none absolute top-0 left-0 w-3 h-3 bg-gradient-to-br from-[#4a2c12]/35 to-transparent" />
      <div className="pointer-events-none absolute top-0 right-0 w-3 h-3 bg-gradient-to-bl from-[#4a2c12]/30 to-transparent" />
      <div className="pointer-events-none absolute bottom-0 left-0 w-3.5 h-3.5 bg-gradient-to-tr from-[#3b210c]/40 to-transparent" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-3.5 h-3.5 bg-gradient-to-tl from-[#3b210c]/40 to-transparent" />
      <svg
        viewBox="0 0 100 140"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
        aria-hidden="true"
      >
        <path d="M8 18l14-4M78 122l12-5M15 112l9 10M82 22l7 11" stroke="#4a2e14" strokeWidth="0.9" strokeLinecap="round" />
        <circle cx="22" cy="36" r="1.1" fill="#5c3a1a" />
        <circle cx="77" cy="96" r="1.4" fill="#5c3a1a" />
        <circle cx="64" cy="24" r="0.8" fill="#5c3a1a" />
      </svg>

      {/* Inner worn card border */}
      <div
        className={`pointer-events-none absolute ${small ? 'inset-1 rounded-[6px]' : 'inset-1.5 rounded-lg'} border`}
        style={{ borderColor: cfg.borderTint }}
      />

      {/* Top-left corner index */}
      <div
        className={`relative z-10 flex flex-col items-center self-start leading-none ${
          small ? 'pt-1 pl-1.5' : 'pt-1.5 pl-2'
        }`}
        style={{ color: cfg.inkColor }}
      >
        <span className={`font-serif font-black tracking-tight ${small ? 'text-[11px]' : 'text-sm sm:text-base'}`}>
          {cfg.corner}
        </span>
        <CornerPip rank={card.rank} className={small ? 'w-2.5 h-2.5 mt-0.5' : 'w-3 h-3 mt-0.5'} />
      </div>

      {/* Center Emblem */}
      <div
        className={`relative z-10 mx-auto flex items-center justify-center ${
          small ? 'w-8 h-9 -my-1' : 'w-12 h-14 sm:w-14 sm:h-16 -my-1'
        }`}
      >
        <RankEmblem rank={card.rank} uid={uid} />
      </div>

      {/* Bottom Label & Mirrored Corner Index */}
      <div className={`relative z-10 flex items-end justify-between ${small ? 'px-1.5 pb-1' : 'px-2 pb-1.5'}`}>
        <div className="flex-1 flex flex-col items-center justify-center">
          <span
            className={`font-serif font-black uppercase tracking-[0.12em] leading-none ${
              small ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
            }`}
            style={{ color: cfg.inkColor }}
          >
            {cfg.label}
          </span>
          {cfg.subLabel && !small && (
            <span
              className="mt-0.5 text-[7px] font-bold tracking-wider uppercase leading-none opacity-85"
              style={{ color: cfg.accentColor }}
            >
              {cfg.subLabel}
            </span>
          )}
        </div>

        <div
          className="flex flex-col items-center leading-none rotate-180"
          style={{ color: cfg.inkColor }}
          aria-hidden="true"
        >
          <span className={`font-serif font-black tracking-tight ${small ? 'text-[10px]' : 'text-xs sm:text-sm'}`}>
            {cfg.corner}
          </span>
        </div>
      </div>
    </div>
  );
};

export default BarCard;
