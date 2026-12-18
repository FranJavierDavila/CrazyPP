import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryStore } from '../../src/store/store.js';
import { generateRoundRobin, generateSingleElimination } from '../../src/tournament/bracket.js';
import { TournamentService } from '../../src/tournament/service.js';

test('bracket: eliminación simple con 3 participantes genera bye y avanza a final', () => {
  const matches = generateSingleElimination(['P1', 'P2', 'P3']);
  // 3 participantes -> bracket de 4 -> 3 partidos (2 semis + 1 final)
  assert.equal(matches.length, 3);
  // P1 tiene bye (seeded[3] === null), así que pasa directo a final
  const final = matches[2];
  assert.equal(final.playerA, 'P1');
  assert.equal(matches[1].status, 'ready');
});

test('bracket: round-robin 4 jugadores genera 6 partidos', () => {
  const matches = generateRoundRobin(['A', 'B', 'C', 'D']);
  assert.equal(matches.length, 6);
});

test('TournamentService + MemoryStore: ciclo completo de torneo', async () => {
  const store = new MemoryStore();
  const svc = new TournamentService(store);
  const t = await svc.createTournament('Copa Podman', 'single_elim');
  await svc.registerParticipant(t.id, 'Ana');
  await svc.registerParticipant(t.id, 'Luis');
  const started = await svc.startTournament(t.id);
  assert.ok(started && started.status === 'running');
  assert.equal(started.matches.length, 1);

  const fin = await svc.reportMatchResult(t.id, started.matches[0].matchId, 'Ana', 11, 7);
  assert.ok(fin && fin.status === 'finished');
  assert.equal(fin.winner, 'Ana');
});
