import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Layers,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import {
  Card,
  SUITS,
  Suit,
  createDeck,
  isRedSuit,
  rankValue,
  shuffleDeck,
  suitSymbol,
} from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface SolitaireGameProps {
  mp?: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi?: () => void;
}

type SolitaireNetPayload =
  | {
      kind: 'start';
      seed: number;
      drawCount: 1 | 3;
    }
  | {
      kind: 'progress';
      foundationCount: number;
      score: number;
      moves: number;
      finishTime: number | null;
    };

interface PeerRaceState {
  foundationCount: number;
  score: number;
  moves: number;
  finishTime: number | null;
}

type Selection =
  | { source: 'waste' }
  | { source: 'foundation'; suit: Suit }
  | { source: 'tableau'; colIdx: number; cardIdx: number };

interface GameSnapshot {
  stock: Card[];
  waste: Card[];
  foundations: Record<Suit, Card[]>;
  tableau: Card[][];
  moves: number;
  score: number;
}

function cloneFoundations(f: Record<Suit, Card[]>): Record<Suit, Card[]> {
  return {
    spades: f.spades.map((c) => ({ ...c })),
    hearts: f.hearts.map((c) => ({ ...c })),
    diamonds: f.diamonds.map((c) => ({ ...c })),
    clubs: f.clubs.map((c) => ({ ...c })),
  };
}

function cloneTableau(t: Card[][]): Card[][] {
  return t.map((col) => col.map((c) => ({ ...c })));
}

function dealNewGame(seed?: number): GameSnapshot {
  const deck = shuffleDeck(createDeck(), seed);
  const tableau: Card[][] = [[], [], [], [], [], [], []];
  let idx = 0;

  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[idx++], faceUp: row === col };
      tableau[col].push(card);
    }
  }

  const stock = deck.slice(idx).map((c) => ({ ...c, faceUp: false }));
  return {
    stock,
    waste: [],
    foundations: {
      spades: [],
      hearts: [],
      diamonds: [],
      clubs: [],
    },
    tableau,
    moves: 0,
    score: 0,
  };
}

function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  if (pile.length === 0) {
    return rankValue(card.rank) === 1;
  }
  const top = pile[pile.length - 1];
  return card.suit === top.suit && rankValue(card.rank) === rankValue(top.rank) + 1;
}

function canPlaceOnTableau(movingHead: Card, targetCol: Card[]): boolean {
  if (targetCol.length === 0) {
    return rankValue(movingHead.rank) === 13;
  }
  const targetTop = targetCol[targetCol.length - 1];
  if (targetTop.faceUp === false) return false;
  return (
    isRedSuit(movingHead.suit) !== isRedSuit(targetTop.suit) &&
    rankValue(movingHead.rank) === rankValue(targetTop.rank) - 1
  );
}

