import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Crown,
  Gavel,
  RotateCcw,
  Spade,
  Trophy,
} from 'lucide-react';
import { MultiplayerController } from '../../types';
import {
  Card,
  Suit,
  SUITS,
  createDeck,
  isRedSuit,
  rankValue,
  shuffleDeck,
  suitSymbol,
} from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface CardGameComponentProps {
  mp: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi: () => void;
}

type BatakMode = 'ihale' | 'kozmaca';
type Phase = 'bidding' | 'chooseTrump' | 'playing' | 'trickPause' | 'roundEnd';

interface TrickPlay {
  player: number;
  card: Card;
}

interface BatakState {
  mode: BatakMode;
  round: number;
  starter: number;
  hands: [Card[], Card[], Card[], Card[]];
  phase: Phase;
  turn: number;
  bids: [number | 'pas' | null, number | 'pas' | null, number | 'pas' | null, number | 'pas' | null];
  passed: [boolean, boolean, boolean, boolean];
  highestBid: number;
  highestBidder: number | null;
  trump: Suit | null;
  trick: TrickPlay[];
  trickWinner: number | null;
  tricksWon: [number, number, number, number];
  trickNumber: number;
  totalScores: [number, number, number, number];
  lastDeltas: [number, number, number, number] | null;
  statusText: string;
}

const PLAYER_NAMES = ['Sen', 'Can', 'Ece', 'Mert'] as const;
const SUIT_ORDER: Record<Suit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};
const SUIT_NAMES: Record<Suit, string> = {
  spades: 'Maça',
  hearts: 'Kupa',
  diamonds: 'Karo',
  clubs: 'Sinek',
};

function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    if (SUIT_ORDER[a.suit] !== SUIT_ORDER[b.suit]) {
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    }
    return rankValue(b.rank, true) - rankValue(a.rank, true);
  });
}

function dealBatakHands(): [Card[], Card[], Card[], Card[]] {
  const deck = shuffleDeck(createDeck(true));
  return [
    sortHand(deck.slice(0, 13)),
    sortHand(deck.slice(13, 26)),
    sortHand(deck.slice(26, 39)),
    sortHand(deck.slice(39, 52)),
  ];
}

function createInitialState(
  mode: BatakMode,
  round = 1,
  starter = 0,
  totalScores: [number, number, number, number] = [0, 0, 0, 0],
  customText?: string,
): BatakState {
  const hands = dealBatakHands();
  const isKozMaca = mode === 'kozmaca';
  return {
    mode,
    round,
    starter,
    hands,
    phase: isKozMaca ? 'playing' : 'bidding',
    turn: starter,
    bids: [null, null, null, null],
    passed: [false, false, false, false],
    highestBid: 0,
    highestBidder: null,
    trump: isKozMaca ? 'spades' : null,
    trick: [],
    trickWinner: null,
    tricksWon: [0, 0, 0, 0],
    trickNumber: 1,
    totalScores,
    lastDeltas: null,
    statusText:
      customText ??
      (isKozMaca
        ? `Koz Maça — ${PLAYER_NAMES[starter]} ilk kartı atıyor.`
        : `İhale başladı — Sıra ${PLAYER_NAMES[starter]} oyuncusunda.`),
  };
}

function cardStrength(card: Card, leadSuit: Suit, trump: Suit): number {
  const val = rankValue(card.rank, true);
  if (card.suit === trump) return 200 + val;
  if (card.suit === leadSuit) return 100 + val;
  return val;
}

function determineTrickWinner(trick: TrickPlay[], trump: Suit): number {
  const leadSuit = trick[0].card.suit;
  let best = trick[0];
  let bestScore = cardStrength(best.card, leadSuit, trump);
  for (let i = 1; i < trick.length; i++) {
    const sc = cardStrength(trick[i].card, leadSuit, trump);
    if (sc > bestScore) {
      best = trick[i];
      bestScore = sc;
    }
  }
  return best.player;
}

