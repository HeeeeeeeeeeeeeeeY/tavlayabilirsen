import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Loader2,
  LogOut,
  Radio,
  RefreshCw,
  Users,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { MultiplayerController, OnlinePlayer, OnlineRoom } from '../types';
import { useTheme } from '../theme/ThemeContext';
import { QrCode } from './QrCode';

export interface WifiLobbyModalProps {
  open: boolean;
  onClose: () => void;
  mp: MultiplayerController;
  currentGameId: string;
  onGameSync?: (gameId: string) => void;
}

type LobbyTab = 'lobby' | 'create' | 'join';
type LanRoom = { code: string; host: string; gameId: string };

const PLAYER_NAME_STORAGE_KEY = 'tavla_wifi_player_name';

const GAME_LABELS: Record<string, string> = {
  tavla: 'Tavla',
  dama: 'Türk Daması',
  chess: 'Satranç',
  sudoku: 'Sudoku Düello',
  cards: 'Kağıt Oyunları',
  liarsbar: "Liar's Bar",
};

function getGameLabel(gameId: string): string {
  return GAME_LABELS[gameId] ?? gameId.toUpperCase();
}

function getPlayerStatusMeta(status: OnlinePlayer['status']): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'waiting':
      return {
        label: 'Oda Bekliyor',
        badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
      };
    case 'playing':
      return {
        label: 'Oyunda',
        badgeClass: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
      };
    case 'lobby':
    default:
      return {
        label: 'Lobide',
        badgeClass: 'bg-slate-500/15 border-slate-500/30 text-slate-300',
      };
  }
}

function getContrastTextColor(hexColor: string): string {
  const normalized = hexColor.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return '#ffffff';
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 128 ? '#0b1120' : '#ffffff';
}

function loadSavedName(): string {
  if (typeof window === 'undefined') return 'Oyuncu';
  try {
    const saved = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim().slice(0, 24) : 'Oyuncu';
  } catch {
    return 'Oyuncu';
  }
}

function savePlayerName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = name.trim().slice(0, 24);
    if (cleaned) {
      window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage errors in private mode.
  }
}

function buildShareUrl(roomCode: string, gameId: string): string {
  if (typeof window === 'undefined') {
    return `?room=${encodeURIComponent(roomCode)}&game=${encodeURIComponent(gameId)}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('room', roomCode);
  url.searchParams.set('game', gameId);
  return url.toString();
}

async function probeLanRooms(): Promise<LanRoom[] | null> {
  if (typeof window === 'undefined' || !window.location?.hostname) return null;
  if (window.location.protocol !== 'http:') return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 800);
  try {
    const res = await fetch(`http://${window.location.hostname}:4040/rooms`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const list = Array.isArray(data)
      ? data
      : typeof data === 'object' &&
          data !== null &&
          Array.isArray((data as { rooms?: unknown }).rooms)
        ? (data as { rooms: unknown[] }).rooms
        : [];
    return list.filter(
      (item): item is LanRoom =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LanRoom).code === 'string' &&
        typeof (item as LanRoom).host === 'string' &&
        typeof (item as LanRoom).gameId === 'string',
    );
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

interface RoomRowProps {
  room: Pick<OnlineRoom, 'code' | 'host' | 'gameId'> & { sameWifi?: boolean };
  disabled: boolean;
  accentColor: string;
  accentTextColor: string;
  onJoin: (code: string, gameId: string) => void;
}

const RoomRow: React.FC<RoomRowProps> = ({
  room,
  disabled,
  accentColor,
  accentTextColor,
  onJoin,
}) => (
  <div
    className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors"
    style={{
      backgroundColor: 'rgba(2, 6, 23, 0.44)',
      borderColor: 'var(--border-card)',
    }}
  >
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold text-sm truncate" style={{ color: 'var(--text-main)' }}>
          {room.host}
        </span>
        {room.sameWifi ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300">
            <Wifi className="w-3 h-3" />
            <span>Aynı WiFi</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-500/15 border border-slate-500/30 text-[11px] font-medium text-slate-300">
            <Globe className="w-3 h-3" />
            <span>Online</span>
          </span>
        )}
        <span
          className="px-2 py-0.5 rounded-md border text-[11px] font-medium"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            borderColor: 'var(--border-card)',
            color: 'var(--text-muted)',
          }}
        >
          {getGameLabel(room.gameId)}
        </span>
      </div>
      <span className="block text-xs font-mono opacity-75" style={{ color: 'var(--text-muted)' }}>
        Oda Kodu: {room.code}
      </span>
    </div>

    <button
      type="button"
      disabled={disabled}
      onClick={() => onJoin(room.code, room.gameId)}
      className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
      style={{
        backgroundColor: accentColor,
        color: accentTextColor,
      }}
    >
      Katıl
    </button>
  </div>
);

