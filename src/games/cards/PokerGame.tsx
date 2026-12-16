import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Coins,
  Cpu,
  RotateCcw,
  Sparkles,
  User,
} from 'lucide-react';
import { MultiplayerController } from '../../types';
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

function createInitialSeats(): SeatPlayer[] {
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

export const PokerGame: React.FC<PokerGameProps> = ({ onBackToHub }) => {
  const deckRef = useRef<Card[]>([]);
  const [players, setPlayers] = useState<SeatPlayer[]>(() => createInitialSeats());
  const [dealerIdx, setDealerIdx] = useState<number>(0);
  const [sbIdx, setSbIdx] = useState<number>(1);
  const [bbIdx, setBbIdx] = useState<number>(2);
  const [street, setStreet] = useState<Street>('preflop');
  const [community, setCommunity] = useState<Card[]>([]);
  const [pot, setPot] = useState<number>(0);
  const [currentBet, setCurrentBet] = useState<number>(0);
  const [minRaise, setMinRaise] = useState<number>(BIG_BLIND);
  const [turnIdx, setTurnIdx] = useState<number | null>(null);
  const [raiseSlider, setRaiseSlider] = useState<number>(BIG_BLIND * 2);
  const [allInRunout, setAllInRunout] = useState<boolean>(false);
  const [winners, setWinners] = useState<ShowdownWinnerInfo[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('Yeni el başlatılıyor...');
  const [handNumber, setHandNumber] = useState<number>(0);

  const startHand = useCallback(
    (basePlayers: SeatPlayer[], nextDealerCandidate: number, handNo: number) => {
      const aliveCount = basePlayers.filter((p) => p.chips > 0).length;
      if (aliveCount < 2 || basePlayers[0].chips <= 0) {
        return;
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

      setPlayers(freshSeats);
      setDealerIdx(dIdx);
      setSbIdx(sIdx);
      setBbIdx(bIdx);
      setStreet('preflop');
      setCommunity([]);
      setPot(initialPot);
      setCurrentBet(initialBet);
      setMinRaise(BIG_BLIND);
      setWinners([]);
      setAllInRunout(firstActor === null);
      setTurnIdx(firstActor);
      setHandNumber(handNo);
      setStatusMsg(
        `El #${handNo} • Kör bahisler (${SMALL_BLIND}/${BIG_BLIND}) masada.`
      );
    },
    []
  );

  // Initialize first hand on mount
  useEffect(() => {
    startHand(createInitialSeats(), 0, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolveShowdown = useCallback(
    (
      finalPlayers: SeatPlayer[],
      finalBoard: Card[],
      finalPot: number,
      currentDealer: number
    ) => {
      const contenders = finalPlayers.filter((p) => !p.folded);

      // Everyone else folded -> single winner takes whole pot
      if (contenders.length === 1) {
        const winner = contenders[0];
        const nextSeats = finalPlayers.map((p) =>
          p.id === winner.id
            ? { ...p, chips: p.chips + finalPot }
            : p
        );
        setPlayers(nextSeats);
        setStreet('showdown');
        setTurnIdx(null);
        setAllInRunout(false);
        setWinners([
          {
            playerId: winner.id,
            playerName: winner.name,
            amount: finalPot,
            handName: 'Rakipler Pas Geçti',
            detail: 'Diğer oyuncular oyundan çekildi',
          },
        ]);
        setStatusMsg(`${winner.name} rakipler pas geçtiği için ${finalPot}₺ potu kazandı!`);
        return;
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

      setPlayers(updatedSeats);
      setStreet('showdown');
      setTurnIdx(null);
      setAllInRunout(false);
      setWinners(winnerList);

      if (winnerList.length === 1) {
        const w = winnerList[0];
        setStatusMsg(
          `${w.playerName} (${w.handName} — ${w.detail}) ile ${w.amount}₺ kazandı!`
        );
      } else if (winnerList.length > 1) {
        setStatusMsg(
          `Pot bölüşüldü: ${winnerList
            .map((w) => `${w.playerName} (${w.handName}, +${w.amount}₺)`)
            .join(' • ')}`
        );
      }
    },
    []
  );

  const advanceStreet = useCallback(
    (
      currentSeats: SeatPlayer[],
      currentStreet: Street,
      currentBoard: Card[],
      currentPot: number
    ) => {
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
        resolveShowdown(resetSeats, currentBoard, currentPot, dealerIdx);
        return;
      }

      const drawn = deckRef.current.slice(0, addCount).map((c) => ({ ...c, faceUp: true }));
      deckRef.current = deckRef.current.slice(addCount);
      const nextBoard = [...currentBoard, ...drawn];

      const activeNonAllIn = resetSeats.filter((p) => !p.folded && !p.allIn);
      const nextActor =
        activeNonAllIn.length >= 2 ? nextTurnSeat(resetSeats, dealerIdx) : null;

      setPlayers(resetSeats);
      setCommunity(nextBoard);
      setStreet(nextStreet);
      setCurrentBet(0);
      setMinRaise(BIG_BLIND);

      const streetLabel =
        nextStreet === 'flop' ? 'Flop' : nextStreet === 'turn' ? 'Turn' : 'River';
      setStatusMsg(`${streetLabel} açıldı.`);

      if (nextActor === null) {
        setTurnIdx(null);
        setAllInRunout(true);
      } else {
        setTurnIdx(nextActor);
      }
    },
    [dealerIdx, resolveShowdown]
  );

  // Automatic runout when everyone remaining is all-in
  useEffect(() => {
    if (!allInRunout || street === 'showdown') return;
    const timer = window.setTimeout(() => {
      if (street === 'river') {
        resolveShowdown(players, community, pot, dealerIdx);
      } else {
        advanceStreet(players, street, community, pot);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [allInRunout, street, players, community, pot, dealerIdx, advanceStreet, resolveShowdown]);

  const applyPlayerAction = useCallback(
    (
      actorIdx: number,
      action: 'fold' | 'call' | 'raise',
      raiseToAmount?: number
    ) => {
      const actor = players[actorIdx];
      if (!actor || actor.folded || actor.allIn || street === 'showdown') return;

      let nextCurrentBet = currentBet;
      let nextMinRaise = minRaise;
      let potDelta = 0;

      const updatedSeats = players.map((p) => ({ ...p }));
      const target = updatedSeats[actorIdx];

      if (action === 'fold') {
        target.folded = true;
        target.actedThisStreet = true;
        target.lastAction = 'Pas';
      } else if (action === 'call') {
        const needed = Math.max(0, currentBet - target.bet);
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
          Math.max(currentBet + minRaise, raiseToAmount ?? currentBet + minRaise)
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
            currentBet === 0 ? `Bahis ${target.bet}` : `Artır ${target.bet}`;
        }
      }

      const nextPot = pot + potDelta;
      setPot(nextPot);
      setCurrentBet(nextCurrentBet);
      setMinRaise(nextMinRaise);

      const remaining = updatedSeats.filter((p) => !p.folded);
      if (remaining.length === 1) {
        resolveShowdown(updatedSeats, community, nextPot, dealerIdx);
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
        if (street === 'river') {
          resolveShowdown(updatedSeats, community, nextPot, dealerIdx);
        } else {
          advanceStreet(updatedSeats, street, community, nextPot);
        }
        return;
      }

      const nextActor = nextTurnSeat(updatedSeats, actorIdx);
      setPlayers(updatedSeats);
      setTurnIdx(nextActor);
    },
    [
      players,
      street,
      currentBet,
      minRaise,
      pot,
      community,
      dealerIdx,
      advanceStreet,
      resolveShowdown,
    ]
  );

  // AI Turn Timer
  useEffect(() => {
    if (turnIdx === null || street === 'showdown' || allInRunout) return;
    const actor = players[turnIdx];
    if (!actor || actor.isHuman || actor.folded || actor.allIn) return;

    const timer = window.setTimeout(() => {
      const toCall = Math.max(0, currentBet - actor.bet);
      const strength =
        street === 'preflop'
          ? preflopStrength(actor.holeCards)
          : postflopStrength(actor.holeCards, community);

      const styleOffset =
        actor.style === 'tight' ? -0.08 : actor.style === 'aggressive' ? 0.09 : 0;
      const noise = (Math.random() - 0.5) * 0.14;
      const adj = Math.max(0, Math.min(1, strength + styleOffset + noise));
      const potOdds = toCall > 0 ? toCall / Math.max(1, pot + toCall) : 0;

      if (toCall === 0) {
        if (adj > 0.68 && actor.chips >= minRaise) {
          const betSize = Math.min(
            actor.bet + actor.chips,
            Math.max(minRaise, Math.round((pot * (adj > 0.85 ? 0.75 : 0.45)) / 10) * 10)
          );
          applyPlayerAction(turnIdx, 'raise', betSize);
        } else {
          applyPlayerAction(turnIdx, 'call');
        }
        return;
      }

      if (adj < potOdds * 0.85 && toCall > BIG_BLIND && adj < 0.42) {
        applyPlayerAction(turnIdx, 'fold');
        return;
      }

      if (adj > 0.78 && actor.chips > toCall + minRaise && Math.random() < 0.55) {
        const targetRaise = Math.min(
          actor.bet + actor.chips,
          currentBet + Math.max(minRaise, Math.round((pot * 0.5) / 10) * 10)
        );
        applyPlayerAction(turnIdx, 'raise', targetRaise);
        return;
      }

      if (adj < 0.28 && toCall > BIG_BLIND * 2) {
        applyPlayerAction(turnIdx, 'fold');
        return;
      }

      applyPlayerAction(turnIdx, 'call');
    }, 620);

    return () => window.clearTimeout(timer);
  }, [
    turnIdx,
    street,
    allInRunout,
    players,
    currentBet,
    minRaise,
    pot,
    community,
    applyPlayerAction,
  ]);

  const human = players[0];
  const isHumanTurn =
    turnIdx === 0 && street !== 'showdown' && !allInRunout && !human.folded;
  const toCall = Math.max(0, currentBet - human.bet);
  const maxHumanTotalBet = human.bet + human.chips;
  const minRaiseTo = Math.min(maxHumanTotalBet, currentBet + minRaise);
  const canRaise = isHumanTurn && human.chips > toCall && maxHumanTotalBet > currentBet;

  useEffect(() => {
    setRaiseSlider(minRaiseTo);
  }, [minRaiseTo, turnIdx, street]);

  const humanLiveEval = useMemo(() => {
    if (human.holeCards.length === 0 || community.length < 3) return null;
    return evaluateBestHand([...human.holeCards, ...community]);
  }, [human.holeCards, community]);

  const humanBusted = street === 'showdown' && human.chips <= 0;
  const allAisBusted =
    street === 'showdown' &&
    human.chips > 0 &&
    players.slice(1).every((p) => p.chips <= 0);

  const handleNextHand = useCallback(() => {
    const nextD = nextSeatedWithChips(players, dealerIdx);
    startHand(players, nextD, handNumber + 1);
  }, [players, dealerIdx, handNumber, startHand]);

  const handleRestartTable = useCallback(() => {
    const fresh = createInitialSeats();
    startHand(fresh, 0, 1);
  }, [startHand]);

  const aiPlayers = players.slice(1);
  const winnerIds = useMemo(() => new Set(winners.map((w) => w.playerId)), [winners]);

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

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-400/35 text-xs sm:text-sm font-bold text-amber-300">
            <Coins className="w-4 h-4" />
            <span>{human.chips}₺</span>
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
        {/* 3 AI Opponents Row */}
        <section className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {aiPlayers.map((ai) => {
            const isTurn = turnIdx === ai.id && street !== 'showdown';
            const isWinner = winnerIds.has(ai.id);
            const showCards = street === 'showdown' && !ai.folded;
            return (
              <div
                key={ai.id}
                className={`rounded-2xl p-2 sm:p-3 border transition flex flex-col items-center gap-1.5 ${
                  isWinner
                    ? 'bg-amber-500/20 border-amber-400 shadow-lg shadow-amber-500/20'
                    : isTurn
                      ? 'bg-emerald-950/75 border-amber-400'
                      : ai.folded
                        ? 'bg-black/25 border-white/5 opacity-60'
                        : 'bg-black/30 border-white/12'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                  <span className="font-bold flex items-center gap-1 truncate">
                    <Cpu className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">{ai.name}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {dealerIdx === ai.id && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[9px]">
                        D
                      </span>
                    )}
                    {sbIdx === ai.id && (
                      <span className="px-1 py-0.5 rounded bg-sky-500/30 text-sky-200 font-bold text-[9px]">
                        SB
                      </span>
                    )}
                    {bbIdx === ai.id && (
                      <span className="px-1 py-0.5 rounded bg-purple-500/30 text-purple-200 font-bold text-[9px]">
                        BB
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs font-bold text-amber-300 tabular-nums">
                  {ai.chips}₺
                </div>

                {/* Mini Hole Cards */}
                <div className="flex items-center justify-center gap-1">
                  {ai.holeCards.length > 0 ? (
                    ai.holeCards.map((c) => (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        faceDown={!showCards}
                        small
                        className="!w-9 !h-13 sm:!w-11 sm:!h-16"
                      />
                    ))
                  ) : (
                    <div className="h-13 sm:h-16 flex items-center text-[10px] text-white/35">
                      Elendi
                    </div>
                  )}
                </div>

                <div className="min-h-[20px] flex items-center justify-center">
                  {ai.lastAction && (
                    <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-semibold text-emerald-100">
                      {ai.lastAction}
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
            <div className="px-3.5 py-1 rounded-full bg-black/45 border border-amber-400/40 text-xs sm:text-sm font-extrabold text-amber-300 flex items-center gap-1.5">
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
              return (
                <div key={card.id} className="animate-pop">
                  <PlayingCard
                    card={card}
                    className="!w-12 !h-18 sm:!w-16 sm:!h-24 md:!w-20 md:!h-28"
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
              {winners.map((w) => (
                <div
                  key={w.playerId}
                  className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-between gap-2 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      <strong className="text-white">{w.playerName}</strong> —{' '}
                      <span className="text-amber-200 font-semibold">{w.handName}</span>{' '}
                      <span className="text-white/70 text-xs">({w.detail})</span>
                    </span>
                  </div>
                  <span className="font-extrabold text-emerald-300 shrink-0">
                    +{w.amount}₺
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Human Seat + Action Bar */}
        <section className="rounded-2xl bg-black/35 border border-white/15 p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Human Info & Hole Cards */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {human.holeCards.map((c) => (
                  <div key={c.id} className="animate-pop">
                    <PlayingCard card={c} />
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 text-sm font-bold">
                  <User className="w-4 h-4 text-amber-300" />
                  <span>Sen</span>
                  {dealerIdx === 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-extrabold text-[10px]">
                      D
                    </span>
                  )}
                  {sbIdx === 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 text-[10px]">
                      SB
                    </span>
                  )}
                  {bbIdx === 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-200 text-[10px]">
                      BB
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-300">
                  Çip: <strong className="text-amber-300">{human.chips}₺</strong>
                  {human.bet > 0 && (
                    <span className="ml-2 text-emerald-300">
                      Masadaki Bahis: {human.bet}₺
                    </span>
                  )}
                </div>

                {humanLiveEval && !human.folded && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 w-fit">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {humanLiveEval.nameTr} ({humanLiveEval.detailTr})
                    </span>
                  </div>
                )}

                {human.lastAction && (
                  <span className="text-[11px] text-white/70">
                    Son aksiyon: <strong>{human.lastAction}</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons or Next Hand */}
            {street === 'showdown' ? (
              <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-2">
                {humanBusted ? (
                  <button
                    type="button"
                    onClick={handleRestartTable}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    Çiplerin Bitti — Masayı Yeniden Başlat (1000₺)
                  </button>
                ) : allAisBusted ? (
                  <button
                    type="button"
                    onClick={handleRestartTable}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                  >
                    Tüm Rakipleri Eledin! Yeni Masa Başlat
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextHand}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm hover:brightness-105 transition cursor-pointer"
                  >
                    Sonraki El →
                  </button>
                )}
              </div>
            ) : isHumanTurn ? (
              <div className="w-full lg:w-auto flex-1 flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => applyPlayerAction(0, 'fold')}
                    className="py-2.5 px-3 rounded-xl bg-rose-600/85 hover:bg-rose-500 font-bold text-xs sm:text-sm transition cursor-pointer"
                  >
                    Pas (Fold)
                  </button>

                  <button
                    type="button"
                    onClick={() => applyPlayerAction(0, 'call')}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs sm:text-sm transition cursor-pointer"
                  >
                    {toCall === 0
                      ? 'Gör (Check)'
                      : human.chips <= toCall
                        ? `All-In (${human.chips}₺)`
                        : `Öde (${toCall}₺)`}
                  </button>

                  <button
                    type="button"
                    disabled={!canRaise}
                    onClick={() => applyPlayerAction(0, 'raise', raiseSlider)}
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
                      max={maxHumanTotalBet}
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
                              maxHumanTotalBet,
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
                              maxHumanTotalBet,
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
                        onClick={() => setRaiseSlider(maxHumanTotalBet)}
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
                {allInRunout
                  ? 'All-In! Kalan kartlar açılıyor...'
                  : human.folded
                    ? 'Bu elden çekildiniz, rakipler oynuyor...'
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
