import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  GLICKO2_DEFAULT_RATING,
  GLICKO2_DEFAULT_RD,
  GLICKO2_DEFAULT_VOLATILITY,
  applyInactivityDecay,
  detectMatchAnomaly,
  tierFromRating,
  updateGlicko2Match,
} from "../src/lib/glicko2";
import { CompetitionStore } from "../src/lib/competition-store";

function createTempStore(): { store: CompetitionStore; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cpp-hub-comp-"));
  const store = new CompetitionStore(path.join(dir, "hub-competitions.json"));
  return { store, dir };
}

test("Glicko-2: actualización simétrica, reducción de RD y decaimiento por inactividad", () => {
  const pA = {
    rating: GLICKO2_DEFAULT_RATING,
    rd: GLICKO2_DEFAULT_RD,
    volatility: GLICKO2_DEFAULT_VOLATILITY,
  };
  const pB = { ...pA };

  const res = updateGlicko2Match(pA, pB, 1);
  assert.ok(res.playerA.rating > 1500, "El ganador debe subir de rating");
  assert.ok(res.playerB.rating < 1500, "El perdedor debe bajar de rating");
  assert.ok(
    Math.abs(res.playerA.delta + res.playerB.delta) < 0.2,
    "Contra rivales idénticos los deltas deben ser simétricos"
  );
  assert.ok(res.playerA.rd < pA.rd, "La incertidumbre RD debe bajar tras jugar");

  const decayed = applyInactivityDecay(120, 0.06, 10);
  assert.ok(decayed > 120 && decayed <= 350, "La inactividad debe aumentar RD con tope 350");

  assert.equal(tierFromRating(1200), "bronze");
  assert.equal(tierFromRating(1550), "gold");
  assert.equal(tierFromRating(2050), "master");
});

test("Integridad VR: anomalías envían a flagged_review sin tocar ratings hasta revisión admin", () => {
  const { store, dir } = createTempStore();
  try {
    // 1. Partido anómalo: física no homologada + duración < 15s + marcador ilegal
    const anomalies = detectMatchAnomaly({
      playerAId: "acc_a",
      playerBId: "acc_b",
      scoreA: 9,
      scoreB: 8,
      durationSec: 6,
      physicsVersion: "HACKED_PHYS",
      recentPairMatches24h: 0,
    });
    assert.ok(anomalies.length >= 3);

    const flagged = store.recordVerifiedMatch({
      externalMatchId: "srv-flagged-1",
      origin: "authoritative_server",
      physicsVersion: "MODIFIED_CLIENT",
      durationSec: 8,
      playerA: { accountId: "acc_a", handle: "alice", displayName: "Alice", score: 11 },
      playerB: { accountId: "acc_b", handle: "bob", displayName: "Bob", score: 4 },
    });
    assert.equal(flagged.verificationStatus, "flagged_review");
    assert.equal(flagged.playerA.delta, 0);
    assert.equal(store.getOverview().leaderboard.length, 0);

    // Anular partido sospechoso mantiene leaderboard vacío
    const voided = store.reviewFlaggedMatch(flagged.id, "void", "Cliente modificado");
    assert.equal(voided.verificationStatus, "voided");
    assert.equal(store.getOverview().leaderboard.length, 0);

    // 2. Partido legítimo homologado PAL1 actualiza Glicko-2 y clasificación de clubes
    const valid = store.recordVerifiedMatch({
      externalMatchId: "srv-ok-1",
      origin: "authoritative_server",
      physicsVersion: "FIS7-PAL1",
      durationSec: 185,
      playerA: {
        accountId: "acc_a",
        handle: "alice",
        displayName: "Alice",
        clubId: "club_1",
        clubTag: "SPIN",
        clubName: "Spin Masters",
        score: 11,
      },
      playerB: {
        accountId: "acc_b",
        handle: "bob",
        displayName: "Bob",
        clubId: "club_2",
        clubTag: "TOP",
        clubName: "TopSpin Crew",
        score: 7,
      },
    });
    assert.equal(valid.verificationStatus, "verified");
    assert.ok(valid.playerA.delta > 0);
    assert.ok(valid.playerB.delta < 0);

    // Idempotencia por externalMatchId
    const dup = store.recordVerifiedMatch({
      externalMatchId: "srv-ok-1",
      origin: "authoritative_server",
      physicsVersion: "FIS7-PAL1",
      durationSec: 185,
      playerA: { accountId: "acc_a", handle: "alice", displayName: "Alice", score: 11 },
      playerB: { accountId: "acc_b", handle: "bob", displayName: "Bob", score: 7 },
    });
    assert.equal(dup.id, valid.id);

    const overview = store.getOverview();
    assert.equal(overview.leaderboard.length, 2);
    assert.equal(overview.leaderboard[0].handle, "alice");
    assert.equal(overview.clubStandings.length, 2);
    assert.equal(overview.clubStandings[0].clubTag, "SPIN");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Torneos: brackets single_elim con BYE y round_robin completo", () => {
  const { store, dir } = createTempStore();
  try {
    // Torneo eliminación directa con 3 jugadores -> bracket de 4 (2 partidos R1 con 1 BYE + 1 final R2)
    const elim = store.createTournament({
      name: "Copa Inaugural",
      format: "single_elim",
      maxParticipants: 8,
    });
    store.joinTournament(elim.id, { accountId: "u1", handle: "p1", displayName: "P1" });
    store.joinTournament(elim.id, { accountId: "u2", handle: "p2", displayName: "P2" });
    store.joinTournament(elim.id, { accountId: "u3", handle: "p3", displayName: "P3" });

    const startedElim = store.startTournament(elim.id);
    assert.equal(startedElim.status, "in_progress");
    assert.equal(startedElim.brackets.length, 3);
    assert.equal(startedElim.brackets.filter((b) => b.isBye).length, 1);

    // Torneo Round-Robin con 4 jugadores -> 6 enfrentamientos en 3 rondas
    const rr = store.createTournament({
      name: "Liga Clubes",
      format: "round_robin",
      maxParticipants: 8,
    });
    for (let i = 1; i <= 4; i += 1) {
      store.joinTournament(rr.id, {
        accountId: `r${i}`,
        handle: `rr${i}`,
        displayName: `RR ${i}`,
      });
    }
    const startedRr = store.startTournament(rr.id);
    assert.equal(startedRr.status, "in_progress");
    assert.equal(startedRr.brackets.length, 6);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
