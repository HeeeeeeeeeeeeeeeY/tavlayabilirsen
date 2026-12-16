import React, { useMemo, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';

export interface QrCodeProps {
  code: string;
  shareUrl: string;
  gameLabel?: string;
  size?: number;
}

const MATRIX_SIZE = 21;

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createPrng(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isFinderModule(r: number, c: number, originR: number, originC: number): boolean | null {
  const dr = r - originR;
  const dc = c - originC;
  if (dr < -1 || dr > 7 || dc < -1 || dc > 7) return null;
  if (dr === -1 || dr === 7 || dc === -1 || dc === 7) return false;
  if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
  if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
  return false;
}

function buildMatrix(seedText: string): boolean[][] {
  const rand = createPrng(fnv1aHash(seedText));
  const matrix: boolean[][] = Array.from({ length: MATRIX_SIZE }, () =>
    Array.from({ length: MATRIX_SIZE }, () => false),
  );

  for (let r = 0; r < MATRIX_SIZE; r += 1) {
    for (let c = 0; c < MATRIX_SIZE; c += 1) {
      const topLeft = isFinderModule(r, c, 0, 0);
      if (topLeft !== null) {
        matrix[r][c] = topLeft;
        continue;
      }

      const topRight = isFinderModule(r, c, 0, MATRIX_SIZE - 7);
      if (topRight !== null) {
        matrix[r][c] = topRight;
        continue;
      }

      const bottomLeft = isFinderModule(r, c, MATRIX_SIZE - 7, 0);
      if (bottomLeft !== null) {
        matrix[r][c] = bottomLeft;
        continue;
      }

      // Timing strips on row 6 / col 6
      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }

      // Small alignment accent near bottom-right
      if (r >= 13 && r <= 17 && c >= 13 && c <= 17) {
        const isBorder = r === 13 || r === 17 || c === 13 || c === 17;
        const isCenter = r === 15 && c === 15;
        matrix[r][c] = isBorder || isCenter;
        continue;
      }

      // Deterministic pseudo-data modules
      matrix[r][c] = rand() > 0.48;
    }
  }

  return matrix;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for insecure LAN HTTP origins.
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const QrCode: React.FC<QrCodeProps> = ({
  code,
  shareUrl,
  gameLabel,
  size = 156,
}) => {
  const [copied, setCopied] = useState(false);

  const matrix = useMemo(() => buildMatrix(`${code}|${shareUrl}`), [code, shareUrl]);

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (!canShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: gameLabel ? `${gameLabel} — WiFi Odası` : 'WiFi Oyun Odası',
        text: `Oda Kodu: ${code} ile oyuna katıl!`,
        url: shareUrl,
      });
    } catch {
      // Ignore user cancellation.
    }
  };

  const digits = code.padEnd(4, '•').slice(0, 4).split('');

  return (
    <div className="rounded-2xl border border-emerald-500/25 bg-slate-950/70 p-4 flex flex-col items-center gap-4">
      <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
        <div
          className="rounded-2xl bg-white p-2.5 shadow-lg shadow-emerald-950/50 shrink-0"
          aria-label={`Oda ${code} görsel kodu`}
        >
          <svg
            width={size}
            height={size}
            viewBox={`-1 -1 ${MATRIX_SIZE + 2} ${MATRIX_SIZE + 2}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`Oda ${code} QR deseni`}
          >
            <rect
              x={-1}
              y={-1}
              width={MATRIX_SIZE + 2}
              height={MATRIX_SIZE + 2}
              fill="#ffffff"
            />
            {matrix.map((row, r) =>
              row.map((filled, c) =>
                filled ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill="#022c22"
                  />
                ) : null,
              ),
            )}
          </svg>
        </div>

        <div className="flex flex-col items-center sm:items-start gap-2 text-center sm:text-left">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400/80">
            {gameLabel ? `${gameLabel} • Oda Kodu` : 'Oda Kodu'}
          </span>
          <div className="flex items-center gap-1.5" aria-label={`Oda kodu ${code}`}>
            {digits.map((digit, idx) => (
              <span
                key={idx}
                className="w-11 h-13 rounded-xl bg-emerald-950/90 border border-emerald-400/35 flex items-center justify-center font-mono text-2xl sm:text-3xl font-black text-emerald-300 shadow-inner"
              >
                {digit}
              </span>
            ))}
          </div>
          <p className="text-xs text-slate-400 max-w-[220px] leading-relaxed">
            Arkadaşına bu 4 haneli kodu söyle veya aşağıdaki davet linkini paylaş.
          </p>
        </div>
      </div>

      <div className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-xs text-slate-400 truncate font-mono select-all">
          {shareUrl}
        </span>
      </div>

      <div
        className={`grid gap-2 w-full ${
          canShare ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" />
              <span>Link Kopyalandı</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Linki Kopyala</span>
            </>
          )}
        </button>

        {canShare && (
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-slate-800 hover:bg-slate-700 border border-emerald-500/25 active:scale-[0.99] text-emerald-200 transition cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Paylaş</span>
          </button>
        )}
      </div>
    </div>
  );
};
