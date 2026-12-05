/* MOD90 · MOCAP RECORDER · fase 204 · BLOQUE B — grabador de mocap IN-VR
 * =====================================================================
 * Módulo AISLADO del dueño: SOLO se activa cuando la URL contiene
 * ?mocap=1 (modo LIBRE con lanzabolas) o ?mocap=match (modo PARTIDO:
 * grabación PASIVA en partido real contra la IA). Sin parámetro mocap=*
 * install() devuelve un stub MUerto sin allocations, sin listeners, sin
 * UI y sin tocar la física c04/c05.
 *
 * Taxonomía FIJA de 16 categorías (fase 204: +2 reacciones entre puntos;
 * IDs y tomas objetivo literales):
 *   1  idle_ready      · 1 toma continua 4.0 s (sin lanzabolas, manual)
 *   2  fh_push_soft    · 1 toma  · derecha suave corta
 *   3  fh_drive_med    · 2 tomas · derecha peloteo medio
 *   4  fh_topspin_fast · 2 tomas · derecha rápida
 *   5  fh_smash_high   · 1 toma  · remate sobre bola alta
 *   6  bh_block_soft   · 2 tomas · bloqueo suave de revés
 *   7  bh_drive_med    · 2 tomas · revés medio activo
 *   8  bh_flick_fast   · 1 toma  · revés rápido agresivo
 *   9  short_fh_lunge  · 1 toma  · dejada corta derecha cerca de la red
 *   10 short_bh_lunge  · 1 toma  · dejada corta revés cerca de la red
 *   11 def_fh_back     · 1 toma  · bola profunda de derecha
 *   12 def_bh_back     · 1 toma  · bola profunda de revés
 *   13 serve_fh        · 1 toma manual 2.0 s · saque de derecha (manual)
 *   14 serve_bh        · 1 toma manual 2.0 s · saque de revés (manual)
 *   15 react_win       · 1 toma manual 2.0 s · gesto corto al GANAR punto
 *                        (nueva fase 204, sin lanzabolas)
 *   16 react_miss      · 1 toma manual 2.0 s · gesto corto al FALLAR punto
 *                        (nueva fase 204, sin lanzabolas)
 *
 * Sistema de coordenadas NORMALIZADO (espacio local de la mesa):
 *   origen = (tableCenterX, tableTopY, tableCenterZ) · +Y arriba ·
 *   +Z hacia el jugador (espejar al rival = rotar 180° en Y — rotación
 *   PROPIA, det +1: la handedness se conserva).
 *   Muestreo a 60 Hz · números redondeados a 4 decimales (JSON compacto).
 *   Por frame: { t, head:[x,y,z,qx,qy,qz,qw], dom:[…], off:[…] }
 *   (dom = marco CANÓNICO de la pala del jugador: posición de pBlade y
 *   orientación canónica +Y hoja / +Z forehand · head = HMD · off = mando
 *   libre).
 *
 * Recorte automático en tImpact: ring buffer circular de 0.60 s previos
 * mientras el lanzabolas está armado; al registrar el impacto de la pala
 * del jugador (evento «paddle» REAL del motor c05 sobre la bola del
 * lanzabolas) continúa 0.65 s de follow-through y recorta la ventana
 * [−0.55 s .. +0.65 s] (t = 0 al inicio del clip · tImpact guardado),
 * emite un pitido agudo de confirmación (Web Audio) y almacena el clip
 * con metadatos { id, take, handedness, tImpact, impactPos, impactVel,
 * shotSpeedMs, frames }.
 *
 * Controles en el MANDO DE LA MANO LIBRE (sin soltar la pala):
 *   · Gatillo (trigger)   → armar/pausar lanzabolas · en idle_ready,
 *                           serve_* y react_* inicia la toma manual (cuenta
 *                           atrás de 3 pitidos y graba la duración fija).
 *   · A/X (botón 4)       → siguiente categoría (el stick izq/der
 *                           también navega las 16).
 *   · B/Y (botón 5)       → borrar la última toma de la categoría activa
 *                           (pitido grave de borrado).
 *   · Squeeze 1 s + botón HTML de respaldo → exportar mocap_library.json
 *                           (POST /__mocap_save y, si no hay endpoint,
 *                           descarga directa en el visor).
 * Panel 3D flotante (canvas texture ligera, 4 Hz de refresco): categoría
 * actual «3/16 · fh_drive_med» · tomas «1/2» · estado ARMADO/LANZABOLAS/
 * GRABANDO · total de clips · leyenda de botones.
 *
 * FASE 204 · BLOQUE 3 · NUEVO:
 *   · ANALÓGICOS del mando libre por frame (60 Hz, 2 decimales):
 *     offGrip y offTrigger ∈ [0..1] en CADA frame de TODOS los clips;
 *   · tToss en los clips serve_fh/serve_bh: instante en que offTrigger u
 *     offGrip cae por debajo de 0.35 tras haber estado ≥ 0.65 (fallback:
 *     el pico de velocidad ascendente de la mano libre);
 *   · MODO ?mocap=match (PARTIDO REAL PASIVO): juega un partido normal
 *     contra la IA mientras el grabador captura en segundo plano (ring
 *     0.60 s + 0.65 s de follow-through tras CADA impacto real del
 *     jugador sobre la bola del PARTIDO — evento «paddle» del c05);
 *     FILTRO AUTOMÁTICO de calidad: el clip sólo se guarda si la bola
 *     BOTA VÁLIDA en la mitad rival (los fallos a la red/out se
 *     descartan solos); AUTO-CLASIFICACIÓN por datos de c04 (lado fh/bh,
 *     shotSpeedMs, altura de impacto y profundidad red/fondo) en las
 *     11 categorías de golpeo; HUD discreto «MoCap Match: X/16» y la
 *     MISMA exportación dual del modo libre.
 * ===================================================================== */
import * as THREE from 'three';

/* ===================================================================
 * TAXONOMÍA FIJA (literal del dueño — IDs, tomas y calibración)
 * =================================================================== */
