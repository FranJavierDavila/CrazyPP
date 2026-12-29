/* ============================================================================
 *  CRAZY PING PONG · SDK DE CAMPEONATOS (champ_sdk.js) — v1.5.0
 * ----------------------------------------------------------------------------
 *  FASE 3 del plan de modularización P0 (acordado con el dueño).
 *  v1.1.0 (FASE 4): precarga() (pedir+decodificar sin sonar, para los
 *  patrones load* de la casa) y play(name, vol, opts) con opts.pan
 *  (StereoPanner opcional, el paneo de la risa del Oeste).
 *  v1.2.0 (FASE 5): createMusic() — los tres motores de MÚSICA en bucle
 *  que seguían duplicados (BSO del saloon v2.78+v2.124, música del vagón
 *  v2.111 y la WAV de Valle Neón) convergen en UNA sola máquina de
 *  estados con variantes por opciones, CONDUCTA IDÉNTICA a cada motor
 *  original: fundido de entrada, sincronía en vivo con el ajuste global
 *  del núcleo, UNA MELODÍA, resurrección de contexto (v2.124) y parada
 *  instantánea o con fundido.
 *  v1.3.0 (FASE 6): createPowerSign() — el cartel de SUPERPODER («¡Super
 *  Power!!») que los 4 campeonatos con duelos copiaban (Forajido/Wizard/
 *  Arcade/PwSignEO) converge en UNA fábrica con DOS coreografías exactas
 *  («clasica» v2.120 de oeste/magia y «v240» de locura/orbital, con su
 *  halo que respira) y knobs por módulo (arte, respaldo, ownTex, dims).
 *  v1.4.0 (FASE 7 · CIERRE DEL SDK v1.x): createRival() — el STANDEE del
 *  rival (la silueta-cartón con sus estados de cara) que orbital y Valle
 *  Neón duplicaban — con DOS motores exactos («perezoso» del orbital:
 *  cambia la IMAGEN de la misma textura con guard anti-recarga; «precarga»
 *  de Valle: swap de mapas precargados con caída a la cara base) — y
 *  createCartel() — el tablero de etapa (canvas → textura → plano →
 *  redibujable) cuya fontanería repetían ambos. Además el orbital entrega
 *  SU ÚLTIMO motor de audio propio (el decodeAudioData de arsenal de su
 *  bso.wav) a createMusic, y la migración destapa un bug familiar: el
 *  standee de Valle Neón cargaba «rival.webp / <estado>.webp» que NUNCA
 *  existieron (los assets reales son .png) — llevaba pintada la silueta
 *  gris de reserva desde su v1. Ahora carga el arte ZETA-7 real.
 *  v1.5.0 (FASE 8 · SONIDO DEL TREN DEL OESTE): createBucle() — motor de
 *  BUCLE con control POR INSTANCIA, lo que createMusic no puede dar (una
 *  sola ranura, sin desfase, sin volumen vivo): on(desfase, pan) arranca
 *  el bucle en un punto arbitrario del audio (varios caballos «ligeramente
 *  desfasados»), setVol(v) cambia el volumen EN VIVO frame a frame
 *  (desvanecer por distancia, mute del arcade respetado) y off(seco)
 *  para con fundido o BRUSCO (el jinete abatido). El reloj de parada es
 *  el del PROPIO AudioContext (src.stop(cuando) + onended → disconnect):
 *  cero setTimeout. Decode en forma promesa (lección v2.125) y nunca
 *  lanza — las mismas reglas de la casa.
 *  v1.5.1 (FASE 9 · EL TREN QUE NO SE OÍA): (a) «ignoraMute» — opción para
 *  createBucle y createSfx: el gate arcMute/_arcDucked es el silencio de la
 *  MÚSICA del arcade (BSO/vagón), no de los SFX — el dueño con la música
 *  del arcade apagada no oía rodadura, galopes, llegadas ni túneles
 *  (ganancia 0,0001) mientras los sonidos sintéticos de la casa (que
 *  nunca consultaron ese interruptor) sí sonaban. Los motores con
 *  ignoraMute:true obedecen SIEMPRE; por defecto (false) el contrato
 *  anterior queda intacto para el resto de campeonatos. (b) createSfx
 *  «primer play mudo» — play() antes de tener el buffer guardaba silencio
 *  para siempre si la pista sólo sonaba una vez; ahora el play queda
 *  PENDIENTE y se auto-dispara al terminar el decode.
 *  v1.5.2 (FASE 10 · EL TREN EN EL DISPOSITIVO REAL — informe del dueño:
 *  «solo caballos» — la única pista que llegaba al hardware era la que
 *  escribe su ganancia DIRECTO por frame): tres agujeros de producción
 *  que sólo muerden en el dispositivo (Quest) y cierran AQUÍ, una vez
 *  para los 5 campeonatos:
 *    (a) createSfx.play() con el AudioContext aún no «running» DESCARTABA
 *        el disparo — y un one-shot (llegada, túnel) no tiene segunda
 *        oportunidad: ahora queda PENDIENTE y el «statechange» del propio
 *        contexto lo dispara al despertar (instalación idempotente).
 *    (b) createBucle.on() con el contexto dormido olvidaba el arranque:
 *        wanted + (desfase, pan) quedan guardados y el mismo statechange
 *        arranca el bucle al despertar.
 *    (c) suena() devolvía TRUE con una instancia de un contexto MUERTO
 *        (re-bind de VR) — y bloqueaba la auto-reparación de los módulos
 *        (¡«ya suena»!). Ahora una instancia huérfana cuenta como NO
 *        sonando. (d) setVol() aplicaba el gate arcMute/_arcDucked sin
 *        consultar ignoraMute — la escritura viva de los SFX re-intro-
 *        ducía el mute de MÚSICA que v1.5.1 quitaró del arranque.
 *  v1.5.3 (FASE 11 · EL GALOPE FANTASMA — informe del dueño tras v3.6.24:
 *  «los caballos no se amortiguan ni desaparecen… · vias casi impercepti-
 *  ble · tunel y llegada no suenan nunca»): cuatro cerrojos FINOS:
 *    (a) createSfx.play() devuelve BOOLEANO — true SÓLO cuando src.start()
 *        disparó de verdad; los módulos que reintentan (reintentos de los
 *        one-shots del vagón) ya no dan un disparo por perdido.
 *    (b) opción «sinPend» de play(): sin auto-disparo por pend — el que
 *        reintenta cada frame NO quiere un pend que suene por libre y
 *        produzca DOBLES (el pend sigue siendo el camino de los llamantes
 *        de un solo disparo con el contexto dormido; y un arranque real
 *        CONSUME el pend del mismo nombre — cero rebotes).
 *    (c) createBucle.on() MATA la instancia huérfana (stop + disconnect)
 *        en lugar de soltarla viva: el galope fantasma de un contexto
 *        abandonado no puede sonar eternamente.
 *    (d) vigilante anti-decode-colgado: un decodeAudioData que nunca
 *        resuelve dejaba busy=true para siempre (ni reintentos ni pend);
 *        a los 20 s el guard lo libera y la siguiente petición re-intenta.
 *
 *  POR QUÉ EXISTE — LA FAMILIA DE BUGS:
 *  Los 5 campeonatos son módulos autocontenidos que reimplementaban una y
 *  otra vez las mismas piezas del kernel. Cada reimplementación era una
 *  oportunidad nueva para el mismo bug:
 *    · El fix «v2.125: forma promesa» de decodeAudioData (la forma callback
 *      puede NO dispararse jamás en Chromium con la GPU saturada) está
 *      copy-pasted 7 veces en oeste y 2 en magia — y el orbital lo volvió a
 *      escribir distinto en v3.6.0.
 *    · El congelado del aviso de superpoder (g.freezeT, patrón de La Locura
 *      v2.40) NO existía en el orbital hasta SUP1: cada módulo decide por su
 *      cuenta si congela → conducta desigual e informes del dueño.
 *    · El puente al núcleo (window.__PP_CORE) está duplicado en los 5
 *      módulos (48 referencias).
 *  Desde esta fase, el kernel vive AQUÍ y los campeonatos lo importan. Un
 *  bug del kernel se arregla UNA vez y sirven los 5.
 *
 *  REGLAS DEL SDK:
 *    · Cero dependencias (ni siquiera THREE): sólo WebAudio/fetch/window.
 *    · NUNCA rompe el frame: todo método está blindado con try/catch.
 *    · Los campeonatos pasan SU propia URL de módulo (import.meta.url) para
 *      que los assets se resuelvan relativos a SU carpeta assets/.
 *    · Comportamiento canónico = la implementación más reciente con QA
 *      verde (orbital v3.6.0-SUP1 · locura v2.40).
 *
 *  MIGRACIÓN — FASES 3-7 COMPLETAS (SDK v1.x CERRADO en v3.6.5-SDK5):
 *  SFX (createSfx) · congelados (congela) · puente al núcleo (getCore) ·
 *  MÚSICA en bucle (createMusic: oeste v50, magia v30, locura vía
 *  manifest, valle v3, orbital v16 — el «arsenal» era su bso.wav) ·
 *  CARTEL de superpoder (createPowerSign: oeste v51, magia v31, locura
 *  v22, orbital v15) · STANDEE del rival (createRival: orbital v16,
 *  valle v4) · TABLERO de etapa (createCartel: orbital v16, valle v4).
 *  v1.5.4 (FASE 12 · LOS ONE-SHOTS VIAJAN EN EL MOTOR DEL GALOPE — infor-
 *  me del dueño tras v3.6.25 en el dispositivo real: «la entrada en el
 *  túnel no suena… las llegadas tampoco… concatenando el sonido con la
 *  voz que sí suena»): createBucle gana precarga() — pedir + decodificar
 *  SIN sonar (el patrón load* de la casa, idéntico al de createSfx), para
 *  que los módulos calienten el buffer de un one-shot MINUTOS antes del
 *  disparo y el on() encuentre el buf listo. CERO cambios de conducta en
 *  on()/off()/setVol/suena() — los galopes y la rodadura no se enteran.
 *  Ningún campeonato conserva ya un decodeAudioData propio.
 * ===================================================================== */

