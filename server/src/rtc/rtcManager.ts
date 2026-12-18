import nodeDataChannel from 'node-datachannel';
import type { Channel, PeerConnection } from 'node-datachannel';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../log.js';
import type { Metrics } from '../metrics.js';

export interface RtcPeerHandlers {
  onSignal: (pay: unknown) => void;
  onFastMessage: (buf: Uint8Array) => void;
  onRelMessage: (msg: Record<string, unknown>) => void;
  onClosed?: () => void;
}

export class RtcPeerSession {
  private pc: PeerConnection | null = null;
  private fastDc: Channel | null = null;
  private relDc: Channel | null = null;
  private fastOpen = false;
  private relOpen = false;
  private closed = false;
  private pendingCandidates: Array<{ candidate: string; sdpMid: string }> = [];
  private remoteDescSet = false;
  private countedMetric = false;

  constructor(
    private readonly sid: string,
    private readonly cfg: ServerConfig,
    private readonly log: Logger,
    private readonly metrics: Metrics,
    private readonly handlers: RtcPeerHandlers,
  ) {
    this.initPeer();
  }

  private initPeer(): void {
    const iceUrls: string[] = [...this.cfg.stunUrls];
    for (const u of this.cfg.turnUrls) {
      if (this.cfg.turnUsername && this.cfg.turnCredential) {
        // node-datachannel acepta turn:user:pass@host:port
        const stripped = u.replace(/^turn(s?):\/\//i, '').replace(/^turn(s?):/i, '');
        const proto = /^turns:/i.test(u) ? 'turns' : 'turn';
        iceUrls.push(`${proto}:${encodeURIComponent(this.cfg.turnUsername)}:${encodeURIComponent(this.cfg.turnCredential)}@${stripped}`);
      } else {
        iceUrls.push(u);
      }
    }

    const pc = new nodeDataChannel.PeerConnection(`cpp-${this.sid}`, {
      iceServers: iceUrls,
      portRangeBegin: this.cfg.rtcPortMin,
      portRangeEnd: this.cfg.rtcPortMax,
      enableIceUdpMux: this.cfg.rtcUdpMux,
    });
    this.pc = pc;

    pc.onLocalDescription((sdp, type) => {
      if (this.closed) return;
      this.handlers.onSignal({ k: 'sdp', d: { type, sdp } });
    });

    pc.onLocalCandidate((candidate, mid) => {
      if (this.closed || !candidate) return;
      this.handlers.onSignal({ k: 'ice', c: { candidate, sdpMid: mid } });
    });

    pc.onStateChange((state) => {
      if (this.closed) return;
      if (state === 'connected' && !this.countedMetric) {
        this.countedMetric = true;
        this.metrics.rtcConnections++;
      } else if (state === 'closed' || state === 'failed') {
        this.fastOpen = false;
        this.relOpen = false;
      }
    });

    pc.onDataChannel((dc) => {
      if (this.closed) {
        try { dc.close(); } catch { /* */ }
        return;
      }
      const label = dc.getLabel();
      if (label === 'fast') {
        this.fastDc = dc;
        dc.onOpen(() => { this.fastOpen = true; });
        dc.onClosed(() => { this.fastOpen = false; });
        dc.onMessage((msg) => {
          if (this.closed) return;
          if (typeof msg === 'string') return;
          const u8 = msg instanceof Uint8Array ? msg : new Uint8Array(msg);
          this.metrics.packetsIn++;
          this.metrics.bytesIn += u8.byteLength;
          this.handlers.onFastMessage(u8);
        });
      } else if (label === 'rel') {
        this.relDc = dc;
        dc.onOpen(() => { this.relOpen = true; });
        dc.onClosed(() => { this.relOpen = false; });
        dc.onMessage((msg) => {
          if (this.closed) return;
          const str = typeof msg === 'string' ? msg : Buffer.from(msg as ArrayBuffer).toString('utf8');
          this.metrics.packetsIn++;
          this.metrics.bytesIn += Buffer.byteLength(str);
          try {
            const parsed = JSON.parse(str);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              this.handlers.onRelMessage(parsed as Record<string, unknown>);
            }
          } catch { /* paquete corrupto */ }
        });
      }
    });
  }

  handleSignal(pay: unknown): void {
    if (this.closed || !this.pc || !pay || typeof pay !== 'object') return;
    const p = pay as Record<string, unknown>;
    if (p.k === 'sdp' && p.d && typeof p.d === 'object') {
      const d = p.d as { type?: string; sdp?: string };
      if (typeof d.sdp === 'string' && (d.type === 'offer' || d.type === 'answer')) {
        try {
          this.pc.setRemoteDescription(d.sdp, d.type);
          this.remoteDescSet = true;
          for (const c of this.pendingCandidates) {
            this.pc.addRemoteCandidate(c.candidate, c.sdpMid);
          }
          this.pendingCandidates.length = 0;
        } catch (err) {
          this.log.warn('Error en setRemoteDescription RTC', { sid: this.sid, err: (err as Error).message });
        }
      }
    } else if (p.k === 'ice' && p.c && typeof p.c === 'object') {
      const c = p.c as { candidate?: string; sdpMid?: string };
      if (typeof c.candidate === 'string' && c.candidate) {
        const sdpMid = typeof c.sdpMid === 'string' ? c.sdpMid : '0';
        if (!this.remoteDescSet) {
          if (this.pendingCandidates.length < 64) {
            this.pendingCandidates.push({ candidate: c.candidate, sdpMid });
          }
        } else {
          try {
            this.pc.addRemoteCandidate(c.candidate, sdpMid);
          } catch { /* candidato tardío */ }
        }
      }
    }
  }

  isFastOpen(): boolean {
    return !this.closed && this.fastOpen && !!this.fastDc && this.fastDc.isOpen();
  }

  isRelOpen(): boolean {
    return !this.closed && this.relOpen && !!this.relDc && this.relDc.isOpen();
  }

  sendFastBinary(buf: Uint8Array): boolean {
    if (!this.isFastOpen() || !this.fastDc) return false;
    try {
      return this.fastDc.sendMessageBinary(buf);
    } catch {
      return false;
    }
  }

  sendRelText(txt: string): boolean {
    if (!this.isRelOpen() || !this.relDc) return false;
    try {
      return this.relDc.sendMessage(txt);
    } catch {
      return false;
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.fastOpen = false;
    this.relOpen = false;
    if (this.countedMetric) {
      this.countedMetric = false;
      this.metrics.rtcConnections = Math.max(0, this.metrics.rtcConnections - 1);
    }
    try { this.fastDc?.close(); } catch { /* */ }
    try { this.relDc?.close(); } catch { /* */ }
    try { this.pc?.close(); } catch { /* */ }
    this.fastDc = null;
    this.relDc = null;
    this.pc = null;
    this.handlers.onClosed?.();
  }
}