interface PlayerRowProps {
  player: OnlinePlayer;
  activeRoomCode: string | null;
  disabled: boolean;
  accentColor: string;
  accentTextColor: string;
  onJoin: (code: string, gameId: string) => void;
}

const PlayerRow: React.FC<PlayerRowProps> = ({
  player,
  activeRoomCode,
  disabled,
  accentColor,
  accentTextColor,
  onJoin,
}) => {
  const statusMeta = getPlayerStatusMeta(player.status);
  const canJoinPlayerRoom = Boolean(player.roomCode && player.roomCode !== activeRoomCode);

  return (
    <div
      className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
      style={{
        backgroundColor: 'rgba(2, 6, 23, 0.34)',
        borderColor: 'var(--border-card)',
      }}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              player.sameWifi ? 'bg-emerald-400' : 'bg-sky-400'
            }`}
            aria-hidden="true"
          />
          <span className="font-semibold text-sm truncate" style={{ color: 'var(--text-main)' }}>
            {player.name}
          </span>
          {player.sameWifi && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300">
              Aynı WiFi
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            className="px-2 py-0.5 rounded-md border font-medium"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              borderColor: 'var(--border-card)',
              color: 'var(--text-muted)',
            }}
          >
            {getGameLabel(player.gameId)}
          </span>
          <span className={`px-2 py-0.5 rounded-md border font-medium ${statusMeta.badgeClass}`}>
            {statusMeta.label}
          </span>
          {player.roomCode && (
            <span className="font-mono opacity-75" style={{ color: 'var(--text-muted)' }}>
              #{player.roomCode}
            </span>
          )}
        </div>
      </div>

      {canJoinPlayerRoom && player.roomCode && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onJoin(player.roomCode!, player.gameId)}
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
          style={{
            backgroundColor: accentColor,
            color: accentTextColor,
          }}
        >
          Katıl
        </button>
      )}
    </div>
  );
};

export const WifiLobbyModal: React.FC<WifiLobbyModalProps> = ({
  open,
  onClose,
  mp,
  currentGameId,
  onGameSync,
}) => {
  const { theme } = useTheme();
  const [tab, setTab] = useState<LobbyTab>('lobby');
  const [playerName, setPlayerName] = useState<string>(() => mp.myName || loadSavedName());
  const [roomInput, setRoomInput] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [probedRooms, setProbedRooms] = useState<LanRoom[] | null>(null);
  const [scanningLan, setScanningLan] = useState(false);
  const [quickMatching, setQuickMatching] = useState(false);

  const accentColor = theme.board.accent;
  const accentTextColor = useMemo(() => getContrastTextColor(accentColor), [accentColor]);

  const refreshRooms = useCallback(async () => {
    setScanningLan(true);
    const rooms = await probeLanRooms();
    if (rooms !== null) {
      setProbedRooms(rooms);
    }
    setScanningLan(false);
  }, []);

  // Pre-fill invite query params (?room=KOD&game=OYUN) if present
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = (params.get('room') ?? '').replace(/\D/g, '').slice(0, 4);
    const gameParam = (params.get('game') ?? '').trim();
    if (roomParam.length === 4) {
      setRoomInput(roomParam);
      setTab('join');
    }
    if (gameParam && gameParam !== currentGameId) {
      onGameSync?.(gameParam);
    }
    // Only inspect URL params once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Probe LAN rooms whenever lobby opens
  useEffect(() => {
    if (!open) return;
    void refreshRooms();
  }, [open, refreshRooms]);

  // Keep presence context synced with active name & game
  useEffect(() => {
    const cleaned = playerName.trim().slice(0, 24) || 'Oyuncu';
    mp.setPresenceContext(cleaned, currentGameId);
  }, [open, playerName, currentGameId, mp.setPresenceContext]);

  // Sync game from host meta message when guest connects
  useEffect(() => {
    return mp.subscribe((msg) => {
      if (msg.type === 'meta' && !mp.isHost && msg.gameId && msg.gameId !== currentGameId) {
        onGameSync?.(msg.gameId);
      }
    });
  }, [mp.subscribe, mp.isHost, currentGameId, onGameSync]);

  // Close with Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const availableLanRooms = useMemo(() => {
    const source = probedRooms ?? mp.lanRooms;
    if (!mp.roomCode) return source;
    return source.filter((r) => r.code !== mp.roomCode);
  }, [probedRooms, mp.lanRooms, mp.roomCode]);

  const sameWifiRooms = useMemo(
    () => mp.onlineRooms.filter((r) => r.sameWifi && r.code !== mp.roomCode),
    [mp.onlineRooms, mp.roomCode],
  );

  const sameWifiPlayers = useMemo(
    () => mp.onlinePlayers.filter((p) => p.sameWifi),
    [mp.onlinePlayers],
  );

  const worldRooms = useMemo(
    () => mp.onlineRooms.filter((r) => !r.sameWifi && r.code !== mp.roomCode),
    [mp.onlineRooms, mp.roomCode],
  );

  const worldPlayers = useMemo(
    () => mp.onlinePlayers.filter((p) => !p.sameWifi),
    [mp.onlinePlayers],
  );

  const shareUrl = useMemo(() => {
    if (!mp.roomCode) return '';
    return buildShareUrl(mp.roomCode, currentGameId);
  }, [mp.roomCode, currentGameId]);

  if (!open) return null;

  const isBusy = mp.status === 'creating' || mp.status === 'connecting' || quickMatching;
  const isWaiting = mp.status === 'waiting' && Boolean(mp.roomCode);
  const isConnected = mp.status === 'connected';
  const activeError = localError ?? mp.error;

  const getEffectiveName = (): string => {
    const cleaned = playerName.trim().slice(0, 24) || 'Oyuncu';
    savePlayerName(cleaned);
    mp.setPresenceContext(cleaned, currentGameId);
    return cleaned;
  };

  const handleCreateRoom = async () => {
    setLocalError(null);
    const name = getEffectiveName();
    try {
      await mp.createRoom(currentGameId, name);
      void refreshRooms();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Oda oluşturulamadı.');
    }
  };

  const handleJoinRoom = async (targetCode: string, targetGameId?: string) => {
    setLocalError(null);
    const cleanedCode = targetCode.replace(/\D/g, '').slice(0, 4);
    if (cleanedCode.length !== 4) {
      setLocalError('Lütfen 4 haneli oda kodunu girin.');
      return;
    }
    const name = getEffectiveName();
    if (targetGameId && targetGameId !== currentGameId) {
      onGameSync?.(targetGameId);
    }
    try {
      await mp.joinRoom(cleanedCode, name);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Odaya bağlanılamadı.');
    }
  };

  const handleQuickMatch = async () => {
    setLocalError(null);
    setQuickMatching(true);
    const name = getEffectiveName();
    try {
      await mp.quickMatch(currentGameId, name);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Hızlı eşleşme başlatılamadı.');
    } finally {
      setQuickMatching(false);
    }
  };

  const handleDisconnect = () => {
    setLocalError(null);
    mp.disconnect();
    void refreshRooms();
  };

  const tabs: Array<{ id: LobbyTab; label: string }> = [
    { id: 'lobby', label: 'Lobi' },
    { id: 'create', label: 'Oda Kur' },
    { id: 'join', label: 'Kodla Katıl' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wifi-lobby-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-pop w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border safe-bottom"
        style={{
          backgroundColor: theme.board.frameBg,
          borderColor: 'var(--border-card)',
          color: 'var(--text-main)',
          boxShadow: theme.isPixel
            ? '4px 4px 0px #000000'
            : '0 24px 60px -16px rgba(0, 0, 0, 0.82)',
        }}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'var(--bg-header)',
            borderColor: 'var(--border-card)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'rgba(2, 6, 23, 0.45)',
                borderColor: 'var(--border-card)',
                color: accentColor,
              }}
            >
              <Wifi className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="wifi-lobby-title"
                className="text-base sm:text-lg font-bold truncate"
                style={{ fontFamily: theme.fontDisplay, color: 'var(--text-main)' }}
              >
                Online &amp; Aynı WiFi Lobi
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>
                  Aktif Oyun:{' '}
                  <strong className="font-semibold" style={{ color: 'var(--text-main)' }}>
                    {getGameLabel(currentGameId)}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-medium text-emerald-300">
                  Aynı WiFi: {mp.sameWifiCount}
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-500/30 text-[11px] font-medium text-slate-300">
                  Online: {mp.onlineCount}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl border flex items-center justify-center transition hover:opacity-85 cursor-pointer shrink-0"
            style={{
              backgroundColor: 'rgba(2, 6, 23, 0.45)',
              borderColor: 'var(--border-card)',
              color: 'var(--text-muted)',
            }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Error alert */}
          {activeError && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 flex items-start gap-2.5 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Connected view */}
          {isConnected ? (
            <div className="space-y-4">
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.46)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Bağlantı Kuruldu</span>
                  </div>
                  {mp.roomCode && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 font-mono text-xs font-bold text-emerald-200">
                      ODA #{mp.roomCode}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.52)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <span
                      className="block text-[11px] uppercase tracking-wider opacity-80"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Sen ({mp.isHost ? 'Kurucu' : 'Misafir'})
                    </span>
                    <span
                      className="block mt-0.5 font-semibold truncate"
                      style={{ color: 'var(--text-main)' }}
                    >
                      {mp.myName || playerName}
                    </span>
                  </div>
                  <div
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.52)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <span
                      className="block text-[11px] uppercase tracking-wider opacity-80"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Rakip ({mp.isHost ? 'Misafir' : 'Kurucu'})
                    </span>
                    <span className="block mt-0.5 font-semibold text-emerald-300 truncate">
                      {mp.peerName || 'Bağlanıyor...'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-3 text-sm font-bold transition hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: accentColor,
                    color: accentTextColor,
                  }}
                >
                  Oyuna Dön
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Ayrıl</span>
                </button>
              </div>
            </div>
          ) : isWaiting && mp.roomCode ? (
            /* Waiting as host (via Oda Kur or Hızlı Eşleş) */
            <div className="space-y-4">
              <QrCode
                code={mp.roomCode}
                shareUrl={shareUrl}
                gameLabel={getGameLabel(currentGameId)}
              />

              <div
                className="rounded-2xl border px-4 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.46)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <div className="flex items-center gap-2.5 text-sm text-emerald-200">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
                  </span>
                  <span>Rakip bağlanması bekleniyor...</span>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="text-xs font-semibold text-rose-200 hover:text-white px-3 py-1.5 rounded-lg bg-rose-600/25 border border-rose-500/40 transition cursor-pointer shrink-0"
                >
                  Odayı Kapat
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Top Bar: Player Name + Quick Match */}
              <div
                className="rounded-2xl border p-3.5 space-y-2.5"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.42)',
                  borderColor: 'var(--border-card)',
                }}
              >
                <label className="block space-y-1.5">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Oyuncu Adın
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={playerName}
                      maxLength={24}
                      disabled={isBusy}
                      onChange={(e) => setPlayerName(e.target.value)}
                      onBlur={() => savePlayerName(playerName)}
                      placeholder="Örn: Hasan"
                      className="flex-1 min-w-0 rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none disabled:opacity-60"
                      style={{
                        backgroundColor: 'rgba(2, 6, 23, 0.65)',
                        borderColor: 'var(--border-card)',
                        color: 'var(--text-main)',
                      }}
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickMatch()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer shrink-0"
                      style={{
                        backgroundColor: accentColor,
                        color: accentTextColor,
                      }}
                    >
                      {quickMatching ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Eşleşiyor...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4" />
                          <span>Hızlı Eşleş</span>
                        </>
                      )}
                    </button>
                  </div>
                </label>
              </div>

              {/* 3 Tabs */}
              <div
                className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.55)',
                  borderColor: 'var(--border-card)',
                }}
              >
                {tabs.map((item) => {
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setLocalError(null);
                        setTab(item.id);
                      }}
                      className="rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition cursor-pointer"
                      style={
                        isActive
                          ? {
                              backgroundColor: accentColor,
                              color: accentTextColor,
                            }
                          : {
                              color: 'var(--text-muted)',
                            }
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* LOBBY TAB */}
              {tab === 'lobby' && (
                <div className="space-y-4">
                  {/* Same WiFi Players & Open Rooms */}
                  <section
                    className="rounded-2xl border p-3.5 space-y-3"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.42)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                        <Wifi className="w-4 h-4 shrink-0" />
                        <span>Aynı WiFi&apos;daki Oyuncular &amp; Açık Odalar</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 shrink-0">
                        {mp.sameWifiCount}
                      </span>
                    </div>

                    {sameWifiRooms.length > 0 || sameWifiPlayers.length > 0 ? (
                      <div className="space-y-2">
                        {sameWifiRooms.map((room) => (
                          <RoomRow
                            key={`wifi-room-${room.code}`}
                            room={room}
                            disabled={isBusy}
                            accentColor={accentColor}
                            accentTextColor={accentTextColor}
                            onJoin={(code, gameId) => void handleJoinRoom(code, gameId)}
                          />
                        ))}
                        {sameWifiPlayers.map((player) => (
                          <PlayerRow
                            key={`wifi-player-${player.id}`}
                            player={player}
                            activeRoomCode={mp.roomCode}
                            disabled={isBusy}
                            accentColor={accentColor}
                            accentTextColor={accentTextColor}
                            onJoin={(code, gameId) => void handleJoinRoom(code, gameId)}
                          />
                        ))}
                      </div>
                    ) : (
                      <p
                        className="text-xs leading-relaxed opacity-85"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Aynı WiFi&apos;da başka cihazda siteyi açınca burada otomatik görünür.
                      </p>
                    )}
                  </section>

                  {/* World Online Open Rooms & Players */}
                  <section
                    className="rounded-2xl border p-3.5 space-y-3"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.42)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Globe className="w-4 h-4 shrink-0" />
                        <span>Online Açık Odalar &amp; Çevrimiçi Oyuncular</span>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded-full border text-[11px] font-bold shrink-0"
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          borderColor: 'var(--border-card)',
                          color: 'var(--text-main)',
                        }}
                      >
                        {worldRooms.length + worldPlayers.length}
                      </span>
                    </div>

                    {worldRooms.length > 0 || worldPlayers.length > 0 ? (
                      <div className="space-y-2">
                        {worldRooms.map((room) => (
                          <RoomRow
                            key={`online-room-${room.code}`}
                            room={room}
                            disabled={isBusy}
                            accentColor={accentColor}
                            accentTextColor={accentTextColor}
                            onJoin={(code, gameId) => void handleJoinRoom(code, gameId)}
                          />
                        ))}
                        {worldPlayers.map((player) => (
                          <PlayerRow
                            key={`online-player-${player.id}`}
                            player={player}
                            activeRoomCode={mp.roomCode}
                            disabled={isBusy}
                            accentColor={accentColor}
                            accentTextColor={accentTextColor}
                            onJoin={(code, gameId) => void handleJoinRoom(code, gameId)}
                          />
                        ))}
                      </div>
                    ) : (
                      <p
                        className="text-xs leading-relaxed opacity-85"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Şu an başka çevrimiçi oda veya oyuncu görünmüyor. Hızlı Eşleş&apos;i
                        kullanabilir ya da Oda Kur sekmesinden yeni bir oda açabilirsin.
                      </p>
                    )}
                  </section>
                </div>
              )}

              {/* CREATE TAB */}
              {tab === 'create' && (
                <div className="space-y-3">
                  <div
                    className="rounded-2xl border p-3.5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.42)',
                      borderColor: 'var(--border-card)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Yeni bir oda oluşturduğunda aynı WiFi&apos;daki cihazlarda ve online lobide
                    anında görünür. Ayrıca 4 haneli kodu veya QR linkini arkadaşınla paylaşarak
                    doğrudan bağlanabilirsiniz.
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleCreateRoom()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
                    style={{
                      backgroundColor: accentColor,
                      color: accentTextColor,
                    }}
                  >
                    {mp.status === 'creating' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Oda Oluşturuluyor...</span>
                      </>
                    ) : (
                      <>
                        <Radio className="w-4 h-4" />
                        <span>{getGameLabel(currentGameId)} Odası Kur</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* JOIN BY CODE TAB */}
              {tab === 'join' && (
                <div className="space-y-4">
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleJoinRoom(roomInput);
                    }}
                  >
                    <label className="block space-y-1.5">
                      <span
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        4 Haneli Oda Kodu
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={4}
                        value={roomInput}
                        disabled={isBusy}
                        onChange={(e) =>
                          setRoomInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                        }
                        placeholder="4821"
                        className="w-full rounded-xl border px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.4em] focus:outline-none disabled:opacity-60"
                        style={{
                          backgroundColor: 'rgba(2, 6, 23, 0.65)',
                          borderColor: 'var(--border-card)',
                          color: accentColor,
                        }}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={isBusy || roomInput.length !== 4}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      style={{
                        backgroundColor: accentColor,
                        color: accentTextColor,
                      }}
                    >
                      {mp.status === 'connecting' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Odaya Bağlanılıyor...</span>
                        </>
                      ) : (
                        <span>Odaya Katıl</span>
                      )}
                    </button>
                  </form>

                  {/* Open LAN rooms helper */}
                  <div
                    className="rounded-2xl border p-3.5 space-y-2.5"
                    style={{
                      backgroundColor: 'rgba(2, 6, 23, 0.42)',
                      borderColor: 'var(--border-card)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                        <Users className="w-4 h-4" />
                        <span>Açık LAN Odaları</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void refreshRooms()}
                        disabled={scanningLan}
                        className="inline-flex items-center gap-1 text-xs transition hover:opacity-85 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${scanningLan ? 'animate-spin' : ''}`}
                        />
                        <span>Yenile</span>
                      </button>
                    </div>

                    {availableLanRooms.length > 0 ? (
                      <div className="space-y-2">
                        {availableLanRooms.map((room) => (
                          <RoomRow
                            key={`lan-${room.code}`}
                            room={{ ...room, sameWifi: true }}
                            disabled={isBusy}
                            accentColor={accentColor}
                            accentTextColor={accentTextColor}
                            onJoin={(code, gameId) => {
                              setRoomInput(code);
                              void handleJoinRoom(code, gameId);
                            }}
                          />
                        ))}
                      </div>
                    ) : (
                      <p
                        className="text-xs leading-relaxed opacity-85"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Yerel ağda yayınlanan oda bulunamadı. Yukarıdan 4 haneli oda kodunu girerek
                        veya Lobi sekmesinden doğrudan bağlanabilirsin.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
