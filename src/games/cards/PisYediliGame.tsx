import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bot,
  Layers,
  RotateCcw,
  Trophy,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import {
  Card,
  Suit,
  SUITS,
  createDeck,
  isRedSuit,
  shuffleDeck,
  suitSymbol,
} from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface CardGameComponentProps {
  mp: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi: () => void;
}

type PlayMode = 'ai' | 'wifi';

interface PisYediliState {
  stock: Card[];
  discard: Card[];
  hands: [Card[], Card[]];
  activeSuit: Suit;
  pendingDraw: number;
  drawnThisTurn: boolean;
  turn: 0 | 1;
  phase: 'playing' | 'chooseSuit' | 'finished';
  suitChooser: 0 | 1 | null;
  tekDeclared: [boolean, boolean];
  winner: 0 | 1 | null;
  lastAction: string;
  seq: number;
}

const GAME_ID = 'pisyedili';
const SPECIAL_RANKS = new Set(['7', '8', '10', 'J', 'A']);
const SUIT_NAMES: Record<Suit, string> = {
  spades: 'Maça',
  hearts: 'Kupa',
  diamonds: 'Karo',
  clubs: 'Sinek',
};

type PisAction =
  | { kind: 'play'; player: 0 | 1; cardId: string }
  | { kind: 'chooseSuit'; player: 0 | 1; suit: Suit }
  | { kind: 'draw'; player: 0 | 1 }
  | { kind: 'pass'; player: 0 | 1 }
  | { kind: 'tek'; player: 0 | 1 };

function createInitialState(seq = 1, seed?: number): PisYediliState {
  const deck = shuffleDeck(createDeck(true), seed);
  // Pick a non-special starting discard card
  const startIdx = deck.findIndex((c, idx) => idx >= 14 && !SPECIAL_RANKS.has(c.rank));
  if (startIdx > 14) {
    [deck[14], deck[startIdx]] = [deck[startIdx], deck[14]];
  }
  const h0 = deck.slice(0, 7).map((c) => ({ ...c, faceUp: true }));
  const h1 = deck.slice(7, 14).map((c) => ({ ...c, faceUp: true }));
  const firstDiscard = { ...deck[14], faceUp: true };
  const stock = deck.slice(15).map((c) => ({ ...c, faceUp: false }));

  return {
    stock,
    discard: [firstDiscard],
    hands: [h0, h1],
    activeSuit: firstDiscard.suit,
    pendingDraw: 0,
    drawnThisTurn: false,
    turn: 0,
    phase: 'playing',
    suitChooser: null,
    tekDeclared: [false, false],
    winner: null,
    lastAction: `Oyun başladı! Yer kartı: ${firstDiscard.rank}${suitSymbol(firstDiscard.suit)}`,
    seq,
  };
}

function isCardPlayable(card: Card, state: PisYediliState): boolean {
  const top = state.discard[state.discard.length - 1];
  if (state.pendingDraw > 0) {
    return card.rank === '7';
  }
  if (card.rank === 'J') return true;
  return card.suit === state.activeSuit || card.rank === top.rank;
}

function drawFromStock(
  stock: Card[],
  discard: Card[],
  count: number,
  seed: number,
): { drawn: Card[]; nextStock: Card[]; nextDiscard: Card[] } {
  let currentStock = [...stock];
  let currentDiscard = [...discard];
  const drawn: Card[] = [];

  for (let i = 0; i < count; i++) {
    if (currentStock.length === 0) {
      if (currentDiscard.length <= 1) break;
      const top = currentDiscard[currentDiscard.length - 1];
      const recycled = currentDiscard
        .slice(0, -1)
        .map((c) => ({ ...c, faceUp: false }));
      currentStock = shuffleDeck(recycled, seed + i);
      currentDiscard = [top];
    }
    const popped = currentStock.pop();
    if (popped) {
      drawn.push({ ...popped, faceUp: true });
    }
  }

  return { drawn, nextStock: currentStock, nextDiscard: currentDiscard };
}

