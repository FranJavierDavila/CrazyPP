import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { BroadcastHub } from "../src/lib/broadcast-hub";
import {
  AVATAR_CATALOG_HUB,
  createDefaultManifest,
} from "../src/lib/broadcast-types";
import { ReplayStore } from "../src/lib/replay-store";
import {
  EXT_BALL_STATE,
  EXT_ROSTER_POSES,
  decodeBallStateBinary,
  decodeRosterPosesBinary,
} from "../src/lib/v2-ext-decoder";

test("BroadcastHub: AvatarManifest, late-join hydration, stale pose rejection & event dedup", () => {
  const hub = new BroadcastHub();
  const sess = hub.createOrGetSession("match-dual-quest", "Final Demo VR");
  assert.equal(sess.matchId, "match-dual-quest");

  const mA = createDefaultManifest("A", "basico", "fuego");
  const mB = createDefaultManifest("B", "female", "carbon");
  hub.upsertManifest("match-dual-quest", "A", mA);
  hub.upsertManifest("match-dual-quest", "B", mB);

  const received: string[] = [];
  const unsub = hub.subscribe("match-dual-quest", (msg) => {
    received.push(msg.event);
  });

  const batch1 = hub.ingestPoseBatch("match-dual-quest", {
    poses: [
      {
        slot: "A",
        seq: 10,
        gameTimeMs: 1000,
        flags: 7,
        head: [0.1, 1.65, 1.75, 0, 1, 0, 0],
        leftHand: [-0.2, 1.0, 1.5, 0, 0, 0, 1],
        rightHand: [0.25, 1.05, 1.45, 0, 0, 0, 1],
        paddle: [0.28, 1.06, 1.42, 0, 0, 0, 1],
        animState: "forehand",
      },
    ],
    ball: { seq: 10, gameTimeMs: 1000, p: [0, 0.95, 0.4], v: [0, 0.5, -4], state: "rally" },
    score: [3, 2],
    rally: 5,
    events: [
      { eventId: "ev-hit-1", gameTimeMs: 1000, type: "hit", slot: "A", speedKmh: 72 },
      { eventId: "ev-hit-1", gameTimeMs: 1000, type: "hit", slot: "A", speedKmh: 72 },
    ],
  });
  assert.equal(batch1.acceptedPoses, 1);
  assert.equal(batch1.droppedStalePoses, 0);
  assert.equal(batch1.acceptedEvents, 1);

  const batchStale = hub.ingestPoseBatch("match-dual-quest", {
    poses: [
      {
        slot: "A",
        seq: 8,
        gameTimeMs: 900,
        flags: 7,
        head: [0, 1.65, 1.75, 0, 1, 0, 0],
        leftHand: [-0.2, 1.0, 1.5, 0, 0, 0, 1],
        rightHand: [0.25, 1.05, 1.45, 0, 0, 0, 1],
        paddle: [0.28, 1.06, 1.42, 0, 0, 0, 1],
        animState: "ready",
      },
    ],
  });
  assert.equal(batchStale.acceptedPoses, 0);
  assert.equal(batchStale.droppedStalePoses, 1);

  hub.recordBenchmark("match-dual-quest", {
    slot: "A",
    mode: "pose_and_sport",
    durationSec: 15,
    fpsAvg: 89.4,
    fpsMin: 86.2,
    xrCpuWorkMsAvg: 4.12,
    serializeUsAvg: 185,
    serializeUsP95: 310,
    heapUsedMb: 142.5,
    bandwidthKbps: 94.2,
    sentFrames: 450,
    droppedFrames: 0,
  });

  const lateJoin = hub.getSnapshot("match-dual-quest");
  assert.ok(lateJoin);
  assert.equal(lateJoin.manifests.A?.avatarId, "basico");
  assert.equal(lateJoin.manifests.B?.avatarId, "female");
  assert.deepEqual(lateJoin.score, [3, 2]);
  assert.equal(lateJoin.latestPoses.A?.seq, 10);
  assert.equal(lateJoin.benchmarks.length, 1);
  assert.equal(lateJoin.viewerCount, 1);
  assert.ok(received.includes("frame"));
  assert.ok(received.includes("benchmark"));

  unsub();
  assert.equal(hub.getSnapshot("match-dual-quest")?.viewerCount, 0);
});