/* Versión del SDK (QA la verifica por window.__PP_SDK). */
const SDK_VERSION = '1.6.0';

try {
  if (typeof window !== 'undefined') window.__PP_SDK = SDK_VERSION;
} catch (e) { /* sin window: silencio */ }

/* — Puente al núcleo ————————————————————————————————————————————————
 *  Sustituye el patrón `const CORE = (typeof window !== 'undefined' &&
 *  window.__PP_CORE) || null;` duplicado en los 5 campeonatos. */
export function getCore() {
  try {
    return (typeof window !== 'undefined' && window.__PP_CORE) || null;
  } catch (e) { return null; }
}

/* — URL de asset del campeonato —————————————————————————————————————
 *  Igual que el método _A() de la casa: resuelve './assets/<p>' relativo
 *  al MÓDULO DEL CAMPEONATO (no del SDK) — por eso hay que pasarle el
 *  import.meta.url del llamador. */
export function assetURL(moduleURL, p) {
  try { return new URL('./assets/' + p, moduleURL).href; }
  catch (e) { return p; }
}

/* — CONGELADO DE PARTIDA (patrón de la casa, La Locura v2.40) ————————
 *  game.freezeT gatea IA/física/saque/árbitro en el núcleo. congela()
 *  alarga la congelación SIN acortar una ya en curso (Math.max) y
 *  descongela() la limpia al salir de un estado (locura: «nunca salir
 *  del arcade congelado»). Nunca rompe si el juego no lo permite. */
export function congela(game, seg) {
  try { game.freezeT = Math.max(game.freezeT || 0, seg); }
  catch (e) { /* sin congelación: nunca rompe */ }
}

export function descongela(game) {
  try { game.freezeT = 0; }
  catch (e) { /* */ }
}

/* — Regla estricta: el rival SOLO puede lanzar un superpoder en el frame
 *  EXACTO en que golpea la bola en rally (nunca antes ni después). — */
export function esGolpeoRivalAhora(game) {
  try {
    return Boolean(
      game &&
      game._aiJustHitRally === true &&
      game.rules &&
      game.rules.state === 'rally' &&
      game.rules.lastHitter === 'ai'
    );
  } catch (e) { return false; }
}

/* — MOTOR DE SFX (fetch + decodeAudioData + cache + mute) ————————————
 *  La implementación CANÓNICA de la familia (orbital v3.6.0-SUP1, QA
 *  verde en 75 checks):
 *    · fetch + decodeAudioData EN FORMA PROMESA (lección v2.125: la forma
 *      callback puede quedarse SIN llamar a sus callbacks en Chromium con
 *      la GPU saturada — la música del vagón del oeste moría y el busy
 *      quedaba colgado para siempre).
 *    · decode UNA vez por sonido, cache por nombre, guard anti-doble-petición.
 *    · Respeta el silencio del arcade (arcMute / _arcDucked → 0,0001).
 *    · Si el AudioContext no está running, no hace nada (y NO pide).
 *    · Jamás lanza: un SFX fallido no rompe el frame.
 *
 *  Uso desde un campeonato:
 *      import { createSfx } from '../sdk/champ_sdk.js';
 *      ...
 *      this._sdkSfx = createSfx(import.meta.url, () => this.game);
 *      this._sdkSfx.precarga('risa_astro.mp3');   // opcional: calienta cache
 *      this._sdkSfx.play('risa_astro.mp3');
 *      this._sdkSfx.play('risas.mp3', 0.8, { pan: 0.4 });  // paneo derecho
 *
 *  moduleURL: import.meta.url DEL CAMPEONATO (los assets cuelgan de su
 *  carpeta assets/). getGame: función que devuelve el objeto game del
 *  núcleo (se consulta en cada play — el game puede llegar tarde). */
export function createSfx(moduleURL, getGame, opts) {
  const O = opts || {};               // v1.5.1: { ignoraMute }
  const bufs = Object.create(null);   // nombre → AudioBuffer decodificado
  const bufCtx = Object.create(null); // RISA1: nombre → ctx QUE lo decodificó
  const busy = Object.create(null);   // nombre → petición en vuelo
  const busyCtx = Object.create(null); // RISA2: ctx de la petición en vuelo
  const busyAt = Object.create(null); // v1.5.3: desde CUÁNDO (vigilante)
  const pend = Object.create(null);   // v1.5.1: nombre → play pendiente
  let vigia = null;                   // v1.5.2: ctx con listener puesto

  function url(p) { return assetURL(moduleURL, p); }

  /* v1.5.2: un one-shot pedido con el contexto dormido NO se pierde —
   * el propio AudioContext avisa por statechange y aquí se disparan los
   * pendientes (idempotente: se borra el pendiente ANTES de disparar). */
  function vigiaCtx(actx) {
    if (vigia === actx) return;
    vigia = actx;
    try {
      actx.addEventListener('statechange', () => {
        try {
          if (actx.state !== 'running') return;
          for (const n of Object.keys(pend)) {
            const p = pend[n];
            if (bufs[n]) { delete pend[n]; play(n, p.vol, p.opts); }
          }
        } catch (e) { /* */ }
      });
    } catch (e) { /* sin statechange: sin drama */ }
  }

  /* Petición + decodificación UNA vez (la lección v2.125: forma promesa).
   * No exige ctx running (decodificar vale con el contexto suspendido):
   * así la precarga del patrón load* funciona igual que los motores
   * antiguos. Guard anti-doble-petición por nombre. */
  function pedir(name) {
    const g = (typeof getGame === 'function') ? getGame() : getGame;
    const actx = g && g.audio && g.audio.ctx;
    if (!actx) return;                   // sin contexto: nada que decodificar
    if (bufs[name] && bufCtx[name] === actx) return;
    if (bufs[name] && bufCtx[name] !== actx) {
      delete bufs[name]; delete bufCtx[name];
    }
    if (busy[name] && busyCtx[name] && busyCtx[name] !== actx) {
      busy[name] = false; busyAt[name] = 0; delete busyCtx[name];
    }
    /* v1.5.3: vigilante anti-decode-colgado — un decodeAudioData que
     * nunca resuelve dejaba busy=true para siempre (sin reintentos ni
     * pend). A los 20 s el guard libera y la petición vuelve a salir. */
    if (busy[name] && Date.now() - (busyAt[name] || 0) < 20000) return;
    busy[name] = true; busyAt[name] = Date.now(); busyCtx[name] = actx;
    fetch(url(name))
      .then((r) => r.arrayBuffer())
      .then((ab) => actx.decodeAudioData(ab.slice(0)))  // forma promesa (v2.125)
      .then((buf) => {
        if (busyCtx[name] && busyCtx[name] !== actx) return;
        bufs[name] = buf; busy[name] = false; delete busyCtx[name];
        bufCtx[name] = actx;            // RISA1: recuerda QUÉ ctx lo decodificó
        /* v1.5.1: un play() que llegó antes del buffer suena AHORA. */
        const p = pend[name];
        if (p) { delete pend[name]; play(name, p.vol, p.opts); }
      })
      .catch(() => { busy[name] = false; delete busyCtx[name]; delete pend[name]; });
  }

  /* v1.5.3: devuelve TRUE sólo si el disparo fue REAL (src.start());
   * false = aún sin buffer o contexto dormido. opts.sinPend: NO encolar
   * auto-disparo — el llamante que reintentA cada frame gobierna (y el
   * arranque real consume el pend del nombre: cero dobles disparos). */
  function play(name, vol, opts) {
    try {
      const g = (typeof getGame === 'function') ? getGame() : getGame;
      try { if (g && g.audio && typeof g.audio.kick === 'function') g.audio.kick(); } catch (eK) { /* */ }
      const actx = g && g.audio && g.audio.ctx;
      if (!actx) return false;
      if (actx.state !== 'running') {   // v1.5.2: pendiente, NO descartado
        if (!(opts && opts.sinPend)) pend[name] = { vol, opts };
        pedir(name);                    // decodificar vale con ctx dormido
        vigiaCtx(actx);
        return false;
      }
      /* RISA1/RISA2 · si el ctx cambió desde la decodificación o vuelo, se limpia */
      if (bufs[name] && bufCtx[name] !== actx) {
        delete bufs[name]; delete bufCtx[name];
      }
      if (busy[name] && busyCtx[name] && busyCtx[name] !== actx) {
        busy[name] = false; busyAt[name] = 0; delete busyCtx[name];
      }
      pedir(name);
      const buf = bufs[name];
      if (!buf) {                       // v1.5.1: pendiente, no silencio eterno
        if (!(opts && opts.sinPend)) pend[name] = { vol, opts };
        return false;
      }
      const src = actx.createBufferSource();
      src.buffer = buf;
      const gn = actx.createGain();
      const A = g.audio;
      const silencio = !((O && O.ignoraMute) || (opts && opts.ignoraMute)) &&
        A && (A.arcMute || A._arcDucked || A.musMutePartida);
      gn.gain.value = silencio ? 0.0001 : (vol == null ? 0.65 : vol);
      src.connect(gn);
      const pan = (opts && opts.pan) || 0;
      const busDest = (A && typeof A.panNode === 'function') ? A.panNode(pan) : null;
      let nodo = gn;
      if (busDest) {
        gn.connect(busDest);
      } else {
        if (pan && actx.createStereoPanner) {
          const pn = actx.createStereoPanner();
          pn.pan.value = pan;
          gn.connect(pn);
          nodo = pn;
        }
        nodo.connect(actx.destination);
      }
      src.onended = () => {
        try { src.disconnect(); } catch (e) { /* */ }
        try { gn.disconnect(); } catch (e) { /* */ }
        try { if (nodo !== gn) nodo.disconnect(); } catch (e) { /* */ }
      };
      delete pend[name];     // v1.5.3: el disparo real CONSUME el pend
      src.start();
      return true;
    } catch (e) {
      /* RISA1 · fase 347: el disparo falló CON buffer en la mano (buffer
       * decodificado por un ctx muerto en navegadores quisquillosos — la
       * Quest reconstruye el AudioContext en vuelo). Se suelta y se
       * re-decodifica con el ctx vivo para el siguiente intento; sin SFX:
       * nunca rompe el frame. */
      try { delete bufs[name]; delete bufCtx[name]; pedir(name); }
      catch (e2) { /* */ }
      return false;
    }
  }

  /* Pedir + decodificar SIN sonar (patrón load* de la casa). */
  function precarga(name) {
    try { pedir(name); } catch (e) { /* nunca rompe */ }
  }

  function tiene(name) { return !!bufs[name]; }   // para diagnósticos/QA

  return { play, url, tiene, precarga };
}

