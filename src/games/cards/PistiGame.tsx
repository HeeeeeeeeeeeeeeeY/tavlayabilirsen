import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Crown,
  RotateCcw,
  Sparkles,
  Trophy,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import { Card, createDeck, shuffleDeck } from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface CardGameComponentProps {
  mp: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi: () => void;
}

type PlayMode = 'ai' | 'wifi';
type TargetScore = 51 | 101;

interface RoundBreakdown {
  pistiCount: number;
  doublePistiCount: number;
  tenDiamonds: boolean;
  twoClubs: boolean;
  aces: number;
  jacks: number;
  cardCount: number;
  majorityBonus: boolean;
  total: number;
}

interface PistiState {
  round: number;
  deck: Card[];
  tablePile: Card[];
  hands: [Card[], Card[]];
  captured: [Card[], Card[]];
  pistiCounts: [number, number];
  doublePistiCounts: [number, number];
  scores: [number, number];
  turn: 0 | 1;
  starter: 0 | 1;
  lastCapturer: 0 | 1 | null;
  lastAction: string;
  lastCaptureBanner: { player: 0 | 1; text: string; key: number } | null;
  phase: 'playing' | 'roundEnd' | 'matchEnd';
  targetScore: TargetScore;
  roundBreakdowns: [RoundBreakdown, RoundBreakdown] | null;
  winner: 0 | 1 | null;
  seq: number;
}

const GAME_ID = 'pisti';

function buildInitialTableAndDeck(seed?: number): {
  tablePile: Card[];
  hands: [Card[], Card[]];
  deck: Card[];
} {
  const shuffled = shuffleDeck(createDeck(true), seed);
  // Ensure the 4th card (face-up) is NOT a Jack
  if (shuffled[3].rank === 'J') {
    const swapIdx = shuffled.findIndex((c, idx) => idx > 3 && c.rank !== 'J');
    if (swapIdx !== -1) {
      [shuffled[3], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[3]];
    }
  }

  const tablePile = shuffled.slice(0, 4).map((c, idx) => ({
    ...c,
    faceUp: idx === 3,
  }));
  const p0Hand = shuffled.slice(4, 8).map((c) => ({ ...c, faceUp: true }));
  const p1Hand = shuffled.slice(8, 12).map((c) => ({ ...c, faceUp: true }));
  const deck = shuffled.slice(12).map((c) => ({ ...c, faceUp: false }));

  return { tablePile, hands: [p0Hand, p1Hand], deck };
}

function createRoundState(
  round: number,
  scores: [number, number],
  starter: 0 | 1,
  targetScore: TargetScore,
  seq: number,
  seed?: number,
): PistiState {
  const { tablePile, hands, deck } = buildInitialTableAndDeck(seed);
  return {
    round,
    deck,
    tablePile,
    hands,
    captured: [[], []],
    pistiCounts: [0, 0],
    doublePistiCounts: [0, 0],
    scores,
    turn: starter,
    starter,
    lastCapturer: null,
    lastAction: `${round}. el başladı. Yerde 4 kart var.`,
    lastCaptureBanner: null,
    phase: 'playing',
    targetScore,
    roundBreakdowns: null,
    winner: null,
    seq,
  };
}

function computeRoundBreakdowns(
  captured: [Card[], Card[]],
  pistiCounts: [number, number],
  doublePistiCounts: [number, number],
): [RoundBreakdown, RoundBreakdown] {
  const c0 = captured[0].length;
  const c1 = captured[1].length;
  const maj0 = c0 > c1;
  const maj1 = c1 > c0;

  const calc = (idx: 0 | 1, majorityBonus: boolean): RoundBreakdown => {
    const cards = captured[idx];
    const tenDiamonds = cards.some((c) => c.rank === '10' && c.suit === 'diamonds');
    const twoClubs = cards.some((c) => c.rank === '2' && c.suit === 'clubs');
    const aces = cards.filter((c) => c.rank === 'A').length;
    const jacks = cards.filter((c) => c.rank === 'J').length;
    const pistiCount = pistiCounts[idx];
    const doublePistiCount = doublePistiCounts[idx];

    const total =
      pistiCount * 10 +
      doublePistiCount * 20 +
      (tenDiamonds ? 3 : 0) +
      (twoClubs ? 2 : 0) +
      aces +
      jacks +
      (majorityBonus ? 3 : 0);

    return {
      pistiCount,
      doublePistiCount,
      tenDiamonds,
      twoClubs,
      aces,
      jacks,
      cardCount: cards.length,
      majorityBonus,
      total,
    };
  };

  return [calc(0, maj0), calc(1, maj1)];
}

