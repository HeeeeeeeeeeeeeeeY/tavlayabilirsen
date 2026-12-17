import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Coins,
  Cpu,
  RotateCcw,
  Sparkles,
  User,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import { Card, createDeck, rankValue, shuffleDeck } from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface PokerGameProps {
  mp?: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi?: () => void;
}

type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
type AiStyle = 'tight' | 'aggressive' | 'balanced';

interface SeatPlayer {
  id: number;
  name: string;
  isHuman: boolean;
  style?: AiStyle;
  chips: number;
  holeCards: Card[];
  bet: number;
  totalBet: number;
  folded: boolean;
  allIn: boolean;
  actedThisStreet: boolean;
  lastAction: string;
}

export interface EvaluatedHand {
  category: number; // 0..9
  nameTr: string;
  detailTr: string;
  tiebreakers: number[];
  bestCardIds: string[];
}

interface ShowdownWinnerInfo {
  playerId: number;
  playerName: string;
  amount: number;
  handName: string;
  detail: string;
}

interface PokerSnapshot {
  players: SeatPlayer[];
  dealerIdx: number;
  sbIdx: number;
  bbIdx: number;
  street: Street;
  community: Card[];
  pot: number;
  currentBet: number;
  minRaise: number;
  turnIdx: number | null;
  allInRunout: boolean;
  winners: ShowdownWinnerInfo[];
  statusMsg: string;
  handNumber: number;
}

type PokerMoveAction = 'fold' | 'call' | 'raise' | 'nextHand';

interface PokerMovePayload {
  action: PokerMoveAction;
  amount?: number;
}

const POKER_GAME_ID = 'poker';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPokerSnapshot(value: unknown): value is PokerSnapshot {
  if (!isRecord(value)) return false;
  return (
    Array.isArray(value.players) &&
    value.players.length === 4 &&
    typeof value.dealerIdx === 'number' &&
    typeof value.sbIdx === 'number' &&
    typeof value.bbIdx === 'number' &&
    typeof value.street === 'string' &&
    Array.isArray(value.community) &&
    typeof value.pot === 'number' &&
    typeof value.currentBet === 'number' &&
    typeof value.minRaise === 'number' &&
    (value.turnIdx === null || typeof value.turnIdx === 'number') &&
    typeof value.allInRunout === 'boolean' &&
    Array.isArray(value.winners) &&
    typeof value.statusMsg === 'string' &&
    typeof value.handNumber === 'number'
  );
}

function isPokerMovePayload(value: unknown): value is PokerMovePayload {
  if (!isRecord(value)) return false;
  const action = value.action;
  if (
    action !== 'fold' &&
    action !== 'call' &&
    action !== 'raise' &&
    action !== 'nextHand'
  ) {
    return false;
  }
  if (value.amount !== undefined && typeof value.amount !== 'number') {
    return false;
  }
  return true;
}

const STARTING_CHIPS = 1000;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;

const RANK_NAME_TR: Record<number, string> = {
  14: 'As',
  13: 'Papaz',
  12: 'Kız',
  11: 'Vale',
  10: '10',
  9: '9',
  8: '8',
  7: '7',
  6: '6',
  5: '5',
  4: '4',
  3: '3',
  2: '2',
};

function rName(val: number): string {
  return RANK_NAME_TR[val] ?? String(val);
}

function compareArrays(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

function evaluateFiveCards(cards: Card[]): EvaluatedHand {
  const vals = cards.map((c) => rankValue(c.rank, true)).sort((a, b) => b - a);
  const ids = cards.map((c) => c.id);

  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  // Straight check (unique sorted values)
  const uniqueDesc = Array.from(new Set(vals));
  let straightHigh = 0;
  if (uniqueDesc.length === 5) {
    if (uniqueDesc[0] - uniqueDesc[4] === 4) {
      straightHigh = uniqueDesc[0];
    } else if (
      uniqueDesc[0] === 14 &&
      uniqueDesc[1] === 5 &&
      uniqueDesc[2] === 4 &&
      uniqueDesc[3] === 3 &&
      uniqueDesc[4] === 2
    ) {
      straightHigh = 5; // Wheel A-2-3-4-5
    }
  }

  // Frequency map
  const counts = new Map<number, number>();
  for (const v of vals) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && straightHigh === 14) {
    return {
      category: 9,
      nameTr: 'Floş Royal',
      detailTr: 'As Yüksek Sıralı Floş',
      tiebreakers: [9, 14],
      bestCardIds: ids,
    };
  }

  if (isFlush && straightHigh > 0) {
    return {
      category: 8,
      nameTr: 'Sıralı Floş',
      detailTr: `${rName(straightHigh)} Yüksek Sıralı Floş`,
      tiebreakers: [8, straightHigh],
      bestCardIds: ids,
    };
  }

  if (groups[0][1] === 4) {
    const quad = groups[0][0];
    const kicker = groups[1][0];
    return {
      category: 7,
      nameTr: 'Kare',
      detailTr: `${rName(quad)} Dörtlüsü`,
      tiebreakers: [7, quad, kicker],
      bestCardIds: ids,
    };
  }

  if (groups[0][1] === 3 && groups[1]?.[1] === 2) {
    const trips = groups[0][0];
    const pair = groups[1][0];
    return {
      category: 6,
      nameTr: 'Ful',
      detailTr: `${rName(trips)} - ${rName(pair)} Ful`,
      tiebreakers: [6, trips, pair],
      bestCardIds: ids,
    };
  }

  if (isFlush) {
    return {
      category: 5,
      nameTr: 'Renk (Floş)',
      detailTr: `${rName(vals[0])} Yüksek Floş`,
      tiebreakers: [5, ...vals],
      bestCardIds: ids,
    };
  }

  if (straightHigh > 0) {
    return {
      category: 4,
      nameTr: 'Kent (Sıralı)',
      detailTr: `${rName(straightHigh)} Yüksek Kent`,
      tiebreakers: [4, straightHigh],
      bestCardIds: ids,
    };
  }

  if (groups[0][1] === 3) {
    const trips = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 3,
      nameTr: 'Üçlü',
      detailTr: `${rName(trips)} Üçlüsü`,
      tiebreakers: [3, trips, ...kickers],
      bestCardIds: ids,
    };
  }

  if (groups[0][1] === 2 && groups[1]?.[1] === 2) {
    const highPair = groups[0][0];
    const lowPair = groups[1][0];
    const kicker = groups[2][0];
    return {
      category: 2,
      nameTr: 'Döper',
      detailTr: `${rName(highPair)} ve ${rName(lowPair)} Döper`,
      tiebreakers: [2, highPair, lowPair, kicker],
      bestCardIds: ids,
    };
  }

  if (groups[0][1] === 2) {
    const pair = groups[0][0];
    const kickers = groups.slice(1).map((g) => g[0]);
    return {
      category: 1,
      nameTr: 'Per',
      detailTr: `${rName(pair)} İkilisi`,
      tiebreakers: [1, pair, ...kickers],
      bestCardIds: ids,
    };
  }

  return {
    category: 0,
    nameTr: 'Yüksek Kart',
    detailTr: `${rName(vals[0])} Yüksek Kart`,
    tiebreakers: [0, ...vals],
    bestCardIds: ids,
  };
}