/* — Export por defecto (comodidad para imports cortos) ——————————————— */
/* — MOTOR DE MÚSICA EN BUCLE (createMusic · v1.2.0 · FASE 5) ——————————
 *  La familia de motores de música que la casa llevaba años copiando y
 *  divergiendo, unificada CON CONDUCTA IDÉNTICA por variante:
 *    · BSO canónica (oeste saloon v2.78+v2.124 · magia): fundido de
 *      entrada 0,8 s con ancla explícita, volumen efectivo del núcleo
 *      EN VIVO (arcMute/_arcDucked/arcVol, rampa 0,15 s con guard de
 *      fundido), gate UNA MELODÍA (arcPlaying) al arrancar, RESURREC-
 *      CIÓN de contexto (v2.124: renace al re-bind de VR) y parada
 *      instantánea.
 *    · Música del vagón del oeste (v2.111): sin fundido (volumen
 *      directo), sync directo sin rampa, sin gate arcPlaying y sin
 *      resurrección; la exclusividad con la BSO (ranura _mus compartida
 *      del original) se reproduce con opts.excluso.
 *    · Valle Neón (v1): volumen FIJO del manifest, fundido de entrada
 *      1,2 s SIN ancla, gate arcPlaying también dentro de on(), SIN
 *      sync de volumen y parada CON fundido 0,4 s (+ stop a 500 ms).
 *  El fix v2.125 (decodeAudioData EN FORMA PROMESA — la callback puede
 *  NO dispararse jamás en Chromium con la GPU saturada) vive AQUÍ de
 *  una vez para TODAS las músicas.
 *
 *  Uso desde un campeonato (el estado vive DENTRO del motor — la
 *  ranura UNA MELODÍA es privada de cada instancia):
 *      // pereza: se crea al primer uso y el módulo conserva sus métodos
 *      get _musSDK() {
 *        if (!this.__musSDK) this.__musSDK = createMusic(() => this.game, {
 *          url: () => this.manifest && this.manifest.musicUrl,
 *          vol: () => this._musicEffVol(),
 *          puede: () => this._stageMode !== 'tren',   // sólo oeste
 *        });
 *        return this.__musSDK;
 *      }
 *      musicOn()        → this._musSDK.on()
 *      musicOff()       → this._musSDK.off()
 *      _syncMusicGain() → this._musSDK.sync()
 *
 *  opts (todo opcional salvo url y vol; los POR DEFECTO = BSO canónica):
 *    url        () => string|undefined — de dónde bajar el bucle
 *    vol        () => number           — volumen objetivo (se consulta VIVO)
 *    puede      () => bool             — gate extra para (re)arrancar en sync
 *    fadeIn     s (0,8)                — 0 = volumen directo sin fundido
 *    ancla      bool (true)            — setValueAtTime(0.0001,t0) antes de rampa
 *    syncMode   'ramp'|'direct'|'none' — cómo sigue el volumen en vivo
 *    gateStart  bool (true)            — gate arcPlaying al arrancar
 *    gateOn     bool (false)           — gate arcPlaying dentro de on()
 *    renace     bool (true)            — resurrección de contexto (v2.124)
 *    stopFade   s (0)                  — fundido al parar (0 = instantáneo)
 *    excluso    () => bool             — true = NO arrancar (otra música suena) */
const _activeMusSyncs = new Set();
try {
  if (typeof window !== 'undefined') {
    window.__PP_SYNC_CHAMP_MUSIC = () => {
      for (const fn of _activeMusSyncs) { try { fn(); } catch (e) { /* */ } }
    };
  }
} catch (e) { /* */ }

export function createMusic(getGame, opts) {
  const o = opts || {};
  /* r91 · TOLERANCIA DE FORMA (la del createBucle): url y vol admiten
   * FUNCIÓN (forma canónica — magia/oeste/locura/orbital) o VALOR DIRECTO
   * (string/number). La r90 del módulo halloween pasó vol como número y
   * url como string: objetivo() hacía o.vol() sobre un número → TypeError
   * tragado por el catch de arrancar() → mus=null SIN error visible — la
   * BSO muda. Con esta forma el motor no puede volver a quedar mudo por
   * la forma del parámetro, sea cual sea el módulo que lo llame. */
  const val = (x, def) => {
    try { if (x == null) return def; return (typeof x === 'function') ? x() : x; }
    catch (e) { return def; }
  };
  let mus = null;        // { gain, src } — la RANURA (una melodía por motor)
  let buf = null;        // AudioBuffer decodificado (una sola vez)
  let busy = false;      // petición en vuelo
  let wanted = false;    // el _musWanted de la casa
  let rampHasta = 0;     // el _musRamp de la casa (guard del fundido)

  function gg() { return (typeof getGame === 'function') ? getGame() : getGame; }
  function ctx() {
    try { const a = gg() && gg().audio; return a && a.ctx; } catch (e) { return null; }
  }
  function isMuted() {
    try {
      const a = gg() && gg().audio;
      return !!(a && (a.arcMute || a._arcDucked || a.musMutePartida));
    } catch (e) { return false; }
  }
  function objetivo() {
    if (isMuted()) return 0.0001;
    return val(o.vol, 0.15) || 0.15;
  }
  function srcURL() { return val(o.url, undefined); }
  function puede() { try { return o.puede ? !!o.puede() : true; } catch (e) { return false; } }
  function excluso() { try { return o.excluso ? !!o.excluso() : false; } catch (e) { return true; } }
  function arcPlaying() {
    try { const a = gg() && gg().audio; return !!(a && a.arcPlaying); } catch (e) { return false; }
  }

  /* Carga UNA vez (lección v2.125: forma promesa). Sin exigir ctx running
   * para DECODIFICAR — igual que los motores antiguos. */
  function cargar(actx) {
    const u = srcURL();
    if (!u || busy || buf) return;
    busy = true;
    fetch(u)
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => {
        // v2.125: FORMA PROMESA — la callback puede quedarse SIN llamar
        try { res(actx.decodeAudioData(ab.slice(0))); } catch (e) { rej(e); }
      }))
      .then((b) => { buf = b; busy = false; if (wanted) arrancar(actx); })
      .catch(() => { busy = false; });
  }

  function arrancar(actx) {
    try {
      if (mus || !buf) return;
      if (o.gateStart !== false && arcPlaying()) return;   // UNA MELODÍA
      if (excluso()) return;                               // ranura ocupada
      const gain = actx.createGain();
      const v = objetivo();
      const fi = (o.fadeIn == null) ? 0.8 : o.fadeIn;
      if (fi > 0) {
        const t0 = actx.currentTime;
        // v2.124: ENTRADA CON FUNDIDO — ancla explícita (BSO) o no (valle)
        if (o.ancla !== false) gain.gain.setValueAtTime(0.0001, t0);
        else gain.gain.value = 0.0001;
        gain.gain.linearRampToValueAtTime(v, t0 + fi);
        if (o.ancla !== false) rampHasta = t0 + fi;
      } else {
        gain.gain.value = v;
      }
      gain.connect(actx.destination);
      const src = actx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      src.start();
      mus = { gain, src };
      _activeMusSyncs.add(sync);
    } catch (e) { mus = null; }
  }

  /* Encender: la secuencia musicOn() de la casa (wanted + cargar/arrancar). */
  function on() {
    try {
      const actx = ctx();
      if (!actx || actx.state !== 'running') return;
      // v2.124: el contexto murió (re-bind de VR): soltar para revivir
      if (o.renace !== false && mus && mus.src.context !== actx) mus = null;
      wanted = true;
      if (o.gateOn && arcPlaying()) return;      // invariante UNA MELODÍA (valle)
      if (!buf && !busy) cargar(actx);
      else if (buf && !mus) arrancar(actx);
    } catch (e) { /* sin música: nunca rompe */ }
  }

  /* Sincronía EN VIVO con el ajuste global (llamada frame a frame). */
  function sync() {
    try {
      const modo = (o.syncMode == null) ? 'ramp' : o.syncMode;
      const a = (gg() && gg().audio) || null;
      // v2.124: RESURRECCIÓN — contexto cambiado → renacer aquí si toca
      if (o.renace !== false && mus && a && a.ctx && mus.src.context !== a.ctx) {
        mus = null;
        if (wanted && buf && a.ctx.state === 'running' && puede()) {
          arrancar(a.ctx);
          return;
        }
      }
      if (modo === 'none' && !isMuted()) {
        // RISA2: incluso con syncMode 'none' (valle_neon), si desmutean o mutean debe obedecer
        if (!mus || !mus.gain) return;
      }
      if (!mus || !mus.gain) return;
      const g = mus.gain.gain;
      const muted = isMuted();
      const eff = objetivo();
      if (muted) {
        // RISA2: el silencio del icono/menú corta de inmediato incluso durante fade-in
        rampHasta = 0;
        if (a && a.ctx && Math.abs((g.value || 0) - 0.0001) > 0.0005) {
          const t = a.ctx.currentTime;
          g.cancelScheduledValues(t);
          g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
          g.linearRampToValueAtTime(0.0001, t + 0.08);
        } else {
          g.value = 0.0001;
        }
        return;
      }
      if (modo === 'none') {
        if (a && a.ctx && Math.abs((g.value || 0) - eff) > 0.001) {
          const t = a.ctx.currentTime;
          g.cancelScheduledValues(t);
          g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
          g.linearRampToValueAtTime(eff, t + 0.12);
        }
        return;
      }
      if (modo === 'ramp') {
        // durante el fundido de entrada no se retoca la ganancia (v2.124)
        if (rampHasta && a && a.ctx && a.ctx.currentTime < rampHasta) return;
        if (a && a.ctx && Math.abs((g.value || 0) - eff) > 0.001) {
          const t = a.ctx.currentTime;
          g.cancelScheduledValues(t);
          g.setValueAtTime(Math.max(0.0001, g.value || 0.0001), t);
          g.linearRampToValueAtTime(eff, t + 0.15);
        }
      } else if (modo === 'direct') {
        if (Math.abs((g.value || 0) - eff) > 0.001) g.value = eff;
      }
    } catch (e) { /* nunca rompe el juego */ }
  }

  /* Apagar: instantáneo (BSO/vagón) o con fundido 0,4 s (valle, stop 500 ms). */
  function off() {
    try {
      wanted = false;
      _activeMusSyncs.delete(sync);
      if (!mus) return;
      const sf = o.stopFade || 0;
      if (sf > 0) {
        // FIS2 · parada PROGRAMADA en el reloj del contexto (antes
        // window.setTimeout: si la pestaña se suspendía, el stop podía
        // dispararse fuera de tiempo o no llegar nunca) + desconexión del
        // gain en onended (nada queda colgado)
        const s = mus.src, gn = mus.gain;
        const c = s.context;
        const t = c.currentTime;
        gn.gain.cancelScheduledValues(t);
        gn.gain.setValueAtTime(Math.max(0.0001, gn.gain.value || 0.0001), t);
        gn.gain.linearRampToValueAtTime(0.0001, t + sf);
        s.stop(t + sf + 0.05);
        s.onended = () => {
          try { gn.disconnect(); } catch (e) { /* */ }
        };
      } else {
        try { mus.src.stop(); } catch (e) { /* */ }
        try { mus.gain.disconnect(); } catch (e) { /* */ }
      }
    } catch (e) { /* */ }
    mus = null;
  }

  function sonando() { return !!mus; }                  // para QA/diagnóstico
  function estado() {
    return { sonando: !!mus, querido: wanted, cargado: !!buf, cargando: busy };
  }

  return { on, off, sync, sonando, estado };
}

