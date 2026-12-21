import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import WebSocket from 'ws';
import polyfill from 'node-datachannel/polyfill';
import { loadLegacy } from '../../../shared/src/legacy.js';
import { startServer } from '../../src/index.js';

function createGameStub(legacy: Awaited<ReturnType<typeof loadLegacy>>) {
  const rules = new legacy.Rules();
  rules.startMatch('match');
  const mstarts: any[] = [];
  const pauses: boolean[] = [];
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
      pos: new legacy.THREE.Vector3(0, 0.96, -0.55),
      vel: new legacy.THREE.Vector3(0, 0, 0),
      spin: new legacy.THREE.Vector3(0, 0, 0),
      frozen: false,
    },
    ballMesh: { visible: true },
    audio: audioProxy,
    renderer: { xr: { isPresenting: false } },
    controllerPaddles: { left: { active: false }, right: { active: false } },
    camera: { position: new legacy.THREE.Vector3(0, 1.55, -0.2), quaternion: new legacy.THREE.Quaternion() },
    paddleHand: 1,
    grips: [
      { position: new legacy.THREE.Vector3(-0.2, 1.0, -0.5), quaternion: new legacy.THREE.Quaternion() },
      { position: new legacy.THREE.Vector3(0.2, 1.0, -0.5), quaternion: new legacy.THREE.Quaternion() },
    ],
    paddleMounts: [null, null],
    events: [],
    _mjMode: 'normal',
    onNetMatchStart(ms: any) {
      mstarts.push(ms);
      rules.startMatch(ms.md || 'match');
    },
    onNetPause(p: boolean) {
      pauses.push(p);
    },
    processIntents() {},
    miAvatar3DId: () => 'basico',
    bolaSkin: 'blanca',
    palaSkinPropia: () => 'clasica',
    netNombre: () => 'JugadorTest',
  };
  const game: any = new Proxy(baseGame, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      return noopFn;
    },
  });
  return { game, rules, mstarts, pauses };
}

async function loadServerLinkModule(legacy: Awaited<ReturnType<typeof loadLegacy>>) {
  const g = globalThis as any;
  g.window = g;
  g.window.setTimeout = setTimeout.bind(globalThis);
  g.window.clearTimeout = clearTimeout.bind(globalThis);
  g.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
  g.WebSocket = WebSocket;
  g.PP_NET_MODE = 'auto';

  const root = path.resolve(process.cwd(), '..');
  const mod = await import(pathToFileURL(path.join(root, 'src', 'game', 'modules', 'net_server.js')).href);
  mod.PP_SRV.init({ T: (k: string) => k, DIMS: legacy.DIMS });
  return mod.PP_SRV as {
    ServerLink: new (game: any) => any;
    enabled: () => boolean;
  };
}

