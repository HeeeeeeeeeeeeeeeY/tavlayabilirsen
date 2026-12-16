export type Player = 'white' | 'black';

export type MoveSource = number | 'bar';
export type MoveTarget = number | 'off';
export type WinType = 'normal' | 'mars';

export interface TavlaMove {
  from: MoveSource;
  to: MoveTarget;
  die: number;
  hit: boolean;
}

export interface TavlaState {
  /** Index 1..24. Positive = White checkers, Negative = Black checkers. Index 0 unused. */
  points: number[];
  bar: Record<Player, number>;
  off: Record<Player, number>;
  turn: Player;
  dice: [number, number] | null;
  remainingDice: number[];
  winner: Player | null;
  winType: WinType | null;
  winPoints: number;
}

export interface TavlaTurnSequence {
  moves: TavlaMove[];
  endState: TavlaState;
  won: boolean;
}

export function getOpponent(player: Player): Player {
  return player === 'white' ? 'black' : 'white';
}

export function createInitialPoints(): number[] {
  const pts = new Array<number>(25).fill(0);
  // White (player 1, 24 -> 1, home 1..6)
  pts[24] = 2;
  pts[13] = 5;
  pts[8] = 3;
  pts[6] = 5;
  // Black (player 2, 1 -> 24, home 19..24)
  pts[1] = -2;
  pts[12] = -5;
  pts[17] = -3;
  pts[19] = -5;
  return pts;
}

export function createInitialState(startingPlayer: Player = 'white'): TavlaState {
  return {
    points: createInitialPoints(),
    bar: { white: 0, black: 0 },
    off: { white: 0, black: 0 },
    turn: startingPlayer,
    dice: null,
    remainingDice: [],
    winner: null,
    winType: null,
    winPoints: 0,
  };
}

export function cloneState(state: TavlaState): TavlaState {
  return {
    points: [...state.points],
    bar: { ...state.bar },
    off: { ...state.off },
    turn: state.turn,
    dice: state.dice ? [state.dice[0], state.dice[1]] : null,
    remainingDice: [...state.remainingDice],
    winner: state.winner,
    winType: state.winType,
    winPoints: state.winPoints,
  };
}

export function rollDicePair(): [number, number] {
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  return [d1, d2];
}

export function expandDice(dice: [number, number]): number[] {
  if (dice[0] === dice[1]) {
    return [dice[0], dice[0], dice[0], dice[0]];
  }
  return [dice[0], dice[1]];
}

export function getCheckerCount(points: number[], point: number, player: Player): number {
  const val = points[point] ?? 0;
  if (player === 'white') {
    return val > 0 ? val : 0;
  }
  return val < 0 ? -val : 0;
}

function isPointOpen(points: number[], point: number, player: Player): boolean {
  const val = points[point] ?? 0;
  return player === 'white' ? val >= -1 : val <= 1;
}

function isBlot(points: number[], point: number, player: Player): boolean {
  const val = points[point] ?? 0;
  return player === 'white' ? val === -1 : val === 1;
}

export function canBearOff(state: TavlaState, player: Player): boolean {
  if (state.bar[player] > 0) return false;
  if (player === 'white') {
    for (let p = 7; p <= 24; p++) {
      if (state.points[p] > 0) return false;
    }
    return true;
  }
  for (let p = 1; p <= 18; p++) {
    if (state.points[p] < 0) return false;
  }
  return true;
}

function hasFurtherHomeChecker(points: number[], point: number, player: Player): boolean {
  if (player === 'white') {
    for (let p = point + 1; p <= 6; p++) {
      if (points[p] > 0) return true;
    }
    return false;
  }
  for (let p = 19; p <= point - 1; p++) {
    if (points[p] < 0) return true;
  }
  return false;
}

