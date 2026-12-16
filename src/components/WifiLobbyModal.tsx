import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  Radio,
  RefreshCw,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { MultiplayerController } from '../types';
import { QrCode } from './QrCode';

export interface WifiLobbyModalProps {
  open: boolean;
  onClose: () => void;
  mp: MultiplayerController;
  currentGameId: string;
  onGameSync?: (gameId: string) => void;
}

type LobbyTab = 'create' | 'join';
type LanRoom = { code: string; host: string; gameId: string };

const PLAYER_NAME_STORAGE_KEY = 'tavla_wifi_player_name';

const GAME_LABELS: Record<string, string> = {
  tavla: 'Tavla',
  dama: 'Türk Daması',
  chess: 'Satranç',
  sudoku: 'Sudoku Düello',
  cards: 'Kağıt Oyunları',
};

function getGameLabel(gameId: string): string {
  return GAME_LABELS[gameId] ?? gameId.toUpperCase();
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

export const WifiLobbyModal: React.FC<WifiLobbyModalProps> = ({
  open,
  onClose,
  mp,
  currentGameId,
  onGameSync,
}) => {
  const [tab, setTab] = useState<LobbyTab>('create');
  const [playerName, setPlayerName] = useState<string>(() => mp.myName || loadSavedName());
  const [roomInput, setRoomInput] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [probedRooms, setProbedRooms] = useState<LanRoom[] | null>(null);
  const [scanningLan, setScanningLan] = useState(false);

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

  // Sync game from host meta message when guest connects
  useEffect(() => {
    return mp.subscribe((msg) => {
      if (msg.type === 'meta' && !mp.isHost && msg.gameId && msg.gameId !== currentGameId) {
        onGameSync?.(msg.gameId);
      }
    });
  }, [mp, currentGameId, onGameSync]);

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

  const availableRooms = useMemo(() => {
    const source = probedRooms ?? mp.lanRooms;
    if (!mp.roomCode) return source;
    return source.filter((r) => r.code !== mp.roomCode);
  }, [probedRooms, mp.lanRooms, mp.roomCode]);

  const shareUrl = useMemo(() => {
    if (!mp.roomCode) return '';
    return buildShareUrl(mp.roomCode, currentGameId);
  }, [mp.roomCode, currentGameId]);

  if (!open) return null;

  const isBusy = mp.status === 'creating' || mp.status === 'connecting';
  const isWaiting = mp.status === 'waiting' && Boolean(mp.roomCode);
  const isConnected = mp.status === 'connected';
  const activeError = localError ?? mp.error;

  const getEffectiveName = () => {
    const cleaned = playerName.trim().slice(0, 24) || 'Oyuncu';
    savePlayerName(cleaned);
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

  const handleDisconnect = () => {
    setLocalError(null);
    mp.disconnect();
    void refreshRooms();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wifi-lobby-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-pop w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-emerald-500/25 shadow-2xl shadow-black/60 text-slate-100 safe-bottom">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 backdrop-blur border-b border-emerald-500/15">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <h2 id="wifi-lobby-title" className="text-base sm:text-lg font-bold text-white">
                WiFi / LAN Çok Oyunculu
              </h2>
              <p className="text-xs text-emerald-300/80">
                Aktif Oyun: <span className="font-semibold">{getGameLabel(currentGameId)}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Error alert */}
          {activeError && (
            <div className="rounded-2xl border border-rose-500/35 bg-rose-950/50 px-4 py-3 flex items-start gap-2.5 text-sm text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Connected view */}
          {isConnected ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/40 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>P2P Bağlantı Kuruldu</span>
                  </div>
                  {mp.roomCode && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 font-mono text-xs font-bold text-emerald-200">
                      ODA #{mp.roomCode}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                    <span className="block text-[11px] uppercase tracking-wider text-slate-400">
                      Sen ({mp.isHost ? 'Kurucu' : 'Misafir'})
                    </span>
                    <span className="block mt-0.5 font-semibold text-white truncate">
                      {mp.myName || playerName}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                    <span className="block text-[11px] uppercase tracking-wider text-slate-400">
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
                  className="rounded-xl px-4 py-3 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                >
                  Oyuna Dön
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/35 text-rose-200 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Bağlantıyı Kes</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Tabs (hidden while waiting for guest as host) */}
              {!isWaiting && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950/80 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setTab('create');
                    }}
                    className={`rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer ${
                      tab === 'create'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Oda Kur
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError(null);
                      setTab('join');
                    }}
                    className={`rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer ${
                      tab === 'join'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Odaya Katıl
                  </button>
                </div>
              )}

              {/* Player name input (editable before room is active) */}
              {!isWaiting && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Oyuncu Adın
                  </span>
                  <input
                    type="text"
                    value={playerName}
                    maxLength={24}
                    disabled={isBusy}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Örn: Hasan"
                    className="w-full rounded-xl bg-slate-950/90 border border-slate-700/80 focus:border-emerald-400 focus:outline-none px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 disabled:opacity-60"
                  />
                </label>
              )}

              {/* CREATE TAB */}
              {(tab === 'create' || isWaiting) && (
                <div className="space-y-4">
                  {isWaiting && mp.roomCode ? (
                    <>
                      <QrCode
                        code={mp.roomCode}
                        shareUrl={shareUrl}
                        gameLabel={getGameLabel(currentGameId)}
                      />

                      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/30 px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-sm text-emerald-200">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
                          </span>
                          <span>Rakip bağlanması bekleniyor...</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleDisconnect}
                          className="text-xs font-semibold text-rose-300 hover:text-rose-200 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 transition cursor-pointer shrink-0"
                        >
                          Odayı Kapat
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs text-slate-300 leading-relaxed">
                        Aynı WiFi ağındaki cihazlar WebRTC üzerinden doğrudan bağlanır. Oluşturulan
                        4 haneli kodu veya linki arkadaşınla paylaşman yeterli.
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCreateRoom()}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white shadow-lg shadow-emerald-950/50 transition cursor-pointer"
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
                </div>
              )}

              {/* JOIN TAB */}
              {tab === 'join' && !isWaiting && (
                <div className="space-y-4">
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleJoinRoom(roomInput);
                    }}
                  >
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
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
                        className="w-full rounded-xl bg-slate-950/90 border border-slate-700/80 focus:border-emerald-400 focus:outline-none px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.4em] text-emerald-300 placeholder:text-slate-600 disabled:opacity-60"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={isBusy || roomInput.length !== 4}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white transition cursor-pointer"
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

                  {/* Open LAN rooms */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
                        <Users className="w-4 h-4" />
                        <span>Açık LAN Odaları</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void refreshRooms()}
                        disabled={scanningLan}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-emerald-300 transition cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${scanningLan ? 'animate-spin' : ''}`}
                        />
                        <span>Yenile</span>
                      </button>
                    </div>

                    {availableRooms.length > 0 ? (
                      <div className="space-y-2">
                        {availableRooms.map((room) => (
                          <div
                            key={room.code}
                            className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm text-white truncate">
                                  {room.host}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/25 text-[11px] font-medium text-emerald-300">
                                  {getGameLabel(room.gameId)}
                                </span>
                              </div>
                              <span className="text-xs font-mono text-slate-400">
                                Kod: {room.code}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRoomInput(room.code);
                                void handleJoinRoom(room.code, room.gameId);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white transition cursor-pointer shrink-0"
                            >
                              Katıl
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Yerel ağda yayınlanan oda bulunamadı. Yukarıdan 4 haneli oda kodunu girerek
                        doğrudan bağlanabilirsin.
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