async function runServerLinkE2E(mode: 'ws' | 'rtc') {
  const legacy = await loadLegacy();
  const PP_SRV = await loadServerLinkModule(legacy);
  const g = globalThis as any;
  if (mode === 'rtc') {
    g.RTCPeerConnection = polyfill.RTCPeerConnection;
    g.RTCSessionDescription = polyfill.RTCSessionDescription;
    g.RTCIceCandidate = polyfill.RTCIceCandidate;
  } else {
    delete g.RTCPeerConnection;
  }

  const srv = await startServer({
    host: '127.0.0.1',
    port: 0,
    stunUrls: [],
    turnUrls: [],
    rtcPortMin: 41400,
    rtcPortMax: 41500,
    tickRate: 120,
  });
  g.PP_GAME_SERVER = `ws://127.0.0.1:${srv.port}/ws`;
  assert.equal(PP_SRV.enabled(), true);

  const fakeA = createGameStub(legacy);
  const fakeB = createGameStub(legacy);
  const netA = new PP_SRV.ServerLink(fakeA.game);
  const netB = new PP_SRV.ServerLink(fakeB.game);

  netA.hostRoom();
  const t0 = Date.now();
  while (Date.now() - t0 < 4000 && !netA.code) {
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.ok(netA.code && netA.code.length === 5, 'A debe recibir código de sala');

  netB.joinRoom(netA.code);
  const t1 = Date.now();
  while (Date.now() - t1 < 8000 && (netA.v2 !== 'ok' || netB.v2 !== 'ok' || fakeA.mstarts.length === 0 || fakeB.mstarts.length === 0)) {
    await new Promise((r) => setTimeout(r, 25));
  }

  try {
    assert.equal(netA.v2, 'ok', `ServerLink A v2=ok (${mode})`);
    assert.equal(netB.v2, 'ok', `ServerLink B v2=ok (${mode})`);
    assert.equal(netA.role, 'guest', 'ServerLink A actúa como guest');
    assert.equal(netB.role, 'guest', 'ServerLink B actúa como guest');
    assert.equal(netA.conn?.open, true, 'ServerLink A expone shim net.conn.open para c12._dueloArrancar');
    assert.equal(fakeA.rules._srvAuth, true, 'modo match activa _srvAuth en cliente');
    if (mode === 'ws') {
      netA.frame(1 / 60);
      assert.equal(netA._tunnel, true, 'en modo túnel WSS _tunnel permanece activo tras frame()');
    }

    // A saca legal y puntúa
    fakeA.game.ball.pos.set(0, 0.96, -0.55);
    fakeA.game.ball.vel.set(0, -1.2, -4.6);
    fakeA.game.ball.spin.set(0, 0, 0);
    netA.netLocalToss();
    netA.netLocalHit(true);

    for (let i = 0; i < 130; i++) {
      netA.frame(1 / 60);
      netB.frame(1 / 60);
      if (fakeA.rules.scorePlayer === 1 && fakeB.rules.scoreAi === 1 && fakeA.rules.state === 'serve') {
        break;
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.equal(fakeA.rules.scorePlayer, 1, 'A suma 1 punto vía ServerLink');
    assert.equal(fakeB.rules.scoreAi, 1, 'B ve 1 punto vía ServerLink');

    // Revancha: B pide revancha -> ambos reciben nuevo mstart
    const prevMstarts = fakeA.mstarts.length;
    netB.sendRematch();
    const t2 = Date.now();
    while (Date.now() - t2 < 3000 && fakeA.mstarts.length === prevMstarts) {
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.ok(fakeA.mstarts.length > prevMstarts, 'revancha dispara nuevo mstart');
  } finally {
    netA.hangup();
    netB.hangup();
    await srv.close();
    delete g.PP_GAME_SERVER;
  }
}

test('contrato parte 3 (ws): ServerLink real E2E (crear/unir, punto autoritativo y revancha)', async () => {
  await runServerLinkE2E('ws');
});

test('contrato parte 3 (rtc): ServerLink real E2E con WebRTC DataChannels', async () => {
  await runServerLinkE2E('rtc');
});

test('contrato parte 3: PP_NET_MODE=auto con servidor apagado cae a _p2p=true', async () => {
  const legacy = await loadLegacy();
  const PP_SRV = await loadServerLinkModule(legacy);
  const g = globalThis as any;
  g.PP_NET_MODE = 'auto';
  g.PP_GAME_SERVER = 'ws://127.0.0.1:1/ws';
  g.Peer = function FakePeer() {
    return { on() {}, destroy() {}, reconnect() {} };
  };

  const fake = createGameStub(legacy);
  const net = new PP_SRV.ServerLink(fake.game);
  net.hostRoom();

  const t0 = Date.now();
  while (Date.now() - t0 < 5000 && !net._p2p) {
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(net._p2p, true, 'debe hacer fallback limpio a P2P si el servidor no responde');
  net.cancel();
  delete g.PP_GAME_SERVER;
  delete g.Peer;
});
