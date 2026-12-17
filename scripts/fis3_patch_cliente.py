#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIS3 · DIMS softNet en c02_cfg_escena.js y public/game.html (BYTE-IDÉNTICOS)
+ visual de red blanda en public/game.html (malla, onda, hooks, kill-switch)."""
import sys
from pathlib import Path

C02 = Path('/tmp/cp8/src/game/core/c02_cfg_escena.js')
GAME = Path('/tmp/cp8/public/game.html')

SOFT_NET_DIMS = """  paddlePerks: 1,           // PALAS CON CARÁCTER: las skins del entrenamiento
                            // modulan la goma del jugador (0 = todas neutras)
  // --- FIS3 · RED BLANDA / CINTA VIBRANTE (opcional) --------------------
  // 1 = la tela CEDE al impacto (absorción local en collideNet + meneo
  // visual breve de la malla y su cinta en el cliente). 0 = red de siempre
  // AL INSTANTE (byte a byte, coste cero). Kill-switch en vivo:
  // window.__PP_SET_SOFT_NET(0).
  softNet: 1,"""

# ── c02 ──────────────────────────────────────────────────────────────────
t = C02.read_text(encoding='utf-8')
a = """  paddlePerks: 1,           // PALAS CON CARÁCTER: las skins del entrenamiento
                            // modulan la goma del jugador (0 = todas neutras)"""
if t.count(a) != 1: sys.exit(f'FALLO c02 ancla paddlePerks: {t.count(a)}')
t = t.replace(a, SOFT_NET_DIMS, 1)
C02.write_text(t, encoding='utf-8')
print('OK c02_cfg_escena.js · softNet añadido')

# ── game.html ────────────────────────────────────────────────────────────
g = GAME.read_text(encoding='utf-8')
orig_len = len(g)

# 1) DIMS (byte-idéntico a c02)
if g.count(a) != 1: sys.exit(f'FALLO game DIMS ancla: {g.count(a)}')
g = g.replace(a, SOFT_NET_DIMS, 1)

# 2) malla de la red: retícula fina + instantánea base + esfera con holgura
a2 = """  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(DIMS.netHalfWidth * 2, DIMS.netTopY - topY),
    new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.05 }),
  );"""
b2 = """  // FIS3 · RED BLANDA: retícula fina (29×11 = 319 vértices, UN draw call)
  // para poder doblar la tela localmente en el cliente. Sin onda viva la
  // malla queda PLANA (offsets 0) — mismo aspecto, coste ~0.
  const netMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(DIMS.netHalfWidth * 2, DIMS.netTopY - topY, 28, 10),
    new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.05 }),
  );
  netMesh.userData.redBase = netMesh.geometry.attributes.position.array.slice();
  netMesh.userData.redW = DIMS.netHalfWidth * 2;
  netMesh.userData.redH0 = DIMS.netTopY - topY;
  // esfera de recorte con holgura para el meneo (≤2 cm) — sin recalcular por frame
  netMesh.geometry.computeBoundingSphere();
  netMesh.geometry.boundingSphere.radius += 0.06;"""
if g.count(a2) != 1: sys.exit(f'FALLO game netMesh ancla: {g.count(a2)}')
g = g.replace(a2, b2, 1)

# 3) métodos _redSoftPulse/_redSoftTick tras _redFxVis
a3 = """  _redFxVis(vis) {
    this._redFxOn = vis;
    const fx = this._redFx;
    if (!fx) return;
    fx.cuerpo.visible = vis;
    fx.riel.visible = vis;
    fx.riel.userData.vida = vis ? 1 : 0;
    if (!vis) {
      for (const a of fx.arcos) { a.userData.vida = 0; a.visible = false; }
      fx.riel.material.opacity = 0;
      fx.cuerpo.material.opacity = RED_BODY_OP;
    }
  }"""
