export type PlayerColor = 'white' | 'black';

export interface Piece {
  color: PlayerColor;
  isKing: boolean;
}

export type Cell = Piece | null;
export type Board = Cell[][];

export interface Pos {
  row: number;
  col: number;
}

export interface CaptureStep {
  from: Pos;
  to: Pos;
  captured: Pos;
}

export interface Move {
  from: Pos;
  to: Pos;
  path: Pos[];
  captured: Pos[];
  steps: CaptureStep[];
  promotes: boolean;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GameStatus {
  winner: PlayerColor | 'draw' | null;
  reason: 'no_pieces' | 'no_moves' | 'repetition' | 'fifty_move' | null;
}

export const BOARD_SIZE = 8;

const ALL_ORTHOGONAL_DIRS: readonly Pos[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

export function opponentColor(color: PlayerColor): PlayerColor {
  return color === 'white' ? 'black' : 'white';
}

export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function posEquals(a: Pos, b: Pos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function promotionRow(color: PlayerColor): number {
  return color === 'white' ? 0 : BOARD_SIZE - 1;
}

export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array<Cell>(BOARD_SIZE).fill(null),
  );

  // Black: rows 1 and 2 (moves downward toward row 7)
  for (let row = 1; row <= 2; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      board[row][col] = { color: 'black', isKing: false };
    }
  }

  // White: rows 5 and 6 (moves upward toward row 0)
  for (let row = 5; row <= 6; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      board[row][col] = { color: 'white', isKing: false };
    }
  }

  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) =>
    row.map((cell) => (cell ? { color: cell.color, isKing: cell.isKing } : null)),
  );
}

export function boardHash(board: Board, turn: PlayerColor): string {
  let out = turn === 'white' ? 'W:' : 'B:';
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = board[r][c];
      if (!cell) {
        out += '.';
      } else if (cell.color === 'white') {
        out += cell.isKing ? 'W' : 'w';
      } else {
        out += cell.isKing ? 'B' : 'b';
      }
    }
  }
  return out;
}

export function countPieces(board: Board): {
  white: number;
  black: number;
  whiteKings: number;
  blackKings: number;
} {
  let white = 0;
  let black = 0;
  let whiteKings = 0;
  let blackKings = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      if (cell.color === 'white') {
        white++;
        if (cell.isKing) whiteKings++;
      } else {
        black++;
        if (cell.isKing) blackKings++;
      }
    }
  }

  return { white, black, whiteKings, blackKings };
}

function getManDirections(color: PlayerColor): readonly Pos[] {
  const forward = color === 'white' ? -1 : 1;
  return [
    { row: forward, col: 0 },
    { row: 0, col: -1 },
    { row: 0, col: 1 },
  ];
}

/**
 * Recursively collects all maximal capture chains starting from `pos` for `piece`.
 * Note: Captured pieces are removed immediately from the working board, and a man
 * reaching the promotion rank mid-chain continues as a man until the chain ends.
 */