export const MOCAP_CATEGORIAS = [
  { id: 'idle_ready', tomas: 1, manual: true, dur: 4.0, bola: false,
    desc: 'guardia sin lanzabolas (toma continua)' },
  { id: 'fh_push_soft', tomas: 1, manual: false,
    bola: { lado: 'fh', prof: 'media', alt: 'media', vel: 2.6 },
    desc: 'derecha suave corta' },
  { id: 'fh_drive_med', tomas: 2, manual: false,
    bola: { lado: 'fh', prof: 'media', alt: 'media', vel: 4.2 },
    desc: 'derecha peloteo medio' },
  { id: 'fh_topspin_fast', tomas: 2, manual: false,
    bola: { lado: 'fh', prof: 'media', alt: 'media', vel: 6.0 },
    desc: 'derecha rápida' },
  { id: 'fh_smash_high', tomas: 1, manual: false,
    bola: { lado: 'fh', prof: 'media', alt: 'alta', vel: 5.2 },
    desc: 'remate sobre bola alta' },
  { id: 'bh_block_soft', tomas: 2, manual: false,
    bola: { lado: 'bh', prof: 'media', alt: 'media', vel: 2.4 },
    desc: 'bloqueo suave de revés' },
  { id: 'bh_drive_med', tomas: 2, manual: false,
    bola: { lado: 'bh', prof: 'media', alt: 'media', vel: 4.2 },
    desc: 'revés medio activo' },
  { id: 'bh_flick_fast', tomas: 1, manual: false,
    bola: { lado: 'bh', prof: 'corta', alt: 'media', vel: 6.0 },
    desc: 'revés rápido agresivo' },
  { id: 'short_fh_lunge', tomas: 1, manual: false,
    bola: { lado: 'fh', prof: 'corta', alt: 'baja', vel: 2.2 },
    desc: 'dejada corta derecha cerca de la red' },
  { id: 'short_bh_lunge', tomas: 1, manual: false,
    bola: { lado: 'bh', prof: 'corta', alt: 'baja', vel: 2.2 },
    desc: 'dejada corta revés cerca de la red' },
  { id: 'def_fh_back', tomas: 1, manual: false,
    bola: { lado: 'fh', prof: 'profunda', alt: 'media', vel: 4.8 },
    desc: 'bola profunda de derecha' },
  { id: 'def_bh_back', tomas: 1, manual: false,
    bola: { lado: 'bh', prof: 'profunda', alt: 'media', vel: 4.8 },
    desc: 'bola profunda de revés' },
  { id: 'serve_fh', tomas: 1, manual: true, dur: 2.0, bola: false,
    desc: 'saque de derecha (toma manual)' },
  { id: 'serve_bh', tomas: 1, manual: true, dur: 2.0, bola: false,
    desc: 'saque de revés (toma manual)' },
  { id: 'react_win', tomas: 1, manual: true, dur: 2.0, bola: false,
    desc: 'gesto corto al GANAR punto (fase 204)' },
  { id: 'react_miss', tomas: 1, manual: true, dur: 2.0, bola: false,
    desc: 'gesto corto al FALLAR punto (fase 204)' },
];

/* ===================================================================
 * fase 204 · BLOQUE 3.3 · AUTO-CLASIFICACIÓN (función PURA — test_mocap
 * la importa y verifica sin XR). Mapa del dueño por datos de c04:
 *   · lado: fh/bh respecto a la lateralidad (anatómico: para un diestro
 *     que mira a la mesa, la derecha = +X del mundo); meta.ladoX =
 *     impactoX − cabezaX (el HMD ancla el cuerpo del jugador);
 *   · vel: shotSpeedMs de la bola tras el impacto (bandas calibradas de
 *     las categorías: soft < 3.0 · med 3.0–5.5 · fast ≥ 5.5 m/s);
 *   · altura de impacto sobre el tabla (alta ≥ 0.25 m → smash);
 *   · profundidad red→fondo (profFrac 0..1: corta < 0.45 · profunda
 *     > 0.80) — la ZANCADA (lunge) manda para bola corta y baja y la
 *     DEFENSA para bola profunda lenta, con prioridad sobre las bandas
 *     de velocidad.
 * =================================================================== */
export function autoClasificarImpacto(meta, domHanded = 'right') {
  const ladoFh = domHanded === 'right' ? 1 : -1;
  const esFH = (meta.ladoX || 0) * ladoFh > 0;
  const vel = meta.vel || 0;
  const alt = meta.alturaM || 0;
  const prof = meta.profFrac || 0;
  const pref = esFH ? 'fh' : 'bh';
  if (esFH && alt >= 0.25 && vel >= 4.5) return 'fh_smash_high';
  if (prof < 0.45 && alt < 0.12) return `short_${pref}_lunge`;
  if (prof > 0.80 && vel < 4.0) return `def_${pref}_back`;
  if (vel >= 5.5) return esFH ? 'fh_topspin_fast' : 'bh_flick_fast';
  if (vel >= 3.0) return esFH ? 'fh_drive_med' : 'bh_drive_med';
  return esFH ? 'fh_push_soft' : 'bh_block_soft';
}

/* ===================================================================
 * UTILIDADES PURAS (test_mocap las importa y verifica sin XR)
 * =================================================================== */

/** Mundo → espacio local de la mesa: origen (tableCenterX, tableTopY,
 * tableCenterZ), +Y arriba, +Z hacia el jugador. `out` = [x,y,z] del
 * frame: escribe y devuelve el MISMO array (sin allocations). */
export function aEspacioMesa(pW, out, cfg) {
  out[0] = +(pW.x - cfg.cx).toFixed(4);
  out[1] = +(pW.y - cfg.cy).toFixed(4);
  out[2] = +(pW.z - cfg.cz).toFixed(4);
  return out;
}

/** Quaternion mundo → local de mesa (el origen de la mesa NO rota: la
 * conversión es sólo traslación — el quaternion queda idéntico, con el
 * redondeo a 4 decimales del dueño). */
export function quatAMesa(qW, out) {
  out[0] = +qW.x.toFixed(4);
  out[1] = +qW.y.toFixed(4);
  out[2] = +qW.z.toFixed(4);
  out[3] = +qW.w.toFixed(4);
  return out;
}

/** Espejo al campo rival: rotación 180° en Y alrededor del origen de la
 * mesa — ROTACIÓN PROPIA (det = +1): conservan la handedness y la
 * orthonormalidad de los marcos. pos' = (−x, y, −z) · quat' = qY180 ⊗ q.
 * Devuelve un clip NUEVO (fuera del camino caliente). */
export function espejoClip180(clip) {
  const qY = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0), Math.PI);
  const q = new THREE.Quaternion();
  const espejaVec7 = (v) => {
    q.set(v[3], v[4], v[5], v[6]).premultiply(qY);
    return [+(-v[0]).toFixed(4), +v[1].toFixed(4), +(-v[2]).toFixed(4),
      +q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4)];
  };
  const frames = clip.frames.map((f) => ({
    t: +f.t.toFixed(4),
    head: espejaVec7(f.head),
    dom: espejaVec7(f.dom),
    off: espejaVec7(f.off),
    offGrip: +(f.offGrip ?? 0).toFixed(2),
    offTrigger: +(f.offTrigger ?? 0).toFixed(2),
  }));
  const ip = clip.impactPos;
  const iv = clip.impactVel;
  return {
    ...clip,
    frames,
    impactPos: [+(-ip[0]).toFixed(4), +ip[1].toFixed(4), +(-ip[2]).toFixed(4)],
    impactVel: [+(-iv[0]).toFixed(4), +iv[1].toFixed(4), +(-iv[2]).toFixed(4)],
    // la rotación es PROPIA (det +1): la handedness se conserva
    espejadoRival: true,
  };
}

/** Recorte EXACTO del ring buffer alrededor de tImpact: la ventana es
 * [tImpact − 0.55, tImpact + 0.65] s; el `t` de cada frame se
 * re-referencia a 0 en el INICIO del clip y `tImpact` se guarda en el
 * clip. `ring` y `post` son arrays de frames con t en segundos de
 * sesión (monótonos). Devuelve null si no hay frames suficientes. */
export function recortarClip(ring, post, tImpact,
  preS = 0.55, postS = 0.65) {
  const todos = ring.concat(post);
  if (!todos.length) return null;
  const tIni = tImpact - preS;
  const tFin = tImpact + postS;
  const sel = todos.filter((f) => f.t >= tIni && f.t <= tFin);
  if (sel.length < 2) return null;
  const frames = sel.map((f) => ({
    t: +(f.t - tIni).toFixed(4),
    head: Array.from(f.head),
    dom: Array.from(f.dom),
    off: Array.from(f.off),
    // fase 204 · BLOQUE 3.1 · analógicos del mando libre (2 decimales)
    offGrip: +(f.offGrip ?? 0).toFixed(2),
    offTrigger: +(f.offTrigger ?? 0).toFixed(2),
  }));
  return { frames, tImpact: +(tImpact - tIni).toFixed(4), tIni, tFin };
}

