#!/usr/bin/env node
/* test_mocap · FASE 204 · ARNÉS DEL GRABADOR (Node puro, sin XR)
 * =====================================================================
 * Mide el módulo mocap_recorder.js del dueño SIN XR (imports puros +
 * mock mínimo de game/renderer):
 *   1 · GATE — sin ?mocap=* el módulo es un stub muerto (cero coste);
 *       ?mocap=1 → modo 'libre' · ?mocap=match → modo 'match'.
 *   2 · TAXONOMÍA 16 categorías (fase 204: + react_win · react_miss),
 *       ids únicos y orden literal del dueño.
 *   3 · ESQUEMA JSON — frames con offGrip/offTrigger ∈ [0..1] y
 *       metadatos tToss (null|número ≥ 0) validados.
 *   4 · RECORTE + ESPEJO — la ventana [−0.55, +0.65] conserva los
 *       analógicos por frame y el espejo 180° los mantiene.
 *   5 · AUTO-CLASIFICACIÓN (función pura) — el mapa completo del dueño
 *       por lado/velocidad/altura/profundidad (fh/bh × 11 categorías).
 *   6 · MODO MATCH en vivo — impacto real del jugador + bote VÁLIDO en
 *       la mitad rival → clip guardado en SU categoría; fallo a la red
 *       → DESCARTADO; analógicos y metadatos en los clips.
 *   7 · tTOSS — la caída del gatillo (≥ 0.65 → < 0.35) fija tToss en
 *       los clips serve_*; fallback: el pico de velocidad ascendente.
 *   8 · ANALÓGICOS — offGrip/offTrigger redondeados a 2 decimales en
 *       TODOS los frames (ring, post y manual).
 *
 * Uso: node --no-warnings scripts/test_mocap.mjs
 */

/* location de mentira ANTES del import (el gate lee location.search) */
const MODO_URL = { search: '?mocap=match' };
globalThis.location = MODO_URL;

/* document de mentira (el PANEL del modo libre pinta en un canvas 2D —
 * el arnés Node no tiene DOM: canvas/cxt de mentira sin coste) */
globalThis.document = {
  hidden: true, visibilityState: 'hidden',
  getElementById: () => null,
  createElement: (tag) => {
    if (tag === 'canvas') {
      return { width: 0, height: 0, style: {},
        getContext: () => new Proxy({}, { get: () => () => ({}) }),
        addEventListener() {}, removeEventListener() {},
        setAttribute() {}, appendChild() {} };
    }
    return { style: {}, addEventListener() {}, setAttribute() {},
      appendChild() {}, click() {} };
  },
  body: { appendChild() {} },
  addEventListener() {}, removeEventListener() {},
};

import { fileURLToPath } from 'node:url';
const MODS = (f) => fileURLToPath(new URL(`../CrazyPP/public/modules/${f}`, import.meta.url));

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

/* ── 1 · GATE ──────────────────────────────────────────────────────── */
console.log('\n— 1 · GATE (?mocap=match · ?mocap=1 · sin parámetro)');
const M = await import(MODS('mocap_recorder.js'));
chk(typeof M.crearMocapRecorder === 'function' &&
    typeof M.MOCAP_CATEGORIAS !== 'undefined', 'módulo importado (ESM puro)');
chk(typeof M.autoClasificarImpacto === 'function',
  'autoClasificarImpacto exportada (función pura del dueño)');
{
  const guardado = MODO_URL.search;
  MODO_URL.search = '';
  const stub = M.crearMocapRecorder({ handedness: 'right' });
  chk(stub.activo === false && typeof stub.update === 'function' &&
      stub.categorias.length === 16,
    'sin ?mocap=*: stub MUERTO (activo false · update no-op)');
  MODO_URL.search = '?mocap=1';
  const libre = M.crearMocapRecorder({ handedness: 'right' });
  chk(libre.activo === true && libre.modo === 'libre',
    '?mocap=1 → modo LIBRE (lanzabolas)');
  MODO_URL.search = guardado;
}

