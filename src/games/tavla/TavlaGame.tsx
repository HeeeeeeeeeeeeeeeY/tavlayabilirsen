import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Dices,
  RotateCcw,
  Trophy,
  Undo2,
  Users,
  Wifi,
} from 'lucide-react';
import { GameMode, GameProps, NetMessage } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import {
  applySingleMove,
  chooseAiMoveSequence,
  cloneState,
  createInitialState,
  findLegalMove,
  getCheckerCount,
  getLegalMoves,
  getLegalMovesFrom,
  getOpponent,
  getPipCount,
  MoveSource,
  MoveTarget,
  Player,
  startTurnWithRoll,
  TavlaState,
} from './tavlaEngine';

interface TavlaSyncPayload {
  state: TavlaState;
  scores: Record<Player, number>;
  notification?: string | null;
  rollId?: number;
}

const TOP_LEFT_POINTS = [13, 14, 15, 16, 17, 18];
const TOP_RIGHT_POINTS = [19, 20, 21, 22, 23, 24];
const BOTTOM_LEFT_POINTS = [12, 11, 10, 9, 8, 7];
const BOTTOM_RIGHT_POINTS = [6, 5, 4, 3, 2, 1];

const DIE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface LastMoveState {
  id: number;
  from: MoveSource;
  to: MoveTarget;
  player: Player;
  hit?: boolean;
  fromCenter?: { x: number; y: number } | null;
  hitFromCenter?: { x: number; y: number } | null;
}

function getZoneSelector(zone: string): string {
  return `[data-tavla-zone="${zone}"]`;
}

function getRectCenter(rect: DOMRect): { x: number; y: number } {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function getSourceZoneKey(from: MoveSource, player: Player): string {
  return from === 'bar' ? `bar-${player}` : `point-${from}`;
}

function getTargetZoneKey(to: MoveTarget, player: Player): string {
  return to === 'off' ? `off-${player}` : `point-${to}`;
}

function inferSingleMoveFromDiff(
  prev: TavlaState,
  next: TavlaState
): { from: MoveSource; to: MoveTarget; player: Player; hit: boolean } | null {
  const checkPlayerDiff = (player: Player) => {
    const sources: MoveSource[] = [];
    const targets: MoveTarget[] = [];

    const barDiff = next.bar[player] - prev.bar[player];
    if (barDiff === -1) sources.push('bar');
    else if (barDiff !== 0) return null;

    const offDiff = next.off[player] - prev.off[player];
    if (offDiff === 1) targets.push('off');
    else if (offDiff !== 0) return null;

    for (let pt = 1; pt <= 24; pt++) {
      const d = getCheckerCount(next.points, pt, player) - getCheckerCount(prev.points, pt, player);
      if (d === -1) sources.push(pt);
      else if (d === 1) targets.push(pt);
      else if (d !== 0) return null;
    }

    if (sources.length === 1 && targets.length === 1) {
      return { from: sources[0], to: targets[0] };
    }
    return null;
  };

  const candidates: Player[] = [prev.turn, getOpponent(prev.turn)];
  for (const player of candidates) {
    const move = checkPlayerDiff(player);
    if (!move) continue;

    const opp = getOpponent(player);
    const oppBarDiff = next.bar[opp] - prev.bar[opp];
    const oppOffDiff = next.off[opp] - prev.off[opp];
    if (oppOffDiff !== 0) continue;

    let oppOtherDiff = false;
    let oppHitAtTarget = false;
    for (let pt = 1; pt <= 24; pt++) {
      const d = getCheckerCount(next.points, pt, opp) - getCheckerCount(prev.points, pt, opp);
      if (d === 0) continue;
      if (d === -1 && pt === move.to && oppBarDiff === 1) {
        oppHitAtTarget = true;
      } else {
        oppOtherDiff = true;
        break;
      }
    }

    if (oppOtherDiff) continue;
    if (oppBarDiff !== 0 && !oppHitAtTarget) continue;

    return { from: move.from, to: move.to, player, hit: oppHitAtTarget };
  }

  return null;
}

function playerNameTr(player: Player): string {
  return player === 'white' ? 'Beyaz' : 'Siyah';
}

function isTavlaSyncPayload(payload: unknown): payload is TavlaSyncPayload {
  if (typeof payload !== 'object' || payload === null) return false;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.state !== 'object' || obj.state === null) return false;
  if (typeof obj.scores !== 'object' || obj.scores === null) return false;
  const st = obj.state as Record<string, unknown>;
  return Array.isArray(st.points) && typeof st.turn === 'string';
}

interface DieFaceProps {
  value: number;
  used?: boolean;
  rolling?: boolean;
  player: Player;
}

const DieFace: React.FC<DieFaceProps> = ({ value, used = false, rolling = false, player }) => {
  const { theme } = useTheme();
  const isPixel = Boolean(theme.isPixel);
  const isAnime = Boolean(theme.isAnime);
  const pips = DIE_PIPS[value] ?? [];
  const isWhite = player === 'white';

  return (
    <div
      className={`relative w-10 h-10 sm:w-11 sm:h-11 ${
        isPixel ? 'rounded-none border-2' : isAnime ? 'rounded-xl border-2' : 'rounded-xl border'
      } p-1.5 grid grid-cols-3 grid-rows-3 gap-0.5 transition-all duration-200 ${
        rolling ? 'animate-dice-roll' : ''
      } ${
        used
          ? 'opacity-35 scale-90 grayscale'
          : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: isWhite ? theme.board.pieceLightBg : theme.board.pieceDarkBg,
        borderColor: isAnime
          ? '#090d16'
          : isWhite
          ? theme.board.pieceLightBorder
          : theme.board.pieceDarkBorder,
        boxShadow: isPixel
          ? '3px 3px 0 #000000'
          : isAnime
          ? '3px 3px 0 #090d16'
          : '0 4px 8px rgba(0,0,0,0.35)',
      }}
    >
      {Array.from({ length: 9 }, (_, idx) => {
        const active = pips.includes(idx);
        return (
          <span
            key={idx}
            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 ${
              isPixel ? 'rounded-none' : 'rounded-full'
            } self-center justify-self-center`}
            style={{
              backgroundColor: active
                ? isWhite
                  ? '#0f172a'
                  : '#f8fafc'
                : 'transparent',
            }}
          />
        );
      })}
    </div>
  );
};

interface CheckerDiscProps {
  player: Player;
  selected?: boolean;
  badge?: number;
  isTop?: boolean;
  suppressDrop?: boolean;
}

