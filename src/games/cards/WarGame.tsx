import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import { Card, createDeck, rankValue, shuffleDeck, suitSymbol } from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface CardGameComponentProps {
  mp: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi: () => void;
}

type PlayMode = 'ai' | 'wifi';

interface WarState {
  decks: [Card[], Card[]];
  pot: Card[];
  revealed: [Card | null, Card | null];
  warDownCounts: [number, number];
  inWar: boolean;
  ready: [boolean, boolean];
  round: number;
  lastWinner: 0 | 1 | 'war' | null;
  statusText: string;
  winner: 0 | 1 | null;
  seq: number;
}

const GAME_ID = 'war';

function createInitialState(seq = 1, seed?: number): WarState {
  const deck = shuffleDeck(createDeck(true), seed);
  return {
    decks: [deck.slice(0, 26), deck.slice(26, 52)],
    pot: [],
    revealed: [null, null],
    warDownCounts: [0, 0],
    inWar: false,
    ready: [false, false],
    round: 0,
    lastWinner: null,
    statusText: 'Her oyuncuda 26 kart var. Başlamak için "Kart Aç" butonuna dokun!',
    winner: null,
    seq,
  };
}

function resolveBattle(state: WarState, labels: [string, string]): WarState {
  if (state.winner !== null) return state;

  let d0 = [...state.decks[0]];
  let d1 = [...state.decks[1]];

  // Check if either player ran out of cards before battle
  if (d0.length === 0 || d1.length === 0) {
    const win: 0 | 1 = d0.length > 0 ? 0 : 1;
    return {
      ...state,
      winner: win,
      ready: [false, false],
      statusText: `${labels[win]} tüm kartları topladı ve kazandı!`,
      seq: state.seq + 1,
    };
  }

  let nextPot = [...state.pot];
  let down0 = 0;
  let down1 = 0;

  if (state.inWar) {
    // Up to 3 face-down cards (leaving at least 1 for the face-up duel)
    down0 = Math.min(3, Math.max(0, d0.length - 1));
    down1 = Math.min(3, Math.max(0, d1.length - 1));
    const hidden0 = d0.slice(0, down0);
    const hidden1 = d1.slice(0, down1);
    d0 = d0.slice(down0);
    d1 = d1.slice(down1);
    nextPot = [...nextPot, ...hidden0, ...hidden1];
  }

  const card0 = d0.shift();
  const card1 = d1.shift();

  if (!card0 || !card1) {
    const win: 0 | 1 = card0 ? 0 : 1;
    return {
      ...state,
      decks: [d0, d1],
      winner: win,
      ready: [false, false],
      statusText: `${labels[win]} savaşı kazandı!`,
      seq: state.seq + 1,
    };
  }

  const battleCards = [card0, card1];
  const fullPot = [...nextPot, ...battleCards];
  const v0 = rankValue(card0.rank, true);
  const v1 = rankValue(card1.rank, true);

  if (v0 === v1) {
    // Tie -> check if someone has 0 cards left to continue war
    if (d0.length === 0 || d1.length === 0) {
      const win: 0 | 1 = d0.length > d1.length ? 0 : 1;
      const rewarded = shuffleDeck(fullPot, state.seq * 17 + 3);
      if (win === 0) d0 = [...d0, ...rewarded];
      else d1 = [...d1, ...rewarded];

      return {
        ...state,
        decks: [d0, d1],
        pot: [],
        revealed: [{ ...card0, faceUp: true }, { ...card1, faceUp: true }],
        warDownCounts: [down0, down1],
        inWar: false,
        ready: [false, false],
        round: state.round + 1,
        lastWinner: win,
        winner: win,
        statusText: `Savaşta rakibin kartı bitti! ${labels[win]} kazandı!`,
        seq: state.seq + 1,
      };
    }

    return {
      ...state,
      decks: [d0, d1],
      pot: fullPot,
      revealed: [{ ...card0, faceUp: true }, { ...card1, faceUp: true }],
      warDownCounts: [down0, down1],
      inWar: true,
      ready: [false, false],
      round: state.round + 1,
      lastWinner: 'war',
      statusText: `BERABERE (${card0.rank} = ${card1.rank})! SAVAŞ! 3 kapalı + 1 açık kart koyuluyor!`,
      seq: state.seq + 1,
    };
  }

  const roundWinner: 0 | 1 = v0 > v1 ? 0 : 1;
  // Deterministic shuffle of returned cards prevents infinite War cycles
  const wonCards = shuffleDeck(fullPot, state.seq * 13 + 5);
  if (roundWinner === 0) {
    d0 = [...d0, ...wonCards];
  } else {
    d1 = [...d1, ...wonCards];
  }

  const matchWinner: 0 | 1 | null =
    d0.length === 0 ? 1 : d1.length === 0 ? 0 : null;

  return {
    ...state,
    decks: [d0, d1],
    pot: [],
    revealed: [{ ...card0, faceUp: true }, { ...card1, faceUp: true }],
    warDownCounts: [down0, down1],
    inWar: false,
    ready: [false, false],
    round: state.round + 1,
    lastWinner: roundWinner,
    winner: matchWinner,
    statusText: matchWinner !== null
      ? `${labels[matchWinner]} tüm 52 kartı topladı ve kazandı!`
      : `${labels[roundWinner]} ${fullPot.length} kartı kazandı! (${card0.rank}${suitSymbol(card0.suit)} vs ${card1.rank}${suitSymbol(card1.suit)})`,
    seq: state.seq + 1,
  };
}