/* ── 2 · TAXONOMÍA 16 ──────────────────────────────────────────────── */
console.log('\n— 2 · TAXONOMÍA FIJA de 16 categorías');
const CATS = M.MOCAP_CATEGORIAS;
chk(CATS.length === 16, `16 categorías (${CATS.length})`);
chk(CATS[14] && CATS[14].id === 'react_win' && CATS[14].manual && CATS[14].dur === 2.0,
  '15 react_win · toma manual 2.0 s sin bola');
chk(CATS[15] && CATS[15].id === 'react_miss' && CATS[15].manual && CATS[15].dur === 2.0,
  '16 react_miss · toma manual 2.0 s sin bola');
chk(new Set(CATS.map((c) => c.id)).size === 16, 'ids únicos');
chk(CATS[0].id === 'idle_ready' && CATS[12].id === 'serve_fh' && CATS[13].id === 'serve_bh',
  'orden literal del dueño (idle_ready … serve_fh · serve_bh)');

/* ── mocks compartidos ─────────────────────────────────────────────── */
const mkGame = () => {
  const camQ = { x: 0, y: 0, z: 0, w: 1 };
  return {
    renderer: { xr: { getCamera: () => ({ position: { x: 0.2, y: 1.6, z: 1.2 },
      quaternion: camQ }), getSession: () => null } },
    scene: { add() {} },
    rules: { state: 'rally', scorePlayer: 0, scoreAi: 0 },
    ball: { pos: { x: 0, y: 0.8, z: -2 }, vel: { x: 0, y: 0, z: 0 },
      frozen: false, spin: { set() {} } },
  };
};
const DEPS = () => ({
  THREE: null, c04: null, c05: null, DIMS: { ballRadius: 0.02 },
  tableCenterX: 0, tableTopY: 0.76, tableCenterZ: -1.6,
  tableHalfLength: 1.37, tableHalfWidth: 0.7625,
  handedness: 'right', headP: () => ({ x: 0.2, y: 1.6, z: 1.2 }),
  game: mkGame(), gravity: -9.81,
});
const evPaddle = (x, y, z, speed) => ({
  type: 'paddle', who: 'player', speed,
  pos: { x, y, z, clone() { return { x: this.x, y: this.y, z: this.z }; } },
  vel: { x: 0.1, y: 0.2, z: -4 },
});
const evTable = (side, x, y, z) => ({
  type: 'table', side, speed: 2,
  pos: { x, y, z, clone() { return { x: this.x, y: this.y, z: this.z }; } },
});
const evNet = () => ({ type: 'net', speed: 1, pos: { x: 0, y: 0.8, z: -1.6,
  clone() { return { x: this.x, y: this.y, z: this.z }; } } });

