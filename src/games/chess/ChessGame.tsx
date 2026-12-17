import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Bot,
  Crown,
  Handshake,
  RefreshCw,
  RotateCcw,
  Trophy,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { GameMode, GameProps, NetMessage } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import {
  AIDifficulty,
  ChessMove,
  ChessState,
  Coord,
  MATERIAL_DISPLAY_VALUES,
  Piece,
  PieceColor,
  PieceType,
  PromotionPieceType,
  applyChessMove,
  chooseAIMove,
  computeMaterialDiff,
  createInitialChessState,
  findMatchingLegalMove,
  getLegalMovesForSquare,
  getPremoveTargetsForSquare,
} from './chessEngine';

interface NetMovePayload {
  from: Coord;
  to: Coord;
  promotion?: PromotionPieceType;
}

interface PremoveEntry {
  from: Coord;
  to: Coord;
  promotion?: PromotionPieceType;
}

interface DragState {
  from: Coord;
  piece: Piece;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  hoverSquare: Coord | null;
  active: boolean;
}

const PIECE_ORDER: Record<PieceType, number> = {
  Q: 0,
  R: 1,
  B: 2,
  N: 3,
  P: 4,
  K: 5,
};

const PIECE_TR_NAMES: Record<PromotionPieceType, string> = {
  Q: 'Vezir',
  R: 'Kale',
  B: 'Fil',
  N: 'At',
};

function opponentOf(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : { r, g, b };
  }
  return null;
}