function applyPlayCard(
  state: PistiState,
  playerIndex: 0 | 1,
  cardId: string,
  playerLabels: [string, string],
): PistiState {
  if (state.phase !== 'playing' || state.turn !== playerIndex) {
    return state;
  }

  const hand = state.hands[playerIndex];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return state;

  const played: Card = { ...hand[cardIdx], faceUp: true };
  const nextHands: [Card[], Card[]] = [
    playerIndex === 0 ? hand.filter((c) => c.id !== cardId) : [...state.hands[0]],
    playerIndex === 1 ? hand.filter((c) => c.id !== cardId) : [...state.hands[1]],
  ];

  const topCard =
    state.tablePile.length > 0 ? state.tablePile[state.tablePile.length - 1] : null;
  const isCapture =
    topCard !== null && (played.rank === topCard.rank || played.rank === 'J');

  let nextTablePile = [...state.tablePile, played];
  const nextCaptured: [Card[], Card[]] = [[...state.captured[0]], [...state.captured[1]]];
  const nextPistiCounts: [number, number] = [...state.pistiCounts];
  const nextDoublePistiCounts: [number, number] = [...state.doublePistiCounts];
  let nextLastCapturer = state.lastCapturer;
  let nextBanner = state.lastCaptureBanner;
  let actionText = `${playerLabels[playerIndex]} ${played.rank} attı.`;

  if (isCapture && topCard) {
    const wasSingleCard = state.tablePile.length === 1;
    const isDoublePisti = wasSingleCard && topCard.rank === 'J' && played.rank === 'J';
    const isPisti = wasSingleCard && !isDoublePisti && topCard.rank === played.rank;

    nextCaptured[playerIndex] = [...nextCaptured[playerIndex], ...nextTablePile];
    nextTablePile = [];
    nextLastCapturer = playerIndex;

    if (isDoublePisti) {
      nextDoublePistiCounts[playerIndex] += 1;
      actionText = `${playerLabels[playerIndex]} ÇİFT PİŞTİ yaptı! (+20)`;
      nextBanner = {
        player: playerIndex,
        text: 'ÇİFT PİŞTİ! +20',
        key: state.seq + 1,
      };
    } else if (isPisti) {
      nextPistiCounts[playerIndex] += 1;
      actionText = `${playerLabels[playerIndex]} PİŞTİ yaptı! (+10)`;
      nextBanner = {
        player: playerIndex,
        text: 'PİŞTİ! +10',
        key: state.seq + 1,
      };
    } else {
      const takenCount = state.tablePile.length + 1;
      actionText = `${playerLabels[playerIndex]} yerdeki ${takenCount} kartı aldı.`;
      nextBanner = {
        player: playerIndex,
        text: `${takenCount} kart aldı`,
        key: state.seq + 1,
      };
    }
  }

  let nextDeck = state.deck;
  let nextPhase: PistiState['phase'] = 'playing';
  let nextScores: [number, number] = [...state.scores];
  let nextBreakdowns: [RoundBreakdown, RoundBreakdown] | null = null;
  let nextWinner: 0 | 1 | null = null;
  const nextTurn: 0 | 1 = playerIndex === 0 ? 1 : 0;

  // Check if both hands are empty
  if (nextHands[0].length === 0 && nextHands[1].length === 0) {
    if (nextDeck.length >= 8) {
      const deal0 = nextDeck.slice(0, 4).map((c) => ({ ...c, faceUp: true }));
      const deal1 = nextDeck.slice(4, 8).map((c) => ({ ...c, faceUp: true }));
      nextHands[0] = deal0;
      nextHands[1] = deal1;
      nextDeck = nextDeck.slice(8);
      actionText += ' Yeni 4’er kart dağıtıldı.';
    } else {
      // Round ends: remaining table cards go to lastCapturer
      if (nextTablePile.length > 0 && nextLastCapturer !== null) {
        nextCaptured[nextLastCapturer] = [
          ...nextCaptured[nextLastCapturer],
          ...nextTablePile,
        ];
        actionText += ` Kalan ${nextTablePile.length} kart ${playerLabels[nextLastCapturer]} tarafına gitti.`;
        nextTablePile = [];
      }
      const breakdowns = computeRoundBreakdowns(
        nextCaptured,
        nextPistiCounts,
        nextDoublePistiCounts,
      );
      nextScores = [
        state.scores[0] + breakdowns[0].total,
        state.scores[1] + breakdowns[1].total,
      ];
      nextBreakdowns = breakdowns;

      const reached0 = nextScores[0] >= state.targetScore;
      const reached1 = nextScores[1] >= state.targetScore;
      if ((reached0 || reached1) && nextScores[0] !== nextScores[1]) {
        nextPhase = 'matchEnd';
        nextWinner = nextScores[0] > nextScores[1] ? 0 : 1;
      } else {
        nextPhase = 'roundEnd';
      }
    }
  }

  return {
    ...state,
    deck: nextDeck,
    tablePile: nextTablePile,
    hands: nextHands,
    captured: nextCaptured,
    pistiCounts: nextPistiCounts,
    doublePistiCounts: nextDoublePistiCounts,
    scores: nextScores,
    turn: nextTurn,
    lastCapturer: nextLastCapturer,
    lastAction: actionText,
    lastCaptureBanner: nextBanner,
    phase: nextPhase,
    roundBreakdowns: nextBreakdowns,
    winner: nextWinner,
    seq: state.seq + 1,
  };
}

