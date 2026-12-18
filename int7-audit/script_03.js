: sus constantes y funciones
 *  (THREE, DIMS, stepPhysics, T…) NO son visibles desde los módulos de
 *  las carpetas championships/<id>/. Este puente expone SÓLO LECTURA de
 *  las primitivas que un clon de La Locura necesita — ES ADITIVO: no
 *  cambia ni una línea de comportamiento del juego. Los módulos además
 *  importan 'three' por el importmap (misma instancia que el núcleo).
 *  ===================================================================== */
window.__PP_CORE = {
  DIMS,                        // dimensiones/física compartidas (objeto vivo)
  stepPhysics,                 // física real del ping-pong (con extra colliders)
  T,                           // traductor del núcleo (árbitro/mensajes)
  lang: () => __ppLang,        // idioma actual ('es'|'en')
  aiPresets: AI_PRESETS,       // presets de dificultad (para clonar escalado)
  scalePreset,                 // escalado de presets (mismo criterio que el core)
  ppPlayerName,                // v2.69: TU NOMBRE (lo usan los rankings de campeonatos)
  // v2.128 · INSIGNIA «¡CONSEGUIDO!» — un campeonato llama aquí al ganar
  // su duelo FINAL: panel GRANDE con la insignia del campeonato, texto
  // ¡CONSEGUIDO!, fanfarria y confeti. opts: { title, sub, msg, dur }.
  showChampConseguido(id, opts) {
    const G = (typeof window !== 'undefined') ? window.__game : null;
    // r241 · ECON1 · PREMIO DE CAMPEONATO vía stats.premio: coronación
    // (campeon:true / coronacion:true) = cuota champTituloDia (300); los
    // demás paneles de campeonato (etapas, leyenda, trofeos) = champEtapasDia
    // (40). Valores y topes en c02 — los módulos de campeonatos NO tocan
    // la economía: el ingreso se anuncia en el panel si no traía msg propio.
    if (G && G.stats) {
      try {
        const oC = opts || {};
        const pCH = G.stats.premio('champ', { titulo: !!(oC.campeon || oC.coronacion) });
        if (pCH.mon > 0 && typeof oC.msg !== 'string') {
          oC.msg = T('eco_champ_premio', { m: pCH.mon });
        }
      } catch (eEcoCH) { /* la economía jamás rompe la coronación */ }
    }
    if (G && typeof G.showChampConseguido === 'function') {
      try { G.showChampConseguido(id, opts); } catch (e) { /* nunca rompe */ }
    }
  },
  // v2.130 · INTRO DE CAMPEONATO (vídeo de la historia + botón JUGAR):
  // la lanza ChampLoader.launch(); los puentes sirven para QA/consola.
  showChampIntro(id) {
    const G = (typeof window !== 'undefined') ? window.__game : null;
    if (G && typeof G.showChampIntro === 'function') {
      try { G.showChampIntro(id); } catch (e) { /* nunca rompe */ }
    }
  },
  hideChampIntro(resume) {
    const G = (typeof window !== 'undefined') ? window.__game : null;
    if (G && typeof G.hideChampIntro === 'function') {
      try { G.hideChampIntro(resume); } catch (e) { /* nunca rompe */ }
    }
  },
};

/* =====================================================================
 *  v3.6.59 (ronda 67) · LA ACADEMIA EN TUS MANOS — r67 (V3.6.59)
 *  =====================================================================
 *  Informe del dueño tras V3.6.58, punto por punto:
 *  (1) «Siguen apareciendo solapes en los textos» → guion REORGANIZADO a
 *      9 pasos con layout estricto dentro de la zona negra + rejilla de
 *      modos 2×3 (antes dos pizarras) y textos cortos propios.
 *  (2) «El audio se superpone dos veces en varios momentos» → speakPlan
 *      (c03) CANCELA la voz anterior: una sola voz viva, la última gana
 *      (cierre de tutok→voz del paso siguiente, STICK y reintentos).
 *  (3) «Los mandos 3D que he subido que estén anclados a las manos reales
 *      y a los mandos reales, NO un modelo 3D moviéndose en el aire» →
 *      cada GLB vive DENTRO del espacio grip XR de SU mando (G.grips[h],
 *      seguido 1:1, orientación real: cabeza arriba, cara hacia delante,
 *      75% del tamaño r66). Sin giro, sin flotación, sin poses.
 *  (4) «que la raqueta fantasma también sea la que está real ya en nuestra
 *      mano y solo 1 raqueta no 2» → ADIÓS clones fantasma: una AURA
 *      dorada pulsa sobre la PALA REAL del juego (mismo paddleMount) en
 *      el momento «el mando es tu raqueta».
 *  (5) «piensa tú la mejor forma de explicarlo, muy sencilla y divertida»
 *      → guion de 9 pasos (antes 11): 0 bienvenida · 1 TU MANDO, TU
 *      RAQUETA (4 acciones + vaivén, fusionados) · 2 EL SAQUE (demo del
 *      PROFESOR sobre la mesa real con AROS GUÍA que se iluminan con los
 *      botes + 3 saques tuyos) · 3 el intercambio · 4 el marcador ·
 *      5 la práctica (6 devoluciones) · 6 botones · 7 los modos (UNA
 *      pizarra) · 8 ¡a jugar!.
 *  ---------------------------------------------------------------------
 *  v3.6.51 (ronda 59) · LA ACADEMIA — TUTORIAL INTERACTIVO DEL JUEGO
 *  =====================================================================
 *  Petición del dueño: «la gente entra, hay tanto menú y opciones que no
 *  saben ni cómo hacer para sacar». Respuesta: una academia guiada de
 *  LA ACADEMIA SOBRE LA MESA · r66 (V3.6.58) — informe del dueño tras
 *  V3.6.57: (1) «sigo escuchando un ruido molesto de bote continuo» → la
 *  bola queda DORMIDA (sin física, sin sonidos) en los pasos quietos
 *  (tutBolaViva en c12); (2) «las voces más pausadas y mejor entonación»
 *  → átomos Piper regenerados (length-scale 1,16 + respiros) y respiro
 *  entre átomos; (3) «el mando delante en el centro, y pongo AMBOS: el
 *  izquierdo (Y/X) y el derecho (B y A)» → DOS GLB reales centrados con
 *  anclas espejo; (4) «las zonas de los pulsadores menos transparentes y
 *  más fáciles de identificar» → halos opacos + ETIQUETA de la pieza;
 *  (5) «después de enseñar los mandos, una raqueta fantasma sobre ellos»
 *  → clon de la pala REAL con material aditivo; (6) «los textos se
 *  solapan» → pizarra re-espaciada; (7) «la simulación de reglas a una
 *  distancia sobre la mesa no tiene sentido: explícalo pausadamente
 *  SOBRE la mesa real» → paso 3 (saque demo REAL con los mandos + 3
 *  saques tuyos), paso 4 (intercambio REAL contra el rival hasta que
 *  falla + rotación cada 2 saques) y paso 5 (marcador BAJO sobre la mesa
 *  con saques reales: 11 por 2 y 10-10 cada punto), todo repetible y
 *  con confirmación por paso.
 *  11 PASOS sobre la MESA REAL (física de verdad, árbitro dormido en calib,
 *  IA dormida) con práctica en cada paso:
 *    0 bienvenida (voz) · 1 TUS MANDOS (2 GLB reales + 4 acciones reales
 *      + RAQUETA FANTASMA al dominarlos) · 2 LA PALA (vaivén)
 *    3 EL SAQUE (demo real sobre la mesa → 3 SAQUES válidos tuyos) ·
 *    4 EL INTERCAMBIO REAL (el rival devuelve hasta fallar; rotación) ·
 *    5 EL MARCADOR (11, +2 y 10-10 con saques reales en bucle) ·
 *    6 LAS DEVOLUCIONES (6 del profesor) · 7 BOTONES A/X (de verdad)
 *    8/9 LOS MODOS · 10 ¡YA SABES JUGAR!
 *  VOZ: cada paso narra al entrar (ES/EN según idioma, más pausada) y el
 *  STICK la repite. Cada paso exige SU acción — onboarding gamificado.
 *  r68 · LA RAQUETA DEL RIVAL: el profesor tiene PALA visible (la misma
 *  del juego) en el lado lejano — arma, barre y golpea la bola en su
 *  saque (demo y marcador) y en cada devolución (intercambio y
 *  práctica); los saques salen cuando la hoja pasa por la bola (adiós
 *  al golpe fantasma) y el paso 5 vuelve a tener rally (bola viva).
 *  Puertas de entrada: banner dorado del HUB · oferta de PRIMERA VEZ
 *  (pp_tut_asked, la escribe onSessionStart) · botón en AJUSTES.
 *  Salida: B o Y en cualquier momento → HALL + menú (sin «done»).
 *  ESTANQUEIDAD: no toca árbitro, IA ni marcador; el núcleo lo invoca vía
 *  game.tutV1 (guardias r59) + window.__PP_TUT.tick/onTrigger/drawAsk.
 *  ===================================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__PP_TUT) return;

  const STEPS = 9;              // r67 · guion REORGANIZADO (0..8): menos pizarra, más mesa
  const SWAY_META = 0.55;       // segundos de vaivén firme (paso 1, raqueta)
  const SAQ_META = 3;           // r64 · saques válidos para superar el paso 2
  const DEVOL_META = 6;         // r64 · devoluciones para superar el paso 5
  const DEMO_MIN = 6;           // r65 · segundos de demo de reglas antes del OK
  const MANDO_ESC = 0.154;      // r67 · 75% del tamaño r66 (0.205): petición del dueño

  let G = null;                 // PingPongGame activo mientras dura la academia
  let active = false;
  let grp = null, cv = null, cc = null, tex = null, mesh = null;
  let anclados = null;          // r67 · mandos ANCLADOS a los grips reales
                                //        [{mano, mont, glb, halos}, ×2]
  let mandosVis = 0;            // r67 · opacidad del conjunto anclado (fade)
  let mandosVisMeta = 0;        // r67 · objetivo: 1 = en las manos · 0 = oculto
  let auraMats = null;          // r67 · auras de la pala REAL (UNA sola raqueta)
  let auraOp = 0;               // r67 · opacidad actual de la aura
  let auraMeta = 0;             // r67 · objetivo del fade de la aura
  let etiqueta = null;          // sprite-etiqueta (hija del mando de la pala)
  let etiquetaTxt = '';         // texto de la etiqueta ya pintado
  let mando = null;             // mando anclado de la mano ACTIVA (compat QA)
  let mandoSpin = null;         // grupo interior del mando activo (compat QA)
  let mandoT = 0;               // reloj (pulso de halos)
  let mandoMats = [];           // materiales de AMBOS GLB (fade + pulso)
  let halos = null;             // r67 · { pieza: [Sprite izq, Sprite der] }
  let hlParte = null;           // pieza resaltada ahora mismo
  let hlParteQA = null;         // r121 · anulador sólo-sondas (qaHl)
  let pizImg = null;            // r65 · imagen de la pizarra decodificada

  let step = 0;
  let subfase = 0;              // r65 · acción actual del paso 1 (0..4)
  let pend1b = false;           // r114 · tutv1b (el gatillo) espera a los mandos visibles
  let pend1bT = 0;              // r114 · guarda: narra aun si el GLB tarda o falla
  let sway = 0;                 // progreso del paso 2 (vaivén de la pala)
  let demoT = 0;                // r65 · segundos de demo de reglas ya vistos
  let saqCount = 0;             // saques válidos del paso 5
  let saqLatch = false;         // el lanzamiento EN VUELO ya contó (1 vez)
  let saqBote1 = false;         // r70 · la bola YA BOTÓ en TU campo (saque válido)
  let saqBote2 = false;         // r70 · y DESPUÉS en el campo del rival
  let flashOk = 0;              // aviso verde «saque válido» (s restantes)
  let hitCount = 0;             // devoluciones del paso 6
  let aiReturned = false;       // el profesor ya devolvió ESTE vuelo
  let farBounced = false;       // la bola ya botó en el campo lejano (paso 6)
  let fase = 'espera_golpe';    // submáquina del paso 6
  let deadT = 0;                // bola muerta acumulada (paso 6, refeed)
  let flashAgain = 0;           // aviso «otra vez» del paso 5 (s restantes)
  let lastHand = -1;            // paso 7: mano al entrar
  let narrKeys = null;          // r65 · último plan de voz (stick = repetir)
  let narrRetry = 0;            // r65 · reintento si el banco aún decodifica
  let holo = null;              // r65 · grupo del holo-demo de reglas (escena)
  let holoT = 0;                // r65 · reloj del holo
  let holoPips = null;          // r65 · pips del marcador (paso 5)
  let holoGhost = null;         // r65 · bola fantasma (marcador)
  let holoTokens = null;        // r65 · fichas de saque (paso 5)
  let holoCartel2 = null;       // r66 · cartel secundario (+2 PARA GANAR)
  let submodo = 'demo';         // r66 · paso 3: 'demo' | 'practica'
  let demoFase = 0;             // r66 · fase del ciclo de demo (saque/marcador)
  let demoFaseT = 0;            // r66 · segundos en la fase actual
  let demoTxt = null;           // r66 · aviso transitorio del demo ({txt,col,t})
  let demoBote1 = false;        // r66 · la demo ya botó en campo propio
  let demoBote2 = false;        // r66 · la demo ya botó en campo rival
  let demoCiclos = 0;           // r66 · ejemplos completos vistos (paso 3)
  let demoPtos = 0;             // r66 · puntos anotados en el marcador (paso 5)
  let demoDeuce = false;        // r66 · el marcador llegó a 10-10 (paso 5)
  let rfFase = 'saque';         // r66 · paso 4: saque→vuelo→devolución→…
  let rfVueltas = 0;            // r66 · devoluciones ya hechas en el paso 4
  let rfHecho = false;          // r66 · el intercambio del paso 4 ya se ganó
  let rfVueltaVista = false;    // r66 · la devolución del rival ya se ejecutó
  let rfT = 0;                  // r120 · vigilante de fase (ver RELOJ abajo)
  const btn5Prev = [true, true]; // B/Y por mando (true = no saltar al entrar)
  const btn1Prev = [true, true]; // r65 · grip por mando (borde)
  const btn3Prev = [true, true]; // r65 · stick-click por mando (repetir voz)
  const btn4Prev = [true, true]; // r65 · A/X por mando (borde)
  let repaintT = 0;
  let raqGrp = null;            // r68 · LA RAQUETA DEL RIVAL (escena mundo)
  let raqVis = null;            // r68 · visual interior (pala del juego)
  let raqModo = 'oculta';       // r68 · oculta | reposo | prep | golpe
  let raqT = 0;                 // r68 · reloj del modo actual
  let raqDe = null;             // r68 · origen del golpe (al iniciarlo)
  let raqContacto = null;       // r68 · punto de contacto con la bola
  let raqMeta = null;           // r68 · punto de acompañamiento
  let feed5T = 0;               // r68 · cuenta atrás del saque del profesor (paso 5)
  let quieta5T = 0;             // r74 · vigía de la práctica: bola quieta sin progreso
  let auraGrp = null;           // r69 · el grupo de la aura (para DESMONTARLO de verdad)
  let devPend = 0;              // r69 · cuenta atrás del lanzamiento (golpe honesto)
  let devFin = null;            // r69 · destino del golpe pendiente ('fallo'|'ida'|'practica')
  let devVelFn = null;          // r69 · fábrica de la velocidad (desde la bola VIVA)
  const _cero = (typeof THREE !== 'undefined')
    ? new THREE.Vector3(0, 0, 0) : null;

  const g = () => (typeof window !== 'undefined' ? window.__game : null);

  /* ---- ASSETS r65 · mando GLB del dueño + pizarra (ficheros externos, C2 r129) */
  const TUT_MANDO_GLB = 'assets/externos/mando_izq.glb';   // C2 (r129): antes base64 embebido
  const TUT_MANDO_DER_GLB = 'assets/externos/mando_der.glb';   // C2 (r129): antes base64 embebido

/* r83 · LOS MISMOS MANDOS para el AJUSTE DE PALA: los GLB reales del
 * tutorial (izq Mando.glb · der mando_derecho.glb) expuestos para que el
 * núcleo monte la RÉPLICA 3D de referencia cuando el passthrough no está
 * disponible (fallback del ajuste en AJUSTES › PALA). */
