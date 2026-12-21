import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  generateDemoSampleReplay,
  sampleReplayAtTime,
} from "../src/lib/replay-math";
import { ReplayError, ReplayStore } from "../src/lib/replay-store";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-hub-replays-"));

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("Replay Math, Gzip Storage & Shareable Highlights", () => {
  it("interpolates frames faithfully at exact midpoints and tracks score/bounces", () => {
    const frames: Array<[number, number, number, number, number, number, number, number, number, number]> = [
      [0, 0, 1.0, -1.0, 0, 0.9, 1.5, 0, 0.9, -1.5],
      [100, 0.4, 1.2, 0.0, 0.2, 0.9, 1.5, -0.2, 0.9, -1.5],
      [200, 0.8, 0.8, 1.0, 0.4, 0.9, 1.5, -0.4, 0.9, -1.5],
    ];
    const events = [
      { tMs: 0, type: "serve" as const, score: [4, 3] as [number, number], rally: 0 },
      { tMs: 40, type: "hit" as const, speedKmh: 62, rally: 1 },
      { tMs: 90, type: "bounce" as const, pos: [0.35, 0.76, -0.1] as [number, number, number] },
    ];

    const mid = sampleReplayAtTime(frames, events, 50);
    assert.ok(Math.abs(mid.ball[0] - 0.2) < 1e-5);
    assert.ok(Math.abs(mid.ball[1] - 1.1) < 1e-5);
    assert.ok(Math.abs(mid.ball[2] - -0.5) < 1e-5);
    assert.deepEqual(mid.score, [4, 3]);
    assert.equal(mid.speedKmh, 62);
    assert.equal(mid.recentBounce, null);

    const afterBounce = sampleReplayAtTime(frames, events, 150);
    assert.ok(afterBounce.recentBounce);
    assert.equal(afterBounce.recentBounce!.ageMs, 60);
  });

  it("compresses VR match replays with gzip, distinguishes ai_demo vs vr_match, and validates highlights", () => {
    const store = new ReplayStore(tmpDir);

    // La siembra inicial debe estar etiquetada explícitamente como `ai_demo`
    const seeded = store.listReplays();
    assert.equal(seeded.length, 1);
    assert.equal(seeded[0].origin, "ai_demo");

    // Ingesta de una partida VR real
    const sample = generateDemoSampleReplay();
    const rawJsonSize = Buffer.byteLength(
      JSON.stringify({ frames: sample.frames, events: sample.events }),
      "utf8"
    );

    const ingested = store.ingestReplay(
      {
        title: "Final Torneo Quest 3",
        origin: "vr_match",
        engineVersion: "3.16.0-AUD18",
        physicsVersion: "FIS7-PAL1",
        playerA: "AlexVR",
        playerB: "SpinMaster",
        finalScore: [11, 9],
        isPublic: true,
        frames: sample.frames,
        events: sample.events,
      },
      "acc-alex"
    );

    assert.equal(ingested.origin, "vr_match");
    // Compresión gzip debe reducir drásticamente el peso en disco
    assert.ok(ingested.sizeBytes < rawJsonSize * 0.45);

    const loaded = store.getReplay(ingested.slug);
    assert.equal(loaded.frames.length, sample.frames.length);
    assert.equal(loaded.events.length, sample.events.length);

    // Crear highlight válido
    const hl = store.createHighlight(
      {
        replayId: ingested.id,
        title: "Punto de campeonato",
        category: "match_point",
        startMs: 1000,
        endMs: 5000,
      },
      "alexvr"
    );
    assert.equal(hl.origin, "vr_match");

    const hlData = store.getHighlightWithReplay(hl.slug);
    assert.equal(hlData.highlight.id, hl.id);
    assert.equal(hlData.replay.metadata.id, ingested.id);

    // Rango inválido (startMs >= endMs) debe rechazarse con 400
    assert.throws(
      () =>
        store.createHighlight(
          {
            replayId: ingested.id,
            title: "Rango roto",
            category: "smash",
            startMs: 5000,
            endMs: 4000,
          },
          "alexvr"
        ),
      (err: unknown) => err instanceof ReplayError && err.statusCode === 400
    );
  });
});
