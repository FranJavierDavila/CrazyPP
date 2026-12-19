import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../../src/index.js';

test('HTTP Social: CORS preflight con X-Tok + DELETE y ciclo E2E presencia/invitación', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1', allowedOrigins: ['*'] });
  const base = `http://127.0.0.1:${srv.port}`;

  try {
    // 1. Preflight CORS con X-Tok y DELETE (el motivo que bloqueaba las invitaciones)
    const pre = await fetch(`${base}/api/invita`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://crazypp.kendra.es',
        'Access-Control-Request-Method': 'DELETE',
        'Access-Control-Request-Headers': 'x-tok',
      },
    });
    assert.equal(pre.status, 204);
    const allowMethods = pre.headers.get('access-control-allow-methods') || '';
    const allowHeaders = (pre.headers.get('access-control-allow-headers') || '').toLowerCase();
    assert.ok(allowMethods.includes('DELETE'), `DELETE debe estar permitido: ${allowMethods}`);
    assert.ok(allowHeaders.includes('x-tok'), `X-Tok debe estar permitido: ${allowHeaders}`);

    // 2. Jugador A y Jugador B envían latido de presencia (Content-Type text/plain como RedSocial)
    const pidA = '1111aaaa2222bbbb';
    const pidB = '3333cccc4444dddd';

    const rA = await fetch(`${base}/api/presencia`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ pid: pidA, n: 'Fran', st: 'sala', code: 'K9P2Q', mj: 'duelos', vis: 'pri' }),
    });
    assert.equal(rA.status, 200);
    const jA = (await rA.json()) as { ok: boolean; tok: string; n: number };
    assert.equal(jA.ok, true);
    assert.ok(jA.tok.length >= 16);

    const rB = await fetch(`${base}/api/presencia`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ pid: pidB, n: 'Rival', st: 'libre' }),
    });
    assert.equal(rB.status, 200);
    const jB = (await rB.json()) as { ok: boolean; tok: string; n: number };
    assert.equal(jB.n, 2);

    // 3. Listado de presencia muestra a ambos y oculta el código privado de A
    const rList = await fetch(`${base}/api/presencia?lista=1`);
    assert.equal(rList.status, 200);
    const jList = (await rList.json()) as { ok: boolean; n: number; jugadores: Array<Record<string, unknown>> };
    assert.equal(jList.n, 2);
    const fA = jList.jugadores.find((x) => x.pid === pidA);
    assert.ok(fA);
    assert.equal(fA.code, '');

    // 4. Jugador A invita a Jugador B a su sala
    const rInv = await fetch(`${base}/api/invita`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({
        de: pidA,
        deN: 'Fran',
        para: pidB,
        code: 'K9P2Q',
        mj: 'duelos',
        tok: jA.tok,
      }),
    });
    assert.equal(rInv.status, 200);
    const jInv = (await rInv.json()) as { ok: boolean; id: number };
    assert.equal(jInv.ok, true);
    assert.ok(jInv.id > 0);

    // 5. Jugador B consulta su buzón enviando cabecera X-Tok
    const rGet = await fetch(`${base}/api/invita?pid=${pidB}&tok=${jB.tok}`, {
      headers: { 'X-Tok': jB.tok },
    });
    assert.equal(rGet.status, 200);
    const jGet = (await rGet.json()) as { ok: boolean; invitas: Array<Record<string, unknown>> };
    assert.equal(jGet.invitas.length, 1);
    assert.equal(jGet.invitas[0].deN, 'Fran');
    assert.equal(jGet.invitas[0].code, 'K9P2Q');
    assert.equal(jGet.invitas[0].mj, 'duelos');

    // 6. Jugador B acepta/rechaza y borra por id con DELETE + X-Tok
    const rDel = await fetch(`${base}/api/invita?pid=${pidB}&id=${jInv.id}&tok=${jB.tok}`, {
      method: 'DELETE',
      headers: { 'X-Tok': jB.tok },
    });
    assert.equal(rDel.status, 200);
    const jDel = (await rDel.json()) as { ok: boolean; borrados: number };
    assert.equal(jDel.borrados, 1);

    // 7. El buzón de B queda vacío
    const rAfter = await fetch(`${base}/api/invita?pid=${pidB}&tok=${jB.tok}`, {
      headers: { 'X-Tok': jB.tok },
    });
    const jAfter = (await rAfter.json()) as { ok: boolean; invitas: unknown[] };
    assert.equal(jAfter.invitas.length, 0);
  } finally {
    await srv.close();
  }
});
