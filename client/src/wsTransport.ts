import { LOBBY_PROTO, WS_BIN_CHANNEL } from '../../shared/src/constants.js';
import type { ServerControlMsg } from '../../shared/src/lobby.js';

export interface WsTransportEvents {
  onWelcome?: (msg: Extract<ServerControlMsg, { t: 'welcome' }>) => void;
  onControl?: (msg: ServerControlMsg) => void;
  onPpnetBinary?: (buf: ArrayBuffer) => void;
  onExtBinary?: (u8: Uint8Array) => void;
  onReconnecting?: (attempt: number) => void;
  onDisconnected?: (code?: number, reason?: string) => void;
  onPong?: () => void;
}

export class WsTransport {
  private ws: WebSocket | null = null;
  private queue: Array<string | Uint8Array> = [];
  private closedByUser = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastRxAt = 0;

  sid = '';
  resumeToken = '';
  connected = false;
  pingMs = 0;
  lastCloseCode = 0;
  lastCloseReason = '';

  constructor(
    private readonly url: string,
    private readonly clientName: string,
    private readonly clientBuild: string,
    private readonly events: WsTransportEvents,
  ) {}

  connect(timeoutMs: number = 4000): Promise<Extract<ServerControlMsg, { t: 'welcome' }>> {
    this.closedByUser = false;
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.close();
          reject(new Error('ws_connect_timeout'));
        }
      }, timeoutMs);

      const ws = new WebSocket(this.url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.lastRxAt = performance.now();
        this.reconnectAttempt = 0;
        this.sendJson({
          t: 'hello',
          proto: LOBBY_PROTO,
          build: this.clientBuild,
          name: this.clientName,
          ...(this.resumeToken ? { resume: this.resumeToken } : {}),
        });
        this.flushQueue();
        this.startPing();
      };

      ws.onmessage = (ev) => {
        this.lastRxAt = performance.now();
        if (ev.data instanceof ArrayBuffer) {
          const u8 = new Uint8Array(ev.data);
          if (u8.byteLength < 2) return;
          const ch = u8[0];
          if (ch === WS_BIN_CHANNEL.PPNET) {
            this.events.onPpnetBinary?.(ev.data.slice(1));
          } else if (ch === WS_BIN_CHANNEL.EXT) {
            this.events.onExtBinary?.(u8.subarray(1));
          }
          return;
        }
        if (typeof ev.data !== 'string') return;
        let msg: ServerControlMsg;
        try {
          msg = JSON.parse(ev.data) as ServerControlMsg;
        } catch {
          return;
        }
        if (msg.t === 'welcome') {
          this.sid = msg.sid;
          this.resumeToken = msg.resumeToken;
          this.events.onWelcome?.(msg);
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(msg);
          }
          return;
        }
        if (msg.t === 'pong') {
          this.pingMs = Math.max(0, Math.round(performance.now() - msg.t0));
          this.events.onPong?.();
          return;
        }
        this.events.onControl?.(msg);
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('ws_connect_error'));
        }
      };

      ws.onclose = (ev) => {
        this.lastCloseCode = ev?.code || 0;
        this.lastCloseReason = ev?.reason || '';
        this.connected = false;
        this.stopPing();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('ws_closed_before_welcome'));
          return;
        }
        if (!this.closedByUser && this.resumeToken) {
          this.scheduleReconnect();
        } else {
          this.events.onDisconnected?.(this.lastCloseCode, this.lastCloseReason);
        }
      };
    });
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectAttempt >= 6) {
      this.events.onDisconnected?.(this.lastCloseCode, this.lastCloseReason);
      return;
    }
    const delayMs = Math.min(8000, 500 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt++;
    this.events.onReconnecting?.(this.reconnectAttempt);
    this.reconnectTimer = setTimeout(() => {
      if (this.closedByUser) return;
      this.connect(4500).catch(() => {
        this.scheduleReconnect();
      });
    }, delayMs);
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.connected) {
        if (this.lastRxAt > 0 && (performance.now() - this.lastRxAt) > 12000) {
          try { this.ws?.close(4000, 'pong_timeout'); } catch { /* */ }
          return;
        }
        this.sendJson({ t: 'ping', t0: performance.now() });
      }
    }, 5000);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private flushQueue(): void {
    if (!this.ws || this.ws.readyState !== 1) return;
    while (this.queue.length > 0) {
      const item = this.queue.shift()!;
      this.ws.send(item);
    }
  }

  sendJson(obj: Record<string, unknown>): void {
    const str = JSON.stringify(obj);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(str);
    } else if (!this.closedByUser) {
      this.queue.push(str);
    }
  }

  sendBinary(channel: number, payload: ArrayBuffer | Uint8Array): void {
    const u8 = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
    const frame = new Uint8Array(1 + u8.byteLength);
    frame[0] = channel;
    frame.set(u8, 1);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(frame);
    }
  }

  close(): void {
    this.closedByUser = true;
    this.stopPing();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.queue.length = 0;
    this.connected = false;
    try {
      this.ws?.close();
    } catch { /* */ }
    this.ws = null;
  }
}
