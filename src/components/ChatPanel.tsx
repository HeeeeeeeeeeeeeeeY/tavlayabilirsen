import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageCircle,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Play,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import type { MultiplayerController } from '../types';
import { useTheme } from '../theme/ThemeContext';
import {
  useRoomChat,
  type ChatMessage,
  type VoiceCallState,
} from '../net/useRoomChat';

export interface ChatPanelProps {
  mp: MultiplayerController;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenWifi: () => void;
}

const MAX_RECORD_SEC = 15;

const QUICK_REACTIONS: readonly string[] = [
  '🎲 Güzel zar!',
  '👏 Tebrikler',
  '⏳ Sıra sende',
  '😂',
  '🔥',
  '🤝 Tekrar?',
];

const WAVEFORM_BARS: readonly number[] = [
  38, 68, 92, 52, 82, 100, 64, 44, 88, 72, 42, 78, 56, 46,
];

function formatDuration(totalSec: number | undefined): string {
  const safe = Math.max(0, Math.round(totalSec ?? 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatClockTime(ts: number): string {
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return '--:--';
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

const LiveVoiceWave: React.FC = () => (
  <span className="inline-flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
    <span className="w-1 h-2 bg-emerald-400 animate-pulse" style={{ animationDelay: '0ms' }} />
    <span className="w-1 h-4 bg-emerald-300 animate-pulse" style={{ animationDelay: '150ms' }} />
    <span className="w-1 h-2.5 bg-emerald-400 animate-pulse" style={{ animationDelay: '300ms' }} />
    <span className="w-1 h-3.5 bg-emerald-300 animate-pulse" style={{ animationDelay: '450ms' }} />
  </span>
);

interface VoiceClipPlayerProps {
  msg: ChatMessage;
  isPlaying: boolean;
  progress: number;
  currentSec: number;
  onTogglePlay: (msg: ChatMessage) => void;
  accentColor: string;
  highlightColor: string;
  isPixel?: boolean;
}

const VoiceClipPlayer: React.FC<VoiceClipPlayerProps> = ({
  msg,
  isPlaying,
  progress,
  currentSec,
  onTogglePlay,
  accentColor,
  highlightColor,
  isPixel,
}) => {
  const totalSec = msg.durationSec ?? 0;
  const shownSec = isPlaying && currentSec > 0 ? currentSec : totalSec;
  const activeBars = Math.round(progress * WAVEFORM_BARS.length);
  const canPlay = Boolean(msg.audioUrl);

  return (
    <div className="flex items-center gap-2.5 min-w-[180px] sm:min-w-[200px] py-0.5">
      <button
        type="button"
        disabled={!canPlay}
        onClick={() => onTogglePlay(msg)}
        aria-label={isPlaying ? 'Sesli mesajı duraklat' : 'Sesli mesajı oynat'}
        className={`w-8 h-8 shrink-0 flex items-center justify-center transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
          isPixel ? 'rounded-none' : 'rounded-full'
        }`}
        style={{
          backgroundColor: msg.isMine ? 'rgba(15, 23, 42, 0.32)' : `${accentColor}33`,
          border: `1px solid ${msg.isMine ? 'rgba(255,255,255,0.28)' : `${accentColor}88`}`,
          color: '#ffffff',
        }}
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>

      <div className="flex-1 flex items-center gap-0.5 h-6" aria-hidden="true">
        {WAVEFORM_BARS.map((heightPct, idx) => {
          const isLit = isPlaying ? idx < activeBars : false;
          return (
            <span
              key={idx}
              className={`flex-1 transition-colors ${isPixel ? 'rounded-none' : 'rounded-full'}`}
              style={{
                height: `${Math.max(22, heightPct)}%`,
                backgroundColor: isLit
                  ? highlightColor
                  : msg.isMine
                    ? 'rgba(255, 255, 255, 0.55)'
                    : `${accentColor}88`,
              }}
            />
          );
        })}
      </div>

      <span className="font-mono text-[11px] font-semibold tabular-nums opacity-90 shrink-0">
        {formatDuration(shownSec)}
      </span>
    </div>
  );
};

export const ChatPanel: React.FC<ChatPanelProps> = ({
  mp,
  open,
  onOpenChange,
  onOpenWifi,
}) => {
  const { theme } = useTheme();
  const {
    messages,
    unreadCount,
    sendText,
    markRead,
    isRecording,
    recordDurationSec,
    recordError,
    autoPlayVoice,
    setAutoPlayVoice,
    startRecording,
    stopAndSendRecording,
    cancelRecording,
    callState,
    callError,
    isMuted,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    remoteAudioRef,
  } = useRoomChat(mp, open);

  const [draft, setDraft] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playProgress, setPlayProgress] = useState(0);
  const [playSec, setPlaySec] = useState(0);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const playingIdRef = useRef<string | null>(null);

  const isConnected = mp.status === 'connected';
  const opponentName = mp.peerName || 'Rakip';

  const boxRadius = theme.isPixel ? 'rounded-none' : 'rounded-2xl';
  const innerRadius = theme.isPixel ? 'rounded-none' : 'rounded-xl';
  const pillRadius = theme.isPixel ? 'rounded-none' : 'rounded-full';

  const themeEmphasisStyle: React.CSSProperties = theme.isPixel
    ? {
        borderWidth: '2px',
        borderStyle: 'solid',
        borderColor: theme.board.accent,
        boxShadow: '4px 4px 0px #000000',
      }
    : theme.isAnime
      ? {
          borderWidth: '2px',
          borderStyle: 'solid',
          borderColor: theme.board.accent,
          boxShadow: '5px 5px 0px rgba(236, 72, 153, 0.55)',
        }
      : {
          borderColor: `${theme.board.accent}66`,
        };

  // Mark messages read whenever panel is open
  useEffect(() => {
    if (open && unreadCount > 0) {
      markRead();
    }
  }, [open, unreadCount, markRead]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (!open) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages.length]);

  const stopClipAudio = useCallback(() => {
    const audio = audioPlayerRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
      audioPlayerRef.current = null;
    }
    playingIdRef.current = null;
    setPlayingId(null);
    setPlayProgress(0);
    setPlaySec(0);
  }, []);

  // Cleanup active voice clip audio on unmount or disconnect
  useEffect(() => {
    return () => {
      stopClipAudio();
    };
  }, [stopClipAudio]);

  useEffect(() => {
    if (!isConnected) {
      stopClipAudio();
    }
  }, [isConnected, stopClipAudio]);

  const handleTogglePlayClip = useCallback(
    (msg: ChatMessage) => {
      if (!msg.audioUrl) return;

      if (playingIdRef.current === msg.id && audioPlayerRef.current) {
        stopClipAudio();
        return;
      }

      stopClipAudio();

      const audio = new Audio(msg.audioUrl);
      audioPlayerRef.current = audio;
      playingIdRef.current = msg.id;
      setPlayingId(msg.id);
      setPlayProgress(0);
      setPlaySec(0);

      audio.addEventListener('timeupdate', () => {
        if (playingIdRef.current !== msg.id) return;
        const duration =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : msg.durationSec || 1;
        setPlaySec(audio.currentTime);
        setPlayProgress(Math.min(1, Math.max(0, audio.currentTime / duration)));
      });

      audio.addEventListener('ended', () => {
        if (playingIdRef.current === msg.id) {
          stopClipAudio();
        }
      });

      audio.addEventListener('error', () => {
        if (playingIdRef.current === msg.id) {
          stopClipAudio();
        }
      });

      void audio.play().catch(() => {
        if (playingIdRef.current === msg.id) {
          stopClipAudio();
        }
      });
    },
    [stopClipAudio]
  );

  const handleSendDraft = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || !isConnected) return;
    sendText(cleaned);
    setDraft('');
  };

  const handleOpenWifiFromEmpty = () => {
    onOpenChange(false);
    onOpenWifi();
  };

  const getCallBadgeLabel = (state: VoiceCallState): string | null => {
    if (state === 'active') return 'Ses Açık';
    if (state === 'ringing') return 'Arama Geliyor!';
    if (state === 'calling') return 'Aranıyor...';
    return null;
  };

  const activeBannerError = callError ?? recordError;
  const fabCallLabel = getCallBadgeLabel(callState);
  const isRingingOrActive = callState === 'ringing' || callState === 'active';

  return (
    <>
      {/* Always-mounted remote WebRTC audio element so live voice persists when panel closes */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Floating Launcher Button (!open) */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Sohbet ve ses panelini aç"
          className={`theme-surface fixed bottom-20 right-3 md:bottom-5 md:right-5 z-40 flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-bold text-white cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0 ${pillRadius}`}
          style={themeEmphasisStyle}
        >
          <span className="relative flex items-center justify-center">
            {isRingingOrActive && (
              <span
                className={`animate-ping absolute inline-flex h-7 w-7 opacity-75 ${pillRadius} ${
                  callState === 'ringing' ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
            )}
            <span
              className={`relative w-8 h-8 flex items-center justify-center ${pillRadius}`}
              style={{
                backgroundColor: isRingingOrActive
                  ? callState === 'ringing'
                    ? 'rgba(245, 158, 11, 0.28)'
                    : 'rgba(16, 185, 129, 0.28)'
                  : `${theme.board.accent}2e`,
                border: `1px solid ${
                  isRingingOrActive
                    ? callState === 'ringing'
                      ? '#fbbf24'
                      : '#34d399'
                    : theme.board.accent
                }`,
                color: isRingingOrActive
                  ? callState === 'ringing'
                    ? '#fde68a'
                    : '#6ee7b7'
                  : theme.board.highlight,
              }}
            >
              {callState === 'ringing' ? (
                <PhoneIncoming className="w-4 h-4" />
              ) : callState === 'active' ? (
                <Phone className="w-4 h-4" />
              ) : (
                <MessageCircle className="w-4 h-4" />
              )}
            </span>
          </span>

          <div className="flex flex-col items-start leading-tight text-left">
            <span className="theme-title text-xs sm:text-sm font-bold tracking-tight">
              {fabCallLabel ?? 'Sohbet'}
            </span>
            {fabCallLabel ? (
              <span
                className={`text-[10px] font-semibold ${
                  callState === 'ringing' ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {opponentName}
              </span>
            ) : isConnected ? (
              <span className="text-[10px] text-white/65 truncate max-w-[90px]">
                {opponentName}
              </span>
            ) : null}
          </div>

          {unreadCount > 0 && (
            <span
              aria-label={`${unreadCount} okunmamış mesaj`}
              className={`min-w-[20px] h-5 px-1.5 flex items-center justify-center bg-rose-500 text-white text-[11px] font-extrabold shadow-md ${pillRadius}`}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Chat & Voice Panel (open === true) */}
      {open && (
        <section
          role="dialog"
          aria-label="Sesli ve yazılı sohbet paneli"
          className={`theme-surface animate-pop fixed bottom-20 right-3 left-3 sm:left-auto sm:w-96 md:bottom-5 md:right-5 z-50 max-h-[75dvh] flex flex-col overflow-hidden ${boxRadius}`}
          style={themeEmphasisStyle}
        >
          {/* Top Header */}
          <header
            className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b shrink-0"
            style={{
              backgroundColor: 'rgba(2, 6, 23, 0.45)',
              borderColor: `${theme.board.accent}44`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`relative flex h-2.5 w-2.5 shrink-0 ${pillRadius}`}
                title={isConnected ? 'Bağlı' : 'Bağlı değil'}
              >
                {isConnected && (
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full bg-emerald-400 opacity-75 ${pillRadius}`}
                  />
                )}
                <span
                  className={`relative inline-flex h-2.5 w-2.5 ${pillRadius} ${
                    isConnected ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
              </span>

              <div className="min-w-0">
                <h2 className="theme-title text-sm font-bold text-white truncate">
                  {opponentName}
                </h2>
                <p
                  className="text-[11px] font-medium truncate"
                  style={{
                    color: isConnected ? theme.board.highlight : 'rgba(226, 232, 240, 0.65)',
                  }}
                >
                  {isConnected
                    ? `Bağlı${mp.roomCode ? ` • Oda #${mp.roomCode}` : ''}`
                    : 'Bağlantı yok'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Sohbet panelini kapat"
              className={`w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer shrink-0 ${innerRadius}`}
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Disconnected Empty State */}
          {!isConnected ? (
            <div className="p-5 flex flex-col items-center justify-center text-center gap-4">
              <div
                className={`w-12 h-12 flex items-center justify-center border ${boxRadius}`}
                style={{
                  backgroundColor: `${theme.board.accent}1f`,
                  borderColor: `${theme.board.accent}55`,
                  color: theme.board.highlight,
                }}
              >
                <Wifi className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <p className="theme-title text-sm font-bold text-white">
                  Henüz Bir Odaya Bağlı Değilsin
                </p>
                <p className="text-xs text-slate-200/80 leading-relaxed max-w-xs">
                  Sesli ve yazılı sohbet için aynı WiFi veya oda koduyla eşleşin
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenWifiFromEmpty}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-extrabold transition hover:brightness-105 active:scale-[0.98] cursor-pointer ${innerRadius}`}
                style={{
                  backgroundColor: theme.board.highlight,
                  color: '#0f172a',
                  boxShadow: theme.isPixel ? '3px 3px 0px #000000' : undefined,
                }}
              >
                <Wifi className="w-4 h-4" />
                <span>WiFi Odasına Bağlan</span>
              </button>
            </div>
          ) : (
            <>
              {/* Live Voice Call Bar */}
              <div
                className="px-3 py-2 border-b shrink-0 space-y-2"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.28)',
                  borderColor: `${theme.board.accent}33`,
                }}
              >
                {(callState === 'idle' || callState === 'error') && (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void startCall()}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-110 cursor-pointer ${innerRadius}`}
                      style={{
                        backgroundColor: `${theme.board.accent}33`,
                        border: `1px solid ${theme.board.accent}88`,
                      }}
                    >
                      <Phone className="w-3.5 h-3.5" style={{ color: theme.board.highlight }} />
                      <span>Canlı Ses Başlat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAutoPlayVoice(!autoPlayVoice)}
                      aria-pressed={autoPlayVoice}
                      title={
                        autoPlayVoice
                          ? 'Telsiz mesajlarını otomatik oynatma açık'
                          : 'Telsiz mesajlarını otomatik oynatma kapalı'
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold border transition cursor-pointer shrink-0 ${innerRadius} ${
                        autoPlayVoice
                          ? 'text-white'
                          : 'bg-black/25 text-slate-300 border-white/15 hover:bg-white/10'
                      }`}
                      style={
                        autoPlayVoice
                          ? {
                              backgroundColor: `${theme.board.highlight}26`,
                              borderColor: `${theme.board.highlight}88`,
                              color: theme.board.highlight,
                            }
                          : undefined
                      }
                    >
                      {autoPlayVoice ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      <span>Oto Çal</span>
                    </button>
                  </div>
                )}

                {callState === 'calling' && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <span className={`w-2 h-2 bg-amber-400 animate-ping ${pillRadius}`} />
                      <span>Aranıyor...</span>
                    </div>
                    <button
                      type="button"
                      onClick={endCall}
                      className={`px-3 py-1 text-xs font-bold bg-rose-600/80 hover:bg-rose-500 text-white transition cursor-pointer ${innerRadius}`}
                    >
                      İptal
                    </button>
                  </div>
                )}

                {callState === 'ringing' && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-200 min-w-0">
                      <PhoneIncoming className="w-4 h-4 text-amber-400 animate-bounce shrink-0" />
                      <span className="truncate">Rakip sesli arıyor!</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void acceptCall()}
                        className={`px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer ${innerRadius}`}
                      >
                        Aç
                      </button>
                      <button
                        type="button"
                        onClick={rejectCall}
                        className={`px-2.5 py-1 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer ${innerRadius}`}
                      >
                        Reddet
                      </button>
                    </div>
                  </div>
                )}

                {callState === 'active' && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 min-w-0">
                      <LiveVoiceWave />
                      <span className="truncate">Canlı Ses Açık</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Sesi Aç' : 'Sustur'}
                        title={isMuted ? 'Sesi Aç' : 'Sustur'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold border transition cursor-pointer ${innerRadius} ${
                          isMuted
                            ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                            : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                        }`}
                      >
                        {isMuted ? (
                          <>
                            <MicOff className="w-3.5 h-3.5" />
                            <span>Sesi Aç</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5" />
                            <span>Sustur</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={endCall}
                        aria-label="Aramayı Kapat"
                        title="Aramayı Kapat"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer ${innerRadius}`}
                      >
                        <PhoneOff className="w-3.5 h-3.5" />
                        <span>Kapat</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Error Banner */}
                {activeBannerError && (
                  <div
                    role="alert"
                    className={`flex items-start gap-2 px-2.5 py-1.5 text-[11px] font-medium bg-rose-950/75 border border-rose-500/50 text-rose-200 ${innerRadius}`}
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span className="leading-snug">{activeBannerError}</span>
                  </div>
                )}
              </div>

              {/* Message List */}
              <div className="flex-1 min-h-[160px] overflow-y-auto px-3 py-3 space-y-2.5">
                {messages.length === 0 ? (
                  <div className="h-full min-h-[130px] flex flex-col items-center justify-center text-center px-4 text-xs text-slate-300/70">
                    <p>Henüz mesaj yok.</p>
                    <p className="mt-1">
                      Aşağıdan hızlı tepki gönder, yaz veya telsizle ses kaydı bırak!
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const bubbleRadius = theme.isPixel
                      ? 'rounded-none'
                      : msg.isMine
                        ? 'rounded-2xl rounded-br-sm'
                        : 'rounded-2xl rounded-bl-sm';

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 px-1 text-[10px] text-white/65">
                          <span className="font-semibold">
                            {msg.isMine ? 'Sen' : msg.sender || opponentName}
                          </span>
                          <span>•</span>
                          <span className="tabular-nums">{formatClockTime(msg.ts)}</span>
                        </div>

                        <div
                          className={`max-w-[85%] px-3 py-2 text-xs sm:text-sm leading-relaxed break-words border ${bubbleRadius}`}
                          style={
                            msg.isMine
                              ? {
                                  backgroundColor: `${theme.board.accent}38`,
                                  borderColor: `${theme.board.accent}99`,
                                  color: '#ffffff',
                                  boxShadow: theme.isPixel
                                    ? '2px 2px 0px #000000'
                                    : theme.isAnime
                                      ? '2px 2px 0px rgba(236, 72, 153, 0.45)'
                                      : undefined,
                                }
                              : {
                                  backgroundColor: 'rgba(15, 23, 42, 0.65)',
                                  borderColor: `${theme.board.highlight}44`,
                                  color: '#f8fafc',
                                  boxShadow: theme.isPixel
                                    ? '2px 2px 0px #000000'
                                    : theme.isAnime
                                      ? '2px 2px 0px rgba(56, 189, 248, 0.35)'
                                      : undefined,
                                }
                          }
                        >
                          {msg.kind === 'voice-clip' ? (
                            <VoiceClipPlayer
                              msg={msg}
                              isPlaying={playingId === msg.id}
                              progress={playingId === msg.id ? playProgress : 0}
                              currentSec={playingId === msg.id ? playSec : 0}
                              onTogglePlay={handleTogglePlayClip}
                              accentColor={theme.board.accent}
                              highlightColor={theme.board.highlight}
                              isPixel={theme.isPixel}
                            />
                          ) : (
                            <span>{msg.text}</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={listEndRef} />
              </div>

              {/* Quick Reactions Strip */}
              <div
                className="px-3 py-1.5 border-t flex items-center gap-1.5 overflow-x-auto shrink-0"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.2)',
                  borderColor: `${theme.board.accent}26`,
                }}
              >
                {QUICK_REACTIONS.map((reaction) => (
                  <button
                    key={reaction}
                    type="button"
                    onClick={() => sendText(reaction)}
                    className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition active:scale-95 cursor-pointer ${pillRadius}`}
                  >
                    {reaction}
                  </button>
                ))}
              </div>

              {/* Bottom Input / Walkie-Talkie Recording Bar */}
              <div
                className="p-2.5 border-t shrink-0"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.45)',
                  borderColor: `${theme.board.accent}44`,
                }}
              >
                {isRecording ? (
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex items-center gap-2 px-2.5 py-1.5 bg-rose-500/20 border border-rose-500/50 text-rose-200 text-xs font-bold flex-1 min-w-0 ${innerRadius}`}
                    >
                      <span className={`w-2.5 h-2.5 bg-rose-500 animate-pulse shrink-0 ${pillRadius}`} />
                      <span className="truncate">Kaydediliyor</span>
                      <span className="ml-auto font-mono tabular-nums text-white shrink-0">
                        {formatDuration(recordDurationSec)} / {formatDuration(MAX_RECORD_SEC)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={cancelRecording}
                      aria-label="Ses kaydını iptal et"
                      title="İptal"
                      className={`w-9 h-9 flex items-center justify-center bg-white/10 hover:bg-rose-600/40 text-slate-200 border border-white/15 transition cursor-pointer shrink-0 ${innerRadius}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={stopAndSendRecording}
                      aria-label="Sesli mesajı gönder"
                      title="Gönder"
                      className={`w-9 h-9 flex items-center justify-center text-slate-950 font-bold transition hover:brightness-110 cursor-pointer shrink-0 ${innerRadius}`}
                      style={{ backgroundColor: theme.board.highlight }}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendDraft} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draft}
                      maxLength={320}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendDraft();
                        }
                      }}
                      placeholder="Mesaj yaz..."
                      aria-label="Sohbet mesajı"
                      className={`flex-1 min-w-0 bg-slate-950/70 border px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none ${innerRadius}`}
                      style={{
                        borderColor: `${theme.board.accent}55`,
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      aria-label="Telsiz sesli mesaj kaydet"
                      title="Telsiz (Sesli Mesaj)"
                      className={`w-9 h-9 flex items-center justify-center border transition hover:bg-white/15 cursor-pointer shrink-0 ${innerRadius}`}
                      style={{
                        backgroundColor: `${theme.board.accent}22`,
                        borderColor: `${theme.board.accent}66`,
                        color: theme.board.highlight,
                      }}
                    >
                      <Mic className="w-4 h-4" />
                    </button>

                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      aria-label="Mesajı gönder"
                      title="Gönder"
                      className={`w-9 h-9 flex items-center justify-center text-slate-950 transition disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 cursor-pointer shrink-0 ${innerRadius}`}
                      style={{
                        backgroundColor: theme.board.highlight,
                      }}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
};

export default ChatPanel;