/* ── 3 · ESQUEMA + 4 · RECORTE/ESPEJO ──────────────────────────────── */
console.log('\n— 3 · ESQUEMA JSON (analógicos + tToss validados)');
{
  const lib = {
    version: 'mocap_library·fase204', handedness: 'right',
    clips: [{
      id: 'fh_drive_med', take: 1, handedness: 'right',
      tImpact: 0.55, impactPos: [0, 0, 0], impactVel: [0, 0, -4],
      shotSpeedMs: 4.5, tToss: null,
      frames: [
        { t: 0, head: [0, 0, 0, 0, 0, 0, 1], dom: [0, 0, 0, 0, 0, 0, 1],
          off: [0, 0, 0, 0, 0, 0, 1], offGrip: 0.87, offTrigger: 0.91 },
        { t: 0.5, head: [0, 0, 0, 0, 0, 0, 1], dom: [0, 0, 0, 0, 0, 0, 1],
          off: [0, 0, 0, 0, 0, 0, 1], offGrip: 0.1, offTrigger: 0.05 },
        { t: 0.8, head: [0, 0, 0, 0, 0, 0, 1], dom: [0, 0, 0, 0, 0, 0, 1],
          off: [0, 0, 0, 0, 0, 0, 1], offGrip: 0.05, offTrigger: 0.02 },
      ],
    }],
  };
  chk(M.esquemaErrores(lib).length === 0,
    'esquema válido con analógicos y tToss null');
  lib.clips[0].frames[0].offGrip = 1.4;
  chk(M.esquemaErrores(lib).some((e) => e.includes('offGrip')),
    'offGrip fuera de [0..1] → error');
  lib.clips[0].frames[0].offGrip = 0.87;
  lib.clips[0].tToss = -1;
  chk(M.esquemaErrores(lib).some((e) => e.includes('tToss')),
    'tToss negativo → error');
  lib.clips[0].tToss = 0.3167;
  chk(M.esquemaErrores(lib).length === 0, 'tToss válido (segundos)');
}
console.log('\n— 4 · RECORTE + ESPEJO (analógicos conservados)');
{
  const mkFrame = (t, grip, trig) => ({
    t, head: [t, 0, 0, 0, 0, 0, 1], dom: [0, t, 0, 0, 0, 0, 1],
    off: [0, 0, t, 0, 0, 0, 1], offGrip: grip, offTrigger: trig,
  });
  const ring = [mkFrame(0.0, 0.9, 0.95), mkFrame(0.1, 0.5, 0.5)];
  const post = [mkFrame(0.7, 0.1, 0.05), mkFrame(1.0, 0.05, 0.02)];
  const rec = M.recortarClip(ring, post, 0.55);
  chk(rec && rec.frames.length === 4 && rec.tImpact === 0.55,
    `ventana [−0.55, +0.65]: 4 frames (tImpact ${rec && rec.tImpact})`);
  chk(rec.frames.every((f) => typeof f.offGrip === 'number' &&
      typeof f.offTrigger === 'number'),
    'los 4 frames conservan offGrip/offTrigger');
  const clip = { id: 'fh_drive_med', take: 1, handedness: 'right',
    tImpact: 0.3, impactPos: [0.1, 0.2, 0.3], impactVel: [0, 0, -1],
    shotSpeedMs: 4, frames: rec.frames };
  const esp = M.espejoClip180(clip);
  chk(esp.frames[0].offGrip === 0.9 && esp.frames[3].offTrigger === 0.02 &&
      esp.frames[0].head[0] === -0 && esp.espejadoRival === true,
    'espejo 180°: analógicos intactos · posiciones espejadas · flag');
}

/* ── 5 · AUTO-CLASIFICACIÓN (mapa completo) ─────────────────────────── */
console.log('\n— 5 · AUTO-CLASIFICACIÓN por datos de c04 (mapa del dueño)');
{
  const C = M.autoClasificarImpacto;
  chk(C({ ladoX: 0.3, vel: 2.5, alturaM: 0.1, profFrac: 0.5 }) === 'fh_push_soft',
    'fh · vel 2.5 → fh_push_soft');
  chk(C({ ladoX: 0.3, vel: 4.2, alturaM: 0.15, profFrac: 0.5 }) === 'fh_drive_med',
    'fh · vel 4.2 → fh_drive_med');
  chk(C({ ladoX: 0.3, vel: 6.0, alturaM: 0.15, profFrac: 0.5 }) === 'fh_topspin_fast',
    'fh · vel 6.0 → fh_topspin_fast');
  chk(C({ ladoX: 0.3, vel: 5.5, alturaM: 0.30, profFrac: 0.5 }) === 'fh_smash_high',
    'fh · alta 0.30 + vel 5.5 → fh_smash_high');
  chk(C({ ladoX: -0.3, vel: 2.2, alturaM: 0.12, profFrac: 0.5 }) === 'bh_block_soft',
    'bh · vel 2.2 → bh_block_soft');
  chk(C({ ladoX: -0.3, vel: 4.5, alturaM: 0.15, profFrac: 0.5 }) === 'bh_drive_med',
    'bh · vel 4.5 → bh_drive_med');
  chk(C({ ladoX: -0.3, vel: 6.2, alturaM: 0.15, profFrac: 0.5 }) === 'bh_flick_fast',
    'bh · vel 6.2 → bh_flick_fast');
  chk(C({ ladoX: 0.3, vel: 2.0, alturaM: 0.05, profFrac: 0.30 }) === 'short_fh_lunge',
    'fh · corta+baja → short_fh_lunge');
  chk(C({ ladoX: -0.3, vel: 2.0, alturaM: 0.05, profFrac: 0.30 }) === 'short_bh_lunge',
    'bh · corta+baja → short_bh_lunge');
  chk(C({ ladoX: 0.3, vel: 3.2, alturaM: 0.2, profFrac: 0.90 }) === 'def_fh_back',
    'fh · profunda lenta → def_fh_back');
  chk(C({ ladoX: -0.3, vel: 3.2, alturaM: 0.2, profFrac: 0.90 }) === 'def_bh_back',
    'bh · profunda lenta → def_bh_back');
  chk(C({ ladoX: 0.3, vel: 4.0, alturaM: 0.1, profFrac: 0.5 }, 'left') === 'bh_drive_med',
    'zurdo: el lado se invierte con la lateralidad (vel 4.0 → bh_drive_med)');
}

