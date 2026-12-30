/* CRAZY PING PONG · MOD90 · net_server.js (generado desde /client — NO editar) */

// client/src/remoteRoster.ts
function lerp(a, b, k) {
  return a + (b - a) * k;
}
function lerpVec3(a, b, k, out) {
  out[0] = lerp(a[0], b[0], k);
  out[1] = lerp(a[1], b[1], k);
  out[2] = lerp(a[2], b[2], k);
}
function slerpQuat(a, b, k, out) {
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (dot < 0) {
    dot = -dot;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (dot > 0.9995) {
    out[0] = lerp(a[0], bx, k);
    out[1] = lerp(a[1], by, k);
    out[2] = lerp(a[2], bz, k);
    out[3] = lerp(a[3], bw, k);
  } else {
    const theta0 = Math.acos(Math.min(1, dot));
    const theta = theta0 * k;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - dot * sinTheta / sinTheta0;
    const s1 = sinTheta / sinTheta0;
    out[0] = s0 * a[0] + s1 * bx;
    out[1] = s0 * a[1] + s1 * by;
    out[2] = s0 * a[2] + s1 * bz;
    out[3] = s0 * a[3] + s1 * bw;
  }
  const m = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
  out[0] /= m;
  out[1] /= m;
  out[2] /= m;
  out[3] /= m;
}
var RemoteRoster = class {
  constructor() {
    this.buffers = /* @__PURE__ */ new Map();
    this.interpDelayMs = 60;
    this.maxExtrapMs = 60;
  }
  setNetworkRate(hz) {
    const interval = 1e3 / Math.max(10, hz);
    this.interpDelayMs = Math.max(35, Math.min(160, Math.round(interval * 2)));
  }
  push(memberIdx, serverTimeMs, pose) {
    let list = this.buffers.get(memberIdx);
    if (!list) {
      list = [];
      this.buffers.set(memberIdx, list);
    }
    const copy = {
      hp: [pose.hp[0], pose.hp[1], pose.hp[2]],
      hq: [pose.hq[0], pose.hq[1], pose.hq[2], pose.hq[3]],
      lp: [pose.lp[0], pose.lp[1], pose.lp[2]],
      lq: [pose.lq[0], pose.lq[1], pose.lq[2], pose.lq[3]],
      rp: [pose.rp[0], pose.rp[1], pose.rp[2]],
      rq: [pose.rq[0], pose.rq[1], pose.rq[2], pose.rq[3]],
      fl: pose.fl
    };
    if (list.length > 0 && serverTimeMs <= list[list.length - 1].t) {
      list[list.length - 1] = { t: serverTimeMs, pose: copy };
    } else {
      list.push({ t: serverTimeMs, pose: copy });
      if (list.length > 24) list.shift();
    }
  }
  sample(memberIdx, nowServerMs, out) {
    const list = this.buffers.get(memberIdx);
    if (!list || list.length === 0) return false;
    const renderTime = nowServerMs - this.interpDelayMs;
    if (renderTime <= list[0].t) {
      this.copyPose(list[0].pose, out);
      return true;
    }
    const last = list[list.length - 1];
    if (renderTime >= last.t) {
      if (list.length >= 2) {
        const prev = list[list.length - 2];
        const span = Math.max(1, last.t - prev.t);
        const extrapMs = Math.min(this.maxExtrapMs, renderTime - last.t);
        const k = 1 + extrapMs / span;
        lerpVec3(prev.pose.hp, last.pose.hp, k, out.hp);
        lerpVec3(prev.pose.lp, last.pose.lp, k, out.lp);
        lerpVec3(prev.pose.rp, last.pose.rp, k, out.rp);
        out.hq = [...last.pose.hq];
        out.lq = [...last.pose.lq];
        out.rq = [...last.pose.rq];
        out.fl = last.pose.fl;
        return true;
      }
      this.copyPose(last.pose, out);
      return true;
    }
    for (let i = list.length - 1; i >= 1; i--) {
      const a = list[i - 1];
      const b = list[i];
      if (a.t <= renderTime && renderTime <= b.t) {
        const k = (renderTime - a.t) / Math.max(1, b.t - a.t);
        lerpVec3(a.pose.hp, b.pose.hp, k, out.hp);
        lerpVec3(a.pose.lp, b.pose.lp, k, out.lp);
        lerpVec3(a.pose.rp, b.pose.rp, k, out.rp);
        slerpQuat(a.pose.hq, b.pose.hq, k, out.hq);
        slerpQuat(a.pose.lq, b.pose.lq, k, out.lq);
        slerpQuat(a.pose.rq, b.pose.rq, k, out.rq);
        out.fl = b.pose.fl;
        return true;
      }
    }
    this.copyPose(last.pose, out);
    return true;
  }
  copyPose(src, dst) {
    dst.hp[0] = src.hp[0];
    dst.hp[1] = src.hp[1];
    dst.hp[2] = src.hp[2];
    dst.lp[0] = src.lp[0];
    dst.lp[1] = src.lp[1];
    dst.lp[2] = src.lp[2];
    dst.rp[0] = src.rp[0];
    dst.rp[1] = src.rp[1];
    dst.rp[2] = src.rp[2];
    dst.hq[0] = src.hq[0];
    dst.hq[1] = src.hq[1];
    dst.hq[2] = src.hq[2];
    dst.hq[3] = src.hq[3];
    dst.lq[0] = src.lq[0];
    dst.lq[1] = src.lq[1];
    dst.lq[2] = src.lq[2];
    dst.lq[3] = src.lq[3];
    dst.rq[0] = src.rq[0];
    dst.rq[1] = src.rq[1];
    dst.rq[2] = src.rq[2];
    dst.rq[3] = src.rq[3];
    dst.fl = src.fl;
  }
  clear() {
    this.buffers.clear();
  }
};

// shared/src/constants.ts
var TABLE_TOP_Y = 0.76;
var LOBBY_PROTO = 1;
var WS_BIN_CHANNEL = {
  PPNET: 1,
  EXT: 2
};

// shared/src/extPacket.ts
var EXT_NIBBLE = 160;
var EXT_TYPE = {
  ROSTER_POSES: 1,
  BALL_STATE: 2
};
var SQRT2_INV = 0.7071067811865475;
function unpackQuat32(packed, out) {
  const idx = packed >>> 30 & 3;
  let sumSq = 0;
  let shift = 20;
  for (let i = 0; i < 4; i++) {
    if (i === idx) continue;
    const q10 = packed >>> shift & 1023;
    shift -= 10;
    const v = q10 / 1023 * (2 * SQRT2_INV) - SQRT2_INV;
    out[i] = v;
    sumSq += v * v;
  }
  out[idx] = Math.sqrt(Math.max(0, 1 - sumSq));
  return out;
}
function readPos(dv, off, yAnchor, out) {
  out[0] = dv.getInt16(off, true) / 2e3;
  out[1] = dv.getInt16(off + 2, true) / 2e3 + yAnchor;
  out[2] = dv.getInt16(off + 4, true) / 2e3;
  return off + 6;
}
function isExtPacket(buf) {
  const view = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return view.byteLength >= 2 && (view[0] & 240) === EXT_NIBBLE;
}
function decodeRosterPoses(buf, yAnchor = TABLE_TOP_Y, out) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u8.byteLength < 7 || u8[0] !== (EXT_NIBBLE | EXT_TYPE.ROSTER_POSES)) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const tableId = dv.getUint8(1);
  const serverTime = dv.getUint32(2, true);
  const count = dv.getUint8(6);
  if (u8.byteLength < 7 + count * 33) return null;
  const target = out ?? {
    kind: EXT_TYPE.ROSTER_POSES,
    tableId,
    serverTime,
    entries: []
  };
  target.tableId = tableId;
  target.serverTime = serverTime;
  let off = 7;
  for (let i = 0; i < count; i++) {
    let item = target.entries[i];
    if (!item) {
      item = {
        memberIdx: 0,
        roleCode: 0,
        pose: {
          hp: [0, 0, 0],
          hq: [0, 0, 0, 1],
          lp: [0, 0, 0],
          lq: [0, 0, 0, 1],
          rp: [0, 0, 0],
          rq: [0, 0, 0, 1],
          fl: 0
        }
      };
      target.entries[i] = item;
    }
    item.memberIdx = dv.getUint8(off++);
    item.roleCode = dv.getUint8(off++);
    off = readPos(dv, off, yAnchor, item.pose.hp);
    unpackQuat32(dv.getUint32(off, true), item.pose.hq);
    off += 4;
    off = readPos(dv, off, yAnchor, item.pose.lp);
    unpackQuat32(dv.getUint32(off, true), item.pose.lq);
    off += 4;
    off = readPos(dv, off, yAnchor, item.pose.rp);
    unpackQuat32(dv.getUint32(off, true), item.pose.rq);
    off += 4;
    item.pose.fl = dv.getUint8(off++);
  }
  target.entries.length = count;
  return target;
}
var BALL_STATE_BYTES = 49;
function decodeBallStateExt(buf, out) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (u8.byteLength < BALL_STATE_BYTES || u8[0] !== (EXT_NIBBLE | EXT_TYPE.BALL_STATE)) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const t = out ?? {
    tableId: 0,
    tick: 0,
    serverTime: 0,
    hitSeq: 0,
    state: 0,
    pos: [0, 0, 0],
    vel: [0, 0, 0],
    spin: [0, 0, 0]
  };
  t.tableId = dv.getUint8(1);
  t.tick = dv.getUint32(2, true);
  t.serverTime = dv.getUint32(6, true);
  t.hitSeq = dv.getUint16(10, true);
  t.state = dv.getUint8(12);
  t.pos[0] = dv.getFloat32(13, true);
  t.pos[1] = dv.getFloat32(17, true);
  t.pos[2] = dv.getFloat32(21, true);
  t.vel[0] = dv.getFloat32(25, true);
  t.vel[1] = dv.getFloat32(29, true);
  t.vel[2] = dv.getFloat32(33, true);
  t.spin[0] = dv.getFloat32(37, true);
  t.spin[1] = dv.getFloat32(41, true);
  t.spin[2] = dv.getFloat32(45, true);
  return t;
}