b3 = a3 + """

  /* ====================================================================
   *  FIS3 · RED BLANDA — respuesta visual económica (sólo DIMS.softNet).
   *  El evento 'net' con flexImpulse arma UNA onda amortiguada local: la
   *  malla (319 vértices, una geometría) se dobla alrededor del punto de
   *  impacto con decaimiento rápido (~160 ms) y la cinta hace un vaivén Z
   *  breve. SIN física de tela, SIN nodos, SIN asignaciones por frame
   *  (los arrays base viven en userData): coste nulo con la red quieta.
   *  El eje X local == X mundo (sin rotación, scale.x 1); la altura vive
   *  en scale.y (relayout) — la forma base nunca cambia.
   *  ==================================================================== */
  _redSoftPulse(e) {
    if (!(DIMS.softNet >= 0.5) || !e || !e.flexImpulse) return;
    const g = this.tableGroup;
    if (!g) return;
    let net = null, band = null;
    for (const m of g.children) {
      if (m.name === 'ppTableNet') net = m;
      else if (m.name === 'ppTableBand') band = m;
    }
    if (!net || !net.userData || !net.userData.redBase) return;
    const st = this._redSoftState ||
      (this._redSoftState = { t: -1, x: 0, amp: 0, dir: 1, tape: 0, net: null, band: null });
    st.net = net; st.band = band;
    st.x = e.point ? e.point.x : (e.pos ? e.pos.x : 0);
    st.amp = Math.max(st.t > 0 ? st.amp : 0, e.flexImpulse * 0.02);  // 2 cm máx
    st.dir = e.dirZ || 1;
    st.tape = e.isTape ? 1 : 0;
    if (st.t < 0) st.t = 0;
  }
  _redSoftTick(dt) {
    const st = this._redSoftState;
    if (!st || st.t < 0 || !st.net) return;
    const pos = st.net.geometry.attributes.position;
    const base = st.net.userData.redBase;
    const h0 = st.net.userData.redH0 || 0.1525;
    st.t += dt;
    if (st.t >= 0.22) {
      // reposo EXACTO: la malla vuelve a su forma plana original
      pos.array.set(base);
      pos.needsUpdate = true;
      if (st.band) st.band.position.z = DIMS.tableCenterZ;
      st.t = -1; st.amp = 0;
      return;
    }
    const env = Math.exp(-st.t * 16) * Math.sin(st.t * 55);
    const sig2 = 0.055;   // σ² del foco gaussiano (~±14 cm de tela viva)
    for (let i = 0, nV = pos.count; i < nV; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1];
      const dx = bx - st.x;
      const fall = Math.exp(-dx * dx / sig2);
      // la abrazadera inferior casi no se mueve; arriba, libre
      const hW = 0.30 + 0.70 * (by / h0 + 0.5);
      pos.setZ(i, st.amp * env * fall * hW * st.dir * (st.tape ? 1 : 0.7));
    }
    pos.needsUpdate = true;
    if (st.band) st.band.position.z =
      DIMS.tableCenterZ + st.amp * 0.55 * env * st.dir;
  }"""
if g.count(a3) != 1: sys.exit(f'FALLO game _redFxVis ancla: {g.count(a3)}')
g = g.replace(a3, b3, 1)

# 4) tick: meneo de la red blanda junto al drenaje de eventos (dt en ámbito)
a4 = """    this.processEvents(this.events);
    if (this.net.online) this.net.collectEvents(this.events);"""
b4 = """    this.processEvents(this.events);
    if (this.net.online) this.net.collectEvents(this.events);
    // FIS3 · RED BLANDA: meneo amortiguado de la malla/cinta (coste ~0
    // sin onda viva — una comprobación de null por frame)
    if (this._redSoftState) this._redSoftTick(dt);"""
if g.count(a4) != 1: sys.exit(f'FALLO game tick ancla: {g.count(a4)}')
g = g.replace(a4, b4, 1)

# 5) processEvents · caso 'net' dispara el pulso si trae flexImpulse
a5 = """          this.audio.net(pan, Math.min(1, spN / 5),
            spN < 1.2 ? Math.max(tangR, 0.65) : tangR);"""
b5 = """          this.audio.net(pan, Math.min(1, spN / 5),
            spN < 1.2 ? Math.max(tangR, 0.65) : tangR);
          // FIS3 · RED BLANDA: si el evento trae flexImpulse (tela viva),
          // la malla/cinta visuales reciben el meneo local (client-side).
          if (e.flexImpulse) this._redSoftPulse(e);"""
if g.count(a5) != 1: sys.exit(f'FALLO game netCase ancla: {g.count(a5)}')
g = g.replace(a5, b5, 1)

# 6) kill-switch en vivo junto al registro __ppDebug
a6 = """  window.__ppDebug = { findServeVelocity, simulateServePath, DIMS,"""
b6 = """  // FIS3 · RED BLANDA: interruptor EN VIVO (sin recargar) — 0 apaga la
  // cesión física y el meneo visual al instante (la red de siempre).
  window.__PP_SET_SOFT_NET = (v) => {
    DIMS.softNet = (v >= 0.5) ? 1 : 0;
    try { window.__ppDebug.softNet = DIMS.softNet; } catch (eSN) { /* */ }
    return DIMS.softNet;
  };
  window.__ppDebug = { findServeVelocity, simulateServePath, DIMS,"""
if g.count(a6) != 1: sys.exit(f'FALLO game ppDebug ancla: {g.count(a6)}')
g = g.replace(a6, b6, 1)

GAME.write_text(g, encoding='utf-8')
print(f'OK game.html · 6 ediciones · {orig_len} → {len(g)} bytes')
