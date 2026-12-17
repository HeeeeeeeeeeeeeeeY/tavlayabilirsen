import React from 'react';
import { Dices, Flame, Sparkles, Spade } from 'lucide-react';
import type {
  LiarsBarSubMode,
  LiarsDeckState,
  LiarsDiceState,
  LiarsTableRank,
} from '../types';
import { BarCard } from './BarCard';
import { BarDiceCup } from './BarDiceCup';

export interface CenterTableProps {
  subMode: LiarsBarSubMode;
  deck: LiarsDeckState;
  dice: LiarsDiceState;
}

const TABLE_RANK_DISPLAY: Record<LiarsTableRank, { label: string; title: string }> = {
  K: { label: 'K - PAPAZ', title: 'Papaz' },
  Q: { label: 'Q - KIZ', title: 'Kız' },
  A: { label: 'A - AS', title: 'As' },
};

const DICE_UNICODE: Record<number, string> = {
  1: '★',
  2: '⚁',
  3: '⚂',
  4: '⚃',
  5: '⚄',
  6: '⚅',
};

function getThrowStyle(index: number, total: number): React.CSSProperties {
  const offset = index - (total - 1) / 2;
  const style: Record<string, string> = {
    animationDelay: `${index * 65}ms`,
    '--lb-throw-x': `${Math.round(offset * 18)}px`,
    '--lb-throw-y': '64px',
    '--lb-throw-rot': `${Math.round(offset * 14 - 12)}deg`,
    '--lb-land-rot': `${Math.round(offset * 7)}deg`,
  };
  return style as React.CSSProperties;
}

