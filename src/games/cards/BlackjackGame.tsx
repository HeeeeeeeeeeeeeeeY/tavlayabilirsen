import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  CopyPlus,
  Hand,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { MultiplayerController, NetMessage } from '../../types';
import { Card, createDeck, isRedSuit, shuffleDeck, suitSymbol } from './cardEngine';
import { PlayingCard } from './PlayingCard';

export interface BlackjackGameProps {
  mp?: MultiplayerController;
  onBackToHub: () => void;
  onOpenWifi?: () => void;
}

interface BlackjackPeerState {
  bet: number;
  balance: number;
  handCards: Card[];
  total: number;
  statusText: string;
  outcome: string | null;
}

type Phase = 'betting' | 'player' | 'dealer' | 'resolved';

type HandOutcome = 'win' | 'blackjack' | 'push' | 'lose' | 'bust' | null;

interface PlayerHand {
  id: string;
  cards: Card[];
  bet: number;
  isSplit: boolean;
  doubled: boolean;
  stood: boolean;
  outcome: HandOutcome;
  payout: number;
}

const INITIAL_BALANCE = 1000;
const CHIP_VALUES = [10, 25, 50, 100, 500] as const;

const CHIP_STYLES: Record<number, string> = {
  10: 'from-sky-500 to-blue-700 border-sky-300 text-white',
  25: 'from-emerald-500 to-green-700 border-emerald-300 text-white',
  50: 'from-rose-500 to-red-700 border-rose-300 text-white',
  100: 'from-slate-700 to-slate-950 border-amber-300 text-amber-200',
  500: 'from-purple-600 to-indigo-900 border-purple-300 text-amber-200',
};

function createShoe(): Card[] {
  const combined: Card[] = [];
  for (let d = 0; d < 6; d++) {
    const deck = createDeck(true).map((c) => ({
      ...c,
      id: `${c.id}-d${d}-${Math.random().toString(36).slice(2, 6)}`,
    }));
    combined.push(...deck);
  }
  return shuffleDeck(combined);
}

function cardPoint(card: Card): number {
  if (card.rank === 'A') return 11;
  if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J') return 10;
  return Number(card.rank);
}

function evaluateHand(cards: Card[], isSplit = false) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (c.rank === 'K' || c.rank === 'Q' || c.rank === 'J') {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const soft = aces > 0 && total <= 21;
  const isBlackjack = !isSplit && cards.length === 2 && total === 21;
  const isBust = total > 21;
  return { total, soft, isBlackjack, isBust };
}

function formatScoreLabel(cards: Card[], isSplit = false): string {
  const { total, soft, isBlackjack, isBust } = evaluateHand(cards, isSplit);
  if (isBlackjack) return 'BLACKJACK (21)';
  if (isBust) return `${total} (Patladı)`;
  if (soft && total < 21) return `${total - 10} / ${total}`;
  return String(total);
}

function outcomeBadgeText(outcome: HandOutcome, payout: number, bet: number): string {
  switch (outcome) {
    case 'blackjack':
      return `Blackjack 3:2! +${payout - bet}₺`;
    case 'win':
      return `Kazandın! +${bet}₺`;
    case 'push':
      return 'Berabere (İade)';
    case 'bust':
      return `Patladı (-${bet}₺)`;
    case 'lose':
      return `Kaybettin (-${bet}₺)`;
    default:
      return '';
  }
}

