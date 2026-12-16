import { useCallback, useEffect, useRef, useState } from 'react';
import type { MultiplayerController, NetMessage } from '../types';
import { MqttWsClient } from './mqttWsClient';

const TOPIC_PREFIX = 'tavlayabilirsen/v2/room/';
const LAN_PORT = 4040;
const LAN_TIMEOUT_MS = 800;
const CONNECT_TIMEOUT_MS = 15000;

type LanRoom = { code: string; host: string; gameId: string };
type Status = MultiplayerController['status'];

type WireEnvelope =
  | { _sys: 'join'; from: string; name: string }
  | { _sys: 'welcome'; from: string; name: string; gameId: string }
  | { _sys: 'msg'; from: string; data: NetMessage }
  | { _sys: 'leave'; from: string };

function getLanEndpoint(path = '/rooms'): string | null {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return null;
  }
  // Prevent mixed-content errors on HTTPS deployments like Vercel.
  if (window.location.protocol !== 'http:') {
    return null;
  }
  return `http://${window.location.hostname}:${LAN_PORT}${path}`;
}

function generateRoomCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function makeClientId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `tb-${Date.now().toString(36)}-${rand}`;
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

function parseEnvelope(raw: string): WireEnvelope | null {
  try {
    const obj: unknown = JSON.parse(raw);
    if (typeof obj !== 'object' || obj === null) return null;
    const rec = obj as Record<string, unknown>;
    if (typeof rec._sys !== 'string' || typeof rec.from !== 'string') return null;
    if (rec._sys === 'join' && typeof rec.name === 'string') {
      return { _sys: 'join', from: rec.from, name: rec.name };
    }
    if (rec._sys === 'welcome' && typeof rec.name === 'string' && typeof rec.gameId === 'string') {
      return { _sys: 'welcome', from: rec.from, name: rec.name, gameId: rec.gameId };
    }
    if (rec._sys === 'msg' && isNetMessage(rec.data)) {
      return { _sys: 'msg', from: rec.from, data: rec.data };
    }
    if (rec._sys === 'leave') {
      return { _sys: 'leave', from: rec.from };
    }
    return null;
  } catch {
    return null;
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

export function useMultiplayer(): MultiplayerController {
  const [status, setStatus] = useState<Status>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [peerName, setPeerName] = useState('');
  const [myName, setMyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lanRooms, setLanRooms] = useState<LanRoom[]>([]);

  const clientRef = useRef<MqttWsClient | null>(null);
  const clientIdRef = useRef<string>(makeClientId());
  const topicRef = useRef<string | null>(null);
  const subscribersRef = useRef<Set<(msg: NetMessage) => void>>(new Set());
  const statusRef = useRef<Status>('idle');
  const isHostRef = useRef(false);
  const roomCodeRef = useRef<string | null>(null);
  const myNameRef = useRef('');
  const activeGameIdRef = useRef('tavla');
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryJoinTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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
    if (retryJoinTimerRef.current !== null) {
      clearInterval(retryJoinTimerRef.current);
      retryJoinTimerRef.current = null;
    }
    if (heartbeatTimerRef.current !== null) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  const emitMessage = useCallback((msg: NetMessage) => {
    subscribersRef.current.forEach((handler) => {
      try {
        handler(msg);
      } catch {
        // Prevent a subscriber error from breaking other listeners.
      }
    });
  }, []);

  const publishEnvelope = useCallback((env: WireEnvelope) => {
    const client = clientRef.current;
    const topic = topicRef.current;
    if (!client || !topic || !client.isConnected()) return;
    client.publish(topic, JSON.stringify(env));
  }, []);

  const cleanupConnection = useCallback(
    (notifyLeave = true) => {
      clearTimers();

      const activeCode = roomCodeRef.current;
      const wasHost = isHostRef.current;

      if (notifyLeave && clientRef.current?.isConnected() && topicRef.current) {
        publishEnvelope({ _sys: 'leave', from: clientIdRef.current });
      }

      const client = clientRef.current;
      clientRef.current = null;
      topicRef.current = null;
      if (client) {
        client.disconnect();
      }

      if (notifyLeave && wasHost && activeCode) {
        void unregisterLanRoomSilent(activeCode);
      }
    },
    [clearTimers, publishEnvelope],
  );

  const createRoom = useCallback(
    async (gameId: string, playerName: string): Promise<string> => {
      cleanupConnection(true);

      const safeName = cleanPlayerName(playerName);
      const code = generateRoomCode();
      const topic = `${TOPIC_PREFIX}${code}`;
      const myClientId = makeClientId();

      clientIdRef.current = myClientId;
      topicRef.current = topic;
      activeGameIdRef.current = gameId;

      setMyName(safeName);
      setPeerName('');
      setError(null);
      setIsHost(true);
      setRoomCode(code);
      setStatus('creating');

      const client = new MqttWsClient(myClientId);
      clientRef.current = client;

      client.onMessage((msgTopic, rawPayload) => {
        if (clientRef.current !== client || msgTopic !== topic) return;
        const env = parseEnvelope(rawPayload);
        if (!env || env.from === myClientId) return;

        if (env._sys === 'join') {
          const guestName = cleanPlayerName(env.name);
          setPeerName(guestName);
          setStatus('connected');
          setError(null);

          publishEnvelope({
            _sys: 'welcome',
            from: myClientId,
            name: safeName,
            gameId: activeGameIdRef.current,
          });

          emitMessage({
            type: 'meta',
            gameId: activeGameIdRef.current,
            payload: { name: guestName },
            sender: guestName,
            ts: Date.now(),
          });
        } else if (env._sys === 'msg') {
          emitMessage(env.data);
        } else if (env._sys === 'leave') {
          setPeerName('');
          setStatus('waiting');
          setError('Rakip odadan ayrıldı. Yeni oyuncu bekleniyor.');
        }
      });

      client.onClose(() => {
        if (clientRef.current !== client) return;
        cleanupConnection(false);
        setStatus('error');
        setError('Sunucu bağlantısı kesildi. Odayı yeniden kurun.');
      });

      try {
        await client.connect(8000);
        if (clientRef.current !== client) return code;
        client.subscribe(topic);
        setStatus('waiting');
        setError(null);

        const roomEntry: LanRoom = { code, host: safeName, gameId };
        void registerLanRoomSilent(roomEntry).then(() => refreshLanRooms());

        heartbeatTimerRef.current = setInterval(() => {
          if (clientRef.current === client && statusRef.current === 'waiting') {
            void registerLanRoomSilent(roomEntry);
          }
        }, 60_000);

        return code;
      } catch (err) {
        cleanupConnection(false);
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Oda oluşturulamadı. İnternet bağlantınızı kontrol edin.';
        setStatus('error');
        setRoomCode(null);
        setIsHost(false);
        setError(message);
        throw new Error(message);
      }
    },
    [cleanupConnection, emitMessage, publishEnvelope, refreshLanRooms],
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

      cleanupConnection(true);

      const safeName = cleanPlayerName(playerName);
      const topic = `${TOPIC_PREFIX}${cleanCode}`;
      const myClientId = makeClientId();

      clientIdRef.current = myClientId;
      topicRef.current = topic;

      setMyName(safeName);
      setPeerName('');
      setError(null);
      setIsHost(false);
      setRoomCode(cleanCode);
      setStatus('connecting');

      const client = new MqttWsClient(myClientId);
      clientRef.current = client;

      return new Promise<void>((resolve, reject) => {
        let settled = false;

        const fail = (message: string) => {
          if (settled) return;
          settled = true;
          cleanupConnection(false);
          setStatus('error');
          setError(message);
          reject(new Error(message));
        };

        connectTimerRef.current = setTimeout(() => {
          fail('Oda yanıt vermedi. Oda sahibinin ekranının açık ve kodun doğru olduğundan emin olun.');
        }, CONNECT_TIMEOUT_MS);

        client.onMessage((msgTopic, rawPayload) => {
          if (clientRef.current !== client || msgTopic !== topic) return;
          const env = parseEnvelope(rawPayload);
          if (!env || env.from === myClientId) return;

          if (env._sys === 'welcome') {
            const hostName = cleanPlayerName(env.name);
            activeGameIdRef.current = env.gameId;
            setPeerName(hostName);
            setStatus('connected');
            setError(null);

            if (!settled) {
              settled = true;
              clearTimers();
              resolve();
            }

            emitMessage({
              type: 'meta',
              gameId: env.gameId,
              payload: { name: hostName },
              sender: hostName,
              ts: Date.now(),
            });
          } else if (env._sys === 'msg') {
            emitMessage(env.data);
          } else if (env._sys === 'leave') {
            cleanupConnection(false);
            setStatus('idle');
            setRoomCode(null);
            setIsHost(false);
            setPeerName('');
            setError('Oda sahibi odayı kapattı.');
          }
        });

        client.onClose(() => {
          if (clientRef.current !== client) return;
          if (!settled) {
            fail('Sunucu bağlantısı kesildi.');
          } else {
            cleanupConnection(false);
            setStatus('error');
            setError('Sunucu bağlantısı kesildi.');
          }
        });

        void client
          .connect(8000)
          .then(() => {
            if (clientRef.current !== client || settled) return;
            client.subscribe(topic);

            const sendJoin = () => {
              if (clientRef.current !== client || settled) return;
              publishEnvelope({ _sys: 'join', from: myClientId, name: safeName });
            };

            sendJoin();
            retryJoinTimerRef.current = setInterval(sendJoin, 2000);
          })
          .catch((err) => {
            const message =
              err instanceof Error && err.message
                ? err.message
                : 'Odaya bağlanırken hata oluştu.';
            fail(message);
          });
      });
    },
    [cleanupConnection, clearTimers, emitMessage, publishEnvelope],
  );

  const send = useCallback(
    (msg: NetMessage) => {
      if (!clientRef.current?.isConnected() || !topicRef.current) return;
      const enriched: NetMessage = {
        ...msg,
        sender: msg.sender ?? (myNameRef.current || undefined),
        ts: msg.ts ?? Date.now(),
      };
      publishEnvelope({
        _sys: 'msg',
        from: clientIdRef.current,
        data: enriched,
      });
    },
    [publishEnvelope],
  );

  const subscribe = useCallback((handler: (msg: NetMessage) => void): (() => void) => {
    subscribersRef.current.add(handler);
    return () => {
      subscribersRef.current.delete(handler);
    };
  }, []);

  const disconnect = useCallback(() => {
    cleanupConnection(true);
    setStatus('idle');
    setRoomCode(null);
    setIsHost(false);
    setPeerName('');
    setError(null);
    void refreshLanRooms();
  }, [cleanupConnection, refreshLanRooms]);

  useEffect(() => {
    void refreshLanRooms();
    return () => {
      cleanupConnection(true);
    };
  }, [cleanupConnection, refreshLanRooms]);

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
