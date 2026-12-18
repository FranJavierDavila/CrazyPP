
/* =====================================================================
 * MÓDULO LIVE-TV (rama experimental exp/live-tv) · window.__PP_LIVE
 * ---------------------------------------------------------------------
 * EXTERNO al núcleo: solo LEE window.__pingpong. La sala publica su
 * partida como CANAL DE TV (relay :3004 vía gateway, path /live/socket.io)
 * y cualquier navegador sin visor la ve en /tv.html como espectador.
 *   · Estado continuo ~30 Hz (un emit cada 33 ms — coste nulo en Quest).
 *   · Eventos discretos: hit / bounce / net / point / serve / match-end.
 *   · Convención de coordenadas del canal: X lateral, Y altura de mundo
 *     (tapa de mesa 0,76 m), Z CENTRADO EN LA MESA (centroZ -1,6 restado;
 *     el anfitrión queda en +z).
 * El módulo jamás escribe en el juego: lectura + emisión, nada más.
 * ===================================================================== */
(function () {
  'use strict';
  if (window.__PP_LIVE) return;

  // Relay alternativo para despliegues propios: index.html?relay=http://IP:3004
  // (o localStorage.ppLiveRelay). Vacío = misma origin (sandbox: gateway :3004).
  const RELAY = (() => {
    try {
      return (new URLSearchParams(location.search).get('relay') || localStorage.getItem('ppLiveRelay') || '').trim().replace(/\/+$/, '');
    } catch (e) { return ''; }
  })();
  const PATH = '/live/socket.io';
  const HZ_MS = 33;                       // ~30 Hz
  const CZ = -1.6;                        // centro de mesa del mundo del juego
  const MATCH_ID = 'pp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

  let sock = null, publicado = false, matchOver = false, forzado = false;
  let ultimoEnvio = 0, seq = 0, viewers = 0;
  let ultimaMeta = null;
  let badgeDom = null, vrTex = null, vrCtx = null, vrMesh = null;
  const _vec = { x: 0, y: 0, z: 0 }, _qua = [0, 0, 0, 1];

  // Con relay alternativo, los enlaces a la TV (overlay) heredan ?relay=…
  if (RELAY) {
    document.addEventListener('click', (ev) => {
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href*="tv.html"]') : null;
      if (!a || a.href.indexOf('relay=') !== -1) return;
      try { const u = new URL(a.href); u.searchParams.set('relay', RELAY); a.href = String(u); } catch (e) { /* */ }
    }, true);
  }

  function conn() {
    if (sock) return sock;
    if (typeof io !== 'function') return null;   // vendor no cargó: sin TV, sin errores
    try {
      // La query XTransformPort va en la OPCIÓN query: engine.io no la
      // propaga a la URL del WebSocket si solo va en la URI (el upgrade
      // quedaría colgado en el proxy). Con RELAY propio la conexión va
      // directa y sin esa query.
      sock = io(RELAY || '/', {
        path: PATH,
        query: RELAY ? {} : { XTransformPort: '3004' },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
      });
      sock.on('viewers', (n) => { viewers = n; pintaBadges(); });
      sock.on('connect', () => {                  // reconexión: re-publica el canal
        if (publicado && ultimaMeta) sock.emit('publish', { matchId: MATCH_ID, meta: ultimaMeta });
      });
    } catch (e) { sock = null; }
    return sock;
  }

  function meta(g) {
    const r = g.rules || {};
    const champ = r.state === 'champtest' || r.state === 'duelo';
    const online = g.net && g.net.online;
    const modo = g.mode === 'survival' ? 'survival' : (champ ? 'championship' : 'match');
    const nombre = modo === 'survival' ? 'Supervivencia en directo'
      : modo === 'championship' ? ('Campeonato · ' + (r.oppLabel || 'Rival'))
        : (online ? 'P2P en directo' : 'Partido en directo');
    return { name: nombre, p1: 'Anfitrión', p2: online ? 'Invitado' : (r.oppLabel || 'CPU'), mode: modo };
  }

  function publicar(g) {
    const s = conn(); if (!s) return;
    ultimaMeta = meta(g);
    s.emit('publish', { matchId: MATCH_ID, meta: ultimaMeta });
    publicado = true; matchOver = false; viewers = 0;
    creaBadges(g); pintaBadges();
  }

  function detener(motivo, winner) {
    if (publicado && sock) {
      if (motivo === 'fin') sock.emit('event', MATCH_ID, { type: 'match-end', winner: winner || 1 });
      else sock.emit('unpublish');
    }
    publicado = false; viewers = 0; pintaBadges();
  }

  /* ─── sellos «EN VIVO»: 2D (DOM) y VR (plano con canvas) ─── */
  function creaBadges(g) {
    if (!badgeDom) {
      badgeDom = document.createElement('div');
      badgeDom.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:60;display:none;'
        + 'align-items:center;gap:8px;background:rgba(224,32,32,.92);color:#fff;'
        + 'font:700 12.5px system-ui,sans-serif;letter-spacing:.1em;border-radius:9px;'
        + 'padding:7px 12px;box-shadow:0 4px 18px rgba(224,32,32,.4);pointer-events:none;';
      badgeDom.innerHTML = '<span style="width:8px;height:8px;border-radius:50%;background:#fff;display:inline-block;"></span>EN VIVO · <span id="ppLiveViewers">0</span> 👁 · CRAZY TV';
      document.body.appendChild(badgeDom);
    }
    if (!vrMesh && g && g.rig) {
      try {
        const cv = document.createElement('canvas');
        cv.width = 512; cv.height = 120;
        vrCtx = cv.getContext('2d');
        // Plano con material de canvas: se construye con el THREE interno del juego
        const T = Object.getPrototypeOf(g.scene).constructor;   // THREE.Scene → THREE
        vrTex = new T.CanvasTexture(cv);
        const mat = new T.MeshBasicMaterial({ map: vrTex, transparent: true, depthWrite: false });
        const geo = new T.PlaneGeometry(0.56, 0.13);
        vrMesh = new T.Mesh(geo, mat);
        vrMesh.position.set(0, 1.44, CZ - 1.28);
        vrMesh.visible = false;
        g.rig.add(vrMesh);
      } catch (e) { vrMesh = null; }
    }
  }

  function pintaBadges() {
    if (badgeDom) {
      badgeDom.style.display = publicado ? 'flex' : 'none';
      const v = document.getElementById('ppLiveViewers');
      if (v) v.textContent = String(viewers);
    }
    if (vrCtx) {
      vrCtx.clearRect(0, 0, 512, 120);
      vrCtx.fillStyle = 'rgba(224,32,32,0.92)';
      vrCtx.beginPath();
      vrCtx.roundRect ? vrCtx.roundRect(0, 0, 512, 120, 26) : vrCtx.rect(0, 0, 512, 120);
      vrCtx.fill();
      vrCtx.fillStyle = '#fff';
      vrCtx.beginPath(); vrCtx.arc(52, 60, 17, 0, Math.PI * 2); vrCtx.fill();
      vrCtx.font = '700 46px system-ui, sans-serif';
      vrCtx.fillText('EN VIVO', 92, 76);
      vrCtx.font = '600 34px system-ui, sans-serif';
      vrCtx.fillStyle = '#ffd8d8';
      vrCtx.fillText(viewers + ' espectador' + (viewers === 1 ? '' : 'es'), 330, 74);
      if (vrTex) vrTex.needsUpdate = true;
    }
    if (vrMesh) vrMesh.visible = publicado;
  }

  /* ─── poses sin THREE: cuaternión desde la matrixWorld (column-major) ─── */
  function quatDeMatriz(e) {
    const m11 = e[0], m12 = e[4], m13 = e[8];
    const m21 = e[1], m22 = e[5], m23 = e[9];
    const m31 = e[2], m32 = e[6], m33 = e[10];
    const tr = m11 + m22 + m33;
    let x, y, z, w;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; x = (m32 - m23) / s; y = (m13 - m31) / s; z = (m21 - m12) / s; w = 0.25 * s; }
    else if (m11 > m22 && m11 > m33) { const s = Math.sqrt(1 + m11 - m22 - m33) * 2; x = 0.25 * s; y = (m12 + m21) / s; z = (m13 + m31) / s; w = (m32 - m23) / s; }
    else if (m22 > m33) { const s = Math.sqrt(1 + m22 - m11 - m33) * 2; x = (m12 + m21) / s; y = 0.25 * s; z = (m23 + m32) / s; w = (m13 - m31) / s; }
    else { const s = Math.sqrt(1 + m33 - m11 - m22) * 2; x = (m13 + m31) / s; y = (m23 + m32) / s; z = 0.25 * s; w = (m21 - m12) / s; }
    return [x, y, z, w];
  }
  function poseDe(obj) {
    const e = obj.matrixWorld.elements;   // matrixWorld del frame anterior: 1 frame de eco a 30 Hz, invisible
    return { p: [e[12], e[13], e[14]], q: quatDeMatriz(e) };
  }
  function poseDeSim(p) {                 // PaddleSim: base normal/right/up + pos
    const e = [
      p.right.x, p.right.y, p.right.z, 0,
      p.up.x, p.up.y, p.up.z, 0,
      p.normal.x, p.normal.y, p.normal.z, 0,
      p.pos.x, p.pos.y, p.pos.z, 1,
    ];
    return { p: [p.pos.x, p.pos.y, p.pos.z], q: quatDeMatriz(e) };
  }

  function snapshot(g) {
    const b = g.ball;
    const presenting = g.renderer && g.renderer.xr && g.renderer.xr.isPresenting;
    let p1;
    try {
      p1 = (presenting && g.paddleMounts && g.paddleMounts[g.paddleHand])
        ? poseDe(g.paddleMounts[g.paddleHand])
        : poseDeSim(g.controllerPaddles[g.paddleHand]);
    } catch (e) { p1 = { p: [0, 1, 1], q: [0, 0, 0, 1] }; }
    let p2;
    try {
      const m2 = (g.aiPaddleMesh && g.aiPaddleMesh.visible) ? g.aiPaddleMesh : g.demoPaddleMesh;
      p2 = m2 ? poseDe(m2) : { p: [0, 1, -1.6], q: [0, 0, 0, 1] };
    } catch (e) { p2 = { p: [0, 1, -1.6], q: [0, 0, 0, 1] }; }
    const r = g.rules;
    return {
      seq: seq++,
      ball: { p: [b.pos.x, b.pos.y, b.pos.z - CZ], v: [b.vel.x, b.vel.y, b.vel.z] },
      p1: { p: [p1.p[0], p1.p[1], p1.p[2] - CZ], q: p1.q },
      p2: { p: [p2.p[0], p2.p[1], p2.p[2] - CZ], q: p2.q },
      score: [r.scorePlayer, r.scoreAi],
      serving: r.server === 'player' ? 0 : 1,
      rally: r.rallyHits || 0,
      state: r.state,
    };
  }

  window.__PP_LIVE = {
    /** tap del bucle: política de publicación + estado 30 Hz + eventos de física */
    frame(g, now) {
      const r = g.rules; if (!r) return;
      const presenting = g.renderer && g.renderer.xr && g.renderer.xr.isPresenting;
      const jugando = presenting || (g.net && g.net.online) || window.__pp2DPlay === true;
      if (!forzado) {
        if (jugando && !publicado && !matchOver) publicar(g);
        else if (!jugando && publicado) detener('salida');       // fin de sesión VR
      }
      if (!publicado || !sock) return;

      // eventos de física del frame anterior (el núcleo los vacía en la física)
      const evs = g.events || [];
      for (const e of evs) {
        if (!e || e.__live) continue;
        e.__live = true;
        if (e.type === 'paddle') sock.emit('event', MATCH_ID, { type: 'hit', side: e.who === 'player' ? 1 : 2, speedKmh: Math.round((g.ball.vel ? g.ball.vel.length() : 0) * 3.6) });
        else if (e.type === 'table') sock.emit('event', MATCH_ID, { type: 'bounce', side: 'table' });
        else if (e.type === 'net') sock.emit('event', MATCH_ID, { type: 'net' });
      }

      // estado continuo a ritmo fijo
      if (now - ultimoEnvio < HZ_MS / 1000) return;
      ultimoEnvio = now;
      try { sock.emit('state', MATCH_ID, snapshot(g)); } catch { /* */ }
    },

    /** tap del árbitro: point / serve / game-over */
    onIntents(intents) {
      if (!publicado || !sock || !intents || !intents.length) return;
      let g = null;
      try { g = window.__pingpong; } catch { /* */ }
      for (const it of intents) {
        if (it.type === 'point') {
          sock.emit('event', MATCH_ID, {
            type: 'point',
            scorer: it.winner === 'player' ? 1 : 2,
            score: g ? [g.rules.scorePlayer, g.rules.scoreAi] : [0, 0],
          });
        } else if (it.type === 'serve') {
          sock.emit('event', MATCH_ID, { type: 'serve', server: it.server === 'player' ? 0 : 1 });
        } else if (it.type === 'game-over') {
          matchOver = true;
          detener('fin', it.winner === 'player' ? 1 : 2);
        }
      }
    },

    /** QA / demo: publica un canal manual (window.__PP_LIVE.forcePublish('Mi canal')) */
    forcePublish(nombre) {
      const g = window.__pingpong;
      if (!g) return false;
      if (nombre) ultimaMeta = Object.assign(meta(g), { name: nombre });
      forzado = true;
      publicar(g);
      return true;
    },
    forceStop() { forzado = false; detener('salida'); return true; },
  };
})();
