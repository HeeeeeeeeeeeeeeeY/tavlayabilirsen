import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eraser,
  Lightbulb,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Wifi,
} from 'lucide-react';
import { GameProps, NetMessage } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import {
  CellCoord,
  DIFFICULTY_OPTIONS,
  SudokuDifficulty,
  SudokuGrid,
  SudokuPuzzleData,
  calculateProgress,
  cloneGrid,
  countRemainingDigits,
  generateSudoku,
  getConflicts,
  getHint,
  isBoardComplete,
} from './sudokuEngine';

type NotesGrid = number[][][];

interface HistoryEntry {
  board: SudokuGrid;
  notes: NotesGrid;
  selected: CellCoord | null;
}

interface PeerRaceState {
  progress: number;
  completed: boolean;
  finishTime: number | null;
  mistakes: number;
  waitingForStart: boolean;
}

const GRID_SIZE = 9;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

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

function createEmptyNotes(): NotesGrid {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => [])
  );
}

function cloneNotes(notes: NotesGrid): NotesGrid {
  return notes.map((row) => row.map((cell) => [...cell]));
}

function createRandomSeed(): number {
  return (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSudokuDifficulty(value: unknown): value is SudokuDifficulty {
  return (
    value === 'easy' ||
    value === 'medium' ||
    value === 'hard' ||
    value === 'expert'
  );
}

function removeCandidateFromPeers(
  notes: NotesGrid,
  row: number,
  col: number,
  digit: number
): void {
  for (let i = 0; i < GRID_SIZE; i++) {
    if (notes[row][i].length > 0) {
      notes[row][i] = notes[row][i].filter((d) => d !== digit);
    }
    if (notes[i][col].length > 0) {
      notes[i][col] = notes[i][col].filter((d) => d !== digit);
    }
  }

  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (notes[r][c].length > 0) {
        notes[r][c] = notes[r][c].filter((d) => d !== digit);
      }
    }
  }
}

