import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import type { MultiplayerController, NetMessage } from '../types';

const PEER_PREFIX = 'tavla-app-room-';
const LAN_PORT = 4040;
const LAN_TIMEOUT_MS = 800;
const CONNECT_TIMEOUT_MS = 15000;

type LanRoom = { code: string; host: string; gameId: string };
type Status = MultiplayerController['status'];

function getLanEndpoint(path = '/rooms'): string | null {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return null;
  }
  return `http://${window.location.hostname}:${LAN_PORT}${path}`;
}

function generateRoomCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function cleanRoomCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 4);
}

function cleanPlayerName(raw: string): string {
  const trimmed = raw.trim().slice(0, 24);
  return trimmed || 'Oyuncu';
}

function isNetMessage(value: unknown): value is NetMessage {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.type === 'string' &&
    typeof candidate.gameId === 'string' &&
    'payload' in candidate
  );
}

function extractMetaName(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const name = (payload as Record<string, unknown>).name;
  if (typeof name === 'string' && name.trim()) {
    return name.trim().slice(0, 24);
  }
  return null;
}

function getPeerErrorType(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'type' in err) {
    const t = (err as { type?: unknown }).type;
    if (typeof t === 'string') return t;
  }
  return '';
}

function formatPeerError(err: unknown, fallback: string): string {
  const errType = getPeerErrorType(err);
  switch (errType) {
    case 'peer-unavailable':
      return 'Oda bulunamadı. Kodu kontrol edip tekrar deneyin.';
    case 'unavailable-id':
      return 'Bu oda kodu şu an kullanımda. Tekrar deneyin.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Sinyal sunucusuna bağlanılamadı. İnternet/WiFi bağlantınızı kontrol edin.';
    case 'webrtc':
      return 'WebRTC P2P bağlantısı kurulamadı.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return fallback;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = LAN_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLanRoomsSilent(): Promise<LanRoom[]> {
  const url = getLanEndpoint('/rooms');
  if (!url) return [];
  try {
    const res = await fetchWithTimeout(url, { method: 'GET' });
    if (!res.ok) return [];
    const data: unknown = await res.json();
    const list = Array.isArray(data)
      ? data
      : typeof data === 'object' && data !== null && Array.isArray((data as { rooms?: unknown }).rooms)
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
    return [];
  }
}

async function registerLanRoomSilent(room: LanRoom): Promise<void> {
  const url = getLanEndpoint('/rooms');
  if (!url) return;
  try {
    await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(room),
    });
  } catch {
    // LAN server is optional; silently ignore when unavailable.
  }
}

async function unregisterLanRoomSilent(code: string): Promise<void> {
  const url = getLanEndpoint(`/rooms/${encodeURIComponent(code)}`);
  if (!url) return;
  try {
    await fetchWithTimeout(url, { method: 'DELETE' });
  } catch {
    // LAN server is optional; silently ignore when unavailable.
  }
}

function createPeerInstance(peerId?: string): Peer {
  const options = {
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    },
  };
  return peerId ? new Peer(peerId, options) : new Peer(options);
}

