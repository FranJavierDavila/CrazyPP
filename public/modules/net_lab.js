/* =====================================================================
 * CRAZY PING PONG · FASE P1 · NET LAB (Diagnóstico + Auto-Rival Red QA)
 * =====================================================================
 * Permite probar multijugador real en red TÚ SOLO con Quest 3 + Quest 2
 * (o Quest 3 + pestaña de PC):
 *   · ?netlab=1   → abre HUD diagnóstico en VR + barra compacta 2D.
 *   · ?netlab=bot → además arranca AUTO-RIVAL RED (saca y devuelve bolas
 *                   reales por la red y mueve su pala virtual).
 *   · FORO3D      → habilita el acceso con window.__PP_NETLAB.open().
 * Cero coste por frame cuando está inactivo. Zero-GC en tick().
 * ===================================================================== */
import * as THREE from 'three';

const SIM_PROFILES = [
  { delay: 0, jitter: 0, label: '0 ms' },
  { delay: 50, jitter: 10, label: '+50 ms (±10)' },
  { delay: 100, jitter: 20, label: '+100 ms (±20)' },
  { delay: 150, jitter: 30, label: '+150 ms (±30)' },
];

class NetLab {
  constructor() {
    this.active = false;
    this.botOn = false;
    this.simIdx = 0;
    this._built = false;
    this._ui = null;
    this._btnBot = null;
    this._btnSim = null;
    this._btnReset = null;
    this._vrMesh = null;
    this._vrCv = null;
    this._vrCtx = null;
    this._vrTex = null;
    this._paintAcc = 0;
    this._serveT = 0;
    this._hitCd = 0;
    this._botPhase = 0;
    this._tmpTarget = new THREE.Vector3();
    this._autoChecked = false;
    this._lastNameCheck = 0;
    window.__PP_NETLAB_DELAY_MS = 0;
    window.__PP_NETLAB_JITTER_MS = 0;
    this._applyQuery();
  }

  _applyQuery() {
    try {
      const sp = new URLSearchParams(window.location.search || '');
      const mode = sp.get('netlab');
      if (mode === '1' || mode === 'true') {
        this.active = true;
      } else if (mode === 'bot') {
        this.active = true;
        this.botOn = true;
      }
      const simMs = parseInt(sp.get('netsim') || '', 10);
      if (simMs > 0) {
        window.__PP_NETLAB_DELAY_MS = Math.min(300, simMs);
        window.__PP_NETLAB_JITTER_MS = Math.min(60, Math.round(simMs * 0.2));
      }
    } catch { /* sin location */ }
  }

  open(withBot) {
    this.active = true;
    if (withBot !== undefined) this.botOn = !!withBot;
    this._ensureUi();
    this._syncUi();
  }

  close() {
    this.active = false;
    this.botOn = false;
    if (this._ui) this._ui.style.display = 'none';
    if (this._vrMesh) this._vrMesh.visible = false;
  }

  toggleBot() {
    this.botOn = !this.botOn;
    this._serveT = 0;
    this._hitCd = 0;
    this._syncUi();
  }

  cycleSim() {
    this.simIdx = (this.simIdx + 1) % SIM_PROFILES.length;
    const p = SIM_PROFILES[this.simIdx];
    window.__PP_NETLAB_DELAY_MS = p.delay;
    window.__PP_NETLAB_JITTER_MS = p.jitter;
    this._syncUi();
  }

  resetStats(game) {
    const net = game && game.net;
    const st = net && net._stats;
    if (st) {
      st.corrNone = 0; st.corrSmooth = 0; st.corrSnap = 0;
      st.lastCorrCm = 0; st.maxCorrCm = 0;
      st.hitsRejected = 0; st.lastRejectReason = '';
      st.hits = 0; st.disputes = 0;
    }
    this._paintAcc = 9;
  }