/* ── 6 · MODO MATCH en vivo (filtro + clasificación) ────────────────── */
console.log('\n— 6 · MODO MATCH · bote válido → clip · fallo → descarte');
{
  const deps = DEPS();
  const game = deps.game;
  const rec = M.crearMocapRecorder(deps);
  chk(rec.activo === true && rec.modo === 'match',
    'grabador en MODO MATCH activo');
  rec.instala();
  // frames de arranque para llenar el ring (0.60 s de previos)
  for (let i = 0; i < 40; i++) rec.update(1 / 60, game);
  // IMPACTO del jugador (vel 4.5 · fh · altura 0.19 · medio) + BOTE VÁLIDO rival
  rec.__eventosReales([evPaddle(0.5, 0.95, -2.0, 4.5)]);
  rec.update(1 / 60, game);
  rec.__eventosReales([evTable('ai', 0.1, 0.78, -2.4)]);
  rec.update(1 / 60, game);
  for (let i = 0; i < 50; i++) rec.update(1 / 60, game);   // cerrar la ventana
  chk(rec.__clips.length === 1,
    `bote VÁLIDO → 1 clip guardado (${rec.__clips.length})`);
  chk(rec.__clips[0] && rec.__clips[0].id === 'fh_drive_med',
    `auto-clasificado en SU categoría: ${rec.__clips[0] && rec.__clips[0].id}`);
  chk(rec.__clips[0].frames.length >= 20 &&
      rec.__clips[0].frames.every((f) => typeof f.offGrip === 'number'),
    `clip con ${rec.__clips[0].frames.length} frames a 60 Hz y analógicos`);
  chk(rec.__descartes() === 0, 'descartes: 0');
  // espera el REFRRACTARIO (0.8 s entre clips del dueño)
  for (let i = 0; i < 60; i++) rec.update(1 / 60, game);
  // IMPACTO a la RED → DESCARTADO
  rec.__eventosReales([evPaddle(0.4, 0.9, -2.0, 3.5)]);
  rec.update(1 / 60, game);
  rec.__eventosReales([evNet()]);
  rec.update(1 / 60, game);
  for (let i = 0; i < 50; i++) rec.update(1 / 60, game);
  chk(rec.__clips.length === 1 && rec.__descartes() === 1,
    `fallo a la red → DESCARTADO (clips ${rec.__clips.length} · descartes ${rec.__descartes()})`);
  // espera el REFRRACTARIO otra vez
  for (let i = 0; i < 60; i++) rec.update(1 / 60, game);
  // IMPACTO con bote en la MITAD PROPIA → DESCARTADO
  rec.__eventosReales([evPaddle(0.4, 0.9, -2.0, 3.0)]);
  rec.update(1 / 60, game);
  rec.__eventosReales([evTable('player', 0.1, 0.78, -1.0)]);
  rec.update(1 / 60, game);
  for (let i = 0; i < 50; i++) rec.update(1 / 60, game);
  chk(rec.__clips.length === 1 && rec.__descartes() === 2,
    `bote en la mitad propia → DESCARTADO (descartes ${rec.__descartes()})`);
  // el export dual mantiene el esquema
  chk(rec.__clips.every((c) => M.esquemaErrores({ version: 'x',
    handedness: 'right', clips: [c] }).length === 0),
    'los clips del vivo pasan el esquema del dueño');
  chk(typeof rec.__hud() === 'string', 'HUD del match disponible (texto)');
}