function collectCaptureChains(
  workBoard: Board,
  origin: Pos,
  pos: Pos,
  piece: Piece,
  prevDir: Pos | null,
  steps: CaptureStep[],
  results: Move[],
): void {
  let foundContinuation = false;

  if (!piece.isKing) {
    const dirs = getManDirections(piece.color);
    for (const dir of dirs) {
      if (prevDir && dir.row === -prevDir.row && dir.col === -prevDir.col) {
        continue;
      }
      const midR = pos.row + dir.row;
      const midC = pos.col + dir.col;
      const landR = pos.row + 2 * dir.row;
      const landC = pos.col + 2 * dir.col;

      if (!isInsideBoard(landR, landC)) continue;
      const midCell = workBoard[midR][midC];
      const landCell = workBoard[landR][landC];

      if (midCell && midCell.color !== piece.color && landCell === null) {
        foundContinuation = true;

        workBoard[pos.row][pos.col] = null;
        workBoard[midR][midC] = null;
        workBoard[landR][landC] = piece;

        const nextPos: Pos = { row: landR, col: landC };
        steps.push({
          from: pos,
          to: nextPos,
          captured: { row: midR, col: midC },
        });

        collectCaptureChains(workBoard, origin, nextPos, piece, dir, steps, results);

        steps.pop();
        workBoard[landR][landC] = null;
        workBoard[midR][midC] = midCell;
        workBoard[pos.row][pos.col] = piece;
      }
    }
  } else {
    for (const dir of ALL_ORTHOGONAL_DIRS) {
      // Flying king cannot reverse 180 degrees immediately
      if (prevDir && dir.row === -prevDir.row && dir.col === -prevDir.col) {
        continue;
      }

      let r = pos.row + dir.row;
      let c = pos.col + dir.col;

      while (isInsideBoard(r, c)) {
        const cell = workBoard[r][c];
        if (cell === null) {
          r += dir.row;
          c += dir.col;
          continue;
        }
        if (cell.color === piece.color) {
          break;
        }

        // First opponent piece along this ray
        const enemyR = r;
        const enemyC = c;
        const enemyPiece = cell;

        let landR = enemyR + dir.row;
        let landC = enemyC + dir.col;

        while (isInsideBoard(landR, landC) && workBoard[landR][landC] === null) {
          foundContinuation = true;

          workBoard[pos.row][pos.col] = null;
          workBoard[enemyR][enemyC] = null;
          workBoard[landR][landC] = piece;

          const nextPos: Pos = { row: landR, col: landC };
          steps.push({
            from: pos,
            to: nextPos,
            captured: { row: enemyR, col: enemyC },
          });

          collectCaptureChains(workBoard, origin, nextPos, piece, dir, steps, results);

          steps.pop();
          workBoard[landR][landC] = null;
          workBoard[enemyR][enemyC] = enemyPiece;
          workBoard[pos.row][pos.col] = piece;

          landR += dir.row;
          landC += dir.col;
        }

        // Cannot skip past an enemy piece without jumping it
        break;
      }
    }
  }

  if (!foundContinuation && steps.length > 0) {
    const copiedSteps = steps.map((s) => ({ ...s }));
    const path = copiedSteps.map((s) => s.to);
    const captured = copiedSteps.map((s) => s.captured);
    const finalPos = path[path.length - 1];
    results.push({
      from: origin,
      to: finalPos,
      path,
      captured,
      steps: copiedSteps,
      promotes: !piece.isKing && finalPos.row === promotionRow(piece.color),
    });
  }
}

function collectSimpleMovesForPiece(
  board: Board,
  pos: Pos,
  piece: Piece,
  results: Move[],
): void {
  if (!piece.isKing) {
    const dirs = getManDirections(piece.color);
    const promo = promotionRow(piece.color);
    for (const dir of dirs) {
      const nr = pos.row + dir.row;
      const nc = pos.col + dir.col;
      if (!isInsideBoard(nr, nc)) continue;
      if (board[nr][nc] === null) {
        const dest: Pos = { row: nr, col: nc };
        results.push({
          from: pos,
          to: dest,
          path: [dest],
          captured: [],
          steps: [],
          promotes: nr === promo,
        });
      }
    }
  } else {
    for (const dir of ALL_ORTHOGONAL_DIRS) {
      let nr = pos.row + dir.row;
      let nc = pos.col + dir.col;
      while (isInsideBoard(nr, nc) && board[nr][nc] === null) {
        const dest: Pos = { row: nr, col: nc };
        results.push({
          from: pos,
          to: dest,
          path: [dest],
          captured: [],
          steps: [],
          promotes: false,
        });
        nr += dir.row;
        nc += dir.col;
      }
    }
  }
}

/**
 * Generates all legal moves for `turn` under full Turkish Checkers rules,
 * enforcing mandatory capture and maximum-capture-count filtering.
 */
export function getLegalMoves(board: Board, turn: PlayerColor): Move[] {
  const workBoard = cloneBoard(board);
  const captureChains: Move[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = workBoard[r][c];
      if (!piece || piece.color !== turn) continue;
      const origin: Pos = { row: r, col: c };
      collectCaptureChains(workBoard, origin, origin, piece, null, [], captureChains);
    }
  }

  if (captureChains.length > 0) {
    let maxCaptures = 0;
    for (const m of captureChains) {
      if (m.captured.length > maxCaptures) {
        maxCaptures = m.captured.length;
      }
    }
    return captureChains.filter((m) => m.captured.length === maxCaptures);
  }

  const simpleMoves: Move[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== turn) continue;
      collectSimpleMovesForPiece(board, { row: r, col: c }, piece, simpleMoves);
    }
  }

  return simpleMoves;
}

export function getMaxCaptureCount(legalMoves: Move[]): number {
  if (legalMoves.length === 0) return 0;
  return legalMoves[0].captured.length;
}

export function applyMove(board: Board, move: Move): Board {
  const next = cloneBoard(board);
  const piece = next[move.from.row][move.from.col];
  if (!piece) return next;

  next[move.from.row][move.from.col] = null;
  for (const cap of move.captured) {
    next[cap.row][cap.col] = null;
  }

  const promotes = !piece.isKing && move.to.row === promotionRow(piece.color);
  next[move.to.row][move.to.col] = {
    color: piece.color,
    isKing: piece.isKing || promotes,
  };

  return next;
}

