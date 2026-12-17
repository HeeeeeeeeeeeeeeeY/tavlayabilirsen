import React from 'react';
import { Bot, Check, Dices, Flame, Spade, Users, Wifi } from 'lucide-react';
import {
  CHARACTER_PROFILES,
  CharacterId,
  CharacterMood,
  LiarsBarSubMode,
} from '../types';
import { FoxCharacter } from '../characters/FoxCharacter';
import { BoarCharacter } from '../characters/BoarCharacter';
import { WolfCharacter } from '../characters/WolfCharacter';
import { RabbitCharacter } from '../characters/RabbitCharacter';

export interface BarSetupOverlayProps {
  open: boolean;
  selectedCharacter: CharacterId;
  subMode: LiarsBarSubMode;
  isWifiConnected: boolean;
  peerName: string;
  onSelectCharacter: (char: CharacterId) => void;
  onSelectSubMode: (mode: LiarsBarSubMode) => void;
  onStart: () => void;
  onOpenWifi: () => void;
}

type CharacterSvgComponent = React.FC<{
  mood: CharacterMood;
  className?: string;
}>;

const CHARACTER_ORDER: readonly CharacterId[] = ['fox', 'boar', 'wolf', 'rabbit'];

const CHARACTER_COMPONENTS: Record<CharacterId, CharacterSvgComponent> = {
  fox: FoxCharacter,
  boar: BoarCharacter,
  wolf: WolfCharacter,
  rabbit: RabbitCharacter,
};

const SUB_MODE_OPTIONS: ReadonlyArray<{
  id: LiarsBarSubMode;
  title: string;
  subtitle: string;
  detail: string;
  icon: 'deck' | 'dice';
}> = [
  {
    id: 'deck',
    title: "Liar's Deck (Kart Blöf)",
    subtitle: '20 kart • 6×K, 6×Q, 6×A, 2×Joker',
    detail: 'Masadaki rütbeyi iddia et, kapalı kart at ya da "YALANCI!" diye bağır.',
    icon: 'deck',
  },
  {
    id: 'dice',
    title: "Liar's Dice (Zar Blöf)",
    subtitle: 'Kişi başı 5 zar • 1★ Joker yüz',
    detail: 'Masadaki toplam zar sayısını artırarak teklif ver, şüphe duyarsan zarları açtır.',
    icon: 'dice',
  },
];

