export type PieceColor = 'w' | 'b';
export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';
export type PromotionPieceType = 'Q' | 'R' | 'B' | 'N';
export type AIDifficulty = 'easy' | 'medium' | 'hard';

export interface Piece {
  color: PieceColor;
  type: PieceType;
}

export type SquareContent = Piece | null;
export type Board = SquareContent[][];

export interface Coord {
  row: number;
  col: number;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: Coord;
  to: Coord;
  piece: Piece;
  captured?: Piece;
  promotion?: PromotionPieceType;
  isEnPassant?: boolean;
  isCastling?: 'K' | 'Q';
}

export interface MoveRecord {
  move: ChessMove;
  san: string;
  fenKey: string;
}

export type GameResultReason =
  | 'ongoing'
  | 'checkmate'
  | 'stalemate'
  | 'insufficient'
  | 'fifty_move'
  | 'threefold';

export interface ChessState {
  board: Board;
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: Coord | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  inCheck: boolean;
  status: GameResultReason;
  winner: PieceColor | 'draw' | null;
  lastMove: { from: Coord; to: Coord } | null;
  history: MoveRecord[];
  positionCounts: Record<string, number>;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export const PIECE_VALUES: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

export const MATERIAL_DISPLAY_VALUES: Record<PieceType, number> = {
  P: 1,
  N: 3,
  B: 3,
  R: 5,
  Q: 9,
  K: 0,
};

// Piece-Square Tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const KING_END_PST = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

export function opponentOf(color: PieceColor): PieceColor {
  return color === 'w' ? 'b' : 'w';
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function coordToAlgebraic(c: Coord): string {
  return `${FILES[c.col]}${8 - c.row}`;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.slice());
}

export function createInitialBoard(): Board {
  const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: Board = Array.from({ length: 8 }, () => Array<SquareContent>(8).fill(null));

  for (let col = 0; col < 8; col++) {
    board[0][col] = { color: 'b', type: backRank[col] };
    board[1][col] = { color: 'b', type: 'P' };
    board[6][col] = { color: 'w', type: 'P' };
    board[7][col] = { color: 'w', type: backRank[col] };
  }

  return board;
}

export function findKing(board: Board, color: PieceColor): Coord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(board: Board, sq: Coord, byColor: PieceColor): boolean {
  const { row, col } = sq;

  // Pawn attacks: a pawn of `byColor` attacks diagonally in its forward direction
  const pawnSourceRow = byColor === 'w' ? row + 1 : row - 1;
  if (inBounds(pawnSourceRow, col - 1)) {
    const p = board[pawnSourceRow][col - 1];
    if (p && p.color === byColor && p.type === 'P') return true;
  }
  if (inBounds(pawnSourceRow, col + 1)) {
    const p = board[pawnSourceRow][col + 1];
    if (p && p.color === byColor && p.type === 'P') return true;
  }

  // Knight attacks
  const knightDeltas = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'N') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'K') return true;
      }
    }
  }

  // Orthogonal rays (Rook, Queen)
  const orthoDirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of orthoDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (Bishop, Queen)
  const diagDirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diagDirs) {
    let nr = row + dr;
    let nc = col + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: Board, color: PieceColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king, opponentOf(color));
}

