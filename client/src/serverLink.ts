import { WS_BIN_CHANNEL } from '../../shared/src/constants.js';
import { decodeBallStateExt, decodeRosterPoses, isExtPacket } from '../../shared/src/extPacket.js';
import type { IceServerConfig, ServerControlMsg } from '../../shared/src/lobby.js';
import { NetLink, PPNET } from './net_engine.js';
import { RemoteRoster } from './remoteRoster.js';
import { VoiceMesh } from './voice.js';
import { WsTransport } from './wsTransport.js';

export function resolveServerUrl(): string {
  try {
    if (typeof location !== 'undefined' && location.search) {
      const q = new URLSearchParams(location.search).get('srv');
      if (q) return q.trim();
    }
  } catch { /* */ }
  try {
    if (typeof localStorage !== 'undefined') {
      const ls = localStorage.getItem('pp_game_server');
      if (ls) return ls.trim();
    }
  } catch { /* */ }
  if (typeof globalThis !== 'undefined' && typeof (globalThis as any).PP_GAME_SERVER === 'string') {
    return (globalThis as any).PP_GAME_SERVER.trim();
  }
  return '';
}

export function isServerModeEnabled(): boolean {
  const mode = (typeof globalThis !== 'undefined' && (globalThis as any).PP_NET_MODE) || 'auto';
  if (mode === 'p2p') return false;
  const url = resolveServerUrl();
  if (mode === 'server') return Boolean(url);
  return Boolean(url);
}

function hasTurnServer(list: IceServerConfig[]): boolean {
  for (const s of list) {
    const urls = Array.isArray(s?.urls) ? s.urls : (typeof s?.urls === 'string' ? [s.urls] : []);
    if (urls.some((u) => typeof u === 'string' && /^turns?:/i.test(u))) return true;
  }
  return false;
}

export class ServerLink extends NetLink {
  _p2p = false;
  private ws: WsTransport | null = null;
  private iceServers: IceServerConfig[] = [];
  private icePromise: Promise<RTCIceServer[]> | null = null;
  private rtcWatchdog: ReturnType<typeof setTimeout> | null = null;
  private voice: VoiceMesh | null = null;
  private roster = new RemoteRoster();
  private rivalSid = '';
  _srvSide: 'A' | 'B' | '' = '';
  private mdVariant: 'match' | 'duelos' = 'match';

  constructor(game: any) {
    super(game);
  }

  available(): boolean {
    if (this._p2p) return super.available();
    return typeof WebSocket !== 'undefined' || super.available();
  }

  isServerTransport(): boolean {
    return !this._p2p;
  }

  private getClientName(): string {
    try {
      return String(this.game?.netNombre?.() || 'Player').slice(0, 12);
    } catch {
      return 'Player';
    }
  }