/* — MOTOR DE BUCLE CON CONTROL POR INSTANCIA (createBucle · v1.5.0) ————
 *  Lo que createMusic NO puede dar: bucles que conviven (uno por jinete),
 *  que arrancan DESFASADOS (varios caballos no galopan al compás), cuyo
 *  volumen cambia EN VIVO (el jinete se aleja y el galope se desvanece)
 *  y que callan BRUSCAMENTE (el jinete abatido). Un motor por instancia.
 *
 *  Uso desde un campeonato:
 *      import { createBucle } from '../sdk/champ_sdk.js';
 *      const b = createBucle(() => this.game, {
 *        url: () => assetURL(import.meta.url, 'tren/caballos.mp3'),
 *        vol: () => 0.5,                 // volumen base (mute lo aplica el motor)
 *        fadeIn: 0.3, stopFade: 0.45,
 *      });
 *      b.on(1.7, -0.55);   // arranque a 1,7 s del audio · paneo izquierda
 *      b.setVol(0.12);     // volumen vivo (frame a frame: distancia)
 *      b.off(true);        // SECO (muerte) · b.off() con fundido (alejarse)
 *
 *  opts: url () => string — fuente del bucle (assets del módulo)
 *        vol () => number — volumen objetivo (consultado al arrancar)
 *        fadeIn s (0,35)  — fundido de entrada
 *        stopFade s (0,45) — fundido de off() sin «seco»
 *        ignoraMute (v1.5.1) — true: SFX/ambiente, suenan SIEMPRE (el
 *        gate arcMute/_arcDucked es de MÚSICA; se omite en arranque y
 *        en cada setVol). Por defecto false (contrato histórico).
 *  Devuelve { on, off, setVol, suena, estado }.
 *  ====================================================================== */

export function createBucle(getGame, opts) {
  const o = opts || {};
  let buf = null;        // AudioBuffer decodificado (una sola vez)
  let busy = false;      // petición en vuelo
  let busyAt = 0;        // v1.5.3: desde CUÁNDO (vigilante anti-colgado)
  let wanted = false;    // on() pidió antes de tener el buffer
  let inst = null;       // { gain, src, pan } — LA instancia viva
  let pendArranque = null;  // v1.5.2: { desfase, panv } con ctx dormido
  let vigia = null;         // v1.5.2: ctx con listener puesto

  /* v1.5.2: on() con el contexto dormido NO olvida el arranque — el
   * propio AudioContext avisa por statechange y aquí nace el bucle. */
  function vigiaCtx(actx) {
    if (vigia === actx) return;
    vigia = actx;
    try {
      actx.addEventListener('statechange', () => {
        try {
          if (actx.state !== 'running' || !wanted || inst) return;
          if (!buf) return;                    // cargar() disparará si wanted
          const p = pendArranque || { desfase: 0, panv: 0 };
          pendArranque = null;   // v1.5.3: el arranque CONSUME el pend
          arrancar(actx, p.desfase, p.panv);
        } catch (e) { /* */ }
      });
    } catch (e) { /* sin statechange: sin drama */ }
  }

  function gg() { return (typeof getGame === 'function') ? getGame() : getGame; }
  function ctx() {
    try { const a = gg() && gg().audio; return a && a.ctx; } catch (e) { return null; }
  }
  function objetivo() {
    try {
      const A = gg() && gg().audio;
      const v = o.vol ? o.vol() : 0.5;
      /* v1.5.1: ignoraMute — el gate es de MÚSICA, no de SFX/ambiente. */
      if (!o.ignoraMute && A && (A.arcMute || A._arcDucked)) return 0.0001;
      return Math.max(0.0001, Math.min(1, v));
    } catch (e) { return 0.0001; }
  }
  function srcURL() { try { return o.url ? o.url() : undefined; } catch (e) { return undefined; } }

  /* Carga UNA vez (lección v2.125: forma promesa). v1.5.3: vigilante
   * anti-decode-colgado — a los 20 s el guard libera y vuelve a pedir. */
  function cargar(actx) {
    const u = srcURL();
    if (!u || buf) return;
    if (busy && Date.now() - busyAt < 20000) return;
    busy = true; busyAt = Date.now();
    fetch(u)
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => {
        try { res(actx.decodeAudioData(ab.slice(0))); } catch (e) { rej(e); }
      }))
      .then((b) => {
        buf = b; busy = false;
        if (wanted) { pendArranque = null; arrancar(actx, 0, 0); }
      })
      .catch(() => { busy = false; });
  }

  function arrancar(actx, desfase, panv) {
    try {
      if (inst || !buf) return;
      const gain = actx.createGain();
      const fi = (o.fadeIn == null) ? 0.35 : o.fadeIn;
      const t0 = actx.currentTime;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(objetivo(), t0 + fi);
      let nodo = gain;
      let pan = null;
      if (panv && actx.createStereoPanner) {
        try {
          pan = actx.createStereoPanner();
          pan.pan.value = Math.max(-1, Math.min(1, panv));
          gain.connect(pan);
          nodo = pan;
        } catch (e) { pan = null; nodo = gain; }
      }
      nodo.connect(actx.destination);
      const src = actx.createBufferSource();
      src.buffer = buf;
      /* r97 · v1.6 · MODO ONE-SHOT (o.loop === false): src.loop=false — el
       * clip suena UNA VEZ y muere solo (onended libera). Nace para la VOZ
       * DE PERSONALIDAD del rival (createRivalVoz): un clip de voz no puede
       * quedar en bucle huérfano si el módulo muere a mitad de frase — la
       * lección del zombi en el Hall. createBucle normal: loop=true como
       * siempre (galopes, enjambres, rodadura). */
      src.loop = o.loop !== false;
      src.connect(gain);
      src.start(t0, desfase > 0 ? (desfase % buf.duration) : 0); // DESFASE
      inst = { gain, src, pan };
    } catch (e) { inst = null; }
  }

  /* Arrancar el bucle: on(desfaseSegundos, panN1a1) — ambos opcionales. */
  function on(desfase, panv) {
    try {
      try { const a0 = gg() && gg().audio; if (a0 && typeof a0.kick === 'function') a0.kick(); } catch (eK) { /* */ }
      const actx = ctx();
      if (!actx) return;
      if (actx.state !== 'running') {  // v1.5.2: recordar y despertar
        wanted = true;
        pendArranque = { desfase: desfase || 0, panv: panv || 0 };
        if (!buf && !busy) cargar(actx);  // decodificar vale con ctx dormido
        vigiaCtx(actx);
        return;
      }
      // contexto muerto (re-bind de VR): v1.5.3 — MATAR la huérfana
      // (stop + disconnect) en lugar de soltarla viva: el galope fantasma
      // de un contexto abandonado no puede sonar eternamente.
      if (inst && inst.src.context !== actx) {
        try { inst.src.stop(); } catch (e) { /* */ }
        try { inst.gain.disconnect(); } catch (e) { /* */ }
        try { if (inst.pan) inst.pan.disconnect(); } catch (e) { /* */ }
        inst = null;
      }
      wanted = true;
      if (!buf && !busy) cargar(actx);
      else if (buf && !inst) {
        arrancar(actx, desfase || 0, panv || 0);
        pendArranque = null;   // v1.5.3: el arranque CONSUME el pend
      }
    } catch (e) { /* nunca rompe */ }
  }

  /* Volumen EN VIVO (desvanecer por distancia · mute del arcade).
   * v1.5.2: respeta ignoraMute — antes la escritura viva de un SFX con
   * ignoraMute re-aplicaba el mute de MÚSICA que el arranque ya no ve
   * (rodadura y galopes mudos con la música del arcade apagada). */
  function setVol(v) {
    try {
      if (!inst) return;
      const A = gg() && gg().audio;
      const eff = (!o.ignoraMute && A && (A.arcMute || A._arcDucked))
        ? 0.0001 : Math.max(0.0001, Math.min(1, v));
      inst.gain.gain.value = eff;
    } catch (e) { /* */ }
  }

  /* Parar: off(true) SECO (jinete abatido) · off() con fundido (se aleja).
   * El reloj es el del AudioContext: sin setTimeout, desconecta onended. */
  function off(seco) {
    let moribundo = null;
    try {
      wanted = false;
      if (!inst) return;
      const s = inst.src, gn = inst.gain, c = s.context;
      const sf = seco ? 0 : (o.stopFade == null ? 0.45 : o.stopFade);
      if (sf > 0) {
        gn.gain.cancelScheduledValues(c.currentTime);
        gn.gain.setValueAtTime(Math.max(0.0001, gn.gain.value || 0.0001), c.currentTime);
        gn.gain.linearRampToValueAtTime(0.0001, c.currentTime + sf);
        s.stop(c.currentTime + sf + 0.05);
        moribundo = { gn, pan: inst.pan };
        s.onended = () => {
          try { gn.disconnect(); } catch (e) { /* */ }
          try { if (moribundo.pan) moribundo.pan.disconnect(); } catch (e) { /* */ }
        };
      } else {
        try { s.stop(); } catch (e) { /* */ }
        try { gn.disconnect(); } catch (e) { /* */ }
        try { if (inst.pan) inst.pan.disconnect(); } catch (e) { /* */ }
      }
    } catch (e) { /* */ }
    inst = null;
  }

  /* v1.5.2: una instancia de un contexto MUERTO (re-bind de VR) NO suena —
   * decir que sí bloqueaba la auto-reparación de los módulos (suena()
   * true → «no hace falta on()»). Sin contexto aún, vale la instancia. */
  function suena() {
    try {
      if (!inst) return false;
      const a = ctx();
      return !a || inst.src.context === a;
    } catch (e) { return !!inst; }
  }
  function estado() {
    return { sonando: suena(), querido: wanted, cargado: !!buf, cargando: busy };
  }

  /* v1.5.4: pedir + decodificar SIN sonar (patrón load* de la casa, igual
   * que createSfx.precarga) — el módulo calienta el buffer de un one-shot
   * minutos antes del disparo y el on() encuentra el buf listo. El decode
   * vale con el contexto suspendido (lección v2.125). */
  function precarga() {
    try { const a = ctx(); if (a && !buf && !busy) cargar(a); } catch (e) { /* */ }
  }

  return { on, off, setVol, suena, estado, precarga };
}

