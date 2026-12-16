import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Crown,
  FlipVertical2,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { GameMode, GameProps, NetMessage } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import {
  applyCaptureStepPreview,
  applyMove,
  BOARD_SIZE,
  Board,
  boardHash,
  CaptureStep,
  chooseBestMove,
  cloneBoard,
  countPieces,
  createInitialBoard,
  Difficulty,
  evaluateGameStatus,
  GameStatus,
  getLegalMoves,
  getMaxCaptureCount,
  Move,
  movesMatch,
  opponentColor,
  PlayerColor,
  Pos,
  posEquals,
} from './damaEngine';

interface HistorySnapshot {
  board: Board;
  turn: PlayerColor;
  lastMove: Move | null;
  noProgressMoves: number;
  positionCounts: Record<string, number>;
  moveCount: number;
}

interface SyncStatePayload {
  board: Board;
  turn: PlayerColor;
  lastMove: Move | null;
  noProgressMoves: number;
  positionCounts: Record<string, number>;
  moveCount: number;
}

interface MovePayload {
  move: Move;
}

const FILES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

function posKey(pos: Pos): string {
  return `${pos.row},${pos.col}`;
}

function formatSquare(pos: Pos): string {
  return `${FILES[pos.col]}${BOARD_SIZE - pos.row}`;
}

function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}

