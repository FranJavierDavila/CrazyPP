/* ============================================================================
 *  MAGIA2 · fase 337 · LAS DOS PRUEBAS NUEVAS DEL CAMPEONATO DE LA MAGIA
 * ----------------------------------------------------------------------------
 *  «LA RECETA DEL GRIMORIO» (etapa 2 · stage 1) y «LA BOLA LOCA SE ESCAPA»
 *  (etapa 4 · stage 3) sustituyen a las dos pruebas del ORBE MÁGICO (que
 *  sale de Magia: posible renacimiento como reto rejugable o en la Academia).
 *
 *  CONTRATO (idéntico al del orbe — ChampLoader no cambia):
 *    start / stop / dispose / reenter / step(dt) / trigger() / active /
 *    buildCfg() / L — testStep y testActive del export siguen llamando a
 *    CTRL.level.step y CTRL.level.active.
 *
 *  MAGO MAESTRO DE CEREMONIAS (re-especificación del guard v2.63): el mago
 *  SE QUEDA en escena durante las pruebas (su hueco del salón, no la
 *  posición de duelo) y conduce las poses por progreso + eventos con
 *  transitorio (mcUpdate). SIN motor de emociones de duelo ni taunts:
 *  _rivalOn sigue en false dentro de las pruebas (cero superpoderes).
 *
 *  PRESUPUESTO QUEST (r60): pools pre-creados en build(), cero asignaciones
 *  por frame (sólo vectores temporales reutilizados), dispose() completo.
 *  Física de prueba propia vía testStep/testActive — el núcleo, c04/c05 y
 *  la física de bola del core NO se tocan (SHA 2cefe047).
 *  ============================================================================ */

/* MAGIA2 · fallas y dianas compartidas */
const RECETA_ING = [
  { key: 'ing0', nombre: 'OJO DE SAPO', nombreEn: 'TOAD EYE' },
  { key: 'ing1', nombre: 'SETA', nombreEn: 'MUSHROOM' },
  { key: 'ing2', nombre: 'POLVO DE ESTRELLA', nombreEn: 'STAR DUST' },
];

/* Vórtice de salida (bote en espera) — reutiliza el anillo del artista
 * (portals.webp vía manifest.portalsUrl) con respaldo pintado. */
class PruebaMagia {
  constructor(ctrl, kind) {
    this.ctrl = ctrl;
    this.game = ctrl.game;
    this.kind = kind;                    // 'receta' | 'escape'
    this.stage = kind === 'escape' ? 3 : 1;
    this.active = false;
    this.inited = false;
    this.phase = 'idle';
    this.phaseT = 0;
    this.L = this.buildCfg();
    // reloj / marcador
    this.time = 0;
    this.score = 0;
    this.fallos = 0;          // RECETA: frascos equivocados · ESCAPE: roturas
    this.racha = 0;           // ESCAPE: golpes limpios acumulados
    this.hitsSinceSpawn = 0;
    this.dryStreak = 0;
    // HUD / carteles
    this._msg = '';
    this._msgT = 0;
    this._hudDirty = true;
    this._lastSec = -1;
    // maestro de ceremonias (transitorio por evento)
    this._mcSt = '';
    this._mcT = 0;
    // bola (pool de 1 — la bola principal del core)
    this.spawnCd = 0;
    this._ballSaved = null;
    this._netParts = null;
    this._trail = [];
    this._trailT = 0;
    this._tokLast = 0;
    // fx pools (pre-creados)
    this._poofs = [];
    this._vapors = [];
    this._arc = null;
    // temps (sin GC en el bucle)
    this._tA = new THREE.Vector3();
    this._tB = new THREE.Vector3();
    this._tC = new THREE.Vector3();
    this._extra = (ball) => this._collide(ball);
  }

  buildCfg() {
    return Object.assign({}, this.kind === 'escape' ? ESCAPE : RECETA);
  }

  /* ------------------------------- texturas -------------------------------- */
  /** Frasco pintado (fallback del arte del artista): cristal + ingrediente. */
  _texJar(idx) {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    const ING = RECETA_ING[idx];
    // cuerpo del frasco
    c.fillStyle = 'rgba(210,225,255,0.20)';
    c.strokeStyle = '#cfe3ff';
    c.lineWidth = 10;
    this._jarPath(c);
    c.fill(); c.stroke();
    // brillo de cristal
    c.fillStyle = 'rgba(255,255,255,0.30)';
    c.fillRect(70, 88, 24, 108);
    // contenido por ingrediente
    c.save();
    this._jarPath(c);
    c.clip();
    if (idx === 0) {          // OJO DE SAPO: baba verde + ojo
      c.fillStyle = '#4d7c2b'; c.fillRect(58, 150, 140, 80);
      c.fillStyle = '#f2efe4'; c.beginPath(); c.arc(128, 158, 34, 0, 7); c.fill();
      c.fillStyle = '#7c9a2f'; c.beginPath(); c.arc(128, 158, 19, 0, 7); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(128, 158, 9, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(121, 150, 4, 0, 7); c.fill();
    } else if (idx === 1) {   // SETA: sombrero rojo de lunares
      c.fillStyle = '#e8dcc6'; c.fillRect(58, 196, 140, 34);
      c.fillStyle = '#d23a2a'; c.beginPath();
      c.arc(128, 196, 52, Math.PI, 0); c.closePath(); c.fill();
      c.fillStyle = '#fff';
      for (const [x, y, r] of [[104, 178, 9], [138, 168, 11], [162, 184, 8]]) {
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      }
    } else {                  // POLVO DE ESTRELLA: polvo violeta + estrellitas
      c.fillStyle = '#5b2a86'; c.fillRect(58, 160, 140, 70);
      const star = (x, y, r, col) => {
        c.fillStyle = col; c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (Math.PI / 5) * i;
          const rr = i % 2 ? r * 0.45 : r;
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.fill();
      };
      star(118, 186, 16, '#f6d34c');
      star(152, 200, 11, '#ffe9a8');
      star(100, 206, 8, '#fff');
    }
    c.restore();
    // tapa
    c.fillStyle = '#8a5a2b';
    c.fillRect(76, 52, 104, 26);
    c.fillStyle = '#6e4520';
    c.fillRect(70, 74, 116, 12);
    c.fillStyle = 'rgba(228,215,245,0.95)';
    c.font = '700 30px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(TL === 'en' ? ING.nombreEn : ING.nombre, 128, 244);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _jarPath(c) {
    c.beginPath();
    c.moveTo(78, 80);
    c.lineTo(178, 80);
    c.lineTo(190, 116);
    c.lineTo(190, 222);
    c.quadraticCurveTo(190, 240, 172, 240);
    c.lineTo(84, 240);
    c.quadraticCurveTo(66, 240, 66, 222);
    c.lineTo(66, 116);
    c.closePath();
  }

  /** Caldero pintado (fallback). */
  _texCaldero() {
    const cv = magiaCanvas(256, 224);
    const c = cv.getContext('2d');
    c.fillStyle = '#2a2438';
    c.beginPath();
    c.moveTo(38, 84);
    c.quadraticCurveTo(128, 118, 218, 84);
    c.quadraticCurveTo(206, 196, 128, 204);
    c.quadraticCurveTo(50, 196, 38, 84);
    c.closePath();
    c.fill();
    c.strokeStyle = '#4a3f63'; c.lineWidth = 8;
    c.stroke();
    // boca + pócima burbujeante
    c.fillStyle = '#171226';
    c.beginPath(); c.ellipse(128, 88, 88, 22, 0, 0, 7); c.fill();
    c.fillStyle = '#7ee08a';
    c.beginPath(); c.ellipse(128, 90, 78, 16, 0, 0, 7); c.fill();
    c.fillStyle = '#aef0b6';
    for (const [x, y, r] of [[102, 86, 5], [132, 92, 7], [156, 85, 4]]) {
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    // patas
    c.strokeStyle = '#2a2438'; c.lineWidth = 12;
    c.beginPath(); c.moveTo(78, 196); c.lineTo(62, 218); c.moveTo(178, 196); c.lineTo(194, 218); c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Rejilla de barras de luz (tira para el cilindro de la jaula). */
  _texJaula() {
    const cv = magiaCanvas(128, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 256);
    c.fillStyle = 'rgba(126,224,255,0.16)';
    c.fillRect(0, 0, 128, 256);
    c.fillStyle = '#9fe8ff';
    for (const x of [10, 44, 78, 112]) {
      c.fillRect(x - 4, 0, 8, 256);
      c.fillStyle = 'rgba(159,232,255,0.45)';
      c.fillRect(x - 7, 0, 14, 256);
      c.fillStyle = '#9fe8ff';
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Pictograma de estado de la bola loca (grande/diminuta/fantasma/deriva). */
  _texPicto(st) {
    const cv = magiaCanvas(256, 256);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(18,12,38,0.88)';
    c.strokeStyle = '#c9a6ff'; c.lineWidth = 8;
    this._roundRect(c, 12, 12, 232, 232, 30); c.fill(); c.stroke();
    const B = (x, y, r, hue, alpha) => {
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = `hsl(${hue},85%,60%)`;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.globalAlpha = 1;
    };
    const flecha = (x, y, dx, dy) => {
      c.strokeStyle = '#ffe9a8'; c.lineWidth = 10; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke();
      // punta triangular
      const ang = Math.atan2(dy, dx);
      const hx = x + dx, hy = y + dy;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx - Math.cos(ang - 0.5) * 16, hy - Math.sin(ang - 0.5) * 16);
      c.lineTo(hx - Math.cos(ang + 0.5) * 16, hy - Math.sin(ang + 0.5) * 16);
      c.closePath();
      c.fillStyle = '#ffe9a8';
      c.fill();
    };
    if (st === 'grande') {
      B(128, 128, 58, 120);
      flecha(58, 128, -22, 0); flecha(198, 128, 22, 0);
      flecha(128, 58, 0, -22); flecha(128, 198, 0, 22);
    } else if (st === 'diminuta') {
      B(128, 128, 22, 200);
      flecha(70, 128, 26, 0); flecha(186, 128, -26, 0);
      flecha(128, 70, 0, 26); flecha(128, 186, 0, -26);
    } else if (st === 'fantasma') {
      B(128, 132, 52, 280, 0.32);
      c.globalAlpha = 0.75;
      c.strokeStyle = '#d98cff'; c.lineWidth = 7;
      c.beginPath(); c.arc(128, 132, 52, 0, 7); c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#d98cff'; c.font = '700 44px system-ui'; c.textAlign = 'center';
      c.fillText('¿?', 128, 92);
    } else {                    // deriva
      B(110, 140, 44, 40);
      c.strokeStyle = '#ffb45e'; c.lineWidth = 10; c.lineCap = 'round';
      for (const y of [92, 128, 164]) {
        c.beginPath();
        c.moveTo(52, y - 14);
        c.bezierCurveTo(86, y - 30, 118, y + 2, 152, y - 14);
        c.stroke();
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* --------------------------------- escena -------------------------------- */
  build() {
    if (this.inited) return;
    this.inited = true;
    const g = this.game;
    SC = sceneConfig();
    // HUD + cartel de resultado (grupos del rig)
    this.hudGroup = new THREE.Group();
    this.banGroup = new THREE.Group();
    this.hudCv = magiaCanvas(1024, 150);
    this.hudTex = new THREE.CanvasTexture(this.hudCv);
    this.hudTex.colorSpace = THREE.SRGBColorSpace;
    const hudM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.34),
      new THREE.MeshBasicMaterial({ map: this.hudTex, transparent: true, depthWrite: false }),
    );
    hudM.position.set(0, SC.hud.y, SC.hud.z);
    this.hudGroup.add(hudM);
    this.banCv = magiaCanvas(1024, 512);
    this.banTex = new THREE.CanvasTexture(this.banCv);
    this.banTex.colorSpace = THREE.SRGBColorSpace;
    const banM = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.25),
      new THREE.MeshBasicMaterial({ map: this.banTex, transparent: true, depthWrite: false }),
    );
    banM.position.set(0, SC.ban.y, SC.ban.z);
    banM.visible = false;
    this.banGroup.add(banM);
    this._banM = banM;
    g.rig.add(this.hudGroup);
    g.rig.add(this.banGroup);
    this.hudGroup.visible = false;
    this.banGroup.visible = false;
    // vórtice de salida (anillo del artista con respaldo pintado)
    this._buildVortex();
    // estela (pool)
    const soft = softTexture();
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: this._trailColor(), transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._trail.push({ life: 0, sp });
    }
    // pools de fx
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0xffffff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._poofs.push({ life: 0, sp });
    }
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: soft, color: 0x241a30, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      sp.visible = false;
      g.rig.add(sp);
      this._vapors.push({ life: 0, sp });
    }
    this._arc = { life: 0, sp: null };
    const asp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: soft, color: 0xaef0b6, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    asp.visible = false;
    g.rig.add(asp);
    this._arc.sp = asp;
    // escena propia de la prueba
    this._buildScene();
  }

