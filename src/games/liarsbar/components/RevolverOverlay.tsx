import React, { useEffect, useRef, useState } from 'react';
import { CHARACTER_PROFILES, RouletteEvent, SeatPlayer } from '../types';
import '../liarsbar.css';

export interface RevolverOverlayProps {
  event: RouletteEvent | null;
  targetPlayer: SeatPlayer | null;
  onComplete: () => void;
}

type RevolverStage = 'spinning' | 'cocking' | 'result';

interface StageState {
  eventId: number | null;
  stage: RevolverStage;
}

const CHAMBERS = [1, 2, 3, 4, 5, 6] as const;
const CYLINDER_CENTER = 130;
const CHAMBER_ORBIT_RADIUS = 54;
const SPIN_TO_COCK_MS = 1100;
const COCK_TO_RESULT_MS = 1700;
const TOTAL_DURATION_MS = 2800;

function clampChamber(index: number): number {
  if (!Number.isFinite(index)) return 1;
  return Math.max(1, Math.min(6, Math.round(index)));
}

function getChamberPosition(chamber: number): { cx: number; cy: number } {
  const angleRad = (((chamber - 1) * 60 - 90) * Math.PI) / 180;
  return {
    cx: CYLINDER_CENTER + Math.cos(angleRad) * CHAMBER_ORBIT_RADIUS,
    cy: CYLINDER_CENTER + Math.sin(angleRad) * CHAMBER_ORBIT_RADIUS,
  };
}

