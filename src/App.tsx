import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Dices,
  Grid3X3,
  Home,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Palette,
  SlidersHorizontal,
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
import { THEMES } from './theme/themes';
import { ThemeBackdrop } from './theme/ThemeBackdrop';
import { TavlaGame } from './games/tavla/TavlaGame';
import { DamaGame } from './games/dama/DamaGame';
import { ChessGame } from './games/chess/ChessGame';
import { SudokuGame } from './games/sudoku/SudokuGame';
import { CardsHub } from './games/cards/CardsHub';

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
  subtitle: string;
  badge: string;
  modes: string;
  ruleSummary: string;
}

const LOBBY_GAMES: LobbyGameCard[] = [
  {
    id: 'tavla',
    title: 'Türk Tavlası',
    subtitle: '24 Hane • 15 Pul • Vido Küpsüz',
    badge: 'Klasik',
    modes: 'AI • 2 Kişi • WiFi',
    ruleSummary:
      'Çift zarda 4 hamle, tek pul kırma (bar), büyük zar zorunluluğu ve Mars (2 puan) kurallarıyla klasik Türk tavlası.',
  },
  {
    id: 'dama',
    title: 'Türk Daması',
    subtitle: '8×8 • Yatay/Dikey • Uçan Dama',
    badge: 'Strateji',
    modes: 'AI • 2 Kişi • WiFi',
    ruleSummary:
      'İleri, sağa ve sola ortogonal hareket; anında taş kaldırmalı zorunlu en çok taş yeme kuralı ve kale gibi uçan Dama.',
  },
  {
    id: 'chess',
    title: 'Satranç',
    subtitle: 'Tam FIDE Kuralları • Alpha-Beta AI',
    badge: 'FIDE',
    modes: 'AI • 2 Kişi • WiFi',
    ruleSummary:
      'Kısa/uzun rok, geçerken alma (en passant), piyon terfisi, mat, pat, 3 tekrar ve 50 hamle kurallarıyla eksiksiz satranç.',
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    subtitle: '4 Zorluk • Not Modu • WiFi Yarış',
    badge: 'Zeka',
    modes: 'Tek Kişi • WiFi Düello',
    ruleSummary:
      'Benzersiz çözümlü 9×9 bulmacalar, kalem notları, ipucu ve aynı WiFi üzerinde canlı ilerleme yüzdeli eşzamanlı yarış.',
  },
  {
    id: 'cards',
    title: 'Kart Oyunları Merkezi',
    subtitle: 'Pişti, Batak, Pis Yedili, Poker, Blackjack, Solitaire +2',
    badge: '8 Oyun',
    modes: 'AI • Tek Kişi • WiFi',
    ruleSummary:
      'Pişti, İhaleli/Koz Maça Batak, Pis Yedili, Blackjack 21, Texas Hold’em Poker, Klondike Solitaire, Savaş ve Hafıza.',
  },
];

const GAME_SHORT_LABELS: Record<GameId, string> = {
  tavla: 'Tavla',
  dama: 'Dama',
  chess: 'Satranç',
  sudoku: 'Sudoku',
  cards: 'Kartlar',
};

const VALID_GAME_IDS: GameId[] = ['tavla', 'dama', 'chess', 'sudoku', 'cards'];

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
  }
};

