import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import polyfill from 'node-datachannel/polyfill';
import { loadLegacy } from '../../../shared/src/legacy.js';
import { startServer } from '../../src/index.js';

function setupRtcGlobals() {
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
  g.RTCPeerConnection = polyfill.RTCPeerConnection;
  g.RTCSessionDescription = polyfill.RTCSessionDescription;
  g.RTCIceCandidate = polyfill.RTCIceCandidate;
}

function createSimGame(legacy: Awaited<ReturnType<typeof loadLegacy>>) {
  const rules = new legacy.Rules();
  rules.startMatch('match');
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
      pos: new legacy.THREE.Vector3(0, 0.92, -0.55),
      vel: new legacy.THREE.Vector3(0, 0, 0),
      spin: new legacy.THREE.Vector3(0, 0, 0),
      frozen: false,
    },
    ballMesh: { visible: true },
    audio: audioProxy,
    renderer: { xr: { isPresenting: false } },
    controllerPaddles: { left: { active: false }, right: { active: false } },
    camera: {
      position: new legacy.THREE.Vector3(0, 1.55, -0.2),
      quaternion: new legacy.THREE.Quaternion(),
    },
    paddleHand: 1,
    grips: [
      { position: new legacy.THREE.Vector3(-0.2, 1.0, -0.5), quaternion: new legacy.THREE.Quaternion() },
      { position: new legacy.THREE.Vector3(0.2, 1.0, -0.5), quaternion: new legacy.THREE.Quaternion() },
    ],
    paddleMounts: [null, null],
    events: [],
    _mjMode: 'normal',
    onNetMatchStart() {
      rules.startMatch('match');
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
  return { game, rules };
}

test('contrato parte 2: saque legal puntúa en servidor, perspectiva de bola y rechazo de golpe ilegal', async () => {
  setupRtcGlobals();
  const legacy = await loadLegacy();
  const srv = await startServer({
    host: '127.0.0.1',
    port: 0,
    stunUrls: [],
    turnUrls: [],
    rtcPortMin: 41200,
    rtcPortMax: 41300,
    tickRate: 120,
  });

  const wsA = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
  const wsB = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
  await Promise.all([
    new Promise<void>((res, rej) => { wsA.once('open', res); wsA.once('error', rej); }),
    new Promise<void>((res, rej) => { wsB.once('open', res); wsB.once('error', rej); }),
  ]);

  const fakeA = createSimGame(legacy);
  const fakeB = createSimGame(legacy);
  const netA = new legacy.NetLink(fakeA.game);
  const netB = new legacy.NetLink(fakeB.game);

  const wire = (net: any, ws: WebSocket) => {
    net.role = 'guest';
    net.online = true;
    net.status = 'online';
    net.send = (msg: any) => {
      if (msg.k === 'sdp' || msg.k === 'ice') ws.send(JSON.stringify({ t: 'sig', to: 'server', pay: msg }));
    };
    ws.on('message', (data, isBinary) => {
      if (isBinary) return;
      const msg = JSON.parse(data.toString('utf8'));
      if (msg.t === 'sig' && msg.from === 'server') net.onData(msg.pay);
      else if (msg.t === 'rel') net._onRel(msg.m);
      else if (msg.t === 'room.ready') net.startV2();
    });
  };
  wire(netA, wsA);
  wire(netB, wsB);

  const codeP = new Promise<string>((resolve) => {
    wsA.on('message', (d, bin) => {
      if (bin) return;
      const m = JSON.parse(d.toString('utf8'));
      if (m.t === 'room.created') resolve(m.code);
    });
  });

  wsA.send(JSON.stringify({ t: 'hello', proto: 1, name: 'A' }));
  wsB.send(JSON.stringify({ t: 'hello', proto: 1, name: 'B' }));
  wsA.send(JSON.stringify({ t: 'room.create', mode: '1v1', md: 'match', vis: 'pri' }));
  const code = await codeP;
  wsB.send(JSON.stringify({ t: 'room.join', code }));

  const t0 = Date.now();
  while (Date.now() - t0 < 8000 && (netA.v2 !== 'ok' || netB.v2 !== 'ok')) {
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.equal(netA.v2, 'ok');
  assert.equal(netB.v2, 'ok');

  // Simulamos saque legal de A: A golpea en su lado (z=-0.55) hacia el campo de A y luego B
  fakeA.game.ball.pos.set(0, 0.96, -0.55);
  fakeA.game.ball.vel.set(0, -1.2, -4.6);
  fakeA.game.ball.spin.set(0, 0, 0);
  netA.netLocalToss();
  netA.netLocalHit(true);

  // Bombea red durante 2.6 s para que la bola bote en A, bote en B, caiga y Rules pase a 'point' -> 'serve'
  let sawBReceive = false;
  let sawPointState = false;
  let bPosAtCrossZ = 0;

  for (let i = 0; i < 130; i++) {
    netA.frame(1 / 60);
    netB.frame(1 / 60);
    netA.drainNetwork(fakeA.game);
    netB.drainNetwork(fakeB.game);
    if (fakeB.game.ball.vel.z > 0.5 && !sawBReceive) {
      sawBReceive = true;
      bPosAtCrossZ = fakeB.game.ball.pos.z;
    }
    if (fakeA.rules.state === 'point' || fakeB.rules.state === 'point') {
      sawPointState = true;
    }
    if (fakeA.rules.scorePlayer === 1 && fakeB.rules.scoreAi === 1 && fakeA.rules.state === 'serve') {
      break;
    }
    await new Promise((r) => setTimeout(r, 20));
  }

  try {
    assert.equal(sawBReceive, true, 'B debe recibir el saque viniendo hacia su lado (+z)');
    assert.ok(bPosAtCrossZ < -1.6, `en B el saque de A nace en la mitad opuesta (z=${bPosAtCrossZ.toFixed(2)} < -1.6)`);
    assert.equal(sawPointState, true, 'ambos clientes pasan por estado point');
    assert.equal(fakeA.rules.scorePlayer, 1, 'A suma 1 punto');
    assert.equal(fakeB.rules.scoreAi, 1, 'B ve 1 punto para el rival');
    assert.equal(fakeA.rules.state, 'serve', 'vuelve a serve tras pausa de punto');

    // Ahora enviamos un golpe ilegal (velocidad 40 m/s > MAX_BALL_SPEED 30 m/s) desde B
    const rejBefore = srv.metrics.hitsRejected;
    const resyncBefore = srv.metrics.resyncsSent;
    fakeB.game.ball.pos.set(0, 0.95, -0.5);
    fakeB.game.ball.vel.set(0, 0, -40);
    netB.netLocalHit(true);

    const t1 = Date.now();
    while (Date.now() - t1 < 1500 && srv.metrics.hitsRejected === rejBefore) {
      netB.frame(1 / 60);
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.ok(srv.metrics.hitsRejected > rejBefore, 'el servidor debe rechazar golpe > MAX_BALL_SPEED');
    assert.ok(srv.metrics.resyncsSent > resyncBefore, 'el rechazo debe emitir resync al infractor');
  } finally {
    netA.teardown?.();
    netB.teardown?.();
    wsA.close();
    wsB.close();
    await srv.close();
  }
});