function pickAiCard(state: PistiState): Card {
  const hand = state.hands[1];
  const topCard =
    state.tablePile.length > 0 ? state.tablePile[state.tablePile.length - 1] : null;

  // 1. Direct rank match (great for Pişti or capturing pile)
  if (topCard) {
    const matching = hand.find((c) => c.rank === topCard.rank);
    if (matching) return matching;

    // 2. Check if Jack is worthwhile
    const jack = hand.find((c) => c.rank === 'J');
    if (jack) {
      const pileHasPoints = state.tablePile.some(
        (c) =>
          c.rank === 'A' ||
          c.rank === 'J' ||
          (c.rank === '10' && c.suit === 'diamonds') ||
          (c.rank === '2' && c.suit === 'clubs'),
      );
      if (state.tablePile.length >= 3 || pileHasPoints) {
        return jack;
      }
    }
  }

  // 3. Avoid discarding J, 10♦, 2♣, A if possible, prefer cards whose rank was already played
  const seenRanks = new Map<string, number>();
  for (const c of [...state.captured[0], ...state.captured[1], ...state.tablePile]) {
    seenRanks.set(c.rank, (seenRanks.get(c.rank) ?? 0) + 1);
  }

  const scored = hand.map((card) => {
    let keepScore = 0;
    if (card.rank === 'J') keepScore += 50;
    if (card.rank === '10' && card.suit === 'diamonds') keepScore += 25;
    if (card.rank === '2' && card.suit === 'clubs') keepScore += 20;
    if (card.rank === 'A') keepScore += 10;
    // Duplicate rank in hand protects against Pişti
    const dupCount = hand.filter((h) => h.rank === card.rank).length;
    if (dupCount > 1) keepScore -= 4;
    // Already seen cards are safer to discard
    keepScore -= (seenRanks.get(card.rank) ?? 0) * 6;
    return { card, keepScore };
  });

  scored.sort((a, b) => a.keepScore - b.keepScore);
  return scored[0].card;
}