function getSingleDieMoves(state: TavlaState, die: number): TavlaMove[] {
  if (state.winner !== null) return [];
  const player = state.turn;
  const moves: TavlaMove[] = [];

  if (state.bar[player] > 0) {
    const target = player === 'white' ? 25 - die : die;
    if (isPointOpen(state.points, target, player)) {
      moves.push({
        from: 'bar',
        to: target,
        die,
        hit: isBlot(state.points, target, player),
      });
    }
    return moves;
  }

  const bearOffAllowed = canBearOff(state, player);

  for (let p = 1; p <= 24; p++) {
    if (getCheckerCount(state.points, p, player) === 0) continue;

    const target = player === 'white' ? p - die : p + die;
    if (target >= 1 && target <= 24) {
      if (isPointOpen(state.points, target, player)) {
        moves.push({
          from: p,
          to: target,
          die,
          hit: isBlot(state.points, target, player),
        });
      }
    } else if (bearOffAllowed) {
      const dist = player === 'white' ? p : 25 - p;
      if (die === dist || (die > dist && !hasFurtherHomeChecker(state.points, p, player))) {
        moves.push({
          from: p,
          to: 'off',
          die,
          hit: false,
        });
      }
    }
  }

  return moves;
}

function hasCheckerInOpponentHome(points: number[], checkerOwner: Player, homeOwner: Player): boolean {
  const start = homeOwner === 'white' ? 1 : 19;
  const end = homeOwner === 'white' ? 6 : 24;
  for (let p = start; p <= end; p++) {
    if (getCheckerCount(points, p, checkerOwner) > 0) {
      return true;
    }
  }
  return false;
}

export function applySingleMove(state: TavlaState, move: TavlaMove): TavlaState {
  const next = cloneState(state);
  const player = next.turn;
  const opp = getOpponent(player);
  const sign = player === 'white' ? 1 : -1;

  // Remove checker from source
  if (move.from === 'bar') {
    next.bar[player] = Math.max(0, next.bar[player] - 1);
  } else {
    next.points[move.from] -= sign;
  }

  // Place checker on target
  if (move.to === 'off') {
    next.off[player] += 1;
  } else {
    if (isBlot(next.points, move.to, player)) {
      next.points[move.to] = sign;
      next.bar[opp] += 1;
    } else {
      next.points[move.to] += sign;
    }
  }

  // Consume one matching die
  const dieIdx = next.remainingDice.indexOf(move.die);
  if (dieIdx !== -1) {
    next.remainingDice.splice(dieIdx, 1);
  }

  // Check win condition
  if (next.off[player] >= 15) {
    next.winner = player;
    const isMars =
      next.off[opp] === 0 ||
      next.bar[opp] > 0 ||
      hasCheckerInOpponentHome(next.points, opp, player);
    next.winType = isMars ? 'mars' : 'normal';
    next.winPoints = isMars ? 2 : 1;
    next.remainingDice = [];
  }

  return next;
}

function boardSignature(state: TavlaState): string {
  return `${state.points.join(',')}|${state.bar.white},${state.bar.black}|${state.off.white},${state.off.black}`;
}

/**
 * Computes all legal complete move sequences for the current state & remainingDice,
 * enforcing Turkish Tavla mandatory dice rules:
 * 1. Must play the maximum possible number of dice (unless a move wins immediately).
 * 2. If only 1 die can be played and both distinct dice can individually be played,
 *    the larger die is mandatory.
 */
export function getAllValidSequences(state: TavlaState): TavlaTurnSequence[] {
  if (state.winner !== null || state.remainingDice.length === 0) {
    return [];
  }

  const rawSequences: TavlaTurnSequence[] = [];
  const visited = new Set<string>();

  function dfs(
    curState: TavlaState,
    remDice: number[],
    path: TavlaMove[],
    firstMoveKey: string
  ): void {
    if (curState.winner !== null || remDice.length === 0) {
      if (path.length > 0) {
        rawSequences.push({
          moves: path,
          endState: curState,
          won: curState.winner !== null,
        });
      }
      return;
    }

    const uniqueDice = Array.from(new Set(remDice));
    let anyMoveFound = false;

    for (const die of uniqueDice) {
      const moves = getSingleDieMoves(curState, die);
      if (moves.length === 0) continue;

      anyMoveFound = true;
      const nextRem = [...remDice];
      const idx = nextRem.indexOf(die);
      if (idx !== -1) nextRem.splice(idx, 1);

      for (const mv of moves) {
        const nextState = applySingleMove(curState, mv);
        const fKey = firstMoveKey || `${mv.from}->${mv.to}:${mv.die}`;
        const vKey = `${fKey}|${boardSignature(nextState)}|${nextRem.slice().sort((a, b) => a - b).join(',')}`;
        if (visited.has(vKey)) continue;
        visited.add(vKey);

        dfs(nextState, nextRem, [...path, mv], fKey);
      }
    }

    if (!anyMoveFound && path.length > 0) {
      rawSequences.push({
        moves: path,
        endState: curState,
        won: curState.winner !== null,
      });
    }
  }

  dfs(state, state.remainingDice, [], '');

  if (rawSequences.length === 0) {
    return [];
  }

  let maxLen = 0;
  for (const seq of rawSequences) {
    if (seq.moves.length > maxLen) {
      maxLen = seq.moves.length;
    }
  }

  // Keep sequences of maximum length, plus any sequence that immediately wins the game
  let filtered = rawSequences.filter((seq) => seq.won || seq.moves.length === maxLen);

  // Mandatory larger die rule when two distinct dice are available and max playable is 1
  if (
    maxLen === 1 &&
    state.remainingDice.length === 2 &&
    state.remainingDice[0] !== state.remainingDice[1]
  ) {
    const d1 = state.remainingDice[0];
    const d2 = state.remainingDice[1];
    const hasD1 = filtered.some((s) => s.moves[0].die === d1);
    const hasD2 = filtered.some((s) => s.moves[0].die === d2);
    if (hasD1 && hasD2) {
      const larger = Math.max(d1, d2);
      filtered = filtered.filter((s) => s.won || s.moves[0].die === larger);
    }
  }

  return filtered;
}

