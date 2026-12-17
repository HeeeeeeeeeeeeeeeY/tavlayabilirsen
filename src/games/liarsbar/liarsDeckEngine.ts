import type {
  CharacterId,
  LastDeckPlay,
  LiarsCardRank,
  LiarsDeckCard,
  LiarsDeckState,
  LiarsTableRank,
  RevealResolution,
  RouletteEvent,
  SeatPlayer,
} from './types';

const TABLE_RANKS: readonly LiarsTableRank[] = ['K', 'Q', 'A'];

const DECK_COMPOSITION: ReadonlyArray<{ rank: LiarsCardRank; count: number }> = [
  { rank: 'K', count: 6 },
  { rank: 'Q', count: 6 },
  { rank: 'A', count: 6 },
  { rank: 'JOKER', count: 2 },
];

const CARDS_PER_HAND = 5;
const TOTAL_TRUTHFUL_CARDS_IN_DECK = 8; // 6 of tableRank + 2 JOKER
const TOTAL_DECK_SIZE = 20;

let rouletteSequence = 0;

function randomInt(maxExclusive: number): number {
  return Math.floor(Math.random() * maxExclusive);
}

function pickRandomTableRank(): LiarsTableRank {
  return TABLE_RANKS[randomInt(TABLE_RANKS.length)];
}

function shuffleCards(cards: LiarsDeckCard[]): LiarsDeckCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function createShuffledDeck(round: number): LiarsDeckCard[] {
  const cards: LiarsDeckCard[] = [];
  let seq = 0;
  for (const entry of DECK_COMPOSITION) {
    for (let i = 0; i < entry.count; i++) {
      cards.push({
        id: `r${round}-${entry.rank}-${seq++}`,
        rank: entry.rank,
      });
    }
  }
  return shuffleCards(cards);
}

function getAliveSeatIndices(seats: SeatPlayer[]): number[] {
  const alive: number[] = [];
  for (let i = 0; i < seats.length; i++) {
    if (seats[i].isAlive) {
      alive.push(i);
    }
  }
  return alive;
}

function getNextAliveSeat(seats: SeatPlayer[], fromSeat: number): number {
  if (seats.length === 0) return 0;
  for (let offset = 1; offset <= seats.length; offset++) {
    const idx = (fromSeat + offset + seats.length) % seats.length;
    if (seats[idx].isAlive) {
      return idx;
    }
  }
  return fromSeat;
}

function getNextAliveSeatWithCards(
  seats: SeatPlayer[],
  hands: LiarsDeckCard[][],
  fromSeat: number,
): number | null {
  if (seats.length === 0) return null;
  for (let offset = 1; offset < seats.length; offset++) {
    const idx = (fromSeat + offset + seats.length) % seats.length;
    if (seats[idx].isAlive && (hands[idx]?.length ?? 0) > 0) {
      return idx;
    }
  }
  return null;
}

function isTruthfulCard(card: LiarsDeckCard, tableRank: LiarsTableRank): boolean {
  return card.rank === tableRank || card.rank === 'JOKER';
}

function resolveStarterSeat(seats: SeatPlayer[], prevTurnSeat: number, round: number, starterSeat?: number): number {
  if (starterSeat !== undefined && seats[starterSeat]) {
    return seats[starterSeat].isAlive ? starterSeat : getNextAliveSeat(seats, starterSeat);
  }
  if (round <= 1) {
    const alive = getAliveSeatIndices(seats);
    return alive[0] ?? 0;
  }
  return getNextAliveSeat(seats, prevTurnSeat);
}

/**
 * Creates the initial Liar's Deck game state and deals round 1.
 */
export function createInitialDeckState(
  seatConfigs: Array<{ name: string; character: CharacterId; isHuman: boolean }>,
): LiarsDeckState {
  const seats: SeatPlayer[] = seatConfigs.map((cfg, seatIndex) => ({
    seatIndex,
    name: cfg.name,
    character: cfg.character,
    isHuman: cfg.isHuman,
    isAlive: true,
    shotsTaken: 0,
    fatalChamber: randomInt(6) + 1,
    mood: 'idle',
  }));

  const baseState: LiarsDeckState = {
    round: 0,
    tableRank: 'K',
    seats,
    hands: seats.map(() => []),
    turnSeat: 0,
    lastPlay: null,
    phase: 'playing',
    reveal: null,
    roulette: null,
    winnerSeat: null,
    statusText: '',
  };

  return dealNewDeckRound(baseState, 0);
}