function generatePseudoMovesForSquare(
  board: Board,
  row: number,
  col: number,
  castling: CastlingRights,
  enPassant: Coord | null,
  queenPromotionOnly = false
): ChessMove[] {
  const piece = board[row][col];
  if (!piece) return [];

  const moves: ChessMove[] = [];
  const color = piece.color;
  const enemy = opponentOf(color);
  const from: Coord = { row, col };

  if (piece.type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    const promoRow = color === 'w' ? 0 : 7;
    const promoTypes: PromotionPieceType[] = queenPromotionOnly
      ? ['Q']
      : ['Q', 'R', 'B', 'N'];

    const pushPawnMove = (toRow: number, toCol: number, captured?: Piece, isEnPassant = false) => {
      const to: Coord = { row: toRow, col: toCol };
      if (toRow === promoRow) {
        for (const promotion of promoTypes) {
          moves.push({ from, to, piece, captured, promotion });
        }
      } else {
        moves.push({ from, to, piece, captured, isEnPassant });
      }
    };

    // Single forward
    const r1 = row + dir;
    if (inBounds(r1, col) && !board[r1][col]) {
      pushPawnMove(r1, col);
      // Double forward
      const r2 = row + 2 * dir;
      if (row === startRow && inBounds(r2, col) && !board[r2][col]) {
        moves.push({ from, to: { row: r2, col }, piece });
      }
    }

    // Diagonal captures & en passant
    for (const dc of [-1, 1]) {
      const nc = col + dc;
      if (!inBounds(r1, nc)) continue;
      const target = board[r1][nc];
      if (target && target.color === enemy) {
        pushPawnMove(r1, nc, target);
      } else if (enPassant && enPassant.row === r1 && enPassant.col === nc) {
        const epCaptured = board[row][nc];
        if (epCaptured && epCaptured.color === enemy && epCaptured.type === 'P') {
          pushPawnMove(r1, nc, epCaptured, true);
        }
      }
    }
    return moves;
  }

  if (piece.type === 'N') {
    const deltas = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of deltas) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || target.color === enemy) {
        moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
      }
    }
    return moves;
  }

  if (piece.type === 'B' || piece.type === 'R' || piece.type === 'Q') {
    const dirs: Array<[number, number]> = [];
    if (piece.type === 'B' || piece.type === 'Q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    if (piece.type === 'R' || piece.type === 'Q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ from, to: { row: nr, col: nc }, piece });
        } else {
          if (target.color === enemy) {
            moves.push({ from, to: { row: nr, col: nc }, piece, captured: target });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return moves;
  }

  if (piece.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || target.color === enemy) {
          moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
        }
      }
    }

    // Castling
    const homeRow = color === 'w' ? 7 : 0;
    if (row === homeRow && col === 4 && !isSquareAttacked(board, from, enemy)) {
      const canKingSide = color === 'w' ? castling.wK : castling.bK;
      const canQueenSide = color === 'w' ? castling.wQ : castling.bQ;

      if (
        canKingSide &&
        !board[homeRow][5] &&
        !board[homeRow][6] &&
        board[homeRow][7]?.color === color &&
        board[homeRow][7]?.type === 'R' &&
        !isSquareAttacked(board, { row: homeRow, col: 5 }, enemy) &&
        !isSquareAttacked(board, { row: homeRow, col: 6 }, enemy)
      ) {
        moves.push({
          from,
          to: { row: homeRow, col: 6 },
          piece,
          isCastling: 'K',
        });
      }

      if (
        canQueenSide &&
        !board[homeRow][1] &&
        !board[homeRow][2] &&
        !board[homeRow][3] &&
        board[homeRow][0]?.color === color &&
        board[homeRow][0]?.type === 'R' &&
        !isSquareAttacked(board, { row: homeRow, col: 3 }, enemy) &&
        !isSquareAttacked(board, { row: homeRow, col: 2 }, enemy)
      ) {
        moves.push({
          from,
          to: { row: homeRow, col: 2 },
          piece,
          isCastling: 'Q',
        });
      }
    }
  }

  return moves;
}

function applyMoveOnBoard(board: Board, move: ChessMove): Board {
  const next = cloneBoard(board);
  const movedPiece: Piece = move.promotion
    ? { color: move.piece.color, type: move.promotion }
    : move.piece;

  next[move.from.row][move.from.col] = null;
  next[move.to.row][move.to.col] = movedPiece;

  if (move.isEnPassant) {
    next[move.from.row][move.to.col] = null;
  } else if (move.isCastling === 'K') {
    const r = move.from.row;
    next[r][5] = next[r][7];
    next[r][7] = null;
  } else if (move.isCastling === 'Q') {
    const r = move.from.row;
    next[r][3] = next[r][0];
    next[r][0] = null;
  }

  return next;
}

function updateCastlingRights(castling: CastlingRights, move: ChessMove): CastlingRights {
  const next = { ...castling };

  if (move.piece.type === 'K') {
    if (move.piece.color === 'w') {
      next.wK = false;
      next.wQ = false;
    } else {
      next.bK = false;
      next.bQ = false;
    }
  }

  const clearCorner = (r: number, c: number) => {
    if (r === 7 && c === 7) next.wK = false;
    if (r === 7 && c === 0) next.wQ = false;
    if (r === 0 && c === 7) next.bK = false;
    if (r === 0 && c === 0) next.bQ = false;
  };

  clearCorner(move.from.row, move.from.col);
  clearCorner(move.to.row, move.to.col);

  return next;
}