function applyPisAction(
  state: PisYediliState,
  action: PisAction,
  labels: [string, string],
): PisYediliState {
  if (state.phase === 'finished') return state;

  if (action.kind === 'tek') {
    const nextTek: [boolean, boolean] = [...state.tekDeclared];
    nextTek[action.player] = true;
    return {
      ...state,
      tekDeclared: nextTek,
      lastAction: `${labels[action.player]} "TEK!" dedi!`,
      seq: state.seq + 1,
    };
  }

  if (action.kind === 'chooseSuit') {
    if (state.phase !== 'chooseSuit' || state.suitChooser !== action.player) {
      return state;
    }
    const nextTurn: 0 | 1 = action.player === 0 ? 1 : 0;
    return {
      ...state,
      activeSuit: action.suit,
      phase: 'playing',
      suitChooser: null,
      turn: nextTurn,
      drawnThisTurn: false,
      lastAction: `${labels[action.player]} rengi ${SUIT_NAMES[action.suit]} (${suitSymbol(action.suit)}) yaptı.`,
      seq: state.seq + 1,
    };
  }

  if (state.phase !== 'playing' || state.turn !== action.player) {
    return state;
  }

  const p = action.player;
  const opp: 0 | 1 = p === 0 ? 1 : 0;

  if (action.kind === 'draw') {
    const count = state.pendingDraw > 0 ? state.pendingDraw : 1;
    const { drawn, nextStock, nextDiscard } = drawFromStock(
      state.stock,
      state.discard,
      count,
      state.seq * 31 + 7,
    );
    const nextHand = [...state.hands[p], ...drawn];
    const nextHands: [Card[], Card[]] = [
      p === 0 ? nextHand : [...state.hands[0]],
      p === 1 ? nextHand : [...state.hands[1]],
    ];
    const nextTek: [boolean, boolean] = [...state.tekDeclared];
    if (nextHand.length > 1) nextTek[p] = false;

    if (state.pendingDraw > 0) {
      return {
        ...state,
        stock: nextStock,
        discard: nextDiscard,
        hands: nextHands,
        pendingDraw: 0,
        drawnThisTurn: false,
        turn: opp,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} ceza olarak +${drawn.length} kart çekti.`,
        seq: state.seq + 1,
      };
    }

    if (state.drawnThisTurn) return state;

    const tempState: PisYediliState = {
      ...state,
      stock: nextStock,
      discard: nextDiscard,
      hands: nextHands,
      drawnThisTurn: true,
    };
    const anyPlayable = nextHand.some((c) => isCardPlayable(c, tempState));

    if (!anyPlayable) {
      return {
        ...tempState,
        drawnThisTurn: false,
        turn: opp,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} 1 kart çekti, oynanabilir kart yok. Sıra ${labels[opp]}.`,
        seq: state.seq + 1,
      };
    }

    return {
      ...tempState,
      tekDeclared: nextTek,
      lastAction: `${labels[p]} 1 kart çekti.`,
      seq: state.seq + 1,
    };
  }

  if (action.kind === 'pass') {
    if (!state.drawnThisTurn || state.pendingDraw > 0) return state;
    return {
      ...state,
      drawnThisTurn: false,
      turn: opp,
      lastAction: `${labels[p]} pas geçti.`,
      seq: state.seq + 1,
    };
  }

  if (action.kind === 'play') {
    const hand = state.hands[p];
    const card = hand.find((c) => c.id === action.cardId);
    if (!card || !isCardPlayable(card, state)) return state;

    const nextHand = hand.filter((c) => c.id !== action.cardId);
    const nextHands: [Card[], Card[]] = [
      p === 0 ? nextHand : [...state.hands[0]],
      p === 1 ? nextHand : [...state.hands[1]],
    ];
    const nextDiscard = [...state.discard, { ...card, faceUp: true }];
    const nextTek: [boolean, boolean] = [...state.tekDeclared];
    if (nextHand.length > 2) nextTek[p] = false;

    // Immediate win check
    if (nextHand.length === 0) {
      return {
        ...state,
        hands: nextHands,
        discard: nextDiscard,
        activeSuit: card.suit,
        pendingDraw: 0,
        drawnThisTurn: false,
        phase: 'finished',
        winner: p,
        lastAction: `${labels[p]} son kartını attı ve oyunu kazandı!`,
        seq: state.seq + 1,
      };
    }

    // Special effects
    if (card.rank === '7') {
      const nextPenalty = state.pendingDraw + 2;
      return {
        ...state,
        hands: nextHands,
        discard: nextDiscard,
        activeSuit: card.suit,
        pendingDraw: nextPenalty,
        drawnThisTurn: false,
        turn: opp,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} 7 attı! ${labels[opp]} için +${nextPenalty} kart cezası.`,
        seq: state.seq + 1,
      };
    }

    if (card.rank === '8' || card.rank === 'J') {
      return {
        ...state,
        hands: nextHands,
        discard: nextDiscard,
        activeSuit: card.suit,
        drawnThisTurn: false,
        phase: 'chooseSuit',
        suitChooser: p,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} ${card.rank} attı — yeni renk seçiliyor...`,
        seq: state.seq + 1,
      };
    }

    if (card.rank === 'A') {
      return {
        ...state,
        hands: nextHands,
        discard: nextDiscard,
        activeSuit: card.suit,
        drawnThisTurn: false,
        turn: p,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} As attı! Rakip atlandı, sıra tekrar ${labels[p]}.`,
        seq: state.seq + 1,
      };
    }

    if (card.rank === '10') {
      return {
        ...state,
        hands: nextHands,
        discard: nextDiscard,
        activeSuit: card.suit,
        drawnThisTurn: false,
        turn: p,
        tekDeclared: nextTek,
        lastAction: `${labels[p]} 10 attı! Yön değişti — sıra tekrar ${labels[p]}.`,
        seq: state.seq + 1,
      };
    }

    return {
      ...state,
      hands: nextHands,
      discard: nextDiscard,
      activeSuit: card.suit,
      drawnThisTurn: false,
      turn: opp,
      tekDeclared: nextTek,
      lastAction: `${labels[p]} ${card.rank}${suitSymbol(card.suit)} attı.`,
      seq: state.seq + 1,
    };
  }

  return state;
}

function pickAiBestSuit(hand: Card[]): Suit {
  const counts: Record<Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };
  for (const c of hand) {
    counts[c.suit] += 1;
  }
  return [...SUITS].sort((a, b) => counts[b] - counts[a])[0];
}

function pickAiCard(state: PisYediliState): Card | null {
  const playable = state.hands[1].filter((c) => isCardPlayable(c, state));
  if (playable.length === 0) return null;

  // Prefer special action cards first if AI can chain or punish, save Jack for last
  const priority = (c: Card): number => {
    if (c.rank === '7') return 6;
    if (c.rank === 'A' || c.rank === '10') return 5;
    if (c.rank === '8') return 4;
    if (c.rank === 'J') return 1;
    return 3;
  };
  return [...playable].sort((a, b) => priority(b) - priority(a))[0];
}

export const PisYediliGame: React.FC<CardGameComponentProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const [mode, setMode] = useState<PlayMode>('ai');
  const [state, setState] = useState<PisYediliState>(() => createInitialState(1));

  const myIndex: 0 | 1 = mode === 'wifi' ? (mp.isHost ? 0 : 1) : 0;
  const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;

  const labels = useMemo<[string, string]>(() => {
    if (mode === 'ai') return ['Sen', 'Yapay Zeka'];
    const me = mp.myName || 'Sen';
    const peer = mp.peerName || 'Rakip';
    return mp.isHost ? [me, peer] : [peer, me];
  }, [mode, mp.isHost, mp.myName, mp.peerName]);

  const labelsRef = useRef(labels);
  labelsRef.current = labels;

  const dispatchAction = useCallback(
    (action: PisAction) => {
      setState((prev) => applyPisAction(prev, action, labelsRef.current));
      if (mode === 'wifi' && mp.status === 'connected') {
        mp.send({ type: 'move', gameId: GAME_ID, payload: action });
      }
    },
    [mode, mp],
  );

  const startNewGame = useCallback(
    (nextMode: PlayMode = mode) => {
      const fresh = createInitialState(1);
      setState(fresh);
      if (nextMode === 'wifi' && mp.status === 'connected' && mp.isHost) {
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    },
    [mode, mp],
  );

  // WiFi sync
  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== GAME_ID) return;
      if (msg.type === 'state' && msg.payload) {
        setState(msg.payload as PisYediliState);
      } else if (msg.type === 'move' && msg.payload) {
        const action = msg.payload as PisAction;
        setState((prev) => applyPisAction(prev, action, labelsRef.current));
      } else if (msg.type === 'restart' && mp.isHost) {
        const fresh = createInitialState(1);
        setState(fresh);
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    });
    return unsub;
  }, [mode, mp]);

  useEffect(() => {
    if (mode === 'wifi' && mp.status === 'connected' && mp.isHost) {
      const fresh = createInitialState(1);
      setState(fresh);
      mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
    }
  }, [mode, mp.status, mp.isHost]); // eslint-disable-line react-hooks/exhaustive-deps

  // AI turn automation
  useEffect(() => {
    if (mode !== 'ai') return;
    if (state.phase === 'finished') return;

    if (state.phase === 'chooseSuit' && state.suitChooser === 1) {
      const timer = window.setTimeout(() => {
        const best = pickAiBestSuit(state.hands[1]);
        setState((prev) =>
          applyPisAction(prev, { kind: 'chooseSuit', player: 1, suit: best }, labelsRef.current),
        );
      }, 550);
      return () => window.clearTimeout(timer);
    }

    if (state.phase === 'playing' && state.turn === 1) {
      const timer = window.setTimeout(() => {
        setState((prev) => {
          if (prev.phase !== 'playing' || prev.turn !== 1) return prev;
          if (prev.hands[1].length === 2 && !prev.tekDeclared[1]) {
            // AI declares Tek when playing down to 1
            const choice = pickAiCard(prev);
            if (choice) {
              const afterTek = applyPisAction(
                prev,
                { kind: 'tek', player: 1 },
                labelsRef.current,
              );
              return applyPisAction(
                afterTek,
                { kind: 'play', player: 1, cardId: choice.id },
                labelsRef.current,
              );
            }
          }
          const choice = pickAiCard(prev);
          if (choice) {
            return applyPisAction(
              prev,
              { kind: 'play', player: 1, cardId: choice.id },
              labelsRef.current,
            );
          }
          if (prev.drawnThisTurn) {
            return applyPisAction(prev, { kind: 'pass', player: 1 }, labelsRef.current);
          }
          return applyPisAction(prev, { kind: 'draw', player: 1 }, labelsRef.current);
        });
      }, 720);
      return () => window.clearTimeout(timer);
    }
  }, [mode, state.phase, state.turn, state.suitChooser, state.seq, state.hands, state.tekDeclared]);

  const handleModeSwitch = (nextMode: PlayMode) => {
    setMode(nextMode);
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      onOpenWifi();
      return;
    }
    startNewGame(nextMode);
  };

  const myHand = state.hands[myIndex];
  const oppHand = state.hands[oppIndex];
  const topCard = state.discard[state.discard.length - 1];
  const discardThrowerRef = useRef<{ cardId: string; animClass: string }>({
    cardId: topCard?.id ?? '',
    animClass: 'animate-card-deal',
  });

  const currentTopId = topCard?.id ?? '';
  if (discardThrowerRef.current.cardId !== currentTopId) {
    let animClass = 'animate-card-deal';
    if (!(state.seq === 1 && state.discard.length === 1) && topCard) {
      let thrower: 0 | 1;
      if (state.phase === 'finished' && state.winner !== null) {
        thrower = state.winner;
      } else if (state.phase === 'chooseSuit' && state.suitChooser !== null) {
        thrower = state.suitChooser;
      } else if (topCard.rank === 'A' || topCard.rank === '10') {
        thrower = state.turn;
      } else {
        thrower = state.turn === 0 ? 1 : 0;
      }
      animClass = thrower === myIndex ? 'animate-card-from-bottom' : 'animate-card-from-top';
    }
    discardThrowerRef.current = { cardId: currentTopId, animClass };
  }
  const topDiscardAnimClass = discardThrowerRef.current.animClass;
  const isMyTurn = state.phase === 'playing' && state.turn === myIndex;
  const isMySuitChoice = state.phase === 'chooseSuit' && state.suitChooser === myIndex;
  const wifiWaiting = mode === 'wifi' && mp.status !== 'connected';

  const canPlayAny = isMyTurn && myHand.some((c) => isCardPlayable(c, state));
  const showTekButton =
    state.phase !== 'finished' &&
    myHand.length <= 2 &&
    myHand.length >= 1 &&
    !state.tekDeclared[myIndex];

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
          <h1 className="text-base sm:text-lg font-bold text-amber-300">Pis Yedili</h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => handleModeSwitch('ai')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'ai'
                  ? 'bg-emerald-600 text-white'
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
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (mode === 'wifi' && !mp.isHost) {
                mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
              } else {
                startNewGame(mode);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Yeni</span>
          </button>
        </div>
      </header>

      {/* Compact Rules & Status Bar */}
      <div className="px-3 py-1.5 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="text-slate-300 flex flex-wrap gap-x-2.5 gap-y-0.5">
          <span>
            <strong className="text-amber-300">7:</strong> +2 Kart
          </span>
          <span>
            <strong className="text-amber-300">8 / J:</strong> Renk Seç
          </span>
          <span>
            <strong className="text-amber-300">A / 10:</strong> Tekrar Oyna
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 flex items-center gap-1">
            <span className="text-slate-400">Aktif Renk:</span>
            <span
              className={`font-bold ${
                isRedSuit(state.activeSuit) ? 'text-rose-400' : 'text-white'
              }`}
            >
              {suitSymbol(state.activeSuit)} {SUIT_NAMES[state.activeSuit]}
            </span>
          </span>
        </div>
      </div>

      {/* Felt Table */}
      <main className="flex-1 felt-table flex flex-col justify-between p-3 sm:p-5 overflow-hidden">
        {wifiWaiting ? (
          <div className="mx-auto my-auto max-w-sm w-full bg-slate-900/95 border border-sky-500/40 rounded-2xl p-5 text-center shadow-2xl animate-pop">
            <Wifi className="w-9 h-9 text-sky-400 mx-auto mb-2" />
            <h2 className="font-bold text-base mb-1">WiFi Bağlantısı Gerekli</h2>
            <p className="text-xs text-slate-300 mb-4">
              Arkadaşınla Pis Yedili oynamak için bir WiFi odasına bağlan.
            </p>
            <button
              type="button"
              onClick={onOpenWifi}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-semibold text-sm transition cursor-pointer"
            >
              WiFi Odasını Aç
            </button>
          </div>
        ) : (
          <>
            {/* Opponent Hand */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-emerald-100">
                  {labels[oppIndex]} ({oppHand.length} kart)
                </span>
                {oppHand.length === 1 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-extrabold text-[10px] animate-bounce">
                    TEK!
                  </span>
                )}
              </div>
              <div className="flex items-center justify-center -space-x-4 sm:-space-x-3 max-w-full overflow-hidden py-1">
                {oppHand.map((c) => (
                  <PlayingCard key={c.id} card={c} faceDown small />
                ))}
              </div>
            </div>

            {/* Center Stock & Discard */}
            <div className="my-auto py-2 flex flex-col items-center gap-3">
              {state.pendingDraw > 0 && (
                <div className="px-3 py-1 rounded-full bg-rose-600 text-white font-bold text-xs shadow-lg flex items-center gap-1.5 animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>+ {state.pendingDraw} Kart Cezası Aktif! (7 at veya çek)</span>
                </div>
              )}

              <div className="flex items-center justify-center gap-6 sm:gap-10">
                {/* Draw Pile */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative">
                    <PlayingCard
                      faceDown
                      disabled={!isMyTurn || state.drawnThisTurn}
                      onClick={() => dispatchAction({ kind: 'draw', player: myIndex })}
                      className={
                        isMyTurn && !state.drawnThisTurn && !canPlayAny
                          ? 'ring-2 ring-amber-400'
                          : ''
                      }
                    />
                    <span className="pointer-events-none absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-bold text-amber-300">
                      {state.stock.length}
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-100/80 font-medium">
                    {state.pendingDraw > 0 ? `+${state.pendingDraw} Çek` : 'Kart Çek'}
                  </span>
                </div>

                {/* Discard Pile */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="relative">
                    <PlayingCard
                      key={topCard.id}
                      card={topCard}
                      className={topDiscardAnimClass}
                    />
                    <span
                      className={`absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-white border border-slate-300 shadow flex items-center justify-center text-base font-bold ${
                        isRedSuit(state.activeSuit) ? 'text-rose-600' : 'text-slate-900'
                      }`}
                      title="Aktif Renk"
                    >
                      {suitSymbol(state.activeSuit)}
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-100/80 font-medium">
                    Yer Kartı
                  </span>
                </div>
              </div>

              <div className="text-xs text-center text-emerald-100 bg-slate-950/50 px-3 py-1.5 rounded-full border border-white/10 max-w-md">
                {state.lastAction}
              </div>

              {/* Action buttons: Draw / Pass / Tek! */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {isMyTurn && state.pendingDraw > 0 && (
                  <button
                    type="button"
                    onClick={() => dispatchAction({ kind: 'draw', player: myIndex })}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow cursor-pointer inline-flex items-center gap-1"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>+{state.pendingDraw} Kart Çek</span>
                  </button>
                )}

                {isMyTurn && state.pendingDraw === 0 && !state.drawnThisTurn && (
                  <button
                    type="button"
                    onClick={() => dispatchAction({ kind: 'draw', player: myIndex })}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow cursor-pointer inline-flex items-center gap-1"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Desteden Çek</span>
                  </button>
                )}

                {isMyTurn && state.drawnThisTurn && (
                  <button
                    type="button"
                    onClick={() => dispatchAction({ kind: 'pass', player: myIndex })}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-600 cursor-pointer"
                  >
                    Pas Geç
                  </button>
                )}

                {showTekButton && (
                  <button
                    type="button"
                    onClick={() => dispatchAction({ kind: 'tek', player: myIndex })}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-lg animate-bounce cursor-pointer inline-flex items-center gap-1"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>TEK!</span>
                  </button>
                )}

                {myHand.length === 1 && state.tekDeclared[myIndex] && (
                  <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">
                    TEK! Bildirildi
                  </span>
                )}
              </div>
            </div>

            {/* Player Hand */}
            <div className="flex flex-col items-center gap-2">
              {myHand.length === 1 && (
                <div className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/40 px-3 py-0.5 rounded-full">
                  Son kartın kaldı!
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-2xl">
                {myHand.map((card) => {
                  const playable = isMyTurn && isCardPlayable(card, state);
                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      small={myHand.length > 8}
                      disabled={!playable}
                      onClick={() =>
                        dispatchAction({ kind: 'play', player: myIndex, cardId: card.id })
                      }
                      className={
                        isMyTurn && playable
                          ? 'ring-2 ring-emerald-400 shadow-emerald-500/20 shadow-lg'
                          : isMyTurn
                            ? 'opacity-45'
                            : ''
                      }
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Suit Picker Modal (for 8 or J) */}
        {isMySuitChoice && (
          <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-xs bg-slate-900 border border-amber-400/60 rounded-2xl p-4 text-center shadow-2xl animate-pop">
              <h2 className="font-bold text-sm text-amber-300 mb-3">
                Yeni Rengi Seç
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {SUITS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      dispatchAction({ kind: 'chooseSuit', player: myIndex, suit: s })
                    }
                    className="py-3 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 flex flex-col items-center justify-center shadow transition cursor-pointer"
                  >
                    <span
                      className={`text-3xl leading-none ${
                        isRedSuit(s) ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {suitSymbol(s)}
                    </span>
                    <span className="text-xs font-bold text-slate-800 mt-1">
                      {SUIT_NAMES[s]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Winner Modal */}
        {state.phase === 'finished' && state.winner !== null && (
          <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-sm bg-slate-900 border border-amber-400/60 rounded-2xl p-5 text-center shadow-2xl animate-pop">
              <Trophy className="w-10 h-10 text-amber-400 mx-auto mb-2" />
              <h2 className="text-lg font-bold mb-1">
                {labels[state.winner]} Kazandı!
              </h2>
              <p className="text-xs text-slate-300 mb-4">{state.lastAction}</p>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'wifi' && !mp.isHost) {
                    mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
                  } else {
                    startNewGame(mode);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm transition cursor-pointer"
              >
                Tekrar Oyna
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PisYediliGame;