const CheckerDisc: React.FC<CheckerDiscProps> = ({
  player,
  selected = false,
  badge,
  isTop = false,
  suppressDrop = false,
}) => {
  const { theme } = useTheme();
  const isPixel = Boolean(theme.isPixel);
  const isAnime = Boolean(theme.isAnime);
  const isWhite = player === 'white';
  const bg = isWhite ? theme.board.pieceLightBg : theme.board.pieceDarkBg;
  const borderColor = isWhite ? theme.board.pieceLightBorder : theme.board.pieceDarkBorder;

  return (
    <div
      data-tavla-top={isTop ? 'true' : undefined}
      className={`relative w-6 h-6 sm:w-8 sm:h-8 md:w-9 md:h-9 ${
        isPixel ? 'rounded-sm border-2' : isAnime ? 'rounded-full border-[2.5px]' : 'rounded-full border-2'
      } shrink-0 flex items-center justify-center transition-transform duration-150 ${
        suppressDrop ? '' : 'animate-piece-drop'
      } ${
        selected ? 'scale-110 z-20' : ''
      } ${isWhite ? 'text-slate-900' : 'text-slate-50'}`}
      style={{
        backgroundColor: bg,
        backgroundImage: isPixel
          ? undefined
          : 'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.28) 0%, transparent 56%, rgba(0,0,0,0.24) 100%)',
        borderColor: isAnime && !selected ? '#090d16' : borderColor,
        boxShadow: selected
          ? `0 0 0 3px ${theme.board.highlight}, 0 0 14px ${theme.board.highlight}`
          : isAnime
          ? '2px 2px 0 #090d16'
          : isPixel
          ? '2px 2px 0 #000000'
          : '0 2px 4px rgba(0,0,0,0.55)',
      }}
    >
      <div
        className={`w-[68%] h-[68%] ${
          isPixel ? 'rounded-none border' : isAnime ? 'rounded-full border-2' : 'rounded-full border'
        } flex items-center justify-center`}
        style={{
          borderColor,
          opacity: 0.85,
        }}
      >
        {badge !== undefined && (
          <span className="text-[10px] sm:text-xs font-extrabold leading-none">{badge}</span>
        )}
      </div>
    </div>
  );
};

