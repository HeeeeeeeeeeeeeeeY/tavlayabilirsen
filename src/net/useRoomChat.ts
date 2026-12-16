import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MultiplayerController, NetMessage } from '../types';

export interface ChatMessage {
  id: string;
  kind: 'text' | 'voice-clip';
  sender: string;
  isMine: boolean;
  ts: number;
  text?: string;
  audioUrl?: string;
  durationSec?: number;
}

export type VoiceCallState = 'idle' | 'calling' | 'ringing' | 'active' | 'error';

export interface UseRoomChatResult {
  messages: ChatMessage[];
  unreadCount: number;
  sendText: (text: string) => void;
  markRead: () => void;
  clearMessages: () => void;
  isRecording: boolean;
  recordDurationSec: number;
  recordError: string | null;
  autoPlayVoice: boolean;
  setAutoPlayVoice: (enabled: boolean) => void;
  startRecording: () => Promise<void>;
  stopAndSendRecording: () => void;
  cancelRecording: () => void;
  callState: VoiceCallState;
  callError: string | null;
  isMuted: boolean;
  startCall: () => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  remoteAudioRef: React.RefObject<HTMLAudioElement | null>;
}

const ROOM_CHAT_GAME_ID = 'room-chat';
const MAX_RECORD_DURATION_MS = 15_000;
const RECORD_AUDIO_BITRATE = 20_000;
const ICE_DISCONNECT_GRACE_MS = 3_000;
const CANDIDATE_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'] as const;

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

const CALL_AUDIO_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

const CALL_NETWORK_ERROR_MESSAGE =
  'Canlı arama ağ engeline takıldı; Telsiz sesli mesajı kullanabilirsiniz.';

