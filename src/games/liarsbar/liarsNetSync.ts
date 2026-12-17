import type { MultiplayerController } from '../../types';
import type {
  CharacterId,
  CharacterMood,
  DiceBid,
  LastDeckPlay,
  LiarsBarSubMode,
  LiarsCardRank,
  LiarsDeckCard,
  LiarsDeckState,
  LiarsDiceReveal,
  LiarsDiceState,
  LiarsMoveAction,
  LiarsSyncState,
  LiarsTableRank,
  RevealResolution,
  RouletteEvent,
  SeatPlayer,
} from './types';

export const LIARS_BAR_GAME_ID = 'liarsbar' as const;

const CHARACTER_IDS: ReadonlySet<string> = new Set<CharacterId>(['fox', 'boar', 'wolf', 'rabbit']);
const CHARACTER_MOODS: ReadonlySet<string> = new Set<CharacterMood>([
  'idle',
  'thinking',
  'bluffing',
  'accusing',
  'sweating',
  'trigger',
  'survived',
  'eliminated',
]);
const SUB_MODES: ReadonlySet<string> = new Set<LiarsBarSubMode>(['deck', 'dice']);
const TABLE_RANKS: ReadonlySet<string> = new Set<LiarsTableRank>(['K', 'Q', 'A']);
const CARD_RANKS: ReadonlySet<string> = new Set<LiarsCardRank>(['K', 'Q', 'A', 'JOKER']);
const PHASES: ReadonlySet<string> = new Set<LiarsDeckState['phase']>([
  'playing',
  'revealing',
  'roulette',
  'gameover',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && CHARACTER_IDS.has(value);
}

function isCharacterMood(value: unknown): value is CharacterMood {
  return typeof value === 'string' && CHARACTER_MOODS.has(value);
}

function isSubMode(value: unknown): value is LiarsBarSubMode {
  return typeof value === 'string' && SUB_MODES.has(value);
}

function isTableRank(value: unknown): value is LiarsTableRank {
  return typeof value === 'string' && TABLE_RANKS.has(value);
}

function isCardRank(value: unknown): value is LiarsCardRank {
  return typeof value === 'string' && CARD_RANKS.has(value);
}

function isPhase(value: unknown): value is LiarsDeckState['phase'] {
  return typeof value === 'string' && PHASES.has(value);
}

function isDeckCard(value: unknown): value is LiarsDeckCard {
  return isRecord(value) && typeof value.id === 'string' && isCardRank(value.rank);
}

function isSeatPlayer(value: unknown): value is SeatPlayer {
  return (
    isRecord(value) &&
    isFiniteNumber(value.seatIndex) &&
    typeof value.name === 'string' &&
    isCharacterId(value.character) &&
    typeof value.isHuman === 'boolean' &&
    typeof value.isAlive === 'boolean' &&
    isFiniteNumber(value.shotsTaken) &&
    isFiniteNumber(value.fatalChamber) &&
    isCharacterMood(value.mood) &&
    (value.speech === undefined || typeof value.speech === 'string')
  );
}

function isRouletteEvent(value: unknown): value is RouletteEvent {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    isFiniteNumber(value.targetSeat) &&
    isFiniteNumber(value.chamberIndex) &&
    typeof value.fatal === 'boolean' &&
    typeof value.reason === 'string'
  );
}

function isLastDeckPlay(value: unknown): value is LastDeckPlay {
  return (
    isRecord(value) &&
    isFiniteNumber(value.seatIndex) &&
    isFiniteNumber(value.claimedCount) &&
    Array.isArray(value.cards) &&
    value.cards.every(isDeckCard)
  );
}

function isRevealResolution(value: unknown): value is RevealResolution {
  return (
    isRecord(value) &&
    isFiniteNumber(value.accuserSeat) &&
    isFiniteNumber(value.accusedSeat) &&
    Array.isArray(value.playedCards) &&
    value.playedCards.every(isDeckCard) &&
    isTableRank(value.tableRank) &&
    typeof value.wasLie === 'boolean' &&
    isFiniteNumber(value.loserSeat)
  );
}

function isDiceBid(value: unknown): value is DiceBid {
  return (
    isRecord(value) &&
    isFiniteNumber(value.seatIndex) &&
    isFiniteNumber(value.count) &&
    isFiniteNumber(value.face)
  );
}

function isLiarsDiceReveal(value: unknown): value is LiarsDiceReveal {
  return (
    isRecord(value) &&
    isFiniteNumber(value.accuserSeat) &&
    isFiniteNumber(value.accusedSeat) &&
    isDiceBid(value.bid) &&
    isFiniteNumber(value.matchingTotal) &&
    typeof value.wasLie === 'boolean' &&
    isFiniteNumber(value.loserSeat)
  );
}

function isLiarsDeckState(value: unknown): value is LiarsDeckState {
  return (
    isRecord(value) &&
    isFiniteNumber(value.round) &&
    isTableRank(value.tableRank) &&
    Array.isArray(value.seats) &&
    value.seats.every(isSeatPlayer) &&
    Array.isArray(value.hands) &&
    value.hands.every((hand) => Array.isArray(hand) && hand.every(isDeckCard)) &&
    isFiniteNumber(value.turnSeat) &&
    (value.lastPlay === null || isLastDeckPlay(value.lastPlay)) &&
    isPhase(value.phase) &&
    (value.reveal === null || isRevealResolution(value.reveal)) &&
    (value.roulette === null || isRouletteEvent(value.roulette)) &&
    (value.winnerSeat === null || isFiniteNumber(value.winnerSeat)) &&
    typeof value.statusText === 'string'
  );
}

