import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createInitialSyncedProgress,
  DAILY_REWARD_COIN_CAP,
  isLocalOnlyKey,
  reconcileSyncPayload,
} from "../src/lib/sync-engine";

describe("Sync Reconciliation Engine", () => {
  it("identifies and rejects device-local-only VR keys", () => {
    assert.equal(isLocalOnlyKey("ppxr_perf_v2"), true);
    assert.equal(isLocalOnlyKey("ppxr_grips_v1"), true);
    assert.equal(isLocalOnlyKey("pp_xrhz"), true);
    assert.equal(isLocalOnlyKey("pp_compras"), false);

    const base = createInitialSyncedProgress();
    const res = reconcileSyncPayload(
      base,
      {
        rawLocalKeysAttempted: ["ppxr_perf_v2", "ppxr_grips_v1", "pp_compras"],
      },
      "vr"
    );
    assert.deepEqual(res.rejectedLocalOnlyKeys, ["ppxr_perf_v2", "ppxr_grips_v1"]);
  });

  it("enforces idempotent CurrencyLedger, daily coin cap, and prevents negative balances", () => {
    const base = createInitialSyncedProgress();

    // Primer envío con recompensa de 300 monedas
    const r1 = reconcileSyncPayload(
      base,
      {
        ledgerEvents: [
          { idempotencyKey: "match:001", delta: 300, reason: "match_reward" },
        ],
      },
      "vr"
    );
    assert.equal(r1.merged.coinsBalance, 300);
    assert.equal(r1.appliedLedgerCount, 1);

    // Reenvío duplicado del mismo idempotencyKey -> 0 duplicación
    const r2 = reconcileSyncPayload(
      r1.merged,
      {
        ledgerEvents: [
          { idempotencyKey: "match:001", delta: 300, reason: "match_reward" },
          // Intento de superar tope diario (400): solo deben aplicarse 100
          { idempotencyKey: "match:002", delta: 250, reason: "match_reward" },
        ],
      },
      "vr"
    );
    assert.equal(r2.skippedDuplicateLedgerCount, 1);
    assert.equal(r2.merged.coinsBalance, DAILY_REWARD_COIN_CAP);
    assert.ok(r2.conflictsResolved.some((c) => c.startsWith("daily_coin_cap_clamped")));

    // Intento de compra superior al saldo -> rechazado sin saldo negativo
    const r3 = reconcileSyncPayload(
      r2.merged,
      {
        ledgerEvents: [
          { idempotencyKey: "buy:999", delta: -900, reason: "shop_purchase" },
        ],
      },
      "vr"
    );
    assert.equal(r3.merged.coinsBalance, DAILY_REWARD_COIN_CAP);
    assert.ok(r3.conflictsResolved.some((c) => c.startsWith("insufficient_balance_rejected")));
  });

  it("merges sets monotonically, records by max, match deltas idempotently, and validates equipped items", () => {
    const base = createInitialSyncedProgress();
    const r1 = reconcileSyncPayload(
      base,
      {
        sets: {
          compras: ["mesa:oro", "bola:saturno"],
          paddleSkinsUnlocked: ["carbono_pro"],
          achievements: { primera: 1700000000000 },
        },
        maxRecords: { bestStreak: 7, bestRally: 24 },
        matchDeltas: [{ matchUuid: "m-100", wonDelta: 1, acesDelta: 3, xpDelta: 120 }],
        equipped: {
          table: { value: "oro", updatedAt: "2026-12-20T12:00:00.000Z" },
          ball: { value: "no_comprada", updatedAt: "2026-12-20T12:00:00.000Z" },
        },
      },
      "vr"
    );

    assert.ok(r1.merged.compras.includes("mesa:oro"));
    assert.equal(r1.merged.bestStreak, 7);
    assert.equal(r1.merged.won, 1);
    assert.equal(r1.merged.equipped.table?.value, "oro");
    // Bola no desbloqueada debe rechazarse y mantenerse "blanca"
    assert.equal(r1.merged.equipped.ball?.value, "blanca");
    assert.ok(r1.conflictsResolved.includes("equipment_not_owned:ball:no_comprada"));

    // Reconciliación offline posterior con récord menor y mismo matchUuid
    const r2 = reconcileSyncPayload(
      r1.merged,
      {
        sets: { compras: ["mesa:neon"] },
        maxRecords: { bestStreak: 3, bestRally: 31 },
        matchDeltas: [{ matchUuid: "m-100", wonDelta: 1, xpDelta: 120 }],
      },
      "vr"
    );
    assert.deepEqual(
      new Set(r2.merged.compras),
      new Set(["mesa:oro", "bola:saturno", "mesa:neon"])
    );
    assert.equal(r2.merged.bestStreak, 7); // conserva máximo
    assert.equal(r2.merged.bestRally, 31); // sube al nuevo máximo
    assert.equal(r2.merged.won, 1); // no duplica matchUuid
  });
});