export const BarSetupOverlay: React.FC<BarSetupOverlayProps> = ({
  open,
  selectedCharacter,
  subMode,
  isWifiConnected,
  peerName,
  onSelectCharacter,
  onSelectSubMode,
  onStart,
  onOpenWifi,
}) => {
  if (!open) {
    return null;
  }

  const trimmedPeerName = peerName.trim() || 'Rakip';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="liars-bar-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060405]/88 p-3 sm:p-5 backdrop-blur-md overflow-y-auto"
    >
      <div className="lb-bar-felt relative w-full max-w-4xl rounded-3xl border border-amber-500/25 p-4 sm:p-7 text-amber-50 shadow-[0_28px_80px_rgba(0,0,0,0.88)] my-auto overflow-hidden">
        {/* Subtle smoky bar glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-amber-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-8 h-44 w-72 rounded-full bg-rose-900/25 blur-3xl"
        />

        {/* Header */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-950/50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300">
            <Flame className="h-3.5 w-3.5 text-amber-400 lb-neon-flicker" />
            <span>Yeraltı Barı • Arka Oda</span>
          </div>

          <h2
            id="liars-bar-setup-title"
            className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-amber-100 drop-shadow-[0_2px_12px_rgba(245,158,11,0.28)]"
          >
            LIAR&apos;S BAR
          </h2>
          <p className="mt-1 max-w-xl text-xs sm:text-sm text-amber-200/75">
            Masadaki herkes blöf yapıyor. Karakterini ve oyun modunu seç, altıpatların
            namlusuna gözünü dik.
          </p>
        </div>

        {/* Character selection */}
        <section aria-label="Karakter Seçimi" className="relative z-10 mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300/90">
              1. Karakterini Seç
            </h3>
            <span className="text-xs text-amber-200/65">
              Seçili:{' '}
              <strong className="text-amber-300">
                {CHARACTER_PROFILES[selectedCharacter].name}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {CHARACTER_ORDER.map((charId) => {
              const profile = CHARACTER_PROFILES[charId];
              const Portrait = CHARACTER_COMPONENTS[charId];
              const isSelected = selectedCharacter === charId;

              return (
                <button
                  key={charId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectCharacter(charId)}
                  style={
                    isSelected
                      ? {
                          borderColor: profile.accent,
                          boxShadow: `0 0 24px -6px ${profile.accent}88, inset 0 1px 0 rgba(255,255,255,0.12)`,
                        }
                      : undefined
                  }
                  className={`group relative flex flex-col items-center rounded-2xl border p-3 text-center transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'bg-[#1f1315]/95 -translate-y-0.5'
                      : 'border-white/10 bg-black/45 hover:border-amber-400/40 hover:bg-black/60'
                  }`}
                >
                  {isSelected && (
                    <span
                      style={{ backgroundColor: profile.accent }}
                      className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full text-slate-950 shadow"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}

                  <div
                    className={`relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-b from-black/40 to-black/75 p-1.5 overflow-hidden transition-transform duration-200 ${
                      isSelected ? 'scale-105' : 'group-hover:scale-[1.03]'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      style={{ backgroundColor: profile.accent }}
                      className={`pointer-events-none absolute inset-3 rounded-full blur-xl transition-opacity ${
                        isSelected ? 'opacity-25' : 'opacity-10 group-hover:opacity-20'
                      }`}
                    />
                    <Portrait
                      mood={isSelected ? 'bluffing' : 'idle'}
                      className="relative z-10 h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                    />
                  </div>

                  <span
                    style={{ color: profile.accent }}
                    className="mt-2.5 text-[10px] font-extrabold uppercase tracking-[0.2em]"
                  >
                    &ldquo;{profile.title}&rdquo;
                  </span>

                  <span className="mt-0.5 text-sm font-bold text-amber-50 leading-tight">
                    {profile.name}
                  </span>

                  <span className="mt-1 text-[11px] leading-snug text-amber-100/65">
                    {profile.personality}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sub-mode selection */}
        <section aria-label="Oyun Türü" className="relative z-10 mt-5">
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-300/90">
            2. Oyun Türü
          </h3>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {SUB_MODE_OPTIONS.map((option) => {
              const isSelected = subMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectSubMode(option.id)}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'border-amber-400/80 bg-amber-950/45 shadow-[0_0_24px_-8px_rgba(245,158,11,0.55)]'
                      : 'border-white/10 bg-black/40 hover:border-amber-400/35 hover:bg-black/55'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      isSelected
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 bg-white/5 text-amber-200/70'
                    }`}
                  >
                    {option.icon === 'deck' ? (
                      <Spade className="h-5 w-5" />
                    ) : (
                      <Dices className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-amber-50">
                        {option.title}
                      </span>
                      {isSelected && (
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          Seçili
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-amber-300/80">
                      {option.subtitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100/65">
                      {option.detail}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Connection status & CTA footer */}
        <div className="relative z-10 mt-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/45 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {isWifiConnected ? (
              <div className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-950/45 px-3 py-2 text-xs font-semibold text-emerald-200">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </span>
                <Users className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>{`Online Masa: Sen + ${trimmedPeerName} + 2 AI Bot`}</span>
              </div>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100/85">
                  <Bot className="h-4 w-4 text-amber-300 shrink-0" />
                  <span>Solo AI Masası (1v3)</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenWifi}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:border-amber-400/70 hover:bg-amber-500/20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Wifi className="h-4 w-4 text-amber-300" />
                  <span>WiFi / Online Masa Kur</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onStart}
            className="w-full sm:w-auto rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 px-7 py-3.5 text-base font-black tracking-wide text-stone-950 shadow-[0_10px_30px_-6px_rgba(245,158,11,0.7)] transition hover:brightness-110 active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Masaya Otur
          </button>
        </div>
      </div>
    </div>
  );
};

export default BarSetupOverlay;