function getLegalCards(hand: Card[], trick: TrickPlay[], trump: Suit): Card[] {
  if (trick.length === 0) return hand;

  const leadSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === leadSuit);
  const trumpsInTrick = trick.filter((t) => t.card.suit === trump);
  const highestTrumpInTrick =
    trumpsInTrick.length > 0
      ? Math.max(...trumpsInTrick.map((t) => rankValue(t.card.rank, true)))
      : 0;

  if (sameSuit.length > 0) {
    if (leadSuit === trump) {
      const higher = sameSuit.filter((c) => rankValue(c.rank, true) > highestTrumpInTrick);
      return higher.length > 0 ? higher : sameSuit;
    }
    if (trumpsInTrick.length > 0) {
      // Someone already trumped the non-trump lead; cannot beat with leadSuit, follow suit freely
      return sameSuit;
    }
    const highestLead = Math.max(
      ...trick.filter((t) => t.card.suit === leadSuit).map((t) => rankValue(t.card.rank, true)),
    );
    const higherLead = sameSuit.filter((c) => rankValue(c.rank, true) > highestLead);
    return higherLead.length > 0 ? higherLead : sameSuit;
  }

  // Void in leadSuit -> must play trump (and over-trump if possible)
  const trumpsInHand = hand.filter((c) => c.suit === trump);
  if (trumpsInHand.length > 0) {
    if (highestTrumpInTrick > 0) {
      const higherTrumps = trumpsInHand.filter(
        (c) => rankValue(c.rank, true) > highestTrumpInTrick,
      );
      return higherTrumps.length > 0 ? higherTrumps : trumpsInHand;
    }
    return trumpsInHand;
  }

  return hand;
}

function evaluateHandForSuit(hand: Card[], trump: Suit): number {
  let est = 0;
  for (const suit of SUITS) {
    const cards = hand.filter((c) => c.suit === suit);
    const vals = cards.map((c) => rankValue(c.rank, true));
    if (suit === trump) {
      if (vals.includes(14)) est += 1.0;
      if (vals.includes(13)) est += 0.9;
      if (vals.includes(12)) est += 0.65;
      if (cards.length >= 4) est += (cards.length - 3) * 0.7;
    } else {
      if (vals.includes(14)) est += 0.9;
      if (vals.includes(13) && cards.length >= 2) est += 0.6;
      if (cards.length === 0) est += 0.65;
      if (cards.length === 1 && !vals.includes(14)) est += 0.35;
    }
  }
  return est;
}

function chooseAiBestTrump(hand: Card[]): { suit: Suit; estimated: number } {
  let bestSuit: Suit = 'spades';
  let bestScore = -1;
  for (const s of SUITS) {
    const score = evaluateHandForSuit(hand, s);
    if (score > bestScore) {
      bestScore = score;
      bestSuit = s;
    }
  }
  return { suit: bestSuit, estimated: bestScore };
}

function decideAiBid(hand: Card[], currentHighest: number): number | 'pas' {
  const { estimated } = chooseAiBestTrump(hand);
  const maxWilling = Math.min(11, Math.floor(estimated + 0.35));
  const minRequired = Math.max(4, currentHighest + 1);
  if (maxWilling >= minRequired && minRequired <= 13) {
    return minRequired;
  }
  return 'pas';
}

function chooseAiCard(
  hand: Card[],
  trick: TrickPlay[],
  trump: Suit,
): Card {
  const legal = getLegalCards(hand, trick, trump);
  if (legal.length === 1) return legal[0];

  if (trick.length === 0) {
    // Lead Aces first, else lowest non-trump card
    const ace = legal.find((c) => c.rank === 'A' && c.suit !== trump);
    if (ace) return ace;
    const nonTrumps = legal.filter((c) => c.suit !== trump);
    const pool = nonTrumps.length > 0 ? nonTrumps : legal;
    return [...pool].sort((a, b) => rankValue(a.rank, true) - rankValue(b.rank, true))[0];
  }

  const leadSuit = trick[0].card.suit;
  const currentWinningStrength = Math.max(
    ...trick.map((t) => cardStrength(t.card, leadSuit, trump)),
  );
  const winningOptions = legal.filter(
    (c) => cardStrength(c, leadSuit, trump) > currentWinningStrength,
  );

  if (winningOptions.length > 0) {
    // Win as cheaply as possible
    return [...winningOptions].sort(
      (a, b) => cardStrength(a, leadSuit, trump) - cardStrength(b, leadSuit, trump),
    )[0];
  }

  // Cannot win: dump lowest-value legal card (avoid trumps if possible)
  const nonTrumps = legal.filter((c) => c.suit !== trump);
  const pool = nonTrumps.length > 0 ? nonTrumps : legal;
  return [...pool].sort((a, b) => rankValue(a.rank, true) - rankValue(b.rank, true))[0];
}