function playTone(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  enabled: boolean,
  kind: 'move' | 'capture' | 'promote' | 'win',
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const playNote = (freq: number, start: number, duration: number, type: OscillatorType, gainVal: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(gainVal, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    if (kind === 'move') {
      playNote(220, now, 0.07, 'triangle', 0.14);
    } else if (kind === 'capture') {
      playNote(320, now, 0.06, 'triangle', 0.16);
      playNote(180, now + 0.05, 0.09, 'sine', 0.14);
    } else if (kind === 'promote') {
      playNote(440, now, 0.1, 'sine', 0.14);
      playNote(554, now + 0.08, 0.1, 'sine', 0.14);
      playNote(659, now + 0.16, 0.18, 'sine', 0.16);
    } else if (kind === 'win') {
      playNote(523, now, 0.12, 'triangle', 0.14);
      playNote(659, now + 0.11, 0.12, 'triangle', 0.14);
      playNote(784, now + 0.22, 0.26, 'triangle', 0.16);
    }
  } catch {
    // Ignore Web Audio errors on restricted browsers
  }
}

export const DamaGame: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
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

  const [mode, setMode] = useState<GameMode>(mp.status === 'connected' ? 'wifi' : 'ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<PlayerColor>('white');
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [noProgressMoves, setNoProgressMoves] = useState(0);
  const [positionCounts, setPositionCounts] = useState<Record<string, number>>(() => ({
    [boardHash(createInitialBoard(), 'white')]: 1,
  }));
  const [history, setHistory] = useState<HistorySnapshot[]>([]);

  // Selection & step-by-step chain state
  const [selectedPos, setSelectedPos] = useState<Pos | null>(null);
  const [chainBoard, setChainBoard] = useState<Board | null>(null);
  const [chainStepsTaken, setChainStepsTaken] = useState<CaptureStep[]>([]);
  const [hoveredTargetKey, setHoveredTargetKey] = useState<string | null>(null);

  // UI state
  const [flipped, setFlipped] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [aiThinking, setAiThinking] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevMpStatusRef = useRef(mp.status);

  const myWifiColor: PlayerColor = mp.isHost ? 'white' : 'black';
  const isBoardFlipped = mode === 'wifi' ? !mp.isHost : flipped;

  // Derived board displayed to user (shows mid-chain immediate removals!)
  const displayBoard = chainBoard ?? board;

  const legalMoves = useMemo(() => getLegalMoves(board, turn), [board, turn]);
  const maxCaptureCount = useMemo(() => getMaxCaptureCount(legalMoves), [legalMoves]);
  const mustCapture = maxCaptureCount > 0;

  const gameStatus: GameStatus = useMemo(() => {
    const hash = boardHash(board, turn);
    const reps = positionCounts[hash] ?? 0;
    return evaluateGameStatus(board, turn, legalMoves, reps, noProgressMoves);
  }, [board, turn, legalMoves, positionCounts, noProgressMoves]);

  const counts = useMemo(() => countPieces(displayBoard), [displayBoard]);

  // Can local user interact right now?
  const canInteract = useMemo(() => {
    if (gameStatus.winner !== null) return false;
    if (mode === 'ai') return turn === 'white' && !aiThinking;
    if (mode === 'wifi') return mp.status === 'connected' && turn === myWifiColor;
    return true;
  }, [gameStatus.winner, mode, turn, aiThinking, mp.status, myWifiColor]);

  // Pieces that have at least one legal move
  const movableOriginKeys = useMemo(() => {
    const set = new Set<string>();
    for (const m of legalMoves) {
      set.add(posKey(m.from));
    }
    return set;
  }, [legalMoves]);

  // Candidate legal moves matching the currently selected piece and any taken chain steps
  const matchingMoves = useMemo(() => {
    if (!selectedPos) return [];
    return legalMoves.filter((m) => {
      if (!posEquals(m.from, selectedPos)) return false;
      if (chainStepsTaken.length === 0) return true;
      if (m.steps.length <= chainStepsTaken.length) return false;
      for (let i = 0; i < chainStepsTaken.length; i++) {
        if (
          !posEquals(m.steps[i].from, chainStepsTaken[i].from) ||
          !posEquals(m.steps[i].to, chainStepsTaken[i].to)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [selectedPos, legalMoves, chainStepsTaken]);

  // Current piece position (origin if not mid-chain, or last landing square if mid-chain)
  const activePiecePos: Pos | null = useMemo(() => {
    if (!selectedPos) return null;
    if (chainStepsTaken.length === 0) return selectedPos;
    return chainStepsTaken[chainStepsTaken.length - 1].to;
  }, [selectedPos, chainStepsTaken]);

  // Immediate next step targets (for step-by-step capture OR simple move)
  const nextStepTargetMap = useMemo(() => {
    const map = new Map<string, Move[]>();
    const stepIdx = chainStepsTaken.length;

    for (const m of matchingMoves) {
      const targetPos = m.steps.length > 0 ? m.steps[stepIdx].to : m.to;
      const key = posKey(targetPos);
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    return map;
  }, [matchingMoves, chainStepsTaken.length]);

  // Unambiguous full-chain final destinations beyond the immediate next step
  const fullPathTargetMap = useMemo(() => {
    const map = new Map<string, Move[]>();
    const stepIdx = chainStepsTaken.length;

    for (const m of matchingMoves) {
      if (m.steps.length <= stepIdx + 1) continue;
      const key = posKey(m.to);
      if (nextStepTargetMap.has(key)) continue;
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }

    const unambiguous = new Map<string, Move>();
    for (const [k, list] of map.entries()) {
      if (list.length === 1) {
        unambiguous.set(k, list[0]);
      }
    }
    return unambiguous;
  }, [matchingMoves, chainStepsTaken.length, nextStepTargetMap]);

  const clearSelection = useCallback(() => {
    setSelectedPos(null);
    setChainBoard(null);
    setChainStepsTaken([]);
    setHoveredTargetKey(null);
  }, []);

  const commitMove = useCallback(
    (move: Move, fromRemote = false) => {
      const movingPiece = board[move.from.row][move.from.col];
      const nextBoard = applyMove(board, move);
      const nextTurn = opponentColor(turn);
      const nextHash = boardHash(nextBoard, nextTurn);

      const snapshot: HistorySnapshot = {
        board: cloneBoard(board),
        turn,
        lastMove,
        noProgressMoves,
        positionCounts: { ...positionCounts },
        moveCount,
      };

      const resetsProgress =
        move.captured.length > 0 || (movingPiece !== null && !movingPiece.isKing);
      const nextNoProgress = resetsProgress ? 0 : noProgressMoves + 1;
      const nextCounts = resetsProgress
        ? { [nextHash]: 1 }
        : { ...positionCounts, [nextHash]: (positionCounts[nextHash] ?? 0) + 1 };

      setHistory((prev) => [...prev, snapshot]);
      setBoard(nextBoard);
      setTurn(nextTurn);
      setLastMove(move);
      setMoveCount((c) => c + 1);
      setNoProgressMoves(nextNoProgress);
      setPositionCounts(nextCounts);
      clearSelection();

      // Sound feedback
      const nextMoves = getLegalMoves(nextBoard, nextTurn);
      const nextStatus = evaluateGameStatus(
        nextBoard,
        nextTurn,
        nextMoves,
        nextCounts[nextHash] ?? 0,
        nextNoProgress,
      );
      if (nextStatus.winner !== null) {
        playTone(audioCtxRef, soundEnabled, 'win');
      } else if (move.promotes) {
        playTone(audioCtxRef, soundEnabled, 'promote');
      } else if (move.captured.length > 0) {
        playTone(audioCtxRef, soundEnabled, 'capture');
      } else {
        playTone(audioCtxRef, soundEnabled, 'move');
      }

      if (!fromRemote && mode === 'wifi' && mp.status === 'connected') {
        const payload: MovePayload = { move };
        mp.send({
          type: 'move',
          gameId: 'dama',
          payload,
          sender: mp.myName,
          ts: Date.now(),
        });
      }
    },
    [
      board,
      turn,
      lastMove,
      noProgressMoves,
      positionCounts,
      moveCount,
      clearSelection,
      soundEnabled,
      mode,
      mp,
    ],
  );

  const resetGame = useCallback(
    (broadcast = true) => {
      const fresh = createInitialBoard();
      const freshHash = boardHash(fresh, 'white');
      setBoard(fresh);
      setTurn('white');
      setLastMove(null);
      setMoveCount(0);
      setNoProgressMoves(0);
      setPositionCounts({ [freshHash]: 1 });
      setHistory([]);
      setAiThinking(false);
      clearSelection();

      if (broadcast && mode === 'wifi' && mp.status === 'connected') {
        mp.send({
          type: 'restart',
          gameId: 'dama',
          payload: {},
          sender: mp.myName,
          ts: Date.now(),
        });
      }
    },
    [clearSelection, mode, mp],
  );

  const handleUndo = useCallback(() => {
    if (mode === 'wifi' || aiThinking || history.length === 0) return;
    const stepsToPop = mode === 'ai' && turn === 'white' && history.length >= 2 ? 2 : 1;
    const targetIdx = history.length - stepsToPop;
    if (targetIdx < 0) return;

    const snap = history[targetIdx];
    setBoard(snap.board);
    setTurn(snap.turn);
    setLastMove(snap.lastMove);
    setNoProgressMoves(snap.noProgressMoves);
    setPositionCounts(snap.positionCounts);
    setMoveCount(snap.moveCount);
    setHistory((prev) => prev.slice(0, targetIdx));
    clearSelection();
  }, [mode, aiThinking, history, turn, clearSelection]);

  // Keep latest state in a ref for WiFi subscription
  const latestRef = useRef({
    board,
    turn,
    legalMoves,
    lastMove,
    noProgressMoves,
    positionCounts,
    moveCount,
    commitMove,
    resetGame,
    clearSelection,
  });

  useEffect(() => {
    latestRef.current = {
      board,
      turn,
      legalMoves,
      lastMove,
      noProgressMoves,
      positionCounts,
      moveCount,
      commitMove,
      resetGame,
      clearSelection,
    };
  }, [
    board,
    turn,
    legalMoves,
    lastMove,
    noProgressMoves,
    positionCounts,
    moveCount,
    commitMove,
    resetGame,
    clearSelection,
  ]);

  // Auto-switch to WiFi mode and sync state on connection
  useEffect(() => {
    const prev = prevMpStatusRef.current;
    prevMpStatusRef.current = mp.status;

    if (mp.status === 'connected' && prev !== 'connected') {
      setMode('wifi');
      if (mp.isHost) {
        const cur = latestRef.current;
        const payload: SyncStatePayload = {
          board: cur.board,
          turn: cur.turn,
          lastMove: cur.lastMove,
          noProgressMoves: cur.noProgressMoves,
          positionCounts: cur.positionCounts,
          moveCount: cur.moveCount,
        };
        mp.send({
          type: 'state',
          gameId: 'dama',
          payload,
          sender: mp.myName,
          ts: Date.now(),
        });
      }
    }
  }, [mp]);

  // Subscribe to incoming WiFi multiplayer messages
  useEffect(() => {
    const unsubscribe = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== 'dama') return;

      if (msg.type === 'restart') {
        latestRef.current.resetGame(false);
        return;
      }

      if (msg.type === 'state') {
        const payload = msg.payload as SyncStatePayload | null;
        if (!payload || !Array.isArray(payload.board)) return;
        setBoard(cloneBoard(payload.board));
        setTurn(payload.turn);
        setLastMove(payload.lastMove ?? null);
        setNoProgressMoves(payload.noProgressMoves ?? 0);
        setPositionCounts(payload.positionCounts ?? {});
        setMoveCount(payload.moveCount ?? 0);
        setHistory([]);
        latestRef.current.clearSelection();
        return;
      }

      if (msg.type === 'move') {
        const payload = msg.payload as MovePayload | null;
        if (!payload?.move) return;
        const matched = latestRef.current.legalMoves.find((m) =>
          movesMatch(m, payload.move),
        );
        if (matched) {
          latestRef.current.commitMove(matched, true);
        }
      }
    });

    return unsubscribe;
  }, [mp]);

  // AI Turn Effect
  useEffect(() => {
    if (mode !== 'ai') return;
    if (turn !== 'black') return;
    if (gameStatus.winner !== null) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const move = chooseBestMove(board, 'black', difficulty, positionCounts);
      setAiThinking(false);
      if (move) {
        commitMove(move, false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
    };
  }, [mode, turn, gameStatus.winner, board, difficulty, positionCounts, commitMove]);

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === 'wifi' && mp.status !== 'connected') {
      clearSelection();
      return;
    }
    resetGame(false);
  };

  const handleSquareClick = (row: number, col: number) => {
    if (!canInteract) return;
    const clicked: Pos = { row, col };
    const key = posKey(clicked);

    // 1. If a piece is selected, check if clicked square is a valid immediate step
    if (selectedPos) {
      const nextMoves = nextStepTargetMap.get(key);
      if (nextMoves && nextMoves.length > 0) {
        const firstMove = nextMoves[0];
        const stepIdx = chainStepsTaken.length;

        // Simple move or final step of a capture chain
        if (firstMove.steps.length === 0 || stepIdx + 1 >= firstMove.steps.length) {
          commitMove(firstMove);
          return;
        }

        // Advance one step along the capture chain and remove captured piece immediately
        const step = firstMove.steps[stepIdx];
        const currentBoard = chainBoard ?? board;
        const nextPreview = applyCaptureStepPreview(currentBoard, step);

        setChainBoard(nextPreview);
        setChainStepsTaken((prev) => [...prev, step]);
        setHoveredTargetKey(null);
        playTone(audioCtxRef, soundEnabled, 'capture');
        return;
      }

      // 2. Check if clicked square is an unambiguous full-path final target
      const fullMove = fullPathTargetMap.get(key);
      if (fullMove) {
        commitMove(fullMove);
        return;
      }
    }

    // While mid-chain, keep selection locked until chain completes or user cancels
    if (chainStepsTaken.length > 0) {
      return;
    }

    // 3. Clicking the already selected piece deselects it
    if (selectedPos && posEquals(selectedPos, clicked)) {
      clearSelection();
      return;
    }

    // 4. Selecting one of the current player's movable pieces
    const piece = board[row][col];
    if (piece && piece.color === turn && movableOriginKeys.has(key)) {
      setSelectedPos(clicked);
      setChainBoard(null);
      setChainStepsTaken([]);
      setHoveredTargetKey(null);
    } else {
      clearSelection();
    }
  };

  // Build SVG path preview for selected / hovered multi-step capture
  const previewPathPoints = useMemo(() => {
    if (!selectedPos) return null;
    let moveToShow: Move | null = null;

    if (hoveredTargetKey) {
      const full = fullPathTargetMap.get(hoveredTargetKey);
      if (full) {
        moveToShow = full;
      } else {
        const nextList = nextStepTargetMap.get(hoveredTargetKey);
        if (nextList && nextList.length === 1) {
          moveToShow = nextList[0];
        }
      }
    } else if (matchingMoves.length === 1 && matchingMoves[0].steps.length > 0) {
      moveToShow = matchingMoves[0];
    }

    if (!moveToShow || moveToShow.steps.length === 0) return null;

    const remainingSteps = moveToShow.steps.slice(chainStepsTaken.length);
    if (remainingSteps.length === 0) return null;

    const pts: Pos[] = [remainingSteps[0].from, ...remainingSteps.map((s) => s.to)];
    return pts.map((p) => {
      const dr = isBoardFlipped ? BOARD_SIZE - 1 - p.row : p.row;
      const dc = isBoardFlipped ? BOARD_SIZE - 1 - p.col : p.col;
      return {
        x: dc * 100 + 50,
        y: dr * 100 + 50,
      };
    });
  }, [
    selectedPos,
    hoveredTargetKey,
    fullPathTargetMap,
    nextStepTargetMap,
    matchingMoves,
    chainStepsTaken.length,
    isBoardFlipped,
  ]);

  const topColor: PlayerColor = isBoardFlipped ? 'white' : 'black';
  const bottomColor: PlayerColor = isBoardFlipped ? 'black' : 'white';

  const getPlayerLabel = (color: PlayerColor): string => {
    if (mode === 'ai') {
      return color === 'white'
        ? 'Sen (Beyaz)'
        : `Yapay Zeka (${difficulty === 'easy' ? 'Kolay' : difficulty === 'medium' ? 'Orta' : 'Zor'})`;
    }
    if (mode === 'wifi') {
      const isMe = color === myWifiColor;
      const name = isMe ? mp.myName || 'Sen' : mp.peerName || 'Rakip';
      return `${name} (${color === 'white' ? 'Beyaz' : 'Siyah'})`;
    }
    return color === 'white' ? 'Beyaz Oyuncu' : 'Siyah Oyuncu';
  };

  const renderPlayerBar = (color: PlayerColor) => {
    const isActive = turn === color && gameStatus.winner === null;
    const isWhite = color === 'white';
    const remaining = isWhite ? counts.white : counts.black;
    const kings = isWhite ? counts.whiteKings : counts.blackKings;
    const capturedByThisPlayer = 16 - (isWhite ? counts.black : counts.white);

    return (
      <div
        className={`flex items-center justify-between gap-3 ${controlRadius} px-3.5 py-2.5 border transition-all ${
          isActive
            ? 'bg-emerald-950/90 shadow-lg'
            : 'bg-slate-900/70 border-white/10'
        }`}
        style={{
          ...(isActive
            ? {
                borderColor: theme.board.highlight,
                boxShadow: isAnime
                  ? '4px 4px 0 #090d16'
                  : isPixel
                  ? '4px 4px 0 #000000'
                  : `0 0 14px ${theme.board.highlight}33`,
              }
            : panelStyle),
          ...(isAnime || isPixel ? { borderWidth: '2px' } : {}),
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-7 h-7 ${
              isPixel ? 'rounded-sm border-2' : isAnime ? 'rounded-full border-[2.5px]' : 'rounded-full border-2'
            } shrink-0 flex items-center justify-center shadow`}
            style={{
              backgroundColor: isWhite ? theme.board.pieceLightBg : theme.board.pieceDarkBg,
              borderColor: isAnime
                ? '#090d16'
                : isWhite
                ? theme.board.pieceLightBorder
                : theme.board.pieceDarkBorder,
              boxShadow: isAnime
                ? '2px 2px 0 #090d16'
                : isPixel
                ? '2px 2px 0 #000000'
                : undefined,
            }}
          >
            {kings > 0 && (
              <Crown
                className="w-3.5 h-3.5"
                style={{
                  color: theme.board.highlight,
                  fill: theme.board.highlight,
                  filter: `drop-shadow(0 0 1px rgba(0,0,0,0.85)) drop-shadow(0 0 4px ${theme.board.highlight})`,
                }}
              />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white truncate">
                {getPlayerLabel(color)}
              </span>
              {isActive && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 shrink-0">
                  {mode === 'ai' && color === 'black' && aiThinking ? 'Düşünüyor...' : 'Sıra'}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-300/80 flex items-center gap-2">
              <span>{remaining} taş</span>
              {kings > 0 && (
                <span className="text-amber-300 font-medium">• {kings} Dama</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Alınan</div>
            <div className="text-sm font-bold text-emerald-300 tabular-nums">
              {capturedByThisPlayer}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const winnerTitle = useMemo(() => {
    if (!gameStatus.winner) return '';
    if (gameStatus.winner === 'draw') return 'Oyun Berabere!';
    if (mode === 'ai') {
      return gameStatus.winner === 'white' ? 'Tebrikler, Kazandın!' : 'Yapay Zeka Kazandı!';
    }
    if (mode === 'wifi') {
      return gameStatus.winner === myWifiColor ? 'Tebrikler, Kazandın!' : 'Rakip Kazandı!';
    }
    return gameStatus.winner === 'white' ? 'Beyaz Kazandı!' : 'Siyah Kazandı!';
  }, [gameStatus.winner, mode, myWifiColor]);

  const winnerSubtitle = useMemo(() => {
    switch (gameStatus.reason) {
      case 'no_pieces':
        return 'Rakibin tüm taşları tahtadan toplandı.';
      case 'no_moves':
        return 'Rakibin oynayabileceği geçerli hamle kalmadı.';
      case 'repetition':
        return 'Aynı konum 3 kez tekrarlandı.';
      case 'fifty_move':
        return 'Uzun süre ilerleme olmadığı için beraberlik.';
      default:
        return '';
    }
  }, [gameStatus.reason]);

  return (
    <div
      className="min-h-dvh w-full text-slate-100 flex flex-col safe-top safe-bottom"
      style={{ fontFamily: theme.fontBody }}
    >
      {/* Top Bar */}
      <header className="w-full max-w-4xl mx-auto px-3 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className={`inline-flex items-center gap-1.5 px-3 py-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800/90 border border-white/10 text-sm font-medium transition cursor-pointer`}
            style={panelStyle}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Geri</span>
          </button>
          <div>
            <h1
              className="text-lg sm:text-xl font-bold tracking-tight text-amber-50 flex items-center gap-1.5"
              style={{ fontFamily: theme.fontDisplay }}
            >
              <span>Türk Daması</span>
            </h1>
          </div>
        </div>

        {/* Mode Switcher */}
        <div
          className={`flex items-center bg-slate-950/60 p-1 ${controlRadius} border border-white/10`}
          style={panelStyle}
        >
          <button
            type="button"
            onClick={() => handleModeChange('ai')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smRadius} text-xs font-medium transition cursor-pointer ${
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
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smRadius} text-xs font-medium transition cursor-pointer ${
              mode === 'local'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>2 Kişi</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('wifi')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smRadius} text-xs font-medium transition cursor-pointer ${
              mode === 'wifi'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>WiFi</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenWifi}
            title="WiFi Oda / Bağlantı"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 ${controlRadius} border text-xs font-medium transition cursor-pointer ${
              mp.status === 'connected'
                ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-900/70 hover:bg-slate-800 border-white/10 text-slate-200'
            }`}
          >
            <Wifi className="w-4 h-4" />
            <span className="hidden md:inline">
              {mp.status === 'connected' ? mp.roomCode ?? 'Bağlı' : 'WiFi'}
            </span>
          </button>

          {mode !== 'wifi' && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0 || aiThinking}
              title="Hamleyi Geri Al"
              className={`p-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800 disabled:opacity-40 border border-white/10 transition cursor-pointer disabled:cursor-not-allowed`}
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}

          {mode !== 'wifi' && (
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              title="Tahtayı Çevir"
              className={`p-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800 border border-white/10 transition cursor-pointer`}
            >
              <FlipVertical2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
            className={`p-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800 border border-white/10 transition cursor-pointer`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setShowRules(true)}
            title="Kurallar"
            className={`p-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800 border border-white/10 transition cursor-pointer`}
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => resetGame(true)}
            title="Yeniden Başlat"
            className={`p-2 ${controlRadius} bg-slate-900/70 hover:bg-slate-800 border border-white/10 transition cursor-pointer`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Play Area */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-3 pb-4 flex flex-col justify-center gap-2.5">
        {/* Sub-bar: Difficulty or WiFi prompt or Mandatory Capture / Chain notice */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-h-8">
          {mode === 'ai' ? (
            <div className={`flex items-center gap-1 bg-slate-950/55 p-1 ${controlRadius} border border-white/10`}>
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`px-2.5 py-1 ${smRadius} text-xs font-medium transition cursor-pointer ${
                    difficulty === lvl
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lvl === 'easy' ? 'Kolay' : lvl === 'medium' ? 'Orta' : 'Zor'}
                </button>
              ))}
            </div>
          ) : mode === 'wifi' ? (
            <div className="flex items-center gap-2">
              {mp.status === 'connected' ? (
                <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Oda: <strong>{mp.roomCode}</strong> • {mp.isHost ? 'Host (Beyaz)' : 'Misafir (Siyah)'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenWifi}
                  className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 ${controlRadius} bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 transition cursor-pointer`}
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>WiFi Odasına Bağlan</span>
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-300/80 px-1">
              Hamle #{moveCount + 1} • {turn === 'white' ? 'Beyaz' : 'Siyah'} oynuyor
            </div>
          )}

          {/* Mandatory / Chain Status Pill */}
          <div className="flex items-center gap-2 ml-auto">
            {chainStepsTaken.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/25 text-amber-200 border border-amber-400/40 animate-pulse">
                  <Sparkles className="w-3.5 h-3.5" />
                  Zincirleme Yeme ({chainStepsTaken.length}/{maxCaptureCount})
                </span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className={`text-xs px-2.5 py-1 ${smRadius} bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/30 transition cursor-pointer`}
                >
                  Zinciri İptal Et
                </button>
              </>
            )}

            {chainStepsTaken.length === 0 && mustCapture && gameStatus.winner === null && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                Zorunlu Yeme: {maxCaptureCount} taş
              </span>
            )}
          </div>
        </div>

        {/* Top Player Bar */}
        {renderPlayerBar(topColor)}

        {/* 8x8 Themed Board */}
        <div
          className={`relative w-full max-w-[min(94vw,540px)] mx-auto p-2.5 sm:p-3.5 ${
            isPixel ? 'rounded-none border-4' : isAnime ? 'rounded-2xl border-[3px]' : 'rounded-2xl border-2'
          } shadow-2xl`}
          style={{
            backgroundColor: theme.board.frameBg,
            borderColor: theme.board.frameBorder,
            ...(isAnime ? { boxShadow: '6px 6px 0 #090d16' } : {}),
            ...(isPixel ? { boxShadow: '6px 6px 0 #000000' } : {}),
          }}
        >
          <div
            className={`relative aspect-square w-full ${
              isPixel ? 'rounded-none border-[3px]' : isAnime ? 'rounded-lg border-[3px]' : 'rounded-lg border-2'
            } overflow-hidden shadow-inner select-none`}
            style={{ borderColor: theme.board.frameBorder }}
          >
            {/* Grid */}
            <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
              {Array.from({ length: BOARD_SIZE }).map((_, displayRow) =>
                Array.from({ length: BOARD_SIZE }).map((__, displayCol) => {
                  const row = isBoardFlipped ? BOARD_SIZE - 1 - displayRow : displayRow;
                  const col = isBoardFlipped ? BOARD_SIZE - 1 - displayCol : displayCol;
                  const pos: Pos = { row, col };
                  const key = posKey(pos);
                  const piece = displayBoard[row][col];

                  const isLightSquare = (row + col) % 2 === 0;
                  const squareBg = isLightSquare ? theme.board.lightSquare : theme.board.darkSquare;
                  const darkBgSquare = isHexDark(squareBg);
                  const isSelected = activePiecePos !== null && posEquals(activePiecePos, pos);
                  const isMovableOrigin =
                    canInteract &&
                    chainStepsTaken.length === 0 &&
                    movableOriginKeys.has(key);
                  const isNextTarget = nextStepTargetMap.has(key);
                  const isFullPathTarget = fullPathTargetMap.has(key);
                  const isLastMoveSq =
                    lastMove !== null &&
                    (posEquals(lastMove.from, pos) || posEquals(lastMove.to, pos));

                  const showRankLabel = displayCol === 0;
                  const showFileLabel = displayRow === BOARD_SIZE - 1;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSquareClick(row, col)}
                      onMouseEnter={() => {
                        if (isNextTarget || isFullPathTarget) {
                          setHoveredTargetKey(key);
                        }
                      }}
                      onMouseLeave={() => {
                        if (hoveredTargetKey === key) {
                          setHoveredTargetKey(null);
                        }
                      }}
                      aria-label={`Kare ${formatSquare(pos)}`}
                      className={`relative flex items-center justify-center w-full h-full transition-colors focus:outline-none ${
                        isNextTarget || isFullPathTarget || isMovableOrigin
                          ? 'cursor-pointer'
                          : 'cursor-default'
                      }`}
                      style={{
                        backgroundColor: squareBg,
                        backgroundImage: isPixel
                          ? undefined
                          : 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.08) 100%)',
                      }}
                    >
                      {/* Subtle last move highlight */}
                      {isLastMoveSq && (
                        <span
                          className="absolute inset-0 pointer-events-none"
                          style={{ backgroundColor: theme.board.highlight, opacity: 0.24 }}
                        />
                      )}

                      {/* Selected square highlight */}
                      {isSelected && (
                        <>
                          <span
                            className="absolute inset-0 pointer-events-none"
                            style={{ backgroundColor: theme.board.highlight, opacity: 0.34 }}
                          />
                          <span
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              boxShadow: `inset 0 0 0 3px ${theme.board.highlight}, inset 0 0 0 5px rgba(0,0,0,0.45)`,
                            }}
                          />
                        </>
                      )}

                      {/* Coordinate labels */}
                      {showRankLabel && (
                        <span
                          className="absolute top-0.5 left-1 text-[9px] font-bold leading-none pointer-events-none"
                          style={{
                            color: darkBgSquare
                              ? 'rgba(248, 250, 252, 0.72)'
                              : 'rgba(15, 23, 42, 0.62)',
                          }}
                        >
                          {BOARD_SIZE - row}
                        </span>
                      )}
                      {showFileLabel && (
                        <span
                          className="absolute bottom-0.5 right-1 text-[9px] font-bold leading-none pointer-events-none"
                          style={{
                            color: darkBgSquare
                              ? 'rgba(248, 250, 252, 0.72)'
                              : 'rgba(15, 23, 42, 0.62)',
                          }}
                        >
                          {FILES[col]}
                        </span>
                      )}

                      {/* Mandatory capture origin indicator */}
                      {isMovableOrigin && mustCapture && !isSelected && (
                        <span
                          className={`absolute inset-1 ${
                            isPixel ? 'rounded-none' : 'rounded-full'
                          } border-2 animate-valid-pulse pointer-events-none`}
                          style={{
                            borderColor: theme.board.highlight,
                            boxShadow: '0 0 0 1px rgba(0,0,0,0.45)',
                          }}
                        />
                      )}

                      {/* Piece */}
                      {piece && (
                        <div
                          key={`${piece.color}-${piece.isKing ? 'K' : 'M'}`}
                          className={`relative z-10 w-[78%] h-[78%] ${
                            isPixel
                              ? 'rounded-sm border-2'
                              : isAnime
                              ? 'rounded-full border-[2.5px]'
                              : 'rounded-full border-2'
                          } flex items-center justify-center transition-transform duration-150 ${
                            lastMove !== null &&
                            lastMove.captured.length > 0 &&
                            posEquals(lastMove.to, pos)
                              ? 'animate-capture-pop'
                              : 'animate-piece-drop'
                          } ${
                            isSelected ? 'scale-110 -translate-y-0.5' : ''
                          }`}
                          style={{
                            backgroundColor:
                              piece.color === 'white'
                                ? theme.board.pieceLightBg
                                : theme.board.pieceDarkBg,
                            backgroundImage: isPixel
                              ? undefined
                              : 'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.28) 0%, transparent 56%, rgba(0,0,0,0.24) 100%)',
                            borderColor: isAnime
                              ? '#090d16'
                              : piece.color === 'white'
                              ? theme.board.pieceLightBorder
                              : theme.board.pieceDarkBorder,
                            boxShadow: piece.isKing
                              ? `0 0 12px ${theme.board.highlight}99, ${
                                  isAnime
                                    ? '2px 3px 0 #090d16'
                                    : isPixel
                                    ? '2px 2px 0 #000000'
                                    : '0 4px 8px rgba(0,0,0,0.5)'
                                }`
                              : isAnime
                              ? '2px 3px 0 #090d16'
                              : isPixel
                              ? '2px 2px 0 #000000'
                              : piece.color === 'white'
                              ? '0 4px 8px rgba(0,0,0,0.45), inset 0 2px 3px rgba(255,255,255,0.55)'
                              : '0 4px 8px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,255,255,0.18)',
                          }}
                        >
                          {/* Inner carved ring */}
                          <div
                            className={`w-[72%] h-[72%] ${
                              isPixel ? 'rounded-none border' : isAnime ? 'rounded-full border-2' : 'rounded-full border'
                            } flex items-center justify-center`}
                            style={{
                              borderColor:
                                piece.color === 'white'
                                  ? theme.board.pieceLightBorder
                                  : theme.board.pieceDarkBorder,
                              opacity: 0.9,
                            }}
                          >
                            {piece.isKing && (
                              <Crown
                                className="w-[62%] h-[62%]"
                                style={{
                                  color: theme.board.highlight,
                                  fill: theme.board.highlight,
                                  filter: `drop-shadow(0 0 1.5px rgba(15,23,42,0.85)) drop-shadow(0 0 7px ${theme.board.highlight})`,
                                }}
                              />
                            )}
                          </div>
                        </div>
                      )}

                      {/* Legal target indicators */}
                      {isNextTarget && (
                        <span
                          className={`relative z-20 ${
                            isPixel ? 'rounded-none' : 'rounded-full'
                          } pointer-events-none transition-transform border-2 border-white ${
                            mustCapture
                              ? 'w-[46%] h-[46%] animate-capture-pop'
                              : 'w-[34%] h-[34%] animate-valid-pulse'
                          }`}
                          style={{
                            backgroundColor: theme.board.accent,
                            boxShadow: `0 0 0 2px rgba(0,0,0,0.6), 0 0 12px ${theme.board.accent}`,
                          }}
                        />
                      )}

                      {!isNextTarget && isFullPathTarget && (
                        <span
                          className={`relative z-20 w-[44%] h-[44%] ${
                            isPixel ? 'rounded-none' : 'rounded-full'
                          } border-2 border-dashed shadow flex items-center justify-center pointer-events-none animate-valid-pulse`}
                          style={{
                            borderColor: theme.board.highlight,
                            backgroundColor: `${theme.board.highlight}44`,
                            boxShadow: '0 0 0 2px rgba(0,0,0,0.45)',
                          }}
                        >
                          <span
                            className={`w-2 h-2 ${isPixel ? 'rounded-none' : 'rounded-full'}`}
                            style={{ backgroundColor: theme.board.highlight }}
                          />
                        </span>
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            {/* SVG Path Overlay for Capture Chains */}
            {previewPathPoints && previewPathPoints.length >= 2 && (
              <svg
                viewBox="0 0 800 800"
                className="absolute inset-0 w-full h-full pointer-events-none z-20"
              >
                <polyline
                  fill="none"
                  stroke={theme.board.highlight}
                  strokeWidth="10"
                  strokeLinecap={isPixel ? 'square' : 'round'}
                  strokeLinejoin={isPixel ? 'miter' : 'round'}
                  strokeDasharray="16 12"
                  strokeOpacity="0.9"
                  points={previewPathPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                />
                {previewPathPoints.slice(1).map((p, idx) => (
                  <circle
                    key={`${p.x}-${p.y}-${idx}`}
                    cx={p.x}
                    cy={p.y}
                    r="11"
                    fill={theme.board.accent}
                    stroke="#ffffff"
                    strokeWidth="4"
                  />
                ))}
              </svg>
            )}

            {/* Game Over Overlay */}
            {gameStatus.winner !== null && (
              <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 animate-pop">
                <div
                  className={`w-full max-w-xs ${cardRadius} bg-slate-900 border border-amber-400/40 p-5 text-center shadow-2xl space-y-3`}
                  style={panelStyle}
                >
                  <div className={`w-12 h-12 ${isPixel ? 'rounded-none' : 'rounded-full'} bg-amber-500/20 border border-amber-400/40 mx-auto flex items-center justify-center`}>
                    <Trophy className="w-6 h-6 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">{winnerTitle}</h2>
                    <p className="text-xs text-slate-300 mt-1">{winnerSubtitle}</p>
                  </div>
                  <div className={`flex items-center justify-center gap-4 text-xs text-slate-300 bg-slate-950/60 ${controlRadius} py-2 px-3`}>
                    <span>Beyaz: {counts.white}</span>
                    <span>•</span>
                    <span>Siyah: {counts.black}</span>
                    <span>•</span>
                    <span>{moveCount} hamle</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetGame(true)}
                    className={`w-full py-2.5 ${controlRadius} bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition cursor-pointer`}
                  >
                    Yeniden Oyna
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Player Bar */}
        {renderPlayerBar(bottomColor)}

        {/* Quick Hint Footer */}
        <div className="text-center text-[11px] text-slate-300/75 px-2">
          {gameStatus.winner !== null ? (
            <span>Oyun tamamlandı. Yeni oyun için Yeniden Başlat butonunu kullanın.</span>
          ) : chainStepsTaken.length > 0 ? (
            <span>
              Zincirleme yeme devam ediyor: sonraki kareye dokun veya kesikli tam yol hedefine tıkla.
            </span>
          ) : mustCapture ? (
            <span>
              Yeme zorunlu! En fazla taş yiyen ({maxCaptureCount} taş) hamlelerden birini seçmelisin.
            </span>
          ) : lastMove ? (
            <span>
              Son hamle: {formatSquare(lastMove.from)} → {formatSquare(lastMove.to)}
              {lastMove.captured.length > 0 ? ` (${lastMove.captured.length} taş alındı)` : ''}
            </span>
          ) : (
            <span>Beyaz taşlar başlar. İleri, sola veya sağa 1 kare ilerleyebilirsin.</span>
          )}
        </div>
      </main>

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className={`w-full max-w-md ${cardRadius} bg-slate-900 border border-white/15 p-5 shadow-2xl space-y-3 animate-pop max-h-[85dvh] overflow-y-auto`}
            style={panelStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-amber-200 flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>Türk Daması Kuralları</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed list-disc pl-4">
              <li>
                <strong>Dizilim:</strong> 8×8 tahtanın tamamı kullanılır. Her oyuncunun 16 taşı vardır; Beyaz başlar.
              </li>
              <li>
                <strong>Normal Taş (Yoz):</strong> Yalnızca ileri, sola veya sağa 1 kare gider (geri ve çapraz gitmez).
              </li>
              <li>
                <strong>Taş Yeme:</strong> Önünde, solunda veya sağında rakip taş ve arkasında boş kare varsa üzerinden atlayarak yer. Yenen taş <em>anında</em> tahtadan kalkar.
              </li>
              <li>
                <strong>Zorunlu En Çok Taş Yeme:</strong> Yeme fırsatı varsa yemek zorunludur. Birden fazla yeme yolu varsa <strong>en fazla taş yiyen</strong> zincir seçilmek zorundadır.
              </li>
              <li>
                <strong>Dama Olma:</strong> Karşı son sıraya ulaşan taş hamle sonunda Dama (Kral) olur.
              </li>
              <li>
                <strong>Dama (Uçan Kral) Hareketi:</strong> İleri, geri, sola veya sağa istediği kadar boş kare gider; aynı doğrultudaki tek rakip taşın üzerinden atlayıp arkasındaki herhangi bir boş kareye konabilir. Zincirleme yemede 90° dönebilir veya aynı yönde devam edebilir (anında 180° geri dönemez).
              </li>
              <li>
                <strong>Kazanma:</strong> Rakibin tüm taşlarını alan veya rakibi hamlesiz bırakan oyuncu kazanır.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default DamaGame;
