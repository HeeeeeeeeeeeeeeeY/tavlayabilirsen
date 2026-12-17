import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  HelpCircle,
  MessageSquareQuote,
  RotateCcw,
  Settings2,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import './liarsbar.css';
import type { GameProps, NetMessage } from '../../types';
import {
  CHARACTER_PROFILES,
  type CharacterId,
  type CharacterMood,
  type LiarsBarSubMode,
  type LiarsDeckState,
  type LiarsMoveAction,
  type LiarsSyncState,
  type SeatPlayer,
} from './types';
import {
  callDeckLiar,
  chooseAiDeckAction,
  createInitialDeckState,
  finishDeckRoulette,
  playDeckCards,
  triggerDeckRoulette,
} from './liarsDeckEngine';
import {
  callDiceLiar,
  chooseAiDiceAction,
  createInitialDiceState,
  finishDiceRoulette,
  placeDiceBid,
  triggerDiceRoulette,
} from './liarsDiceEngine';
import {
  playCardFlip,
  playCardSlide,
  playCylinderSpin,
  playDiceShake,
  playDryClick,
  playGunshotBang,
  playLiarShout,
  playTableSlam,
  playVictoryChord,
} from './liarsAudio';
import {
  isLiarsMoveAction,
  isLiarsSyncState,
  LIARS_BAR_GAME_ID,
  sendLiarsMove,
  sendLiarsState,
} from './liarsNetSync';
import { BarEnvironment } from './components/BarEnvironment';
import { CharacterSeat } from './components/CharacterSeat';
import { CenterTable } from './components/CenterTable';
import { BarCard } from './components/BarCard';
import { BarDiceCup } from './components/BarDiceCup';
import { ActionControls } from './components/ActionControls';
import { RevolverOverlay } from './components/RevolverOverlay';
import { BarSetupOverlay } from './components/BarSetupOverlay';
import { BarRulesModal, QUICK_TAUNTS } from './components/BarRulesModal';

export interface LiarsBarGameProps extends GameProps {
  onBackToHub?: () => void;
}

interface SeatConfig {
  name: string;
  character: CharacterId;
  isHuman: boolean;
}

const CHARACTER_ORDER: readonly CharacterId[] = ['fox', 'boar', 'wolf', 'rabbit'];
const AI_THINK_DELAY_MS = 900;
const REVEAL_TO_ROULETTE_DELAY_MS = 1900;
const ROULETTE_RESULT_SOUND_DELAY_MS = 1700;
const TABLE_SHAKE_DURATION_MS = 480;
const EMOTE_CLEAR_DELAY_MS = 2600;
const MAX_SELECTED_CARDS = 3;

function buildOfflineSeatConfigs(playerName: string, myCharacter: CharacterId): SeatConfig[] {
  const aiChars = CHARACTER_ORDER.filter((char) => char !== myCharacter);
  return [
    { name: playerName, character: myCharacter, isHuman: true },
    ...aiChars.map((char) => ({
      name: CHARACTER_PROFILES[char].name,
      character: char,
      isHuman: false,
    })),
  ];
}

function buildWifiSeatConfigs(
  hostName: string,
  guestName: string,
  hostCharacter: CharacterId,
  guestCharacter: CharacterId,
): SeatConfig[] {
  const aiChars = CHARACTER_ORDER.filter(
    (char) => char !== hostCharacter && char !== guestCharacter,
  );
  const ai1 = aiChars[0] ?? 'boar';
  const ai2 = aiChars[1] ?? 'wolf';

  return [
    { name: hostName, character: hostCharacter, isHuman: true },
    { name: CHARACTER_PROFILES[ai1].name, character: ai1, isHuman: false },
    { name: guestName, character: guestCharacter, isHuman: true },
    { name: CHARACTER_PROFILES[ai2].name, character: ai2, isHuman: false },
  ];
}

function createSyncState(subMode: LiarsBarSubMode, seatConfigs: SeatConfig[]): LiarsSyncState {
  return {
    subMode,
    deck: createInitialDeckState(seatConfigs),
    dice: createInitialDiceState(seatConfigs),
    ts: Date.now(),
  };
}

function updateSeatEmote(
  seats: SeatPlayer[],
  seatIndex: number,
  speech: string | undefined,
  mood?: CharacterMood,
): SeatPlayer[] {
  return seats.map((seat) => {
    if (seat.seatIndex !== seatIndex || !seat.isAlive) {
      return seat;
    }
    return {
      ...seat,
      speech,
      mood: mood ?? seat.mood,
    };
  });
}

function applyEmoteToSyncState(
  prev: LiarsSyncState,
  seatIndex: number,
  text: string | undefined,
  mood?: CharacterMood,
): LiarsSyncState {
  return {
    ...prev,
    deck: {
      ...prev.deck,
      seats: updateSeatEmote(prev.deck.seats, seatIndex, text, mood),
    },
    dice: {
      ...prev.dice,
      seats: updateSeatEmote(prev.dice.seats, seatIndex, text, mood),
    },
    ts: Date.now(),
  };
}

