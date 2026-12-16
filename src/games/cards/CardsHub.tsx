import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Crown,
  Layers,
  Play,
  Search,
  Sparkles,
  Spade,
  Swords,
  Wifi,
  X,
} from 'lucide-react';
import { GameProps } from '../../types';
import { PistiGame } from './PistiGame';
import { BatakGame } from './BatakGame';
import { PisYediliGame } from './PisYediliGame';
import { WarGame } from './WarGame';
import { MemoryGame } from './MemoryGame';
import { BlackjackGame } from './BlackjackGame';
import { PokerGame } from './PokerGame';
import { SolitaireGame } from './SolitaireGame';

type CardGameId =
  | 'pisti'
  | 'batak'
  | 'pisyedili'
  | 'blackjack'
  | 'poker'
  | 'solitaire'
  | 'war'
  | 'memory';

type CategoryId = 'all' | 'turkish' | 'casino' | 'quick' | 'wifi';

interface CardGameMeta {
  id: CardGameId;
  title: string;
  subtitle: string;
  category: 'turkish' | 'casino' | 'quick';
  categoryLabel: string;
  players: string;
  wifi: boolean;
  ruleSummary: string;
  accent: string;
  suitBadge: string;
  icon: React.ReactNode;
}

const CARD_GAMES: CardGameMeta[] = [
  {
    id: 'pisti',
    title: 'Pişti',
    subtitle: 'Klasik Türk Kart Oyunu',
    category: 'turkish',
    categoryLabel: 'Türk Klasikleri',
    players: '1v1 AI • WiFi',
    wifi: true,
    ruleSummary:
      'Masadaki son kartla aynı sayıyı atıp yerdeki tüm desteyi topla, Vale (J) ile süpür, tek karta vurup 10 puanlık Pişti yap!',
    accent: 'from-rose-500/25 to-amber-500/15 border-rose-400/30',
    suitBadge: '♥',
    icon: <Sparkles className="w-5 h-5 text-rose-300" />,
  },
  {
    id: 'batak',
    title: 'Batak',
    subtitle: 'İhaleli / Koz Maça',
    category: 'turkish',
    categoryLabel: 'Türk Klasikleri',
    players: '4 Kişilik (1v3 AI)',
    wifi: false,
    ruleSummary:
      'El gücüne göre ihale teklifini ver veya koz maça ile oyna. Rengi takip et, kozu doğru anda kullan ve rakipleri batır.',
    accent: 'from-slate-600/30 to-emerald-500/15 border-slate-300/25',
    suitBadge: '♠',
    icon: <Spade className="w-5 h-5 text-slate-100" />,
  },
  {
    id: 'pisyedili',
    title: 'Pis Yedili',
    subtitle: 'Stratejik El Bitirme',
    category: 'turkish',
    categoryLabel: 'Türk Klasikleri',
    players: '1v1 AI • WiFi',
    wifi: true,
    ruleSummary:
      "Renk veya sayı eşleştirerek elindeki kartları ilk bitiren ol. 7'li ile +3 ceza ver, Vale (J) ile rengi değiştir, As ile tur atla!",
    accent: 'from-amber-500/25 to-orange-500/15 border-amber-400/30',
    suitBadge: '♦',
    icon: <Crown className="w-5 h-5 text-amber-300" />,
  },
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    subtitle: 'Krupiyeye Karşı Casino',
    category: 'casino',
    categoryLabel: 'Casino & Strateji',
    players: 'Tek Kişilik',
    wifi: false,
    ruleSummary:
      "21'i geçmeden krupiyeyi yen. Doğal Blackjack 3:2 öder; Kart Çek, Kal, İkiye Katla (Double) ve Böl (Split) hamleleriyle çiplerini katla.",
    accent: 'from-emerald-500/25 to-teal-600/15 border-emerald-400/30',
    suitBadge: '♣',
    icon: <Sparkles className="w-5 h-5 text-emerald-300" />,
  },
  {
    id: 'poker',
    title: "Texas Hold'em Poker",
    subtitle: '4 Kişilik Çip Masası',
    category: 'casino',
    categoryLabel: 'Casino & Strateji',
    players: '4 Kişilik (1v3 AI)',
    wifi: false,
    ruleSummary:
      '2 kapalı ve 5 ortak kartla en güçlü 5’li eli kur. Kör bahisler, Flop, Turn ve River turlarında Gör, Artır veya Pas ile masayı yönet.',
    accent: 'from-indigo-500/25 to-purple-600/15 border-indigo-400/30',
    suitBadge: '♠',
    icon: <Crown className="w-5 h-5 text-indigo-300" />,
  },
  {
    id: 'solitaire',
    title: 'Klondike Solitaire',
    subtitle: 'Klasik Sabır Oyunu',
    category: 'casino',
    categoryLabel: 'Casino & Strateji',
    players: 'Tek Kişilik',
    wifi: false,
    ruleSummary:
      "7 sütunda kırmızı-siyah azalan sıralama kur, boş sütuna Papaz koy. 1 veya 3 kart çekme modu ve Geri Al desteğiyle tüm temelleri As'tan Papaz'a tamamla.",
    accent: 'from-sky-500/25 to-blue-600/15 border-sky-400/30',
    suitBadge: '♥',
    icon: <Layers className="w-5 h-5 text-sky-300" />,
  },
  {
    id: 'war',
    title: 'Savaş (War)',
    subtitle: 'Hızlı Düello Oyunu',
    category: 'quick',
    categoryLabel: 'Hızlı & Eğlenceli',
    players: '1v1 AI • WiFi',
    wifi: true,
    ruleSummary:
      'Aynı anda birer kart açın; yüksek kart tüm masayı alır! Eşitlik durumunda Savaş açılır ve kapalı-açık kartlarla büyük ganimet kapılır.',
    accent: 'from-red-500/25 to-orange-600/15 border-red-400/30',
    suitBadge: '♦',
    icon: <Swords className="w-5 h-5 text-red-300" />,
  },
  {
    id: 'memory',
    title: 'Hafıza Eşleştirme',
    subtitle: 'Kart Çifti Bulmaca',
    category: 'quick',
    categoryLabel: 'Hızlı & Eğlenceli',
    players: 'Tek / AI • WiFi',
    wifi: true,
    ruleSummary:
      'Kapalı dizilen kartların yerini hafızana kazı, sırayla iki kart açıp aynı çiftleri en az hamlede veya rakibinden önce eşleştir.',
    accent: 'from-cyan-500/25 to-emerald-600/15 border-cyan-400/30',
    suitBadge: '♣',
    icon: <Brain className="w-5 h-5 text-cyan-300" />,
  },
];