export const CenterTable: React.FC<CenterTableProps> = ({ subMode, deck, dice }) => {
  const statusText = subMode === 'deck' ? deck.statusText : dice.statusText;
  const roundNumber = subMode === 'deck' ? deck.round : dice.round;

  const isDeckReveal =
    subMode === 'deck' &&
    (deck.phase === 'revealing' || deck.phase === 'roulette') &&
    deck.reveal !== null;

  const isDiceReveal =
    subMode === 'dice' &&
    (dice.phase === 'revealing' || (dice.phase === 'roulette' && dice.reveal !== null));

  const tableRankInfo = TABLE_RANK_DISPLAY[deck.tableRank];

  const lastPlayerName = deck.lastPlay
    ? (deck.seats[deck.lastPlay.seatIndex]?.name ?? 'Oyuncu')
    : null;

  const lastPlayKey = deck.lastPlay
    ? `${deck.round}-${deck.lastPlay.seatIndex}-${deck.lastPlay.cards.map((c) => c.id).join('-')}`
    : 'empty';

  const thrownCount = deck.lastPlay
    ? Math.max(deck.lastPlay.cards.length, deck.lastPlay.claimedCount)
    : 0;

  const aliveDiceSeats = dice.seats.filter((seat) => seat.isAlive);
  const totalAliveDice = aliveDiceSeats.reduce(
    (sum, seat) => sum + (dice.diceHands[seat.seatIndex]?.length ?? 0),
    0,
  );

  const activeBid = dice.currentBid;
  const bidderName = activeBid ? (dice.seats[activeBid.seatIndex]?.name ?? 'Oyuncu') : null;
  const highlightFace = dice.reveal?.bid.face ?? activeBid?.face ?? null;

  return (
    <section
      aria-label="Orta Bar Masası"
      className="lb-bar-felt relative mx-auto flex w-full max-w-2xl flex-col items-center justify-between gap-3 overflow-hidden rounded-2xl border-2 border-amber-900/55 px-4 py-3.5 text-amber-50 sm:px-6 sm:py-4"
    >
      {/* Overhead Edison bulb warm radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 h-52 w-80 -translate-x-1/2 rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, rgba(217, 119, 6, 0.1) 48%, rgba(0, 0, 0, 0) 75%)',
        }}
      />

      {/* Brass table corner studs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 left-2.5 h-2 w-2 rounded-full bg-amber-400/45 ring-1 ring-amber-200/30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-amber-400/45 ring-1 ring-amber-200/30"
      />

      {subMode === 'deck' ? (
        <div className="relative z-10 flex w-full flex-col items-center gap-3.5">
          {/* MASA KARTI Vitrini */}
          <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-black/40 px-3.5 py-2.5 shadow-[inset_0_1px_12px_rgba(251,191,36,0.08)]">
            <div className="flex items-center gap-3">
              <div className="shrink-0 drop-shadow-[0_6px_14px_rgba(245,158,11,0.28)]">
                <BarCard
                  card={{ id: `table-showcase-${deck.tableRank}`, rank: deck.tableRank }}
                  small
                />
              </div>
              <div className="flex flex-col">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-[0.22em] text-amber-300/85 uppercase">
                  <Spade className="h-3 w-3 text-amber-400" />
                  MASA KARTI
                </span>
                <span className="font-serif text-lg font-black tracking-wide text-amber-100 sm:text-xl">
                  {tableRankInfo.label}
                </span>
                <span className="text-[11px] text-stone-400">
                  Joker (★) tüm masalarda geçerli
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-950/50 px-2.5 py-1 text-[11px] font-bold tracking-wider text-amber-200 uppercase">
              <Flame className="h-3 w-3 text-amber-400" />
              Tur {roundNumber}
            </div>
          </div>

          {/* Orta Alan: Revealing / Roulette vs Playing */}
          {isDeckReveal && deck.reveal ? (
            <div className="flex w-full flex-col items-center gap-3 py-1">
              {/* Büyük Damga */}
              <div
                className={`inline-flex items-center gap-2 rounded-lg border-2 px-4 py-1.5 font-serif text-base font-black tracking-[0.18em] uppercase shadow-lg sm:text-lg ${
                  deck.reveal.wasLie
                    ? '-rotate-2 border-red-500 bg-red-950/90 text-red-200 shadow-[0_0_24px_rgba(239,68,68,0.45)]'
                    : 'rotate-1 border-emerald-400 bg-emerald-950/90 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.4)]'
                }`}
              >
                {deck.reveal.wasLie ? 'YALAN YAKALANDI!' : 'TEMİZ ÇIKTI!'}
              </div>

              <p className="text-xs text-stone-300">
                <span className="font-semibold text-amber-200">
                  {deck.seats[deck.reveal.accuserSeat]?.name ?? 'Oyuncu'}
                </span>{' '}
                meydan okudu ·{' '}
                <span className="font-semibold text-stone-100">
                  {deck.seats[deck.reveal.accusedSeat]?.name ?? 'Oyuncu'}
                </span>{' '}
                kartlarını açtı
              </p>

              {/* Sırayla Açılan Kartlar */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
                {deck.reveal.playedCards.map((card, idx) => {
                  const isClean =
                    card.rank === deck.reveal?.tableRank || card.rank === 'JOKER';
                  return (
                    <div
                      key={card.id}
                      className="lb-card-expose"
                      style={{ animationDelay: `${idx * 150}ms` }}
                    >
                      <BarCard
                        card={card}
                        revealStatus={isClean ? 'clean' : 'lie'}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : deck.phase === 'playing' ? (
            <div className="flex min-h-[132px] w-full flex-col items-center justify-center gap-2.5 py-1">
              {deck.lastPlay ? (
                <>
                  <div
                    key={lastPlayKey}
                    className="flex items-center justify-center -space-x-4 py-1"
                  >
                    {Array.from({ length: thrownCount }).map((_, idx) => (
                      <div
                        key={idx}
                        className="lb-card-throw"
                        style={getThrowStyle(idx, thrownCount)}
                      >
                        <BarCard faceDown small />
                      </div>
                    ))}
                  </div>
                  <div className="rounded-full border border-amber-500/35 bg-black/60 px-3.5 py-1 text-xs font-semibold tracking-wide text-amber-100 shadow-sm sm:text-sm">
                    {lastPlayerName}: {deck.lastPlay.claimedCount} adet {deck.tableRank}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-amber-500/30 bg-black/25 px-6 py-5 text-center">
                  <span className="text-xs font-semibold tracking-wider text-amber-200/80 uppercase">
                    Masa Boş
                  </span>
                  <p className="font-serif text-sm font-bold text-amber-100 sm:text-base">
                    İlk kartları masaya sür!
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[110px] w-full items-center justify-center text-sm font-semibold text-amber-200/90">
              {deck.phase === 'gameover' ? 'El Tamamlandı' : 'Rulet Bekleniyor...'}
            </div>
          )}
        </div>
      ) : (
        /* Liar's Dice Modu */
        <div className="relative z-10 flex w-full flex-col items-center gap-3.5">
          {/* Üst Bilgi & Aktif Teklif Kartı */}
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-950/50 px-2.5 py-1 font-bold tracking-wider text-sky-200 uppercase">
              <Dices className="h-3.5 w-3.5 text-sky-300" />
              Tur {roundNumber}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-black/45 px-2.5 py-1 font-medium text-amber-200">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {totalAliveDice} Zar Masada · 1 ★ Joker
            </span>
          </div>

          {/* Aktif Teklif Büyük Gösterge Kartı */}
          <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-amber-400/35 bg-black/45 px-5 py-3 text-center shadow-[0_10px_28px_rgba(0,0,0,0.55),inset_0_1px_14px_rgba(251,191,36,0.09)]">
            <span className="text-[10px] font-bold tracking-[0.22em] text-amber-300/85 uppercase">
              AKTİF TEKLİF
            </span>
            {activeBid ? (
              <>
                <div className="mt-1 font-serif text-3xl font-black tracking-wide text-amber-100 drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)] sm:text-4xl">
                  {activeBid.count} × {DICE_UNICODE[activeBid.face] ?? activeBid.face}
                </div>
                <span className="mt-1 text-xs text-stone-300">
                  <strong className="text-amber-200">{bidderName}</strong> teklif etti ({activeBid.count} adet{' '}
                  {activeBid.face})
                </span>
              </>
            ) : (
              <div className="py-2">
                <p className="font-serif text-base font-bold text-amber-100">
                  Henüz teklif yapılmadı
                </p>
                <p className="mt-0.5 text-xs text-stone-400">
                  İlk teklifi vererek artırmayı başlat!
                </p>
              </div>
            )}
          </div>

          {/* Tüm Yaşayan Oyuncuların Açılan Zar Sonuçları */}
          {isDiceReveal && (
            <div className="flex w-full flex-col items-center gap-2.5">
              {dice.reveal && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span
                    className={`rounded-md border px-3 py-1 font-serif text-xs font-black tracking-[0.16em] uppercase ${
                      dice.reveal.wasLie
                        ? 'border-red-500 bg-red-950/90 text-red-200'
                        : 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                    }`}
                  >
                    {dice.reveal.wasLie ? 'YALAN YAKALANDI!' : 'TEMİZ ÇIKTI!'}
                  </span>
                  <span className="rounded-full border border-stone-600/60 bg-black/50 px-2.5 py-0.5 text-xs font-semibold text-stone-200">
                    Toplam Eşleşen: {dice.reveal.matchingTotal} / {dice.reveal.bid.count}
                  </span>
                </div>
              )}

              <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {aliveDiceSeats.map((seat) => (
                  <div
                    key={seat.seatIndex}
                    className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-500/20 bg-black/40 px-3 py-2"
                  >
                    <span className="text-xs font-bold tracking-wide text-amber-200">
                      {seat.name}
                    </span>
                    <BarDiceCup
                      dice={dice.diceHands[seat.seatIndex] ?? []}
                      revealed
                      currentBid={dice.currentBid}
                      highlightFace={highlightFace}
                      small
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kısa Durum Satırı */}
      <div className="relative z-10 w-full border-t border-amber-500/20 pt-2 text-center">
        <p className="truncate text-xs font-medium text-amber-100/90 sm:text-sm" title={statusText}>
          {statusText || 'Masada nefesler tutuldu...'}
        </p>
      </div>
    </section>
  );
};

export default CenterTable;
