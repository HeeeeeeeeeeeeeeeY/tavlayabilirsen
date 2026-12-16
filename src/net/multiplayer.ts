import { useCallback, useEffect, useRef, useState } from 'react';
import type { MultiplayerController, NetMessage, OnlinePlayer, OnlineRoom } from '../types';
import { MqttWsClient } from './mqttWsClient';

const TOPIC_PREFIX = 'tavlayabilirsen/v2/room/';
const LOBBY_ROOMS_PREFIX = 'tavlayabilirsen/v2/lobby/rooms/';
const LOBBY_PLAYERS_PREFIX = 'tavlayabilirsen/v2/lobby/players/';
const LOBBY_ROOMS_SUB = 'tavlayabilirsen/v2/lobby/rooms/+';
const LOBBY_PLAYERS_SUB = 'tavlayabilirsen/v2/lobby/players/+';

const LAN_PORT = 4040;
const LAN_TIMEOUT_MS = 800;
const CONNECT_TIMEOUT_MS = 15000;
const IP_FETCH_TIMEOUT_MS = 3000;
const PRESENCE_HEARTBEAT_MS = 6000;
const ROOM_ADVERTISE_MS = 5000;
const STALE_CLEANUP_INTERVAL_MS = 3000;
const STALE_TTL_MS = 18000;
const PRESENCE_RECONNECT_MS = 5000;

type LanRoom = { code: string; host: string; gameId: string };
type Status = MultiplayerController['status'];
type PlayerPresenceStatus = OnlinePlayer['status'];

interface StoredRoom {
  code: string;
  host: string;
  gameId: string;
  netGroup: string;
  updatedAt: number;
}

interface StoredPlayer {
  id: string;
  name: string;
  gameId: string;
  status: PlayerPresenceStatus;
  roomCode?: string;
  netGroup: string;
  updatedAt: number;
}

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

