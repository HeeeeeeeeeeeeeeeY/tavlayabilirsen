import React, { useEffect } from 'react';
import {
  Crown,
  Dices,
  Flame,
  Skull,
  Sparkles,
  Spade,
  Target,
  X,
} from 'lucide-react';
import type { CharacterMood } from '../types';

export const QUICK_TAUNTS: ReadonlyArray<{ text: string; mood: CharacterMood }> = [
  { text: 'Yalan kokusu alıyorum...', mood: 'accusing' },
  { text: 'Gözün seğirdi!', mood: 'accusing' },
  { text: 'Elim taş gibi.', mood: 'bluffing' },
  { text: 'Şerefe!', mood: 'survived' },
  { text: 'Tetiği çek bakalım!', mood: 'thinking' },
];

export interface BarRulesModalProps {
  open: boolean;
  onClose: () => void;
}

const DECK_COMPOSITION: ReadonlyArray<{ label: string; count: string; accent: string }> = [
  { label: 'K (Papaz)', count: '6×', accent: 'text-amber-200 border-amber-400/30 bg-amber-950/35' },
  { label: 'Q (Kız)', count: '6×', accent: 'text-rose-200 border-rose-400/30 bg-rose-950/35' },
  { label: 'A (As)', count: '6×', accent: 'text-stone-100 border-stone-400/30 bg-stone-800/50' },
  { label: 'Joker ★', count: '2×', accent: 'text-emerald-200 border-emerald-400/35 bg-emerald-950/40' },
];

const CHAMBERS = [0, 1, 2, 3, 4, 5] as const;

