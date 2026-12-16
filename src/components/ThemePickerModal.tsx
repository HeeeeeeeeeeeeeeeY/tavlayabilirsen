import React, { useEffect } from 'react';
import { Check, Palette, Sparkles, X } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext';
import { THEMES, type ThemeDefinition, type ThemeId } from '../theme/themes';

export interface ThemePickerModalProps {
  open: boolean;
  onClose: () => void;
}

const MiniBoardAndCardPreview: React.FC<{ item: ThemeDefinition }> = ({ item }) => {
  const { board, isPixel, id } = item;
  const cells = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  return (
    <div
      className="relative flex items-center justify-between gap-2.5 overflow-hidden p-2.5"
      style={{
        background: `radial-gradient(circle at 25% 20%, ${board.feltBg} 0%, ${board.frameBg} 100%)`,
        borderRadius: isPixel ? '2px' : '12px',
        border: `1px solid ${board.frameBorder}66`,
      }}
    >
      {/* Subtle diagonal sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          background: `linear-gradient(125deg, ${board.highlight}33 0%, transparent 45%, ${board.accent}22 100%)`,
        }}
      />

      {/* Mini Checker / Chess Board (3x3 with two opposing pieces) */}
      <div
        className="relative z-10 grid shrink-0 grid-cols-3 p-1 shadow-md"
        style={{
          backgroundColor: board.frameBg,
          border: `1.5px solid ${board.frameBorder}`,
          borderRadius: isPixel ? '0px' : '6px',
        }}
      >
        {cells.map((idx) => {
          const row = Math.floor(idx / 3);
          const col = idx % 3;
          const isLight = (row + col) % 2 === 0;
          const hasDarkPiece = idx === 0;
          const hasLightPiece = idx === 8;
          const hasAccentDot = idx === 4;

          return (
            <div
              key={idx}
              className="flex h-5 w-5 items-center justify-center"
              style={{
                backgroundColor: isLight ? board.lightSquare : board.darkSquare,
              }}
            >
              {hasDarkPiece && (
                <span
                  className="block h-3.5 w-3.5 shadow-sm"
                  style={{
                    backgroundColor: board.pieceDarkBg,
                    border: `1.5px solid ${board.pieceDarkBorder}`,
                    borderRadius: isPixel ? '1px' : '9999px',
                  }}
                />
              )}
              {hasLightPiece && (
                <span
                  className="block h-3.5 w-3.5 shadow-sm"
                  style={{
                    backgroundColor: board.pieceLightBg,
                    border: `1.5px solid ${board.pieceLightBorder}`,
                    borderRadius: isPixel ? '1px' : '9999px',
                  }}
                />
              )}
              {hasAccentDot && (
                <span
                  className="block h-1.5 w-1.5"
                  style={{
                    backgroundColor: board.highlight,
                    borderRadius: isPixel ? '0px' : '9999px',
                    opacity: 0.85,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Mini Backgammon / Playing Card Back Preview */}
      <div className="relative z-10 flex items-center gap-1.5">
        {/* Mini Tavla Triangle Strip */}
        <svg
          width="24"
          height="58"
          viewBox="0 0 24 58"
          className="shrink-0 opacity-90"
          aria-hidden="true"
        >
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="57"
            rx={isPixel ? 0 : 3}
            fill={board.feltBg}
            stroke={board.frameBorder}
            strokeWidth="1"
          />
          <polygon points="3,2 11,2 7,24" fill={board.pointA} />
          <polygon points="13,2 21,2 17,24" fill={board.pointB} />
          <polygon points="3,56 11,56 7,34" fill={board.pointB} />
          <polygon points="13,56 21,56 17,34" fill={board.pointA} />
        </svg>

        {/* Mini Card Back */}
        <div
          className="relative flex h-[60px] w-[42px] shrink-0 items-center justify-center p-1 shadow-lg"
          style={{
            backgroundColor: board.pieceLightBg,
            border: `1px solid ${board.frameBorder}`,
            borderRadius: isPixel ? '0px' : '6px',
          }}
        >
          <div
            className="flex h-full w-full items-center justify-center"
            style={{
              backgroundColor: board.feltBg,
              border: `1px solid ${board.highlight}`,
              borderRadius: isPixel ? '0px' : '4px',
            }}
          >
            <CardBackMotif id={id} accent={board.accent} highlight={board.highlight} />
          </div>
        </div>
      </div>
    </div>
  );
};

const CardBackMotif: React.FC<{ id: ThemeId; accent: string; highlight: string }> = ({
  id,
  accent,
  highlight,
}) => {
  if (id === 'pixel') {
    return (
      <svg width="20" height="20" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="6" y="2" width="4" height="12" fill={highlight} />
        <rect x="2" y="6" width="12" height="4" fill={accent} />
        <rect x="6" y="6" width="4" height="4" fill="#ffffff" fillOpacity="0.85" />
      </svg>
    );
  }
  if (id === 'cowboy') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <polygon
          points="12,3 14.8,9 21,9.5 16.2,13.6 17.7,20 12,16.5 6.3,20 7.8,13.6 3,9.5 9.2,9"
          fill={highlight}
          fillOpacity="0.85"
          stroke={accent}
          strokeWidth="1.2"
        />
      </svg>
    );
  }
  if (id === 'space') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill={accent} fillOpacity="0.85" />
        <ellipse
          cx="12"
          cy="12"
          rx="9.5"
          ry="3.2"
          transform="rotate(-22 12 12)"
          stroke={highlight}
          strokeWidth="1.4"
        />
      </svg>
    );
  }
  if (id === 'turkish') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" stroke={highlight} strokeWidth="1.3" />
        <rect
          x="6"
          y="6"
          width="12"
          height="12"
          transform="rotate(45 12 12)"
          stroke={accent}
          strokeWidth="1.3"
        />
        <circle cx="12" cy="12" r="2.2" fill={highlight} />
      </svg>
    );
  }
  if (id === 'anime') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 4 C16 8, 17 14, 12 20 C7 14, 8 8, 12 4 Z"
          fill={accent}
          stroke={highlight}
          strokeWidth="1.2"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <polygon
        points="12,3 20,12 12,21 4,12"
        fill={accent}
        fillOpacity="0.35"
        stroke={highlight}
        strokeWidth="1.4"
      />
      <circle cx="12" cy="12" r="2.4" fill={highlight} />
    </svg>
  );
};

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({ open, onClose }) => {
  const { themeId, theme, setTheme } = useTheme();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-picker-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{
          backgroundColor: theme.board.frameBg,
          borderColor: `${theme.board.frameBorder}99`,
          boxShadow: `0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 0 1px ${theme.board.accent}22`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Studio Header */}
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4 sm:px-6"
          style={{
            background: `linear-gradient(135deg, ${theme.board.feltBg}cc 0%, ${theme.board.frameBg} 100%)`,
            borderColor: `${theme.board.frameBorder}44`,
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: `${theme.board.accent}22`,
                  borderColor: `${theme.board.accent}55`,
                  color: theme.board.highlight,
                }}
              >
                <Palette className="h-4 w-4" />
              </span>
              <h2
                id="theme-picker-title"
                className="text-lg font-bold tracking-tight text-white sm:text-xl"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Tema Atölyesi
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: `${theme.board.highlight}22`,
                  color: theme.board.highlight,
                  border: `1px solid ${theme.board.highlight}44`,
                }}
              >
                <Sparkles className="h-3 w-3" />
                {theme.name}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300/85 sm:text-sm">
              Oyun masası, kart sırtları ve arka plan atmosferini tek dokunuşla dönüştür.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tema penceresini kapat"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/25 text-slate-200 transition hover:bg-black/45 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Theme Studio Grid */}
        <div className="safe-bottom overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {THEMES.map((item) => {
              const isActive = item.id === themeId;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  aria-pressed={isActive}
                  className="group relative flex flex-col justify-between overflow-hidden p-3 text-left transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  style={{
                    backgroundColor: isActive
                      ? `${item.board.feltBg}`
                      : 'rgba(15, 23, 42, 0.72)',
                    borderRadius: item.isPixel ? '4px' : '16px',
                    border: isActive
                      ? `2px solid ${item.board.highlight}`
                      : `1px solid ${item.board.frameBorder}4d`,
                    boxShadow: isActive
                      ? `0 0 24px -6px ${item.board.accent}88, inset 0 1px 0 rgba(255,255,255,0.12)`
                      : '0 8px 20px -10px rgba(0,0,0,0.6)',
                  }}
                >
                  <div>
                    {/* Top Row: Badge + Active Pill */}
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase"
                        style={{
                          backgroundColor: `${item.board.accent}24`,
                          color: item.board.highlight,
                          border: `1px solid ${item.board.accent}44`,
                          borderRadius: item.isPixel ? '2px' : '9999px',
                        }}
                      >
                        {item.badge}
                      </span>

                      {isActive ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-sm"
                          style={{
                            backgroundColor: item.board.highlight,
                            borderRadius: item.isPixel ? '2px' : '9999px',
                          }}
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                          Aktif Tema
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                          Uygula
                        </span>
                      )}
                    </div>

                    {/* Live Mini Board + Mini Card Back Preview */}
                    <MiniBoardAndCardPreview item={item} />

                    {/* 4-Color Palette Swatch Strip */}
                    <div
                      className="mt-2.5 flex h-2.5 w-full overflow-hidden border border-white/10"
                      style={{ borderRadius: item.isPixel ? '1px' : '9999px' }}
                      aria-label={`${item.name} renk paleti`}
                    >
                      {item.swatches.map((hex, idx) => (
                        <span
                          key={`${item.id}-swatch-${idx}`}
                          className="h-full flex-1"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>

                    {/* Typography: Name, Tagline, Description */}
                    <div className="mt-3">
                      <h3
                        className="text-sm font-bold leading-snug text-white"
                        style={{ fontFamily: item.fontDisplay }}
                      >
                        {item.name}
                      </h3>
                      <p
                        className="mt-0.5 text-[11px] font-semibold"
                        style={{ color: item.board.highlight }}
                      >
                        {item.tagline}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-300/80">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemePickerModal;