function makeMessageId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `msg-${Date.now().toString(36)}-${rand}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  for (const mime of CANDIDATE_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore track stop errors during cleanup.
    }
  });
}

function formatMicError(err: unknown, context: 'record' | 'call'): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Mikrofon izni reddedildi. Tarayıcı ayarlarından mikrofon izni verin.';
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'Mikrofon cihazı bulunamadı.';
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'Mikrofon başka bir uygulama tarafından kullanılıyor.';
    }
  }
  return context === 'record'
    ? 'Ses kaydı için mikrofona erişilemedi.'
    : 'Sesli arama için mikrofona erişilemedi.';
}

function parseSessionDescription(
  raw: unknown,
  fallbackType: 'offer' | 'answer',
): RTCSessionDescriptionInit | null {
  if (typeof raw === 'string' && raw.length > 0) {
    return { type: fallbackType, sdp: raw };
  }
  if (isRecord(raw) && typeof raw.sdp === 'string') {
    const type = raw.type === 'offer' || raw.type === 'answer' ? raw.type : fallbackType;
    return { type, sdp: raw.sdp };
  }
  return null;
}

function parseIceCandidate(raw: unknown): RTCIceCandidateInit | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.candidate !== 'string') return null;
  return {
    candidate: raw.candidate,
    sdpMid: typeof raw.sdpMid === 'string' ? raw.sdpMid : null,
    sdpMLineIndex: typeof raw.sdpMLineIndex === 'number' ? raw.sdpMLineIndex : null,
    usernameFragment: typeof raw.usernameFragment === 'string' ? raw.usernameFragment : null,
  };
}

export function useRoomChat(mp: MultiplayerController, isOpen: boolean): UseRoomChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordDurationSec, setRecordDurationSec] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [autoPlayVoice, setAutoPlayVoice] = useState(true);
  const [callState, setCallState] = useState<VoiceCallState>('idle');
  const [callError, setCallError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const isOpenRef = useRef(isOpen);
  const autoPlayVoiceRef = useRef(autoPlayVoice);
  const mpStatusRef = useRef(mp.status);
  const mpIsHostRef = useRef(mp.isHost);
  const mpPeerNameRef = useRef(mp.peerName);
  const mpMyNameRef = useRef(mp.myName);
  const mpSendRef = useRef(mp.send);

  isOpenRef.current = isOpen;
  autoPlayVoiceRef.current = autoPlayVoice;
  mpStatusRef.current = mp.status;
  mpIsHostRef.current = mp.isHost;
  mpPeerNameRef.current = mp.peerName;
  mpMyNameRef.current = mp.myName;
  mpSendRef.current = mp.send;

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Push-to-talk recording refs
  const isRecordingRef = useRef(false);
  const recordSessionRef = useRef(0);
  const recordActionRef = useRef<'send' | 'cancel'>('send');
  const recordStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef(0);
  const recordTickTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordMaxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // WebRTC call refs
  const callStateRef = useRef<VoiceCallState>('idle');
  const isMutedRef = useRef(false);
  const callSessionRef = useRef(0);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localCallStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingOfferRef = useRef<RTCSessionDescriptionInit | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const iceDisconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  callStateRef.current = callState;
  isMutedRef.current = isMuted;

  const playNotificationSound = useCallback(() => {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.17);
    } catch {
      // Audio playback may be blocked prior to user interaction.
    }
  }, []);

  const clearRecordTimers = useCallback(() => {
    if (recordTickTimerRef.current !== null) {
      clearInterval(recordTickTimerRef.current);
      recordTickTimerRef.current = null;
    }
    if (recordMaxTimerRef.current !== null) {
      clearTimeout(recordMaxTimerRef.current);
      recordMaxTimerRef.current = null;
    }
  }, []);

  const clearIceDisconnectTimer = useCallback(() => {
    if (iceDisconnectTimerRef.current !== null) {
      clearTimeout(iceDisconnectTimerRef.current);
      iceDisconnectTimerRef.current = null;
    }
  }, []);

  const cleanupRecording = useCallback(() => {
    recordSessionRef.current += 1;
    recordActionRef.current = 'cancel';
    clearRecordTimers();

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors during teardown.
      }
    }

    stopMediaStream(recordStreamRef.current);
    recordStreamRef.current = null;
    recordChunksRef.current = [];
    isRecordingRef.current = false;
    setIsRecording(false);
    setRecordDurationSec(0);
  }, [clearRecordTimers]);

  const cleanupRtc = useCallback(() => {
    callSessionRef.current += 1;
    clearIceDisconnectTimer();
    pendingOfferRef.current = null;
    pendingIceRef.current = [];

    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.oniceconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore close errors during teardown.
      }
    }

    stopMediaStream(localCallStreamRef.current);
    localCallStreamRef.current = null;
    remoteStreamRef.current = null;

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    isMutedRef.current = false;
    setIsMuted(false);
  }, [clearIceDisconnectTimer]);

  const markRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
    }
  }, [isOpen]);

  const sendText = useCallback((rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    const id = makeMessageId();
    const ts = Date.now();
    const sender = mpMyNameRef.current || 'Ben';

    mpSendRef.current({
      type: 'chat',
      gameId: ROOM_CHAT_GAME_ID,
      payload: { kind: 'text', id, text },
      sender,
      ts,
    });

    setMessages((prev) => [
      ...prev,
      {
        id,
        kind: 'text',
        sender,
        isMine: true,
        ts,
        text,
      },
    ]);
  }, []);

  const stopAndSendRecording = useCallback(() => {
    if (!isRecordingRef.current) return;
    recordActionRef.current = 'send';
    clearRecordTimers();
    isRecordingRef.current = false;
    setIsRecording(false);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupRecording();
        setRecordError('Ses kaydı sonlandırılamadı.');
      }
    }
  }, [clearRecordTimers, cleanupRecording]);

  const cancelRecording = useCallback(() => {
    setRecordError(null);
    cleanupRecording();
  }, [cleanupRecording]);

  const startRecording = useCallback(async () => {
    if (isRecordingRef.current || mediaRecorderRef.current) return;

    setRecordError(null);

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setRecordError('Mikrofon erişimi için HTTPS veya localhost bağlantısı gereklidir.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecordError('Tarayıcınız bas-konuş ses kaydını desteklemiyor.');
      return;
    }

    const sessionId = ++recordSessionRef.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      if (recordSessionRef.current !== sessionId) return;
      setRecordError(formatMicError(err, 'record'));
      return;
    }

    if (recordSessionRef.current !== sessionId) {
      stopMediaStream(stream);
      return;
    }

    const selectedMime = pickSupportedMimeType();
    const options: MediaRecorderOptions = { audioBitsPerSecond: RECORD_AUDIO_BITRATE };
    if (selectedMime) {
      options.mimeType = selectedMime;
    }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stopMediaStream(stream);
        setRecordError('Ses kaydedici başlatılamadı.');
        return;
      }
    }

    recordStreamRef.current = stream;
    mediaRecorderRef.current = recorder;
    recordChunksRef.current = [];
    recordActionRef.current = 'send';
    recordStartTimeRef.current = Date.now();
    isRecordingRef.current = true;
    setIsRecording(true);
    setRecordDurationSec(0);

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordChunksRef.current.push(event.data);
      }
    };

    recorder.onerror = () => {
      if (recordSessionRef.current !== sessionId) return;
      cleanupRecording();
      setRecordError('Ses kaydı sırasında bir hata oluştu.');
    };

    recorder.onstop = () => {
      clearRecordTimers();
      stopMediaStream(recordStreamRef.current);
      recordStreamRef.current = null;
      mediaRecorderRef.current = null;
      isRecordingRef.current = false;
      setIsRecording(false);
      setRecordDurationSec(0);

      const chunks = recordChunksRef.current;
      recordChunksRef.current = [];

      if (recordSessionRef.current !== sessionId || recordActionRef.current === 'cancel') {
        return;
      }

      const elapsedSec = Math.round((Date.now() - recordStartTimeRef.current) / 1000);
      const durationSec = Math.max(1, Math.min(15, elapsedSec));
      const mimeType = recorder.mimeType || selectedMime || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });

      if (blob.size === 0) {
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        if (recordSessionRef.current !== sessionId) return;
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl.startsWith('data:')) {
          setRecordError('Ses kaydı işlenemedi.');
          return;
        }

        const id = makeMessageId();
        const ts = Date.now();
        const sender = mpMyNameRef.current || 'Ben';

        mpSendRef.current({
          type: 'chat',
          gameId: ROOM_CHAT_GAME_ID,
          payload: {
            kind: 'voice-clip',
            id,
            dataUrl,
            durationSec,
          },
          sender,
          ts,
        });

        setMessages((prev) => [
          ...prev,
          {
            id,
            kind: 'voice-clip',
            sender,
            isMine: true,
            ts,
            audioUrl: dataUrl,
            durationSec,
          },
        ]);
      };

      reader.onerror = () => {
        if (recordSessionRef.current !== sessionId) return;
        setRecordError('Ses kaydı dönüştürülemedi.');
      };

      reader.readAsDataURL(blob);
    };

    try {
      recorder.start(250);
    } catch {
      cleanupRecording();
      setRecordError('Ses kaydı başlatılamadı.');
      return;
    }

    recordTickTimerRef.current = setInterval(() => {
      if (recordSessionRef.current !== sessionId) return;
      const secs = Math.min(15, Math.floor((Date.now() - recordStartTimeRef.current) / 1000));
      setRecordDurationSec(secs);
    }, 250);

    recordMaxTimerRef.current = setTimeout(() => {
      if (recordSessionRef.current !== sessionId) return;
      stopAndSendRecording();
    }, MAX_RECORD_DURATION_MS);
  }, [clearRecordTimers, cleanupRecording, stopAndSendRecording]);

  const createPeerConnection = useCallback(
    (sessionId: number): RTCPeerConnection => {
      const pc = new RTCPeerConnection(RTC_CONFIG);

      pc.onicecandidate = (event) => {
        if (callSessionRef.current !== sessionId) return;
        if (event.candidate) {
          const candidateInit =
            typeof event.candidate.toJSON === 'function'
              ? event.candidate.toJSON()
              : {
                  candidate: event.candidate.candidate,
                  sdpMid: event.candidate.sdpMid,
                  sdpMLineIndex: event.candidate.sdpMLineIndex,
                  usernameFragment: event.candidate.usernameFragment,
                };
          mpSendRef.current({
            type: 'chat',
            gameId: ROOM_CHAT_GAME_ID,
            payload: { kind: 'rtc-ice', candidate: candidateInit },
          });
        }
      };

      pc.ontrack = (event) => {
        if (callSessionRef.current !== sessionId) return;
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamRef.current = stream;
        const audioEl = remoteAudioRef.current;
        if (audioEl) {
          audioEl.srcObject = stream;
          void audioEl.play().catch(() => {});
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (callSessionRef.current !== sessionId) return;
        const state = pc.iceConnectionState;

        if (state === 'connected' || state === 'completed') {
          clearIceDisconnectTimer();
          setCallState('active');
          setCallError(null);
        } else if (state === 'failed') {
          clearIceDisconnectTimer();
          cleanupRtc();
          setCallError(CALL_NETWORK_ERROR_MESSAGE);
          setCallState('error');
        } else if (state === 'disconnected') {
          if (iceDisconnectTimerRef.current === null) {
            iceDisconnectTimerRef.current = setTimeout(() => {
              iceDisconnectTimerRef.current = null;
              if (callSessionRef.current !== sessionId) return;
              if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
                cleanupRtc();
                setCallError(CALL_NETWORK_ERROR_MESSAGE);
                setCallState('error');
              }
            }, ICE_DISCONNECT_GRACE_MS);
          }
        }
      };

      return pc;
    },
    [cleanupRtc, clearIceDisconnectTimer],
  );

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection, sessionId: number) => {
    const queued = pendingIceRef.current.splice(0);
    for (const candidate of queued) {
      if (callSessionRef.current !== sessionId) return;
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        // Ignore invalid or stale ICE candidates.
      }
    }
  }, []);

  const acquireCallMic = useCallback(async (): Promise<{
    stream: MediaStream | null;
    error: string | null;
  }> => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      return {
        stream: null,
        error: 'Canlı arama için HTTPS veya localhost bağlantısı gereklidir.',
      };
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof RTCPeerConnection === 'undefined'
    ) {
      return {
        stream: null,
        error: 'Tarayıcınız canlı sesli aramayı desteklemiyor.',
      };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia(CALL_AUDIO_CONSTRAINTS);
      return { stream, error: null };
    } catch (err) {
      return { stream: null, error: formatMicError(err, 'call') };
    }
  }, []);

  const startCall = useCallback(async () => {
    if (callStateRef.current === 'calling' || callStateRef.current === 'active') return;

    cleanupRtc();
    const sessionId = callSessionRef.current;
    setCallError(null);
    setCallState('calling');

    const { stream, error } = await acquireCallMic();
    if (callSessionRef.current !== sessionId) {
      stopMediaStream(stream);
      return;
    }
    if (!stream || error) {
      cleanupRtc();
      setCallError(error ?? 'Sesli arama başlatılamadı.');
      setCallState('error');
      return;
    }

    localCallStreamRef.current = stream;

    try {
      const pc = createPeerConnection(sessionId);
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      if (callSessionRef.current !== sessionId) return;

      await pc.setLocalDescription(offer);
      if (callSessionRef.current !== sessionId) return;

      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: {
          kind: 'rtc-offer',
          sdp: pc.localDescription ?? offer,
        },
      });
    } catch {
      if (callSessionRef.current !== sessionId) return;
      cleanupRtc();
      setCallError('Sesli arama teklifi oluşturulamadı.');
      setCallState('error');
    }
  }, [acquireCallMic, cleanupRtc, createPeerConnection]);

  const acceptCall = useCallback(async () => {
    const offer = pendingOfferRef.current;
    if (!offer) return;

    const sessionId = ++callSessionRef.current;
    clearIceDisconnectTimer();
    setCallError(null);

    const { stream, error } = await acquireCallMic();
    if (callSessionRef.current !== sessionId) {
      stopMediaStream(stream);
      return;
    }
    if (!stream || error) {
      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: { kind: 'rtc-hangup' },
      });
      cleanupRtc();
      setCallError(error ?? 'Sesli arama kabul edilemedi.');
      setCallState('error');
      return;
    }

    localCallStreamRef.current = stream;

    try {
      const pc = createPeerConnection(sessionId);
      pcRef.current = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(offer);
      pendingOfferRef.current = null;
      if (callSessionRef.current !== sessionId) return;

      await flushPendingIce(pc, sessionId);
      if (callSessionRef.current !== sessionId) return;

      const answer = await pc.createAnswer();
      if (callSessionRef.current !== sessionId) return;

      await pc.setLocalDescription(answer);
      if (callSessionRef.current !== sessionId) return;

      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: {
          kind: 'rtc-answer',
          sdp: pc.localDescription ?? answer,
        },
      });

      isMutedRef.current = false;
      setIsMuted(false);
      setCallState('active');
    } catch {
      if (callSessionRef.current !== sessionId) return;
      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: { kind: 'rtc-hangup' },
      });
      cleanupRtc();
      setCallError('Sesli arama bağlantısı kurulamadı.');
      setCallState('error');
    }
  }, [acquireCallMic, cleanupRtc, clearIceDisconnectTimer, createPeerConnection, flushPendingIce]);

  const rejectCall = useCallback(() => {
    if (pendingOfferRef.current || callStateRef.current === 'ringing') {
      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: { kind: 'rtc-hangup' },
      });
    }
    cleanupRtc();
    setCallError(null);
    setCallState('idle');
  }, [cleanupRtc]);

  const endCall = useCallback(() => {
    if (
      callStateRef.current === 'calling' ||
      callStateRef.current === 'ringing' ||
      callStateRef.current === 'active'
    ) {
      mpSendRef.current({
        type: 'chat',
        gameId: ROOM_CHAT_GAME_ID,
        payload: { kind: 'rtc-hangup' },
      });
    }
    cleanupRtc();
    setCallError(null);
    setCallState('idle');
  }, [cleanupRtc]);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    if (localCallStreamRef.current) {
      localCallStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
  }, []);

  // Attach remote stream if <audio ref={remoteAudioRef} /> mounts when callState becomes 'active'
  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    const stream = remoteStreamRef.current;
    if (callState === 'active' && audioEl && stream && audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
      void audioEl.play().catch(() => {});
    }
  }, [callState]);

  // Subscribe to incoming chat & signaling messages
  useEffect(() => {
    const unsubscribe = mp.subscribe((msg: NetMessage) => {
      if (msg.type !== 'chat') return;
      if (!isRecord(msg.payload)) return;

      const payload = msg.payload;
      const kind = payload.kind;
      const sender = msg.sender || mpPeerNameRef.current || 'Rakip';
      const ts = typeof msg.ts === 'number' ? msg.ts : Date.now();

      if (kind === 'text' && typeof payload.text === 'string') {
        const text = payload.text.trim();
        if (!text) return;
        const id = typeof payload.id === 'string' && payload.id ? payload.id : makeMessageId();

        setMessages((prev) => {
          if (prev.some((item) => item.id === id)) return prev;
          return [
            ...prev,
            {
              id,
              kind: 'text',
              sender,
              isMine: false,
              ts,
              text,
            },
          ];
        });

        if (!isOpenRef.current) {
          setUnreadCount((c) => c + 1);
          playNotificationSound();
        }
        return;
      }

      if (kind === 'voice-clip' && typeof payload.dataUrl === 'string') {
        const dataUrl = payload.dataUrl;
        if (!dataUrl.startsWith('data:')) return;

        const id = typeof payload.id === 'string' && payload.id ? payload.id : makeMessageId();
        const durationSec =
          typeof payload.durationSec === 'number' && Number.isFinite(payload.durationSec)
            ? payload.durationSec
            : undefined;

        setMessages((prev) => {
          if (prev.some((item) => item.id === id)) return prev;
          return [
            ...prev,
            {
              id,
              kind: 'voice-clip',
              sender,
              isMine: false,
              ts,
              audioUrl: dataUrl,
              durationSec,
            },
          ];
        });

        if (!isOpenRef.current) {
          setUnreadCount((c) => c + 1);
          playNotificationSound();
        }

        if (autoPlayVoiceRef.current) {
          try {
            const audio = new Audio(dataUrl);
            void audio.play().catch(() => {});
          } catch {
            // Ignore autoplay restriction failures.
          }
        }
        return;
      }

      if (kind === 'rtc-offer') {
        const offer = parseSessionDescription(payload.sdp, 'offer');
        if (!offer) return;

        // Avoid glare deadlock if both peers dial simultaneously: guest yields to host.
        if (callStateRef.current === 'calling' && mpIsHostRef.current) {
          return;
        }
        if (callStateRef.current === 'active') {
          return;
        }

        cleanupRtc();
        pendingOfferRef.current = offer;
        pendingIceRef.current = [];
        setCallError(null);
        setCallState('ringing');
        playNotificationSound();
        return;
      }

      if (kind === 'rtc-answer') {
        const answer = parseSessionDescription(payload.sdp, 'answer');
        const pc = pcRef.current;
        const sessionId = callSessionRef.current;
        if (!answer || !pc || callStateRef.current !== 'calling') return;

        void (async () => {
          try {
            await pc.setRemoteDescription(answer);
            if (callSessionRef.current !== sessionId) return;
            await flushPendingIce(pc, sessionId);
            if (callSessionRef.current !== sessionId) return;
            setCallError(null);
            setCallState('active');
          } catch {
            if (callSessionRef.current !== sessionId) return;
            cleanupRtc();
            setCallError('Sesli arama yanıtı işlenemedi.');
            setCallState('error');
          }
        })();
        return;
      }

      if (kind === 'rtc-ice') {
        const candidate = parseIceCandidate(payload.candidate);
        if (!candidate) return;

        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          void pc.addIceCandidate(candidate).catch(() => {});
        } else if (pendingOfferRef.current || callStateRef.current === 'calling') {
          pendingIceRef.current.push(candidate);
        }
        return;
      }

      if (kind === 'rtc-hangup') {
        cleanupRtc();
        setCallError(null);
        setCallState('idle');
      }
    });

    return unsubscribe;
  }, [cleanupRtc, flushPendingIce, mp.subscribe, playNotificationSound]);

  // Reset active mic/recording/PeerConnection when room connection is lost
  useEffect(() => {
    if (mp.status !== 'connected') {
      cleanupRecording();
      setRecordError(null);
      cleanupRtc();
      setCallError(null);
      setCallState('idle');
    }
  }, [mp.status, cleanupRecording, cleanupRtc]);

  // Cleanup resources on unmount
  useEffect(() => {
    return () => {
      cleanupRecording();
      cleanupRtc();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [cleanupRecording, cleanupRtc]);

  return {
    messages,
    unreadCount,
    sendText,
    markRead,
    clearMessages,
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
  };
}
