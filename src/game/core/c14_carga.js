/* ==== CRAZY PING PONG · c14 (VELO DE CARGA · r124) =====================
 * «QUE TODO ESTÉ MONTADO ANTES DE EMPEZAR LAS PARTIDAS» (el dueño, tras
 * seguir viendo bloqueos en el casco): un VELO NEGRO que oculta todo,
 * con ICONO ANIMADO + BARRA DE PROGRESO + «Cargando…», y que NO se retira
 * hasta que lo de debajo está montado y RENDERIZANDO ESTABLE.
 *
 *  · El icono es del DUEÑO: assets/ui/carga/carga_icono.png — si el
 *    fichero existe se usa (gira lentamente); si no, spinner propio.
 *  · DOS frentes a la vez: 2D = capa DOM a pantalla completa; VR = plano
 *    negro EN LA ESCENA que sigue a la cámara del visor cada frame
 *    (depthTest false + renderOrder 9999: siempre por delante de todo).
 *  · API:
 *      CARGA.muestra(texto)      · pinta el velo YA (2D+VR)
 *      CARGA.avanza(0..1, texto) · barra + texto
 *      CARGA.cierraAuto(minMs)   · revela SOLO cuando: velo visible ≥
 *                                  minMs (mín. 700) Y 6 frames seguidos
 *                                  con dt < 120 ms (el mundo «corre»)
 *      CARGA.cierra()            · revela tras la misma puerta estable
 *      await CARGA.vela(texto, fn) · muestra → 2 frames → fn(avanza) → cierra
 *  · El tick lo llama el bucle de animate (c12) UNA línea por frame.
 *  · NUNCA rompe: todo va bajo try en los puntos de cableado.           */

