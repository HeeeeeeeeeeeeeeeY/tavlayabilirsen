import type {
  CharacterId,
  DiceBid,
  LiarsDiceReveal,
  LiarsDiceState,
  RouletteEvent,
  SeatPlayer,
} from './types';

const DICE_PER_PLAYER = 5;

let nextRouletteId = 1;

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function rollDiceCup(count: number): number[] {
  const dice: number[] = [];
  for (let i = 0; i < count; i++) {
    dice.push(randomInt(1, 6));
  }
  dice.sort((a, b) => a - b);
  return dice;
}

function findNextAliveSeat(seats: SeatPlayer[], fromSeat: number, includeFrom = false): number {
  if (seats.length === 0) return 0;
  const startOffset = includeFrom ? 0 : 1;
  for (let offset = startOffset; offset < seats.length + startOffset; offset++) {
    const idx = ((fromSeat + offset) % seats.length + seats.length) % seats.length;
    if (seats[idx]?.isAlive) {
      return idx;
    }
  }
  return 0;
}

function getTotalAliveDice(state: LiarsDiceState): number {
  let total = 0;
  for (let i = 0; i < state.seats.length; i++) {
    if (state.seats[i]?.isAlive) {
      total += state.diceHands[i]?.length ?? 0;
    }
  }
  return total;
}

function countMatchingInHand(hand: readonly number[], face: number): number {
  let count = 0;
  for (const die of hand) {
    if (die === face || die === 1) {
      count++;
    }
  }
  return count;
}

function binomialTailProb(n: number, k: number, p: number): number {
  if (k <= 0) return 1;
  if (k > n) return 0;

  let prob = 0;
  let comb = 1;
  for (let i = 0; i <= n; i++) {
    if (i >= k) {
      prob += comb * Math.pow(p, i) * Math.pow(1 - p, n - i);
    }
    comb = (comb * (n - i)) / (i + 1);
  }
  return Math.min(1, Math.max(0, prob));
}

export function createInitialDiceState(
  seatConfigs: Array<{ name: string; character: CharacterId; isHuman: boolean }>,
): LiarsDiceState {
  const seats: SeatPlayer[] = seatConfigs.map((cfg, index) => ({
    seatIndex: index,
    name: cfg.name,
    character: cfg.character,
    isHuman: cfg.isHuman,
    isAlive: true,
    shotsTaken: 0,
    fatalChamber: randomInt(1, 6),
    mood: 'idle',
  }));

  const baseState: LiarsDiceState = {
    round: 0,
    seats,
    diceHands: seats.map(() => []),
    turnSeat: 0,
    currentBid: null,
    phase: 'playing',
    reveal: null,
    roulette: null,
    winnerSeat: null,
    statusText: '',
  };

  return dealNewDiceRound(baseState, 0);
}

export function dealNewDiceRound(prev: LiarsDiceState, starterSeat?: number): LiarsDiceState {
  const aliveSeats = prev.seats.filter((seat) => seat.isAlive);
  if (aliveSeats.length <= 1) {
    const winner = aliveSeats[0] ?? null;
    return {
      ...prev,
      seats: prev.seats.map((seat) => ({
        ...seat,
        mood: seat.isAlive ? 'survived' : 'eliminated',
        speech: undefined,
      })),
      diceHands: prev.seats.map(() => []),
      currentBid: null,
      phase: 'gameover',
      reveal: null,
      roulette: null,
      winnerSeat: winner ? winner.seatIndex : null,
      statusText: winner ? `Oyun bitti! Kazanan: ${winner.name}` : 'Oyun bitti!',
    };
  }

  const nextRound = prev.round + 1;
  const resolvedStarter =
    starterSeat !== undefined && prev.seats[starterSeat]?.isAlive
      ? starterSeat
      : findNextAliveSeat(prev.seats, starterSeat ?? 0, true);

  const nextSeats: SeatPlayer[] = prev.seats.map((seat) => ({
    ...seat,
    mood: seat.isAlive ? (seat.seatIndex === resolvedStarter ? 'thinking' : 'idle') : 'eliminated',
    speech: undefined,
  }));

  const diceHands = nextSeats.map((seat) => (seat.isAlive ? rollDiceCup(DICE_PER_PLAYER) : []));
  const starterName = nextSeats[resolvedStarter]?.name ?? 'Oyuncu';

  return {
    round: nextRound,
    seats: nextSeats,
    diceHands,
    turnSeat: resolvedStarter,
    currentBid: null,
    phase: 'playing',
    reveal: null,
    roulette: null,
    winnerSeat: null,
    statusText: `Tur ${nextRound} başladı! ${starterName} ilk teklifi yapıyor.`,
  };
}

