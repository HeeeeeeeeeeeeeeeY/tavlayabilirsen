export type CharacterId = 'fox' | 'boar' | 'wolf' | 'rabbit';

export type CharacterMood =
  | 'idle'
  | 'thinking'
  | 'bluffing'
  | 'accusing'
  | 'sweating'
  | 'trigger'
  | 'survived'
  | 'eliminated';

export type LiarsBarSubMode = 'deck' | 'dice';
export type LiarsTableRank = 'K' | 'Q' | 'A';
export type LiarsCardRank = 'K' | 'Q' | 'A' | 'JOKER';

export interface LiarsDeckCard {
  id: string;
  rank: LiarsCardRank;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  title: string;
  accent: string;
  personality: string;
}

export const CHARACTER_PROFILES: Record<CharacterId, CharacterProfile> = {
  fox: {
    id: 'fox',
    name: 'Kurnaz Tilki',
    title: 'Scabby',
    accent: '#f97316',
    personality: 'Soğukkanlı blöf ustası',
  },
  boar: {
    id: 'boar',
    name: 'Yaban Domuzu',
    title: 'Bristle',
    accent: '#dc2626',
    personality: 'Agresif ve şüpheci',
  },
  wolf: {
    id: 'wolf',
    name: 'Kabadayı Kurt',
    title: 'Toar',
    accent: '#94a3b8',
    personality: 'Hesapçı mafya babası',
  },
  rabbit: {
    id: 'rabbit',
    name: 'Delifişek Tavşan',
    title: 'Cupcake',
    accent: '#ec4899',
    personality: 'Öngörülemez ve çılgın',
  },
};

export interface SeatPlayer {
  seatIndex: number;
  name: string;
  character: CharacterId;
  isHuman: boolean;
  isAlive: boolean;
  shotsTaken: number; // 0..5 survived clicks
  fatalChamber: number; // 1..6 hidden lethal chamber
  mood: CharacterMood;
  speech?: string;
}

export interface LastDeckPlay {
  seatIndex: number;
  claimedCount: number;
  cards: LiarsDeckCard[];
}

export interface RevealResolution {
  accuserSeat: number;
  accusedSeat: number;
  playedCards: LiarsDeckCard[];
  tableRank: LiarsTableRank;
  wasLie: boolean;
  loserSeat: number;
}

export interface RouletteEvent {
  id: number;
  targetSeat: number;
  chamberIndex: number; // 1..6
  fatal: boolean;
  reason: string;
}

export interface LiarsDeckState {
  round: number;
  tableRank: LiarsTableRank;
  seats: SeatPlayer[];
  hands: LiarsDeckCard[][];
  turnSeat: number;
  lastPlay: LastDeckPlay | null;
  phase: 'playing' | 'revealing' | 'roulette' | 'gameover';
  reveal: RevealResolution | null;
  roulette: RouletteEvent | null;
  winnerSeat: number | null;
  statusText: string;
}

export interface DiceBid {
  seatIndex: number;
  count: number;
  face: number; // 2..6 (1 is wild ★)
}

export interface LiarsDiceReveal {
  accuserSeat: number;
  accusedSeat: number;
  bid: DiceBid;
  matchingTotal: number;
  wasLie: boolean;
  loserSeat: number;
}

export interface LiarsDiceState {
  round: number;
  seats: SeatPlayer[];
  diceHands: number[][]; // Each alive seat has up to 5 dice (1..6)
  turnSeat: number;
  currentBid: DiceBid | null;
  phase: 'playing' | 'revealing' | 'roulette' | 'gameover';
  reveal: LiarsDiceReveal | null;
  roulette: RouletteEvent | null;
  winnerSeat: number | null;
  statusText: string;
}

export type LiarsMoveAction =
  | { kind: 'play-cards'; cardIds: string[] }
  | { kind: 'call-liar' }
  | { kind: 'bid-dice'; count: number; face: number }
  | { kind: 'emote'; seatIndex: number; text: string; mood?: CharacterMood }
  | { kind: 'select-character'; seatIndex: number; character: CharacterId }
  | { kind: 'restart'; subMode: LiarsBarSubMode };

export interface LiarsSyncState {
  subMode: LiarsBarSubMode;
  deck: LiarsDeckState;
  dice: LiarsDiceState;
  ts: number;
}
