import React from 'react';
import { Bot, Dices, Layers, User } from 'lucide-react';
import {
  CHARACTER_PROFILES,
  CharacterId,
  CharacterMood,
  SeatPlayer,
} from '../types';
import { FoxCharacter } from '../characters/FoxCharacter';
import { BoarCharacter } from '../characters/BoarCharacter';
import { WolfCharacter } from '../characters/WolfCharacter';
import { RabbitCharacter } from '../characters/RabbitCharacter';
import '../liarsbar.css';

export interface CharacterSeatProps {
  seat: SeatPlayer;
  isTurn: boolean;
  isMe?: boolean;
  position: 'bottom' | 'left' | 'top' | 'right';
  itemCount: number;
  itemLabel: 'Kart' | 'Zar';
  compact?: boolean;
}

type CharacterPortraitComponent = React.FC<{
  mood: CharacterMood;
  className?: string;
}>;

const CHARACTER_COMPONENTS: Record<CharacterId, CharacterPortraitComponent> = {
  fox: FoxCharacter,
  boar: BoarCharacter,
  wolf: WolfCharacter,
  rabbit: RabbitCharacter,
};

const REVOLVER_CHAMBERS = [0, 1, 2, 3, 4, 5] as const;

function getSpeechPositionClasses(position: CharacterSeatProps['position']): {
  container: string;
  tail: string;
} {
  switch (position) {
    case 'top':
      return {
        container: 'top-full left-1/2 -translate-x-1/2 mt-2.5',
        tail: '-top-1.5 left-1/2 -translate-x-1/2 rotate-45 border-l border-t',
      };
    case 'left':
      return {
        container: 'left-full top-2 ml-2.5',
        tail: '-left-1.5 top-3.5 rotate-45 border-l border-b',
      };
    case 'right':
      return {
        container: 'right-full top-2 mr-2.5',
        tail: '-right-1.5 top-3.5 rotate-45 border-r border-t',
      };
    case 'bottom':
    default:
      return {
        container: 'bottom-full left-1/2 -translate-x-1/2 mb-2.5',
        tail: '-bottom-1.5 left-1/2 -translate-x-1/2 rotate-45 border-r border-b',
      };
  }
}