export const BarRulesModal: React.FC<BarRulesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="liars-bar-rules-title"
    >
      {/* Mahogany bar frame */}
      <div
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-amber-900/70 bg-gradient-to-b from-[#2c1910] via-[#1c110b] to-[#120b07] p-1.5 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Chalkboard inner surface */}
        <div
          className="relative flex flex-1 flex-col overflow-y-auto rounded-xl border border-amber-200/15 bg-[#121614] text-stone-100"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 12%, rgba(255,255,255,0.05) 0%, transparent 42%), radial-gradient(circle at 82% 85%, rgba(217,119,6,0.07) 0%, transparent 45%), linear-gradient(180deg, rgba(18,22,20,0.96) 0%, rgba(12,15,14,0.98) 100%)',
          }}
        >
          {/* Subtle brass corner rivets */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 h-2 w-2 rounded-full bg-amber-500/45 ring-1 ring-amber-200/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-amber-500/45 ring-1 ring-amber-200/30"
          />

          {/* Chalkboard Header */}
          <header className="relative flex items-start justify-between gap-4 border-b border-dashed border-stone-500/35 px-5 pt-5 pb-4 sm:px-7">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.2em] text-amber-300 uppercase">
                <Flame className="h-3 w-3 text-amber-400" />
                Gece Yarısı Bar Menüsü
              </div>
              <h2
                id="liars-bar-rules-title"
                className="font-serif text-xl font-bold tracking-wide text-amber-100 sm:text-2xl"
              >
                Liar&apos;s Bar — Masa Kuralları
              </h2>
              <p className="mt-0.5 text-xs text-stone-400 sm:text-sm">
                Tebeşirle yazıldı, kurşunla mühürlendi. Masada tek kural geçerli: yakalanma.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Kurallar penceresini kapat"
              className="shrink-0 rounded-lg border border-stone-600/50 bg-stone-900/80 p-2 text-stone-300 transition hover:border-amber-400/50 hover:bg-stone-800 hover:text-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          {/* Main Chalkboard Sections */}
          <div className="grid grid-cols-1 gap-4 p-5 sm:p-7 md:grid-cols-2">
            {/* Section 1: Liar's Deck */}
            <section className="flex flex-col justify-between rounded-xl border border-dashed border-stone-500/35 bg-black/25 p-4">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-700/60 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-950/50 text-amber-300">
                      <Spade className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="font-serif text-base font-bold tracking-wide text-amber-100">
                        Liar&apos;s Deck Kuralları
                      </h3>
                      <span className="text-[11px] uppercase tracking-wider text-stone-400">
                        20 Kartlık Blöf Masası
                      </span>
                    </div>
                  </div>
                </div>

                {/* 20-card breakdown chips */}
                <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-2">
                  {DECK_COMPOSITION.map((card) => (
                    <div
                      key={card.label}
                      className={`flex items-center justify-between rounded-md border px-2 py-1 text-xs font-medium ${card.accent}`}
                    >
                      <span>{card.label}</span>
                      <span className="font-mono font-bold">{card.count}</span>
                    </div>
                  ))}
                </div>

                <ul className="space-y-2 text-xs leading-relaxed text-stone-300 sm:text-[13px]">
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>
                      Her el başında bir <strong className="text-amber-200">Masa Kartı</strong>{' '}
                      (K, Q veya A) belirlenir ve oyunculara 20 kartlık desteden el dağıtılır.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>
                      Sırası gelen oyuncu masaya{' '}
                      <strong className="text-amber-200">1–3 kart kapalı</strong> atar ve bunların
                      Masa Kartı olduğunu iddia eder.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>
                      <strong className="text-emerald-300">Joker</strong> her kart yerine geçer;
                      Masa Kartı ile eşleşmiş sayılır.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                    <span>
                      Bir sonraki oyuncu şüphelenirse{' '}
                      <strong className="text-rose-300">&quot;YALANCI!&quot;</strong> diyerek
                      meydan okur ve kapalı kartlar açılır.
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            {/* Section 2: Liar's Dice */}
            <section className="flex flex-col justify-between rounded-xl border border-dashed border-stone-500/35 bg-black/25 p-4">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-700/60 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-950/45 text-sky-300">
                      <Dices className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="font-serif text-base font-bold tracking-wide text-amber-100">
                        Liar&apos;s Dice Kuralları
                      </h3>
                      <span className="text-[11px] uppercase tracking-wider text-stone-400">
                        Gizli Zar &amp; Açık Artırma
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mb-3 flex items-center justify-between rounded-lg border border-sky-400/25 bg-sky-950/30 px-3 py-2 text-xs">
                  <span className="font-medium text-sky-200">
                    Kupa Başına: <strong className="font-mono text-white">5 Gizli Zar</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-950/50 px-2 py-0.5 font-semibold text-amber-200">
                    <Sparkles className="h-3 w-3 text-amber-300" />
                    1 (★) = Joker Zar
                  </span>
                </div>

                <ul className="space-y-2 text-xs leading-relaxed text-stone-300 sm:text-[13px]">
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    <span>
                      Hayattaki her oyuncu kendi kupasının altında{' '}
                      <strong className="text-sky-200">5&apos;er gizli zar</strong> atar ve sadece
                      kendi zarlarını görür.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>
                      <strong className="text-amber-200">1 (★) joker zardır</strong>: tüm masadaki
                      herhangi bir zar yüzünün (2–6) yerine sayılır.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    <span>
                      Sıradaki oyuncu masadaki toplam zar sayısına dair{' '}
                      <strong className="text-sky-200">yükselen teklifler</strong> verir (daha fazla
                      adet veya aynı adette daha büyük yüz).
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                    <span>
                      Teklif abartılı gelirse{' '}
                      <strong className="text-rose-300">&quot;YALANCI!&quot;</strong> de; tüm kupalar
                      kaldırılır ve toplam sayı teklifle karşılaştırılır.
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            {/* Section 3: Russian Roulette */}
            <section className="rounded-xl border border-rose-500/35 bg-gradient-to-r from-rose-950/35 via-[#180d0e] to-amber-950/25 p-4 md:col-span-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-400/40 bg-rose-950/70 text-rose-300">
                    <Target className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="font-serif text-base font-bold tracking-wide text-rose-200">
                      Rus Ruleti — 6 Odacıklı Revolver
                    </h3>
                    <p className="text-xs text-stone-400">
                      Blöfü yakalanan ya da yanlış suçlama yapan namluya bakar.
                    </p>
                  </div>
                </div>

                {/* 6-chamber cylinder visual */}
                <div
                  className="flex items-center gap-1.5 self-start rounded-full border border-stone-700/80 bg-black/50 px-3 py-1.5 sm:self-auto"
                  aria-label="6 odacıklı revolver silindiri"
                >
                  {CHAMBERS.map((chamber) => (
                    <span
                      key={chamber}
                      className={`h-3 w-3 rounded-full border ${
                        chamber === 5
                          ? 'border-rose-400 bg-rose-500/80 shadow-[0_0_8px_rgba(244,63,94,0.75)]'
                          : 'border-stone-500/60 bg-stone-800'
                      }`}
                    />
                  ))}
                  <span className="ml-1.5 font-mono text-[11px] font-semibold text-rose-300">
                    1/6
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs leading-relaxed text-stone-200 sm:grid-cols-3 sm:text-[13px]">
                <div className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/30 p-2.5">
                  <Skull className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>
                    <strong className="text-rose-200">Yalancı (veya yanlış suçlayan)</strong>{' '}
                    revolverı şakağına dayar ve tetiği çeker.
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-white/10 bg-black/30 p-2.5">
                  <Flame className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Boş odacık gelirse <strong className="text-amber-200">hayatta kalan masada kalır</strong>;
                    mermiyi yiyen oyundan <strong className="text-rose-300">elenir</strong>!
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-950/20 p-2.5">
                  <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Rakiplerinin tamamı elendiğinde masada{' '}
                    <strong className="text-amber-200">son kalan barın patronu olur</strong>.
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Chalkboard Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-stone-500/35 bg-black/35 px-5 py-3.5 sm:px-7">
            <p className="text-xs italic text-stone-400">
              İpucu: Sataşma çubuğunu kullanıp rakiplerin sinirini bozabilirsin.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-amber-400/45 bg-amber-600/20 px-4 py-1.5 text-xs font-semibold tracking-wide text-amber-200 transition hover:bg-amber-600/35 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              Masaya Dön
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default BarRulesModal;