if (typeof window !== 'undefined') {
  window.__PP_MANDO_GLB = { izq: TUT_MANDO_GLB, der: TUT_MANDO_DER_GLB };
}

  const TUT_PIZARRA = 'assets/externos/pizarra.webp';   // C2 (r129): antes base64 embebido

  /* ---------------- panel del tutorial (colgado del RIG) ------------- */
  function buildPanel() {
    if (grp || !G || !G.rig || typeof THREE === 'undefined') return;
    cv = document.createElement('canvas');
    // r65 · PIZARRA del dueño: canvas 1408×768 (resolución nativa de
    // Pizarra.png) y plano 1.24×0.6765 (misma proporción 1.833) — texto
    // estilo tiza SOBRE LA ZONA NEGRA (interior x 170..1190 · y 168..618),
    // con los stickers (birrete y pala) siempre visibles en las esquinas.
    cv.width = 1408; cv.height = 768;
    cc = cv.getContext('2d');
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 0.6765),
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthTest: false, depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.renderOrder = 985;
    grp = new THREE.Group();
    grp.add(mesh);
    grp.position.set(0, 1.52, -0.86);   // delante del jugador, sobre la mesa
    grp.rotation.x = 0.05;
    grp.visible = false;
    G.rig.add(grp);
    asegurarPizarra();                  // r65 · decodifica la pizarra (webp)
    buildMandosAnclados();              // r67 · mandos GLB ANCLADOS a los grips
    buildRaqueta();                     // r68 · LA RAQUETA DEL RIVAL (escena)
  }
  /* decodifica Pizarra.png (webp embebido) para pintarla de fondo */
  function asegurarPizarra() {
    if (pizImg || !TUT_PIZARRA) return;
    try {
      const im = new Image();
      im.onload = () => { pizImg = im; if (active) paintStep(); };
      im.onerror = () => { pizImg = null; };
      im.src = TUT_PIZARRA;
    } catch (e) { /* sin pizarra: fondo oscuro de respaldo */ }
  }
  /* r115 · DESPACHADOR DE GPU DE LA ACADEMIA — hasta hoy el desmontaje
   * quitaba los objetos de la escena pero NUNCA llamaba dispose(): las
   * geometrías, materiales y CanvasTextures del panel, los mandos GLB, el
   * holo-marcador, los aros y la raqueta del rival seguían RESIDIRIENDO en
   * la GPU durante el partido siguiente (el informe del dueño: imagen
   * congelada a ráfagas tras la academia — presión GPU que antes no
   * existía). El juego ya sufrió saturación GPU medida (r14, 38 fps);
   * esta ronda deja la partida limpia: dispose() libera el buffer de la
   * GPU y three.js lo re-sube transparentemente si algo se vuelve a
   * pintar (idempotente y a prueba de todo).                              */
  function _despachar(o) {
    if (!o) return;
    try {
      o.traverse((h) => {
        try { if (h.geometry) h.geometry.dispose(); } catch (eG) { /* */ }
        const ms = Array.isArray(h.material) ? h.material
          : (h.material ? [h.material] : []);
        for (const m of ms) {
          try { if (m.map) m.map.dispose(); } catch (eM) { /* */ }
          try { if (m.envMap) m.envMap.dispose(); } catch (eE) { /* */ }
          try { m.dispose(); } catch (eD) { /* */ }
        }
      });
    } catch (eT) { /* nunca rompe la salida */ }
  }
  function teardownPanel() {
    try { if (grp && G && G.rig) G.rig.remove(grp);
          else if (grp && grp.parent) grp.parent.remove(grp); } catch (e) { /* */ }
    _despachar(grp);                    // r115 · la GPU del panel sale AHORA
    // r67 · los mandos ANCLADOS salen de los grips reales (cada mont es
    // hijo de G.grips[h] — desmontarlos NO toca la pala ni el mando XR)
    if (anclados && G && G.grips) {
      for (const a of anclados) {
        try { if (a && a.mont && a.mont.parent) a.mont.parent.remove(a.mont); }
        catch (e2) { /* */ }
        _despachar(a && a.mont);        // r115 · GLB+halos fuera de la GPU
      }
    }
    limpiarRaqueta();                   // r68 · la pala del rival sale con el guion
    limpiarAura();                      // r69 · la AURA sale del mount (adiós al halo fantasma)
    grp = null; cv = null; cc = null; tex = null; mesh = null;
    anclados = null; mando = null; mandoSpin = null;
    mandoMats = []; halos = null;
    auraMats = null; auraOp = 0; auraMeta = 0;
    mandosVis = 0; mandosVisMeta = 0;
    etiqueta = null; etiquetaTxt = '';
    hlParte = null;
    pend1b = false; pend1bT = 0;
    pizImg = null;
  }

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) { c.roundRect(x, y, w, h, r); return; }
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  /* ---------- MANDOS GLB REALES del dueño (Touch Plus) · r66 ---------
   * «El mando que te he pasado corresponde con el izquierdo (botones Y y
   * X), así que te voy a pasar el derecho también (mando_derecho.glb, con
   * los botones B y A) para que pongas ambos en el tutorial. El mando
   * debería mostrarse delante en el centro en un punto de visión cómodo».
   * DOS modelos EXACTOS (izq Mando.glb · der mando_derecho.glb, meshes
   * fusionados) flotando CENTRADOS bajo la pizarra, con HALOS OPACOS por
   * pieza (anclas espejo verificadas por clustering geométrico) +
   * ETIQUETA de la pieza pedida + RAQUETA FANTASMA que aparece sobre
   * ellos («para asociar que el mando va a ser nuestra raqueta»).        */
  const ANCLAS_MANDO = {
    // r121 · MEDIDAS EN EL NAVEGADOR sobre los modelos REALES montados
    // (mando_izq/der.glb vía GLTFLoader, transformaciones de nodos
    // aplicadas): clústeres de vértices por pieza → centroide / (esc·1.12).
    // IZQ: gatillo saliendo bajo la cara en −x; stick = círculo grande de
    // la cara (+x); botones = círculo pequeño (−x); grip = banda del mango.
    gatillo: [-0.0044, -0.0161, 0.0334],
    stick:   [0.0169, 0.0156, 0.0365],
    botones: [-0.0098, 0.0150, 0.0343],
    grip:    [0.0018, -0.0186, -0.0080],
  };
  /* El derecho ES el espejo geométrico del izquierdo (verificado r121:
   * gatillo +x, stick en −x, botones en +x — y/z idénticos; el grip sale
   * del CENTRO DE CAJA del mango puro, estable entre triangulaciones). */
  const ANCLAS_MANDO_DER = {
    gatillo: [0.0044, -0.0161, 0.0334],
    stick:   [-0.0169, 0.0156, 0.0365],
    botones: [0.0098, 0.0150, 0.0343],
    grip:    [-0.0021, -0.0185, -0.0072],
  };
  function _haloTex() {
    const cvh = document.createElement('canvas');
    cvh.width = 64; cvh.height = 64;
    const g2 = cvh.getContext('2d');
    // r66 · núcleo OPACO (el dueño: «las zonas deben verse mejor, menos
    // transparentes y más fáciles de identificar»): disco blanco sólido
    // con borde ámbar grueso y halo corto.
    const rg = g2.createRadialGradient(32, 32, 1, 32, 32, 30);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.42, 'rgba(255,214,90,0.98)');
    rg.addColorStop(0.72, 'rgba(255,180,40,0.55)');
    rg.addColorStop(1, 'rgba(255,180,40,0)');
    g2.fillStyle = rg;
    g2.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(cvh);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  /* etiqueta de la pieza pedida: píldora legible (fondo oscuro + borde
   * ámbar + texto blanco grande), billboard sobre el mando */
  function _etiquetaSprite() {
    const cvh = document.createElement('canvas');
    cvh.width = 512; cvh.height = 160;
    const t = new THREE.CanvasTexture(cvh);
    t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: t, transparent: true, opacity: 0, depthTest: false,
    }));
    sp.scale.set(0.30, 0.094, 1);
    sp.renderOrder = 996;
    sp.__cv = cvh;
    return sp;
  }
  function pintaEtiqueta(sp, txt) {
    if (!sp || sp.__txt === txt) return;
    sp.__txt = txt;
    const g2 = sp.__cv.getContext('2d');
    g2.clearRect(0, 0, 512, 160);
    g2.font = '800 58px Outfit, system-ui, sans-serif';
    const w = Math.min(488, g2.measureText(txt).width + 56);
    g2.fillStyle = 'rgba(10,14,22,0.86)';
    g2.beginPath();
    if (g2.roundRect) g2.roundRect((512 - w) / 2, 26, w, 108, 34);
    else g2.rect((512 - w) / 2, 26, w, 108);
    g2.fill();
    g2.strokeStyle = 'rgba(255,210,87,0.95)';
    g2.lineWidth = 7;
    g2.stroke();
    g2.fillStyle = '#ffffff';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    let s = 58;
    g2.font = '800 ' + s + 'px Outfit, system-ui, sans-serif';
    while (s > 30 && g2.measureText(txt).width > w - 40) {
      s -= 2;
      g2.font = '800 ' + s + 'px Outfit, system-ui, sans-serif';
    }
    g2.fillText(txt, 256, 82);
    sp.material.map.needsUpdate = true;
  }
  /* ---------- MANDOS GLB REALES · r67 · ANCLADOS A LAS MANOS ----------
   * El dueño tras V3.6.58: «Los mandos 3D que he subido que estén anclados
   * a las manos reales y a los mandos reales, NO un modelo 3D moviéndose en
   * el aire. Que parezca que los tenemos en las manos… y más pequeños,
   * como un 75% del tamaño actual». Cada GLB (izq Y/X · der B/A) vive DENTRO
   * del espacio grip de SU mando XR (G.grips[h]) — sigue la mano 1:1, con
   * la orientación EXACTA del mando real: cabeza (+Y del GLB) hacia arriba
   * del mango y cara (+Z del GLB) hacia delante (-Z del grip, giro 180°).
   * Los HALOS y la ETIQUETA viajan con el mando REAL: las explicaciones se
   * dan SOBRE lo que el jugador tiene en la mano.                       */
  function _montaMando(gltf, anclas, texHalo) {
    const modelo = gltf.scene;
    const box = new THREE.Box3().setFromObject(modelo);
    const cen = box.getCenter(new THREE.Vector3());
    const tam = box.getSize(new THREE.Vector3());
    const esc = MANDO_ESC / Math.max(tam.x, tam.y, tam.z, 0.01);
    modelo.position.sub(cen);
    modelo.scale.setScalar(esc);
    modelo.traverse((o) => {
      if (o.isMesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          m.transparent = true;               // r67 · fade del conjunto
          m.emissive = new THREE.Color('#ffd257');
          m.emissiveIntensity = 0;
          mandoMats.push(m);
        }
      }
    });
    // giro 180°: la cara del GLB (+Z, stick/botones) mira hacia -Z del grip
    // (hacia delante, como el mando REAL en la mano) y la cabeza queda arriba
    const glb = new THREE.Group();
    glb.rotation.y = Math.PI;
    glb.add(modelo);
    // halos OPACOS sobre las piezas (anclas en espacio GLB, escaladas)
    const hs = {};
    for (const k in anclas) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texHalo, color: 0xffd257, transparent: true,
        opacity: 0, depthTest: false, blending: THREE.AdditiveBlending,
      }));
      sp.position.fromArray(anclas[k]).multiplyScalar(esc * 1.12);
      sp.scale.setScalar(0.046);              // r67 · con el mando al 75%
      sp.renderOrder = 990;
      glb.add(sp);
      hs[k] = sp;
    }
    return { glb, esc, halos: hs };
  }
  function buildMandosAnclados() {
    if (anclados || !G || !G.grips || typeof THREE === 'undefined' ||
        !GLTFLoader || !TUT_MANDO_GLB || !TUT_MANDO_DER_GLB) return;
    try {
      const texHalo = _haloTex();
      etiqueta = _etiquetaSprite();
      etiqueta.material.opacity = 0;
      anclados = [];
      const defs = [
        { mano: 'left', bin: TUT_MANDO_GLB, anclas: ANCLAS_MANDO },
        { mano: 'right', bin: TUT_MANDO_DER_GLB, anclas: ANCLAS_MANDO_DER },
      ];
      for (let h = 0; h < 2; h++) {
        // r121 · LATERALIDAD: el default del núcleo es ['right','right'] y
        // el find por handOf montaba el modelo DERECHO en LAS DOS manos
        // (la marca de un lado caía donde no hay pieza). Sólo se consulta
        // handOf cuando de verdad declara dos lados distintos; si no, cae
        // por índice (mano 0 = modelo izq, mano 1 = modelo der).
        const sep = G.handOf && G.handOf[0] !== G.handOf[1];
        const def = sep ? (G.handOf[h] === 'left' ? defs[0] : defs[1])
                        : defs[h];
        const mont = new THREE.Group();
        mont.name = 'ppTutMando' + h;
        // el origen del grip queda dentro del mango: el centro del modelo
        // sube un pelín (la cabeza por encima de la palma, mango abajo)
        mont.position.set(0, 0.024, 0);
        try { G.grips[h].add(mont); } catch (eG) { continue; }
        const reg = { mano: h, mont, glb: null, halos: null, esc: MANDO_ESC };
        anclados.push(reg);
        fetch(def.bin)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
          .then((buf) => {
            new GLTFLoader().parse(buf, '', (gltf) => {
              if (!anclados || anclados.indexOf(reg) < 0) return;
              const m = _montaMando(gltf, def.anclas, texHalo);
              mont.add(m.glb);
              reg.glb = m.glb; reg.halos = m.halos; reg.esc = m.esc;
              if (h === (G ? G.paddleHand : 1)) {
                mando = m.glb;                    // compat QA: mando de la pala
                mandoSpin = m.glb;
              }
              _recolocaEtiqueta();
            }, () => { /* sin GLB: el panel funciona igual */ });
          })
          .catch(() => { /* sin GLB: el panel funciona igual */ });
      }
      _ponAuraPala();
    } catch (e) { /* nunca rompe el arranque de la academia */ }
  }
  /* la ETIQUETA vive sobre el mando REAL de la mano de la pala */
  function _recolocaEtiqueta() {
    try {
      if (!etiqueta || !anclados || !G) return;
      const a = anclados[G.paddleHand] || anclados[0];
      if (a && etiqueta.parent !== a.mont) {
        if (etiqueta.parent) etiqueta.parent.remove(etiqueta);
        a.mont.add(etiqueta);
        etiqueta.position.set(0, MANDO_ESC * 0.92, 0);   // sobre la cabeza
      }
    } catch (e) { /* decorativo */ }
  }
  /* LA ÚNICA RAQUETA: la pala REAL que ya está en la mano (el dueño: «la
   * raqueta fantasma también sea la que está real ya en nuestra mano y solo
   * 1 raqueta no 2»). Sin clones: una AURA dorada sobre la hoja de la pala
   * del juego, montada en el MISMO paddleMount que la pala visual.       */
  function _ponAuraPala() {
    try {
      if (auraMats || !G || !G.paddleMounts || typeof THREE === 'undefined') return;
      const mount = G.paddleMounts[G.paddleHand];
      if (!mount) return;
      const texHalo = _haloTex();
      const mats = [];
      const grpA = new THREE.Group();
      grpA.name = 'ppTutAuraPala';
      for (const yy of [0.10, 0.17]) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: texHalo, color: 0xffd257, transparent: true,
          opacity: 0, depthTest: false, blending: THREE.AdditiveBlending,
        }));
        sp.position.set(0, yy, 0);
        sp.scale.setScalar(yy > 0.12 ? 0.24 : 0.18);   // halo grande en la hoja
        sp.renderOrder = 993;
        grpA.add(sp);
        mats.push(sp.material);
      }
      const viejo = mount.getObjectByName('ppTutAuraPala');
      if (viejo) { try { mount.remove(viejo); } catch (eV) { /* */ } }   // r69 · autocura
      mount.add(grpA);
      auraGrp = grpA;                    // r69 · referencia para DESMONTARLO
      auraMats = mats;
    } catch (e) { /* decorativo: sin aura todo sigue */ }
  }
  /* resalte por paso/subfase: ¿qué pieza menciona el guion ahora mismo? */
  function hlDePaso() {
    // r121 · LA MARCA DESDE EL COMIENZO (petición del dueño: «la marca
    // inicial sobre los grips... debe aparecer desde el comienzo»): en la
    // BIENVENIDA (paso 0) los mandos ya se presentan con el GRIP marcado —
    // se ven con su marca antes de que se pida la primera acción.
    if (step === 0) return 'grip';
    if (step === 1 && subfase < 4) {
      // r116 · EL RESALTE SIGUE A LA VISIBILIDAD, NO AL TEMPORIZADOR —
      // el informe del dueño tras GL1: «se dice "pulsa el gatillo de la
      // réplica que aparecerá resaltado"… y el resalte no aparece». Causa:
      // r114 apagaba el halo sólo MIENTRAS pend1b (el guard de 7 s narra la
      // voz AUNQUE el GLB no haya anclado todavía — y con el banco de voz de
      // 58 MB decodificando en el mismo hilo al arrancar, 7 s se quedan
      // cortos). Resultado: voz sin halo, y si el jugador pulsaba para
      // probar, la subfase avanzaba y el resalte no llegaba NUNCA. La regla
      // correcta es UNA: el gatillo se resalta exactamente cuando las
      // réplicas están de verdad en las manos (fade ≥ 0.8) — la voz llega
      // antes o después, pero el resalte NUNCA miente. Sin GLB no hay halo
      // (nada que resaltar: el paso sigue jugable, igual que r114).
      // r119b · SIN PUERTA ALGUNA (petición del dueño tras TUT1: «mejor que
      // los mandos se presenten con el resalte ya aplicado al inicio de su
      // carga»): el gatillo llega RESALTADO desde el arranque del paso — la
      // opacidad del halo multiplica mandosVis, así que se enciende A LA VEZ
      // que los mandos funden de entrada y crece con ellos (antes, con el
      // banco de voz decodificando en el hilo, el fade se arrastraba y las
      // puertas sucesivas 0.8/0.35 dejaban la primera acción a ciegas).
      // El resalte NUNCA miente: nada se ve mientras no hay mandos, y sin
      // GLB no hay halo (el paso sigue jugable, igual que r114).
      return ['gatillo', 'grip', 'stick', 'botones'][Math.min(subfase, 3)];
    }
    return null;
  }
  function txtDeEtiqueta(parte) {
    if (!parte) return '';
    if (parte === 'botones') {
      return T('tut_lab_btns_i') + '  ·  ' + T('tut_lab_btns_d');
    }
    // r114 · el gatillo se etiqueta: la clave vive como tut_lab_trigger —
    // antes se pedía tut_lab_gatillo (inexistente) y la píldora salía VACÍA
    // justo en la primera acción que se le pide al jugador.
    return T('tut_lab_' + (parte === 'gatillo' ? 'trigger' : parte)) || '';
  }
  /* r67 · tick de los mandos ANCLADOS: NADA de giro ni flotación (van
   * pegados a los mandos reales) — sólo fades, pulso de halos y etiqueta */
  function tickMandos(dt) {
    if (!G) return;
    mandoT += dt;
    const k = Math.min(1, dt * 4.5);
    mandosVis += (mandosVisMeta - mandosVis) * k;
    // fade de los GLB anclados (opacidad de TODOS sus materiales)
    for (const m of mandoMats) {
      try {
        m.opacity = mandosVis;
        m.emissiveIntensity = hlParte ? (0.16 + 0.1 * Math.sin(mandoT * 5)) : 0;
      } catch (e) { /* */ }
    }
    for (const a of (anclados || [])) {
      try { if (a.mont) a.mont.visible = mandosVis > 0.02; } catch (e) { /* */ }
    }
    // LA ÚNICA RAQUETA: aura sobre la pala real (fade)
    // r74 · LA AURA SIGUE LA MANO (informe del dueño: «si cambiamos la pala
    // de mano ese efecto de glow no está presente»): la aura se montaba UNA
    // vez sobre el paddleMount de LA MANO DE ENTONCES — con A/X la pala
    // viaja a la otra montura y el glow quedaba huérfano en la mano vacía.
    // Ahora, cada frame y sin coste, si la aura no cuelga de la montura
    // ACTIVA se re-papa inmediatamente (remove + add, misma identidad).
    auraOp += (auraMeta - auraOp) * Math.min(1, dt * 3.2);
    if (auraMats) {
      try {
        if (auraGrp && G.paddleMounts && auraGrp.parent !==
            G.paddleMounts[G.paddleHand | 0] &&
            G.paddleMounts[G.paddleHand | 0]) {
          const viejo = auraGrp.parent;
          if (viejo) { try { viejo.remove(auraGrp); } catch (eR) { /* */ } }
          G.paddleMounts[G.paddleHand | 0].add(auraGrp);
        }
      } catch (eAura) { /* decorativo */ }
      const pulso = 0.55 + 0.45 * Math.sin(mandoT * 4.2);
      for (const m of auraMats) {
        try { m.opacity = auraOp * pulso; } catch (e) { /* */ }
      }
    }
    // halos de la pieza pedida (en el mando REAL de cada mano)
    // r121 · anulador sólo-QA: la sonda fuerza la pieza (qaHl) para medir
    // los halos contra el modelo real; el juego nunca la usa.
    hlParte = hlParteQA !== null ? hlParteQA : hlDePaso();
    const pulso = (0.72 + 0.28 * Math.sin(mandoT * 5)) * mandosVis;
    for (const a of (anclados || [])) {
      if (!a.halos) continue;
      for (const kk in a.halos) {
        try {
          a.halos[kk].material.opacity = (kk === hlParte) ? pulso : 0;
        } catch (e) { /* */ }
      }
    }
    if (etiqueta) {
      const t = hlParte ? txtDeEtiqueta(hlParte)
        : (auraMeta > 0.3 ? T('tut_lab_pala') : '');
      if (t) {
        pintaEtiqueta(etiqueta, t);
        etiqueta.material.opacity = Math.min(1,
          etiqueta.material.opacity + dt * 6) * mandosVis;
      } else {
        etiqueta.material.opacity = Math.max(0, etiqueta.material.opacity - dt * 6);
      }
    }
  }
  function bolaPalmDemo() {
    // r71 · bola de la demo del PROFESOR: ELEVADA y justo detrás del borde
    // (la pala del rival es la referencia visual). La posición antigua
    // (apoyada a la ALTURA de la mesa, 17 cm detrás del borde) hacía
    // IMPOSIBLE el saque reglamentario: ningún arco que parte descendiendo
    // desde la altura de la mesa puede botar antes en SU campo — el solver
    // no encontraba candidatos y caía SIEMPRE al fallback (lob directo al
    // campo del jugador: UN solo bote, el fallo que vio el dueño).
    // Verificado empíricamente (scripts/_r71_verifica_palma.mjs): desde
    // aquí el solver devuelve 100/100 saques con bote propio profundo en
    // SU campo + bote cómodo en el nuestro (margen de red ≥ 49 mm) y la
    // bola queda a 100 mm de la guardia de la raqueta (barrido natural).
    const C = DIMS.tableCenterZ, HL = DIMS.tableHalfLength, TY = DIMS.tableTopY;
    return new THREE.Vector3(0.10, TY + 0.34, C - HL - 0.16);
  }

  /* ---------------- LA RAQUETA DEL RIVAL (r68) ------------------------
   * El dueño tras V3.6.59: «la pelota en el saque y en el juego debe ser
   * golpeada por la raqueta del rival; en estos momentos permanece quieta
   * y la pelota la golpea un fantasma». Hasta hoy el PROFESOR no tenía
   * pala: la bola salía (saque demo, devoluciones y feeds de práctica)
   * desde el aire vacío. Esta es SU pala — la MISMA del juego
   * (makePaddleVisual 'center': la hoja en el origen, pensado para la IA)
   * — viva en la escena mundo al lado lejano de la mesa: ARMA (retroceso
   * siguiendo la bola), BARRE hasta ella y el golpe REAL sale cuando la
   * hoja pasa por la bola (los saques quietos esperan al blade: el launch
   * se dispara a RAQ_T_GOLPE, el mismo tramo de la barra). Sólo actúa en
   * los pasos 2-5 (los de mesa); en el resto ni está. Además el paso 5
   * (devoluciones) tenía la bola CONGELADA tras el feed (nadie ponía
   * tutBolaViva=true en ese paso desde la renumeración r67): el saque del
   * profesor ahora sale con la hoja y pone la bola viva — el rally
   * vuelve a existir.                                                   */
  const RAQ_T_GOLPE = 0.13;     // s de la barra hasta la bola (contacto)
  const RAQ_T_FT = 0.30;        // s de acompañamiento tras el golpe
  function buildRaqueta() {
    if (raqGrp || !G || !G.scene || typeof THREE === 'undefined') return;
    raqGrp = new THREE.Group();
    raqGrp.name = 'ppTutRaquetaRival';
    raqVis = makePaddleVisual(G.paddleModelRef, 'center');
    raqVis.rotation.set(-0.42, 0.08, 0);   // cara al jugador (+z), en guardia
    raqGrp.add(raqVis);
    raqGrp.position.set(0.17, DIMS.tableTopY + 0.38,
      DIMS.tableCenterZ - DIMS.tableHalfLength - 0.10);
    raqGrp.visible = false;
    // r70 · AL RIG, COMO LA MESA Y LA BOLA: la raqueta del profesor vivía
    // en G.scene (mundo crudo) mientras mesa, bola y pala IA viven en el
    // RIG (el espacio de referencia XR) — con el recentrado del Quest la
    // raqueta quedaba DESPLAZADA respecto a la mesa («problemas de
    // colocación», «desfasada y no golpea la pelota» y, ya en v3.6.61,
    // «el rival golpea pero no aparece su raqueta»: golpeaba fuera de
    // campo visual). El rig es SU espacio — las mismas coordenadas que la
    // física usa para la bola y el barrido.
    G.rig.add(raqGrp);
    raqDe = new THREE.Vector3();
    raqContacto = new THREE.Vector3();
    raqMeta = new THREE.Vector3();
    raqModo = 'oculta'; raqT = 0; feed5T = 0;
  }
  function limpiarRaqueta() {
    if (raqGrp) {
      try { if (raqGrp.parent) raqGrp.parent.remove(raqGrp); } catch (e) { /* */ }
      _despachar(raqGrp);               // r115 · la GPU de la pala rival también
    }
    raqGrp = null; raqVis = null; raqDe = null; raqContacto = null;
    raqMeta = null; raqModo = 'oculta'; raqT = 0; feed5T = 0;
  }
  /* r69 · LA AURA SE DESMONTA DE VERDAD: hasta hoy teardownPanel anulaba
   * auraMats pero el grupo ppTutAuraPala SE QUEDABA colgado del
   * paddleMount con la última opacidad del pulso congelada — el «halo
   * marcado sobre nuestra propia pala» que el dueño veía en partido y
   * campeonatos después de la academia. Ahora sale del grafo y libera
   * sus materiales; si quedara algún huérfano, sale por nombre.        */
  function limpiarAura() {
    if (auraGrp) {
      try { if (auraGrp.parent) auraGrp.parent.remove(auraGrp); } catch (eA) { /* */ }
      try {
        auraGrp.traverse((o) => {
          if (o.material) { try { o.material.dispose(); } catch (eD) { /* */ } }
        });
      } catch (eT) { /* */ }
    } else {
      try {
        if (G && G.paddleMounts) {
          const m2 = G.paddleMounts[G.paddleHand];
          const viejo = m2 && m2.getObjectByName && m2.getObjectByName('ppTutAuraPala');
          if (viejo) m2.remove(viejo);
        }
      } catch (eN) { /* */ }
    }
    auraGrp = null; auraMats = null; auraOp = 0; auraMeta = 0;
  }
  function raquetaReposo() {
    if (raqGrp) { raqModo = 'reposo'; raqT = 0; }
  }
  function raquetaPreparar() {
    if (!raqGrp) return;
    raqModo = 'prep'; raqT = 0;
    raqGrp.visible = true;          // r70 · defensivo: el arma NUNCA queda oculta
  }
  function raquetaGolpe(x, y, z, fx) {
    if (!raqGrp || !raqDe) return;
    raqGrp.visible = true;          // r70 · defensivo: el golpe SIEMPRE se ve
    raqDe.copy(raqGrp.position);
    raqContacto.set(x, y, z);
    const f = (fx === undefined) ? 1 : fx;
    raqMeta.set(x + 0.03, y + 0.16, z + 0.55 * f);
    raqModo = 'golpe'; raqT = 0;
  }
  function tickRaqueta(dt) {
    if (!raqGrp || !raqVis || !G || !G.ball) return;
    const conRival = (step >= 2 && step <= 5);
    raqGrp.visible = conRival;
    if (!conRival) { raqModo = 'oculta'; return; }
    raqT += dt;
    const C = DIMS.tableCenterZ, HL = DIMS.tableHalfLength, TY = DIMS.tableTopY;
    const k = 1 - Math.exp(-dt * 7.5);
    if (raqModo === 'golpe') {
      const tB = RAQ_T_GOLPE + RAQ_T_FT;
      if (raqT <= RAQ_T_GOLPE) {
        // TRAMO A · la hoja BARRE hasta la bola (ease-in: arranca suave y
        // llega EXACTO al contacto cuando el saque/devolución sale).
        // r69 · CONTACTO VIVO: el punto de contacto persigue a la bola en
        // vuelo (devoluciones) — al cerrar el tramo el blade está EXACTO
        // sobre ella aunque la bola avance (saques quietos: idéntico).
        const u = (raqT / RAQ_T_GOLPE) * (raqT / RAQ_T_GOLPE);
        try { raqContacto.copy(G.ball.pos); } catch (eC) { /* */ }
        raqGrp.position.lerpVectors(raqDe, raqContacto, u);
        raqVis.rotation.x = -0.55 + 0.45 * u;   // la cara cierra al impactar
      } else if (raqT <= tB) {
        // TRAMO B · acompañamiento hacia la red (ease-out, cara abierta)
        const u = 1 - Math.pow(1 - (raqT - RAQ_T_GOLPE) / RAQ_T_FT, 2);
        raqGrp.position.lerpVectors(raqContacto, raqMeta, u);
        raqVis.rotation.x = -0.10 + 0.40 * u;
      } else { raqModo = 'reposo'; raqT = 0; }
      return;
    }
    if (raqModo === 'prep') {
      // ARMA el golpe: detrás y por encima de la bola, siguiéndola
      const b = G.ball;
      const tx = Math.max(-0.55, Math.min(0.55, b.pos.x - 0.07));
      const ty = Math.max(TY + 0.05, Math.min(TY + 0.75, b.pos.y + 0.17));
      const tz = Math.max(C - HL - 0.55, Math.min(C - 0.12, b.pos.z - 0.30));
      raqGrp.position.x += (tx - raqGrp.position.x) * k;
      raqGrp.position.y += (ty - raqGrp.position.y) * k;
      raqGrp.position.z += (tz - raqGrp.position.z) * k;
      raqVis.rotation.x += (-0.55 - raqVis.rotation.x) * k;
      return;
    }
    // REPOSO: guardia del rival al lado lejano, vaivén vivo
    const rx = 0.17 + 0.010 * Math.sin(raqT * 1.1);
    const ry = TY + 0.38 + 0.012 * Math.sin(raqT * 1.8);
    const rz = C - HL - 0.10;
    raqGrp.position.x += (rx - raqGrp.position.x) * k;
    raqGrp.position.y += (ry - raqGrp.position.y) * k;
    raqGrp.position.z += (rz - raqGrp.position.z) * k;
    raqVis.rotation.x += (-0.42 - raqVis.rotation.x) * k;
  }

  /* r69 · GOLPES HONESTOS EN LAS DEVOLUCIONES — el dueño: la raqueta del
   * profesor «está desfasada y no golpea la pelota». Causa real: la
   * velocidad de la devolución se aplicaba EN EL MISMO FRAME en que el
   * barrido ARRANCABA — la hoja llegaba 0.13 s TARDE siempre (el saque
   * demo sí esperaba al blade, las devoluciones no). Ahora el golpe se
   * ARMA (devPend = RAQ_T_GOLPE) y la bola despega EXACTAMENTE cuando el
   * tramo A se cierra sobre ella; el punto de contacto es VIVO (persigue
   * a la bola), así que el blade la alcanza de verdad, venga la bola en
   * vuelo. Si la bola muere durante el viaje, el golpe se cancela: jamás
   * un lanzamiento fantasma.                                             */
  function armaDevolucion(fin, velFn) {
    if (!G || !G.ball) return;
    devPend = RAQ_T_GOLPE;
    devFin = fin;
    devVelFn = velFn;
    raquetaGolpe(G.ball.pos.x, G.ball.pos.y, G.ball.pos.z,
      fin === 'fallo' ? 0.45 : 1);
  }
  function cancelaDevolucion() {
    devPend = 0; devFin = null; devVelFn = null;
  }
  function tickDevolucion(dt) {
    if (devPend <= 0 || !G || !G.ball) return;
    const b = G.ball;
    devPend -= dt;
    const muertaD = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
      b.pos.y < -0.4;
    if (muertaD) { cancelaDevolucion(); return; }
    if (devPend > 0) return;
    // el TRAMO A se cierra: la hoja está SOBRE la bola — AHORA despega
    try {
      b.vel.copy(devVelFn(b.pos));
      b.spin.set(0, 0, 0);
    } catch (eV) {
      b.vel.set(0, 1.4, 2.2);
      b.spin.set(0, 0, 0);
    }
    if (devFin === 'ida') {
      try { G.audio.paddle(0, 0.45); } catch (eS) { /* */ }
      try { G.haptic(G.paddleHand, 0.3, 70); } catch (eH) { /* */ }
      rfFase = 'ida';
    } else if (devFin === 'fallo') {
      rfFase = 'fallo';
    } else if (devFin === 'practica') {
      try { G.audio.playOsc(300, 170, 0.07, 'square', 0.13, 0); } catch (eS2) { /* */ }
      try { G.haptic(G.paddleHand, 0.3, 70); } catch (eH2) { /* */ }
      fase = 'espera_golpe';
    }
    cancelaDevolucion();
  }

  /* ---------------- pintura del panel (PIZARRA) · r65 ----------------
   * Todo el texto va SOBRE LA ZONA NEGRA de la pizarra del dueño
   * (interior x 170..1190 · y 168..618 de 1408×768) con estilo tiza:
   * blanco/ámbar con halo suave. Los stickers del birrete y la pala
   * quedan SIEMPRE visibles en las esquinas. Nada cortado: fitFont.  */
  const LINE_MAXW = 960;        // ancho útil de la zona negra
  const PIZ_CX = 680;           // centro de la zona negra
  function fitFont(c, txt, size, weight, maxW, minSize) {
    let s = size;
    const min = minSize || 15;
    c.font = weight + ' ' + s + 'px Outfit, system-ui, sans-serif';
    while (s > min && c.measureText(txt).width > maxW) {
      s -= 1;
      c.font = weight + ' ' + s + 'px Outfit, system-ui, sans-serif';
    }
    return s;
  }
  function line(c, txt, y, size, col, align, x, maxW) {
    fitFont(c, txt, size, '600', maxW || LINE_MAXW);
    c.shadowColor = 'rgba(255,255,255,0.30)';
    c.shadowBlur = 7;
    c.fillStyle = col || '#eef2f5';
    c.textAlign = align || 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, x || PIZ_CX, y);
    c.shadowBlur = 0;
  }
  /* parte un texto largo en 2 líneas centradas (por el espacio más
   * cercano al centro) tras intentar reducirlo.
   * r75 · cada MITAD se re-ajusta a maxW (antes las mitades se pintaban al
   * ancho que dieran: un medio-línea largo se salía de su caja). Hoy las
   * dos mitades de LOS MODOS caben (252/261 ≤ 312), así que el dibujado
   * es idéntico — el ajuste es blindaje para cualquier cadena futura. */
  function wrap2(c, txt, y, size, col, maxW, lh, x) {
    fitFont(c, txt, size, '600', maxW, 12);
    if (c.measureText(txt).width <= maxW) { line(c, txt, y, size, col, undefined, x); return; }
    const sep = txt.lastIndexOf(' ', Math.ceil(txt.length / 2));
    if (sep <= 0) { line(c, txt, y, size, col, undefined, x); return; }
    const l1 = txt.slice(0, sep), l2 = txt.slice(sep + 1);
    const s1 = fitFont(c, l1, size, '600', maxW, 9);
    line(c, l1, y - (lh || 14), s1, col, undefined, x, maxW);
    const s2 = fitFont(c, l2, size, '600', maxW, 9);
    line(c, l2, y + (lh || 14), s2, col, undefined, x, maxW);
  }
  /* píldora estilo TIZA: borde blanco translúcido, relleno ámbar/verde
   * suave y texto blanco — auto-dimensionada al texto (nada cortado). */
  function pill(c, txt, y, opts) {
    opts = opts || {};
    let size = opts.size || 30;
    c.font = '800 ' + size + 'px Outfit, system-ui, sans-serif';
    const need = c.measureText(txt).width + 76;
    const w = Math.max(opts.w || 640, Math.min(need, 1000));
    if (c.measureText(txt).width > w - 48) {
      fitFont(c, txt, size, '800', w - 48, 17);
    }
    const h = opts.h || 72;
    // r72 · centro PROPIO (opts.x): la píldora puede vivir fuera del
    // centro de la pizarra (p. ej. junto al título de LOS MODOS).
    const cx = (opts.x != null) ? opts.x : PIZ_CX;
    const x = cx - w / 2;
    rr(c, x, y, w, h, 22);
    c.fillStyle = opts.col || 'rgba(47,158,68,0.30)';
    c.fill();
    c.strokeStyle = opts.borde || 'rgba(255,255,255,0.75)';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(txt, cx, y + h / 2 + 1);
  }
  function paintHeader(c) {
    // título a la izquierda de la zona negra (el birrete NO se tapa)
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    fitFont(c, T('tut_title'), 40, '900', 600, 26);
    c.shadowColor = 'rgba(255,210,87,0.4)';
    c.shadowBlur = 8;
    c.fillStyle = '#ffd257';
    c.fillText(T('tut_title'), 300, 212);
    c.shadowBlur = 0;
    // contador + puntos de progreso (11) a la derecha, bajo el sticker
    c.font = '700 20px Outfit, system-ui, sans-serif';
    c.fillStyle = '#cfd8e0';
    c.textAlign = 'right';
    c.fillText(T('tut_step', { n: step + 1, m: STEPS }), 1150, 206);
    for (let i = 0; i < STEPS; i++) {
      const dx = 1146 - (STEPS - 1 - i) * 24;
      c.beginPath();
      c.arc(dx, 240, i === step ? 7.5 : 5, 0, Math.PI * 2);
      c.fillStyle = i < step ? '#7fb069' : (i === step ? '#ffd257' : 'rgba(255,255,255,0.28)');
      c.fill();
    }
  }
  function modeRow(c, y, col0, ini, title, sub) {
    rr(c, 190, y, 980, 68, 16);
    c.fillStyle = 'rgba(255,255,255,0.07)';
    c.fill();
    c.strokeStyle = col0;
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath(); c.arc(248, y + 34, 23, 0, Math.PI * 2);
    c.fillStyle = col0; c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 24px Outfit, system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ini, 248, y + 35);
    c.textAlign = 'left';
    fitFont(c, title, 25, '800', 740, 17);
    c.fillText(title, 288, y + 24);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    fitFont(c, sub, 17, '500', 740, 12);
    c.fillText(sub, 288, y + 50);
  }
  /* r75 · ENVOLTURA GARANTIZADA DENTRO de la tarjeta (informe del dueño:
   * «en la pantalla del tutorial de Modos algunos textos quedan fuera del
   * contenedor»): diagnóstico medido en vivo — la línea extra de RANKING
   * MUNDIAL (353 px) y la de ENTRENAR (324 px) agotaban el mínimo de
   * fitFont (10 px) y seguían midiendo MÁS que los 214 px disponibles de
   * las tarjetas de 300: el ámbar salía de la tarjeta y se comía la
   * vecina. cardWrap reduce la fuente (fitFont) y, si aún no cabe, ENVUELVE
   * por palabras en ≤maxLines líneas que miden TODAS ≤maxW; si ni así
   * cabe, recorta con elipsis al mínimo. Nada sale del marco, con
   * cualquier fuente del visor, en ES y en EN. */
  function cardWrap(c, txt, size, weight, minS, maxW, maxLines) {
    const words = String(txt).split(' ');
    const envuelve = (s, n) => {
      // envoltura glotona a s px en ≤n líneas; null si no cabe entera
      c.font = weight + ' ' + s + 'px Outfit, system-ui, sans-serif';
      const lines = [];
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const test = cur ? cur + ' ' + words[i] : words[i];
        if (c.measureText(test).width <= maxW) { cur = test; continue; }
        if (cur) { lines.push(cur); cur = ''; }
        if (c.measureText(words[i]).width > maxW) return null;
        if (lines.length >= n) return null;
        cur = words[i];
      }
      if (cur) lines.push(cur);
      if (!lines.length || lines.length > n) return null;
      let wide = 0;
      for (let i = 0; i < lines.length; i++) {
        wide = Math.max(wide, c.measureText(lines[i]).width);
      }
      return wide <= maxW ? lines : null;
    };
    // 1.ª preferencia: UNA línea si cabe con fuente legible (≥11 px) —
    // las tarjetas altas conservan el dibujado r74 tal cual.
    const suelo1 = Math.max(minS, 11);
    for (let s = size; s >= suelo1; s--) {
      const unica = envuelve(s, 1);
      if (unica) return { size: s, lines: unica };
    }
    // 2.ª preferencia: partir en ≤maxLines líneas a la MAYOR fuente posible
    for (let s = size; s >= minS; s--) {
      const partes = envuelve(s, maxLines);
      if (partes) return { size: s, lines: partes };
    }
    // 3.ª: una línea aunque sea al mínimo
    const ultima = envuelve(minS, 1);
    if (ultima) return { size: minS, lines: ultima };
    // red de seguridad: elipsis al mínimo (jamás fuera del contenedor)
    c.font = weight + ' ' + minS + 'px Outfit, system-ui, sans-serif';
    let t2 = String(txt);
    while (t2.length > 4 && c.measureText(t2 + '…').width > maxW) t2 = t2.slice(0, -1);
    return { size: minS, lines: [t2 + '…'] };
  }
  /* r67 · tarjeta compacta de la rejilla de modos (2×3)
   * r75 · título, subtítulo y extra pasan por cardWrap (≤1/1/2 líneas) y
   * las anclas bajan cuando la tarjeta es baja (h<88) para que la extra
   * de 2 líneas respire sin pisar al subtítulo. cardWrap prefiere UNA
   * línea legible (≥11 px): con la fuente del visor las tarjetas ALTAS
   * (480) se ven EXACTAMENTE igual que r74, y las BAJAS (300) meten su
   * extra en 2 líneas DENTRO del marco: 353→~206 px y 324→~213 px por
   * línea, con separación de tinta verificada (sub ↔ extra ≥1 px). */
  function modeCard(c, x, y, w, h, col0, ini, title, sub, extra) {
    rr(c, x, y, w, h, 16);
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
    c.strokeStyle = col0; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.arc(x + 36, y + h / 2, 21, 0, Math.PI * 2);
    c.fillStyle = col0; c.fill();
    c.fillStyle = '#ffffff';
    c.font = '800 22px Outfit, system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ini, x + 36, y + h / 2 + 1);
    c.textAlign = 'left';
    const tw = w - 86;
    const tt = cardWrap(c, title, 21, '800', 14, tw, 1);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    const ts = cardWrap(c, sub, 15, '500', 10, tw, 1);
    const te = extra ? cardWrap(c, extra, 13, '600', 9, tw, 2) : null;
    const filaAlta = h >= 88;
    // r75 · COMPACTA: las tarjetas bajas (h<88) y las altas cuya extra se
    // parte en 2 líneas suben sus filas (título 24 · sub 42) para que la
    // 2.ª línea de la extra respire SIN colisión de tinta (verificado en
    // vivo con métricas reales del canvas); las altas con extra en 1 línea
    // conservan el dibujado r74 EXACTO (título 27 · sub 50 · extra y+h−14).
    const compacta = !filaAlta || (te && te.lines.length === 2);
    c.fillText(tt.lines[0], x + 68, y + (compacta ? 24 : 27));
    c.fillText(ts.lines[0], x + 68, y + (compacta ? 42 : 50));
    // r74 · EXPLICACIÓN LARGA del modo (el dueño: «esta parte de los modos
    // no está bien explicada, deberías pararte un poco más»): cada tarjeta
    // gana SU línea de detalle (cómo se juega y cuánto dura), en ámbar.
    // r75 · y SIEMPRE dentro de la tarjeta: cardWrap la parte en 2 líneas
    // si el ancho de la tarjeta no da para más.
    if (te) {
      c.fillStyle = 'rgba(255,224,138,0.80)';
      c.font = '600 ' + te.size + 'px Outfit, system-ui, sans-serif';
      if (te.lines.length === 2) {
        c.fillText(te.lines[0], x + 68, y + h - 25);
        c.fillText(te.lines[1], x + 68, y + h - 12);
      } else {
        c.fillText(te.lines[0], x + 68, y + h - 14);
      }
    }
  }
  const PAINTERS = [
    // 0 · BIENVENIDA (voz tutv0a/b)
    (c) => {
      line(c, T('tut_s0_t'), 262, 48, '#ffd257');
      line(c, T('tut_s0_l1'), 340, 26);
      line(c, T('tut_s0_l2'), 384, 26);
      pill(c, T('tut_s0_go'), 462, { col: 'rgba(232,180,90,0.30)', size: 32 });
    },
    // 1 · TU MANDO, TU RAQUETA (r67 · fusiona mandos+pala: 4 acciones reales
    //     sobre los mandos ANCLADOS a tus manos y después el vaivén con la
    //     ÚNICA raqueta — la pala real que ya tienes en la mano)
    (c) => {
      // r72 · TÍTULO EN SU FILA: la cabecera (LA ACADEMIA CRAZY · PASO X DE 9
      // · puntos) ocupa 168..248 — todo título de paso baja a y=272. Antes
      // «TU MANDO, TU RAQUETA» en 236 pisaba el título de la cabecera.
      line(c, T('tut_m_t'), 272, 40, '#ffd257');
      line(c, T('tut_s1_l2'), 320, 20, '#c9d4de');
      line(c, T('tut_s1_l1'), 350, 17, '#8b98a5');
      const tareas = [T('tut_m1_gat'), T('tut_m1_grip'), T('tut_m1_stick'), T('tut_m1_a')];
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(512 + i * 42, 386, subfase > i ? 9 : 6.5, 0, Math.PI * 2);
        c.fillStyle = subfase > i ? '#7fb069' : 'rgba(255,255,255,0.30)';
        c.fill();
      }
      if (subfase >= 4) {
        // momento RAQUETA: barra de vaivén con la pala real en la mano.
        // r69 · INSTRUCCIÓN EXPLÍCITA en el momento (el dueño: «es preciso
        // que se le diga que la mueva hacia los lados sino no nos
        // enteramos») — latiendo mientras la barra sigue vacía.
        // r70 · SIN SOLAPE: la píldora (caja 406..478 con h=72) y la línea
        // de la instrucción (glifos 441..463) se comían — DOS textos
        // superpuestos (el dueño: «ese panel superpone los textos»).
        // r72 · el reparto r70 baja 20 px con el título (píldora 412..468,
        // instrucción 494, barra 524..564) — mismos aires, nueva fila libre.
        pill(c, T('tut_m1_raf'), 412, { col: 'rgba(90,160,255,0.30)', size: 24, h: 56 });
        const p = Math.min(1, sway / SWAY_META);
        c.globalAlpha = p > 0.02 ? 1 : (0.55 + 0.45 * Math.sin(mandoT * 5.2));
        line(c, T('tut_m1_lado'), 494, 21, '#7fb069');
        c.globalAlpha = 1;
        rr(c, 280, 524, 800, 40, 20);
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
        if (p > 0.01) {
          rr(c, 280, 524, Math.max(26, 800 * p), 40, 20);
          c.fillStyle = 'rgba(127,176,105,0.75)'; c.fill();
        }
        c.fillStyle = '#eef2f5';
        c.font = '700 18px Outfit, system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(Math.round(p * 100) + '%', PIZ_CX, 545);
      } else {
        pill(c, tareas[Math.min(subfase, 3)], 412,
          { col: 'rgba(232,180,90,0.28)', size: 26 });
      }
    },
    // 2 · EL SAQUE · demo del PROFESOR sobre la mesa real y luego 3 saques TUYOS
    //     r72 · título a 272 (fuera de la cabecera) y cuerpo reexpandido:
    //     la práctica reparte sus 6 filas con aire (líneas 316/348/380,
    //     contador 418+466, píldora 514..578) — antes el título en 214
    //     chocaba con «LA ACADEMIA CRAZY» y el contador vivía apretado.
    (c) => {
      if (submodo === 'demo') {
        line(c, T('tut_d3_t'), 272, 38, '#ffd257');
        line(c, T('tut_d3_l1'), 336, 22);
        line(c, T('tut_d3_l2'), 376, 22);
        line(c, T('tut_d3_l3'), 416, 22);
        const aviso = demoTxt && demoTxt.t > 0
          ? { txt: demoTxt.txt, col: demoTxt.col || 'rgba(47,158,68,0.35)' }
          : (demoT > 4 ? { txt: T('tut_d3_go'), col: 'rgba(232,180,90,0.30)' }
                       : { txt: T('tut_rep'), col: 'rgba(255,255,255,0.10)' });
        pill(c, aviso.txt, 478, { col: aviso.col, size: 26 });
      } else {
        line(c, T('tut_s3_t'), 272, 40, '#ffd257');
        line(c, T('tut_s3_l1'), 316, 20);
        line(c, T('tut_s3_l2'), 348, 20);
        line(c, T('tut_s3_l3'), 380, 20);
        line(c, T('tut_s3_cnt'), 418, 18, '#9fb0bd');
        c.fillStyle = '#ffffff';
        c.shadowColor = 'rgba(255,255,255,0.4)'; c.shadowBlur = 10;
        c.font = '900 50px Outfit, system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(Math.min(saqCount, SAQ_META) + ' / ' + SAQ_META, PIZ_CX, 466);
        c.shadowBlur = 0;
        if (flashOk > 0) pill(c, T('tut_s3_ok'), 514, { col: 'rgba(47,158,68,0.35)', size: 26, h: 64 });
        else if (flashAgain > 0) pill(c, T('tut_s3_again'), 514, { col: 'rgba(240,135,63,0.32)', size: 26, h: 64 });
        else pill(c, T('tut_s3_task'), 514, { size: 28, h: 64 });
      }
    },
    // 3 · EL INTERCAMBIO REAL (saque tuyo + rival que devuelve hasta fallar)
    //     r72 · título a 272: «EL INTERCAMBIO» en 236 se pintaba ENCIMA de
    //     la cabecera (el dueño: «se pisa con el texto que tiene arriba»).
    (c) => {
      line(c, T('tut_d4_t'), 272, 40, '#ffd257');
      line(c, T('tut_d4_l1'), 322, 21);
      line(c, T('tut_d4_l2'), 360, 21);
      line(c, T('tut_d4_l3'), 398, 21);
      if (rfHecho) {
        pill(c, T('tut_d4_ok'), 440, { col: 'rgba(47,158,68,0.35)', size: 27, h: 64 });
        pill(c, T('tut_hint_next'), 520, { w: 520, h: 50, col: 'rgba(232,180,90,0.28)', size: 23 });
      } else {
        pill(c, T('tut_d4_task'), 452, { size: 24 });
      }
    },
    // 4 · EL MARCADOR (holo sobre la mesa + saques reales en bucle) · r72: título a 272
    (c) => {
      line(c, T('tut_d5_t'), 272, 40, '#ffd257');
      line(c, T('tut_d5_l1'), 330, 22);
      line(c, T('tut_d5_l2'), 368, 22);
      line(c, T('tut_d5_l3'), 406, 22);
      pill(c, demoT >= DEMO_MIN ? T('tut_ent')
        : T('tut_h_saq') + '… ' + Math.ceil(DEMO_MIN - demoT) + ' s',
        478, { col: demoT >= DEMO_MIN ? 'rgba(47,158,68,0.35)' : 'rgba(255,255,255,0.10)', size: 27 });
    },
    // 5 · LA PRÁCTICA (el profesor devuelve 6 bolas) · r72: título a 272
    //     («EL INTERCAMBIO» en 224 con s42 arrancaba DENTRO de la cabecera).
    (c) => {
      line(c, T('tut_s4_t'), 272, 42, '#ffd257');
      line(c, T('tut_s4_l1'), 330, 23);
      line(c, T('tut_s4_l2'), 366, 23);
      c.fillStyle = '#ffffff';
      c.shadowColor = 'rgba(255,255,255,0.4)'; c.shadowBlur = 10;
      c.font = '900 74px Outfit, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(T('tut_s4_n', { n: Math.min(hitCount, DEVOL_META) }), PIZ_CX, 446);
      c.shadowBlur = 0;
      pill(c, T('tut_s4_task'), 510, { size: 27, h: 64 });
    },
    // 6 · LOS BOTONES EN JUEGO · r72: título a 272 (en 240 rozaba la
    //     cabecera y apretaba todo el bloque — «textos algo pegados»)
    (c) => {
      line(c, T('tut_s5_t'), 272, 40, '#ffd257');
      line(c, T('tut_s5_l1'), 330, 23);
      line(c, T('tut_s5_l2'), 370, 23);
      for (const [lb, kx] of [['A', 600], ['X', 760]]) {
        rr(c, kx - 38, 412, 76, 76, 17);
        c.fillStyle = 'rgba(255,255,255,0.10)'; c.fill();
        c.strokeStyle = '#e8b45a'; c.lineWidth = 3.5; c.stroke();
        c.fillStyle = '#ffe08a';
        c.font = '900 42px Outfit, system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(lb, kx, 452);
      }
      pill(c, T('tut_s5_task'), 522, { w: 600, h: 56, size: 25 });
    },
    // 7 · LOS MODOS · rejilla 2×3 (r67 · UNA sola pizarra, antes eran dos)
    //     r72 · REENCUADRE COMPLETO (el dueño: «los textos están mal
    //     colocados»): (1) el título baja a 262 — en 208 se pintaba DENTRO
    //     de la cabecera; (2) la píldora «GATILLO · continuar» sube a la
    //     fila del título, a su DERECHA (x=986) — antes caía en 552 ENCIMA
    //     de la fila inferior (496..566); (3) el texto PODERES se dibuja
    //     DENTRO de su caja ámbar con centro x=996 — el wrap2 antiguo
    //     pintaba SIEMPRE en el centro de la pizarra (680), o sea ENCIMA
    //     de la tarjeta ENTRENAR. Fila de tarjetas con aire limpio.
    (c) => {
      line(c, T('tut_mods_t'), 262, 34, '#ffd257');
      pill(c, T('tut_hint_next'), 252, { w: 300, h: 32, x: 986, col: 'rgba(232,180,90,0.28)', size: 18 });
      const W = 480, H = 88;
      const cards = [
        [190, 296, 'rgba(47,158,68,0.8)', 'P', T('hub_match'), T('tut_mod_p'), T('tut_s6_m1')],
        [690, 296, 'rgba(232,89,12,0.8)', 'S', T('sec_surv'), T('tut_mod_s'), T('tut_s6_m2')],
        [190, 396, 'rgba(112,72,232,0.8)', 'M', T('hub_multi'), T('tut_mod_m'), T('tut_s6_m3')],
        [690, 396, 'rgba(184,134,11,0.8)', 'C', T('sec_crazy'), T('tut_mod_c'), T('tut_s7_m1')],
      ];
      for (const [x, y, col, ini, ti, su, ex] of cards) {
        modeCard(c, x, y, W, H, col, ini, ti, su, ex);
      }
      // fila inferior: RANKING + ENTRENAR (más estrechas, con la caja de poderes)
      modeCard(c, 190, 496, 300, 80, 'rgba(12,166,120,0.8)', 'R', T('sec_rank'), T('tut_mod_r'), T('tut_s7_m2'));
      modeCard(c, 506, 496, 300, 80, 'rgba(28,126,214,0.8)', 'T', T('sec_train'), T('tut_mod_t'), T('tut_s7_m3'));
      rr(c, 822, 496, 348, 80, 14);
      c.fillStyle = 'rgba(232,180,90,0.14)'; c.fill();
      c.strokeStyle = 'rgba(232,180,90,0.45)'; c.lineWidth = 2; c.stroke();
      wrap2(c, T('tut_pow_t'), 536, 14, '#ffe08a', 312, 11, 996);
    },
    // 8 · ¡YA SABES JUGAR!
    (c) => {
      line(c, T('tut_s8_t'), 268, 52, '#ffd257');
      line(c, T('tut_s8_l1'), 352, 25);
      line(c, T('tut_s8_l2'), 396, 25);
      pill(c, T('tut_s8_go'), 466, { w: 760, h: 88, col: 'rgba(127,176,105,0.38)', size: 36 });
    },
  ];
  function paintStep() {
    if (!cc) return;
    const c = cc;
    c.clearRect(0, 0, 1408, 768);
    if (pizImg) {
      c.drawImage(pizImg, 0, 0, 1408, 768);   // la PIZARRA del dueño de fondo
    } else {
      rr(c, 8, 8, 1392, 752, 30);
      const bg = c.createLinearGradient(0, 0, 0, 768);
      bg.addColorStop(0, 'rgba(13,19,34,0.97)');
      bg.addColorStop(1, 'rgba(8,11,20,0.97)');
      c.fillStyle = bg;
      c.fill();
      c.strokeStyle = 'rgba(232,180,90,0.75)';
      c.lineWidth = 4;
      c.stroke();
    }
    paintHeader(c);
    try { PAINTERS[step](c); } catch (e) { /* decorativo */ }
    line(c, T('tut_hint_skip'), 604, 18, '#8b98a5');
    if (tex) tex.needsUpdate = true;
  }

  /* ---------------- VOZ NATIVA (r65) · narra cada paso ---------------
   * Banco Piper es/en (tutv*): cada paso narra al ENTRAR y el STICK la
   * repite. Respeta el interruptor del megáfono (audio.voice). Si el
   * banco aún decodifica, reintenta hasta 3 veces.                   */
  function narra(keys) {
    narrKeys = keys;
    if (!G || !G.audio || !G.audio.speakPlan) return;
    try {
      if (G.audio.voice === false) return;   // el dueño apagó el megáfono
      // r66 · MÁS PAUSADA (petición del dueño): respiro entre átomos
      const plan = keys.map((k) => ({ k, gap: 0.32 }));
      if (G.audio.speakPlan(plan)) { narrRetry = 0; return; }
      narrRetry = 1.4;
    } catch (e) { /* nunca rompe */ }
  }
  let narrTries = 0;
  function tickNarr(dt) {
    if (narrRetry > 0 && narrKeys) {
      narrRetry -= dt;
      if (narrRetry <= 0 && narrTries < 3) {
        narrTries++;
        const ks = narrKeys;
        narrKeys = null;
        narra(ks);
      }
    }
  }

  /* ---------------- HOLO-MARCADOR sobre la mesa (r65→r66) -------------
   * El marcador vive EN LA MESA (bajo, sobre la mitad rival — el dueño:
   * «la simulación a una distancia sobre la mesa no tiene sentido») y los
   * PUNTOS los anotan saques REALES del bucle demo del paso 5 (no un
   * reloj abstracto): pip a pip hasta 11 ganando por 2, fichas de saque
   * 2·2 y CADA punto desde 10-10, cartel «+2 PARA GANAR» en la igualada. */
  function _holoMat(col, op) {
    return new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op || 0.85 });
  }
  function _cartelTxt(txt, col, px, w, h) {
    const cvh = document.createElement('canvas');
    cvh.width = 256; cvh.height = 128;
    const g2 = cvh.getContext('2d');
    // r71 · AUTOAJUSTE: el cartel es un canvas de 256 px y un texto largo
    // («¡+2 PARA GANAR!» a 54 px) se SALÍA del lienzo — en el Quest se veía
    // la palabra RECORTADA («GAN» en vez de «GANAR», el fallo del dueño en
    // la explicación del 10-10). Se mide el texto y la fuente se encoge
    // hasta caber con margen (12 px por lado): el cartel SIEMPRE entero,
    // en ES y en EN, para cualquier cadena futura.
    const MARGEN = 244;                       // ancho útil del lienzo (256−2×6)
    let px2 = px || 64;
    g2.font = '900 ' + px2 + 'px Outfit, system-ui, sans-serif';
    let ancho = g2.measureText(txt).width;
    if (ancho > MARGEN) {
      px2 = Math.max(20, Math.floor(px2 * (MARGEN / ancho)));
      g2.font = '900 ' + px2 + 'px Outfit, system-ui, sans-serif';
    }
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.shadowColor = 'rgba(255,255,255,0.5)';
    g2.shadowBlur = 8;
    g2.fillStyle = col || '#ffffff';
    g2.fillText(txt, 128, 64);
    const t = new THREE.CanvasTexture(cvh);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w || 0.30, h || 0.15),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }));
    m.renderOrder = 986;
    return m;
  }
  function limpiarHolo() {
    if (!holo) return;
    try { if (holo.parent) holo.parent.remove(holo); } catch (e) { /* */ }
    _despachar(holo);                   // r115 · pips/cartels fuera de la GPU
    holo = null; holoPips = null; holoGhost = null; holoTokens = null;
    holoCartel2 = null;
  }
  /* ---- AROS GUÍA del saque (r67) ----------------------------------
   * Dos aros PLANOS sobre la MESA REAL que marcan DÓNDE debe botar un
   * saque válido: primero en TU campo y después en el del rival. Pulsan
   * suave y SE ILUMINAN en verde cuando la bola botó en su zona — la
   * regla se VE, no se lee (el profesor la usa en su demo y tú en la
   * práctica). Sin mallas raras: torus fino reutilizando el material holo. */
  let arosGrp = null;
  let aroIzq = null, aroDer = null;
  function construirAros() {
    limpiarAros();
    if (!G || !G.scene || typeof THREE === 'undefined') return;
    const C = DIMS.tableCenterZ, HL = DIMS.tableHalfLength, TY = DIMS.tableTopY;
    arosGrp = new THREE.Group();
    const geo = new THREE.TorusGeometry(0.085, 0.008, 8, 28);
    aroIzq = new THREE.Mesh(geo, _holoMat('#ffd257', 0.5));
    aroIzq.rotation.x = -Math.PI / 2;
    aroIzq.position.set(0.10, TY + 0.006, C + HL * 0.62);   // TU campo
    aroDer = new THREE.Mesh(geo, _holoMat('#ffd257', 0.5));
    aroDer.rotation.x = -Math.PI / 2;
    aroDer.position.set(0.10, TY + 0.006, C - HL * 0.62);   // campo del rival
    arosGrp.add(aroIzq); arosGrp.add(aroDer);
    arosGrp.__t = 0;
    G.rig.add(arosGrp);   // r70 · al RIG: las DIMS son coordenadas del rig
  }
  function limpiarAros() {
    if (!arosGrp) return;
    try { if (arosGrp.parent) arosGrp.parent.remove(arosGrp); } catch (e) { /* */ }
    _despachar(arosGrp);                // r115 · toros/materiales fuera de la GPU
    arosGrp = null; aroIzq = null; aroDer = null;
  }
  function tickAros(dt) {
    if (!arosGrp) return;
    arosGrp.__t += dt;
    const t = arosGrp.__t;
    const base = 0.42 + 0.18 * Math.sin(t * 3.2);
    try {
      if (aroIzq) aroIzq.material.opacity = aroIzq.__ok ? 0.95 : base;
      if (aroDer) aroDer.material.opacity = aroDer.__ok ? 0.95 : base;
      if (aroIzq) aroIzq.material.color.set(aroIzq.__ok ? '#7fb069' : '#ffd257');
      if (aroDer) aroDer.material.color.set(aroDer.__ok ? '#7fb069' : '#ffd257');
    } catch (e) { /* decorativo */ }
  }
  function _holoBase() {
    limpiarHolo();
    if (!G || !G.scene || typeof THREE === 'undefined') return null;
    holo = new THREE.Group();
    // r66 · BAJO, sobre la mitad rival de la MESA (nunca flotando lejos)
    holo.position.set(0, DIMS.tableTopY + 0.22, DIMS.tableCenterZ - DIMS.tableHalfLength * 0.34);
    // r70 · al RIG (espacio de la mesa/bola): en G.scene el recentrado del
    // Quest lo descolocaba igual que a la raqueta del profesor
    G.rig.add(holo);
    holoT = 0;
    return holo;
  }
  function construirHoloMarcador() {
    const H = _holoBase();
    if (!H) return;
    holoPips = { izq: [], der: [] };
    const geo = new THREE.SphereGeometry(0.014, 10, 8);
    for (let i = 0; i < 11; i++) {
      const a = new THREE.Mesh(geo, _holoMat('#7fb069', 0.20));
      a.position.set(-0.30 + i * 0.030, 0.10, 0);
      H.add(a); holoPips.izq.push(a);
      const b = new THREE.Mesh(geo, _holoMat('#e8590c', 0.20));
      b.position.set(0.30 - i * 0.030, 0.10, 0);
      H.add(b); holoPips.der.push(b);
    }
    const tI = _cartelTxt(T('tut_h_tu'), '#a8e0b0', 56, 0.20, 0.10);
    tI.position.set(-0.30, 0.24, 0); H.add(tI);
    const tD = _cartelTxt(T('tut_h_ia'), '#f0a878', 56, 0.20, 0.10);
    tD.position.set(0.30, 0.24, 0); H.add(tD);
    const t11 = _cartelTxt('11', '#ffd257', 90, 0.18, 0.18);
    t11.position.set(0, 0.25, 0); H.add(t11);
    // fichas de saque (2 por lado) al pie del marcador
    holoTokens = { fichas: [], cartel10: null };
    const geoF = new THREE.CylinderGeometry(0.014, 0.014, 0.007, 14);
    for (let lado = 0; lado < 2; lado++) {
      for (let f = 0; f < 2; f++) {
        const tk = new THREE.Mesh(geoF, _holoMat(lado === 0 ? '#7fb069' : '#e8590c', 0.18));
        tk.position.set((lado === 0 ? -1 : 1) * (0.062 + f * 0.056), 0.015, 0.13);
        H.add(tk);
        holoTokens.fichas.push(tk);
      }
    }
    holoTokens.cartel10 = _cartelTxt(T('tut_h_10'), '#ff8a3d', 62, 0.30, 0.15);
    holoTokens.cartel10.position.set(0, 0.42, 0);
    holoTokens.cartel10.visible = false;
    H.add(holoTokens.cartel10);
    // r71 · cartel «+2 PARA GANAR» más ANCHO (0.50 m): con el autoajuste la
    // fuente cabe entera y el plano grande la hace legible de golpe; sube
    // 25 mm para seguir sin tocar el cartel «¡10-10!» (su banda acaba en 0.495).
    holoCartel2 = _cartelTxt(T('tut_h_p2'), '#ffd257', 54, 0.50, 0.25);
    holoCartel2.position.set(0, 0.625, 0);
    holoCartel2.visible = false;
    H.add(holoCartel2);
  }

  /* ---------------- guion: entrada y avance de pasos ----------------- */
  function chime(subida) {
    if (!G || !G.audio || !G.audio.playOsc) return;
    try {
      if (subida) G.audio.playOsc(660, 990, 0.09, 'triangle', 0.15, 0);
      else G.audio.playOsc(520, 780, 0.12, 'triangle', 0.16, 0);
    } catch (e) { /* nunca rompe */ }
  }
  /* VOCES (r67 · remapeadas al guion de 9 pasos; los átomos Piper r66 se
   * REUSAN — sin regenerar TTS): 0 bienvenida · 1 mando+raqueta (c/d/e por
   * acción, f+2a/b en el vaivén) · 2 saque (profesor + práctica) · 3
   * intercambio · 4 marcador · 5 práctica · 6 botones · 7 modos (8a+9a) ·
   * 8 final.                                                       */
  const VOCES_PASO = [
    ['tutv0a', 'tutv0b'],                    // 0 bienvenida
    ['tutv1a'],                              // 1 mando+raqueta (c/d/e por acción)
                                             // r114: tutv1b (el gatillo) narra
                                             // cuando los mandos ya están EN las
                                             // manos — nunca antes (ver tick)
    ['tutv3a', 'tutv3b'],                    // 2 saque: demo del profesor (d en práctica)
    ['tutv4a'],                              // 3 intercambio (b al ganarlo)
    ['tutv5a', 'tutv5b'],                    // 4 marcador
    ['tutv6a', 'tutv6b'],                    // 5 práctica (6 devoluciones)
    ['tutv7a'],                              // 6 botones
    ['tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9c', 'tutv9b'],   // 7 modos (r74: con calma · r78: campeonatos = superpoderes)
    ['tutv10a', 'tutv10b'],                  // 8 final
  ];
  function enterStep() {
    if (!G) return;
    limpiarHolo();
    limpiarAros();                      // r67 · los aros salen con el paso
    raquetaReposo();                    // r68 · la pala del rival vuelve a su guardia
    narrTries = 0;
    demoTxt = null; demoFase = 0; demoFaseT = 0;
    demoBote1 = false; demoBote2 = false;
    // r67 · los mandos anclados SÓLO se muestran en los pasos 0-1: del 2 en
    // adelante ves EXACTAMENTE lo que vas a jugar (mando real + pala real)
    mandosVisMeta = (step <= 1) ? 1 : 0;
    auraMeta = 0;
    switch (step) {
      case 0:
        // BIENVENIDA: los mandos ANCLADOS a tus manos te saludan (halos
        // apagados, todo quieto: «parece que los tenemos en las manos»)
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        break;
      case 1:
        subfase = 0;
        pend1b = true; pend1bT = 14;   // r116 · guarda 7→14 s: con el banco de
                                       // voz (58 MB PCM) decodificando en el
                                       // mismo hilo al arrancar la academia,
                                       // 7 s narraba la voz ANTES de que el
                                       // GLB anclara (el resalte, ahora que
                                       // sigue a mandosVis, aún no existía)
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        break;
      case 2:
        // EL SAQUE (r67): primero la DEMO del PROFESOR sobre la mesa real
        // (saque reglamentario con la bola del juego: bote en SU campo →
        // bote en el TUYO → «sin devolución: PUNTO») con AROS GUÍA en la
        // mesa, y después 3 SAQUES del jugador. El panel se aparta.
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        submodo = 'demo';
        demoT = 0; demoCiclos = 0;
        G.tutBolaViva = false;
        posaBolaDemo();
        construirAros();
        break;
      case 3:
        // EL INTERCAMBIO (r66): saque del jugador, el rival devuelve y el
        // intercambio corre hasta que él falla: así se ve la ROTACIÓN.
        G.rules.state = 'serve';
        G.rules.server = 'player';
        G.resetToss();
        G.rules.message = '';
        rfFase = 'saque'; rfVueltas = 0; rfHecho = false; rfVueltaVista = false;
        G.tutBolaViva = false;
        break;
      case 4:
        // EL MARCADOR (r66): holo BAJO sobre la mesa + saques reales en
        // bucle que anotan punto a punto hasta 11 por 2 y la igualada.
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        demoT = 0; demoPtos = 0; demoDeuce = false;
        construirHoloMarcador();
        construirAros();
        G.tutBolaViva = false;
        posaBolaDemo();
        break;
      case 5:
        // LA PRÁCTICA: rally sin árbitro; el profesor devuelve suave.
        G.rules.state = 'rally';
        G.rules.message = '';
        hitCount = 0; aiReturned = false; farBounced = false;
        fase = (G.ball && G.ball.pos.z < DIMS.tableCenterZ) ? 'vuelo_lejos' : 'espera_golpe';
        deadT = 0;
        feed5T = 0;                     // r68 · sin saque pendiente al entrar
        quieta5T = 0;                   // r74 · vigía a cero
        // r74 · EL PROFESOR SIRVE YA AL ENTRAR (el dueño: «si antes de empezar
        // a devolver pulsas o haces un saque, no puedes avanzar — no puedes
        // sacar»): antes el feed llegaba SOLO cuando la bola quedaba MUERTA a
        // ras de suelo; entrando con la bola en la palma del demo (alta y
        // quieta) «muerta» jamás era true y el paso se quedaba SIN bola para
        // siempre. Ahora: bola congelada en la palma del profesor + feed
        // honesto al paso de la hoja (el mismo camino del tick, nada nuevo).
        try {
          const b0 = G.ball;
          if (b0) {
            G.feedPracticeBall();
            b0.vel.set(0, 0, 0); b0.spin.set(0, 0, 0);
            G.tutBolaViva = false;
            feed5T = RAQ_T_GOLPE;
            raquetaGolpe(b0.pos.x, b0.pos.y, b0.pos.z, 1);
          }
        } catch (eF5) { /* el re-feed por bola muerta lo repone */ }
        break;
      case 6:
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        G.tutBolaViva = false;          // r74 · bola DORMIDA (adiós al bote infinito de fondo)
        posaBolaMesa();                 // r74 · descansa sobre la mesa, sin sonido
        lastHand = G.paddleHand;
        break;
      default:
        G.rules.state = 'point';
        G.resetToss();
        G.rules.message = '';
        G.tutBolaViva = false;          // r74 · pasos 7/8: bola dormida y sobre la mesa
        posaBolaMesa();
        break;
    }
    if (VOCES_PASO[step]) narra(VOCES_PASO[step]);
  }
  function advance() {
    if (!G || step >= STEPS - 1) return;
    step++;
    subfase = 0; demoT = 0;
    sway = 0; hitCount = 0; aiReturned = false; farBounced = false;
    deadT = 0; flashAgain = 0; flashOk = 0; saqCount = 0; saqLatch = false;
    saqBote1 = false; saqBote2 = false;   // r70 · saque en blanco al avanzar
    cancelaDevolucion();              // r69 · sin golpes pendientes al cambiar de paso
    chime(true);
    enterStep();
    paintStep();
    try { G.haptic(G.paddleHand, 0.45, 90); } catch (e) { /* */ }
  }
  /* r66 · apoya la bola, quieta y visible, en la palma del mando demo */
  function posaBolaDemo() {
    if (!G || !G.ball) return;
    const p = bolaPalmDemo();
    G.ball.pos.copy(p);
    G.ball.vel.set(0, 0, 0);
    G.ball.spin.set(0, 0, 0);
  }
  /* r74 · bola DORMIDA y VISIBLE sobre la mesa (pasos 6/7/8 — botones, modos
   * y final): con tutBolaViva=false el núcleo congela la bola donde esté;
   * dejándola donde la dejó el paso anterior quedaba flotando o botando en el
   * suelo con micro-botes sonoros («el sonido de la bola por debajo, muy
   * molesto»). Ahora descansa sobre la mesa, quieta y sin sonido. */
  function posaBolaMesa() {
    if (!G || !G.ball) return;
    G.ball.pos.set(0, DIMS.tableTopY + DIMS.ballRadius, DIMS.tableCenterZ + 0.30);
    G.ball.vel.set(0, 0, 0);
    G.ball.spin.set(0, 0, 0);
  }

  /* ---------------- el PROFESOR del paso 6 (devolución suave) -------- */
  function targetProfesor() {
    return new THREE.Vector3(
      (Math.random() * 2 - 1) * 0.38,
      DIMS.tableTopY,
      DIMS.tableCenterZ + DIMS.tableHalfLength * 0.5,
    );
  }

  /* ---------------- pose del panel (r64/r65) --------------------------
   * FRENTE: delante del jugador (pasos de texto). LADO: en los pasos que
   * pasan EN LA MESA (3/4 REGLAS con el holo y 5/6 PRÁCTICA real) el
   * panel se APARTA al lado contrario de la pala, más abajo y girado
   * hacia el jugador — la mesa COMPLETA a la vista (petición del dueño:
   * «no nos deja ver la mesa y así resulta inútil»). Transición suave
   * (lerp exponencial, sin saltos).                                */
  function poseDestino() {
    if (step === 2 || step === 3 || step === 4 || step === 5) {
      // pala en mano 1 (derecha) → panel a la IZQUIERDA del jugador (x<0)
      // r119 · (dueño: «más grande y que no estorbe sobre la mesa, como en
      // el paso 3») la pose 'lado' estaba a y=1.24 al 0.72: BAJO, pequeño
      // (letra fina ilegible) y aún cruzando la vista de la mesa al
      // devolver. Sube a lo alto de marcador (y≈1.97: se lee mirando un
      // pelín arriba, la mesa y el arco de la bola quedan libres), más
      // lejos y un 32% más grande. El giro hacia el jugador se conserva.
      const sgn = (G && G.paddleHand === 1) ? -1 : 1;
      return {
        x: sgn * 0.72, y: 1.97, z: -0.95,
        rx: 0.16, ry: -sgn * 0.62, s: 0.95, nombre: 'lado',
      };
    }
    // r119 · pasos de TEXTO: un poco más grande (dueño: «la letra pequeña
    // con comodidad») y algo más lejos/alta para no dominar la vista.
    return { x: 0, y: 1.56, z: -0.94, rx: 0.07, ry: 0, s: 1.12, nombre: 'frente' };
  }
  function tickPose(dt) {
    if (!grp) return;
    const p = poseDestino();
    const k = 1 - Math.exp(-dt * 4.5);
    grp.position.x += (p.x - grp.position.x) * k;
    grp.position.y += (p.y - grp.position.y) * k;
    grp.position.z += (p.z - grp.position.z) * k;
    grp.rotation.x += (p.rx - grp.rotation.x) * k;
    grp.rotation.y += (p.ry - grp.rotation.y) * k;
    const s = grp.scale.x + (p.s - grp.scale.x) * k;
    grp.scale.setScalar(s);
  }

  /* ---------------- ciclo del tutorial (tick del núcleo) ------------- */
  function tick(dt) {
    if (!active || !G) return;
    try { _tick(dt); } catch (e) { /* nunca rompe el frame */ }
  }
  function _tick(dt) {
    if (!G.renderer || !G.renderer.xr || !G.renderer.xr.isPresenting) return;
    if (grp) grp.visible = true;
    // r69 · UNA SOLA RAQUETA POR LADO: la pala flotante de la IA (la de
    // los partidos, «visible en todo momento») NO pinta aquí — el dueño
    // veía DOS raquetas en el lado del profesor (la animada de la academia
    // + la de la IA parada, que jamás golpea: la que parecía «desfasada»).
    // La academia no tiene IA: oculta cada frame (idempotente) y stop()
    // la devuelve a su estado.
    try { if (G.aiPaddleMesh) G.aiPaddleMesh.visible = false; } catch (eI) { /* */ }
    pollSkip();
    pollVoz();                          // r65 · STICK = repetir la voz
    tickPose(dt);                       // el panel se aparta en la práctica
    tickMandos(dt);                     // r67 · mandos anclados + aura + halos
    try { tickRaqueta(dt); } catch (e) { /* decorativo */ } // r68 · raqueta rival
    try { tickDevolucion(dt); } catch (eD2) { /* decorativo */ } // r69 · lanzamientos honestos
    tickNarr(dt);                       // r65 · reintentos de la voz
    try { tickHolo(dt); } catch (e) { /* decorativo */ }   // holo-reglas
    try { tickAros(dt); } catch (e) { /* decorativo */ }   // r67 · aros guía
    repaintT -= dt;
    if (flashOk > 0) {
      flashOk -= dt;
      if (flashOk <= 0) paintStep();    // expira el aviso verde
    }
    switch (step) {
      case 1: {
        // TU MANDO, TU RAQUETA (r67): las 4 acciones REALES (gatillo → grip
        // → stick → botones) y después el VAIVÉN con la ÚNICA raqueta (la
        // pala real en tu mano). El gatillo llega por onTrigger; grip/stick
        // /botones se sondean aquí.
        // r114 · EL GATILLO SE PIDE CON LOS MANDOS DELANTE: tutv1b + halo en
        // AMBOS gatillos + etiqueta «GATILLO» sólo cuando los dos GLB ya están
        // cargados y fundidos en las manos (mandosVis > 0.8). Antes la voz
        // pedía el gatillo al ENTRAR y el modelo podía seguir cargando: el
        // jugador oía «aprieta el gatillo» sin nada a la vista que lo dijera.
        // Guarda de 7 s: si el GLB no llega (o el mando no lo soporta) la voz
        // narra igual y el paso sigue jugable sin modelo.
        if (pend1b) {
          const listos = (anclados || []).length === 2 &&
            (anclados || []).every((a) => a.glb && a.halos) && mandosVis > 0.8;
          pend1bT -= dt;
          if (listos || pend1bT <= 0) {
            pend1b = false;
            narra(['tutv1b']);
          }
        }
        if (subfase === 1 || subfase === 3) {
          for (let h = 0; h < 2; h++) {
            const gp = G.sources && G.sources[h] && G.sources[h].gamepad;
            if (!gp || !gp.buttons) continue;
            if (subfase === 1) {
              const g1 = !!(gp.buttons[1] && gp.buttons[1].pressed);
              if (g1 && !btn1Prev[h]) accionMandoOk();
              btn1Prev[h] = g1;
            } else {
              const b4 = !!(gp.buttons[4] && gp.buttons[4].pressed);
              if (b4 && !btn4Prev[h]) accionMandoOk();
              btn4Prev[h] = b4;
            }
          }
        } else if (subfase === 2) {
          // stick: cualquier eje con inclinación clara
          let movido = false;
          for (let h = 0; h < 2; h++) {
            const ax = G.stickAxis ? G.stickAxis(h) : null;
            if (ax && (Math.abs(ax.x) > 0.55 || Math.abs(ax.y) > 0.55)) movido = true;
          }
          if (movido) accionMandoOk();
        } else if (subfase === 4) {
          // el vaivén firme (velocidad del simulador de la pala): la raqueta
          // REAL se mueve con tu mano — el mando GLB ya se desvaneció
          const pad = G.controllerPaddles ? G.controllerPaddles[G.paddleHand] : null;
          const v = pad && pad.vel ? pad.vel.length() : 0;
          if (v > 2.2) {
            sway += dt;
            if (repaintT <= 0) { paintStep(); repaintT = 0.09; }
          }
          if (sway >= SWAY_META) advance();
        }
        break;
      }
      case 2: {
        // EL SAQUE (r67): DEMO del PROFESOR sobre la mesa real y después
        // 3 SAQUES del jugador con los AROS GUÍA en la mesa.
        demoT += dt;
        if (submodo === 'demo') {
          tickDemoSaque(dt, false);
          if (repaintT <= 0) { paintStep(); repaintT = 0.4; }
        } else {
          if (flashAgain > 0) {
            flashAgain -= dt;
            if (repaintT <= 0) { paintStep(); repaintT = 0.25; }
          }
          if (G.tossed) {
            const b = G.ball;
            const C = DIMS.tableCenterZ, TY = DIMS.tableTopY, HL = DIMS.tableHalfLength;
            // r70/r71 · EL SAQUE SE APRUEBA CON LOS DOS BOTES SOBRE LA MESA
            // (el dueño: «debe botar en ambos campos y esto no lo comprueba,
            // dando por bueno un servicio aunque bote en 1 sola parte»).
            // r71 · BOTES SOBRE LA MESA, NO EN EL SUELO: la valla antigua
            // (z + vel.y + y<TY+0.35) también pasaba el bote en el SUELO de
            // un saque largo que se iba fuera de la mesa (el suelo está a
            // −76 cm, muy por debajo de TY+0.35) — por eso un servicio que
            // solo botaba en el campo propio y se marchaba LARGO contaba
            // como bueno. Ahora cada bote exige el RECTÁNGULO real del
            // campo (x y z dentro de la mesa) y pegado a la superficie
            // (y < TY+12 cm). Volea, medio saque, largo y red = «OTRA VEZ».
            if (!saqBote1 && b.vel.y > 0.3 && b.pos.z > C + 0.06 &&
                b.pos.z < C + HL + 0.03 &&
                Math.abs(b.pos.x) <= DIMS.tableHalfWidth + 0.02 &&
                b.pos.y < TY + 0.12) {
              saqBote1 = true;
              if (aroIzq) aroIzq.__ok = true;
            }
            if (saqBote1 && !saqBote2 && b.vel.y > 0.25 && b.pos.z < C - 0.05 &&
                b.pos.z > C - HL - 0.03 &&
                Math.abs(b.pos.x) <= DIMS.tableHalfWidth + 0.02 &&
                b.pos.y < TY + 0.12) {
              saqBote2 = true;
              if (aroDer) aroDer.__ok = true;
            }
            if (!saqLatch && saqBote1 && saqBote2) {
              saqLatch = true;
              saqCount++;
              flashOk = 2.2; flashAgain = 0;
              paintStep();
              chime(true);
              if (saqCount >= SAQ_META) { advance(); break; }
            }
            const muerta = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
              (Math.abs(b.vel.x) < 0.5 && Math.abs(b.vel.y) < 0.5 && Math.abs(b.vel.z) < 0.5 &&
                b.pos.y < DIMS.tableTopY + 0.12) ||
              b.pos.y < -0.4;
            if (muerta) {
              // la bola vuelve a la mano libre (holdLock del núcleo)
              const valida = saqLatch;
              G.resetToss();
              saqLatch = false;
              saqBote1 = false; saqBote2 = false;   // r70 · saque nuevo, botes nuevos
              if (aroIzq) aroIzq.__ok = false;
              if (aroDer) aroDer.__ok = false;
              if (!valida && flashOk <= 0) {
                flashAgain = 2.6;
                paintStep();
                narra(['tutotra']);
                try { G.audio.playOsc(330, 220, 0.12, 'sine', 0.12, 0); } catch (e) { /* */ }
              }
            }
          }
        }
        break;
      }
      case 3: {
        // EL INTERCAMBIO REAL (r66→r67): sacas, el RIVAL devuelve y el
        // intercambio corre hasta que él falla; entonces rota el sacador.
        // r120 · VIGILANTE DE FASE (informe del dueño tras TUT2: «se bloquea
        // en el intercambio, el rival no devuelve y se queda parado, la bola
        // se vuelve a congelar»): repro 2D con qaPaso — el saque asistido
        // sólo da velocidad VERTICAL y si el golpe no cruza la bola rebota
        // en el suelo junto al jugador MIENTRAS rfFase vive clavado en
        // 'vuelo' (la bola muerta de r116 exige |vy|<0.6 a ras de suelo y
        // los rebotes tardan ~30 s en caer ahí), y con un GOLPE PERFECTO el
        // rival tampoco se movió: las puertas exigían z < centro−0.1, así
        // que los botes de la MITAD CERCANA del rival (hasta 10 cm pasada
        // la red) nunca contaban. Arreglo triple: puertas a centro+0.10
        // (cualquier bote del lado rival cuenta), reloj por fase y vuelta
        // honesta al saque si nada ocurre en 8 s (adiós al limbo para
        // siempre: «otra vez» y bola en mano, como en los demás reintentos).
        const b = G.ball;
        rfT += dt;
        if (rfFase !== 'saque' && rfT > 8) {
          rfT = 0;
          if (!rfVueltaVista) {
            rfFase = 'saque';
            rfVueltas = 0; farBounced = false; rfVueltaVista = false;
            G.rules.state = 'serve';
            G.resetToss();
            G.tutBolaViva = false;
            flashAgain = 2.4;
            paintStep();
            narra(['tutotra']);
            break;
          }
        }
        if (rfFase !== 'saque' && G.rules.state !== 'rally') G.rules.state = 'rally';
        switch (rfFase) {
          case 'saque':
            rfT = 0;
            G.tutBolaViva = false;
            // r120 · EL SAQUE LLEGA POR CUALQUIER MODALIDAD (informe del
            // dueño: «se bloquea en el intercambio... la bola se vuelve a
            // congelar»): el gatillo ponía rfFase='vuelo' en onTrigger, pero
            // un saque por GRIP o por GESTO NATURAL lanzaba la bola SIN
            // cambiar de fase — el tick seguía en 'saque' y congelaba
            // (tutBolaViva=false) una bola que ya volaba: bola clavada en
            // el aire, rival parado, paso bloqueado. La fase avanza sola
            // en cuanto la bola está servida (tossed), venga como venga.
            if (G.tossed) {
              rfFase = 'vuelo';
              farBounced = false; rfVueltaVista = false;
              rfT = 0;
              G.tutBolaViva = true;
            }
            break;
          case 'vuelo': {
            // la bola va hacia el rival: espera el bote lejano para devolver
            // r116 · NEVERA DEL PASO 4 (informe del dueño: «cuando empezamos
            // la práctica de intercambio, como lancemos la bola y esta se
            // caiga al suelo ahí se queda sin poder hacer nada»): si la bola
            // del saque muere —en el suelo, sobre la mesa o más allá— sin que
            // llegue al profesor, el intercambio SE REPITE al instante (mismo
            // camino honesto que 'ida': vuelta al saque, sin castigo). Antes
            // no había control de bola muerta en 'vuelo': rfFase quedaba
            // clavado aquí para siempre y, como el gatillo exige 'saque',
            // el paso 4 era imposible de continuar.
            const muertaV = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
              (Math.abs(b.vel.x) < 0.4 && Math.abs(b.vel.y) < 0.4 && Math.abs(b.vel.z) < 0.4 &&
                b.pos.y < DIMS.tableTopY + 0.12) ||
              b.pos.y < -0.4;
            if (muertaV) {
              rfFase = 'saque';
              rfVueltas = 0; farBounced = false; rfVueltaVista = false;
              G.rules.state = 'serve';
              G.resetToss();
              G.tutBolaViva = false;
              flashAgain = 2.4;
              paintStep();
              narra(['tutotra']);
              break;
            }
            // r120 · puerta del lado rival: centro+0.10 (antes centro−0.1:
            // los botes del tercio cercano del rival NO abrían la ventana y
            // el profesor se quedaba en 'reposo' para siempre)
            if (!rfVueltaVista && b.pos.z < (DIMS.tableCenterZ + 0.10)) {
              if (!farBounced && b.vel.y > 0.3 && b.pos.y < DIMS.tableTopY + 0.5) {
                farBounced = true;
                raquetaPreparar();        // r68 · el rival ARMA la devolución
              }
            if (farBounced && b.vel.y < 1.1 && _cero) {
              rfVueltaVista = true;
              rfVueltas++;
              rfT = 0;              // r120 · ventana fresca para la devolución
                if (rfVueltas >= 3) {
                  // el rival FALLA: la devolución se queda corta y muere en
                  // la red — punto limpio y visible (r69 · sale al paso de
                  // la hoja, como el saque: nada de lanzamientos fantasma)
                  armaDevolucion('fallo', (p) => {
                    try {
                      const v = computeShotVelocityReal(p, targetProfesor(), 1.15, 4.6, _cero);
                      return v.multiplyScalar(0.62);
                    } catch (e) { return new THREE.Vector3(0, 1.4, 2.2); }
                  });
                } else {
                  const tx = (Math.random() * 2 - 1) * 0.34;
                  armaDevolucion('ida', (p) => {
                    try {
                      const t = new THREE.Vector3(
                        tx, DIMS.tableTopY,
                        DIMS.tableCenterZ + DIMS.tableHalfLength * 0.52);
                      return computeShotVelocityReal(p, t, 1.05, 4.8, _cero);
                    } catch (e) {
                      return new THREE.Vector3((Math.random() * 2 - 1) * 0.4, 2.4, 3.1);
                    }
                  });
                }
              }
            }
            break;
          }
          case 'ida': {
            // tu turno: la bola viene; cruza = golpe válido del jugador
            const muertaI = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
              (Math.abs(b.vel.x) < 0.4 && Math.abs(b.vel.y) < 0.4 && Math.abs(b.vel.z) < 0.4 &&
                b.pos.y < DIMS.tableTopY + 0.12) ||
              b.pos.y < -0.4;
            if (muertaI) {
              // no llegaste: el intercambio se repite (sin castigo)
              rfFase = 'saque';
              rfVueltas = 0; farBounced = false; rfVueltaVista = false;
              G.rules.state = 'serve';
              G.resetToss();
              G.tutBolaViva = false;
              flashAgain = 2.4;
              paintStep();
              narra(['tutotra']);
              break;
            }
            // r120 · misma anchura de puerta que 'vuelo' (centro+0.10):
            // el golpe del jugador cruza y re-arma la devolución del rival
            // aunque el cruce sea pegado a la red
            if (b.pos.z < (DIMS.tableCenterZ + 0.10) && b.vel.z < -0.9) {
              farBounced = false; rfVueltaVista = false;
              rfT = 0;
              rfFase = 'vuelo';
              try { G.haptic(G.paddleHand, 0.4, 80); } catch (e) { /* */ }
            }
            break;
          }
          case 'fallo': {
            const muertaF = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
              b.pos.y < -0.4 || (b.pos.y < DIMS.tableTopY + 0.12 &&
                Math.abs(b.vel.z) < 0.5);
            if (muertaF || demoFaseT > 2.6) {
              rfHecho = true;
              rfFase = 'hecho';
              demoTxt = { txt: T('tut_d4_ok'), col: 'rgba(47,158,68,0.35)', t: 3.4 };
              chime(true);
              narra(['tutv4b']);
              paintStep();
            }
            break;
          }
          case 'hecho':
            G.tutBolaViva = false;
            break;
          default:
            break;
        }
        demoFaseT += dt;
        if (repaintT <= 0) { paintStep(); repaintT = 0.4; }
        break;
      }
      case 4: {
        // EL MARCADOR (r66→r67): holo BAJO sobre la mesa; los puntos suben
        // rápido hasta 10-10 y desde ahí CADA punto la anota un saque REAL
        // del profesor — la igualada se ve con la bola de verdad.
        demoT += dt;
        tickDemoSaque(dt, true);
        if (demoPtos < 20) {
          holoT += dt;
          while (holoT > 0.45 && demoPtos < 20) {
            holoT -= 0.45;
            anotaPuntoMarcador();
          }
        }
        if (repaintT <= 0) { paintStep(); repaintT = 0.4; }
        break;
      }
      case 5: {
        // LA PRÁCTICA (r64): el jugador devuelve 6 bolas del profesor
        const b = G.ball;
        if (G.rules.state !== 'rally') G.rules.state = 'rally';
        if (G.tossed) G.resetToss();
        if (feed5T > 0) {
          // r68 · el saque del profesor sale cuando SU hoja llega a la bola:
          // la bola espera quieta (dormida, en la mano del rival) y despega
          // al paso del blade — y queda VIVA para el rally (antes nadie
          // la despertaba en este paso: bola congelada en el aire)
          feed5T -= dt;
          if (feed5T <= 0) {
            try {
              const sv = findServeVelocity(b.pos, -1);
              b.vel.copy(sv.v);
              b.spin.copy(sv.spin);
            } catch (e) {
              b.vel.set(0, 2.2, 2.6);
              b.spin.set(0, 0, 0);
            }
            G.tutBolaViva = true;    // bola en juego: el rally existe
          }
        }
        const muerta = (b.pos.y < DIMS.ballRadius + 0.05 && Math.abs(b.vel.y) < 0.6) ||
          (Math.abs(b.vel.x) < 0.4 && Math.abs(b.vel.y) < 0.4 &&
            Math.abs(b.vel.z) < 0.4 && b.pos.y < DIMS.tableTopY + 0.12);
        if (feed5T <= 0 && muerta) {
          deadT += dt;
          if (deadT > 0.5) {
            deadT = 0; farBounced = false; aiReturned = false;
            fase = 'espera_golpe';
            G.feedPracticeBall();   // el profesor sirve otra bola suave
            try { G.audio.serve(); } catch (e) { /* */ }
            // r68 · la bola ESPERA el golpe visible: su raqueta barre y el
            // saque sale al paso de la hoja (feed5T) — nada de fantasmas
            b.vel.set(0, 0, 0);
            b.spin.set(0, 0, 0);
            G.tutBolaViva = false;
            feed5T = RAQ_T_GOLPE;
            raquetaGolpe(b.pos.x, b.pos.y, b.pos.z, 1);
          }
        } else if (feed5T <= 0) {
          deadT = 0;
          // r74 · VIGÍA DE LA PRÁCTICA: nada atasca el paso. Si la bola va
          // casi quieta (|v|<0,6 m/s — palma del demo, agarrada con grip,
          // perdida en cualquier rincón) y no hay feed en marcha, el profesor
          // VUELVE A SERVIR tras 1,6 s. En rally real la bola nunca está tan
          // lenta tan tiempo (los ápex duran <0,2 s y siempre cruzan con
          // velocidad horizontal), así que el vigía jamás dispara en juego.
          if (b.vel.lengthSq() < 0.36) {
            quieta5T += dt;
            if (quieta5T > 1.6) {
              quieta5T = 0;
              deadT = 0; farBounced = false; aiReturned = false;
              fase = 'espera_golpe';
              G.feedPracticeBall();
              b.vel.set(0, 0, 0);
              b.spin.set(0, 0, 0);
              G.tutBolaViva = false;
              feed5T = RAQ_T_GOLPE;
              raquetaGolpe(b.pos.x, b.pos.y, b.pos.z, 1);
              paintStep();
            }
          } else quieta5T = 0;
        }
        if (fase === 'espera_golpe' && !muerta &&
            b.pos.z < (DIMS.tableCenterZ - 0.06) && b.vel.z < -0.9) {
          // golpe válido del jugador: la bola cruza hacia el campo lejano
          hitCount++;
          paintStep();
          try { G.haptic(G.paddleHand, 0.4, 80); } catch (e) { /* */ }
          if (hitCount >= DEVOL_META) { advance(); break; }
          fase = 'vuelo_lejos';
          farBounced = false;
          aiReturned = false;   // r64 · cada golpe habilita UNA devolución
        }
        if (fase === 'vuelo_lejos' && !aiReturned && !muerta &&
            b.pos.z < (DIMS.tableCenterZ - 0.1)) {
          if (!farBounced && b.vel.y > 0.35 && b.pos.y < DIMS.tableTopY + 0.5) {
            farBounced = true;
            raquetaPreparar();              // r68 · el rival se arma
          }
          if (farBounced && b.vel.y < 1.1 && _cero) {
            aiReturned = true;
            // r69 · la bola despega al paso de la hoja (golpe honesto)
            armaDevolucion('practica', (p) => {
              try { return computeShotVelocityReal(p, targetProfesor(), 1.05, 5.4, _cero); }
              catch (e) {
                return new THREE.Vector3((Math.random() * 2 - 1) * 0.4, 2.4, 3.1);
              }
            });
          }
        }
        break;
      }
      case 6: {
        // A/X: cambiar la pala de mano DE VERDAD (el núcleo lo hace)
        if (G.paddleHand !== lastHand) { advance(); }
        break;
      }
      default:
        break;
    }
  }
  /* OK de una acción del paso 1: voz + halo siguiente + repintado. Al
   * dominar los mandos (subfase 4) aparece la RAQUETA FANTASMA sobre
   * ellos (r66, petición del dueño) y la voz lo celebra. */
  function accionMandoOk() {
    subfase++;
    pend1b = false;                  // r114 · si ya acertó el gatillo, tutv1b no narra
    chime(true);
    paintStep();
    try { G.haptic(G.paddleHand, 0.4, 70); } catch (e) { /* */ }
    if (subfase === 1) narra(['tutok', 'tutv1c']);
    else if (subfase === 2) narra(['tutok', 'tutv1d']);
    else if (subfase === 3) narra(['tutok', 'tutv1e']);
    else if (subfase === 4) {
      // EL MOMENTO RAQUETA (r67): la única raqueta es la PALA REAL que ya
      // tienes en la mano — aura dorada sobre ella y el mando GLB se
      // desvanece («el mando SE CONVIERTE en tu raqueta»)
      // r77 · MATERIALIZACIÓN EN EL INSTANTE EXACTO: hasta aquí la pala
      // viajó en modo fantasma (invisible, petición del dueño) — aparece
      // JUSTO cuando la voz lo dice, con la aura como destello de nacimiento.
      try { G.setPalaOculta(false); } catch (ePR) { /* sigue igual */ }
      auraMeta = 1;
      mandosVisMeta = 0;
      sway = 0;
      // r70 · LA VOZ DEL VAIVÉN, POR FIN COMPLETA: el banco Piper ya traía
      // el átomo tutv2b («Muévela de lado a lado, con firmeza») — generado
      // en r66 y jamás narrado (el vaivén solo decía 1f+2a). El dueño pide
      // la refuerzo hablado en este momento exacto.
      narra(['tutv1f', 'tutv2a', 'tutv2b']);
    }
  }
  /* ---------------- ciclo de la DEMO DE SAQUE (r67) --------------------
   * El PROFESOR saca desde SU lado sobre la MESA REAL (los mandos ya están
   * en tus manos, nada flota): bote en SU campo (aro rival se ilumina) →
   * cruce → bote en el TUYO (aro tuyo) → «sin devolución: PUNTO». Física,
   * sonidos y aros guía de verdad. El paso 2 lo enseña pausado; el paso 4
   * lo corre en bucle para anotar el marcador.                            */
  function tickDemoSaque(dt, esMarcador) {
    const b = G.ball;
    const C = DIMS.tableCenterZ, HL = DIMS.tableHalfLength, TY = DIMS.tableTopY;
    demoFaseT += dt;
    if (demoTxt && demoTxt.t > 0) {
      demoTxt.t -= dt;
      if (repaintT <= 0) { paintStep(); repaintT = 0.3; }
    }
    switch (demoFase) {
      case 0: {
        // POSTURA: la bola espera en el lado del PROFESOR (r68 · y su
        // raqueta se ARMA: retroceso visible antes de cada saque)
        G.tutBolaViva = false;
        posaBolaDemo();
        if (aroIzq) aroIzq.__ok = false;
        if (aroDer) aroDer.__ok = false;
        const espera = esMarcador ? 0.9 : 2.1;
        if (demoFaseT >= espera - 0.55) raquetaPreparar();
        else raquetaReposo();
        if (demoFaseT >= espera) {
          demoFase = 1; demoFaseT = 0;
          demoBote1 = false; demoBote2 = false;
          raquetaGolpe(b.pos.x, b.pos.y, b.pos.z, 1);   // r68 · la hoja barre
        }
        break;
      }
      case 1: {
        // r68 · SUELTA CON GOLPE VISIBLE: la raqueta del RIVAL barre hacia
        // la bola (que sigue quieta en su campo) y el SAQUE REAL sale
        // cuando la hoja la alcanza — adiós al golpe fantasma
        posaBolaDemo();
        if (demoFaseT < RAQ_T_GOLPE) break;
        try {
          const { v, spin } = findServeVelocity(b.pos, -1, { x: -0.05, spd: 1.22 });
          b.vel.copy(v);
          b.spin.copy(spin);
        } catch (e) {
          b.vel.set(-0.02, 2.6, 2.6);
          b.spin.set(0, 0, 0);
        }
        G.tutBolaViva = true;
        chime(false);
        demoFase = 2; demoFaseT = 0;
        break;
      }
      case 2: {
        // VUELO REAL: bote en SU campo → aro rival; bote en el TUYO → aro tuyo
        // r71 · BOTES REALES SOBRE LA MESA: la condición antigua (z y vel.y)
        // también daba por bueno un bote en el SUELO — un saque largo que se
        // iba fuera del fondo del campo rival «botaba» más allá de la mesa y
        // se encendía el aro igualmente. Ahora un bote cuenta SOLO si cae
        // DENTRO del rectángulo del campo correspondiente (x e z de la mesa)
        // y pegado a la superficie (y bajo TY+12 cm, el suelo está a −76 cm).
        if (!demoBote1 && b.vel.y > 0.3 && b.pos.z < C - 0.06 &&
            b.pos.z > C - HL - 0.03 && Math.abs(b.pos.x) <= DIMS.tableHalfWidth + 0.02 &&
            b.pos.y < TY + 0.12) {
          demoBote1 = true;
          demoTxt = { txt: T('tut_p1r'), col: 'rgba(232,180,90,0.32)', t: 1.5 };
          if (aroDer) aroDer.__ok = true;
          chime(true);
          if (!esMarcador && demoCiclos === 0) narra(['tutv3b']);
        } else if (demoBote1 && !demoBote2 && b.vel.y > 0.25 && b.pos.z > C + 0.05 &&
                   b.pos.z < C + HL + 0.03 && Math.abs(b.pos.x) <= DIMS.tableHalfWidth + 0.02 &&
                   b.pos.y < TY + 0.12) {
          demoBote2 = true;
          demoTxt = { txt: T('tut_d3_p2'), col: 'rgba(232,89,12,0.32)', t: 1.5 };
          if (aroIzq) aroIzq.__ok = true;
          chime(true);
        }
        const fuera = b.pos.z > C + HL + 0.3 || b.pos.y < TY - 0.6;
        if (fuera || demoFaseT > 4.5) {
          demoFase = 3; demoFaseT = 0;
          demoTxt = { txt: T('tut_d3_pto'), col: 'rgba(47,158,68,0.35)', t: 1.4 };
          chime(true);
          if (esMarcador) anotaPuntoMarcador();
          else if (demoCiclos === 0) narra(['tutv3c']);
        }
        break;
      }
      case 3: {
        // PUNTO: pausa didáctica y la bola vuelve al lado del profesor
        const pausa = esMarcador ? 0.7 : 1.5;
        if (demoFaseT >= pausa) {
          demoFase = 4; demoFaseT = 0;
          G.tutBolaViva = false;
          posaBolaDemo();
        }
        break;
      }
      case 4: {
        // RESET del ciclo
        const pausa = esMarcador ? 0.45 : 1.0;
        if (demoFaseT >= pausa) {
          demoCiclos++;
          demoFase = 0; demoFaseT = 0;
        }
        break;
      }
      default:
        demoFase = 0; demoFaseT = 0;
        break;
    }
  }
  /* anota el siguiente punto del marcador (paso 5) siguiendo las REGLAS
   * del árbitro: ganador alternado hasta 10-10, luego P·A·P·P a +2; el
   * sacador lo marca la ficha activa (2·2 y cada punto en la igualada) */
  function anotaPuntoMarcador() {
    if (!holoPips || demoPtos >= 24) return;
    const i = demoPtos;
    let ganaPlayer;
    if (i < 20) ganaPlayer = i % 2 === 0;
    else ganaPlayer = [true, false, true, true][i - 20];
    if (ganaPlayer) holoPips.__pi = Math.min(11, (holoPips.__pi || 0) + 1);
    else holoPips.__pd = Math.min(11, (holoPips.__pd || 0) + 1);
    demoPtos++;
    const deuce = demoPtos >= 20;
    if (deuce && !demoDeuce) {
      demoDeuce = true;
      if (holoTokens) holoTokens.cartel10.visible = true;
      narra(['tutv5b']);
      chime(false);
    }
    if (demoPtos >= 22 && holoCartel2) holoCartel2.visible = true;
    if (demoPtos >= 24) {
      // ¡JUEGO! flash del marcador y reinicio didáctico
      demoTxt = { txt: '11 - 10', col: 'rgba(47,158,68,0.4)', t: 2.4 };
      chime(true);
      setTimeout(() => {
        if (!holoPips) return;             // r67 · la academia pudo avanzar ya
        demoPtos = 0; demoDeuce = false;
        holoPips.__pi = 0; holoPips.__pd = 0;
        if (holoTokens) holoTokens.cartel10.visible = false;
        if (holoCartel2) holoCartel2.visible = false;
      }, 2600);
    }
    paintStep();
  }
  /* STICK-CLICK = repetir la última narración (r65) */
  function pollVoz() {
    if (!G.sources) return;
    for (let h = 0; h < 2; h++) {
      const gp = G.sources[h] && G.sources[h].gamepad;
      const b3 = !!(gp && gp.buttons && gp.buttons[3] && gp.buttons[3].pressed);
      if (b3 && !btn3Prev[h] && narrKeys) {
        const ks = narrKeys;
        narra(ks);
      }
      btn3Prev[h] = b3;
    }
  }

  /* visual del holo-marcador (paso 5): pips según el tanteo real, ficha
   * de saque activa (2·2 · cada punto en la igualada) y flash final */
  function tickHolo(dt) {
    if (!holo || !holoPips) return;
    holoT += dt;
    const t = holoT;
    const nI = holoPips.__pi || 0, nD = holoPips.__pd || 0;
    const flash = demoPtos >= 24;
    for (let i = 0; i < 11; i++) {
      holoPips.izq[i].material.opacity = flash ? (0.55 + 0.45 * Math.sin(t * 9))
        : (i < nI ? 0.95 : 0.20);
      holoPips.der[i].material.opacity = flash ? (0.55 + 0.45 * Math.sin(t * 9))
        : (i < nD ? 0.95 : 0.20);
    }
    if (holoTokens) {
      const ip = Math.max(0, demoPtos - 1);
      const deuce = ip >= 20;
      const ladoSaca = deuce ? (ip % 2) : (Math.floor(ip / 2) % 2);
      const usado = deuce ? (ip % 2) : (ip % 2);
      holoTokens.cartel10.visible = deuce && !flash;
      for (let k = 0; k < 4; k++) {
        const lado = k < 2 ? 0 : 1;
        const num = k % 2;
        const activo = lado === ladoSaca && num === usado && demoPtos > 0 && !flash;
        holoTokens.fichas[k].material.opacity =
          activo ? (0.75 + 0.25 * Math.sin(t * 7)) : (lado === ladoSaca ? 0.55 : 0.18);
      }
    }
  }

  /* ---------------- gatillo del tutorial (onSelectStart) ------------- */
  function onTrigger(i) {
    if (!active || !G) return false;
    if (G.menuOpen) return false;   // el menú manda (defensa: no vive en calib)
    switch (step) {
      case 0:
        advance();
        break;
      case 1:
        // r65/r67 · el gatillo es la PRIMERA acción pedida (subfase 0);
        // en el momento raqueta (subfase 4) el avance es automático al
        // completar el vaivén — el gatillo no adelanta
        if (subfase === 0) accionMandoOk();
        break;
      case 2:
        // r67 · demo del profesor: el gatillo pasa a la PRÁCTICA tras ver
        // la mesa; práctica: el gatillo LANZA (el saque de verdad)
        if (submodo === 'demo') {
          if (demoT > 2.5) {
            submodo = 'practica';
            G.rules.state = 'serve';
            G.rules.server = 'player';
            G.resetToss();
            saqCount = 0; saqLatch = false;
            saqBote1 = false; saqBote2 = false;   // r70 · saque en blanco al empezar
            if (aroIzq) aroIzq.__ok = false;
            if (aroDer) aroDer.__ok = false;
            narra(['tutv3d']);
            paintStep();
          }
        } else if (!G.tossed) {
          G.tossFromHand(G.ballHand, true);   // lanzamiento asistido del núcleo
          G.rules.message = T('hint_hit');
          G.tutBolaViva = true;
          saqBote1 = false; saqBote2 = false;   // r70 · saque nuevo, botes nuevos
        }
        break;
      case 3:
        // intercambio real: el gatillo SACA y, ganado el punto, confirma
        if (rfHecho) { advance(); }
        else if (rfFase === 'saque' && !G.tossed) {
          G.tossFromHand(G.ballHand, true);
          G.rules.message = T('hint_hit');
          G.tutBolaViva = true;
          rfFase = 'vuelo';
          farBounced = false; rfVueltaVista = false;
        }
        break;
      case 4:
        // r66 · ENTENDIDO: el gatillo confirma tras ver la demo completa
        if (demoT >= DEMO_MIN) { advance(); }
        break;
      case 7:
        advance();   // r67 · los modos (una pizarra) avanzan por gatillo
        break;
      case 8:
        stop({ aJugar: true, done: true });
        break;
      default:
        break;   // pasos físicos (1 vaivén / 5 práctica / 6 botones): nada aquí
    }
    return true;   // SIEMPRE consumido: nada del núcleo se dispara en la academia
  }

  /* ---------------- B / Y = saltar (polling con borde) --------------- */
  function pollSkip() {
    if (!G.sources) return;
    for (let h = 0; h < 2; h++) {
      const gp = G.sources[h] && G.sources[h].gamepad;
      const b5 = !!(gp && gp.buttons && gp.buttons[5] && gp.buttons[5].pressed);
      if (b5 && !btn5Prev[h]) { stop({ done: false }); return; }
      btn5Prev[h] = b5;
    }
  }

  /* ---------------- arranque de la academia -------------------------- */
  function start(gme) {
    const gm = gme || g();
    if (!gm || active) return;
    if (gm.net && gm.net.online) {
      gm.rules.message = T('tut_bad_online');
      try { gm.closeMenu(); } catch (e) { /* */ }
      return;
    }
    if (gm.champs && gm.champs.testActive) {
      gm.rules.message = T('tut_bad_busy');
      return;
    }
    G = gm;
    // r124 · VELO DE ACADEMIA · PINTA PRIMERO, MONTA DESPUÉS: el DOM no
    // pinta mientras esta tarea sujeta el hilo — el cuerpo entero corre en
    // el frame siguiente (__trasVelo, cierre al final de la función), con
    // el velo YA en pantalla: el dueño ve el icono, jamás el montaje.
    try { CARGA.muestra('Preparando la academia…'); } catch (eVeloA) { /* */ }
    const __trasVelo = () => {
    try { if (G._instr) G.hideInstrucciones(true); } catch (e) { /* */ }
    if (G.trainV3 || G.trainV3Hub) G.closeTrainingV3();   // estanqueidad
    if (G.champs) { try { G.champs.leaveAll(); } catch (e) { /* */ } }
    G.exitHall();
    G.enterCalib();                       // árbitro dormido, IA dormida
    if (G.calibPanel) G.calibPanel.group.visible = false;
    // r60 (petición del dueño): «se está superponiendo con otras ventanas
    // del menú y no es pulsable» — el menú NACE del clic que abre la
    // academia y si sigue abierto (delante del jugador, renderOrder 9998
    // sobre el 985 del panel, misma altura de ojos) se come los rayos del
    // gatillo y el paso 0 nunca arranca. NO vale closeMenu()/toggleMenu():
    // toggleMenu duerme con `if (this.calib) return` y la academia ESTÁ en
    // calib — se cierra DIRECTO replicando la rama de cierre. Cubre las 3
    // puertas (banner del HUB, oferta de primera vez y AJUSTES). Salida
    // SIEMPRE disponible dentro: B/Y = saltar (pollSkip) · JUGAR YA (paso 8).
    try {
      if (G.menuOpen) {
        G.menuOpen = false;
        G.menuFxInicia('out');   // r81 · la academia sale DE ESCENA
        for (const l of G.menuLines || []) l.visible = false;
        for (const d of G.menuDots || []) d.visible = false;
        G.menuHover = [-1, -1];
        try { G.audio.setMusicWanted(false); } catch (eM1) { /* */ }
        try { G.audio.setArcDuck(false); } catch (eM2) { /* */ }
      }
    } catch (eM0) { /* */ }
    G.trainV3 = null;
    G.trainV3Hub = false;
    G.tutV1 = true;                       // guardias r59 del núcleo
    // r77 · LA RAQUETA MODO FANTASMA (petición del dueño): en las fases
    // iniciales la raqueta se veía pegada al mando ANTES de tiempo, y el
    // momento «tu mando se convierte en tu raqueta» llegaba ya estropeado.
    // La pala REAL nace INVISIBLE: sólo los mandos GLB acompañan al jugador
    // hasta que el guion lo anuncia (subfase 4 → accionMandoOk la destapa).
    try { G.setPalaOculta(true); } catch (ePO) { /* sin fantasma, sigue */ }
    G.mode = 'match';
    G.rules.bestOf = 3;
    G.rules.startMatch('match');          // estado limpio del árbitro
    G.rules.server = 'player';            // r65 · el saque SIEMPRE del jugador:
                                          // con server='ai' corría el saque demo
                                          // del espectador (bote continuo, fix r65)
    G.resetToss();
    G.aiToss = null;
    G.demoToss = null;
    G.rules.message = '';
    G.tutBolaViva = false;                // r66 · bola DORMIDA salvo bola en juego
    try { G.ball.pos.set(0, DIMS.tableTopY + DIMS.ballRadius, DIMS.tableCenterZ + 0.30); } catch (eB0) { /* */ }
    step = 0; subfase = 0; demoT = 0;
    submodo = 'demo'; demoFase = 0; demoFaseT = 0; demoTxt = null;
    demoBote1 = false; demoBote2 = false; demoCiclos = 0;
    demoPtos = 0; demoDeuce = false;
    rfFase = 'saque'; rfVueltas = 0; rfHecho = false; rfVueltaVista = false;
    mandosVis = 0; mandosVisMeta = 1;    // r67 · los mandos nacen EN TUS MANOS
    auraOp = 0; auraMeta = 0;
    sway = 0; hitCount = 0; aiReturned = false; farBounced = false;
    cancelaDevolucion();              // r69 · sin golpes pendientes al entrar
    deadT = 0; flashAgain = 0; flashOk = 0; saqCount = 0; saqLatch = false;
    saqBote1 = false; saqBote2 = false;   // r70 · saque en blanco al entrar
    fase = 'espera_golpe';
    mandoT = 0; hlParte = null;
    narrKeys = null; narrRetry = 0;
    btn5Prev[0] = true; btn5Prev[1] = true;   // un B/Y recién soltado no salta
    btn1Prev[0] = true; btn1Prev[1] = true;
    btn3Prev[0] = true; btn3Prev[1] = true;
    btn4Prev[0] = true; btn4Prev[1] = true;
    active = true;
    buildPanel();
    enterStep();
    paintStep();
    if (grp) grp.visible = true;
    chime(false);
    try { G.haptic(G.paddleHand, 0.5, 110); } catch (e) { /* */ }
    };
    // r124 · cuerpo ejecutado tras el velo YA PINTADO (dos rAF anidados:
    // pintar → siguiente frame → montar) y el revelo espera frames
    // estables (con tope de seguridad: el velo jamás atrapa al dueño).
    // try/finally: aunque el cuerpo TROKEE, el velo se retira SIEMPRE.
    try {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        try {
          __trasVelo();
        } finally {
          try { CARGA.cierraAuto(550); } catch (eVeloCF) { /* */ }
        }
      }));
    } catch (eRAc) {
      try { __trasVelo(); } finally { try { CARGA.cierraAuto(550); } catch (eVeloCG) { /* */ } }
    }
  }

  /* ---------------- cierre (jugar ya · saltar · fin) ----------------- */
  function stop(opts) {
    if (!active || !G) return;
    opts = opts || {};
    const gm = G;
    active = false;
    // r63 · ORDEN CRÍTICO (bug del dueño: «la última pantalla se queda fija
    // y no hay forma de eliminarla»): teardownPanel necesita G.rig para
    // QUITAR el panel de la escena — con G ya anulado el if cortocircuitaba
    // y el panel quedaba HUÉRFANO y VISIBLE delante del jugador para
    // siempre (el módulo ya no lo controla: activo=false). El panel se
    // desmonta PRIMERO, con G vivo; el fallback por grp.parent de
    // teardownPanel (también r63) cubre cualquier orden futuro.
    limpiarHolo();                        // r65 · el holo-reglas sale con el guion
    limpiarAros();                        // r67 · los aros guía también
    limpiarRaqueta();                     // r68 · la raqueta del rival también
    // r70 · BLINDAJE DE SALIDA — NADA de la academia sobrevive al Hall:
    // (1) la VOZ muere AHORA (el dueño: «al pulsar B y aparecer en el Hall
    // la voz sigue sonando y debe terminar») — buffer vivo + respaldo;
    // (2) sin reintentos de narración pendientes (tickNarr ya no corre,
    //     pero el estado queda limpio para la próxima sesión);
    // (3) sin golpes pendientes (devPend a cero);
    // (4) el árbitro vuelve a estado limpio (la academia tocaba
    //     state/server — que no se cuele un 'rally' fantasma al Hall).
    try { if (gm.audio && gm.audio.callaVoz) gm.audio.callaVoz(); } catch (eV) { /* */ }
    narrKeys = null; narrRetry = 0; narrTries = 0;
    cancelaDevolucion();
    try { gm.rules.state = 'point'; gm.rules.message = ''; } catch (eR) { /* */ }
    // r77 · BLINDAJE DE SALIDA (fantasma incluido): cualquier camino fuera
    // de la academia — jugar ya, saltar con B/Y o fin del guion — devuelve
    // la pala REAL a la mano. Nadie se queda sin raqueta jamás.
    try { gm.setPalaOculta(false); } catch (ePS) { /* */ }
    try { if (gm.aiPaddleMesh) gm.aiPaddleMesh.visible = true; } catch (eI0) { /* */ }
    teardownPanel();
    G = null;
    gm.tutV1 = null;
    gm.tutBolaViva = null;                // r66 · la bola vuelve al núcleo
    // M4 (r111) · TELEMETRÍA DEL EMBUDO: cómo acaba la academia ahora que
    // ya no bloquea la primera entrada (el HUB nace en ▶ JUGAR). done =
    // guion completo · aJugar = botón ▶ JUGAR YA · skip = B/Y.
    try {
      window.__PP_TELE.ev('tut_end', {
        res: opts.aJugar ? 'aJugar' : (opts.done ? 'done' : 'skip'),
        paso: typeof gm.tutPaso === 'number' ? gm.tutPaso : -1,
      });
    } catch (eTE) { /* la telemetría nunca rompe */ }
    if (opts.done) {
      try { localStorage.setItem('pp_tut_done', '1'); } catch (e) { /* */ }
      // r241 · ECON1 · el tutorial COMPLETADO paga una vez (la cuota la da
      // el propio flag pp_tut_done: una vez por perfil — multi-perfil r241).
      try { if (gm.stats) gm.stats.premio('tut'); } catch (eEcoTU) { /* */ }
      try { gm.audio.announce(T('tut_done_msg'), true); } catch (e) { /* */ }
      try { gm.confettiBurst = Math.max(gm.confettiBurst || 0, 6); } catch (e) { /* */ }
    }
    if (opts.aJugar) {
      gm.exitCalib();        // restaura MODO PARTIDO limpio (startMatch dentro)
      try { gm.closeMenu(); } catch (e) { /* */ }
      try { gm.haptic(gm.paddleHand, 0.6, 140); } catch (e) { /* */ }
    } else {
      gm.menuPage = 'main';
      const aCasa = gm.goHomeHall ? gm.goHomeHall() : false;
      if (aCasa) {
        if (!gm.menuOpen) gm.toggleMenu();
        else { gm.anchorMenu(); gm.drawMenu(); }
      } else {
        gm.exitCalib();      // passthrough online: al menos fuera de calib
        try { gm.closeMenu(); } catch (e) { /* */ }
      }
    }
  }

  /* ---------------- página «¿PRIMERA VEZ?» del menú ------------------ */
  function drawAsk(gme, c, rects, btn, label) {
    label(T('tutask_title'), 250, 56, '#e8b45a', 'center');
    label(T('tutask_sub'), 320, 27, '#9aa7b4', 'center');
    c.strokeStyle = 'rgba(232,180,90,0.35)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(132, 372); c.lineTo(892, 372); c.stroke();
    btn('tut:go', 132, 446, 760, 168, T('tutask_yes'), true, 'green', undefined, 44);
    btn('tut:no', 132, 672, 760, 168, T('tutask_no'), false, undefined, undefined, 44);
    label(T('tut_hint_skip'), 936, 22, '#9aa7b4', 'center');
    gme.menuRects = rects;
    gme._menuState = gme.rules.state;
    if (gme.menuTex) gme.menuTex.needsUpdate = true;
  }

  /* ---------------- acciones de menú (banner / oferta / ajustes) ----- */
  function menuAction(gme, arg) {
    if (arg === 'go') start(gme);
    else if (arg === 'no') {
      gme.menuPage = 'main';
      gme.drawMenu();
      try { gme.audio.playOsc(720, 900, 0.05, 'sine', 0.1, 0); } catch (e) { /* */ }
    }
  }

  /* ---------------- registro público del módulo ---------------------- */
  window.__PP_TUT = {
    version: 'r70-academia-perfecta-todo-al-rig',
    STEPS,
    start, stop, tick, onTrigger, drawAsk, menuAction,
    // r124 · PRECARGA DE LA ACADEMIA desde el boot: la pizarra (webp) se
    // decodifica con la pantalla de arranque delante, no al entrar
    precarga() {
      try { asegurarPizarra(); } catch (ePrePiz) { /* */ }
    },
    // r120 · SALTADOR DE PASO (sólo QA/forense 2D): entra directo a un paso
    // del guion sin jugar los anteriores. No altera nada en XR (nadie lo
    // llama fuera de las sondas); permite reproducir pasos concretos —
    // p.ej. el intercambio — sin recorrer toda la academia cada vez.
    qaPaso(n) {
      if (!G || !active) return false;
      step = Math.max(0, Math.min(STEPS - 1, n | 0));
      subfase = 0;
      enterStep();
      paintStep();
      return true;
    },
    // r121 · SÓLO SONDA: fuerza la pieza resaltada (null = vuelve al guion)
    qaHl(parte) { hlParteQA = parte || null; return hlParteQA; },
    // introspección para QA (solo lectura, sin tocar estado)
    // r67 · mandos anclados a grips, escala 75%, aura de la pala real
    estado() {
      let pose = 'frente';
      try { pose = poseDestino().nombre; } catch (e) { /* */ }
      let ancladosEnGrips = false, dosAnclados = false;
      try {
        dosAnclados = !!(anclados && anclados.length === 2 &&
          anclados[0].glb && anclados[1].glb);
        ancladosEnGrips = !!(dosAnclados && G && G.grips &&
          anclados[0].mont.parent === G.grips[0] &&
          anclados[1].mont.parent === G.grips[1]);
      } catch (e) { /* */ }
      return {
        activo: active,
        paso: step,
        total: STEPS,
        subfase,
        sway, hitCount, fase,
        saq: saqCount, metaSaq: SAQ_META, metaDevol: DEVOL_META,
        pose,
        demoT,
        voz: narrKeys ? narrKeys[0] : null,
        // r119b · introspección de la VOZ (forense del casco: ¿se aceptó el
        // plan? ¿cuántas lonchas viven? ¿cuánto dura la mezcla compuesta?)
        vozDur: (G && G.audio && G.audio._voiceDur)
          ? Math.round(G.audio._voiceDur * 10) / 10 : 0,
        vozLonchas: (G && G.audio && G.audio._vozSlices)
          ? G.audio._vozSlices.length : 0,
        holo: !!holo,
        // r67 · anclaje REAL: hijo de los grips XR, no del rig
        anclados: dosAnclados,
        ancladosEnGrips,
        mandoAnclado: !!(anclados && anclados.length === 2),
        mandosPose: mandosVisMeta > 0.5 ? 'manos' : 'oculto',
        mandosVis: Math.round(mandosVis * 100) / 100,
        mandosVisMeta,
        escalaMando: MANDO_ESC,
        aura: Math.round(auraOp * 100) / 100,
        auraMeta,
        // r77 · modo fantasma de la pala REAL (introspección de QA)
        palaOculta: !!(G && G.tutPalaOculta),
        palaVisible: !!(G && G.paddleMounts && G.paddleMounts[G.paddleHand] &&
          G.paddleMounts[G.paddleHand].visible),
        tieneMando: !!mando,
        mandoHl: hlParte,
        etiqueta: hlParte ? (etiqueta ? Math.round(etiqueta.material.opacity * 100) / 100 : 0) : 0,
        tienePanel: !!grp,
        panelVisible: !!(grp && grp.visible),
        aros: !!arosGrp,
        submodo,
        demoFase,
        demoTxt: demoTxt ? demoTxt.txt : null,
        rfFase,
        rfHecho,
        rfT: Math.round(rfT * 10) / 10,
        farBounced,
        demoPtos,
        demoDeuce,
        bolaViva: !!(G && G.tutBolaViva),
        // r68 · la raqueta del rival (introspección de QA)
        raquetaRival: !!raqGrp,
        raqModo,
        // r70 · anclaje y visibilidad de la raqueta (colocación perfecta)
        raqVisible: !!(raqGrp && raqGrp.visible),
        raqAnclada: !!(raqGrp && G && raqGrp.parent === G.rig),
        raqPos: raqGrp
          ? [Math.round(raqGrp.position.x * 1000) / 1000,
             Math.round(raqGrp.position.y * 1000) / 1000,
             Math.round(raqGrp.position.z * 1000) / 1000]
          : null,
        saqBote1, saqBote2,
        // r71 · botes de la demo del profesor + palma (introspección de QA)
        demoBote1, demoBote2,
        palma: bolaPalmDemo()
          ? [Math.round(bolaPalmDemo().x * 1000) / 1000,
             Math.round(bolaPalmDemo().y * 1000) / 1000,
             Math.round(bolaPalmDemo().z * 1000) / 1000]
          : null,
        arosAnclados: !!(arosGrp && G && arosGrp.parent === G.rig),
        holoAnclado: !!(holo && G && holo.parent === G.rig),
        // r69 · golpe honesto + una sola raqueta (introspección de QA)
        devPend: Math.round(devPend * 1000) / 1000,
        aiPadOculta: !!(G && G.aiPaddleMesh && !G.aiPaddleMesh.visible),
        raqContacto: raqContacto
          ? [Math.round(raqContacto.x * 1000) / 1000,
             Math.round(raqContacto.y * 1000) / 1000,
             Math.round(raqContacto.z * 1000) / 1000]
          : null,
      };
    },
  };
})();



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
  const MIN_VISIBLE = 700;      // ms mínimos de velo (sin destellos)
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

  /* ---------- VR · plano en la escena ---------- */
  let cv = null, tex = null, plano = null, grupo = null;
  let refs = null;                      // { renderer, scene, camera }
  let ang = 0;

  const vrCrea = () => {
    if (plano || !refs || typeof THREE === 'undefined') return;
    const { renderer, scene, camera } = refs;
    cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false,
    });
    plano = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), mat);
    plano.renderOrder = 9999;
    plano.frustumCulled = false;
    plano.position.z = -0.55;
    plano.visible = false;
    grupo = new THREE.Group();
    grupo.add(plano);
    grupo.visible = false;
    scene.add(grupo);
    void camera; void renderer;   // la cámara se sigue CADA tick (XR vive)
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
    if (tex) tex.needsUpdate = true;
  };

  const vrSigueCamara = () => {
    if (!grupo || !refs) return;
    const { renderer } = refs;
    try {
      if (renderer.xr && renderer.xr.isPresenting) {
        const xc = renderer.xr.getCamera();
        xc.getWorldPosition(grupo.position);
        xc.getWorldQuaternion(grupo.quaternion);
      } else if (refs.camera) {
        refs.camera.getWorldPosition(grupo.position);
        refs.camera.getWorldQuaternion(grupo.quaternion);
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
      plano.visible = true;
      plano.material.opacity = 1;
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
      if (dom && estado.frac === 0) {
        const pulso = 10 + 8 * Math.sin(t * 3.1);
        domBar._fill.style.width = pulso.toFixed(1) + '%';
      }
      // fundido de salida
      if (estado.fundido > 0) {
        estado.fundido = Math.min(1, estado.fundido + dt / (FADE / 1000));
        const op = 1 - estado.fundido;
        if (dom) dom.style.opacity = String(op);
        if (plano) plano.material.opacity = op;
        if (estado.fundido >= 1) {
          estado.visible = false;
          estado.cierre = null;
          estado.fundido = 0;
          if (dom) { dom.style.visibility = 'hidden'; }
          if (grupo) { grupo.visible = false; plano.visible = false; }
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
               estables: estado.estables };
    },
  };
  try { window.__PP_CARGA = api; } catch (eWin) { /* arnés Node */ }
  return api;
})();