  private connectWs(): Promise<void> {
    const url = resolveServerUrl();
    if (!url) return Promise.reject(new Error('no_server_url'));
    const build = (PPNET?.VP?.BUILD as string) || '';
    this.ws = new WsTransport(url, this.getClientName(), build, {
      onWelcome: (w) => {
        if (!this._p2p && this.online) {
          const nowW = performance.now();
          this._lastRelAt = nowW;
          if (this._tunnel) this._lastFastAt = nowW;
          this.setStatus('online', 'Conectado al servidor');
        }
        const srvIce = Array.isArray(w.ice) ? w.ice : [];
        if (hasTurnServer(srvIce)) {
          this.iceServers = srvIce;
          this.icePromise = Promise.resolve(srvIce as RTCIceServer[]);
          NetLink._iceRem = { iceServers: srvIce, iceCandidatePoolSize: 4 };
          NetLink._iceRemT0 = Date.now();
        } else {
          // El servidor solo trae STUN: NO pisar NetLink._iceRem con STUN-only;
          // mezclar Cloudflare TURN del worker para garantizar voz y datos entre redes.
          this.iceServers = srvIce;
          this.icePromise = (NetLink as any).ICE_ASYNC()
            .then((cfg: any) => {
              const cf: IceServerConfig[] = (cfg && Array.isArray(cfg.iceServers)) ? cfg.iceServers : [];
              const merged = cf.length ? [...cf, ...srvIce] : srvIce;
              this.iceServers = merged;
              return merged as RTCIceServer[];
            })
            .catch(() => srvIce as RTCIceServer[]);
        }
      },
      onControl: (msg) => this.handleServerControl(msg),
      onPpnetBinary: (ab) => this._onFast(ab),
      onExtBinary: (u8) => this.handleExtBinary(u8),
      onReconnecting: () => {
        this.setStatus('joining', 'Reconectando con el servidor...');
      },
      onDisconnected: (code, reason) => {
        if (!this._p2p && this.online) {
          const tag = code ? ` [WS ${code}${reason ? ':' + reason : ''}]` : '';
          this.onPeerGone('Conexión perdida con el servidor' + tag);
        }
      },
      onPong: () => {
        if (!this._p2p && this.online) {
          const now = performance.now();
          this._lastRelAt = now;
          if (this._tunnel) this._lastFastAt = now;
        }
      },
    });
    return this.ws.connect(7000).then(() => {
      this.voice = new VoiceMesh(
        (toSid, pay) => this.ws?.sendJson({ t: 'sig', to: toSid, pay }),
        () => (this.icePromise ? this.icePromise : (this.iceServers as RTCIceServer[])),
        () => !!(this.game?.renderer?.xr?.isPresenting),
      );
    });
  }

  private handleExtBinary(u8: Uint8Array): void {
    if (!isExtPacket(u8)) return;
    const rosterPkt = decodeRosterPoses(u8);
    if (rosterPkt) {
      for (const e of rosterPkt.entries) {
        this.roster.push(e.memberIdx, rosterPkt.serverTime, e.pose);
      }
      return;
    }
    decodeBallStateExt(u8);
  }

  private handleServerControl(msg: ServerControlMsg): void {
    switch (msg.t) {
      case 'room.created': {
        this.code = msg.code;
        this.role = 'host';
        this.setStatus('waiting', `Sala ${msg.code}`);
        break;
      }
      case 'room.state': {
        if (!this._p2p && this.online) {
          const nowS = performance.now();
          this._lastRelAt = nowS;
          if (this._tunnel) this._lastFastAt = nowS;
        }
        if (this.ws) {
          const other = msg.members.find((m) => m.sid !== this.ws!.sid && m.role === 'active_player');
          if (other) {
            this.rivalSid = other.sid;
            this._guestNames?.set?.(other.sid, other.name);
            if (other.name) {
              try { this.game?.onPeerName?.(other.name); } catch { /* */ }
            }
            if (other.avatar3d) {
              try { this.game?.onPeerAvatar3D?.(other.avatar3d); } catch { /* */ }
            }
          }
        }
        break;
      }
      case 'room.ready': {
        // Todos los visores actúan como clientes ligeros ('guest')
        this._srvSide = msg.side;
        this.role = 'guest';
        this.owner = 'host';
        this.online = true;
        this._lastRelAt = performance.now();
        this.mdVariant = msg.md === 'duelos' ? 'duelos' : 'match';
        this.setStatus('online', 'Conectado al servidor');
        // Shim de conn requerido por c12._dueloArrancar() y por NetLink._enterTunnel()
        this.conn = {
          open: true,
          peer: this.rivalSid || 'server',
          send: (m: any) => this.send(m),
          close: () => {},
        };
        if (this.game?.rules) {
          this.game.rules._srvAuth = this.mdVariant === 'match';
        }
        try { this.startV2(); } catch (e) { console.warn('[SRV] startV2:', e); }
        try { this.game?.startOnlineSession?.(); } catch (e) { console.warn('[SRV] startOnlineSession:', e); }
        try { this.game?.audio?.kick?.(); } catch (e) { console.warn('[SRV] audio.kick:', e); }
        if (this.rivalSid && msg.side === 'B' && !this.game?.renderer?.xr?.isPresenting) {
          this.voice?.maybeAutoCallPeer(this.rivalSid).catch(() => {});
        }
        break;
      }
      case 'room.error': {
        this.setStatus('error', msg.message || msg.code);
        break;
      }
      case 'sig': {
        if (msg.from === 'server') {
          this.onData(msg.pay);
        } else if (msg.pay && typeof msg.pay === 'object') {
          this.voice?.handleSignal(msg.from, msg.pay as Record<string, unknown>).catch(() => {});
        }
        break;
      }
      case 'rel': {
        this._onRel(msg.m);
        break;
      }
      case 'legacy': {
        this.onData(msg.d);
        break;
      }
    }
  }