export default function App() {
  const mp = useMultiplayer();
  const { theme, themeId, setTheme } = useTheme();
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
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveGame(null)}
              className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/20 bg-black/30 shadow-sm shrink-0 transition-transform group-hover:scale-[1.03]"
                style={{
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 4px 12px -4px ${theme.board.accent}44`,
                }}
              >
                <StudioEmblem accent={theme.board.accent} highlight={theme.board.highlight} />
              </div>
              <div className="min-w-0">
                <h1 className="theme-title text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate">
                  Oyun Merkezi
                </h1>
                <p
                  className="text-[11px] hidden sm:block truncate opacity-85"
                  style={{ color: theme.board.highlight }}
                >
                  Tavla • Dama • Satranç • Sudoku • 8 Kart Oyunu
                </p>
              </div>
            </button>

            {/* Desktop Quick Nav */}
            <nav className="hidden md:flex items-center gap-0.5 lg:gap-1">
              <button
                type="button"
                onClick={() => setActiveGame(null)}
                className={`px-2 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  activeGame === null
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                Ana Lobi
              </button>
              {LOBBY_GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGame(g.id)}
                  className={`px-2 lg:px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    activeGame === g.id
                      ? 'text-white'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                  style={
                    activeGame === g.id
                      ? {
                          backgroundColor: `${theme.board.accent}33`,
                          boxShadow: `inset 0 0 0 1px ${theme.board.accent}88`,
                        }
                      : undefined
                  }
                >
                  {g.id === 'cards' ? 'Kartlar (8)' : g.title.replace('Türk ', '')}
                </button>
              ))}
            </nav>

            {/* Header Actions: Theme + Chat + WiFi */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                aria-label={`Tema: ${theme.name}`}
                title={`Tema Stüdyosu (${theme.name})`}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition cursor-pointer shrink-0"
              >
                <Palette
                  className="w-4 h-4 shrink-0"
                  style={{ color: theme.board.accent }}
                />
                <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                  <span
                    className="w-2.5 h-2.5 rounded-full ring-1 ring-black/50"
                    style={{ backgroundColor: theme.board.accent }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full ring-1 ring-black/50"
                    style={{ backgroundColor: theme.board.highlight }}
                  />
                </span>
                <span className="hidden sm:inline text-white/65 font-medium">Tema:</span>
                <span className="max-w-[74px] sm:max-w-none truncate">{theme.shortName}</span>
              </button>

              <button
                type="button"
                onClick={() => setChatOpen((v) => !v)}
                aria-label="Sohbet"
                aria-expanded={chatOpen}
                title="Sohbet"
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 ${
                  isConnected
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 shadow-sm shadow-emerald-500/20'
                    : chatOpen
                    ? 'bg-white/20 text-white border border-white/30'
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
                className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 ${
                  isConnected
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 shadow-sm shadow-emerald-500/20'
                    : isWaiting
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
                }`}
              >
                <Wifi className={`w-4 h-4 ${isConnected ? 'text-emerald-400' : ''}`} />
                {isConnected ? (
                  <span>Oda {mp.roomCode}</span>
                ) : isWaiting ? (
                  <span>Bekliyor ({mp.roomCode})</span>
                ) : (
                  <>
                    <span className="sm:hidden">WiFi</span>
                    <span className="hidden sm:inline">WiFi Eşleş</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 pb-24 md:pb-8">
          {activeGame ? (
            <div className="animate-pop">{renderActiveGame()}</div>
          ) : (
            <div className="space-y-5 animate-pop">
              {/* Functional Live Online & Same-WiFi Lobby Bar */}
              <section className="theme-surface p-4 sm:p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                        Canlı Stüdyo Lobisi
                      </span>
                      {isConnected && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Bağlı: {mp.peerName || 'Rakip'} ({mp.roomCode})
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs sm:text-sm font-medium text-slate-200">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                          aria-hidden="true"
                        />
                        <span>
                          Aynı WiFi:{' '}
                          <strong className="text-white tabular-nums">{mp.sameWifiCount}</strong>
                        </span>
                      </span>
                      <span className="text-white/25" aria-hidden="true">
                        •
                      </span>
                      <span>
                        Online:{' '}
                        <strong className="text-white tabular-nums">{mp.onlineCount}</strong>
                      </span>
                      <span className="text-white/25" aria-hidden="true">
                        •
                      </span>
                      <span>
                        Açık Oda:{' '}
                        <strong className="text-white tabular-nums">{mp.onlineRooms.length}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQuickMatch()}
                      disabled={quickMatching}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-md transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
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
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold text-xs sm:text-sm bg-white/10 hover:bg-white/15 text-white border border-white/15 transition active:scale-[0.98] cursor-pointer"
                    >
                      <Wifi className="w-4 h-4" style={{ color: theme.board.accent }} />
                      <span>Online / WiFi Lobi</span>
                    </button>
                  </div>
                </div>

                {/* Instant Join Strip for Open Same-WiFi / Online Rooms */}
                {openRooms.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto pb-0.5">
                    <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-white/55">
                      Hemen Katıl:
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
                          className="shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-black/30 hover:bg-white/12 text-white border border-white/12 transition cursor-pointer disabled:opacity-60"
                        >
                          {room.sameWifi && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                              title="Aynı WiFi"
                            />
                          )}
                          <span className="font-semibold text-white">{gameLabel}</span>
                          <span className="text-white/60">• {room.host}</span>
                          <span
                            className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-white/10"
                            style={{ color: theme.board.highlight }}
                          >
                            {joining ? '...' : `#${room.code}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {lobbyError && (
                  <div className="mt-2.5 text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-1.5">
                    {lobbyError}
                  </div>
                )}

                {/* 8-Theme Quick Switcher Strip */}
                <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-white/75">
                      <Palette
                        className="w-3.5 h-3.5"
                        style={{ color: theme.board.accent }}
                      />
                      <span className="font-semibold text-white">Atmosfer Seç</span>
                      <span className="hidden sm:inline text-white/55">
                        — {theme.name}: {theme.tagline}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setThemeModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Tema Stüdyosu</span>
                    </button>
                  </div>

                  <div
                    className="flex items-center gap-2 overflow-x-auto sm:flex-wrap pb-1 sm:pb-0"
                    role="group"
                    aria-label="Hızlı tema seçici"
                  >
                    {THEMES.map((t) => {
                      const active = t.id === themeId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTheme(t.id)}
                          aria-pressed={active}
                          className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? 'text-white shadow-md'
                              : 'bg-black/25 hover:bg-white/10 text-white/80 border-white/15'
                          }`}
                          style={
                            active
                              ? {
                                  backgroundColor: `${t.board.accent}2e`,
                                  borderColor: t.board.accent,
                                  boxShadow: `0 0 0 1px ${t.board.accent}66`,
                                }
                              : undefined
                          }
                        >
                          <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                            <span
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-white/30"
                              style={{ backgroundColor: t.swatches[0] }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40"
                              style={{ backgroundColor: t.board.accent }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-black/40"
                              style={{ backgroundColor: t.board.highlight }}
                            />
                          </span>
                          <span>{t.shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Games Grid */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {LOBBY_GAMES.map((game, index) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setActiveGame(game.id)}
                    className="theme-card animate-stagger group text-left p-5 cursor-pointer flex flex-col justify-between gap-4"
                    style={{ animationDelay: `${index * 55}ms` }}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="px-2 py-1.5 rounded-xl bg-black/25 border border-white/10 flex items-center justify-center transition-colors group-hover:border-white/20">
                          <GameMiniature
                            gameId={game.id}
                            accent={theme.board.accent}
                            highlight={theme.board.highlight}
                          />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide bg-white/[0.06] text-slate-200 border border-white/12">
                          {game.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="theme-title text-lg font-bold tracking-tight text-white">
                          {game.title}
                        </h3>
                        <p className="text-xs font-medium text-slate-300/90 mt-0.5">
                          {game.subtitle}
                        </p>
                      </div>

                      <p className="text-xs text-slate-300/75 leading-relaxed">
                        {game.ruleSummary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                      <span className="font-medium" style={{ color: theme.board.accent }}>
                        {game.modes}
                      </span>
                      <span className="font-bold text-white group-hover:translate-x-0.5 transition-transform">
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
          <div className="grid grid-cols-6 h-15 px-1">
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