/**
 * Applies a single capture step during interactive step-by-step chain execution
 * (without promoting mid-chain, per official Turkish Checkers rules).
 */
export function applyCaptureStepPreview(board: Board, step: CaptureStep): Board {
  const next = cloneBoard(board);
  const piece = next[step.from.row][step.from.col];
  if (!piece) return next;

  next[step.from.row][step.from.col] = null;
  next[step.captured.row][step.captured.col] = null;
  next[step.to.row][step.to.col] = { color: piece.color, isKing: piece.isKing };
  return next;
}

export function movesMatch(a: Move, b: Move): boolean {
  if (!posEquals(a.from, b.from) || !posEquals(a.to, b.to)) return false;
  if (a.path.length !== b.path.length) return false;
  for (let i = 0; i < a.path.length; i++) {
    if (!posEquals(a.path[i], b.path[i])) return false;
  }
  return true;
}

export function evaluateGameStatus(
  board: Board,
  nextTurn: PlayerColor,
  nextLegalMoves?: Move[],
  repetitionCount = 0,
  noProgressMoves = 0,
): GameStatus {
  const counts = countPieces(board);
  if (counts.white === 0) {
    return { winner: 'black', reason: 'no_pieces' };
  }
  if (counts.black === 0) {
    return { winner: 'white', reason: 'no_pieces' };
  }

  const moves = nextLegalMoves ?? getLegalMoves(board, nextTurn);
  if (moves.length === 0) {
    return { winner: opponentColor(nextTurn), reason: 'no_moves' };
  }

  if (repetitionCount >= 3) {
    return { winner: 'draw', reason: 'repetition' };
  }

  if (noProgressMoves >= 60) {
    return { winner: 'draw', reason: 'fifty_move' };
  }

  return { winner: null, reason: null };
}

// ============================================================================
// AI Engine (Minimax + Alpha-Beta Pruning + Quiescence Capture Extension)
// ============================================================================

const ROW_ADVANCE_BONUS = [0, 62, 36, 22, 14, 8, 4, 0] as const;
const COL_CONTROL_BONUS = [0, 3, 6, 8, 8, 6, 3, 0] as const;

function evaluateBoard(board: Board, perspective: PlayerColor): number {
  let score = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const sign = piece.color === perspective ? 1 : -1;

      if (piece.isKing) {
        let kingValue = 430;
        // Count open orthogonal mobility for flying kings
        let mobility = 0;
        for (const dir of ALL_ORTHOGONAL_DIRS) {
          let nr = r + dir.row;
          let nc = c + dir.col;
          while (isInsideBoard(nr, nc) && board[nr][nc] === null) {
            mobility++;
            nr += dir.row;
            nc += dir.col;
          }
        }
        kingValue += mobility * 5;
        kingValue += COL_CONTROL_BONUS[c];
        score += sign * kingValue;
      } else {
        const advanceIdx = piece.color === 'white' ? r : BOARD_SIZE - 1 - r;
        let manValue = 100 + ROW_ADVANCE_BONUS[advanceIdx] + COL_CONTROL_BONUS[c];

        // Slight back-rank defense bonus
        if (advanceIdx === 6) {
          manValue += 5;
        }

        // Extra bonus for a man on the verge of promotion with clear square ahead
        if (advanceIdx === 1) {
          const frontR = piece.color === 'white' ? 0 : 7;
          if (board[frontR][c] === null) {
            manValue += 25;
          }
        }

        score += sign * manValue;
      }
    }
  }

  return score;
}

function scoreMoveForOrdering(board: Board, move: Move): number {
  let s = 0;
  if (move.captured.length > 0) {
    s += 10000 + move.captured.length * 500;
    for (const cap of move.captured) {
      const target = board[cap.row][cap.col];
      if (target?.isKing) s += 300;
    }
  }
  if (move.promotes) {
    s += 4000;
  }
  const moving = board[move.from.row][move.from.col];
  if (moving && !moving.isKing) {
    const progress =
      moving.color === 'white'
        ? move.from.row - move.to.row
        : move.to.row - move.from.row;
    s += progress * 40;
  }
  s += COL_CONTROL_BONUS[move.to.col];
  return s;
}

function orderMoves(board: Board, moves: Move[]): Move[] {
  if (moves.length <= 1) return moves;
  return [...moves].sort(
    (a, b) => scoreMoveForOrdering(board, b) - scoreMoveForOrdering(board, a),
  );
}

interface SearchContext {
  aiColor: PlayerColor;
  deadline: number;
  aborted: boolean;
  nodes: number;
}

const INF = 1_000_000;