function isLiarsDiceState(value: unknown): value is LiarsDiceState {
  return (
    isRecord(value) &&
    isFiniteNumber(value.round) &&
    Array.isArray(value.seats) &&
    value.seats.every(isSeatPlayer) &&
    Array.isArray(value.diceHands) &&
    value.diceHands.every((hand) => Array.isArray(hand) && hand.every(isFiniteNumber)) &&
    isFiniteNumber(value.turnSeat) &&
    (value.currentBid === null || isDiceBid(value.currentBid)) &&
    isPhase(value.phase) &&
    (value.reveal === null || isLiarsDiceReveal(value.reveal)) &&
    (value.roulette === null || isRouletteEvent(value.roulette)) &&
    (value.winnerSeat === null || isFiniteNumber(value.winnerSeat)) &&
    typeof value.statusText === 'string'
  );
}

function maskSeats(seats: SeatPlayer[]): SeatPlayer[] {
  return seats.map((seat) => ({
    ...seat,
    fatalChamber: -1,
  }));
}

function maskDeckStateForSeat(deck: LiarsDeckState, viewerSeat: number): LiarsDeckState {
  const maskedHands: LiarsDeckCard[][] = deck.hands.map((hand, seatIndex) => {
    if (seatIndex === viewerSeat) {
      return hand.map((card) => ({ ...card }));
    }
    return hand.map((_, cardIndex) => ({
      id: `hidden-${seatIndex}-${cardIndex}`,
      rank: 'K',
    }));
  });

  let maskedLastPlay: LastDeckPlay | null = null;
  if (deck.lastPlay !== null) {
    const revealCards = deck.phase === 'revealing' || deck.lastPlay.seatIndex === viewerSeat;
    const playSeat = deck.lastPlay.seatIndex;
    maskedLastPlay = {
      ...deck.lastPlay,
      cards: revealCards
        ? deck.lastPlay.cards.map((card) => ({ ...card }))
        : deck.lastPlay.cards.map((_, cardIndex) => ({
            id: `hidden-play-${playSeat}-${cardIndex}`,
            rank: 'K',
          })),
    };
  }

  return {
    ...deck,
    seats: maskSeats(deck.seats),
    hands: maskedHands,
    lastPlay: maskedLastPlay,
    reveal: deck.reveal
      ? {
          ...deck.reveal,
          playedCards: deck.reveal.playedCards.map((card) => ({ ...card })),
        }
      : null,
    roulette: deck.roulette ? { ...deck.roulette } : null,
  };
}

function maskDiceStateForSeat(dice: LiarsDiceState, viewerSeat: number): LiarsDiceState {
  const showAllDice = dice.phase === 'revealing';
  const maskedDiceHands = dice.diceHands.map((hand, seatIndex) => {
    if (showAllDice || seatIndex === viewerSeat) {
      return [...hand];
    }
    return hand.map(() => 0);
  });

  return {
    ...dice,
    seats: maskSeats(dice.seats),
    diceHands: maskedDiceHands,
    currentBid: dice.currentBid ? { ...dice.currentBid } : null,
    reveal: dice.reveal
      ? {
          ...dice.reveal,
          bid: { ...dice.reveal.bid },
        }
      : null,
    roulette: dice.roulette ? { ...dice.roulette } : null,
  };
}

/**
 * Masks secret game state before sending to a remote player seat to prevent inspecting hidden hands, dice, or fatal chambers.
 */
export function maskSyncStateForSeat(state: LiarsSyncState, viewerSeat: number): LiarsSyncState {
  return {
    subMode: state.subMode,
    deck: maskDeckStateForSeat(state.deck, viewerSeat),
    dice: maskDiceStateForSeat(state.dice, viewerSeat),
    ts: state.ts,
  };
}

/**
 * Sends a seat-masked Liar's Bar state snapshot over the multiplayer channel.
 */
export function sendLiarsState(
  mp: MultiplayerController,
  state: LiarsSyncState,
  targetViewerSeat = 2
): void {
  const masked = maskSyncStateForSeat(state, targetViewerSeat);
  mp.send({
    type: 'state',
    gameId: LIARS_BAR_GAME_ID,
    payload: masked,
  });
}

/**
 * Sends a Liar's Bar player action over the multiplayer channel.
 */
export function sendLiarsMove(mp: MultiplayerController, action: LiarsMoveAction): void {
  mp.send({
    type: 'move',
    gameId: LIARS_BAR_GAME_ID,
    payload: action,
  });
}

/**
 * Runtime type guard for incoming Liar's Bar state payloads.
 */
export function isLiarsSyncState(payload: unknown): payload is LiarsSyncState {
  return (
    isRecord(payload) &&
    isSubMode(payload.subMode) &&
    isLiarsDeckState(payload.deck) &&
    isLiarsDiceState(payload.dice) &&
    isFiniteNumber(payload.ts)
  );
}

/**
 * Runtime type guard for incoming Liar's Bar move action payloads.
 */
export function isLiarsMoveAction(payload: unknown): payload is LiarsMoveAction {
  if (!isRecord(payload) || typeof payload.kind !== 'string') {
    return false;
  }

  switch (payload.kind) {
    case 'play-cards':
      return (
        Array.isArray(payload.cardIds) &&
        payload.cardIds.every((cardId) => typeof cardId === 'string')
      );
    case 'call-liar':
      return true;
    case 'bid-dice':
      return isFiniteNumber(payload.count) && isFiniteNumber(payload.face);
    case 'emote':
      return (
        isFiniteNumber(payload.seatIndex) &&
        typeof payload.text === 'string' &&
        (payload.mood === undefined || isCharacterMood(payload.mood))
      );
    case 'select-character':
      return isFiniteNumber(payload.seatIndex) && isCharacterId(payload.character);
    case 'restart':
      return isSubMode(payload.subMode);
    default:
      return false;
  }
}