export function isValidDiceBid(
  currentBid: DiceBid | null,
  count: number,
  face: number,
  totalDice: number,
): boolean {
  if (!Number.isInteger(count) || !Number.isInteger(face)) {
    return false;
  }
  if (face < 2 || face > 6) {
    return false;
  }
  if (count < 1 || count > totalDice) {
    return false;
  }
  if (currentBid === null) {
    return true;
  }
  return count > currentBid.count || (count === currentBid.count && face > currentBid.face);
}

export function placeDiceBid(
  state: LiarsDiceState,
  seatIndex: number,
  count: number,
  face: number,
): LiarsDiceState {
  if (state.phase !== 'playing' || state.turnSeat !== seatIndex) {
    return state;
  }
  const bidder = state.seats[seatIndex];
  if (!bidder || !bidder.isAlive) {
    return state;
  }

  const totalDice = getTotalAliveDice(state);
  if (!isValidDiceBid(state.currentBid, count, face, totalDice)) {
    return state;
  }

  const nextBid: DiceBid = { seatIndex, count, face };
  const nextTurnSeat = findNextAliveSeat(state.seats, seatIndex, false);
  const nextPlayer = state.seats[nextTurnSeat];

  const nextSeats: SeatPlayer[] = state.seats.map((seat) => {
    if (!seat.isAlive) {
      return { ...seat, mood: 'eliminated', speech: undefined };
    }
    if (seat.seatIndex === seatIndex) {
      return {
        ...seat,
        mood: 'bluffing',
        speech: `${count} adet ${face}`,
      };
    }
    if (seat.seatIndex === nextTurnSeat) {
      return {
        ...seat,
        mood: 'thinking',
        speech: undefined,
      };
    }
    return {
      ...seat,
      mood: 'idle',
      speech: undefined,
    };
  });

  return {
    ...state,
    seats: nextSeats,
    turnSeat: nextTurnSeat,
    currentBid: nextBid,
    statusText: `${bidder.name}: "${count} adet ${face}" dedi. Sıra ${nextPlayer?.name ?? 'sonraki oyuncuda'}.`,
  };
}

export function callDiceLiar(state: LiarsDiceState): LiarsDiceState {
  if (state.phase !== 'playing' || state.currentBid === null) {
    return state;
  }

  const bid = state.currentBid;
  const accuserSeat = state.turnSeat;
  const accusedSeat = bid.seatIndex;
  const accuser = state.seats[accuserSeat];
  if (!accuser || !accuser.isAlive) {
    return state;
  }

  let matchingTotal = 0;
  for (let i = 0; i < state.seats.length; i++) {
    if (!state.seats[i]?.isAlive) continue;
    matchingTotal += countMatchingInHand(state.diceHands[i] ?? [], bid.face);
  }

  const wasLie = matchingTotal < bid.count;
  const loserSeat = wasLie ? accusedSeat : accuserSeat;

  const reveal: LiarsDiceReveal = {
    accuserSeat,
    accusedSeat,
    bid,
    matchingTotal,
    wasLie,
    loserSeat,
  };

  const nextSeats: SeatPlayer[] = state.seats.map((seat) => {
    if (!seat.isAlive) {
      return { ...seat, mood: 'eliminated', speech: undefined };
    }
    if (seat.seatIndex === loserSeat) {
      return {
        ...seat,
        mood: 'sweating',
        speech: seat.seatIndex === accuserSeat ? 'YALANCI!' : 'Eyvah...',
      };
    }
    if (seat.seatIndex === accuserSeat) {
      return {
        ...seat,
        mood: 'accusing',
        speech: 'YALANCI!',
      };
    }
    if (seat.seatIndex === accusedSeat) {
      return {
        ...seat,
        mood: 'survived',
        speech: 'Doğru söyledim!',
      };
    }
    return {
      ...seat,
      mood: 'idle',
      speech: undefined,
    };
  });

  const loserName = state.seats[loserSeat]?.name ?? 'Oyuncu';
  const verdict = wasLie
    ? `Blöf yakalandı! ${loserName} rulete gidiyor.`
    : `Teklif doğruymuş! ${loserName} rulete gidiyor.`;

  return {
    ...state,
    seats: nextSeats,
    phase: 'revealing',
    reveal,
    statusText: `${accuser.name} YALANCI dedi! Masada ${matchingTotal} adet ${bid.face} (★ dahil) çıktı. ${verdict}`,
  };
}