/**
 * Deals a fresh round from the 20-card deck (6 K, 6 Q, 6 A, 2 JOKER) to alive seats,
 * preserving eliminated players and selecting a new tableRank.
 */
export function dealNewDeckRound(prev: LiarsDeckState, starterSeat?: number): LiarsDeckState {
  const nextRound = prev.round + 1;
  const aliveIndices = getAliveSeatIndices(prev.seats);

  const nextSeats: SeatPlayer[] = prev.seats.map((seat) => ({
    ...seat,
    mood: seat.isAlive ? 'idle' : 'eliminated',
    speech: undefined,
  }));

  if (aliveIndices.length <= 1) {
    const winnerSeat = aliveIndices[0] ?? prev.winnerSeat ?? null;
    const winnerName = winnerSeat !== null ? nextSeats[winnerSeat]?.name : undefined;
    return {
      ...prev,
      round: nextRound,
      seats: nextSeats,
      hands: nextSeats.map(() => []),
      lastPlay: null,
      reveal: null,
      roulette: null,
      phase: 'gameover',
      winnerSeat,
      statusText: winnerName ? `${winnerName} masayı kazandı!` : 'Oyun bitti!',
    };
  }

  const deck = createShuffledDeck(nextRound);
  const hands: LiarsDeckCard[][] = nextSeats.map(() => []);
  let cursor = 0;

  for (const seatIdx of aliveIndices) {
    const dealt: LiarsDeckCard[] = [];
    for (let c = 0; c < CARDS_PER_HAND && cursor < deck.length; c++) {
      dealt.push(deck[cursor++]);
    }
    hands[seatIdx] = dealt;
  }

  const tableRank = pickRandomTableRank();
  const turnSeat = resolveStarterSeat(nextSeats, prev.turnSeat, nextRound, starterSeat);
  const starterName = nextSeats[turnSeat]?.name ?? '';

  return {
    round: nextRound,
    tableRank,
    seats: nextSeats,
    hands,
    turnSeat,
    lastPlay: null,
    phase: 'playing',
    reveal: null,
    roulette: null,
    winnerSeat: null,
    statusText: `Tur ${nextRound} • Masa Kartı: ${tableRank} • Sıra ${starterName} oyuncusunda`,
  };
}

/**
 * Plays 1 to 3 cards face-down from `seatIndex`'s hand.
 * Advances to the next alive player with cards, or automatically triggers a liar call
 * if all hands are empty or the player emptied their hand leaving only one opponent with cards.
 */
export function playDeckCards(
  state: LiarsDeckState,
  seatIndex: number,
  cardIds: string[],
): LiarsDeckState {
  if (state.phase !== 'playing') return state;
  if (seatIndex !== state.turnSeat) return state;

  const actor = state.seats[seatIndex];
  if (!actor || !actor.isAlive) return state;

  const currentHand = state.hands[seatIndex] ?? [];
  const requestedSet = new Set(cardIds);
  const playedCards = currentHand.filter((card) => requestedSet.has(card.id));

  if (playedCards.length < 1 || playedCards.length > 3 || playedCards.length !== requestedSet.size) {
    return state;
  }

  const remainingHand = currentHand.filter((card) => !requestedSet.has(card.id));
  const nextHands = state.hands.map((hand, idx) => (idx === seatIndex ? remainingHand : hand));

  const lastPlay: LastDeckPlay = {
    seatIndex,
    claimedCount: playedCards.length,
    cards: playedCards,
  };

  const nextSeats: SeatPlayer[] = state.seats.map((seat, idx) => {
    if (!seat.isAlive) {
      return { ...seat, mood: 'eliminated', speech: undefined };
    }
    if (idx === seatIndex) {
      return {
        ...seat,
        mood: 'idle',
        speech: `${playedCards.length}x ${state.tableRank}`,
      };
    }
    return { ...seat, mood: 'idle', speech: undefined };
  });

  const aliveIndices = getAliveSeatIndices(nextSeats);
  const othersWithCards = aliveIndices.filter(
    (idx) => idx !== seatIndex && (nextHands[idx]?.length ?? 0) > 0,
  );

  // If no other player has cards left, OR the player emptied their hand and only 1 opponent has cards left,
  // the remaining opponent (or next alive seat) must automatically challenge the final play.
  const mustAutoChallenge =
    othersWithCards.length === 0 ||
    (remainingHand.length === 0 && othersWithCards.length <= 1);

  if (mustAutoChallenge) {
    const challengerSeat =
      othersWithCards.length === 1
        ? othersWithCards[0]
        : getNextAliveSeat(nextSeats, seatIndex);

    const intermediateState: LiarsDeckState = {
      ...state,
      seats: nextSeats,
      hands: nextHands,
      turnSeat: challengerSeat,
      lastPlay,
      statusText: `${actor.name} son kartlarını attı — ${nextSeats[challengerSeat]?.name ?? ''} kontrol ediyor!`,
    };

    return callDeckLiar(intermediateState);
  }

  const nextTurnSeat = getNextAliveSeatWithCards(nextSeats, nextHands, seatIndex);
  if (nextTurnSeat === null) {
    return state;
  }

  return {
    ...state,
    seats: nextSeats,
    hands: nextHands,
    turnSeat: nextTurnSeat,
    lastPlay,
    statusText: `${actor.name}, ${playedCards.length} adet ${state.tableRank} oynadı. Sıra ${nextSeats[nextTurnSeat].name} oyuncusunda.`,
  };
}