const CATEGORY_FILTERS: Array<{ id: CategoryId; label: string }> = [
  { id: 'all', label: 'Tümü (8)' },
  { id: 'turkish', label: 'Türk Klasikleri' },
  { id: 'casino', label: 'Casino & Strateji' },
  { id: 'quick', label: 'Hızlı & Eğlenceli' },
  { id: 'wifi', label: 'WiFi Çok Oyunculu' },
];

export const CardsHub: React.FC<GameProps> = ({ mp, onBack, onOpenWifi }) => {
  const [activeCardGame, setActiveCardGame] = useState<CardGameId | null>(null);
  const [category, setCategory] = useState<CategoryId>('all');
  const [query, setQuery] = useState<string>('');

  const filteredGames = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return CARD_GAMES.filter((g) => {
      if (category === 'wifi' && !g.wifi) return false;
      if (
        category !== 'all' &&
        category !== 'wifi' &&
        g.category !== category
      ) {
        return false;
      }
      if (!q) return true;
      return (
        g.title.toLocaleLowerCase('tr-TR').includes(q) ||
        g.subtitle.toLocaleLowerCase('tr-TR').includes(q) ||
        g.ruleSummary.toLocaleLowerCase('tr-TR').includes(q) ||
        g.categoryLabel.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [category, query]);

  const handleBackToHub = () => setActiveCardGame(null);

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
    <div className="min-h-dvh text-white flex flex-col safe-top safe-bottom">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-3 sm:px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ana Menü</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <span>Kart Oyunları Merkezi</span>
              <span className="text-amber-300 text-base sm:text-lg">♠ ♥ ♦ ♣</span>
            </h1>
            <p className="text-xs text-emerald-200/75">
              8 klasik iskambil ve casino oyunu — tek cihaz, AI veya WiFi
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenWifi}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${
            wifiConnected
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
              : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
          }`}
        >
          <Wifi className="w-4 h-4" />
          <span>
            {wifiConnected ? `Bağlı: ${mp.peerName}` : 'WiFi Çok Oyunculu'}
          </span>
        </button>
      </header>

      {/* Search & Category Filters */}
      <section className="w-full max-w-6xl mx-auto px-3 sm:px-5 pb-4 flex flex-col gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Oyun veya kural ara... (örn. Pişti, Poker, 21, WiFi)"
            className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-black/35 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400/60 transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Aramayı temizle"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORY_FILTERS.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap border transition cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md'
                    : 'bg-black/30 hover:bg-black/45 text-slate-200 border-white/15'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Games Grid */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-5 pb-8">
        {filteredGames.length === 0 ? (
          <div className="rounded-2xl bg-black/30 border border-white/10 p-8 text-center">
            <p className="text-sm text-slate-300">
              Aramanızla eşleşen kart oyunu bulunamadı.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="mt-3 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Tüm Oyunları Göster
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredGames.map((game) => (
              <article
                key={game.id}
                onClick={() => setActiveCardGame(game.id)}
                className={`group relative rounded-2xl bg-gradient-to-br ${game.accent} border p-4 flex flex-col justify-between gap-3.5 shadow-lg hover:-translate-y-0.5 hover:shadow-xl transition cursor-pointer backdrop-blur-sm`}
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-black/35 border border-white/15 flex items-center justify-center shrink-0">
                        {game.icon}
                      </div>
                      <div>
                        <h2 className="text-base font-extrabold text-white leading-tight">
                          {game.title}
                        </h2>
                        <p className="text-[11px] text-emerald-100/75">
                          {game.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-xl leading-none opacity-45 font-serif select-none">
                      {game.suitBadge}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/10 text-[10px] font-semibold text-slate-200">
                      {game.categoryLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/10 text-[10px] font-semibold text-amber-200">
                      {game.players}
                    </span>
                    {game.wifi && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-[10px] font-bold text-emerald-200">
                        <Wifi className="w-3 h-3" />
                        WiFi
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-200/90 leading-relaxed">
                    {game.ruleSummary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveCardGame(game.id);
                  }}
                  className="w-full py-2.5 rounded-xl bg-black/40 group-hover:bg-amber-400 group-hover:text-slate-950 border border-white/15 group-hover:border-amber-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Oyna</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default CardsHub;
