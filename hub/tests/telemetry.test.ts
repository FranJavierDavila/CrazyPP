import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TelemetryStore, sanitizeTelemetryEvent } from "../src/lib/telemetry-store";
import { parsePrometheusMetrics } from "../src/lib/server-metrics";

test("TelemetryStore accepts __PP_TELE wrapper, direct array, and PP_TEL formats without PII", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-tel-"));
  const filePath = path.join(tmpDir, "events.jsonl");
  try {
    const store = new TelemetryStore(filePath);
    const now = Date.now();

    // 1. __PP_TELE wrapper
    const r1 = store.ingestPayload(
      {
        app: "crazy-pingpong",
        events: [
          { e: "boot", t: now - 30_000, sid: "s1", n: "Ana", v: "3.16.0-AUD18", platform: "vr", ip: "1.2.3.4" },
          { e: "vr_ping", t: now - 20_000, sid: "s1", n: "Ana", v: "3.16.0-AUD18", fps: 88, dur: 120 },
        ],
      },
      now
    );
    assert.equal(r1.accepted, 2);
    assert.equal(r1.dropped, 0);

    // 2. Direct array (champ_rank / legacy)
    const r2 = store.ingestPayload(
      [{ e: "champ_rank", t: now - 10_000, sid: "s2", n: "Luis", v: "3.15.0-CH1", div: "orbital", mejor: 1450 }],
      now
    );
    assert.equal(r2.accepted, 1);

    // 3. Native game.html PP_TEL envelope ({ clave, pid, nombre, pais, lote }) + invalid event rejected
    const r3 = store.ingestPayload(
      {
        clave: "",
        pid: "p3",
        nombre: "Marta",
        pais: "ES",
        lote: [
          {
            ts: now - 5_000,
            sid: "s3",
            plat: "vr",
            ver: "3.19.4-FIS4",
            cat: "ciclo",
            ev: "latido",
            parte: null,
            val: null,
            props: { fps: 74 },
          },
          {
            ts: now - 3_000,
            sid: "s3",
            plat: "vr",
            ver: "3.19.4-FIS4",
            cat: "vr",
            ev: "vr_ping",
            props: { perf_fps: 90 },
          },
          { notAnEvent: true },
        ],
      },
      now
    );
    assert.equal(r3.accepted, 2);
    assert.equal(r3.dropped, 1);

    const detailMarta = store.getPlayerDetail("p3");
    assert.ok(detailMarta);
    assert.equal(detailMarta.player.name, "Marta");
    assert.equal(detailMarta.player.avgFps, 82); // average of 74 and 90

    // Verify zero PII (ip field stripped)
    const rawFile = fs.readFileSync(filePath, "utf8");
    assert.equal(rawFile.includes("1.2.3.4"), false);

    // Verify sanitize rejects oversized event
    const huge = sanitizeTelemetryEvent({ e: "boot", msg: "x".repeat(3000) });
    assert.equal(huge, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("TelemetryStore computes daily series, D+1 retention, stale versions, player detail, and dedup import", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-tel-agg-"));
  const filePath = path.join(tmpDir, "events.jsonl");
  try {
    const store = new TelemetryStore(filePath);
    const dayMs = 86_400_000;
    const now = Date.UTC(2026, 11, 22, 12, 0, 0);

    const events = [
      // Player A plays 2 days ago AND 1 day ago (D+1 retained) on latest version
      { e: "boot", t: now - 2 * dayMs, pid: "pA", sid: "sA1", n: "Carlos", v: "3.16.0-AUD18", platform: "vr" },
      { e: "vr_ping", t: now - 2 * dayMs + 60_000, pid: "pA", sid: "sA1", n: "Carlos", v: "3.16.0-AUD18", fps: 84 },
      { e: "vr_end", t: now - 2 * dayMs + 600_000, pid: "pA", sid: "sA1", n: "Carlos", v: "3.16.0-AUD18", dur: 600 },
      { e: "boot", t: now - 1 * dayMs, pid: "pA", sid: "sA2", n: "Carlos", v: "3.16.0-AUD18", platform: "vr" },
      { e: "resultado", t: now - 1 * dayMs + 120_000, pid: "pA", sid: "sA2", n: "Carlos", div: "locura", r: "Maquina" },
      // Player B plays 2 days ago only on older version
      { e: "boot", t: now - 2 * dayMs, pid: "pB", sid: "sB1", n: "Elena", v: "3.14.1-FLU1", platform: "2d" },
      { e: "error", t: now - 3600_000, pid: "pB", sid: "sB2", n: "Elena", v: "3.14.1-FLU1", msg: "WebGL context lost" },
    ];

    const imp1 = store.importEventsDeduplicated(events, now);
    assert.equal(imp1.imported, 7);
    assert.equal(imp1.skippedDuplicates, 0);

    // Re-importing same events must skip all duplicates
    const imp2 = store.importEventsDeduplicated(events, now);
    assert.equal(imp2.imported, 0);
    assert.equal(imp2.skippedDuplicates, 7);

    const dash = store.getDashboard(30, now);
    assert.equal(dash.kpis.totalEvents, 7);
    assert.equal(dash.kpis.uniquePlayers, 2);
    assert.equal(dash.kpis.avgQuestFps, 84);
    assert.equal(dash.kpis.errors24h, 1);
    assert.equal(dash.retention.d1Pct, 50); // 1 of 2 players returned on D+1
    assert.equal(dash.versions.length, 2);
    assert.equal(dash.versions[0].version, "3.16.0-AUD18");
    assert.equal(dash.versions[0].isLatest, true);
    assert.equal(dash.versions[1].version, "3.14.1-FLU1");
    assert.equal(dash.versions[1].isLatest, false);

    const detail = store.getPlayerDetail("pA");
    assert.ok(detail);
    assert.equal(detail.player.name, "Carlos");
    assert.equal(detail.player.sessions, 2);
    assert.equal(detail.player.vrDurationSec, 600);
    assert.equal(detail.championships.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("parsePrometheusMetrics parses real CrazyPP v2 server Prometheus output", () => {
  const sample = [
    "crazypp_ws_connections 4",
    "crazypp_rtc_connections 2",
    "crazypp_rooms_active 1",
    "crazypp_sessions_active 4",
    "crazypp_packets_in_total 1250",
    "crazypp_packets_out_total 1300",
    "crazypp_bytes_in_total 84000",
    "crazypp_bytes_out_total 92000",
    "crazypp_hits_accepted_total 198",
    "crazypp_hits_rejected_total 2",
    "crazypp_resyncs_sent_total 1",
    "crazypp_cpu_percent 3.4",
    "crazypp_memory_rss_mb 72.5",
    "crazypp_memory_heap_used_mb 38.2",
    "crazypp_tick_duration_avg_ms 0.42",
    "crazypp_tick_duration_p99_ms 1.15",
    "crazypp_event_loop_lag_p99_ms 0.88",
  ].join("\n");

  const parsed = parsePrometheusMetrics(sample, "http://crazypp-server:2567/metrics");
  assert.equal(parsed.reachable, true);
  assert.equal(parsed.wsConnections, 4);
  assert.equal(parsed.roomsActive, 1);
  assert.equal(parsed.hitsAccepted, 198);
  assert.equal(parsed.hitsRejected, 2);
  assert.equal(parsed.cpuPct, 3.4);
  assert.equal(parsed.tickP99Ms, 1.15);
  assert.equal(parsed.eventLoopLagP99Ms, 0.88);
});

test("TelemetryStore maps plat 'xr' to 'vr' and excludes 2D latido FPS from Quest VR series", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-tel-xr-"));
  const filePath = path.join(tmpDir, "events.jsonl");
  try {
    const store = new TelemetryStore(filePath);
    const now = Date.now();
    store.ingestPayload(
      {
        clave: "",
        pid: "pQuest",
        nombre: "XAVI",
        lote: [
          { ts: now - 40_000, sid: "sQ", plat: "2d", ver: "3.19.5-F332", ev: "latido", props: { fps: 55 } },
          { ts: now - 20_000, sid: "sQ", plat: "xr", ver: "3.19.5-F332", ev: "latido", props: { fps: 88 } },
          { ts: now - 10_000, sid: "sQ", plat: "xr", ver: "3.19.5-F332", ev: "vr_ping", props: { perf_fps: 90 } },
        ],
      },
      now
    );

    const dash = store.getDashboard(30, now);
    const vrPlat = dash.platforms.find((p) => p.id === "vr");
    assert.ok(vrPlat && vrPlat.count === 2);
    assert.equal(dash.fpsSeries.length, 2);
    assert.equal(dash.kpis.avgQuestFps, 89); // ignores 55 FPS 2D latido
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("TelemetryStore ingests and aggregates vr_ping performance micro-telemetry (Ola 1)", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "crazypp-tel-ola1-"));
  const filePath = path.join(tmpDir, "events.jsonl");
  try {
    const store = new TelemetryStore(filePath);
    const now = Date.now();
    const res = store.ingestPayload(
      {
        clave: "",
        pid: "pQ3",
        nombre: "FRAN",
        lote: [
          {
            ts: now - 20_000,
            sid: "sQ3",
            plat: "xr",
            ver: "3.19.6-F333",
            ev: "vr_ping",
            props: {
              fps: 90,
              perf_xrActualHz: 90,
              perf_xrTargetHz: 90,
              perf_cpuMs: 5.4,
              perf_calls: 42,
              perf_tris: 38500,
              perf_scale: 1.0,
              perf_fovea: 0.25,
              perf_tier: "quest3",
            },
          },
          {
            ts: now - 10_000,
            sid: "sQ3",
            plat: "xr",
            ver: "3.19.6-F333",
            ev: "vr_ping",
            props: {
              fps: 118,
              perf_hz: 120,
              perf_tgt: 120,
              perf_cpu: 4.6,
              perf_calls: 46,
              perf_tris: 41500,
              perf_sc: 1.0,
              perf_fv: 0.25,
              perf_tier: "quest3",
            },
          },
        ],
      },
      now
    );
    assert.equal(res.accepted, 2);

    const dash = store.getDashboard(30, now);
    assert.equal(dash.vrPerfSummary.samples, 2);
    assert.equal(dash.vrPerfSummary.avgActualHz, 105);
    assert.equal(dash.vrPerfSummary.avgTargetHz, 105);
    assert.equal(dash.vrPerfSummary.avgCpuMs, 5);
    assert.equal(dash.vrPerfSummary.avgCalls, 44);
    assert.equal(dash.vrPerfSummary.avgTris, 40000);
    assert.equal(dash.vrPerfSummary.latest?.tier, "quest3");
    assert.equal(dash.vrPerfSummary.latest?.scale, 1);
    assert.equal(dash.vrPerfSummary.latest?.fovea, 0.25);
    assert.equal(dash.fpsSeries.length, 2);
    assert.equal(dash.fpsSeries[0].xrActualHz, 90);
    assert.equal(dash.fpsSeries[1].xrTargetHz, 120);
    assert.ok(dash.timeline[0].phrase.includes("120/120 Hz"));
    assert.ok(dash.timeline[0].phrase.includes("quest3"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
