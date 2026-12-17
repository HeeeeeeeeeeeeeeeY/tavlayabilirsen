import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Crown,
  Layers,
  LucideIcon,
  Play,
  Skull,
  Sparkles,
  Spade,
  Swords,
  Wifi,
} from 'lucide-react';
import { GameProps } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import { LiarsBarGame } from '../liarsbar/LiarsBarGame';
import { PistiGame } from './PistiGame';
import { BatakGame } from './BatakGame';
import { PisYediliGame } from './PisYediliGame';
import { WarGame } from './WarGame';
import { MemoryGame } from './MemoryGame';
import { BlackjackGame } from './BlackjackGame';
import { PokerGame } from './PokerGame';
import { SolitaireGame } from './SolitaireGame';

type CardGameId =
  | 'liarsbar'
  | 'pisti'
  | 'batak'
  | 'pisyedili'
  | 'blackjack'
  | 'poker'
  | 'solitaire'
  | 'war'
  | 'memory';

type GameCategory = 'turkish' | 'casino';
type CategoryFilterId = 'all' | GameCategory;

interface CardGameMeta {
  id: CardGameId;
  title: string;
  description: string;
  category: GameCategory;
  players: string;
  wifi: boolean;
  suitBadge: string;
  icon: LucideIcon;
}

const CARD_GAMES: readonly CardGameMeta[] = [
  {
    id: 'liarsbar',
    title: "Liar's Bar",
    description: 'Tilki, Domuz, Kurt ve Tavşan ile blöf & Rus ruleti!',
    category: 'casino',
    players: '2 Oyuncu + 2 AI • Online',
    wifi: true,
    suitBadge: '★',
    icon: Skull,
  },
  {
    id: 'pisti',
    title: 'Pişti',
    description: 'Aynı kartla yerdekileri topla, Vale ile süpür.',
    category: 'turkish',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♥',
    icon: Sparkles,
  },
  {
    id: 'batak',
    title: 'Batak',
    description: 'İhaleli veya koz maça ile el kazan, rakipleri batır.',
    category: 'turkish',
    players: '2 Oyuncu + 2 AI • Online',
    wifi: true,
    suitBadge: '♠',
    icon: Spade,
  },
  {
    id: 'pisyedili',
    title: 'Pis Yedili',
    description: 'Renk ya da sayı eşleştirerek elindeki kartları ilk bitir.',
    category: 'turkish',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♦',
    icon: Crown,
  },
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    description: "21'i geçmeden krupiyeyi yen, çiplerini katla.",
    category: 'casino',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♣',
    icon: Sparkles,
  },
  {
    id: 'poker',
    title: "Texas Hold'em Poker",
    description: '2 kapalı ve 5 ortak kartla en güçlü 5’li eli kur.',
    category: 'casino',
    players: '2 Oyuncu + 2 AI • Online',
    wifi: true,
    suitBadge: '♠',
    icon: Crown,
  },
  {
    id: 'solitaire',
    title: 'Klondike Solitaire',
    description: "7 sütunlu klasik sabır oyunu, As'tan Papaz'a sırala.",
    category: 'casino',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♥',
    icon: Layers,
  },
  {
    id: 'war',
    title: 'Savaş (War)',
    description: 'Yüksek kartı açarak masayı al, eşitlikte düello yap.',
    category: 'casino',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♦',
    icon: Swords,
  },
  {
    id: 'memory',
    title: 'Hafıza Eşleştirme',
    description: 'Kapalı kartların yerini hatırla, aynı çiftleri bul.',
    category: 'casino',
    players: 'Online • WiFi • AI / Solo',
    wifi: true,
    suitBadge: '♣',
    icon: Brain,
  },
];

const CATEGORY_FILTERS: ReadonlyArray<{ id: CategoryFilterId; label: string }> = [
  { id: 'all', label: 'Tümü (9)' },
  { id: 'turkish', label: 'Türk Oyunları' },
  { id: 'casino', label: 'Casino & Klasik' },
];

