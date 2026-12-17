import React, { useId } from 'react';
import type { DiceBid } from '../types';

export interface BarDiceCupProps {
  dice: number[];
  revealed?: boolean;
  isMine?: boolean;
  currentBid?: DiceBid | null;
  highlightFace?: number | null;
  small?: boolean;
}

const PIP_POSITIONS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  2: [
    [26, 10],
    [10, 26],
  ],
  3: [
    [26, 10],
    [18, 18],
    [10, 26],
  ],
  4: [
    [10, 10],
    [26, 10],
    [10, 26],
    [26, 26],
  ],
  5: [
    [10, 10],
    [26, 10],
    [18, 18],
    [10, 26],
    [26, 26],
  ],
  6: [
    [10, 9.5],
    [26, 9.5],
    [10, 18],
    [26, 18],
    [10, 26.5],
    [26, 26.5],
  ],
};

interface LeatherCupSvgProps {
  closed: boolean;
  small: boolean;
  diceCount: number;
  uid: string;
}

const LeatherCupSvg: React.FC<LeatherCupSvgProps> = ({ closed, small, diceCount, uid }) => {
  const bodyGradId = `${uid}-cup-body`;
  const rimGradId = `${uid}-cup-rim`;
  const insideGradId = `${uid}-cup-inside`;
  const crestGradId = `${uid}-cup-crest`;
  const shadowId = `${uid}-cup-shadow`;

  const sizeClass = closed
    ? small
      ? 'w-14 h-16'
      : 'w-20 h-24'
    : small
      ? 'w-10 h-11'
      : 'w-14 h-16';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none transition-transform duration-300 ${
        closed ? 'translate-y-0 rotate-0' : '-rotate-12 -translate-y-0.5'
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 96 108"
        className={`${sizeClass} drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={bodyGradId} x1="16" y1="16" x2="82" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#65381c" />
            <stop offset="32%" stopColor="#462411" />
            <stop offset="75%" stopColor="#2a1408" />
            <stop offset="100%" stopColor="#180a04" />
          </linearGradient>

          <linearGradient id={rimGradId} x1="12" y1="0" x2="84" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2b1409" />
            <stop offset="35%" stopColor="#5c3218" />
            <stop offset="65%" stopColor="#3c1e0d" />
            <stop offset="100%" stopColor="#1a0b04" />
          </linearGradient>

          <linearGradient id={insideGradId} x1="20" y1="78" x2="76" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#090402" />
            <stop offset="55%" stopColor="#1f0e06" />
            <stop offset="100%" stopColor="#0d0502" />
          </linearGradient>

          <linearGradient id={crestGradId} x1="38" y1="42" x2="58" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f5c96b" />
            <stop offset="50%" stopColor="#c98a32" />
            <stop offset="100%" stopColor="#7c4e15" />
          </linearGradient>

          <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.68)" />
            <stop offset="70%" stopColor="rgba(0,0,0,0.28)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>

        {/* Table contact shadow */}
        <ellipse cx="48" cy="96" rx={closed ? 37 : 32} ry={closed ? 8 : 6} fill={`url(#${shadowId})`} />

        {closed ? (
          <>
            {/* Inverted leather cup body (mouth down on table) */}
            <path
              d="M27 22 C27 16, 69 16, 69 22 L78 86 C78 93, 18 93, 18 86 Z"
              fill={`url(#${bodyGradId})`}
              stroke="#140803"
              strokeWidth="1.6"
            />

            {/* Top domed base */}
            <ellipse cx="48" cy="21" rx="21" ry="6.2" fill="#3a1d0d" stroke="#160903" strokeWidth="1.4" />
            <ellipse cx="48" cy="20.5" rx="16.5" ry="3.8" fill="none" stroke="#d49e66" strokeWidth="1.1" strokeDasharray="3 2.5" strokeOpacity="0.82" />

            {/* Left leather sheen */}
            <path
              d="M30 27 L24 81"
              stroke="rgba(255, 224, 185, 0.16)"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Vertical stitched leather seam */}
            <path
              d="M62 24 L69 83"
              stroke="#1b0c05"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M62 24 L69 83"
              stroke="#d49e66"
              strokeWidth="1.2"
              strokeDasharray="3.2 2.6"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />

            {/* Stitched bottom leather collar */}
            <path
              d="M17 77 C17 83, 79 83, 79 77 L80 87 C80 95, 16 95, 16 87 Z"
              fill={`url(#${rimGradId})`}
              stroke="#140803"
              strokeWidth="1.5"
            />
            <path
              d="M19 80 C28 85, 68 85, 77 80"
              stroke="#deb07a"
              strokeWidth="1.2"
              strokeDasharray="3.4 2.6"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <path
              d="M18 89 C28 94.5, 68 94.5, 78 89"
              stroke="#deb07a"
              strokeWidth="1.1"
              strokeDasharray="3.4 2.6"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />

            {/* Embossed brass diamond emblem + rivets */}
            <circle cx="23" cy="84" r="1.8" fill={`url(#${crestGradId})`} />
            <circle cx="73" cy="84" r="1.8" fill={`url(#${crestGradId})`} />
            <path
              d="M48 41 L57 52 L48 63 L39 52 Z"
              fill="rgba(16, 7, 3, 0.45)"
              stroke={`url(#${crestGradId})`}
              strokeWidth="1.5"
            />
            <circle cx="48" cy="52" r="2.6" fill={`url(#${crestGradId})`} />
          </>
        ) : (
          <>
            {/* Open / lifted leather cup showing dark suede rim */}
            <path
              d="M25 18 C25 12, 71 12, 71 18 L77 80 C77 88, 19 88, 19 80 Z"
              fill={`url(#${bodyGradId})`}
              stroke="#140803"
              strokeWidth="1.6"
            />

            {/* Top base */}
            <ellipse cx="48" cy="17.5" rx="23" ry="6" fill="#3a1d0d" stroke="#160903" strokeWidth="1.4" />
            <ellipse cx="48" cy="17" rx="18" ry="3.6" fill="none" stroke="#d49e66" strokeWidth="1.1" strokeDasharray="3 2.5" strokeOpacity="0.82" />

            {/* Left highlight */}
            <path
              d="M29 24 L24 75"
              stroke="rgba(255, 224, 185, 0.16)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />

            {/* Stitched seam */}
            <path
              d="M62 21 L68 77"
              stroke="#d49e66"
              strokeWidth="1.2"
              strokeDasharray="3.2 2.6"
              strokeLinecap="round"
              strokeOpacity="0.85"
            />

            {/* Open mouth dark felt interior */}
            <ellipse cx="48" cy="83" rx="28" ry="8.5" fill={`url(#${insideGradId})`} stroke="#5a3118" strokeWidth="2.2" />
            <ellipse cx="48" cy="83" rx="29.2" ry="9.4" fill="none" stroke="#deb07a" strokeWidth="1.1" strokeDasharray="3.2 2.4" strokeOpacity="0.82" />

            {/* Emblem */}
            <path
              d="M48 38 L56 48 L48 58 L40 48 Z"
              fill="rgba(16, 7, 3, 0.45)"
              stroke={`url(#${crestGradId})`}
              strokeWidth="1.4"
            />
            <circle cx="48" cy="48" r="2.2" fill={`url(#${crestGradId})`} />
          </>
        )}
      </svg>

      {closed && diceCount > 0 && (
        <span
          className={`absolute -bottom-1 right-0 rounded-full border border-amber-500/50 bg-stone-950/95 font-bold text-amber-300 shadow-md ${
            small ? 'px-1.5 py-0.2 text-[9px]' : 'px-2 py-0.5 text-[10px]'
          }`}
        >
          {diceCount}×
        </span>
      )}
    </div>
  );
};

interface BarDieProps {
  value: number;
  isMatched: boolean;
  isDimmed: boolean;
  small: boolean;
  uid: string;
  index: number;
}

const BarDie: React.FC<BarDieProps> = ({ value, isMatched, isDimmed, small, uid, index }) => {
  const safeValue = Number.isFinite(value) ? Math.min(6, Math.max(1, Math.round(value))) : 1;
  const isJoker = safeValue === 1;
  const starGradId = `${uid}-star-${index}`;

  const sizeClass = small ? 'w-8 h-8 rounded-md' : 'w-11 h-11 rounded-lg';

  const frameStyle: React.CSSProperties = isMatched
    ? {
        background: isJoker
          ? 'linear-gradient(145deg, #fffbe8 0%, #fde68a 52%, #f59e0b 100%)'
          : 'linear-gradient(145deg, #fbf6e4 0%, #efe2be 58%, #dcc591 100%)',
        boxShadow:
          '0 0 0 2px rgba(251, 191, 36, 0.95), 0 0 14px rgba(16, 185, 129, 0.85), 0 0 22px rgba(245, 158, 11, 0.55), inset 0 1px 1px rgba(255,255,255,0.9)',
      }
    : isJoker
      ? {
          background: 'linear-gradient(145deg, #fff9e2 0%, #f9e4a0 56%, #e7bf62 100%)',
          boxShadow:
            '0 0 0 1px rgba(245, 158, 11, 0.65), 0 0 10px rgba(245, 158, 11, 0.35), inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -2px 3px rgba(146, 64, 14, 0.22), 0 3px 6px rgba(0,0,0,0.45)',
        }
      : {
          background: 'linear-gradient(145deg, #fcf6e6 0%, #efe0be 58%, #d7c090 100%)',
          boxShadow:
            'inset 0 1px 1px rgba(255,255,255,0.88), inset 0 -2px 3px rgba(120, 88, 42, 0.28), 0 3px 6px rgba(0,0,0,0.45)',
        };

  return (
    <div
      style={frameStyle}
      className={`relative flex items-center justify-center border select-none transition-all duration-300 ${sizeClass} ${
        isMatched
          ? 'border-emerald-400 -translate-y-0.5 scale-[1.07] z-10'
          : isJoker
            ? 'border-amber-500/80'
            : 'border-amber-950/45'
      } ${isDimmed ? 'opacity-45 saturate-75 scale-95' : 'opacity-100'}`}
      aria-label={isJoker ? '1 - Joker Yıldız' : `Zar ${safeValue}`}
      title={isJoker ? '1 ★ JOKER (Tüm yüzlere sayılır)' : `Zar: ${safeValue}`}
    >
      {isMatched && (
        <span
          className="pointer-events-none absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-amber-200 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]"
          aria-hidden="true"
        />
      )}

      {isJoker ? (
        <div className="relative flex flex-col items-center justify-center w-full h-full">
          <svg
            viewBox="0 0 36 36"
            className={small ? 'w-5 h-5' : 'w-7 h-7'}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id={starGradId} x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="45%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            {/* Soft radial sheen */}
            <circle cx="18" cy="17" r="12" fill="rgba(251, 191, 36, 0.24)" />
            {/* 5-point joker star */}
            <path
              d="M18 4.2 L21.75 12.1 L30.4 13.25 L24.1 19.3 L25.65 27.9 L18 23.75 L10.35 27.9 L11.9 19.3 L5.6 13.25 L14.25 12.1 Z"
              fill={`url(#${starGradId})`}
              stroke="#78350f"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M18 7.5 L20.1 12.4 L18 14.5 L15.9 12.4 Z"
              fill="rgba(255, 255, 255, 0.48)"
            />
          </svg>
          <span
            className={`leading-none font-black uppercase text-amber-950 ${
              small ? '-mt-0.5 text-[6px] tracking-tight' : '-mt-0.5 text-[7.5px] tracking-wider'
            }`}
          >
            JOKER
          </span>
        </div>
      ) : (
        <svg viewBox="0 0 36 36" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          {(PIP_POSITIONS[safeValue] ?? []).map(([cx, cy], pipIdx) => (
            <g key={pipIdx}>
              <circle cx={cx} cy={cy + 0.6} r={small ? 3.2 : 3.0} fill="rgba(255, 250, 235, 0.55)" />
              <circle cx={cx} cy={cy} r={small ? 3.1 : 2.95} fill="#1d130c" />
              <circle cx={cx - 0.7} cy={cy - 0.7} r={0.8} fill="rgba(255, 240, 210, 0.18)" />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
};

export const BarDiceCup: React.FC<BarDiceCupProps> = ({
  dice,
  revealed = false,
  isMine = false,
  currentBid = null,
  highlightFace = null,
  small = false,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const isVisible = revealed || isMine;
  const activeHighlight =
    highlightFace !== null && highlightFace !== undefined && highlightFace >= 1 && highlightFace <= 6
      ? highlightFace
      : null;

  const visibleDice = dice.slice(0, 5);

  const matchCount =
    isVisible && activeHighlight !== null
      ? visibleDice.filter((d) => d === activeHighlight || d === 1).length
      : 0;

  const bidFaceHint =
    currentBid && currentBid.face >= 2 && currentBid.face <= 6
      ? `Masa teklifi: ${currentBid.count}×${currentBid.face}`
      : undefined;

  if (!isVisible) {
    return (
      <div
        className="inline-flex flex-col items-center justify-center"
        title={bidFaceHint}
      >
        <LeatherCupSvg closed={true} small={small} diceCount={visibleDice.length} uid={uid} />
      </div>
    );
  }

  return (
    <div
      className={`inline-flex flex-col items-center ${small ? 'gap-1.5' : 'gap-2.5'}`}
      title={bidFaceHint}
    >
      {/* Lifted leather cup + optional match summary pill */}
      <div className={`flex items-center ${small ? 'gap-1.5' : 'gap-2.5'}`}>
        <LeatherCupSvg closed={false} small={small} diceCount={visibleDice.length} uid={uid} />

        {activeHighlight !== null && visibleDice.length > 0 && (
          <span
            className={`rounded-full border font-bold tracking-wide shadow-sm ${
              matchCount > 0
                ? 'border-emerald-400/70 bg-emerald-950/85 text-amber-200 shadow-[0_0_10px_rgba(16,185,129,0.35)]'
                : 'border-stone-700/80 bg-stone-900/85 text-stone-400'
            } ${small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'}`}
          >
            {matchCount > 0 ? `${matchCount} eşleşme` : '0 eşleşme'}
          </span>
        )}
      </div>

      {/* Bone-ivory bar dice row */}
      {visibleDice.length > 0 ? (
        <div
          className={`inline-flex items-center justify-center rounded-xl border border-amber-900/35 bg-stone-950/55 shadow-inner ${
            small ? 'gap-1 px-1.5 py-1.5' : 'gap-2 px-2.5 py-2'
          }`}
        >
          {visibleDice.map((dieValue, idx) => {
            const isMatched =
              activeHighlight !== null && (dieValue === activeHighlight || dieValue === 1);
            const isDimmed = activeHighlight !== null && !isMatched;

            return (
              <BarDie
                key={idx}
                value={dieValue}
                isMatched={isMatched}
                isDimmed={isDimmed}
                small={small}
                uid={uid}
                index={idx}
              />
            );
          })}
        </div>
      ) : (
        <span className="text-[11px] italic text-stone-500">Zar kalmadı</span>
      )}
    </div>
  );
};

export default BarDiceCup;
