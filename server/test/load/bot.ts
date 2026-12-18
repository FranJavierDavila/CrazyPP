import WebSocket from 'ws';
import { WS_BIN_CHANNEL, type RoomMode } from '../../../shared/src/constants.js';

export interface BotStats {
  rttsMs: number[];
  packetsSent: number;
  packetsRecv: number;
  seqGaps: number;
}

export class LoadBot {
  private ws: WebSocket | null = null;
  private seq = (Math.random() * 0xffff) | 0;
  private ackP = 0;
  private ackInit = false;
  private echoTime = 0;
  private echoAt = 0;
  private sendTimer: ReturnType<typeof setInterval> | null = null;
  private txBuf: ArrayBuffer;
  private sentTimes = new Map<number, number>();
  private phase = 0;

  sid = '';
  roomCode = '';
  isActivePlayer = false;
  ready = false;

  readonly stats: BotStats = {
    rttsMs: [],
    packetsSent: 0,
    packetsRecv: 0,
    seqGaps: 0,
  };

  constructor(
    private readonly url: string,
    private readonly name: string,
    private readonly PPNET: any,
    private readonly tableTopY: number,
  ) {
    this.txBuf = new ArrayBuffer(PPNET.VP.MAX_PKT);
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.once('open', () => {
        ws.send(JSON.stringify({ t: 'hello', proto: 1, name: this.name }));
      });
      ws.once('error', reject);

      ws.on('message', (data, isBinary) => {
        if (isBinary) {
          const buf = data instanceof ArrayBuffer ? data : (data as Buffer).buffer.slice((data as Buffer).byteOffset, (data as Buffer).byteOffset + (data as Buffer).byteLength);
          const u8 = new Uint8Array(buf);
          if (u8.byteLength < 2 || u8[0] !== WS_BIN_CHANNEL.PPNET) return;
          const payload = buf.slice(1);
          const pkt = this.PPNET.decodePacket(payload, { yAnchor: this.tableTopY });
          if (!pkt) return;

          this.stats.packetsRecv++;
          if (this.ackInit) {
            let d = (pkt.seq - this.ackP) & 0xffff;
            if (d > 0x7fff) d -= 0x10000;
            if (d > 1) this.stats.seqGaps += d - 1;
          }
          this.ackP = pkt.seq;
          this.ackInit = true;
          this.echoTime = pkt.sendTime;
          this.echoAt = performance.now();

          if (pkt.echoTime) {
            const sentAt = this.sentTimes.get(pkt.echoTime >>> 0);
            if (sentAt !== undefined) {
              const rtt = Math.max(0, performance.now() - sentAt - (pkt.echoDelay || 0));
              this.stats.rttsMs.push(rtt);
              this.sentTimes.delete(pkt.echoTime >>> 0);
              if (this.sentTimes.size > 256) this.sentTimes.clear();
            }
          }
          return;
        }

        const msg = JSON.parse(data.toString('utf8'));
        if (msg.t === 'welcome') {
          this.sid = msg.sid;
          resolve();
        } else if (msg.t === 'room.created') {
          this.roomCode = msg.code;
        } else if (msg.t === 'room.ready') {
          this.isActivePlayer = true;
          this.sendRel({
            k: 'hello2',
            v: this.PPNET.VP.PROTO,
            ph: this.PPNET.VP.PHYS,
            b: 'load-bot',
          });
        } else if (msg.t === 'rel' && msg.m) {
          const m = msg.m;
          if (m.k === 'hello2') {
            this.sendRel({ k: 'tick2', t: performance.now() });
            this.sendRel({ k: 'ready2' });
            this.ready = true;
          } else if (m.k === 'tick2') {
            this.sendRel({ k: 'tock2', t: performance.now(), e: m.t });
          }
        }
      });
    });
  }

  async createRoom(mode: RoomMode): Promise<string> {
    return new Promise((resolve) => {
      const check = setInterval(() => {
        if (this.roomCode) {
          clearInterval(check);
          resolve(this.roomCode);
        }
      }, 10);
      this.ws?.send(
        JSON.stringify({
          t: 'room.create',
          mode,
          md: 'match',
          vis: 'pri',
          ...(mode === 'team' ? { teamCfg: { rotationPolicy: 'relay', rotateEveryPoints: 2, tableCount: 2 } } : {}),
        }),
      );
    });
  }

  joinRoom(code: string): void {
    this.roomCode = code;
    this.ws?.send(JSON.stringify({ t: 'room.join', code }));
  }

  private sendRel(m: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== 1) return;
    this.ws.send(JSON.stringify({ t: 'rel', m }));
  }

  startTraffic(hz: number): void {
    if (this.sendTimer) clearInterval(this.sendTimer);
    const intervalMs = Math.max(8, Math.round(1000 / hz));
    this.sendTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== 1) return;
      this.seq = (this.seq + 1) & 0xffff;
      const now = performance.now();
      const u32Now = this.PPNET.u32(now);
      this.sentTimes.set(u32Now, now);
      this.phase += 0.08;

      const echoDelay = this.echoAt ? Math.min(65535, Math.round(now - this.echoAt)) : 0;
      const x = Math.sin(this.phase) * 0.35;
      const n = this.PPNET.encodePacket(this.txBuf, {
        seq: this.seq,
        ack: this.ackP,
        ackBits: 0,
        sendTime: now,
        echoTime: this.echoTime,
        echoDelay,
        yAnchor: this.tableTopY,
        pose: {
          hp: [x, 1.55, -0.45],
          hq: [0, 0, 0, 1],
          lp: [x - 0.25, 1.05, -0.6],
          lq: [0, 0, 0, 1],
          rp: [x + 0.25, 1.05, -0.6],
          rq: [0, 0, 0, 1],
          fl: 0b111,
        },
        evs: [],
      });
      if (n > 0) {
        const frame = new Uint8Array(1 + n);
        frame[0] = WS_BIN_CHANNEL.PPNET;
        frame.set(new Uint8Array(this.txBuf, 0, n), 1);
        this.ws.send(frame, { binary: true });
        this.stats.packetsSent++;
      }
    }, intervalMs);
  }

  close(): void {
    if (this.sendTimer) {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }
    try {
      this.ws?.close();
    } catch { /* */ }
    this.ws = null;
  }
}