export function evaluateBestHand(cards: Card[]): EvaluatedHand | null {
  if (cards.length < 5) return null;
  let best: EvaluatedHand | null = null;
  const n = cards.length;

  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const ev = evaluateFiveCards([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e],
            ]);
            if (!best || compareArrays(ev.tiebreakers, best.tiebreakers) > 0) {
              best = ev;
            }
          }
        }
      }
    }
  }
  return best;
}

function preflopStrength(hole: Card[]): number {
  if (hole.length < 2) return 0.3;
  const v1 = rankValue(hole[0].rank, true);
  const v2 = rankValue(hole[1].rank, true);
  const high = Math.max(v1, v2);
  const low = Math.min(v1, v2);
  const paired = v1 === v2;
  const suited = hole[0].suit === hole[1].suit;
  const gap = high - low;

  if (paired) {
    return Math.min(1, 0.56 + (high / 14) * 0.42);
  }
  let score = (high + low * 0.6) / 23;
  if (suited) score += 0.08;
  if (gap <= 2) score += 0.06;
  if (high >= 13 && low >= 10) score += 0.12;
  return Math.max(0.15, Math.min(0.92, score));
}

function postflopStrength(hole: Card[], board: Card[]): number {
  const all = [...hole, ...board];
  const ev = evaluateBestHand(all);
  if (!ev) return preflopStrength(hole);

  const catBase = [0.22, 0.46, 0.64, 0.74, 0.81, 0.86, 0.92, 0.96, 0.98, 1.0][
    ev.category
  ];

  // Add draw bonus on flop/turn
  let drawBonus = 0;
  if (board.length < 5) {
    const suitCounts = new Map<string, number>();
    for (const c of all) {
      suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
    }
    if (Array.from(suitCounts.values()).some((cnt) => cnt === 4)) {
      drawBonus += 0.12;
    }
  }
  return Math.min(1, catBase + drawBonus);
}

function getSeatName(
  seatId: number,
  isOnline: boolean,
  mp?: MultiplayerController
): string {
  if (!isOnline || !mp) {
    if (seatId === 0) return 'Sen';
    if (seatId === 1) return 'Ayşe';
    if (seatId === 2) return 'Mehmet';
    return 'Zeynep';
  }
  if (seatId === 0) {
    return mp.isHost ? mp.myName || 'Sen' : mp.peerName || 'Ev Sahibi';
  }
  if (seatId === 1) {
    return 'Bot Ayşe';
  }
  if (seatId === 2) {
    return mp.isHost ? mp.peerName || 'Misafir' : mp.myName || 'Sen';
  }
  return 'Bot Zeynep';
}

function createInitialSeats(
  isOnline = false,
  mp?: MultiplayerController
): SeatPlayer[] {
  if (isOnline && mp) {
    return [
      {
        id: 0,
        name: getSeatName(0, true, mp),
        isHuman: true,
        chips: STARTING_CHIPS,
        holeCards: [],
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        actedThisStreet: false,
        lastAction: '',
      },
      {
        id: 1,
        name: getSeatName(1, true, mp),
        isHuman: false,
        style: 'tight',
        chips: STARTING_CHIPS,
        holeCards: [],
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        actedThisStreet: false,
        lastAction: '',
      },
      {
        id: 2,
        name: getSeatName(2, true, mp),
        isHuman: true,
        chips: STARTING_CHIPS,
        holeCards: [],
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        actedThisStreet: false,
        lastAction: '',
      },
      {
        id: 3,
        name: getSeatName(3, true, mp),
        isHuman: false,
        style: 'balanced',
        chips: STARTING_CHIPS,
        holeCards: [],
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        actedThisStreet: false,
        lastAction: '',
      },
    ];
  }

  return [
    {
      id: 0,
      name: 'Sen',
      isHuman: true,
      chips: STARTING_CHIPS,
      holeCards: [],
      bet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      actedThisStreet: false,
      lastAction: '',
    },
    {
      id: 1,
      name: 'Ayşe',
      isHuman: false,
      style: 'tight',
      chips: STARTING_CHIPS,
      holeCards: [],
      bet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      actedThisStreet: false,
      lastAction: '',
    },
    {
      id: 2,
      name: 'Mehmet',
      isHuman: false,
      style: 'aggressive',
      chips: STARTING_CHIPS,
      holeCards: [],
      bet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      actedThisStreet: false,
      lastAction: '',
    },
    {
      id: 3,
      name: 'Zeynep',
      isHuman: false,
      style: 'balanced',
      chips: STARTING_CHIPS,
      holeCards: [],
      bet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      actedThisStreet: false,
      lastAction: '',
    },
  ];
}

function createWaitingSnapshot(
  isOnline: boolean,
  mp?: MultiplayerController
): PokerSnapshot {
  return {
    players: createInitialSeats(isOnline, mp),
    dealerIdx: 0,
    sbIdx: 1,
    bbIdx: 2,
    street: 'preflop',
    community: [],
    pot: 0,
    currentBet: 0,
    minRaise: BIG_BLIND,
    turnIdx: null,
    allInRunout: false,
    winners: [],
    statusMsg: 'Ev sahibinden masa durumu bekleniyor...',
    handNumber: 0,
  };
}