  _buildVortex() {
    const g = this.game;
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({
        color: 0xc9a6ff, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, opacity: 0,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    grp.add(ring);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xc9a6ff, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    glow.scale.setScalar(0.5);
    grp.add(glow);
    grp.visible = false;
    g.rig.add(grp);
    this._vortex = { grp, ring, glow, t: -1, delay: 0 };
    // arte del artista si llega por manifest (fallback: pintado arriba)
    try {
      const url = this.ctrl.manifest && this.ctrl.manifest.portalsUrl;
      if (url) {
        const img = new Image();
        img.onload = () => {
          const t = new THREE.Texture();
          t.colorSpace = THREE.SRGBColorSpace;
          t.image = img; t.needsUpdate = true;
          ring.material.map = t;
          ring.material.color.setHex(0xffffff);
          ring.material.needsUpdate = true;
        };
        img.src = url;
      }
    } catch (e) { /* fallback pintado */ }
  }

  /* --------------------------- ciclo de vida ------------------------------- */
  start() {
    const g = this.game;
    this.build();
    this.active = true;
    this.phase = 'intro';
    this.phaseT = 2.2;
    // escena: red fuera, marcador y rival IA fuera, mesa visible
    if (!this._netParts) this._netParts = this._findNetParts();
    for (const m of this._netParts) m.visible = false;
    g.tableGroup.visible = true;
    g.scoreboardGroup.visible = false;
    g.aiPaddleMesh.visible = false;
    if (g.fanfareBanner && g.fanfareBanner.group) g.fanfareBanner.group.visible = false;
    g.confettiBurst = 0;
    g.rules.message = tx('msg_enter');
    g.rules.state = this.ctrl.stateName;   // el ÁRBITRO queda en pausa
    g.ball.ignoreNet = true;
    this._parkMainBall();
    this.hudGroup.visible = true;          // HUD de la prueba (oculto en build/stop)
    // color de la bola principal (respaldo + tinte de la prueba)
    const m = g.ballMesh;
    if (m && m.material && !this._ballSaved) {
      this._ballSaved = {
        col: m.material.color.getHex(),
        em: m.material.emissive ? m.material.emissive.getHex() : null,
        ei: m.material.emissiveIntensity,
        sc: m.scale.x,
        op: m.material.opacity,
      };
      m.material.color.setHex(this._ballColor());
      if (m.material.emissive) m.material.emissive.setHex(this._ballEmissive());
    }
    this._resetStats();
    this._hudDirty = true;
    this._mcFlash('present', 2.0);
  }

  reenter() {
    if (!this.active) return;
    const g = this.game;
    g.rules.state = this.ctrl.stateName;
    g.tableGroup.visible = true;
    g.scoreboardGroup.visible = false;
    g.aiPaddleMesh.visible = false;
    for (const m of this._netParts || []) m.visible = false;
    this._parkMainBall();
    this._hudDirty = true;
  }

  stop() {
    this.active = false;
    this.phase = 'idle';
    if (!this.inited) return;
    const g = this.game;
    this.hudGroup.visible = false;
    this.banGroup.visible = false;
    if (this._banM) this._banM.visible = false;
    this._hideScene();
    if (this._vortex) {
      this._vortex.grp.visible = false;
      this._vortex.t = -1;
      this._vortex.ring.material.opacity = 0;
      this._vortex.glow.material.opacity = 0;
    }
    for (const t of this._trail) { t.life = 0; t.sp.visible = false; }
    for (const p of this._poofs) { p.life = 0; p.sp.visible = false; }
    for (const v of this._vapors) { v.life = 0; v.sp.visible = false; }
    if (this._arc && this._arc.sp) { this._arc.life = 0; this._arc.sp.visible = false; }
    // red y mesa de vuelta
    for (const m2 of this._netParts || []) m2.visible = true;
    g.tableGroup.visible = true;
    g.scoreboardGroup.visible = true;
    g.aiPaddleMesh.visible = true;
    g.ball.ignoreNet = false;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, DIMS.tableTopY + DIMS.ballRadius, DIMS.tableCenterZ + 0.25);
    g.ballMesh.visible = true;
    g.ballMesh.scale.setScalar(1);
    if (g.ballMesh && g.ballMesh.material && this._ballSaved) {
      g.ballMesh.material.color.setHex(this._ballSaved.col);
      if (g.ballMesh.material.emissive && this._ballSaved.em !== null) {
        g.ballMesh.material.emissive.setHex(this._ballSaved.em);
      }
      if (g.ballMesh.material.emissiveIntensity !== undefined && this._ballSaved.ei !== undefined) {
        g.ballMesh.material.emissiveIntensity = this._ballSaved.ei;
      }
      if (g.ballMesh.material.opacity !== undefined && this._ballSaved.op !== undefined) {
        g.ballMesh.material.opacity = this._ballSaved.op;
      }
      this._ballSaved = null;
    }
  }

  /** Liberación COMPLETA de GPU (regla de la casa en Quest). */
  dispose() {
    const g = this.game;
    this.stop();
    const kill = (root) => {
      if (!root) return;
      g.rig.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map && o.material.map.dispose) o.material.map.dispose();
          o.material.dispose();
        }
      });
    };
    kill(this.hudGroup);
    kill(this.banGroup);
    this._disposeScene();
    for (const t of this._trail) { g.rig.remove(t.sp); if (t.sp.material) t.sp.material.dispose(); }
    this._trail.length = 0;
    for (const p of this._poofs) { g.rig.remove(p.sp); if (p.sp.material) p.sp.material.dispose(); }
    this._poofs.length = 0;
    for (const v of this._vapors) { g.rig.remove(v.sp); if (v.sp.material) v.sp.material.dispose(); }
    this._vapors.length = 0;
    if (this._arc && this._arc.sp) { g.rig.remove(this._arc.sp); if (this._arc.sp.material) this._arc.sp.material.dispose(); }
    if (this._vortex) { kill(this._vortex.grp); this._vortex = null; }
    this.hudCv = this.hudTex = this.banCv = this.banTex = null;
    this.hudGroup = this.banGroup = this._banM = null;
    this.inited = false;
  }

  /* ------------------------------ step / fases ----------------------------- */
  step(dt) {
    if (!this.active || !this.inited) return;
    const g = this.game;
    if (this.phase === 'intro') {
      this.phaseT -= dt;
      this._parkMainBall();
      if (this.phaseT <= 0) this._startPlay();
    } else if (this.phase === 'play') {
      this._playStep(dt);
    } else if (this.phase === 'cierre') {
      this._parkMainBall();
      this._cierreStep(dt);
    } else if (this.phase === 'result') {
      this.phaseT -= dt;
      this._parkMainBall();
      if (this.phaseT <= 0) this._afterResult();
    }
    this._fxStep(dt);
    if (this._msgT > 0) {
      this._msgT -= dt;
      if (this._msgT <= 0) { this._msg = ''; this._hudDirty = true; }
    }
    if (this._hudDirty) this._paintHud();
  }

  /** GATILLO (serveTrigger): salta la intro / acelera el cierre. */
  trigger() {
    if (this.phase === 'intro') this.phaseT = 0;
    else if (this.phase === 'cierre' && this.phaseT > 0.6) this.phaseT = 0.6;
  }

  _startPlay() {
    this.phase = 'play';
    this._resetStats();
    this._startPlayExtra();
    this.spawnCd = 0.35;
    this._hudDirty = true;
  }

  /* ------------------------------ bola (pool 1) ---------------------------- */
  _parkMainBall() {
    const g = this.game;
    if (g.ball.pos.y > -5) {
      g.ball.pos.set(0, -10, 0);
      g.ball.vel.set(0, 0, 0);
      g.ball.spin.set(0, 0, 0);
      g.ballMesh.visible = false;
    }
  }

  _spawnBall() {
    const g = this.game;
    const px = (Math.random() - 0.5) * 0.1;
    const pz = SC.tableNearZ - 0.38;
    const py = SC.topY + 0.12;
    this._spawnPos = this._spawnPos || new THREE.Vector3();
    this._spawnPos.set(px, py, pz);
    this._vortex.grp.position.set(px, SC.topY + 0.06, pz);
    this._vortex.t = 0;
    this._vortex.delay = 0.22;
    this._vortex.grp.visible = true;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.copy(this._spawnPos);
    if (g.ball.__exPrev) g.ball.__exPrev.copy(g.ball.pos);
    g.ballMesh.visible = false;     // aparece al abrirse el vórtice
    this._waiting = true;
    this.hitsSinceSpawn = 0;
  }

  _ballOut() {
    const g = this.game;
    g.ball.vel.set(0, 0, 0);
    g.ball.spin.set(0, 0, 0);
    g.ball.pos.set(0, -10, 0);
    g.ballMesh.visible = false;
    for (const t of this._trail) { t.life = 0; t.sp.visible = false; }
    this._waiting = true;
    this.spawnCd = this.L.spawnDelay || 0.8;
    this.hitsSinceSpawn = 0;
  }

  _vortexStep(dt) {
    const g = this.game;
    const mp = this._vortex;
    if (mp.t < 0) return;
    mp.t += dt;
    const k = Math.min(1, mp.t / 0.22);
    mp.ring.rotation.z += dt * 6;
    mp.ring.material.opacity = k;
    mp.glow.material.opacity = 0.75 * k;
    if (mp.delay > 0) {
      mp.delay -= dt;
      if (mp.delay <= 0) {
        // ¡sale la bola! queda BOTANDO en el vórtice hasta el primer golpe
        g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius, this._spawnPos.z);
        g.ball.vel.set(0, 0, 0);
        this._hold = true;
        this._holdT = 0;
        g.ballMesh.visible = true;
        this._waiting = false;
        this._applyStateSkin();
        g.audio.playOsc(660, 1320, 0.12, 'sine', 0.12, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.ballHand, 0.25, 60);
      }
    }
    if (mp.t > 0.55) {
      const fade = Math.max(0, 1 - (mp.t - 0.55) / 0.25);
      mp.ring.material.opacity = fade;
      mp.glow.material.opacity = 0.75 * fade;
      if (mp.t > 0.8) { mp.grp.visible = false; mp.t = -1; }
    }
  }

  /** Bote en espera (mismo patrón v2.62 del orbe): arco determinista. */
  _holdStep(dt, pads, evs) {
    const g = this.game;
    let hit = false;
    for (const e of evs) { if (e.type === 'paddle') { hit = true; break; } }
    if (hit) {
      this._hold = false;
      this._onPlayerHit();
      return;
    }
    this._holdT += dt;
    const T2 = 0.95, H = this.L.holdHeight || 0.52;
    const p = (this._holdT % T2) / T2;
    g.ball.pos.set(this._spawnPos.x, SC.topY + DIMS.ballRadius + 4 * H * p * (1 - p), this._spawnPos.z);
    g.ball.vel.set(0, (4 * H * (1 - 2 * p)) / T2, 0);
    g.ball.spin.multiplyScalar(Math.max(0, 1 - dt * 2));
  }

  /* ------------------------ física + corredor (v2.64) ---------------------- */
  _collide(ball) {
    const p = ball.pos, v = ball.vel;
    const r = DIMS.ballRadius;
    let vyMin = 0;
    if (!ball.hold && !this._hold) {
      const gAbs = DIMS.gravity < 0 ? -DIMS.gravity : DIMS.gravity;
      vyMin = Math.sqrt(2 * gAbs * (this.L.minBounceHeight || 0.45));
    }
    if (p.z < SC.tableNearZ) {
      const lim = SC.halfW - r;
      if (p.x < -lim) { p.x = -lim; if (v.x < 0) { v.x = -v.x * MAGIA.wallRest; this._tok(p.x); } }
      else if (p.x > lim) { p.x = lim; if (v.x > 0) { v.x = -v.x * MAGIA.wallRest; this._tok(p.x); } }
      const topR = DIMS.tableTopY + r;
      if (vyMin > 0 && v.y > 0.15 && p.y <= topR + 0.004 &&
          Math.abs(p.x) <= DIMS.tableHalfWidth + r * 0.5 &&
          Math.abs(p.z - DIMS.tableCenterZ) <= DIMS.tableHalfLength) {
        if (v.y < vyMin) v.y = vyMin;
        const minRet = this.L.minReturnSpeed || 2.8;
        if (v.lengthSq() > 1e-6 && v.length() < minRet) v.setLength(minRet);
        if (Math.hypot(v.x, v.z) < 0.9 && v.z < minRet * 0.85) v.z = minRet * 0.85;
      }
      if (p.z < SC.corridorZ0) {
        const fl = SC.topY + r;
        if (p.y < fl && v.y < 0) {
          p.y = fl;
          v.y = -v.y * DIMS.tableRestitution;
          if (v.y < vyMin) v.y = vyMin;
          const minFloor = (this.L.minReturnSpeed || 2.8) * 0.8;
          if (v.lengthSq() > 1e-6 && v.length() < minFloor) v.setLength(minFloor);
          if (Math.hypot(v.x, v.z) < 0.9 && v.z < minFloor) v.z = minFloor;
          this._onFloorBounce();
        }
        if (p.z < SC.corridorZ1 + r && v.z < 0) {
          p.z = SC.corridorZ1 + r;
          v.z = -v.z * MAGIA.wallRest;
          this._tok(0);
        }
      }
    }
    this._extraCollide(ball);
  }

  _tok(x) {
    const g = this.game;
    const now = performance.now();
    if (now - this._tokLast < 60) return;
    this._tokLast = now;
    g.audio.playOsc(480 + Math.abs(x) * 90, 300, 0.05, 'square', 0.07, 0);
  }

  _trailStep(dt) {
    const g = this.game;
    const b = g.ball;
    this._trailT -= dt;
    if (this._trailT <= 0 && b.vel.lengthSq() > 0.5 && g.ballMesh.visible) {
      this._trailT = 0.03;
      for (const t of this._trail) {
        if (t.life > 0) continue;
        t.life = 0.32;
        t.sp.visible = true;
        t.sp.position.copy(b.pos);
        t.sp.material.opacity = 0.7;
        t.sp.material.color.setHex(this._trailColor());
        t.sp.scale.setScalar(0.085);
        break;
      }
    }
    for (const t of this._trail) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) { t.sp.visible = false; continue; }
      t.sp.material.opacity = t.life * 2.1;
      t.sp.scale.multiplyScalar(1 - dt * 1.6);
    }
  }

  _checkLost(dt) {
    const g = this.game;
    const p = g.ball.pos, v = g.ball.vel;
    if (this._hold || this._waiting) return false;
    let lost = false;
    if (p.z > 0.7) lost = true;                                  // tras el jugador
    else if (p.y < 0.2) lost = true;                             // bajo el corredor
    else if (Math.abs(p.x) > DIMS.roomHalfX - 0.05) lost = true; // escapó lateral
    else if (p.z < SC.corridorZ1 - 0.1) lost = true;             // tras la pared
    else if (v.lengthSq() < 0.0225) {
      this._stuckT = (this._stuckT || 0) + dt;
      if (this._stuckT > 4) lost = true;
    } else this._stuckT = 0;
    if (lost) {
      this._onLost();
      this._ballOut();
    }
    return lost;
  }

  /* ------------------- atracción hacia el objetivo activo ------------------ */
  _attractTo(target, dt) {
    const g = this.game;
    const L = this.L;
    if (!L.attractStrength || this._hold || this._waiting) return;
    const b = g.ball;
    const toC = this._tA.subVectors(target, b.pos);
    const dist = toC.length();
    if (dist > (L.attractRange || 6) || dist < 1e-4) return;
    if (b.vel.dot(toC) <= 0) return;
    const speed = b.vel.length();
    if (speed < 0.2) return;
    const vhat = this._tB.copy(b.vel).divideScalar(speed);
    const ang = vhat.angleTo(toC);
    if (ang < 1e-4) return;
    const maxAng = ((L.attractMaxAngle || 15) * Math.PI) / 180;
    const turn = Math.min(ang, maxAng) * L.attractStrength * dt;
    const axis = this._tC.crossVectors(vhat, toC);
    if (axis.lengthSq() < 1e-8) return;
    axis.normalize();
    vhat.applyAxisAngle(axis, turn).normalize();
    b.vel.copy(vhat).multiplyScalar(speed);
  }

  /* --------------------------------- fx ------------------------------------ */
  _poof(pos, col, scale) {
    for (const p of this._poofs) {
      if (p.life > 0) continue;
      p.life = 0.4;
      p.sp.visible = true;
      p.sp.position.copy(pos);
      p.sp.material.color.setHex(col);
      p.sp.material.opacity = 0.85;
      p.sp.scale.setScalar(scale || 0.3);
      return;
    }
  }

  _vapor(pos) {
    for (const v of this._vapors) {
      if (v.life > 0) continue;
      v.life = 1.4;
      v.sp.visible = true;
      v.sp.position.copy(pos);
      v.sp.material.opacity = 0.75;
      v.sp.scale.setScalar(0.22);
      return;
    }
  }

  _fxStep(dt) {
    for (const p of this._poofs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.sp.scale.multiplyScalar(1 + dt * 2.2);
      p.sp.position.y += dt * 0.25;
      p.sp.material.opacity = Math.max(0, p.life * 2.1);
      if (p.life <= 0) p.sp.visible = false;
    }
    for (const v of this._vapors) {
      if (v.life <= 0) continue;
      v.life -= dt;
      v.sp.position.y += dt * 0.55;
      v.sp.scale.multiplyScalar(1 + dt * 0.9);
      v.sp.material.opacity = Math.max(0, v.life * 0.5);
      if (v.life <= 0) v.sp.visible = false;
    }
    if (this._arc && this._arc.life > 0) {
      this._arc.life -= dt;
      const k = 1 - Math.max(0, this._arc.life) / 0.8;
      const a = this._arc.from, b2 = this._arc.to;
      const x = a.x + (b2.x - a.x) * k;
      const y = a.y + (b2.y - a.y) * k + Math.sin(k * Math.PI) * 0.5;
      const z = a.z + (b2.z - a.z) * k;
      this._arc.sp.position.set(x, y, z);
      this._arc.sp.material.opacity = 0.95;
      this._arc.sp.scale.setScalar(0.16);
      if (this._arc.life <= 0) {
        this._arc.sp.visible = false;
        this._poof(b2, 0xaef0b6, 0.34);
        this._onArcArrive();
      }
    }
    this._fxStepExtra(dt);
  }

  /* ---------------------------- maestro de ceremonias ---------------------- */
  _mcFlash(st, dur) {
    this._mcSt = st;
    this._mcT = dur || 1.6;
    const rv = this.ctrl.rival;
    if (rv && rv.sprite && rv.sprite.visible) rv.setState(st);
  }

  /** El controlador llama a mcUpdate cada frame (update del campeonato). */
  mcUpdate(dt) {
    const rv = this.ctrl.rival;
    if (!rv || !rv.sprite || !rv.sprite.visible) return;
    if (this._mcT > 0) {
      this._mcT -= dt;
      if (this._mcSt && rv.state !== this._mcSt) rv.setState(this._mcSt);
      return;
    }
    const want = this._mcPose();
    if (want && rv.state !== want) rv.setState(want);
  }

  /* ------------------------------ resultados ------------------------------- */
  _finish(win) {
    const g = this.game;
    this._lastWin = !!win;          // lo lee _afterResult() (ronda 16)
    this.phase = 'result';
    this.phaseT = win ? 7.0 : 5.5;
    const res = this._resultRes(win);
    this._lastStars = res.stars;
    this._paintBanner(res);
    if (this._banM) this._banM.visible = true;
    this.banGroup.visible = true;
    if (win) {
      g.confettiBurst = Math.max(g.confettiBurst, 3 + res.stars);
      g.audio.fanfare(true);
      if (res.stars >= 3) g.audio.announce(res.title, true);
      if (g.renderer.xr.isPresenting) {
        g.haptic(g.paddleHand, 0.8, 140);
        window.setTimeout(() => g.haptic(g.paddleHand, 0.5, 130), 220);
      }
      this.ctrl.onLevelWon(res.firstTrophy);
    } else {
      g.audio.fanfare(false);
      g.audio.announce(tx('lose_time'), true);
      this.ctrl.onLevelLost();
    }
    this._recordResult(win, res.stars, res.firstTrophy);
    this._reportRank(win, res.stars);
  }

  _paintBanner(res) {
    const c = this.banCv.getContext('2d');
    c.clearRect(0, 0, 1024, 512);
    c.fillStyle = 'rgba(18,12,38,0.92)';
    c.strokeStyle = res.col; c.lineWidth = 12;
    this._roundRect(c, 22, 22, 980, 468, 48); c.fill(); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = res.col;
    c.font = '800 64px system-ui, sans-serif';
    c.fillText(res.title, 512, 96);
    c.fillStyle = '#eef2f6';
    c.font = '600 42px system-ui, sans-serif';
    c.fillText(res.sub, 512, 168);
    if (res.stars > 0) {
      for (let i = 0; i < 3; i++) {
        const x = 512 + (i - 1) * 130, y = 285;
        this._starPath(c, x, y, 52);
        if (i < res.stars) {
          c.fillStyle = '#f6d34c'; c.fill();
          c.strokeStyle = '#ffe9a8'; c.lineWidth = 5; c.stroke();
        } else {
          c.strokeStyle = 'rgba(246,211,76,0.35)'; c.lineWidth = 4; c.stroke();
        }
      }
    }
    c.fillStyle = '#c8ced4';
    c.font = '600 34px system-ui, sans-serif';
    c.fillText(res.foot || '', 512, res.stars > 0 ? 368 : 300);
    this.banTex.needsUpdate = true;
  }

  _starPath(c, x, y, rOut) {
    const rIn = rOut * 0.45;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (Math.PI / 5) * i;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  _recordResult(win, stars, firstTrophy) {
    const a = this.ctrl;
    a.rank.push({ w: !!win, score: this.score | 0, stars: stars | 0, prueba: this.kind });
    if (a.rank.length > 10) a.rank = a.rank.slice(-10);
    if (win) { a.wins++; a.streak++; }
    else a.streak = 0;
    if (win && this.score > (a.best | 0)) a.best = this.score | 0;
    if (win && firstTrophy) { try { __PP_TELE.ev('champion', { id: 'magia' }); } catch (e) { /* */ } }
    try {
      localStorage.setItem(a.storageKey('rank'), JSON.stringify(a.rank));
      localStorage.setItem(a.storageKey('wins'), String(a.wins));
      localStorage.setItem(a.storageKey('streak'), String(a.streak));
      localStorage.setItem(a.storageKey('best'), String(a.best | 0));
    } catch (e) { /* */ }
    if (a.inited && a.rankPanel) a.rankPanel.refresh();
  }

  _reportRank(win, stars) {
    const clamp = (v, a2, b2) => Math.max(a2, Math.min(b2, v | 0));
    try {
      __PP_TELE.ev('champ_rank', Object.assign({
        champ: 'magia',
        prueba: this.kind,
        win: !!win,
        score: clamp(this.score, 0, 999999),
        stars: clamp(stars, 0, 3),
        left: Math.max(0, Math.min(this.L.timeStart * 3, Math.round(this.time * 10) / 10)),
      }, this._rankExtra(win)));
    } catch (e) { /* el reporte nunca rompe */ }
  }

  _afterResult() {
    // MAGIA2 · mismo patrón ARKANOID/segunda oportunidad (ronda 16):
    // derrota → la MISMA prueba se relanza; victoria → duelo siguiente.
    this.stop();
    if (this._lastWin === false) { this.ctrl.startPrueba(this.stage); return; }
    this.ctrl._startDuel();
  }

  /* ------------------------------ utilidades ------------------------------- */
  _findNetParts() {
    const g = this.game;
    try {
      return g.tableGroup.children.filter((m) =>
        Math.abs(m.position.z - DIMS.tableCenterZ) < 0.02 &&
        m.position.y > DIMS.tableTopY + 0.01);
    } catch (e) { return []; }
  }

  _clockStep(dt) {
    const g = this.game;
    this.time -= dt;
    if (this.time <= 0) {
      this.time = 0;
      this._hudDirty = true;
      this._finish(false);
      return true;
    }
    const sec = Math.ceil(this.time);
    if (sec !== this._lastSec) {
      const prevSec = this._lastSec;
      this._lastSec = sec;
      this._hudDirty = true;
      if (sec <= 10 && sec >= 1) {
        g.audio.playOsc(980, 620, 0.14, 'sawtooth', 0.16, 0);
        if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.25, 60);
      } else if (prevSec !== null && prevSec !== undefined &&
                 prevSec > 30 && sec <= 30) {
        this._msg = tx('time_warn', { n: 30 });
        this._msgT = 2.6;
        this._hudDirty = true;
      }
    }
    return false;
  }

  /* hooks que implementan las dos pruebas */
  _buildScene() { /* por prueba */ }
  _hideScene() { /* por prueba */ }
  _disposeScene() { /* por prueba */ }
  _startPlayExtra() { /* por prueba */ }
  _playStep(dt) { /* por prueba */ }
  _cierreStep(dt) { /* por prueba */ }
  _fxStepExtra(dt) { /* por prueba */ }
  _extraCollide(ball) { /* por prueba */ }
  _onFloorBounce() { /* por prueba */ }
  _onPlayerHit() { /* por prueba */ }
  _onLost() { /* por prueba */ }
  _onArcArrive() { /* por prueba */ }
  _resetStats() { /* por prueba */ }
  _mcPose() { return 'idle'; }
  _paintHud() { /* por prueba */ }
  _applyStateSkin() { /* por prueba */ }
  _ballColor() { return 0x7fe3ff; }
  _ballEmissive() { return 0x0a2a33; }
  _trailColor() { return 0x7fe3ff; }
  _rankExtra(win) { return {}; }
}