export function getLegalMovesForSquare(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null,
  from: Coord,
  queenPromotionOnly = false
): ChessMove[] {
  const piece = board[from.row][from.col];
  if (!piece || piece.color !== turn) return [];

  const pseudo = generatePseudoMovesForSquare(
    board,
    from.row,
    from.col,
    castling,
    enPassant,
    queenPromotionOnly
  );

  return pseudo.filter((move) => {
    const nextBoard = applyMoveOnBoard(board, move);
    return !isKingInCheck(nextBoard, turn);
  });
}

export function getAllLegalMoves(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null,
  queenPromotionOnly = false
): ChessMove[] {
  const all: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === turn) {
        const moves = getLegalMovesForSquare(
          board,
          turn,
          castling,
          enPassant,
          { row: r, col: c },
          queenPromotionOnly
        );
        for (const m of moves) all.push(m);
      }
    }
  }
  return all;
}

export function hasInsufficientMaterial(board: Board): boolean {
  const pieces: Array<{ color: PieceColor; type: PieceType; squareColor: number }> = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'K') continue;
      if (p.type === 'P' || p.type === 'R' || p.type === 'Q') return false;
      pieces.push({ color: p.color, type: p.type, squareColor: (r + c) % 2 });
    }
  }

  // K vs K
  if (pieces.length === 0) return true;
  // K + B vs K or K + N vs K
  if (pieces.length === 1) return true;
  // K + B vs K + B on same color squares
  if (
    pieces.length === 2 &&
    pieces[0].type === 'B' &&
    pieces[1].type === 'B' &&
    pieces[0].color !== pieces[1].color &&
    pieces[0].squareColor === pieces[1].squareColor
  ) {
    return true;
  }

  return false;
}

function hasLegalEnPassantCapture(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null
): boolean {
  if (!enPassant) return false;
  const pawnRow = turn === 'w' ? enPassant.row + 1 : enPassant.row - 1;
  if (!inBounds(pawnRow, 0)) return false;

  for (const dc of [-1, 1]) {
    const col = enPassant.col + dc;
    if (!inBounds(pawnRow, col)) continue;
    const p = board[pawnRow][col];
    if (p && p.color === turn && p.type === 'P') {
      const legal = getLegalMovesForSquare(board, turn, castling, enPassant, {
        row: pawnRow,
        col,
      });
      if (legal.some((m) => m.isEnPassant)) return true;
    }
  }
  return false;
}

export function computePositionKey(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null
): string {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rows += empty;
          empty = 0;
        }
        rows += p.color === 'w' ? p.type : p.type.toLowerCase();
      }
    }
    if (empty > 0) rows += empty;
    if (r < 7) rows += '/';
  }

  const cStr =
    (castling.wK ? 'K' : '') +
      (castling.wQ ? 'Q' : '') +
      (castling.bK ? 'k' : '') +
      (castling.bQ ? 'q' : '') || '-';

  const epStr =
    enPassant && hasLegalEnPassantCapture(board, turn, castling, enPassant)
      ? coordToAlgebraic(enPassant)
      : '-';

  return `${rows} ${turn} ${cStr} ${epStr}`;
}

export function createInitialChessState(): ChessState {
  const board = createInitialBoard();
  const castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  const initialKey = computePositionKey(board, 'w', castling, null);

  return {
    board,
    turn: 'w',
    castling,
    enPassant: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    inCheck: false,
    status: 'ongoing',
    winner: null,
    lastMove: null,
    history: [],
    positionCounts: { [initialKey]: 1 },
    capturedByWhite: [],
    capturedByBlack: [],
  };
}

