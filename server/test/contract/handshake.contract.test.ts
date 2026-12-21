import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import polyfill from 'node-datachannel/polyfill';
import { WS_BIN_CHANNEL } from '../../../shared/src/constants.js';
import { loadLegacy } from '../../../shared/src/legacy.js';
import { startServer } from '../../src/index.js';

function ensureBrowserStubs(withRtc: boolean) {
  const g = globalThis as any;
  if (!g.window) g.window = g;
  if (!g.window.setTimeout) g.window.setTimeout = setTimeout.bind(globalThis);
  if (!g.window.clearTimeout) g.window.clearTimeout = clearTimeout.bind(globalThis);
  if (!g.document) {
    g.document = {
      hidden: false,
      addEventListener() {},
      removeEventListener() {},
    };
  }
  if (withRtc) {
    g.RTCPeerConnection = polyfill.RTCPeerConnection;
    g.RTCSessionDescription = polyfill.RTCSessionDescription;
    g.RTCIceCandidate = polyfill.RTCIceCandidate;
  } else {
    g.RTCPeerConnection = function () {};
  }
}

function createFakeGame(legacy: Awaited<ReturnType<typeof loadLegacy>>) {
  const rules = new legacy.Rules();
  rules.startMatch('match');
  const mstarts: any[] = [];
  const noopFn = () => {};
  const audioProxy = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      return noopFn;
    },
  });
  const baseGame: Record<string | symbol, any> = {
    rules,
    ball: {
      pos: new legacy.THREE.Vector3(0, 0.78, -1.15),
      vel: new legacy.THREE.Vector3(0, 0, 0),
      spin: new legacy.THREE.Vector3(0, 0, 0),
      frozen: false,
    },
    ballMesh: { visible: true },
    audio: audioProxy,
    renderer: { xr: { isPresenting: false } },
    controllerPaddles: { left: { active: false }, right: { active: false } },
    paddleHand: 'right',
    grips: { left: null, right: null },
    paddleMounts: {},
    events: [],
    _mjMode: 'normal',
    onNetMatchStart(ms: any) {
      mstarts.push(ms);
    },
    processIntents() {},
    miAvatar3DId: () => 'basico',
  };
  const game: any = new Proxy(baseGame, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      return noopFn;
    },
  });
  return { game, rules, mstarts };
}

async function runHandshakeVariant(mode: 'ws' | 'rtc') {
  ensureBrowserStubs(mode === 'rtc');
  const legacy = await loadLegacy();
  const srv = await startServer({
    host: '127.0.0.1',
    port: 0,
    stunUrls: [],
    turnUrls: [],
    rtcPortMin: 41000,
    rtcPortMax: 41100,
  });

  const wsA = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
  const wsB = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);

  await Promise.all([
    new Promise<void>((res, rej) => { wsA.once('open', res); wsA.once('error', rej); }),
    new Promise<void>((res, rej) => { wsB.once('open', res); wsB.once('error', rej); }),
  ]);

  const fakeA = createFakeGame(legacy);
  const fakeB = createFakeGame(legacy);
  const netA = new legacy.NetLink(fakeA.game);
  const netB = new legacy.NetLink(fakeB.game);

  const wireGuestClient = (net: any, ws: WebSocket) => {
    net.role = 'guest';
    net.online = true;
    net.status = 'online';
    net.send = (msg: any) => {
      if (msg.k === 'sdp' || msg.k === 'ice') {
        ws.send(JSON.stringify({ t: 'sig', to: 'server', pay: msg }));
      } else {
        ws.send(JSON.stringify({ t: 'legacy', d: msg }));
      }
    };
    if (mode === 'ws') {
      // Simula túnel WSS directo sobre la cola v2 de NetLink
      const origStartV2 = net.startV2.bind(net);
      net.startV2 = () => {
        net._v2Offer = () => {};
        origStartV2();
        net._tunnel = true;
        net._fastOpen = true;
        net._relOpen = true;
        net._fast = {
          readyState: 'open',
          bufferedAmount: 0,
          send(data: ArrayBuffer | Uint8Array) {
            const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
            const out = new Uint8Array(1 + u8.byteLength);
            out[0] = WS_BIN_CHANNEL.PPNET;
            out.set(u8, 1);
            ws.send(out);
          },
        };
        net._rel = {
          readyState: 'open',
          send(txt: string) {
            ws.send(JSON.stringify({ t: 'rel', m: JSON.parse(txt) }));
          },
        };
        net._v2ChannelsUp();
      };
    }

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        const u8 = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer);
        if (u8[0] === WS_BIN_CHANNEL.PPNET) {
          const payload = u8.subarray(1);
          net._onFast(payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength));
        }
        return;
      }
      const msg = JSON.parse(data.toString('utf8'));
      if (msg.t === 'sig' && msg.from === 'server') {
        net.onData(msg.pay);
      } else if (msg.t === 'rel') {
        net._onRel(msg.m);
      } else if (msg.t === 'room.ready') {
        net.startV2();
      }
    });
  };

  wireGuestClient(netA, wsA);
  wireGuestClient(netB, wsB);

  const createdPromise = new Promise<string>((resolve) => {
    wsA.on('message', (data, isBinary) => {
      if (isBinary) return;
      const m = JSON.parse(data.toString('utf8'));
      if (m.t === 'room.created') resolve(m.code);
    });
  });

  wsA.send(JSON.stringify({ t: 'hello', proto: 1, name: 'JugadorA' }));
  wsB.send(JSON.stringify({ t: 'hello', proto: 1, name: 'JugadorB' }));
  wsA.send(JSON.stringify({ t: 'room.create', mode: '1v1', md: 'match', vis: 'pri' }));
  const code = await createdPromise;
  wsB.send(JSON.stringify({ t: 'room.join', code }));

  // Esperamos hasta que ambos alcancen v2==='ok' y reciban mstart
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (netA.v2 === 'ok' && netB.v2 === 'ok' && fakeA.mstarts.length > 0 && fakeB.mstarts.length > 0) {
      break;
    }
    await new Promise((r) => setTimeout(r, 30));
  }

  try {
    assert.equal(netA.v2, 'ok', `netA debe alcanzar v2=ok (${mode})`);
    assert.equal(netB.v2, 'ok', `netB debe alcanzar v2=ok (${mode})`);
    assert.equal(netA._clock.ready, true, 'reloj de A anclado');
    assert.equal(netB._clock.ready, true, 'reloj de B anclado');
    assert.equal(fakeA.mstarts.length, 1, 'A recibió mstart');
    assert.equal(fakeB.mstarts.length, 1, 'B recibió mstart');
    assert.equal(fakeA.mstarts[0].fs, 'ai', 'A (guest) es primer sacador en su perspectiva');
    assert.equal(fakeB.mstarts[0].fs, 'host', 'B (guest) ve al rival como primer sacador en su perspectiva');
  } finally {
    netA.teardown?.();
    netB.teardown?.();
    wsA.close();
    wsB.close();
    await srv.close();
  }
}

test('contrato parte 1 (ws): dos NetLink reales completan handshake v2, reloj y mstart', async () => {
  await runHandshakeVariant('ws');
});

test('contrato parte 1 (rtc): dos NetLink reales con WebRTC DataChannels completan handshake v2 y mstart', async () => {
  await runHandshakeVariant('rtc');
});
