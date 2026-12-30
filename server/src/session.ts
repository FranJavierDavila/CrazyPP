import { randomBytes } from 'node:crypto';
import type { WebSocket } from 'ws';
import { WS_BIN_CHANNEL } from '../../shared/src/constants.js';
import type { ServerControlMsg } from '../../shared/src/lobby.js';
import type { RtcPeerSession } from './rtc/rtcManager.js';
import type { Metrics } from './metrics.js';

export class Session {
  readonly sid: string;
  readonly resumeToken: string;
  name = 'Player';
  build = '';
  roomCode: string | null = null;
  connected = true;
  lastSeenMs = performance.now();
  disconnectedAtMs = 0;

  ws: WebSocket | null = null;
  rtc: RtcPeerSession | null = null;

  avatar3d = 'basico';
  palaSkin = '';
  hallProfile?: Record<string, unknown>;

  // Buffer reutilizable para prefijar canal en WS binario sin allocations por paquete
  private readonly wsTxBuf = new Uint8Array(1 + 1400);

  // Rate limit de mensajes de control por segundo
  private msgWindowStart = performance.now();
  private msgWindowCount = 0;

  constructor(private readonly metrics: Metrics) {
    this.sid = randomBytes(8).toString('hex');
    this.resumeToken = randomBytes(16).toString('hex');
  }

  touch(): void {
    this.lastSeenMs = performance.now();
  }

  checkRateLimit(maxPerSec: number = 180): boolean {
    const now = performance.now();
    if (now - this.msgWindowStart >= 1000) {
      this.msgWindowStart = now;
      this.msgWindowCount = 0;
    }
    this.msgWindowCount++;
    return this.msgWindowCount <= maxPerSec;
  }

  attachWs(ws: WebSocket): void {
    this.ws = ws;
    this.connected = true;
    this.disconnectedAtMs = 0;
    this.touch();
  }

  detachWs(): void {
    this.ws = null;
    this.connected = false;
    this.disconnectedAtMs = performance.now();
  }

  sendControl(msg: ServerControlMsg): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return;
    const json = JSON.stringify(msg);
    this.metrics.packetsOut++;
    this.metrics.bytesOut += Buffer.byteLength(json);
    ws.send(json);
  }

  sendRel(m: Record<string, unknown>): void {
    if (this.rtc && this.rtc.isRelOpen()) {
      const txt = JSON.stringify(m);
      if (this.rtc.sendRelText(txt)) {
        this.metrics.packetsOut++;
        this.metrics.bytesOut += Buffer.byteLength(txt);
        return;
      }
    }
    this.sendControl({ t: 'rel', m });
  }

  sendFast(payload: Uint8Array): void {
    if (this.rtc && this.rtc.isFastOpen()) {
      if (this.rtc.sendFastBinary(payload)) {
        this.metrics.packetsOut++;
        this.metrics.bytesOut += payload.byteLength;
        return;
      }
    }
    this.sendWsBinary(WS_BIN_CHANNEL.PPNET, payload);
  }

  sendExt(payload: Uint8Array): void {
    if (this.rtc && this.rtc.isFastOpen()) {
      if (this.rtc.sendFastBinary(payload)) {
        this.metrics.packetsOut++;
        this.metrics.bytesOut += payload.byteLength;
        return;
      }
    }
    this.sendWsBinary(WS_BIN_CHANNEL.EXT, payload);
  }

  private sendWsBinary(channel: number, payload: Uint8Array): void {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return;
    const total = 1 + payload.byteLength;
    const frame = total <= this.wsTxBuf.byteLength ? this.wsTxBuf : new Uint8Array(total);
    frame[0] = channel;
    frame.set(payload, 1);
    this.metrics.packetsOut++;
    this.metrics.bytesOut += total;
    ws.send(frame.subarray(0, total), { binary: true });
  }

  closeRtc(): void {
    if (this.rtc) {
      this.rtc.close();
      this.rtc = null;
    }
  }
}
