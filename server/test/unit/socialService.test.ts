import test from 'node:test';
import assert from 'node:assert/strict';
import { SocialService } from '../../src/social/socialService.js';

test('SocialService: presencia, listado, ocultación de sala privada, bye y TTL', () => {
  let now = 1_000_000;
  const svc = new SocialService(undefined, () => now);

  // Registro de jugador A con sala privada
  const hbA = svc.heartbeat({
    pid: 'aaaa1111bbbb2222',
    n: 'Fran',
    st: 'sala',
    code: 'AB12C',
    mj: 'normal',
    vis: 'pri',
    pais: 'es',
    elo: 1450,
    xp: 320,
  });
  assert.equal(hbA.status, 200);
  assert.equal(hbA.body.ok, true);
  assert.equal(hbA.body.n, 1);
  assert.equal(typeof hbA.body.tok, 'string');
  assert.ok(String(hbA.body.tok).length >= 16);

  // Registro de jugador B con sala pública
  const hbB = svc.heartbeat({
    pid: 'cccc3333dddd4444',
    n: 'Carlos',
    st: 'sala',
    code: 'XY98Z',
    mj: 'duelos',
    vis: 'pub',
  });
  assert.equal(hbB.status, 200);
  assert.equal(hbB.body.n, 2);

  // Recuento y listado
  const count = svc.getPresence(false);
  assert.equal(count.body.n, 2);

  const list = svc.getPresence(true);
  const jugadores = list.body.jugadores as Array<Record<string, unknown>>;
  assert.equal(jugadores.length, 2);
  const entryA = jugadores.find((j) => j.pid === 'aaaa1111bbbb2222');
  const entryB = jugadores.find((j) => j.pid === 'cccc3333dddd4444');
  assert.ok(entryA && entryB);
  assert.equal(entryA.code, ''); // sala privada oculta el código
  assert.equal(entryB.code, 'XY98Z'); // sala pública expone el código
  assert.equal(entryA.pais, 'ES');
  assert.equal(entryA.elo, 1450);

  // Baja inmediata (bye)
  const byeB = svc.heartbeat({ pid: 'cccc3333dddd4444', bye: 1, tok: hbB.body.tok });
  assert.equal(byeB.status, 200);
  assert.equal(svc.getPresence(false).body.n, 1);

  // Expiración por TTL (> 90 s)
  now += 95_000;
  assert.equal(svc.getPresence(false).body.n, 0);
});

test('SocialService: ciclo completo de invitaciones, deduplicación, RoomLookup y borrado', () => {
  let now = 2_000_000;
  const activeRooms = new Set<string>(['RM777']);
  const svc = new SocialService({ getRoom: (c) => (activeRooms.has(c) ? { code: c } : undefined) }, () => now);

  // Auto-invitación rechazada
  const selfInv = svc.createInvite({
    de: 'aaaa1111bbbb2222',
    para: 'aaaa1111bbbb2222',
    code: 'RM777',
  });
  assert.equal(selfInv.status, 400);

  // Invitación sin presencia pero con sala activa en RoomManager → permitida (sin 409)
  const inv1 = svc.createInvite({
    de: 'aaaa1111bbbb2222',
    deN: 'Fran',
    para: 'cccc3333dddd4444',
    code: 'RM777',
    mj: 'duelos',
  });
  assert.equal(inv1.status, 200);
  assert.equal(inv1.body.ok, true);
  const id1 = Number(inv1.body.id);

  // Deduplicación: re-invitar a la misma sala refresca el id sin duplicar
  now += 2_000;
  const inv2 = svc.createInvite({
    de: 'aaaa1111bbbb2222',
    deN: 'Fran',
    para: 'cccc3333dddd4444',
    code: 'RM777',
    mj: 'duelos',
  });
  assert.equal(inv2.status, 200);
  const id2 = Number(inv2.body.id);
  assert.notEqual(id2, id1);

  const inbox = svc.getInvites('cccc3333dddd4444');
  const invitas = inbox.body.invitas as Array<Record<string, unknown>>;
  assert.equal(invitas.length, 1);
  assert.equal(invitas[0].id, id2);
  assert.equal(invitas[0].deN, 'Fran');
  assert.equal(invitas[0].code, 'RM777');
  assert.equal(invitas[0].mj, 'duelos');

  // Segunda invitación desde otro jugador en otra sala (vía presencia)
  svc.heartbeat({ pid: 'eeee5555ffff6666', n: 'Ana', st: 'sala', code: 'ZZ111', mj: 'normal' });
  const inv3 = svc.createInvite({
    de: 'eeee5555ffff6666',
    deN: 'Ana',
    para: 'cccc3333dddd4444',
    code: 'ZZ111',
    mj: 'normal',
  });
  assert.equal(inv3.status, 200);
  assert.equal((svc.getInvites('cccc3333dddd4444').body.invitas as unknown[]).length, 2);

  // Borrado por id concreto
  const delOne = svc.deleteInvites('cccc3333dddd4444', id2);
  assert.equal(delOne.body.borrados, 1);
  const remaining = svc.getInvites('cccc3333dddd4444').body.invitas as Array<Record<string, unknown>>;
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].deN, 'Ana');

  // Borrado total del buzón
  const delAll = svc.deleteInvites('cccc3333dddd4444');
  assert.equal(delAll.body.borrados, 1);
  assert.equal((svc.getInvites('cccc3333dddd4444').body.invitas as unknown[]).length, 0);
});
