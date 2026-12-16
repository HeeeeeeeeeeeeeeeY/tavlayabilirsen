export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type SudokuGrid = number[][];

export interface SudokuPuzzleData {
  seed: number;
  difficulty: SudokuDifficulty;
  puzzle: SudokuGrid;
  solution: SudokuGrid;
  cluesCount: number;
}

export interface CellCoord {
  row: number;
  col: number;
}

export interface SudokuHint {
  row: number;
  col: number;
  value: number;
}

export interface DifficultyMeta {
  id: SudokuDifficulty;
  label: string;
  targetRemovals: number;
  accentClass: string;
}

export const DIFFICULTY_OPTIONS: readonly DifficultyMeta[] = [
  { id: 'easy', label: 'Kolay', targetRemovals: 41, accentClass: 'text-emerald-300' },
  { id: 'medium', label: 'Orta', targetRemovals: 48, accentClass: 'text-sky-300' },
  { id: 'hard', label: 'Zor', targetRemovals: 53, accentClass: 'text-amber-300' },
  { id: 'expert', label: 'Uzman', targetRemovals: 57, accentClass: 'text-rose-300' },
] as const;

const GRID_SIZE = 9;
const BOX_SIZE = 3;
const ALL_DIGITS_MASK = 0x1ff; // Bits 0..8 represent digits 1..9

/**
 * Deterministic 32-bit PRNG (Mulberry32).
 * Produces identical sequences across devices for the same integer seed.
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEmptyGrid(): SudokuGrid {
  return Array.from({ length: GRID_SIZE }, () => Array<number>(GRID_SIZE).fill(0));
}

export function cloneGrid(grid: SudokuGrid): SudokuGrid {
  return grid.map((row) => [...row]);
}

function getBoxIndex(row: number, col: number): number {
  return Math.floor(row / BOX_SIZE) * BOX_SIZE + Math.floor(col / BOX_SIZE);
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function popCount(mask: number): number {
  let count = 0;
  let m = mask;
  while (m !== 0) {
    m &= m - 1;
    count++;
  }
  return count;
}

interface SolverMasks {
  rows: number[];
  cols: number[];
  boxes: number[];
}

function initSolverMasks(grid: SudokuGrid): SolverMasks | null {
  const rows = new Array<number>(GRID_SIZE).fill(0);
  const cols = new Array<number>(GRID_SIZE).fill(0);
  const boxes = new Array<number>(GRID_SIZE).fill(0);

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = grid[r][c];
      if (val === 0) continue;
      if (val < 1 || val > 9) return null;

      const bit = 1 << (val - 1);
      const box = getBoxIndex(r, c);
      if ((rows[r] & bit) !== 0 || (cols[c] & bit) !== 0 || (boxes[box] & bit) !== 0) {
        return null;
      }
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[box] |= bit;
    }
  }

  return { rows, cols, boxes };
}

function findMostConstrainedCell(
  grid: SudokuGrid,
  masks: SolverMasks
): { row: number; col: number; candidatesMask: number } | null {
  let bestRow = -1;
  let bestCol = -1;
  let bestMask = 0;
  let minCount = GRID_SIZE + 1;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] !== 0) continue;
      const box = getBoxIndex(r, c);
      const used = masks.rows[r] | masks.cols[c] | masks.boxes[box];
      const available = ALL_DIGITS_MASK & ~used;
      const count = popCount(available);

      if (count === 0) {
        return { row: r, col: c, candidatesMask: 0 };
      }

      if (count < minCount) {
        minCount = count;
        bestRow = r;
        bestCol = c;
        bestMask = available;
        if (count === 1) {
          return { row: bestRow, col: bestCol, candidatesMask: bestMask };
        }
      }
    }
  }

  if (bestRow === -1) return null;
  return { row: bestRow, col: bestCol, candidatesMask: bestMask };
}

function maskToDigits(mask: number): number[] {
  const digits: number[] = [];
  for (let d = 1; d <= GRID_SIZE; d++) {
    if ((mask & (1 << (d - 1))) !== 0) {
      digits.push(d);
    }
  }
  return digits;
}

/**
 * Solves a 9x9 Sudoku grid using MRV backtracking.
 * When an rng is provided, candidate order is randomized deterministically.
 */
