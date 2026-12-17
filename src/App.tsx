import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Dices,
  Flame,
  Grid3X3,
  Home,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Palette,
  Spade,
  Wifi,
  Zap,
} from 'lucide-react';
import { GameId, OnlineRoom } from './types';
import { useMultiplayer } from './net/multiplayer';
import { WifiLobbyModal } from './components/WifiLobbyModal';
import { ThemePickerModal } from './components/ThemePickerModal';
import { ChatPanel } from './components/ChatPanel';
import { useTheme } from './theme/ThemeContext';
import { ThemeBackdrop } from './theme/ThemeBackdrop';
import { TavlaGame } from './games/tavla/TavlaGame';
import { DamaGame } from './games/dama/DamaGame';
import { ChessGame } from './games/chess/ChessGame';
import { SudokuGame } from './games/sudoku/SudokuGame';
import { CardsHub } from './games/cards/CardsHub';
import { LiarsBarGame } from './games/liarsbar/LiarsBarGame';

const PLAYER_NAME_STORAGE_KEY = 'tavla_wifi_player_name';

const STAGGER_STYLES = `
@keyframes studioStaggerIn {
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.animate-stagger {
  animation: studioStaggerIn 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  .animate-stagger {
    animation: none;
  }
}
`;

interface LobbyGameCard {
  id: GameId;
  title: string;
  description: string;
  tag: string;
}

const LOBBY_GAMES: LobbyGameCard[] = [
  {
    id: 'tavla',
    title: 'Türk Tavlası',
    description: 'Klasik 24 hane • Çift zar & Mars',
    tag: 'Online • WiFi • AI',
  },
  {
    id: 'dama',
    title: 'Türk Daması',
    description: '8×8 tahta • Yatay ve dikey uçan dama',
    tag: 'Online • WiFi • AI',
  },
  {
    id: 'chess',
    title: 'Satranç',
    description: 'Tam FIDE kuralları • Akıllı yapay zeka',
    tag: 'Online • WiFi • AI',
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    description: '4 zorluk • Kalem notları & WiFi yarış',
    tag: 'Tek Kişi • WiFi Düello',
  },
  {
    id: 'cards',
    title: 'Kart Oyunları',
    description: 'Pişti, Batak, Poker, Blackjack, Solitaire +3',
    tag: '8 Oyun • Online',
  },
  {
    id: 'liarsbar',
    title: "Liar's Bar",
    description: 'Yeraltı barı • Blöf & Rus ruleti',
    tag: '2 Oyuncu + 2 AI • Online',
  },
];

const GAME_SHORT_LABELS: Record<GameId, string> = {
  tavla: 'Tavla',
  dama: 'Dama',
  chess: 'Satranç',
  sudoku: 'Sudoku',
  cards: 'Kartlar',
  liarsbar: "Liar's Bar",
};

const VALID_GAME_IDS: GameId[] = ['tavla', 'dama', 'chess', 'sudoku', 'cards', 'liarsbar'];

function isValidGameId(value: string | null): value is GameId {
  return value !== null && (VALID_GAME_IDS as string[]).includes(value);
}

function readSavedPlayerName(): string {
  if (typeof window === 'undefined') return 'Oyuncu';
  try {
    const raw = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim().slice(0, 24) : 'Oyuncu';
  } catch {
    return 'Oyuncu';
  }
}

/** Custom geometric studio emblem combining a minimal die and crown-square crest. */
const StudioEmblem: React.FC<{ accent: string; highlight: string }> = ({
  accent,
  highlight,
}) => (
  <svg
    viewBox="0 0 28 28"
    className="w-5 h-5"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M8.5 7.5L11 4.5L14 7L17 4.5L19.5 7.5"
      stroke={highlight}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect
      x="6"
      y="9"
      width="16"
      height="15"
      rx="3.5"
      fill="rgba(255,255,255,0.06)"
      stroke="rgba(255,255,255,0.9)"
      strokeWidth="1.5"
    />
    <circle cx="10.5" cy="13.5" r="1.25" fill={highlight} />
    <circle cx="14" cy="16.5" r="1.35" fill={accent} />
    <circle cx="17.5" cy="19.5" r="1.25" fill={highlight} />
  </svg>
);

