import React, { useEffect, useMemo, useState } from 'react';
import { Dices, Layers, Minus, Plus, Skull } from 'lucide-react';
import type { DiceBid, LiarsBarSubMode, LiarsTableRank } from '../types';

export interface ActionControlsProps {
  subMode: LiarsBarSubMode;
  isMyTurn: boolean;
  canCallLiar: boolean;
  tableRank: LiarsTableRank;
  selectedCardCount: number;
  currentBid: DiceBid | null;
  totalDiceInPlay: number;
  onPlayCards: () => void;
  onCallLiar: () => void;
  onPlaceBid: (count: number, face: number) => void;
}

const DICE_FACES = [2, 3, 4, 5, 6] as const;

const PIP_COORDS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  2: [
    [6, 6],
    [18, 18],
  ],
  3: [
    [6, 6],
    [12, 12],
    [18, 18],
  ],
  4: [
    [6, 6],
    [18, 6],
    [6, 18],
    [18, 18],
  ],
  5: [
    [6, 6],
    [18, 6],
    [12, 12],
    [6, 18],
    [18, 18],
  ],
  6: [
    [6, 5.5],
    [18, 5.5],
    [6, 12],
    [18, 12],
    [6, 18.5],
    [18, 18.5],
  ],
};

interface DiceFaceIconProps {
  face: number;
  active: boolean;
}

const DiceFaceIcon: React.FC<DiceFaceIconProps> = ({ face, active }) => {
  const pips = PIP_COORDS[face] ?? [];
  return (
    <svg
      viewBox="0 0 24 24"
      className={`w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-150 ${
        active ? 'scale-105' : ''
      }`}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="4.5"
        className={
          active
            ? 'fill-amber-400 stroke-amber-200'
            : 'fill-stone-900/90 stroke-stone-600/80'
        }
        strokeWidth="1.5"
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="2.1"
          className={active ? 'fill-stone-950' : 'fill-amber-100'}
        />
      ))}
    </svg>
  );
};

function getSmallestValidBid(currentBid: DiceBid | null): { count: number; face: number } {
  if (!currentBid) {
    return { count: 1, face: 2 };
  }
  if (currentBid.face < 6) {
    return { count: currentBid.count, face: currentBid.face + 1 };
  }
  return { count: currentBid.count + 1, face: 2 };
}

function isValidDiceBid(
  count: number,
  face: number,
  currentBid: DiceBid | null,
  maxCount: number
): boolean {
  if (face < 2 || face > 6) return false;
  if (count < 1 || count > maxCount) return false;
  if (!currentBid) return true;
  return count > currentBid.count || (count === currentBid.count && face > currentBid.face);
}