export function solveSudoku(grid: SudokuGrid, rng?: () => number): SudokuGrid | null {
  const working = cloneGrid(grid);
  const masks = initSolverMasks(working);
  if (!masks) return null;

  const backtrack = (): boolean => {
    const next = findMostConstrainedCell(working, masks);
    if (!next) return true;
    if (next.candidatesMask === 0) return false;

    const { row, col, candidatesMask } = next;
    const box = getBoxIndex(row, col);
    let digits = maskToDigits(candidatesMask);
    if (rng) {
      digits = shuffleWithRng(digits, rng);
    }

    for (const digit of digits) {
      const bit = 1 << (digit - 1);
      working[row][col] = digit;
      masks.rows[row] |= bit;
      masks.cols[col] |= bit;
      masks.boxes[box] |= bit;

      if (backtrack()) return true;

      working[row][col] = 0;
      masks.rows[row] &= ~bit;
      masks.cols[col] &= ~bit;
      masks.boxes[box] &= ~bit;
    }

    return false;
  };

  return backtrack() ? working : null;
}

/**
 * Counts solutions up to `limit` (defaults to 2 for fast uniqueness verification).
 */
export function countSolutions(grid: SudokuGrid, limit = 2): number {
  const working = cloneGrid(grid);
  const masks = initSolverMasks(working);
  if (!masks) return 0;

  let solutions = 0;

  const backtrack = (): void => {
    if (solutions >= limit) return;

    const next = findMostConstrainedCell(working, masks);
    if (!next) {
      solutions++;
      return;
    }
    if (next.candidatesMask === 0) return;

    const { row, col, candidatesMask } = next;
    const box = getBoxIndex(row, col);

    for (let d = 1; d <= GRID_SIZE; d++) {
      const bit = 1 << (d - 1);
      if ((candidatesMask & bit) === 0) continue;

      working[row][col] = d;
      masks.rows[row] |= bit;
      masks.cols[col] |= bit;
      masks.boxes[box] |= bit;

      backtrack();

      working[row][col] = 0;
      masks.rows[row] &= ~bit;
      masks.cols[col] &= ~bit;
      masks.boxes[box] &= ~bit;

      if (solutions >= limit) return;
    }
  };

  backtrack();
  return solutions;
}

export function hasUniqueSolution(grid: SudokuGrid): boolean {
  return countSolutions(grid, 2) === 1;
}

function generateSolvedGrid(rng: () => number): SudokuGrid {
  const grid = createEmptyGrid();

  // Fill independent diagonal 3x3 boxes first to seed a diverse valid solution
  for (let boxStart = 0; boxStart < GRID_SIZE; boxStart += BOX_SIZE) {
    const digits = shuffleWithRng([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    let idx = 0;
    for (let r = boxStart; r < boxStart + BOX_SIZE; r++) {
      for (let c = boxStart; c < boxStart + BOX_SIZE; c++) {
        grid[r][c] = digits[idx++];
      }
    }
  }

  const solved = solveSudoku(grid, rng);
  if (!solved) {
    throw new Error('Sudoku çözücü geçerli bir tablo üretemedi.');
  }
  return solved;
}

/**
 * Deterministically generates a Sudoku puzzle with a verified unique solution.
 */
export function generateSudoku(
  seed: number,
  difficulty: SudokuDifficulty
): SudokuPuzzleData {
  const normalizedSeed = seed >>> 0;
  const rng = mulberry32(normalizedSeed);
  const solution = generateSolvedGrid(rng);
  const puzzle = cloneGrid(solution);

  const meta =
    DIFFICULTY_OPTIONS.find((opt) => opt.id === difficulty) ?? DIFFICULTY_OPTIONS[0];
  const targetRemovals = meta.targetRemovals;

  const cellIndices = shuffleWithRng(
    Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => idx),
    rng
  );

  let removed = 0;
  for (const idx of cellIndices) {
    if (removed >= targetRemovals) break;

    const row = Math.floor(idx / GRID_SIZE);
    const col = idx % GRID_SIZE;
    const backup = puzzle[row][col];
    if (backup === 0) continue;

    puzzle[row][col] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      removed++;
    } else {
      puzzle[row][col] = backup;
    }
  }

  return {
    seed: normalizedSeed,
    difficulty,
    puzzle,
    solution,
    cluesCount: GRID_SIZE * GRID_SIZE - removed,
  };
}