function formatMoveSAN(
  state: ChessState,
  move: ChessMove,
  nextBoard: Board,
  nextInCheck: boolean,
  isCheckmate: boolean
): string {
  let san = '';

  if (move.isCastling === 'K') {
    san = 'O-O';
  } else if (move.isCastling === 'Q') {
    san = 'O-O-O';
  } else if (move.piece.type === 'P') {
    if (move.captured || move.isEnPassant) {
      san += `${FILES[move.from.col]}x`;
    }
    san += coordToAlgebraic(move.to);
    if (move.promotion) {
      san += `=${move.promotion}`;
    }
  } else {
    san += move.piece.type;

    // Disambiguation for N, B, R, Q
    const allSamePieceMoves = getAllLegalMoves(
      state.board,
      state.turn,
      state.castling,
      state.enPassant,
      true
    ).filter(
      (m) =>
        m.piece.type === move.piece.type &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col &&
        (m.from.row !== move.from.row || m.from.col !== move.from.col)
    );

    if (allSamePieceMoves.length > 0) {
      const sameFile = allSamePieceMoves.some((m) => m.from.col === move.from.col);
      const sameRank = allSamePieceMoves.some((m) => m.from.row === move.from.row);
      if (!sameFile) {
        san += FILES[move.from.col];
      } else if (!sameRank) {
        san += String(8 - move.from.row);
      } else {
        san += coordToAlgebraic(move.from);
      }
    }

    if (move.captured) {
      san += 'x';
    }
    san += coordToAlgebraic(move.to);
  }

  if (isCheckmate) {
    san += '#';
  } else if (nextInCheck) {
    san += '+';
  }

  void nextBoard;
  return san;
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState {
  if (state.status !== 'ongoing') return state;

  const nextBoard = applyMoveOnBoard(state.board, move);
  const nextTurn = opponentOf(state.turn);
  const nextCastling = updateCastlingRights(state.castling, move);

  let nextEnPassant: Coord | null = null;
  if (move.piece.type === 'P' && Math.abs(move.to.row - move.from.row) === 2) {
    nextEnPassant = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  }

  const nextHalfMoveClock =
    move.piece.type === 'P' || move.captured || move.isEnPassant ? 0 : state.halfMoveClock + 1;

  const nextFullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const nextInCheck = isKingInCheck(nextBoard, nextTurn);
  const nextLegalMoves = getAllLegalMoves(nextBoard, nextTurn, nextCastling, nextEnPassant, true);

  const fenKey = computePositionKey(nextBoard, nextTurn, nextCastling, nextEnPassant);
  const nextPositionCounts = {
    ...state.positionCounts,
    [fenKey]: (state.positionCounts[fenKey] ?? 0) + 1,
  };

  let status: GameResultReason = 'ongoing';
  let winner: PieceColor | 'draw' | null = null;

  if (nextLegalMoves.length === 0) {
    if (nextInCheck) {
      status = 'checkmate';
      winner = state.turn;
    } else {
      status = 'stalemate';
      winner = 'draw';
    }
  } else if (hasInsufficientMaterial(nextBoard)) {
    status = 'insufficient';
    winner = 'draw';
  } else if (nextHalfMoveClock >= 100) {
    status = 'fifty_move';
    winner = 'draw';
  } else if (nextPositionCounts[fenKey] >= 3) {
    status = 'threefold';
    winner = 'draw';
  }

  const san = formatMoveSAN(state, move, nextBoard, nextInCheck, status === 'checkmate');

  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (move.captured) {
    if (state.turn === 'w') {
      capturedByWhite.push(move.captured.type);
    } else {
      capturedByBlack.push(move.captured.type);
    }
  }

  return {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock: nextHalfMoveClock,
    fullMoveNumber: nextFullMoveNumber,
    inCheck: nextInCheck,
    status,
    winner,
    lastMove: { from: move.from, to: move.to },
    history: [...state.history, { move, san, fenKey }],
    positionCounts: nextPositionCounts,
    capturedByWhite,
    capturedByBlack,
  };
}

export function findMatchingLegalMove(
  state: ChessState,
  from: Coord,
  to: Coord,
  promotion?: PromotionPieceType
): ChessMove | null {
  const legal = getLegalMovesForSquare(
    state.board,
    state.turn,
    state.castling,
    state.enPassant,
    from,
    false
  );
  return (
    legal.find(
      (m) =>
        m.to.row === to.row &&
        m.to.col === to.col &&
        (promotion ? m.promotion === promotion : true)
    ) ?? null
  );
}

export function computeMaterialDiff(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'K') continue;
      const val = MATERIAL_DISPLAY_VALUES[p.type];
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

// ---------------- AI ENGINE (Alpha-Beta + PST + Quiescence) ----------------

function isEndgame(board: Board): boolean {
  let queens = 0;
  let minorsAndRooks = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'K' || p.type === 'P') continue;
      if (p.type === 'Q') queens++;
      else minorsAndRooks++;
    }
  }
  return queens === 0 || (queens <= 2 && minorsAndRooks <= 2);
}