export const CharacterSeat: React.FC<CharacterSeatProps> = ({
  seat,
  isTurn,
  isMe = false,
  position,
  itemCount,
  itemLabel,
  compact = false,
}) => {
  const Portrait = CHARACTER_COMPONENTS[seat.character];
  const profile = CHARACTER_PROFILES[seat.character];
  const effectiveMood: CharacterMood = seat.isAlive ? seat.mood : 'eliminated';
  const activeTurn = isTurn && seat.isAlive;
  const survivedShots = Math.max(0, Math.min(6, seat.shotsTaken));
  const speechText = seat.speech?.trim() ?? '';
  const hasSpeech = speechText.length > 0;
  const isLiarCall = speechText.toLocaleUpperCase('tr-TR').includes('YALANCI');
  const speechPlacement = getSpeechPositionClasses(position);

  const isHorizontal = position === 'bottom';

  const portraitSizeClass = compact
    ? 'h-14 w-14 sm:h-16 sm:w-16'
    : 'h-20 w-20 sm:h-24 sm:w-24';

  const cardWidthClass = isHorizontal
    ? compact
      ? 'max-w-[260px]'
      : 'max-w-[320px]'
    : compact
      ? 'w-[126px] sm:w-[144px]'
      : 'w-[152px] sm:w-[172px]';

  return (
    <div
      data-seat={seat.seatIndex}
      data-position={position}
      className={`relative inline-flex select-none ${
        isHorizontal ? 'flex-row items-center gap-2.5 sm:gap-3' : 'flex-col items-center gap-2'
      } rounded-2xl border transition-all duration-300 ${cardWidthClass} ${
        compact ? 'p-2' : 'p-2.5 sm:p-3'
      } ${
        !seat.isAlive
          ? 'border-red-950/60 bg-[#0d0808]/85 opacity-80 shadow-[0_8px_22px_rgba(0,0,0,0.7)]'
          : activeTurn
            ? 'border-amber-400/85 bg-[#1b110c]/95 shadow-[0_0_28px_rgba(245,158,11,0.34),0_12px_28px_rgba(0,0,0,0.8)]'
            : isMe
              ? 'border-amber-500/40 bg-[#150e0c]/90 shadow-[0_10px_24px_rgba(0,0,0,0.72)]'
              : 'border-white/12 bg-[#120b0a]/88 shadow-[0_10px_24px_rgba(0,0,0,0.72)]'
      }`}
    >
      {/* Active turn warm spotlight halo behind entire card */}
      {activeTurn && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-[18px] bg-gradient-to-b from-amber-400/20 via-amber-500/5 to-transparent blur-sm"
        />
      )}

      {/* Gangster speech bubble */}
      {hasSpeech && (
        <div
          role="status"
          aria-live="polite"
          className={`lb-speech-pop pointer-events-none absolute z-30 ${speechPlacement.container}`}
        >
          <div
            className={`relative rounded-xl px-3 py-1.5 text-center leading-tight whitespace-nowrap ${
              compact ? 'max-w-[165px] text-[11px]' : 'max-w-[210px] text-xs sm:text-[13px]'
            } ${
              isLiarCall
                ? 'border-2 border-red-400 bg-gradient-to-br from-red-800 via-[#5a090f] to-red-950 font-black uppercase tracking-[0.14em] text-red-50 shadow-[0_10px_28px_rgba(185,28,28,0.7),0_0_20px_rgba(239,68,68,0.55)]'
                : 'border border-amber-400/70 bg-[#1b110d]/95 font-bold tracking-wide text-amber-50 shadow-[0_10px_24px_rgba(0,0,0,0.88),0_0_14px_rgba(245,158,11,0.2)]'
            }`}
          >
            <span className="block truncate">{speechText}</span>
            <span
              aria-hidden="true"
              className={`absolute h-2.5 w-2.5 ${speechPlacement.tail} ${
                isLiarCall
                  ? 'border-red-400 bg-[#5a090f]'
                  : 'border-amber-400/70 bg-[#1b110d]'
              }`}
            />
          </div>
        </div>
      )}

      {/* Moody animated character portrait frame */}
      <div
        className={`relative shrink-0 overflow-hidden rounded-xl border transition-all duration-300 ${portraitSizeClass} ${
          !seat.isAlive
            ? 'border-red-900/60 bg-zinc-950'
            : activeTurn
              ? 'border-amber-300 ring-2 ring-amber-400/80 ring-offset-2 ring-offset-[#140c09] shadow-[0_0_22px_rgba(245,158,11,0.65)]'
              : 'border-white/15 bg-gradient-to-b from-[#1f1310] to-[#0a0605]'
        }`}
      >
        {/* Warm overhead amber spotlight when it is this seat's turn */}
        {activeTurn && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 animate-pulse bg-[radial-gradient(circle_at_50%_18%,rgba(251,191,36,0.42)_0%,rgba(217,119,6,0.14)_52%,rgba(0,0,0,0)_82%)]"
          />
        )}

        {/* Character signature ambient glow when alive */}
        {seat.isAlive && (
          <div
            aria-hidden="true"
            style={{ backgroundColor: profile.accent }}
            className={`pointer-events-none absolute inset-2 z-0 rounded-full blur-lg transition-opacity duration-300 ${
              activeTurn ? 'opacity-30' : 'opacity-15'
            }`}
          />
        )}

        {/* Character SVG */}
        <div
          className={`relative z-10 h-full w-full p-1 transition-all duration-300 ${
            !seat.isAlive
              ? 'grayscale contrast-125 brightness-[0.45]'
              : 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]'
          }`}
        >
          <Portrait mood={effectiveMood} className="h-full w-full" />
        </div>

        {/* Turn indicator badge */}
        {activeTurn && (
          <span className="absolute top-1 left-1 z-20 inline-flex items-center gap-1 rounded-md border border-amber-300/70 bg-amber-500/90 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-stone-950 shadow">
            <span className="h-1.5 w-1.5 rounded-full bg-stone-950 animate-ping" />
            SIRA
          </span>
        )}

        {/* Diagonal crimson "ELENDİ" stamp for eliminated players */}
        {!seat.isAlive && (
          <div
            aria-label="Elendi"
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/35"
          >
            <span
              className={`-rotate-12 rounded border-2 border-red-500/90 bg-red-950/85 font-black uppercase text-red-400 shadow-[0_0_14px_rgba(220,38,38,0.55)] ${
                compact
                  ? 'px-1.5 py-0.5 text-[10px] tracking-[0.16em]'
                  : 'px-2 py-0.5 text-xs tracking-[0.2em]'
              }`}
            >
              ELENDİ
            </span>
          </div>
        )}
      </div>

      {/* Player info, item count, and revolver survival counter */}
      <div
        className={`relative z-10 flex min-w-0 flex-1 flex-col ${
          isHorizontal ? 'items-start text-left' : 'w-full items-center text-center'
        } gap-1.5`}
      >
        {/* Name + Self tag */}
        <div
          className={`flex w-full items-center gap-1.5 ${
            isHorizontal ? 'justify-start' : 'justify-center'
          }`}
        >
          <span
            title={seat.name}
            className={`truncate font-bold leading-tight ${
              compact ? 'text-xs' : 'text-xs sm:text-sm'
            } ${
              !seat.isAlive
                ? 'text-stone-400 line-through decoration-red-500/70'
                : activeTurn
                  ? 'text-amber-200'
                  : 'text-amber-50'
            }`}
          >
            {seat.name}
          </span>

          {isMe && (
            <span className="shrink-0 rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
              SEN
            </span>
          )}
        </div>

        {/* Bot/Human badge + Remaining Cards/Dice */}
        <div
          className={`flex flex-wrap items-center gap-1.5 ${
            isHorizontal ? 'justify-start' : 'justify-center'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
              seat.isHuman
                ? 'border-sky-400/35 bg-sky-500/15 text-sky-200'
                : 'border-zinc-500/35 bg-zinc-700/30 text-zinc-300'
            }`}
          >
            {seat.isHuman ? (
              <User className="h-2.5 w-2.5" aria-hidden="true" />
            ) : (
              <Bot className="h-2.5 w-2.5" aria-hidden="true" />
            )}
            <span>{seat.isHuman ? 'İnsan' : 'Bot'}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
              !seat.isAlive
                ? 'border-white/10 bg-black/30 text-stone-500'
                : 'border-amber-500/30 bg-black/45 text-amber-200'
            }`}
          >
            {itemLabel === 'Kart' ? (
              <Layers className="h-2.5 w-2.5 text-amber-400/85" aria-hidden="true" />
            ) : (
              <Dices className="h-2.5 w-2.5 text-amber-400/85" aria-hidden="true" />
            )}
            <span>
              {itemCount} {itemLabel}
            </span>
          </span>
        </div>

        {/* Revolver Survival Counter (shotsTaken/6 chamber dots) */}
        <div
          title={`Revolver: ${survivedShots}/6 boş atış`}
          aria-label={`Revolver hayatta kalma sayacı: ${survivedShots} / 6`}
          className={`flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/45 px-2 py-1 ${
            isHorizontal ? 'justify-start' : 'justify-center'
          }`}
        >
          <div className="flex items-center gap-1">
            {REVOLVER_CHAMBERS.map((chamberIdx) => {
              const isSurvivedEmptyShot = chamberIdx < survivedShots;
              const isFatalChamber = !seat.isAlive && chamberIdx === survivedShots;

              let dotClass =
                'border-zinc-600/80 bg-zinc-900 shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]';

              if (isSurvivedEmptyShot) {
                dotClass =
                  chamberIdx >= 3
                    ? 'border-amber-200/85 bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                    : 'border-emerald-200/85 bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]';
              } else if (isFatalChamber) {
                dotClass =
                  'border-red-300/85 bg-red-600 shadow-[0_0_7px_rgba(239,68,68,0.85)]';
              }

              return (
                <span
                  key={chamberIdx}
                  className={`inline-block rounded-full border transition-all duration-200 ${
                    compact ? 'h-2 w-2' : 'h-2.5 w-2.5'
                  } ${dotClass}`}
                />
              );
            })}
          </div>

          <span
            className={`font-mono text-[10px] font-bold tabular-nums ${
              !seat.isAlive
                ? 'text-red-400/90'
                : survivedShots >= 4
                  ? 'text-amber-300'
                  : survivedShots > 0
                    ? 'text-emerald-300'
                    : 'text-zinc-400'
            }`}
          >
            {survivedShots}/6
          </span>
        </div>
      </div>
    </div>
  );
};

export default CharacterSeat;