export const RevolverOverlay: React.FC<RevolverOverlayProps> = ({
  event,
  targetPlayer,
  onComplete,
}) => {
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const eventId = event?.id ?? null;

  const [stageState, setStageState] = useState<StageState>({
    eventId,
    stage: 'spinning',
  });

  const stage: RevolverStage =
    eventId !== null && stageState.eventId === eventId ? stageState.stage : 'spinning';

  useEffect(() => {
    if (eventId === null) {
      return;
    }

    setStageState({ eventId, stage: 'spinning' });

    const cockTimer = window.setTimeout(() => {
      setStageState({ eventId, stage: 'cocking' });
    }, SPIN_TO_COCK_MS);

    const resultTimer = window.setTimeout(() => {
      setStageState({ eventId, stage: 'result' });
    }, COCK_TO_RESULT_MS);

    const completeTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(cockTimer);
      window.clearTimeout(resultTimer);
      window.clearTimeout(completeTimer);
    };
  }, [eventId]);

  if (!event) {
    return null;
  }

  const chamberIndex = clampChamber(event.chamberIndex);
  const playerName = targetPlayer?.name ?? `Oyuncu #${event.targetSeat + 1}`;
  const characterProfile = targetPlayer ? CHARACTER_PROFILES[targetPlayer.character] : null;
  const accentColor = characterProfile?.accent ?? '#f59e0b';
  const lockedRotationDeg = -(chamberIndex - 1) * 60;
  const isFatalResult = stage === 'result' && event.fatal;
  const isSafeResult = stage === 'result' && !event.fatal;

  const hammerRotation =
    stage === 'cocking' ? -30 : stage === 'result' ? 0 : -10;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-4 select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
      aria-label="Rus Ruleti Sahnesi"
    >
      {/* Ambient cinematic spotlight & fatal crimson vignette */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: isFatalResult
            ? 'radial-gradient(circle at 50% 48%, rgba(220,38,38,0.28) 0%, rgba(127,29,29,0.22) 45%, rgba(0,0,0,0.92) 100%)'
            : isSafeResult
              ? 'radial-gradient(circle at 50% 48%, rgba(16,185,129,0.18) 0%, rgba(245,158,11,0.08) 42%, rgba(0,0,0,0.88) 100%)'
              : 'radial-gradient(circle at 50% 48%, rgba(245,158,11,0.14) 0%, rgba(24,24,27,0.3) 48%, rgba(0,0,0,0.92) 100%)',
        }}
      />

      {/* Full-screen muzzle flash on lethal shot */}
      {isFatalResult && (
        <div
          key={`flash-${event.id}`}
          className="lb-muzzle-flash absolute inset-0 z-30"
          aria-hidden="true"
        />
      )}

      {/* Main dramatic stage card */}
      <div
        key={`stage-${event.id}`}
        className={`relative z-20 flex w-full max-w-md flex-col items-center rounded-2xl border px-6 py-7 text-center shadow-2xl transition-colors duration-300 ${
          isFatalResult
            ? 'lb-screen-shake border-red-500/70 bg-gradient-to-b from-red-950/90 via-zinc-950/95 to-black/95 shadow-red-950/60'
            : isSafeResult
              ? 'border-emerald-500/50 bg-gradient-to-b from-zinc-900/95 via-zinc-950/95 to-black/95 shadow-emerald-950/40'
              : 'border-amber-500/35 bg-gradient-to-b from-zinc-900/95 via-zinc-950/95 to-black/95 shadow-black/80'
        }`}
      >
        {/* Top target player & reason header */}
        <div className="mb-4 flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>Rus Ruleti</span>
            {characterProfile && (
              <span className="text-zinc-500">• {characterProfile.title}</span>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {playerName} tetiği çekiyor...
          </h2>

          <p className="max-w-sm rounded-lg border border-white/10 bg-black/45 px-3 py-1.5 text-xs sm:text-sm font-medium text-amber-200/90">
            {event.reason}
          </p>
        </div>

        {/* Centerpiece: Revolver Cylinder + Hammer + Sparks / Smoke */}
        <div className="relative my-2 flex h-64 w-64 items-center justify-center">
          {/* Gunpowder smoke SVG rising on fatal shot */}
          {isFatalResult && (
            <svg
              viewBox="0 0 220 220"
              className="pointer-events-none absolute -top-12 left-1/2 z-30 h-56 w-56 -translate-x-1/2 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id={`lbSmokeGradA-${event.id}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(228,228,231,0.68)" />
                  <stop offset="55%" stopColor="rgba(161,161,170,0.34)" />
                  <stop offset="100%" stopColor="rgba(82,82,91,0)" />
                </radialGradient>
                <radialGradient id={`lbSmokeGradB-${event.id}`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(254,202,202,0.4)" />
                  <stop offset="50%" stopColor="rgba(113,113,122,0.28)" />
                  <stop offset="100%" stopColor="rgba(39,39,42,0)" />
                </radialGradient>
              </defs>
              <g className="lb-smoke-rise">
                <circle cx="110" cy="116" r="34" fill={`url(#lbSmokeGradA-${event.id})`} />
                <circle cx="90" cy="86" r="28" fill={`url(#lbSmokeGradB-${event.id})`} />
                <circle cx="128" cy="76" r="32" fill={`url(#lbSmokeGradA-${event.id})`} />
                <circle cx="108" cy="48" r="38" fill={`url(#lbSmokeGradA-${event.id})`} />
              </g>
            </svg>
          )}

          {/* Revolver SVG assembly */}
          <svg
            viewBox="0 0 260 260"
            className="h-64 w-64 drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)]"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`lbSteelOuter-${event.id}`} cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#d4d4d8" />
                <stop offset="28%" stopColor="#71717a" />
                <stop offset="72%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#09090b" />
              </radialGradient>
              <radialGradient id={`lbSteelInner-${event.id}`} cx="45%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#52525b" />
                <stop offset="55%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#18181b" />
              </radialGradient>
              <radialGradient id={`lbChamberDark-${event.id}`} cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#050507" />
                <stop offset="75%" stopColor="#18181b" />
                <stop offset="100%" stopColor="#3f3f46" />
              </radialGradient>
              <radialGradient id={`lbBrassShell-${event.id}`} cx="40%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#78350f" />
              </radialGradient>
              <linearGradient id={`lbHammerSteel-${event.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e4e4e7" />
                <stop offset="55%" stopColor="#71717a" />
                <stop offset="100%" stopColor="#27272a" />
              </linearGradient>
            </defs>

            {/* Ambient ring aura around cylinder */}
            <circle
              cx={CYLINDER_CENTER}
              cy={CYLINDER_CENTER}
              r="106"
              fill="none"
              stroke={
                isFatalResult
                  ? 'rgba(239, 68, 68, 0.55)'
                  : isSafeResult
                    ? 'rgba(16, 185, 129, 0.45)'
                    : stage === 'cocking'
                      ? 'rgba(245, 158, 11, 0.55)'
                      : 'rgba(255, 255, 255, 0.12)'
              }
              strokeWidth="2"
              strokeDasharray={stage === 'spinning' ? '6 6' : undefined}
            />

            {/* Top Firing Pin / Frame Sight at 12 o'clock */}
            <g>
              {/* Hammer assembly behind top strap */}
              <g
                style={{
                  transformOrigin: '130px 44px',
                  transform: `rotate(${hammerRotation}deg)`,
                  transition:
                    stage === 'cocking'
                      ? 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'transform 0.12s cubic-bezier(0.4, 0, 1, 1)',
                }}
              >
                <path
                  d="M124 44 L124 14 L142 9 L144 17 L135 22 L135 44 Z"
                  fill={`url(#lbHammerSteel-${event.id})`}
                  stroke="#a1a1aa"
                  strokeWidth="1.2"
                />
              </g>

              {/* Top alignment triangle / firing pin housing */}
              <polygon
                points="123,31 137,31 130,43"
                fill={
                  isFatalResult
                    ? '#ef4444'
                    : isSafeResult
                      ? '#10b981'
                      : '#f59e0b'
                }
                stroke="#18181b"
                strokeWidth="1.5"
              />
            </g>

            {/* Rotating 6-chamber Cylinder */}
            <g
              key={stage === 'spinning' ? `spin-${event.id}` : `lock-${event.id}`}
              className={stage === 'spinning' ? 'lb-cylinder-spin' : undefined}
              style={
                stage === 'spinning'
                  ? undefined
                  : {
                      transformOrigin: `${CYLINDER_CENTER}px ${CYLINDER_CENTER}px`,
                      transform: `rotate(${lockedRotationDeg}deg)`,
                      transition: 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
                    }
              }
            >
              {/* Outer metallic cylinder body */}
              <circle
                cx={CYLINDER_CENTER}
                cy={CYLINDER_CENTER}
                r="92"
                fill={`url(#lbSteelOuter-${event.id})`}
                stroke="#52525b"
                strokeWidth="3"
              />

              {/* Subtle scalloped cylinder flutes */}
              {CHAMBERS.map((slot) => {
                const fluteAngle = (slot - 1) * 60 + 30;
                const rad = ((fluteAngle - 90) * Math.PI) / 180;
                const fx = CYLINDER_CENTER + Math.cos(rad) * 90;
                const fy = CYLINDER_CENTER + Math.sin(rad) * 90;
                return (
                  <circle
                    key={`flute-${slot}`}
                    cx={fx}
                    cy={fy}
                    r="11"
                    fill="#18181b"
                    opacity="0.72"
                  />
                );
              })}

              {/* Inner cylinder face */}
              <circle
                cx={CYLINDER_CENTER}
                cy={CYLINDER_CENTER}
                r="82"
                fill={`url(#lbSteelInner-${event.id})`}
                stroke="#3f3f46"
                strokeWidth="1.5"
              />

              {/* 6 Revolver Chambers */}
              {CHAMBERS.map((chamber) => {
                const { cx, cy } = getChamberPosition(chamber);
                const isTargetChamber = stage !== 'spinning' && chamber === chamberIndex;

                return (
                  <g key={chamber}>
                    {/* Chamber outer bevel */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="20.5"
                      fill="#09090b"
                      stroke={
                        isTargetChamber
                          ? isFatalResult
                            ? '#ef4444'
                            : isSafeResult
                              ? '#34d399'
                              : '#f59e0b'
                          : '#52525b'
                      }
                      strokeWidth={isTargetChamber ? '2.5' : '1.4'}
                    />

                    {/* Chamber bore */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r="17"
                      fill={`url(#lbChamberDark-${event.id})`}
                    />

                    {/* Chamber rim / brass / fired flash inside locked target */}
                    {isTargetChamber && isFatalResult && (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r="13.5"
                          fill={`url(#lbBrassShell-${event.id})`}
                        />
                        <circle cx={cx} cy={cy} r="7" fill="#fef08a" />
                        <circle cx={cx} cy={cy} r="3.5" fill="#ef4444" />
                      </>
                    )}

                    {isTargetChamber && isSafeResult && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="14"
                        fill="none"
                        stroke="rgba(52, 211, 153, 0.45)"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                    )}

                    {/* Subtle chamber index engraving */}
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={
                        isTargetChamber
                          ? isFatalResult
                            ? '#450a0a'
                            : isSafeResult
                              ? '#6ee7b7'
                              : '#fcd34d'
                          : 'rgba(161,161,170,0.45)'
                      }
                    >
                      {chamber}
                    </text>
                  </g>
                );
              })}

              {/* Center extractor pin & star */}
              <circle
                cx={CYLINDER_CENTER}
                cy={CYLINDER_CENTER}
                r="17"
                fill={`url(#lbSteelOuter-${event.id})`}
                stroke="#71717a"
                strokeWidth="2"
              />
              <circle
                cx={CYLINDER_CENTER}
                cy={CYLINDER_CENTER}
                r="7.5"
                fill="#18181b"
                stroke="#a1a1aa"
                strokeWidth="1.5"
              />
            </g>

            {/* Green / Amber metallic spark on non-fatal TIK! */}
            {isSafeResult && (
              <g aria-hidden="true">
                <circle
                  cx="130"
                  cy="76"
                  r="18"
                  fill="rgba(52, 211, 153, 0.2)"
                />
                <path
                  d="M130 50 L132 68 L148 60 L136 74 L154 78 L136 82 L145 96 L130 85 L115 96 L124 82 L106 78 L124 74 L112 60 L128 68 Z"
                  fill="#fbbf24"
                  opacity="0.88"
                />
                <circle cx="130" cy="76" r="5" fill="#6ee7b7" />
              </g>
            )}
          </svg>
        </div>

        {/* Stage Status & Dramatic Result */}
        <div className="mt-2 flex min-h-[5.25rem] w-full flex-col items-center justify-center">
          {stage === 'spinning' && (
            <div className="flex flex-col items-center gap-1.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-4 py-1 text-sm font-semibold text-amber-300">
                <span className="h-2 w-2 animate-ping rounded-full bg-amber-400" />
                Top dönüyor...
              </span>
              <span className="text-xs text-zinc-400">
                Kader odacığı belirleniyor
              </span>
            </div>
          )}

          {stage === 'cocking' && (
            <div className="flex flex-col items-center gap-1.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/20 px-4 py-1.5 text-base font-bold tracking-wide text-amber-200 shadow-lg shadow-amber-950/40">
                Odacık #{chamberIndex}/6...
              </span>
              <span className="text-xs uppercase tracking-widest text-amber-400/80">
                Horoz geriliyor
              </span>
            </div>
          )}

          {isSafeResult && (
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 shadow-lg shadow-emerald-950/40">
                <p className="text-base sm:text-lg font-extrabold tracking-wide text-emerald-300">
                  TIK! (BOŞ KOVAN — KURTULDU!)
                </p>
              </div>
              <p className="text-xs font-medium text-amber-200/80">
                Soğuk metal sesi ve derin bir nefes... Odacık #{chamberIndex}/6 boş çıktı.
              </p>
            </div>
          )}

          {isFatalResult && (
            <div className="flex flex-col items-center gap-2">
              <div className="rounded-xl border border-red-500/70 bg-red-600/25 px-5 py-2 shadow-lg shadow-red-950/70">
                <p className="text-xl sm:text-2xl font-black tracking-wider text-amber-200 drop-shadow">
                  GÜM!! (KURŞUN!)
                </p>
              </div>
              <span className="inline-block rounded-md border border-red-400 bg-red-600 px-4 py-1 text-sm font-black uppercase tracking-[0.2em] text-white shadow-md shadow-red-900/80">
                ELENDİ!
              </span>
            </div>
          )}
        </div>

        {/* Bottom 6-chamber timeline strip */}
        <div className="mt-4 flex items-center gap-2">
          {CHAMBERS.map((chamber) => {
            const isCurrent = stage !== 'spinning' && chamber === chamberIndex;
            const isPriorClick =
              targetPlayer !== null && chamber <= targetPlayer.shotsTaken;

            let dotClass = 'border-zinc-700 bg-zinc-900 text-zinc-500';
            if (isCurrent) {
              dotClass = isFatalResult
                ? 'border-red-400 bg-red-600 text-white scale-110'
                : isSafeResult
                  ? 'border-emerald-400 bg-emerald-500/30 text-emerald-200 scale-110'
                  : 'border-amber-400 bg-amber-500/30 text-amber-200 scale-110';
            } else if (isPriorClick) {
              dotClass = 'border-zinc-600 bg-zinc-800 text-zinc-400';
            }

            return (
              <span
                key={`dot-${chamber}`}
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold transition-all duration-200 ${dotClass}`}
              >
                {chamber}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default RevolverOverlay;