function getPSTBonus(piece: Piece, row: number, col: number, endgame: boolean): number {
  const r = piece.color === 'w' ? row : 7 - row;
  switch (piece.type) {
    case 'P':
      return PAWN_PST[r][col];
    case 'N':
      return KNIGHT_PST[r][col];
    case 'B':
      return BISHOP_PST[r][col];
    case 'R':
      return ROOK_PST[r][col];
    case 'Q':
      return QUEEN_PST[r][col];
    case 'K':
      return endgame ? KING_END_PST[r][col] : KING_MID_PST[r][col];
  }
}

/** Static evaluation from White's perspective (positive = good for White). */
export function evaluateBoard(board: Board): number {
  const endgame = isEndgame(board);
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type] + getPSTBonus(p, r, c, endgame);
      score += p.color === 'w' ? val : -val;
    }
  }

  return score;
}

function scoreMoveForOrdering(move: ChessMove): number {
  let score = 0;
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured.type] - PIECE_VALUES[move.piece.type];
  }
  if (move.promotion) {
    score += PIECE_VALUES[move.promotion];
  }
  if (move.isCastling) {
    score += 60;
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return moves.sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));
}

interface SearchContext {
  nodes: number;
  deadline: number;
  aborted: boolean;
}

function quiescence(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null,
  alpha: number,
  beta: number,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const maximizing = turn === 'w';
  const standPat = evaluateBoard(board);

  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
  }

  const captures = orderMoves(
    getAllLegalMoves(board, turn, castling, enPassant, true).filter(
      (m) => Boolean(m.captured) || Boolean(m.promotion)
    )
  );

  for (const move of captures) {
    const nextBoard = applyMoveOnBoard(board, move);
    const nextCastling = updateCastlingRights(castling, move);
    const nextEp =
      move.piece.type === 'P' && Math.abs(move.to.row - move.from.row) === 2
        ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
        : null;

    const score = quiescence(
      nextBoard,
      opponentOf(turn),
      nextCastling,
      nextEp,
      alpha,
      beta,
      qDepth - 1,
      ctx
    );

    if (ctx.aborted) return 0;

    if (maximizing) {
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    } else {
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
  }

  return maximizing ? alpha : beta;
}

function alphaBeta(
  board: Board,
  turn: PieceColor,
  castling: CastlingRights,
  enPassant: Coord | null,
  depth: number,
  alpha: number,
  beta: number,
  useQSearch: boolean,
  ply: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const moves = getAllLegalMoves(board, turn, castling, enPassant, true);
  if (moves.length === 0) {
    if (isKingInCheck(board, turn)) {
      // Prefer faster mates
      return turn === 'w' ? -100000 + ply : 100000 - ply;
    }
    return 0; // Stalemate
  }

  if (hasInsufficientMaterial(board)) {
    return 0;
  }

  if (depth <= 0) {
    return useQSearch
      ? quiescence(board, turn, castling, enPassant, alpha, beta, 3, ctx)
      : evaluateBoard(board);
  }

  orderMoves(moves);
  const maximizing = turn === 'w';
  let best = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    const nextBoard = applyMoveOnBoard(board, move);
    const nextCastling = updateCastlingRights(castling, move);
    const nextEp =
      move.piece.type === 'P' && Math.abs(move.to.row - move.from.row) === 2
        ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
        : null;

    const score = alphaBeta(
      nextBoard,
      opponentOf(turn),
      nextCastling,
      nextEp,
      depth - 1,
      alpha,
      beta,
      useQSearch,
      ply + 1,
      ctx
    );

    if (ctx.aborted) return 0;

    if (maximizing) {
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (beta <= alpha) break;
    } else {
      if (score < best) best = score;
      if (score < beta) beta = score;
      if (beta <= alpha) break;
    }
  }

  return best;
}