export const SudokuGame: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
  const { theme } = useTheme();
  const accentTextColor = isHexLight(theme.board.accent) ? '#0f172a' : '#ffffff';
  const cardRadius = theme.isPixel ? 'rounded-none' : 'rounded-2xl';
  const ctrlRadius = theme.isPixel ? 'rounded-none' : 'rounded-xl';
  const pillRadius = theme.isPixel ? 'rounded-none' : 'rounded-lg';
  const surfaceBorderClass = theme.isPixel || theme.isAnime ? 'border-2' : 'border';
  const surfaceShadowClass = theme.isPixel
    ? 'shadow-[3px_3px_0_#000]'
    : theme.isAnime
      ? 'shadow-[4px_4px_0_#090d16]'
      : 'shadow-lg';

  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('medium');
  const [puzzleData, setPuzzleData] = useState<SudokuPuzzleData>(() =>
    generateSudoku(createRandomSeed(), 'medium')
  );
  const [board, setBoard] = useState<SudokuGrid>(() =>
    cloneGrid(puzzleData.puzzle)
  );
  const [notes, setNotes] = useState<NotesGrid>(() => createEmptyNotes());
  const [selected, setSelected] = useState<CellCoord | null>(null);
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [completed, setCompleted] = useState<boolean>(false);

  const [peerRace, setPeerRace] = useState<PeerRaceState>({
    progress: 0,
    completed: false,
    finishTime: null,
    mistakes: 0,
    waitingForStart: false,
  });

  const isWifiConnected = mp.status === 'connected';

  // Refs to keep multiplayer handlers free of stale closures
  const puzzleDataRef = useRef(puzzleData);
  puzzleDataRef.current = puzzleData;

  const peerWaitingRef = useRef(peerRace.waitingForStart);
  peerWaitingRef.current = peerRace.waitingForStart;

  const wasConnectedRef = useRef(false);
  const lastSentProgressRef = useRef<{
    seed: number;
    progress: number;
    completed: boolean;
  }>({
    seed: -1,
    progress: -1,
    completed: false,
  });

  const applyPuzzle = useCallback(
    (data: SudokuPuzzleData, waitingForStart = false) => {
      setDifficulty(data.difficulty);
      setPuzzleData(data);
      setBoard(cloneGrid(data.puzzle));
      setNotes(createEmptyNotes());
      setSelected(null);
      setHistory([]);
      setMistakes(0);
      setHintsUsed(0);
      setElapsedSeconds(0);
      setCompleted(false);
      setPeerRace({
        progress: 0,
        completed: false,
        finishTime: null,
        mistakes: 0,
        waitingForStart,
      });
      lastSentProgressRef.current = {
        seed: data.seed,
        progress: 0,
        completed: false,
      };
    },
    []
  );

  const startNewGame = useCallback(
    (nextDifficulty: SudokuDifficulty = difficulty) => {
      if (isWifiConnected && !mp.isHost) {
        // Guest asks Host to start a synchronized new race
        mp.send({
          type: 'restart',
          gameId: 'sudoku',
          payload: { difficulty: nextDifficulty },
        });
        return;
      }

      const seed = createRandomSeed();
      const data = generateSudoku(seed, nextDifficulty);
      applyPuzzle(data, false);

      if (isWifiConnected && mp.isHost) {
        mp.send({
          type: 'state',
          gameId: 'sudoku',
          payload: {
            seed: data.seed,
            difficulty: data.difficulty,
          },
        });
      }
    },
    [applyPuzzle, difficulty, isWifiConnected, mp]
  );

  // Timer
  useEffect(() => {
    if (completed || (isWifiConnected && peerRace.waitingForStart)) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [completed, isWifiConnected, peerRace.waitingForStart]);

  // Initial WiFi synchronization on connection
  useEffect(() => {
    if (isWifiConnected && !wasConnectedRef.current) {
      wasConnectedRef.current = true;
      if (mp.isHost) {
        const seed = createRandomSeed();
        const data = generateSudoku(seed, difficulty);
        applyPuzzle(data, false);
        mp.send({
          type: 'state',
          gameId: 'sudoku',
          payload: {
            seed: data.seed,
            difficulty: data.difficulty,
          },
        });
      } else {
        setPeerRace({
          progress: 0,
          completed: false,
          finishTime: null,
          mistakes: 0,
          waitingForStart: true,
        });
        mp.send({
          type: 'meta',
          gameId: 'sudoku',
          payload: { requestSync: true },
        });
      }
    } else if (!isWifiConnected && wasConnectedRef.current) {
      wasConnectedRef.current = false;
      setPeerRace((prev) => ({ ...prev, waitingForStart: false }));
    }
  }, [applyPuzzle, difficulty, isWifiConnected, mp]);

  // Subscribe to incoming WiFi messages
  useEffect(() => {
    const unsubscribe = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== 'sudoku') return;

      if (msg.type === 'meta' && isRecord(msg.payload)) {
        if (msg.payload.requestSync === true && mp.isHost) {
          const current = puzzleDataRef.current;
          mp.send({
            type: 'state',
            gameId: 'sudoku',
            payload: {
              seed: current.seed,
              difficulty: current.difficulty,
            },
          });
        }
        return;
      }

      if (msg.type === 'restart') {
        if (mp.isHost) {
          const requestedDiff =
            isRecord(msg.payload) && isSudokuDifficulty(msg.payload.difficulty)
              ? msg.payload.difficulty
              : puzzleDataRef.current.difficulty;
          const seed = createRandomSeed();
          const data = generateSudoku(seed, requestedDiff);
          applyPuzzle(data, false);
          mp.send({
            type: 'state',
            gameId: 'sudoku',
            payload: {
              seed: data.seed,
              difficulty: data.difficulty,
            },
          });
        }
        return;
      }

      if (msg.type === 'state' && isRecord(msg.payload)) {
        const payload = msg.payload;

        if (
          typeof payload.seed === 'number' &&
          isSudokuDifficulty(payload.difficulty)
        ) {
          const current = puzzleDataRef.current;
          const isNewSeed =
            payload.seed !== current.seed ||
            payload.difficulty !== current.difficulty ||
            peerWaitingRef.current;

          if (isNewSeed) {
            const synced = generateSudoku(payload.seed, payload.difficulty);
            applyPuzzle(synced, false);
          }
          return;
        }

        if (typeof payload.progress === 'number') {
          const clampedProgress = Math.max(
            0,
            Math.min(100, Math.round(payload.progress))
          );
          const peerDone = Boolean(payload.completed);
          const finishTime =
            typeof payload.finishTime === 'number' ? payload.finishTime : null;
          const peerErrs =
            typeof payload.mistakes === 'number' ? payload.mistakes : 0;

          setPeerRace((prev) => ({
            ...prev,
            progress: clampedProgress,
            completed: peerDone,
            finishTime: finishTime ?? prev.finishTime,
            mistakes: peerErrs,
            waitingForStart: false,
          }));
        }
      }
    });

    return unsubscribe;
  }, [applyPuzzle, mp]);

  const myProgress = useMemo(
    () => calculateProgress(board, puzzleData.puzzle, puzzleData.solution),
    [board, puzzleData.puzzle, puzzleData.solution]
  );

  // Broadcast live progress & finish time in WiFi Race Mode
  useEffect(() => {
    if (!isWifiConnected || peerRace.waitingForStart) return;

    const last = lastSentProgressRef.current;
    if (
      last.seed === puzzleData.seed &&
      last.progress === myProgress &&
      last.completed === completed
    ) {
      return;
    }

    lastSentProgressRef.current = {
      seed: puzzleData.seed,
      progress: myProgress,
      completed,
    };

    mp.send({
      type: 'state',
      gameId: 'sudoku',
      payload: {
        progress: myProgress,
        completed,
        finishTime: completed ? elapsedSeconds : null,
        mistakes,
      },
    });
  }, [
    completed,
    elapsedSeconds,
    isWifiConnected,
    mistakes,
    mp,
    myProgress,
    peerRace.waitingForStart,
    puzzleData.seed,
  ]);

  const conflicts = useMemo(() => getConflicts(board), [board]);
  const remainingDigits = useMemo(
    () => countRemainingDigits(board, puzzleData.solution),
    [board, puzzleData.solution]
  );

  const handleDigitInput = useCallback(
    (digit: number) => {
      if (completed || !selected) return;
      if (isWifiConnected && peerRace.waitingForStart) return;

      const { row, col } = selected;
      if (puzzleData.puzzle[row][col] !== 0) return;

      if (notesMode) {
        if (board[row][col] !== 0) return;

        setHistory((prev) => [
          ...prev,
          { board: cloneGrid(board), notes: cloneNotes(notes), selected },
        ]);

        const nextNotes = cloneNotes(notes);
        const existing = nextNotes[row][col];
        if (existing.includes(digit)) {
          nextNotes[row][col] = existing.filter((d) => d !== digit);
        } else {
          nextNotes[row][col] = [...existing, digit].sort((a, b) => a - b);
        }
        setNotes(nextNotes);
        return;
      }

      if (board[row][col] === digit) return;

      setHistory((prev) => [
        ...prev,
        { board: cloneGrid(board), notes: cloneNotes(notes), selected },
      ]);

      const nextBoard = cloneGrid(board);
      const nextNotes = cloneNotes(notes);
      nextBoard[row][col] = digit;
      nextNotes[row][col] = [];

      if (digit === puzzleData.solution[row][col]) {
        removeCandidateFromPeers(nextNotes, row, col, digit);
      } else {
        setMistakes((prev) => prev + 1);
      }

      setBoard(nextBoard);
      setNotes(nextNotes);

      if (isBoardComplete(nextBoard, puzzleData.solution)) {
        setCompleted(true);
      }
    },
    [
      board,
      completed,
      isWifiConnected,
      notes,
      notesMode,
      peerRace.waitingForStart,
      puzzleData.puzzle,
      puzzleData.solution,
      selected,
    ]
  );

  const handleErase = useCallback(() => {
    if (completed || !selected) return;
    if (isWifiConnected && peerRace.waitingForStart) return;

    const { row, col } = selected;
    if (puzzleData.puzzle[row][col] !== 0) return;
    if (board[row][col] === 0 && notes[row][col].length === 0) return;

    setHistory((prev) => [
      ...prev,
      { board: cloneGrid(board), notes: cloneNotes(notes), selected },
    ]);

    const nextBoard = cloneGrid(board);
    const nextNotes = cloneNotes(notes);
    nextBoard[row][col] = 0;
    nextNotes[row][col] = [];

    setBoard(nextBoard);
    setNotes(nextNotes);
  }, [
    board,
    completed,
    isWifiConnected,
    notes,
    peerRace.waitingForStart,
    puzzleData.puzzle,
    selected,
  ]);

  const handleUndo = useCallback(() => {
    if (completed || history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setBoard(last.board);
    setNotes(last.notes);
    setSelected(last.selected);
  }, [completed, history]);

  const handleHint = useCallback(() => {
    if (completed) return;
    if (isWifiConnected && peerRace.waitingForStart) return;

    const hint = getHint(board, puzzleData.solution, selected);
    if (!hint) return;

    setHistory((prev) => [
      ...prev,
      { board: cloneGrid(board), notes: cloneNotes(notes), selected },
    ]);

    const nextBoard = cloneGrid(board);
    const nextNotes = cloneNotes(notes);
    nextBoard[hint.row][hint.col] = hint.value;
    nextNotes[hint.row][hint.col] = [];
    removeCandidateFromPeers(nextNotes, hint.row, hint.col, hint.value);

    setBoard(nextBoard);
    setNotes(nextNotes);
    setSelected({ row: hint.row, col: hint.col });
    setHintsUsed((prev) => prev + 1);

    if (isBoardComplete(nextBoard, puzzleData.solution)) {
      setCompleted(true);
    }
  }, [
    board,
    completed,
    isWifiConnected,
    notes,
    peerRace.waitingForStart,
    puzzleData.solution,
    selected,
  ]);

  // Keyboard support (1-9, arrow keys, Backspace/Delete, N for notes, Z for undo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key >= '1' && e.key <= '9' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleDigitInput(Number(e.key));
        return;
      }

      if (
        (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        handleErase();
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        setSelected((prev) => {
          if (!prev) return { row: 0, col: 0 };
          let { row, col } = prev;
          if (e.key === 'ArrowUp') row = (row + 8) % 9;
          if (e.key === 'ArrowDown') row = (row + 1) % 9;
          if (e.key === 'ArrowLeft') col = (col + 8) % 9;
          if (e.key === 'ArrowRight') col = (col + 1) % 9;
          return { row, col };
        });
        return;
      }

      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setNotesMode((prev) => !prev);
        return;
      }

      if ((e.key === 'z' || e.key === 'Z') && !e.altKey) {
        e.preventDefault();
        handleUndo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigitInput, handleErase, handleUndo]);

  const selectedValue =
    selected !== null ? board[selected.row][selected.col] : 0;

  const currentDiffMeta =
    DIFFICULTY_OPTIONS.find((d) => d.id === difficulty) ?? DIFFICULTY_OPTIONS[1];

  const myName = mp.myName || 'Sen';
  const peerName = mp.peerName || 'Rakip';

  const raceWinnerText = useMemo(() => {
    if (!isWifiConnected || !completed) return null;
    if (!peerRace.completed) {
      return 'Rakibinden önce bitirdin!';
    }
    if (peerRace.finishTime !== null) {
      if (elapsedSeconds < peerRace.finishTime) {
        return `Kazandın! (${formatDuration(elapsedSeconds)} vs ${formatDuration(peerRace.finishTime)})`;
      }
      if (elapsedSeconds > peerRace.finishTime) {
        return `Yarışı tamamladın! Rakip süresi: ${formatDuration(peerRace.finishTime)}`;
      }
      return `Berabere! İki oyuncu da ${formatDuration(elapsedSeconds)} sürede bitirdi.`;
    }
    return 'Yarışı tamamladın!';
  }, [completed, elapsedSeconds, isWifiConnected, peerRace.completed, peerRace.finishTime]);

  return (
    <div
      className="min-h-dvh w-full text-slate-100 flex flex-col items-center px-3 py-3 sm:py-5 safe-top safe-bottom"
      style={{ fontFamily: theme.fontBody }}
    >
      <div className="w-full max-w-xl flex flex-col gap-3">
        {/* Header Bar */}
        <header
          className={`theme-surface flex items-center justify-between gap-2 bg-slate-900/80 ${surfaceBorderClass} ${cardRadius} px-3 py-2.5 backdrop-blur-md ${surfaceShadowClass}`}
          style={{ borderColor: hexToRgba(theme.board.frameBorder, 0.55) }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className={`p-2 ${ctrlRadius} bg-white/5 hover:bg-white/10 active:scale-95 transition text-slate-200 cursor-pointer`}
              aria-label="Geri dön"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1
                className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Sudoku
              </h1>
              <p className="text-[11px] text-slate-400">
                {isWifiConnected
                  ? `WiFi Yarışı · ${mp.isHost ? 'Host' : 'Misafir'}`
                  : 'Tek Kişilik Zeka Oyunu'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWifi}
              className={`flex items-center gap-1.5 px-3 py-1.5 ${ctrlRadius} text-xs font-semibold transition active:scale-95 cursor-pointer ${surfaceBorderClass} ${
                isWifiConnected
                  ? ''
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
              style={
                isWifiConnected
                  ? {
                      backgroundColor: hexToRgba(theme.board.accent, 0.2),
                      borderColor: hexToRgba(theme.board.accent, 0.55),
                      color: theme.board.accent,
                    }
                  : undefined
              }
            >
              <Wifi className="w-4 h-4" />
              <span>{isWifiConnected ? 'Bağlı' : 'WiFi Yarış'}</span>
            </button>

            <button
              type="button"
              onClick={() => startNewGame(difficulty)}
              title={
                isWifiConnected && !mp.isHost
                  ? 'Hosttan yeni yarış iste'
                  : 'Yeni Oyun Başlat'
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 ${ctrlRadius} text-xs font-semibold ${surfaceBorderClass} transition active:scale-95 hover:brightness-110 cursor-pointer`}
              style={{
                backgroundColor: hexToRgba(theme.board.highlight, 0.2),
                borderColor: hexToRgba(theme.board.highlight, 0.55),
                color: theme.board.highlight,
              }}
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Yeni Oyun</span>
            </button>
          </div>
        </header>

        {/* WiFi Race Live Progress Bar */}
        {isWifiConnected && (
          <section
            className={`theme-surface bg-slate-900/85 ${surfaceBorderClass} ${cardRadius} p-3 ${surfaceShadowClass} backdrop-blur-md`}
            style={{ borderColor: hexToRgba(theme.board.accent, 0.45) }}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className="flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: theme.board.accent }}
              >
                <Users className="w-4 h-4" />
                <span>Canlı WiFi Yarışı</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Tohum #{puzzleData.seed % 10000} · {currentDiffMeta.label}
              </span>
            </div>

            {peerRace.waitingForStart ? (
              <div
                className={`text-xs border ${ctrlRadius} px-3 py-2 text-center`}
                style={{
                  color: theme.board.highlight,
                  backgroundColor: hexToRgba(theme.board.highlight, 0.12),
                  borderColor: hexToRgba(theme.board.highlight, 0.35),
                }}
              >
                Host&apos;un ortak Sudoku tablosunu başlatması bekleniyor...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* My Progress */}
                <div className={`theme-surface bg-slate-950/60 border border-white/10 ${ctrlRadius} px-3 py-2`}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-white truncate">
                      {myName} (Sen)
                    </span>
                    <span
                      className="font-mono font-bold"
                      style={{ color: theme.board.accent }}
                    >
                      {completed
                        ? `Bitti · ${formatDuration(elapsedSeconds)}`
                        : `%${myProgress}`}
                    </span>
                  </div>
                  <div className={`h-2 w-full ${theme.isPixel ? 'rounded-none' : 'rounded-full'} bg-slate-800 overflow-hidden`}>
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${myProgress}%`,
                        backgroundColor: theme.board.accent,
                      }}
                    />
                  </div>
                </div>

                {/* Opponent Live Progress */}
                <div className={`theme-surface bg-slate-950/60 border border-white/10 ${ctrlRadius} px-3 py-2`}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-200 truncate">
                      {peerName}
                    </span>
                    <span
                      className="font-mono font-bold flex items-center gap-1"
                      style={{ color: theme.board.highlight }}
                    >
                      {peerRace.completed ? (
                        <>
                          <Trophy className="w-3.5 h-3.5" style={{ color: theme.board.highlight }} />
                          <span>
                            {peerRace.finishTime !== null
                              ? formatDuration(peerRace.finishTime)
                              : 'Bitti'}
                          </span>
                        </>
                      ) : (
                        <span>%{peerRace.progress}</span>
                      )}
                    </span>
                  </div>
                  <div className={`h-2 w-full ${theme.isPixel ? 'rounded-none' : 'rounded-full'} bg-slate-800 overflow-hidden`}>
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${peerRace.progress}%`,
                        backgroundColor: theme.board.highlight,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Difficulty Selector & Game Stats */}
        <div
          className={`theme-surface flex flex-wrap items-center justify-between gap-2 bg-slate-900/70 ${surfaceBorderClass} ${cardRadius} ${surfaceShadowClass} px-3 py-2`}
          style={{ borderColor: hexToRgba(theme.board.frameBorder, 0.45) }}
        >
          <div className="flex items-center gap-1">
            {DIFFICULTY_OPTIONS.map((opt) => {
              const isActive = difficulty === opt.id;
              const guestLocked = isWifiConnected && !mp.isHost;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={guestLocked}
                  onClick={() => startNewGame(opt.id)}
                  className={`px-2.5 py-1 ${pillRadius} text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed border ${
                    isActive
                      ? 'shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border-transparent'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: hexToRgba(theme.board.accent, 0.22),
                          borderColor: theme.board.accent,
                          color: theme.board.accent,
                        }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-slate-300">
            <span className="flex items-center gap-1 text-rose-300">
              <AlertCircle className="w-3.5 h-3.5" />
              Hata: <strong className="font-mono">{mistakes}</strong>
            </span>
            <span
              className="hidden xs:flex items-center gap-1"
              style={{ color: theme.board.accent }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              %{myProgress}
            </span>
            <span className={`flex items-center gap-1 text-slate-100 bg-white/5 px-2 py-1 ${pillRadius} font-mono`}>
              <Clock className="w-3.5 h-3.5" style={{ color: theme.board.highlight }} />
              {formatDuration(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* 9x9 Interactive Sudoku Grid */}
        <div
          className={`relative w-full max-w-[440px] mx-auto aspect-square p-1.5 sm:p-2 ${cardRadius} ${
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
            className={`w-full h-full grid grid-cols-9 grid-rows-9 ${ctrlRadius} overflow-hidden border-2`}
            style={{
              borderColor: theme.board.accent,
              backgroundColor: '#090d1a',
            }}
          >
            {board.map((rowArr, r) =>
              rowArr.map((val, c) => {
                const isGiven = puzzleData.puzzle[r][c] !== 0;
                const isSelected = selected?.row === r && selected?.col === c;
                const sameRowOrCol =
                  selected !== null &&
                  (selected.row === r || selected.col === c);
                const sameBox =
                  selected !== null &&
                  Math.floor(selected.row / 3) === Math.floor(r / 3) &&
                  Math.floor(selected.col / 3) === Math.floor(c / 3);
                const isSameDigit =
                  selectedValue !== 0 && val === selectedValue && !isSelected;

                const hasConflict = conflicts.has(`${r},${c}`);
                const isWrongEntry =
                  !isGiven && val !== 0 && val !== puzzleData.solution[r][c];
                const isUserError = isWrongEntry || (!isGiven && hasConflict);

                const cellNotes = notes[r][c];

                // 3x3 box border styling using theme accent
                const isBoxRight = c === 2 || c === 5;
                const isBoxBottom = r === 2 || r === 5;
                const innerHairline = hexToRgba(theme.board.lightSquare, 0.16);
                const boxDivider = hexToRgba(theme.board.accent, 0.78);

                let cellBackground = hexToRgba(theme.board.feltBg, 0.42);
                let cellShadow: string | undefined;

                if (isUserError) {
                  cellBackground = 'rgba(244, 63, 94, 0.28)';
                } else if (isSelected) {
                  cellBackground = hexToRgba(theme.board.accent, 0.36);
                  cellShadow = `inset 0 0 0 2px ${theme.board.highlight}`;
                } else if (isSameDigit) {
                  cellBackground = hexToRgba(theme.board.highlight, 0.24);
                  cellShadow = `inset 0 0 0 1px ${hexToRgba(theme.board.highlight, 0.6)}`;
                } else if (sameRowOrCol || sameBox) {
                  cellBackground = hexToRgba(theme.board.accent, 0.14);
                } else if (isGiven && hasConflict) {
                  cellBackground = 'rgba(244, 63, 94, 0.18)';
                }

                const cellStyle: React.CSSProperties = {
                  backgroundColor: cellBackground,
                  boxShadow: cellShadow,
                  borderRightWidth: isBoxRight ? 2 : c < 8 ? 1 : 0,
                  borderRightStyle: 'solid',
                  borderRightColor: isBoxRight ? boxDivider : innerHairline,
                  borderBottomWidth: isBoxBottom ? 2 : r < 8 ? 1 : 0,
                  borderBottomStyle: 'solid',
                  borderBottomColor: isBoxBottom ? boxDivider : innerHairline,
                };

                let digitColor = theme.board.accent;
                let digitWeightClass = 'font-semibold';
                if (isUserError) {
                  digitColor = '#fda4af';
                  digitWeightClass = 'font-bold';
                } else if (isGiven) {
                  digitColor = hasConflict ? '#fecdd3' : '#ffffff';
                  digitWeightClass = 'font-bold';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => setSelected({ row: r, col: c })}
                    className={`relative flex items-center justify-center select-none transition-all duration-150 ease-out focus:outline-none cursor-pointer hover:brightness-125 ${
                      isSelected ? 'z-10' : ''
                    }`}
                    style={cellStyle}
                    aria-label={`Satır ${r + 1} Sütun ${c + 1}${
                      val !== 0 ? `, değer ${val}` : ', boş'
                    }`}
                  >
                    {val !== 0 ? (
                      <span
                        key={val}
                        className={`text-lg sm:text-2xl leading-none ${digitWeightClass} ${
                          isUserError
                            ? 'animate-error-shake'
                            : !isGiven
                              ? 'animate-cell-pop'
                              : ''
                        }`}
                        style={{ color: digitColor }}
                      >
                        {val}
                      </span>
                    ) : cellNotes.length > 0 ? (
                      <div className="w-full h-full grid grid-cols-3 grid-rows-3 p-0.5 pointer-events-none">
                        {DIGITS.map((d) => {
                          const isHighlightedNote = selectedValue === d;
                          return (
                            <span
                              key={d}
                              className={`flex items-center justify-center text-[8px] sm:text-[10px] leading-none transition-all duration-150 ease-out ${
                                isHighlightedNote ? 'font-bold scale-110' : 'font-medium text-slate-400'
                              }`}
                              style={
                                isHighlightedNote
                                  ? { color: theme.board.highlight }
                                  : undefined
                              }
                            >
                              {cellNotes.includes(d) ? d : ''}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {/* Completion Celebration Overlay */}
          {completed && (
            <div
              className={`theme-surface absolute inset-0 z-20 ${cardRadius} bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-5 text-center animate-capture-pop ${surfaceBorderClass}`}
              style={{ borderColor: theme.board.accent }}
            >
              <div
                className={`w-14 h-14 ${cardRadius} flex items-center justify-center shadow-lg mb-3`}
                style={{
                  background: `linear-gradient(135deg, ${theme.board.highlight}, ${theme.board.accent})`,
                }}
              >
                <Trophy className="w-8 h-8 text-slate-950" />
              </div>
              <h2
                className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2"
                style={{ fontFamily: theme.fontDisplay }}
              >
                <Sparkles className="w-5 h-5" style={{ color: theme.board.highlight }} />
                Tebrikler!
                <Sparkles className="w-5 h-5" style={{ color: theme.board.highlight }} />
              </h2>
              <p
                className="text-xs sm:text-sm mt-1 font-medium"
                style={{ color: theme.board.accent }}
              >
                {raceWinnerText ??
                  `${currentDiffMeta.label} seviye Sudoku başarıyla çözüldü!`}
              </p>

              <div className="grid grid-cols-3 gap-2 w-full max-w-xs my-4">
                <div className={`theme-surface bg-white/5 border border-white/10 ${ctrlRadius} p-2`}>
                  <div className="text-[10px] text-slate-400">Süre</div>
                  <div className="text-sm font-bold font-mono text-white">
                    {formatDuration(elapsedSeconds)}
                  </div>
                </div>
                <div className={`theme-surface bg-white/5 border border-white/10 ${ctrlRadius} p-2`}>
                  <div className="text-[10px] text-slate-400">Hata</div>
                  <div className="text-sm font-bold font-mono text-rose-300">
                    {mistakes}
                  </div>
                </div>
                <div className={`theme-surface bg-white/5 border border-white/10 ${ctrlRadius} p-2`}>
                  <div className="text-[10px] text-slate-400">İpucu</div>
                  <div
                    className="text-sm font-bold font-mono"
                    style={{ color: theme.board.highlight }}
                  >
                    {hintsUsed}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNewGame(difficulty)}
                className={`flex items-center gap-2 px-5 py-2.5 ${ctrlRadius} font-bold text-sm shadow-lg active:scale-95 hover:brightness-110 transition cursor-pointer`}
                style={{
                  backgroundColor: theme.board.accent,
                  color: accentTextColor,
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                {isWifiConnected && !mp.isHost
                  ? 'Yeni Yarış İste'
                  : 'Yeni Oyun Oyna'}
              </button>
            </div>
          )}
        </div>

        {/* Action Toolbar: Undo, Erase, Notes Mode, Hint */}
        <div className="w-full max-w-[440px] mx-auto grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={completed || history.length === 0}
            className={`theme-surface flex flex-col items-center justify-center gap-1 py-2 px-2 ${ctrlRadius} bg-slate-900/80 hover:bg-slate-800 ${surfaceBorderClass} border-white/10 ${surfaceShadowClass} text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer`}
          >
            <Undo2 className="w-4 h-4" style={{ color: theme.board.accent }} />
            <span className="text-[11px] font-medium">Geri Al</span>
          </button>

          <button
            type="button"
            onClick={handleErase}
            disabled={completed || !selected}
            className={`theme-surface flex flex-col items-center justify-center gap-1 py-2 px-2 ${ctrlRadius} bg-slate-900/80 hover:bg-slate-800 ${surfaceBorderClass} border-white/10 ${surfaceShadowClass} text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer`}
          >
            <Eraser className="w-4 h-4 text-rose-300" />
            <span className="text-[11px] font-medium">Sil</span>
          </button>

          <button
            type="button"
            onClick={() => setNotesMode((prev) => !prev)}
            className={`theme-surface relative flex flex-col items-center justify-center gap-1 py-2 px-2 ${ctrlRadius} ${surfaceBorderClass} ${surfaceShadowClass} active:scale-95 transition cursor-pointer ${
              notesMode
                ? 'shadow-sm'
                : 'bg-slate-900/80 hover:bg-slate-800 border-white/10 text-slate-200'
            }`}
            style={
              notesMode
                ? {
                    backgroundColor: hexToRgba(theme.board.highlight, 0.2),
                    borderColor: theme.board.highlight,
                    color: theme.board.highlight,
                  }
                : undefined
            }
          >
            <Pencil className="w-4 h-4" />
            <span className="text-[11px] font-medium">
              Not {notesMode ? 'Açık' : 'Modu'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={completed}
            className={`theme-surface flex flex-col items-center justify-center gap-1 py-2 px-2 ${ctrlRadius} bg-slate-900/80 hover:bg-slate-800 ${surfaceBorderClass} border-white/10 ${surfaceShadowClass} text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer`}
          >
            <Lightbulb className="w-4 h-4" style={{ color: theme.board.highlight }} />
            <span className="text-[11px] font-medium">İpucu</span>
          </button>
        </div>

        {/* Touch 1-9 Number Pad */}
        <div className="w-full max-w-[440px] mx-auto grid grid-cols-9 gap-1.5 sm:gap-2">
          {DIGITS.map((digit) => {
            const leftCount = remainingDigits[digit] ?? 0;
            const isExhausted = leftCount === 0 && !notesMode;
            const isSelectedDigit = selectedValue === digit;

            return (
              <button
                key={digit}
                type="button"
                disabled={completed || isExhausted}
                onClick={() => handleDigitInput(digit)}
                className={`theme-surface flex flex-col items-center justify-center py-2 sm:py-2.5 ${ctrlRadius} ${surfaceBorderClass} ${surfaceShadowClass} font-bold transition-all duration-150 ease-out active:scale-95 hover:brightness-110 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                  notesMode ? '' : 'bg-slate-900/90 text-white'
                }`}
                style={
                  notesMode
                    ? {
                        backgroundColor: hexToRgba(theme.board.highlight, 0.14),
                        borderColor: hexToRgba(theme.board.highlight, 0.55),
                        color: theme.board.highlight,
                      }
                    : isSelectedDigit
                      ? {
                          backgroundColor: hexToRgba(theme.board.accent, 0.24),
                          borderColor: theme.board.accent,
                          color: '#ffffff',
                        }
                      : {
                          borderColor: hexToRgba(theme.board.accent, 0.35),
                        }
                }
              >
                <span className="text-base sm:text-xl leading-none">
                  {digit}
                </span>
                <span className="text-[9px] font-mono text-slate-400 mt-0.5 leading-none">
                  {leftCount}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-center text-[11px] text-slate-400">
          Klavye: <span className="text-slate-300">1-9</span> rakam gir,{' '}
          <span className="text-slate-300">Ok tuşları</span> gez,{' '}
          <span className="text-slate-300">N</span> not modu,{' '}
          <span className="text-slate-300">Backspace</span> sil,{' '}
          <span className="text-slate-300">Z</span> geri al
        </p>
      </div>
    </div>
  );
};

export default SudokuGame;
