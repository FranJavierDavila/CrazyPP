import type { IncomingMessage } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_WS_PAYLOAD, WS_BIN_CHANNEL } from '../../../shared/src/constants.js';
import { parseClientControlMsg } from '../../../shared/src/lobby.js';
import { buildIceServers, type ServerConfig } from '../config.js';
import type { CampaignWsBridge } from '../campaignBridge.js';
import type { Logger } from '../log.js';
import type { Metrics } from '../metrics.js';
import type { RoomManager } from '../rooms/roomManager.js';
import { RtcPeerSession } from '../rtc/rtcManager.js';
import { Session } from '../session.js';

export class WsGateway {
  readonly wss: WebSocketServer;
  private readonly sessions = new Map<string, Session>();
  private readonly resumeIndex = new Map<string, Session>();
  private readonly heartbeatTimer: ReturnType<typeof setInterval>;

  constructor(
    private readonly cfg: ServerConfig,
    private readonly log: Logger,
    private readonly metrics: Metrics,
    private readonly roomManager: RoomManager,
    private readonly campaignBridge: CampaignWsBridge | null = null,
  ) {
    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: MAX_WS_PAYLOAD,
    });

    this.wss.on('connection', (ws, req) => this.onConnection(ws, req));

    this.heartbeatTimer = setInterval(() => {
      for (const s of this.sessions.values()) {
        if (s.ws && s.ws.readyState === 1) {
          s.ws.ping();
        }
      }
    }, 10000);
  }

  handleUpgrade(req: IncomingMessage, socket: any, head: Buffer): void {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    if (this.cfg.allowedOrigins.length > 0) {
      const origin = req.headers.origin || '';
      if (origin && !this.cfg.allowedOrigins.includes(origin) && !this.cfg.allowedOrigins.includes('*')) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req);
    });
  }

  private onConnection(ws: WebSocket, _req: IncomingMessage): void {
    const session = new Session(this.metrics);
    session.attachWs(ws);
    this.sessions.set(session.sid, session);
    this.resumeIndex.set(session.resumeToken, session);
    this.metrics.wsConnections++;
    this.metrics.sessionsActive = this.sessions.size;

    session.sendControl({
      t: 'welcome',
      sid: session.sid,
      resumeToken: session.resumeToken,
      serverTime: performance.now(),
      ice: buildIceServers(this.cfg),
    });

    let activeSession = session;

    ws.on('message', (data, isBinary) => {
      activeSession.touch();
      if (!activeSession.checkRateLimit(300)) {
        return;
      }

      if (isBinary) {
        const u8 = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
        this.metrics.packetsIn++;
        this.metrics.bytesIn += u8.byteLength;
        if (u8.byteLength < 2) return;
        const channel = u8[0];
        const payload = u8.subarray(1);
        if (channel === WS_BIN_CHANNEL.PPNET) {
          const room = activeSession.roomCode ? this.roomManager.getRoom(activeSession.roomCode) : undefined;
          room?.v2.handleFastBytes(activeSession.sid, payload);
        }
        return;
      }

      const str = typeof data === 'string' ? data : data.toString('utf8');
      this.metrics.packetsIn++;
      this.metrics.bytesIn += Buffer.byteLength(str);
      if (this.campaignBridge && str.includes('"campaign.')) {
        let parsedType: string | null = null;
        try {
          const obj = JSON.parse(str) as { t?: unknown } | null;
          if (obj && typeof obj === 'object' && typeof obj.t === 'string') parsedType = obj.t;
        } catch {
          parsedType = null;
        }
        if (parsedType && parsedType.startsWith('campaign.')) {
          const responses = this.campaignBridge.handleRawMessage(activeSession.sid, str);
          for (const env of responses) {
            const targetWs = activeSession.ws;
            if (targetWs && targetWs.readyState === 1) {
              const out = JSON.stringify(env);
              this.metrics.packetsOut++;
              this.metrics.bytesOut += Buffer.byteLength(out);
              targetWs.send(out);
            }
          }
          return;
        }
      }
      const msg = parseClientControlMsg(str);
      if (!msg) return;

      if (msg.t === 'hello' && msg.resume) {
        const prev = this.resumeIndex.get(msg.resume);
        if (prev && prev.sid !== activeSession.sid) {
          // Reanuda sesión previa
          this.sessions.delete(activeSession.sid);
          this.resumeIndex.delete(activeSession.resumeToken);
          prev.attachWs(ws);
          if (msg.name) prev.name = msg.name;
          if (msg.build) prev.build = msg.build;
          activeSession = prev;
          this.metrics.sessionsActive = this.sessions.size;
          activeSession.sendControl({
            t: 'welcome',
            sid: activeSession.sid,
            resumeToken: activeSession.resumeToken,
            serverTime: performance.now(),
            ice: buildIceServers(this.cfg),
          });
          if (activeSession.roomCode) {
            const room = this.roomManager.getRoom(activeSession.roomCode);
            room?.handleResume(activeSession.sid);
          }
          return;
        }
      }

      this.handleControl(activeSession, msg);
    });

    ws.on('close', () => {
      this.metrics.wsConnections = Math.max(0, this.metrics.wsConnections - 1);
      this.campaignBridge?.handleDisconnect(activeSession.sid);
      activeSession.detachWs();
      activeSession.closeRtc();
      if (activeSession.roomCode) {
        const room = this.roomManager.getRoom(activeSession.roomCode);
        if (room) {
          room.handleDisconnect(activeSession.sid);
          return;
        }
      }
      this.sessions.delete(activeSession.sid);
      this.resumeIndex.delete(activeSession.resumeToken);
      this.metrics.sessionsActive = this.sessions.size;
    });

    ws.on('error', (err) => {
      this.log.warn('Error en WebSocket', { sid: activeSession.sid, err: err.message });
    });
  }

  private handleControl(session: Session, msg: ReturnType<typeof parseClientControlMsg>): void {
    if (!msg) return;
    switch (msg.t) {
      case 'hello': {
        if (msg.name) session.name = msg.name;
        if (msg.build) session.build = msg.build;
        break;
      }
      case 'ping': {
        session.sendControl({ t: 'pong', t0: msg.t0, st: performance.now() });
        break;
      }
      case 'room.create': {
        if (msg.sp) session.palaSkin = msg.sp;
        if (msg.av3) session.avatar3d = msg.av3;
        if (msg.hp) session.hallProfile = msg.hp;
        const res = this.roomManager.createRoom(session, msg);
        if (!res.ok || !res.room) {
          session.sendControl({ t: 'room.error', code: res.error || 'create_failed', message: 'No se pudo crear la sala' });
          return;
        }
        session.sendControl({
          t: 'room.created',
          code: res.room.code,
          mode: res.room.mode,
          vis: res.room.vis,
        });
        break;
      }
      case 'room.lookup': {
        const room = this.roomManager.getRoom(msg.code);
        session.sendControl({
          t: 'room.lookup.res',
          code: msg.code,
          found: !!room,
          ...(room ? { mode: room.mode, members: room.memberCount, max: room.maxMembers } : {}),
        });
        break;
      }
      case 'room.join': {
        if (msg.sp) session.palaSkin = msg.sp;
        if (msg.av3) session.avatar3d = msg.av3;
        if (msg.hp) session.hallProfile = msg.hp;
        const room = this.roomManager.getRoom(msg.code);
        if (!room) {
          session.sendControl({ t: 'room.error', code: 'not_found', message: 'Sala no encontrada' });
          return;
        }
        if (session.roomCode && session.roomCode !== room.code) {
          this.roomManager.leaveRoom(session);
        }
        const joined = room.addMember(session, msg.role);
        if (!joined.ok) {
          session.sendControl({ t: 'room.error', code: joined.error || 'join_failed', message: 'No se pudo unir a la sala' });
        }
        break;
      }
      case 'room.leave': {
        session.closeRtc();
        this.roomManager.leaveRoom(session);
        break;
      }
      case 'room.watch': {
        const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
        room?.watchTable(session.sid, msg.table);
        break;
      }
      case 'room.setRole': {
        const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
        room?.setMemberRole(msg.sid || session.sid, msg.role, msg.team);
        break;
      }
      case 'sig': {
        if (msg.to && msg.to !== 'server') {
          // Señalización directa entre pares (voz P2P)
          const target = this.sessions.get(msg.to);
          target?.sendControl({ t: 'sig', from: session.sid, pay: msg.pay });
          return;
        }
        // Señalización WebRTC contra el servidor
        if (!session.rtc) {
          session.rtc = new RtcPeerSession(session.sid, this.cfg, this.log, this.metrics, {
            onSignal: (pay) => session.sendControl({ t: 'sig', from: 'server', pay }),
            onFastMessage: (u8) => {
              const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
              room?.v2.handleFastBytes(session.sid, u8);
            },
            onRelMessage: (relMsg) => {
              const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
              const mem = room?.getMember(session.sid);
              if (room && mem?.v2Peer) {
                room.v2.handleRelMessage(session.sid, relMsg, room.creatorMeta, (p) => room.getRivalMeta(p));
              }
            },
          });
        }
        session.rtc.handleSignal(msg.pay);
        break;
      }
      case 'rel': {
        const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
        const mem = room?.getMember(session.sid);
        if (room && mem?.v2Peer) {
          room.v2.handleRelMessage(session.sid, msg.m, room.creatorMeta, (p) => room.getRivalMeta(p));
        }
        break;
      }
      case 'legacy': {
        const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
        const mem = room?.getMember(session.sid);
        if (room && mem?.v2Peer) {
          if (msg.d.k === 'r') {
            room.handleRematchRequest(mem.v2Peer);
          } else {
            for (const other of room.getAllMembers()) {
              if (other.session.sid !== session.sid) {
                other.session.sendControl({ t: 'legacy', d: msg.d });
              }
            }
          }
        }
        break;
      }
      case 'chat': {
        const room = session.roomCode ? this.roomManager.getRoom(session.roomCode) : undefined;
        if (!room) return;
        for (const m of room.getAllMembers()) {
          m.session.sendControl({
            t: 'chat',
            from: session.sid,
            name: session.name,
            txt: msg.txt,
            ts: Date.now(),
          });
        }
        break;
      }
    }
  }

  close(): void {
    clearInterval(this.heartbeatTimer);
    for (const s of this.sessions.values()) {
      s.closeRtc();
      try { s.ws?.close(); } catch { /* */ }
    }
    this.sessions.clear();
    this.resumeIndex.clear();
    this.wss.close();
  }
}