/* ============================================================================
 *  RECETA GRIMORIO — «LA RECETA DEL GRIMORIO» (etapa 2 · stage 1)
 * ----------------------------------------------------------------------------
 *  El atril del mago muestra la receta de 3 ingredientes EN ORDEN (ojo de
 *  sapo → seta → polvo de estrella). Tres FRASCOS-DIANA flotan sobre el
 *  corredor; el jugador golpea la bola EN EL FRASCO ACTIVO (halo pulsante;
 *  el mago lo presenta con su voz/pose). Frasco equivocado = frasco apagado
 *  3 s con vapor negro SIN perder progreso. Cada acierto vuela al CALDERO
 *  (arco de ingrediente). 3/3 → el caldero ERUPCIONA y la pócima queda lista.
 *  Estrellas: 3 = sin fallos · 2 = ≤2 fallos · 1 = completar.
 *  ============================================================================ */
class RecetaGrimorio extends PruebaMagia {
  constructor(ctrl) {
    super(ctrl, 'receta');
    this.entregados = 0;          // ingredientes en el caldero
    this._darkT = [0, 0, 0];      // frasco apagado por fallo
    this._active = 0;             // índice del ingrediente esperado
    this._haloT = 0;
    this._eruptT = 0;
  }

  /* texturas del frasco (artista con fallback pintado) */
  _buildScene() {
    const g = this.game;
    this.jars = [];
    const jarW = 0.42, jarH = 0.42;
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const jar = new THREE.Mesh(
        new THREE.PlaneGeometry(jarW, jarH),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      jar.material.map = this._texJar(i);
      grp.add(jar);
      // HALO del frasco activo (pulso) — el «lo señala» del mago
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.17, 0.21, 40),
        new THREE.MeshBasicMaterial({
          color: 0xf6d34c, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, opacity: 0,
        }),
      );
      halo.position.z = 0.01;
      grp.add(halo);
      // marco de apagado (frasco fallado)
      const dark = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTexture(), color: 0x241a30, transparent: true,
        depthWrite: false, opacity: 0,
      }));
      dark.scale.setScalar(0.55);
      grp.add(dark);
      const px = [-0.72, 0, 0.72][i];
      grp.position.set(px, SC.topY + 0.66, -3.35);
      grp.visible = false;
      g.rig.add(grp);
      this.jars.push({ grp, jar, halo, dark, x: px, z: -3.35, y: SC.topY + 0.66 });
    }
    // CALDERO (recibe los ingredientes) al fondo del corredor
    this.caldero = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.54),
      new THREE.MeshBasicMaterial({
        map: this._texCaldero(), transparent: true, depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.caldero.position.set(0, SC.topY + 0.3, -4.72);
    this.caldero.visible = false;
    g.rig.add(this.caldero);
    this._calderoGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0x7ee08a, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._calderoGlow.scale.setScalar(0.7);
    this._calderoGlow.position.set(0, SC.topY + 0.42, -4.7);
    g.rig.add(this._calderoGlow);
    // ATRIL: panel de la receta (3 ingredientes en orden)
    this.recetaCv = magiaCanvas(384, 384);
    this.recetaTex = new THREE.CanvasTexture(this.recetaCv);
    this.recetaTex.colorSpace = THREE.SRGBColorSpace;
    this.recetaPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.82),
      new THREE.MeshBasicMaterial({ map: this.recetaTex, transparent: true, depthWrite: false }),
    );
    this.recetaPanel.position.set(2.34, 1.78, -2.12);
    this.recetaPanel.rotation.y = -1.02;
    this.recetaPanel.visible = false;
    g.rig.add(this.recetaPanel);
    this._recetaDirty = true;
  }

  _hideScene() {
    if (this.jars) for (const j of this.jars) j.grp.visible = false;
    if (this.caldero) this.caldero.visible = false;
    if (this._calderoGlow) this._calderoGlow.visible = false;
    if (this.recetaPanel) this.recetaPanel.visible = false;
  }

  _disposeScene() {
    const g = this.game;
    const kill = (o) => {
      if (!o) return;
      g.rig.remove(o);
      o.traverse((m2) => {
        if (m2.geometry) m2.geometry.dispose();
        if (m2.material) {
          if (m2.material.map && m2.material.map.dispose) m2.material.map.dispose();
          m2.material.dispose();
        }
      });
    };
    if (this.jars) { for (const j of this.jars) kill(j.grp); this.jars = null; }
    kill(this.caldero); this.caldero = null;
    if (this._calderoGlow) { g.rig.remove(this._calderoGlow); if (this._calderoGlow.material) this._calderoGlow.material.dispose(); }
    this._calderoGlow = null;
    kill(this.recetaPanel); this.recetaPanel = null;
    if (this.recetaTex) { this.recetaTex.dispose(); this.recetaTex = null; }
  }

  _startPlayExtra() {
    this.entregados = 0;
    this.fallos = 0;
    this._active = 0;
    this._darkT = [0, 0, 0];
    this._eruptT = 0;
    this.time = this.L.timeStart;
    for (const j of this.jars) j.grp.visible = true;
    this.caldero.visible = true;
    this._calderoGlow.visible = true;
    this.recetaPanel.visible = true;
    this._recetaDirty = true;
    this._msg = tx('receta_start');
    this._msgT = 2.6;
  }

  _ballColor() { return 0x7fe3ff; }
  _trailColor() { return 0x7fe3ff; }

  _mcPose() {
    const frac = this.entregados / 3;
    return frac >= 1 ? 'crazy' : frac >= 0.66 ? 'hungry' : frac >= 0.33 ? 'focused' : 'idle';
  }

  _paintHud() {
    const c = this.hudCv.getContext('2d');
    c.clearRect(0, 0, 1024, 150);
    c.fillStyle = 'rgba(18,12,38,0.86)';
    this._roundRect(c, 8, 8, 1008, 134, 26); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c9a6ff';
    c.font = '800 44px system-ui, sans-serif';
    c.fillText(tx('receta_hud', { n: this.entregados, f: this.fallos }), 512, 52);
    const mm = Math.floor(Math.max(0, this.time) / 60);
    const ss = Math.floor(Math.max(0, this.time) % 60);
    c.textAlign = 'left';
    c.fillStyle = this.time <= 30 ? '#ffb45e' : '#eef2f6';
    c.font = '700 40px system-ui, sans-serif';
    c.fillText(mm + ':' + String(ss).padStart(2, '0'), 40, 104);
    if (this._msg) {
      c.textAlign = 'right';
      c.fillStyle = '#ffe9a8';
      c.font = '700 36px system-ui, sans-serif';
      c.fillText(this._msg, 984, 104);
    }
    this.hudTex.needsUpdate = true;
    this._hudDirty = false;
  }

  /** Panel del atril: 3 ingredientes en orden con su estado. */
  _paintReceta() {
    const c = this.recetaCv.getContext('2d');
    c.clearRect(0, 0, 384, 384);
    c.fillStyle = 'rgba(18,12,38,0.90)';
    c.strokeStyle = '#c9a6ff'; c.lineWidth = 8;
    this._roundRect(c, 8, 8, 368, 368, 24); c.fill(); c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#e2d6f6';
    c.font = '800 34px system-ui, sans-serif';
    c.fillText(tx('receta_title'), 192, 52);
    for (let i = 0; i < 3; i++) {
      const y = 130 + i * 92;
      const done = i < this.entregados;
      const active = i === this._active;
      c.globalAlpha = done ? 1 : (active ? 1 : 0.4);
      // mini-frasco
      c.fillStyle = 'rgba(210,225,255,0.25)';
      c.strokeStyle = done ? '#f6d34c' : (active ? '#9fe8ff' : '#7a7a8c');
      c.lineWidth = 5;
      this._roundRect(c, 46, y - 34, 68, 68, 12); c.fill(); c.stroke();
      c.fillStyle = done ? '#f6d34c' : (active ? '#9fe8ff' : '#55556a');
      c.beginPath();
      c.arc(80, y, 22, 0, 7);
      c.fill();
      c.fillStyle = done ? '#8a6d1d' : (active ? '#3f667a' : '#3a3a4c');
      c.font = '800 22px system-ui, sans-serif';
      c.fillText(done ? '✓' : String(i + 1), 80, y + 1);
      // nombre
      const ING = RECETA_ING[i];
      c.fillStyle = active ? '#ffe9a8' : '#c8ced4';
      c.font = (active ? '800 ' : '600 ') + '27px system-ui, sans-serif';
      c.fillText(TL === 'en' ? ING.nombreEn : ING.nombre, 236, y);
      c.globalAlpha = 1;
    }
    this.recetaTex.needsUpdate = true;
    this._recetaDirty = false;
  }

  _playStep(dt) {
    const g = this.game;
    if (this._clockStep(dt)) return;
    // vórtice + recambio
    if (this._waiting) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) this._spawnBall();
    }
    this._vortexStep(dt);
    // halos y apagados
    this._haloT += dt;
    for (let i = 0; i < 3; i++) {
      const j = this.jars[i];
      const isActive = i === this._active && this._darkT[i] <= 0;
      if (isActive) {
        const pulse = 0.62 + Math.sin(this._haloT * 5) * 0.3;
        j.halo.material.opacity = pulse;
        j.halo.rotation.z = this._haloT * 1.8;
        j.halo.scale.setScalar(1 + Math.sin(this._haloT * 5) * 0.08);
      } else {
        j.halo.material.opacity = 0;
      }
      if (this._darkT[i] > 0) {
        this._darkT[i] -= dt;
        j.dark.material.opacity = Math.min(0.65, this._darkT[i] * 0.4);
        if (Math.random() < dt * 6) this._vapor(j.grp.position);
        if (this._darkT[i] <= 0) j.dark.material.opacity = 0;
      }
    }
    if (this._recetaDirty) this._paintReceta();
    // caldero vivo
    this._calderoGlow.material.opacity = 0.22 + Math.sin(this._haloT * 3.4) * 0.1;
    if (this._calderoGlow.visible === false) this._calderoGlow.visible = true;
    // física de LA bola (stepPhysics del core + colisionador propio)
    if (!this._waiting) {
      const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
      const pads = (g.renderer.xr.isPresenting && ps && ps.active) ? [ps] : [];
      const evs = g.events;
      evs.length = 0;
      stepPhysics(dt, g.ball, pads, evs, this._extra);
      if (this._hold) {
        this._holdStep(dt, pads, evs);
      } else {
        for (const e of evs) {
          if (e.type === 'paddle') {
            g.audio.paddle(0, e.speed || 1);
            if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.4, 70);
          } else if (e.type === 'table') {
            g.audio.tableBounce(0, Math.min(1, (e.speed || 1) / 5));
          }
        }
        this._attractTo(this._targetPos(), dt);
        this._jarChecks();
        if (!this._waiting) this._checkLost(dt);
      }
      this._trailStep(dt);
    }
  }

  _targetPos() {
    const j = this.jars[this._active];
    return j.grp.position;
  }

  /** DIANAS POR VOLUMEN (patrón dianas): golpe EN el frasco. */
  _jarChecks() {
    const g = this.game;
    const p = g.ball.pos;
    if (p.z < -3.0 || p.z > -3.7) return;       // franja del corredor de frascos
    for (let i = 0; i < 3; i++) {
      const j = this.jars[i];
      if (this._darkT[i] > 0) continue;         // apagado: la bola pasa de largo
      const dx = p.x - j.x, dy = p.y - j.y, dz = p.z - j.z;
      if (dx * dx + dy * dy + dz * dz > this.L.jarR * this.L.jarR) continue;
      if (i === this._active) {
        this._hitJar(i);
      } else {
        this._missJar(i);
      }
      return;
    }
  }

  _hitJar(i) {
    const g = this.game;
    const j = this.jars[i];
    this.entregados++;
    this.score += this.L.pointsHit || 100;
    this._poof(j.grp.position, 0x9fe8ff, 0.3);
    g.audio.playOsc(720, 1440, 0.16, 'sine', 0.14, 0);
    g.audio.playOsc(1440, 2160, 0.12, 'sine', 0.08, 0.06);
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.4, 80);
    // arco del ingrediente al caldero
    this._arc.life = 0.8;
    this._arc.from = this._arc.from || new THREE.Vector3();
    this._arc.to = this._arc.to || new THREE.Vector3();
    this._arc.from.copy(j.grp.position);
    this._arc.to.set(0, SC.topY + 0.42, -4.7);
    this._arc.sp.visible = true;
    this._arc.ing = i;
    // mago maestro de ceremonias: ¡lo tiene!
    this._mcFlash('surprised', 1.6);
    const ING = RECETA_ING[i];
    this._msg = tx('receta_ok', { s: (TL === 'en' ? ING.nombreEn : ING.nombre) });
    this._msgT = 1.6;
    if (this.entregados >= 3) {
      this._active = -1;                       // receta completa: erupción
    } else {
      this._active = this.entregados;
    }
    this._recetaDirty = true;
    this._hudDirty = true;
    this._ballOut();
  }

  _missJar(i) {
    const g = this.game;
    this.fallos++;
    this._darkT[i] = this.L.jarDarkT;
    const j = this.jars[i];
    for (let k = 0; k < 3; k++) this._vapor(j.grp.position);
    g.audio.playOsc(180, 90, 0.35, 'sawtooth', 0.16, 0);
    this._mcFlash('hungry', 1.6);
    this._msg = tx('receta_fail');
    this._msgT = 1.8;
    this._hudDirty = true;
    // la bola sigue viva: un fallo no castiga el lanzamiento
  }

  _onArcArrive() {
    if (this.entregados >= 3) {
      // receta COMPLETA → erupción del caldero
      this.phase = 'cierre';
      this._eruptT = 0;
      this.calderoGlowT = 0;
      const g = this.game;
      g.audio.playOsc(320, 980, 0.5, 'sine', 0.2, 0);
      g.audio.playOsc(160, 60, 0.6, 'triangle', 0.14, 0.05);
      this._mcFlash('crazy', 2.6);
      this._msg = tx('receta_done');
      this._msgT = 2.6;
      this._hudDirty = true;
    }
  }

  _cierreStep(dt) {
    const g = this.game;
    this._eruptT += dt;
    // columna de pócima + burbujas
    const pulse = 0.6 + Math.sin(this._eruptT * 9) * 0.3;
    this._calderoGlow.material.opacity = Math.min(1, pulse + 0.3);
    this._calderoGlow.scale.setScalar(0.7 + this._eruptT * 0.5);
    if (Math.random() < dt * 14) {
      this._poof(this._tA.set((Math.random() - 0.5) * 0.3, SC.topY + 0.5 + Math.random() * 0.6, -4.7),
        Math.random() < 0.5 ? 0xaef0b6 : 0xf6d34c, 0.22);
    }
    if (this._eruptT >= 2.2) this._finish(true);
  }

  _onPlayerHit() { this._hudDirty = true; }
  _onFloorBounce() { /* nada especial */ }
  _onLost() { /* la bola vuelve al vórtice: sin castigo */ }

  _resetStats() {
    this.entregados = 0;
    this.fallos = 0;
    this._active = 0;
    this._darkT = [0, 0, 0];
    this._lastSec = -1;
    this._hold = false;
    this._waiting = true;
    this.spawnCd = 0.35;
  }

  _resultRes(win) {
    const firstTrophy = win && !this.ctrl.trophy;
    if (win) {
      const stars = this.fallos === 0 ? 3 : (this.fallos <= this.L.starGood ? 2 : 1);
      this.score += (this.fallos === 0 ? (this.L.pointsPerfect || 250) : 0)
        + Math.floor(Math.max(0, this.time) / 10) * (this.L.pointsTime || 50);
      return {
        title: tx('receta_win'),
        sub: tx('win_score', { n: this.score }),
        foot: firstTrophy ? tx('win_sub') : tx('retry_sub'),
        stars,
        col: '#7fb069',
        firstTrophy,
      };
    }
    return {
      title: tx('receta_lose'),
      sub: tx('orb_retry'),
      foot: tx('lose_sub'),
      stars: 0,
      col: '#e06c5a',
      firstTrophy: false,
    };
  }

  _rankExtra() {
    return { ing: this.entregados | 0, fallos: this.fallos | 0 };
  }
}

