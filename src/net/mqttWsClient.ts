// Minimal, zero-dependency browser MQTT 3.1.1 over WSS client for reliable P2P room relay.

const DEFAULT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeUtf8(str: string): Uint8Array {
  return encoder.encode(str);
}

function encodeString(str: string): Uint8Array {
  const bytes = encodeUtf8(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len: number): Uint8Array {
  const bytes: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    bytes.push(encodedByte);
  } while (x > 0);
  return new Uint8Array(bytes);
}

function buildPacket(headerByte: number, payloadParts: Uint8Array[]): Uint8Array {
  const totalLen = payloadParts.reduce((sum, p) => sum + p.length, 0);
  const remLen = encodeRemainingLength(totalLen);
  const out = new Uint8Array(1 + remLen.length + totalLen);
  out[0] = headerByte;
  out.set(remLen, 1);
  let offset = 1 + remLen.length;
  for (const part of payloadParts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function buildConnectPacket(clientId: string, keepAliveSec = 25): Uint8Array {
  const protoName = encodeString('MQTT');
  const flags = new Uint8Array([
    0x04, // Protocol Level 4 (MQTT 3.1.1)
    0x02, // Clean session
    (keepAliveSec >> 8) & 0xff,
    keepAliveSec & 0xff,
  ]);
  const idBytes = encodeString(clientId);
  return buildPacket(0x10, [protoName, flags, idBytes]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array {
  const idBytes = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const topicBytes = encodeString(topic);
  const qos = new Uint8Array([0x00]); // QoS 0
  return buildPacket(0x82, [idBytes, topicBytes, qos]);
}

function buildPublishPacket(topic: string, message: string): Uint8Array {
  const topicBytes = encodeString(topic);
  const msgBytes = encodeUtf8(message);
  return buildPacket(0x30, [topicBytes, msgBytes]);
}

const PINGREQ_PACKET = new Uint8Array([0xc0, 0x00]);
const DISCONNECT_PACKET = new Uint8Array([0xe0, 0x00]);

export interface MqttMessageHandler {
  (topic: string, payload: string): void;
}

export class MqttWsClient {
  private ws: WebSocket | null = null;
  private buffer = new Uint8Array(0);
  private packetId = 1;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private closed = false;
  private connected = false;
  private subscribedTopics = new Set<string>();
  private messageHandlers = new Set<MqttMessageHandler>();
  private closeHandlers = new Set<(reason?: string) => void>();

  constructor(private readonly clientId: string) {}

  async connect(timeoutMs = 7000): Promise<void> {
    this.closed = false;
    let lastError = 'Broker bağlantısı kurulamadı.';

    for (const url of DEFAULT_BROKERS) {
      if (this.closed) throw new Error('Bağlantı iptal edildi.');
      try {
        await this.connectSingle(url, timeoutMs);
        return;
      } catch (err) {
        lastError = err instanceof Error ? err.message : lastError;
      }
    }

    throw new Error(lastError);
  }

  private connectSingle(url: string, timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const fail = (reason: string) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        this.cleanupSocketOnly();
        reject(new Error(reason));
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch {
        reject(new Error('WebSocket başlatılamadı.'));
        return;
      }

      this.ws = ws;
      this.buffer = new Uint8Array(0);

      timer = setTimeout(() => {
        fail('Sunucu bağlantı zaman aşımı.');
      }, timeoutMs);

      ws.onopen = () => {
        if (this.closed || this.ws !== ws) return;
        try {
          ws.send(buildConnectPacket(this.clientId, 25));
        } catch {
          fail('CONNECT paketi gönderilemedi.');
        }
      };

      ws.onmessage = (event) => {
        if (this.closed || this.ws !== ws) return;
        const chunk =
          event.data instanceof ArrayBuffer
            ? new Uint8Array(event.data)
            : typeof event.data === 'string'
              ? encodeUtf8(event.data)
              : null;
        if (!chunk) return;

        this.appendBuffer(chunk);
        this.processPackets((connackCode) => {
          if (settled) return;
          if (connackCode === 0) {
            settled = true;
            if (timer) clearTimeout(timer);
            this.connected = true;
            this.startKeepAlive();
            // Re-subscribe if topics were queued
            this.subscribedTopics.forEach((topic) => {
              this.sendSubscribe(topic);
            });
            resolve();
          } else {
            fail(`MQTT CONNACK hatası (${connackCode}).`);
          }
        });
      };

      ws.onerror = () => {
        if (!settled) {
          fail(`Broker erişilemedi (${url}).`);
        }
      };

      ws.onclose = () => {
        if (!settled) {
          fail('WebSocket bağlantısı kapandı.');
          return;
        }
        if (this.ws === ws && !this.closed) {
          this.connected = false;
          this.stopKeepAlive();
          this.ws = null;
          this.closeHandlers.forEach((h) => h('Sunucu bağlantısı kesildi.'));
        }
      };
    });
  }

  private appendBuffer(chunk: Uint8Array) {
    const combined = new Uint8Array(this.buffer.length + chunk.length);
    combined.set(this.buffer, 0);
    combined.set(chunk, this.buffer.length);
    this.buffer = combined;
  }

  private processPackets(onConnack?: (returnCode: number) => void) {
    while (this.buffer.length >= 2) {
      const header = this.buffer[0];
      let multiplier = 1;
      let remainingLength = 0;
      let offset = 1;
      let hasFullHeader = true;

      while (true) {
        if (offset >= this.buffer.length) {
          hasFullHeader = false;
          break;
        }
        const encodedByte = this.buffer[offset];
        offset += 1;
        remainingLength += (encodedByte & 127) * multiplier;
        if ((encodedByte & 128) === 0) break;
        multiplier *= 128;
        if (multiplier > 128 * 128 * 128) {
          this.buffer = new Uint8Array(0);
          return;
        }
      }

      if (!hasFullHeader) return;
      const totalPacketLen = offset + remainingLength;
      if (this.buffer.length < totalPacketLen) return;

      const body = this.buffer.slice(offset, totalPacketLen);
      this.buffer = this.buffer.slice(totalPacketLen);

      const packetType = header >> 4;
      if (packetType === 2 && body.length >= 2) {
        // CONNACK
        onConnack?.(body[1]);
      } else if (packetType === 3) {
        // PUBLISH
        this.handlePublish(header, body);
      }
      // SUBACK (9) and PINGRESP (13) require no action
    }
  }

  private handlePublish(header: number, body: Uint8Array) {
    if (body.length < 2) return;
    const topicLen = (body[0] << 8) | body[1];
    let pos = 2;
    if (pos + topicLen > body.length) return;
    const topic = decoder.decode(body.subarray(pos, pos + topicLen));
    pos += topicLen;

    const qos = (header >> 1) & 0x03;
    if (qos > 0) {
      if (pos + 2 > body.length) return;
      pos += 2;
    }

    const payload = decoder.decode(body.subarray(pos));
    this.messageHandlers.forEach((handler) => {
      try {
        handler(topic, payload);
      } catch {
        // Ignore handler error
      }
    });
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(PINGREQ_PACKET);
        } catch {
          // Ignore
        }
      }
    }, 22_000);
  }

  private stopKeepAlive() {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private sendSubscribe(topic: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const id = this.packetId;
    this.packetId = (this.packetId % 65535) + 1;
    try {
      this.ws.send(buildSubscribePacket(id, topic));
    } catch {
      // Ignore
    }
  }

  subscribe(topic: string) {
    this.subscribedTopics.add(topic);
    if (this.connected) {
      this.sendSubscribe(topic);
    }
  }

  publish(topic: string, message: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(buildPublishPacket(topic, message));
    } catch {
      // Ignore
    }
  }

  onMessage(handler: MqttMessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onClose(handler: (reason?: string) => void): () => void {
    this.closeHandlers.add(handler);
    return () => this.closeHandlers.delete(handler);
  }

  isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  private cleanupSocketOnly() {
    this.stopKeepAlive();
    this.connected = false;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(DISCONNECT_PACKET);
        }
        ws.close();
      } catch {
        // Ignore
      }
    }
  }

  disconnect() {
    this.closed = true;
    this.subscribedTopics.clear();
    this.cleanupSocketOnly();
  }
}