/** Handcrafted minimalist SVG miniature preview per game. */
const GameMiniature: React.FC<{
  gameId: GameId;
  accent: string;
  highlight: string;
}> = ({ gameId, accent, highlight }) => {
  switch (gameId) {
    case 'tavla':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <polygon points="10,5 21,5 15.5,24" fill={accent} fillOpacity="0.32" stroke={accent} strokeWidth="1.2" />
          <polygon points="27,5 38,5 32.5,24" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.45)" strokeWidth="1.1" />
          <circle cx="15.5" cy="30.5" r="5.5" fill={highlight} fillOpacity="0.9" stroke="rgba(15,23,42,0.75)" strokeWidth="1.2" />
          <circle cx="15.5" cy="30.5" r="2.6" stroke="rgba(15,23,42,0.5)" strokeWidth="0.9" />
          <circle cx="39" cy="29.5" r="5.5" fill="rgba(15,23,42,0.85)" stroke={accent} strokeWidth="1.3" />
          <circle cx="39" cy="29.5" r="2.6" stroke={accent} strokeOpacity="0.65" strokeWidth="0.9" />
        </svg>
      );
    case 'dama':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <rect x="12" y="4" width="32" height="32" rx="3" stroke="rgba(255,255,255,0.38)" strokeWidth="1.2" />
          <rect x="12" y="4" width="16" height="16" fill="rgba(255,255,255,0.09)" />
          <rect x="28" y="20" width="16" height="16" fill="rgba(255,255,255,0.09)" />
          <line x1="28" y1="4" x2="28" y2="36" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <line x1="12" y1="20" x2="44" y2="20" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <circle cx="28" cy="20" r="8" fill={accent} fillOpacity="0.28" stroke={highlight} strokeWidth="1.3" />
          <path
            d="M23.5 22.2L24.7 17.8L28 20L31.3 17.8L32.5 22.2H23.5Z"
            fill={highlight}
          />
        </svg>
      );
    case 'chess':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <path
            d="M19 33H37M21 29.5H35L33.5 23C34.8 19.5 34.4 13.5 30.8 10.2L29.5 7L26.5 9.4C23.4 9.7 20.5 12.1 19 15.6L21.5 17.2L25 15.8C24.8 18.8 23.2 21.3 21.5 24.5L21 29.5Z"
            fill={accent}
            fillOpacity="0.22"
            stroke="rgba(255,255,255,0.88)"
            strokeWidth="1.35"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="25.5" cy="12.2" r="1" fill={highlight} />
        </svg>
      );
    case 'sudoku':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <rect x="13" y="5" width="30" height="30" rx="2.5" stroke="rgba(255,255,255,0.72)" strokeWidth="1.25" />
          <line x1="23" y1="5" x2="23" y2="35" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="33" y1="5" x2="33" y2="35" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="13" y1="15" x2="43" y2="15" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="13" y1="25" x2="43" y2="25" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <circle cx="18" cy="10" r="1.7" fill={highlight} />
          <circle cx="28" cy="20" r="1.9" fill={accent} />
          <circle cx="38" cy="10" r="1.5" fill="rgba(255,255,255,0.65)" />
          <circle cx="28" cy="30" r="1.5" fill="rgba(255,255,255,0.65)" />
          <circle cx="38" cy="30" r="1.7" fill={highlight} />
        </svg>
      );
    case 'cards':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <g transform="rotate(-11 24 22)">
            <rect
              x="13"
              y="7"
              width="17"
              height="25"
              rx="2.5"
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.1"
            />
          </g>
          <g transform="rotate(8 32 21)">
            <rect
              x="24"
              y="6"
              width="18"
              height="26"
              rx="2.5"
              fill="rgba(15,23,42,0.86)"
              stroke={highlight}
              strokeWidth="1.25"
            />
            <path
              d="M33 14.5C30.8 17.2 28.6 18.8 28.6 21.1C28.6 22.6 29.8 23.6 31.1 23.6C32 23.6 32.6 23.1 33 22.4C33.4 23.1 34 23.6 34.9 23.6C36.2 23.6 37.4 22.6 37.4 21.1C37.4 18.8 35.2 17.2 33 14.5ZM33 22.6L31.7 25.6H34.3L33 22.6Z"
              fill={accent}
            />
          </g>
        </svg>
      );
    case 'liarsbar':
      return (
        <svg viewBox="0 0 56 40" className="w-12 h-9" fill="none" aria-hidden="true">
          <circle
            cx="20"
            cy="20"
            r="11.5"
            fill="rgba(15,23,42,0.85)"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="1.25"
          />
          <circle cx="20" cy="20" r="1.9" fill={highlight} />
          <circle cx="20" cy="13.4" r="2.1" fill={accent} stroke={highlight} strokeWidth="0.9" />
          <circle cx="25.7" cy="16.7" r="2.1" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <circle cx="25.7" cy="23.3" r="2.1" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <circle cx="20" cy="26.6" r="2.1" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <circle cx="14.3" cy="23.3" r="2.1" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <circle cx="14.3" cy="16.7" r="2.1" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
          <g transform="rotate(-7 38 20)">
            <rect
              x="31.5"
              y="9"
              width="13"
              height="20"
              rx="2"
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.42)"
              strokeWidth="1.05"
            />
          </g>
          <g transform="rotate(9 41.5 21)">
            <rect
              x="34.5"
              y="9.5"
              width="13.5"
              height="21"
              rx="2"
              fill="rgba(15,23,42,0.88)"
              stroke={highlight}
              strokeWidth="1.2"
            />
            <path d="M41.25 16.5L43.5 20L41.25 23.5L39 20Z" fill={accent} />
          </g>
        </svg>
      );
  }
};

