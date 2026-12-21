import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startServer } from '../../src/index.js';

test('reconexión: desconectar y reanudar con resumeToken mantiene la sala', async () => {
  const srv = await startServer({
    host: '127.0.0.1',
    port: 0,
    stunUrls: [],
    turnUrls: [],
    reconnectGraceS: 5,
  });

  const wsA = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
  const wsB = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);

  let resumeTokenA = '';
  let code = '';
  let bSawResume = false;

  const welcomeAP = new Promise<void>((res) => {
    wsA.on('message', (d, bin) => {
      if (bin) return;
      const m = JSON.parse(d.toString('utf8'));
      if (m.t === 'welcome') { resumeTokenA = m.resumeToken; res(); }
      if (m.t === 'room.created') code = m.code;
    });
  });

  const welcomeBP = new Promise<void>((res) => {
    wsB.on('message', (d, bin) => {
      if (bin) return;
      const m = JSON.parse(d.toString('utf8'));
      if (m.t === 'welcome') res();
      if (m.t === 'rel' && m.m?.k === 'resume') bSawResume = true;
    });
  });

  await Promise.all([welcomeAP, welcomeBP]);

  wsA.send(JSON.stringify({ t: 'hello', proto: 1, name: 'Ana' }));
  wsB.send(JSON.stringify({ t: 'hello', proto: 1, name: 'Beto' }));
  wsA.send(JSON.stringify({ t: 'room.create', mode: '1v1', md: 'match', vis: 'pri' }));

  while (!code) await new Promise((r) => setTimeout(r, 15));
  wsB.send(JSON.stringify({ t: 'room.join', code }));
  await new Promise((r) => setTimeout(r, 80));

  // Cierra wsA abruptamente y reconecta con resumeTokenA
  wsA.close();
  await new Promise((r) => setTimeout(r, 80));

  const roomBefore = srv.roomManager.getRoom(code);
  assert.ok(roomBefore, 'la sala debe seguir viva durante el periodo de gracia');
  assert.equal(roomBefore.memberCount, 2, 'ambos asientos siguen reservados');

  const wsA2 = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
  await new Promise<void>((res) => wsA2.once('open', res));
  wsA2.send(JSON.stringify({ t: 'hello', proto: 1, name: 'Ana', resume: resumeTokenA }));

  await new Promise((r) => setTimeout(r, 120));
  assert.equal(bSawResume, true, 'Beto debe recibir notificación de reanudación');

  wsA2.close();
  wsB.close();
  await srv.close();
});