/* — VOZ DE PERSONALIDAD DEL RIVAL (createRivalVoz · v1.6 · r97) ————————
 *  Petición del dueño: «voz de personalidad por rival (el motor rivalSfx
 *  ya acepta archivos del manifest)». Cada campeonato declara en SU
 *  manifest:
 *
 *    "rival": { ..., "voz": {
 *      "celebra": "risa_astro.mp3",   // el rival GANA el punto
 *      "enfada":  "enfado_astro.mp3", // el rival PIERDE el punto
 *      "poder":   null,               // lanza superpoder (opcional)
 *      "gana":    null,               // victoria final (opcional)
 *      "pierde":  null                // derrota final (opcional)
 *    } }
 *
 *  El motor usa createBucle con loop:false (one-shot honesto: sin reloj,
 *  sin bucles huérfanos) y respeta el PERSONALITY FALLBACK: si el
 *  manifest no trae clip para un evento, la voz sale del SINTETIZADOR del
 *  núcleo (playOsc) con un patrón según la personalidad del manifest
 *  (agresividad): gruñido grave (agresivo ≥4), suspiro suave (defensivo
 *  ≤2), bip neutro (resto). Cero assets nuevos obligatorios, cero bucles.
 *
 *  Uso: const VOZ = createRivalVoz(import.meta.url, () => this.game, () => MAN);
 *       VOZ.precarga(); VOZ.play('celebra');
 *  ==================================================================== */
