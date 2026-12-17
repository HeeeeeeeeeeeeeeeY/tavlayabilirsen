import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  RotateCcw,
  Sparkles,
  Trophy,
  User,
  Users,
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

type MemoryMode = 'solo' | 'local' | 'wifi';
type GridSize = 16 | 24 | 36;

interface MemoryTile {
  uid: string;
  pairKey: string;
  card: Card;
  matched: boolean;
  matchedBy: 0 | 1 | null;
}

interface MemoryState {
  gridSize: GridSize;
  tiles: MemoryTile[];
  flipped: number[];
  locked: boolean;
  turn: 0 | 1;
  scores: [number, number];
  moves: number;
  finished: boolean;
  seq: number;
}

interface BestRecord {
  bestSeconds: number;
  bestMoves: number;
}

const GAME_ID = 'memory';

function loadBestRecord(gridSize: GridSize): BestRecord | null {
  try {
    const raw = window.localStorage.getItem(`memory_best_${gridSize}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BestRecord>;
    if (typeof parsed.bestSeconds === 'number' && typeof parsed.bestMoves === 'number') {
      return { bestSeconds: parsed.bestSeconds, bestMoves: parsed.bestMoves };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function saveBestRecord(gridSize: GridSize, seconds: number, moves: number): BestRecord {
  const prev = loadBestRecord(gridSize);
  const next: BestRecord = {
    bestSeconds: prev ? Math.min(prev.bestSeconds, seconds) : seconds,
    bestMoves: prev ? Math.min(prev.bestMoves, moves) : moves,
  };
  try {
    window.localStorage.setItem(`memory_best_${gridSize}`, JSON.stringify(next));
  } catch {
    // Ignore storage write errors
  }
  return next;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildBoard(gridSize: GridSize, seed?: number): MemoryTile[] {
  const pairCount = gridSize / 2;
  const chosen = shuffleDeck(createDeck(true), seed).slice(0, pairCount);
  const pairs: MemoryTile[] = [];
  for (const card of chosen) {
    pairs.push({
      uid: `${card.id}-a`,
      pairKey: card.id,
      card: { ...card, faceUp: true },
      matched: false,
      matchedBy: null,
    });
    pairs.push({
      uid: `${card.id}-b`,
      pairKey: card.id,
      card: { ...card, faceUp: true },
      matched: false,
      matchedBy: null,
    });
  }
  // Fisher-Yates shuffle on tiles
  const copy = [...pairs];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialState(gridSize: GridSize, seq = 1): MemoryState {
  return {
    gridSize,
    tiles: buildBoard(gridSize),
    flipped: [],
    locked: false,
    turn: 0,
    scores: [0, 0],
    moves: 0,
    finished: false,
    seq,
  };
}

function applyFlip(state: MemoryState, index: number): MemoryState {
  if (state.finished || state.locked) return state;
  const tile = state.tiles[index];
  if (!tile || tile.matched || state.flipped.includes(index)) return state;

  const nextFlipped = [...state.flipped, index];

  if (nextFlipped.length === 1) {
    return {
      ...state,
      flipped: nextFlipped,
      seq: state.seq + 1,
    };
  }

  const [firstIdx, secondIdx] = nextFlipped;
  const firstTile = state.tiles[firstIdx];
  const secondTile = state.tiles[secondIdx];
  const isMatch = firstTile.pairKey === secondTile.pairKey;
  const nextMoves = state.moves + 1;

  if (isMatch) {
    const nextTiles = state.tiles.map((t, idx) =>
      idx === firstIdx || idx === secondIdx
        ? { ...t, matched: true, matchedBy: state.turn }
        : t,
    );
    const nextScores: [number, number] = [...state.scores];
    nextScores[state.turn] += 1;
    const allMatched = nextTiles.every((t) => t.matched);

    return {
      ...state,
      tiles: nextTiles,
      flipped: [],
      locked: false,
      scores: nextScores,
      moves: nextMoves,
      finished: allMatched,
      seq: state.seq + 1,
    };
  }

  return {
    ...state,
    flipped: nextFlipped,
    locked: true,
    moves: nextMoves,
    seq: state.seq + 1,
  };
}

export const MemoryGame: React.FC<CardGameComponentProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const [mode, setMode] = useState<MemoryMode>('solo');
  const [gridSize, setGridSize] = useState<GridSize>(16);
  const [state, setState] = useState<MemoryState>(() => createInitialState(16, 1));
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [bestRecord, setBestRecord] = useState<BestRecord | null>(() => loadBestRecord(16));

  const myIndex: 0 | 1 = mode === 'wifi' ? (mp.isHost ? 0 : 1) : state.turn;

  const labels = useMemo<[string, string]>(() => {
    if (mode === 'solo') return ['Sen', ''];
    if (mode === 'local') return ['1. Oyuncu', '2. Oyuncu'];
    const me = mp.myName || 'Sen';
    const peer = mp.peerName || 'Rakip';
    return mp.isHost ? [me, peer] : [peer, me];
  }, [mode, mp.isHost, mp.myName, mp.peerName]);

  const startNewGame = useCallback(
    (nextGrid: GridSize = gridSize, nextMode: MemoryMode = mode) => {
      const fresh = createInitialState(nextGrid, 1);
      setState(fresh);
      setElapsedSeconds(0);
      setTimerActive(false);
      setBestRecord(loadBestRecord(nextGrid));
      if (nextMode === 'wifi' && mp.status === 'connected' && mp.isHost) {
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    },
    [gridSize, mode, mp],
  );

  // Solo timer
  useEffect(() => {
    if (mode !== 'solo' || !timerActive || state.finished) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, timerActive, state.finished]);

  // Save solo best record on finish
  const savedForSeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (mode === 'solo' && state.finished && savedForSeqRef.current !== state.seq) {
      savedForSeqRef.current = state.seq;
      const updated = saveBestRecord(state.gridSize, elapsedSeconds, state.moves);
      setBestRecord(updated);
    }
  }, [mode, state.finished, state.seq, state.gridSize, elapsedSeconds, state.moves]);

  // Unlock mismatched pair after delay
  useEffect(() => {
    if (!state.locked) return;
    const timer = window.setTimeout(() => {
      setState((prev) => {
        if (!prev.locked) return prev;
        return {
          ...prev,
          flipped: [],
          locked: false,
          turn: mode === 'solo' ? 0 : prev.turn === 0 ? 1 : 0,
        };
      });
    }, 850);
    return () => window.clearTimeout(timer);
  }, [state.locked, state.seq, mode]);

  // WiFi subscription
  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== GAME_ID) return;
      if (msg.type === 'state' && msg.payload) {
        const incoming = msg.payload as MemoryState;
        setGridSize(incoming.gridSize);
        setState(incoming);
      } else if (msg.type === 'move' && msg.payload) {
        const { index, player } = msg.payload as { index: number; player: 0 | 1 };
        setState((prev) => {
          if (prev.turn !== player) return prev;
          return applyFlip(prev, index);
        });
      } else if (msg.type === 'restart' && mp.isHost) {
        const fresh = createInitialState(gridSize, 1);
        setState(fresh);
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    });
    return unsub;
  }, [mode, mp, gridSize]);

  useEffect(() => {
    if (mode === 'wifi' && mp.status === 'connected' && mp.isHost) {
      const fresh = createInitialState(gridSize, 1);
      setState(fresh);
      mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
    }
  }, [mode, mp.status, mp.isHost]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTileClick = (index: number) => {
    if (state.finished || state.locked) return;
    if (mode === 'wifi') {
      if (mp.status !== 'connected' || state.turn !== myIndex) return;
    }

    const tile = state.tiles[index];
    if (!tile || tile.matched || state.flipped.includes(index)) return;

    if (mode === 'solo' && !timerActive) {
      setTimerActive(true);
    }

    setState((prev) => applyFlip(prev, index));

    if (mode === 'wifi') {
      mp.send({
        type: 'move',
        gameId: GAME_ID,
        payload: { index, player: myIndex },
      });
    }
  };

  const handleModeSwitch = (nextMode: MemoryMode) => {
    setMode(nextMode);
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      onOpenWifi();
      return;
    }
    startNewGame(gridSize, nextMode);
  };

  const handleGridChange = (nextGrid: GridSize) => {
    setGridSize(nextGrid);
    startNewGame(nextGrid, mode);
  };

  const wifiWaiting = mode === 'wifi' && mp.status !== 'connected';

  const gridClass =
    state.gridSize === 16
      ? 'grid-cols-4 max-w-sm'
      : state.gridSize === 24
        ? 'grid-cols-4 sm:grid-cols-6 max-w-sm sm:max-w-xl'
        : 'grid-cols-6 max-w-md sm:max-w-xl';

  const totalPairs = state.gridSize / 2;
  const matchedPairs = state.scores[0] + state.scores[1];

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
          <h1 className="text-base sm:text-lg font-bold text-amber-300">
            Hafıza Kartları
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => handleModeSwitch('solo')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'solo'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Tek</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('local')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'local'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>2 Kişi</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('wifi')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mode === 'wifi'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi</span>
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
            {([16, 24, 36] as GridSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                disabled={mode === 'wifi' && !mp.isHost}
                onClick={() => handleGridChange(sz)}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                  gridSize === sz
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                } ${mode === 'wifi' && !mp.isHost ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {sz === 16 ? '4×4' : sz === 24 ? '6×4' : '6×6'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (mode === 'wifi' && !mp.isHost) {
                mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
              } else {
                startNewGame(gridSize, mode);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Yeni</span>
          </button>
        </div>
      </header>

      {/* Stats / Score Strip */}
      <div className="px-3 py-2 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        {mode === 'solo' ? (
          <>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(elapsedSeconds)}
              </span>
              <span>
                Hamle: <strong className="text-amber-300">{state.moves}</strong>
              </span>
              <span>
                Eşleşme: <strong>{matchedPairs}/{totalPairs}</strong>
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {bestRecord
                ? `Rekor: ${formatDuration(bestRecord.bestSeconds)} • ${bestRecord.bestMoves} hamle`
                : 'Henüz rekor yok'}
            </div>
          </>
        ) : (
          <>
            <div
              className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border ${
                state.turn === 0
                  ? 'border-emerald-400 bg-emerald-500/15'
                  : 'border-slate-800 bg-slate-900'
              }`}
            >
              <span className="font-semibold text-emerald-300">{labels[0]}</span>
              <span className="font-bold text-amber-300">{state.scores[0]} çift</span>
            </div>

            <div className="text-xs text-slate-300 font-medium">
              {state.turn === myIndex || mode === 'local'
                ? `Sıra: ${labels[state.turn]}`
                : 'Rakip oynuyor...'}
            </div>

            <div
              className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border ${
                state.turn === 1
                  ? 'border-amber-400 bg-amber-500/15'
                  : 'border-slate-800 bg-slate-900'
              }`}
            >
              <span className="font-semibold text-amber-200">{labels[1]}</span>
              <span className="font-bold text-amber-300">{state.scores[1]} çift</span>
            </div>
          </>
        )}
      </div>

      {/* Felt Board */}
      <main className="flex-1 felt-table flex flex-col items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
        {wifiWaiting ? (
          <div className="max-w-sm w-full bg-slate-900/95 border border-sky-500/40 rounded-2xl p-5 text-center shadow-2xl animate-pop">
            <Wifi className="w-9 h-9 text-sky-400 mx-auto mb-2" />
            <h2 className="font-bold text-base mb-1">WiFi Bağlantısı Gerekli</h2>
            <p className="text-xs text-slate-300 mb-4">
              WiFi Sıra Tabanlı Hafıza oynamak için bir odaya bağlanın.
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
          <div className={`w-full mx-auto grid ${gridClass} gap-1.5 sm:gap-2.5`}>
            {state.tiles.map((tile, index) => {
              const isFaceUp = tile.matched || state.flipped.includes(index);
              const canClick =
                !state.finished &&
                !state.locked &&
                !isFaceUp &&
                (mode !== 'wifi' || state.turn === myIndex);

              return (
                <div
                  key={tile.uid}
                  className={`relative ${tile.matched ? 'animate-capture-pop' : ''}`}
                >
                  <PlayingCard
                    card={tile.card}
                    faceDown={!isFaceUp}
                    small
                    animate={state.moves === 0 && state.flipped.length === 0}
                    disabled={!canClick}
                    onClick={() => handleTileClick(index)}
                    className={`!w-full !h-auto aspect-[5/7] ${
                      isFaceUp ? 'animate-card-flip ' : ''
                    }${
                      tile.matched
                        ? 'ring-2 ring-emerald-400/80 opacity-85'
                        : state.flipped.includes(index)
                          ? 'ring-2 ring-amber-400'
                          : ''
                    }`}
                  />
                  {tile.matched && (
                    <span className="pointer-events-none absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow animate-capture-pop">
                      <Sparkles className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Finish Modal */}
        {state.finished && (
          <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-sm bg-slate-900 border border-amber-400/60 rounded-2xl p-5 text-center shadow-2xl animate-pop">
              <Trophy className="w-10 h-10 text-amber-400 mx-auto mb-2" />
              <h2 className="text-lg font-bold mb-1">
                {mode === 'solo'
                  ? 'Tebrikler! Hepsini Eşleştirdin!'
                  : state.scores[0] === state.scores[1]
                    ? 'Berabere!'
                    : `${
                        state.scores[0] > state.scores[1] ? labels[0] : labels[1]
                      } Kazandı!`}
              </h2>

              {mode === 'solo' ? (
                <div className="text-xs text-slate-300 space-y-1 mb-4">
                  <p>
                    Süre: <strong className="text-emerald-300">{formatDuration(elapsedSeconds)}</strong>
                    {' • '}
                    Hamle: <strong className="text-amber-300">{state.moves}</strong>
                  </p>
                  {bestRecord && (
                    <p className="text-slate-400">
                      En İyi: {formatDuration(bestRecord.bestSeconds)} / {bestRecord.bestMoves} hamle
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-300 mb-4">
                  {labels[0]}: <strong className="text-emerald-300">{state.scores[0]}</strong>
                  {' — '}
                  {labels[1]}: <strong className="text-amber-300">{state.scores[1]}</strong>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (mode === 'wifi' && !mp.isHost) {
                    mp.send({ type: 'restart', gameId: GAME_ID, payload: null });
                  } else {
                    startNewGame(gridSize, mode);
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

export default MemoryGame;