/** Validación del ESQUEMA JSON de salida (contrato del dueño): cada clip
 * lleva { id, take, handedness, tImpact, impactPos, impactVel,
 * shotSpeedMs, frames } y cada frame { t, head, dom, off } con 7
 * componentes redondeadas a 4 decimales. Devuelve la lista de errores
 * (vacía = válido). */
export function esquemaErrores(lib, categorias = MOCAP_CATEGORIAS) {
  const errs = [];
  if (!lib || typeof lib !== 'object') return ['raíz no objeto'];
  if (typeof lib.version !== 'string' || !lib.version) errs.push('version');
  if (lib.handedness !== 'right' && lib.handedness !== 'left') {
    errs.push('handedness');
  }
  if (!Array.isArray(lib.clips)) errs.push('clips no array');
  const idsOk = new Set(categorias.map((c) => c.id));
  (lib.clips || []).forEach((c, i) => {
    const pfx = `clips[${i}]`;
    if (typeof c.id !== 'string' || !idsOk.has(c.id)) {
      errs.push(`${pfx}.id inválido`);
    }
    if (!Number.isInteger(c.take) || c.take < 1) errs.push(`${pfx}.take`);
    if (c.handedness !== 'right' && c.handedness !== 'left') {
      errs.push(`${pfx}.handedness`);
    }
    /* fase 204 · los clips MANUALES (idle_ready · serve_* · react_*) llevan
     * tImpact/impactPos/impactVel null — el esquema los admite */
    const esManual = c.tImpact === null;
    if (!esManual && (typeof c.tImpact !== 'number' || c.tImpact < 0)) {
      errs.push(`${pfx}.tImpact`);
    }
    for (const k of ['impactPos', 'impactVel']) {
      if (c[k] !== null && (!Array.isArray(c[k]) || c[k].length !== 3 ||
          c[k].some((v) => typeof v !== 'number'))) errs.push(`${pfx}.${k}`);
    }
    if (typeof c.shotSpeedMs !== 'number') errs.push(`${pfx}.shotSpeedMs`);
    if (!Array.isArray(c.frames) || c.frames.length < 2) {
      errs.push(`${pfx}.frames`);
      return;
    }
    c.frames.forEach((f, j) => {
      const fp = `${pfx}.frames[${j}]`;
      if (typeof f.t !== 'number') errs.push(`${fp}.t`);
      for (const k of ['head', 'dom', 'off']) {
        const v = f[k];
        if (!Array.isArray(v) || v.length !== 7 ||
            v.some((x) => typeof x !== 'number')) errs.push(`${fp}.${k}`);
      }
      /* fase 204 · analógicos del mando libre (si están presentes:
       * números en [0..1]) */
      if (f.offGrip !== undefined &&
          (typeof f.offGrip !== 'number' || f.offGrip < 0 || f.offGrip > 1)) {
        errs.push(`${fp}.offGrip`);
      }
      if (f.offTrigger !== undefined &&
          (typeof f.offTrigger !== 'number' ||
            f.offTrigger < 0 || f.offTrigger > 1)) {
        errs.push(`${fp}.offTrigger`);
      }
    });
    /* fase 204 · tToss en los metadatos (serve_*): null o segundos ≥ 0 */
    if (c.tToss !== undefined && c.tToss !== null &&
        (typeof c.tToss !== 'number' || c.tToss < 0)) {
      errs.push(`${pfx}.tToss`);
    }
    // t monótono creciente y tImpact dentro de la ventana
    for (let j = 1; j < c.frames.length; j++) {
      if (c.frames[j].t <= c.frames[j - 1].t) errs.push(`${pfx}.t no monótono`);
      break;
    }
    if (c.frames.length && c.tImpact !== null && (c.tImpact < 0 ||
        c.tImpact > c.frames[c.frames.length - 1].t + 1e-6)) {
      errs.push(`${pfx}.tImpact fuera de la ventana`);
    }
  });
  return errs;
}

/* ===================================================================
 * FÁBRICA del grabador (gating ?mocap=1)
 * =================================================================== */
const HZ = 60;                    // muestreo (spec del dueño)
const DT = 1 / HZ;
const RING_S = 0.60;              // ring buffer de previos
const POST_S = 0.65;              // follow-through tras tImpact
const REC_PRE_S = 0.55;           // ventana del clip [−0.55 .. +0.65]
const REC_POST_S = 0.65;
const LANZA_PERIOD = 2.8;         // cadencia del lanzabolas (s)