// client/src/serverLink.ts
import { NetLink, PPNET } from "./net_engine.js";

// client/src/voice.ts
var VoiceMesh = class {
  constructor(sendSignal, getIceServers, isInXR = () => false) {
    this.sendSignal = sendSignal;
    this.getIceServers = getIceServers;
    this.isInXR = isInXR;
    this.peers = /* @__PURE__ */ new Map();
    this.iceQueues = /* @__PURE__ */ new Map();
    this.micStream = null;
    this.micReq = null;
    this.remoteAudio = null;
    this.micOn = true;
    this.voiceState = "off";
  }
  async canAutoAcquireMic() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }
    if (this.isInXR()) return false;
    return true;
  }
  async initMic(opts) {
    if (this.micStream) return this.micStream;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.voiceState = "error";
      return null;
    }
    if (opts?.auto) {
      const allowed = await this.canAutoAcquireMic();
      if (!allowed) {
        if (this.voiceState !== "denied") this.voiceState = "off";
        return null;
      }
    }
    if (this.micReq) return this.micReq;
    this.voiceState = "asking";
    this.micReq = (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false
        });
        this.micStream = stream;
        this.voiceState = "on";
        const tracks = stream.getAudioTracks();
        for (const t of tracks) t.enabled = this.micOn;
        if (tracks[0]) {
          for (const pc of this.peers.values()) {
            try {
              const sender = pc.getSenders?.().find((s) => s.track && s.track.kind === "audio");
              if (sender) await sender.replaceTrack(tracks[0]);
              else pc.addTrack(tracks[0], stream);
            } catch {
            }
          }
        }
        return stream;
      } catch {
        this.voiceState = "denied";
        return null;
      } finally {
        this.micReq = null;
      }
    })();
    return this.micReq;
  }
  toggleMic() {
    this.micOn = !this.micOn;
    if (this.micStream) {
      for (const t of this.micStream.getAudioTracks()) {
        t.enabled = this.micOn;
      }
    }
    return this.micOn;
  }
  async maybeAutoCallPeer(targetSid) {
    if (!targetSid || typeof RTCPeerConnection === "undefined") return;
    if (!this.micStream && !await this.canAutoAcquireMic()) return;
    await this.callPeer(targetSid, { auto: true });
  }
  async activateMicForPeer(targetSid) {
    const stream = await this.initMic({ auto: false });
    if (!stream || !targetSid || typeof RTCPeerConnection === "undefined") return;
    await this.callPeer(targetSid, { auto: true });
  }
  async callPeer(targetSid, opts) {
    if (typeof RTCPeerConnection === "undefined") return;
    try {
      const pc = await this.ensurePeer(targetSid);
      const stream = await this.initMic({ auto: opts?.auto !== false });
      if (stream) {
        for (const track of stream.getAudioTracks()) {
          const already = pc.getSenders?.().some((s) => s.track === track);
          if (!already) pc.addTrack(track, stream);
        }
      }
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.sendSignal(targetSid, { k: "voice-sdp", d: offer });
    } catch {
    }
  }
  async handleSignal(fromSid, pay) {
    if (typeof RTCPeerConnection === "undefined") return;
    try {
      const pc = await this.ensurePeer(fromSid);
      if (pay.k === "voice-sdp" && pay.d) {
        const desc = pay.d;
        await pc.setRemoteDescription(desc);
        const q = this.iceQueues.get(fromSid);
        if (q && q.length > 0) {
          this.iceQueues.delete(fromSid);
          for (const c of q) {
            try {
              await pc.addIceCandidate(c);
            } catch {
            }
          }
        }
        if (desc.type === "offer") {
          const stream = await this.initMic({ auto: true });
          if (stream) {
            for (const track of stream.getAudioTracks()) {
              const already = pc.getSenders?.().some((s) => s.track === track);
              if (!already) pc.addTrack(track, stream);
            }
          }
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          this.sendSignal(fromSid, { k: "voice-sdp", d: ans });
        }
      } else if (pay.k === "voice-ice" && pay.c) {
        const cand = pay.c;
        if (!pc.remoteDescription || !pc.remoteDescription.type) {
          let q = this.iceQueues.get(fromSid);
          if (!q) {
            q = [];
            this.iceQueues.set(fromSid, q);
          }
          if (q.length < 64) q.push(cand);
        } else {
          try {
            await pc.addIceCandidate(cand);
          } catch {
          }
        }
      }
    } catch {
    }
  }
  async ensurePeer(sid) {
    const existing = this.peers.get(sid);
    if (existing) return existing;
    let iceServers = [];
    try {
      const res = await this.getIceServers();
      if (Array.isArray(res)) iceServers = res;
    } catch {
    }
    const again = this.peers.get(sid);
    if (again) return again;
    const pc = new RTCPeerConnection({ iceServers });
    this.peers.set(sid, pc);
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal(sid, { k: "voice-ice", c: ev.candidate });
      }
    };
    pc.ontrack = (ev) => {
      if (typeof document === "undefined") return;
      if (!this.remoteAudio) {
        this.remoteAudio = document.createElement("audio");
        this.remoteAudio.autoplay = true;
      }
      this.remoteAudio.srcObject = ev.streams[0] || new MediaStream([ev.track]);
      this.remoteAudio.play().catch(() => {
      });
    };
    return pc;
  }
  close() {
    for (const pc of this.peers.values()) {
      try {
        pc.close();
      } catch {
      }
    }
    this.peers.clear();
    this.iceQueues.clear();
    if (this.micStream) {
      for (const t of this.micStream.getTracks()) {
        try {
          t.stop();
        } catch {
        }
      }
      this.micStream = null;
    }
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
      this.remoteAudio = null;
    }
    this.voiceState = "off";
  }
};