  _ensureUi(game) {
    if (this._ui) {
      this._ui.style.display = 'flex';
      return;
    }
    try {
      const box = document.createElement('div');
      box.id = 'pp-netlab-bar';
      box.style.cssText =
        'position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;gap:8px;' +
        'padding:8px 10px;border-radius:12px;background:rgba(6,16,32,0.88);' +
        'border:1px solid rgba(56,189,248,0.65);font:700 12px system-ui,sans-serif;' +
        'color:#e2f2ff;align-items:center;box-shadow:0 4px 18px rgba(0,0,0,0.45);';

      const mkBtn = (txt, bg) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = txt;
        b.style.cssText =
          `cursor:pointer;border:1px solid rgba(125,211,252,0.55);border-radius:8px;` +
          `padding:6px 10px;font:800 11px system-ui,sans-serif;color:#fff;background:${bg};`;
        return b;
      };

      const lbl = document.createElement('span');
      lbl.textContent = 'NET LAB';
      lbl.style.color = '#38bdf8';

      this._btnBot = mkBtn('BOT QA: OFF', '#334155');
      this._btnBot.onclick = () => this.toggleBot();

      this._btnSim = mkBtn('PING SIM: 0 ms', '#0f4c81');
      this._btnSim.onclick = () => this.cycleSim();

      this._btnReset = mkBtn('RESET STATS', '#1e293b');
      this._btnReset.onclick = () => this.resetStats(this._lastGame || game);

      box.appendChild(lbl);
      box.appendChild(this._btnBot);
      box.appendChild(this._btnSim);
      box.appendChild(this._btnReset);
      document.body.appendChild(box);
      this._ui = box;
      this._syncUi();
    } catch { /* sin DOM */ }
  }

  _syncUi() {
    if (this._btnBot) {
      this._btnBot.textContent = this.botOn ? 'BOT QA: ON' : 'BOT QA: OFF';
      this._btnBot.style.background = this.botOn ? '#15803d' : '#334155';
    }
    if (this._btnSim) {
      const p = SIM_PROFILES[this.simIdx];
      this._btnSim.textContent = 'PING SIM: ' + p.label;
      this._btnSim.style.background = p.delay > 0 ? '#b45309' : '#0f4c81';
    }
  }

  _ensureVrPanel(game) {
    if (this._vrMesh || !game || !game.rig) return;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 320;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.51), mat);
    mesh.position.set(-1.58, 1.68, -1.62);
    mesh.rotation.y = 0.42;
    mesh.renderOrder = 68;
    game.rig.add(mesh);
    this._vrCv = cv;
    this._vrCtx = cv.getContext('2d');
    this._vrTex = tex;
    this._vrMesh = mesh;
  }

  _paintVr(game) {
    if (!this._vrCtx || !this._vrTex) return;
    const c = this._vrCtx;
    const net = game && game.net;
    const st = (net && net._stats) || {};
    const online = !!(net && net.online);
    const transport = !online ? 'OFFLINE'
      : net._p2p ? (net._tunnel ? 'P2P TUNEL' : 'P2P DC')
        : (net._tunnel ? 'WSS TUNEL' : 'SRV DC');
    const rtt = online && typeof net.pingMs === 'function' ? net.pingMs() : -1;
    const rttTxt = rtt >= 0 ? Math.round(rtt) + ' ms' : '--';
    const jit = online && net._clock ? Math.round(net._clock.jitter || 0) : 0;
    const hz = online ? (net._poseHz || 60) : 0;
    const sim = window.__PP_NETLAB_DELAY_MS || 0;
    const corr = `${st.corrNone || 0}/${st.corrSmooth || 0}/${st.corrSnap || 0}`;
    const rej = st.hitsRejected || 0;
    const rejR = st.lastRejectReason || '—';

    c.clearRect(0, 0, 512, 320);
    c.fillStyle = 'rgba(4, 14, 30, 0.90)';
    c.fillRect(4, 4, 504, 312);
    c.strokeStyle = this.botOn ? 'rgba(74, 222, 128, 0.9)' : 'rgba(56, 189, 248, 0.85)';
    c.lineWidth = 4;
    c.strokeRect(4, 4, 504, 312);

    c.textBaseline = 'middle';
    c.font = '900 22px system-ui, sans-serif';
    c.fillStyle = '#38bdf8';
    c.fillText('NET LAB · DIAGNÓSTICO P1', 22, 34);

    c.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    c.fillStyle = online ? '#4ade80' : '#94a3b8';
    c.fillText(`ESTADO: ${transport} · ${hz} Hz`, 22, 74);

    c.fillStyle = '#e2f2ff';
    c.fillText(`RTT: ${rttTxt} (jit ${jit} ms) · SIM +${sim} ms`, 22, 110);
    c.fillText(`HITS: ${st.hits || 0} · OWNER: ${(net && net.owner) || '—'}`, 22, 146);

    c.fillStyle = rej > 0 ? '#fca5a5' : '#cbd5e1';
    c.fillText(`RECHAZOS: ${rej} (${String(rejR).slice(0, 18)})`, 22, 182);

    c.fillStyle = '#fde047';
    c.fillText(`CORR n/s/x: ${corr}`, 22, 218);
    c.fillText(`ERR ult/max: ${st.lastCorrCm || 0} / ${st.maxCorrCm || 0} cm`, 22, 252);

    c.fillStyle = this.botOn ? '#4ade80' : '#94a3b8';
    c.fillText(`AUTO-RIVAL RED (QA): ${this.botOn ? 'ACTIVO' : 'OFF'}`, 22, 288);

    this._vrTex.needsUpdate = true;
  }

  _tickBot(game, dt) {
    if (!this.botOn || !game || !game.net || !game.net.online) return;
    const phys = window.PP_PHYS && window.PP_PHYS.api;
    if (!phys || typeof phys.computeShotVelocity !== 'function') return;
    const r = game.rules;
    const b = game.ball;
    if (!r || !b) return;
    const D = phys.DIMS || { tableTopY: 0.76, tableCenterZ: -1.6, tableHalfLength: 1.37, ballRadius: 0.02, maxBallSpeed: 18 };
    const topY = D.tableTopY || 0.76;
    const cz = D.tableCenterZ || -1.6;
    const hl = D.tableHalfLength || 1.37;
    const br = D.ballRadius || 0.02;
    this._botPhase += dt;
    if (this._hitCd > 0) this._hitCd -= dt;

    // Anima la pala virtual si no hay mandos XR activos (Quest 2 en mesa / PC)
    const presenting = !!(game.renderer && game.renderer.xr && game.renderer.xr.isPresenting);
    const pad = game.controllerPaddles && game.controllerPaddles[game.paddleHand];
    if (pad && !presenting) {
      pad.active = true;
      const tx = Math.max(-0.62, Math.min(0.62, r.state === 'rally' ? b.pos.x : Math.sin(this._botPhase * 1.4) * 0.25));
      const ty = Math.max(topY + 0.14, Math.min(topY + 0.52, r.state === 'rally' ? b.pos.y : topY + 0.28));
      const tz = cz + hl + 0.16;
      pad.pos.x += (tx - pad.pos.x) * Math.min(1, dt * 8);
      pad.pos.y += (ty - pad.pos.y) * Math.min(1, dt * 8);
      pad.pos.z += (tz - pad.pos.z) * Math.min(1, dt * 8);
    }

    // Saque automático cuando le toca al bot
    if (r.state === 'serve' && r.server === 'player') {
      this._serveT += dt;
      if (this._serveT >= 1.05) {
        this._serveT = 0;
        const sx = (Math.random() - 0.5) * 0.45;
        b.pos.set(sx, topY + 0.24, cz + hl - 0.12);
        this._tmpTarget.set((Math.random() - 0.5) * 0.72, topY + br, cz - 0.55 - Math.random() * 0.5);
        const vel = phys.computeShotVelocity(b.pos, this._tmpTarget, 0.72, D.maxBallSpeed || 18);
        b.vel.copy(vel);
        b.spin.set(0, (Math.random() - 0.5) * 18, 0);
        b.frozen = false;
        if (game.ballMesh) game.ballMesh.visible = true;
        r.beginServeRally('player');
        try { game.net.sendHit(true); } catch { /* */ }
        this._hitCd = 0.45;
      }
      return;
    }
    this._serveT = 0;

    // Devolución automática en rally
    if (r.state === 'rally' && this._hitCd <= 0 && !b.frozen) {
      const inBotHalf = b.pos.z > cz + 0.25 && b.vel.z > 0.25;
      const readyToHit = (r.validBounce || b.pos.z > cz + 1.05) && b.pos.y < topY + 0.90;
      if (inBotHalf && readyToHit) {
        this._hitCd = 0.42;
        this._tmpTarget.set((Math.random() - 0.5) * 0.92, topY + br, cz - 0.62 - Math.random() * 0.55);
        const flight = 0.58 + Math.random() * 0.18;
        const vel = phys.computeShotVelocity(b.pos, this._tmpTarget, flight, D.maxBallSpeed || 18);
        b.vel.copy(vel);
        b.spin.set((Math.random() - 0.5) * 20, 12 + Math.random() * 14, 0);
        if (typeof game.processIntents === 'function') {
          game.processIntents(r.registerPaddleHit('player'));
        }
        try { game.net.sendHit(false); } catch { /* */ }
      }
    }
  }

  tick(game, dt) {
    this._lastGame = game;
    // Detecta FORO3D una vez por segundo cuando no está activo
    if (!this.active) {
      if (!this._autoChecked) {
        this._lastNameCheck += dt;
        if (this._lastNameCheck > 1.2) {
          this._lastNameCheck = 0;
          try {
            if (typeof window.ppDebugMode === 'function' && window.ppDebugMode()) {
              this._autoChecked = true;
              this.open(false);
            }
          } catch { /* */ }
        }
      }
      return;
    }
    this._ensureUi(game);
    this._ensureVrPanel(game);
    if (this._vrMesh) {
      const showVr = !!(game && game.net && game.net.online);
      this._vrMesh.visible = showVr || this.botOn;
    }
    this._tickBot(game, dt);
    this._paintAcc += dt;
    if (this._paintAcc >= 0.25) {
      this._paintAcc = 0;
      this._paintVr(game);
    }
  }
}

window.__PP_NETLAB = new NetLab();
export default window.__PP_NETLAB;