/* ============================================================================
 *  BOLA LOCA ESCAPE — «LA BOLA LOCA SE ESCAPA» (etapa 4 · stage 3)
 * ----------------------------------------------------------------------------
 *  LORE ENCADENADO: la pócima de la receta salió MAL y la BOLA LOCA escapa
 *  del laboratorio. Rally de CAPTURA: la bola vuela por el corredor con
 *  ESTADOS anunciados 0,8 s antes por pictograma (grande · diminuta ·
 *  fantasma · deriva). Cada golpe limpio del jugador llena la JAULA DE LUZ
 *  en curso (5/10/15 golpes, ajustable). La racha cortada EN SECO dos veces
 *  seguidas ROMPE la jaula en curso. Tres jaulas → la bola se encoge en el
 *  SOMBRERO del mago, jaula DORADA y risa.
 *  Estrellas: 3 = sin jaulas rotas · 2 = ≤1 rotura · 1 = completar.
 *  ============================================================================ */
const LOCA_STATES = ['grande', 'diminuta', 'fantasma', 'deriva'];

class BolaLocaEscape extends PruebaMagia {
  constructor(ctrl) {
    super(ctrl, 'escape');
    this.state = '';              // estado activo de la bola loca
    this._stT = 0;                // vida restante del estado
    this._stNext = 6;             // s hasta anunciar el próximo estado
    this._stPending = '';         // estado anunciado (0,8 s de pictograma)
    this._stWarnT = 0;
    this._cages = null;
    this._pictoT = 0;
    this._hue = 0;
    this._golden = null;
    this.roturas = 0;
    this.cagesLocked = 0;
  }