export default function App() {
  const mp = useMultiplayer();
  const { theme } = useTheme();
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [quickMatching, setQuickMatching] = useState(false);
  const [joiningRoomCode, setJoiningRoomCode] = useState<string | null>(null);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  const savedName = (mp.myName && mp.myName.trim()) || readSavedPlayerName();
  const setPresenceContext = mp.setPresenceContext;

  useEffect(() => {
    setPresenceContext(savedName, activeGame ?? 'lobby');
  }, [setPresenceContext, savedName, activeGame]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const game = params.get('game');
    if (isValidGameId(game)) {
      setActiveGame(game);
    }
    if (room && /^\d{4}$/.test(room.trim())) {
      setWifiModalOpen(true);
    }
  }, []);

  const handleGameSync = useCallback((syncedGameId: string) => {
    if (isValidGameId(syncedGameId)) {
      setActiveGame(syncedGameId);
    }
  }, []);

  const openRooms: OnlineRoom[] = useMemo(() => {
    const byCode = new Map<string, OnlineRoom>();
    for (const r of mp.onlineRooms) {
      byCode.set(r.code, r);
    }
    for (const lan of mp.lanRooms) {
      if (!byCode.has(lan.code)) {
        byCode.set(lan.code, {
          code: lan.code,
          host: lan.host,
          gameId: lan.gameId,
          sameWifi: true,
          updatedAt: Date.now(),
        });
      }
    }
    return Array.from(byCode.values()).sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi));
  }, [mp.onlineRooms, mp.lanRooms]);

  const handleQuickMatch = async () => {
    const targetGame: GameId = activeGame ?? 'tavla';
    setLobbyError(null);
    setQuickMatching(true);
    try {
      await mp.quickMatch(targetGame, savedName);
      setActiveGame(targetGame);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Hızlı eşleşme başlatılamadı.');
    } finally {
      setQuickMatching(false);
    }
  };

  const handleQuickJoinRoom = async (room: OnlineRoom) => {
    setLobbyError(null);
    setJoiningRoomCode(room.code);
    try {
      await mp.joinRoom(room.code, savedName);
      if (isValidGameId(room.gameId)) {
        setActiveGame(room.gameId);
      }
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : `Oda ${room.code} bağlantısı kurulamadı.`);
    } finally {
      setJoiningRoomCode(null);
    }
  };

  const renderActiveGame = () => {
    const props = {
      mp,
      onBack: () => setActiveGame(null),
      onOpenWifi: () => setWifiModalOpen(true),
    };

    switch (activeGame) {
      case 'tavla':
        return <TavlaGame {...props} />;
      case 'dama':
        return <DamaGame {...props} />;
      case 'chess':
        return <ChessGame {...props} />;
      case 'sudoku':
        return <SudokuGame {...props} />;
      case 'cards':
        return <CardsHub {...props} />;
      case 'liarsbar':
        return <LiarsBarGame {...props} />;
      default:
        return null;
    }
  };

  const isConnected = mp.status === 'connected';
  const isWaiting = mp.status === 'waiting';

  return (
    <div className="relative min-h-dvh text-slate-100">
      <style>{STAGGER_STYLES}</style>
      <ThemeBackdrop />

      <div className="relative z-10 min-h-dvh flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 safe-top theme-header border-b">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/15 bg-black/25 shrink-0 transition-transform group-hover:scale-[1.03]"
                  style={{
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), 0 4px 12px -4px ${theme.board.accent}40`,
                  }}
                >
                  <StudioEmblem accent={theme.board.accent} highlight={theme.board.highlight} />
                </div>
                <span className="theme-title text-sm sm:text-base font-bold tracking-tight text-white truncate">
                  Oyun Merkezi
                </span>
              </button>

              {activeGame && (
                <button
                  type="button"
                  onClick={() => setActiveGame(null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/15 text-slate-100 border border-white/15 transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Oyunlar</span>
                </button>
              )}
            </div>

            {/* Header Actions: Tema + Sohbet + Lobi / WiFi */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                aria-label={`Tema: ${theme.name}`}
                title={`Tema (${theme.name})`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/15 text-white border border-white/15 transition cursor-pointer shrink-0"
              >
                <Palette
                  className="w-4 h-4 shrink-0"
                  style={{ color: theme.board.accent }}
                />
                <span className="hidden sm:inline">Tema</span>
              </button>

              <button
                type="button"
                onClick={() => setChatOpen((v) => !v)}
                aria-label="Sohbet"
                aria-expanded={chatOpen}
                title="Sohbet"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer shrink-0 ${
                  chatOpen
                    ? 'bg-white/20 text-white border border-white/30'
                    : isConnected
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
                }`}
              >
                <MessageCircle
                  className={`w-4 h-4 shrink-0 ${isConnected ? 'text-emerald-400' : ''}`}
                />
                <span className="hidden sm:inline">Sohbet</span>
              </button>

              <button
                type="button"
                onClick={() => setWifiModalOpen(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer shrink-0 ${
                  isConnected
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                    : isWaiting
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
                }`}
              >
                <Wifi className={`w-4 h-4 shrink-0 ${isConnected ? 'text-emerald-400' : ''}`} />
                {isConnected ? (
                  <span>Oda {mp.roomCode}</span>
                ) : isWaiting ? (
                  <span>Oda {mp.roomCode}</span>
                ) : (
                  <>
                    <span className="sm:hidden">Lobi</span>
                    <span className="hidden sm:inline">Lobi / WiFi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10">
          {activeGame ? (
            <div className="animate-pop">{renderActiveGame()}</div>
          ) : (
            <div className="space-y-6 animate-pop">
              {/* Calm & Functional Online & Same-WiFi Bar */}
              <section className="theme-surface p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-200 min-w-0">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Aynı WiFi:{' '}
                        <strong className="font-semibold text-white tabular-nums">
                          {mp.sameWifiCount}
                        </strong>
                      </span>
                    </span>
                    <span className="text-white/25" aria-hidden="true">
                      •
                    </span>
                    <span>
                      Online:{' '}
                      <strong className="font-semibold text-white tabular-nums">
                        {mp.onlineCount}
                      </strong>
                    </span>
                    {isConnected && (
                      <>
                        <span className="text-white/25" aria-hidden="true">
                          •
                        </span>
                        <span className="text-xs font-medium text-emerald-300">
                          Bağlı: {mp.peerName || 'Rakip'} (Oda {mp.roomCode})
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQuickMatch()}
                      disabled={quickMatching}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm shadow-sm transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                      style={{
                        backgroundColor: theme.board.highlight,
                        color: '#0f172a',
                      }}
                    >
                      {quickMatching ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Zap className="w-4 h-4" />
                      )}
                      <span>{quickMatching ? 'Eşleşiliyor…' : 'Hızlı Eşleş'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWifiModalOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-xs sm:text-sm bg-white/10 hover:bg-white/15 text-white border border-white/15 transition active:scale-[0.98] cursor-pointer"
                    >
                      <Wifi className="w-4 h-4" style={{ color: theme.board.accent }} />
                      <span>Odalar / Lobi</span>
                    </button>
                  </div>
                </div>

                {/* Single-row Joinable Rooms Strip */}
                {openRooms.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-0.5">
                    <span className="shrink-0 text-xs font-medium text-white/60">
                      Katılabileceğin Odalar:
                    </span>
                    {openRooms.map((room) => {
                      const gameLabel = isValidGameId(room.gameId)
                        ? GAME_SHORT_LABELS[room.gameId]
                        : room.gameId;
                      const joining = joiningRoomCode === room.code;
                      return (
                        <button
                          key={room.code}
                          type="button"
                          disabled={joining}
                          onClick={() => void handleQuickJoinRoom(room)}
                          title={`Oda #${room.code}`}
                          className="shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-black/25 hover:bg-white/12 text-white border border-white/12 transition cursor-pointer disabled:opacity-60"
                        >
                          {room.sameWifi && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                              title="Aynı WiFi"
                            />
                          )}
                          <span className="text-white/90">{room.host}</span>
                          <span className="text-white/35">•</span>
                          <span className="text-white/75">{gameLabel}</span>
                          <span className="text-white/35">•</span>
                          <span
                            className="font-semibold"
                            style={{ color: theme.board.highlight }}
                          >
                            {joining ? 'Katılıyor…' : 'Katıl'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {lobbyError && (
                  <div className="mt-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-1.5">
                    {lobbyError}
                  </div>
                )}
              </section>

              {/* Clean & Calm Games Grid */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {LOBBY_GAMES.map((game, index) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setActiveGame(game.id)}
                    className="theme-card animate-stagger group text-left p-6 cursor-pointer flex flex-col justify-between gap-6"
                    style={{ animationDelay: `${index * 45}ms` }}
                  >
                    <div className="space-y-4">
                      <div className="w-14 h-11 rounded-xl bg-black/20 border border-white/10 flex items-center justify-center transition-colors group-hover:border-white/20">
                        <GameMiniature
                          gameId={game.id}
                          accent={theme.board.accent}
                          highlight={theme.board.highlight}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="theme-title text-lg font-bold tracking-tight text-white">
                          {game.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300/80 leading-snug">
                          {game.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3.5 border-t border-white/10 text-xs">
                      <span className="font-medium text-white/65">{game.tag}</span>
                      <span
                        className="font-semibold group-hover:translate-x-0.5 transition-transform"
                        style={{ color: theme.board.highlight }}
                      >
                        Oyna →
                      </span>
                    </div>
                  </button>
                ))}
              </section>
            </div>
          )}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom theme-header border-t">
          <div className="grid grid-cols-7 h-15 px-1">
            <button
              type="button"
              onClick={() => setActiveGame(null)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === null ? '' : 'text-slate-400'
              }`}
              style={activeGame === null ? { color: theme.board.accent } : undefined}
            >
              <Home className="w-4 h-4" />
              <span>Lobi</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('tavla')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'tavla' ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <Dices className="w-4 h-4" />
              <span>Tavla</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('dama')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'dama' ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Dama</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('chess')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'chess' ? 'text-sky-400' : 'text-slate-400'
              }`}
            >
              <Crown className="w-4 h-4" />
              <span>Satranç</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('sudoku')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'sudoku' ? 'text-violet-400' : 'text-slate-400'
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
              <span>Sudoku</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('cards')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'cards' ? 'text-rose-400' : 'text-slate-400'
              }`}
            >
              <Spade className="w-4 h-4" />
              <span>Kartlar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('liarsbar')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                activeGame === 'liarsbar' ? 'text-orange-400' : 'text-slate-400'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>Liar&apos;s</span>
            </button>
          </div>
        </nav>

        {/* WiFi Lobby Modal */}
        <WifiLobbyModal
          open={wifiModalOpen}
          onClose={() => setWifiModalOpen(false)}
          mp={mp}
          currentGameId={activeGame ?? 'tavla'}
          onGameSync={handleGameSync}
        />

        {/* Theme Picker Modal */}
        <ThemePickerModal
          open={themeModalOpen}
          onClose={() => setThemeModalOpen(false)}
        />

        {/* Chat Panel */}
        <ChatPanel
          mp={mp}
          open={chatOpen}
          onOpenChange={setChatOpen}
          onOpenWifi={() => setWifiModalOpen(true)}
        />
      </div>
    </div>
  );
}