function fnv1aHash8(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function isSameWifi(otherNetGroup: string, myNetGroup: string): boolean {
  return myNetGroup !== 'unknown' && otherNetGroup !== 'unknown' && otherNetGroup === myNetGroup;
}

function toPresenceStatus(status: Status): PlayerPresenceStatus {
  if (status === 'waiting') return 'waiting';
  if (status === 'connected') return 'playing';
  return 'lobby';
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

async function fetchNetGroupSilent(): Promise<string> {
  try {
    const res = await fetchWithTimeout(
      'https://api.ipify.org?format=json',
      { method: 'GET' },
      IP_FETCH_TIMEOUT_MS,
    );
    if (!res.ok) return 'unknown';
    const data: unknown = await res.json();
    if (typeof data !== 'object' || data === null) return 'unknown';
    const ip = (data as { ip?: unknown }).ip;
    if (typeof ip !== 'string' || !ip.trim()) return 'unknown';
    // Never store or publish the raw IP; only keep its 8-char FNV-1a hash.
    return fnv1aHash8(ip.trim());
  } catch {
    return 'unknown';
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
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoom[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [sameWifiCount, setSameWifiCount] = useState(0);
  const [onlineCount, setOnlineCount] = useState(0);

  const clientRef = useRef<MqttWsClient | null>(null);
  const clientIdRef = useRef<string>(makeClientId());
  const topicRef = useRef<string | null>(null);
  const subscribersRef = useRef<Set<(msg: NetMessage) => void>>(new Set());
  const statusRef = useRef<Status>('idle');
  const isHostRef = useRef(false);
  const roomCodeRef = useRef<string | null>(null);
  const myNameRef = useRef('');
  const presenceNameRef = useRef('');
  const activeGameIdRef = useRef('tavla');
  const connectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryJoinTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const roomAdvertiseTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const presenceClientRef = useRef<MqttWsClient | null>(null);
  const presenceIdRef = useRef<string>(makeClientId());
  const myNetGroupRef = useRef<string>('unknown');
  const localLanRoomsRef = useRef<LanRoom[]>([]);
  const roomsMapRef = useRef<Map<string, StoredRoom>>(new Map());
  const playersMapRef = useRef<Map<string, StoredPlayer>>(new Map());

  statusRef.current = status;
  isHostRef.current = isHost;
  roomCodeRef.current = roomCode;
  myNameRef.current = myName;

  const syncLobbyState = useCallback(() => {
    const myNetGroup = myNetGroupRef.current;

    const nextOnlineRooms: OnlineRoom[] = Array.from(roomsMapRef.current.values())
      .map((r) => ({
        code: r.code,
        host: r.host,
        gameId: r.gameId,
        sameWifi: isSameWifi(r.netGroup, myNetGroup),
        updatedAt: r.updatedAt,
      }))
      .sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.updatedAt - a.updatedAt);

    const nextOnlinePlayers: OnlinePlayer[] = Array.from(playersMapRef.current.values())
      .filter((p) => p.id !== presenceIdRef.current)
      .map((p) => ({
        id: p.id,
        name: p.name,
        gameId: p.gameId,
        status: p.status,
        ...(p.roomCode ? { roomCode: p.roomCode } : {}),
        sameWifi: isSameWifi(p.netGroup, myNetGroup),
        updatedAt: p.updatedAt,
      }))
      .sort((a, b) => Number(b.sameWifi) - Number(a.sameWifi) || b.updatedAt - a.updatedAt);

    const seenCodes = new Set<string>();
    const mergedLanRooms: LanRoom[] = [];
    for (const r of localLanRoomsRef.current) {
      if (!seenCodes.has(r.code)) {
        seenCodes.add(r.code);
        mergedLanRooms.push(r);
      }
    }
    for (const r of nextOnlineRooms) {
      if (r.sameWifi && !seenCodes.has(r.code)) {
        seenCodes.add(r.code);
        mergedLanRooms.push({ code: r.code, host: r.host, gameId: r.gameId });
      }
    }

    const nextSameWifiCount = nextOnlinePlayers.filter((p) => p.sameWifi).length;
    const nextOnlineCount = nextOnlinePlayers.length;

    setOnlineRooms(nextOnlineRooms);
    setOnlinePlayers(nextOnlinePlayers);
    setSameWifiCount(nextSameWifiCount);
    setOnlineCount(nextOnlineCount);
    setLanRooms(mergedLanRooms);
  }, []);

  const refreshLanRooms = useCallback(async () => {
    const rooms = await fetchLanRoomsSilent();
    localLanRoomsRef.current = rooms;
    syncLobbyState();
  }, [syncLobbyState]);

  const publishPlayerPresence = useCallback(() => {
    const client = presenceClientRef.current;
    if (!client || !client.isConnected()) return;

    const presenceStatus = toPresenceStatus(statusRef.current);
    const activeCode = roomCodeRef.current;
    const displayName = cleanPlayerName(presenceNameRef.current || myNameRef.current);
    const payload = {
      id: presenceIdRef.current,
      name: displayName,
      gameId: activeGameIdRef.current,
      status: presenceStatus,
      ...(activeCode && presenceStatus !== 'lobby' ? { roomCode: activeCode } : {}),
      netGroup: myNetGroupRef.current,
      ts: Date.now(),
    };

    client.publish(`${LOBBY_PLAYERS_PREFIX}${presenceIdRef.current}`, JSON.stringify(payload));
  }, []);

  const publishRoomAd = useCallback((code: string, host: string, gameId: string) => {
    const client = presenceClientRef.current;
    if (!client || !client.isConnected()) return;

    const payload = {
      code,
      host: cleanPlayerName(host),
      gameId,
      netGroup: myNetGroupRef.current,
      ts: Date.now(),
    };
    client.publish(`${LOBBY_ROOMS_PREFIX}${code}`, JSON.stringify(payload));
  }, []);

  const publishRoomClosed = useCallback(
    (code: string) => {
      if (roomsMapRef.current.delete(code)) {
        syncLobbyState();
      }
      const client = presenceClientRef.current;
      if (!client || !client.isConnected()) return;
      client.publish(`${LOBBY_ROOMS_PREFIX}${code}`, JSON.stringify({ code, closed: true }));
    },
    [syncLobbyState],
  );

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
    if (roomAdvertiseTimerRef.current !== null) {
      clearInterval(roomAdvertiseTimerRef.current);
      roomAdvertiseTimerRef.current = null;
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

      if (wasHost && activeCode) {
        publishRoomClosed(activeCode);
        if (notifyLeave) {
          void unregisterLanRoomSilent(activeCode);
        }
      }
    },
    [clearTimers, publishEnvelope, publishRoomClosed],
  );

  const setPresenceContext = useCallback(
    (playerName: string, gameId: string) => {
      const nextName = playerName.trim() ? cleanPlayerName(playerName) : '';
      const nextGameId = gameId.trim() || 'tavla';
      const changed =
        presenceNameRef.current !== nextName || activeGameIdRef.current !== nextGameId;

      presenceNameRef.current = nextName;
      activeGameIdRef.current = nextGameId;

      if (changed) {
        publishPlayerPresence();
      }
    },
    [publishPlayerPresence],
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
      presenceNameRef.current = safeName;
      myNameRef.current = safeName;
      isHostRef.current = true;
      roomCodeRef.current = code;
      statusRef.current = 'creating';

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
          statusRef.current = 'connected';
          setPeerName(guestName);
          setStatus('connected');
          setError(null);

          publishRoomClosed(code);
          publishPlayerPresence();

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
          statusRef.current = 'waiting';
          setPeerName('');
          setStatus('waiting');
          setError('Rakip odadan ayrıldı. Yeni oyuncu bekleniyor.');

          publishRoomAd(code, safeName, activeGameIdRef.current);
          publishPlayerPresence();
        }
      });

      client.onClose(() => {
        if (clientRef.current !== client) return;
        cleanupConnection(false);
        statusRef.current = 'error';
        isHostRef.current = false;
        roomCodeRef.current = null;
        setStatus('error');
        setError('Sunucu bağlantısı kesildi. Odayı yeniden kurun.');
        publishPlayerPresence();
      });

      try {
        await client.connect(8000);
        if (clientRef.current !== client) return code;
        client.subscribe(topic);
        statusRef.current = 'waiting';
        setStatus('waiting');
        setError(null);

        const roomEntry: LanRoom = { code, host: safeName, gameId };
        void registerLanRoomSilent(roomEntry).then(() => refreshLanRooms());

        publishRoomAd(code, safeName, gameId);
        publishPlayerPresence();

        heartbeatTimerRef.current = setInterval(() => {
          if (clientRef.current === client && statusRef.current === 'waiting') {
            void registerLanRoomSilent(roomEntry);
          }
        }, 60_000);

        roomAdvertiseTimerRef.current = setInterval(() => {
          if (
            clientRef.current === client &&
            statusRef.current === 'waiting' &&
            isHostRef.current &&
            roomCodeRef.current === code
          ) {
            publishRoomAd(code, safeName, activeGameIdRef.current);
          }
        }, ROOM_ADVERTISE_MS);

        return code;
      } catch (err) {
        cleanupConnection(false);
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Oda oluşturulamadı. İnternet bağlantınızı kontrol edin.';
        statusRef.current = 'error';
        roomCodeRef.current = null;
        isHostRef.current = false;
        setStatus('error');
        setRoomCode(null);
        setIsHost(false);
        setError(message);
        publishPlayerPresence();
        throw new Error(message);
      }
    },
    [
      cleanupConnection,
      emitMessage,
      publishEnvelope,
      publishPlayerPresence,
      publishRoomAd,
      publishRoomClosed,
      refreshLanRooms,
    ],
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
      presenceNameRef.current = safeName;
      myNameRef.current = safeName;
      isHostRef.current = false;
      roomCodeRef.current = cleanCode;
      statusRef.current = 'connecting';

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
          statusRef.current = 'error';
          isHostRef.current = false;
          roomCodeRef.current = null;
          setStatus('error');
          setError(message);
          publishPlayerPresence();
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
            statusRef.current = 'connected';
            setPeerName(hostName);
            setStatus('connected');
            setError(null);
            publishPlayerPresence();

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
            statusRef.current = 'idle';
            roomCodeRef.current = null;
            isHostRef.current = false;
            setStatus('idle');
            setRoomCode(null);
            setIsHost(false);
            setPeerName('');
            setError('Oda sahibi odayı kapattı.');
            publishPlayerPresence();
          }
        });

        client.onClose(() => {
          if (clientRef.current !== client) return;
          if (!settled) {
            fail('Sunucu bağlantısı kesildi.');
          } else {
            cleanupConnection(false);
            statusRef.current = 'error';
            roomCodeRef.current = null;
            isHostRef.current = false;
            setStatus('error');
            setError('Sunucu bağlantısı kesildi.');
            publishPlayerPresence();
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
    [cleanupConnection, clearTimers, emitMessage, publishEnvelope, publishPlayerPresence],
  );

  const quickMatch = useCallback(
    async (gameId: string, playerName: string): Promise<'joined' | 'created'> => {
      const now = Date.now();
      const myNetGroup = myNetGroupRef.current;
      const candidates = Array.from(roomsMapRef.current.values()).filter(
        (r) =>
          now - r.updatedAt <= STALE_TTL_MS &&
          r.gameId === gameId &&
          r.code !== roomCodeRef.current,
      );

      const sameWifiRoom = candidates.find((r) => isSameWifi(r.netGroup, myNetGroup));
      const targetRoom = sameWifiRoom ?? candidates[0];

      if (targetRoom) {
        await joinRoom(targetRoom.code, playerName);
        return 'joined';
      }

      await createRoom(gameId, playerName);
      return 'created';
    },
    [createRoom, joinRoom],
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
    statusRef.current = 'idle';
    roomCodeRef.current = null;
    isHostRef.current = false;
    setStatus('idle');
    setRoomCode(null);
    setIsHost(false);
    setPeerName('');
    setError(null);
    publishPlayerPresence();
    void refreshLanRooms();
  }, [cleanupConnection, publishPlayerPresence, refreshLanRooms]);

  useEffect(() => {
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    void refreshLanRooms();

    void fetchNetGroupSilent().then((netGroup) => {
      if (disposed) return;
      if (myNetGroupRef.current !== netGroup) {
        myNetGroupRef.current = netGroup;
        syncLobbyState();
        publishPlayerPresence();
        if (statusRef.current === 'waiting' && isHostRef.current && roomCodeRef.current) {
          publishRoomAd(
            roomCodeRef.current,
            myNameRef.current || presenceNameRef.current,
            activeGameIdRef.current,
          );
        }
      }
    });

    const handleLobbyMessage = (msgTopic: string, rawPayload: string) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawPayload);
      } catch {
        return;
      }
      if (typeof parsed !== 'object' || parsed === null) return;
      const rec = parsed as Record<string, unknown>;
      const now = Date.now();

      if (msgTopic.startsWith(LOBBY_ROOMS_PREFIX)) {
        const topicCode = msgTopic.slice(LOBBY_ROOMS_PREFIX.length);
        const code =
          typeof rec.code === 'string' ? cleanRoomCode(rec.code) : cleanRoomCode(topicCode);
        if (code.length !== 4) return;

        if (rec.closed === true) {
          if (roomsMapRef.current.delete(code)) {
            syncLobbyState();
          }
          return;
        }

        if (typeof rec.host !== 'string' || typeof rec.gameId !== 'string') return;
        roomsMapRef.current.set(code, {
          code,
          host: cleanPlayerName(rec.host),
          gameId: rec.gameId,
          netGroup: typeof rec.netGroup === 'string' ? rec.netGroup : 'unknown',
          updatedAt: now,
        });
        syncLobbyState();
        return;
      }

      if (msgTopic.startsWith(LOBBY_PLAYERS_PREFIX)) {
        if (
          typeof rec.id !== 'string' ||
          typeof rec.name !== 'string' ||
          typeof rec.gameId !== 'string'
        ) {
          return;
        }
        if (rec.id === presenceIdRef.current) return;

        const playerStatus: PlayerPresenceStatus =
          rec.status === 'waiting' || rec.status === 'playing' || rec.status === 'lobby'
            ? rec.status
            : 'lobby';

        playersMapRef.current.set(rec.id, {
          id: rec.id,
          name: cleanPlayerName(rec.name),
          gameId: rec.gameId,
          status: playerStatus,
          ...(typeof rec.roomCode === 'string' && rec.roomCode ? { roomCode: rec.roomCode } : {}),
          netGroup: typeof rec.netGroup === 'string' ? rec.netGroup : 'unknown',
          updatedAt: now,
        });
        syncLobbyState();
      }
    };

    const connectPresence = () => {
      if (disposed) return;

      const presenceClient = new MqttWsClient(`p-${presenceIdRef.current}`);
      presenceClientRef.current = presenceClient;

      presenceClient.onMessage(handleLobbyMessage);
      presenceClient.onClose(() => {
        if (disposed || presenceClientRef.current !== presenceClient) return;
        presenceClientRef.current = null;
        if (reconnectTimer === null) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectPresence();
          }, PRESENCE_RECONNECT_MS);
        }
      });

      presenceClient.subscribe(LOBBY_ROOMS_SUB);
      presenceClient.subscribe(LOBBY_PLAYERS_SUB);

      void presenceClient
        .connect(8000)
        .then(() => {
          if (disposed || presenceClientRef.current !== presenceClient) return;
          publishPlayerPresence();
          if (statusRef.current === 'waiting' && isHostRef.current && roomCodeRef.current) {
            publishRoomAd(
              roomCodeRef.current,
              myNameRef.current || presenceNameRef.current,
              activeGameIdRef.current,
            );
          }
        })
        .catch(() => {
          if (disposed || presenceClientRef.current !== presenceClient) return;
          presenceClient.disconnect();
          presenceClientRef.current = null;
          if (reconnectTimer === null) {
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connectPresence();
            }, PRESENCE_RECONNECT_MS);
          }
        });
    };

    connectPresence();

    const presenceHeartbeatTimer = setInterval(() => {
      publishPlayerPresence();
    }, PRESENCE_HEARTBEAT_MS);

    const staleCleanupTimer = setInterval(() => {
      const cutoff = Date.now() - STALE_TTL_MS;
      let changed = false;

      roomsMapRef.current.forEach((room, key) => {
        if (room.updatedAt < cutoff) {
          roomsMapRef.current.delete(key);
          changed = true;
        }
      });

      playersMapRef.current.forEach((player, key) => {
        if (player.updatedAt < cutoff) {
          playersMapRef.current.delete(key);
          changed = true;
        }
      });

      if (changed) {
        syncLobbyState();
      }
    }, STALE_CLEANUP_INTERVAL_MS);

    return () => {
      disposed = true;
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      clearInterval(presenceHeartbeatTimer);
      clearInterval(staleCleanupTimer);
      cleanupConnection(true);
      const pClient = presenceClientRef.current;
      presenceClientRef.current = null;
      if (pClient) {
        pClient.disconnect();
      }
    };
  }, [
    cleanupConnection,
    publishPlayerPresence,
    publishRoomAd,
    refreshLanRooms,
    syncLobbyState,
  ]);

  return {
    status,
    roomCode,
    isHost,
    peerName,
    myName,
    error,
    lanRooms,
    onlineRooms,
    onlinePlayers,
    sameWifiCount,
    onlineCount,
    createRoom,
    joinRoom,
    quickMatch,
    setPresenceContext,
    send,
    subscribe,
    disconnect,
  };
}