/* ── 7 · tTOSS + 8 · ANALÓGICOS (toma manual serve_fh) ──────────────── */
console.log('\n— 7 · tTOSS (caída del gatillo) · 8 · ANALÓGICOS por frame');
{
  const deps = DEPS();
  const game = deps.game;
  // mando libre REAL: botones con valores analógicos (diestro → 'left')
  const gp = {
    buttons: [
      { pressed: true, value: 0.90 },   // 0 · trigger
      { pressed: true, value: 0.88 },   // 1 · grip/squeeze
      {}, {}, { pressed: false }, { pressed: false },
    ],
  };
  game.renderer.xr.getSession = () =>
    ({ inputSources: [{ handedness: 'left', gamepad: gp }] });
  const rec = M.crearMocapRecorder(deps);
  chk(rec.modo === 'match', 'grabador match (reutilizable para tomas manuales)');
  rec.instala();
  // navegar a serve_fh (índice 12)
  for (let i = 0; i < 12; i++) rec.__siguienteCategoria();
  chk(rec.__categoriaActiva().id === 'serve_fh', 'categoría activa: serve_fh');
  rec.update(1 / 60, game);
  // gatillo PULSADO → inicia la toma manual
  rec.update(1 / 60, game);
  chk(rec.estado() === 'GRABANDO', 'trigger → toma manual GRABANDO (cuenta atrás)');
  // SOLTAR el gatillo (0.90 → 0.10: cae por debajo de 0.35 tras ≥ 0.65)
  gp.buttons[0].pressed = false; gp.buttons[0].value = 0.10;
  gp.buttons[1].pressed = false; gp.buttons[1].value = 0.12;
  // grabar 2.0 s a 60 Hz
  for (let i = 0; i < 132; i++) rec.update(1 / 60, game);
  const clips = rec.__clips;
  chk(clips.length === 1 && clips[0].id === 'serve_fh',
    `toma manual serve_fh cerrada a 2.0 s (${clips.length} clip)`);
  const clip = clips[0];
  chk(clip.frames.length >= 110,
    `${clip.frames.length} frames grabados a 60 Hz (≥ 110)`);
  chk(typeof clip.tToss === 'number' && clip.tToss > 0 && clip.tToss < 2.0,
    `tToss detectado por la CAÍDA del gatillo: ${clip.tToss} s ∈ (0, 2.0)`);
  const tFrameToss = clip.frames.find((f) => Math.abs(f.t - clip.tToss) < 0.0083);
  chk(tFrameToss && tFrameToss.offTrigger < 0.35,
    `el frame del tToss tiene el gatillo SOLTADO (${tFrameToss && tFrameToss.offTrigger})`);
  chk(clip.frames.every((f) => typeof f.offGrip === 'number' &&
      typeof f.offTrigger === 'number' &&
      f.offGrip >= 0 && f.offGrip <= 1),
    'TODOS los frames con offGrip/offTrigger ∈ [0..1]');
  chk(clip.frames.some((f) => f.offGrip >= 0.6) &&
      clip.frames.some((f) => f.offGrip <= 0.2),
    'los analógicos CAPTURAN la sujeción y la apertura');
  chk(M.esquemaErrores({ version: 'x', handedness: 'right',
    clips: [clip] }).length === 0, 'el clip manual pasa el esquema');
}


/* ══════════════════════════════════════════════════════════════════════
 * FASE 203 RESTAURADO (secciones 9-12) · export dual /__mocap_save +
 * descarga · ring buffer 0.60 s · esquema NEGATIVO · navegación/HUD.
 * Los asserts del arnés original (51 chk · v3.10.0) que el rewrite de
 * FASE 204 había soltado, vueltos contra el módulo ACTUAL.
 * ══════════════════════════════════════════════════════════════════════ */