/**
 * Checks if placing `num` at `(row, col)` has no conflict in row, column, or 3x3 box.
 */
export function isValidPlacement(
  grid: SudokuGrid,
  row: number,
  col: number,
  num: number
): boolean {
  if (num < 1 || num > 9) return false;

  for (let i = 0; i < GRID_SIZE; i++) {
    if (i !== col && grid[row][i] === num) return false;
    if (i !== row && grid[i][col] === num) return false;
  }

  const boxRowStart = Math.floor(row / BOX_SIZE) * BOX_SIZE;
  const boxColStart = Math.floor(col / BOX_SIZE) * BOX_SIZE;
  for (let r = boxRowStart; r < boxRowStart + BOX_SIZE; r++) {
    for (let c = boxColStart; c < boxColStart + BOX_SIZE; c++) {
      if ((r !== row || c !== col) && grid[r][c] === num) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Returns `"row,col"` keys for all cells that violate Sudoku uniqueness rules
 * in their row, column, or 3x3 box.
 */
export function getConflicts(grid: SudokuGrid): Set<string> {
  const conflicts = new Set<string>();

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = grid[r][c];
      if (val === 0) continue;
      if (!isValidPlacement(grid, r, c, val)) {
        conflicts.add(`${r},${c}`);
      }
    }
  }

  return conflicts;
}

/**
 * Calculates completion percentage (0..100) based on the empty cells of the puzzle
 * that currently hold the correct solution digit.
 */
export function calculateProgress(
  board: SudokuGrid,
  puzzle: SudokuGrid,
  solution: SudokuGrid
): number {
  let totalToFill = 0;
  let filledCorrectly = 0;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (puzzle[r][c] === 0) {
        totalToFill++;
        if (board[r][c] === solution[r][c]) {
          filledCorrectly++;
        }
      }
    }
  }

  if (totalToFill === 0) return 100;
  return Math.min(100, Math.round((filledCorrectly / totalToFill) * 100));
}

export function isBoardComplete(board: SudokuGrid, solution: SudokuGrid): boolean {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] !== solution[r][c]) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Provides a hint for either the preferred cell (if empty/incorrect) or the
 * most constrained empty/incorrect cell on the board.
 */
export function getHint(
  board: SudokuGrid,
  solution: SudokuGrid,
  preferredCell?: CellCoord | null
): SudokuHint | null {
  if (preferredCell) {
    const { row, col } = preferredCell;
    if (
      row >= 0 &&
      row < GRID_SIZE &&
      col >= 0 &&
      col < GRID_SIZE &&
      board[row][col] !== solution[row][col]
    ) {
      return { row, col, value: solution[row][col] };
    }
  }

  const masks = initSolverMasks(board);
  let bestCell: SudokuHint | null = null;
  let bestCandidateCount = GRID_SIZE + 1;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] === solution[r][c]) continue;

      if (board[r][c] === 0 && masks) {
        const box = getBoxIndex(r, c);
        const used = masks.rows[r] | masks.cols[c] | masks.boxes[box];
        const count = popCount(ALL_DIGITS_MASK & ~used);
        if (count < bestCandidateCount) {
          bestCandidateCount = count;
          bestCell = { row: r, col: c, value: solution[r][c] };
        }
      } else if (!bestCell) {
        bestCell = { row: r, col: c, value: solution[r][c] };
      }
    }
  }

  return bestCell;
}

/**
 * Returns how many times each digit 1..9 is still missing from the board
 * relative to a full 9-of-each Sudoku solution.
 */
export function countRemainingDigits(board: SudokuGrid, solution: SudokuGrid): Record<number, number> {
  const remaining: Record<number, number> = {
    1: 9,
    2: 9,
    3: 9,
    4: 9,
    5: 9,
    6: 9,
    7: 9,
    8: 9,
    9: 9,
  };

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const val = board[r][c];
      if (val >= 1 && val <= 9 && val === solution[r][c]) {
        remaining[val] = Math.max(0, remaining[val] - 1);
      }
    }
  }

  return remaining;
}