export const WarGame: React.FC<CardGameComponentProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const [mode, setMode] = useState<PlayMode>('ai');
  const [autoPlay, setAutoPlay] = useState(false);
  const [state, setState] = useState<WarState>(() => createInitialState(1));

  const myIndex: 0 | 1 = mode === 'wifi' ? (mp.isHost ? 0 : 1) : 0;
  const oppIndex: 0 | 1 = myIndex === 0 ? 1 : 0;

  const labels = useMemo<[string, string]>(() => {
    if (mode === 'ai') return ['Sen', 'Bilgisayar'];
    const me = mp.myName || 'Sen';
    const peer = mp.peerName || 'Rakip';
    return mp.isHost ? [me, peer] : [peer, me];
  }, [mode, mp.isHost, mp.myName, mp.peerName]);

  const labelsRef = useRef(labels);
  labelsRef.current = labels;

  const startNewGame = useCallback(
    (nextMode: PlayMode = mode) => {
      setAutoPlay(false);
      const fresh = createInitialState(1);
      setState(fresh);
      if (nextMode === 'wifi' && mp.status === 'connected' && mp.isHost) {
        mp.send({ type: 'state', gameId: GAME_ID, payload: fresh });
      }
    },
    [mode, mp],
  );

  // WiFi subscription
  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== GAME_ID) return;
      if (msg.type === 'state' && msg.payload) {
        setState(msg.payload as WarState);
      } else if (msg.type === 'move' && msg.payload) {
        const { player } = msg.payload as { player: 0 | 1 };
        setState((prev) => {
          if (prev.winner !== null) return prev;
          const nextReady: [boolean, boolean] = [...prev.ready];
          nextReady[player] = true;
          if (nextReady[0] && nextReady[1]) {
            return resolveBattle({ ...prev, ready: nextReady }, labelsRef.current);
          }
          return {
            ...prev,
            ready: nextReady,
            statusText: `${labelsRef.current[player]} kartını açmaya hazır.`,
          };
        });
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

  const handleRevealClick = useCallback(() => {
    if (state.winner !== null) return;
    if (mode === 'ai') {
      setState((prev) => resolveBattle(prev, labelsRef.current));
      return;
    }

    if (mp.status !== 'connected' || state.ready[myIndex]) return;

    setState((prev) => {
      if (prev.winner !== null || prev.ready[myIndex]) return prev;
      const nextReady: [boolean, boolean] = [...prev.ready];
      nextReady[myIndex] = true;
      if (nextReady[0] && nextReady[1]) {
        return resolveBattle({ ...prev, ready: nextReady }, labelsRef.current);
      }
      return {
        ...prev,
        ready: nextReady,
        statusText: 'Rakibin kart açması bekleniyor...',
      };
    });
    mp.send({ type: 'move', gameId: GAME_ID, payload: { player: myIndex } });
  }, [mode, mp, myIndex, state.ready, state.winner]);

  // Auto-play timer in AI mode
  useEffect(() => {
    if (mode !== 'ai' || !autoPlay || state.winner !== null) return;
    const timer = window.setTimeout(() => {
      setState((prev) => resolveBattle(prev, labelsRef.current));
    }, 620);
    return () => window.clearTimeout(timer);
  }, [mode, autoPlay, state.seq, state.winner]);

  useEffect(() => {
    if (state.winner !== null) setAutoPlay(false);
  }, [state.winner]);

  const handleModeSwitch = (nextMode: PlayMode) => {
    setAutoPlay(false);
    setMode(nextMode);
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      onOpenWifi();
      return;
    }
    startNewGame(nextMode);
  };

  const wifiWaiting = mode === 'wifi' && mp.status !== 'connected';
  const myDeckCount = state.decks[myIndex].length;
  const oppDeckCount = state.decks[oppIndex].length;
  const myCard = state.revealed[myIndex];
  const oppCard = state.revealed[oppIndex];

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
            <Swords className="w-4 h-4 text-rose-400" />
            <span>Savaş (War)</span>
          </h1>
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

      {/* Progress & Counts Bar */}
      <div className="px-3 py-2 bg-slate-900/80 border-b border-slate-800 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-rose-300">
            {labels[oppIndex]}: <strong>{oppDeckCount}</strong> kart
          </span>
          <span className="text-[11px] text-slate-400">Tur: {state.round}</span>
          <span className="font-semibold text-emerald-300">
            {labels[myIndex]}: <strong>{myDeckCount}</strong> kart
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-rose-950 overflow-hidden flex border border-slate-800">
          <div
            className="h-full bg-rose-500 transition-all duration-300"
            style={{ width: `${(oppDeckCount / 52) * 100}%` }}
          />
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${(myDeckCount / 52) * 100}%` }}
          />
        </div>
      </div>

      {/* Main Arena */}
      <main className="flex-1 felt-table flex flex-col justify-between p-3 sm:p-6 overflow-hidden">
        {wifiWaiting ? (
          <div className="mx-auto my-auto max-w-sm w-full bg-slate-900/95 border border-sky-500/40 rounded-2xl p-5 text-center shadow-2xl animate-pop">
            <Wifi className="w-9 h-9 text-sky-400 mx-auto mb-2" />
            <h2 className="font-bold text-base mb-1">WiFi Bağlantısı Gerekli</h2>
            <p className="text-xs text-slate-300 mb-4">
              Arkadaşınla Savaş (War) oynamak için WiFi odası kur veya katıl.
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
            {/* Opponent Deck */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="text-xs font-semibold text-emerald-100 flex items-center gap-2">
                <span>{labels[oppIndex]}</span>
                {mode === 'wifi' && state.ready[oppIndex] && (
                  <span className="px-2 py-0.5 rounded-full bg-sky-500/30 text-sky-200 border border-sky-400/50 text-[10px]">
                    Hazır
                  </span>
                )}
              </div>
              <div className="relative">
                {oppDeckCount > 0 ? (
                  <PlayingCard faceDown small />
                ) : (
                  <div className="w-11 h-16 rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center text-[10px] text-white/40">
                    0
                  </div>
                )}
                <span
                  key={state.lastWinner === oppIndex ? `opp-cnt-${state.round}` : 'opp-cnt'}
                  className={`absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-bold text-rose-300 ${
                    state.lastWinner === oppIndex ? 'animate-capture-pop' : ''
                  }`}
                >
                  {oppDeckCount}
                </span>
              </div>
            </div>

            {/* Center Duel & War Banner */}
            <div className="my-auto py-3 flex flex-col items-center gap-3">
              {state.inWar && (
                <div className="px-4 py-1.5 rounded-full bg-rose-600 text-white font-extrabold text-sm shadow-lg tracking-wider flex items-center gap-1.5 animate-bounce">
                  <Swords className="w-4 h-4" />
                  <span>SAVAŞ! (Ortada {state.pot.length} Kart)</span>
                </div>
              )}

              <div className="flex items-center justify-center gap-5 sm:gap-10">
                {/* Opponent Revealed */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex items-center gap-1">
                    {state.warDownCounts[oppIndex] > 0 && (
                      <div className="flex -space-x-7 mr-1">
                        {Array.from({ length: state.warDownCounts[oppIndex] }).map((_, i) => (
                          <PlayingCard
                            key={`${state.round}-opp-down-${i}`}
                            faceDown
                            small
                            className="animate-card-from-top"
                          />
                        ))}
                      </div>
                    )}
                    {oppCard ? (
                      <div
                        key={`${state.round}-opp-${oppCard.id}`}
                        className="animate-card-from-top"
                      >
                        <PlayingCard
                          card={oppCard}
                          selected={state.lastWinner === oppIndex}
                          className="animate-card-flip"
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-20 sm:w-18 sm:h-26 md:w-20 md:h-28 rounded-xl border-2 border-dashed border-emerald-300/30 flex items-center justify-center text-xs text-emerald-100/50">
                        Rakip
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-emerald-100/80">{labels[oppIndex]}</span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <span className="text-xl sm:text-2xl font-black text-amber-300 drop-shadow">
                    VS
                  </span>
                  {state.pot.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-200">
                      Pot: {state.pot.length}
                    </span>
                  )}
                </div>

                {/* My Revealed */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex items-center gap-1">
                    {myCard ? (
                      <div
                        key={`${state.round}-my-${myCard.id}`}
                        className="animate-card-from-bottom"
                      >
                        <PlayingCard
                          card={myCard}
                          selected={state.lastWinner === myIndex}
                          className="animate-card-flip"
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-20 sm:w-18 sm:h-26 md:w-20 md:h-28 rounded-xl border-2 border-dashed border-emerald-300/30 flex items-center justify-center text-xs text-emerald-100/50">
                        Sen
                      </div>
                    )}
                    {state.warDownCounts[myIndex] > 0 && (
                      <div className="flex -space-x-7 ml-1">
                        {Array.from({ length: state.warDownCounts[myIndex] }).map((_, i) => (
                          <PlayingCard
                            key={`${state.round}-my-down-${i}`}
                            faceDown
                            small
                            className="animate-card-from-bottom"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-emerald-100/80">{labels[myIndex]}</span>
                </div>
              </div>

              <div
                key={
                  state.lastWinner === 0 || state.lastWinner === 1
                    ? `status-win-${state.round}`
                    : 'status-idle'
                }
                className={`text-xs text-center text-emerald-100 bg-slate-950/50 px-3.5 py-1.5 rounded-full border border-white/10 max-w-md ${
                  state.lastWinner === 0 || state.lastWinner === 1 ? 'animate-capture-pop' : ''
                }`}
              >
                {state.statusText}
              </div>
            </div>

            {/* Player Deck & Action Controls */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  type="button"
                  disabled={
                    state.winner !== null ||
                    (mode === 'wifi' && state.ready[myIndex]) ||
                    autoPlay
                  }
                  onClick={handleRevealClick}
                  className={`px-6 py-3 rounded-2xl font-extrabold text-sm shadow-lg transition cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                    state.inWar
                      ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {state.inWar ? <Swords className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>
                    {mode === 'wifi' && state.ready[myIndex]
                      ? 'Rakip Bekleniyor...'
                      : state.inWar
                        ? 'SAVAŞ! Kart Aç'
                        : 'Kart Aç'}
                  </span>
                </button>

                {mode === 'ai' && state.winner === null && (
                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    className={`px-4 py-3 rounded-2xl font-bold text-xs border transition cursor-pointer inline-flex items-center gap-1.5 ${
                      autoPlay
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {autoPlay ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Durdur</span>
                      </>
                    ) : (
                      <>
                        <FastForward className="w-4 h-4" />
                        <span>Otomatik</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="relative">
                {myDeckCount > 0 ? (
                  <PlayingCard
                    faceDown
                    small
                    disabled={
                      state.winner !== null ||
                      (mode === 'wifi' && state.ready[myIndex]) ||
                      autoPlay
                    }
                    onClick={handleRevealClick}
                  />
                ) : (
                  <div className="w-11 h-16 rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center text-[10px] text-white/40">
                    0
                  </div>
                )}
                <span
                  key={state.lastWinner === myIndex ? `my-cnt-${state.round}` : 'my-cnt'}
                  className={`pointer-events-none absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-bold text-emerald-300 ${
                    state.lastWinner === myIndex ? 'animate-capture-pop' : ''
                  }`}
                >
                  {myDeckCount}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Winner Modal */}
        {state.winner !== null && (
          <div className="fixed inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-sm bg-slate-900 border border-amber-400/60 rounded-2xl p-5 text-center shadow-2xl animate-pop">
              <Trophy className="w-10 h-10 text-amber-400 mx-auto mb-2" />
              <h2 className="text-lg font-bold mb-1">
                {labels[state.winner]} Kazandı!
              </h2>
              <p className="text-xs text-slate-300 mb-4">
                {state.round} tur sonunda tüm kartlar toplandı.
              </p>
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

export default WarGame;