// client/src/wsTransport.ts
var WsTransport = class {
  constructor(url, clientName, clientBuild, events) {
    this.url = url;
    this.clientName = clientName;
    this.clientBuild = clientBuild;
    this.events = events;
    this.ws = null;
    this.queue = [];
    this.closedByUser = false;
    this.reconnectAttempt = 0;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.lastRxAt = 0;
    this.sid = "";
    this.resumeToken = "";
    this.connected = false;
    this.pingMs = 0;
    this.lastCloseCode = 0;
    this.lastCloseReason = "";
  }
  connect(timeoutMs = 4e3) {
    this.closedByUser = false;
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.close();
          reject(new Error("ws_connect_timeout"));
        }
      }, timeoutMs);
      const ws = new WebSocket(this.url);
      ws.binaryType = "arraybuffer";
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true;
        this.lastRxAt = performance.now();
        this.reconnectAttempt = 0;
        this.sendJson({
          t: "hello",
          proto: LOBBY_PROTO,
          build: this.clientBuild,
          name: this.clientName,
          ...this.resumeToken ? { resume: this.resumeToken } : {}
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
        if (typeof ev.data !== "string") return;
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.t === "welcome") {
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
        if (msg.t === "pong") {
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
          reject(new Error("ws_connect_error"));
        }
      };
      ws.onclose = (ev) => {
        this.lastCloseCode = ev?.code || 0;
        this.lastCloseReason = ev?.reason || "";
        this.connected = false;
        this.stopPing();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error("ws_closed_before_welcome"));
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
  scheduleReconnect() {
    if (this.closedByUser || this.reconnectAttempt >= 6) {
      this.events.onDisconnected?.(this.lastCloseCode, this.lastCloseReason);
      return;
    }
    const delayMs = Math.min(8e3, 500 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt++;
    this.events.onReconnecting?.(this.reconnectAttempt);
    this.reconnectTimer = setTimeout(() => {
      if (this.closedByUser) return;
      this.connect(4500).catch(() => {
        this.scheduleReconnect();
      });
    }, delayMs);
  }
  startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.connected) {
        if (this.lastRxAt > 0 && performance.now() - this.lastRxAt > 12e3) {
          try {
            this.ws?.close(4e3, "pong_timeout");
          } catch {
          }
          return;
        }
        this.sendJson({ t: "ping", t0: performance.now() });
      }
    }, 5e3);
  }
  stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
  flushQueue() {
    if (!this.ws || this.ws.readyState !== 1) return;
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      this.ws.send(item);
    }
  }
  sendJson(obj) {
    const str = JSON.stringify(obj);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(str);
    } else if (!this.closedByUser) {
      this.queue.push(str);
    }
  }
  sendBinary(channel, payload) {
    const u8 = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
    const frame = new Uint8Array(1 + u8.byteLength);
    frame[0] = channel;
    frame.set(u8, 1);
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(frame);
    }
  }
  close() {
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
    } catch {
    }
    this.ws = null;
  }
};