function formatTime(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SolitaireGame: React.FC<SolitaireGameProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const [game, setGame] = useState<GameSnapshot>(() => dealNewGame());
  const [history, setHistory] = useState<GameSnapshot[]>([]);
  const [drawCount, setDrawCount] = useState<1 | 3>(1);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [isAutoCompleting, setIsAutoCompleting] = useState(false);
  const [hintText, setHintText] = useState<string>('Kart seç ve hedefe dokun • Tekrar dokun/çift tıkla: Temele gönder');
  const [activeSeed, setActiveSeed] = useState<number | null>(null);
  const [peerProgress, setPeerProgress] = useState<PeerRaceState | null>(null);
  const autoRecycleGuardRef = useRef(0);
  const activeSeedRef = useRef<number | null>(null);
  const drawCountRef = useRef<1 | 3>(drawCount);
  const lastProgressSentRef = useRef<string>('');
  const wasConnectedHostRef = useRef<boolean>(false);
  const latestProgressRef = useRef<PeerRaceState>({
    foundationCount: 0,
    score: 0,
    moves: 0,
    finishTime: null,
  });

  const isConnected = mp?.status === 'connected';
  const isHost = Boolean(mp?.isHost);
  drawCountRef.current = drawCount;

  const foundationCount = useMemo(
    () =>
      SUITS.reduce((sum, suit) => sum + game.foundations[suit].length, 0),
    [game.foundations]
  );

  const isWon = foundationCount === 52;

  const allTableauFaceUp = useMemo(
    () => game.tableau.every((col) => col.every((c) => c.faceUp !== false)),
    [game.tableau]
  );

  const canAutoComplete = useMemo(() => {
    if (isWon || !allTableauFaceUp) return false;
    if (game.stock.length === 0 && game.waste.length <= 1) return true;
    return drawCount === 1;
  }, [isWon, allTableauFaceUp, game.stock.length, game.waste.length, drawCount]);

  useEffect(() => {
    if (isWon) return;
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWon]);

  const pushSnapshot = useCallback((snap: GameSnapshot) => {
    setHistory((prev) => [
      ...prev.slice(-49),
      {
        stock: snap.stock.map((c) => ({ ...c })),
        waste: snap.waste.map((c) => ({ ...c })),
        foundations: cloneFoundations(snap.foundations),
        tableau: cloneTableau(snap.tableau),
        moves: snap.moves,
        score: snap.score,
      },
    ]);
  }, []);

  const applySeededGame = useCallback(
    (seed: number, nextDrawCount?: 1 | 3, message?: string) => {
      setIsAutoCompleting(false);
      autoRecycleGuardRef.current = 0;
      setGame(dealNewGame(seed));
      setHistory([]);
      setSelection(null);
      setSeconds(0);
      if (nextDrawCount) {
        setDrawCount(nextDrawCount);
        drawCountRef.current = nextDrawCount;
      }
      activeSeedRef.current = seed;
      setActiveSeed(seed);
      setPeerProgress(null);
      lastProgressSentRef.current = '';
      setHintText(message ?? 'Aynı deste yarış oyunu başladı! İyi şanslar!');
    },
    []
  );

  const startHostSeededRace = useCallback(
    (message?: string) => {
      if (!mp || mp.status !== 'connected' || !mp.isHost) return;
      let seed = Math.floor(Math.random() * 1e9);
      if (seed === activeSeedRef.current) {
        seed = (seed + 1) % 1_000_000_000;
      }
      const nextDraw = drawCountRef.current;
      applySeededGame(seed, nextDraw, message);
      mp.send({
        type: 'state',
        gameId: 'solitaire',
        payload: {
          kind: 'start',
          seed,
          drawCount: nextDraw,
        } satisfies SolitaireNetPayload,
      });
    },
    [mp, applySeededGame]
  );

  const handleNewGame = useCallback(() => {
    if (isConnected && mp) {
      if (mp.isHost) {
        startHostSeededRace('Yeni yarış destesi dağıtıldı. İyi şanslar!');
      } else {
        mp.send({ type: 'restart', gameId: 'solitaire', payload: null });
        setHintText('Host oyuncudan yeni deste başlatması istendi...');
      }
      return;
    }

    setIsAutoCompleting(false);
    autoRecycleGuardRef.current = 0;
    setGame(dealNewGame());
    setHistory([]);
    setSelection(null);
    setSeconds(0);
    activeSeedRef.current = null;
    setActiveSeed(null);
    setHintText('Yeni oyun dağıtıldı. İyi şanslar!');
  }, [isConnected, mp, startHostSeededRace]);

  latestProgressRef.current = {
    foundationCount,
    score: game.score,
    moves: game.moves,
    finishTime: isWon ? seconds : null,
  };

  // Host initializes a shared deterministic seed upon connecting
  useEffect(() => {
    if (!mp || !isConnected) {
      wasConnectedHostRef.current = false;
      setPeerProgress(null);
      lastProgressSentRef.current = '';
      return;
    }

    if (isHost && !wasConnectedHostRef.current) {
      wasConnectedHostRef.current = true;
      startHostSeededRace('WiFi yarışı başladı! Aynı deste dağıtıldı.');
    }
  }, [mp, isConnected, isHost, startHostSeededRace]);

  // Send progress on every move / score / foundation change / completion
  useEffect(() => {
    if (!mp || !isConnected) return;

    const progressPayload: SolitaireNetPayload = {
      kind: 'progress',
      foundationCount,
      score: game.score,
      moves: game.moves,
      finishTime: isWon ? seconds : null,
    };

    const serialized = JSON.stringify(progressPayload);
    if (serialized === lastProgressSentRef.current) return;
    lastProgressSentRef.current = serialized;

    mp.send({
      type: 'state',
      gameId: 'solitaire',
      payload: progressPayload,
    });
  }, [mp, isConnected, foundationCount, game.score, game.moves, isWon, seconds]);

  // Subscribe to opponent seed start, sync requests, restart requests, and progress
  useEffect(() => {
    if (!mp || !isConnected) return;

    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== 'solitaire') return;

      if (
        msg.type === 'meta' &&
        msg.payload &&
        (msg.payload as { kind?: string }).kind === 'sync-request'
      ) {
        if (mp.isHost && activeSeedRef.current !== null) {
          mp.send({
            type: 'state',
            gameId: 'solitaire',
            payload: {
              kind: 'start',
              seed: activeSeedRef.current,
              drawCount: drawCountRef.current,
            } satisfies SolitaireNetPayload,
          });
        }
        mp.send({
          type: 'state',
          gameId: 'solitaire',
          payload: {
            kind: 'progress',
            ...latestProgressRef.current,
          } satisfies SolitaireNetPayload,
        });
        return;
      }

      if (msg.type === 'restart' && mp.isHost) {
        startHostSeededRace('Rakip yeni yarış istedi, deste yenilendi!');
        return;
      }

      if (msg.type === 'state' && msg.payload) {
        const data = msg.payload as Partial<SolitaireNetPayload>;
        if (data.kind === 'start' && typeof data.seed === 'number') {
          const nextDraw: 1 | 3 = data.drawCount === 3 ? 3 : 1;
          if (
            activeSeedRef.current !== data.seed ||
            drawCountRef.current !== nextDraw
          ) {
            applySeededGame(
              data.seed,
              nextDraw,
              'Host ile aynı deste açıldı. Yarış başladı!'
            );
          }
          return;
        }

        if (data.kind === 'progress' && typeof data.foundationCount === 'number') {
          setPeerProgress({
            foundationCount: Math.max(0, Math.min(52, data.foundationCount)),
            score: typeof data.score === 'number' ? data.score : 0,
            moves: typeof data.moves === 'number' ? data.moves : 0,
            finishTime:
              typeof data.finishTime === 'number' ? data.finishTime : null,
          });
        }
      }
    });

    if (!mp.isHost) {
      mp.send({
        type: 'meta',
        gameId: 'solitaire',
        payload: { kind: 'sync-request' },
      });
    }

    return unsub;
  }, [mp, isConnected, applySeededGame, startHostSeededRace]);

  const handleUndo = useCallback(() => {
    if (isAutoCompleting || history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setGame(last);
    setSelection(null);
    setHintText('Son hamle geri alındı.');
  }, [history, isAutoCompleting]);

  const handleStockClick = useCallback(() => {
    if (isWon || isAutoCompleting) return;
    setSelection(null);

    if (game.stock.length > 0) {
      pushSnapshot(game);
      const count = Math.min(drawCount, game.stock.length);
      const nextStock = game.stock.slice(0, game.stock.length - count);
      const drawn = game.stock
        .slice(game.stock.length - count)
        .reverse()
        .map((c) => ({ ...c, faceUp: true }));

      setGame((prev) => ({
        ...prev,
        stock: nextStock,
        waste: [...prev.waste, ...drawn],
        moves: prev.moves + 1,
      }));
      return;
    }

    if (game.waste.length > 0) {
      pushSnapshot(game);
      const recycled = [...game.waste].reverse().map((c) => ({ ...c, faceUp: false }));
      setGame((prev) => ({
        ...prev,
        stock: recycled,
        waste: [],
        moves: prev.moves + 1,
        score: drawCount === 1 ? Math.max(0, prev.score - 20) : prev.score,
      }));
      setHintText('Atık destesi stoka geri çevrildi.');
    }
  }, [isWon, isAutoCompleting, game, drawCount, pushSnapshot]);

  const getMovingCards = useCallback(
    (sel: Selection, snap: GameSnapshot): Card[] => {
      if (sel.source === 'waste') {
        return snap.waste.length > 0 ? [snap.waste[snap.waste.length - 1]] : [];
      }
      if (sel.source === 'foundation') {
        const pile = snap.foundations[sel.suit];
        return pile.length > 0 ? [pile[pile.length - 1]] : [];
      }
      const col = snap.tableau[sel.colIdx];
      if (!col || sel.cardIdx < 0 || sel.cardIdx >= col.length) return [];
      return col.slice(sel.cardIdx);
    },
    []
  );

  const tryMoveToFoundation = useCallback(
    (sel: Selection, targetSuit?: Suit): boolean => {
      const cards = getMovingCards(sel, game);
      if (cards.length !== 1) return false;
      const card = cards[0];
      const destSuit = targetSuit ?? card.suit;
      if (card.suit !== destSuit) return false;
      if (!canPlaceOnFoundation(card, game.foundations[destSuit])) return false;

      pushSnapshot(game);
      const nextWaste = [...game.waste];
      const nextFoundations = cloneFoundations(game.foundations);
      const nextTableau = cloneTableau(game.tableau);
      let bonus = 10;

      if (sel.source === 'waste') {
        nextWaste.pop();
      } else if (sel.source === 'foundation') {
        return false;
      } else {
        const col = nextTableau[sel.colIdx];
        col.pop();
        if (col.length > 0 && col[col.length - 1].faceUp === false) {
          col[col.length - 1] = { ...col[col.length - 1], faceUp: true };
          bonus += 5;
        }
      }

      nextFoundations[destSuit].push({ ...card, faceUp: true });

      setGame((prev) => ({
        ...prev,
        waste: nextWaste,
        foundations: nextFoundations,
        tableau: nextTableau,
        moves: prev.moves + 1,
        score: prev.score + bonus,
      }));
      setSelection(null);
      setHintText(`${card.rank}${suitSymbol(card.suit)} temele yerleştirildi.`);
      return true;
    },
    [game, getMovingCards, pushSnapshot]
  );

  const tryMoveToTableau = useCallback(
    (sel: Selection, targetColIdx: number): boolean => {
      if (sel.source === 'tableau' && sel.colIdx === targetColIdx) return false;
      const moving = getMovingCards(sel, game);
      if (moving.length === 0) return false;
      if (!canPlaceOnTableau(moving[0], game.tableau[targetColIdx])) return false;

      pushSnapshot(game);
      const nextWaste = [...game.waste];
      const nextFoundations = cloneFoundations(game.foundations);
      const nextTableau = cloneTableau(game.tableau);
      let deltaScore = 0;

      if (sel.source === 'waste') {
        nextWaste.pop();
        deltaScore = 5;
      } else if (sel.source === 'foundation') {
        nextFoundations[sel.suit].pop();
        deltaScore = -15;
      } else {
        const srcCol = nextTableau[sel.colIdx];
        srcCol.splice(sel.cardIdx);
        if (srcCol.length > 0 && srcCol[srcCol.length - 1].faceUp === false) {
          srcCol[srcCol.length - 1] = { ...srcCol[srcCol.length - 1], faceUp: true };
          deltaScore = 5;
        }
      }

      nextTableau[targetColIdx].push(...moving.map((c) => ({ ...c, faceUp: true })));

      setGame((prev) => ({
        ...prev,
        waste: nextWaste,
        foundations: nextFoundations,
        tableau: nextTableau,
        moves: prev.moves + 1,
        score: Math.max(0, prev.score + deltaScore),
      }));
      setSelection(null);
      return true;
    },
    [game, getMovingCards, pushSnapshot]
  );

  const handleWasteClick = useCallback(() => {
    if (isWon || isAutoCompleting || game.waste.length === 0) return;
    if (selection?.source === 'waste') {
      if (!tryMoveToFoundation(selection)) {
        setSelection(null);
      }
      return;
    }
    setSelection({ source: 'waste' });
  }, [isWon, isAutoCompleting, game.waste.length, selection, tryMoveToFoundation]);

  const handleFoundationClick = useCallback(
    (suit: Suit) => {
      if (isWon || isAutoCompleting) return;
      if (selection) {
        if (selection.source === 'foundation' && selection.suit === suit) {
          setSelection(null);
          return;
        }
        if (tryMoveToFoundation(selection, suit)) {
          return;
        }
      }
      if (game.foundations[suit].length > 0) {
        setSelection({ source: 'foundation', suit });
      } else {
        setSelection(null);
      }
    },
    [isWon, isAutoCompleting, selection, tryMoveToFoundation, game.foundations]
  );

  const handleTableauEmptyClick = useCallback(
    (colIdx: number) => {
      if (isWon || isAutoCompleting || !selection) return;
      if (!tryMoveToTableau(selection, colIdx)) {
        setHintText('Boş sütuna yalnızca Papaz (K) yerleştirilebilir.');
        setSelection(null);
      }
    },
    [isWon, isAutoCompleting, selection, tryMoveToTableau]
  );

  const handleTableauCardClick = useCallback(
    (colIdx: number, cardIdx: number) => {
      if (isWon || isAutoCompleting) return;
      const col = game.tableau[colIdx];
      const card = col[cardIdx];
      if (!card || card.faceUp === false) return;

      if (selection) {
        // Clicking the exact same card again -> try auto-foundation if it's top card
        if (
          selection.source === 'tableau' &&
          selection.colIdx === colIdx &&
          selection.cardIdx === cardIdx
        ) {
          if (cardIdx === col.length - 1) {
            if (!tryMoveToFoundation(selection)) {
              setSelection(null);
            }
          } else {
            setSelection(null);
          }
          return;
        }

        // Try placing selected stack onto this column
        if (tryMoveToTableau(selection, colIdx)) {
          return;
        }
      }

      setSelection({ source: 'tableau', colIdx, cardIdx });
    },
    [isWon, isAutoCompleting, game.tableau, selection, tryMoveToFoundation, tryMoveToTableau]
  );

  // Auto-complete step loop
  useEffect(() => {
    if (!isAutoCompleting || isWon) {
      if (isWon && isAutoCompleting) {
        setIsAutoCompleting(false);
      }
      return;
    }

    const timer = window.setTimeout(() => {
      // Find lowest rank movable card to foundation
      let bestMove: { sel: Selection; rank: number } | null = null;

      if (game.waste.length > 0) {
        const wTop = game.waste[game.waste.length - 1];
        if (canPlaceOnFoundation(wTop, game.foundations[wTop.suit])) {
          bestMove = { sel: { source: 'waste' }, rank: rankValue(wTop.rank) };
        }
      }

      for (let colIdx = 0; colIdx < 7; colIdx++) {
        const col = game.tableau[colIdx];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        if (top.faceUp !== false && canPlaceOnFoundation(top, game.foundations[top.suit])) {
          const rv = rankValue(top.rank);
          if (!bestMove || rv < bestMove.rank) {
            bestMove = {
              sel: { source: 'tableau', colIdx, cardIdx: col.length - 1 },
              rank: rv,
            };
          }
        }
      }

      if (bestMove) {
        autoRecycleGuardRef.current = 0;
        tryMoveToFoundation(bestMove.sel);
        return;
      }

      if (drawCount === 1 && (game.stock.length > 0 || game.waste.length > 0)) {
        if (game.stock.length === 0) {
          autoRecycleGuardRef.current += 1;
          if (autoRecycleGuardRef.current > 2) {
            setIsAutoCompleting(false);
            setHintText('Otomatik tamamlama durduruldu.');
            return;
          }
        }
        handleStockClick();
        return;
      }

      setIsAutoCompleting(false);
    }, 75);

    return () => window.clearTimeout(timer);
  }, [
    isAutoCompleting,
    isWon,
    game,
    drawCount,
    tryMoveToFoundation,
    handleStockClick,
  ]);

  const visibleWaste = useMemo(() => {
    const count = drawCount === 3 ? 3 : 1;
    return game.waste.slice(-count);
  }, [game.waste, drawCount]);

  return (
    <div className="min-h-dvh felt-table text-white flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="w-full max-w-5xl mx-auto px-3 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/30 hover:bg-black/45 border border-white/15 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kartlar</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-300" />
              Klondike Solitaire
            </h1>
          </div>
        </div>

        {/* Stats & Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {!isConnected && onOpenWifi && (
            <button
              type="button"
              onClick={onOpenWifi}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold transition cursor-pointer"
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi / Online Yarış</span>
            </button>
          )}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-black/30 border border-white/10 text-xs sm:text-sm">
            <span>
              Skor: <strong className="text-amber-300">{game.score}</strong>
            </span>
            <span className="text-white/30">|</span>
            <span>
              Hamle: <strong>{game.moves}</strong>
            </span>
            <span className="text-white/30">|</span>
            <span className="tabular-nums">{formatTime(seconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setDrawCount((d) => (d === 1 ? 3 : 1))}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-400/30 text-xs font-semibold text-emerald-200 transition cursor-pointer"
            title="Stoktan çekilecek kart sayısını değiştir"
          >
            {drawCount} Kart Çek
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0 || isAutoCompleting}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/30 hover:bg-black/45 disabled:opacity-40 disabled:cursor-not-allowed border border-white/15 text-xs font-medium transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Geri Al</span>
          </button>

          <button
            type="button"
            onClick={handleNewGame}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Yeni</span>
          </button>
        </div>
      </header>

      {/* Main Board */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-2 sm:px-4 pb-6 flex flex-col gap-3">
        {/* Opponent Race Progress Bar */}
        {isConnected && mp && (
          <section className="rounded-xl bg-black/35 border border-sky-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="font-bold text-sky-200 truncate">
                Rakip Yarışı ({mp.peerName || 'Rakip'})
              </span>
              {activeSeed !== null && (
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-white/70 font-mono">
                  #{activeSeed}
                </span>
              )}
            </div>

            <div className="flex-1 min-w-[160px] max-w-xs flex items-center gap-2">
              <div className="flex-1 h-2 rounded-full bg-black/50 border border-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      ((peerProgress?.foundationCount ?? 0) / 52) * 100
                    )}%`,
                  }}
                />
              </div>
              <span className="font-bold text-amber-300 tabular-nums shrink-0">
                {peerProgress?.foundationCount ?? 0}/52
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-slate-200">
                Skor:{' '}
                <strong className="text-amber-300 tabular-nums">
                  {peerProgress?.score ?? 0}
                </strong>
              </span>
              {peerProgress?.finishTime !== null &&
                peerProgress?.finishTime !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-bold text-[11px] tabular-nums">
                    Bitiş: {formatTime(peerProgress.finishTime)}
                  </span>
                )}
            </div>
          </section>
        )}

        {/* Info / Auto-complete bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/20 border border-white/10 text-[11px] sm:text-xs text-emerald-100/85">
          <span>{hintText}</span>
          {canAutoComplete && (
            <button
              type="button"
              onClick={() => setIsAutoCompleting(true)}
              disabled={isAutoCompleting}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-bold text-xs shadow-md hover:brightness-105 disabled:opacity-60 transition cursor-pointer animate-pulse"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAutoCompleting ? 'Tamamlanıyor...' : 'Otomatik Tamamla'}</span>
            </button>
          )}
        </div>

        {/* Top Row: Stock + Waste (left 3 cols) & 4 Foundations (right 4 cols) */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2.5 items-start">
          {/* Stock */}
          <div className="flex flex-col items-center">
            {game.stock.length > 0 ? (
              <div className="relative w-full">
                <PlayingCard
                  faceDown
                  small
                  onClick={handleStockClick}
                  className="!w-full !h-16 sm:!h-24 md:!h-28"
                />
                <span className="absolute bottom-1 right-1 px-1 rounded bg-black/65 text-[10px] font-bold text-amber-200 pointer-events-none">
                  {game.stock.length}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStockClick}
                disabled={game.waste.length === 0}
                className="w-full h-16 sm:h-24 md:h-28 rounded-lg sm:rounded-xl border-2 border-dashed border-white/25 bg-black/20 hover:bg-black/30 disabled:opacity-40 flex flex-col items-center justify-center gap-1 text-white/70 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[9px] sm:text-[11px] font-semibold">Çevir</span>
              </button>
            )}
          </div>

          {/* Waste (spans 2 columns for Draw-3 fan) */}
          <div className="col-span-2 flex items-start justify-start pl-0.5 sm:pl-1">
            {visibleWaste.length === 0 ? (
              <div className="w-[calc(50%-2px)] h-16 sm:h-24 md:h-28 rounded-lg sm:rounded-xl border border-dashed border-white/15 bg-black/15 flex items-center justify-center text-[10px] text-white/30">
                Atık
              </div>
            ) : (
              <div className="flex items-center">
                {visibleWaste.map((card, i) => {
                  const isTop = i === visibleWaste.length - 1;
                  const isSelected = isTop && selection?.source === 'waste';
                  return (
                    <div
                      key={card.id}
                      className={`${i > 0 ? '-ml-7 sm:-ml-10 md:-ml-11' : ''} transition-all duration-200 ease-out`}
                      onDoubleClick={
                        isTop
                          ? () => {
                              tryMoveToFoundation({ source: 'waste' });
                            }
                          : undefined
                      }
                    >
                      <PlayingCard
                        key={card.id}
                        card={card}
                        small
                        selected={isSelected}
                        disabled={!isTop}
                        onClick={isTop ? handleWasteClick : undefined}
                        className="!w-11 !h-16 sm:!w-16 sm:!h-24 md:!w-20 md:!h-28 animate-card-flip"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4 Foundations */}
          {SUITS.map((suit) => {
            const pile = game.foundations[suit];
            const top = pile.length > 0 ? pile[pile.length - 1] : null;
            const isSelected =
              selection?.source === 'foundation' && selection.suit === suit;
            const red = isRedSuit(suit);
            return (
              <div key={suit} className="flex flex-col items-center">
                {top ? (
                  <PlayingCard
                    key={top.id}
                    card={top}
                    small
                    selected={isSelected}
                    onClick={() => handleFoundationClick(suit)}
                    className="!w-full !h-16 sm:!h-24 md:!h-28 animate-card-deal"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleFoundationClick(suit)}
                    className={`w-full h-16 sm:h-24 md:h-28 rounded-lg sm:rounded-xl border-2 border-dashed border-white/25 bg-black/20 hover:bg-black/30 flex flex-col items-center justify-center transition cursor-pointer ${
                      red ? 'text-rose-300/60' : 'text-slate-200/60'
                    }`}
                    title={`${suitSymbol(suit)} Temeli (A → K)`}
                  >
                    <span className="text-xl sm:text-3xl leading-none">
                      {suitSymbol(suit)}
                    </span>
                    <span className="text-[9px] sm:text-[10px] mt-0.5 text-white/40 font-bold">
                      A
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 7 Tableau Columns */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2.5 items-start flex-1 pt-1">
          {game.tableau.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col items-center min-h-[160px]">
              {col.length === 0 ? (
                <button
                  type="button"
                  onClick={() => handleTableauEmptyClick(colIdx)}
                  className="w-full h-16 sm:h-24 md:h-28 rounded-lg sm:rounded-xl border-2 border-dashed border-white/20 bg-black/15 hover:bg-black/25 flex items-center justify-center text-xs sm:text-base font-bold text-white/30 transition-all duration-200 ease-out cursor-pointer"
                >
                  K
                </button>
              ) : (
                <div className="w-full flex flex-col transition-all duration-200 ease-out">
                  {col.map((card, cardIdx) => {
                    const prevCard = cardIdx > 0 ? col[cardIdx - 1] : null;
                    const overlapClass =
                      cardIdx === 0
                        ? ''
                        : prevCard?.faceUp === false
                          ? '-mt-[50px] sm:-mt-[78px] md:-mt-[92px]'
                          : '-mt-[38px] sm:-mt-[60px] md:-mt-[72px]';

                    const isSelected =
                      selection?.source === 'tableau' &&
                      selection.colIdx === colIdx &&
                      cardIdx >= selection.cardIdx;

                    const isTop = cardIdx === col.length - 1;

                    return (
                      <div
                        key={card.id}
                        className={`${overlapClass} relative w-full transition-all duration-200 ease-out`}
                        style={{ zIndex: cardIdx + 1 }}
                        onDoubleClick={
                          isTop && card.faceUp !== false
                            ? () => {
                                tryMoveToFoundation({
                                  source: 'tableau',
                                  colIdx,
                                  cardIdx,
                                });
                              }
                            : undefined
                        }
                      >
                        <PlayingCard
                          key={card.faceUp === false ? 'down' : 'up'}
                          card={card}
                          faceDown={card.faceUp === false}
                          small
                          selected={isSelected}
                          onClick={
                            card.faceUp !== false
                              ? () => handleTableauCardClick(colIdx, cardIdx)
                              : undefined
                          }
                          className="!w-full !h-16 sm:!h-24 md:!h-28"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>

      {/* Win Modal */}
      {isWon && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-amber-400/40 p-6 text-center shadow-2xl animate-pop">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Trophy className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-white flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              Tebrikler, Kazandınız!
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Tüm 4 temel yığını As&apos;tan Papaz&apos;a başarıyla tamamladınız.
            </p>
            <div className="grid grid-cols-3 gap-2 my-4 p-3 rounded-xl bg-black/35 border border-white/10 text-xs">
              <div>
                <div className="text-slate-400">Skor</div>
                <div className="text-base font-bold text-amber-300">{game.score}</div>
              </div>
              <div>
                <div className="text-slate-400">Hamle</div>
                <div className="text-base font-bold text-white">{game.moves}</div>
              </div>
              <div>
                <div className="text-slate-400">Süre</div>
                <div className="text-base font-bold text-emerald-300">
                  {formatTime(seconds)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onBackToHub}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold transition cursor-pointer"
              >
                Merkeze Dön
              </button>
              <button
                type="button"
                onClick={handleNewGame}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-sm font-bold hover:brightness-105 transition cursor-pointer"
              >
                Yeni Oyun
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SolitaireGame;