export function createRivalVoz(moduleURL, getGame, getMan) {
  const base = (typeof moduleURL === 'string') ? moduleURL : '';
  const dir = base ? base.slice(0, base.lastIndexOf('/') + 1) : '';
  function gg() { return (typeof getGame === 'function') ? getGame() : getGame; }
  function man() {
    try { const m = (typeof getMan === 'function') ? getMan() : getMan; return m || null; }
    catch (e) { return null; }
  }
  const KITS = new Map();   // evento → createBucle one-shot
  let mapa = null;
  function asegurar() {
    if (mapa) return mapa;
    mapa = null;
    try {
      const m = man();
      mapa = (m && m.rival && m.rival.voz) || null;
    } catch (e) { mapa = null; }
    return mapa;
  }
  function kit(ev) {
    const mapa2 = asegurar();
    if (!mapa2) return null;
    const file = mapa2[ev];
    if (!file) return null;
    if (!KITS.has(ev)) {
      try {
        KITS.set(ev, createBucle(gg, {
          url: () => dir + 'assets/' + String(file).replace(/^assets\//, ''),
          vol: () => 0.55, fadeIn: 0.05, stopFade: 0.25,
          loop: false, ignoraMute: true,   // voz del rival: suena SIEMPRE
        }));
      } catch (e) { return null; }
    }
    return KITS.get(ev);
  }
  /* PERSONALITY FALLBACK: voz sintética según personalidad.caracter y
   * agresividad del manifest. Barato (playOsc del núcleo) y SIEMPRE suena
   * aunque el campeonato no tenga arte sonoro del rival. */
  function procedural(ev) {
    try {
      const g = gg(); const A = g && g.audio;
      if (!A || !A.playOsc) return;
      let pers = null;
      try { const m = man(); pers = m && m.rival && m.rival.personalidad; } catch (e) { /* */ }
      const ag = (pers && pers.agresividad) || 3;
      if (ev === 'celebra' || ev === 'gana') {
        if (ag >= 4) { A.playOsc(120, 88, 0.22, 'sawtooth', 0.14, 0); A.playOsc(184, 140, 0.16, 'square', 0.08, 0.09); }
        else if (ag <= 2) { A.playOsc(330, 392, 0.18, 'sine', 0.10, 0); }
        else { A.playOsc(262, 330, 0.15, 'triangle', 0.11, 0); }
      } else if (ev === 'enfada' || ev === 'pierde') {
        if (ag >= 4) { A.playOsc(98, 62, 0.30, 'sawtooth', 0.15, 0); }
        else { A.playOsc(294, 220, 0.26, 'sine', 0.10, 0); }
      } else if (ev === 'poder') {
        A.playOsc(150, 320, 0.20, 'sawtooth', 0.12, 0);
      } else {
        A.playOsc(220, 220, 0.12, 'triangle', 0.08, 0);
      }
    } catch (e) { /* la voz jamás rompe */ }
  }
  function play(ev) {
    const k = kit(ev);
    if (k) { try { k.on(); return true; } catch (e) { /* cae al procedural */ } }
    procedural(ev);
    return false;
  }
  function precarga() {
    const mapa2 = asegurar(); if (!mapa2) return;
    for (const ev of Object.keys(mapa2)) { const k = kit(ev); if (k) { try { k.precarga(); } catch (e) { /* */ } } }
  }
  function off() { for (const k of KITS.values()) { try { k.off(true); } catch (e) { /* */ } } }
  return { play, precarga, off, tiene: (ev) => !!kit(ev) };
}

/* — CARTEL DE SUPERPODER (createPowerSign · v1.3.0 · FASE 6) ——————————
 *  El tablón «¡Super Power!!» que los 4 campeonatos con duelos copiaban
 *  (ForajidoPowerSign oeste · WizardPowerSign magia · ArcadePowerSign
 *  locura · PwSignEO orbital) converge en UNA fábrica con DOS coreografías
 *  EXACTAS y knobs por módulo. Conducta idéntica por variante:
 *    · «clasica» (v2.120 — oeste y magia, verbatim): entrada por la
 *      izquierda (1,4 m, rot 0,22, easeOutCubic) → parada con vaivén
 *      (sin 5.2/3.4/4.1) → salida por la derecha (1,5·e², rot −0,24,
 *      fundido 1−e). Sin escala, sin halo.
 *    · «v240» (locura + orbital, verbatim): entrada con escala 0,92→1 y
 *      opacidad t/0,12 → vaivén (sin 6.4/5.1/8.2) → salida easeInCubic
 *      con recorte de opacidad en k>0,72 + HALO DE CONTORNO que respira
 *      (0,78±0,22 @9 Hz, salto 0,4 en la entrada, apagón final 0,12 s).
 *  El anclado a la RED (netTopY+0,14 · tableCenterZ+0,30 · mira al
 *  jugador girando en XZ — v2.88) y el icono circular del poder
 *  anunciado (v2.120, cache perezosa) son COMUNES a las 4.
 *
 *  Uso desde un campeonato (la clase del módulo queda en un delegador):
 *      this._impl = createPowerSign(THREE, () => this.game, {
 *        coreo: 'clasica' | 'v240',
 *        arte: 'plano' | 'canvas1024' | 'fit1833',
 *        url: () => urlDelArte,
 *        fallbackURL: () => dataURL,        // sólo magia (canvas1024)
 *        pintar: (aplicar) => void,         // sólo oeste (respaldo pintado)
 *        dims: () => ({ netTopY, tableCenterZ }),
 *        onTex: (tex) => void,              // sólo orbital (ownTex)
 *      });
 *
 *  opts (los por defecto = clasica sin halo):
 *    coreo       'clasica'|'v240'  — coreografía del tablón
 *    arte        'plano'|'canvas1024'|'fit1833' — cómo se aplica el arte
 *    url         () => string      — arte del cartel (superpoder.webp/png)
 *    fallbackURL () => string      — arte de respaldo como imagen (magia)
 *    pintar      (aplicar) => void — respaldo pintado por el módulo (oeste)
 *    dims        () => D|null      — dimensiones del núcleo (netTopY/tableCenterZ)
 *    onTex       (tex) => void     — registro de texturas propias (orbital)
 *  THREE se pasa como PRIMER parámetro a propósito: el SDK sigue sin
 *  dependencias (el campeonato ya lo importa). */
export function createPowerSign(THREE, getGame, opts) {
  const o = opts || {};
  const V240 = o.coreo === 'v240';
  const HALO = !!o.halo;
  const ARTE = o.arte || 'plano';
  const T_IN = 0.40, T_HOLD = 1.45, T_OUT = 1.90;
  let group = null, pivot = null, mat = null, plane = null;
  let haloMat = null, halo = null, iconPlane = null;
  let inited = false;
  let t = -1;                                  // -1 = oculto
  const iconCache = new Map();

  function gg() { return (typeof getGame === 'function') ? getGame() : getGame; }
  function dims() { try { return o.dims ? o.dims() : null; } catch (e) { return null; } }

  /* v2.40: HALO DE CONTORNO — la silueta REAL del arte (su canal alfa)
   * estampada con sombra difusa dorada + halo ámbar exterior, en aditivo. */
  function construirHalo() {
    haloMat = new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.AdditiveBlending, opacity: 0,
    });
    haloMat.renderOrder = 48;
    halo = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.502), haloMat);
    halo.renderOrder = 48;
    halo.scale.setScalar(1.2);
    pivot.add(halo);
  }
  function haloDesde(src, w, h) {
    try {
      const mk = (blur, color) => {
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const c = cv.getContext('2d');
        c.shadowColor = color;
        c.shadowBlur = blur;
        c.shadowOffsetX = 0;
        c.shadowOffsetY = 0;
        for (let i = 0; i < 3; i++) c.drawImage(src, 0, 0, w, h);
        return cv;
      };
      const wide = mk(Math.max(14, Math.round(h * 0.16)), 'rgba(255,150,40,0.85)');
      const core = mk(Math.max(8, Math.round(h * 0.07)), 'rgba(255,214,110,0.95)');
      const c2 = core.getContext('2d');
      c2.globalCompositeOperation = 'lighter';
      c2.drawImage(wide, 0, 0);
      const tex = new THREE.CanvasTexture(core);
      tex.colorSpace = THREE.SRGBColorSpace;
      haloMat.map = tex;
      haloMat.needsUpdate = true;
      if (o.onTex) { try { o.onTex(tex); } catch (e) { /* */ } }
    } catch (e) { console.warn('[powerSign.halo]', e); }
  }

  /* Respaldo BUILTIN «SUPER POWER!!» (el pintor de locura, adoptado por el
   * orbital — idéntico, con guard de roundRect por cortesía del orbital). */
  function pintorSuperPower() {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(10,16,38,0.85)';
    g.beginPath();
    if (g.roundRect) g.roundRect(24, 24, 976, 464, 56); else g.rect(24, 24, 976, 464);
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = '#e8b45a';
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ffd257';
    g.shadowBlur = 34;
    g.fillStyle = '#ffd257';
    g.font = '900 190px system-ui, sans-serif';
    g.fillText('SUPER', 512, 190);
    g.fillStyle = '#bfe3ff';
    g.font = '900 170px system-ui, sans-serif';
    g.fillText('POWER!!', 512, 380);
    return cv;
  }

  function build() {
    if (inited) return;
    inited = true;
    group = new THREE.Group();     // ancla a la RED (posición/rotación)
    pivot = new THREE.Group();     // coreografía local del cartel
    group.add(pivot);
    mat = new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, depthTest: false, opacity: 0,
    });
    mat.renderOrder = 49;
    plane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.502), mat);
    plane.renderOrder = 49;
    pivot.add(plane);
    if (HALO) construirHalo();
    group.visible = false;
    // v2.88: bajo el RIG (con la mesa) — anclado a la RED, no a la cabeza
    const g = gg();
    if (g && g.rig) g.rig.add(group);
    cargarArte();
  }

  function cargarArte() {
    try {
      const url = o.url ? o.url() : '';
      if (ARTE === 'canvas1024') {
        /* magia: el arte se re-renderiza a un canvas de 1024 de ancho y el
         * plano se reescala al aspecto real (0,92·H/W sobre 0,502). */
        const apply = (img) => {
          if (!mat) return;
          const ar = img.width / Math.max(1, img.height);
          const W = 1024, H = Math.max(64, Math.round(1024 / Math.max(0.5, ar)));
          const cv = document.createElement('canvas');
          cv.width = W; cv.height = H;
          const c = cv.getContext('2d');
          if (c) {
            c.clearRect(0, 0, W, H);
            c.drawImage(img, 0, 0, W, H);
          }
          const tex = new THREE.CanvasTexture(cv);
          tex.colorSpace = THREE.SRGBColorSpace;
          mat.map = tex;
          mat.needsUpdate = true;
          plane.scale.set(1, (0.92 * H / W) / 0.502, 1);
        };
        const img = new Image();
        img.onload = () => apply(img);
        img.onerror = () => {
          const fb = new Image();
          fb.onload = () => apply(fb);
          fb.src = o.fallbackURL ? o.fallbackURL() : '';
        };
        img.src = url || (o.fallbackURL ? o.fallbackURL() : '');
      } else {
        /* plano (oeste: textura directa sin reescala) y fit1833 (locura +
         * orbital: alto acorde al aspecto real 1408×768 → 1,833 + halo). */
        const img = new Image();
        img.onload = () => {
          const tex = new THREE.Texture();
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.image = img;
          tex.needsUpdate = true;
          if (ARTE === 'fit1833') {
            const ar = img.width / Math.max(1, img.height);
            const fit = Math.min(1, 1.833 / Math.max(0.5, ar));
            plane.scale.set(1, fit, 1);
            if (HALO) halo.scale.set(1.2, 1.2 * fit, 1);
            haloDesde(img, 512, Math.max(64, Math.round(512 / Math.max(0.5, ar))));
          }
          mat.map = tex;
          mat.needsUpdate = true;
          if (o.onTex) { try { o.onTex(tex); } catch (e) { /* */ } }
        };
        img.onerror = () => {
          if (ARTE === 'fit1833') {
            const cv = pintorSuperPower();
            const tex = new THREE.CanvasTexture(cv);
            tex.colorSpace = THREE.SRGBColorSpace;
            mat.map = tex;
            mat.needsUpdate = true;
            haloDesde(cv, 512, 256);
            if (o.onTex) { try { o.onTex(tex); } catch (e) { /* */ } }
          } else if (o.pintar) {
            o.pintar((tex2) => {
              mat.map = tex2;
              mat.needsUpdate = true;
            });
          }
        };
        img.src = url;
      }
    } catch (e) {
      if (ARTE !== 'canvas1024' && o.pintar) {
        try { o.pintar((tex2) => { mat.map = tex2; mat.needsUpdate = true; }); } catch (e2) { /* */ }
      }
    }
  }

  /* v2.88: ANCLADO A LA RED — centro del cartel a la altura de la red
   * (netTopY + 0,14), 30 cm del lado del jugador; gira en XZ para mirar
   * al jugador. IGUAL en los cuatro (petición del artista). */
  function anclado() {
    const g = gg();
    const D = dims();
    if (!D || !group) return;
    group.position.set(0, D.netTopY + 0.14, D.tableCenterZ + 0.30);
    try {
      const c = g && g.camera;
      if (c) {
        const dx = c.position.x - group.position.x;
        const dz = c.position.z - group.position.z;
        if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4) {
          group.rotation.y = Math.atan2(dx, dz);
        }
      }
    } catch (e) { /* se queda mirando al lado del jugador (+Z) */ }
  }

  /* v2.120 · show(iconUrl): muestra el cartel + el ICONO del poder. */
  function show(iconUrl) {
    if (!inited) build();
    t = 0;
    group.visible = true;
    iconShow(iconUrl);
    if (V240) {
      // v2.40: parte del lado IZQUIERDO, sin arte visible aún
      if (pivot) {
        pivot.position.set(-1.15, 0, 0);
        pivot.rotation.z = 0;
        pivot.scale.setScalar(0.92);
      }
      mat.opacity = 0;
      haloMat.opacity = 0;
    } else {
      anclado();
    }
  }

  /* Icono circular bajo el cartel (textura perezosa en caché, v2.120). */
  function iconShow(iconUrl) {
    if (!iconUrl) {
      if (iconPlane) iconPlane.visible = false;
      return;
    }
    if (!iconPlane) {
      iconPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.30, 0.30),
        new THREE.MeshBasicMaterial({
          transparent: true, depthWrite: false, depthTest: false,
          opacity: 0,
        }));
      // v2.120: el renderOrder va en el OBJETO (el del material se ignora
      // en el orden transparente) — si no, el tablón lo tapaba
      iconPlane.renderOrder = 51;
      iconPlane.position.set(0.30, -0.16, 0.012);
      pivot.add(iconPlane);
    }
    const imat = iconPlane.material;
    let tex = iconCache.get(iconUrl);
    if (!tex) {
      tex = new THREE.TextureLoader().load(iconUrl, () => {
        if (imat) imat.needsUpdate = true;
      }, undefined, () => { /* sin icono: oculto */ });
      tex.colorSpace = THREE.SRGBColorSpace;
      iconCache.set(iconUrl, tex);
    }
    imat.map = tex;
    imat.opacity = 1;
    imat.needsUpdate = true;
    iconPlane.visible = true;
  }

  function hide() {
    if (V240) {
      t = -1;
      if (group) group.visible = false;
      if (iconPlane) iconPlane.visible = false;
    } else {
      if (group) group.visible = false;
      if (iconPlane) iconPlane.visible = false;
      t = -1;
      if (mat) mat.opacity = 0;
    }
  }

  function update(dt) {
    if (V240) {
      if (t < 0 || !group || !group.visible) return;
      t += dt;
      // v2.120: el icono acompaña SIEMPRE al fundido del cartel
      if (iconPlane && iconPlane.visible) {
        iconPlane.material.opacity = mat.opacity;
      }
      anclado();
      // v2.40 · COREOGRAFÍA: entrada rápida desde la IZQUIERDA → parada con
      // leve vaivén y halo que respira → salida rápida por la DERECHA.
      const X = 1.15;                  // media anchura del recorrido lateral (m)
      if (t < T_IN) {
        const k = t / T_IN;
        const e = 1 - Math.pow(1 - k, 3);          // easeOutCubic
        pivot.position.x = -X * (1 - e);
        pivot.rotation.z = (1 - e) * 0.1;
        pivot.scale.setScalar(0.92 + 0.08 * e);
        mat.opacity = Math.min(1, t / 0.12);
      } else if (t < T_HOLD) {
        pivot.position.x = Math.sin(t * 6.4) * 0.012;
        pivot.rotation.z = Math.sin(t * 5.1) * 0.035;
        pivot.scale.setScalar(1 + Math.sin(t * 8.2) * 0.022);
        mat.opacity = 1;
      } else if (t < T_OUT) {
        const k = (t - T_HOLD) / (T_OUT - T_HOLD);
        const e = k * k * k;                       // easeInCubic
        pivot.position.x = X * e;
        pivot.rotation.z = -0.06 * e;
        pivot.scale.setScalar(1);
        mat.opacity = k > 0.72 ? Math.max(0, 1 - (k - 0.72) / 0.28) : 1;
      } else {
        hide();
        return;
      }
      // halo de contorno: entra con el cartel y respira mientras está parado
      const breathe = 0.78 + Math.sin(t * 9.0) * 0.22;
      haloMat.opacity = mat.opacity * (t < T_IN ? 0.4 : breathe) * 0.9;
      if (t >= T_OUT - 0.12) {
        haloMat.opacity *= Math.max(0, (T_OUT - t) / 0.12);
      }
    } else {
      if (t < 0 || !group.visible) return;
      t += dt;
      anclado();
      const P = pivot;
      // v2.120: el icono acompaña SIEMPRE al fundido del tablón
      if (iconPlane && iconPlane.visible) {
        iconPlane.material.opacity = mat.opacity;
      }
      if (t <= T_IN) {
        const k = 1 - Math.pow(1 - t / T_IN, 3);
        P.position.set(-1.4 * (1 - k), 0, 0);
        P.rotation.z = 0.22 * (1 - k);
        mat.opacity = k;
      } else if (t <= T_HOLD) {
        const k = (t - T_IN) / (T_HOLD - T_IN);
        P.position.set(Math.sin(k * 5.2) * 0.055, Math.sin(k * 3.4) * 0.03, 0);
        P.rotation.z = Math.sin(k * 4.1) * 0.03;
        mat.opacity = 1;
      } else if (t <= T_OUT) {
        const k = (t - T_HOLD) / (T_OUT - T_HOLD);
        const e = k * k;
        P.position.set(1.5 * e, 0, 0);
        P.rotation.z = -0.24 * e;
        mat.opacity = 1 - e;
      } else {
        group.visible = false;
        t = -1;
        mat.opacity = 0;
      }
    }
  }

  /* Dispose completo (regla Quest: nada queda colgado al salir — el
   * orbital lo llevaba; ahora lo tienen los cuatro). */
  function dispose() {
    try { if (group && group.parent) group.parent.remove(group); } catch (e) { /* */ }
    for (const tt of iconCache.values()) { try { tt.dispose(); } catch (e) { /* */ } }
    iconCache.clear();
    group = null; pivot = null; plane = null; halo = null;
    iconPlane = null;
    inited = false; t = -1;
  }

  return {
    build, show, hide, update, dispose, T_IN, T_HOLD, T_OUT,
    // acceso de solo lectura al grupo (QA/depuración: ctrl.pwSign.group.visible)
    get group() { return group; },
  };
}