export const PistiGame: React.FC<CardGameComponentProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const [mode, setMode] = useState<PlayMode>('ai');
  const [targetScore, setTargetScore] = useState<TargetScore>(101);
  const [gameState, setGameState] = useState<PistiState>(() =>
    createRoundState(1, [0, 0], 0, 101, 1),
  );

  const myIndex: 0 | 1 = mode === 'wifi' ? (mp.isHost ? 0 : 1) : 0;
  const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;

  const playerLabels = useMemo<[string, string]>(() => {
    if (mode === 'ai') return ['Sen', 'Yapay Zeka'];
    const myName = mp.myName || 'Sen';
    const peerName = mp.peerName || 'Rakip';
    return mp.isHost ? [myName, peerName] : [peerName, myName];
  }, [mode, mp.isHost, mp.myName, mp.peerName]);

  const labelsRef = useRef(playerLabels);
  labelsRef.current = playerLabels;

  const sendState = useCallback(
    (nextState: PistiState) => {
      mp.send({
        type: 'state',
        gameId: GAME_ID,
        payload: nextState,
      });
    },
    [mp],
  );

  const startNewMatch = useCallback(
    (nextTarget: TargetScore = targetScore, nextMode: PlayMode = mode) => {
      const fresh = createRoundState(1, [0, 0], 0, nextTarget, 1);
      setGameState(fresh);
      if (nextMode === 'wifi' && mp.status === 'connected' && mp.isHost) {
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    },
    [mode, mp, targetScore],
  );

  const startNextRound = useCallback(() => {
    const nextStarter: 0 | 1 = gameState.starter === 0 ? 1 : 0;
    const next = createRoundState(
      gameState.round + 1,
      gameState.scores,
      nextStarter,
      gameState.targetScore,
      gameState.seq + 1,
    );
    setGameState(next);
    if (mode === 'wifi' && mp.status === 'connected') {
      sendState(next);
    }
  }, [gameState.round, gameState.scores, gameState.seq, gameState.starter, gameState.targetScore, mode, mp.status, sendState]);

  // WiFi subscription
  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== GAME_ID) return;
      if (msg.type === 'state' && msg.payload) {
        const incoming = msg.payload as PistiState;
        setTargetScore(incoming.targetScore);
        setGameState(incoming);
      } else if (msg.type === 'move' && msg.payload) {
        const { playerIndex, cardId } = msg.payload as {
          playerIndex: 0 | 1;
          cardId: string;
        };
        setGameState((prev) => applyPlayCard(prev, playerIndex, cardId, labelsRef.current));
      } else if (msg.type === 'restart') {
        if (mp.isHost) {
          const fresh = createRoundState(1, [0, 0], 0, targetScore, 1);
          setGameState(fresh);
          mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
        }
      }
    });
    return unsub;
  }, [mode, mp, targetScore]);

  // Host auto-syncs initial state when entering wifi connected
  useEffect(() => {
    if (mode === 'wifi' && mp.status === 'connected' && mp.isHost) {
      const fresh = createRoundState(1, [0, 0], 0, targetScore, 1);
      setGameState(fresh);
      mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
    }
  }, [mode, mp.status, mp.isHost]); // eslint-disable-line react-hooks/exhaustive-deps

  // AI turn trigger
  useEffect(() => {
    if (mode !== 'ai') return;
    if (gameState.phase !== 'playing' || gameState.turn !== 1) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (prev.phase !== 'playing' || prev.turn !== 1 || prev.hands[1].length === 0) {
          return prev;
        }
        const choice = pickAiCard(prev);
        return applyPlayCard(prev, 1, choice.id, labelsRef.current);
      });
    }, 680);

    return () => window.clearTimeout(timer);
  }, [mode, gameState.phase, gameState.turn, gameState.seq]);

  const handlePlayCard = (cardId: string) => {
    if (gameState.phase !== 'playing') return;
    if (gameState.turn !== myIndex) return;
    if (mode === 'wifi' && mp.status !== 'connected') return;

    setGameState((prev) => applyPlayCard(prev, myIndex, cardId, playerLabels));
    if (mode === 'wifi') {
      mp.send({
        type: 'move',
        gameId: GAME_ID,
        payload: { playerIndex: myIndex, cardId },
      });
    }
  };

  const handleModeSwitch = (nextMode: PlayMode) => {
    setMode(nextMode);
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      onOpenWifi();
      return;
    }
    startNewMatch(targetScore, nextMode);
  };

  const handleTargetChange = (nextTarget: TargetScore) => {
    setTargetScore(nextTarget);
    startNewMatch(nextTarget, mode);
  };

  const myHand = gameState.hands[myIndex];
  const oppHand = gameState.hands[oppIndex];
  const isMyTurn = gameState.phase === 'playing' && gameState.turn === myIndex;
  const wifiWaiting = mode === 'wifi' && mp.status !== 'connected';

  const topTableCard =
    gameState.tablePile.length > 0
      ? gameState.tablePile[gameState.tablePile.length - 1]
      : null;

  const isInitialTableDeal =
    gameState.deck.length === 40 &&
    gameState.tablePile.length === 4 &&
    gameState.captured[0].length === 0 &&
    gameState.captured[1].length === 0;
  const lastMover: 0 | 1 = gameState.turn === 0 ? 1 : 0;
  const topTableAnimClass = isInitialTableDeal
    ? ''
    : lastMover === myIndex
      ? 'animate-card-from-bottom'
      : 'animate-card-from-top';

  return (
    <div className="min-h-dvh flex flex-col bg-slate-950 text-slate-100 safe-top safe-bottom">
      {/* Header */}
      <header className="px-3 py-2.5 sm:px-5 border-b border-emerald-900/50 bg-slate-950/90 backdrop-blur flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Geri</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-amber-300 flex items-center gap-1.5">
              <span>Pişti</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-900/70 text-emerald-200 border border-emerald-700/50">
                {gameState.round}. El
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => handleModeSwitch('ai')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'ai'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('wifi')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'wifi'
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi</span>
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            {([51, 101] as TargetScore[]).map((t) => (
              <button
                key={t}
                type="button"
                disabled={mode === 'wifi' && !mp.isHost}
                onClick={() => handleTargetChange(t)}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                  targetScore === t
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                } ${mode === 'wifi' && !mp.isHost ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (mode === 'wifi' && !mp.isHost) {
                mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
              } else {
                startNewMatch(targetScore, mode);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition cursor-pointer"
            title="Yeni Oyun"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Yeni</span>
          </button>
        </div>
      </header>

      {/* Score Strip */}
      <div className="px-3 py-2 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between gap-2 text-xs sm:text-sm">
        <div
          className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border ${
            gameState.turn === oppIndex && gameState.phase === 'playing'
              ? 'border-amber-400/70 bg-amber-500/10'
              : 'border-slate-800 bg-slate-900'
          }`}
        >
          <span className="font-semibold text-slate-200 truncate max-w-[100px]">
            {playerLabels[oppIndex]}
          </span>
          <span className="font-bold text-amber-300">{gameState.scores[oppIndex]}</span>
          <span className="text-[11px] text-slate-400">
            ({gameState.captured[oppIndex].length} kart)
          </span>
        </div>

        <div className="text-[11px] text-slate-400 text-center">
          Hedef: <strong className="text-amber-300">{gameState.targetScore}</strong>
          <span className="mx-1.5">•</span>
          Deste: <strong className="text-slate-200">{gameState.deck.length}</strong>
        </div>

        <div
          className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border ${
            isMyTurn
              ? 'border-emerald-400/80 bg-emerald-500/15'
              : 'border-slate-800 bg-slate-900'
          }`}
        >
          <span className="font-semibold text-emerald-300 truncate max-w-[100px]">
            {playerLabels[myIndex]}
          </span>
          <span className="font-bold text-amber-300">{gameState.scores[myIndex]}</span>
          <span className="text-[11px] text-slate-400">
            ({gameState.captured[myIndex].length} kart)
          </span>
        </div>
      </div>

      {/* Main Felt Table */}
      <main className="flex-1 felt-table relative flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
        {wifiWaiting && (
          <div className="mx-auto my-auto max-w-sm w-full bg-slate-900/95 border border-sky-500/40 rounded-2xl p-5 text-center shadow-2xl animate-pop">
            <Wifi className="w-9 h-9 text-sky-400 mx-auto mb-2" />
            <h2 className="font-bold text-base mb-1">WiFi Bağlantısı Gerekli</h2>
            <p className="text-xs text-slate-300 mb-4">
              2 kişilik WiFi Pişti oynamak için bir oda kurun veya mevcut odaya katılın.
            </p>
            <button
              type="button"
              onClick={onOpenWifi}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold text-sm transition cursor-pointer"
            >
              WiFi Odasını Aç
            </button>
          </div>
        )}

        {!wifiWaiting && (
          <>
            {/* Opponent Hand */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 text-xs text-emerald-100/80">
                <span>{playerLabels[oppIndex]}</span>
                {gameState.turn === oppIndex && gameState.phase === 'playing' && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[11px] animate-pulse">
                    Düşünüyor...
                  </span>
                )}
              </div>
              <div className="flex items-center justify-center -space-x-3 sm:-space-x-2">
                {oppHand.map((card) => (
                  <PlayingCard key={card.id} card={card} faceDown small />
                ))}
                {oppHand.length === 0 && (
                  <div className="h-16 flex items-center text-xs text-emerald-200/50">
                    El boş
                  </div>
                )}
              </div>
            </div>

            {/* Center Table Pile + Deck */}
            <div className="my-auto py-3 flex flex-col items-center gap-3">
              {gameState.lastCaptureBanner && (
                <div
                  key={gameState.lastCaptureBanner.key}
                  className="animate-capture-pop inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-bold text-xs shadow-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {playerLabels[gameState.lastCaptureBanner.player]}:{' '}
                    {gameState.lastCaptureBanner.text}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-center gap-5 sm:gap-10">
                {/* Stock Deck */}
                <div className="flex flex-col items-center gap-1">
                  {gameState.deck.length > 0 ? (
                    <div className="relative">
                      <PlayingCard faceDown small />
                      <span className="absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-bold text-amber-300">
                        {gameState.deck.length}
                      </span>
                    </div>
                  ) : (
                    <div className="w-11 h-16 sm:w-13 sm:h-19 rounded-lg border-2 border-dashed border-emerald-400/30 flex items-center justify-center text-[10px] text-emerald-200/60">
                      Bitti
                    </div>
                  )}
                  <span className="text-[10px] text-emerald-100/70">Deste</span>
                </div>

                {/* Center Table Pile */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative min-w-[76px] min-h-[104px] flex items-center justify-center">
                    {gameState.tablePile.length === 0 ? (
                      <div className="w-14 h-20 sm:w-18 sm:h-26 rounded-xl border-2 border-dashed border-emerald-300/35 bg-emerald-950/30 flex items-center justify-center text-xs text-emerald-200/60">
                        Masa Boş
                      </div>
                    ) : (
                      <div className="relative flex items-center justify-center">
                        {gameState.tablePile.slice(-4).map((card, i, arr) => {
                          const isTop = i === arr.length - 1;
                          return (
                            <div
                              key={card.id}
                              style={{
                                transform: `translate(${(i - (arr.length - 1)) * 4}px, ${
                                  (i - (arr.length - 1)) * 2
                                }px) rotate(${(i - (arr.length - 1)) * 3}deg)`,
                              }}
                              className={isTop ? 'relative z-10' : 'absolute inset-0'}
                            >
                              <PlayingCard
                                key={card.id}
                                card={card}
                                faceDown={!isTop && card.faceUp === false}
                                animate={isTop}
                                className={isTop ? topTableAnimClass : ''}
                              />
                            </div>
                          );
                        })}
                        <span className="absolute -top-2 -right-2 z-20 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold shadow">
                          {gameState.tablePile.length}
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-emerald-100/80 font-medium">
                    {topTableCard
                      ? `Üstteki: ${topTableCard.rank}`
                      : 'İlk kartı atabilirsiniz'}
                  </span>
                </div>
              </div>

              <div className="text-xs text-center text-emerald-100/90 bg-slate-950/45 px-3 py-1.5 rounded-full border border-white/10 max-w-md">
                {gameState.lastAction}
              </div>
            </div>

            {/* Player Hand */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`font-semibold px-3 py-1 rounded-full ${
                    isMyTurn
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                      : 'bg-slate-900/80 text-slate-300'
                  }`}
                >
                  {isMyTurn ? 'Sıra Sende — Bir Kart Seç' : 'Rakibin Hamlesi Bekleniyor'}
                </span>
              </div>

              <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-wrap">
                {myHand.map((card) => {
                  const canTake =
                    topTableCard !== null &&
                    (card.rank === topTableCard.rank || card.rank === 'J');
                  return (
                    <div key={card.id} className="relative">
                      <PlayingCard
                        card={card}
                        disabled={!isMyTurn}
                        onClick={() => handlePlayCard(card.id)}
                        className={
                          isMyTurn && canTake
                            ? 'ring-2 ring-amber-400 shadow-amber-400/25 shadow-lg'
                            : ''
                        }
                      />
                      {isMyTurn && canTake && (
                        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-extrabold whitespace-nowrap shadow">
                          {gameState.tablePile.length === 1 && card.rank === topTableCard?.rank
                            ? card.rank === 'J'
                              ? 'ÇİFT PİŞTİ'
                              : 'PİŞTİ'
                            : 'ALIR'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Round End / Match End Overlay */}
        {(gameState.phase === 'roundEnd' || gameState.phase === 'matchEnd') &&
          gameState.roundBreakdowns && (
            <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
              <div className="w-full max-w-md bg-slate-900 border border-emerald-700/60 rounded-2xl p-4 sm:p-5 shadow-2xl animate-pop">
                <div className="flex items-center justify-center gap-2 mb-3">
                  {gameState.phase === 'matchEnd' ? (
                    <Trophy className="w-6 h-6 text-amber-400" />
                  ) : (
                    <Crown className="w-6 h-6 text-emerald-400" />
                  )}
                  <h2 className="text-lg font-bold text-white">
                    {gameState.phase === 'matchEnd'
                      ? `${playerLabels[gameState.winner ?? 0]} Kazandı!`
                      : `${gameState.round}. El Bitti`}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs mb-4">
                  {([myIndex, oppIndex] as const).map((idx) => {
                    const b = gameState.roundBreakdowns![idx];
                    return (
                      <div
                        key={idx}
                        className="rounded-xl bg-slate-800/80 border border-slate-700 p-3 space-y-1"
                      >
                        <div className="font-bold text-sm text-amber-300 truncate">
                          {playerLabels[idx]}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Toplanan Kart:</span>
                          <span>
                            {b.cardCount} {b.majorityBonus ? '(+3)' : ''}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Pişti / Çift:</span>
                          <span>
                            {b.pistiCount} / {b.doublePistiCount}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">10♦ / 2♣:</span>
                          <span>
                            {b.tenDiamonds ? '+3' : '0'} / {b.twoClubs ? '+2' : '0'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">As / Vale:</span>
                          <span>
                            {b.aces} / {b.jacks}
                          </span>
                        </div>
                        <div className="pt-1 border-t border-slate-700 flex justify-between font-bold text-emerald-300">
                          <span>El Puanı:</span>
                          <span>+{b.total}</span>
                        </div>
                        <div className="flex justify-between font-bold text-white">
                          <span>Toplam:</span>
                          <span>
                            {gameState.scores[idx]} / {gameState.targetScore}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {gameState.phase === 'roundEnd' ? (
                  <button
                    type="button"
                    disabled={mode === 'wifi' && !mp.isHost}
                    onClick={startNextRound}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 font-bold text-sm transition cursor-pointer"
                  >
                    {mode === 'wifi' && !mp.isHost
                      ? 'Kurucunun yeni eli başlatması bekleniyor...'
                      : 'Sonraki Ele Geç'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'wifi' && !mp.isHost) {
                        mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
                      } else {
                        startNewMatch(targetScore, mode);
                      }
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition cursor-pointer"
                  >
                    Yeni Maç Başlat
                  </button>
                )}
              </div>
            </div>
          )}
      </main>
    </div>
  );
};

export default PistiGame;