export const ActionControls: React.FC<ActionControlsProps> = ({
  subMode,
  isMyTurn,
  canCallLiar,
  tableRank,
  selectedCardCount,
  currentBid,
  totalDiceInPlay,
  onPlayCards,
  onCallLiar,
  onPlaceBid,
}) => {
  const maxDiceCount = Math.max(1, totalDiceInPlay);

  const smallestValidBid = useMemo(
    () => getSmallestValidBid(currentBid),
    [currentBid]
  );

  const [bidCount, setBidCount] = useState<number>(() =>
    Math.min(maxDiceCount, smallestValidBid.count)
  );
  const [bidFace, setBidFace] = useState<number>(() => smallestValidBid.face);

  useEffect(() => {
    setBidCount(Math.min(maxDiceCount, smallestValidBid.count));
    setBidFace(smallestValidBid.face);
  }, [smallestValidBid.count, smallestValidBid.face, maxDiceCount, subMode, isMyTurn]);

  const canPlaySelectedCards =
    isMyTurn && selectedCardCount >= 1 && selectedCardCount <= 3;

  const canChallenge = isMyTurn && canCallLiar;

  const isCurrentSelectionValid = isValidDiceBid(
    bidCount,
    bidFace,
    currentBid,
    maxDiceCount
  );

  const canSubmitBid = isMyTurn && isCurrentSelectionValid;
  const canDecrementCount = isMyTurn && bidCount > smallestValidBid.count;
  const canIncrementCount = isMyTurn && bidCount < maxDiceCount;

  const handleDecrementCount = () => {
    if (!canDecrementCount) return;
    const nextCount = bidCount - 1;
    setBidCount(nextCount);
    if (currentBid && nextCount === currentBid.count && bidFace <= currentBid.face) {
      const adjustedFace = Math.min(6, currentBid.face + 1);
      setBidFace(adjustedFace);
    }
  };

  const handleIncrementCount = () => {
    if (!canIncrementCount) return;
    setBidCount((prev) => Math.min(maxDiceCount, prev + 1));
  };

  const handleSelectFace = (face: number) => {
    if (!isMyTurn) return;
    if (!isValidDiceBid(bidCount, face, currentBid, maxDiceCount)) return;
    setBidFace(face);
  };

  const handlePlaceBid = () => {
    if (!canSubmitBid) return;
    onPlaceBid(bidCount, bidFace);
  };

  const liarButton = (
    <button
      type="button"
      onClick={onCallLiar}
      disabled={!canChallenge}
      aria-label="Yalancı! Meydan Oku"
      className="group relative flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-3 rounded-xl font-black uppercase tracking-wider text-sm sm:text-base border transition-all duration-150 select-none touch-manipulation bg-gradient-to-b from-red-700 via-red-800 to-neutral-950 text-red-50 border-red-500/70 shadow-[0_6px_22px_rgba(185,28,28,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-red-600 hover:via-red-700 hover:to-black hover:border-red-400 hover:shadow-[0_8px_28px_rgba(220,38,38,0.65)] active:scale-[0.98] disabled:from-stone-900 disabled:via-stone-950 disabled:to-black disabled:text-stone-500 disabled:border-stone-800 disabled:shadow-none disabled:cursor-not-allowed"
    >
      <Skull className="w-5 h-5 shrink-0 text-red-200 group-disabled:text-stone-600 transition-transform duration-150 group-hover:scale-110" />
      <span className="flex flex-col items-start leading-none">
        <span>YALANCI!</span>
        <span className="text-[10px] font-semibold tracking-widest text-red-200/80 group-disabled:text-stone-600 mt-0.5">
          Meydan Oku
        </span>
      </span>
    </button>
  );

  return (
    <section
      aria-label="Oyun Kontrol Paneli"
      className="w-full max-w-2xl mx-auto rounded-2xl border border-amber-900/40 bg-gradient-to-b from-[#1e1215]/95 via-[#130b0e]/98 to-[#0a0608]/98 shadow-[0_14px_38px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,215,160,0.08)] backdrop-blur-md p-3 sm:p-4"
    >
      {/* Turn / Context Header */}
      <div className="flex items-center justify-between gap-2 mb-3 min-h-[28px]">
        {!isMyTurn ? (
          <div className="w-full flex items-center justify-center gap-2.5 px-3 py-1.5 rounded-lg bg-stone-900/80 border border-stone-700/60 text-amber-200/85 text-xs sm:text-sm font-medium">
            <span
              className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0"
              aria-hidden="true"
            />
            <span>Rakibin hamlesi bekleniyor...</span>
          </div>
        ) : subMode === 'deck' ? (
          <>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-100/90 font-medium">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 font-semibold">
                Sıra Sende
              </span>
              <span className="text-stone-400">
                Masa: <strong className="text-amber-300 font-bold">{tableRank}</strong>
              </span>
            </div>
            <span className="text-xs text-stone-400">
              {selectedCardCount === 0
                ? '1–3 kart seç'
                : selectedCardCount > 3
                  ? 'En fazla 3 kart seçilebilir'
                  : `${selectedCardCount} kart seçili`}
            </span>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-100/90 font-medium">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 font-semibold">
                Sıra Sende
              </span>
              <span className="text-stone-300">
                {currentBid ? (
                  <>
                    Mevcut:{' '}
                    <strong className="text-amber-300 font-bold">
                      {currentBid.count} × {currentBid.face}
                    </strong>
                  </>
                ) : (
                  'İlk teklifi sen ver'
                )}
              </span>
            </div>
            <span className="text-[11px] sm:text-xs text-amber-300/80 font-medium">
              ★ 1 = Joker • Toplam {totalDiceInPlay} zar
            </span>
          </>
        )}
      </div>

      {/* Mode Controls */}
      {subMode === 'deck' ? (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onPlayCards}
            disabled={!canPlaySelectedCards}
            className="flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-xl font-bold text-sm sm:text-base border transition-all duration-150 select-none touch-manipulation bg-gradient-to-b from-amber-500 to-amber-700 text-stone-950 border-amber-300/70 shadow-[0_6px_20px_rgba(217,119,6,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] hover:from-amber-400 hover:to-amber-600 active:scale-[0.98] disabled:from-stone-900 disabled:to-stone-950 disabled:text-stone-500 disabled:border-stone-800 disabled:shadow-none disabled:cursor-not-allowed"
          >
            <Layers className="w-5 h-5 shrink-0" />
            <span>{`Masaya At (${selectedCardCount} × ${tableRank})`}</span>
          </button>

          {liarButton}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Bid Builder Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-xl bg-black/40 border border-stone-800/80 p-2.5 sm:p-3">
            {/* Count Stepper */}
            <div className="flex items-center justify-between sm:justify-start gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Adet
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDecrementCount}
                  disabled={!canDecrementCount}
                  aria-label="Zar adedini azalt"
                  className="flex items-center justify-center w-11 h-11 rounded-xl border border-stone-700/80 bg-stone-900 text-amber-100 hover:bg-stone-800 hover:border-amber-500/60 active:scale-95 transition-all select-none touch-manipulation disabled:opacity-35 disabled:hover:bg-stone-900 disabled:hover:border-stone-700/80 disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <div
                  className="min-w-[3.25rem] h-11 px-2 flex items-center justify-center rounded-xl bg-stone-950/90 border border-amber-700/40 text-amber-300 font-black text-lg tabular-nums"
                  aria-live="polite"
                >
                  {bidCount}
                </div>

                <button
                  type="button"
                  onClick={handleIncrementCount}
                  disabled={!canIncrementCount}
                  aria-label="Zar adedini artır"
                  className="flex items-center justify-center w-11 h-11 rounded-xl border border-stone-700/80 bg-stone-900 text-amber-100 hover:bg-stone-800 hover:border-amber-500/60 active:scale-95 transition-all select-none touch-manipulation disabled:opacity-35 disabled:hover:bg-stone-900 disabled:hover:border-stone-700/80 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Face Picker (2..6) */}
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Yüz
              </span>
              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Zar yüzü seçimi">
                {DICE_FACES.map((face) => {
                  const validForCount = isValidDiceBid(
                    bidCount,
                    face,
                    currentBid,
                    maxDiceCount
                  );
                  const isSelected = bidFace === face && validForCount;
                  const disabled = !isMyTurn || !validForCount;

                  return (
                    <button
                      key={face}
                      type="button"
                      onClick={() => handleSelectFace(face)}
                      disabled={disabled}
                      aria-label={`Zar yüzü ${face}`}
                      aria-pressed={isSelected}
                      className={`flex items-center justify-center w-11 h-11 rounded-xl border transition-all select-none touch-manipulation ${
                        isSelected
                          ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.35)]'
                          : 'bg-stone-900/90 border-stone-700/70 hover:border-amber-500/50 hover:bg-stone-800'
                      } disabled:opacity-30 disabled:hover:border-stone-700/70 disabled:hover:bg-stone-900/90 disabled:cursor-not-allowed active:scale-95`}
                    >
                      <DiceFaceIcon face={face} active={isSelected} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Actions Row */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handlePlaceBid}
              disabled={!canSubmitBid}
              className="flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 rounded-xl font-bold text-sm sm:text-base border transition-all duration-150 select-none touch-manipulation bg-gradient-to-b from-amber-500 to-amber-700 text-stone-950 border-amber-300/70 shadow-[0_6px_20px_rgba(217,119,6,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] hover:from-amber-400 hover:to-amber-600 active:scale-[0.98] disabled:from-stone-900 disabled:to-stone-950 disabled:text-stone-500 disabled:border-stone-800 disabled:shadow-none disabled:cursor-not-allowed"
            >
              <Dices className="w-5 h-5 shrink-0" />
              <span>
                Teklif Ver ({bidCount} × {bidFace})
              </span>
            </button>

            {liarButton}
          </div>
        </div>
      )}
    </section>
  );
};

export default ActionControls;