// client/src/serverLink.ts
function resolveServerUrl() {
  try {
    if (typeof location !== "undefined" && location.search) {
      const q = new URLSearchParams(location.search).get("srv");
      if (q) return q.trim();
    }
  } catch {
  }
  try {
    if (typeof localStorage !== "undefined") {
      const ls = localStorage.getItem("pp_game_server");
      if (ls) return ls.trim();
    }
  } catch {
  }
  if (typeof globalThis !== "undefined" && typeof globalThis.PP_GAME_SERVER === "string") {
    return globalThis.PP_GAME_SERVER.trim();
  }
  return "";
}
function isServerModeEnabled() {
  const mode = typeof globalThis !== "undefined" && globalThis.PP_NET_MODE || "auto";
  if (mode === "p2p") return false;
  const url = resolveServerUrl();
  if (mode === "server") return Boolean(url);
  return Boolean(url);
}
function hasTurnServer(list) {
  for (const s of list) {
    const urls = Array.isArray(s?.urls) ? s.urls : typeof s?.urls === "string" ? [s.urls] : [];
    if (urls.some((u) => typeof u === "string" && /^turns?:/i.test(u))) return true;
  }
  return false;
}
var ServerLink = class extends NetLink {
  constructor(game) {
    super(game);
    this._p2p = false;
    this.ws = null;
    this.iceServers = [];
    this.icePromise = null;
    this.rtcWatchdog = null;
    this.voice = null;
    this.roster = new RemoteRoster();
    this.rivalSid = "";
    this._srvSide = "";
    this.mdVariant = "match";
  }
  available() {
    if (this._p2p) return super.available();
    return typeof WebSocket !== "undefined" || super.available();
  }
  isServerTransport() {
    return !this._p2p;
  }
  getClientName() {
    try {
      return String(this.game?.netNombre?.() || "Player").slice(0, 12);
    } catch {
      return "Player";
    }
  }
  connectWs() {
    const url = resolveServerUrl();
    if (!url) return Promise.reject(new Error("no_server_url"));
    const build = PPNET?.VP?.BUILD || "";
    this.ws = new WsTransport(url, this.getClientName(), build, {
      onWelcome: (w) => {
        if (!this._p2p && this.online) {
          const nowW = performance.now();
          this._lastRelAt = nowW;
          if (this._tunnel) this._lastFastAt = nowW;
          this.setStatus("online", "Conectado al servidor");
        }
        const srvIce = Array.isArray(w.ice) ? w.ice : [];
        if (hasTurnServer(srvIce)) {
          this.iceServers = srvIce;
          this.icePromise = Promise.resolve(srvIce);
          NetLink._iceRem = { iceServers: srvIce, iceCandidatePoolSize: 4 };
          NetLink._iceRemT0 = Date.now();
        } else {
          this.iceServers = srvIce;
          this.icePromise = NetLink.ICE_ASYNC().then((cfg) => {
            const cf = cfg && Array.isArray(cfg.iceServers) ? cfg.iceServers : [];
            const merged = cf.length ? [...cf, ...srvIce] : srvIce;
            this.iceServers = merged;
            return merged;
          }).catch(() => srvIce);
        }
      },
      onControl: (msg) => this.handleServerControl(msg),
      onPpnetBinary: (ab) => this._onFast(ab),
      onExtBinary: (u8) => this.handleExtBinary(u8),
      onReconnecting: () => {
        this.setStatus("joining", "Reconectando con el servidor...");
      },
      onDisconnected: (code, reason) => {
        if (!this._p2p && this.online) {
          const tag = code ? ` [WS ${code}${reason ? ":" + reason : ""}]` : "";
          this.onPeerGone("Conexi\xF3n perdida con el servidor" + tag);
        }
      },
      onPong: () => {
        if (!this._p2p && this.online) {
          const now = performance.now();
          this._lastRelAt = now;
          if (this._tunnel) this._lastFastAt = now;
        }
      }
    });
    return this.ws.connect(7e3).then(() => {
      this.voice = new VoiceMesh(
        (toSid, pay) => this.ws?.sendJson({ t: "sig", to: toSid, pay }),
        () => this.icePromise ? this.icePromise : this.iceServers,
        () => !!this.game?.renderer?.xr?.isPresenting
      );
    });
  }
  handleExtBinary(u8) {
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
  handleServerControl(msg) {
    switch (msg.t) {
      case "room.created": {
        this.code = msg.code;
        this.role = "host";
        this.setStatus("waiting", `Sala ${msg.code}`);
        break;
      }
      case "room.state": {
        if (!this._p2p && this.online) {
          const nowS = performance.now();
          this._lastRelAt = nowS;
          if (this._tunnel) this._lastFastAt = nowS;
        }
        if (this.ws) {
          const other = msg.members.find((m) => m.sid !== this.ws.sid && m.role === "active_player");
          if (other) {
            this.rivalSid = other.sid;
            this._guestNames?.set?.(other.sid, other.name);
            if (other.name) {
              try {
                this.game?.onPeerName?.(other.name);
              } catch {
              }
            }
            if (other.avatar3d) {
              try {
                this.game?.onPeerAvatar3D?.(other.avatar3d);
              } catch {
              }
            }
          }
        }
        break;
      }
      case "room.ready": {
        this._srvSide = msg.side;
        this.role = "guest";
        this.owner = "host";
        this.online = true;
        this._lastRelAt = performance.now();
        this.mdVariant = msg.md === "duelos" ? "duelos" : "match";
        this.setStatus("online", "Conectado al servidor");
        this.conn = {
          open: true,
          peer: this.rivalSid || "server",
          send: (m) => this.send(m),
          close: () => {
          }
        };
        if (this.game?.rules) {
          this.game.rules._srvAuth = this.mdVariant === "match";
        }
        try {
          this.startV2();
        } catch (e) {
          console.warn("[SRV] startV2:", e);
        }
        try {
          this.game?.startOnlineSession?.();
        } catch (e) {
          console.warn("[SRV] startOnlineSession:", e);
        }
        try {
          this.game?.audio?.kick?.();
        } catch (e) {
          console.warn("[SRV] audio.kick:", e);
        }
        if (this.rivalSid && msg.side === "B" && !this.game?.renderer?.xr?.isPresenting) {
          this.voice?.maybeAutoCallPeer(this.rivalSid).catch(() => {
          });
        }
        break;
      }
      case "room.error": {
        this.setStatus("error", msg.message || msg.code);
        break;
      }
      case "sig": {
        if (msg.from === "server") {
          this.onData(msg.pay);
        } else if (msg.pay && typeof msg.pay === "object") {
          this.voice?.handleSignal(msg.from, msg.pay).catch(() => {
          });
        }
        break;
      }
      case "rel": {
        this._onRel(msg.m);
        break;
      }
      case "legacy": {
        this.onData(msg.d);
        break;
      }
    }
  }
  hostRoom() {
    if (this._p2p || this.modoSala === "doblesIA" || this.modoSala === "dobles4") {
      this._p2p = true;
      super.hostRoom();
      return;
    }
    if (this.status === "creating" || this.status === "waiting") return;
    this.cleanupServer();
    this.setStatus("creating", "Conectando al servidor...");
    this.connectWs().then(() => {
      const md = this.game?._mjMode === "duelos" ? "duelos" : "match";
      this.mdVariant = md;
      this.ws?.sendJson({
        t: "room.create",
        mode: "1v1",
        md,
        vis: this.visSala === "pub" ? "pub" : "pri",
        sk: typeof this.game?.bolaSkin === "string" && this.game.bolaSkin || "blanca",
        sp: typeof this.game?.palaSkinPropia === "function" ? this.game.palaSkinPropia() : "clasica",
        mk: typeof this.game?.mesaSkin === "string" && this.game.mesaSkin || "azul",
        hp: typeof this.game?.hallProfile === "function" ? this.game.hallProfile() : void 0,
        av3: typeof this.game?.miAvatar3DId === "function" ? this.game.miAvatar3DId() : "basico"
      });
    }).catch(() => {
      const mode = typeof globalThis !== "undefined" && globalThis.PP_NET_MODE || "auto";
      if (mode === "auto" && super.available()) {
        this._p2p = true;
        this.ws?.close();
        this.ws = null;
        super.hostRoom();
      } else {
        this.setStatus("error", "No se pudo conectar al servidor");
      }
    });
  }
  joinRoom(code, opts) {
    if (this._p2p || opts?.salaSolo) {
      this._p2p = true;
      super.joinRoom(code, opts);
      return;
    }
    if (this.status === "joining" || this.status === "online") return;
    this.cleanupServer();
    const cleanCode = String(code || "").trim().toUpperCase();
    this.code = cleanCode;
    this.setStatus("joining", "Buscando sala...");
    this.connectWs().then(() => {
      const ws = this.ws;
      const onLookup = (msg) => {
        if (msg.t !== "room.lookup.res" || msg.code !== cleanCode) return;
        if (!msg.found) {
          const mode = typeof globalThis !== "undefined" && globalThis.PP_NET_MODE || "auto";
          if (mode === "auto" && super.available()) {
            this._p2p = true;
            ws.close();
            this.ws = null;
            super.joinRoom(cleanCode, opts);
          } else {
            this.setStatus("error", "Sala no encontrada");
          }
          return;
        }
        ws.sendJson({
          t: "room.join",
          code: cleanCode,
          sp: typeof this.game?.palaSkinPropia === "function" ? this.game.palaSkinPropia() : "clasica",
          hp: typeof this.game?.hallProfile === "function" ? this.game.hallProfile() : void 0,
          av3: typeof this.game?.miAvatar3DId === "function" ? this.game.miAvatar3DId() : "basico"
        });
      };
      const prevControl = this.ws.events.onControl;
      this.ws.events.onControl = (msg) => {
        if (msg.t === "room.lookup.res") {
          onLookup(msg);
        } else {
          prevControl?.(msg);
        }
      };
      ws.sendJson({ t: "room.lookup", code: cleanCode });
    }).catch(() => {
      const mode = typeof globalThis !== "undefined" && globalThis.PP_NET_MODE || "auto";
      if (mode === "auto" && super.available()) {
        this._p2p = true;
        this.ws?.close();
        this.ws = null;
        super.joinRoom(cleanCode, opts);
      } else {
        this.setStatus("error", "No se pudo conectar al servidor");
      }
    });
  }
  activateWsTunnel() {
    if (this.rtcWatchdog) {
      clearTimeout(this.rtcWatchdog);
      this.rtcWatchdog = null;
    }
    if (this._pc) {
      try {
        this._pc.close();
      } catch {
      }
      this._pc = null;
    }
    if (this._fast) {
      try {
        this._fast.close();
      } catch {
      }
      this._fast = null;
    }
    if (this._rel) {
      try {
        this._rel.close();
      } catch {
      }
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
  _fastSend(buf, now) {
    if (!this._p2p && this._tunnel) {
      this.ws?.sendBinary(WS_BIN_CHANNEL.PPNET, buf);
      return;
    }
    super._fastSend(buf, now);
  }
  sendRel(m) {
    if (!this._p2p && (this._tunnel || !this._rel || !this._relOpen)) {
      this.ws?.sendJson({ t: "rel", m });
      return;
    }
    super.sendRel(m);
  }
  startV2() {
    if (this._p2p) {
      super.startV2();
      return;
    }
    let forceWs = false;
    let forceRtc = false;
    try {
      if (typeof location !== "undefined" && location.search) {
        const sp = new URLSearchParams(location.search);
        forceWs = sp.get("srvws") === "1";
        forceRtc = sp.get("srvrtc") === "1";
      }
    } catch {
    }
    const inXR = !!this.game?.renderer?.xr?.isPresenting;
    if (forceWs || typeof RTCPeerConnection === "undefined" || inXR && !forceRtc) {
      const origOffer = this._v2Offer;
      this._v2Offer = () => {
      };
      const g2 = globalThis;
      const hadRtc = "RTCPeerConnection" in g2;
      if (!hadRtc) g2.RTCPeerConnection = function() {
      };
      super.startV2();
      this._v2Offer = origOffer;
      if (!hadRtc) delete g2.RTCPeerConnection;
      this.activateWsTunnel();
      return;
    }
    super.startV2();
    if (this.rtcWatchdog) clearTimeout(this.rtcWatchdog);
    this.rtcWatchdog = setTimeout(() => {
      if (this.v2 === "pending" && !this._fastOpen) {
        this.activateWsTunnel();
      }
    }, 2500);
  }
  send(msg) {
    if (this._p2p) {
      super.send(msg);
      return;
    }
    if (!this.ws || !msg || typeof msg !== "object") return;
    if (msg.k === "sdp" || msg.k === "ice") {
      this.ws.sendJson({ t: "sig", to: "server", pay: msg });
    } else if (msg.k === "f2" && msg.b) {
      this.ws.sendBinary(WS_BIN_CHANNEL.PPNET, msg.b);
    } else {
      this.ws.sendJson({ t: "legacy", d: msg });
    }
  }
  _onRel(m) {
    if (this._p2p) {
      super._onRel(m);
      return;
    }
    if (!this.online || !m || typeof m !== "object") return;
    if (m.k === "resync" && m.rej && this._stats) {
      this._stats.hitsRejected = (this._stats.hitsRejected || 0) + 1;
      this._stats.lastRejectReason = String(m.rej);
    }
    if (m.k === "claim" && this.game?.rules?._srvAuth) {
      if (typeof m.r === "number" && (m.w === "player" || m.w === "ai" || m.w === "let")) {
        const wMapped = m.w === "let" ? "let" : m.w === "player" ? "ai" : "player";
        if (m.w === "let") {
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
  onLocalPointIntent(it) {
    if (this._p2p) return super.onLocalPointIntent(it);
    if (this.game?.rules?._srvAuth) return true;
    return super.onLocalPointIntent(it);
  }
  onLocalRetryIntent(it) {
    if (this._p2p) return super.onLocalRetryIntent(it);
    if (this.game?.rules?._srvAuth) return { apply: true, send: null };
    return super.onLocalRetryIntent(it);
  }
  _sendResync(esDisputa) {
    if (this._p2p) {
      super._sendResync(esDisputa);
    }
  }
  pingMs() {
    if (this._p2p) return super.pingMs();
    return this.ws ? this.ws.pingMs : super.pingMs();
  }
  async initVoice() {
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
  toggleMic() {
    if (this._p2p) return super.toggleMic();
    if (!this.voice) return this.micOn;
    this.micOn = this.voice.toggleMic();
    return this.micOn;
  }
  _v2Fail(msg) {
    if (!this._p2p && this.online && this.ws?.connected && !this._tunnel) {
      this.activateWsTunnel();
      return;
    }
    super._v2Fail(msg);
  }
  cleanupServer() {
    if (this.rtcWatchdog) {
      clearTimeout(this.rtcWatchdog);
      this.rtcWatchdog = null;
    }
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.sendJson({ t: "room.leave" });
      } catch {
      }
      try {
        ws.close();
      } catch {
      }
    }
    this.voice?.close();
    this.voice = null;
    this.icePromise = null;
    this.conn = null;
    this._srvSide = "";
    this.roster.clear();
    if (this.game?.rules) {
      this.game.rules._srvAuth = false;
      this.game.rules._srvForce = false;
    }
  }
  teardown() {
    if (!this._p2p) this.cleanupServer();
    super.teardown();
  }
  cancel() {
    if (!this._p2p) this.cleanupServer();
    super.cancel();
    this._p2p = false;
  }
  hangup() {
    if (!this._p2p) this.cleanupServer();
    super.hangup();
    this._p2p = false;
  }
};

// client/src/index.ts
var _T = null;
var _DIMS = null;
function initServerNet({ T, DIMS } = {}) {
  if (T) _T = T;
  if (DIMS) _DIMS = DIMS;
}
var PP_SRV = {
  ServerLink,
  RemoteRoster,
  VoiceMesh,
  init: initServerNet,
  enabled: isServerModeEnabled,
  version: "2.0.0",
  getConfig: () => ({ T: _T, DIMS: _DIMS })
};
var g = typeof window !== "undefined" ? window : globalThis;
g.PP_SRV = PP_SRV;
export {
  PP_SRV,
  RemoteRoster,
  ServerLink,
  VoiceMesh,
  isServerModeEnabled as enabled,
  initServerNet
};