export function chooseAIMove(state: ChessState, difficulty: AIDifficulty): ChessMove | null {
  if (state.status !== 'ongoing') return null;

  // AI always promotes to Queen automatically
  const rootMoves = orderMoves(
    getAllLegalMoves(state.board, state.turn, state.castling, state.enPassant, true)
  );
  if (rootMoves.length === 0) return null;
  if (rootMoves.length === 1) return rootMoves[0];

  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
  const useQSearch = difficulty !== 'easy';
  const timeBudgetMs = difficulty === 'hard' ? 1200 : 500;
  const maximizing = state.turn === 'w';

  const ctx: SearchContext = {
    nodes: 0,
    deadline: Date.now() + timeBudgetMs,
    aborted: false,
  };

  let bestMove = rootMoves[0];
  let bestScore = maximizing ? -Infinity : Infinity;
  let alpha = -Infinity;
  let beta = Infinity;

  const scoredMoves: Array<{ move: ChessMove; score: number }> = [];

  for (const move of rootMoves) {
    const nextBoard = applyMoveOnBoard(state.board, move);
    const nextCastling = updateCastlingRights(state.castling, move);
    const nextEp =
      move.piece.type === 'P' && Math.abs(move.to.row - move.from.row) === 2
        ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
        : null;

    // Avoid walking into threefold repetition if already ahead
    const key = computePositionKey(nextBoard, opponentOf(state.turn), nextCastling, nextEp);
    const isThreefold = (state.positionCounts[key] ?? 0) >= 2;

    let score = isThreefold
      ? 0
      : alphaBeta(
          nextBoard,
          opponentOf(state.turn),
          nextCastling,
          nextEp,
          depth - 1,
          alpha,
          beta,
          useQSearch,
          1,
          ctx
        );

    if (ctx.aborted) {
      break;
    }

    if (difficulty === 'easy') {
      // Add mild randomness so easy AI feels approachable
      score += (Math.random() - 0.5) * 45;
    }

    scoredMoves.push({ move, score });

    if (maximizing) {
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (difficulty !== 'easy' && score > alpha) {
        alpha = score;
      }
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMove = move;
      }
      if (difficulty !== 'easy' && score < beta) {
        beta = score;
      }
    }
  }

  if (difficulty === 'easy' && scoredMoves.length > 1) {
    scoredMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
    const topPool = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    const pick = topPool[Math.floor(Math.random() * topPool.length)];
    return pick.move;
  }

  return bestMove;
}

/**
 * Generates geometric premove destination squares for a piece regardless of current turn/blocking.
 * Actual legality is validated when the opponent completes their move.
 */
export function getPremoveTargetsForSquare(board: Board, from: Coord): Coord[] {
  const piece = board[from.row]?.[from.col];
  if (!piece) return [];

  const targets: Coord[] = [];
  const add = (r: number, c: number) => {
    if (inBounds(r, c) && (r !== from.row || c !== from.col)) {
      targets.push({ row: r, col: c });
    }
  };

  switch (piece.type) {
    case 'P': {
      const dir = piece.color === 'w' ? -1 : 1;
      const startRow = piece.color === 'w' ? 6 : 1;
      add(from.row + dir, from.col);
      if (from.row === startRow) {
        add(from.row + 2 * dir, from.col);
      }
      add(from.row + dir, from.col - 1);
      add(from.row + dir, from.col + 1);
      break;
    }
    case 'N': {
      const deltas = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      for (const [dr, dc] of deltas) {
        add(from.row + dr, from.col + dc);
      }
      break;
    }
    case 'B':
    case 'R':
    case 'Q': {
      const dirs: Array<[number, number]> = [];
      if (piece.type === 'B' || piece.type === 'Q') {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      }
      if (piece.type === 'R' || piece.type === 'Q') {
        dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      }
      for (const [dr, dc] of dirs) {
        let nr = from.row + dr;
        let nc = from.col + dc;
        while (inBounds(nr, nc)) {
          add(nr, nc);
          nr += dr;
          nc += dc;
        }
      }
      break;
    }
    case 'K': {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) {
            add(from.row + dr, from.col + dc);
          }
        }
      }
      const homeRow = piece.color === 'w' ? 7 : 0;
      if (from.row === homeRow && from.col === 4) {
        add(homeRow, 6);
        add(homeRow, 2);
      }
      break;
    }
  }

  return targets;
}