function nextActiveBidder(passed: [boolean, boolean, boolean, boolean], from: number): number {
  for (let step = 1; step <= 4; step++) {
    const idx = (from + step) % 4;
    if (!passed[idx]) return idx;
  }
  return from;
}

export const BatakGame: React.FC<CardGameComponentProps> = ({ onBackToHub }) => {
  const [mode, setMode] = useState<BatakMode>('ihale');
  const [state, setState] = useState<BatakState>(() => createInitialState('ihale', 1, 0));

  const applyBid = useCallback((player: number, choice: number | 'pas') => {
    setState((prev) => {
      if (prev.phase !== 'bidding' || prev.turn !== player) return prev;

      const nextBids = [...prev.bids] as BatakState['bids'];
      const nextPassed = [...prev.passed] as BatakState['passed'];
      let nextHighest = prev.highestBid;
      let nextBidder = prev.highestBidder;

      if (choice === 'pas') {
        nextBids[player] = 'pas';
        nextPassed[player] = true;
      } else {
        if (choice < 4 || choice > 13 || choice <= prev.highestBid) return prev;
        nextBids[player] = choice;
        nextHighest = choice;
        nextBidder = player;
      }

      const passCount = nextPassed.filter(Boolean).length;

      // Everyone passed -> redeal
      if (passCount === 4) {
        const nextStarter = (prev.starter + 1) % 4;
        return createInitialState(
          prev.mode,
          prev.round,
          nextStarter,
          prev.totalScores,
          'Herkes pas dedi, kartlar yeniden dağıtıldı!',
        );
      }

      // Bidding finished if max bid 13 reached OR 3 players passed and 1 bidder remains
      if (nextHighest === 13 || (passCount === 3 && nextBidder !== null)) {
        const winner = nextBidder!;
        if (winner === 0) {
          return {
            ...prev,
            bids: nextBids,
            passed: nextPassed,
            highestBid: nextHighest,
            highestBidder: winner,
            phase: 'chooseTrump',
            turn: 0,
            statusText: `İhaleyi ${nextHighest} ile kazandın! Koz rengini seç.`,
          };
        }
        const aiSuit = chooseAiBestTrump(prev.hands[winner]).suit;
        return {
          ...prev,
          bids: nextBids,
          passed: nextPassed,
          highestBid: nextHighest,
          highestBidder: winner,
          trump: aiSuit,
          phase: 'playing',
          turn: winner,
          statusText: `${PLAYER_NAMES[winner]} ${nextHighest} ile ihaleyi aldı. Koz: ${SUIT_NAMES[aiSuit]} ${suitSymbol(aiSuit)}.`,
        };
      }

      const nextTurn = nextActiveBidder(nextPassed, player);
      return {
        ...prev,
        bids: nextBids,
        passed: nextPassed,
        highestBid: nextHighest,
        highestBidder: nextBidder,
        turn: nextTurn,
        statusText:
          choice === 'pas'
            ? `${PLAYER_NAMES[player]} pas dedi. Sıra ${PLAYER_NAMES[nextTurn]}.`
            : `${PLAYER_NAMES[player]} ${choice} dedi. Sıra ${PLAYER_NAMES[nextTurn]}.`,
      };
    });
  }, []);

  const handleSelectTrump = useCallback((suit: Suit) => {
    setState((prev) => {
      if (prev.phase !== 'chooseTrump' || prev.highestBidder !== 0) return prev;
      return {
        ...prev,
        trump: suit,
        phase: 'playing',
        turn: 0,
        statusText: `Koz ${SUIT_NAMES[suit]} (${suitSymbol(suit)}) seçildi. İlk kartı sen at!`,
      };
    });
  }, []);

  const applyPlay = useCallback((player: number, cardId: string) => {
    setState((prev) => {
      if (prev.phase !== 'playing' || prev.turn !== player || !prev.trump) return prev;
      const hand = prev.hands[player];
      const card = hand.find((c) => c.id === cardId);
      if (!card) return prev;

      const legal = getLegalCards(hand, prev.trick, prev.trump);
      if (!legal.some((c) => c.id === cardId)) return prev;

      const nextHands = prev.hands.map((h, idx) =>
        idx === player ? h.filter((c) => c.id !== cardId) : h,
      ) as BatakState['hands'];

      const nextTrick: TrickPlay[] = [...prev.trick, { player, card }];

      if (nextTrick.length < 4) {
        const nextTurn = (player + 1) % 4;
        return {
          ...prev,
          hands: nextHands,
          trick: nextTrick,
          turn: nextTurn,
          statusText: `${PLAYER_NAMES[player]} ${card.rank}${suitSymbol(card.suit)} attı. Sıra ${PLAYER_NAMES[nextTurn]}.`,
        };
      }

      const winner = determineTrickWinner(nextTrick, prev.trump);
      return {
        ...prev,
        hands: nextHands,
        trick: nextTrick,
        trickWinner: winner,
        phase: 'trickPause',
        statusText: `Eli ${PLAYER_NAMES[winner]} aldı!`,
      };
    });
  }, []);

  // Resolve completed 4-card trick after pause
  useEffect(() => {
    if (state.phase !== 'trickPause' || state.trickWinner === null) return;
    const timer = window.setTimeout(() => {
      setState((prev) => {
        if (prev.phase !== 'trickPause' || prev.trickWinner === null) return prev;
        const winner = prev.trickWinner;
        const nextTricksWon = [...prev.tricksWon] as BatakState['tricksWon'];
        nextTricksWon[winner] += 1;

        if (prev.trickNumber >= 13) {
          const deltas: [number, number, number, number] = [0, 0, 0, 0];
          for (let i = 0; i < 4; i++) {
            if (prev.mode === 'ihale' && i === prev.highestBidder) {
              deltas[i] =
                nextTricksWon[i] >= prev.highestBid
                  ? nextTricksWon[i]
                  : -prev.highestBid;
            } else {
              deltas[i] = nextTricksWon[i];
            }
          }
          const nextTotals: [number, number, number, number] = [
            prev.totalScores[0] + deltas[0],
            prev.totalScores[1] + deltas[1],
            prev.totalScores[2] + deltas[2],
            prev.totalScores[3] + deltas[3],
          ];
          return {
            ...prev,
            trick: [],
            trickWinner: null,
            tricksWon: nextTricksWon,
            totalScores: nextTotals,
            lastDeltas: deltas,
            phase: 'roundEnd',
            statusText: `${prev.round}. El tamamlandı!`,
          };
        }

        return {
          ...prev,
          trick: [],
          trickWinner: null,
          tricksWon: nextTricksWon,
          trickNumber: prev.trickNumber + 1,
          phase: 'playing',
          turn: winner,
          statusText: `${prev.trickNumber + 1}. El — ${PLAYER_NAMES[winner]} başlıyor.`,
        };
      });
    }, 950);

    return () => window.clearTimeout(timer);
  }, [state.phase, state.trickWinner]);

  // AI bidding / playing turns
  useEffect(() => {
    if (state.phase === 'bidding' && state.turn !== 0) {
      const timer = window.setTimeout(() => {
        const bidChoice = decideAiBid(state.hands[state.turn], state.highestBid);
        applyBid(state.turn, bidChoice);
      }, 550);
      return () => window.clearTimeout(timer);
    }

    if (state.phase === 'playing' && state.turn !== 0 && state.trump) {
      const timer = window.setTimeout(() => {
        const card = chooseAiCard(state.hands[state.turn], state.trick, state.trump!);
        applyPlay(state.turn, card.id);
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [state.phase, state.turn, state.hands, state.highestBid, state.trick, state.trump, applyBid, applyPlay]);

  const legalCardIds = useMemo(() => {
    if (state.phase !== 'playing' || state.turn !== 0 || !state.trump) {
      return new Set<string>();
    }
    return new Set(getLegalCards(state.hands[0], state.trick, state.trump).map((c) => c.id));
  }, [state.phase, state.turn, state.trump, state.hands, state.trick]);

  const trickCardByPlayer = useMemo(() => {
    const map = new Map<number, Card>();
    for (const item of state.trick) {
      map.set(item.player, item.card);
    }
    return map;
  }, [state.trick]);

  const handleModeChange = (nextMode: BatakMode) => {
    setMode(nextMode);
    setState(createInitialState(nextMode, 1, 0, [0, 0, 0, 0]));
  };

  const handleNextRound = () => {
    setState((prev) =>
      createInitialState(
        prev.mode,
        prev.round + 1,
        (prev.starter + 1) % 4,
        prev.totalScores,
      ),
    );
  };

  const minNextBid = Math.max(4, state.highestBid + 1);

  return (
    <div className="min-h-dvh flex flex-col bg-slate-950 text-slate-100 safe-top safe-bottom">
      {/* Header */}
      <header className="px-3 py-2.5 sm:px-5 border-b border-emerald-900/50 bg-slate-950/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri</span>
          </button>
          <h1 className="text-base sm:text-lg font-bold text-amber-300 flex items-center gap-1.5">
            <span>Batak</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-900/70 text-emerald-200 border border-emerald-700/50">
              {state.round}. El
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => handleModeChange('ihale')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'ihale'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>İhaleli</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('kozmaca')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'kozmaca'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Spade className="w-3.5 h-3.5" />
              <span>Koz Maça</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setState(createInitialState(mode, 1, 0, [0, 0, 0, 0]))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sıfırla</span>
          </button>
        </div>
      </header>

      {/* Info Bar: Scores, Trump, Trick */}
      <div className="px-3 py-2 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {PLAYER_NAMES.map((name, idx) => (
            <div
              key={name}
              className={`px-2 py-1 rounded-md border flex items-center gap-1.5 ${
                state.turn === idx && state.phase !== 'roundEnd'
                  ? 'border-amber-400 bg-amber-500/15'
                  : 'border-slate-800 bg-slate-900'
              }`}
            >
              <span className={idx === 0 ? 'font-bold text-emerald-300' : 'text-slate-300'}>
                {name}
              </span>
              <span className="font-bold text-amber-300">{state.totalScores[idx]}</span>
              <span className="text-[10px] text-slate-400">
                ({state.tricksWon[idx]} el)
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {state.mode === 'ihale' && state.highestBidder !== null && (
            <span className="px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-amber-200">
              İhale: <strong>{PLAYER_NAMES[state.highestBidder]} ({state.highestBid})</strong>
            </span>
          )}
          <span className="px-2.5 py-1 rounded-md bg-slate-800 border border-slate-700 font-bold flex items-center gap-1">
            <span className="text-slate-400 font-normal">Koz:</span>
            {state.trump ? (
              <span className={isRedSuit(state.trump) ? 'text-rose-400' : 'text-white'}>
                {suitSymbol(state.trump)} {SUIT_NAMES[state.trump]}
              </span>
            ) : (
              <span className="text-slate-400">—</span>
            )}
          </span>
          <span className="px-2 py-1 rounded-md bg-emerald-950/80 border border-emerald-800/60 text-emerald-300">
            El: {Math.min(state.trickNumber, 13)}/13
          </span>
        </div>
      </div>

      {/* Felt Table */}
      <main className="flex-1 felt-table flex flex-col justify-between p-2.5 sm:p-4 overflow-hidden">
        {/* Top Opponent (Ece - 2) */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                state.turn === 2 && state.phase !== 'roundEnd'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900/75 text-slate-200'
              }`}
            >
              {PLAYER_NAMES[2]} • {state.hands[2].length} kart
            </span>
            {state.bids[2] !== null && state.phase === 'bidding' && (
              <span className="px-2 py-0.5 rounded-full bg-slate-900 text-amber-300 text-[11px]">
                {state.bids[2] === 'pas' ? 'Pas' : state.bids[2]}
              </span>
            )}
          </div>
        </div>

        {/* Middle Arena: Left (3), Center Trick (4 slots), Right (1) */}
        <div className="my-auto flex items-center justify-between gap-2 sm:gap-4 max-w-3xl w-full mx-auto py-2">
          {/* Left Player (Mert - 3) */}
          <div className="flex flex-col items-center gap-1 min-w-[54px] sm:min-w-[80px]">
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold text-center ${
                state.turn === 3 && state.phase !== 'roundEnd'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900/75 text-slate-200'
              }`}
            >
              {PLAYER_NAMES[3]}
            </span>
            <span className="text-[10px] text-emerald-100/70">{state.hands[3].length} kart</span>
            {state.bids[3] !== null && state.phase === 'bidding' && (
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px]">
                {state.bids[3] === 'pas' ? 'Pas' : state.bids[3]}
              </span>
            )}
          </div>

          {/* Center 4-Card Trick Diamond */}
          <div className="flex-1 flex flex-col items-center gap-2">
            <div className="grid grid-cols-3 grid-rows-3 gap-1.5 sm:gap-2 items-center justify-items-center bg-emerald-950/35 border border-emerald-400/20 rounded-2xl p-2.5 sm:p-4 shadow-inner">
              <div />
              {/* Top (2) */}
              <div className="flex items-center justify-center min-w-[46px] min-h-[66px]">
                {trickCardByPlayer.get(2) ? (
                  <PlayingCard
                    card={trickCardByPlayer.get(2)}
                    small
                    selected={state.trickWinner === 2}
                  />
                ) : (
                  <div className="w-11 h-16 rounded-lg border border-dashed border-emerald-400/25" />
                )}
              </div>
              <div />

              {/* Left (3) */}
              <div className="flex items-center justify-center min-w-[46px] min-h-[66px]">
                {trickCardByPlayer.get(3) ? (
                  <PlayingCard
                    card={trickCardByPlayer.get(3)}
                    small
                    selected={state.trickWinner === 3}
                  />
                ) : (
                  <div className="w-11 h-16 rounded-lg border border-dashed border-emerald-400/25" />
                )}
              </div>

              {/* Center Trump Badge */}
              <div className="flex flex-col items-center justify-center w-11 h-16 text-center">
                {state.trump ? (
                  <span
                    className={`text-2xl sm:text-3xl drop-shadow ${
                      isRedSuit(state.trump) ? 'text-rose-400' : 'text-slate-100'
                    }`}
                  >
                    {suitSymbol(state.trump)}
                  </span>
                ) : (
                  <Gavel className="w-5 h-5 text-amber-300/70" />
                )}
              </div>

              {/* Right (1) */}
              <div className="flex items-center justify-center min-w-[46px] min-h-[66px]">
                {trickCardByPlayer.get(1) ? (
                  <PlayingCard
                    card={trickCardByPlayer.get(1)}
                    small
                    selected={state.trickWinner === 1}
                  />
                ) : (
                  <div className="w-11 h-16 rounded-lg border border-dashed border-emerald-400/25" />
                )}
              </div>

              <div />
              {/* Bottom (0 - Sen) */}
              <div className="flex items-center justify-center min-w-[46px] min-h-[66px]">
                {trickCardByPlayer.get(0) ? (
                  <PlayingCard
                    card={trickCardByPlayer.get(0)}
                    small
                    selected={state.trickWinner === 0}
                  />
                ) : (
                  <div className="w-11 h-16 rounded-lg border border-dashed border-emerald-400/25" />
                )}
              </div>
              <div />
            </div>

            <div className="text-[11px] sm:text-xs text-center text-emerald-100 bg-slate-950/55 px-3 py-1 rounded-full border border-white/10">
              {state.statusText}
            </div>
          </div>

          {/* Right Player (Can - 1) */}
          <div className="flex flex-col items-center gap-1 min-w-[54px] sm:min-w-[80px]">
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold text-center ${
                state.turn === 1 && state.phase !== 'roundEnd'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900/75 text-slate-200'
              }`}
            >
              {PLAYER_NAMES[1]}
            </span>
            <span className="text-[10px] text-emerald-100/70">{state.hands[1].length} kart</span>
            {state.bids[1] !== null && state.phase === 'bidding' && (
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px]">
                {state.bids[1] === 'pas' ? 'Pas' : state.bids[1]}
              </span>
            )}
          </div>
        </div>

        {/* Bidding Controls or Trump Picker */}
        {state.phase === 'bidding' && state.turn === 0 && (
          <div className="mx-auto mb-2 max-w-md w-full bg-slate-900/95 border border-amber-400/50 rounded-2xl p-3 shadow-xl animate-pop">
            <div className="text-xs font-bold text-amber-300 mb-2 text-center">
              İhale Teklifin (Mevcut: {state.highestBid > 0 ? state.highestBid : 'Yok'})
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                onClick={() => applyBid(0, 'pas')}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Pas
              </button>
              {Array.from({ length: 13 - minNextBid + 1 }, (_, i) => minNextBid + i).map(
                (val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => applyBid(0, val)}
                    className="w-9 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    {val}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        {state.phase === 'chooseTrump' && (
          <div className="mx-auto mb-2 max-w-sm w-full bg-slate-900/95 border border-amber-400/60 rounded-2xl p-3.5 shadow-xl animate-pop text-center">
            <div className="text-xs font-bold text-amber-300 mb-2.5">
              İhaleyi Kazandın! Koz Rengini Seç:
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SUITS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSelectTrump(s)}
                  className="py-2 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 flex flex-col items-center justify-center shadow transition cursor-pointer"
                >
                  <span
                    className={`text-2xl leading-none ${
                      isRedSuit(s) ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {suitSymbol(s)}
                  </span>
                  <span className="text-[11px] font-bold text-slate-800 mt-0.5">
                    {SUIT_NAMES[s]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Player's 13-card Mobile-Friendly Hand */}
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 max-w-3xl">
            {state.hands[0].map((card) => {
              const isMyPlayTurn = state.phase === 'playing' && state.turn === 0;
              const isLegal = isMyPlayTurn && legalCardIds.has(card.id);
              return (
                <PlayingCard
                  key={card.id}
                  card={card}
                  small
                  disabled={!isLegal}
                  onClick={() => applyPlay(0, card.id)}
                  className={
                    isMyPlayTurn && !isLegal
                      ? 'opacity-40 scale-95'
                      : isLegal
                        ? 'ring-2 ring-emerald-400/80'
                        : ''
                  }
                />
              );
            })}
          </div>
        </div>
      </main>

      {/* Round End Modal */}
      {state.phase === 'roundEnd' && state.lastDeltas && (
        <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-slate-900 border border-emerald-700/60 rounded-2xl p-4 sm:p-5 shadow-2xl animate-pop">
            <div className="flex items-center justify-center gap-2 mb-3">
              <Trophy className="w-6 h-6 text-amber-400" />
              <h2 className="text-lg font-bold">{state.round}. El Puan Tablosu</h2>
            </div>

            <div className="space-y-2 mb-4 text-xs sm:text-sm">
              {PLAYER_NAMES.map((name, idx) => {
                const isBidder = state.mode === 'ihale' && idx === state.highestBidder;
                const delta = state.lastDeltas![idx];
                const busted = isBidder && delta < 0;
                return (
                  <div
                    key={name}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                      busted
                        ? 'bg-rose-950/50 border-rose-700/60'
                        : 'bg-slate-800/80 border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isBidder && <Crown className="w-4 h-4 text-amber-400" />}
                      <span className="font-bold">{name}</span>
                      <span className="text-xs text-slate-400">
                        ({state.tricksWon[idx]} el
                        {isBidder ? ` / İhale: ${state.highestBid}` : ''})
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-bold ${
                          delta < 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {busted ? `BATTI (${delta})` : `+${delta}`}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-950 font-bold text-amber-300">
                        {state.totalScores[idx]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleNextRound}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm transition cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Award className="w-4 h-4" />
                <span>Sonraki El</span>
              </button>
              <button
                type="button"
                onClick={() => setState(createInitialState(mode, 1, 0, [0, 0, 0, 0]))}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-sm transition cursor-pointer"
              >
                Sıfırla
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BatakGame;