function nextSeatedWithChips(seats: SeatPlayer[], fromIdx: number): number {
  const n = seats.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    if (seats[idx].chips > 0) return idx;
  }
  return fromIdx;
}

function nextTurnSeat(seats: SeatPlayer[], fromIdx: number): number | null {
  const n = seats.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    const p = seats[idx];
    if (!p.folded && !p.allIn) {
      return idx;
    }
  }
  return null;
}

export const PokerGame: React.FC<PokerGameProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const isOnline = mp?.status === 'connected';
  const isHost = !isOnline || Boolean(mp?.isHost);
  const isAuthority = !isOnline || isHost;
  const mySeat = isOnline && !isHost ? 2 : 0;

  const deckRef = useRef<Card[]>([]);
  const [table, setTable] = useState<PokerSnapshot>(() =>
    createWaitingSnapshot(false)
  );
  const tableRef = useRef<PokerSnapshot>(table);
  const [raiseSlider, setRaiseSlider] = useState<number>(BIG_BLIND * 2);
  const [pendingGuestMove, setPendingGuestMove] = useState<boolean>(false);

  const commitTable = useCallback(
    (next: PokerSnapshot) => {
      tableRef.current = next;
      setTable(next);
      if (mp?.status === 'connected' && mp.isHost) {
        mp.send({ type: 'state', gameId: POKER_GAME_ID, payload: next });
      }
    },
    [mp]
  );

  const buildHandSnapshot = useCallback(
    (
      basePlayers: SeatPlayer[],
      nextDealerCandidate: number,
      handNo: number,
      onlineMode: boolean
    ): PokerSnapshot | null => {
      const aliveCount = basePlayers.filter((p) => p.chips > 0).length;
      if (aliveCount < 2 || (!onlineMode && basePlayers[0].chips <= 0)) {
        return null;
      }

      const dIdx =
        basePlayers[nextDealerCandidate].chips > 0
          ? nextDealerCandidate
          : nextSeatedWithChips(basePlayers, nextDealerCandidate);

      const sIdx =
        aliveCount === 2 ? dIdx : nextSeatedWithChips(basePlayers, dIdx);
      const bIdx = nextSeatedWithChips(basePlayers, sIdx);

      const shuffled = shuffleDeck(createDeck(true));
      let cursor = 0;

      const freshSeats: SeatPlayer[] = basePlayers.map((p) => {
        if (p.chips <= 0) {
          return {
            ...p,
            holeCards: [],
            bet: 0,
            totalBet: 0,
            folded: true,
            allIn: false,
            actedThisStreet: true,
            lastAction: 'Elendi',
          };
        }
        const c1 = { ...shuffled[cursor++], faceUp: p.isHuman };
        const c2 = { ...shuffled[cursor++], faceUp: p.isHuman };
        return {
          ...p,
          holeCards: [c1, c2],
          bet: 0,
          totalBet: 0,
          folded: false,
          allIn: false,
          actedThisStreet: false,
          lastAction: '',
        };
      });

      deckRef.current = shuffled.slice(cursor);

      // Post blinds
      const sbPaid = Math.min(SMALL_BLIND, freshSeats[sIdx].chips);
      freshSeats[sIdx].chips -= sbPaid;
      freshSeats[sIdx].bet = sbPaid;
      freshSeats[sIdx].totalBet = sbPaid;
      freshSeats[sIdx].allIn = freshSeats[sIdx].chips === 0;
      freshSeats[sIdx].lastAction = `SB ${sbPaid}`;

      const bbPaid = Math.min(BIG_BLIND, freshSeats[bIdx].chips);
      freshSeats[bIdx].chips -= bbPaid;
      freshSeats[bIdx].bet = bbPaid;
      freshSeats[bIdx].totalBet = bbPaid;
      freshSeats[bIdx].allIn = freshSeats[bIdx].chips === 0;
      freshSeats[bIdx].lastAction = `BB ${bbPaid}`;

      const initialPot = sbPaid + bbPaid;
      const initialBet = Math.max(sbPaid, bbPaid);
      const firstActor = nextTurnSeat(freshSeats, bIdx);

      return {
        players: freshSeats,
        dealerIdx: dIdx,
        sbIdx: sIdx,
        bbIdx: bIdx,
        street: 'preflop',
        community: [],
        pot: initialPot,
        currentBet: initialBet,
        minRaise: BIG_BLIND,
        turnIdx: firstActor,
        allInRunout: firstActor === null,
        winners: [],
        statusMsg: `El #${handNo} • Kör bahisler (${SMALL_BLIND}/${BIG_BLIND}) masada.`,
        handNumber: handNo,
      };
    },
    []
  );

  const buildShowdownSnapshot = useCallback(
    (
      prev: PokerSnapshot,
      finalPlayers: SeatPlayer[],
      finalBoard: Card[],
      finalPot: number,
      currentDealer: number
    ): PokerSnapshot => {
      const contenders = finalPlayers.filter((p) => !p.folded);

      // Everyone else folded -> single winner takes whole pot
      if (contenders.length === 1) {
        const winner = contenders[0];
        const nextSeats = finalPlayers.map((p) =>
          p.id === winner.id ? { ...p, chips: p.chips + finalPot } : p
        );
        return {
          ...prev,
          players: nextSeats,
          community: finalBoard,
          pot: finalPot,
          street: 'showdown',
          turnIdx: null,
          allInRunout: false,
          winners: [
            {
              playerId: winner.id,
              playerName: winner.name,
              amount: finalPot,
              handName: 'Rakipler Pas Geçti',
              detail: 'Diğer oyuncular oyundan çekildi',
            },
          ],
          statusMsg: `${winner.name} rakipler pas geçtiği için ${finalPot}₺ potu kazandı!`,
        };
      }

      // Reveal all contenders' cards and compute side pots
      const revealedPlayers = finalPlayers.map((p) =>
        p.folded
          ? p
          : {
              ...p,
              holeCards: p.holeCards.map((c) => ({ ...c, faceUp: true })),
            }
      );

      const evalMap = new Map<number, EvaluatedHand>();
      for (const p of contenders) {
        const ev = evaluateBestHand([...p.holeCards, ...finalBoard]);
        if (ev) evalMap.set(p.id, ev);
      }

      const levels = Array.from(
        new Set(revealedPlayers.map((p) => p.totalBet).filter((x) => x > 0))
      ).sort((a, b) => a - b);

      const payouts = new Map<number, number>();
      let prevLevel = 0;

      for (const level of levels) {
        const slice = level - prevLevel;
        if (slice <= 0) continue;
        let potSlice = 0;
        for (const p of revealedPlayers) {
          if (p.totalBet > prevLevel) {
            potSlice += Math.min(slice, p.totalBet - prevLevel);
          }
        }
        const eligible = contenders.filter((p) => p.totalBet >= level);
        if (eligible.length > 0 && potSlice > 0) {
          let bestEval: EvaluatedHand | null = null;
          let layerWinners: SeatPlayer[] = [];
          for (const p of eligible) {
            const ev = evalMap.get(p.id);
            if (!ev) continue;
            if (!bestEval) {
              bestEval = ev;
              layerWinners = [p];
            } else {
              const cmp = compareArrays(ev.tiebreakers, bestEval.tiebreakers);
              if (cmp > 0) {
                bestEval = ev;
                layerWinners = [p];
              } else if (cmp === 0) {
                layerWinners.push(p);
              }
            }
          }

          if (layerWinners.length > 0) {
            const share = Math.floor(potSlice / layerWinners.length);
            let remainder = potSlice - share * layerWinners.length;
            // Order winners starting left of dealer for odd chip
            const orderedWinners = [...layerWinners].sort((a, b) => {
              const da = (a.id - currentDealer - 1 + 4) % 4;
              const db = (b.id - currentDealer - 1 + 4) % 4;
              return da - db;
            });
            for (const w of orderedWinners) {
              const bonus = remainder > 0 ? 1 : 0;
              if (remainder > 0) remainder -= 1;
              payouts.set(w.id, (payouts.get(w.id) ?? 0) + share + bonus);
            }
          }
        }
        prevLevel = level;
      }

      const updatedSeats = revealedPlayers.map((p) => ({
        ...p,
        chips: p.chips + (payouts.get(p.id) ?? 0),
      }));

      const winnerList: ShowdownWinnerInfo[] = [];
      for (const [pid, amount] of payouts.entries()) {
        if (amount <= 0) continue;
        const player = updatedSeats.find((p) => p.id === pid);
        const ev = evalMap.get(pid);
        if (player && ev) {
          winnerList.push({
            playerId: pid,
            playerName: player.name,
            amount,
            handName: ev.nameTr,
            detail: ev.detailTr,
          });
        }
      }

      let nextMsg = prev.statusMsg;
      if (winnerList.length === 1) {
        const w = winnerList[0];
        nextMsg = `${w.playerName} (${w.handName} — ${w.detail}) ile ${w.amount}₺ kazandı!`;
      } else if (winnerList.length > 1) {
        nextMsg = `Pot bölüşüldü: ${winnerList
          .map((w) => `${w.playerName} (${w.handName}, +${w.amount}₺)`)
          .join(' • ')}`;
      }

      return {
        ...prev,
        players: updatedSeats,
        community: finalBoard,
        pot: finalPot,
        street: 'showdown',
        turnIdx: null,
        allInRunout: false,
        winners: winnerList,
        statusMsg: nextMsg,
      };
    },
    []
  );

  const buildAdvanceStreetSnapshot = useCallback(
    (
      prev: PokerSnapshot,
      currentSeats: SeatPlayer[],
      currentStreet: Street,
      currentBoard: Card[],
      currentPot: number
    ): PokerSnapshot => {
      const resetSeats = currentSeats.map((p) => ({
        ...p,
        bet: 0,
        actedThisStreet: p.folded || p.allIn,
        lastAction: p.folded ? 'Pas' : p.allIn ? 'All-In' : '',
      }));

      let nextStreet: Street = 'flop';
      let addCount = 3;
      if (currentStreet === 'preflop') {
        nextStreet = 'flop';
        addCount = 3;
      } else if (currentStreet === 'flop') {
        nextStreet = 'turn';
        addCount = 1;
      } else if (currentStreet === 'turn') {
        nextStreet = 'river';
        addCount = 1;
      } else {
        return buildShowdownSnapshot(
          prev,
          resetSeats,
          currentBoard,
          currentPot,
          prev.dealerIdx
        );
      }

      const drawn = deckRef.current
        .slice(0, addCount)
        .map((c) => ({ ...c, faceUp: true }));
      deckRef.current = deckRef.current.slice(addCount);
      const nextBoard = [...currentBoard, ...drawn];

      const activeNonAllIn = resetSeats.filter((p) => !p.folded && !p.allIn);
      const nextActor =
        activeNonAllIn.length >= 2
          ? nextTurnSeat(resetSeats, prev.dealerIdx)
          : null;

      const streetLabel =
        nextStreet === 'flop' ? 'Flop' : nextStreet === 'turn' ? 'Turn' : 'River';

      return {
        ...prev,
        players: resetSeats,
        community: nextBoard,
        pot: currentPot,
        street: nextStreet,
        currentBet: 0,
        minRaise: BIG_BLIND,
        statusMsg: `${streetLabel} açıldı.`,
        turnIdx: nextActor,
        allInRunout: nextActor === null,
      };
    },
    [buildShowdownSnapshot]
  );

  const applyPlayerAction = useCallback(
    (
      actorIdx: number,
      action: 'fold' | 'call' | 'raise',
      raiseToAmount?: number
    ) => {
      const current = tableRef.current;
      const actor = current.players[actorIdx];
      if (!actor || actor.folded || actor.allIn || current.street === 'showdown') {
        return;
      }

      let nextCurrentBet = current.currentBet;
      let nextMinRaise = current.minRaise;
      let potDelta = 0;

      const updatedSeats = current.players.map((p) => ({ ...p }));
      const target = updatedSeats[actorIdx];

      if (action === 'fold') {
        target.folded = true;
        target.actedThisStreet = true;
        target.lastAction = 'Pas';
      } else if (action === 'call') {
        const needed = Math.max(0, current.currentBet - target.bet);
        const paid = Math.min(needed, target.chips);
        target.chips -= paid;
        target.bet += paid;
        target.totalBet += paid;
        potDelta = paid;
        target.actedThisStreet = true;
        if (target.chips === 0) {
          target.allIn = true;
          target.lastAction = `All-In ${target.bet}`;
        } else {
          target.lastAction = paid === 0 ? 'Gör' : `Öde ${paid}`;
        }
      } else {
        const desiredBet = Math.min(
          target.bet + target.chips,
          Math.max(
            current.currentBet + current.minRaise,
            raiseToAmount ?? current.currentBet + current.minRaise
          )
        );
        const paid = Math.max(0, desiredBet - target.bet);
        target.chips -= paid;
        target.bet += paid;
        target.totalBet += paid;
        potDelta = paid;
        target.actedThisStreet = true;

        if (target.bet > nextCurrentBet) {
          const raiseDiff = target.bet - nextCurrentBet;
          if (raiseDiff >= nextMinRaise) {
            nextMinRaise = raiseDiff;
          }
          nextCurrentBet = target.bet;
          // Other non-folded, non-all-in players must act again
          for (let i = 0; i < updatedSeats.length; i++) {
            if (i !== actorIdx && !updatedSeats[i].folded && !updatedSeats[i].allIn) {
              updatedSeats[i].actedThisStreet = false;
            }
          }
        }

        if (target.chips === 0) {
          target.allIn = true;
          target.lastAction = `All-In ${target.bet}`;
        } else {
          target.lastAction =
            current.currentBet === 0 ? `Bahis ${target.bet}` : `Artır ${target.bet}`;
        }
      }

      const nextPot = current.pot + potDelta;
      const baseNext: PokerSnapshot = {
        ...current,
        players: updatedSeats,
        pot: nextPot,
        currentBet: nextCurrentBet,
        minRaise: nextMinRaise,
      };

      const remaining = updatedSeats.filter((p) => !p.folded);
      if (remaining.length === 1) {
        commitTable(
          buildShowdownSnapshot(
            baseNext,
            updatedSeats,
            current.community,
            nextPot,
            current.dealerIdx
          )
        );
        return;
      }

      // Check if betting round is complete
      const roundDone = updatedSeats.every(
        (p) =>
          p.folded ||
          p.allIn ||
          (p.actedThisStreet && p.bet === nextCurrentBet)
      );

      if (roundDone) {
        if (current.street === 'river') {
          commitTable(
            buildShowdownSnapshot(
              baseNext,
              updatedSeats,
              current.community,
              nextPot,
              current.dealerIdx
            )
          );
        } else {
          commitTable(
            buildAdvanceStreetSnapshot(
              baseNext,
              updatedSeats,
              current.street,
              current.community,
              nextPot
            )
          );
        }
        return;
      }

      const nextActor = nextTurnSeat(updatedSeats, actorIdx);
      commitTable({
        ...baseNext,
        turnIdx: nextActor,
      });
    },
    [buildAdvanceStreetSnapshot, buildShowdownSnapshot, commitTable]
  );

  // Initialize table when mounting or when online connection / role changes
  useEffect(() => {
    setPendingGuestMove(false);
    if (isAuthority) {
      const fresh = createInitialSeats(isOnline, mp);
      const firstHand = buildHandSnapshot(fresh, 0, 1, isOnline);
      if (firstHand) {
        commitTable(firstHand);
      }
    } else {
      const waiting = createWaitingSnapshot(true, mp);
      tableRef.current = waiting;
      setTable(waiting);
      mp?.send({
        type: 'meta',
        gameId: POKER_GAME_ID,
        payload: { requestSync: true },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, isHost]);

  // Multiplayer message subscription
  useEffect(() => {
    if (!mp || !isOnline) return;
    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== POKER_GAME_ID) return;

      if (msg.type === 'state' && !isHost && isPokerSnapshot(msg.payload)) {
        const normalized: PokerSnapshot = {
          ...msg.payload,
          players: msg.payload.players.map((p) => ({
            ...p,
            name: getSeatName(p.id, true, mp),
          })),
        };
        tableRef.current = normalized;
        setTable(normalized);
        setPendingGuestMove(false);
        return;
      }

      if (isHost && msg.type === 'meta') {
        if (isRecord(msg.payload) && msg.payload.requestSync === true) {
          mp.send({
            type: 'state',
            gameId: POKER_GAME_ID,
            payload: tableRef.current,
          });
        }
        return;
      }

      if (isHost && msg.type === 'move' && isPokerMovePayload(msg.payload)) {
        const current = tableRef.current;
        if (msg.payload.action === 'nextHand') {
          if (current.street === 'showdown') {
            const nextD = nextSeatedWithChips(current.players, current.dealerIdx);
            const nextSnap = buildHandSnapshot(
              current.players,
              nextD,
              current.handNumber + 1,
              true
            );
            if (nextSnap) {
              commitTable(nextSnap);
            }
          }
          return;
        }

        if (
          current.turnIdx === 2 &&
          current.street !== 'showdown' &&
          !current.allInRunout
        ) {
          applyPlayerAction(2, msg.payload.action, msg.payload.amount);
        }
        return;
      }

      if (isHost && msg.type === 'restart') {
        const fresh = createInitialSeats(true, mp);
        const nextSnap = buildHandSnapshot(fresh, 0, 1, true);
        if (nextSnap) {
          commitTable(nextSnap);
        }
      }
    });
    return unsub;
  }, [mp, isOnline, isHost, buildHandSnapshot, commitTable, applyPlayerAction]);

  const {
    players,
    dealerIdx,
    sbIdx,
    bbIdx,
    street,
    community,
    pot,
    currentBet,
    minRaise,
    turnIdx,
    allInRunout,
    winners,
    statusMsg,
    handNumber,
  } = table;

  // Automatic runout when everyone remaining is all-in (Authority only)
  useEffect(() => {
    if (!isAuthority || !allInRunout || street === 'showdown') return;
    const timer = window.setTimeout(() => {
      const current = tableRef.current;
      if (current.street === 'river') {
        commitTable(
          buildShowdownSnapshot(
            current,
            current.players,
            current.community,
            current.pot,
            current.dealerIdx
          )
        );
      } else {
        commitTable(
          buildAdvanceStreetSnapshot(
            current,
            current.players,
            current.street,
            current.community,
            current.pot
          )
        );
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    isAuthority,
    allInRunout,
    street,
    buildAdvanceStreetSnapshot,
    buildShowdownSnapshot,
    commitTable,
  ]);

  // AI Turn Timer (Authority only)
  useEffect(() => {
    if (!isAuthority) return;
    if (turnIdx === null || street === 'showdown' || allInRunout) return;
    const actor = players[turnIdx];
    if (!actor || actor.isHuman || actor.folded || actor.allIn) return;

    const timer = window.setTimeout(() => {
      const current = tableRef.current;
      if (
        current.turnIdx === null ||
        current.street === 'showdown' ||
        current.allInRunout
      ) {
        return;
      }
      const liveActor = current.players[current.turnIdx];
      if (!liveActor || liveActor.isHuman || liveActor.folded || liveActor.allIn) {
        return;
      }

      const toCall = Math.max(0, current.currentBet - liveActor.bet);
      const strength =
        current.street === 'preflop'
          ? preflopStrength(liveActor.holeCards)
          : postflopStrength(liveActor.holeCards, current.community);

      const styleOffset =
        liveActor.style === 'tight'
          ? -0.08
          : liveActor.style === 'aggressive'
            ? 0.09
            : 0;
      const noise = (Math.random() - 0.5) * 0.14;
      const adj = Math.max(0, Math.min(1, strength + styleOffset + noise));
      const potOdds =
        toCall > 0 ? toCall / Math.max(1, current.pot + toCall) : 0;

      if (toCall === 0) {
        if (adj > 0.68 && liveActor.chips >= current.minRaise) {
          const betSize = Math.min(
            liveActor.bet + liveActor.chips,
            Math.max(
              current.minRaise,
              Math.round((current.pot * (adj > 0.85 ? 0.75 : 0.45)) / 10) * 10
            )
          );
          applyPlayerAction(current.turnIdx, 'raise', betSize);
        } else {
          applyPlayerAction(current.turnIdx, 'call');
        }
        return;
      }

      if (adj < potOdds * 0.85 && toCall > BIG_BLIND && adj < 0.42) {
        applyPlayerAction(current.turnIdx, 'fold');
        return;
      }

      if (
        adj > 0.78 &&
        liveActor.chips > toCall + current.minRaise &&
        Math.random() < 0.55
      ) {
        const targetRaise = Math.min(
          liveActor.bet + liveActor.chips,
          current.currentBet +
            Math.max(current.minRaise, Math.round((current.pot * 0.5) / 10) * 10)
        );
        applyPlayerAction(current.turnIdx, 'raise', targetRaise);
        return;
      }

      if (adj < 0.28 && toCall > BIG_BLIND * 2) {
        applyPlayerAction(current.turnIdx, 'fold');
        return;
      }

      applyPlayerAction(current.turnIdx, 'call');
    }, 620);

    return () => window.clearTimeout(timer);
  }, [isAuthority, turnIdx, street, allInRunout, players, applyPlayerAction]);

  const myPlayer = players[mySeat];
  const isMyTurn =
    turnIdx === mySeat &&
    street !== 'showdown' &&
    !allInRunout &&
    !myPlayer.folded &&
    !(isOnline && !isHost && pendingGuestMove);
  const toCall = Math.max(0, currentBet - myPlayer.bet);
  const maxMyTotalBet = myPlayer.bet + myPlayer.chips;
  const minRaiseTo = Math.min(maxMyTotalBet, currentBet + minRaise);
  const canRaise =
    isMyTurn && myPlayer.chips > toCall && maxMyTotalBet > currentBet;

  useEffect(() => {
    setRaiseSlider(minRaiseTo);
  }, [minRaiseTo, turnIdx, street]);

  const myLiveEval = useMemo(() => {
    if (myPlayer.holeCards.length === 0 || community.length < 3) return null;
    return evaluateBestHand([...myPlayer.holeCards, ...community]);
  }, [myPlayer.holeCards, community]);

  const aliveCount = useMemo(
    () => players.filter((p) => p.chips > 0).length,
    [players]
  );
  const myBusted = street === 'showdown' && myPlayer.chips <= 0;
  const allOthersBusted =
    street === 'showdown' &&
    myPlayer.chips > 0 &&
    players.filter((p) => p.id !== mySeat).every((p) => p.chips <= 0);
  const canContinueNextHand = isOnline
    ? aliveCount >= 2
    : aliveCount >= 2 && players[0].chips > 0;

  const handleActionClick = useCallback(
    (action: 'fold' | 'call' | 'raise', amount?: number) => {
      if (!isMyTurn) return;
      if (isOnline && !isHost) {
        if (pendingGuestMove) return;
        setPendingGuestMove(true);
        mp?.send({
          type: 'move',
          gameId: POKER_GAME_ID,
          payload: action === 'raise' ? { action: 'raise', amount } : { action },
        });
        return;
      }
      applyPlayerAction(mySeat, action, amount);
    },
    [isMyTurn, isOnline, isHost, pendingGuestMove, mp, applyPlayerAction, mySeat]
  );

  const handleNextHand = useCallback(() => {
    if (isOnline && !isHost) {
      if (pendingGuestMove) return;
      setPendingGuestMove(true);
      mp?.send({
        type: 'move',
        gameId: POKER_GAME_ID,
        payload: { action: 'nextHand' },
      });
      return;
    }
    const current = tableRef.current;
    const nextD = nextSeatedWithChips(current.players, current.dealerIdx);
    const nextSnap = buildHandSnapshot(
      current.players,
      nextD,
      current.handNumber + 1,
      isOnline
    );
    if (nextSnap) {
      commitTable(nextSnap);
    }
  }, [isOnline, isHost, pendingGuestMove, mp, buildHandSnapshot, commitTable]);

  const handleRestartTable = useCallback(() => {
    if (isOnline && !isHost) {
      mp?.send({
        type: 'restart',
        gameId: POKER_GAME_ID,
        payload: {},
      });
      return;
    }
    const fresh = createInitialSeats(isOnline, mp);
    const nextSnap = buildHandSnapshot(fresh, 0, 1, isOnline);
    if (nextSnap) {
      commitTable(nextSnap);
    }
  }, [isOnline, isHost, mp, buildHandSnapshot, commitTable]);

  const topSeats = useMemo(
    () => [
      players[(mySeat + 1) % 4],
      players[(mySeat + 2) % 4],
      players[(mySeat + 3) % 4],
    ],
    [players, mySeat]
  );
  const winnerIds = useMemo(
    () => new Set(winners.map((w) => w.playerId)),
    [winners]
  );
  const singleFoldWin =
    winners.length === 1 && winners[0].handName === 'Rakipler Pas Geçti';

  return (
    <div className="min-h-dvh felt-table text-white flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="w-full max-w-5xl mx-auto px-3 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/30 hover:bg-black/45 border border-white/15 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kartlar</span>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight">
              Texas Hold&apos;em Poker
            </h1>
            <p className="text-[10px] sm:text-xs text-emerald-200/75">
              El #{handNumber} • Kör Bahis {SMALL_BLIND}/{BIG_BLIND}₺
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-xs font-semibold">
              <Wifi className="w-3.5 h-3.5 text-emerald-300" />
              <span>Online Masa: 2 Oyuncu + 2 AI</span>
            </span>
          ) : (
            onOpenWifi && (
              <button
                type="button"
                onClick={onOpenWifi}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5 text-emerald-300" />
                <span>WiFi / Online</span>
              </button>
            )
          )}
          <div
            key={myPlayer.chips}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-400/35 text-xs sm:text-sm font-bold text-amber-300 animate-chip-bounce"
          >
            <Coins className="w-4 h-4" />
            <span>{myPlayer.chips}₺</span>
          </div>
          <button
            type="button"
            onClick={handleRestartTable}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sıfırla</span>
          </button>
        </div>
      </header>

      {/* Main Table */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-2.5 sm:px-4 pb-5 flex flex-col justify-between gap-3">
        {/* 3 Opponent Seats Row (Rotated relative to mySeat) */}
        <section className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {topSeats.map((seat) => {
            const isTurn = turnIdx === seat.id && street !== 'showdown';
            const isWinner = winnerIds.has(seat.id);
            const showCards =
              street === 'showdown' && !seat.folded && !singleFoldWin;
            const seatName = getSeatName(seat.id, isOnline, mp);
            return (
              <div
                key={seat.id}
                className={`rounded-2xl p-2 sm:p-3 border transition flex flex-col items-center gap-1.5 ${
                  isWinner
                    ? 'bg-amber-500/20 border-amber-400 shadow-lg shadow-amber-500/20'
                    : isTurn
                      ? 'bg-emerald-950/75 border-amber-400'
                      : seat.folded
                        ? 'bg-black/25 border-white/5 opacity-60'
                        : 'bg-black/30 border-white/12'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                  <span className="font-bold flex items-center gap-1 truncate">
                    {seat.isHuman ? (
                      <User className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    ) : (
                      <Cpu className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    )}
                    <span className="truncate">{seatName}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {dealerIdx === seat.id && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[9px]">
                        D
                      </span>
                    )}
                    {sbIdx === seat.id && (
                      <span className="px-1 py-0.5 rounded bg-sky-500/30 text-sky-200 font-bold text-[9px]">
                        SB
                      </span>
                    )}
                    {bbIdx === seat.id && (
                      <span className="px-1 py-0.5 rounded bg-purple-500/30 text-purple-200 font-bold text-[9px]">
                        BB
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs font-bold text-amber-300 tabular-nums">
                  {seat.chips}₺
                </div>

                {/* Mini Hole Cards */}
                <div className="flex items-center justify-center gap-1">
                  {seat.holeCards.length > 0 ? (
                    seat.holeCards.map((c) => (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        faceDown={!showCards}
                        small
                        className={`!w-9 !h-13 sm:!w-11 sm:!h-16 ${
                          showCards ? 'animate-card-flip' : 'animate-card-deal'
                        }`}
                      />
                    ))
                  ) : (
                    <div className="h-13 sm:h-16 flex items-center text-[10px] text-white/35">
                      {handNumber === 0 ? 'Bekleniyor' : 'Elendi'}
                    </div>
                  )}
                </div>

                <div className="min-h-[20px] flex items-center justify-center">
                  {seat.lastAction && (
                    <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-semibold text-emerald-100">
                      {seat.lastAction}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Center Felt: Pot + 5 Community Cards + Status */}
        <section className="rounded-3xl bg-emerald-950/55 border-2 border-amber-500/25 shadow-inner p-3 sm:p-5 flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <div
              key={pot}
              className="px-3.5 py-1 rounded-full bg-black/45 border border-amber-400/40 text-xs sm:text-sm font-extrabold text-amber-300 flex items-center gap-1.5 animate-chip-bounce"
            >
              <Coins className="w-4 h-4" />
              <span>Pot: {pot}₺</span>
            </div>
            <div className="px-3 py-1 rounded-full bg-black/35 border border-white/10 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-emerald-200">
              {street === 'preflop'
                ? 'Pre-Flop'
                : street === 'flop'
                  ? 'Flop'
                  : street === 'turn'
                    ? 'Turn'
                    : street === 'river'
                      ? 'River'
                      : 'Showdown'}
            </div>
          </div>

          {/* 5 Community Cards */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-wrap">
            {[0, 1, 2, 3, 4].map((slot) => {
              const card = community[slot];
              if (!card) {
                return (
                  <div
                    key={slot}
                    className="w-12 h-18 sm:w-16 sm:h-24 md:w-20 md:h-28 rounded-xl border-2 border-dashed border-white/15 bg-black/20 flex items-center justify-center text-[10px] text-white/25"
                  >
                    {slot < 3 ? 'Flop' : slot === 3 ? 'Turn' : 'River'}
                  </div>
                );
              }
              const delayMs = slot < 3 ? slot * 110 : 60;
              return (
                <div
                  key={card.id}
                  className="animate-card-flip"
                  style={{ animationDelay: `${delayMs}ms` }}
                >
                  <PlayingCard
                    card={card}
                    className="!w-12 !h-18 sm:!w-16 sm:!h-24 md:!w-20 md:!h-28 animate-none!"
                  />
                </div>
              );
            })}
          </div>

          <div className="text-center text-xs sm:text-sm font-medium text-amber-100 px-2">
            {statusMsg}
          </div>

          {/* Showdown Winner Cards */}
          {street === 'showdown' && winners.length > 0 && (
            <div className="w-full max-w-xl flex flex-col gap-1.5">
              {winners.map((w) => {
                const winnerDisplayName = getSeatName(w.playerId, isOnline, mp);
                return (
                  <div
                    key={w.playerId}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-between gap-2 text-xs sm:text-sm animate-chip-bounce"
                  >
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        <strong className="text-white">{winnerDisplayName}</strong>{' '}
                        —{' '}
                        <span className="text-amber-200 font-semibold">
                          {w.handName}
                        </span>{' '}
                        <span className="text-white/70 text-xs">({w.detail})</span>
                      </span>
                    </div>
                    <span className="font-extrabold text-emerald-300 shrink-0 animate-chip-bounce">
                      +{w.amount}₺
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Seat (mySeat) + Action Bar */}
        <section className="rounded-2xl bg-black/35 border border-white/15 p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* My Info & Hole Cards */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {myPlayer.holeCards.length > 0 ? (
                  myPlayer.holeCards.map((c) => (
                    <PlayingCard
                      key={c.id}
                      card={{ ...c, faceUp: true }}
                      className="animate-card-deal"
                    />
                  ))
                ) : (
                  <div className="h-20 sm:h-26 flex items-center px-3 text-xs text-white/40">
                    {handNumber === 0 ? 'Masa bekleniyor...' : 'Elendi'}
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <User className="w-4 h-4 text-amber-300" />
                  <span>{getSeatName(mySeat, isOnline, mp)}</span>
                  {dealerIdx === mySeat && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[10px]">
                      D
                    </span>
                  )}
                  {sbIdx === mySeat && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 text-[10px]">
                      SB
                    </span>
                  )}
                  {bbIdx === mySeat && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-200 text-[10px]">
                      BB
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-300">
                  Çip: <strong className="text-amber-300">{myPlayer.chips}₺</strong>
                  {myPlayer.bet > 0 && (
                    <span
                      key={myPlayer.bet}
                      className="inline-block ml-2 text-emerald-300 animate-chip-bounce"
                    >
                      Masadaki Bahis: {myPlayer.bet}₺
                    </span>
                  )}
                </div>

                {myLiveEval && !myPlayer.folded && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 w-fit">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {myLiveEval.nameTr} ({myLiveEval.detailTr})
                    </span>
                  </div>
                )}

                {myPlayer.lastAction && (
                  <span className="text-[11px] text-white/70">
                    Son aksiyon: <strong>{myPlayer.lastAction}</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons or Next Hand */}
            {street === 'showdown' ? (
              <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-2">
                {allOthersBusted ? (
                  <button
                    type="button"
                    onClick={handleRestartTable}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    Tüm Rakipleri Eledin! Yeni Masa Başlat
                  </button>
                ) : !canContinueNextHand || (myBusted && !isOnline) ? (
                  <button
                    type="button"
                    onClick={handleRestartTable}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    Çiplerin Bitti — Masayı Yeniden Başlat (1000₺)
                  </button>
                ) : (
                  <>
                    {myBusted && (
                      <button
                        type="button"
                        onClick={handleRestartTable}
                        className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-sm cursor-pointer"
                      >
                        Masayı Yeniden Başlat (1000₺)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isOnline && !isHost && pendingGuestMove}
                      onClick={handleNextHand}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
                    >
                      Sonraki El →
                    </button>
                  </>
                )}
              </div>
            ) : isMyTurn ? (
              <div className="w-full lg:w-auto flex-1 flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleActionClick('fold')}
                    className="py-2.5 px-3 rounded-xl bg-rose-600/85 hover:bg-rose-500 font-bold text-xs sm:text-sm transition cursor-pointer"
                  >
                    Pas (Fold)
                  </button>

                  <button
                    type="button"
                    onClick={() => handleActionClick('call')}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs sm:text-sm transition cursor-pointer"
                  >
                    {toCall === 0
                      ? 'Gör (Check)'
                      : myPlayer.chips <= toCall
                        ? `All-In (${myPlayer.chips}₺)`
                        : `Öde (${toCall}₺)`}
                  </button>

                  <button
                    type="button"
                    disabled={!canRaise}
                    onClick={() => handleActionClick('raise', raiseSlider)}
                    className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-35 disabled:cursor-not-allowed font-extrabold text-xs sm:text-sm transition cursor-pointer"
                  >
                    {currentBet === 0 ? `Bahis ${raiseSlider}₺` : `Artır ${raiseSlider}₺`}
                  </button>
                </div>

                {canRaise && (
                  <div className="flex flex-wrap items-center gap-2 px-2 py-1.5 rounded-xl bg-black/30 border border-white/10">
                    <input
                      type="range"
                      min={minRaiseTo}
                      max={maxMyTotalBet}
                      step={10}
                      value={raiseSlider}
                      onChange={(e) => setRaiseSlider(Number(e.target.value))}
                      className="flex-1 min-w-[120px] accent-amber-400 cursor-pointer"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRaiseSlider(minRaiseTo)}
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                      >
                        Min
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRaiseSlider(
                            Math.min(
                              maxMyTotalBet,
                              Math.max(
                                minRaiseTo,
                                Math.round((currentBet + pot * 0.5) / 10) * 10
                              )
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                      >
                        1/2 Pot
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRaiseSlider(
                            Math.min(
                              maxMyTotalBet,
                              Math.max(
                                minRaiseTo,
                                Math.round((currentBet + pot) / 10) * 10
                              )
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                      >
                        Pot
                      </button>
                      <button
                        type="button"
                        onClick={() => setRaiseSlider(maxMyTotalBet)}
                        className="px-2 py-1 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 text-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        All-In
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs sm:text-sm text-emerald-200/80 font-medium">
                {handNumber === 0 && isOnline && !isHost
                  ? 'Ev sahibinden masa durumu bekleniyor...'
                  : allInRunout
                    ? 'All-In! Kalan kartlar açılıyor...'
                    : myPlayer.folded
                      ? 'Bu elden çekildiniz, masa oynuyor...'
                      : turnIdx !== null
                        ? `${getSeatName(turnIdx, isOnline, mp)} düşünüyor...`
                        : 'Rakipler düşünüyor...'}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default PokerGame;