export function useMultiplayer(): MultiplayerController {
  const [status, setStatus] = useState<Status>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [peerName, setPeerName] = useState('');
  const [myName, setMyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lanRooms, setLanRooms] = useState<LanRoom[]>([]);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const subscribersRef = useRef<Set<(msg: NetMessage) => void>>(new Set());
  const statusRef = useRef<Status>('idle');
  const isHostRef = useRef(false);
  const roomCodeRef = useRef<string | null>(null);
  const myNameRef = useRef('');
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  statusRef.current = status;
  isHostRef.current = isHost;
  roomCodeRef.current = roomCode;
  myNameRef.current = myName;

  const refreshLanRooms = useCallback(async () => {
    const rooms = await fetchLanRoomsSilent();
    setLanRooms(rooms);
  }, []);

  const clearTimers = useCallback(() => {
    if (connectTimerRef.current !== null) {
      clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    if (heartbeatTimerRef.current !== null) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  const cleanupPeer = useCallback(
    (notifyLanDelete = true) => {
      clearTimers();

      const activeCode = roomCodeRef.current;
      const wasHost = isHostRef.current;

      const conn = connRef.current;
      connRef.current = null;
      if (conn) {
        try {
          conn.close();
        } catch {
          // Ignore close errors during teardown.
        }
      }

      const peer = peerRef.current;
      peerRef.current = null;
      if (peer) {
        try {
          peer.destroy();
        } catch {
          // Ignore destroy errors during teardown.
        }
      }

      if (notifyLanDelete && wasHost && activeCode) {
        void unregisterLanRoomSilent(activeCode);
      }
    },
    [clearTimers],
  );

  const emitMessage = useCallback((raw: unknown) => {
    if (!isNetMessage(raw)) return;
    if (raw.type === 'meta') {
      const remoteName = extractMetaName(raw.payload);
      if (remoteName) {
        setPeerName(remoteName);
      }
    }
    subscribersRef.current.forEach((handler) => {
      try {
        handler(raw);
      } catch {
        // Prevent a subscriber error from breaking other listeners.
      }
    });
  }, []);

  const attachConnectionListeners = useCallback(
    (conn: DataConnection, onOpened?: () => void, onFailed?: (reason: string) => void) => {
      let opened = false;

      conn.on('open', () => {
        if (connRef.current !== conn) return;
        opened = true;
        if (connectTimerRef.current !== null) {
          clearTimeout(connectTimerRef.current);
          connectTimerRef.current = null;
        }
        setStatus('connected');
        setError(null);
        onOpened?.();
      });

      conn.on('data', (data) => {
        if (connRef.current !== conn) return;
        emitMessage(data);
      });

      conn.on('close', () => {
        if (connRef.current !== conn) return;
        connRef.current = null;
        setPeerName('');
        if (isHostRef.current && peerRef.current && !peerRef.current.destroyed) {
          setStatus('waiting');
          setError('Misafir bağlantıyı kapattı. Yeni oyuncu bekleniyor.');
        } else {
          cleanupPeer(false);
          setStatus('idle');
          setRoomCode(null);
          setIsHost(false);
          setError('Bağlantı sonlandırıldı.');
        }
      });

      conn.on('error', (err) => {
        if (connRef.current !== conn) return;
        const msg = formatPeerError(err, 'Veri kanalı hatası oluştu.');
        if (!opened) {
          onFailed?.(msg);
        }
        setError(msg);
      });
    },
    [cleanupPeer, emitMessage],
  );

  const createRoom = useCallback(
    async (gameId: string, playerName: string): Promise<string> => {
      cleanupPeer(true);

      const safeName = cleanPlayerName(playerName);
      setMyName(safeName);
      setPeerName('');
      setError(null);
      setIsHost(true);
      setStatus('creating');

      const attemptCreate = (retriesLeft: number): Promise<string> => {
        const code = generateRoomCode();
        setRoomCode(code);

        return new Promise<string>((resolve, reject) => {
          const peer = createPeerInstance(`${PEER_PREFIX}${code}`);
          peerRef.current = peer;
          let settled = false;

          peer.on('open', () => {
            if (peerRef.current !== peer) return;
            settled = true;
            setStatus('waiting');
            setError(null);

            const roomEntry: LanRoom = { code, host: safeName, gameId };
            void registerLanRoomSilent(roomEntry).then(() => refreshLanRooms());

            heartbeatTimerRef.current = setInterval(() => {
              if (peerRef.current === peer && !peer.destroyed && statusRef.current === 'waiting') {
                void registerLanRoomSilent(roomEntry);
              }
            }, 60_000);

            resolve(code);
          });

          peer.on('connection', (incomingConn) => {
            if (peerRef.current !== peer) return;
            if (connRef.current && connRef.current !== incomingConn) {
              try {
                connRef.current.close();
              } catch {
                // Ignore close errors for superseded connection.
              }
            }
            connRef.current = incomingConn;

            const sendHostMeta = () => {
              if (!incomingConn.open) return;
              const metaMsg: NetMessage = {
                type: 'meta',
                gameId,
                payload: { name: safeName },
                sender: safeName,
                ts: Date.now(),
              };
              try {
                incomingConn.send(metaMsg);
              } catch {
                // Ignore if socket closes simultaneously.
              }
            };

            attachConnectionListeners(incomingConn, sendHostMeta);

            if (incomingConn.open) {
              setStatus('connected');
              setError(null);
              sendHostMeta();
            }
          });

          peer.on('error', (err) => {
            if (peerRef.current !== peer) return;
            const errType = getPeerErrorType(err);

            if (!settled && errType === 'unavailable-id' && retriesLeft > 0) {
              peerRef.current = null;
              try {
                peer.destroy();
              } catch {
                // Ignore destroy error.
              }
              attemptCreate(retriesLeft - 1).then(resolve, reject);
              return;
            }

            const message = formatPeerError(err, 'Oda oluşturulamadı.');
            setError(message);
            if (!settled) {
              settled = true;
              cleanupPeer(false);
              setStatus('error');
              setRoomCode(null);
              setIsHost(false);
              reject(new Error(message));
            }
          });
        });
      };

      return attemptCreate(2);
    },
    [attachConnectionListeners, cleanupPeer, refreshLanRooms],
  );

  const joinRoom = useCallback(
    async (targetCode: string, playerName: string): Promise<void> => {
      const cleanCode = cleanRoomCode(targetCode);
      if (cleanCode.length !== 4) {
        const msg = 'Lütfen geçerli 4 haneli oda kodunu girin.';
        setError(msg);
        setStatus('error');
        throw new Error(msg);
      }

      cleanupPeer(true);

      const safeName = cleanPlayerName(playerName);
      setMyName(safeName);
      setPeerName('');
      setError(null);
      setIsHost(false);
      setRoomCode(cleanCode);
      setStatus('connecting');

      return new Promise<void>((resolve, reject) => {
        const peer = createPeerInstance();
        peerRef.current = peer;
        let settled = false;

        const fail = (message: string) => {
          if (settled) return;
          settled = true;
          cleanupPeer(false);
          setStatus('error');
          setError(message);
          reject(new Error(message));
        };

        connectTimerRef.current = setTimeout(() => {
          fail('Odaya bağlanılamadı (zaman aşımı). Oda kodunu kontrol edin.');
        }, CONNECT_TIMEOUT_MS);

        peer.on('open', () => {
          if (peerRef.current !== peer || settled) return;
          const conn = peer.connect(`${PEER_PREFIX}${cleanCode}`, { reliable: true });
          connRef.current = conn;

          const onOpen = () => {
            if (settled) return;
            settled = true;
            const metaMsg: NetMessage = {
              type: 'meta',
              gameId: '',
              payload: { name: safeName },
              sender: safeName,
              ts: Date.now(),
            };
            try {
              conn.send(metaMsg);
            } catch {
              // Ignore transient send error.
            }
            resolve();
          };

          attachConnectionListeners(conn, onOpen, fail);

          if (conn.open) {
            if (connectTimerRef.current !== null) {
              clearTimeout(connectTimerRef.current);
              connectTimerRef.current = null;
            }
            setStatus('connected');
            setError(null);
            onOpen();
          }
        });

        peer.on('error', (err) => {
          if (peerRef.current !== peer) return;
          const message = formatPeerError(err, 'Odaya bağlanırken hata oluştu.');
          if (!settled) {
            fail(message);
          } else {
            setError(message);
          }
        });
      });
    },
    [attachConnectionListeners, cleanupPeer],
  );

  const send = useCallback((msg: NetMessage) => {
    const conn = connRef.current;
    if (!conn || !conn.open) return;
    const enriched: NetMessage = {
      ...msg,
      sender: msg.sender ?? (myNameRef.current || undefined),
      ts: msg.ts ?? Date.now(),
    };
    try {
      conn.send(enriched);
    } catch {
      // Ignore send failure when connection is closing.
    }
  }, []);

  const subscribe = useCallback((handler: (msg: NetMessage) => void): (() => void) => {
    subscribersRef.current.add(handler);
    return () => {
      subscribersRef.current.delete(handler);
    };
  }, []);

  const disconnect = useCallback(() => {
    cleanupPeer(true);
    setStatus('idle');
    setRoomCode(null);
    setIsHost(false);
    setPeerName('');
    setError(null);
    void refreshLanRooms();
  }, [cleanupPeer, refreshLanRooms]);

  useEffect(() => {
    void refreshLanRooms();
    return () => {
      cleanupPeer(true);
    };
  }, [cleanupPeer, refreshLanRooms]);

  return {
    status,
    roomCode,
    isHost,
    peerName,
    myName,
    error,
    lanRooms,
    createRoom,
    joinRoom,
    send,
    subscribe,
    disconnect,
  };
}