export function crearMocapRecorder(deps) {
  /* GATE estricto: sin ?mocap=1|match el módulo ES un stub muerto — cero
   * allocations, cero listeners, cero coste por frame. FASE 204:
   * modo 'libre' (?mocap=1, lanzabolas) y modo 'match' (?mocap=match,
   * grabación PASIVA en partido real contra la IA). */
  let activo = false;
  let modoMocap = 'libre';
  try {
    const srch = (typeof location !== 'undefined') ? location.search : '';
    if (/[?&]mocap=match/.test(srch)) { activo = true; modoMocap = 'match'; }
    else if (/[?&]mocap=1/.test(srch)) { activo = true; modoMocap = 'libre'; }
  } catch (eL) { activo = false; }
  if (!activo) {
    return { activo: false, update: () => {}, exporta: async () => null,
      estado: () => null, clanes: null, categorias: MOCAP_CATEGORIAS };
  }
  const esMatch = modoMocap === 'match';

  const THREE_ = deps.THREE || THREE;
  const audioCtx = (deps.audioCtx || null);

  /* — estado interno (todo preasignado — cero alloc en el frame) — */
  const nRing = Math.ceil(RING_S * HZ);
  const nPost = Math.ceil(POST_S * HZ) + 4;
  const ring = new Array(nRing);
  const post = new Array(nPost);
  let iRing = 0, nRingLleno = 0;
  let iPost = 0, grabandoPost = false, tImpact = 0;
  let acc = 0;
  let tSesion = 0;
  const frameNuevo = () => ({ t: 0, head: new Float64Array(7),
    dom: new Float64Array(7), off: new Float64Array(7),
    offGrip: 0, offTrigger: 0 });   // fase 204 · analógicos por frame
  for (let i = 0; i < nRing; i++) ring[i] = frameNuevo();
  for (let i = 0; i < nPost; i++) post[i] = frameNuevo();

  const clips = [];                // biblioteca en memoria
  let idxCat = 0;
  let tomasDeCategoria = 0;        // tomas ya grabadas de la categoría activa
  let estado = 'ARMADO';           // ARMADO | LANZABOLAS | GRABANDO | MANUAL
  let lanzaT = 0;                  // temporizador de cadencia del lanzabolas
  let lanzaActivo = false;
  let manualRestante = 0;          // cuenta atrás de la toma manual
  let manualCuenta = 0;            // pitidos de cuenta atrás pendientes
  let manualTomaActiva = false;

  /* — bola del lanzabolas (motor físico REAL c04/c05) — */
  let bolaLanza = null;            // sim física propia del grabador
  let bolaMesh = null;             // malla visual (sólo en mocap)
  let palaSim = null;              // paddle sim del jugador (para c05)

  /* — panel 3D flotante (canvas texture, refresco 4 Hz) — */
  let panel = null, panelCanvas = null, panelCtx = null, panelTex = null;
  let panelT = 0;

  /* — control del mando libre (bordes de botones) — */
  const btnPrev = { trigger: false, a: false, b: false, squeezeT: 0 };
  const stickPrev = 0;
  /* fase 204 · BLOQUE 3.1 · valores ANALÓGICOS del mando libre (grip y
   * trigger 0..1, redondeados a 2 decimales al escribir el frame) */
  const analogOff = { grip: 0, trigger: 0 };
  const analogPrev = { grip: 0, trigger: 0 };
  let tTossDetectado = null;      // t del clip manual con el borde de caída
  /* fase 204 · BLOQUE 3.3 · estado del MODO MATCH (partido pasivo):
   * cola de eventos reales del c05 (llena el juego SIN tocar la física),
   * clip pendiente de bote válido y contador de descartes */
  const evBuf = [];
  let pendiente = false;
  let pendienteBoteValido = false;
  let pendienteResuelto = false;
  let descartes = 0;
  let metaImpacto = null;
  let hudMatch = null;
  let tUltimoClip = -9;           // refractorio: 1 impacto cada ≥ 0.8 s

  const vTmpA = new THREE.Vector3();
  const vTmpB = new THREE.Vector3();
  const vTmpC = new THREE.Vector3();
  const qTmpA = new THREE.Quaternion();
  const qY180 = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0), Math.PI);
  const cfgMesa = { cx: 0, cy: 0, cz: 0 };
  const domHanded = (deps.handedness === 'left') ? 'left' : 'right';
  const signoDom = domHanded === 'left' ? 1 : -1;
  const signoOff = -signoDom;

  /* — pitidos Web Audio (confirmación agudo · borrado grave · cuenta) — */
  function pitido(freqHz, durS, tipo) {
    try {
      const ac = audioCtx || (deps.getAudioCtx ? deps.getAudioCtx() : null);
      if (!ac) return;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = tipo || 'square';
      osc.frequency.value = freqHz;
      g.gain.value = 0.14;
      osc.connect(g).connect(ac.destination);
      osc.start();
      g.gain.exponentialRampToValueAtTime(1e-4, ac.currentTime + durS);
      osc.stop(ac.currentTime + durS);
    } catch (eA) { /* audio no disponible: silencio */ }
  }
  const pitidoConfirm = () => pitido(1760, 0.12, 'square');
  const pitidoBorrado = () => pitido(220, 0.25, 'sawtooth');
  const pitidoCuenta = () => pitido(880, 0.10, 'square');

  /* — panel 3D flotante — */
  function panelConstruir(scene) {
    if (panel || !THREE_) return;
    panelCanvas = document.createElement('canvas');
    panelCanvas.width = 640;
    panelCanvas.height = 320;
    panelCtx = panelCanvas.getContext('2d');
    panelTex = new THREE_.CanvasTexture(panelCanvas);
    const geo = new THREE_.PlaneGeometry(0.86, 0.43);
    const mat = new THREE_.MeshBasicMaterial({ map: panelTex,
      transparent: true, side: THREE_.DoubleSide });
    panel = new THREE_.Mesh(geo, mat);
    panel.renderOrder = 990;
    panel.position.set(0, (deps.tableTopY || 0.76) + 0.62,
      (deps.tableCenterZ || 0) + 0.45);
    panel.rotation.x = -0.18;
    scene.add(panel);
    panelDibuja();
  }
  function panelDibuja() {
    if (!panelCtx) return;
    const cat = MOCAP_CATEGORIAS[idxCat];
    const ctx = panelCtx;
    ctx.fillStyle = 'rgba(8,10,18,0.86)';
    ctx.fillRect(0, 0, 640, 320);
    ctx.strokeStyle = '#37e0ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 628, 308);
    ctx.fillStyle = '#eafcff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(`${idxCat + 1}/${MOCAP_CATEGORIAS.length} · ${cat.id}`, 28, 66);
    ctx.font = '28px monospace';
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText(`${cat.desc}`, 28, 108);
    ctx.fillStyle = '#ffe37a';
    ctx.fillText(`tomas: ${tomasDeCategoria}/${cat.tomas} · clips: ${clips.length}`,
      28, 152);
    ctx.fillStyle = lanzaActivo ? '#7dff9a' : '#eafcff';
    ctx.fillText(`estado: ${estado}${manualRestante > 0 ?
      ` (${manualRestante.toFixed(1)} s)` : ''}`, 28, 196);
    ctx.fillStyle = '#a8b6c8';
    ctx.font = '24px monospace';
    ctx.fillText('gatillo: lanzabolas/toma · A: categoría ·', 28, 244);
    ctx.fillText('B: borrar toma · squeeze 1s: exportar JSON', 28, 276);
    if (panelTex) panelTex.needsUpdate = true;
  }

  /* — lanzabolas: calibración por categoría y disparo con c04 real — */
  const _vLanza = new THREE.Vector3();
  const _vTgt = new THREE.Vector3();
  function lanzarBola() {
    const c04 = deps.c04, c05 = deps.c05, DIMS = deps.DIMS;
    if (!c04 || !c05 || !DIMS) return;
    const cat = MOCAP_CATEGORIAS[idxCat];
    if (cat.manual || !cat.bola) return;
    const tt = deps.tableTopY || 0.76;
    const halfL = deps.tableHalfLength || 1.37;
    const halfW = deps.tableHalfWidth || 0.7625;
    const profZ = cat.bola.prof === 'corta' ? halfL * 0.45 :
      (cat.bola.prof === 'profunda' ? halfL * 0.88 : halfL * 0.68);
    const ladoX = cat.bola.lado === 'fh' ? signoDom * halfW * 0.38 :
      -signoDom * halfW * 0.38;
    const alturaZ = cat.bola.alt === 'alta' ? tt + 0.18 :
      (cat.bola.alt === 'baja' ? tt + 0.02 : tt + 0.09);
    // campo rival: Z negativo (el jugador vive en +Z) — espejo natural
    _vTgt.set(ladoX, tt + DIMS.ballRadius + 0.001, profZ);
    _vLanza.set(-ladoX * 0.35, tt + 0.42 + (cat.bola.alt === 'alta' ? 0.22 : 0),
      -(halfL + 0.35));
    if (!bolaLanza) bolaLanza = c04.createBallSim ? c04.createBallSim() : {
      pos: new THREE_.Vector3(), vel: new THREE_.Vector3(),
      spin: new THREE_.Vector3(), __ppRestIdx: -1, __ppRestT: 0,
      __ppRestPush: 0,
    };
    bolaLanza.pos.copy(_vLanza);
    // balística: v = (tgt − org − ½·g·T²)/T con T por la velocidad pedida
    const dHoriz = Math.hypot(_vTgt.x - _vLanza.x, _vTgt.z - _vLanza.z);
    const T = Math.min(1.15, Math.max(0.42, dHoriz /
      Math.max(1.2, cat.bola.vel)));
    const g = deps.gravity !== undefined ? deps.gravity : 9.81;
    bolaLanza.vel.set(
      (_vTgt.x - _vLanza.x) / T,
      (_vTgt.y - _vLanza.y + 0.5 * g * T * T) / T,
      (_vTgt.z - _vLanza.z) / T);
    bolaLanza.spin.set(0, 0, 0);
    bolaLanza.__ppRestIdx = -1;
    bolaLanza.__ppRestT = 0;
    bolaLanza.__ppRestPush = 0;
    if (bolaLanza.__ppPrev) bolaLanza.__ppPrev.copy(bolaLanza.pos);
    if (bolaMesh) {
      bolaMesh.visible = true;
      bolaMesh.position.copy(bolaLanza.pos);
    }
    estado = 'LANZABOLAS';
  }

  function asegurarBolaMesh(scene) {
    if (bolaMesh || !THREE_) return;
    const rB = (deps.DIMS && deps.DIMS.ballRadius) || 0.02;
    bolaMesh = new THREE_.Mesh(
      new THREE_.SphereGeometry(rB, 16, 12),
      new THREE_.MeshBasicMaterial({ color: 0xffe37a }));
    bolaMesh.visible = false;
    scene.add(bolaMesh);
  }

  function asegurarPalaSim() {
    const c04 = deps.c04;
    if (palaSim || !c04 || !c04.createPaddleSim) return;
    palaSim = c04.createPaddleSim('player', 0);
    palaSim.active = true;
    palaSim.serveFlight = false;
    palaSim.intercambio = false;
    palaSim.extraReach = 0;
  }

  /* — captura de un frame al ring (60 Hz) — */
  function capturaFrame(game, headQ, domP, domQ, offP, offQ) {
    const f = ring[iRing];
    f.t = tSesion;
    // head: posición + quaternion en el MISMO orden [x,y,z,qx,qy,qz,qw]
    const hp = headP(game);
    f.head[0] = +(hp.x - cfgMesa.cx).toFixed(4);
    f.head[1] = +(hp.y - cfgMesa.cy).toFixed(4);
    f.head[2] = +(hp.z - cfgMesa.cz).toFixed(4);
    f.head[3] = +headQ.x.toFixed(4);
    f.head[4] = +headQ.y.toFixed(4);
    f.head[5] = +headQ.z.toFixed(4);
    f.head[6] = +headQ.w.toFixed(4);
    f.dom[0] = +(domP.x - cfgMesa.cx).toFixed(4);
    f.dom[1] = +(domP.y - cfgMesa.cy).toFixed(4);
    f.dom[2] = +(domP.z - cfgMesa.cz).toFixed(4);
    f.dom[3] = +domQ.x.toFixed(4);
    f.dom[4] = +domQ.y.toFixed(4);
    f.dom[5] = +domQ.z.toFixed(4);
    f.dom[6] = +domQ.w.toFixed(4);
    f.off[0] = +(offP.x - cfgMesa.cx).toFixed(4);
    f.off[1] = +(offP.y - cfgMesa.cy).toFixed(4);
    f.off[2] = +(offP.z - cfgMesa.cz).toFixed(4);
    f.off[3] = +offQ.x.toFixed(4);
    f.off[4] = +offQ.y.toFixed(4);
    f.off[5] = +offQ.z.toFixed(4);
    f.off[6] = +offQ.w.toFixed(4);
    /* fase 204 · BLOQUE 3.1 · ANALÓGICOS del mando libre (2 decimales) */
    f.offGrip = +analogOff.grip.toFixed(2);
    f.offTrigger = +analogOff.trigger.toFixed(2);
    iRing = (iRing + 1) % nRing;
    nRingLleno = Math.min(nRing, nRingLleno + 1);
    if (grabandoPost && iPost < nPost) {
      const fp = post[iPost++];
      fp.t = tSesion;
      fp.head.set(f.head);
      fp.dom.set(f.dom);
      fp.off.set(f.off);
      fp.offGrip = f.offGrip;
      fp.offTrigger = f.offTrigger;
      if (iPost >= nPost || tSesion >= tImpact + REC_POST_S) {
        cierraPost();
      }
    }
  }
  /* fase 204 · cierre de la ventana POST: en modo match el cierre pasa
   * por la AUTO-CLASIFICACIÓN (guardaClipMatch); en libre, directo. */
  function cierraPost() {
    if (esMatch) guardaClipMatch(); else cierraClip();
  }
  /* posición del HMD — deps.headP si el juego la aporta; si no, la cámara */
  function headP(game) {
    if (deps.headP) return deps.headP();
    const cam = game.renderer && game.renderer.xr ?
      game.renderer.xr.getCamera() : null;
    if (cam && cam.position) return cam.position;
    return vTmpA.set(0, 1.7, 1.2);
  }

  function cierraClip() {
    grabandoPost = false;
    /* FASE 204 · BLOQUE 3.3 · FILTRO AUTOMÁTICO de calidad en MODO
     * MATCH: el clip sólo se guarda si la bola BOTA VÁLIDA en la mitad
     * del rival (eventos «table» side 'ai' del c05). Los fallos a la
     * red/out (net/floor/wall o bote en la mitad propia) se DESCARTAN
     * solos — el dueño graba jugando, sin tomas sucias. */
    if (esMatch) {
      if (!pendiente || !pendienteBoteValido) {
        pendiente = false;
        descartes++;
        hudActualiza();
        estado = 'ARMADO';
        return;
      }
      pendiente = false;
    }
    const cat = MOCAP_CATEGORIAS[idxCat];
    const rec = recortarClip(ringRingOrdenado(), post.slice(0, iPost),
      tImpact, REC_PRE_S, REC_POST_S);
    if (!rec) { estado = 'ARMADO'; return; }
    const clip = {
      id: cat.id,
      take: tomasDeCategoria + 1,
      handedness: domHanded,
      tImpact: rec.tImpact,
      impactPos: _clipImpactPos,
      impactVel: _clipImpactVel,
      shotSpeedMs: +(_clipSpeed || 0).toFixed(2),
      frames: rec.frames,
    };
    clips.push(clip);
    tomasDeCategoria++;
    pitidoConfirm();
    if (tomasDeCategoria >= cat.tomas) {
      // categoría completa → siguiente automáticamente
      idxCat = (idxCat + 1) % MOCAP_CATEGORIAS.length;
      tomasDeCategoria = 0;
      lanzaActivo = false;
    }
    estado = 'ARMADO';
    lanzaT = 0;
    panelDibuja();
    hudActualiza();
  }
  const ringRingOrdenado = () => {
    const out = [];
    for (let i = 0; i < nRingLleno; i++) {
      out.push(ring[(iRing - nRingLleno + i + nRing * 2) % nRing]);
    }
    return out;
  };
  let _clipImpactPos = [0, 0, 0];
  let _clipImpactVel = [0, 0, 0];
  let _clipSpeed = 0;

  /* — lectura del mando libre (gamepad del XR source) —
   * fase 204 · la mano LIBRE es la NO dominante (diestro → 'left');
   * la selección antigua por signo invertía la mano para el dueño */
  function leeMandoLibre(game) {
    const xr = game.renderer && game.renderer.xr;
    if (!xr) return null;
    const hndOff = domHanded === 'right' ? 'left' : 'right';
    const src = xr.getSession && xr.getSession();
    if (!src) return null;
    let gp = null;
    for (const s of src.inputSources) {
      if (s.handedness === hndOff) gp = s.gamepad;
    }
    return gp;
  }

  /* — botones del mando libre (bordes) — */
  function procesaMando(gp) {
    if (!gp) return;
    const trig = !!(gp.buttons[0] && gp.buttons[0].pressed);
    const a = !!(gp.buttons[4] && gp.buttons[4].pressed);
    const b = !!(gp.buttons[5] && gp.buttons[5].pressed);
    const sq = !!(gp.buttons[1] && gp.buttons[1].pressed);
    if (trig && !btnPrev.trigger) {
      const cat = MOCAP_CATEGORIAS[idxCat];
      if (cat.manual) {
        // toma manual: cuenta atrás de 3 pitidos y duración fija
        if (!manualTomaActiva) {
          manualTomaActiva = true;
          manualRestante = cat.dur;
          manualCuenta = 3;
          estado = 'GRABANDO';
          /* fase 204 · BLOQUE 3.2 · reset del detector de tToss */
          tTossDetectado = null;
          analogPrev.grip = analogOff.grip;
          analogPrev.trigger = analogOff.trigger;
          grabaManualInicio();
        }
      } else if (!esMatch) {
        // FASE 204 · en MODO MATCH no hay lanzabolas (partido pasivo)
        lanzaActivo = !lanzaActivo;
        lanzaT = LANZA_PERIOD;   // primer disparo inmediato
        estado = lanzaActivo ? 'LANZABOLAS' : 'ARMADO';
      }
    }
    if (a && !btnPrev.a) {
      idxCat = (idxCat + 1) % MOCAP_CATEGORIAS.length;
      tomasDeCategoria = 0;
      pitidoCuenta();
    }
    if (b && !btnPrev.b) {
      // borrar la última toma de la categoría activa (pitido grave)
      for (let i = clips.length - 1; i >= 0; i--) {
        if (clips[i].id === MOCAP_CATEGORIAS[idxCat].id) {
          clips.splice(i, 1);
          tomasDeCategoria = Math.max(0, tomasDeCategoria - 1);
          pitidoBorrado();
          break;
        }
      }
    }
    if (sq) {
      btnPrev.squeezeT += DT;
      if (btnPrev.squeezeT >= 1.0) { exporta(); btnPrev.squeezeT = -9; }
    } else if (btnPrev.squeezeT > 0) {
      btnPrev.squeezeT = 0;
    }
    btnPrev.trigger = trig;
    btnPrev.a = a;
    btnPrev.b = b;
  }

  /* — toma manual (idle_ready / serve_*) — */
  let manualClipFrames = null;
  let manualClipT0 = 0;
  function grabaManualInicio() {
    manualClipFrames = [];
    manualClipT0 = tSesion;
  }
  function grabaManualFrame(headQ, domP, domQ, offP, offQ) {
    const cat = MOCAP_CATEGORIAS[idxCat];
    const f = {
      t: +(tSesion - manualClipT0).toFixed(4),
      head: [0, 0, 0, 0, 0, 0, 0],
      dom: [0, 0, 0, 0, 0, 0, 0],
      off: [0, 0, 0, 0, 0, 0, 0],
      offGrip: +analogOff.grip.toFixed(2),
      offTrigger: +analogOff.trigger.toFixed(2),
    };
    /* fase 204 · BLOQUE 3.2 · tToss: instante en que offTrigger u
     * offGrip CAE por debajo de 0.35 tras haber estado ≥ 0.65 — el soltar
     * la bola en el saque (también vale el gatillo del mando libre) */
    if (tTossDetectado === null &&
        (analogPrev.trigger >= 0.65 && analogOff.trigger < 0.35 ||
         analogPrev.grip >= 0.65 && analogOff.grip < 0.35)) {
      tTossDetectado = f.t;
    }
    analogPrev.trigger = analogOff.trigger;
    analogPrev.grip = analogOff.grip;
    const hp = headP(deps.game);
    llenaVec(f.head, hp, headQ);
    llenaVec(f.dom, domP, domQ);
    llenaVec(f.off, offP, offQ);
    manualClipFrames.push(f);
    manualRestante -= DT;
    if (manualCuenta > 0 &&
      manualRestante <= cat.dur - (3 - manualCuenta) * 0.35) {
      pitidoCuenta();
      manualCuenta--;
    }
    if (manualRestante <= 0) {
      manualTomaActiva = false;
      /* fase 204 · fallback del tToss: el pico de velocidad ASCENDENTE de
       * la mano libre (derivada de off[1] entre frames consecutivos) */
      let tToss = tTossDetectado;
      if (tToss === null && manualClipFrames.length > 2) {
        let mejorV = 0.05;
        for (let j = 1; j < manualClipFrames.length; j++) {
          const vy = (manualClipFrames[j].off[1] -
            manualClipFrames[j - 1].off[1]) /
            Math.max(1e-4, manualClipFrames[j].t - manualClipFrames[j - 1].t);
          if (vy > mejorV) { mejorV = vy; tToss = manualClipFrames[j].t; }
        }
      }
      const clip = {
        id: cat.id,
        take: tomasDeCategoria + 1,
        handedness: domHanded,
        tImpact: null,
        impactPos: null,
        impactVel: null,
        shotSpeedMs: 0,
        /* fase 204 · BLOQUE 3.2 · tToss en los metadatos (serve_*) */
        tToss: (tToss !== null) ? +tToss.toFixed(4) : null,
        frames: manualClipFrames,
      };
      clips.push(clip);
      tomasDeCategoria++;
      pitidoConfirm();
      if (tomasDeCategoria >= cat.tomas) {
        idxCat = (idxCat + 1) % MOCAP_CATEGORIAS.length;
        tomasDeCategoria = 0;
      }
      estado = 'ARMADO';
      manualClipFrames = null;
      panelDibuja();
      hudActualiza();
    }
  }
  function llenaVec(out, pW, qW) {
    out[0] = +(pW.x - cfgMesa.cx).toFixed(4);
    out[1] = +(pW.y - cfgMesa.cy).toFixed(4);
    out[2] = +(pW.z - cfgMesa.cz).toFixed(4);
    out[3] = +qW.x.toFixed(4);
    out[4] = +qW.y.toFixed(4);
    out[5] = +qW.z.toFixed(4);
    out[6] = +qW.w.toFixed(4);
  }

  /* — exportación dual: POST /__mocap_save → descarga — */
  /* — fase 204 · BLOQUE 3.3 · HUD discreto del MODO MATCH —
   * «MoCap Match: X/16» arriba a la derecha (sin estorbar la vista);
   * se crea UNA vez en instala() y se repinta sólo al cambiar datos. */
  function hudActualiza() {
    if (!hudMatch) return;
    const cats = new Set();
    for (let i = 0; i < clips.length; i++) cats.add(clips[i].id);
    hudMatch.textContent = `MoCap Match: ${cats.size}/${MOCAP_CATEGORIAS.length}` +
      (descartes > 0 ? ` · descartados ${descartes}` : '');
  }
  function hudConstruir() {
    try {
      if (document.getElementById('pp_mocap_hud')) return;
      hudMatch = document.createElement('div');
      hudMatch.id = 'pp_mocap_hud';
      hudMatch.style.cssText = 'position:fixed;top:12px;right:14px;' +
        'z-index:9998;padding:6px 12px;background:rgba(8,16,28,0.72);' +
        'color:#9fe8ff;border:1px solid rgba(55,224,255,0.45);' +
        'border-radius:8px;font:500 13px monospace;pointer-events:none';
      document.body.appendChild(hudMatch);
      hudActualiza();
    } catch (eH) { hudMatch = null; /* sin DOM (XR puro) */ }
  }

  /* — fase 204 · BLOQUE 3.3 · cola de eventos REALES del c05 (llena el
   * juego ANTES de vaciar this.events; coste cero sin ?mocap=match) —
   * sólo nos interesan el impacto del jugador y los botes/red/out que
   * resuelven la validez del clip pendiente. */
  function eventosReales(evts) {
    if (!esMatch || !Array.isArray(evts)) return;
    for (let i = 0; i < evts.length; i++) {
      const e = evts[i];
      if (!e || !e.type) continue;
      if (e.type === 'paddle' && e.who === 'player') {
        evBuf.push({ tipo: 'impacto', e });
      } else if (e.type === 'table' || e.type === 'net' ||
          e.type === 'floor' || e.type === 'wall') {
        evBuf.push({ tipo: e.type, e });
      }
    }
  }
  function procesaEventosMatch() {
    const halfL = deps.tableHalfLength || 1.37;
    while (evBuf.length) {
      const item = evBuf.shift();
      const e = item.e;
      if (item.tipo === 'impacto') {
        if (pendiente || (tSesion - tUltimoClip) < 0.8) continue;
        // NUEVO clip pendiente: la ventana [t − 0.55 … + 0.65] ya vive
        // en el ring de 0.60 s (grabación pasiva sin interrumpir)
        tImpact = tSesion;
        grabandoPost = true;
        iPost = 0;
        pendiente = true;
        pendienteBoteValido = false;
        pendienteResuelto = false;
        _clipImpactPos = [+(e.pos.x - cfgMesa.cx).toFixed(4),
          +(e.pos.y - cfgMesa.cy).toFixed(4),
          +(e.pos.z - cfgMesa.cz).toFixed(4)];
        const bv = (e.vel || (deps.game && deps.game.ball &&
          deps.game.ball.vel)) ? (e.vel || deps.game.ball.vel) : null;
        _clipImpactVel = [+(bv ? bv.x : 0).toFixed(4),
          +(bv ? bv.y : 0).toFixed(4), +(bv ? bv.z : 0).toFixed(4)];
        _clipSpeed = e.speed || 0;
        // metadatos para la AUTO-CLASIFICACIÓN (anatómica): lado respecto
        // al HMD, altura sobre el tabla y profundidad red→fondo
        const hpM = headP(deps.game);
        metaImpacto = {
          ladoX: +(e.pos.x - hpM.x).toFixed(4),
          alturaM: +(e.pos.y - (deps.tableTopY ?? 0.76)).toFixed(4),
          profFrac: +(Math.abs(e.pos.z - (deps.tableCenterZ ?? 0)) /
            Math.max(0.001, halfL)).toFixed(4),
          vel: +(e.speed || 0).toFixed(2),
        };
        estado = 'GRABANDO';
      } else if (pendiente && !pendienteResuelto) {
        if (item.tipo === 'table') {
          // bote VÁLIDO = en la mitad del RIVAL (side 'ai' del c05);
          // bote en la mitad propia = fallo
          pendienteBoteValido = (e.side === 'ai');
          pendienteResuelto = true;
        } else if (item.tipo === 'net' || item.tipo === 'floor' ||
            item.tipo === 'wall') {
          pendienteBoteValido = false;   // fallo a la red/out
          pendienteResuelto = true;
        }
      }
    }
  }
  function guardaClipMatch() {
    // cierre en modo match: clasifica por datos de c04 y guarda en SU
    // categoría (el filtro de bote válido ya decidió en cierraClip)
    if (metaImpacto) {
      const idCat = autoClasificarImpacto(metaImpacto, domHanded);
      let iCat = MOCAP_CATEGORIAS.findIndex((c) => c.id === idCat);
      if (iCat < 0) iCat = 0;
      idxCat = iCat;
      // take = nº de tomas ya guardadas de esa categoría + 1
      let tomas = 0;
      for (let i = 0; i < clips.length; i++) {
        if (clips[i].id === idCat) tomas++;
      }
      tomasDeCategoria = tomas;
    }
    cierraClip();
    tUltimoClip = tSesion;
    metaImpacto = null;
  }

  async function exporta() {
    const lib = {
      version: 'mocap_library·fase204',
      handedness: domHanded,
      hz: HZ,
      modo: modoMocap,
      categorias: MOCAP_CATEGORIAS.map((c) => c.id),
      clips,
    };
    const json = JSON.stringify(lib);
    try {
      const r = await fetch('/__mocap_save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: json,
      });
      if (r.ok) {
        pitidoConfirm();
        return { via: 'POST', bytes: json.length };
      }
    } catch (eF) { /* sin endpoint: descarga directa */ }
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mocap_library.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      pitidoConfirm();
      return { via: 'descarga', bytes: json.length };
    } catch (eD) { return null; }
  }

  /* — botón HTML de respaldo (sólo en mocap) — */
  function botonHTML() {
    try {
      if (document.getElementById('pp_mocap_btn')) return;
      const b = document.createElement('button');
      b.id = 'pp_mocap_btn';
      b.textContent = '⬇ mocap_library.json';
      b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;' +
        'padding:10px 16px;background:#0b1524;color:#7dff9a;border:2px solid' +
        '#37e0ff;border-radius:10px;font:600 14px monospace;cursor:pointer';
      b.onclick = () => exporta();
      document.body.appendChild(b);
    } catch (eB) { /* sin DOM (XR puro) */ }
  }

  /* — bucle por frame (RAF propio del grabador; el juego no lo toca) — */
  const evLanza = [];
  function update(dt, game) {
    if (!game || !game.renderer || !game.scene) return;
    tSesion += dt;
    acc += dt;
    // panel 3D flotante (sólo modo LIBRE) + bola del lanzabolas: UNA vez
    if (!esMatch && !panel) panelConstruir(game.scene);
    if (!bolaMesh) asegurarBolaMesh(game.scene);
    asegurarPalaSim();
    // mesa: origen del espacio normalizado
    cfgMesa.cx = deps.tableCenterX !== undefined ? deps.tableCenterX :
      (game.tableCenterX || 0);
    cfgMesa.cy = deps.tableTopY !== undefined ? deps.tableTopY :
      (game.tableTopY || 0.76);
    cfgMesa.cz = deps.tableCenterZ !== undefined ? deps.tableCenterZ :
      (game.tableCenterZ || 0);
    // mando libre → botones
    const gp = leeMandoLibre(game);
    procesaMando(gp);
    /* fase 204 · BLOQUE 3.1 · ANALÓGICOS del mando libre: trigger
     * (botón 0) y grip/squeeze (botón 1), clamp a [0..1] — se escriben
     * en cada frame a 60 Hz redondeados a 2 decimales */
    analogOff.trigger = Math.min(1, Math.max(0,
      gp && gp.buttons[0] ? (+gp.buttons[0].value || 0) : 0));
    analogOff.grip = Math.min(1, Math.max(0,
      gp && gp.buttons[1] ? (+gp.buttons[1].value || 0) : 0));
    /* fase 204 · BLOQUE 3.3 · MODO MATCH: drenar la cola de eventos
     * reales del partido (impactos del jugador + botes/red/out) */
    if (esMatch) procesaEventosMatch();
    // marcos del frame (XR puede no estar vivo aún: respaldos seguros)
    const xr = game.renderer.xr;
    const camQ = (xr && xr.getCamera && xr.getCamera().quaternion) ||
      qTmpA.set(0, 0, 0, 1);
    const domC = deps.getDomPala ? deps.getDomPala() : null;
    const offC = deps.getOffMando ? deps.getOffMando() : null;
    const domQ = domC ? domC.q : camQ;
    const domP = domC ? domC.p : vTmpB.set(0, 1, 1);
    const offQ = offC ? offC.q : camQ;
    const offP = offC ? offC.p : vTmpC.set(signoOff * 0.2, 1, 1.1);
    // muestreo a 60 Hz
    if (acc >= DT) {
      acc -= DT;
      if (manualTomaActiva) {
        grabaManualFrame(camQ, domP, domQ, offP, offQ);
      } else {
        capturaFrame(game, camQ, domP, domQ, offP, offQ);
      }
    }
    // cuenta atrás de la toma manual (pitidos)
    if (manualTomaActiva) {
      // el frame ya contó; los pitidos van en grabaManualFrame
    }
    // lanzabolas con el motor REAL
    if (lanzaActivo && bolaLanza) {
      lanzaT += dt;
      if (lanzaT >= LANZA_PERIOD) {
        lanzaT = 0;
        lanzarBola();
      }
      if (bolaLanza && deps.c05 && palaSim) {
        // la pala del jugador vive donde la pala REAL (deps.getDomPala)
        if (domC) {
          palaSim.pos.copy(domC.palaPos || domC.p);
          palaSim.prev.copy(palaSim.pos);
          if (domC.palaQuat) {
            palaSim.normal.set(0, 0, 1).applyQuaternion(domC.palaQuat);
            palaSim.up.set(0, 1, 0).applyQuaternion(domC.palaQuat);
            palaSim.right.set(1, 0, 0).applyQuaternion(domC.palaQuat);
            palaSim.prevNormal.copy(palaSim.normal);
            palaSim.prevUp.copy(palaSim.up);
            palaSim.prevRight.copy(palaSim.right);
          }
        }
        evLanza.length = 0;
        deps.c05.stepPhysics(dt, bolaLanza, [palaSim], evLanza);
        if (bolaMesh) bolaMesh.position.copy(bolaLanza.pos);
        for (const e of evLanza) {
          if (e.type === 'paddle') {
            // tImpact REAL del motor: fija la ventana y graba el post
            if (!grabandoPost) {
              tImpact = tSesion;
              grabandoPost = true;
              iPost = 0;
              _clipImpactPos = [+(bolaLanza.pos.x - cfgMesa.cx).toFixed(4),
                +(bolaLanza.pos.y - cfgMesa.cy).toFixed(4),
                +(bolaLanza.pos.z - cfgMesa.cz).toFixed(4)];
              _clipImpactVel = [+(bolaLanza.vel.x).toFixed(4),
                +(bolaLanza.vel.y).toFixed(4), +(bolaLanza.vel.z).toFixed(4)];
              _clipSpeed = bolaLanza.vel.length();
              estado = 'GRABANDO';
            }
          }
        }
      }
      if (bolaLanza && bolaLanza.pos.y < 0.05) {
        bolaLanza = null;   // la bola cayó: se prepara la siguiente
        if (bolaMesh) bolaMesh.visible = false;
      }
    }
    // panel a 4 Hz
    panelT += dt;
    if (panelT >= 0.25) {
      panelT = 0;
      panelDibuja();
    }
  }

  function instala() {
    botonHTML();
    if (esMatch) hudConstruir();   // fase 204 · HUD discreto sólo en match
    return { via: esMatch ? 'mocap-match' : 'mocap-activo' };
  }

  return {
    activo: true,
    instala,
    update,
    exporta,
    // acceso para test/arnees (fuera del camino caliente)
    __estado: () => ({ idxCat, tomasDeCategoria, estado, clips: clips.length,
      lanzaActivo, tSesion }),
    __clips: clips,
    __ring: ring,
    __post: post,
    __fuerzaImpacto: (pos, vel, speed) => {
      tImpact = tSesion;
      grabandoPost = true;
      iPost = 0;
      _clipImpactPos = pos;
      _clipImpactVel = vel;
      _clipSpeed = speed;
      estado = 'GRABANDO';
    },
    __siguienteCategoria: () => {
      idxCat = (idxCat + 1) % MOCAP_CATEGORIAS.length;
      tomasDeCategoria = 0;
    },
    __categoriaActiva: () => MOCAP_CATEGORIAS[idxCat],
    __setDeps: (d2) => Object.assign(deps, d2),
    __lanza: () => { lanzaActivo = true; lanzaT = LANZA_PERIOD; },
    /* fase 204 · API del MODO MATCH (el juego llama a __eventosReales
     * antes de vaciar this.events; los arneses fuerzan el flujo) */
    __eventosReales: eventosReales,
    __descartes: () => descartes,
    __hud: () => (hudMatch ? hudMatch.textContent : ''),
    __metaImpacto: () => metaImpacto,
    categorias: MOCAP_CATEGORIAS,
    clanes: null,
    estado: () => estado,
    modo: modoMocap,
  };
}