/* ── 9 · EXPORT DUAL (POST /__mocap_save + descarga) ────────────────── */
console.log('\n— 9 · EXPORT DUAL · POST /__mocap_save y descarga de respaldo');
{
  const deps = DEPS();
  MODO_URL.search = '?mocap=1';
  const rec = M.crearMocapRecorder(deps);
  rec.instala();
  MODO_URL.search = '?mocap=match';
  // navegar a una categoría de RALLY (impactPos/impactVel exigidos) y
  // forzar 1 toma para tener contenido en la biblioteca
  for (let i = 0; i < 16 && rec.__categoriaActiva().id !== 'fh_drive_med';
      i++) rec.__siguienteCategoria();
  for (let i = 0; i < 40; i++) rec.update(1 / 60, deps.game);
  rec.__fuerzaImpacto([0.3, 0.95, -2.0], [0, 0.2, -4], 4.2);
  for (let i = 0; i < 50; i++) rec.update(1 / 60, deps.game);
  chk(rec.__clips.length >= 1 &&
      rec.__clips[0].id === 'fh_drive_med',
    `biblioteca con 1 clip de rally para exportar (${rec.__clips.length} · ${rec.__clips[0].id})`);
  // POST feliz: el endpoint existe → via 'POST' con bytes
  let postBody = null, postUrl = null;
  globalThis.fetch = async (url, opts) => {
    postUrl = url; postBody = opts && opts.body;
    return { ok: true };
  };
  const r1 = await rec.exporta();
  chk(r1 && r1.via === 'POST' && r1.bytes > 200,
    `POST /__mocap_save: via=${r1 && r1.via} · ${r1 && r1.bytes} B`);
  chk(postUrl === '/__mocap_save' && typeof postBody === 'string' &&
      postBody.includes('"mocap_library'),
    'el POST lleva el JSON de la biblioteca (version mocap_library)');
  const libPost = JSON.parse(postBody);
  chk(Array.isArray(libPost.categorias) && libPost.categorias.length === 16 &&
      libPost.hz === 60 && typeof libPost.modo === 'string',
    'el JSON exportado lleva categorías (16) · hz 60 · modo');
  chk(M.esquemaErrores(libPost).length === 0,
    'la biblioteca EXPORTADA pasa el esquema completo');
  // endpoint ausente → DESCARGA directa (Blob + anchor click)
  globalThis.fetch = async () => { throw new Error('sin endpoint'); };
  let descargaNombre = null, clicks = 0;
  const creaPrevio = globalThis.document.createElement;
  globalThis.document.createElement = (tag) => {
    if (tag === 'a') {
      return { tag, style: {},
        set download(v) { descargaNombre = v; },
        get download() { return descargaNombre; },
        click() { clicks++; } };
    }
    return creaPrevio(tag);
  };
  globalThis.URL.createObjectURL = () => 'blob:mock';
  globalThis.URL.revokeObjectURL = () => {};
  const r2 = await rec.exporta();
  globalThis.document.createElement = creaPrevio;
  chk(r2 && r2.via === 'descarga' && r2.bytes > 200 && clicks === 1 &&
      descargaNombre === 'mocap_library.json',
    `sin endpoint → DESCARGA directa: mocap_library.json (${r2 && r2.bytes} B · 1 click)`);
}

/* ── 10 · RING BUFFER 0.60 s a 60 Hz ────────────────────────────────── */
console.log('\n— 10 · RING BUFFER de previos: 0.60 s exactos a 60 Hz');
{
  const deps = DEPS();
  MODO_URL.search = '?mocap=1';
  const rec = M.crearMocapRecorder(deps);
  rec.instala();
  MODO_URL.search = '?mocap=match';
  for (let i = 0; i < 120; i++) rec.update(1 / 60, deps.game);
  chk(rec.__ring.length === 36,
    `ring de previos = 36 frames (0.60 s × 60 Hz — ${rec.__ring.length})`);
  chk(rec.__ring.every((f) => typeof f.t === 'number') &&
      rec.__ring[0].t >= 0,
    'los frames del ring llevan t de sesión válido');
  chk(rec.__post.length === Math.ceil(0.65 * 60) + 4,
    `post = 43 frames (0.65 s de follow-through + 4 de margen — ${rec.__post.length})`);
  // el estado interno expone el contador de sesión (tiempo real)
  chk(rec.__estado().tSesion > 1.5,
    `sesión acumulada t=${rec.__estado().tSesion.toFixed(2)} s (120 frames a 60 Hz)`);
}