export function getLegalMoves(state: TavlaState): TavlaMove[] {
  const sequences = getAllValidSequences(state);
  const seen = new Set<string>();
  const moves: TavlaMove[] = [];

  for (const seq of sequences) {
    const first = seq.moves[0];
    const key = `${first.from}->${first.to}:${first.die}`;
    if (!seen.has(key)) {
      seen.add(key);
      moves.push(first);
    }
  }

  return moves;
}

export function getLegalMovesFrom(state: TavlaState, from: MoveSource): TavlaMove[] {
  return getLegalMoves(state).filter((m) => m.from === from);
}

export function findLegalMove(
  state: TavlaState,
  from: MoveSource,
  to: MoveTarget
): TavlaMove | null {
  const candidates = getLegalMoves(state).filter((m) => m.from === from && m.to === to);
  if (candidates.length === 0) return null;
  if (candidates.length === 1 || to !== 'off' || typeof from !== 'number') {
    return candidates[0];
  }
  // Prefer exact bear-off die if multiple dice can bear off the same checker
  const dist = state.turn === 'white' ? from : 25 - from;
  const exact = candidates.find((c) => c.die === dist);
  if (exact) return exact;
  return candidates.sort((a, b) => a.die - b.die)[0];
}

export function startTurnWithRoll(
  state: TavlaState,
  forcedDice?: [number, number]
): { state: TavlaState; hasMoves: boolean } {
  const next = cloneState(state);
  const dice = forcedDice ?? rollDicePair();
  next.dice = dice;
  next.remainingDice = expandDice(dice);

  const legal = getLegalMoves(next);
  return {
    state: next,
    hasMoves: legal.length > 0,
  };
}

export function getPipCount(state: TavlaState, player: Player): number {
  let pips = state.bar[player] * 25;
  for (let p = 1; p <= 24; p++) {
    const count = getCheckerCount(state.points, p, player);
    if (count > 0) {
      const dist = player === 'white' ? p : 25 - p;
      pips += count * dist;
    }
  }
  return pips;
}

function getOpponentThreatRange(state: TavlaState, player: Player): {
  furthestOppDistFromStart: number;
  hasContact: boolean;
} {
  const opp = getOpponent(player);
  if (state.bar[opp] > 0) {
    return { furthestOppDistFromStart: player === 'white' ? 25 : 0, hasContact: true };
  }
  if (player === 'white') {
    // Black moves 1 -> 24. Black can hit white checkers at points > black's lowest point.
    for (let p = 1; p <= 24; p++) {
      if (state.points[p] < 0) {
        return { furthestOppDistFromStart: p, hasContact: true };
      }
    }
    return { furthestOppDistFromStart: 25, hasContact: false };
  }
  // White moves 24 -> 1. White can hit black checkers at points < white's highest point.
  for (let p = 24; p >= 1; p--) {
    if (state.points[p] > 0) {
      return { furthestOppDistFromStart: p, hasContact: true };
    }
  }
  return { furthestOppDistFromStart: 0, hasContact: false };
}

