/**
 * CrazyPP Hub — Cliente Opt-In de Vinculación QR y Sincronización para CrazyPP VR
 * -------------------------------------------------------------------------------
 * Módulo autónomo (CERO dependencias con PAL1 / physics_engine.js).
 * Se activa solo bajo feature flag `window.PP_HUB_SYNC = true` y opera leyendo
 * el perfil local activo vía `window.__PP_PERFILES` y `window.__PP_LS_NATIVO`
 * sin modificar jamás los datos locales en modo offline ni vincular sin confirmación.
 */
(function (global) {
  "use strict";

  const DEVICE_FP_KEY = "pp_hub_device_fp_v1";
  const SYNC_TOKEN_PREFIX = "pp_hub_sync_tok_v1";

  function getNativeStorage() {
    return global.__PP_LS_NATIVO || global.localStorage;
  }

  function getOrCreateDeviceFingerprint() {
    const ls = getNativeStorage();
    let fp = ls.getItem(DEVICE_FP_KEY);
    if (!fp) {
      const arr = new Uint8Array(12);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(arr);
      } else {
        for (let i = 0; i < arr.length; i++) arr[i] = (Math.random() * 256) | 0;
      }
      fp =
        "dev-" +
        Array.from(arr)
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      ls.setItem(DEVICE_FP_KEY, fp);
    }
    return fp;
  }

  function getActiveSlotId() {
    const ls = getNativeStorage();
    return ls.getItem("pp_perfil_activo") || "pp1";
  }

  function readScopedJson(slotId, key, fallback) {
    const ls = getNativeStorage();
    try {
      const raw = ls.getItem(`${slotId}:${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function readLocalSnapshot(slotId) {
    const ls = getNativeStorage();
    const stats = readScopedJson(slotId, "ppxr_stats_v1", {});
    const train = readScopedJson(slotId, "ppxr_train_v1", {});
    const compras = readScopedJson(slotId, "pp_compras", []);
    const poderes = readScopedJson(slotId, "pp_poderes_v1", []);
    const displayName = ls.getItem(`${slotId}:pp_player_name`) || slotId;
    const legacyPid = ls.getItem(`${slotId}:pp_pid`) || "local-pid";

    return {
      localSlotId: slotId,
      legacyPid,
      displayName,
      snapshotSummary: {
        monedas: Number(stats.monedas || 0),
        xp: Number(stats.xp || 0),
        elo: Number(stats.elo || 1000),
        won: Number(stats.won || 0),
        lost: Number(stats.lost || 0),
        bestStreak: Number(stats.bestStreak || 0),
        bestRally: Number(stats.bestRally || 0),
        compras: Array.isArray(compras) ? compras : [],
        poderes: Array.isArray(poderes) ? poderes : [],
        paddleSkinsUnlocked: Array.isArray(train.unlocked) ? train.unlocked : ["clasica"],
      },
    };
  }

  function detectDeviceKind() {
    const ua = (global.navigator && global.navigator.userAgent) || "";
    if (/Quest 3/i.test(ua)) return "quest3";
    if (/Quest 2|OculusBrowser/i.test(ua)) return "quest2";
    if (/Mobi|Android/i.test(ua)) return "mobile";
    return "desktop";
  }

  function createHubSyncClient(hubOrigin) {
    const base = (hubOrigin || "https://crazypp.kendra.es").replace(/\/$/, "");

    return {
      async startQrLink() {
        const slotId = getActiveSlotId();
        if (slotId === "invitado") {
          throw new Error("El perfil invitado no puede vincularse a una cuenta global.");
        }
        const snap = readLocalSnapshot(slotId);
        const res = await fetch(`${base}/api/link/qr/create`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceFingerprint: getOrCreateDeviceFingerprint(),
            deviceKind: detectDeviceKind(),
            deviceLabel: detectDeviceKind() === "quest3" ? "Meta Quest 3" : "Visor CrazyPP",
            ...snap,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error creando código QR");
        return data; // { challengeId, code, qrUrl, expiresAt }
      },

      async pollQrStatus(challengeId) {
        const res = await fetch(
          `${base}/api/link/qr/status?challengeId=${encodeURIComponent(challengeId)}`
        );
        const data = await res.json();
        if (data.status === "confirmed" && data.deviceSyncToken) {
          const slotId = getActiveSlotId();
          getNativeStorage().setItem(`${slotId}:${SYNC_TOKEN_PREFIX}`, data.deviceSyncToken);
        }
        return data;
      },

      async syncNow(extraDeltas) {
        const slotId = getActiveSlotId();
        const token = getNativeStorage().getItem(`${slotId}:${SYNC_TOKEN_PREFIX}`);
        if (!token) return { ok: false, reason: "not_linked" };

        const snap = readLocalSnapshot(slotId);
        const payload = {
          maxRecords: {
            bestStreak: snap.snapshotSummary.bestStreak,
            bestRally: snap.snapshotSummary.bestRally,
          },
          sets: {
            compras: snap.snapshotSummary.compras,
            poderes: snap.snapshotSummary.poderes,
            paddleSkinsUnlocked: snap.snapshotSummary.paddleSkinsUnlocked,
          },
          ...(extraDeltas || {}),
        };

        const res = await fetch(`${base}/api/sync/push`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-device-sync-token": token,
          },
          body: JSON.stringify(payload),
        });
        return res.json();
      },

      async sendPresenceHeartbeat(status, clubId) {
        const slotId = getActiveSlotId();
        const token = getNativeStorage().getItem(`${slotId}:${SYNC_TOKEN_PREFIX}`);
        if (!token) return { ok: false, reason: "not_linked" };
        const res = await fetch(`${base}/api/presence/heartbeat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-device-sync-token": token,
          },
          body: JSON.stringify({ status: status || "vr", clubId }),
        });
        return res.json();
      },

      async listClubMessages(clubSlug, channel) {
        const slotId = getActiveSlotId();
        const token = getNativeStorage().getItem(`${slotId}:${SYNC_TOKEN_PREFIX}`);
        if (!token) return { ok: false, reason: "not_linked" };
        const res = await fetch(
          `${base}/api/clubs/${encodeURIComponent(clubSlug)}/messages?channel=${encodeURIComponent(channel || "general")}`,
          { headers: { "x-device-sync-token": token } }
        );
        return res.json();
      },

      async sendClubMessage(clubSlug, text, channel) {
        const slotId = getActiveSlotId();
        const token = getNativeStorage().getItem(`${slotId}:${SYNC_TOKEN_PREFIX}`);
        if (!token) return { ok: false, reason: "not_linked" };
        const res = await fetch(
          `${base}/api/clubs/${encodeURIComponent(clubSlug)}/messages`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-device-sync-token": token,
            },
            body: JSON.stringify({
              text,
              channel: channel || "general",
              clientSource: "vr",
            }),
          }
        );
        return res.json();
      },

      /**
       * Grabador no invasivo de repeticiones 30 Hz (0 cambios en PAL1).
       * Compatible con el gancho read-only `window.__PP_LIVE`.
       */
      createReplayRecorder(meta) {
        const frames = [];
        const events = [];
        const t0 = Date.now();
        let lastFrameAt = 0;

        return {
          recordFrame(ballPos, p1Pos, p2Pos) {
            const now = Date.now();
            if (now - lastFrameAt < 33 || frames.length >= 15000) return;
            lastFrameAt = now;
            const r = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
            frames.push([
              now - t0,
              r(ballPos.x),
              r(ballPos.y),
              r(ballPos.z),
              r(p1Pos.x),
              r(p1Pos.y),
              r(p1Pos.z),
              r(p2Pos.x),
              r(p2Pos.y),
              r(p2Pos.z),
            ]);
          },
          recordEvent(ev) {
            if (events.length >= 3000) return;
            events.push({ ...ev, tMs: Date.now() - t0 });
          },
          buildPayload(finalScore) {
            return {
              title: (meta && meta.title) || "Partida CrazyPP VR",
              origin: "vr_match",
              engineVersion: (global.__PP_VERSION || "3.16.0-AUD18"),
              physicsVersion: "FIS7-PAL1",
              playerA: (meta && meta.playerA) || "Jugador A",
              playerB: (meta && meta.playerB) || "Rival",
              finalScore: finalScore || [0, 0],
              isPublic: true,
              frames,
              events,
            };
          },
        };
      },

      async uploadReplay(replayPayload) {
        const slotId = getActiveSlotId();
        const token = getNativeStorage().getItem(`${slotId}:${SYNC_TOKEN_PREFIX}`);
        if (!token) return { ok: false, reason: "not_linked" };
        const res = await fetch(`${base}/api/replays`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-device-sync-token": token,
          },
          body: JSON.stringify(replayPayload),
        });
        return res.json();
      },
    };
  }

  global.PP_HUB_SYNC_SDK = { createHubSyncClient };
})(typeof window !== "undefined" ? window : globalThis);