/* — STANDEE DEL RIVAL (createRival · v1.4.0 · FASE 7) ———————————————————
 *  La silueta-cartón del rival con sus CARAS (estados) que el orbital y
 *  Valle Neón escribieron por separado, unificada con DOS motores exactos
 *  (conducta idéntica por variante):
 *    · «perezoso» (orbital v3.2.1): UNA sola textura viva; rivalEstado()
 *      cambia su .image con un Image() nuevo por estado y GUARD
 *      anti-recarga (si el estado no cambia NO recarga — reasignar el
 *      mismo webp 60 veces/s no es gratis en Quest). Estado inexistente:
 *      la cara actual se queda (el onload jamás llega).
 *    · «precarga» (valle v1): TODAS las caras se precargan al construir
 *      (base primero, luego los estados); cada llegada ajusta el mapa y
 *      la ESCALA por aspecto real (asp/0,5). rivalEstado() hace swap de
 *      mapa con caída a la cara base. Estado inexistente: cara base.
 *
 *  Uso desde un campeonato:
 *      this._rivalSDK = createRival(THREE, () => this.game, { ... });
 *      this.group.add(this._rivalSDK.node);   // node = grupo o malla
 *      this._rivalSDK.rivalEstado('duelo');
 *
 *  opts (ninguno obligatorio salvo resuelve para tener arte):
 *    modo        'perezoso'|'precarga' (defecto 'perezoso')
 *    base        'rival.webp'          — cara base (cartón de la sala)
 *    estados     ['idle',…]            — caras precargables (precarga)
 *    resuelve    (f) => url            — resuelve el fichero de cara
 *    alto        2.15                  — altura del plano (m)
 *    anchoFijo   alto*0.5              — ancho si aspecto:false
 *    aspecto     bool (false)          — precarga: escala.x = asp/0,5
 *    material    'basic'|'standard'    — Basic (orbital) / Standard (valle)
 *    matParams   {}                    — color/roughness extra del material
 *    alphaTest   0.25                  — recorte de alfa
 *    depthWrite  false
 *    renderOrder 0                     — sólo orbital lo fijaba (6)
 *    castShadow  false                 — sólo valle lo fijaba (true)
 *    grupo       bool (false)          — true = envoltorio Group con
 *                                      pos/rotY propio (valle); false =
 *                                      la malla se posiciona directa
 *                                      (orbital — el poder de meteoritos
 *                                      teletransporta rivalMesh a pelo)
 *    pos         [x,y,z]               — posición del node (grupo) o malla
 *    meshY       alto/2                — Y local de la malla dentro del grupo
 *    rotY        0                     — giro del grupo (valle: mira a mesa)
 *    onTex       (tex) => void         — registro en _ownTex del módulo
 *    onEstado    (st) => void          — eco del estado (QA lee el eco del
 *                                      orbital this._rivalEstado) */
