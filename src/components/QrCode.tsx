import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Share2 } from 'lucide-react';

export interface QrCodeProps {
  code: string;
  shareUrl: string;
  gameLabel?: string;
  size?: number;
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
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#022c22',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [shareUrl, size]);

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
          className="rounded-2xl bg-white p-2 shadow-lg shadow-emerald-950/50 shrink-0 flex items-center justify-center"
          style={{ width: size + 16, height: size + 16 }}
          aria-label={`Oda ${code} QR kodu`}
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Oda ${code} QR kodu`}
              width={size}
              height={size}
              className="rounded-lg block"
            />
          ) : (
            <div
              className="rounded-lg bg-slate-100 animate-pulse"
              style={{ width: size, height: size }}
            />
          )}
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
            Kamerayla QR kodu okut ya da 4 haneli kodu arkadaşına paylaş.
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