function isHexLight(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  return 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b > 145;
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return `rgba(255, 255, 255, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

const ChessPieceSvg: React.FC<{ piece: Piece; className?: string }> = ({
  piece,
  className = 'w-[82%] h-[82%]',
}) => {
  const { theme } = useTheme();
  const isWhite = piece.color === 'w';
  const fill = isWhite ? theme.board.pieceLightBg : theme.board.pieceDarkBg;
  const stroke = isWhite ? theme.board.pieceLightBorder : theme.board.pieceDarkBorder;
  // In space theme, light border is bright cyan (#22d3ee) over #cffafe; use darker cyan for interior details
  const detail =
    isWhite && theme.id === 'space'
      ? '#0e7490'
      : isWhite
        ? theme.board.pieceLightBorder
        : theme.board.pieceDarkBorder;
  const strokeWidth = theme.id === 'space' || theme.isPixel ? 2.1 : 1.75;

  let pieceFilter = isWhite
    ? 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))'
    : 'drop-shadow(0 1px 2px rgba(0,0,0,0.65)) drop-shadow(0 0 1px rgba(255,255,255,0.22))';

  if (theme.id === 'space') {
    pieceFilter = isWhite
      ? `drop-shadow(0 0 3px ${hexToRgba(theme.board.pieceLightBorder, 0.75)}) drop-shadow(0 2px 2px rgba(0,0,0,0.75))`
      : `drop-shadow(0 0 4px ${hexToRgba(theme.board.pieceDarkBorder, 0.9)}) drop-shadow(0 0 1.5px rgba(255,255,255,0.25))`;
  } else if (theme.isPixel) {
    pieceFilter = isWhite
      ? 'drop-shadow(2px 2px 0 rgba(17,24,39,0.85))'
      : 'drop-shadow(0 0 1.5px rgba(255,255,255,0.4)) drop-shadow(2px 2px 0 rgba(17,24,39,0.9))';
  }

  return (
    <svg
      viewBox="0 0 45 45"
      className={`${className} select-none pointer-events-none`}
      style={{ filter: pieceFilter }}
      aria-label={`${isWhite ? 'Beyaz' : 'Siyah'} ${piece.type}`}
    >
      {piece.type === 'P' && (
        <path
          d="M 22.5,9 C 19.5,9 17.5,11.2 17.5,14 C 17.5,15.8 18.5,17.3 19.8,18.2 C 16.5,19.7 15,23 15,26.5 C 15,28.5 15.9,30.2 17.2,31.3 L 13,36.5 L 32,36.5 L 27.8,31.3 C 29.1,30.2 30,28.5 30,26.5 C 30,23 28.5,19.7 25.2,18.2 C 26.5,17.3 27.5,15.8 27.5,14 C 27.5,11.2 25.5,9 22.5,9 z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {piece.type === 'R' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 9,39 L 36,39 L 36,36 L 9,36 L 9,39 z" />
          <path d="M 12,36 L 12,32 L 33,32 L 33,36 L 12,36 z" />
          <path d="M 11,14 L 11,9 L 15,9 L 15,11 L 20,11 L 20,9 L 25,9 L 25,11 L 30,11 L 30,9 L 34,9 L 34,14" />
          <path d="M 34,14 L 31,17 L 14,17 L 11,14" />
          <path d="M 31,17 L 31,29.5 L 14,29.5 L 14,17" />
          <path d="M 31,29.5 L 32.5,32 L 12.5,32 L 14,29.5" />
          <path d="M 11,14 L 34,14" fill="none" stroke={detail} strokeWidth="1.3" />
        </g>
      )}

      {piece.type === 'N' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
          <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
          <circle cx="15" cy="15.5" r="1.25" fill={detail} stroke="none" />
        </g>
      )}

      {piece.type === 'B' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 9,36 C 12.39,35.03 19.11,36.43 22.5,34 C 25.89,36.43 32.61,35.03 36,36 C 36,36 37.65,36.54 39,38 C 38.32,38.97 37.35,38.99 36,38.5 C 32.61,37.53 25.89,38.96 22.5,37.5 C 19.11,38.96 12.39,37.53 9,38.5 C 7.646,38.99 6.677,38.97 6,38 C 7.354,36.06 9,36 9,36 z" />
          <path d="M 15,32 C 17.5,34.5 27.5,34.5 30,32 C 30.5,30.5 30,30 30,30 C 30,27.5 27.5,26 27.5,26 C 33,24.5 33.5,14.5 22.5,10.5 C 11.5,14.5 12,24.5 17.5,26 C 17.5,26 15,27.5 15,30 C 15,30 14.5,30.5 15,32 z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M 17.5,26 L 27.5,26 M 15,30 L 30,30 M 22.5,15.5 L 22.5,20.5 M 20,18 L 25,18"
            fill="none"
            stroke={detail}
            strokeWidth="1.4"
          />
        </g>
      )}

      {piece.type === 'Q' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6" cy="12" r="2.4" />
          <circle cx="14" cy="9" r="2.4" />
          <circle cx="22.5" cy="8" r="2.4" />
          <circle cx="31" cy="9" r="2.4" />
          <circle cx="39" cy="12" r="2.4" />
          <path d="M 9,26 C 17.5,24.5 30,24.5 36,26 L 38.5,13.5 L 31,25 L 30.7,10.9 L 25.5,24.5 L 22.5,10 L 19.5,24.5 L 14.3,10.9 L 14,25 L 6.5,13.5 L 9,26 z" />
          <path d="M 9,26 C 9,28 10.5,28 11.5,30 C 12.5,31.5 12.5,31 12,33.5 C 10.5,34.5 10.5,36 10.5,36 C 9,37.5 11,38.5 11,38.5 C 17.5,39.5 27.5,39.5 34,38.5 C 34,38.5 35.5,37.5 34,36 C 34,36 34.5,34.5 33,33.5 C 32.5,31 32.5,31.5 33.5,30 C 34.5,28 36,28 36,26 C 27.5,24.5 17.5,24.5 9,26 z" />
          <path d="M 11.5,30 C 15,29 30,29 33.5,30" fill="none" stroke={detail} strokeWidth="1.3" />
          <path d="M 12,33.5 C 18,32.5 27,32.5 33,33.5" fill="none" stroke={detail} strokeWidth="1.3" />
        </g>
      )}

      {piece.type === 'K' && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 22.5,11.63 L 22.5,6" fill="none" stroke={stroke} strokeWidth="2" />
          <path d="M 20,8 L 25,8" fill="none" stroke={stroke} strokeWidth="2" />
          <path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" />
          <path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" />
          <path
            d="M 11.5,30 C 17,27 27,27 32.5,30 M 11.5,33.5 C 17,30.5 27,30.5 32.5,33.5 M 11.5,37 C 17,34 27,34 32.5,37"
            fill="none"
            stroke={detail}
            strokeWidth="1.3"
          />
        </g>
      )}
    </svg>
  );
};

export const ChessGame: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
  const { theme } = useTheme();
  const accentTextColor = isHexLight(theme.board.accent) ? '#0f172a' : '#ffffff';
  const cardRadius = theme.isPixel ? 'rounded-none' : 'rounded-2xl';
  const panelRadius = theme.isPixel ? 'rounded-none' : 'rounded-xl';
  const smallRadius = theme.isPixel ? 'rounded-none' : 'rounded-lg';
  const surfaceBorderClass = theme.isPixel || theme.isAnime ? 'border-2' : 'border';
  const surfaceShadowClass = theme.isPixel
    ? 'shadow-[3px_3px_0_#000]'
    : theme.isAnime
      ? 'shadow-[4px_4px_0_#090d16]'
      : '';

  const [mode, setMode] = useState<GameMode>(mp.status === 'connected' ? 'wifi' : 'ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('medium');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [hostColor, setHostColor] = useState<PieceColor>('w');
  const [autoFlipLocal, setAutoFlipLocal] = useState<boolean>(false);
  const [state, setState] = useState<ChessState>(() => createInitialChessState());
  const [snapshots, setSnapshots] = useState<ChessState[]>([]);
  const [selected, setSelected] = useState<Coord | null>(null);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [aiThinking, setAiThinking] = useState<boolean>(false);
  const [premove, setPremove] = useState<PremoveEntry | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Coord;
    to: Coord;
    isPremove?: boolean;
  } | null>(null);

  const moveListEndRef = useRef<HTMLDivElement | null>(null);
  const boardGridRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const dragStateRef = useRef<DragState | null>(null);
  dragStateRef.current = dragState;
  const lastMoveWasDraggedRef = useRef<boolean>(false);
  const hostColorRef = useRef<PieceColor>(hostColor);
  hostColorRef.current = hostColor;
  const hasSyncedConnectRef = useRef<boolean>(false);

  const myWifiColor: PieceColor = mp.isHost ? hostColor : opponentOf(hostColor);

  // Sync orientation & mode when WiFi connects (including when opening already connected)
  useEffect(() => {
    if (mp.status === 'connected') {
      if (!hasSyncedConnectRef.current) {
        hasSyncedConnectRef.current = true;
        setMode('wifi');
        const curHost = hostColorRef.current;
        const myColor = mp.isHost ? curHost : opponentOf(curHost);
        setFlipped(myColor === 'b');
        if (mp.isHost) {
          mp.send({
            type: 'state',
            gameId: 'chess',
            payload: { hostColor: curHost },
            sender: mp.myName,
            ts: Date.now(),
          });
        }
      }
    } else {
      hasSyncedConnectRef.current = false;
    }
  }, [mp]);

  // Auto-flip board in 2-player local mode when enabled
  useEffect(() => {
    if (mode === 'local' && autoFlipLocal) {
      setFlipped(state.turn === 'b');
    }
  }, [mode, autoFlipLocal, state.turn]);

  // Auto-scroll algebraic move list
  useEffect(() => {
    moveListEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [state.history.length]);

  const resetGame = useCallback(
    (broadcastWifi = true) => {
      lastMoveWasDraggedRef.current = false;
      setState(createInitialChessState());
      setSnapshots([]);
      setSelected(null);
      setPremove(null);
      setDragState(null);
      setPendingPromotion(null);
      setAiThinking(false);

      if (mode === 'wifi' && broadcastWifi && mp.status === 'connected') {
        const nextHostColor = opponentOf(hostColor);
        const myNextColor = mp.isHost ? nextHostColor : opponentOf(nextHostColor);
        setHostColor(nextHostColor);
        setFlipped(myNextColor === 'b');
        const msg: NetMessage = {
          type: 'restart',
          gameId: 'chess',
          payload: { hostColor: nextHostColor },
          sender: mp.myName,
          ts: Date.now(),
        };
        mp.send(msg);
      } else if (mode === 'local' && autoFlipLocal) {
        setFlipped(false);
      }
    },
    [mode, mp, hostColor, autoFlipLocal]
  );

  const commitMove = useCallback(
    (move: ChessMove, broadcastWifi: boolean, wasDragged = false) => {
      lastMoveWasDraggedRef.current = wasDragged;
      setState((prev) => {
        setSnapshots((snaps) => [...snaps, prev]);
        return applyChessMove(prev, move);
      });
      setSelected(null);
      setPendingPromotion(null);

      if (broadcastWifi && mode === 'wifi' && mp.status === 'connected') {
        const payload: NetMovePayload = {
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        };
        mp.send({
          type: 'move',
          gameId: 'chess',
          payload,
          sender: mp.myName,
          ts: Date.now(),
        });
      }
    },
    [mode, mp]
  );

  // Subscribe to multiplayer messages
  useEffect(() => {
    const unsub = mp.subscribe((msg) => {
      if (msg.gameId !== 'chess') return;

      if (msg.type === 'move') {
        const payload = msg.payload as NetMovePayload | undefined;
        if (!payload?.from || !payload?.to) return;
        lastMoveWasDraggedRef.current = false;
        setState((prev) => {
          const legalMove = findMatchingLegalMove(
            prev,
            payload.from,
            payload.to,
            payload.promotion
          );
          if (!legalMove) return prev;
          setSnapshots((snaps) => [...snaps, prev]);
          return applyChessMove(prev, legalMove);
        });
        setPendingPromotion((prevPromo) => (prevPromo?.isPremove ? prevPromo : null));
      } else if (msg.type === 'state') {
        const payload = msg.payload as { hostColor?: PieceColor } | undefined;
        if (payload?.hostColor === 'w' || payload?.hostColor === 'b') {
          const myColor = mp.isHost ? payload.hostColor : opponentOf(payload.hostColor);
          setHostColor(payload.hostColor);
          setFlipped(myColor === 'b');
        }
      } else if (msg.type === 'restart') {
        const payload = msg.payload as { hostColor?: PieceColor } | undefined;
        const nextHostColor: PieceColor =
          payload?.hostColor === 'w' || payload?.hostColor === 'b'
            ? payload.hostColor
            : opponentOf(hostColorRef.current);
        const myNextColor = mp.isHost ? nextHostColor : opponentOf(nextHostColor);
        lastMoveWasDraggedRef.current = false;
        setHostColor(nextHostColor);
        setFlipped(myNextColor === 'b');
        setState(createInitialChessState());
        setSnapshots([]);
        setSelected(null);
        setPremove(null);
        setDragState(null);
        setPendingPromotion(null);
        setAiThinking(false);
      }
    });
    return unsub;
  }, [mp]);

  // AI turn trigger
  useEffect(() => {
    if (mode !== 'ai') return;
    if (state.status !== 'ongoing') return;
    if (state.turn === playerColor) return;

    setAiThinking(true);
    const timer = window.setTimeout(() => {
      const aiMove = chooseAIMove(state, difficulty);
      setAiThinking(false);
      if (aiMove) {
        commitMove(aiMove, false, false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      setAiThinking(false);
    };
  }, [mode, state, playerColor, difficulty, commitMove]);

  const myControlledColor: PieceColor | null = useMemo(() => {
    if (mode === 'ai') return playerColor;
    if (mode === 'wifi') return mp.status === 'connected' ? myWifiColor : null;
    return state.turn;
  }, [mode, playerColor, mp.status, myWifiColor, state.turn]);

  const canInteractNow = useMemo(() => {
    if (state.status !== 'ongoing') return false;
    if (aiThinking || pendingPromotion) return false;
    if (mode === 'ai') return state.turn === playerColor;
    if (mode === 'wifi') return mp.status === 'connected' && state.turn === myWifiColor;
    return true;
  }, [
    state.status,
    state.turn,
    aiThinking,
    pendingPromotion,
    mode,
    playerColor,
    mp.status,
    myWifiColor,
  ]);

  const canPremoveNow = useMemo(() => {
    if (state.status !== 'ongoing') return false;
    if (pendingPromotion) return false;
    if (mode === 'ai') return state.turn !== playerColor;
    if (mode === 'wifi') return mp.status === 'connected' && state.turn !== myWifiColor;
    return false;
  }, [state.status, state.turn, pendingPromotion, mode, playerColor, mp.status, myWifiColor]);

  const interactiveColor: PieceColor | null = canInteractNow
    ? state.turn
    : canPremoveNow
      ? myControlledColor
      : null;

  const legalMovesForSelected = useMemo(() => {
    if (!selected || !canInteractNow) return [];
    return getLegalMovesForSquare(
      state.board,
      state.turn,
      state.castling,
      state.enPassant,
      selected,
      false
    );
  }, [selected, canInteractNow, state.board, state.turn, state.castling, state.enPassant]);

  const premoveTargetsForSelected = useMemo(() => {
    if (!selected || !canPremoveNow || !myControlledColor) return [];
    const selPiece = state.board[selected.row]?.[selected.col];
    if (!selPiece || selPiece.color !== myControlledColor) return [];
    return getPremoveTargetsForSquare(state.board, selected);
  }, [selected, canPremoveNow, myControlledColor, state.board]);

  // Execute queued premove immediately when it becomes the player's turn
  useEffect(() => {
    if (!canInteractNow || !premove) return;
    const queued = premove;
    setPremove(null);

    const movedPiece = state.board[queued.from.row]?.[queued.from.col];
    if (!movedPiece || movedPiece.color !== state.turn) return;

    const promoRow = movedPiece.color === 'w' ? 0 : 7;
    const isPawnPromotion = movedPiece.type === 'P' && queued.to.row === promoRow;
    const legalMove = findMatchingLegalMove(
      state,
      queued.from,
      queued.to,
      queued.promotion ?? (isPawnPromotion ? 'Q' : undefined)
    );
    if (!legalMove) return;

    const timer = window.setTimeout(() => {
      commitMove(legalMove, mode === 'wifi', false);
    }, 45);
    return () => window.clearTimeout(timer);
  }, [canInteractNow, premove, state, mode, commitMove]);

  // Clear premove when game ends
  useEffect(() => {
    if (state.status !== 'ongoing' && premove) {
      setPremove(null);
    }
  }, [state.status, premove]);

  const attemptMoveOrPremove = useCallback(
    (from: Coord, to: Coord, wasDragged = false): boolean => {
      if (from.row === to.row && from.col === to.col) return false;

      if (canInteractNow) {
        const legalMoves = getLegalMovesForSquare(
          state.board,
          state.turn,
          state.castling,
          state.enPassant,
          from,
          false
        );
        const matchingMoves = legalMoves.filter(
          (m) => m.to.row === to.row && m.to.col === to.col
        );
        if (matchingMoves.length > 0) {
          const hasPromotion = matchingMoves.some((m) => Boolean(m.promotion));
          if (hasPromotion) {
            setPendingPromotion({ from, to, isPremove: false });
            return true;
          }
          commitMove(matchingMoves[0], mode === 'wifi', wasDragged);
          return true;
        }
        return false;
      }

      if (canPremoveNow && myControlledColor) {
        const piece = state.board[from.row]?.[from.col];
        if (!piece || piece.color !== myControlledColor) return false;
        const targets = getPremoveTargetsForSquare(state.board, from);
        const isAllowed = targets.some((t) => t.row === to.row && t.col === to.col);
        if (!isAllowed) return false;

        const promoRow = myControlledColor === 'w' ? 0 : 7;
        if (piece.type === 'P' && to.row === promoRow) {
          setPendingPromotion({ from, to, isPremove: true });
          setSelected(null);
          return true;
        }

        setPremove({ from, to });
        setSelected(null);
        return true;
      }

      return false;
    },
    [
      canInteractNow,
      canPremoveNow,
      myControlledColor,
      state.board,
      state.turn,
      state.castling,
      state.enPassant,
      commitMove,
      mode,
    ]
  );

  const getBoardSquareFromClientPos = useCallback(
    (clientX: number, clientY: number): Coord | null => {
      const gridEl = boardGridRef.current;
      if (!gridEl) return null;
      const rect = gridEl.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom ||
        rect.width <= 0 ||
        rect.height <= 0
      ) {
        return null;
      }
      const cIdx = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const rIdx = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return {
        row: flipped ? 7 - rIdx : rIdx,
        col: flipped ? 7 - cIdx : cIdx,
      };
    },
    [flipped]
  );

  // Global pointer tracking for smooth desktop mouse + mobile touch drag-and-drop
  const isTrackingPointer = dragState !== null;
  useEffect(() => {
    if (!isTrackingPointer) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragStateRef.current;
      if (!current) return;
      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;
      const movedEnough = current.active || dx * dx + dy * dy >= 36;
      if (!movedEnough) return;

      const hoverSquare = getBoardSquareFromClientPos(e.clientX, e.clientY);
      if (!current.active) {
        setSelected(current.from);
      }
      setDragState({
        ...current,
        active: true,
        clientX: e.clientX,
        clientY: e.clientY,
        hoverSquare,
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      const current = dragStateRef.current;
      if (current?.active) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);

        const dropSquare = getBoardSquareFromClientPos(e.clientX, e.clientY);
        if (
          dropSquare &&
          (dropSquare.row !== current.from.row || dropSquare.col !== current.from.col)
        ) {
          const applied = attemptMoveOrPremove(current.from, dropSquare, true);
          if (!applied) {
            setSelected(null);
          }
        }
      }
      setDragState(null);
    };

    const handlePointerCancel = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [isTrackingPointer, getBoardSquareFromClientPos, attemptMoveOrPremove]);

  const handleSquarePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    row: number,
    col: number
  ) => {
    if (e.button !== 0 || !interactiveColor) return;
    const piece = state.board[row][col];
    if (!piece || piece.color !== interactiveColor) return;

    setDragState({
      from: { row, col },
      piece,
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      hoverSquare: { row, col },
      active: false,
    });
  };

  const handleSquareClick = (row: number, col: number) => {
    if (suppressClickRef.current) return;
    if (!canInteractNow && !canPremoveNow) return;

    const clickedPiece = state.board[row][col];

    // If a piece is currently selected, try moving or setting a premove
    if (selected) {
      if (selected.row === row && selected.col === col) {
        setSelected(null);
        return;
      }

      if (attemptMoveOrPremove(selected, { row, col }, false)) {
        return;
      }
    }

    // Select own piece (either active turn or premove color)
    if (interactiveColor && clickedPiece && clickedPiece.color === interactiveColor) {
      setSelected({ row, col });
    } else {
      setSelected(null);
      if (canPremoveNow && premove) {
        setPremove(null);
      }
    }
  };

  const handlePromotionChoice = (promoType: PromotionPieceType) => {
    if (!pendingPromotion) return;
    if (pendingPromotion.isPremove) {
      setPremove({
        from: pendingPromotion.from,
        to: pendingPromotion.to,
        promotion: promoType,
      });
      setPendingPromotion(null);
      setSelected(null);
      return;
    }

    const move = findMatchingLegalMove(
      state,
      pendingPromotion.from,
      pendingPromotion.to,
      promoType
    );
    if (move) {
      commitMove(move, mode === 'wifi', false);
    } else {
      setPendingPromotion(null);
    }
  };

  const handleUndo = () => {
    if (mode === 'wifi' || aiThinking || snapshots.length === 0) return;

    lastMoveWasDraggedRef.current = false;
    setSelected(null);
    setPremove(null);
    setDragState(null);
    setPendingPromotion(null);

    if (mode === 'ai') {
      // Undo both AI and human moves when possible so it returns to human's turn
      const stepsBack =
        state.turn === playerColor && snapshots.length >= 2 ? 2 : 1;
      const targetIndex = Math.max(0, snapshots.length - stepsBack);
      setState(snapshots[targetIndex]);
      setSnapshots((prev) => prev.slice(0, targetIndex));
      return;
    }

    const lastSnap = snapshots[snapshots.length - 1];
    setState(lastSnap);
    setSnapshots((prev) => prev.slice(0, -1));
  };

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    lastMoveWasDraggedRef.current = false;
    setMode(nextMode);
    if (nextMode === 'wifi') {
      setFlipped(myWifiColor === 'b');
      if (mp.status !== 'connected') {
        onOpenWifi();
      }
    } else if (nextMode === 'ai') {
      setFlipped(playerColor === 'b');
    } else {
      setFlipped(false);
    }
    setState(createInitialChessState());
    setSnapshots([]);
    setSelected(null);
    setPremove(null);
    setDragState(null);
    setPendingPromotion(null);
    setAiThinking(false);
  };

  const handlePlayerColorChange = (color: PieceColor) => {
    lastMoveWasDraggedRef.current = false;
    setPlayerColor(color);
    setFlipped(color === 'b');
    setState(createInitialChessState());
    setSnapshots([]);
    setSelected(null);
    setPremove(null);
    setDragState(null);
    setPendingPromotion(null);
    setAiThinking(false);
  };

  // Board render coordinates (respecting flipped orientation)
  const displayRows = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );
  const displayCols = useMemo(
    () => (flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]),
    [flipped]
  );

  // Material & captured pieces
  const materialDiff = useMemo(() => computeMaterialDiff(state.board), [state.board]);

  const sortedCapturedByWhite = useMemo(
    () => [...state.capturedByWhite].sort((a, b) => PIECE_ORDER[a] - PIECE_ORDER[b]),
    [state.capturedByWhite]
  );
  const sortedCapturedByBlack = useMemo(
    () => [...state.capturedByBlack].sort((a, b) => PIECE_ORDER[a] - PIECE_ORDER[b]),
    [state.capturedByBlack]
  );

  // Algebraic move pairs
  const movePairs = useMemo(() => {
    const pairs: Array<{ moveNum: number; white?: string; black?: string }> = [];
    for (let i = 0; i < state.history.length; i += 2) {
      pairs.push({
        moveNum: Math.floor(i / 2) + 1,
        white: state.history[i]?.san,
        black: state.history[i + 1]?.san,
      });
    }
    return pairs;
  }, [state.history]);

  // Player bar descriptions
  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';

  const getPlayerLabel = (color: PieceColor): string => {
    const colorName = color === 'w' ? 'Beyaz' : 'Siyah';
    if (mode === 'ai') {
      return color === playerColor ? `Sen (${colorName})` : `Yapay Zeka (${colorName})`;
    }
    if (mode === 'wifi') {
      if (mp.status === 'connected') {
        return color === myWifiColor
          ? `${mp.myName || 'Sen'} (${colorName})`
          : `${mp.peerName || 'Rakip'} (${colorName})`;
      }
      return color === 'w' ? 'Host (Beyaz)' : 'Misafir (Siyah)';
    }
    return color === 'w' ? '1. Oyuncu (Beyaz)' : '2. Oyuncu (Siyah)';
  };

  const renderPlayerBar = (color: PieceColor) => {
    const isTurn = state.status === 'ongoing' && state.turn === color;
    const isChecked = state.inCheck && state.turn === color;
    const captured = color === 'w' ? sortedCapturedByWhite : sortedCapturedByBlack;
    const capturedPieceColor: PieceColor = color === 'w' ? 'b' : 'w';
    const advantage = color === 'w' ? materialDiff : -materialDiff;

    return (
      <div
        className={`theme-surface flex items-center justify-between gap-2 px-3 py-2 ${panelRadius} ${surfaceBorderClass} ${surfaceShadowClass} transition-colors ${
          isChecked
            ? 'bg-red-950/70 border-red-500/70'
            : isTurn
              ? 'bg-slate-900/85'
              : 'bg-slate-900/75 border-slate-700/60'
        }`}
        style={
          !isChecked && isTurn
            ? {
                borderColor: theme.board.accent,
                backgroundColor: hexToRgba(theme.board.accent, 0.16),
              }
            : undefined
        }
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-3.5 h-3.5 ${theme.isPixel ? 'rounded-none' : 'rounded-full'} border-2 shrink-0`}
            style={{
              backgroundColor:
                color === 'w' ? theme.board.pieceLightBg : theme.board.pieceDarkBg,
              borderColor:
                color === 'w' ? theme.board.pieceLightBorder : theme.board.pieceDarkBorder,
            }}
          />
          <span className="text-sm font-semibold text-slate-100 truncate">
            {getPlayerLabel(color)}
          </span>
          {isTurn && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 ${theme.isPixel ? 'rounded-none' : 'rounded-full'} border shrink-0`}
              style={{
                backgroundColor: hexToRgba(theme.board.accent, 0.2),
                borderColor: hexToRgba(theme.board.accent, 0.5),
                color: theme.board.accent,
              }}
            >
              {mode === 'ai' && color !== playerColor && aiThinking ? 'Düşünüyor...' : 'Sıra'}
            </span>
          )}
          {isChecked && (
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 ${theme.isPixel ? 'rounded-none' : 'rounded-full'} bg-red-500/25 text-red-300 border border-red-400/50 shrink-0 animate-pulse`}>
              <AlertTriangle className="w-3 h-3" />
              Şah!
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center -space-x-1">
            {captured.map((type, idx) => (
              <div
                key={`${type}-${idx}`}
                className="w-5 h-5 flex items-center justify-center"
                title={`+${MATERIAL_DISPLAY_VALUES[type]}`}
              >
                <ChessPieceSvg
                  piece={{ color: capturedPieceColor, type }}
                  className="w-5 h-5"
                />
              </div>
            ))}
          </div>
          {advantage > 0 && (
            <span
              className={`text-xs font-bold px-1.5 py-0.5 ${smallRadius} border`}
              style={{
                backgroundColor: hexToRgba(theme.board.highlight, 0.18),
                borderColor: hexToRgba(theme.board.highlight, 0.45),
                color: theme.board.highlight,
              }}
            >
              +{advantage}
            </span>
          )}
        </div>
      </div>
    );
  };

  const resultBanner = useMemo(() => {
    if (state.status === 'ongoing') return null;

    if (state.status === 'checkmate') {
      const winnerLabel = state.winner === 'w' ? 'Beyaz Kazandı!' : 'Siyah Kazandı!';
      return {
        title: 'Şah Mat!',
        subtitle: winnerLabel,
        isDraw: false,
      };
    }
    if (state.status === 'stalemate') {
      return {
        title: 'Pat (Berabere)',
        subtitle: 'Yasal hamle kalmadı, şah tehdit altında değil.',
        isDraw: true,
      };
    }
    if (state.status === 'insufficient') {
      return {
        title: 'Berabere',
        subtitle: 'Yetersiz materyal (mat imkansız).',
        isDraw: true,
      };
    }
    if (state.status === 'fifty_move') {
      return {
        title: 'Berabere',
        subtitle: '50 hamle kuralı (piyon hamlesi veya taş alma yok).',
        isDraw: true,
      };
    }
    return {
      title: 'Berabere',
      subtitle: '3 kez aynı konum tekrarı.',
      isDraw: true,
    };
  }, [state.status, state.winner]);

  return (
    <div
      className="min-h-dvh text-slate-100 flex flex-col safe-top safe-bottom"
      style={{ fontFamily: theme.fontBody }}
    >
      {/* Top Navigation & Controls */}
      <header className="w-full max-w-6xl mx-auto px-3 sm:px-5 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className={`theme-surface inline-flex items-center gap-1.5 px-3 py-2 ${panelRadius} bg-slate-800/80 hover:bg-slate-700/80 ${surfaceBorderClass} border-slate-700 ${surfaceShadowClass} text-sm font-medium transition cursor-pointer`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menü</span>
          </button>
          <div className="flex items-center gap-2 px-2">
            <Crown className="w-5 h-5" style={{ color: theme.board.highlight }} />
            <h1
              className="text-lg sm:text-xl font-bold tracking-tight"
              style={{ fontFamily: theme.fontDisplay }}
            >
              FIDE Satranç
            </h1>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Mode Selector */}
          <div
            className={`theme-surface inline-flex ${panelRadius} bg-slate-900/90 p-1 ${surfaceBorderClass} border-slate-700/80 ${surfaceShadowClass}`}
          >
            <button
              type="button"
              onClick={() => handleModeChange('ai')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smallRadius} text-xs sm:text-sm font-medium transition cursor-pointer ${
                mode === 'ai'
                  ? 'shadow font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
              style={
                mode === 'ai'
                  ? { backgroundColor: theme.board.accent, color: accentTextColor }
                  : undefined
              }
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('local')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smallRadius} text-xs sm:text-sm font-medium transition cursor-pointer ${
                mode === 'local'
                  ? 'shadow font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
              style={
                mode === 'local'
                  ? { backgroundColor: theme.board.accent, color: accentTextColor }
                  : undefined
              }
            >
              <Users className="w-3.5 h-3.5" />
              <span>2 Kişi</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('wifi')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 ${smallRadius} text-xs sm:text-sm font-medium transition cursor-pointer ${
                mode === 'wifi'
                  ? 'shadow font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
              style={
                mode === 'wifi'
                  ? { backgroundColor: theme.board.accent, color: accentTextColor }
                  : undefined
              }
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi</span>
            </button>
          </div>

          {/* Dedicated WiFi Button */}
          <button
            type="button"
            onClick={onOpenWifi}
            className={`theme-surface inline-flex items-center gap-1.5 px-3 py-2 ${panelRadius} ${surfaceBorderClass} ${surfaceShadowClass} text-xs sm:text-sm font-medium transition cursor-pointer ${
              mp.status === 'connected'
                ? ''
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700/80'
            }`}
            style={
              mp.status === 'connected'
                ? {
                    backgroundColor: hexToRgba(theme.board.accent, 0.2),
                    borderColor: hexToRgba(theme.board.accent, 0.55),
                    color: theme.board.accent,
                  }
                : undefined
            }
            title="WiFi Çok Oyunculu"
          >
            <Wifi className="w-4 h-4" />
            <span className="hidden sm:inline">
              {mp.status === 'connected' ? `Oda: ${mp.roomCode}` : 'WiFi'}
            </span>
          </button>
        </div>
      </header>

      {/* Sub-bar: AI Options / WiFi Status / Actions */}
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-5 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'ai' && (
            <>
              <div
                className={`theme-surface inline-flex items-center gap-1 ${panelRadius} bg-slate-900/80 p-1 ${surfaceBorderClass} border-slate-700/70`}
              >
                <span className="text-[11px] text-slate-400 px-1.5 hidden sm:inline">Zorluk:</span>
                {(['easy', 'medium', 'hard'] as AIDifficulty[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-2.5 py-1 ${smallRadius} text-xs font-medium transition cursor-pointer ${
                      difficulty === lvl
                        ? 'font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    style={
                      difficulty === lvl
                        ? {
                            backgroundColor: theme.board.highlight,
                            color: isHexLight(theme.board.highlight) ? '#0f172a' : '#ffffff',
                          }
                        : undefined
                    }
                  >
                    {lvl === 'easy' ? 'Kolay' : lvl === 'medium' ? 'Orta' : 'Zor'}
                  </button>
                ))}
              </div>

              <div
                className={`theme-surface inline-flex items-center gap-1 ${panelRadius} bg-slate-900/80 p-1 ${surfaceBorderClass} border-slate-700/70`}
              >
                <button
                  type="button"
                  onClick={() => handlePlayerColorChange('w')}
                  className={`px-2.5 py-1 ${smallRadius} text-xs font-medium transition cursor-pointer ${
                    playerColor === 'w'
                      ? 'font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  style={
                    playerColor === 'w'
                      ? {
                          backgroundColor: theme.board.pieceLightBg,
                          color: '#0f172a',
                        }
                      : undefined
                  }
                >
                  Beyaz
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayerColorChange('b')}
                  className={`px-2.5 py-1 ${smallRadius} text-xs font-medium transition cursor-pointer ${
                    playerColor === 'b'
                      ? 'font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  style={
                    playerColor === 'b'
                      ? {
                          backgroundColor: theme.board.pieceDarkBg,
                          color: isHexLight(theme.board.pieceDarkBg) ? '#0f172a' : '#ffffff',
                        }
                      : undefined
                  }
                >
                  Siyah
                </button>
              </div>
            </>
          )}

          {mode === 'wifi' && mp.status !== 'connected' && (
            <button
              type="button"
              onClick={onOpenWifi}
              className={`theme-surface inline-flex items-center gap-2 px-3 py-1.5 ${panelRadius} ${surfaceBorderClass} text-xs sm:text-sm font-medium transition cursor-pointer`}
              style={{
                backgroundColor: hexToRgba(theme.board.highlight, 0.16),
                borderColor: hexToRgba(theme.board.highlight, 0.5),
                color: theme.board.highlight,
              }}
            >
              <Wifi className="w-4 h-4" />
              <span>WiFi odası kur veya katıl</span>
            </button>
          )}

          {mode === 'wifi' && mp.status === 'connected' && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`theme-surface inline-flex items-center gap-2 px-3 py-1.5 ${panelRadius} ${surfaceBorderClass} text-xs sm:text-sm text-slate-200`}
                style={{
                  backgroundColor: hexToRgba(theme.board.accent, 0.15),
                  borderColor: hexToRgba(theme.board.accent, 0.45),
                }}
              >
                <span>
                  Rol:{' '}
                  <strong className="text-white">
                    {mp.isHost ? 'Host' : 'Misafir'} ({myWifiColor === 'w' ? 'Beyaz' : 'Siyah'})
                  </strong>
                </span>
                <span style={{ color: theme.board.accent }}>•</span>
                <span>Rakip: {mp.peerName || 'Bağlı'}</span>
              </div>
              <button
                type="button"
                onClick={() => resetGame(true)}
                className={`theme-surface inline-flex items-center gap-1.5 px-3 py-1.5 ${panelRadius} bg-slate-800/80 hover:bg-slate-700/80 ${surfaceBorderClass} border-slate-700 ${surfaceShadowClass} text-xs sm:text-sm font-medium transition cursor-pointer`}
                title="Tarafları Değiş (Yeni Oyun)"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Tarafları Değiş</span>
              </button>
            </div>
          )}

          {mode === 'local' && (
            <button
              type="button"
              onClick={() => {
                const next = !autoFlipLocal;
                setAutoFlipLocal(next);
                if (next) {
                  setFlipped(state.turn === 'b');
                }
              }}
              className={`theme-surface inline-flex items-center gap-1.5 px-3 py-1.5 ${panelRadius} ${surfaceBorderClass} ${surfaceShadowClass} text-xs sm:text-sm font-medium transition cursor-pointer ${
                autoFlipLocal
                  ? ''
                  : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700 text-slate-200'
              }`}
              style={
                autoFlipLocal
                  ? {
                      backgroundColor: hexToRgba(theme.board.accent, 0.22),
                      borderColor: hexToRgba(theme.board.accent, 0.6),
                      color: theme.board.accent,
                    }
                  : undefined
              }
              title="Her hamleden sonra tahtayı sıradaki oyuncuya çevir"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>Oto Çevir</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {premove && (
            <button
              type="button"
              onClick={() => setPremove(null)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 ${panelRadius} bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-semibold transition cursor-pointer`}
              title="Ön hamleyi iptal et"
            >
              <X className="w-3.5 h-3.5" />
              <span>Ön Hamle İptal</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className={`theme-surface inline-flex items-center gap-1.5 px-3 py-1.5 ${panelRadius} bg-slate-800/80 hover:bg-slate-700/80 ${surfaceBorderClass} border-slate-700 ${surfaceShadowClass} text-xs sm:text-sm font-medium transition cursor-pointer`}
            title="Tahtayı Çevir"
          >
            <ArrowUpDown className="w-4 h-4" />
            <span className="hidden sm:inline">Çevir</span>
          </button>

          {mode !== 'wifi' && (
            <button
              type="button"
              onClick={handleUndo}
              disabled={snapshots.length === 0 || aiThinking}
              className={`theme-surface inline-flex items-center gap-1.5 px-3 py-1.5 ${panelRadius} bg-slate-800/80 hover:bg-slate-700/80 disabled:opacity-40 disabled:cursor-not-allowed ${surfaceBorderClass} border-slate-700 ${surfaceShadowClass} text-xs sm:text-sm font-medium transition cursor-pointer`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Geri Al</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => resetGame(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 ${panelRadius} ${theme.isPixel || theme.isAnime ? 'border-2 border-black' : ''} ${surfaceShadowClass} text-xs sm:text-sm font-semibold shadow transition hover:brightness-110 cursor-pointer`}
            style={{ backgroundColor: theme.board.accent, color: accentTextColor }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Yeni Oyun</span>
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pb-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        {/* Board Column */}
        <div className="flex flex-col items-center w-full gap-2.5">
          <div className="w-full max-w-[540px]">{renderPlayerBar(topColor)}</div>

          {/* Board Frame */}
          <div
            className={`relative w-full max-w-[540px] aspect-square p-2 sm:p-3 ${cardRadius} ${
              theme.isPixel
                ? 'border-[3px] shadow-[5px_5px_0_#000]'
                : theme.isAnime
                  ? 'border-[3px] shadow-[5px_5px_0_#090d16]'
                  : 'border-2 shadow-2xl'
            }`}
            style={{
              backgroundColor: theme.board.frameBg,
              borderColor: theme.board.frameBorder,
            }}
          >
            <div
              ref={boardGridRef}
              onContextMenu={(e) => {
                e.preventDefault();
                setSelected(null);
                setPremove(null);
              }}
              className={`relative w-full h-full grid grid-cols-8 grid-rows-8 ${smallRadius} overflow-hidden border touch-none select-none`}
              style={{ borderColor: hexToRgba(theme.board.frameBorder, 0.75) }}
            >
              {displayRows.map((row, displayRIdx) =>
                displayCols.map((col, displayCIdx) => {
                  const isLight = (row + col) % 2 === 0;
                  const piece = state.board[row][col];
                  const isSelected = selected?.row === row && selected?.col === col;
                  const isLastMove =
                    (state.lastMove?.from.row === row && state.lastMove?.from.col === col) ||
                    (state.lastMove?.to.row === row && state.lastMove?.to.col === col);
                  const isPremoveSquare =
                    (premove?.from.row === row && premove?.from.col === col) ||
                    (premove?.to.row === row && premove?.to.col === col);
                  const isDragSource =
                    dragState?.active &&
                    dragState.from.row === row &&
                    dragState.from.col === col;
                  const isDragHover =
                    dragState?.active &&
                    dragState.hoverSquare?.row === row &&
                    dragState.hoverSquare?.col === col &&
                    (dragState.from.row !== row || dragState.from.col !== col);
                  const isKingCheckedSquare =
                    state.inCheck &&
                    piece?.type === 'K' &&
                    piece?.color === state.turn;

                  const legalTarget = legalMovesForSelected.find(
                    (m) => m.to.row === row && m.to.col === col
                  );
                  const premoveTarget = premoveTargetsForSelected.some(
                    (t) => t.row === row && t.col === col
                  );
                  const isCaptureTarget = Boolean(
                    legalTarget && (legalTarget.captured || legalTarget.isEnPassant)
                  );

                  const showRankLabel = displayCIdx === 0;
                  const showFileLabel = displayRIdx === 7;
                  const rankText = String(8 - row);
                  const fileText = String.fromCharCode(97 + col);

                  const squareBgColor = isLight
                    ? theme.board.lightSquare
                    : theme.board.darkSquare;
                  const oppositeSquareColor = isLight
                    ? theme.board.darkSquare
                    : theme.board.lightSquare;
                  const isBgLight = isHexLight(squareBgColor);
                  const coordColor = isBgLight
                    ? !isHexLight(oppositeSquareColor)
                      ? oppositeSquareColor
                      : '#1e293b'
                    : isHexLight(oppositeSquareColor)
                      ? oppositeSquareColor
                      : '#cbd5e1';

                  const canDragOrSelectPiece = Boolean(
                    interactiveColor && piece && piece.color === interactiveColor
                  );

                  return (
                    <button
                      key={`${row}-${col}`}
                      type="button"
                      onPointerDown={(e) => handleSquarePointerDown(e, row, col)}
                      onClick={() => handleSquareClick(row, col)}
                      className={`relative flex items-center justify-center w-full h-full transition-colors duration-100 focus:outline-none touch-none ${
                        canDragOrSelectPiece
                          ? 'cursor-grab active:cursor-grabbing'
                          : canInteractNow || canPremoveNow
                            ? 'cursor-pointer'
                            : 'cursor-default'
                      }`}
                      style={{ backgroundColor: squareBgColor }}
                      aria-label={`${fileText}${rankText}`}
                    >
                      {/* Last move highlight */}
                      {isLastMove && !isSelected && !isPremoveSquare && (
                        <>
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              backgroundColor: theme.board.highlight,
                              opacity: isLight ? 0.36 : 0.42,
                            }}
                          />
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              boxShadow: `inset 0 0 0 2px ${hexToRgba(theme.board.highlight, 0.85)}`,
                            }}
                          />
                        </>
                      )}

                      {/* Queued premove highlight */}
                      {isPremoveSquare && (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            backgroundColor: 'rgba(244, 63, 94, 0.42)',
                            boxShadow: 'inset 0 0 0 2.5px rgba(251, 113, 133, 0.9)',
                          }}
                        />
                      )}

                      {/* Drag hover highlight */}
                      {isDragHover && (
                        <div
                          className="absolute inset-0 pointer-events-none z-10"
                          style={{
                            boxShadow: `inset 0 0 0 3px ${
                              canPremoveNow ? '#fb7185' : theme.board.highlight
                            }`,
                            backgroundColor: canPremoveNow
                              ? 'rgba(244, 63, 94, 0.22)'
                              : hexToRgba(theme.board.accent, 0.22),
                          }}
                        />
                      )}

                      {/* Selected square highlight */}
                      {isSelected && (
                        <>
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              backgroundColor: canPremoveNow ? '#f43f5e' : theme.board.accent,
                              opacity: 0.42,
                            }}
                          />
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              boxShadow: `inset 0 0 0 3px ${
                                canPremoveNow ? '#fda4af' : theme.board.highlight
                              }`,
                            }}
                          />
                        </>
                      )}

                      {/* Check Warning Glow */}
                      {isKingCheckedSquare && (
                        <div className="absolute inset-0 bg-red-600/75 ring-2 ring-inset ring-red-300 shadow-[inset_0_0_16px_rgba(239,68,68,0.85)] animate-pulse pointer-events-none" />
                      )}

                      {/* Rank coordinate */}
                      {showRankLabel && (
                        <span
                          className="absolute top-0.5 left-1 text-[10px] font-bold leading-none select-none pointer-events-none z-10"
                          style={{ color: coordColor }}
                        >
                          {rankText}
                        </span>
                      )}

                      {/* File coordinate */}
                      {showFileLabel && (
                        <span
                          className="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none select-none pointer-events-none z-10"
                          style={{ color: coordColor }}
                        >
                          {fileText}
                        </span>
                      )}

                      {/* Piece */}
                      {piece && (() => {
                        let glideFrom: Coord | null = null;
                        if (state.lastMove) {
                          const isMainDestination =
                            state.lastMove.to.row === row && state.lastMove.to.col === col;
                          if (isMainDestination) {
                            if (!lastMoveWasDraggedRef.current) {
                              glideFrom = state.lastMove.from;
                            }
                          } else if (
                            Math.abs(state.lastMove.to.col - state.lastMove.from.col) === 2 &&
                            state.lastMove.to.row === row &&
                            piece.type === 'R' &&
                            state.board[state.lastMove.to.row]?.[state.lastMove.to.col]?.type === 'K'
                          ) {
                            if (state.lastMove.to.col > state.lastMove.from.col && col === 5) {
                              glideFrom = { row, col: 7 };
                            } else if (state.lastMove.to.col < state.lastMove.from.col && col === 3) {
                              glideFrom = { row, col: 0 };
                            }
                          }
                        }

                        const glideKey = glideFrom
                          ? `glide-${state.history.length}-${row}-${col}`
                          : 'piece';
                        const glideStyle: React.CSSProperties | undefined = glideFrom
                          ? (() => {
                              const dFromRow = flipped ? 7 - glideFrom.row : glideFrom.row;
                              const dFromCol = flipped ? 7 - glideFrom.col : glideFrom.col;
                              const dToRow = flipped ? 7 - row : row;
                              const dToCol = flipped ? 7 - col : col;
                              return {
                                '--glide-x': `${(dFromCol - dToCol) * 100}%`,
                                '--glide-y': `${(dFromRow - dToRow) * 100}%`,
                              } as React.CSSProperties;
                            })()
                          : undefined;

                        return (
                          <div
                            key={glideKey}
                            className={`relative z-10 w-full h-full flex items-center justify-center pointer-events-none transition-transform duration-150 ${
                              isDragSource
                                ? 'opacity-25 scale-90'
                                : isSelected
                                  ? 'scale-110 -translate-y-0.5'
                                  : ''
                            } ${
                              glideFrom
                                ? 'animate-piece-glide'
                                : isKingCheckedSquare
                                  ? 'animate-error-shake'
                                  : ''
                            }`}
                            style={glideStyle}
                          >
                            <ChessPieceSvg piece={piece} />
                          </div>
                        );
                      })()}

                      {/* Legal move indicator */}
                      {legalTarget && !isCaptureTarget && (
                        <span
                          className={`absolute z-10 w-[30%] h-[30%] ${
                            theme.isPixel ? 'rounded-none' : 'rounded-full'
                          } opacity-85 pointer-events-none animate-valid-pulse`}
                          style={{
                            backgroundColor: theme.board.accent,
                            boxShadow: '0 0 0 1.5px rgba(15, 23, 42, 0.55)',
                          }}
                        />
                      )}
                      {legalTarget && isCaptureTarget && (
                        <span
                          className={`absolute z-10 inset-[6%] ${
                            theme.isPixel ? 'rounded-none' : 'rounded-full'
                          } border-[3.5px] sm:border-[4.5px] opacity-90 pointer-events-none animate-valid-pulse`}
                          style={{
                            borderColor: theme.board.highlight,
                            boxShadow:
                              'inset 0 0 0 1px rgba(15, 23, 42, 0.45), 0 0 0 1px rgba(15, 23, 42, 0.45)',
                          }}
                        />
                      )}

                      {/* Premove target indicator */}
                      {!legalTarget && premoveTarget && (
                        <span
                          className={`absolute z-10 w-[26%] h-[26%] ${
                            theme.isPixel ? 'rounded-none' : 'rounded-full'
                          } pointer-events-none`}
                          style={{
                            backgroundColor: 'rgba(244, 63, 94, 0.68)',
                            boxShadow: '0 0 0 1.5px rgba(255, 255, 255, 0.45)',
                          }}
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Floating Dragged Piece (Mouse + Touch) */}
            {dragState?.active && (
              <div
                className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-1/2 w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center drop-shadow-[0_10px_14px_rgba(0,0,0,0.6)]"
                style={{
                  left: dragState.clientX,
                  top: dragState.clientY,
                }}
              >
                <ChessPieceSvg piece={dragState.piece} className="w-full h-full" />
              </div>
            )}

            {/* Pawn Promotion Modal */}
            {pendingPromotion && (
              <div className={`absolute inset-0 bg-slate-950/75 backdrop-blur-xs ${cardRadius} flex items-center justify-center p-4 z-20 animate-pop`}>
                <div className={`theme-surface bg-slate-900 ${surfaceBorderClass} border-slate-700 ${cardRadius} p-4 shadow-2xl w-full max-w-xs text-center`}>
                  <h2
                    className="text-base font-bold text-white mb-3"
                    style={{ fontFamily: theme.fontDisplay }}
                  >
                    {pendingPromotion.isPremove
                      ? 'Ön Hamle Terfisi Seçin'
                      : 'Piyon Terfisi Seçin'}
                  </h2>
                  <div className="grid grid-cols-4 gap-2">
                    {(['Q', 'R', 'B', 'N'] as PromotionPieceType[]).map((promo) => (
                      <button
                        key={promo}
                        type="button"
                        onClick={() => handlePromotionChoice(promo)}
                        className={`theme-surface flex flex-col items-center justify-center gap-1 p-2 ${panelRadius} bg-slate-800 ${surfaceBorderClass} border-slate-600 hover:brightness-110 transition cursor-pointer`}
                      >
                        <div className="w-11 h-11 flex items-center justify-center">
                          <ChessPieceSvg
                            piece={{
                              color:
                                pendingPromotion.isPremove && myControlledColor
                                  ? myControlledColor
                                  : state.turn,
                              type: promo,
                            }}
                            className="w-10 h-10"
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-200">
                          {PIECE_TR_NAMES[promo]}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPromotion(null)}
                    className="mt-3 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    İptal
                  </button>
                </div>
              </div>
            )}

            {/* Game Over Overlay */}
            {resultBanner && (
              <div className={`absolute inset-0 bg-slate-950/70 backdrop-blur-xs ${cardRadius} flex items-center justify-center p-4 z-20 animate-pop`}>
                <div
                  className={`theme-surface bg-slate-900/95 ${surfaceBorderClass} ${cardRadius} p-5 shadow-2xl max-w-xs w-full text-center`}
                  style={{ borderColor: hexToRgba(theme.board.accent, 0.5) }}
                >
                  <div
                    className={`mx-auto w-12 h-12 ${theme.isPixel ? 'rounded-none' : 'rounded-full'} border flex items-center justify-center mb-3`}
                    style={{
                      backgroundColor: hexToRgba(theme.board.highlight, 0.18),
                      borderColor: hexToRgba(theme.board.highlight, 0.5),
                    }}
                  >
                    {resultBanner.isDraw ? (
                      <Handshake className="w-6 h-6" style={{ color: theme.board.highlight }} />
                    ) : (
                      <Trophy className="w-6 h-6" style={{ color: theme.board.highlight }} />
                    )}
                  </div>
                  <h2
                    className="text-xl font-bold text-white"
                    style={{ fontFamily: theme.fontDisplay }}
                  >
                    {resultBanner.title}
                  </h2>
                  <p className="text-sm text-slate-300 mt-1 mb-4">{resultBanner.subtitle}</p>
                  <button
                    type="button"
                    onClick={() => resetGame(true)}
                    className={`w-full py-2.5 px-4 ${panelRadius} font-semibold text-sm transition hover:brightness-110 cursor-pointer`}
                    style={{ backgroundColor: theme.board.accent, color: accentTextColor }}
                  >
                    {mode === 'wifi' ? 'Yeni Oyun (Taraflar Değişir)' : 'Yeni Oyun Başlat'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="w-full max-w-[540px]">{renderPlayerBar(bottomColor)}</div>
        </div>

        {/* Sidebar: Status & Algebraic Move List */}
        <aside
          className={`theme-surface w-full bg-slate-900/80 ${surfaceBorderClass} border-slate-700/70 ${cardRadius} ${surfaceShadowClass} p-3.5 sm:p-4 flex flex-col gap-3 lg:h-[620px]`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div>
              <h2
                className="text-sm font-bold text-slate-100"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Hamle Geçmişi
              </h2>
              <p className="text-xs text-slate-400">
                {state.status === 'ongoing'
                  ? `Sıra: ${state.turn === 'w' ? 'Beyaz' : 'Siyah'} • Hamle ${state.fullMoveNumber}`
                  : resultBanner?.title}
              </p>
            </div>
            <span className={`text-xs px-2 py-1 ${smallRadius} bg-slate-800 text-slate-300 border border-slate-700`}>
              50-Hamle: {Math.floor(state.halfMoveClock / 2)}/50
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-1 min-h-[160px] max-h-[260px] lg:max-h-none">
            {movePairs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 py-8 text-center">
                Henüz hamle yapılmadı. Beyaz ile oyuna başlayın.
              </div>
            ) : (
              <div className="space-y-1 text-sm font-mono">
                {movePairs.map((pair, idx) => {
                  const isLastPair = idx === movePairs.length - 1;
                  const lastWasWhite = isLastPair && !pair.black;
                  const lastWasBlack = isLastPair && Boolean(pair.black);
                  return (
                    <div
                      key={pair.moveNum}
                      className={`grid grid-cols-[42px_1fr_1fr] items-center gap-1 px-2 py-1 ${smallRadius} odd:bg-slate-800/40`}
                    >
                      <span className="text-slate-500 text-xs">{pair.moveNum}.</span>
                      <span
                        className={`px-2 py-0.5 ${smallRadius} ${
                          lastWasWhite ? 'font-semibold' : 'text-slate-200'
                        }`}
                        style={
                          lastWasWhite
                            ? {
                                backgroundColor: hexToRgba(theme.board.accent, 0.24),
                                color: theme.board.accent,
                              }
                            : undefined
                        }
                      >
                        {pair.white ?? ''}
                      </span>
                      <span
                        className={`px-2 py-0.5 ${smallRadius} ${
                          lastWasBlack ? 'font-semibold' : 'text-slate-200'
                        }`}
                        style={
                          lastWasBlack
                            ? {
                                backgroundColor: hexToRgba(theme.board.accent, 0.24),
                                color: theme.board.accent,
                              }
                            : undefined
                        }
                      >
                        {pair.black ?? ''}
                      </span>
                    </div>
                  );
                })}
                <div ref={moveListEndRef} />
              </div>
            )}
          </div>

          {/* FIDE Rule Hints */}
          <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center justify-between">
              <span>Kurallar</span>
              <span className="font-medium" style={{ color: theme.board.accent }}>
                Tam FIDE Uyumlu
              </span>
            </div>
            <p className="text-slate-500 leading-relaxed">
              Rok, geçerken alma (en passant), piyon terfisi, şah mat, pat, yetersiz materyal,
              50 hamle ve 3 kez konum tekrarı aktiftir.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default ChessGame;