/* ── 11 · ESQUEMA NEGATIVO (validaciones del dueño) ─────────────────── */
console.log('\n— 11 · ESQUEMA NEGATIVO · id/take/handedness/frames/cuaternion');
{
  const base = { version: 'v', handedness: 'right', clips: [{
    id: 'fh_drive_med', take: 1, handedness: 'right', tImpact: 0.5,
    impactPos: [0, 0, 0], impactVel: [0, 0, -1], shotSpeedMs: 4,
    frames: [
      { t: 0, head: [0, 0, 0, 0, 0, 0, 1], dom: [0, 0, 0, 0, 0, 0, 1],
        off: [0, 0, 0, 0, 0, 0, 1] },
      { t: 0.3, head: [0, 0, 0, 0, 0, 0, 1], dom: [0, 0, 0, 0, 0, 0, 1],
        off: [0, 0, 0, 0, 0, 0, 1] },
    ] }] };
  const roto = (mut) => {
    const lib = JSON.parse(JSON.stringify(base));
    mut(lib);
    return M.esquemaErrores(lib);
  };
  chk(roto((l) => { l.clips[0].id = 'categoria_inventada'; })
        .some((e) => e.includes('id inválido')),
    'id fuera de la taxonomía → error');
  chk(roto((l) => { l.clips[0].take = 0; }).some((e) => e.includes('take')),
    'take < 1 → error');
  chk(roto((l) => { l.handedness = 'x'; }).some((e) => e.includes('handedness')),
    'handedness inválido → error');
  chk(roto((l) => { l.clips[0].frames = l.clips[0].frames.slice(0, 1); })
        .some((e) => e.includes('frames')),
    'clip con < 2 frames → error');
  chk(roto((l) => { l.clips[0].frames[0].head = [0, 0, 0, 0, 0, 1]; })
        .some((e) => e.includes('head')),
    'cuaternión de 6 componentes → error');
  chk(roto((l) => { delete l.clips[0].tImpact; }).some((e) => e.includes('tImpact')),
    'tImpact ausente en clip de rally → error');
  // los clips MANUALES (tImpact null) son válidos SIN impactPos/impactVel
  const manual = JSON.parse(JSON.stringify(base));
  manual.clips[0].id = 'idle_ready';
  manual.clips[0].tImpact = null;
  manual.clips[0].impactPos = null;
  manual.clips[0].impactVel = null;
  chk(M.esquemaErrores(manual).length === 0,
    'clip MANUAL (tImpact null · impactos null) pasa el esquema');
}

/* ── 12 · NAVEGACIÓN circular + HUD «MoCap Match: X/16» ─────────────── */
console.log('\n— 12 · NAVEGACIÓN de categorías (circular) + HUD del match');
{
  const deps = DEPS();
  const rec = M.crearMocapRecorder(deps);
  rec.instala();
  const ini = rec.__categoriaActiva().id;
  for (let i = 0; i < 16; i++) rec.__siguienteCategoria();
  chk(rec.__categoriaActiva().id === ini,
    `16 pasos de categoría = vuelta completa (${ini} → ${rec.__categoriaActiva().id})`);
  rec.__siguienteCategoria();
  chk(rec.__estado().tomasDeCategoria === 0,
    'al cambiar de categoría el contador de tomas se reinicia');
  // el HUD del match con el formato del dueño
  const deps2 = DEPS();
  const rec2 = M.crearMocapRecorder(deps2);
  rec2.instala();
  const hud = rec2.__hud();
  chk(typeof hud === 'string' && hud.includes('MoCap Match:') &&
      hud.includes('/16'),
    `HUD del match con el formato del dueño: «${hud.slice(0, 40)}…»`);
  // el modo libre expone el lanzabolas (__lanza) sin coste en match
  MODO_URL.search = '?mocap=1';
  const rec3 = M.crearMocapRecorder(DEPS());
  rec3.__lanza();
  chk(rec3.__estado().lanzaActivo === true,
    'modo LIBRE · __lanza activa el lanzabolas (FASE 203 intacta)');
  MODO_URL.search = '?mocap=match';
}

console.log(`\n═══ RESULTADO · test_mocap (FASE 204): ${ok} ok · ${fails} fallos ═══`);
process.exit(fails ? 1 : 0);
