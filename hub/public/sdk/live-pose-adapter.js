/**
 * CrazyPP Live 3D Broadcast — LivePoseAdapter (Read-Only Opt-In SDK para Meta Quest)
 *
 * - CERO modificaciones en PAL1 (physics_engine.js), reglas o simulación deportiva.
 * - Reutiliza los datos de tracking WebXR ya calculados por window.__PP_GAME.
 * - Cola acotada no bloqueante + degradación adaptativa (30 Hz -> 20 Hz -> 15 Hz).
 * - Si el servicio LIVE o la red fallan, la partida VR continúa 100% inalterada.
 * - Incluye benchmark A/B/C integrado: off | pose_only | pose_and_sport.
 */
(function (global) {
  "use strict";

  var TABLE_CZ = -1.6;
  var PADDLE_STYLES = {
    clasica: { rubberHex: "#d9383a", edgeHex: "#f5f5f4", gripHex: "#a16207" },
    fuego: { rubberHex: "#ef4444", edgeHex: "#f97316", gripHex: "#7c2d12" },
    hielo: { rubberHex: "#38bdf8", edgeHex: "#bae6fd", gripHex: "#0c4a6e" },
    oro: { rubberHex: "#eab308", edgeHex: "#fef08a", gripHex: "#713f12" },
    arcoiris: { rubberHex: "#ec4899", edgeHex: "#a855f7", gripHex: "#1e1b4b" },
    carbon: { rubberHex: "#18181b", edgeHex: "#35e0ff", gripHex: "#27272a" },
    neon: { rubberHex: "#22d3ee", edgeHex: "#f43f5e", gripHex: "#0f172a" },
    fantasma: { rubberHex: "#cbd5e1", edgeHex: "#67e8f9", gripHex: "#334155" },
    campeon: { rubberHex: "#ffd257", edgeHex: "#35e0ff", gripHex: "#172554" },
  };

  function q3(n) {
    return Math.round((Number(n) || 0) * 1000) / 1000;
  }

  function q4(n) {
    return Math.round((Number(n) || 0) * 10000) / 10000;
  }

  function readJson(key, fallback) {
    try {
      var raw = global.localStorage && global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function getGame() {
    return global.__PP_GAME || global.__pingpong || global.__game || null;
  }

  function buildManifestFromQuest(opts, game) {
    var slot = opts.slot === "B" ? "B" : "A";
    var avId = "basico";
    try {
      avId =
        (global.localStorage && global.localStorage.getItem("pp_avatar3d_mio")) ||
        "basico";
    } catch (_) {}
    if (avId !== "basico" && avId !== "female" && avId !== "maquina") {
      avId = "basico";
    }

    var train = readJson("ppxr_train_v1", {}) || {};
    var profile = readJson("pp_perfil_v1", {}) || {};
    var stats = readJson("ppxr_stats_v1", {}) || {};
    var skinId = typeof train.skin === "string" && PADDLE_STYLES[train.skin]
      ? train.skin
      : "clasica";
    var style = PADDLE_STYLES[skinId] || PADDLE_STYLES.clasica;

    var handedness = "right";
    if (game && Array.isArray(game.handOf) && typeof game.paddleHand === "number") {
      if (game.handOf[game.paddleHand] === "left") handedness = "left";
    }

    var modelUrl =
      avId === "female"
        ? "/assets/avatars/b_female.glb"
        : avId === "maquina"
          ? "/assets/models/maquina_hub.glb"
          : "/assets/avatars/basico.glb";

    return {
      manifestVersion: "1.0",
      playerId: opts.playerId || "quest_" + slot.toLowerCase(),
      displayName: opts.displayName || profile.nombre || "Jugador " + slot,
      clubTag: opts.clubTag || undefined,
      countryIso2: profile.pais || "ES",
      avatarId: avId,
      avatarVersion: "1.0",
      bodyVariant: avId === "female" ? "female" : avId === "maquina" ? "droid" : "male",
      rigVersion: "mixamo-65-v1",
      heightM: avId === "female" ? 1.68 : 1.78,
      handedness: handedness,
      outfit: {
        primaryHex: slot === "A" ? "#1d4ed8" : "#be123c",
        secondaryHex: "#0f172a",
        accentHex: slot === "A" ? "#35e0ff" : "#ffd257",
      },
      accessories: [],
      paddle: {
        skinId: skinId,
        modelUrl: "/assets/models/pala_pro.glb",
        rubberHex: style.rubberHex,
        edgeHex: style.edgeHex,
        gripHex: style.gripHex,
      },
      badges: {
        avatar2dId: profile.avatar || "b0",
        frameId: profile.marco || "m1",
        insigniaIds: Array.isArray(stats.ach) ? stats.ach.slice(0, 8) : [],
      },
      assets: {
        modelUrl: modelUrl,
        fallbackAvatarId: "basico",
      },
    };
  }

  function toCanonicalPos(v, slot) {
    var x = Number(v && v.x) || 0;
    var y = Number(v && v.y) || 0;
    var z = (Number(v && v.z) || 0) - TABLE_CZ;
    // Jugador A ocupa +Z mirando hacia -Z; Jugador B se refleja 180° en Y (-x, y, -z)
    if (slot === "B") {
      return [q3(-x), q3(y), q3(-z)];
    }
    return [q3(x), q3(y), q3(z)];
  }

  function toCanonicalQuat(q, slot) {
    var x = Number(q && q.x) || 0;
    var y = Number(q && q.y) || 0;
    var z = Number(q && q.z) || 0;
    var w = q && typeof q.w === "number" ? q.w : 1;
    if (slot === "B") {
      return [q4(-x), q4(y), q4(-z), q4(w)];
    }
    return [q4(x), q4(y), q4(z), q4(w)];
  }

  function inferAnimState(game, padVel) {
    var state = game && game.rules ? game.rules.state : "ready";
    if (state === "serve" || (game && game.tossed)) return "serve";
    var speed = padVel
      ? Math.sqrt(padVel.x * padVel.x + padVel.y * padVel.y + padVel.z * padVel.z)
      : 0;
    if (speed > 4.2) return "smash";
    if (speed > 1.6) {
      return padVel && padVel.x < 0 ? "backhand" : "forehand";
    }
    if (state === "rally") return "ready";
    return "idle";
  }

  function extractPose(game, slot, seq, startMs) {
    var cam = game.camera;
    var headP = toCanonicalPos(cam && cam.position, slot);
    var headQ = toCanonicalQuat(cam && cam.quaternion, slot);

    var g0 = game.grips && game.grips[0];
    var g1 = game.grips && game.grips[1];
    var handOf = Array.isArray(game.handOf) ? game.handOf : ["left", "right"];
    var leftIdx = handOf[0] === "left" ? 0 : 1;
    var rightIdx = 1 - leftIdx;
    var gLeft = game.grips && game.grips[leftIdx];
    var gRight = game.grips && game.grips[rightIdx];

    var padIdx = typeof game.paddleHand === "number" ? game.paddleHand : 1;
    var padMount = (game.paddleMounts && game.paddleMounts[padIdx]) || (game.grips && game.grips[padIdx]);
    var padSim = game.controllerPaddles && game.controllerPaddles[padIdx];

    var flags = 1; // HMD
    if (game.connected && game.connected[leftIdx]) flags |= 2;
    if (game.connected && game.connected[rightIdx]) flags |= 4;
    if (handOf[padIdx] === "left") flags |= 8;

    var leftP = toCanonicalPos((gLeft && gLeft.position) || { x: -0.25, y: 1.0, z: 1.35 }, slot);
    var leftQ = toCanonicalQuat(gLeft && gLeft.quaternion, slot);
    var rightP = toCanonicalPos((gRight && gRight.position) || { x: 0.25, y: 1.0, z: 1.35 }, slot);
    var rightQ = toCanonicalQuat(gRight && gRight.quaternion, slot);

    var padPosSrc = (padSim && padSim.pos) || (padMount && padMount.position) || (g1 && g1.position) || (g0 && g0.position);
    var padQuatSrc = (padSim && padSim.prevQuat) || (padMount && padMount.quaternion);
    var padP = toCanonicalPos(padPosSrc, slot);
    var padQ = toCanonicalQuat(padQuatSrc, slot);

    return {
      slot: slot,
      seq: seq,
      gameTimeMs: Math.max(0, Math.round(performance.now() - startMs)),
      flags: flags,
      head: headP.concat(headQ),
      leftHand: leftP.concat(leftQ),
      rightHand: rightP.concat(rightQ),
      paddle: padP.concat(padQ),
      animState: inferAnimState(game, padSim && padSim.vel),
    };
  }

  var activeSession = null;

  function attach(opts) {
    detach();
    var hubUrl = String(opts.hubUrl || "").replace(/\/$/, "");
    var matchId = String(opts.matchId || "live-demo");
    var slot = opts.slot === "B" ? "B" : "A";
    var mode = opts.mode || "pose_and_sport";
    var targetHz = Math.max(10, Math.min(30, Number(opts.targetHz) || 30));

    var state = {
      running: true,
      mode: mode,
      seq: 0,
      ballSeq: 0,
      evSeq: 0,
      startMs: performance.now(),
      inFlight: 0,
      currentHz: targetHz,
      timerId: null,
      lastManifestKey: "",
      lastScoreKey: "",
      pendingEvents: [],
      stats: {
        sentFrames: 0,
        droppedFrames: 0,
        bytesSent: 0,
        serializeSamplesUs: [],
        lastLatencyMs: 0,
      },
    };

    function publishManifestIfNeeded(game) {
      var manifest = buildManifestFromQuest(opts, game);
      var key = manifest.avatarId + "|" + manifest.paddle.skinId + "|" + manifest.handedness;
      if (key === state.lastManifestKey) return;
      state.lastManifestKey = key;
      try {
        fetch(hubUrl + "/api/live-broadcast/sessions/" + encodeURIComponent(matchId) + "/manifest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slot: slot, manifest: manifest }),
          keepalive: true,
        }).catch(function () {});
      } catch (_) {}
    }

    function tick() {
      if (!state.running) return;
      var game = getGame();
      if (!game) {
        scheduleNext();
        return;
      }

      if (state.mode === "off") {
        scheduleNext();
        return;
      }

      // Adaptación dinámica de frecuencia según FPS VR y congestión de red
      var fps = (global.__PP_PERF && global.__PP_PERF.fps) || 90;
      if (fps < 65 || state.stats.lastLatencyMs > 180) {
        state.currentHz = Math.min(targetHz, 15);
      } else if (fps < 70 || state.inFlight > 0) {
        state.currentHz = Math.min(targetHz, 20);
      } else {
        state.currentHz = targetHz;
      }

      // Cola acotada: si ya hay 2 peticiones en vuelo, descartamos la pose actual sin bloquear XR
      if (state.inFlight >= 2) {
        state.stats.droppedFrames += 1;
        scheduleNext();
        return;
      }

      publishManifestIfNeeded(game);

      var t0 = performance.now();
      state.seq += 1;
      var pose = extractPose(game, slot, state.seq, state.startMs);
      var payload = { poses: [pose] };

      if (state.mode === "pose_and_sport" && slot === "A") {
        var ball = game.ball;
        if (ball && ball.pos) {
          state.ballSeq += 1;
          var bp = toCanonicalPos(ball.pos, "A");
          var bv = ball.vel
            ? [q3(ball.vel.x), q3(ball.vel.y), q3(ball.vel.z)]
            : [0, 0, 0];
          payload.ball = {
            seq: state.ballSeq,
            gameTimeMs: pose.gameTimeMs,
            p: bp,
            v: bv,
            state: (game.rules && game.rules.state === "serve") ? "serve" : "rally",
          };
        }
        if (game.rules) {
          var sc = [Number(game.rules.scorePlayer) || 0, Number(game.rules.scoreAi) || 0];
          var gm = [Number(game.rules.gamesPlayer) || 0, Number(game.rules.gamesAi) || 0];
          payload.score = sc;
          payload.games = gm;
          payload.rally = Number(game.rules.rallyHits) || 0;
          payload.serverSlot = game.rules.server === "ai" ? "B" : "A";
          var scKey = sc[0] + "-" + sc[1];
          if (state.lastScoreKey && scKey !== state.lastScoreKey) {
            state.evSeq += 1;
            state.pendingEvents.push({
              eventId: matchId + "-pt-" + state.evSeq + "-" + scKey,
              gameTimeMs: pose.gameTimeMs,
              type: "point",
              score: sc,
              rally: payload.rally,
            });
          }
          state.lastScoreKey = scKey;
        }
        if (state.pendingEvents.length > 0) {
          payload.events = state.pendingEvents.splice(0, 8);
        }
      }

      var body = JSON.stringify(payload);
      var serUs = (performance.now() - t0) * 1000;
      state.stats.serializeSamplesUs.push(serUs);
      if (state.stats.serializeSamplesUs.length > 600) {
        state.stats.serializeSamplesUs.shift();
      }
      state.stats.bytesSent += body.length;
      state.stats.sentFrames += 1;

      state.inFlight += 1;
      var sendT0 = performance.now();
      fetch(hubUrl + "/api/live-broadcast/sessions/" + encodeURIComponent(matchId) + "/pose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
      })
        .then(function () {
          state.stats.lastLatencyMs = performance.now() - sendT0;
        })
        .catch(function () {
          // Silencioso: nunca interrumpe la partida VR
        })
        .finally(function () {
          state.inFlight = Math.max(0, state.inFlight - 1);
        });

      scheduleNext();
    }

    function scheduleNext() {
      if (!state.running) return;
      state.timerId = global.setTimeout(tick, Math.round(1000 / state.currentHz));
    }

    activeSession = {
      opts: opts,
      state: state,
      stop: function () {
        state.running = false;
        if (state.timerId !== null) {
          global.clearTimeout(state.timerId);
          state.timerId = null;
        }
      },
    };

    scheduleNext();
    return activeSession;
  }

  function detach() {
    if (activeSession) {
      activeSession.stop();
      activeSession = null;
    }
  }

  /**
   * Benchmark A/B/C en Meta Quest:
   *   mode: "off" | "pose_only" | "pose_and_sport"
   */
  function runBenchmark(mode, durationSec) {
    if (!activeSession) {
      return Promise.reject(new Error("Llama primero a CrazyPPLiveAdapter.attach(...)"));
    }
    var dur = Math.max(3, Math.min(120, Number(durationSec) || 15));
    var sess = activeSession;
    var prevMode = sess.state.mode;
    sess.state.mode = mode;

    var startBytes = sess.state.bytesSent;
    var startSent = sess.state.sentFrames;
    var startDropped = sess.state.droppedFrames;
    sess.state.serializeSamplesUs.length = 0;

    var fpsSamples = [];
    var cpuSamples = [];

    return new Promise(function (resolve) {
      var sampler = global.setInterval(function () {
        var fps = (global.__PP_PERF && Number(global.__PP_PERF.fps)) || 0;
        if (fps > 0) fpsSamples.push(fps);
        if (typeof global.__PP_XR_HZ === "function") {
          var xr = global.__PP_XR_HZ();
          if (xr && typeof xr.emaMs === "number") cpuSamples.push(xr.emaMs);
        }
      }, 250);

      global.setTimeout(function () {
        global.clearInterval(sampler);
        sess.state.mode = prevMode;

        var fpsAvg =
          fpsSamples.length > 0
            ? fpsSamples.reduce(function (a, b) { return a + b; }, 0) / fpsSamples.length
            : 0;
        var fpsMin = fpsSamples.length > 0 ? Math.min.apply(null, fpsSamples) : 0;
        var cpuAvg =
          cpuSamples.length > 0
            ? cpuSamples.reduce(function (a, b) { return a + b; }, 0) / cpuSamples.length
            : 0;

        var sers = sess.state.serializeSamplesUs.slice().sort(function (a, b) { return a - b; });
        var serAvg =
          sers.length > 0
            ? sers.reduce(function (a, b) { return a + b; }, 0) / sers.length
            : 0;
        var serP95 = sers.length > 0 ? sers[Math.floor(sers.length * 0.95)] : 0;
        var heapMb =
          performance && performance.memory
            ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10
            : 0;
        var bytesDelta = sess.state.bytesSent - startBytes;
        var kbps = Math.round(((bytesDelta * 8) / 1000 / dur) * 10) / 10;

        var report = {
          slot: sess.opts.slot === "B" ? "B" : "A",
          mode: mode,
          durationSec: dur,
          fpsAvg: Math.round(fpsAvg * 10) / 10,
          fpsMin: Math.round(fpsMin * 10) / 10,
          xrCpuWorkMsAvg: Math.round(cpuAvg * 100) / 100,
          serializeUsAvg: Math.round(serAvg),
          serializeUsP95: Math.round(serP95),
          heapUsedMb: heapMb,
          bandwidthKbps: kbps,
          sentFrames: sess.state.sentFrames - startSent,
          droppedFrames: sess.state.droppedFrames - startDropped,
        };

        var hubUrl = String(sess.opts.hubUrl || "").replace(/\/$/, "");
        var matchId = String(sess.opts.matchId || "live-demo");
        fetch(
          hubUrl + "/api/live-broadcast/sessions/" + encodeURIComponent(matchId) + "/benchmark",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(report),
          }
        ).catch(function () {});

        resolve(report);
      }, dur * 1000);
    });
  }

  global.CrazyPPLiveAdapter = {
    version: "1.0.0",
    attach: attach,
    detach: detach,
    runBenchmark: runBenchmark,
    status: function () {
      if (!activeSession) return { attached: false };
      return {
        attached: true,
        matchId: activeSession.opts.matchId,
        slot: activeSession.opts.slot,
        mode: activeSession.state.mode,
        currentHz: activeSession.state.currentHz,
        sentFrames: activeSession.state.stats.sentFrames,
        droppedFrames: activeSession.state.stats.droppedFrames,
      };
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