function countDirectHitters(state: TavlaState, targetPoint: number, victim: Player): number {
  const opp = getOpponent(victim);
  let threats = 0;

  if (state.bar[opp] > 0) {
    const entryDist = opp === 'white' ? 25 - targetPoint : targetPoint;
    if (entryDist >= 1 && entryDist <= 6) {
      threats += 2;
    }
  }

  for (let d = 1; d <= 6; d++) {
    const fromPt = opp === 'white' ? targetPoint + d : targetPoint - d;
    if (fromPt >= 1 && fromPt <= 24 && getCheckerCount(state.points, fromPt, opp) > 0) {
      threats += 1;
    }
  }
  return threats;
}

export function evaluateBoard(state: TavlaState, aiPlayer: Player): number {
  const opp = getOpponent(aiPlayer);

  if (state.winner === aiPlayer) {
    return state.winType === 'mars' ? 120000 : 100000;
  }
  if (state.winner === opp) {
    return -100000;
  }

  let score = 0;

  // 1. Hitting opponent to bar & keeping own checkers off bar
  score += state.bar[opp] * 38;
  score -= state.bar[aiPlayer] * 48;

  // 2. Bearing off checkers
  score += state.off[aiPlayer] * 34;
  score -= state.off[opp] * 30;

  // 3. Pip count race advantage
  const aiPip = getPipCount(state, aiPlayer);
  const oppPip = getPipCount(state, opp);
  score += (oppPip - aiPip) * 0.75;

  // Check if there is still contact between players
  const { furthestOppDistFromStart } = getOpponentThreatRange(state, aiPlayer);

  let consecutiveMade = 0;
  let inHomeCount = 0;

  for (let p = 1; p <= 24; p++) {
    const count = getCheckerCount(state.points, p, aiPlayer);
    if (count === 0) {
      consecutiveMade = 0;
      continue;
    }

    const isHome = aiPlayer === 'white' ? p >= 1 && p <= 6 : p >= 19 && p <= 24;
    const isOppHome = aiPlayer === 'white' ? p >= 19 && p <= 24 : p >= 1 && p <= 6;
    const distFromOff = aiPlayer === 'white' ? p : 25 - p;

    if (isHome) {
      inHomeCount += count;
    }

    if (count >= 2) {
      // Made point (kapı)
      if (isHome) {
        // Golden points 5 & 4 (or 20 & 21) are especially valuable
        const innerBonus = distFromOff >= 3 && distFromOff <= 6 ? 26 : 20;
        score += innerBonus;
      } else if (isOppHome) {
        // Anchor in opponent home
        score += 16;
      } else {
        score += 13;
      }

      consecutiveMade += 1;
      if (consecutiveMade >= 2) {
        // Prime bonus (ardışık kapılar)
        score += 10 + consecutiveMade * 2;
      }

      // Slight penalty for over-stacking (> 5 checkers on one point) when not bearing off
      if (count > 5 && !canBearOff(state, aiPlayer)) {
        score -= (count - 5) * 2.5;
      }
    } else {
      // Blot (count === 1)
      consecutiveMade = 0;
      const canBeHit =
        aiPlayer === 'white'
          ? state.bar[opp] > 0 || furthestOppDistFromStart < p
          : state.bar[opp] > 0 || furthestOppDistFromStart > p;

      if (canBeHit) {
        const directHitters = countDirectHitters(state, p, aiPlayer);
        const progressRisk = 0.5 + distFromOff / 24;
        if (directHitters > 0) {
          score -= (18 + directHitters * 8) * progressRisk;
        } else {
          // Indirect shot risk
          score -= 5 * progressRisk;
        }
        if (isHome) {
          score -= 8;
        }
      }
    }
  }

  // 4. Bringing checkers home
  score += inHomeCount * 4.5;

  return score;
}

export function chooseAiMoveSequence(state: TavlaState): TavlaMove[] {
  const sequences = getAllValidSequences(state);
  if (sequences.length === 0) return [];

  const aiPlayer = state.turn;
  let bestSeq = sequences[0];
  let bestScore = -Infinity;

  for (const seq of sequences) {
    const val = evaluateBoard(seq.endState, aiPlayer);
    if (val > bestScore) {
      bestScore = val;
      bestSeq = seq;
    }
  }

  return bestSeq.moves;
}