export function triggerDiceRoulette(state: LiarsDiceState): LiarsDiceState {
  if (state.phase !== 'revealing' || state.reveal === null) {
    return state;
  }

  const targetSeat = state.reveal.loserSeat;
  const target = state.seats[targetSeat];
  if (!target || !target.isAlive) {
    return state;
  }

  const chamberIndex = Math.min(6, target.shotsTaken + 1);
  const fatal = chamberIndex === target.fatalChamber || chamberIndex >= 6;

  const reason = state.reveal.wasLie
    ? `${target.name} blöfte yakalandı`
    : `${target.name} haksız itirazda bulundu`;

  const roulette: RouletteEvent = {
    id: nextRouletteId++,
    targetSeat,
    chamberIndex,
    fatal,
    reason,
  };

  const nextSeats: SeatPlayer[] = state.seats.map((seat) => {
    if (seat.seatIndex === targetSeat) {
      return {
        ...seat,
        isAlive: !fatal,
        shotsTaken: chamberIndex,
        mood: fatal ? 'eliminated' : 'survived',
        speech: fatal ? 'BANG!' : '*KLİK* Kurtuldum!',
      };
    }
    if (!seat.isAlive) {
      return { ...seat, mood: 'eliminated', speech: undefined };
    }
    return { ...seat, mood: 'idle', speech: undefined };
  });

  const outcomeText = fatal
    ? `${target.name} ${chamberIndex}. haznede elendi!`
    : `${target.name} ${chamberIndex}. hazneden sağ kurtuldu!`;

  return {
    ...state,
    seats: nextSeats,
    phase: 'roulette',
    roulette,
    statusText: `Rus Ruleti: ${outcomeText}`,
  };
}

export function finishDiceRoulette(state: LiarsDiceState): LiarsDiceState {
  if (state.phase !== 'roulette') {
    return state;
  }

  const aliveSeats = state.seats.filter((seat) => seat.isAlive);
  if (aliveSeats.length <= 1) {
    const winner = aliveSeats[0] ?? null;
    const nextSeats: SeatPlayer[] = state.seats.map((seat) => ({
      ...seat,
      mood: seat.isAlive ? 'survived' : 'eliminated',
      speech: seat.isAlive ? 'Kazandım!' : undefined,
    }));

    return {
      ...state,
      seats: nextSeats,
      phase: 'gameover',
      reveal: null,
      roulette: null,
      winnerSeat: winner ? winner.seatIndex : null,
      statusText: winner ? `Oyun bitti! Masanın galibi: ${winner.name}` : 'Oyun bitti!',
    };
  }

  const lastTarget = state.roulette?.targetSeat ?? state.turnSeat;
  const starterSeat = state.seats[lastTarget]?.isAlive
    ? lastTarget
    : findNextAliveSeat(state.seats, lastTarget, false);

  return dealNewDiceRound(state, starterSeat);
}

interface PersonalityProfile {
  callLiarThreshold: number;
  bluffBonus: number;
  jumpTendency: number;
  noise: number;
}

function getPersonalityProfile(character: CharacterId, shotsTaken: number): PersonalityProfile {
  const survivalCaution = shotsTaken >= 4 ? -0.05 : shotsTaken >= 2 ? -0.02 : 0;

  switch (character) {
    case 'fox':
      return {
        callLiarThreshold: Math.max(0.18, 0.28 + survivalCaution),
        bluffBonus: 0.14,
        jumpTendency: 0.03,
        noise: 0.06,
      };
    case 'boar':
      return {
        callLiarThreshold: Math.max(0.28, 0.42 + survivalCaution),
        bluffBonus: 0.03,
        jumpTendency: 0.12,
        noise: 0.07,
      };
    case 'wolf':
      return {
        callLiarThreshold: Math.max(0.24, 0.34 + survivalCaution),
        bluffBonus: 0.02,
        jumpTendency: 0.02,
        noise: 0.03,
      };
    case 'rabbit':
      return {
        callLiarThreshold: Math.max(0.2, 0.32 + survivalCaution),
        bluffBonus: 0.18,
        jumpTendency: 0.18,
        noise: 0.16,
      };
  }
}