/**
 * Challenges the `lastPlay` on the table, revealing the played cards and resolving the loser.
 */
export function callDeckLiar(state: LiarsDeckState): LiarsDeckState {
  if (state.phase !== 'playing' || !state.lastPlay) {
    return state;
  }

  const accusedSeat = state.lastPlay.seatIndex;
  const accuserSeat =
    state.turnSeat === accusedSeat
      ? getNextAliveSeat(state.seats, accusedSeat)
      : state.turnSeat;

  const playedCards = state.lastPlay.cards;
  const wasLie = playedCards.some((card) => !isTruthfulCard(card, state.tableRank));
  const loserSeat = wasLie ? accusedSeat : accuserSeat;

  const reveal: RevealResolution = {
    accuserSeat,
    accusedSeat,
    playedCards,
    tableRank: state.tableRank,
    wasLie,
    loserSeat,
  };

  const accuserName = state.seats[accuserSeat]?.name ?? '';
  const accusedName = state.seats[accusedSeat]?.name ?? '';
  const loserName = state.seats[loserSeat]?.name ?? '';

  const nextSeats: SeatPlayer[] = state.seats.map((seat, idx) => {
    if (!seat.isAlive) {
      return { ...seat, mood: 'eliminated', speech: undefined };
    }
    if (idx === accuserSeat) {
      return {
        ...seat,
        mood: wasLie ? 'accusing' : 'sweating',
        speech: 'YALANCI!',
      };
    }
    if (idx === accusedSeat) {
      return {
        ...seat,
        mood: wasLie ? 'sweating' : 'idle',
        speech: wasLie ? 'Eyvah...' : 'Tertemiz!',
      };
    }
    return { ...seat, mood: 'idle', speech: undefined };
  });

  return {
    ...state,
    seats: nextSeats,
    phase: 'revealing',
    reveal,
    statusText: wasLie
      ? `${accuserName} haklı! ${accusedName} blöf yaptı — ${loserName} tetiği çekecek.`
      : `${accusedName} doğru söyledi! ${accuserName} yanıldı — ${loserName} tetiği çekecek.`,
  };
}

/**
 * Triggers Russian roulette for `reveal.loserSeat`, updating shotsTaken/isAlive and
 * transitioning to `'gameover'` (if 1 alive remains) or `'roulette'`.
 */
export function triggerDeckRoulette(state: LiarsDeckState): LiarsDeckState {
  if (!state.reveal) {
    return state;
  }

  const targetSeat = state.reveal.loserSeat;
  const target = state.seats[targetSeat];
  if (!target || !target.isAlive) {
    return state;
  }

  const nextChamber = target.shotsTaken + 1;
  const fatal = nextChamber >= target.fatalChamber;
  const chamberIndex = Math.min(6, Math.max(1, nextChamber));

  const nextSeats: SeatPlayer[] = state.seats.map((seat, idx) => {
    if (idx !== targetSeat) {
      return seat.isAlive
        ? { ...seat, mood: 'idle' }
        : { ...seat, mood: 'eliminated' };
    }

    if (fatal) {
      return {
        ...seat,
        isAlive: false,
        mood: 'eliminated',
        speech: '...',
      };
    }

    return {
      ...seat,
      shotsTaken: nextChamber,
      mood: 'survived',
      speech: 'Tık! Kurtuldum!',
    };
  });

  const reason = state.reveal.wasLie
    ? `${target.name} yalan yakalandı`
    : `${target.name} yanlış suçlama yaptı`;

  const roulette: RouletteEvent = {
    id: ++rouletteSequence,
    targetSeat,
    chamberIndex,
    fatal,
    reason,
  };

  const aliveIndices = getAliveSeatIndices(nextSeats);
  if (aliveIndices.length <= 1) {
    const winnerSeat = aliveIndices[0] ?? null;
    const winnerName = winnerSeat !== null ? nextSeats[winnerSeat]?.name : '';
    return {
      ...state,
      seats: nextSeats,
      phase: 'gameover',
      roulette,
      winnerSeat,
      statusText: `BANG! ${target.name} elendi! Kazanan: ${winnerName}!`,
    };
  }

  return {
    ...state,
    seats: nextSeats,
    phase: 'roulette',
    roulette,
    winnerSeat: null,
    statusText: fatal
      ? `BANG! ${target.name} elendi!`
      : `KLİK! ${target.name} hayatta kaldı (${nextChamber}/6).`,
  };
}