const CARGA = (() => {
  const ICONO_URL = 'assets/ui/carga/carga_icono.png';
  const MIN_VISIBLE = 500;      // FX8 · ms mínimos de velo (era 700 — el
                                // suelo fijo robaba 200 ms al revelado; la
                                // puerta de 6 frames estables evita destellos)
  const FRAMES_ESTABLES = 6;    // frames consecutivos con dt corto
  const DT_OK = 0.12;           // s: un frame «estable»
  const MAX_ESPERA = 6000;      // ms: tope de seguridad — el velo JAMÁS
                                // atrapa al jugador (revela aunque no haya
                                // aún frames «estables» medidos)
  const FADE = 400;             // ms de fundido al revelar

  const estado = {
    visible: false, texto: 'Cargando…', frac: 0,
    tVisible: 0, cierre: null,          // { auto, minMs } al armar el cierre
    estables: 0, ultT: 0,
    fundido: 0,                         // 0..1 progreso del fundido de salida
    dir: null,                          // AUDIT4 · rumbo capturado al pintar
    cola: null,                         // AUDIT4 · difidos alCerrar(fn)
  };

  /* ---------- 2D · capa DOM ---------- */
  let dom = null, domBar = null, domTxt = null, domIcono = null;
  let iconoPNG = null;                  // Image del dueño (o null → spinner)

  const domCrea = () => {
    if (dom || typeof document === 'undefined') return;
    dom = document.createElement('div');
    dom.id = 'pp-velo-carga';
    dom.style.cssText =
      'position:fixed;inset:0;background:#000;z-index:2147483647;' +
      'display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:26px;opacity:1;transition:opacity .4s;' +
      'font-family:Outfit,system-ui,sans-serif;pointer-events:none;';
    domIcono = document.createElement('div');
    domIcono.style.cssText = 'width:96px;height:96px;position:relative;';
    domBar = document.createElement('div');
    domBar.style.cssText =
      'width:min(300px,64vw);height:7px;border-radius:4px;' +
      'background:rgba(255,255,255,.16);overflow:hidden;';
    const fill = document.createElement('div');
    fill.id = 'pp-velo-barra';
    fill.style.cssText =
      'height:100%;width:0%;border-radius:4px;background:#e8b64c;' +
      'transition:width .18s;';
    domBar.appendChild(fill);
    domBar._fill = fill;
    domTxt = document.createElement('div');
    domTxt.style.cssText =
      'color:#fff;opacity:.82;font-size:clamp(13px,3.4vw,17px);' +
      'letter-spacing:.06em;';
    domTxt.textContent = estado.texto;
    dom.appendChild(domIcono);
    dom.appendChild(domBar);
    dom.appendChild(domTxt);
    document.body.appendChild(dom);
    // el icono del dueño si existe (gira por CSS); si no, spinner propio
    try {
      const im = new Image();
      im.onload = () => {
        iconoPNG = im;
        const el = document.createElement('img');
        el.src = im.src;
        el.style.cssText =
          'width:96px;height:96px;object-fit:contain;' +
          'animation:ppvelogiro 2.4s linear infinite;';
        domIcono.textContent = '';
        domIcono.appendChild(el);
        const est = document.createElement('style');
        est.textContent =
          '@keyframes ppvelogiro{from{transform:rotate(0deg)}' +
          'to{transform:rotate(360deg)}}';
        document.head.appendChild(est);
      };
      im.onerror = () => { /* spinner de reserva (canvas VR + CSS 2D) */ };
      im.src = ICONO_URL;
    } catch (eIco) { /* spinner de reserva */ }
    // spinner de reserva 2D (anillo cónico girando) mientras no haya PNG
    const sp = document.createElement('div');
    sp.id = 'pp-velo-spin';
    sp.style.cssText =
      'position:absolute;inset:0;border-radius:50%;' +
      'border:6px solid rgba(255,255,255,.14);border-top-color:#e8b64c;' +
      'animation:ppvelogiro 1.1s linear infinite;';
    domIcono.appendChild(sp);
  };

  const dom2DIcono = () => {
    // con PNG del dueño el spinner de reserva se esconde
    try {
      const sp = dom && dom.querySelector('#pp-velo-spin');
      if (sp) sp.style.display = iconoPNG ? 'none' : '';
    } catch (eS) { /* */ }
  };

  /* ---------- VR · esfera 360º + panel de progreso ---------- */
  /* AUDIT4 · el dueño: «no debe estar anclada a nuestra cabeza sino que
   * debe ser un espacio 360º envolvente negro con el icono en frente y la
   * barra de progreso en %». Antes: un PLANO 3,2 m que copiaba posición Y
   * ROTACIÓN de la cámara cada tick — giraba pegado a la cara y dejaba ver
   * el escenario por los bordes (el FOV del casco ≈100° supera los ~74°
   * que cubría el plano a 2,15 m). Ahora: ESFERA negra BackSide (cubre el
   * FOV entero, cualquier giro) centrada en el jugador y que SOLO sigue la
   * POSICIÓN (nunca la rotación — es una sala, no una máscara), y el panel
   * de icono/barra/% se PLANTA en el rumbo que miraba el jugador al entrar
   * el velo (fijo en el espacio, como una pared de la sala).             */
  let cv = null, tex = null, plano = null, esfera = null, grupo = null;
  let refs = null;                      // { renderer, scene, camera }
  let ang = 0;

  const vrCrea = () => {
    if (plano || !refs || typeof THREE === 'undefined') return;
    const { renderer, scene, camera } = refs;
    cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    // AUDIT4 · la sala 360º: negra, sin depth (pinta sobre TODO, última
    // menos el panel), se funde junto al panel al revelar.
    esfera = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0x000000, side: THREE.BackSide,
        transparent: true, opacity: 1,
        depthTest: false, depthWrite: false, fog: false,
      }),
    );
    esfera.renderOrder = 9998;
    esfera.frustumCulled = false;
    esfera.visible = false;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false,
      fog: false,
    });
    plano = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), mat);
    plano.renderOrder = 9999;
    plano.frustumCulled = false;
    // AUDIT1 · el dueño: «el icono está pegado a la cara…» — la distancia
    // ahora la fija pinta() (1,9 m en el RUMBO capturado), no un eje fijo.
    plano.visible = false;
    grupo = new THREE.Group();
    grupo.add(esfera);
    grupo.add(plano);
    grupo.visible = false;
    scene.add(grupo);
    void camera; void renderer;   // la posición se sigue CADA tick (XR vive)
  };

  const vrDibuja = () => {
    if (!cv) return;
    const g = cv.getContext('2d');
    const W = cv.width;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, W);
    const cx = W / 2, cy = W / 2 - 26;
    // icono: el del dueño girando, o arco propio
    if (iconoPNG) {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      const t = 128;
      g.drawImage(iconoPNG, -t / 2, -t / 2, t, t);
      g.restore();
    } else {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.lineWidth = 10;
      g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#e8b64c';
      g.beginPath(); g.arc(0, 0, 46, -0.4, 3.6); g.stroke();
      g.restore();
    }
    // barra (pulso «respirando» si no hay progreso real)
    const bw = 300, bh = 10, bx = cx - bw / 2, by = W - 132;
    const fr = estado.frac > 0 ? estado.frac
      : 0.10 + 0.08 * Math.sin(ang * 2.1);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#e8b64c';
    g.fillRect(bx, by, bw * Math.max(0.02, Math.min(1, fr)), bh);
    // texto
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.font = '600 30px Outfit, system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(estado.texto || 'Cargando…', cx, by + 56);
    // AUDIT4 · % REAL junto a la barra (el dueño: «barra de progreso en %»).
    // Solo con progreso REAL (avanza): sin datos, el pulso respira SIN
    // cifra — inventar un porcentaje es el bug que se denunció.
    if (estado.frac > 0) {
      g.fillStyle = '#e8b64c';
      g.font = '800 42px Outfit, system-ui, sans-serif';
      g.fillText(Math.round(estado.frac * 100) + '%', cx, by + 104);
    }
    if (tex) tex.needsUpdate = true;
  };

  const vrSigueCamara = () => {
    if (!grupo || !refs) return;
    const { renderer } = refs;
    try {
      // AUDIT4 · SOLO la POSICIÓN: la esfera envuelve al jugador donde esté
      // pero NO copia la rotación — girar la cabeza no arrastra el velo ni
      // el panel (antes quedaba pegado a la cara).
      if (renderer.xr && renderer.xr.isPresenting) {
        renderer.xr.getCamera().getWorldPosition(grupo.position);
      } else if (refs.camera) {
        refs.camera.getWorldPosition(grupo.position);
      }
    } catch (eCam) { /* sin sesión aún: se queda donde está */ }
  };

  /* ---------- API ---------- */
  const pinta = (texto) => {
    if (texto) estado.texto = texto;
    estado.visible = true;
    estado.cierre = null;
    estado.fundido = 0;
    estado.tVisible = performance.now();
    // FX8 · sonda QA: telón arriba
    try { window.__PP_TELON = Object.assign(window.__PP_TELON || {},
      { tShow: performance.now() }); } catch (eT0) { /* */ }
    estado.estables = 0;
    domCrea();
    if (dom) {
      dom.style.visibility = 'visible';
      dom.style.opacity = '1';
      domTxt.textContent = estado.texto;
      dom2DIcono();
    }
    vrCrea();
    if (grupo) {
      grupo.visible = true;
      // AUDIT4 · rumbo del jugador al entrar el velo: el panel se PLANTA
      // ahí (1,9 m, altura de ojos) y queda FIJO en la sala 360º.
      estado.dir = null;
      try {
        if (refs) {
          const c3 = (refs.renderer && refs.renderer.xr &&
                      refs.renderer.xr.isPresenting)
            ? refs.renderer.xr.getCamera() : refs.camera;
          if (c3 && typeof THREE !== 'undefined') {
            const q3 = new THREE.Quaternion();
            const v3 = new THREE.Vector3(0, 0, -1);
            c3.getWorldQuaternion(q3);
            v3.applyQuaternion(q3);
            v3.y = 0;
            if (v3.lengthSq() < 1e-6) v3.set(0, 0, -1);
            estado.dir = v3.normalize();
          }
        }
      } catch (eDir) { estado.dir = null; }
      if (plano) {
        plano.visible = true;
        plano.material.opacity = 1;
        if (estado.dir) {
          plano.position.copy(estado.dir).multiplyScalar(1.9);
          plano.position.y += 0.05;
          // Orientación ANALÍTICA: la cara +Z del plano apunta en −dir
          // (de vuelta a la cabeza). lookAt() contra el grupo aún en el
          // origen daba un cabeceo falso; con rumbo horizontal la rotación
          // Y exacta es atan2(−dx, −dz) y no depende de la posición.
          plano.rotation.set(0, Math.atan2(-estado.dir.x, -estado.dir.z), 0);
        } else {
          plano.position.set(0, 0.05, -1.9);
          plano.rotation.set(0, 0, 0);
        }
      }
      if (esfera) { esfera.visible = true; esfera.material.opacity = 1; }
      vrDibuja();
    }
  };

  const api = {
    muestra(texto) { pinta(texto); },
    avanza(f, texto) {
      estado.frac = Math.max(0, Math.min(1, f));
      if (texto) estado.texto = texto;
      if (dom && estado.visible) {
        domBar._fill.style.width = (estado.frac * 100).toFixed(1) + '%';
        domTxt.textContent = estado.texto;
      }
      if (grupo && grupo.visible) vrDibuja();
    },
    /** Arma el cierre AUTOMÁTICO: revela cuando el mundo renderiza estable. */
    cierraAuto(minMs) {
      if (!estado.visible) return;
      estado.cierre = { auto: true, minMs: Math.max(0, minMs | 0) };
    },
    cierra() {
      if (!estado.visible) return;
      estado.cierre = { auto: false, minMs: 0 };
    },
    /** AUDIT4 · GATING DEL VELO: true mientras el negro tapa la vista (el
     *  fundido de salida aún no empezó). El núcleo lo consulta para que la
     *  partida NO arranque debajo: saques IA/demo, máquina de entrenamiento
     *  y lanzamientos del jugador esperan al revelado (el dueño: «no tiene
     *  sentido que bajo la pantalla de precarga ya arranquen las partidas»). */
    cubriendo() {
      return !!(estado.visible && estado.fundido === 0);
    },
    /** AUDIT4 · difiere fn al revelado. Con el velo fuera, ejecuta YA. */
    alCerrar(fn) {
      if (typeof fn !== 'function') return;
      if (!estado.visible || estado.fundido > 0) {
        try { fn(); } catch (eQ0) { /* */ }
        return;
      }
      estado.cola = estado.cola || [];
      estado.cola.push(fn);
    },
    /** vela(texto, fn): muestra → 2 frames → fn(avanza) → cierre estable. */
    async vela(texto, fn) {
      pinta(texto);
      await new Promise((r) => requestAnimationFrame(() =>
        requestAnimationFrame(r)));
      try {
        if (typeof fn === 'function') await fn((f, t) => api.avanza(f, t));
      } catch (eV) {
        try { console.warn('[Carga] vela:', eV); } catch (eW) { /* */ }
      }
      api.cierraAuto(400);
    },
    /** El bucle de animate llama UNA vez por frame. */
    tick(timeMs) {
      const t = timeMs * 0.001;
      const dt = estado.ultT ? Math.max(0, t - estado.ultT) : 0.016;
      estado.ultT = t;
      if (!estado.visible) return;
      // estabilidad: frames seguidos «cortos»
      if (dt > 0 && dt < DT_OK) estado.estables++;
      else if (dt >= DT_OK) estado.estables = 0;
      ang += dt * 1.5;
      // cierre: visible ≥ minMs Y (el mundo estable O tope de seguridad)
      if (estado.cierre && estado.fundido === 0) {
        const minMs = Math.max(MIN_VISIBLE, estado.cierre.minMs || 0);
        const edad = performance.now() - estado.tVisible;
        if (edad >= minMs && (estado.estables >= FRAMES_ESTABLES ||
                              edad >= MAX_ESPERA)) {
          estado.fundido = 0.0001;
          // FX8 · sonda QA: armado del fundido de salida
          try { window.__PP_TELON = Object.assign(window.__PP_TELON || {},
            { tFade: performance.now() }); } catch (eT1) { /* */ }
        }
      }
      // r124 · FAILSAFE DURO: el velo JAMÁS vive más de 15 s seguidos —
      // una ruta olvidada (un cuerpo que no arma el cierre) no atrapa
      // nunca al dueño con el negro puesto
      if (estado.fundido === 0 &&
          performance.now() - estado.tVisible > 15000) {
        estado.fundido = 0.0001;
      }
      // barra «respirando» mientras no haya progreso real (frac 0)
      // FX6 · el pulso DOM a 10 Hz: escribir style.width por frame en el
      // velo sólo fuerza layout sin beneficio visible
      if (dom && estado.frac === 0) {
        if (t - (estado._pulsoAt || 0) >= 0.1) {
          estado._pulsoAt = t;
          const pulso = 10 + 8 * Math.sin(t * 3.1);
          domBar._fill.style.width = pulso.toFixed(1) + '%';
        }
      }
      // fundido de salida
      if (estado.fundido > 0) {
        estado.fundido = Math.min(1, estado.fundido + dt / (FADE / 1000));
        const op = 1 - estado.fundido;
        if (dom) dom.style.opacity = String(op);
        if (plano) plano.material.opacity = op;
        if (esfera) esfera.material.opacity = op;
        if (estado.fundido >= 1) {
          estado.visible = false;
          estado.cierre = null;
          estado.fundido = 0;
          // FX8 · sonda QA: velo fuera (revelado completo)
          try { window.__PP_TELON = Object.assign(window.__PP_TELON || {},
            { tHide: performance.now() }); } catch (eT2) { /* */ }
          if (dom) { dom.style.visibility = 'hidden'; }
          if (grupo) { grupo.visible = false; plano.visible = false;
                       esfera.visible = false; }
          // AUDIT4 · drenaje de los difidos alCerrar: los saques y feeds
          // postergados arrancan JUSTO al levantarse el velo.
          const cola = estado.cola;
          estado.cola = null;
          if (cola) for (const fQ of cola) {
            try { fQ(); } catch (eCola) { /* */ }
          }
        }
      } else if (grupo && grupo.visible) {
        vrSigueCamara();
        // r124 · redibujo del lienzo a ~12 Hz: subir la textura cada frame
        // cuesta caro en visores modestos (SwiftShader/Quest con bache)
        if (t - (estado.ultDibujo || 0) > 0.08) {
          estado.ultDibujo = t;
          vrDibuja();
        }
      }
    },
    _monta(renderer, scene, camera) {
      refs = { renderer, scene, camera };
    },
    _estado() {
      return { visible: estado.visible, frac: estado.frac,
               estables: estado.estables,
               // FX8 · edad del velo + timestamps de la sonda QA
               edadMs: estado.visible
                 ? Math.round(performance.now() - estado.tVisible) : 0 };
    },
  };
  try { window.__PP_CARGA = api; } catch (eWin) { /* arnés Node */ }
  return api;
})();