export function chooseAiDiceAction(
  state: LiarsDiceState,
): { kind: 'bid-dice'; count: number; face: number } | { kind: 'call-liar' } {
  const seatIndex = state.turnSeat;
  const seat = state.seats[seatIndex];
  const ownHand = state.diceHands[seatIndex] ?? [];
  const totalDice = getTotalAliveDice(state);
  const unknownDice = Math.max(0, totalDice - ownHand.length);
  const profile = getPersonalityProfile(seat?.character ?? 'wolf', seat?.shotsTaken ?? 0);

  if (totalDice <= 0) {
    return { kind: 'call-liar' };
  }

  const currentBid = state.currentBid;

  if (currentBid === null) {
    let bestFace = randomInt(2, 6);
    let bestScore = -Infinity;

    for (let face = 2; face <= 6; face++) {
      const ownMatch = countMatchingInHand(ownHand, face);
      const bluffJitter =
        (ownMatch === 0 ? profile.bluffBonus : 0) + (Math.random() - 0.5) * profile.noise;
      const score = ownMatch + bluffJitter;
      if (score > bestScore) {
        bestScore = score;
        bestFace = face;
      }
    }

    const ownMatch = countMatchingInHand(ownHand, bestFace);
    const expected = ownMatch + unknownDice / 3;
    let openCount = Math.max(1, Math.round(expected * 0.72));
    if (seat?.character === 'boar' && Math.random() < 0.35) {
      openCount = Math.max(openCount, Math.round(expected * 0.9));
    } else if (seat?.character === 'rabbit' && Math.random() < 0.35) {
      openCount = Math.max(1, Math.round(expected) + (Math.random() < 0.5 ? 1 : 0));
    }
    openCount = Math.min(totalDice, Math.max(1, openCount));

    return { kind: 'bid-dice', count: openCount, face: bestFace };
  }

  const ownForCurrent = countMatchingInHand(ownHand, currentBid.face);
  const currentNeeded = currentBid.count - ownForCurrent;
  const currentProb = binomialTailProb(unknownDice, currentNeeded, 1 / 3);

  // If the current bid is mathematically impossible given AI's own dice, always challenge.
  if (currentProb <= 0) {
    return { kind: 'call-liar' };
  }

  const candidates: Array<{ count: number; face: number; prob: number; score: number }> = [];
  const maxStepCount = Math.min(totalDice, currentBid.count + 2);

  for (let count = currentBid.count; count <= maxStepCount; count++) {
    for (let face = 2; face <= 6; face++) {
      if (!isValidDiceBid(currentBid, count, face, totalDice)) continue;

      const ownMatch = countMatchingInHand(ownHand, face);
      const needed = count - ownMatch;
      const prob = binomialTailProb(unknownDice, needed, 1 / 3);
      const countStep = count - currentBid.count;

      // Prefer realistic bids and smaller count jumps unless character likes pressure.
      const stepPenalty = countStep * (0.14 - profile.jumpTendency * 0.45);
      const bluffBoost =
        ownMatch <= 1 && unknownDice >= 4 && Math.random() < profile.bluffBonus ? 0.08 : 0;
      const randomJitter = (Math.random() - 0.5) * profile.noise;
      const score = prob - stepPenalty + bluffBoost + randomJitter;

      candidates.push({ count, face, prob, score });
    }
  }

  if (candidates.length === 0) {
    return { kind: 'call-liar' };
  }

  candidates.sort((a, b) => b.score - a.score);
  const bestCandidate = candidates[0];

  // If the current bid is NOT guaranteed by AI's own hand, evaluate calling liar.
  if (currentProb < 1) {
    const liarThreshold = profile.callLiarThreshold + (Math.random() - 0.5) * profile.noise;
    const mustStretchTooFar = bestCandidate.prob < 0.16 && currentProb < 0.52;

    if (currentProb < liarThreshold || mustStretchTooFar) {
      return { kind: 'call-liar' };
    }
  }

  return {
    kind: 'bid-dice',
    count: bestCandidate.count,
    face: bestCandidate.face,
  };
}