  hostRoom(): void {
    if (this._p2p || this.modoSala === 'doblesIA' || this.modoSala === 'dobles4') {
      this._p2p = true;
      super.hostRoom();
      return;
    }
    if (this.status === 'creating' || this.status === 'waiting') return;
    this.cleanupServer();
    this.setStatus('creating', 'Conectando al servidor...');
    this.connectWs()
      .then(() => {
        const md = this.game?._mjMode === 'duelos' ? 'duelos' : 'match';
        this.mdVariant = md;
        this.ws?.sendJson({
          t: 'room.create',
          mode: '1v1',
          md,
          vis: this.visSala === 'pub' ? 'pub' : 'pri',
          sk: (typeof this.game?.bolaSkin === 'string' && this.game.bolaSkin) || 'blanca',
          sp: typeof this.game?.palaSkinPropia === 'function' ? this.game.palaSkinPropia() : 'clasica',
          mk: (typeof this.game?.mesaSkin === 'string' && this.game.mesaSkin) || 'azul',
          hp: typeof this.game?.hallProfile === 'function' ? this.game.hallProfile() : undefined,
          av3: typeof this.game?.miAvatar3DId === 'function' ? this.game.miAvatar3DId() : 'basico',
        });
      })
      .catch(() => {
        const mode = (typeof globalThis !== 'undefined' && (globalThis as any).PP_NET_MODE) || 'auto';
        if (mode === 'auto' && super.available()) {
          this._p2p = true;
          this.ws?.close();
          this.ws = null;
          super.hostRoom();
        } else {
          this.setStatus('error', 'No se pudo conectar al servidor');
        }
      });
  }

  joinRoom(code: string, opts?: any): void {
    if (this._p2p || opts?.salaSolo) {
      this._p2p = true;
      super.joinRoom(code, opts);
      return;
    }
    if (this.status === 'joining' || this.status === 'online') return;
    this.cleanupServer();
    const cleanCode = String(code || '').trim().toUpperCase();
    this.code = cleanCode;
    this.setStatus('joining', 'Buscando sala...');

    this.connectWs()
      .then(() => {
        const ws = this.ws!;
        const onLookup = (msg: ServerControlMsg) => {
          if (msg.t !== 'room.lookup.res' || msg.code !== cleanCode) return;
          if (!msg.found) {
            const mode = (typeof globalThis !== 'undefined' && (globalThis as any).PP_NET_MODE) || 'auto';
            if (mode === 'auto' && super.available()) {
              this._p2p = true;
              ws.close();
              this.ws = null;
              super.joinRoom(cleanCode, opts);
            } else {
              this.setStatus('error', 'Sala no encontrada');
            }
            return;
          }
          ws.sendJson({
            t: 'room.join',
            code: cleanCode,
            sp: typeof this.game?.palaSkinPropia === 'function' ? this.game.palaSkinPropia() : 'clasica',
            hp: typeof this.game?.hallProfile === 'function' ? this.game.hallProfile() : undefined,
            av3: typeof this.game?.miAvatar3DId === 'function' ? this.game.miAvatar3DId() : 'basico',
          });
        };
        const prevControl = (this.ws as any).events.onControl;
        (this.ws as any).events.onControl = (msg: ServerControlMsg) => {
          if (msg.t === 'room.lookup.res') {
            onLookup(msg);
          } else {
            prevControl?.(msg);
          }
        };
        ws.sendJson({ t: 'room.lookup', code: cleanCode });
      })
      .catch(() => {
        const mode = (typeof globalThis !== 'undefined' && (globalThis as any).PP_NET_MODE) || 'auto';
        if (mode === 'auto' && super.available()) {
          this._p2p = true;
          this.ws?.close();
          this.ws = null;
          super.joinRoom(cleanCode, opts);
        } else {
          this.setStatus('error', 'No se pudo conectar al servidor');
        }
      });
  }