function updateWifiCharactersInState(
  prev: LiarsSyncState,
  hostName: string,
  guestName: string,
  hostCharacter: CharacterId,
  guestCharacter: CharacterId,
): LiarsSyncState {
  const configs = buildWifiSeatConfigs(hostName, guestName, hostCharacter, guestCharacter);
  const canReassignAi =
    prev.deck.round <= 1 &&
    prev.deck.lastPlay === null &&
    prev.dice.round <= 1 &&
    prev.dice.currentBid === null;

  const mapSeats = (seats: SeatPlayer[]): SeatPlayer[] =>
    seats.map((seat, idx) => {
      const cfg = configs[idx];
      if (!cfg) return seat;
      if (idx === 0 || idx === 2 || canReassignAi) {
        return {
          ...seat,
          name: cfg.name,
          character: cfg.character,
          isHuman: cfg.isHuman,
        };
      }
      return seat;
    });

  return {
    ...prev,
    deck: { ...prev.deck, seats: mapSeats(prev.deck.seats) },
    dice: { ...prev.dice, seats: mapSeats(prev.dice.seats) },
    ts: Date.now(),
  };
}

export const LiarsBarGame: React.FC<LiarsBarGameProps> = ({
  mp,
  onBack,
  onOpenWifi,
  onBackToHub,
}) => {
  const isWifiConnected = mp.status === 'connected';
  const isAuthority = !isWifiConnected || mp.isHost;
  const mySeat = isWifiConnected && !mp.isHost ? 2 : 0;

  const myDisplayName = mp.myName.trim() || 'Sen';
  const peerDisplayName = mp.peerName.trim() || 'Rakip';

  const [setupOpen, setSetupOpen] = useState<boolean>(true);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [subMode, setSubMode] = useState<LiarsBarSubMode>('deck');
  const [hostCharacter, setHostCharacter] = useState<CharacterId>('fox');
  const [guestCharacter, setGuestCharacter] = useState<CharacterId>('rabbit');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [completedRouletteId, setCompletedRouletteId] = useState<number | null>(null);
  const [tableShake, setTableShake] = useState<boolean>(false);

  const [syncState, setSyncState] = useState<LiarsSyncState>(() =>
    createSyncState('deck', buildOfflineSeatConfigs('Sen', 'fox')),
  );

  const syncStateRef = useRef<LiarsSyncState>(syncState);
  syncStateRef.current = syncState;

  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const subModeRef = useRef<LiarsBarSubMode>(subMode);
  subModeRef.current = subMode;

  const hostCharRef = useRef<CharacterId>(hostCharacter);
  hostCharRef.current = hostCharacter;

  const guestCharRef = useRef<CharacterId>(guestCharacter);
  guestCharRef.current = guestCharacter;

  const setupOpenRef = useRef<boolean>(setupOpen);
  setupOpenRef.current = setupOpen;

  const shakeTimerRef = useRef<number | null>(null);
  const emoteTimerRef = useRef<number | null>(null);
  const wasWifiConnectedRef = useRef<boolean>(isWifiConnected);
  const awaitingHostStartRef = useRef<boolean>(false);

  const triggerTableShake = useCallback(() => {
    setTableShake(false);
    window.requestAnimationFrame(() => {
      setTableShake(true);
    });
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setTableShake(false);
      shakeTimerRef.current = null;
    }, TABLE_SHAKE_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      if (emoteTimerRef.current !== null) {
        window.clearTimeout(emoteTimerRef.current);
      }
    };
  }, []);

  const commitSyncState = useCallback(
    (next: LiarsSyncState) => {
      syncStateRef.current = next;
      setSyncState(next);
      if (mp.status === 'connected' && mp.isHost) {
        sendLiarsState(mp, next, 2);
      }
    },
    [mp],
  );

  const buildCurrentSeatConfigs = useCallback(
    (hostCharOverride?: CharacterId, guestCharOverride?: CharacterId): SeatConfig[] => {
      const hChar = hostCharOverride ?? hostCharRef.current;
      const gChar = guestCharOverride ?? guestCharRef.current;
      if (mp.status === 'connected') {
        const hostName = mp.isHost ? myDisplayName : peerDisplayName;
        const guestName = mp.isHost ? peerDisplayName : myDisplayName;
        return buildWifiSeatConfigs(hostName, guestName, hChar, gChar);
      }
      return buildOfflineSeatConfigs(myDisplayName, hChar);
    },
    [mp.status, mp.isHost, myDisplayName, peerDisplayName],
  );

  const startNewGame = useCallback(
    (modeOverride?: LiarsBarSubMode) => {
      const targetMode = modeOverride ?? subModeRef.current;
      const configs = buildCurrentSeatConfigs();
      const next = createSyncState(targetMode, configs);
      setSubMode(targetMode);
      setSelectedCardIds([]);
      setCompletedRouletteId(null);
      setSetupOpen(false);
      commitSyncState(next);
      if (targetMode === 'dice') {
        playDiceShake(soundEnabledRef.current);
      }
    },
    [buildCurrentSeatConfigs, commitSyncState],
  );

  const scheduleEmoteClear = useCallback(
    (seatIndex: number, text: string) => {
      if (emoteTimerRef.current !== null) {
        window.clearTimeout(emoteTimerRef.current);
      }
      emoteTimerRef.current = window.setTimeout(() => {
        emoteTimerRef.current = null;
        const current = syncStateRef.current;
        const activeModeSeats =
          current.subMode === 'deck' ? current.deck.seats : current.dice.seats;
        const target = activeModeSeats[seatIndex];
        if (!target || !target.isAlive || target.speech !== text) {
          return;
        }
        const phase = current.subMode === 'deck' ? current.deck.phase : current.dice.phase;
        if (phase !== 'playing') {
          return;
        }
        const isTurnSeat =
          (current.subMode === 'deck' ? current.deck.turnSeat : current.dice.turnSeat) ===
          seatIndex;
        const cleared = applyEmoteToSyncState(
          current,
          seatIndex,
          undefined,
          isTurnSeat ? 'thinking' : 'idle',
        );
        commitSyncState(cleared);
      }, EMOTE_CLEAR_DELAY_MS);
    },
    [commitSyncState],
  );

  // Sync WiFi connection transitions (Host initializes shared 4-seat table; Guest sends character choice)
  useEffect(() => {
    const wasConnected = wasWifiConnectedRef.current;
    wasWifiConnectedRef.current = isWifiConnected;

    if (!wasConnected && isWifiConnected) {
      setSelectedCardIds([]);
      setCompletedRouletteId(null);
      if (mp.isHost) {
        const configs = buildWifiSeatConfigs(
          myDisplayName,
          peerDisplayName,
          hostCharRef.current,
          guestCharRef.current,
        );
        const next = createSyncState(subModeRef.current, configs);
        if (setupOpenRef.current) {
          syncStateRef.current = next;
          setSyncState(next);
        } else {
          commitSyncState(next);
        }
      } else {
        awaitingHostStartRef.current = true;
        sendLiarsMove(mp, {
          kind: 'select-character',
          seatIndex: 2,
          character: guestCharRef.current,
        });
      }
    } else if (wasConnected && !isWifiConnected) {
      awaitingHostStartRef.current = false;
    }
  }, [isWifiConnected, mp, myDisplayName, peerDisplayName, commitSyncState]);

  // Subscribe to incoming WiFi messages
  useEffect(() => {
    const unsubscribe = mp.subscribe((msg: NetMessage) => {
      if (msg.gameId !== LIARS_BAR_GAME_ID) {
        return;
      }

      if (!mp.isHost && msg.type === 'state' && isLiarsSyncState(msg.payload)) {
        const incoming = msg.payload;
        syncStateRef.current = incoming;
        setSyncState(incoming);
        setSubMode(incoming.subMode);

        const activeTurn =
          incoming.subMode === 'deck' ? incoming.deck.turnSeat : incoming.dice.turnSeat;
        const activePhase =
          incoming.subMode === 'deck' ? incoming.deck.phase : incoming.dice.phase;
        if (activeTurn !== 2 || activePhase !== 'playing') {
          setSelectedCardIds([]);
        }

        const guestSeatChar = incoming.deck.seats[2]?.character;
        if (guestSeatChar) {
          setGuestCharacter(guestSeatChar);
        }

        if (awaitingHostStartRef.current) {
          awaitingHostStartRef.current = false;
          setSetupOpen(false);
        }
        return;
      }

      if (mp.isHost && msg.type === 'move' && isLiarsMoveAction(msg.payload)) {
        const action: LiarsMoveAction = msg.payload;
        const current = syncStateRef.current;

        switch (action.kind) {
          case 'play-cards': {
            if (
              current.subMode !== 'deck' ||
              current.deck.phase !== 'playing' ||
              current.deck.turnSeat !== 2
            ) {
              return;
            }
            const nextDeck = playDeckCards(current.deck, 2, action.cardIds);
            if (nextDeck !== current.deck) {
              commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
            }
            return;
          }

          case 'call-liar': {
            if (current.subMode === 'deck') {
              if (current.deck.phase !== 'playing' || current.deck.turnSeat !== 2) {
                return;
              }
              const nextDeck = callDeckLiar(current.deck);
              if (nextDeck !== current.deck) {
                commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
              }
            } else {
              if (current.dice.phase !== 'playing' || current.dice.turnSeat !== 2) {
                return;
              }
              const nextDice = callDiceLiar(current.dice);
              if (nextDice !== current.dice) {
                commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
              }
            }
            return;
          }

          case 'bid-dice': {
            if (
              current.subMode !== 'dice' ||
              current.dice.phase !== 'playing' ||
              current.dice.turnSeat !== 2
            ) {
              return;
            }
            const nextDice = placeDiceBid(current.dice, 2, action.count, action.face);
            if (nextDice !== current.dice) {
              commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
            }
            return;
          }

          case 'emote': {
            const seatIdx = action.seatIndex === 2 ? 2 : 0;
            const next = applyEmoteToSyncState(current, seatIdx, action.text, action.mood);
            commitSyncState(next);
            scheduleEmoteClear(seatIdx, action.text);
            return;
          }

          case 'select-character': {
            if (action.seatIndex !== 2) return;
            setGuestCharacter(action.character);
            const next = updateWifiCharactersInState(
              current,
              myDisplayName,
              peerDisplayName,
              hostCharRef.current,
              action.character,
            );
            if (setupOpenRef.current) {
              syncStateRef.current = next;
              setSyncState(next);
            } else {
              commitSyncState(next);
            }
            return;
          }

          case 'restart': {
            startNewGame(action.subMode);
            return;
          }
        }
      }
    });

    return unsubscribe;
  }, [mp, myDisplayName, peerDisplayName, commitSyncState, scheduleEmoteClear, startNewGame]);

  const activeSubMode = syncState.subMode;
  const activeDeck = syncState.deck;
  const activeDice = syncState.dice;
  const activePhase = activeSubMode === 'deck' ? activeDeck.phase : activeDice.phase;
  const activeSeats = activeSubMode === 'deck' ? activeDeck.seats : activeDice.seats;
  const activeTurnSeat = activeSubMode === 'deck' ? activeDeck.turnSeat : activeDice.turnSeat;
  const activeRoulette = activeSubMode === 'deck' ? activeDeck.roulette : activeDice.roulette;
  const activeWinnerSeat =
    activeSubMode === 'deck' ? activeDeck.winnerSeat : activeDice.winnerSeat;

  const displayedRoulette =
    activeRoulette !== null && activeRoulette.id !== completedRouletteId
      ? activeRoulette
      : null;

  const showGameOverOverlay = activePhase === 'gameover' && displayedRoulette === null;

  // Audio & visual cues driven by state transitions (for offline, Host, and Guest)
  const prevPhaseRef = useRef<LiarsDeckState['phase']>(activePhase);
  const prevDeckPlayKeyRef = useRef<string>('init');
  const prevDiceBidKeyRef = useRef<string>('init');
  const prevDiceRoundRef = useRef<number>(activeDice.round);
  const prevRouletteSoundIdRef = useRef<number | null>(null);
  const prevGameOverShownRef = useRef<boolean>(false);

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = activePhase;

    if (activePhase === 'revealing' && prevPhase !== 'revealing') {
      playLiarShout(soundEnabledRef.current);
      playTableSlam(soundEnabledRef.current);
      triggerTableShake();

      const flipTimer = window.setTimeout(() => {
        if (activeSubMode === 'deck') {
          playCardFlip(soundEnabledRef.current);
        } else {
          playDiceShake(soundEnabledRef.current);
        }
      }, 180);
      return () => window.clearTimeout(flipTimer);
    }
    return undefined;
  }, [activePhase, activeSubMode, triggerTableShake]);

  useEffect(() => {
    const playKey = activeDeck.lastPlay
      ? `${activeDeck.round}-${activeDeck.lastPlay.seatIndex}-${activeDeck.lastPlay.cards.map((c) => c.id).join(',')}`
      : 'none';
    const prevKey = prevDeckPlayKeyRef.current;
    prevDeckPlayKeyRef.current = playKey;

    if (
      prevKey !== 'init' &&
      playKey !== 'none' &&
      playKey !== prevKey &&
      activeSubMode === 'deck' &&
      activeDeck.phase === 'playing'
    ) {
      playCardSlide(soundEnabledRef.current);
    }
  }, [activeSubMode, activeDeck.round, activeDeck.lastPlay, activeDeck.phase]);

  useEffect(() => {
    const bidKey = activeDice.currentBid
      ? `${activeDice.round}-${activeDice.currentBid.seatIndex}-${activeDice.currentBid.count}-${activeDice.currentBid.face}`
      : 'none';
    const prevKey = prevDiceBidKeyRef.current;
    prevDiceBidKeyRef.current = bidKey;

    if (
      prevKey !== 'init' &&
      bidKey !== 'none' &&
      bidKey !== prevKey &&
      activeSubMode === 'dice' &&
      activeDice.phase === 'playing'
    ) {
      playDiceShake(soundEnabledRef.current);
    }
  }, [activeSubMode, activeDice.round, activeDice.currentBid, activeDice.phase]);

  useEffect(() => {
    const prevRound = prevDiceRoundRef.current;
    prevDiceRoundRef.current = activeDice.round;

    if (activeSubMode === 'dice' && activeDice.round > prevRound && !setupOpen) {
      playDiceShake(soundEnabledRef.current);
    }
  }, [activeSubMode, activeDice.round, setupOpen]);

  useEffect(() => {
    if (activeRoulette === null) {
      prevRouletteSoundIdRef.current = null;
      if (completedRouletteId !== null) {
        setCompletedRouletteId(null);
      }
    }
  }, [activeRoulette, completedRouletteId]);

  useEffect(() => {
    if (!displayedRoulette) {
      return undefined;
    }
    if (prevRouletteSoundIdRef.current === displayedRoulette.id) {
      return undefined;
    }
    prevRouletteSoundIdRef.current = displayedRoulette.id;

    playCylinderSpin(soundEnabledRef.current);

    const outcomeTimer = window.setTimeout(() => {
      if (displayedRoulette.fatal) {
        playGunshotBang(soundEnabledRef.current);
        triggerTableShake();
      } else {
        playDryClick(soundEnabledRef.current);
      }
    }, ROULETTE_RESULT_SOUND_DELAY_MS);

    return () => {
      window.clearTimeout(outcomeTimer);
    };
  }, [displayedRoulette, triggerTableShake]);

  useEffect(() => {
    const wasShown = prevGameOverShownRef.current;
    prevGameOverShownRef.current = showGameOverOverlay;
    if (showGameOverOverlay && !wasShown) {
      playVictoryChord(soundEnabledRef.current);
    }
  }, [showGameOverOverlay]);

  // Authority timer 1: AI turns (900ms think delay)
  useEffect(() => {
    if (!isAuthority || setupOpen || activePhase !== 'playing') {
      return undefined;
    }

    const activeSeat = activeSeats[activeTurnSeat];
    if (!activeSeat || !activeSeat.isAlive || activeSeat.isHuman) {
      return undefined;
    }

    const aiTimer = window.setTimeout(() => {
      const current = syncStateRef.current;
      if (current.subMode === 'deck') {
        if (current.deck.phase !== 'playing') return;
        const seat = current.deck.seats[current.deck.turnSeat];
        if (!seat || !seat.isAlive || seat.isHuman) return;

        const aiAction = chooseAiDeckAction(current.deck);
        const nextDeck =
          aiAction.kind === 'call-liar'
            ? callDeckLiar(current.deck)
            : playDeckCards(current.deck, current.deck.turnSeat, aiAction.cardIds);

        if (nextDeck !== current.deck) {
          commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
        }
      } else {
        if (current.dice.phase !== 'playing') return;
        const seat = current.dice.seats[current.dice.turnSeat];
        if (!seat || !seat.isAlive || seat.isHuman) return;

        const aiAction = chooseAiDiceAction(current.dice);
        const nextDice =
          aiAction.kind === 'call-liar'
            ? callDiceLiar(current.dice)
            : placeDiceBid(current.dice, current.dice.turnSeat, aiAction.count, aiAction.face);

        if (nextDice !== current.dice) {
          commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
        }
      }
    }, AI_THINK_DELAY_MS);

    return () => {
      window.clearTimeout(aiTimer);
    };
  }, [
    isAuthority,
    setupOpen,
    activePhase,
    activeSeats,
    activeTurnSeat,
    activeSubMode,
    activeDeck.round,
    activeDeck.lastPlay,
    activeDice.round,
    activeDice.currentBid,
    commitSyncState,
  ]);

  // Authority timer 2: 1.9s after revealing -> trigger Russian Roulette
  useEffect(() => {
    if (!isAuthority || activePhase !== 'revealing') {
      return undefined;
    }

    const revealTimer = window.setTimeout(() => {
      const current = syncStateRef.current;
      if (current.subMode === 'deck') {
        if (current.deck.phase !== 'revealing') return;
        const nextDeck = triggerDeckRoulette(current.deck);
        if (nextDeck !== current.deck) {
          commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
        }
      } else {
        if (current.dice.phase !== 'revealing') return;
        const nextDice = triggerDiceRoulette(current.dice);
        if (nextDice !== current.dice) {
          commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
        }
      }
    }, REVEAL_TO_ROULETTE_DELAY_MS);

    return () => {
      window.clearTimeout(revealTimer);
    };
  }, [isAuthority, activePhase, activeSubMode, commitSyncState]);

  const handleRouletteComplete = useCallback(() => {
    const current = syncStateRef.current;
    const roulette =
      current.subMode === 'deck' ? current.deck.roulette : current.dice.roulette;
    if (roulette) {
      setCompletedRouletteId(roulette.id);
    }

    if (!isAuthority) {
      return;
    }

    if (current.subMode === 'deck') {
      if (current.deck.phase === 'roulette') {
        const nextDeck = finishDeckRoulette(current.deck);
        commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
      }
    } else if (current.dice.phase === 'roulette') {
      const nextDice = finishDiceRoulette(current.dice);
      commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
    }
  }, [isAuthority, commitSyncState]);

  const isMyTurn =
    !setupOpen &&
    activePhase === 'playing' &&
    activeTurnSeat === mySeat &&
    Boolean(activeSeats[mySeat]?.isAlive);

  const canCallLiar =
    activeSubMode === 'deck' ? activeDeck.lastPlay !== null : activeDice.currentBid !== null;

  const myHand = activeDeck.hands[mySeat] ?? [];
  const myDice = activeDice.diceHands[mySeat] ?? [];
  const mySeatPlayer = activeSeats[mySeat] ?? null;

  const totalDiceInPlay = useMemo(
    () =>
      activeDice.seats.reduce(
        (sum, seat) => sum + (seat.isAlive ? (activeDice.diceHands[seat.seatIndex]?.length ?? 0) : 0),
        0,
      ),
    [activeDice.seats, activeDice.diceHands],
  );

  const handleToggleCard = useCallback(
    (cardId: string) => {
      if (!isMyTurn || activeSubMode !== 'deck') return;
      setSelectedCardIds((prev) => {
        if (prev.includes(cardId)) {
          return prev.filter((id) => id !== cardId);
        }
        if (prev.length >= MAX_SELECTED_CARDS) {
          return prev;
        }
        return [...prev, cardId];
      });
    },
    [isMyTurn, activeSubMode],
  );

  const handlePlayCards = useCallback(() => {
    if (!isMyTurn || activeSubMode !== 'deck') return;
    if (selectedCardIds.length < 1 || selectedCardIds.length > MAX_SELECTED_CARDS) return;

    const cardIdsToPlay = [...selectedCardIds];
    setSelectedCardIds([]);

    if (!isAuthority) {
      sendLiarsMove(mp, { kind: 'play-cards', cardIds: cardIdsToPlay });
      return;
    }

    const current = syncStateRef.current;
    const nextDeck = playDeckCards(current.deck, mySeat, cardIdsToPlay);
    if (nextDeck !== current.deck) {
      commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
    }
  }, [isMyTurn, activeSubMode, selectedCardIds, isAuthority, mp, mySeat, commitSyncState]);

  const handleCallLiar = useCallback(() => {
    if (!isMyTurn || !canCallLiar) return;
    setSelectedCardIds([]);

    if (!isAuthority) {
      sendLiarsMove(mp, { kind: 'call-liar' });
      return;
    }

    const current = syncStateRef.current;
    if (current.subMode === 'deck') {
      const nextDeck = callDeckLiar(current.deck);
      if (nextDeck !== current.deck) {
        commitSyncState({ ...current, deck: nextDeck, ts: Date.now() });
      }
    } else {
      const nextDice = callDiceLiar(current.dice);
      if (nextDice !== current.dice) {
        commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
      }
    }
  }, [isMyTurn, canCallLiar, isAuthority, mp, commitSyncState]);

  const handlePlaceBid = useCallback(
    (count: number, face: number) => {
      if (!isMyTurn || activeSubMode !== 'dice') return;

      if (!isAuthority) {
        sendLiarsMove(mp, { kind: 'bid-dice', count, face });
        return;
      }

      const current = syncStateRef.current;
      const nextDice = placeDiceBid(current.dice, mySeat, count, face);
      if (nextDice !== current.dice) {
        commitSyncState({ ...current, dice: nextDice, ts: Date.now() });
      }
    },
    [isMyTurn, activeSubMode, isAuthority, mp, mySeat, commitSyncState],
  );

  const handleSendEmote = useCallback(
    (text: string, mood?: CharacterMood) => {
      if (!mySeatPlayer?.isAlive) return;

      if (!isAuthority) {
        setSyncState((prev) => applyEmoteToSyncState(prev, mySeat, text, mood));
        sendLiarsMove(mp, { kind: 'emote', seatIndex: mySeat, text, mood });
        return;
      }

      const next = applyEmoteToSyncState(syncStateRef.current, mySeat, text, mood);
      commitSyncState(next);
      scheduleEmoteClear(mySeat, text);
    },
    [mySeatPlayer?.isAlive, isAuthority, mySeat, mp, commitSyncState, scheduleEmoteClear],
  );

  const handleSelectCharacter = useCallback(
    (char: CharacterId) => {
      if (isWifiConnected && !mp.isHost) {
        setGuestCharacter(char);
        sendLiarsMove(mp, { kind: 'select-character', seatIndex: 2, character: char });
        return;
      }

      setHostCharacter(char);
      if (isWifiConnected && mp.isHost) {
        const next = updateWifiCharactersInState(
          syncStateRef.current,
          myDisplayName,
          peerDisplayName,
          char,
          guestCharRef.current,
        );
        commitSyncState(next);
      }
    },
    [isWifiConnected, mp, myDisplayName, peerDisplayName, commitSyncState],
  );

  const handleSetupStart = useCallback(() => {
    if (isWifiConnected && !mp.isHost) {
      awaitingHostStartRef.current = false;
      setSetupOpen(false);
      sendLiarsMove(mp, {
        kind: 'select-character',
        seatIndex: 2,
        character: guestCharRef.current,
      });
      if (subModeRef.current !== syncStateRef.current.subMode || activePhase === 'gameover') {
        sendLiarsMove(mp, { kind: 'restart', subMode: subModeRef.current });
      }
      return;
    }

    startNewGame(subModeRef.current);
  }, [isWifiConnected, mp, activePhase, startNewGame]);

  const handleRestartMatch = useCallback(() => {
    if (isWifiConnected && !mp.isHost) {
      sendLiarsMove(mp, { kind: 'restart', subMode: activeSubMode });
      return;
    }
    startNewGame(activeSubMode);
  }, [isWifiConnected, mp, activeSubMode, startNewGame]);

  // Seat rotation relative to viewer: bottom = mySeat, left = +1, top = +2, right = +3
  const bottomSeatIdx = mySeat;
  const leftSeatIdx = (mySeat + 1) % 4;
  const topSeatIdx = (mySeat + 2) % 4;
  const rightSeatIdx = (mySeat + 3) % 4;

  const getSeatItemCount = (seatIndex: number): number =>
    activeSubMode === 'deck'
      ? (activeDeck.hands[seatIndex]?.length ?? 0)
      : (activeDice.diceHands[seatIndex]?.length ?? 0);

  const itemLabel: 'Kart' | 'Zar' = activeSubMode === 'deck' ? 'Kart' : 'Zar';

  const topSeat = activeSeats[topSeatIdx];
  const leftSeat = activeSeats[leftSeatIdx];
  const rightSeat = activeSeats[rightSeatIdx];
  const bottomSeat = activeSeats[bottomSeatIdx];

  const rouletteTargetPlayer = displayedRoulette
    ? (activeSeats[displayedRoulette.targetSeat] ?? null)
    : null;

  const winnerPlayer =
    activeWinnerSeat !== null ? (activeSeats[activeWinnerSeat] ?? null) : null;
  const didIWin = winnerPlayer !== null && winnerPlayer.seatIndex === mySeat;

  const handleBack = onBackToHub ?? onBack;
  const mySetupCharacter = isWifiConnected && !mp.isHost ? guestCharacter : hostCharacter;
  const diceHighlightFace = activeDice.reveal?.bid.face ?? activeDice.currentBid?.face ?? null;

  return (
    <div className="mx-auto w-full max-w-6xl px-2 py-2 sm:px-4 sm:py-3">
      <BarEnvironment
        intense={activePhase === 'revealing' || activePhase === 'roulette'}
        shake={tableShake}
      >
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-black/45 px-3 py-2.5 backdrop-blur-md sm:px-5">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400/50 hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Geri</span>
            </button>

            <div className="flex items-center gap-2">
              <div className="lb-neon-flicker flex items-center gap-1.5 rounded-lg border border-orange-500/45 bg-orange-950/50 px-2.5 py-1">
                <Flame className="h-4 w-4 text-orange-400" />
                <span className="font-serif text-sm font-black tracking-[0.14em] text-amber-100 uppercase sm:text-base">
                  Liar&apos;s Bar
                </span>
              </div>

              <span className="hidden rounded-full border border-amber-400/25 bg-black/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-300/90 sm:inline-flex">
                {activeSubMode === 'deck' ? "Liar's Deck" : "Liar's Dice"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isWifiConnected && (
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-950/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 md:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {mp.isHost ? 'Host' : 'Misafir'} · {peerDisplayName}
              </span>
            )}

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
              title={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-100 transition hover:border-amber-400/50 hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-stone-400" />}
            </button>

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              aria-label="Oyun kuralları"
              title="Kurallar"
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-amber-100 transition hover:border-amber-400/50 hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Kurallar</span>
            </button>

            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              aria-label="Kurulum ve karakter seçimi"
              title="Kurulum & Karakter"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400/50 hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <Settings2 className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Kurulum</span>
            </button>

            <button
              type="button"
              onClick={onOpenWifi}
              aria-label="WiFi / Online Masa"
              title="WiFi / Online"
              className={`relative inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
                isWifiConnected
                  ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/50'
                  : 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:border-amber-400/65 hover:bg-amber-500/20'
              }`}
            >
              <Wifi className="h-4 w-4" />
              <span className="hidden sm:inline">{isWifiConnected ? 'Bağlı' : 'WiFi'}</span>
            </button>
          </div>
        </header>

        {/* Main 4-Seat Bar Arena */}
        <main className="flex flex-1 flex-col justify-between gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
          {/* Top Opponent Seat */}
          <div className="flex justify-center">
            {topSeat && (
              <CharacterSeat
                seat={topSeat}
                isTurn={activePhase === 'playing' && activeTurnSeat === topSeatIdx}
                position="top"
                itemCount={getSeatItemCount(topSeatIdx)}
                itemLabel={itemLabel}
                compact
              />
            )}
          </div>

          {/* Middle Row: Left Seat + CenterTable + Right Seat */}
          <div className="grid grid-cols-2 items-center gap-2.5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
            <div className="order-1 flex justify-start md:order-1">
              {leftSeat && (
                <CharacterSeat
                  seat={leftSeat}
                  isTurn={activePhase === 'playing' && activeTurnSeat === leftSeatIdx}
                  position="left"
                  itemCount={getSeatItemCount(leftSeatIdx)}
                  itemLabel={itemLabel}
                  compact
                />
              )}
            </div>

            <div className="order-3 col-span-2 w-full md:order-2 md:col-span-1">
              <CenterTable subMode={activeSubMode} deck={activeDeck} dice={activeDice} />
            </div>

            <div className="order-2 flex justify-end md:order-3">
              {rightSeat && (
                <CharacterSeat
                  seat={rightSeat}
                  isTurn={activePhase === 'playing' && activeTurnSeat === rightSeatIdx}
                  position="right"
                  itemCount={getSeatItemCount(rightSeatIdx)}
                  itemLabel={itemLabel}
                  compact
                />
              )}
            </div>
          </div>

          {/* Bottom Player Zone: Seat + Hand/Dice + Controls + Emotes */}
          <div className="flex flex-col items-center gap-3">
            {/* My Seat & Private Hand / Dice Cup */}
            <div className="flex w-full max-w-4xl flex-col items-center justify-center gap-3 lg:flex-row lg:items-end lg:justify-between">
              {bottomSeat && (
                <div className="shrink-0">
                  <CharacterSeat
                    seat={bottomSeat}
                    isTurn={activePhase === 'playing' && activeTurnSeat === bottomSeatIdx}
                    isMe
                    position="bottom"
                    itemCount={getSeatItemCount(bottomSeatIdx)}
                    itemLabel={itemLabel}
                    compact
                  />
                </div>
              )}

              <div className="flex flex-1 flex-col items-center justify-center">
                {activeSubMode === 'deck' ? (
                  mySeatPlayer?.isAlive ? (
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase">
                        {isMyTurn
                          ? 'Elindeki Kartlar (1–3 adet seç)'
                          : 'Elindeki Kartlar'}
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5">
                        {myHand.length > 0 ? (
                          myHand.map((card) => (
                            <BarCard
                              key={card.id}
                              card={card}
                              selected={selectedCardIds.includes(card.id)}
                              disabled={!isMyTurn}
                              onClick={() => handleToggleCard(card.id)}
                            />
                          ))
                        ) : (
                          <span className="rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-xs font-medium text-stone-400">
                            Elinde kart kalmadı
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/35 px-4 py-2.5 text-xs font-semibold text-red-200">
                      <Skull className="h-4 w-4 text-red-400" />
                      <span>Elendin — masanın sonucunu izliyorsun</span>
                    </div>
                  )
                ) : mySeatPlayer?.isAlive ? (
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold tracking-wider text-amber-200/75 uppercase">
                      Senin Zar Kupan
                    </span>
                    <BarDiceCup
                      dice={myDice}
                      isMine
                      revealed={activePhase === 'revealing' || activePhase === 'roulette'}
                      currentBid={activeDice.currentBid}
                      highlightFace={diceHighlightFace}
                    />
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/35 px-4 py-2.5 text-xs font-semibold text-red-200">
                    <Skull className="h-4 w-4 text-red-400" />
                    <span>Elendin — zarlarını kaybettin</span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Controls */}
            {mySeatPlayer?.isAlive && activePhase !== 'gameover' && (
              <ActionControls
                subMode={activeSubMode}
                isMyTurn={isMyTurn}
                canCallLiar={canCallLiar}
                tableRank={activeDeck.tableRank}
                selectedCardCount={selectedCardIds.length}
                currentBid={activeDice.currentBid}
                totalDiceInPlay={totalDiceInPlay}
                onPlayCards={handlePlayCards}
                onCallLiar={handleCallLiar}
                onPlaceBid={handlePlaceBid}
              />
            )}

            {/* Quick Taunts / Emote Bar */}
            <div
              aria-label="Hızlı Sataşmalar"
              className="flex w-full max-w-3xl flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-900/35 bg-black/45 px-2.5 py-2"
            >
              <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-semibold text-amber-300/80">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sataş:</span>
              </span>
              {QUICK_TAUNTS.map((taunt) => (
                <button
                  key={taunt.text}
                  type="button"
                  disabled={!mySeatPlayer?.isAlive}
                  onClick={() => handleSendEmote(taunt.text, taunt.mood)}
                  className="rounded-full border border-amber-500/25 bg-stone-900/85 px-2.5 py-1 text-[11px] font-medium text-amber-100/90 transition hover:border-amber-400/60 hover:bg-amber-950/60 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {taunt.text}
                </button>
              ))}
            </div>
          </div>
        </main>
      </BarEnvironment>

      {/* Russian Roulette Overlay */}
      <RevolverOverlay
        event={displayedRoulette}
        targetPlayer={rouletteTargetPlayer}
        onComplete={handleRouletteComplete}
      />

      {/* Setup / Character & Mode Selection Overlay */}
      <BarSetupOverlay
        open={setupOpen}
        selectedCharacter={mySetupCharacter}
        subMode={subMode}
        isWifiConnected={isWifiConnected}
        peerName={peerDisplayName}
        onSelectCharacter={handleSelectCharacter}
        onSelectSubMode={setSubMode}
        onStart={handleSetupStart}
        onOpenWifi={onOpenWifi}
      />

      {/* Rules Modal */}
      <BarRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* Game Over Winner Celebration Overlay */}
      {showGameOverOverlay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Oyun Bitti"
        >
          <div className="relative flex w-full max-w-md flex-col items-center rounded-3xl border border-amber-500/50 bg-gradient-to-b from-[#241315] via-[#150c0e] to-[#0a0607] px-6 py-7 text-center shadow-[0_28px_90px_rgba(0,0,0,0.95)]">
            <div
              className={`mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border ${
                didIWin
                  ? 'border-amber-300/60 bg-amber-500/20 text-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.45)]'
                  : 'border-red-400/40 bg-red-950/50 text-red-300'
              }`}
            >
              {didIWin ? <Trophy className="h-8 w-8" /> : <Crown className="h-8 w-8" />}
            </div>

            <span className="text-[11px] font-bold tracking-[0.22em] text-amber-300/85 uppercase">
              {didIWin ? 'MASANIN TEK GALİBİ SENSİN!' : 'MASA SONUÇLANDI'}
            </span>

            <h2 className="mt-1 font-serif text-2xl font-black text-amber-50 sm:text-3xl">
              {winnerPlayer ? `${winnerPlayer.name} Kazandı!` : 'Oyun Bitti'}
            </h2>

            {winnerPlayer && (
              <p className="mt-1.5 text-xs font-medium text-amber-200/80 sm:text-sm">
                {CHARACTER_PROFILES[winnerPlayer.character].name} (&ldquo;
                {CHARACTER_PROFILES[winnerPlayer.character].title}&rdquo;) hayatta kalan son kişi!
              </p>
            )}

            <div className="mt-4 w-full rounded-xl border border-white/10 bg-black/45 px-4 py-2.5 text-xs text-stone-300">
              {activeSubMode === 'deck' ? activeDeck.statusText : activeDice.statusText}
            </div>

            <div className="mt-6 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={handleRestartMatch}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 px-5 py-3 text-sm font-black text-stone-950 shadow-[0_10px_28px_-6px_rgba(245,158,11,0.65)] transition hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Tekrar Oyna</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-white/5 px-3 py-2.5 text-xs font-semibold text-amber-100 transition hover:border-amber-400/65 hover:bg-white/10 cursor-pointer"
                >
                  <Settings2 className="h-4 w-4 text-amber-300" />
                  <span>Mod / Karakter</span>
                </button>

                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-stone-200 transition hover:border-white/30 hover:bg-white/10 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Lobiye Dön</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiarsBarGame;
