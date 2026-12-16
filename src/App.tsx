import React, { useEffect, useState } from 'react';
import {
  Crown,
  Dices,
  Grid3X3,
  Home,
  LayoutGrid,
  MessageCircle,
  Palette,
  SlidersHorizontal,
  Smartphone,
  Spade,
  Sparkles,
  Users,
  Wifi,
} from 'lucide-react';
import { GameId } from './types';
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

interface LobbyGameCard {
  id: GameId;
  title: string;
  subtitle: string;
  badge: string;
  modes: string;
  ruleSummary: string;
  accent: string;
  icon: React.ReactNode;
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
    accent: 'from-amber-500/25 to-orange-600/15 border-amber-500/35',
    icon: <Dices className="w-6 h-6 text-amber-400" />,
  },
  {
    id: 'dama',
    title: 'Türk Daması',
    subtitle: '8×8 • Yatay/Dikey • Uçan Dama',
    badge: 'Strateji',
    modes: 'AI • 2 Kişi • WiFi',
    ruleSummary:
      'İleri, sağa ve sola ortogonal hareket; anında taş kaldırmalı zorunlu en çok taş yeme kuralı ve kale gibi uçan Dama.',
    accent: 'from-emerald-500/25 to-teal-600/15 border-emerald-500/35',
    icon: <LayoutGrid className="w-6 h-6 text-emerald-400" />,
  },
  {
    id: 'chess',
    title: 'Satranç',
    subtitle: 'Tam FIDE Kuralları • Alpha-Beta AI',
    badge: 'FIDE',
    modes: 'AI • 2 Kişi • WiFi',
    ruleSummary:
      'Kısa/uzun rok, geçerken alma (en passant), piyon terfisi, mat, pat, 3 tekrar ve 50 hamle kurallarıyla eksiksiz satranç.',
    accent: 'from-sky-500/25 to-indigo-600/15 border-sky-500/35',
    icon: <Crown className="w-6 h-6 text-sky-400" />,
  },
  {
    id: 'sudoku',
    title: 'Sudoku',
    subtitle: '4 Zorluk • Not Modu • WiFi Yarış',
    badge: 'Zeka',
    modes: 'Tek Kişi • WiFi Düello',
    ruleSummary:
      'Benzersiz çözümlü 9×9 bulmacalar, kalem notları, ipucu ve aynı WiFi üzerinde canlı ilerleme yüzdeli eşzamanlı yarış.',
    accent: 'from-violet-500/25 to-purple-600/15 border-violet-500/35',
    icon: <Grid3X3 className="w-6 h-6 text-violet-400" />,
  },
  {
    id: 'cards',
    title: 'Kart Oyunları Merkezi',
    subtitle: 'Pişti, Batak, Pis Yedili, Poker, Blackjack, Solitaire +2',
    badge: '8 Oyun',
    modes: 'AI • Tek Kişi • WiFi',
    ruleSummary:
      'Pişti, İhaleli/Koz Maça Batak, Pis Yedili, Blackjack 21, Texas Hold’em Poker, Klondike Solitaire, Savaş ve Hafıza.',
    accent: 'from-rose-500/25 to-pink-600/15 border-rose-500/35',
    icon: <Spade className="w-6 h-6 text-rose-400" />,
  },
];

const VALID_GAME_IDS: GameId[] = ['tavla', 'dama', 'chess', 'sudoku', 'cards'];

function isValidGameId(value: string | null): value is GameId {
  return value !== null && (VALID_GAME_IDS as string[]).includes(value);
}

export default function App() {
  const mp = useMultiplayer();
  const { theme, themeId, setTheme } = useTheme();
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [wifiModalOpen, setWifiModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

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

  const handleGameSync = (syncedGameId: string) => {
    if (isValidGameId(syncedGameId)) {
      setActiveGame(syncedGameId);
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
                className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg ring-1 ring-white/25 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${theme.board.accent}, ${theme.board.feltBg})`,
                }}
              >
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="theme-title text-sm sm:text-base font-bold tracking-tight text-white leading-tight truncate">
                  Oyun Merkezi
                </h1>
                <p
                  className="text-[11px] hidden sm:block truncate"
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
            <div className="space-y-6 animate-pop">
              {/* Hero Banner */}
              <section className="theme-surface relative overflow-hidden p-5 sm:p-7">
                <div
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-20"
                  style={{ backgroundColor: theme.board.accent }}
                  aria-hidden="true"
                />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <div
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
                      style={{
                        backgroundColor: `${theme.board.accent}1f`,
                        borderColor: `${theme.board.accent}55`,
                        color: theme.board.highlight,
                      }}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Android • iOS • PC Web &amp; PWA</span>
                    </div>
                    <h2 className="theme-title text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                      Tüm Klasik Masa &amp; Kart Oyunları Tek Çatıda
                    </h2>
                    <p className="text-sm text-slate-200/85 leading-relaxed">
                      Yapay zekaya karşı oyna, aynı cihazda 2 kişi kapış veya{' '}
                      <strong className="text-white">aynı WiFi üzerinden</strong> 4 haneli oda
                      kodu / QR ile arkadaşınla anında eşleş.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setWifiModalOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm shadow-lg transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
                      style={{
                        backgroundColor: theme.board.highlight,
                        color: '#0f172a',
                      }}
                    >
                      <Users className="w-4 h-4" />
                      {isConnected
                        ? `Bağlı: ${mp.peerName || 'Rakip'} (${mp.roomCode})`
                        : 'Aynı WiFi’da Oda Kur / Katıl'}
                    </button>
                  </div>
                </div>

                {/* 8-Theme Quick Switcher Strip */}
                <div className="relative z-10 mt-5 pt-4 border-t border-white/10 space-y-2.5">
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
                {LOBBY_GAMES.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setActiveGame(game.id)}
                    className="theme-card group text-left p-5 cursor-pointer flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-11 h-11 rounded-xl bg-gradient-to-br ${game.accent} border flex items-center justify-center`}
                        >
                          {game.icon}
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-slate-200 border border-white/10">
                          {game.badge}
                        </span>
                      </div>
                      <div>
                        <h3 className="theme-title text-lg font-bold text-white transition-colors">
                          {game.title}
                        </h3>
                        <p className="text-xs font-medium text-slate-300/90 mt-0.5">
                          {game.subtitle}
                        </p>
                      </div>
                      <p className="text-xs text-slate-300/80 leading-relaxed">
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