/* ===================================================================
 * INSTALACIÓN AUTO-GATEADA (patrón PP_AVIK: cero coste sin ?mocap=1)
 * El juego (game.html) NO llama a nada: el módulo espera a
 * window.__PP_GAME (la instancia viva) y se enchufa con su RAF propio.
 * =================================================================== */
export function autoInstalar() {
  let activo = false;
  try {
    activo = typeof location !== 'undefined' &&
      /[?&]mocap=(1|match)/.test(location.search);
  } catch (eL) { activo = false; }
  if (!activo) return null;
  const esperar = () => {
    const game = (typeof window !== 'undefined') ? window.__PP_GAME : null;
    if (!game) {
      setTimeout(esperar, 250);
      return;
    }
    const rec = crearMocapRecorder({
      THREE,
      c04: game.c04 || (game.CCD_LAB && game.CCD_LAB.c04) || null,
      c05: game.c05 || null,
      DIMS: game.DIMS || null,
      tableCenterX: game.tableCenterX,
      tableTopY: game.tableTopY,
      tableCenterZ: game.tableCenterZ,
      tableHalfLength: game.tableHalfLength,
      tableHalfWidth: game.tableHalfWidth,
      handedness: (game.preset && game.preset.handedness) || 'right',
      game,
      gravity: game.gravity,
    });
    rec.instala();
    let last = performance.now();
    const bucle = () => {
      const ahora = performance.now();
      const dt = Math.min(0.05, (ahora - last) / 1000);
      last = ahora;
      rec.update(dt, game);
      requestAnimationFrame(bucle);
    };
    requestAnimationFrame(bucle);
    try { window.__PP_MOCAP = rec; } catch (eW) { /* */ }
  };
  esperar();
  return { esperando: true };
}

/* — el panel se construye en el primer update (game.scene) — */

/* arranque auto (sólo con ?mocap=1|match — el import no cuesta nada sin él) */
if (typeof window !== 'undefined') {
  try { autoInstalar(); } catch (eA) { /* nunca rompe el juego */ }
}