function quiescence(
  board: Board,
  turn: PlayerColor,
  alpha: number,
  beta: number,
  qDepth: number,
  ctx: SearchContext,
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && Date.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const moves = getLegalMoves(board, turn);
  if (moves.length === 0) {
    return turn === ctx.aiColor ? -900_000 - qDepth : 900_000 + qDepth;
  }

  const isCaptureTurn = moves[0].captured.length > 0;
  if (!isCaptureTurn || qDepth <= 0) {
    return evaluateBoard(board, ctx.aiColor);
  }

  const maximizing = turn === ctx.aiColor;
  const ordered = orderMoves(board, moves);
  const nextTurn = opponentColor(turn);

  if (maximizing) {
    let best = -INF;
    for (const move of ordered) {
      const nextBoard = applyMove(board, move);
      const val = quiescence(nextBoard, nextTurn, alpha, beta, qDepth - 1, ctx);
      if (ctx.aborted) return 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = INF;
    for (const move of ordered) {
      const nextBoard = applyMove(board, move);
      const val = quiescence(nextBoard, nextTurn, alpha, beta, qDepth - 1, ctx);
      if (ctx.aborted) return 0;
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (alpha >= beta) break;
    }
    return best;
  }
}

function alphaBeta(
  board: Board,
  turn: PlayerColor,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchContext,
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && Date.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const moves = getLegalMoves(board, turn);
  if (moves.length === 0) {
    // Prefer faster wins and slower losses
    return turn === ctx.aiColor ? -900_000 - depth * 10 : 900_000 + depth * 10;
  }

  if (depth <= 0) {
    if (moves[0].captured.length > 0) {
      return quiescence(board, turn, alpha, beta, 4, ctx);
    }
    return evaluateBoard(board, ctx.aiColor);
  }

  const maximizing = turn === ctx.aiColor;
  const ordered = orderMoves(board, moves);
  const nextTurn = opponentColor(turn);

  if (maximizing) {
    let best = -INF;
    for (const move of ordered) {
      const nextBoard = applyMove(board, move);
      const val = alphaBeta(nextBoard, nextTurn, depth - 1, alpha, beta, ctx);
      if (ctx.aborted) return 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = INF;
    for (const move of ordered) {
      const nextBoard = applyMove(board, move);
      const val = alphaBeta(nextBoard, nextTurn, depth - 1, alpha, beta, ctx);
      if (ctx.aborted) return 0;
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (alpha >= beta) break;
    }
    return best;
  }
}

export function chooseBestMove(
  board: Board,
  aiColor: PlayerColor,
  difficulty: Difficulty = 'medium',
  recentPositionCounts?: Record<string, number>,
): Move | null {
  const legal = getLegalMoves(board, aiColor);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const orderedRoot = orderMoves(board, legal);

  if (difficulty === 'easy') {
    // Depth-1 greedy with slight randomness among top moves
    const scored = orderedRoot.map((move) => {
      const nextBoard = applyMove(board, move);
      const base = evaluateBoard(nextBoard, aiColor);
      const noise = (Math.random() - 0.5) * 35;
      return { move, score: base + noise };
    });
    scored.sort((a, b) => b.score - a.score);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }

  const maxDepth = difficulty === 'hard' ? 6 : 4;
  const timeBudgetMs = difficulty === 'hard' ? 480 : 220;
  const deadline = Date.now() + timeBudgetMs;

  let bestMove = orderedRoot[0];
  const nextTurn = opponentColor(aiColor);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ctx: SearchContext = {
      aiColor,
      deadline,
      aborted: false,
      nodes: 0,
    };

    let currentBestMove = orderedRoot[0];
    let currentBestVal = -INF;
    let alpha = -INF;
    const beta = INF;

    // Put previous iteration's best move first
    const rootList = [
      bestMove,
      ...orderedRoot.filter((m) => !movesMatch(m, bestMove)),
    ];

    for (const move of rootList) {
      const nextBoard = applyMove(board, move);
      let val = alphaBeta(nextBoard, nextTurn, depth - 1, alpha, beta, ctx);
      if (ctx.aborted) break;

      // Penalize repeating positions slightly if AI is ahead or equal
      if (recentPositionCounts) {
        const hash = boardHash(nextBoard, nextTurn);
        const count = recentPositionCounts[hash] ?? 0;
        if (count >= 2 && val >= -50) {
          val -= 120;
        }
      }

      if (val > currentBestVal) {
        currentBestVal = val;
        currentBestMove = move;
      }
      if (currentBestVal > alpha) {
        alpha = currentBestVal;
      }
    }

    if (ctx.aborted) {
      break;
    }

    bestMove = currentBestMove;
    // Early exit if forced mate is found
    if (currentBestVal >= 850_000) {
      break;
    }
  }

  return bestMove;
}