export function createRival(THREE, getGame, opts) {
  const o = opts || {};
  const PRE = o.modo === 'precarga';
  const ALTO = o.alto || 2.15;
  const ANCHO = o.anchoFijo || ALTO * 0.5;
  const EXT = o.ext || 'webp';   // extensión de las caras por estado
  let tex = null;                // LA textura viva (sólo perezoso)
  const stTex = {};              // caras precargadas (sólo precarga; la base
                                 // NUNCA se guarda aquí — igual que valle)
  let mesh = null, group = null, mat = null;
  let estado_ = '';

  function resuelve(f) { try { return o.resuelve ? o.resuelve(f) : f; } catch (e) { return f; } }
  function eco(st) { if (o.onEstado) { try { o.onEstado(st); } catch (e) { /* */ } } }
  function registrar(t) { if (o.onTex) { try { o.onTex(t); } catch (e) { /* */ } } }

  /* r89 · SUBIDA A GPU INVISIBLE: renderer.initTexture(t) sube la cara a
   * GPU SIN colgarla en el material — el standee deja de parpadear por
   * todas sus caras y el cambio de emoción en pleno duelo no tira del
   * frame.  r33: al CLOSURE — la usa también el perezoso. */
  function subeGpu(t) {
    try {
      const gg = (typeof getGame === 'function') ? getGame() : getGame;
      if (gg && gg.renderer && gg.renderer.initTexture) gg.renderer.initTexture(t);
    } catch (e) { /* sin renderer (headless): la subida normal bastará */ }
  }

  function construir() {
    mat = (o.material === 'standard')
      ? new THREE.MeshStandardMaterial(Object.assign({
          color: 0xbfc9d6, transparent: true,
          alphaTest: (o.alphaTest == null) ? 0.05 : o.alphaTest, roughness: 0.9,
        }, o.matParams || {}))
      : new THREE.MeshBasicMaterial(Object.assign({
          transparent: true,
          alphaTest: (o.alphaTest == null) ? 0.25 : o.alphaTest,
          depthWrite: (o.depthWrite == null) ? false : !!o.depthWrite,
        }, o.matParams || {}));
    mesh = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, ALTO), mat);
    mesh.castShadow = !!o.castShadow;
    if (o.renderOrder) mesh.renderOrder = o.renderOrder;
    if (o.grupo) {
      group = new THREE.Group();
      mesh.position.y = (o.meshY == null) ? ALTO / 2 : o.meshY;
      group.add(mesh);
      const p = o.pos || [0, 0, 0];
      group.position.set(p[0], p[1], p[2]);
      group.rotation.y = o.rotY || 0;
    } else {
      const p = o.pos || [0, 0, 0];
      mesh.position.set(p[0], p[1], p[2]);
    }
  }

  /* Corazón común de las caras: pintar una textura en el material. */
  function ponMapa(t) {
    if (t && mat) { mat.map = t; mat.needsUpdate = true; }
  }

  /* Escala por aspecto real de la cara llegada (sólo valle la pedía). */
  function escalaAspecto(t) {
    if (!o.aspecto) return;
    try {
      const asp = (t.image && t.image.width) ? t.image.width / t.image.height : 0.5;
      mesh.scale.set(asp / 0.5, 1, 1);
    } catch (e) { /* escala por defecto */ }
  }

  /* «perezoso»: la cara llega por Image() sobre LA MISMA textura.
   *  r33 (v3.6.129) · FIX del INFORME DEL DUEÑO («en el campeonato de la
   *  Estación Orbital no aparece el rival Astro en las partidas»): la cara
   *  llegaba a la textura viva (tex.image = img) pero el MATERIAL seguía
   *  SIN map — el branch «precarga» pinta con ponMapa(t) y el «perezoso»
   *  NUNCA lo hacía: el standee de la Orbital llevaba desde la FASE 7
   *  (r72) siendo un plano blanco invisible (diagnóstico en vivo:
   *  mat.map === null con visible/enEscena/posición correctos). AHORA:
   *  (a) la textura viva SE CUELGA del material en el build perezoso y
   *  (b) cada cara de estado que llega sube a GPU por el camino invisible
   *  (initTexture — mismo trato que las caras del precarga). */
  function estadoPerezoso(st) {
    try {
      const img = new Image();
      // FIS2 · guard de carrera: si el estado cambió mientras volaba la
      // imagen (el rival pasó de «saca» a «gana» en <1 s), la cara vieja
      // no sobreescribe a la nueva
      img.onload = () => {
        if (estado_ !== st) return;
        if (tex) {
          tex.image = img;
          tex.needsUpdate = true;
          subeGpu(tex);   // r33: la cara nueva, a GPU sin tirar del frame
        }
      };
      img.src = resuelve(st + '.' + EXT);
    } catch (e) { estado_ = ''; eco(''); }
  }

  /* «precarga»: swap entre caras ya en memoria (caída a la base — que en
   * la casa era SIEMPRE null: estado desconocido = no-op, igual queda).
   * r89: el no-op es REAL — sin cara disponible NO se despinta el material
   * (ponMapa(null) dejaba el standee como un rectángulo blanco). */
  function estadoPrecarga(st) {
    const t = stTex[st] || stTex.base || null;
    if (t) ponMapa(t);
  }

  function build() {
    if (mesh) return;
    construir();
    /* r89 · la subida a GPU vive en el closure (subeGpu, arriba).
     *  r33: comentario movido — el perezoso también la usa. */
    if (PRE) {
      // base primero (orden del original: rival.webp → estados); su llegada
      // pinta el mapa SÓLO si aún no hay estado vigente (r89) y NO entra en
      // stTex (convención de la casa: estado desconocido = no-op)
      new THREE.TextureLoader().load(resuelve(o.base || ('rival.' + EXT)), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        registrar(t);
        /* r89: la base pinta SIEMPRE que no haya cara viva (evita el flash
         * blanco del standee mientras llega la cara del estado vigente). */
        if (!estado_ || !mat.map) { ponMapa(t); escalaAspecto(t); }
        subeGpu(t);
      }, undefined, () => { /* sin arte: silueta */ });
      (o.estados || []).forEach((st) => {
        new THREE.TextureLoader().load(resuelve(st + '.' + EXT), (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          registrar(t);
          stTex[st] = t;
          /* r89 · INFORME DEL DUEÑO («en un determinado momento se super-
           * ponen dos estados coplanares»): la cara que llega YA NO se
           * pinta de inmediato — la llegada en vivo hacía al standee
           * recorrer TODAS sus caras en cuanto arrancaba la sala (y de
           * quieto mostraba la ÚLTIMA llegada, p.ej. victory, sin que el
           * estado lógico la pidiera). Sólo se pinta si ES el estado
           * vigente; el resto queda en caché y sube a GPU por su cuenta. */
          if (estado_ === st) { ponMapa(t); escalaAspecto(t); }
          subeGpu(t);
        }, undefined, () => { /* cara ausente: silueta */ });
      });
    } else {
      // perezoso (orbital): textura viva SIN callback — colorSpace y registro
      // síncronos, exactamente como el original v3.2.1
      // r33 · FIX ASTRO: la textura viva SE CUELGA del material — el
      // original v3.2.1 asignaba mat.map a mano tras crearla y el portado
      // al SDK perdió esa asignación (plano blanco invisible desde r72).
      tex = new THREE.TextureLoader().load(resuelve(o.base || ('rival.' + EXT)));
      tex.colorSpace = THREE.SRGBColorSpace;
      registrar(tex);
      ponMapa(tex);
      subeGpu(tex);
    }
  }

  function rivalEstado(st) {
    if (!mesh) build();
    // v3.2.1 (perezoso): si el estado no cambia NO recarga (decode + subida
    // a GPU). En precarga valle no tenía guard — se conserva así.
    if (!PRE && estado_ === st) return;
    estado_ = st;
    eco(st);
    if (PRE) estadoPrecarga(st);
    else estadoPerezoso(st);
  }

  function dispose() {
    try {
      const n = group || mesh;
      if (n && n.parent) n.parent.remove(n);
    } catch (e) { /* */ }
    if (tex) { try { tex.dispose(); } catch (e) { /* */ } }
    for (const k of Object.keys(stTex)) { try { if (stTex[k]) stTex[k].dispose(); } catch (e) { /* */ } }
    if (mesh) { try { mesh.geometry.dispose(); } catch (e) { /* */ } }
    if (mat) { try { mat.dispose(); } catch (e) { /* */ } }
    tex = null; mesh = null; group = null; mat = null;
    for (const k of Object.keys(stTex)) delete stTex[k];
  }

  build();
  return {
    rivalEstado, dispose,
    node: group || mesh,        // lo que el módulo añade a SU grupo
    mesh, mat,
    estado: () => estado_,      // QA/diagnóstico
    get group() { return group; },
    get tex() { return tex; },
  };
}

/* — TABLERO DE ETAPA (createCartel · v1.4.0 · FASE 7) ———————————————————
 *  La fontanería del cartel de sala/bienvenida que el orbital («cartel de
 *  bienvenida, redibujable por etapa») y Valle Neón («cartel de sala»)
 *  repetían a pelo: canvas → CanvasTexture (SRGB) → plano en la pared →
 *  pintar → needsUpdate. EL ARTE de cada cartel sigue siendo del módulo
 *  (se pasa como pintor); lo COMPARTIDO — el ciclo de vida del lienzo, el
 *  redibujado y el dispose — vive aquí.
 *
 *  Uso desde un campeonato:
 *      this._cartelSDK = createCartel(THREE, () => this.game, { ... });
 *      this.group.add(this._cartelSDK.mesh);
 *      this._cartelSDK.pinta((c, W, H) => { …arte del módulo… });
 *
 *  opts:
 *    cvW, cvH    512, 256          — resolución del lienzo
 *    w, h        1.15, 0.575       — tamaño del plano (m)
 *    pos         [x,y,z]           — posición del plano
 *    rot         [x,y,z]           — rotación (rad)
 *    transparent false             — orbital no lo era; valle sí
 *    depthWrite  false
 *    onTex       (tex) => void     — registro en _ownTex del módulo
 *  pinta(pintor) ejecuta pintor(ctx, W, H) y marca needsUpdate — NUNCA
 *  lanza (el cartel nunca tumba el frame). */
export function createCartel(THREE, getGame, opts) {
  const o = opts || {};
  const CW = o.cvW || 512, CH = o.cvH || 256;
  let cv = null, tex = null, mesh = null;

  function build() {
    if (cv) return;
    cv = document.createElement('canvas');
    cv.width = CW; cv.height = CH;
    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (o.onTex) { try { o.onTex(tex); } catch (e) { /* */ } }
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(o.w || 1.15, o.h || 0.575),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: !!o.transparent,
        depthWrite: o.depthWrite == null ? false : !!o.depthWrite,
      }));
    const p = o.pos || [0, 0, 0];
    mesh.position.set(p[0], p[1], p[2]);
    const r = o.rot || [0, 0, 0];
    mesh.rotation.set(r[0], r[1], r[2]);
  }

  function pinta(pintor) {
    try {
      build();
      const c = cv.getContext('2d');
      if (typeof pintor === 'function') pintor(c, CW, CH);
      tex.needsUpdate = true;
    } catch (e) { /* el cartel nunca rompe el frame */ }
  }

  function dispose() {
    try { if (mesh && mesh.parent) mesh.parent.remove(mesh); } catch (e) { /* */ }
    if (tex) { try { tex.dispose(); } catch (e) { /* */ } }
    cv = null; tex = null; mesh = null;
  }

  build();
  return {
    pinta, dispose,
    mesh, tex,
    get cv() { return cv; },
  };
}

export default { SDK_VERSION, getCore, assetURL, congela, descongela, createSfx, createMusic, createBucle, createRivalVoz, createPowerSign, createRival, createCartel };