  private activateWsTunnel(): void {
    if (this.rtcWatchdog) {
      clearTimeout(this.rtcWatchdog);
      this.rtcWatchdog = null;
    }
    if (this._pc) {
      try { this._pc.close(); } catch { /* */ }
      this._pc = null;
    }
    if (this._fast) {
      try { this._fast.close(); } catch { /* */ }
      this._fast = null;
    }
    if (this._rel) {
      try { this._rel.close(); } catch { /* */ }
      this._rel = null;
    }
    this._fastOpen = false;
    this._relOpen = false;
    if (this._tunnel) return;
    const now = performance.now();
    this._tunnel = true;
    this._poseHz = PPNET.VP.POSE_HZ;
    this._lastRelAt = now;
    this._lastFastAt = now;
    this._v2ChannelsUp();
  }

  _fastSend(buf: any, now: number): void {
    if (!this._p2p && this._tunnel) {
      this.ws?.sendBinary(WS_BIN_CHANNEL.PPNET, buf);
      return;
    }
    super._fastSend(buf, now);
  }

  sendRel(m: any): void {
    if (!this._p2p && (this._tunnel || !this._rel || !this._relOpen)) {
      this.ws?.sendJson({ t: 'rel', m });
      return;
    }
    super.sendRel(m);
  }

  startV2(): void {
    if (this._p2p) {
      super.startV2();
      return;
    }

    let forceWs = false;
    let forceRtc = false;
    try {
      if (typeof location !== 'undefined' && location.search) {
        const sp = new URLSearchParams(location.search);
        forceWs = sp.get('srvws') === '1';
        forceRtc = sp.get('srvrtc') === '1';
      }
    } catch { /* */ }
    const inXR = !!this.game?.renderer?.xr?.isPresenting;

    if (forceWs || typeof RTCPeerConnection === 'undefined' || (inXR && !forceRtc)) {
      const origOffer = this._v2Offer;
      this._v2Offer = () => {};
      const g = globalThis as any;
      const hadRtc = 'RTCPeerConnection' in g;
      if (!hadRtc) g.RTCPeerConnection = function () {};
      super.startV2();
      this._v2Offer = origOffer;
      if (!hadRtc) delete g.RTCPeerConnection;
      this.activateWsTunnel();
      return;
    }

    super.startV2();
    if (this.rtcWatchdog) clearTimeout(this.rtcWatchdog);
    this.rtcWatchdog = setTimeout(() => {
      if (this.v2 === 'pending' && !this._fastOpen) {
        this.activateWsTunnel();
      }
    }, 2500);
  }

  send(msg: any): void {
    if (this._p2p) {
      super.send(msg);
      return;
    }
    if (!this.ws || !msg || typeof msg !== 'object') return;
    if (msg.k === 'sdp' || msg.k === 'ice') {
      this.ws.sendJson({ t: 'sig', to: 'server', pay: msg });
    } else if (msg.k === 'f2' && msg.b) {
      this.ws.sendBinary(WS_BIN_CHANNEL.PPNET, msg.b);
    } else {
      this.ws.sendJson({ t: 'legacy', d: msg });
    }
  }