export const BlackjackGame: React.FC<BlackjackGameProps> = ({
  mp,
  onBackToHub,
  onOpenWifi,
}) => {
  const shoeRef = useRef<Card[]>(createShoe());
  const [balance, setBalance] = useState<number>(INITIAL_BALANCE);
  const [pendingBet, setPendingBet] = useState<number>(50);
  const [lastBet, setLastBet] = useState<number>(50);
  const [phase, setPhase] = useState<Phase>('betting');

  const [dealerCards, setDealerCards] = useState<Card[]>([]);
  const [dealerHidden, setDealerHidden] = useState<boolean>(true);
  const [hands, setHands] = useState<PlayerHand[]>([]);
  const [activeHandIdx, setActiveHandIdx] = useState<number>(0);

  const [banner, setBanner] = useState<string>(
    'Bahis çiplerini seçin ve Kart Dağıt butonuna basın.'
  );
  const [stats, setStats] = useState({ played: 0, won: 0, blackjacks: 0 });
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);
  const [peerState, setPeerState] = useState<BlackjackPeerState | null>(null);

  const isConnected = mp?.status === 'connected';
  const lastSentPayloadRef = useRef<string>('');
  const latestPayloadRef = useRef<BlackjackPeerState | null>(null);

  const drawFromShoe = useCallback((): Card => {
    if (shoeRef.current.length < 30) {
      shoeRef.current = createShoe();
    }
    const next = shoeRef.current.pop();
    if (!next) {
      shoeRef.current = createShoe();
      return { ...(shoeRef.current.pop() as Card), faceUp: true };
    }
    return { ...next, faceUp: true };
  }, []);

  const resolveHandsAgainstDealer = useCallback(
    (finalHands: PlayerHand[], finalDealer: Card[]) => {
      const dealerEval = evaluateHand(finalDealer, false);
      let totalReturn = 0;
      let winsCount = 0;
      let bjCount = 0;

      const settled: PlayerHand[] = finalHands.map((hand) => {
        if (hand.outcome === 'bust') {
          return { ...hand, payout: 0 };
        }
        const playerEval = evaluateHand(hand.cards, hand.isSplit);

        if (playerEval.isBust) {
          return { ...hand, outcome: 'bust', payout: 0 };
        }

        if (playerEval.isBlackjack && !dealerEval.isBlackjack) {
          const payout = hand.bet + Math.round(hand.bet * 1.5);
          totalReturn += payout;
          winsCount += 1;
          bjCount += 1;
          return { ...hand, outcome: 'blackjack', payout };
        }

        if (dealerEval.isBlackjack && !playerEval.isBlackjack) {
          return { ...hand, outcome: 'lose', payout: 0 };
        }

        if (dealerEval.isBust || playerEval.total > dealerEval.total) {
          const payout = hand.bet * 2;
          totalReturn += payout;
          winsCount += 1;
          return { ...hand, outcome: 'win', payout };
        }

        if (playerEval.total === dealerEval.total) {
          totalReturn += hand.bet;
          return { ...hand, outcome: 'push', payout: hand.bet };
        }

        return { ...hand, outcome: 'lose', payout: 0 };
      });

      setHands(settled);
      setDealerHidden(false);
      setPhase('resolved');
      if (totalReturn > 0) {
        setBalance((b) => b + totalReturn);
      }

      setStats((s) => ({
        played: s.played + settled.length,
        won: s.won + winsCount,
        blackjacks: s.blackjacks + bjCount,
      }));

      const totalBet = settled.reduce((s, h) => s + h.bet, 0);
      const net = totalReturn - totalBet;
      if (settled.length === 1) {
        const single = settled[0];
        if (single.outcome === 'blackjack') {
          setLastOutcome(`Blackjack 3:2 (+${single.payout - single.bet}₺)`);
        } else if (single.outcome === 'win') {
          setLastOutcome(`Kazandı (+${single.bet}₺)`);
        } else if (single.outcome === 'push') {
          setLastOutcome('Berabere (İade)');
        } else if (single.outcome === 'bust') {
          setLastOutcome(`Patladı (-${single.bet}₺)`);
        } else {
          setLastOutcome(`Kaybetti (-${single.bet}₺)`);
        }
      } else if (net > 0) {
        setLastOutcome(`Kazandı (+${net}₺)`);
      } else if (net === 0) {
        setLastOutcome('Berabere (İade)');
      } else {
        setLastOutcome(`Kaybetti (${net}₺)`);
      }

      if (net > 0) {
        setBanner(`Tebrikler! Net +${net}₺ kazandınız.`);
      } else if (net === 0) {
        setBanner('El berabere tamamlandı. Bahsiniz iade edildi.');
      } else {
        setBanner(`Krupiye kazandı. (${net}₺)`);
      }
    },
    []
  );

  const advanceOrFinishPlayerTurn = useCallback(
    (updatedHands: PlayerHand[], currentIdx: number) => {
      let nextIdx = currentIdx + 1;
      while (nextIdx < updatedHands.length) {
        const ev = evaluateHand(updatedHands[nextIdx].cards, updatedHands[nextIdx].isSplit);
        if (!updatedHands[nextIdx].stood && !ev.isBust && ev.total < 21) {
          setHands(updatedHands);
          setActiveHandIdx(nextIdx);
          return;
        }
        nextIdx += 1;
      }

      setHands(updatedHands);
      setDealerHidden(false);
      const allBusted = updatedHands.every(
        (h) => evaluateHand(h.cards, h.isSplit).isBust
      );

      if (allBusted) {
        resolveHandsAgainstDealer(updatedHands, dealerCards);
      } else {
        setPhase('dealer');
        setBanner('Krupiye kartlarını açıyor...');
      }
    },
    [dealerCards, resolveHandsAgainstDealer]
  );

  // Dealer automatic drawing loop (hits <=16, stands >=17)
  useEffect(() => {
    if (phase !== 'dealer') return;

    const ev = evaluateHand(dealerCards, false);
    if (ev.total >= 17) {
      const timer = window.setTimeout(() => {
        resolveHandsAgainstDealer(hands, dealerCards);
      }, 380);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      const card = drawFromShoe();
      setDealerCards((prev) => [...prev, card]);
    }, 480);

    return () => window.clearTimeout(timer);
  }, [phase, dealerCards, hands, drawFromShoe, resolveHandsAgainstDealer]);

  const handleDeal = useCallback(() => {
    if (pendingBet <= 0 || pendingBet > balance) return;

    const betAmount = pendingBet;
    setLastBet(betAmount);
    setBalance((b) => b - betAmount);

    const p1 = drawFromShoe();
    const d1 = drawFromShoe();
    const p2 = drawFromShoe();
    const d2 = drawFromShoe();

    const initialHand: PlayerHand = {
      id: 'hand-0',
      cards: [p1, p2],
      bet: betAmount,
      isSplit: false,
      doubled: false,
      stood: false,
      outcome: null,
      payout: 0,
    };

    const nextDealer = [d1, d2];
    setDealerCards(nextDealer);
    setActiveHandIdx(0);

    const playerEval = evaluateHand(initialHand.cards, false);
    const dealerEval = evaluateHand(nextDealer, false);

    if (playerEval.isBlackjack || dealerEval.isBlackjack) {
      setDealerHidden(false);
      resolveHandsAgainstDealer([initialHand], nextDealer);
      return;
    }

    setHands([initialHand]);
    setDealerHidden(true);
    setPhase('player');
    setBanner('Sıra sizde: Kart Çek, Kal, İkiye Katla veya Böl.');
  }, [pendingBet, balance, drawFromShoe, resolveHandsAgainstDealer]);

  const handleHit = useCallback(() => {
    if (phase !== 'player') return;
    const current = hands[activeHandIdx];
    if (!current) return;

    const drawn = drawFromShoe();
    const nextCards = [...current.cards, drawn];
    const ev = evaluateHand(nextCards, current.isSplit);

    const updatedHand: PlayerHand = {
      ...current,
      cards: nextCards,
      stood: ev.total === 21,
      outcome: ev.isBust ? 'bust' : null,
    };

    const nextHands = hands.map((h, i) => (i === activeHandIdx ? updatedHand : h));

    if (ev.isBust || ev.total === 21) {
      advanceOrFinishPlayerTurn(nextHands, activeHandIdx);
    } else {
      setHands(nextHands);
    }
  }, [phase, hands, activeHandIdx, drawFromShoe, advanceOrFinishPlayerTurn]);

  const handleStand = useCallback(() => {
    if (phase !== 'player') return;
    const nextHands = hands.map((h, i) =>
      i === activeHandIdx ? { ...h, stood: true } : h
    );
    advanceOrFinishPlayerTurn(nextHands, activeHandIdx);
  }, [phase, hands, activeHandIdx, advanceOrFinishPlayerTurn]);

  const handleDouble = useCallback(() => {
    if (phase !== 'player') return;
    const current = hands[activeHandIdx];
    if (!current || current.cards.length !== 2 || balance < current.bet) return;

    setBalance((b) => b - current.bet);
    const drawn = drawFromShoe();
    const nextCards = [...current.cards, drawn];
    const ev = evaluateHand(nextCards, current.isSplit);

    const updatedHand: PlayerHand = {
      ...current,
      cards: nextCards,
      bet: current.bet * 2,
      doubled: true,
      stood: true,
      outcome: ev.isBust ? 'bust' : null,
    };

    const nextHands = hands.map((h, i) => (i === activeHandIdx ? updatedHand : h));
    advanceOrFinishPlayerTurn(nextHands, activeHandIdx);
  }, [phase, hands, activeHandIdx, balance, drawFromShoe, advanceOrFinishPlayerTurn]);

  const handleSplit = useCallback(() => {
    if (phase !== 'player' || hands.length !== 1) return;
    const current = hands[0];
    if (
      !current ||
      current.cards.length !== 2 ||
      cardPoint(current.cards[0]) !== cardPoint(current.cards[1]) ||
      balance < current.bet
    ) {
      return;
    }

    setBalance((b) => b - current.bet);
    const c1 = drawFromShoe();
    const c2 = drawFromShoe();

    const handA: PlayerHand = {
      id: 'hand-0',
      cards: [current.cards[0], c1],
      bet: current.bet,
      isSplit: true,
      doubled: false,
      stood: false,
      outcome: null,
      payout: 0,
    };

    const handB: PlayerHand = {
      id: 'hand-1',
      cards: [current.cards[1], c2],
      bet: current.bet,
      isSplit: true,
      doubled: false,
      stood: false,
      outcome: null,
      payout: 0,
    };

    const splitHands = [handA, handB];
    const evA = evaluateHand(handA.cards, true);

    if (evA.total === 21) {
      splitHands[0] = { ...handA, stood: true };
      const evB = evaluateHand(handB.cards, true);
      if (evB.total === 21) {
        splitHands[1] = { ...handB, stood: true };
        setHands(splitHands);
        setDealerHidden(false);
        setPhase('dealer');
        return;
      }
      setHands(splitHands);
      setActiveHandIdx(1);
    } else {
      setHands(splitHands);
      setActiveHandIdx(0);
    }

    setBanner('El bölündü! Şimdi 1. eli oynuyorsunuz.');
  }, [phase, hands, balance, drawFromShoe]);

  const handleNextRound = useCallback(() => {
    setHands([]);
    setDealerCards([]);
    setDealerHidden(true);
    setPhase('betting');
    setPendingBet((prev) => {
      const candidate = lastBet > 0 ? lastBet : prev;
      if (balance === 0) return 0;
      return Math.min(balance, candidate);
    });
    setBanner('Yeni el için bahis belirleyin.');
  }, [balance, lastBet]);

  const handleResetBalance = useCallback(() => {
    setBalance(INITIAL_BALANCE);
    setPendingBet(50);
    setLastBet(50);
    setHands([]);
    setDealerCards([]);
    setDealerHidden(true);
    setPhase('betting');
    setLastOutcome(null);
    setBanner('Sanal bakiye 1000₺ olarak sıfırlandı.');
  }, []);

  const currentSummaryPayload = useMemo<BlackjackPeerState>(() => {
    const active = hands[activeHandIdx] ?? hands[0];
    const handCards = active ? active.cards : [];
    const total = active ? evaluateHand(active.cards, active.isSplit).total : 0;
    const bet =
      hands.length > 0 ? hands.reduce((sum, h) => sum + h.bet, 0) : pendingBet;
    const statusText =
      phase === 'betting'
        ? 'Bahis seçiyor'
        : phase === 'player'
          ? hands.length > 1
            ? `Bölünmüş El (${activeHandIdx + 1}/${hands.length})`
            : 'Kart oynuyor'
          : phase === 'dealer'
            ? 'Krupiye açıyor'
            : 'El tamamlandı';

    return {
      bet,
      balance,
      handCards,
      total,
      statusText,
      outcome: lastOutcome,
    };
  }, [hands, activeHandIdx, pendingBet, phase, balance, lastOutcome]);

  latestPayloadRef.current = currentSummaryPayload;

  useEffect(() => {
    if (!mp || !isConnected) {
      lastSentPayloadRef.current = '';
      return;
    }

    const serialized = JSON.stringify(currentSummaryPayload);
    if (serialized === lastSentPayloadRef.current) return;
    lastSentPayloadRef.current = serialized;

    mp.send({
      type: 'state',
      gameId: 'blackjack',
      payload: currentSummaryPayload,
    });
  }, [mp, isConnected, currentSummaryPayload]);

  useEffect(() => {
    if (!mp || !isConnected) {
      setPeerState(null);
      return;
    }

    const unsub = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== 'blackjack') return;
      if (msg.type === 'meta' && msg.payload && (msg.payload as { kind?: string }).kind === 'sync-request') {
        if (latestPayloadRef.current) {
          mp.send({
            type: 'state',
            gameId: 'blackjack',
            payload: latestPayloadRef.current,
          });
        }
        return;
      }
      if (msg.type === 'state' && msg.payload) {
        const p = msg.payload as Partial<BlackjackPeerState>;
        if (typeof p.balance !== 'number' || typeof p.bet !== 'number') return;
        setPeerState({
          bet: p.bet,
          balance: p.balance,
          handCards: Array.isArray(p.handCards) ? p.handCards : [],
          total: typeof p.total === 'number' ? p.total : 0,
          statusText: typeof p.statusText === 'string' ? p.statusText : 'Masada',
          outcome: typeof p.outcome === 'string' ? p.outcome : null,
        });
      }
    });

    mp.send({
      type: 'meta',
      gameId: 'blackjack',
      payload: { kind: 'sync-request' },
    });

    return unsub;
  }, [mp, isConnected]);

  const activeHand = hands[activeHandIdx];
  const canDouble =
    phase === 'player' &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    balance >= activeHand.bet;

  const canSplit =
    phase === 'player' &&
    hands.length === 1 &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    cardPoint(activeHand.cards[0]) === cardPoint(activeHand.cards[1]) &&
    balance >= activeHand.bet;

  const dealerVisibleScore = useMemo(() => {
    if (dealerCards.length === 0) return '';
    if (dealerHidden) {
      return `${cardPoint(dealerCards[0])} + ?`;
    }
    return formatScoreLabel(dealerCards, false);
  }, [dealerCards, dealerHidden]);

  return (
    <div className="min-h-dvh felt-table text-white flex flex-col safe-top safe-bottom">
      {/* Header */}
      <header className="w-full max-w-4xl mx-auto px-3 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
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
              Blackjack 21
            </h1>
            <p className="text-[10px] sm:text-xs text-emerald-200/75">
              Krupiye 16&apos;da çeker, 17&apos;de kalır • Blackjack 3:2
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isConnected && onOpenWifi && (
            <button
              type="button"
              onClick={onOpenWifi}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold transition cursor-pointer"
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>WiFi / Online</span>
            </button>
          )}
          <div
            key={balance}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 border border-amber-400/35 text-sm font-bold text-amber-300 animate-chip-bounce"
          >
            <Coins className="w-4 h-4" />
            <span className="tabular-nums">{balance}₺</span>
          </div>
          <button
            type="button"
            onClick={handleResetBalance}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium transition cursor-pointer"
            title="Bakiyeyi 1000₺ olarak sıfırla"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bakiyeyi Sıfırla</span>
          </button>
        </div>
      </header>

      {/* Main Casino Table */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 pb-5 flex flex-col justify-between gap-3">
        {/* Opponent Duel Strip */}
        {isConnected && mp && (
          <section className="rounded-xl bg-black/35 border border-sky-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="font-bold text-sky-200 truncate">
                Rakip Masası ({mp.peerName || 'Rakip'})
              </span>
              {peerState && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] text-emerald-100/90">
                  {peerState.statusText}
                </span>
              )}
            </div>

            {!peerState ? (
              <span className="text-white/60 text-[11px]">
                Rakip masası verisi bekleniyor...
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {/* Mini Cards & Total */}
                <div className="flex items-center gap-1">
                  {peerState.handCards.length > 0 ? (
                    <>
                      <div className="flex items-center gap-1">
                        {peerState.handCards.map((c, i) => (
                          <span
                            key={`${c.id}-${i}`}
                            className={`px-1.5 py-0.5 rounded bg-white/95 font-extrabold text-[11px] leading-none shadow-sm ${
                              isRedSuit(c.suit) ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {c.rank}
                            {suitSymbol(c.suit)}
                          </span>
                        ))}
                      </div>
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-black/50 border border-white/15 font-bold text-amber-300 tabular-nums">
                        {peerState.total}
                      </span>
                    </>
                  ) : (
                    <span className="text-white/50 text-[11px]">Kart bekleniyor</span>
                  )}
                </div>

                <span className="text-slate-200">
                  Bahis: <strong className="text-amber-300 tabular-nums">{peerState.bet}₺</strong>
                </span>
                <span className="text-slate-200">
                  Bakiye: <strong className="text-emerald-300 tabular-nums">{peerState.balance}₺</strong>
                </span>

                {peerState.outcome && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold text-[11px]">
                    Son El: {peerState.outcome}
                  </span>
                )}
              </div>
            )}
          </section>
        )}

        {/* Session Stats + Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/10 text-xs">
          <span className="text-amber-100 font-medium">{banner}</span>
          <div className="flex items-center gap-3 text-emerald-200/80">
            <span>El: {stats.played}</span>
            <span>Kazanç: {stats.won}</span>
            <span>BJ: {stats.blackjacks}</span>
          </div>
        </div>

        {/* Dealer Zone */}
        <section className="rounded-2xl bg-black/25 border border-white/10 p-3 sm:p-4 flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-200">
            <span>KRUPİYE</span>
            {dealerCards.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-black/45 border border-white/15 text-amber-300 font-bold">
                {dealerVisibleScore}
              </span>
            )}
          </div>

          {dealerCards.length === 0 ? (
            <div className="h-20 sm:h-26 flex items-center justify-center text-xs text-white/40">
              Kartlar dağıtılmayı bekliyor...
            </div>
          ) : (
            <div className="flex items-center justify-center flex-wrap gap-2">
              {dealerCards.map((card, idx) => (
                <PlayingCard
                  key={card.id}
                  card={card}
                  faceDown={dealerHidden && idx === 1}
                  className="animate-card-from-top"
                />
              ))}
            </div>
          )}
        </section>

        {/* Player Hands Zone */}
        <section className="rounded-2xl bg-black/25 border border-white/10 p-3 sm:p-4 flex flex-col items-center gap-3 min-h-[175px] justify-center">
          {hands.length === 0 ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="text-xs uppercase tracking-wider text-emerald-200/70">
                Mevcut Bahis
              </div>
              <div
                key={pendingBet}
                className="px-5 py-2 rounded-2xl bg-black/40 border border-amber-400/40 text-2xl font-extrabold text-amber-300 tabular-nums animate-chip-bounce"
              >
                {pendingBet}₺
              </div>
              {balance === 0 && (
                <button
                  type="button"
                  onClick={handleResetBalance}
                  className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Bakiye Bitti — 1000₺ Yenile
                </button>
              )}
            </div>
          ) : (
            <div
              className={`w-full grid gap-3 ${
                hands.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {hands.map((hand, idx) => {
                const isActive = phase === 'player' && idx === activeHandIdx;
                const scoreLabel = formatScoreLabel(hand.cards, hand.isSplit);
                const outcomeText = outcomeBadgeText(
                  hand.outcome,
                  hand.payout,
                  hand.bet
                );
                const outcomeColor =
                  hand.outcome === 'win' || hand.outcome === 'blackjack'
                    ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                    : hand.outcome === 'push'
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'bg-rose-500/25 border-rose-400/50 text-rose-200';

                return (
                  <div
                    key={hand.id}
                    className={`rounded-xl p-3 border transition flex flex-col items-center gap-2 ${
                      isActive
                        ? 'bg-emerald-950/60 border-amber-400 shadow-lg shadow-amber-500/10'
                        : 'bg-black/20 border-white/10'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-xs">
                      <span className="font-bold text-white/90">
                        {hands.length > 1 ? `El ${idx + 1}` : 'SENİN ELİN'}
                        {hand.doubled && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[10px]">
                            2x
                          </span>
                        )}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/15 font-bold text-amber-300">
                        {scoreLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 py-1">
                      {hand.cards.map((card) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          className="animate-card-from-bottom"
                        />
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                      <span
                        key={hand.bet}
                        className="px-2.5 py-0.5 rounded-full bg-black/35 text-slate-200 animate-chip-bounce"
                      >
                        Bahis: <strong className="text-amber-300">{hand.bet}₺</strong>
                      </span>
                      {outcomeText && (
                        <span
                          key={hand.outcome}
                          className={`px-2.5 py-0.5 rounded-full border font-bold animate-chip-bounce ${outcomeColor}`}
                        >
                          {outcomeText}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Controls Zone */}
        <section className="rounded-2xl bg-black/35 border border-white/15 p-3 sm:p-4">
          {phase === 'betting' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-3">
                {CHIP_VALUES.map((chip, idx) => {
                  const disabled = pendingBet + chip > balance;
                  return (
                    <button
                      key={chip}
                      type="button"
                      disabled={disabled}
                      onClick={() => setPendingBet((b) => Math.min(balance, b + chip))}
                      style={{ animationDelay: `${idx * 35}ms` }}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br ${CHIP_STYLES[chip]} border-4 border-dashed font-extrabold text-xs sm:text-sm shadow-lg hover:scale-105 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer flex items-center justify-center animate-chip-bounce`}
                    >
                      +{chip}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingBet(0)}
                  disabled={pendingBet === 0}
                  className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  Temizle
                </button>
                <button
                  type="button"
                  onClick={() => setPendingBet(balance)}
                  disabled={balance === 0 || pendingBet === balance}
                  className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  Tümü ({balance}₺)
                </button>
                <button
                  type="button"
                  onClick={handleDeal}
                  disabled={pendingBet <= 0 || pendingBet > balance}
                  className="col-span-1 sm:col-span-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Kart Dağıt ({pendingBet}₺)</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'player' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleHit}
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Kart Çek (Hit)</span>
              </button>
              <button
                type="button"
                onClick={handleStand}
                className="py-3 rounded-xl bg-rose-600 hover:bg-rose-500 font-bold text-sm shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Hand className="w-4 h-4" />
                <span>Kal (Stand)</span>
              </button>
              <button
                type="button"
                onClick={handleDouble}
                disabled={!canDouble}
                className="py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-35 disabled:cursor-not-allowed font-bold text-sm shadow-md transition cursor-pointer"
              >
                İkiye Katla (2x)
              </button>
              <button
                type="button"
                onClick={handleSplit}
                disabled={!canSplit}
                className="py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 disabled:cursor-not-allowed font-bold text-sm shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CopyPlus className="w-4 h-4" />
                <span>Böl (Split)</span>
              </button>
            </div>
          )}

          {phase === 'dealer' && (
            <div className="py-3 text-center text-sm font-semibold text-amber-200 animate-pulse">
              Krupiye oynuyor...
            </div>
          )}

          {phase === 'resolved' && (
            <div className="flex flex-col sm:flex-row gap-2">
              {balance === 0 ? (
                <button
                  type="button"
                  onClick={handleResetBalance}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm cursor-pointer"
                >
                  Bakiye Bitti — 1000₺ ile Devam Et
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNextRound}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold text-sm hover:brightness-105 transition cursor-pointer"
                >
                  Yeni El Oyna
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default BlackjackGame;