/**
 * Completes the roulette phase: keeps `'gameover'` if at most one survivor remains,
 * otherwise starts a new round with `dealNewDeckRound`.
 */
export function finishDeckRoulette(state: LiarsDeckState): LiarsDeckState {
  const aliveIndices = getAliveSeatIndices(state.seats);
  if (state.phase === 'gameover' || aliveIndices.length <= 1) {
    const winnerSeat = aliveIndices[0] ?? state.winnerSeat ?? null;
    const winnerName = winnerSeat !== null ? state.seats[winnerSeat]?.name : undefined;
    return {
      ...state,
      phase: 'gameover',
      winnerSeat,
      statusText: winnerName ? `${winnerName} hayatta kalan son kişi ve kazanan!` : state.statusText,
    };
  }

  const loserSeat = state.reveal?.loserSeat ?? state.roulette?.targetSeat ?? state.turnSeat;
  const nextStarter = state.seats[loserSeat]?.isAlive
    ? loserSeat
    : getNextAliveSeat(state.seats, loserSeat);

  return dealNewDeckRound(state, nextStarter);
}

/**
 * Hypergeometric probability that `claimedCount` unseen cards are all truthful
 * (`tableRank` or `'JOKER'`), given the AI's own hand.
 */
function estimateTruthProbability(
  hand: LiarsDeckCard[],
  tableRank: LiarsTableRank,
  claimedCount: number,
): number {
  const ownTruthful = hand.filter((c) => isTruthfulCard(c, tableRank)).length;
  const unseenTotal = Math.max(claimedCount, TOTAL_DECK_SIZE - hand.length);
  const maxRemainingTruthful = Math.max(0, TOTAL_TRUTHFUL_CARDS_IN_DECK - ownTruthful);

  if (claimedCount > maxRemainingTruthful) {
    return 0;
  }

  let prob = 1;
  for (let i = 0; i < claimedCount; i++) {
    prob *= (maxRemainingTruthful - i) / (unseenTotal - i);
  }
  return prob;
}

interface AiPersonalityWeights {
  baseCallThreshold: number;
  baseAggression: number;
  bluffProbability: number;
  maxMultiPlay: number;
  preferThreeCards: boolean;
}

const AI_PERSONALITIES: Record<CharacterId, AiPersonalityWeights> = {
  boar: {
    baseCallThreshold: 0.34,
    baseAggression: 0.32,
    bluffProbability: 0.22,
    maxMultiPlay: 3,
    preferThreeCards: false,
  },
  fox: {
    baseCallThreshold: 0.14,
    baseAggression: 0.12,
    bluffProbability: 0.56,
    maxMultiPlay: 2,
    preferThreeCards: false,
  },
  wolf: {
    baseCallThreshold: 0.20,
    baseAggression: 0.08,
    bluffProbability: 0.15,
    maxMultiPlay: 2,
    preferThreeCards: false,
  },
  rabbit: {
    baseCallThreshold: 0.24,
    baseAggression: 0.28,
    bluffProbability: 0.48,
    maxMultiPlay: 3,
    preferThreeCards: true,
  },
};