  _onRel(m: any): void {
    if (this._p2p) {
      super._onRel(m);
      return;
    }
    if (!this.online || !m || typeof m !== 'object') return;

    if (m.k === 'resync' && m.rej && this._stats) {
      this._stats.hitsRejected = (this._stats.hitsRejected || 0) + 1;
      this._stats.lastRejectReason = String(m.rej);
    }

    // En modo autoritativo ('match'), aplicamos de inmediato los claims del servidor sin hold de 600 ms
    if (m.k === 'claim' && this.game?.rules?._srvAuth) {
      if (typeof m.r === 'number' && (m.w === 'player' || m.w === 'ai' || m.w === 'let')) {
        const wMapped = m.w === 'let' ? 'let' : m.w === 'player' ? 'ai' : 'player';
        if (m.w === 'let') {
          this.game.rules._srvForce = true;
          try {
            this._applyRemoteClaim(m, wMapped);
          } finally {
            this.game.rules._srvForce = false;
          }
        } else {
          this._applyRemoteClaim(m, wMapped);
        }
      }
      return;
    }

    super._onRel(m);
  }

  onLocalPointIntent(it: any): boolean {
    if (this._p2p) return super.onLocalPointIntent(it);
    if (this.game?.rules?._srvAuth) return true;
    return super.onLocalPointIntent(it);
  }

  onLocalRetryIntent(it: any): { apply: boolean; send: any } {
    if (this._p2p) return super.onLocalRetryIntent(it);
    if (this.game?.rules?._srvAuth) return { apply: true, send: null };
    return super.onLocalRetryIntent(it);
  }

  _sendResync(esDisputa?: boolean): void {
    if (this._p2p) {
      super._sendResync(esDisputa);
    }
  }

  pingMs(): number {
    if (this._p2p) return super.pingMs();
    return this.ws ? this.ws.pingMs : super.pingMs();
  }

  async initVoice(): Promise<void> {
    if (this._p2p) return super.initVoice();
    if (this.online && this.rivalSid) {
      await this.voice?.activateMicForPeer(this.rivalSid);
    } else {
      await this.voice?.initMic({ auto: false });
    }
    if (this.voice) {
      this.voiceState = this.voice.voiceState;
      this.micOn = this.voice.micOn;
      this.game?.onNetStatus?.();
    }
  }

  toggleMic(): boolean {
    if (this._p2p) return super.toggleMic();
    if (!this.voice) return this.micOn;
    this.micOn = this.voice.toggleMic();
    return this.micOn;
  }

  _v2Fail(msg: string): void {
    // Entre redes distintas (CGNAT/UDP bloqueado), si el WS sigue vivo hacemos
    // failover transparente al túnel WSS:443 en vez de caer al v1 muerto.
    if (!this._p2p && this.online && this.ws?.connected && !this._tunnel) {
      this.activateWsTunnel();
      return;
    }
    super._v2Fail(msg);
  }

  private cleanupServer(): void {
    if (this.rtcWatchdog) {
      clearTimeout(this.rtcWatchdog);
      this.rtcWatchdog = null;
    }
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try { ws.sendJson({ t: 'room.leave' }); } catch { /* */ }
      try { ws.close(); } catch { /* */ }
    }
    this.voice?.close();
    this.voice = null;
    this.icePromise = null;
    this.conn = null;
    this._srvSide = '';
    this.roster.clear();
    if (this.game?.rules) {
      this.game.rules._srvAuth = false;
      this.game.rules._srvForce = false;
    }
  }

  teardown(): void {
    if (!this._p2p) this.cleanupServer();
    super.teardown();
  }

  cancel(): void {
    if (!this._p2p) this.cleanupServer();
    super.cancel();
    this._p2p = false;
  }

  hangup(): void {
    if (!this._p2p) this.cleanupServer();
    super.hangup();
    this._p2p = false;
  }
}