export const CardsHub: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
  const { theme } = useTheme();
  const [activeCardGame, setActiveCardGame] = useState<CardGameId | null>(null);
  const [category, setCategory] = useState<CategoryFilterId>('all');

  const filteredGames = useMemo(() => {
    if (category === 'all') return CARD_GAMES;
    return CARD_GAMES.filter((game) => game.category === category);
  }, [category]);

  const handleBackToHub = () => setActiveCardGame(null);

  if (activeCardGame === 'liarsbar') {
    return (
      <LiarsBarGame
        mp={mp}
        onBack={onBack}
        onBackToHub={() => setActiveCardGame(null)}
        onOpenWifi={onOpenWifi}
      />
    );
  }
  if (activeCardGame === 'pisti') {
    return (
      <PistiGame mp={mp} onBackToHub={handleBackToHub} onOpenWifi={onOpenWifi} />
    );
  }
  if (activeCardGame === 'batak') {
    return (
      <BatakGame mp={mp} onBackToHub={handleBackToHub} onOpenWifi={onOpenWifi} />
    );
  }
  if (activeCardGame === 'pisyedili') {
    return (
      <PisYediliGame
        mp={mp}
        onBackToHub={handleBackToHub}
        onOpenWifi={onOpenWifi}
      />
    );
  }
  if (activeCardGame === 'blackjack') {
    return (
      <BlackjackGame
        mp={mp}
        onBackToHub={handleBackToHub}
        onOpenWifi={onOpenWifi}
      />
    );
  }
  if (activeCardGame === 'poker') {
    return (
      <PokerGame mp={mp} onBackToHub={handleBackToHub} onOpenWifi={onOpenWifi} />
    );
  }
  if (activeCardGame === 'solitaire') {
    return (
      <SolitaireGame
        mp={mp}
        onBackToHub={handleBackToHub}
        onOpenWifi={onOpenWifi}
      />
    );
  }
  if (activeCardGame === 'war') {
    return (
      <WarGame mp={mp} onBackToHub={handleBackToHub} onOpenWifi={onOpenWifi} />
    );
  }
  if (activeCardGame === 'memory') {
    return (
      <MemoryGame
        mp={mp}
        onBackToHub={handleBackToHub}
        onOpenWifi={onOpenWifi}
      />
    );
  }

  const wifiConnected = mp.status === 'connected';

  return (
    <div
      className="min-h-dvh flex flex-col safe-top safe-bottom"
      style={{ fontFamily: theme.fontBody }}
    >
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-medium text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Menü</span>
          </button>

          <div>
            <h1
              className="text-lg sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2"
              style={{ fontFamily: theme.fontDisplay }}
            >
              <span>Kart Oyunları Merkezi</span>
              <span
                className="text-sm sm:text-base tracking-widest opacity-85"
                style={{ color: theme.board.highlight }}
                aria-hidden="true"
              >
                ♠ ♥ ♦ ♣
              </span>
            </h1>
            <p className="text-xs text-white/65 mt-0.5">
              9 iskambil oyunu • Tümü Online, WiFi ve AI destekli
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenWifi}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer bg-white/10 hover:bg-white/15 text-white border-white/15"
          style={
            wifiConnected
              ? {
                  backgroundColor: `${theme.board.accent}24`,
                  borderColor: `${theme.board.accent}88`,
                }
              : undefined
          }
        >
          <Wifi
            className="w-4 h-4"
            style={{ color: wifiConnected ? theme.board.accent : theme.board.highlight }}
          />
          <span>
            {wifiConnected
              ? `Bağlı: ${mp.peerName || 'Rakip'}`
              : 'Online / WiFi Lobi'}
          </span>
        </button>
      </header>

      {/* 3-Option Category Filter Bar */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 pb-5">
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Kart oyunu kategorileri"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition cursor-pointer ${
                  active
                    ? 'shadow-sm'
                    : 'bg-black/25 hover:bg-white/10 text-white/80 border-white/15'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: theme.board.highlight,
                        borderColor: theme.board.highlight,
                        color: '#0f172a',
                      }
                    : undefined
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Clean Matte Games Grid */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredGames.map((game) => {
            const Icon = game.icon;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => setActiveCardGame(game.id)}
                className="theme-card group text-left p-5 flex flex-col justify-between gap-5 cursor-pointer"
              >
                <div className="space-y-3.5">
                  {/* Icon & Suit Badge Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-black/25 border border-white/10 flex items-center justify-center shrink-0 transition-colors group-hover:border-white/20">
                      <Icon
                        className="w-5 h-5"
                        style={{ color: theme.board.accent }}
                      />
                    </div>
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/20 border border-white/10 text-base font-serif leading-none select-none"
                      style={{ color: theme.board.highlight }}
                      aria-hidden="true"
                    >
                      {game.suitBadge}
                    </span>
                  </div>

                  {/* Title & Single-line Description */}
                  <div className="space-y-1">
                    <h2
                      className="text-base sm:text-lg font-bold tracking-tight text-white leading-snug"
                      style={{ fontFamily: theme.fontDisplay }}
                    >
                      {game.title}
                    </h2>
                    <p className="text-xs text-white/70 truncate">
                      {game.description}
                    </p>
                  </div>
                </div>

                {/* Bottom Mode / Players Label */}
                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold truncate"
                    style={{ color: theme.board.accent }}
                  >
                    {game.wifi && (
                      <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{game.players}</span>
                  </span>
                  <Play
                    className="w-3.5 h-3.5 shrink-0 text-white/60 group-hover:text-white group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};

export default CardsHub;