function shouldAiCallLiar(
  state: LiarsDeckState,
  character: CharacterId,
  hand: LiarsDeckCard[],
): boolean {
  if (!state.lastPlay) return false;
  if (hand.length === 0) return true;

  const { claimedCount, seatIndex: accusedSeat } = state.lastPlay;
  const pTruth = estimateTruthProbability(hand, state.tableRank, claimedCount);

  // Impossible claim based on AI's own hand
  if (pTruth === 0) {
    return true;
  }

  const weights = AI_PERSONALITIES[character];
  const accusedEmptyHand = (state.hands[accusedSeat]?.length ?? 0) === 0;
  const countBonus = claimedCount === 3 ? 0.22 : claimedCount === 2 ? 0.10 : 0;
  const emptyHandBonus = accusedEmptyHand ? 0.18 : 0;

  if (character === 'wolf') {
    // Wolf relies primarily on probability calculation
    const suspicion = 1 - pTruth;
    const adjustedThreshold = weights.baseCallThreshold + (accusedEmptyHand ? 0.1 : 0);
    if (pTruth < adjustedThreshold) {
      return Math.random() < Math.min(0.92, suspicion * 0.85 + countBonus);
    }
    return Math.random() < weights.baseAggression + emptyHandBonus * 0.5;
  }

  if (character === 'boar') {
    // Boar aggressively challenges suspicious or multi-card plays
    const callChance =
      (pTruth < weights.baseCallThreshold ? 0.62 : weights.baseAggression) +
      countBonus +
      emptyHandBonus;
    return Math.random() < Math.min(0.95, callChance);
  }

  if (character === 'fox') {
    // Fox stays cool and rarely challenges unless odds are heavily stacked
    const callChance =
      (pTruth < weights.baseCallThreshold ? 0.55 : weights.baseAggression) +
      countBonus * 0.6 +
      emptyHandBonus;
    return Math.random() < Math.min(0.88, callChance);
  }

  // Rabbit: erratic and unpredictable
  const callChance =
    (pTruth < weights.baseCallThreshold ? 0.45 : weights.baseAggression) +
    countBonus +
    emptyHandBonus * 0.8;
  return Math.random() < Math.min(0.9, callChance);
}

function selectAiCards(
  character: CharacterId,
  hand: LiarsDeckCard[],
  tableRank: LiarsTableRank,
): string[] {
  const weights = AI_PERSONALITIES[character];
  const regularMatches = hand.filter((c) => c.rank === tableRank);
  const jokers = hand.filter((c) => c.rank === 'JOKER');
  const truthfulPool = [...regularMatches, ...jokers];
  const liePool = hand.filter((c) => !isTruthfulCard(c, tableRank));

  // Rabbit can wildly throw 3 cards (truthful, mixed, or full bluff)
  if (weights.preferThreeCards && hand.length >= 3 && Math.random() < 0.65) {
    if (truthfulPool.length >= 3) {
      return truthfulPool.slice(0, 3).map((c) => c.id);
    }
    const shuffled = shuffleCards(hand);
    return shuffled.slice(0, 3).map((c) => c.id);
  }

  // Fox likes cool-headed bluffs even when holding truthful cards
  const wantsBluff =
    truthfulPool.length === 0 ||
    (liePool.length > 0 && Math.random() < weights.bluffProbability);

  if (wantsBluff && liePool.length > 0) {
    if (character === 'fox' && liePool.length >= 2 && Math.random() < 0.45) {
      return liePool.slice(0, 2).map((c) => c.id);
    }
    if (character === 'boar' && liePool.length >= 2 && Math.random() < 0.4) {
      return liePool.slice(0, 2).map((c) => c.id);
    }
    return [liePool[0].id];
  }

  if (truthfulPool.length > 0) {
    const desiredCount =
      character === 'boar'
        ? Math.min(weights.maxMultiPlay, truthfulPool.length, Math.random() < 0.55 ? 2 : 1)
        : Math.min(weights.maxMultiPlay, truthfulPool.length, Math.random() < 0.4 ? 2 : 1);
    return truthfulPool.slice(0, Math.max(1, desiredCount)).map((c) => c.id);
  }

  return [hand[0].id];
}

/**
 * Chooses an AI action (`'play-cards'` or `'call-liar'`) tailored to the active seat's character.
 */
export function chooseAiDeckAction(
  state: LiarsDeckState,
): { kind: 'play-cards'; cardIds: string[] } | { kind: 'call-liar' } {
  const seat = state.seats[state.turnSeat];
  const hand = state.hands[state.turnSeat] ?? [];
  const character: CharacterId = seat?.character ?? 'wolf';

  if (hand.length === 0) {
    return { kind: 'call-liar' };
  }

  if (shouldAiCallLiar(state, character, hand)) {
    return { kind: 'call-liar' };
  }

  const cardIds = selectAiCards(character, hand, state.tableRank);
  return { kind: 'play-cards', cardIds };
}