  _buildScene() {
    const g = this.game;
    // pictograma de estados (canvas redibujado por cambio)
    this.pictoCv = magiaCanvas(256, 256);
    this.pictoTex = new THREE.CanvasTexture(this.pictoCv);
    this.pictoTex.colorSpace = THREE.SRGBColorSpace;
    this.picto = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.72),
      new THREE.MeshBasicMaterial({ map: this.pictoTex, transparent: true, depthWrite: false }),
    );
    this.picto.position.set(0, 2.02, -3.3);
    this.picto.visible = false;
    g.rig.add(this.picto);
    // 3 JAULAS DE LUZ sobre el corredor
    const bars = this._texJaula();
    this._cageTex = bars;
    this._cages = [];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.52, 18, 1, true),
        new THREE.MeshBasicMaterial({
          map: bars, transparent: true, depthWrite: false,
          side: THREE.DoubleSide, opacity: 0.85, color: 0x9fe8ff,
        }),
      );
      grp.add(cyl);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.5, 18, 1, false),
        new THREE.MeshBasicMaterial({
          color: 0x7ee0ff, transparent: true, depthWrite: false,
          opacity: 0.28, blending: THREE.AdditiveBlending,
        }),
      );
      fill.scale.y = 0.001;      // el llenado sube con la racha
      fill.position.y = -0.248;
      grp.add(fill);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softTexture(), color: 0x7ee0ff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
      }));
      glow.scale.setScalar(0.85);
      grp.add(glow);
      const px = [-0.5, 0, 0.5][i];
      grp.position.set(px, SC.topY + 1.06, -3.25 - i * 0.62);
      grp.visible = false;
      g.rig.add(grp);
      this._cages.push({ grp, cyl, fill, glow, locked: false, x: px, z: -3.25 - i * 0.62 });
    }
    // JAULA DORADA del cierre (envuelve al mago/sombrero)
    this._golden = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.6, 18, 1, true),
      new THREE.MeshBasicMaterial({
        map: bars, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, opacity: 0.95, color: 0xf6d34c,
      }),
    );
    this._golden.position.set(MAGIA.portal.x + SC.wizard.x, MAGIA.baseY + 0.78, SC.wizard.z);
    this._golden.visible = false;
    g.rig.add(this._golden);
    this._goldenGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softTexture(), color: 0xf6d34c, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    this._goldenGlow.scale.setScalar(1.0);
    this._goldenGlow.position.copy(this._golden.position);
    g.rig.add(this._goldenGlow);
    this._shrink = 0;
  }

  _hideScene() {
    if (this.picto) this.picto.visible = false;
    if (this._cages) for (const c of this._cages) c.grp.visible = false;
    if (this._golden) this._golden.visible = false;
    if (this._goldenGlow) this._goldenGlow.visible = false;
  }

  _disposeScene() {
    const g = this.game;
    const kill = (o) => {
      if (!o) return;
      g.rig.remove(o);
      o.traverse((m2) => {
        if (m2.geometry) m2.geometry.dispose();
        if (m2.material) {
          if (m2.material.map && m2.material.map.dispose) m2.material.map.dispose();
          m2.material.dispose();
        }
      });
    };
    kill(this.picto); this.picto = null;
    if (this.pictoTex) { this.pictoTex.dispose(); this.pictoTex = null; }
    if (this._cages) { for (const c of this._cages) kill(c.grp); this._cages = null; }
    kill(this._golden); this._golden = null;
    if (this._goldenGlow) { g.rig.remove(this._goldenGlow); if (this._goldenGlow.material) this._goldenGlow.material.dispose(); }
    this._goldenGlow = null;
    if (this._cageTex) { this._cageTex.dispose(); this._cageTex = null; }
  }

  _startPlayExtra() {
    this.racha = 0;
    this.roturas = 0;
    this.cagesLocked = 0;
    this.dryStreak = 0;
    this.hitsSinceSpawn = 0;
    this.state = '';
    this._stPending = '';
    this._stT = 0;
    this._stNext = (this.L.stateEveryMin + Math.random() *
      (this.L.stateEveryMax - this.L.stateEveryMin)) || 7;
    this.time = this.L.timeStart;
    for (const c of this._cages) {
      c.grp.visible = true;
      c.locked = false;
      c.fill.scale.y = 0.001;
      c.glow.material.opacity = 0.18;
      c.cyl.material.color.setHex(0x9fe8ff);
    }
    this.picto.visible = false;
    this._golden.visible = false;
    this._goldenGlow.visible = false;
    this._msg = tx('escape_start');
    this._msgT = 2.8;
    this._hudDirty = true;
  }

  _ballColor() { return 0xd98cff; }
  _ballEmissive() { return 0x3a1060; }
  _trailColor() { return 0xd98cff; }

  _mcPose() {
    const frac = this.racha / Math.max(1, this.L.cageHits[2]);
    return frac >= 1 ? 'crazy' : frac >= 0.66 ? 'hungry' : frac >= 0.33 ? 'focused' : 'idle';
  }

  _paintHud() {
    const c = this.hudCv.getContext('2d');
    c.clearRect(0, 0, 1024, 150);
    c.fillStyle = 'rgba(18,12,38,0.86)';
    this._roundRect(c, 8, 8, 1008, 134, 26); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c9a6ff';
    c.font = '800 44px system-ui, sans-serif';
    const idx = cagesIdx(this.cagesLocked);
    const need = this.L.cageHits[idx] || 5;
    const prev = idx > 0 ? this.L.cageHits[idx - 1] : 0;
    const inCage = Math.max(0, this.racha - prev);
    c.fillText(tx('escape_hud', { n: this.cagesLocked, r: inCage, m: need }), 512, 52);
    const mm = Math.floor(Math.max(0, this.time) / 60);
    const ss = Math.floor(Math.max(0, this.time) % 60);
    c.textAlign = 'left';
    c.fillStyle = this.time <= 30 ? '#ffb45e' : '#eef2f6';
    c.font = '700 40px system-ui, sans-serif';
    c.fillText(mm + ':' + String(ss).padStart(2, '0'), 40, 104);
    if (this._msg) {
      c.textAlign = 'right';
      c.fillStyle = '#ffe9a8';
      c.font = '700 36px system-ui, sans-serif';
      c.fillText(this._msg, 984, 104);
    }
    this.hudTex.needsUpdate = true;
    this._hudDirty = false;
  }

  /* --- MOTOR DE ESTADOS de la bola loca (anuncio 0,8 s antes) --- */
  _stateStep(dt) {
    const g = this.game;
    // estado activo en curso
    if (this._stT > 0) {
      this._stT -= dt;
      if (this._stT <= 0) {
        this.state = '';
        this._applyStateSkin();
        this._hudDirty = true;
      }
    }
    // anuncio pendiente (pictograma 0,8 s antes)
    if (this._stPending) {
      this._stWarnT -= dt;
      this._pictoT = (this._pictoT || 0) + dt;
      const pulse = 0.72 + Math.sin(this._pictoT * 8) * 0.28;
      this.picto.material.opacity = pulse;
      if (this._stWarnT <= 0) {
        this.state = this._stPending;
        this._stPending = '';
        this._stT = this.L.stateDur;
        this._applyStateSkin();
        g.audio.playOsc(520, 260, 0.22, 'square', 0.12, 0);
        this._hudDirty = true;
        // el pictograma se queda 1,2 s más apagándose
        this._pictoFade = 1.2;
      }
      return;
    }
    if (this._pictoFade > 0) {
      this._pictoFade -= dt;
      this.picto.material.opacity = Math.max(0, this._pictoFade / 1.2);
      if (this._pictoFade <= 0) this.picto.visible = false;
    }
    // ¿toca anunciar el próximo?
    if (this._stT <= 0) {
      this._stNext -= dt;
      if (this._stNext <= 0) {
        const st = LOCA_STATES[(Math.random() * LOCA_STATES.length) | 0];
        this._stPending = st;
        this._stWarnT = this.L.stateWarn;
        this._pictoT = 0;
        this.picto.material.map = this._pictoCache(st);
        this.pictoTex.needsUpdate = true;
        this.picto.visible = true;
        this.picto.material.opacity = 0.95;
        this._msg = tx('escape_state_' + st);
        this._msgT = 1.8;
        this._hudDirty = true;
        g.audio.playOsc(880, 1320, 0.18, 'sine', 0.12, 0);
        this._mcFlash('surprised', 1.4);
        this._stNext = (this.L.stateEveryMin + Math.random() *
          (this.L.stateEveryMax - this.L.stateEveryMin)) || 7;
      }
    }
  }

  _pictoCache(st) {
    if (!this._pictos) this._pictos = {};
    if (!this._pictos[st]) {
      const t = this._texPicto(st);
      this._pictos[st] = t;
    }
    return this._pictos[st];
  }

  _applyStateSkin() {
    const g = this.game;
    const m = g.ballMesh;
    if (!m || !m.material || !this._ballSaved) return;
    if (this.state === 'grande') m.scale.setScalar(this.L.grandeScale);
    else if (this.state === 'diminuta') m.scale.setScalar(this.L.miniScale);
    else m.scale.setScalar(1);
    if (this.state === 'fantasma') {
      m.material.transparent = true;
      m.material.opacity = this.L.ghostAlpha;
    } else {
      m.material.opacity = 1;
    }
  }

  _statePhysics(dt) {
    const g = this.game;
    const b = g.ball;
    if (this._hold || this._waiting) return;
    if (this.state === 'deriva') {
      b.vel.x += Math.sin((this._driftPh = (this._driftPh || 0) + dt * 3.1)) * this.L.drift * dt;
    }
    const cap = this.state === 'diminuta' ? DIMS.maxBallSpeed * 1.02
      : (this.state === 'grande' ? DIMS.maxBallSpeed * 0.92 : DIMS.maxBallSpeed);
    if (b.vel.lengthSq() > cap * cap) b.vel.setLength(cap);
    // la bola loca CAMBIA DE COLOR sin parar (ciclo arcoíris arcano)
    this._hue = (this._hue + dt * 0.30) % 1;
    const m = g.ballMesh;
    if (m && m.material) {
      m.material.color.setHSL(this._hue, 0.9, 0.58);
      if (m.material.emissive) m.material.emissive.setHSL(this._hue, 0.9, 0.22);
    }
  }

  _playStep(dt) {
    const g = this.game;
    if (this._clockStep(dt)) return;
    if (this._waiting) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) this._spawnBall();
    }
    this._vortexStep(dt);
    this._stateStep(dt);
    // jaulas vivas (pulso de la en curso)
    const cur = this._cages[cagesIdx(this.cagesLocked)];
    if (cur && !cur.locked) {
      const pulse = 0.25 + Math.sin((this._haloT = (this._haloT || 0) + dt) * 4) * 0.12;
      cur.glow.material.opacity = pulse;
    }
    if (!this._waiting) {
      const ps = g.controllerPaddles && g.controllerPaddles[g.paddleHand];
      const pads = (g.renderer.xr.isPresenting && ps && ps.active) ? [ps] : [];
      const evs = g.events;
      evs.length = 0;
      stepPhysics(dt, g.ball, pads, evs, this._extra);
      if (this._hold) {
        this._holdStep(dt, pads, evs);
      } else {
        let paddleHit = false;
        for (const e of evs) {
          if (e.type === 'paddle') { paddleHit = true; }
          else if (e.type === 'table') {
            g.audio.tableBounce(0, Math.min(1, (e.speed || 1) / 5));
          }
        }
        if (paddleHit) this._onPlayerHit();
        this._statePhysics(dt);
        this._checkLost(dt);
      }
      this._trailStep(dt);
    }
    // la bola loca NO se queda lejos para siempre (red v2.65 del corredor)
    if (!this._waiting && !this._hold && g.ball.pos.z < -0.45) {
      this._farT = (this._farT || 0) + dt;
      if (this._farT > 5) {
        const sp = Math.max(g.ball.vel.length(), this.L.minReturnSpeed || 2.8);
        g.ball.vel.set((Math.random() - 0.5) * 0.7,
          Math.max(0.8, Math.abs(g.ball.vel.y) * 0.4), sp * 0.92).setLength(sp);
        this._farT = 0;
      }
    } else this._farT = 0;
  }

  _onPlayerHit() {
    const g = this.game;
    if (this.phase !== 'play') return;         // MAGIA2: sin golpes fuera del rally
    this.racha++;
    this.hitsSinceSpawn++;
    this.score += 10;
    g.audio.playOsc(300 + Math.min(8, this.racha) * 60, 900, 0.1, 'sine', 0.12, 0);
    if (g.renderer.xr.isPresenting) g.haptic(g.paddleHand, 0.35, 60);
    // ¿jaula completada? (guard: la jaula del índice ya puede estar cerrada
    // con el tope de jaulas alcanzado — nunca re-llenar una candada)
    const idx = cagesIdx(this.cagesLocked);
    const pend = this._cages[idx];
    if (pend && pend.locked) { this._hudDirty = true; return; }
    const need = this.L.cageHits[idx];
    if (need !== undefined && this.racha >= need) {
      const c = this._cages[idx];
      c.locked = true;
      c.cagesLockedAt = this.racha;
      c.fill.scale.y = 1;
      c.fill.position.y = 0;
      c.glow.material.opacity = 0.95;
      c.glow.material.color.setHex(0xf6d34c);
      c.cyl.material.color.setHex(0xf6d34c);
      this.cagesLocked++;
      g.audio.playOsc(660, 1980, 0.3, 'sine', 0.16, 0);
      g.audio.playOsc(990, 1320, 0.2, 'sine', 0.1, 0.1);
      this._poof(this._tA.set(c.x, c.grp.position.y, c.z), 0xf6d34c, 0.4);
      this._msg = tx('escape_cage', { n: this.cagesLocked });
      this._msgT = 2.2;
      this._mcFlash('laughing', 1.8);   // MAGIA2: la risa SONIDA sólo en el cierre
      if (this.cagesLocked >= 3) {
        this._startCierre();
        return;
      }
      this.dryStreak = 0;
      this._hudDirty = true;
    } else {
      this._hudDirty = true;
    }
    // llenado visible de la jaula en curso
    const cur = this._cages[cagesIdx(this.cagesLocked)];
    if (cur && !cur.locked) {
      const prev = this.cagesLocked > 0 ? this.L.cageHits[this.cagesLocked - 1] : 0;
      const frac = Math.min(1, (this.racha - prev) /
        Math.max(1, this.L.cageHits[this.cagesLocked] - prev));
      cur.fill.scale.y = Math.max(0.001, frac);
      cur.fill.position.y = -0.25 + 0.25 * frac;
    }
  }

  _onLost() {
    // racha cortada: ¿en seco? (cero golpes desde el recambio)
    if (this.hitsSinceSpawn === 0 && !this._hold) {
      this.dryStreak++;
      if (this.dryStreak >= 2) {
        this._breakCage();
      }
    } else {
      this.dryStreak = 0;
    }
    this.hitsSinceSpawn = 0;
  }

  _breakCage() {
    const g = this.game;
    this.dryStreak = 0;
    const idx = cagesIdx(this.cagesLocked);
    const prev = this.cagesLocked > 0 ? this.L.cageHits[this.cagesLocked - 1] : 0;
    this.racha = prev;
    this.roturas++;
    const cur = this._cages[idx];
    if (cur) {
      cur.fill.scale.y = 0.001;
      cur.fill.position.y = -0.248;
      // explosión de la jaula
      for (let k = 0; k < 4; k++) {
        this._poof(this._tA.set(cur.x + (Math.random() - 0.5) * 0.3,
          cur.grp.position.y + (Math.random() - 0.5) * 0.3, cur.z),
          0x9fe8ff, 0.26);
      }
    }
    g.audio.playOsc(140, 52, 0.5, 'sawtooth', 0.2, 0);
    g.audio.playOsc(70, 40, 0.55, 'triangle', 0.16, 0.04);
    this._mcFlash('panic', 2.0);
    this._msg = tx('escape_break');
    this._msgT = 2.2;
    this._hudDirty = true;
  }

  /** CIERRE: la bola se encoge en el SOMBRERO del mago + jaula dorada + risa. */
  _startCierre() {
    const g = this.game;
    this.phase = 'cierre';
    this._shrink = 0;
    this._hold = false;
    this.picto.visible = false;
    this.state = '';
    this._applyStateSkin();
    this._golden.visible = true;
    this._goldenGlow.visible = true;
    this._golden.material.opacity = 0.0;
    this._golden.scale.setScalar(0.2);
    this._msg = tx('escape_done');
    this._msgT = 3.0;
    this._hudDirty = true;
  }

  _cierreStep(dt) {
    const g = this.game;
    this._shrink += dt;
    const k = Math.min(1, this._shrink / 2.4);
    // la bola vuela al sombrero del mago y se encoge
    const hat = this._tA.set(MAGIA.portal.x + SC.wizard.x, MAGIA.baseY + 0.78, SC.wizard.z);
    const b = g.ball;
    b.pos.lerp(hat, Math.min(1, dt * 3.2));
    const sc = Math.max(0.05, (1 - k)) * 1;
    g.ballMesh.scale.setScalar(sc * (this.L.grandeScale * 0.5));
    if (g.ballMesh.position) g.ballMesh.position.copy(b.pos);
    // jaula dorada creciendo alrededor del sombrero
    this._golden.material.opacity = Math.min(0.95, k * 1.6);
    this._golden.scale.setScalar(0.2 + k * 0.8);
    this._golden.rotation.y += dt * 2.2;
    this._goldenGlow.material.opacity = Math.min(0.8, k);
    if (this._shrink > 1.0 && !this._laughed) {
      this._laughed = true;
      this.ctrl._playLaugh();
    }
    if (Math.random() < dt * 8) {
      this._poof(this._tB.copy(hat).add(this._tC.set(
        (Math.random() - 0.5) * 0.4, Math.random() * 0.4, (Math.random() - 0.5) * 0.3)),
        0xf6d34c, 0.2);
    }
    if (this._shrink >= 3.4) this._finish(true);
  }

  _extraCollide() { /* sin dianas: el corredor basta */ }
  _onFloorBounce() { /* el bote limpio lo cuenta _onPlayerHit (pala) */ }
  _onArcArrive() { /* sin arcos en esta prueba */ }

  _resetStats() {
    this.racha = 0;
    this.roturas = 0;
    this.cagesLocked = 0;
    this.dryStreak = 0;
    this.hitsSinceSpawn = 0;
    this.state = '';
    this._stPending = '';
    this._stT = 0;
    this._lastSec = -1;
    this._hold = false;
    this._waiting = true;
    this.spawnCd = 0.35;
    this._laughed = false;
  }

  _resultRes(win) {
    const firstTrophy = win && !this.ctrl.trophy;
    if (win) {
      const stars = this.roturas === 0 ? 3 : (this.roturas <= 1 ? 2 : 1);
      this.score += this.cagesLocked * 100;
      return {
        title: tx('escape_win'),
        sub: tx('win_score', { n: this.score }),
        foot: firstTrophy ? tx('win_sub') : tx('retry_sub'),
        stars,
        col: '#7fb069',
        firstTrophy,
      };
    }
    return {
      title: tx('escape_lose'),
      sub: tx('orb_retry'),
      foot: tx('lose_sub'),
      stars: 0,
      col: '#e06c5a',
      firstTrophy: false,
    };
  }

  _rankExtra() {
    return { racha: this.racha | 0, cages: this.cagesLocked | 0, roturas: this.roturas | 0 };
  }
}

/** Índice de la jaula en curso (0-2). */
function cagesIdx(locked) {
  return Math.min(2, locked | 0);
}
