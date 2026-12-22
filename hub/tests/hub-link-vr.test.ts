import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildQrMatrix } from "../src/lib/qr-matrix";

test("buildQrMatrix produces a valid square QR matrix with 0/1 modules", () => {
  const m = buildQrMatrix("https://crazypp.kendra.es/link?code=ABC123");
  assert.ok(m.size >= 21);
  assert.equal(m.rows.length, m.size);
  for (const row of m.rows) {
    assert.equal(row.length, m.size);
    assert.match(row, /^[01]+$/);
  }
});

test("VR hub_link_sync.js enforces guest block, QR flow, offline queue, sync reconciliation, and safe unlink", async () => {
  const storageMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
    setItem: (k: string, v: string) => {
      storageMap.set(k, String(v));
    },
    removeItem: (k: string) => {
      storageMap.delete(k);
    },
  };

  let activeProfile: { id: string; nombre: string; invitado?: boolean } = {
    id: "ppinv",
    nombre: "Invitado",
    invitado: true,
  };

  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevStorage = (globalThis as Record<string, unknown>).localStorage;
  const prevFetch = globalThis.fetch;

  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  (globalThis as Record<string, unknown>).window = {
    PP_HUB_URL: "https://crazypp.kendra.es",
    location: { origin: "https://crazypp.kendra.es" },
    __PP_PERFILES: { actual: () => activeProfile },
    __TLang: () => "es",
  };

  const moduleUrl = pathToFileURL(
    path.resolve(process.cwd(), "..", "public", "modules", "hub_link_sync.js")
  ).href;
  const mod = (await import(moduleUrl)) as {
    createHubLinkController: () => {
      isLinked: () => boolean;
      getPending: () => { ledgerEvents: unknown[]; matchDeltas: unknown[] };
      startQr: (g: unknown) => Promise<{ ok: boolean; error?: string; qr?: { code: string } }>;
      pollQrStatus: (g: unknown) => Promise<void>;
      syncNow: (g: unknown, opts?: { silent?: boolean }) => Promise<{ ok: boolean; offline?: boolean }>;
      onMatchRecorded: (win: boolean, diff: string, modo: string, mon: number, xp: number) => void;
      unlink: (g: unknown) => { ok: boolean; armed?: boolean; unlinked?: boolean };
    };
  };

  const mockGame = {
    menuPage: "hublink",
    drawMenu: () => {},
    stats: {
      data: {
        monedas: 150,
        xp: 320,
        elo: 1120,
        won: 5,
        lost: 2,
        bestStreak: 3,
        bestRally: 14,
        ach: { primera: 1 },
      },
      save: () => {},
    },
  };

  let pushCalls = 0;
  let simulateOffline = false;
  globalThis.fetch = (async (input: string | URL) => {
    const url = String(input);
    if (simulateOffline) throw new Error("network down");
    if (url.endsWith("/api/link/qr/create")) {
      return new Response(
        JSON.stringify({
          ok: true,
          challengeId: "ch_1",
          code: "A7K9M2",
          qrUrl: "https://crazypp.kendra.es/link?code=A7K9M2",
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
          qrMatrix: buildQrMatrix("https://crazypp.kendra.es/link?code=A7K9M2"),
        }),
        { status: 201 }
      );
    }
    if (url.includes("/api/link/qr/status")) {
      return new Response(
        JSON.stringify({
          ok: true,
          status: "confirmed",
          linkId: "lnk_1",
          deviceSyncToken: "devtok_secret_123",
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
        }),
        { status: 200 }
      );
    }
    if (url.endsWith("/api/sync/push")) {
      pushCalls += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          syncSeq: pushCalls,
          coinsBalance: 220,
          state: {
            won: 6,
            lost: 2,
            xp: 400,
            bestStreak: 4,
            bestRally: 18,
            coinsBalance: 220,
            compras: ["pala_oro"],
            poderes: ["fuego"],
          },
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const ctrl = mod.createHubLinkController();

    // 1. Guest profile MUST be rejected
    const guestRes = await ctrl.startQr(mockGame);
    assert.equal(guestRes.ok, false);
    assert.equal(guestRes.error, "guest_profile");

    // 2. Local profile pp1 creates QR and confirms via polling -> auto-syncs
    activeProfile = { id: "pp1", nombre: "Carlos", invitado: false };
    const qrRes = await ctrl.startQr(mockGame);
    assert.equal(qrRes.ok, true);
    assert.equal(qrRes.qr?.code, "A7K9M2");

    await ctrl.pollQrStatus(mockGame);
    assert.equal(ctrl.isLinked(), true);
    assert.equal(pushCalls, 1);
    assert.equal(mockGame.stats.data.monedas, 220);
    assert.equal(mockGame.stats.data.won, 6);
    assert.equal(mockGame.stats.data.bestRally, 18);

    // 3. Offline match queues delta & flushes on reconnect
    simulateOffline = true;
    ctrl.onMatchRecorded(true, "hard", "ia", 30, 50);
    assert.equal(ctrl.getPending().matchDeltas.length, 1);
    assert.equal(ctrl.getPending().ledgerEvents.length, 1);

    const offRes = await ctrl.syncNow(mockGame, { silent: true });
    assert.equal(offRes.ok, false);
    assert.equal(offRes.offline, true);
    assert.equal(ctrl.getPending().matchDeltas.length, 1);

    simulateOffline = false;
    const onRes = await ctrl.syncNow(mockGame, { silent: true });
    assert.equal(onRes.ok, true);
    assert.equal(ctrl.getPending().matchDeltas.length, 0);

    // 4. Two-tap unlink preserves 100% of local progress
    const arm = ctrl.unlink(mockGame);
    assert.equal(arm.armed, true);
    assert.equal(ctrl.isLinked(), true);

    const done = ctrl.unlink(mockGame);
    assert.equal(done.unlinked, true);
    assert.equal(ctrl.isLinked(), false);
    assert.equal(mockGame.stats.data.monedas, 220);
    assert.equal(mockGame.stats.data.won, 6);
  } finally {
    globalThis.fetch = prevFetch;
    (globalThis as Record<string, unknown>).window = prevWindow;
    (globalThis as Record<string, unknown>).localStorage = prevStorage;
  }
});