test("v2-ext-decoder: decodificación binaria exacta de 0xA1 ROSTER_POSES y 0xA2 BALL_STATE", () => {
  // Construir paquete 0xA1 con 1 jugador activo (7 + 33 = 40 bytes)
  const rosterBuf = new ArrayBuffer(40);
  const dvR = new DataView(rosterBuf);
  dvR.setUint8(0, EXT_ROSTER_POSES);
  dvR.setUint8(1, 0);
  dvR.setUint32(2, 4200, true);
  dvR.setUint8(6, 1);
  dvR.setUint8(7, 0); // memberIdx
  dvR.setUint8(8, 0); // roleCode active_player
  // hp: (0.25, 1.66, 1.80) -> y relativo a 0.76 = 0.90
  dvR.setInt16(9, Math.round(0.25 * 2000), true);
  dvR.setInt16(11, Math.round(0.9 * 2000), true);
  dvR.setInt16(13, Math.round(1.8 * 2000), true);
  dvR.setUint32(15, (3 << 30) | (512 << 20) | (512 << 10) | 512, true); // quat identidad aprox
  dvR.setUint8(39, 7);

  const decodedRoster = decodeRosterPosesBinary(new Uint8Array(rosterBuf), 42);
  assert.ok(decodedRoster);
  assert.equal(decodedRoster.poses.length, 1);
  assert.equal(decodedRoster.poses[0].slot, "A");
  assert.ok(Math.abs(decodedRoster.poses[0].head[0] - 0.25) < 0.002);
  assert.ok(Math.abs(decodedRoster.poses[0].head[1] - 1.66) < 0.002);
  assert.ok(Math.abs(decodedRoster.poses[0].head[2] - 1.8) < 0.002);

  // Construir paquete 0xA2 BALL_STATE (49 bytes)
  const ballBuf = new ArrayBuffer(49);
  const dvB = new DataView(ballBuf);
  dvB.setUint8(0, EXT_BALL_STATE);
  dvB.setUint8(1, 0);
  dvB.setUint32(2, 120, true);
  dvB.setUint32(6, 5500, true);
  dvB.setUint16(10, 4, true);
  dvB.setUint8(12, 1); // rally
  dvB.setFloat32(13, 0.15, true);
  dvB.setFloat32(17, 1.02, true);
  dvB.setFloat32(21, -0.45, true);
  dvB.setFloat32(25, 0.5, true);
  dvB.setFloat32(29, -1.2, true);
  dvB.setFloat32(33, -5.0, true);

  const decodedBall = decodeBallStateBinary(new Uint8Array(ballBuf));
  assert.ok(decodedBall);
  assert.equal(decodedBall.state, "rally");
  assert.equal(decodedBall.tick, 120);
  assert.ok(Math.abs(decodedBall.p[0] - 0.15) < 0.001);
  assert.ok(Math.abs(decodedBall.p[2] - -0.45) < 0.001);
});

test("Fase C: exportación BroadcastHub -> ReplayStore y verificación en disco de los 7 avatares", () => {
  const hub = new BroadcastHub();
  hub.createOrGetSession("replay-export-test");
  hub.upsertManifest("replay-export-test", "A", createDefaultManifest("A", "clown", "oro"));
  hub.upsertManifest("replay-export-test", "B", createDefaultManifest("B", "wizard", "neon"));

  hub.ingestPoseBatch("replay-export-test", {
    ball: { seq: 1, gameTimeMs: 0, p: [0, 1.0, 1.0], v: [0, 0, -4], state: "rally" },
    score: [5, 4],
  });
  // Forzar >= 30 ms entre frames de grabación
  const start = Date.now();
  while (Date.now() - start < 35) {
    // busy wait breve para el test
  }
  hub.ingestPoseBatch("replay-export-test", {
    ball: { seq: 2, gameTimeMs: 50, p: [0.1, 0.9, -0.8], v: [0, 0, -4], state: "rally" },
    score: [5, 4],
  });

  const payload = hub.exportToReplayPayload("replay-export-test");
  assert.ok(payload.frames.length >= 2);
  assert.deepEqual(payload.finalScore, [5, 4]);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cpp-hub-br-rep-"));
  try {
    const store = new ReplayStore(tmpDir);
    const saved = store.ingestReplay(payload, "live_broadcast");
    assert.ok(saved.id);
    assert.equal(saved.frameCount, payload.frames.length);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verificar que los 7 avatares del catálogo existen físicamente en hub/public/
  const publicDir = path.resolve(process.cwd(), "public");
  for (const av of Object.values(AVATAR_CATALOG_HUB)) {
    const fullPath = path.join(publicDir, av.modelUrl.replace(/^\//, ""));
    assert.ok(fs.existsSync(fullPath), `Falta el GLB del avatar ${av.id}: ${fullPath}`);
  }
});