export const TavlaGame: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
  const { theme } = useTheme();
  const isPixel = Boolean(theme.isPixel);
  const isAnime = Boolean(theme.isAnime);
  const cardRadius = isPixel ? 'rounded-none' : 'rounded-2xl';
  const controlRadius = isPixel ? 'rounded-none' : 'rounded-xl';
  const smRadius = isPixel ? 'rounded-none' : 'rounded-lg';
  const panelStyle: React.CSSProperties = isAnime
    ? { borderWidth: '2px', borderColor: '#090d16', boxShadow: '4px 4px 0 #090d16' }
    : isPixel
    ? { borderWidth: '2px', boxShadow: '4px 4px 0 #000000' }
    : {};
  const [mode, setMode] = useState<GameMode>(() => (mp.status === 'connected' ? 'wifi' : 'ai'));
  const [state, setState] = useState<TavlaState>(() => createInitialState('white'));
  const [scores, setScores] = useState<Record<Player, number>>({ white: 0, black: 0 });
  const [turnSnapshots, setTurnSnapshots] = useState<TavlaState[]>([]);
  const [selectedFrom, setSelectedFrom] = useState<MoveSource | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [rollNonce, setRollNonce] = useState(0);
  const [isPassingTurn, setIsPassingTurn] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [lastMove, setLastMove] = useState<LastMoveState | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const rollIdRef = useRef(0);
  const moveIdRef = useRef(0);
  const animatedMoveIdRef = useRef(0);
  const activeAnimationsRef = useRef<Array<{ cancel: () => void }>>([]);
  const lastStarterRef = useRef<Player>('white');
  const timersRef = useRef<number[]>([]);
  const gameEpochRef = useRef(0);
  const prevConnectedRef = useRef(mp.status === 'connected');
  const scoresRef = useRef(scores);
  scoresRef.current = scores;
  const stateRef = useRef(state);
  stateRef.current = state;

  const cancelActiveAnimations = useCallback(() => {
    for (const anim of activeAnimationsRef.current) {
      anim.cancel();
    }
    activeAnimationsRef.current = [];
  }, []);

  const measureZoneCenter = useCallback((zoneKey: string): { x: number; y: number } | null => {
    const root = boardRef.current;
    if (!root) return null;
    const zoneEl = root.querySelector<HTMLElement>(getZoneSelector(zoneKey));
    if (!zoneEl) return null;
    const topPiece = zoneEl.querySelector<HTMLElement>('[data-tavla-top="true"]');
    const rect = (topPiece ?? zoneEl).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return getRectCenter(rect);
  }, []);

  const recordMoveAnimation = useCallback(
    (from: MoveSource, to: MoveTarget, player: Player, hit?: boolean) => {
      const fromZone = getSourceZoneKey(from, player);
      const toZone = getTargetZoneKey(to, player);
      const fromCenter = measureZoneCenter(fromZone);
      const hitFromCenter = hit ? measureZoneCenter(toZone) : null;
      moveIdRef.current += 1;
      setLastMove({
        id: moveIdRef.current,
        from,
        to,
        player,
        hit,
        fromCenter,
        hitFromCenter,
      });
    },
    [measureZoneCenter]
  );

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimers();
      cancelActiveAnimations();
    };
  }, [clearScheduledTimers, cancelActiveAnimations]);

  useLayoutEffect(() => {
    if (!lastMove || lastMove.id === animatedMoveIdRef.current) return;
    animatedMoveIdRef.current = lastMove.id;

    cancelActiveAnimations();

    const root = boardRef.current;
    if (!root) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const animatePieceGlide = (
      fromCenter: { x: number; y: number } | null | undefined,
      fromZoneKey: string,
      toZoneKey: string
    ) => {
      const toZoneEl = root.querySelector<HTMLElement>(getZoneSelector(toZoneKey));
      if (!toZoneEl) return;
      const targetPieceEl = toZoneEl.querySelector<HTMLElement>('[data-tavla-top="true"]');
      if (!targetPieceEl) return;

      let startCenter = fromCenter ?? null;
      if (!startCenter) {
        const fromZoneEl = root.querySelector<HTMLElement>(getZoneSelector(fromZoneKey));
        if (!fromZoneEl) return;
        const fromRect = fromZoneEl.getBoundingClientRect();
        if (fromRect.width === 0 && fromRect.height === 0) return;
        startCenter = getRectCenter(fromRect);
      }

      const endRect = targetPieceEl.getBoundingClientRect();
      if (endRect.width === 0 && endRect.height === 0) return;
      const endCenter = getRectCenter(endRect);

      const dx = startCenter.x - endCenter.x;
      const dy = startCenter.y - endCenter.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      targetPieceEl.style.setProperty('--glide-x', `${dx}px`);
      targetPieceEl.style.setProperty('--glide-y', `${dy}px`);

      toZoneEl.style.zIndex = '40';
      targetPieceEl.style.zIndex = '50';

      const restoreStyles = () => {
        toZoneEl.style.removeProperty('z-index');
        targetPieceEl.style.removeProperty('z-index');
      };

      if (typeof targetPieceEl.animate === 'function') {
        const anim = targetPieceEl.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(1.1)` },
            { transform: `translate3d(${dx * 0.28}px, ${dy * 0.28}px, 0) scale(1.14)`, offset: 0.48 },
            { transform: 'translate3d(0, 0, 0) scale(0.97)', offset: 0.88 },
            { transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          {
            duration: 260,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'none',
          }
        );
        const entry = {
          cancel: () => {
            anim.cancel();
            restoreStyles();
          },
        };
        anim.onfinish = () => {
          restoreStyles();
          activeAnimationsRef.current = activeAnimationsRef.current.filter((a) => a !== entry);
        };
        anim.oncancel = () => {
          restoreStyles();
        };
        activeAnimationsRef.current.push(entry);
      } else {
        targetPieceEl.classList.remove('animate-piece-glide');
        void targetPieceEl.offsetWidth;
        targetPieceEl.classList.add('animate-piece-glide');
        const timerId = window.setTimeout(() => {
          targetPieceEl.classList.remove('animate-piece-glide');
          restoreStyles();
        }, 270);
        activeAnimationsRef.current.push({
          cancel: () => {
            window.clearTimeout(timerId);
            targetPieceEl.classList.remove('animate-piece-glide');
            restoreStyles();
          },
        });
      }
    };

    const fromZoneKey = getSourceZoneKey(lastMove.from, lastMove.player);
    const toZoneKey = getTargetZoneKey(lastMove.to, lastMove.player);
    animatePieceGlide(lastMove.fromCenter, fromZoneKey, toZoneKey);

    if (lastMove.hit) {
      const opponent = getOpponent(lastMove.player);
      animatePieceGlide(lastMove.hitFromCenter, toZoneKey, `bar-${opponent}`);
    }
  }, [lastMove, cancelActiveAnimations]);

  // Switch automatically to wifi when a connection completes
  useEffect(() => {
    const connectedNow = mp.status === 'connected';
    if (connectedNow && !prevConnectedRef.current) {
      clearScheduledTimers();
      cancelActiveAnimations();
      gameEpochRef.current += 1;
      lastStarterRef.current = 'white';
      const fresh = createInitialState('white');
      setMode('wifi');
      setState(fresh);
      setScores({ white: 0, black: 0 });
      setTurnSnapshots([]);
      setSelectedFrom(null);
      setLastMove(null);
      setIsRolling(false);
      setIsPassingTurn(false);
      setNotification('WiFi bağlantısı kuruldu! Beyaz (Kurucu) başlar.');
    }
    prevConnectedRef.current = connectedNow;
  }, [mp.status, clearScheduledTimers, cancelActiveAnimations]);

  const myWifiColor: Player = mp.isHost ? 'white' : 'black';

  const canHumanAct = useMemo(() => {
    if (state.winner !== null || isRolling || isPassingTurn) return false;
    if (mode === 'wifi') {
      return mp.status === 'connected' && state.turn === myWifiColor;
    }
    if (mode === 'ai') {
      return state.turn === 'white';
    }
    return true;
  }, [state.winner, state.turn, isRolling, isPassingTurn, mode, mp.status, myWifiColor]);

  const broadcastWifiState = useCallback(
    (
      nextState: TavlaState,
      nextScores: Record<Player, number>,
      msg?: string | null,
      rollId?: number
    ) => {
      if (mode !== 'wifi' || mp.status !== 'connected') return;
      const payload: TavlaSyncPayload = {
        state: nextState,
        scores: nextScores,
        notification: msg ?? null,
        rollId,
      };
      mp.send({
        type: 'state',
        gameId: 'tavla',
        payload,
        sender: mp.myName,
        ts: Date.now(),
      });
    },
    [mode, mp]
  );

  // Subscribe to incoming WiFi messages
  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsubscribe = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== 'tavla') return;
      if (msg.type === 'state' || msg.type === 'restart') {
        if (!isTavlaSyncPayload(msg.payload)) return;
        clearScheduledTimers();
        const incoming = msg.payload;
        const nextState = cloneState(incoming.state);

        if (msg.type === 'restart') {
          cancelActiveAnimations();
          gameEpochRef.current += 1;
          lastStarterRef.current = nextState.turn;
          setLastMove(null);
        } else {
          const inferred = inferSingleMoveFromDiff(stateRef.current, nextState);
          if (inferred) {
            recordMoveAnimation(inferred.from, inferred.to, inferred.player, inferred.hit);
          } else {
            setLastMove(null);
          }
        }

        setState(nextState);
        setScores({ ...incoming.scores });
        setTurnSnapshots([]);
        setSelectedFrom(null);
        setIsPassingTurn(false);
        setNotification(incoming.notification ?? null);

        if (incoming.rollId !== undefined && incoming.rollId !== rollIdRef.current) {
          rollIdRef.current = incoming.rollId;
          setRollNonce((n) => n + 1);
          setIsRolling(true);
          scheduleTimer(() => setIsRolling(false), 460);
        } else {
          setIsRolling(false);
        }
      }
    });
    return unsubscribe;
  }, [mode, mp, clearScheduledTimers, scheduleTimer, cancelActiveAnimations, recordMoveAnimation]);

  // Compute legal moves & valid targets for current selection
  const allLegalMoves = useMemo(() => {
    if (!canHumanAct || state.dice === null || state.remainingDice.length === 0) return [];
    return getLegalMoves(state);
  }, [canHumanAct, state]);

  const movableSources = useMemo(() => {
    const set = new Set<MoveSource>();
    for (const m of allLegalMoves) {
      set.add(m.from);
    }
    return set;
  }, [allLegalMoves]);

  const validTargetsForSelection = useMemo(() => {
    const set = new Set<MoveTarget>();
    if (!canHumanAct || selectedFrom === null) return set;
    for (const m of getLegalMovesFrom(state, selectedFrom)) {
      set.add(m.to);
    }
    return set;
  }, [canHumanAct, selectedFrom, state]);

  // Auto-select bar when player has checkers on the bar and legal moves exist
  useEffect(() => {
    if (!canHumanAct || state.dice === null || state.remainingDice.length === 0) {
      return;
    }
    if (state.bar[state.turn] > 0 && movableSources.has('bar')) {
      setSelectedFrom('bar');
    }
  }, [canHumanAct, state.dice, state.remainingDice.length, state.bar, state.turn, movableSources]);

  const resetGame = useCallback(
    (resetScores: boolean) => {
      clearScheduledTimers();
      cancelActiveAnimations();
      gameEpochRef.current += 1;
      const nextStarter: Player = resetScores
        ? 'white'
        : lastStarterRef.current === 'white'
        ? 'black'
        : 'white';
      lastStarterRef.current = nextStarter;
      const fresh = createInitialState(nextStarter);
      const nextScores = resetScores ? { white: 0, black: 0 } : scores;
      setState(fresh);
      if (resetScores) setScores(nextScores);
      setTurnSnapshots([]);
      setSelectedFrom(null);
      setLastMove(null);
      setIsRolling(false);
      setIsPassingTurn(false);
      const msg = resetScores
        ? 'Yeni maç başlatıldı. Beyaz başlar.'
        : `Yeni el başlatıldı. ${playerNameTr(nextStarter)} başlar.`;
      setNotification(msg);

      if (mode === 'wifi' && mp.status === 'connected') {
        const payload: TavlaSyncPayload = {
          state: fresh,
          scores: nextScores,
          notification: msg,
        };
        mp.send({
          type: 'restart',
          gameId: 'tavla',
          payload,
          sender: mp.myName,
          ts: Date.now(),
        });
      }
    },
    [clearScheduledTimers, cancelActiveAnimations, mode, mp, scores]
  );

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      onOpenWifi();
      return;
    }
    clearScheduledTimers();
    cancelActiveAnimations();
    gameEpochRef.current += 1;
    lastStarterRef.current = 'white';
    setMode(nextMode);
    setState(createInitialState('white'));
    setScores({ white: 0, black: 0 });
    setTurnSnapshots([]);
    setSelectedFrom(null);
    setLastMove(null);
    setIsRolling(false);
    setIsPassingTurn(false);
    setNotification(
      nextMode === 'ai'
        ? 'Yapay Zeka modu seçildi.'
        : nextMode === 'local'
        ? 'Aynı cihazda 2 kişilik mod seçildi.'
        : 'WiFi modu aktif.'
    );
  };

  const passTurnNow = useCallback(
    (baseState: TavlaState, currentScores: Record<Player, number>, msg: string) => {
      const nextTurn = getOpponent(baseState.turn);
      const passed: TavlaState = {
        ...cloneState(baseState),
        turn: nextTurn,
        dice: null,
        remainingDice: [],
      };
      setState(passed);
      setTurnSnapshots([]);
      setSelectedFrom(null);
      setIsPassingTurn(false);
      setNotification(msg);
      broadcastWifiState(passed, currentScores, msg);
    },
    [broadcastWifiState]
  );

  const handleRollDice = () => {
    if (!canHumanAct || state.dice !== null) return;
    const epoch = gameEpochRef.current;
    setRollNonce((n) => n + 1);
    setIsRolling(true);
    setSelectedFrom(null);

    const { state: rolled, hasMoves } = startTurnWithRoll(state);
    rollIdRef.current += 1;
    const currentRollId = rollIdRef.current;

    const diceText = `${rolled.dice?.[0]}-${rolled.dice?.[1]}`;
    const rollMsg = hasMoves
      ? `${playerNameTr(rolled.turn)} ${diceText} attı.`
      : `${playerNameTr(rolled.turn)} ${diceText} attı, yasal hamle yok — sıra ${playerNameTr(
          getOpponent(rolled.turn)
        )}'a geçiyor.`;

    setState(rolled);
    setTurnSnapshots([]);
    setNotification(rollMsg);
    broadcastWifiState(rolled, scores, rollMsg, currentRollId);

    scheduleTimer(() => {
      if (gameEpochRef.current !== epoch) return;
      setIsRolling(false);

      if (!hasMoves) {
        setIsPassingTurn(true);
        scheduleTimer(() => {
          if (gameEpochRef.current !== epoch) return;
          const autoMsg = `${playerNameTr(rolled.turn)} (${diceText}) için yasal hamle yok — sıra ${playerNameTr(
            getOpponent(rolled.turn)
          )}'a geçti.`;
          passTurnNow(rolled, scores, autoMsg);
        }, 1000);
      }
    }, 460);
  };

  const executeHumanMove = (from: MoveSource, to: MoveTarget) => {
    if (!canHumanAct || state.dice === null) return;
    const move = findLegalMove(state, from, to);
    if (!move) return;

    const epoch = gameEpochRef.current;
    const snapshot = cloneState(state);
    const nextState = applySingleMove(state, move);

    recordMoveAnimation(move.from, move.to, state.turn, move.hit);
    setTurnSnapshots((prev) => [...prev, snapshot]);
    setState(nextState);
    setSelectedFrom(null);

    if (nextState.winner !== null) {
      const winner = nextState.winner;
      const nextScores: Record<Player, number> = {
        ...scores,
        [winner]: scores[winner] + nextState.winPoints,
      };
      setScores(nextScores);
      setTurnSnapshots([]);
      const winMsg =
        nextState.winType === 'mars'
          ? `${playerNameTr(winner)} MARS ile kazandı! (+2 Puan)`
          : `${playerNameTr(winner)} eli kazandı! (+1 Puan)`;
      setNotification(winMsg);
      broadcastWifiState(nextState, nextScores, winMsg);
      return;
    }

    if (nextState.remainingDice.length > 0) {
      const nextLegal = getLegalMoves(nextState);
      if (nextLegal.length === 0) {
        const blockedMsg = `${playerNameTr(nextState.turn)} için kalan zar (${nextState.remainingDice.join(
          ', '
        )}) ile hamle kalmadı — sıra ${playerNameTr(getOpponent(nextState.turn))}'a geçiyor.`;
        setNotification(blockedMsg);
        broadcastWifiState(nextState, scores, blockedMsg);
        setIsPassingTurn(true);
        scheduleTimer(() => {
          if (gameEpochRef.current !== epoch) return;
          passTurnNow(
            nextState,
            scores,
            `${playerNameTr(nextState.turn)} kalan zarı oynayamadı — sıra ${playerNameTr(
              getOpponent(nextState.turn)
            )}'a geçti.`
          );
        }, 1050);
        return;
      }
      const moveNote = move.hit
        ? `${playerNameTr(nextState.turn)} rakip pulu kırdı!`
        : null;
      setNotification(moveNote);
      broadcastWifiState(nextState, scores, moveNote);
    } else {
      const doneNote = 'Tüm zarlar kullanıldı. Turu bitirebilir veya geri alabilirsiniz.';
      setNotification(doneNote);
      broadcastWifiState(nextState, scores, doneNote);
    }
  };

  const handleUndo = () => {
    if (!canHumanAct || turnSnapshots.length === 0) return;
    const prev = turnSnapshots[turnSnapshots.length - 1];
    const nextSnapshots = turnSnapshots.slice(0, -1);
    const inferred = inferSingleMoveFromDiff(state, prev);
    if (inferred) {
      recordMoveAnimation(inferred.from, inferred.to, inferred.player, inferred.hit);
    } else {
      setLastMove(null);
    }
    setTurnSnapshots(nextSnapshots);
    setState(prev);
    setSelectedFrom(null);
    const msg = 'Son hamle geri alındı.';
    setNotification(msg);
    broadcastWifiState(prev, scores, msg);
  };

  const handleEndTurn = () => {
    if (!canHumanAct || state.dice === null || state.remainingDice.length > 0) return;
    const nextPlayer = getOpponent(state.turn);
    passTurnNow(state, scores, `Sıra ${playerNameTr(nextPlayer)}'a geçti.`);
  };

  // AI Turn orchestration
  useEffect(() => {
    if (mode !== 'ai' || state.turn !== 'black' || state.winner !== null) {
      return;
    }
    const epoch = gameEpochRef.current;

    const rollStartTimer = window.setTimeout(() => {
      if (gameEpochRef.current !== epoch) return;
      const currentState = stateRef.current;
      if (currentState.turn !== 'black' || currentState.dice !== null || currentState.winner !== null) {
        return;
      }

      setRollNonce((n) => n + 1);
      setIsRolling(true);
      const { state: rolled, hasMoves } = startTurnWithRoll(currentState);
      const diceText = `${rolled.dice?.[0]}-${rolled.dice?.[1]}`;
      setState(rolled);
      setNotification(`Yapay Zeka ${diceText} attı.`);

      const settleTimer = window.setTimeout(() => {
        if (gameEpochRef.current !== epoch) return;
        setIsRolling(false);

        if (!hasMoves) {
          setIsPassingTurn(true);
          const noMoveTimer = window.setTimeout(() => {
            if (gameEpochRef.current !== epoch) return;
            passTurnNow(
              rolled,
              scoresRef.current,
              `Yapay Zeka (${diceText}) için hamle yok — sıra Beyaz'a geçti.`
            );
          }, 1050);
          timersRef.current.push(noMoveTimer);
          return;
        }

        const aiMoves = chooseAiMoveSequence(rolled);
        let cur = rolled;

        aiMoves.forEach((mv, idx) => {
          const stepTimer = window.setTimeout(() => {
            if (gameEpochRef.current !== epoch) return;
            const movingPlayer = cur.turn;
            recordMoveAnimation(mv.from, mv.to, movingPlayer, mv.hit);
            cur = applySingleMove(cur, mv);
            setState(cloneState(cur));

            if (cur.winner !== null) {
              const winner = cur.winner;
              setScores((prevScores) => ({
                ...prevScores,
                [winner]: prevScores[winner] + cur.winPoints,
              }));
              setNotification(
                cur.winType === 'mars'
                  ? 'Yapay Zeka MARS ile kazandı! (+2 Puan)'
                  : 'Yapay Zeka eli kazandı! (+1 Puan)'
              );
              return;
            }

            if (idx === aiMoves.length - 1) {
              const endTimer = window.setTimeout(() => {
                if (gameEpochRef.current !== epoch) return;
                const hadPartial = cur.remainingDice.length > 0;
                const endMsg = hadPartial
                  ? `Yapay Zeka (${diceText}) hamlelerini tamamladı (kalan zar oynanamadı) — sıra Beyaz'da.`
                  : "Yapay Zeka hamlesini tamamladı — sıra Beyaz'da.";
                setState({
                  ...cloneState(cur),
                  turn: 'white',
                  dice: null,
                  remainingDice: [],
                });
                setNotification(endMsg);
              }, 420);
              timersRef.current.push(endTimer);
            }
          }, 460 * (idx + 1));
          timersRef.current.push(stepTimer);
        });
      }, 460);
      timersRef.current.push(settleTimer);
    }, 420);
    timersRef.current.push(rollStartTimer);

    return () => {
      clearScheduledTimers();
    };
  }, [mode, state.turn, state.winner, clearScheduledTimers, passTurnNow, recordMoveAnimation]);

  const handlePointClick = (point: number) => {
    if (!canHumanAct || state.dice === null) return;

    if (selectedFrom !== null && validTargetsForSelection.has(point)) {
      executeHumanMove(selectedFrom, point);
      return;
    }

    if (selectedFrom === point) {
      setSelectedFrom(null);
      return;
    }

    if (movableSources.has(point)) {
      setSelectedFrom(point);
    }
  };

  const handleBarClick = () => {
    if (!canHumanAct || state.dice === null) return;
    if (state.bar[state.turn] === 0) return;
    if (movableSources.has('bar')) {
      setSelectedFrom((prev) => (prev === 'bar' ? null : 'bar'));
    }
  };

  const handleBearOffClick = (trayOwner: Player) => {
    if (!canHumanAct || state.dice === null) return;
    if (trayOwner !== state.turn) return;
    if (selectedFrom !== null && validTargetsForSelection.has('off')) {
      executeHumanMove(selectedFrom, 'off');
    }
  };

  const whitePip = getPipCount(state, 'white');
  const blackPip = getPipCount(state, 'black');

  const whiteDisplayName =
    mode === 'wifi'
      ? mp.isHost
        ? mp.myName || 'Sen (Beyaz)'
        : mp.peerName || 'Kurucu (Beyaz)'
      : mode === 'ai'
      ? 'Sen (Beyaz)'
      : 'Oyuncu 1 (Beyaz)';

  const blackDisplayName =
    mode === 'wifi'
      ? mp.isHost
        ? mp.peerName || 'Misafir (Siyah)'
        : mp.myName || 'Sen (Siyah)'
      : mode === 'ai'
      ? 'Yapay Zeka (Siyah)'
      : 'Oyuncu 2 (Siyah)';

  // Compute which dice have been used for display
  const displayedDice = useMemo(() => {
    if (!state.dice) return [];
    const [d1, d2] = state.dice;
    const rem = [...state.remainingDice];
    if (d1 === d2) {
      // Show 4 dice slots for doubles
      const usedCount = 4 - rem.length;
      return [0, 1, 2, 3].map((i) => ({
        value: d1,
        used: i < usedCount,
      }));
    }
    const items: Array<{ value: number; used: boolean }> = [];
    for (const d of [d1, d2]) {
      const idx = rem.indexOf(d);
      if (idx !== -1) {
        rem.splice(idx, 1);
        items.push({ value: d, used: false });
      } else {
        items.push({ value: d, used: true });
      }
    }
    return items;
  }, [state.dice, state.remainingDice]);

  const renderPoint = (point: number, isTop: boolean) => {
    const val = state.points[point] ?? 0;
    const owner: Player | null = val > 0 ? 'white' : val < 0 ? 'black' : null;
    const count = Math.abs(val);
    const isSelected = selectedFrom === point;
    const isTarget = validTargetsForSelection.has(point);
    const isMovable = canHumanAct && movableSources.has(point);
    const isDarkTriangle = point % 2 === 1;

    const visibleCount = Math.min(count, 5);
    const overflowCount = count > 5 ? count : undefined;

    return (
      <button
        key={point}
        type="button"
        data-tavla-zone={`point-${point}`}
        onClick={() => handlePointClick(point)}
        aria-label={`Hane ${point}`}
        className={`relative flex-1 min-w-0 h-36 sm:h-44 md:h-52 flex flex-col items-center select-none group focus:outline-none ${
          isTop ? 'justify-start pt-0.5' : 'justify-end pb-0.5'
        } ${isTarget || isMovable ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {/* Triangle SVG */}
        <svg
          viewBox="0 0 100 220"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <polygon
            points={isTop ? '4,0 96,0 50,206' : '4,220 96,220 50,14'}
            fill={isDarkTriangle ? theme.board.pointA : theme.board.pointB}
            fillOpacity={isTarget ? 0.92 : isSelected ? 0.95 : 1}
            stroke={
              isTarget
                ? theme.board.accent
                : isSelected
                ? theme.board.highlight
                : isAnime
                ? '#090d16'
                : isPixel
                ? '#000000'
                : 'rgba(0,0,0,0.28)'
            }
            strokeWidth={
              isTarget || isSelected
                ? isAnime
                  ? '4.5'
                  : '3.5'
                : isAnime
                ? '3'
                : isPixel
                ? '2.5'
                : '1.5'
            }
          />
        </svg>

        {/* Point Number Label */}
        <span
          className={`absolute ${
            isTop ? '-top-4 sm:-top-5' : '-bottom-4 sm:-bottom-5'
          } text-[9px] sm:text-[10px] font-semibold tracking-tight text-amber-100/80 pointer-events-none`}
        >
          {point}
        </span>

        {/* Checkers Stack */}
        <div
          className={`relative z-10 flex items-center ${
            isTop ? 'flex-col' : 'flex-col-reverse'
          } ${count >= 5 ? '-space-y-1.5 sm:-space-y-1' : 'gap-0.5'}`}
        >
          {owner &&
            Array.from({ length: visibleCount }, (_, idx) => {
              const isTopChecker = idx === visibleCount - 1;
              const isGlideTarget =
                isTopChecker &&
                lastMove !== null &&
                lastMove.to === point &&
                lastMove.player === owner;
              return (
                <CheckerDisc
                  key={`${owner}-${idx}`}
                  player={owner}
                  selected={isSelected && isTopChecker}
                  badge={isTopChecker ? overflowCount : undefined}
                  isTop={isTopChecker}
                  suppressDrop={isGlideTarget}
                />
              );
            })}
        </div>

        {/* Movable source subtle dot */}
        {isMovable && !isSelected && !isTarget && (
          <span
            className={`absolute ${
              isTop ? 'bottom-2' : 'top-2'
            } w-1.5 h-1.5 ${isPixel ? 'rounded-none' : 'rounded-full'} pointer-events-none`}
            style={{ backgroundColor: theme.board.highlight }}
          />
        )}

        {/* Legal target indicator */}
        {isTarget && (
          <div
            className={`absolute z-20 ${
              isTop ? 'bottom-2 sm:bottom-3' : 'top-2 sm:top-3'
            } w-5 h-5 sm:w-6 sm:h-6 ${
              isPixel ? 'rounded-none' : 'rounded-full'
            } border-2 border-white animate-valid-pulse pointer-events-none`}
            style={{
              backgroundColor: theme.board.accent,
              boxShadow: `0 0 0 2px rgba(0,0,0,0.55), 0 0 12px ${theme.board.accent}`,
            }}
          />
        )}
      </button>
    );
  };

  return (
    <div
      className="min-h-dvh w-full text-slate-100 flex flex-col items-center px-2 sm:px-4 py-2 sm:py-4 safe-top safe-bottom"
      style={{ fontFamily: theme.fontBody }}
    >
      <div className="w-full max-w-5xl flex flex-col gap-2.5 sm:gap-3">
        {/* Top Header */}
        <header
          className={`flex flex-wrap items-center justify-between gap-2 bg-slate-900/75 backdrop-blur-md border border-white/10 ${cardRadius} px-3 py-2 shadow-lg`}
          style={panelStyle}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${controlRadius} bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium transition cursor-pointer`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Geri</span>
            </button>
            <div>
              <h1
                className="text-base sm:text-lg font-bold tracking-tight text-amber-200 leading-tight"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Türk Tavlası
              </h1>
              <p className="text-[11px] text-slate-400 leading-none hidden sm:block">
                Klasik 24 Hane • Vido Yok • Mars 2 Puan
              </p>
            </div>
          </div>

          {/* Mode Selector & WiFi CTA */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className={`inline-flex items-center bg-slate-950/80 p-1 ${controlRadius} border border-white/10`}>
              <button
                type="button"
                onClick={() => handleModeChange('ai')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 ${smRadius} text-xs font-semibold transition cursor-pointer ${
                  mode === 'ai'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Yapay Zeka</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('local')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 ${smRadius} text-xs font-semibold transition cursor-pointer ${
                  mode === 'local'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>2 Kişi</span>
              </button>
              {mp.status === 'connected' && (
                <button
                  type="button"
                  onClick={() => handleModeChange('wifi')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 ${smRadius} text-xs font-semibold transition cursor-pointer ${
                    mode === 'wifi'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>WiFi</span>
                </button>
              )}
            </div>

            {mp.status !== 'connected' && (
              <button
                type="button"
                onClick={onOpenWifi}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 ${controlRadius} bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow transition cursor-pointer`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>WiFi ile Oyna</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 ${controlRadius} bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-xs font-semibold transition cursor-pointer`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Kurallar</span>
              {showRules ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Collapsible Rules Box */}
        {showRules && (
          <section
            className={`animate-pop bg-slate-900/90 border border-amber-500/30 ${cardRadius} p-3.5 sm:p-4 text-xs sm:text-sm text-slate-200 shadow-xl`}
            style={panelStyle}
          >
            <h2 className="font-bold text-amber-300 mb-2 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              Türk Tavlası Kural Özeti
            </h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 list-disc list-inside text-slate-300">
              <li>
                <strong className="text-white">Dizilim ve Yön:</strong> 24 hane, 15&apos;er pul.
                Beyaz 24→1 yönünde (evi 1-6), Siyah 1→24 yönünde (evi 19-24) ilerler.
              </li>
              <li>
                <strong className="text-white">Zarlar ve Çift:</strong> 2 zar atılır; çift
                gelirse 4 hamle hakkı kazanılır. Vido küpü yoktur.
              </li>
              <li>
                <strong className="text-white">Zorunlu Zar:</strong> Mümkünse iki zar da oynanır.
                Yalnızca bir zar oynanabiliyorsa ve ikisi de tek başına mümkünse büyük zar
                zorunludur. Hamle yoksa sıra otomatik geçer.
              </li>
              <li>
                <strong className="text-white">Kırma ve Bar:</strong> Rakibin tek puluna (blot)
                konulursa pul kırılır ve bar&apos;a gider. Bar&apos;daki pul rakibin evine girmeden
                diğer pullar oynanamaz.
              </li>
              <li>
                <strong className="text-white">Pul Toplama:</strong> Tüm pullar kendi evinizdeyken
                zar değerine eşit haneden veya daha büyük zarla en uzaktaki puldan toplanır.
              </li>
              <li>
                <strong className="text-white">Puanlama:</strong> Normal galibiyet 1 puan; Mars
                (rakip hiç pul toplayamadan ya da bar/evde pulu varken bitirme) 2 puan.
              </li>
            </ul>
          </section>
        )}

        {/* Score & Player Status Strip */}
        <div className="grid grid-cols-2 gap-2">
          {/* White Card */}
          <div
            className={`flex items-center justify-between gap-2 ${cardRadius} px-3 py-2 border transition ${
              state.turn === 'white' && !state.winner
                ? 'bg-amber-500/15 border-amber-400/60 shadow-[0_0_15px_rgba(251,191,36,0.18)]'
                : 'bg-slate-900/70 border-white/10'
            }`}
            style={{
              ...(state.turn === 'white' && !state.winner
                ? { borderColor: theme.board.highlight }
                : isAnime
                ? { borderColor: '#090d16' }
                : {}),
              ...(isAnime ? { borderWidth: '2px', boxShadow: '4px 4px 0 #090d16' } : {}),
              ...(isPixel ? { borderWidth: '2px', boxShadow: '4px 4px 0 #000000' } : {}),
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-5 h-5 sm:w-6 sm:h-6 ${
                  isPixel ? 'rounded-sm border-2' : isAnime ? 'rounded-full border-2' : 'rounded-full border'
                } shrink-0 shadow`}
                style={{
                  backgroundColor: theme.board.pieceLightBg,
                  borderColor: isAnime ? '#090d16' : theme.board.pieceLightBorder,
                }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-bold truncate">{whiteDisplayName}</span>
                  {state.turn === 'white' && !state.winner && (
                    <span
                      className={`w-2 h-2 ${isPixel ? 'rounded-none' : 'rounded-full'} animate-pulse shrink-0`}
                      style={{ backgroundColor: theme.board.accent }}
                    />
                  )}
                </div>
                <div className="text-[10px] sm:text-xs text-slate-400">
                  Pip: {whitePip} • Toplanan: {state.off.white}/15
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-extrabold text-amber-300 leading-none">
                {scores.white}
              </div>
              <div className="text-[10px] text-slate-400">Puan</div>
            </div>
          </div>

          {/* Black Card */}
          <div
            className={`flex items-center justify-between gap-2 ${cardRadius} px-3 py-2 border transition ${
              state.turn === 'black' && !state.winner
                ? 'bg-amber-500/15 border-amber-400/60 shadow-[0_0_15px_rgba(251,191,36,0.18)]'
                : 'bg-slate-900/70 border-white/10'
            }`}
            style={{
              ...(state.turn === 'black' && !state.winner
                ? { borderColor: theme.board.highlight }
                : isAnime
                ? { borderColor: '#090d16' }
                : {}),
              ...(isAnime ? { borderWidth: '2px', boxShadow: '4px 4px 0 #090d16' } : {}),
              ...(isPixel ? { borderWidth: '2px', boxShadow: '4px 4px 0 #000000' } : {}),
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-5 h-5 sm:w-6 sm:h-6 ${
                  isPixel ? 'rounded-sm border-2' : isAnime ? 'rounded-full border-2' : 'rounded-full border'
                } shrink-0 shadow`}
                style={{
                  backgroundColor: theme.board.pieceDarkBg,
                  borderColor: isAnime ? '#090d16' : theme.board.pieceDarkBorder,
                }}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-bold truncate">{blackDisplayName}</span>
                  {state.turn === 'black' && !state.winner && (
                    <span
                      className={`w-2 h-2 ${isPixel ? 'rounded-none' : 'rounded-full'} animate-pulse shrink-0`}
                      style={{ backgroundColor: theme.board.accent }}
                    />
                  )}
                </div>
                <div className="text-[10px] sm:text-xs text-slate-400">
                  Pip: {blackPip} • Toplanan: {state.off.black}/15
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-extrabold text-amber-300 leading-none">
                {scores.black}
              </div>
              <div className="text-[10px] text-slate-400">Puan</div>
            </div>
          </div>
        </div>

        {/* Notification Banner */}
        {notification && (
          <div
            className={`flex items-center gap-2 px-3 py-1.5 ${controlRadius} bg-slate-900/80 border border-emerald-400/25 text-xs sm:text-sm text-emerald-100 shadow`}
            style={panelStyle}
          >
            <AlertCircle className="w-4 h-4 shrink-0" style={{ color: theme.board.accent }} />
            <span className="truncate">{notification}</span>
          </div>
        )}

        {/* Backgammon Board */}
        <div
          className={`${
            isPixel
              ? 'rounded-none border-4'
              : isAnime
              ? 'rounded-2xl sm:rounded-3xl border-[3px]'
              : 'rounded-2xl sm:rounded-3xl border-2'
          } p-2.5 sm:p-4 shadow-2xl`}
          style={{
            backgroundColor: theme.board.frameBg,
            borderColor: theme.board.frameBorder,
            ...(isAnime ? { boxShadow: '6px 6px 0 #090d16' } : {}),
            ...(isPixel ? { boxShadow: '6px 6px 0 #000000' } : {}),
          }}
        >
          <div ref={boardRef} className="flex items-stretch gap-1.5 sm:gap-2.5">
            {/* Main Felt Playfield */}
            <div
              className={`flex-1 ${
                isPixel
                  ? 'rounded-none border-[3px]'
                  : isAnime
                  ? 'rounded-xl border-[3px]'
                  : 'rounded-xl border-2'
              } shadow-inner px-1 sm:px-2 py-5 sm:py-6 flex flex-col justify-between gap-4 sm:gap-6 relative`}
              style={{
                backgroundColor: theme.board.feltBg,
                borderColor: theme.board.frameBorder,
              }}
            >
              {/* Top Row: 13..18 | Bar | 19..24 */}
              <div className="flex items-stretch gap-1 sm:gap-2">
                <div className="flex-1 flex items-stretch gap-0.5 sm:gap-1">
                  {TOP_LEFT_POINTS.map((p) => renderPoint(p, true))}
                </div>
                <div className="w-7 sm:w-10 shrink-0" />
                <div className="flex-1 flex items-stretch gap-0.5 sm:gap-1">
                  {TOP_RIGHT_POINTS.map((p) => renderPoint(p, true))}
                </div>
              </div>

              {/* Bottom Row: 12..7 | Bar | 6..1 */}
              <div className="flex items-stretch gap-1 sm:gap-2">
                <div className="flex-1 flex items-stretch gap-0.5 sm:gap-1">
                  {BOTTOM_LEFT_POINTS.map((p) => renderPoint(p, false))}
                </div>
                <div className="w-7 sm:w-10 shrink-0" />
                <div className="flex-1 flex items-stretch gap-0.5 sm:gap-1">
                  {BOTTOM_RIGHT_POINTS.map((p) => renderPoint(p, false))}
                </div>
              </div>

              {/* Center Bar Overlay Column */}
              <button
                type="button"
                onClick={handleBarClick}
                aria-label="Bar Alanı"
                className={`absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-8 sm:w-11 ${
                  isAnime || isPixel ? 'border-x-[3px]' : 'border-x-2'
                } flex flex-col items-center justify-between py-3 sm:py-4 z-20 transition ${
                  canHumanAct && state.bar[state.turn] > 0 && movableSources.has('bar')
                    ? 'cursor-pointer'
                    : 'cursor-default'
                }`}
                style={{
                  backgroundColor: theme.board.frameBg,
                  borderColor: theme.board.frameBorder,
                  ...(canHumanAct && state.bar[state.turn] > 0 && movableSources.has('bar')
                    ? { boxShadow: `inset 0 0 0 2px ${theme.board.highlight}` }
                    : {}),
                }}
              >
                {/* Black Bar Checkers (Top) */}
                <div
                  data-tavla-zone="bar-black"
                  className="flex flex-col items-center justify-center gap-1 min-h-7 sm:min-h-9 min-w-7 sm:min-w-9"
                >
                  {state.bar.black > 0 && (
                    <CheckerDisc
                      key={`bar-black-${state.bar.black}`}
                      player="black"
                      selected={selectedFrom === 'bar' && state.turn === 'black'}
                      badge={state.bar.black > 1 ? state.bar.black : undefined}
                      isTop
                      suppressDrop={Boolean(lastMove?.hit && lastMove.player === 'white')}
                    />
                  )}
                </div>

                <span className="text-[9px] sm:text-[10px] font-bold tracking-widest uppercase text-amber-200/50 -rotate-90 select-none">
                  BAR
                </span>

                {/* White Bar Checkers (Bottom) */}
                <div
                  data-tavla-zone="bar-white"
                  className="flex flex-col items-center justify-center gap-1 min-h-7 sm:min-h-9 min-w-7 sm:min-w-9"
                >
                  {state.bar.white > 0 && (
                    <CheckerDisc
                      key={`bar-white-${state.bar.white}`}
                      player="white"
                      selected={selectedFrom === 'bar' && state.turn === 'white'}
                      badge={state.bar.white > 1 ? state.bar.white : undefined}
                      isTop
                      suppressDrop={Boolean(lastMove?.hit && lastMove.player === 'black')}
                    />
                  )}
                </div>
              </button>
            </div>

            {/* Bear-Off Tray (Pul Toplama Alanı) */}
            <div className="w-10 sm:w-14 shrink-0 flex flex-col justify-between gap-2">
              {/* Black Bear-Off (Top Right) */}
              <button
                type="button"
                data-tavla-zone="off-black"
                onClick={() => handleBearOffClick('black')}
                aria-label="Siyah Pul Toplama Alanı"
                className={`relative flex-1 ${
                  isPixel ? 'rounded-none border-[3px]' : isAnime ? 'rounded-xl border-[3px]' : 'rounded-xl border-2'
                } flex flex-col items-center justify-between p-1 sm:p-1.5 transition ${
                  state.turn === 'black' && validTargetsForSelection.has('off')
                    ? 'cursor-pointer'
                    : 'cursor-default'
                }`}
                style={
                  state.turn === 'black' && validTargetsForSelection.has('off')
                    ? {
                        backgroundColor: theme.board.feltBg,
                        borderColor: theme.board.accent,
                        boxShadow: `0 0 0 2px ${theme.board.highlight}`,
                      }
                    : {
                        backgroundColor: theme.board.frameBg,
                        borderColor: theme.board.frameBorder,
                      }
                }
              >
                {state.turn === 'black' && validTargetsForSelection.has('off') && (
                  <span
                    className={`absolute top-1.5 right-1.5 w-2.5 h-2.5 ${
                      isPixel ? 'rounded-none' : 'rounded-full'
                    } border border-white animate-valid-pulse pointer-events-none`}
                    style={{
                      backgroundColor: theme.board.accent,
                      boxShadow: `0 0 8px ${theme.board.accent}`,
                    }}
                  />
                )}
                <span className="text-[9px] sm:text-[10px] font-bold text-amber-200/80">
                  {state.off.black}/15
                </span>
                <div className="w-full flex flex-col gap-0.5 items-center my-auto">
                  {Array.from({ length: state.off.black }, (_, i) => {
                    const isTopOff = i === state.off.black - 1;
                    const isGlideTarget =
                      isTopOff && lastMove?.to === 'off' && lastMove.player === 'black';
                    return (
                      <div
                        key={i}
                        data-tavla-top={isTopOff ? 'true' : undefined}
                        className={`w-6 sm:w-9 h-1.5 sm:h-2 ${
                          isGlideTarget ? '' : 'animate-piece-drop'
                        } ${
                          isPixel ? 'rounded-none border-2' : isAnime ? 'rounded-sm border-2' : 'rounded-sm border'
                        }`}
                        style={{
                          backgroundColor: theme.board.pieceDarkBg,
                          borderColor: isAnime ? '#090d16' : theme.board.pieceDarkBorder,
                        }}
                      />
                    );
                  })}
                </div>
                <span className="text-[8px] sm:text-[9px] uppercase tracking-tight text-slate-300/70">
                  Siyah
                </span>
              </button>

              {/* White Bear-Off (Bottom Right) */}
              <button
                type="button"
                data-tavla-zone="off-white"
                onClick={() => handleBearOffClick('white')}
                aria-label="Beyaz Pul Toplama Alanı"
                className={`relative flex-1 ${
                  isPixel ? 'rounded-none border-[3px]' : isAnime ? 'rounded-xl border-[3px]' : 'rounded-xl border-2'
                } flex flex-col items-center justify-between p-1 sm:p-1.5 transition ${
                  state.turn === 'white' && validTargetsForSelection.has('off')
                    ? 'cursor-pointer'
                    : 'cursor-default'
                }`}
                style={
                  state.turn === 'white' && validTargetsForSelection.has('off')
                    ? {
                        backgroundColor: theme.board.feltBg,
                        borderColor: theme.board.accent,
                        boxShadow: `0 0 0 2px ${theme.board.highlight}`,
                      }
                    : {
                        backgroundColor: theme.board.frameBg,
                        borderColor: theme.board.frameBorder,
                      }
                }
              >
                {state.turn === 'white' && validTargetsForSelection.has('off') && (
                  <span
                    className={`absolute bottom-1.5 right-1.5 w-2.5 h-2.5 ${
                      isPixel ? 'rounded-none' : 'rounded-full'
                    } border border-white animate-valid-pulse pointer-events-none`}
                    style={{
                      backgroundColor: theme.board.accent,
                      boxShadow: `0 0 8px ${theme.board.accent}`,
                    }}
                  />
                )}
                <span className="text-[8px] sm:text-[9px] uppercase tracking-tight text-amber-100/70">
                  Beyaz
                </span>
                <div className="w-full flex flex-col-reverse gap-0.5 items-center my-auto">
                  {Array.from({ length: state.off.white }, (_, i) => {
                    const isTopOff = i === state.off.white - 1;
                    const isGlideTarget =
                      isTopOff && lastMove?.to === 'off' && lastMove.player === 'white';
                    return (
                      <div
                        key={i}
                        data-tavla-top={isTopOff ? 'true' : undefined}
                        className={`w-6 sm:w-9 h-1.5 sm:h-2 ${
                          isGlideTarget ? '' : 'animate-piece-drop'
                        } ${
                          isPixel ? 'rounded-none border-2' : isAnime ? 'rounded-sm border-2' : 'rounded-sm border'
                        }`}
                        style={{
                          backgroundColor: theme.board.pieceLightBg,
                          borderColor: isAnime ? '#090d16' : theme.board.pieceLightBorder,
                        }}
                      />
                    );
                  })}
                </div>
                <span className="text-[9px] sm:text-[10px] font-bold text-amber-200/80">
                  {state.off.white}/15
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Action & Dice Control Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 bg-slate-900/80 backdrop-blur-md border border-white/10 ${cardRadius} px-3 sm:px-4 py-2.5 shadow-lg`}
          style={panelStyle}
        >
          {/* Dice Display */}
          <div className="flex items-center gap-2 sm:gap-3">
            {state.dice ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {displayedDice.map((d, idx) => (
                  <DieFace
                    key={`${rollNonce}-${idx}`}
                    value={d.value}
                    used={d.used}
                    rolling={isRolling}
                    player={state.turn}
                  />
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400">
                <Dices className="w-5 h-5 text-amber-400/80" />
                <span>
                  {state.winner
                    ? 'El tamamlandı'
                    : mode === 'ai' && state.turn === 'black'
                    ? 'Yapay Zeka zar atıyor...'
                    : mode === 'wifi' && state.turn !== myWifiColor
                    ? `Rakip (${playerNameTr(state.turn)}) zar atacak...`
                    : `${playerNameTr(state.turn)} zar atmayı bekliyor`}
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {canHumanAct && state.dice === null && (
              <button
                type="button"
                onClick={handleRollDice}
                className={`inline-flex items-center gap-1.5 px-4 py-2 ${controlRadius} bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg transition active:scale-95 cursor-pointer`}
              >
                <Dices className="w-4 h-4" />
                <span>Zar At</span>
              </button>
            )}

            {canHumanAct && turnSnapshots.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className={`inline-flex items-center gap-1.5 px-3 py-2 ${controlRadius} bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 text-xs sm:text-sm font-semibold transition cursor-pointer`}
              >
                <Undo2 className="w-4 h-4" />
                <span>Geri Al</span>
              </button>
            )}

            {canHumanAct && state.dice !== null && state.remainingDice.length === 0 && (
              <button
                type="button"
                onClick={handleEndTurn}
                className={`inline-flex items-center gap-1.5 px-4 py-2 ${controlRadius} bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-lg transition active:scale-95 cursor-pointer`}
              >
                <Check className="w-4 h-4" />
                <span>Turu Bitir</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => resetGame(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 ${controlRadius} bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs sm:text-sm font-medium transition cursor-pointer`}
              title="Mevcut skorla yeni el başlat"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yeni El</span>
            </button>

            {(scores.white > 0 || scores.black > 0) && (
              <button
                type="button"
                onClick={() => resetGame(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-2 ${controlRadius} bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-xs font-medium transition cursor-pointer`}
              >
                <span>Skoru Sıfırla</span>
              </button>
            )}
          </div>
        </div>

        {/* Winner Banner */}
        {state.winner && (
          <div
            className={`animate-pop flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-amber-500/20 via-emerald-500/20 to-amber-500/20 border border-amber-400/50 ${cardRadius} p-4 shadow-xl`}
            style={panelStyle}
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${controlRadius} bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300`}>
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-amber-200">
                  {playerNameTr(state.winner)} Kazandı!{' '}
                  {state.winType === 'mars' ? '(MARS — 2 Puan)' : '(1 Puan)'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300">
                  Skor: Beyaz {scores.white} - {scores.black} Siyah
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => resetGame(false)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 ${controlRadius} bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow transition cursor-pointer`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Yeni El Oyna</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TavlaGame;
