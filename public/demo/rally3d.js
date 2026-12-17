/* =====================================================================
 * EMBUDO1 · CRAZY RALLY 3D · v3 «PRÓLOGO» (rama embudo1 · NO mergeable
 * hasta validarla el dueño)
 * ---------------------------------------------------------------------
 * REVÁLIDAS DEL DUEÑO que motivan esta v3:
 *   «solo se ve un trozo pequeño del campo y así no se puede jugar»
 *   «por dios esos círculos con palas de ping pong… tenemos un modelo
 *    glb de pala que puedes usar»
 *   «que la mesa y las raquetas se vean en perspectiva cenital pero que
 *    parezcan 3d · necesitamos más atracción y espectacularidad»
 * Respuesta v3:
 *   1 · ESCENA 3D REAL (three.js vendido en local, CERO red externa):
 *       mesa ITTF completa con patas, red con altura real, sombras,
 *       perspectiva CENITAL INCLINADA — la mesa SIEMPRE entera de borde
 *       a borde, en PC y móvil (ajuste de cámara por aspect ratio).
 *   2 · PALA REAL del dueño: public/assets/pala/pala_pro.glb (goma +
 *       carbono), cargada con GLTFLoader · tintadas roja (jugador) y
 *       azul (CPU) · MEGA las agranda · CLON lanza fantasmas.
 *   3 · BUG FIX: NUNCA se pinta «undefined» (txtSeguro + registro de
 *       banners vistos para la sonda de regresión).
 *   4 · ESPECTÁCULO: arena nocturna con focos volumétricos que barren,
 *       público chispeante, rejilla de suelo que late con el rally,
 *       estela y halo de bola, chispas 3D, ondas de choque, portales,
 *       rayos, cristales de criptonita, confeti, slow-mo al punto,
 *       zoom-punch y shake de cámara, banner cinematográfico.
 *   5 · MODO ATRACCIÓN: la mesa juega sola CPU vs CPU tras el menú.
 *
 * SE CONSERVA INTACTO EL CONTRATO:
 *   · window.__RALLY (version/estado/gancho/teleEventos) — sondas
 *   · telemetría pp_tele {e,t,v,sid} batch único, eventos demo_*
 *   · los 16 PODERES REALES (PODERES_PALA + ARCANO_CFG, duraciones exactas)
 *   · QR/CTA a producción · CERO peticiones de red externas
 *   · REC1: dt clamp 50 ms · física try/catch por tick · audio jamás rompe
 *   · main/pages intactas matemáticamente (qa_version / GOLDEN sin tocar)
 * ===================================================================== */
/* three.js vendido en LOCAL (cero red externa) · GLTFLoader para la pala GLB */
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

(function () {
'use strict';

/* =====================================================================
 * 1 · CATÁLOGO REAL DE PODERES (PODERES_PALA de c12_pingponggame.js:33013
 *     + ARCANO_CFG.ventanas de c02_cfg_escena.js:903 — duraciones EXACTAS)
 *     png = la insignia circular 256×256 del dueño (assets/externos).
 *     color = color de viñeta/aura/luces de la escena 3D.
 * ===================================================================== */
var PODERES = [
  { id: 'mega',      png: '../assets/externos/poder_05.png', dur: 15,
    es: 'MEGA PALA',         en: 'MEGA PADDLE',        color: '#e8b03a' },
  { id: 'efecto',    png: '../assets/externos/poder_01.png', dur: 10,
    es: 'SÚPER EFECTO',      en: 'SUPER SPIN',         color: '#35e0ff' },
  { id: 'iman',      png: '../assets/externos/poder_07.png', dur: 10,
    es: 'SÚPER IMÁN',        en: 'SUPER MAGNET',       color: '#7fb1ff' },
  { id: 'portal',    png: '../assets/externos/poder_10.png', dur: 8,
    es: 'SÚPER PORTAL',      en: 'SUPER PORTAL',       color: '#c17fff' },
  { id: 'clon',      png: '../assets/externos/poder_28.png', dur: 10,
    es: 'SÚPER CLONACIÓN',   en: 'SUPER CLONE',        color: '#7fd4ff' },
  { id: 'red',       png: '../assets/externos/poder_29.png', dur: 10,
    es: 'SÚPER RED',         en: 'SUPER NET',          color: '#dbe7f5' },
  { id: 'elec',      png: '../assets/externos/poder_32.png', dur: 10,
    es: 'SÚPER ELECTRICIDAD', en: 'SUPER ELECTRICITY', color: '#ffe97a' },
  { id: 'fenix',     png: '../assets/externos/poder_37.png', dur: 10,
    es: 'SÚPER FÉNIX',       en: 'SUPER PHOENIX',      color: '#ff8c3a' },
  { id: 'crono',     png: '../assets/externos/poder_40.png', dur: 10,
    es: 'SÚPER CRONO',       en: 'SUPER CHRONO',       color: '#b9f5ff' },
  { id: 'oscuridad', png: '../assets/externos/poder_43.png', dur: 20,
    es: 'SÚPER OSCURIDAD',   en: 'SUPER DARKNESS',     color: '#3a2f4d' },
  { id: 'prisma',    png: '../assets/externos/poder_46.png', dur: 10,
    es: 'SÚPER PRISMA',      en: 'SUPER PRISM',        color: '#ff6bd6' },
  { id: 'onda',      png: '../assets/externos/poder_49.png', dur: 10,
    es: 'ONDA DE CHOQUE',    en: 'SHOCKWAVE',          color: '#8fd0ff' },
  { id: 'salva',     png: '../assets/externos/poder_52.png', dur: 10,
    es: 'SALVAVIDAS',        en: 'LIFE SAVER',         color: '#ffd479' },
  { id: 'ancla',     png: '../assets/externos/poder_55.png', dur: 10,
    es: 'SÚPER ANCLA',       en: 'SUPER ANCHOR',       color: '#9aa7bd' },
  { id: 'bolaloca',  png: '../assets/externos/poder_58.png', dur: 10,
    es: 'BOLA LOCA',         en: 'CRAZY BALL',         color: '#ff5fd0' },
  { id: 'cripto',    png: '../assets/externos/poder_61.png', dur: 12,
    es: 'SÚPER CRIPTONITA',  en: 'SUPER CRYPTONITE',   color: '#7fff9e' },
];
function poderPor(id) {
  for (var i = 0; i < PODERES.length; i++) if (PODERES[i].id === id) return PODERES[i];
  return PODERES[0];
}

/* =====================================================================
 * 2 · i18n MÍNIMO ES/EN
 * ===================================================================== */
var ES = (navigator.language || 'es').toLowerCase().indexOf('en') !== 0;
var T = {
  tuServicio:   ES ? 'TU SERVICIO · CLIC PARA SACAR' : 'YOUR SERVE · TAP TO SERVE',
  sacaCPU:      ES ? 'SACA LA CPU…' : 'CPU SERVING…',
  rally:        'RALLY',
  golpeos:      ES ? 'GOLPEOS' : 'HITS',
  poder:        ES ? 'SUPERPODER' : 'SUPERPOWER',
  juega:        ES ? 'JUGAR' : 'PLAY',
  revancha:     ES ? 'REVANCHA' : 'REMATCH',
  victoria:     ES ? '¡VICTORIA!' : 'YOU WIN!',
  derrota:      ES ? '¡DERROTA!' : 'YOU LOSE!',
  // motivos del punto (los del árbitro de la casa)
  fuera:        ES ? '¡FUERA!' : 'OUT!',
  red:          ES ? '¡A LA RED!' : 'INTO THE NET!',
  doble:        ES ? '¡DOBLE BOTE!' : 'DOUBLE BOUNCE!',
  nolego:       ES ? '¡NO LLEGÓ!' : 'TOO SLOW!',
  rayo:         ES ? '¡RAYO DIRECTO!' : 'DIRECT HIT!',
  clonSalva:    ES ? '¡EL CLON TE SALVA!' : 'CLONE SAVE!',
  salvaTxt:     ES ? '¡SALVAVIDAS!' : 'LIFE SAVER!',
  anclaBloq:    ES ? '¡ANCLA BLOQUEA!' : 'ANCHOR BLOCKS IT!',
  cristal:      ES ? '¡CRISTAL ROTO!' : 'CRYSTAL SHATTERED!',
  aturdido:     ES ? '¡ATURDIDO!' : 'STUNNED!',
  portalTxt:    ES ? '¡PORTAL!' : 'PORTAL!',
  mp:           ES ? '¡PUNTO DE PARTIDA!' : 'MATCH POINT!',
  caliente:     ES ? '¡RALLY CALIENTE!' : 'RALLY HEATING UP!',
  infernal:     ES ? '¡RALLY INFERNAL!' : 'INFERNO RALLY!',
  legendario:   ES ? '¡RALLY LEGENDARIO!' : 'LEGENDARY RALLY!',
  finStats:     function (g, rl, pw) {
    return ES ? ('Golpeos: ' + g + ' · Rally más largo: ' + rl + ' · Poderes usados: ' + pw)
              : ('Hits: ' + g + ' · Longest rally: ' + rl + ' · Powers used: ' + pw);
  },
};

/* — v3 · ANTIBUG «UNDEFINED»: ningún texto llega a pantalla sin seguro.
 *   (el dueño vio UNDEFINED en la v1: motivo sin etiqueta) — */
function txtSeguro(v, alt) {
  if (typeof v === 'string' && v.length && v.toLowerCase() !== 'undefined' && v !== 'null') return v;
  return alt || (ES ? '¡GOLPAZO!' : 'WHAT A HIT!');
}
function motivoTxt(motivo) {
  return txtSeguro(T[motivo], ES ? '¡PUNTO!' : 'POINT!');
}

/* — lemas del MENÚ (rotan) y AVISOS de televenda en partida — */
var LEMAS = ES ? [
  'La mesa 3D juega sola… IMAGINA ESTO EN VR',
  'La PALA REAL del juego · goma y carbono · en tu pantalla',
  '16 SUPERPODERES reales del juego VR · gratis',
  'Esto es el 10% · el 90% se siente CON EL CUERPO en VR',
  'Sin visor · sin descargas · 1 minuto y ya juegas',
] : [
  'The 3D table plays by itself… NOW IMAGINE IT IN VR',
  'The REAL paddle of the game · rubber & carbon · on screen',
  '16 REAL superpowers from the VR game · free',
  'This is the 10% · the 90% you FEEL in your body in VR',
  'No headset · no downloads · 1 minute to play',
];
var TEASERS = ES ? [
  'Esto en VR se siente en el brazo, no en el ratón',
  'Los 16 poderes existen DE VERDAD en el VR',
  'Física real de ping pong · no es un truco de vídeo',
  'Gratis en Meta Quest · sin instalar nada',
  'En VR la mesa es un SALÓN ENTERO a tu alrededor',
  '¿A que engancha? El VR es OTRA DIMENSIÓN',
] : [
  'In VR you feel it in your arm, not your mouse',
  'The 16 powers REALLY exist in VR',
  'Real ping pong physics · not a video trick',
  'Free on Meta Quest · nothing to install',
  'In VR the table is a WHOLE HALL around you',
  'Hooked? VR is ANOTHER DIMENSION',
];

/* =====================================================================
 * 3 · TELEMETRÍA pp_tele (contrato EXACTO de __PP_TELE · c00:4118)
 *     · evento: { e, t: Date.now(), v, sid, ...datos }
 *     · lote: ARRAY JSON plano por sendBeacon text/plain o fetch no-cors
 *     · opt-out: localStorage 'pp_tele' === '0'
 *     · BATCH ÚNICO al fin de la partida + pagehide/ocultar
 *     · el MODO ATRACCIÓN no telemetriza (solo la partida real).
 * ===================================================================== */
var VERSION = 'embudo1-demo3';
var TELE = (function () {
  var sid = Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36).slice(-4);
  var cola = [];
  var encendido = true;
  try { encendido = localStorage.getItem('pp_tele') !== '0'; } catch (e1) { /* sin storage */ }
  var ep = '';
  try {
    ep = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
      ? '/api/telemetria'
      : 'https://crazypp-tele.escala3dcorreoia.workers.dev/api/tele';
  } catch (e2) { /* sin location (raro) */ }
  function ev(nombre, datos) {
    if (!encendido) return;
    var e = { e: String(nombre), t: Date.now(), v: VERSION, sid: sid };
    if (datos) for (var k in datos) if (Object.prototype.hasOwnProperty.call(datos, k)) e[k] = datos[k];
    cola.push(e);
    if (cola.length > 60) cola.splice(0, cola.length - 60);   // tope del juego (MAXQ)
  }
  function flush() {
    if (!encendido || !cola.length) return 0;
    var n = cola.length;
    var lote = JSON.stringify(cola);
    cola = [];
    try {
      if (navigator.sendBeacon &&
          navigator.sendBeacon(ep, new Blob([lote], { type: 'text/plain;charset=UTF-8' }))) {
        return n;
      }
      fetch(ep, {
        method: 'POST', keepalive: true, mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: lote,
      }).catch(function () { /* el demo no reintenta: batch único honesto */ });
      return n;
    } catch (e3) { cola = lote ? [] : cola; return 0; }
  }
  try {
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flush();
    });
  } catch (e4) { /* entornos sin DOM */ }
  return { ev: ev, flush: flush, cola: function () { return cola; } };
})();

/* =====================================================================
 * 4 · CONSTANTES DE MUNDO Y ESTADO
 *     Mundo 3D: x lateral (± = izquierda/derecha) · y ALTURA (m) ·
 *     z profundidad (+z lado del JUGADOR, −z lado CPU) — la cámara mira
 *     desde arriba/atrás del jugador (cenital inclinada).
 * ===================================================================== */
var MESA_W = 1.525, MESA_L = 2.74;      // mesa reglamentaria ITTF (m)
var MESA_HW = MESA_W / 2, MESA_HL = MESA_L / 2;
var RED_H = 0.1525;                     // altura reglamentaria de la red
var G = 9.8;                            // gravedad del eje de ALTURA (m/s²)
var K_MAGNUS = 0.42;                    // deriva lateral por unidad de spin
var BOLA_R = 0.042;                     // radio visual de la bola (m)
var PALA_R = 0.16;                      // radio visual de la pala (m)
var HIT_R = 0.34;                       // radio de asistencia de golpeo (m)
var CPU_Y = -1.72;                      // línea de la pala CPU (z del mundo 3D)
var PALA_HOVER = 0.85;                  // altura a la que flota la pala (m)
var PALA_X_MAX = 1.02;                  // límite lateral del jugador (mesa completa)
var PALA_Z_MIN = 0.18, PALA_Z_MAX = 1.85;
var GANA_A = 7, VENTAJA = 2, TECHO = 15;
var PODER_META = 1.0, LLENADO = 0.13, LLENADO_RALLY_LARGO = 0.05;
var RUTA_PALA = '../assets/pala/pala_pro.glb';   // pala REAL del dueño (GLB)

// — estado Three.js (llena init3D; la lógica corre SIEMPRE, con o sin GPU)
var R3 = { ok: false, listo: false, palaCargada: false };

// Estado de la PARTIDA (F de «frame/estado vivo» — sin clases, dato manda)
var F = null;
function estadoFresco() {
  return {
    fase: 'menu',            // menu | cuenta | servicio | vuelo | punto | fin
    auto: true,              // MODO ATRACCIÓN: la mesa juega sola (v2)
    mj: 0, mc: 0,            // marcador jugador · CPU
    servidor: 'jugador',     // alterna cada 2 puntos
    debeDevolver: 'jugador', // quién puede golpear tras el último bote
    lastHitter: null,
    botesRival: 0,           // botes en el lado del que debe devolver
    golpeos: 0, rallyGolpeos: 0, rallyMax: 0,
    barra: { jugador: 0, cpu: 0 },
    activo: { jugador: null, cpu: null },   // {id, t0, tFin, ...flags}
    salvaUsada: false,
    cpuStun: false,          // ONDA DE CHOQUE aturdió a la CPU (1 devolución)
    portalT: 0, portalHecho: false, portalDe: null,
    elecT: 0,                // próximo rayo
    locaT: 0, locaVolteo: 0, // deriva de la BOLA LOCA
    bolax: 0, bolay: 0.9, bolavx: 0, bolavy: 0,   // bola (x lateral, y profunda)
    bolah: 0.1, bolavh: 0, bolaSpin: 0,           // h = altura real (m)
    trail: [], cristales: [], rayos: [], portales: [], ondas: [], partes: [],
    flashes: [],             // destellos de impacto
    banner: null,            // {txt, color, t0, dur, png}
    bannersVistos: [],       // v3: registro para la sonda antibug UNDEFINED
    shake: 0,
    slowmoT0: -9999,         // slow-mo al punto
    zoomT0: -9999,           // zoom-punch
    hitT: -9999,             // swing/squash al golpear
    hitQuien: null,
    vigneta: null,           // {color, t0}
    cuenta: null,            // cuenta atrás 3-2-1 {n, t0}
    autoPoderT: 0,           // próximo poder del modo atracción
    mpDicho: false,          // PUNTO DE PARTIDA ya anunciado
    comboDicho: {},          // hitos de rally ya celebrados
    t0Partida: 0, poderesUsados: 0,
    cpuX: 0, cpuVX: 0,
    palax: 0, palay: 1.55, palavx: 0, palavy: 0,  // pala del jugador (m/s)
    guia: null,              // PRISMA: {x0,y0,x1,y1,t0}
    hueLoca: 0,
    audio: true,
  };
}

/* — utilidades — */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function azar(a, b) { return a + Math.random() * (b - a); }
function ahoraMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

/* =====================================================================
 * 5 · AUDIO SINTÉTICO (WebAudio, cero assets)
 *     · AC nace SOLO con el primer gesto del usuario (política autoplay)
 *     · el audio JAMÁS rompe el juego (lección de la casa)
 *     · golpe con tono que sube con el rally · arpegios · barridos
 * ===================================================================== */
var AC = null;
function ensureAudio() {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC && AC.state === 'suspended') AC.resume();
  } catch (eAu0) { AC = null; }
}
function tono(f0, f1, dur, tipoOnda, vol, retraso) {
  if (!AC) return;
  var t = AC.currentTime + (retraso || 0);
  var o = AC.createOscillator(), g = AC.createGain();
  o.type = tipoOnda || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function ruido(dur, vol, fCorte) {
  if (!AC) return;
  var t = AC.currentTime;
  var n = Math.floor(AC.sampleRate * dur);
  var buf = AC.createBuffer(1, n, AC.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  var src = AC.createBufferSource(); src.buffer = buf;
  var fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = fCorte || 1200;
  var g = AC.createGain(); g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(AC.destination);
  src.start(t);
}
function sonido(tipo) {
  try {
    if (!F || !F.audio || !AC) return;
    var combo = clamp(F.rallyGolpeos, 0, 14);
    if (tipo === 'bote') { tono(170, 150, 0.05, 'sine', 0.09); }
    else if (tipo === 'golpe') { tono(300 + combo * 26, (300 + combo * 26) * 0.7, 0.06, 'triangle', 0.12); ruido(0.04, 0.05, 2600); }
    else if (tipo === 'puntoMas') { tono(523, 523, 0.09, 'triangle', 0.10); tono(659, 659, 0.09, 'triangle', 0.10, 0.07); tono(784, 784, 0.14, 'triangle', 0.11, 0.14); }
    else if (tipo === 'puntoMenos') { tono(330, 330, 0.09, 'sine', 0.09); tono(262, 262, 0.09, 'sine', 0.09, 0.07); tono(196, 196, 0.14, 'sine', 0.09, 0.14); }
    else if (tipo === 'punto') { tono(240, 144, 0.16, 'sine', 0.11); }
    else if (tipo === 'poder') { tono(180, 720, 0.25, 'sawtooth', 0.07); tono(90, 360, 0.25, 'square', 0.05); ruido(0.22, 0.06, 2200); }
    else if (tipo === 'rayo') { ruido(0.18, 0.13, 3800); tono(85, 60, 0.2, 'square', 0.10); }
    else if (tipo === 'red') { tono(130, 90, 0.12, 'square', 0.08); }
    else if (tipo === 'combo') { tono(660, 880, 0.08, 'square', 0.06); tono(880, 1175, 0.10, 'square', 0.06, 0.08); }
    else if (tipo === 'fin') { tono(523, 523, 0.12, 'triangle', 0.10); tono(659, 659, 0.12, 'triangle', 0.10, 0.11); tono(784, 784, 0.12, 'triangle', 0.10, 0.22); tono(1047, 1047, 0.22, 'triangle', 0.12, 0.33); }
    else if (tipo === 'cuenta') { tono(660, 660, 0.07, 'square', 0.06); }
    else if (tipo === 'cuentaGo') { tono(990, 1320, 0.14, 'square', 0.08); }
  } catch (eAu) { /* el audio JAMÁS rompe el juego (lección de la casa) */
  }
}

/* =====================================================================
 * 6 · PODERES: ACTIVACIÓN, BLOQUEO POR ANCLA Y DERIVADAS DE ESTADO
 * ===================================================================== */
function alturaRed() { return RED_H * ((activo('jugador') === 'red' || activo('cpu') === 'red') ? 2 : 1); }
function activo(quien) { return (F && F.activo[quien]) ? F.activo[quien].id : null; }
function timeScale() { return (activo('jugador') === 'crono' || activo('cpu') === 'crono') ? 0.62 : 1; }
function radioBola() { return BOLA_R * (activo('jugador') === 'bolaloca' || activo('cpu') === 'bolaloca' ? 1.65 : 1); }
function radioGolpeoJugador() {
  var r = HIT_R;
  if (activo('jugador') === 'mega') r *= 1.38;                 // arc_met_mega: radio ×1,38
  if (activo('cpu') === 'oscuridad') r *= 0.88;                // niebla rival: golpeo encogido
  return r;
}
function radioPalaVisual(quien) {
  var r = PALA_R;
  if (activo(quien) === 'mega') r *= 1.30;                     // arc_met_mega: pala ×1,30
  return r;
}
function errorCPU() {
  var e = 0.30 + 0.05 * Math.max(0, F.mj - F.mc);             // goma elástica
  if (activo('jugador') === 'fenix') e *= 1.35;                // faltas rival +15 % (met real)
  if (activo('jugador') === 'prisma') e *= 1.20;               // estela que engaña (+10 %)
  if (activo('jugador') === 'oscuridad') e *= 1.50;            // niebla: faltas +35 % (met real)
  if (F.cpuStun) e *= 1.60;                                    // ONDA DE CHOQUE (devolución floja)
  return e;
}
function falloCPUExtra() {
  var p = 0.16;
  if (activo('jugador') === 'fenix') p += 0.15;
  if (activo('jugador') === 'prisma') p += 0.10;
  if (activo('jugador') === 'oscuridad') p += 0.35;            // «manda fuera el 35 %» (spec)
  return p;
}

/** Concede un poder AL AZAR al llenar la barra (regla del embudo).
 *  El ANCLA del rival lo bloquea (ancla_bloqueo de la casa). */
function concederPoder(quien) {
  F.barra[quien] = 0;
  if (quien === 'jugador' && !F.auto) refrescaHUDBarra();
  var p = PODERES[Math.floor(Math.random() * PODERES.length)];
  activarPoder(quien, p, false);   // el ANCLA rival decide dentro (bloqueo)
}

function activarPoder(quien, p, silencioTele) {
  /* (la firma con silencioTele se conserva para el gancho QA) */
  void silencioTele;
  // — ANCLA: los poderes del rival se estrellan contra las cadenas —
  var rival0 = quien === 'jugador' ? 'cpu' : 'jugador';
  if (p.id !== 'ancla' && activo(rival0) === 'ancla') {
    banner(T.anclaBloq, '#9aa7bd');
    if (!F.auto) TELE.ev('demo_poder', { id: p.id, quien: quien, bloqueado: 'ancla' });
    return false;
  }
  var ya = F.activo[quien];
  F.activo[quien] = {
    id: p.id, t0: ahoraMs(), tFin: ahoraMs() + p.dur * 1000,
    salvaUsada: false, // SALVAVIDAS: 1 rescate POR ACTIVACIÓN (arc_met_salva)
  };
  if (quien === 'jugador' && !F.auto) F.poderesUsados++;
  banner(txtSeguro((ES ? p.es : p.en), p.id.toUpperCase()) + ' · ' + p.dur + ' s', p.color || '#e8862e', p);
  // — JUGO: viñeta de color + zoom-punch + shake al activar —
  F.vigneta = { color: p.color || '#e8862e', t0: ahoraMs() };
  F.zoomT0 = ahoraMs();
  F.shake = Math.max(F.shake, 0.10);
  if (!F.auto && quien === 'jugador') {
    TELE.ev('demo_poder', { id: p.id, quien: quien });
    if (Math.random() < 0.5) ensenaTeaser();                 // televenda
  }
  sonido('poder');
  if (p.id === 'elec') F.elecT = ahoraMs() + 900;               // primer rayo pronto
  if (p.id === 'bolaloca') { F.locaT = ahoraMs() + 500; F.locaVolteo = ahoraMs() + 1400; }
  return true;
}

function tickPoderes(t) {
  ['jugador', 'cpu'].forEach(function (quien) {
    var a = F.activo[quien];
    if (a && t > a.tFin) {
      F.activo[quien] = null;
      if (quien === 'jugador' && !F.auto) refrescaHUDPoder();
    }
  });
  // — SÚPER ELECTRICIDAD: rayos cada 2,2 s sobre el lado del RIVAL —
  ['jugador', 'cpu'].forEach(function (quien) {
    if (activo(quien) !== 'elec') return;
    if (t >= F.elecT) {
      F.elecT = t + 2200;
      var rivalZ = quien === 'jugador' ? azar(-1.30, -0.25) : azar(0.25, 1.30);
      var rx = azar(-0.70, 0.70);
      F.rayos.push({ x: rx, y: rivalZ, t0: t });
      F.shake = Math.max(F.shake, 0.22);
      F.vigneta = { color: '#ffe97a', t0: t };
      sonido('rayo');
      // si la bola estaba sobre ese lado cerca del impacto: ROMPE (punto)
      var ladoBolaBien = quien === 'jugador' ? (F.bolay < -0.18) : (F.bolay > 0.18);
      var dx = F.bolax - rx, dz = F.bolay - rivalZ;
      if (ladoBolaBien && Math.sqrt(dx * dx + dz * dz) < 0.38 && F.fase === 'vuelo') {
        explota(F.bolax, F.bolay, F.bolah, '#ffffff', 14);
        flash(F.bolax, F.bolay, F.bolah, '#ffffff');
        punto(quien, 'rayo');
      }
    }
  });
  // — BOLA LOCA: deriva aleatoria + volteos de trayectoria (spec FASE 160) —
  if (activo('jugador') === 'bolaloca' || activo('cpu') === 'bolaloca') {
    F.hueLoca = (F.hueLoca + 2.4) % 360;
    if (F.fase === 'vuelo') {
      if (t >= F.locaT) {
        F.locaT = t + 500;
        F.bolavx += azar(-0.5, 0.5) * 0.35;
      }
      if (t >= F.locaVolteo) {
        F.locaVolteo = t + 1400;
        if (Math.random() < 0.25) {
          var ang = azar(0.3, 0.8) * (Math.random() < 0.5 ? -1 : 1);
          var vx = F.bolavx, vy = F.bolavy;
          F.bolavx = vx * Math.cos(ang) - vy * Math.sin(ang);
          F.bolavy = vx * Math.sin(ang) + vy * Math.cos(ang);
        }
      }
    }
  }
}

/* =====================================================================
 * 7 · EFECTOS (estado compartido con el render 3D)
 *     explota/flash reciben (x, z, altura) del mundo 3D.
 * ===================================================================== */
function banner(txt, color, p) {
  var seguro = txtSeguro(txt, ES ? '¡GOLPAZO!' : 'WHAT A HIT!');
  F.banner = { txt: seguro, color: color || '#ffffff', t0: ahoraMs(), dur: p ? 1900 : 1400, png: p ? p.png : null };
  // — v3 · registro antibug: la sonda verifica que NUNCA pasa «undefined» —
  F.bannersVistos.push(seguro);
  if (F.bannersVistos.length > 60) F.bannersVistos.splice(0, F.bannersVistos.length - 60);
  if (p && !F.auto) refrescaHUDPoder();
  pintaBannerDOM();
}
function explota(x, z, h, color, n) {
  for (var i = 0; i < (n || 8); i++) {
    var a = azar(0, Math.PI * 2), v = azar(0.4, 2.2);
    F.partes.push({ x: x, y: z, h: Math.max(0.02, h || 0.05),
      vx: Math.cos(a) * v, vz: Math.sin(a) * v, vh: azar(0.5, 2.6),
      vida: azar(0.3, 0.7), t0: ahoraMs(), color: color, r: azar(0.015, 0.04) });
  }
  if (F.partes.length > 260) F.partes.splice(0, F.partes.length - 260);
}
/** Confeti (victoria / cierre del modo atracción) */
function confeti(n) {
  var colores = ['#ffd479', '#7fb1ff', '#ff6b74', '#7fff9e', '#35e0ff', '#ff6bd6'];
  for (var i = 0; i < (n || 40); i++) {
    F.partes.push({
      x: azar(-1.6, 1.6), y: azar(0.2, 2.4), h: azar(1.6, 3.2),
      vx: azar(-0.5, 0.5), vz: azar(-0.4, 0.4), vh: azar(-1.6, -0.4),
      vida: azar(0.9, 1.9), t0: ahoraMs(),
      color: colores[i % colores.length], r: azar(0.018, 0.045),
    });
  }
  if (F.partes.length > 300) F.partes.splice(0, F.partes.length - 300);
}
/** Flash aditivo en el punto de impacto */
function flash(x, z, h, color) {
  F.flashes.push({ x: x, y: z, h: Math.max(0.05, h || 0.05), color: color, t0: ahoraMs() });
  if (F.flashes.length > 10) F.flashes.shift();
}
/** TELEVENDA: tostada discreta cerca del CTA (solo partida real) */
var tTeaser = null;
function ensenaTeaser() {
  try {
    var el = document.getElementById('teaserToast');
    if (!el) return;
    el.textContent = txtSeguro(TEASERS[Math.floor(Math.random() * TEASERS.length)], TEASERS[0]);
    el.classList.add('visible');
    if (tTeaser) clearTimeout(tTeaser);
    tTeaser = setTimeout(function () { el.classList.remove('visible'); }, 3400);
  } catch (eT) { /* el televenda nunca rompe la partida */ }
}

/* =====================================================================
 * 8 · GOLPEOS (jugador + CPU + auto del modo atracción) — el corazón de
 *     «velocidad = potencia, curvatura = efecto»
 * ===================================================================== */
/** Lanza la bola desde (x,z,h) hacia un primer bote legal en el lado rival.
 *  T = tiempo de vuelo ⇒ potencia. Devuelve el objetivo usado. */
function lanzar(quien, x, y, h, T, tx, ty, spin) {
  // IMÁN: tu ataque SIEMPRE acaba en la mesa rival (arc_met_iman +8 %)
  if (activo(quien) === 'iman') {
    if (Math.abs(tx) > MESA_HW - 0.05 || Math.abs(ty) > MESA_HL - 0.05) {
      tx = azar(-0.55, 0.55); ty = (quien === 'jugador' ? -1 : 1) * azar(0.6, 1.25);
    }
    T *= 0.92;
  }
  var vx = (tx - x) / T, vy = (ty - y) / T;
  var vh = (0 - h + 0.5 * G * T * T) / T;    // parábola que MUERE en h=0 en t=T
  F.bolax = x; F.bolay = y; F.bolah = h;
  F.bolavx = vx; F.bolavy = vy; F.bolavh = vh;
  F.bolaSpin = clamp(spin, -2.6, 2.6);
  F.lastHitter = quien;
  F.debeDevolver = quien === 'jugador' ? 'cpu' : 'jugador';
  F.botesRival = 0;
  F.fase = 'vuelo';
  F.golpeos++; F.rallyGolpeos++;
  F.trail = [];
  // — JUGO: flash + onda + shake proporcional a la potencia + swing —
  F.hitT = ahoraMs(); F.hitQuien = quien;
  F.ondas.push({ x: x, y: y, t0: ahoraMs(), chico: true });
  flash(x, y, Math.max(h, 0.1), quien === 'jugador' ? '#ff9aa2' : '#9ec3ff');
  F.shake = Math.max(F.shake, T < 0.6 ? 0.14 : 0.07);
  // — hitos de rally —
  var rg = F.rallyGolpeos;
  if (rg === 6 && !F.comboDicho['6']) { F.comboDicho['6'] = 1; banner(T.caliente, '#ffd479'); sonido('combo'); }
  if (rg === 10 && !F.comboDicho['10']) { F.comboDicho['10'] = 1; banner(T.infernal, '#ff8c3a'); sonido('combo'); F.shake = Math.max(F.shake, 0.16); }
  if (rg === 14 && !F.comboDicho['14']) { F.comboDicho['14'] = 1; banner(T.legendario, '#ff5fd0'); sonido('combo'); F.zoomT0 = ahoraMs(); }
  if (!F.auto && rg === 8) ensenaTeaser();
  // PRISMA: guía de trayectoria 3 s tras tu golpeo (arc_met_prisma)
  if (quien === 'jugador' && activo('jugador') === 'prisma') {
    F.guia = { x0: x, y0: y, x1: tx, y1: ty, t0: ahoraMs() };
  }
  // PORTAL: tras tu golpe válido la bola se hunde en el vórtice (arc_met_portal)
  if (activo(quien) === 'portal') {
    F.portalT = ahoraMs() + T * 620;
    F.portalHecho = false; F.portalDe = quien;
  }
  // ONDA DE CHOQUE: tus SMASH (T corto) aturden al rival (arc_met_onda)
  if (quien === 'jugador' && T <= 0.58 && activo('jugador') === 'onda') {
    F.cpuStun = true;
    F.ondas.push({ x: x, y: y, t0: ahoraMs() });
    banner(T.aturdido, '#7fb1ff');
    F.shake = Math.max(F.shake, 0.18);
  }
  sonido('golpe');
  return { tx: tx, ty: ty, T: T };
}

/** Golpeo del JUGADOR: contacto automático dentro del radio de asistencia
 *  (hitAssistRadius de la casa), potencia = velocidad INSTANTÁNEA de la
 *  pala, efecto = componente lateral del gesto. */
function golpeoJugador() {
  var dx = F.bolax - F.palax, dy = F.bolay - F.palay;
  var r = radioGolpeoJugador();
  if (Math.sqrt(dx * dx + dy * dy) > r || F.bolah > 0.50) return false;
  var vPal = Math.sqrt(F.palavx * F.palavx + F.palavy * F.palavy);   // m/s del gesto
  var pot = clamp(vPal, 0.4, 6.0);
  var T = clamp(1.05 - 0.115 * pot, 0.46, 1.02);
  // dirección: empuje del gesto hacia el campo rival + intención lateral
  var tx = clamp(F.palax * 0.30 + F.palavx * 0.22, -0.72, 0.72) + azar(-0.06, 0.06);
  var ty = -azar(0.55, 1.28);
  // EFECTO: curvatura del gesto ⇒ spin (SÚPER EFECTO ×3: arc_met_efecto)
  var spin = clamp(F.palavx * 0.55, -2.6, 2.6) * (activo('jugador') === 'efecto' ? 3 : 1) * 0.4;
  spin = clamp(spin, -2.6, 2.6);
  llenaBarra('jugador');
  lanzar('jugador', F.palax, F.palay, Math.max(F.bolah, 0.06), T, tx, ty, spin);
  if (!F.auto) refrescaHUDBarra();
  return true;
}

/** Golpeo de la CPU: error por dificultad+goma elástica+poderes del rival,
 *  con mishit (revienta la devolución) según falloCPUExtra(). */
function golpeoCPU() {
  var dy = Math.abs(F.bolay - CPU_Y);
  if (dy > 0.42 || F.bolah > 0.50 || F.bolavy > 0.12) return false;
  var err = errorCPU();
  var tx = clamp((azar(-1, 1) * err) + F.cpuX * 0.2, -0.75, 0.75);
  var ty = azar(0.55, 1.30);
  var T = clamp(0.95 - 0.05 * Math.max(0, F.mc - F.mj) + azar(-0.06, 0.10), 0.52, 1.05);
  if (F.cpuStun) { T *= 1.25; F.cpuStun = false; }
  var mishit = Math.random() < falloCPUExtra();
  if (mishit) {
    // revienta: mitad fuera de mesa, mitad a la red (vuelo corto y bajo)
    if (Math.random() < 0.5) { tx = (tx > 0 ? 1 : -1) * azar(MESA_HW + 0.12, MESA_HW + 0.3); }
    else { T = clamp(T * 0.62, 0.34, 0.6); }   // arco rasante: muere en la red
  }
  var spin = azar(-0.8, 0.8);
  llenaBarra('cpu');
  lanzar('cpu', F.bolax, F.bolay, Math.max(F.bolah, 0.06), T, tx, ty, spin);
  return true;
}

/* — MODO ATRACCIÓN: la pala del «jugador» también es IA — */
function sacaAutoJugador() {
  var T = 0.88;
  lanzar('jugador', F.bolax, F.bolay, 0.12, T, azar(-0.45, 0.45), -azar(0.6, 1.25), azar(-0.5, 0.5));
}
function golpeoAutoJugador() {
  var dy = Math.abs(F.bolay - 1.90);
  if (dy > 0.55 || F.bolah > 0.50 || F.bolavy < -0.12) return false;
  var tx = clamp(F.palax * 0.3 + azar(-1, 1) * 0.30, -0.72, 0.72);
  var ty = -azar(0.55, 1.30);
  var T = clamp(0.95 - 0.05 * Math.max(0, F.mj - F.mc) + azar(-0.06, 0.10), 0.52, 1.05);
  var spin = azar(-0.8, 0.8);
  llenaBarra('jugador');
  lanzar('jugador', F.bolax, F.bolay, Math.max(F.bolah, 0.06), T, tx, ty, spin);
  return true;
}
function tickAutoJugador(dt) {
  if (F.fase !== 'vuelo') return;
  var objetivo = predecirCruce(1.55);
  objetivo = clamp(objetivo + azar(-1, 1) * 0.24, -PALA_X_MAX, PALA_X_MAX);
  var vel = 3.4;
  var dx = clamp(objetivo - F.palax, -vel * dt, vel * dt);
  F.palax += dx;
  F.palavx = dx / Math.max(0.008, dt);
  if (F.debeDevolver === 'jugador' && F.bolay > 1.30 && F.bolah < 0.50 && F.bolavy > -0.12) {
    if (Math.abs(F.bolax - F.palax) < 0.36) golpeoAutoJugador();
  }
}

/** CLONACIÓN: 2 palas fantasma a ±50 cm cazan la bola escapada (90 %). */
function tickClones() {
  if (activo('jugador') !== 'clon' || F.fase !== 'vuelo') return;
  if (F.lastHitter !== 'cpu') return;
  var salvo = false;
  [[-0.50], [0.50]].forEach(function (gx) {
    if (salvo) return;
    if (F.bolay > 1.32 && F.bolay < 1.58 && F.bolavy > 0 && Math.abs(F.bolax - gx[0]) < 0.33 && F.bolah < 0.5) {
      if (Math.random() < 0.9) {
        var T = clamp(0.80 * 0.88, 0.5, 0.95);
        llenaBarra('jugador');
        lanzar('jugador', F.bolax, F.bolay, Math.max(F.bolah, 0.06), T,
               azar(-0.5, 0.5), -azar(0.6, 1.2), azar(-0.5, 0.5));
        banner(T.clonSalva, '#7fd4ff');
        salvo = true;
      }
    }
  });
}

/** SALVAVIDAS: una bola que te pasa, devuelta sola (1 por activación). */
function tickSalva() {
  if (activo('jugador') !== 'salva' || F.fase !== 'vuelo') return;
  if (F.salvaUsada || !F.activo['jugador'] || F.activo['jugador'].salvaUsada) return;
  if (F.lastHitter === 'cpu' && F.bolay > 2.25 && F.bolah < 0.35) {
    F.activo['jugador'].salvaUsada = true;
    F.bolax = F.palax; F.bolay = Math.min(F.palay, 1.85) - 0.15; F.bolah = 0.15;
    llenaBarra('jugador');
    lanzar('jugador', F.bolax, F.bolay, 0.15, 0.95, azar(-0.5, 0.5), -azar(0.6, 1.2), 0);
    banner(T.salvaTxt, '#ffd479');
  }
}

/* — barra de poder: cada devolución válida llena (extra en rallies largos) */
function llenaBarra(quien) {
  F.barra[quien] += LLENADO + (F.rallyGolpeos >= 6 ? LLENADO_RALLY_LARGO : 0);
  if (F.barra[quien] >= PODER_META) concederPoder(quien);
}

/* =====================================================================
 * 9 · BOLA: integración, BOTE, RED y resolución de puntos
 * ===================================================================== */
function tickBola(dt, t) {
  if (F.fase !== 'vuelo') return;
  var ts = timeScale();                       // SÚPER CRONO: la bola al 62 %
  if (t - F.slowmoT0 < 550) ts *= 0.30;       // slow-mo al punto
  var d = dt * ts;
  var K = K_MAGNUS * (F.lastHitter === 'jugador' && activo('jugador') === 'efecto' ? 2.2 : 1) *
                      (F.lastHitter === 'cpu' && activo('cpu') === 'efecto' ? 2.2 : 1);
  // Magnus-lite: la deriva lateral curva el vuelo (el EFECTO de la casa)
  F.bolavx += -F.bolaSpin * K * d;
  F.bolavx *= (1 - 0.05 * d);                 // rozamiento suave
  F.bolavh -= G * d;
  var prevY = F.bolay, prevX = F.bolax, prevH = F.bolah;
  F.bolax += F.bolavx * d;
  F.bolay += F.bolavy * d;
  F.bolah += F.bolavh * d;

  // — PORTAL: en pleno vuelo la bola se hunde y reaparece desviada —
  if (F.portalDe && !F.portalHecho && t >= F.portalT && F.bolah > 0.05) {
    F.portalHecho = true;
    F.portales.push({ x: F.bolax, y: F.bolay, t0: t });
    var lado = F.portalDe === 'jugador' ? -1 : 1;
    var nx = clamp(F.bolax + (Math.random() < 0.5 ? -1 : 1) * azar(0.25, 0.70), -MESA_HW + 0.06, MESA_HW - 0.06);
    var ny = lado * azar(0.45, 1.15);
    // re-lanza el tramo final hacia un bote jugable garantizado (portal real)
    var restante = Math.max(0.18, Math.abs(ny - F.bolay) / Math.max(0.8, Math.abs(F.bolavy)));
    var vx = (nx - F.bolax) / restante, vy = (ny - F.bolay) / restante;
    var vh = (0 - F.bolah + 0.5 * G * restante * restante) / restante;
    F.bolavx = vx; F.bolavy = vy; F.bolavh = vh;
    F.portales.push({ x: nx, y: ny, t0: t + 180 });
    banner(T.portalTxt, '#c17fff');
  }

  // — RED: al cruzar y=0 con altura por debajo de la cinta, muere —
  if ((prevY - 0) * (F.bolay - 0) < 0) {
    var u = prevY / (prevY - F.bolay);
    var hCruce = prevH + (F.bolah - prevH) * u;      // interpolación exacta del frame
    if (hCruce < alturaRed()) {
      sonido('red');
      explota(prevX, 0, hCruce, '#ffffff', 6);
      punto(F.lastHitter === 'jugador' ? 'cpu' : 'jugador', 'red');
      return;
    }
  }

  // — BOTE (h ≤ 0 cayendo): mesa o suelo —
  if (F.bolah <= 0 && F.bolavh < 0) {
    var enMesa = Math.abs(F.bolax) <= MESA_HW + 0.02 && Math.abs(F.bolay) <= MESA_HL + 0.02;
    sonido('bote');
    // CRIPTONITA: los botes en el lado del RIVAL siembran cristales (met real)
    if (enMesa && activo('jugador') === 'cripto' && F.bolay < -0.1) siembraCristales('cpu');
    if (enMesa && activo('cpu') === 'cripto' && F.bolay > 0.1) siembraCristales('jugador');
    if (enMesa) {
      explota(F.bolax, F.bolay, 0.03, '#cfe0ff', 5);
      F.bolavh = -F.bolavh * 0.74;
      F.bolavx *= 0.94; F.bolavy *= 0.94; F.bolaSpin *= 0.55;
      // ¿en el lado del que debe devolver?
      var ladoRival = F.debeDevolver === 'cpu' ? F.bolay < -0.05 : F.bolay > 0.05;
      if (ladoRival) {
        F.botesRival++;
        if (F.botesRival >= 2) { punto(F.lastHitter, 'doble'); return; }
      } else {
        // primer bote en el lado PROPIO tras tu golpe: falta tuya
        punto(F.lastHitter === 'jugador' ? 'cpu' : 'jugador', 'fuera');
        return;
      }
      // CRIPTONITA: la bola ROMPE cristales en vuelo (freno + dirección imposible)
      rompeCristalesSiTocan();
    } else {
      // al SUELO: si ya hubo bote legal rival → punto del que golpeó; si no, falta
      var huboBoteRival = F.botesRival >= 1;
      if (huboBoteRival) punto(F.lastHitter, 'nolego');
      else punto(F.lastHitter === 'jugador' ? 'cpu' : 'jugador', 'fuera');
      return;
    }
  } else if (F.fase === 'vuelo') {
    rompeCristalesSiTocan();
  }

  // — salida del mundo (sin bote): falta del último golpeo —
  if (Math.abs(F.bolax) > 2.4 || Math.abs(F.bolay) > 3.0) {
    if (F.botesRival >= 1) punto(F.lastHitter, 'nolego');
    else punto(F.lastHitter === 'jugador' ? 'cpu' : 'jugador', 'fuera');
  }
}

/* — CRIPTONITA: cristales y su rotura — */
function siembraCristales(ladoObjetivo) {
  var n = 1 + Math.floor(Math.random() * 3);            // demo 1..3
  var ladoY = ladoObjetivo === 'cpu' ? -1 : 1;
  for (var i = 0; i < n; i++) {
    F.cristales.push({
      x: clamp(F.bolax + azar(-0.35, 0.35), -MESA_HW + 0.1, MESA_HW - 0.1),
      y: ladoY * azar(0.25, MESA_HL - 0.12),
      r: azar(0.10, 0.20), t0: ahoraMs(), vida: 6000,
    });
  }
}
function rompeCristalesSiTocan() {
  for (var i = F.cristales.length - 1; i >= 0; i--) {
    var c = F.cristales[i];
    var dx = F.bolax - c.x, dy = F.bolay - c.y;
    if (Math.sqrt(dx * dx + dy * dy) < c.r + radioBola() && F.bolah < 0.5) {
      F.cristales.splice(i, 1);
      explota(c.x, c.y, 0.08, '#7fff9e', 12);
      flash(c.x, c.y, 0.1, '#7fff9e');
      banner(T.cristal, '#7fff9e');
      // romper = ×1/3 + dirección aleatoria (met real)
      var v = Math.sqrt(F.bolavx * F.bolavx + F.bolavy * F.bolavy) * 0.33;
      var a = azar(0, Math.PI * 2);
      F.bolavx = Math.cos(a) * v; F.bolavy = Math.sin(a) * v;
      F.bolavh = Math.abs(F.bolavh) * 0.5 + 1.4;
      break;
    }
  }
}

/* =====================================================================
 * 10 · PUNTOS, MARCADOR, SERVICIO Y FIN
 * ===================================================================== */
function punto(quien, motivo) {
  if (F.fase !== 'vuelo') return;
  if (quien === 'jugador') F.mj++; else F.mc++;
  F.rallyMax = Math.max(F.rallyMax, F.rallyGolpeos);
  if (!F.auto) TELE.ev('demo_punto', { quien: quien, motivo: String(motivo || 'fuera'), mj: F.mj, mc: F.mc, rg: F.rallyGolpeos });
  // — JUGO: slow-mo + zoom + shake + flash + arpegio —
  F.slowmoT0 = ahoraMs();
  F.zoomT0 = ahoraMs();
  F.shake = Math.max(F.shake, 0.26);
  flash(F.bolax, F.bolay, Math.max(F.bolah, 0.06), quien === 'jugador' ? '#ffd479' : '#7fb1ff');
  sonido(quien === 'jugador' ? 'puntoMas' : 'puntoMenos');
  if (motivo === 'rayo') F.shake = Math.max(F.shake, 0.3);
  banner(motivoTxt(motivo), quien === 'jugador' ? '#ff6b74' : '#7fb1ff');
  if (!F.auto) {
    refrescaHUDMarcador();
    boomMarcador();
    // PUNTO DE PARTIDA (solo una vez por partida)
    var finYa = (F.mj >= GANA_A || F.mc >= GANA_A) && Math.abs(F.mj - F.mc) >= VENTAJA ||
                F.mj >= TECHO || F.mc >= TECHO;
    if (!finYa && (F.mj === GANA_A - 1 || F.mc === GANA_A - 1) && !F.mpDicho) {
      F.mpDicho = true;
      setTimeout(function () {
        try { if (F && !F.auto) { banner(T.mp, '#ffd479'); sonido('combo'); F.vigneta = { color: '#ffd479', t0: ahoraMs() }; } } catch (eMP) { }
      }, 900);
    }
  }
  var fin = (F.mj >= GANA_A || F.mc >= GANA_A) && Math.abs(F.mj - F.mc) >= VENTAJA ||
            F.mj >= TECHO || F.mc >= TECHO;
  F.fase = 'punto';
  F.rallyGolpeos = 0;
  F.portalDe = null;
  if (F.tPunto) clearTimeout(F.tPunto);   // un solo relevo: el último punto manda
  F.tPunto = setTimeout(function () {
    try {
      if (fin) finPartida();
      else {
        F.servidor = (Math.floor(F.mj + F.mc) / 2) % 2 === 0 ? 'jugador' : 'cpu';
        arrancaServicio();
      }
    } catch (eP) { /* el fin nunca rompe el bucle */ }
  }, 1500);
}

function arrancaServicio() {
  F.fase = 'servicio';
  F.botesRival = 0; F.lastHitter = null; F.debeDevolver = 'jugador';
  F.cristales.length = 0;
  F.comboDicho = {};                       // los hitos de rally se reinician
  if (F.servidor === 'jugador') {
    F.bolax = F.palax; F.bolay = Math.max(F.palay - 0.18, 0.2); F.bolah = 0.12;
    F.bolavx = F.bolavy = F.bolavh = 0; F.bolaSpin = 0;
    if (F.auto) setTimeout(function () { try { if (F && F.auto && F.fase === 'servicio' && F.servidor === 'jugador') sacaAutoJugador(); } catch (eSA) { } }, 700);
  } else {
    F.cpuX = azar(-0.5, 0.5);
    F.bolax = F.cpuX; F.bolay = CPU_Y + 0.18; F.bolah = 0.12;
    F.bolavx = F.bolavy = F.bolavh = 0; F.bolaSpin = 0;
    setTimeout(function () { try { if (F && F.fase === 'servicio' && F.servidor === 'cpu') sacaCPU(); } catch (eS) { } }, 800);
  }
  if (!F.auto) refrescaHUDInfo();
}

function sacaCPU() {
  var T = 0.9;
  llenaBarra('cpu');
  lanzar('cpu', F.bolax, F.bolay, 0.12, T, azar(-0.5, 0.5), azar(0.6, 1.2), azar(-0.5, 0.5));
}

function sacaJugador() {
  if (F.fase !== 'servicio' || F.servidor !== 'jugador') return;
  var T = 0.88;
  lanzar('jugador', F.bolax, F.bolay, 0.12, T, azar(-0.45, 0.45), -azar(0.6, 1.25), 0);
  if (!F.auto) refrescaHUDInfo();
}

function finPartida() {
  F.fase = 'fin';
  // — MODO ATRACCIÓN: sin panel ni telemetría, la mesa se reinicia sola —
  if (F.auto) {
    confeti(26);
    setTimeout(function () { try { if (F && F.auto) nuevaAuto(); } catch (eNA) { } }, 1300);
    return;
  }
  document.getElementById('infoRally').textContent = '—';   // HUD limpio al cerrar
  TELE.ev('demo_fin', {
    dur: Math.round((ahoraMs() - F.t0Partida) / 1000),
    mj: F.mj, mc: F.mc, golpeos: F.golpeos,
    rallyMax: F.rallyMax, poderes: F.poderesUsados,
  });
  TELE.flush();                                   // BATCH ÚNICO al terminar
  var gana = F.mj > F.mc;
  document.getElementById('finTitulo').textContent = txtSeguro(gana ? T.victoria : T.derrota);
  document.getElementById('finTitulo').style.color = gana ? '#ffd479' : '#ff6b74';
  document.getElementById('finMarcador').textContent = F.mj + ' · ' + F.mc;
  document.getElementById('finStats').textContent = txtSeguro(T.finStats(F.golpeos, F.rallyMax, F.poderesUsados));
  document.getElementById('panelFin').classList.remove('oculto');
  confeti(gana ? 70 : 40);
  F.shake = Math.max(F.shake, 0.3);
  F.zoomT0 = ahoraMs();
  sonido('fin');
}

/* — arranque del MODO ATRACCIÓN (menú con la mesa viva) — */
function nuevaAuto() {
  F = estadoFresco();
  F.auto = true;
  F.fase = 'servicio';
  F.servidor = Math.random() < 0.5 ? 'jugador' : 'cpu';
  F.autoPoderT = ahoraMs() + 2200;
  arrancaServicio();
}

/* =====================================================================
 * 11 · CPU: predicción del cruce (misma integración, copia barata)
 * ===================================================================== */
function predecirCruce(zObjetivo) {
  var x = F.bolax, y = F.bolay, vx = F.bolavx, vy = F.bolavy;
  var h = F.bolah, vh = F.bolavh, sp = F.bolaSpin;
  var K = K_MAGNUS * (F.lastHitter === 'jugador' && activo('jugador') === 'efecto' ? 2.2 : 1);
  var dt = 1 / 60;
  for (var i = 0; i < 150; i++) {
    vx += -sp * K * dt; vx *= (1 - 0.05 * dt);
    h += vh * dt; vh -= G * dt;
    var prevY = y;
    x += vx * dt; y += vy * dt;
    if (h <= 0 && vh < 0) { vh = -vh * 0.74; vx *= 0.94; vy *= 0.94; sp *= 0.55; }
    if ((prevY - zObjetivo) * (y - zObjetivo) <= 0 && Math.abs(prevY - y) > 1e-6) return x;
    if (Math.abs(y) > 3.0 || Math.abs(x) > 2.4) break;
  }
  return x;
}

function tickCPU(dt) {
  if (F.fase !== 'vuelo') return;
  var objetivo = predecirCruce(CPU_Y + 0.15);
  objetivo = clamp(objetivo + (azar(-1, 1) * errorCPU() * 0.35), -1.30, 1.30);
  var vel = clamp(3.0 + 0.22 * (F.mc - F.mj), 2.2, 4.2);   // goma elástica
  var dx = clamp(objetivo - F.cpuX, -vel * dt, vel * dt);
  F.cpuX += dx;
  // golpeo cuando la bola llega a su línea
  if (F.debeDevolver === 'cpu' && F.bolay < -1.30 && F.bolah < 0.50 && F.bolavy < 0.12) {
    if (Math.abs(F.bolax - F.cpuX) < 0.36) golpeoCPU();
  }
}

/* =====================================================================
 * 12 · ESCENA 3D (three.js local · CENITAL INCLINADA · mesa SIEMPRE entera)
 *      · cámara ajustada por aspect ratio: la mesa completa + palas + arco
 *        de la bola caben SIEMPRE de borde a borde (fit numérico)
 *      · arena: rejilla de suelo que late, focos volumétricos, público
 *      · palas: GLB del dueño tintado (roja jugador / azul CPU) + aura
 * ===================================================================== */
var renderer = null, escena = null, camara = null;
var raycaster = null, planoMesa = null;
var vecTmp = null;
var nodos = {};            // mesa, red, bola, palas, arena, pools
var FOCOS = [];
var camDist = 5.4;
var CAM_EL = 1.02;         // ~58.5° desde el suelo: cenital CON volumen y mesa grande

function texturaGlow() {
  var cnv = document.createElement('canvas');
  cnv.width = cnv.height = 128;
  var cx2 = cnv.getContext('2d');
  var g = cx2.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  cx2.fillStyle = g;
  cx2.fillRect(0, 0, 128, 128);
  var tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function texturaRed() {
  var cnv = document.createElement('canvas');
  cnv.width = 64; cnv.height = 16;
  var cx2 = cnv.getContext('2d');
  cx2.clearRect(0, 0, 64, 16);
  cx2.strokeStyle = 'rgba(235,242,250,0.95)';
  cx2.lineWidth = 1;
  for (var x = 2; x < 64; x += 6) { cx2.beginPath(); cx2.moveTo(x, 0); cx2.lineTo(x, 16); cx2.stroke(); }
  for (var y = 4; y < 16; y += 5) { cx2.beginPath(); cx2.moveTo(0, y); cx2.lineTo(64, y); cx2.stroke(); }
  var tex = new THREE.CanvasTexture(cnv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 1);
  return tex;
}

function hexColor(hex) { try { return new THREE.Color(String(hex)); } catch (eH) { return new THREE.Color('#ffffff'); } }

function colorVigor() {
  if (!F) return '#4d9fff';
  var a = F.activo['jugador'], b = F.activo['cpu'];
  if (a) return poderPor(a.id).color;
  if (b) return poderPor(b.id).color;
  return '#4d9fff';
}
function colorBola() {
  var a = activo('jugador'), b = activo('cpu');
  if (a === 'fenix' || b === 'fenix')
    return { claro: '#ffd7a1', oscuro: '#e8641e', trail: 'rgba(232,100,30,0.9)', halo: '#ff8c3a' };
  if (a === 'oscuridad' || b === 'oscuridad')
    return { claro: '#3a3a3a', oscuro: '#0c0c0c', trail: 'rgba(20,20,20,0.9)', halo: '#ff5028' };
  if (a === 'cripto' || b === 'cripto')
    return { claro: '#b4ffc8', oscuro: '#28b45c', trail: 'rgba(84,224,127,0.9)', halo: '#7fff9e' };
  if (a === 'bolaloca' || b === 'bolaloca')
    return { claro: 'hsl(' + F.hueLoca + ',90%,78%)', oscuro: 'hsl(' + ((F.hueLoca + 40) % 360) + ',85%,45%)',
             trail: 'hsla(' + F.hueLoca + ',90%,60%,0.9)', halo: 'hsl(' + F.hueLoca + ',90%,60%)' };
  return { claro: '#ffffff', oscuro: '#b9c4d6', trail: 'rgba(160,190,255,0.9)', halo: '#9ec3ff' };
}

/* — cache de insignias de poder (misma imagenPoder de la casa) — */
var CACHE_ICONOS = {};
function imagenPoder(ruta) {
  if (CACHE_ICONOS[ruta] === undefined) {
    var im = new Image();
    im.onload = function () { CACHE_ICONOS[ruta] = im; };
    im.src = ruta;
    CACHE_ICONOS[ruta] = null;
    return null;
  }
  return CACHE_ICONOS[ruta];
}

/* — init3D: renderer, escena, luces, mesa, arena, palas, pools — */
function init3D() {
  var cv = document.getElementById('c');
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    R3.ok = true;
  } catch (e3d) {
    R3.ok = false;                     // sin GPU: la lógica sigue (contrato intacto)
    try { console.warn('[RALLY3D] WebGL no disponible:', e3d && e3d.message); } catch (eW) { }
    return;
  }

  escena = new THREE.Scene();
  escena.background = new THREE.Color(0x050914);
  escena.fog = new THREE.Fog(0x050914, 9.5, 24);

  camara = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
  raycaster = new THREE.Raycaster();
  planoMesa = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  vecTmp = new THREE.Vector3();
  R3.glow = texturaGlow();

  // — luces: una clave con sombras + lavados de color de arena —
  var hemi = new THREE.HemisphereLight(0x8fb6ff, 0x0a0f1e, 0.7);
  escena.add(hemi);
  var clave = new THREE.DirectionalLight(0xffffff, 1.8);
  clave.position.set(2.8, 6.5, 2.4);
  clave.castShadow = true;
  clave.shadow.mapSize.set(1024, 1024);
  clave.shadow.camera.left = -3.4; clave.shadow.camera.right = 3.4;
  clave.shadow.camera.top = 3.4; clave.shadow.camera.bottom = -3.4;
  clave.shadow.camera.near = 1; clave.shadow.camera.far = 16;
  clave.shadow.bias = -0.0006;
  escena.add(clave);
  var lavaA = new THREE.PointLight(0x2a5cff, 26, 16, 2); lavaA.position.set(-3.4, 3.4, -1.6); escena.add(lavaA);
  var lavaB = new THREE.PointLight(0xb05cff, 22, 16, 2); lavaB.position.set(3.4, 3.4, 1.6); escena.add(lavaB);

  construyeMesa();
  construyeArena();
  construyeBola();
  construyePalas();
  construyePools();
  cargaPalaGLB();

  window.addEventListener('resize', function () {
    try {
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      ajustaCamara();
    } catch (eR) { /* el resize nunca rompe la partida */ }
  });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  ajustaCamara();
  R3.listo = true;
}

/* — la mesa ITTF completa: tablero, líneas, borde neón, red con patas — */
function construyeMesa() {
  var g = new THREE.Group();
  nodos.mesa = g;

  var topMat = new THREE.MeshStandardMaterial({
    color: 0x1153a6, roughness: 0.32, metalness: 0.08,
    emissive: 0x0d3a78, emissiveIntensity: 0.55,
  });
  var top = new THREE.Mesh(new THREE.BoxGeometry(MESA_W, 0.05, MESA_L), topMat);
  top.position.y = -0.025;
  top.receiveShadow = true;
  g.add(top);

  var lineMat = new THREE.MeshBasicMaterial({ color: 0xdfe9f5 });
  function linea(w, d, x, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), lineMat);
    m.position.set(x, 0.003, z);
    g.add(m);
  }
  linea(0.02, MESA_L + 0.04, -MESA_HW, 0);
  linea(0.02, MESA_L + 0.04, MESA_HW, 0);
  linea(MESA_W + 0.04, 0.02, 0, -MESA_HL);
  linea(MESA_W + 0.04, 0.02, 0, MESA_HL);
  linea(0.02, MESA_L, 0, 0);                       // línea central (dobles)

  // — borde NEÓN que se tiñe con el poder activo —
  var neonMat = new THREE.MeshStandardMaterial({
    color: 0x060a14, roughness: 0.5, metalness: 0.2,
    emissive: hexColor('#4d9fff'), emissiveIntensity: 2.0,
  });
  nodos.neonMat = neonMat;
  function borde(w, d, x, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), neonMat);
    m.position.set(x, -0.012, z);
    g.add(m);
  }
  borde(0.035, MESA_L + 0.14, -(MESA_HW + 0.05), 0);
  borde(0.035, MESA_L + 0.14, MESA_HW + 0.05, 0);
  borde(MESA_W + 0.14, 0.035, 0, -(MESA_HL + 0.05));
  borde(MESA_W + 0.14, 0.035, 0, MESA_HL + 0.05);

  // — patas (volumen real: la mesa NO es un dibujo) —
  var pataMat = new THREE.MeshStandardMaterial({ color: 0x10141f, roughness: 0.7, metalness: 0.3 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
    var pata = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), pataMat);
    pata.position.set(s[0] * (MESA_HW - 0.12), -0.405, s[1] * (MESA_HL - 0.18));
    pata.castShadow = true;
    g.add(pata);
  });

  // — RED (SÚPER RED la dobla: escala por alturaRed()) —
  var redG = new THREE.Group();
  nodos.red = redG;
  var redMat = new THREE.MeshBasicMaterial({
    map: texturaRed(), transparent: true, opacity: 0.85,
    side: THREE.DoubleSide, depthWrite: false,
  });
  var tela = new THREE.Mesh(new THREE.PlaneGeometry(MESA_W + 0.16, RED_H), redMat);
  tela.position.y = RED_H / 2;
  redG.add(tela);
  nodos.redTela = tela;
  var cinta = new THREE.Mesh(new THREE.BoxGeometry(MESA_W + 0.16, 0.014, 0.014),
    new THREE.MeshBasicMaterial({ color: 0xf2f6fb }));
  cinta.position.y = RED_H;
  redG.add(cinta);
  nodos.redCinta = cinta;
  var posteMat = new THREE.MeshStandardMaterial({ color: 0x1a2233, roughness: 0.4, metalness: 0.6 });
  [-(MESA_HW + 0.09), MESA_HW + 0.09].forEach(function (px2) {
    var poste = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.17, 10), posteMat);
    poste.position.set(px2, 0.085, 0);
    poste.castShadow = true;
    redG.add(poste);
  });
  g.add(redG);
  escena.add(g);

  // — suelo: pabellón oscuro + rejilla que LATE con el rally —
  var suelo = new THREE.Mesh(
    new THREE.CircleGeometry(11, 48),
    new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.92, metalness: 0.05 })
  );
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.y = -0.77;
  suelo.receiveShadow = true;
  escena.add(suelo);
  var rejilla = new THREE.GridHelper(19, 38, 0x27509c, 0x16305f);
  rejilla.position.y = -0.765;
  rejilla.material.transparent = true;
  rejilla.material.opacity = 0.5;
  nodos.rejilla = rejilla;
  escena.add(rejilla);
}

/* — arena: focos volumétricos que barren + público chispeante + polvo — */
function construyeArena() {
  [[-3.6, -1.4, 0x2a5cff], [3.6, 1.4, 0xb05cff]].forEach(function (cfg) {
    var grupo = new THREE.Group();
    var cono = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 5.6, 26, 1, true),
      new THREE.MeshBasicMaterial({
        color: cfg[2], transparent: true, opacity: 0.13,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    cono.position.y = 2.03;                 // apex arriba (lámpara), base en el suelo
    grupo.add(cono);
    grupo.position.set(cfg[0], -0.77, cfg[1]);
    escena.add(grupo);
    FOCOS.push({ grupo: grupo, fase: azar(0, 6), vel: azar(0.00028, 0.00042) });
  });

  // — público: chispas fijas que parpadean en las gradas —
  var n = 70, pos = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) {
    var lado = Math.random() < 0.5 ? -1 : 1;
    pos[i * 3] = lado * azar(3.0, 6.5);
    pos[i * 3 + 1] = azar(0.3, 3.4);
    pos[i * 3 + 2] = azar(-6.0, 4.5);
  }
  var geoPub = new THREE.BufferGeometry();
  geoPub.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var pubMat = new THREE.PointsMaterial({
    color: 0xfff4d6, size: 0.075, transparent: true, opacity: 0.75,
    map: R3.glow, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  nodos.publico = new THREE.Points(geoPub, pubMat);
  escena.add(nodos.publico);

  // — polvo flotando en los focos —
  var m = 60, posD = new Float32Array(m * 3);
  for (var j = 0; j < m; j++) {
    posD[j * 3] = azar(-4, 4); posD[j * 3 + 1] = azar(0.2, 3.6); posD[j * 3 + 2] = azar(-3.5, 3.5);
  }
  var geoD = new THREE.BufferGeometry();
  geoD.setAttribute('position', new THREE.BufferAttribute(posD, 3));
  nodos.polvoMat = new THREE.PointsMaterial({
    color: 0x9ec3ff, size: 0.035, transparent: true, opacity: 0.3,
    map: R3.glow, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  });
  nodos.polvo = new THREE.Points(geoD, nodos.polvoMat);
  escena.add(nodos.polvo);
}

/* — bola: esfera real + sombra en la mesa + halo aditivo + estela — */
function construyeBola() {
  nodos.bolaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.35, metalness: 0.0,
    emissive: 0x8899bb, emissiveIntensity: 0.55,
  });
  var bola = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), nodos.bolaMat);
  bola.castShadow = true;
  nodos.bola = bola;
  escena.add(bola);

  var somMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
  nodos.sombraMat = somMat;
  var sombra = new THREE.Mesh(new THREE.CircleGeometry(1, 24), somMat);
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.007;
  nodos.sombra = sombra;
  escena.add(sombra);

  var haloMat = new THREE.SpriteMaterial({
    map: R3.glow, color: 0x9ec3ff, transparent: true, opacity: 0.65,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  nodos.haloMat = haloMat;
  nodos.halo = new THREE.Sprite(haloMat);
  escena.add(nodos.halo);

  // — estela: 14 esferas aditivas que se apagan —
  nodos.estela = [];
  for (var i = 0; i < 14; i++) {
    var em = new THREE.MeshBasicMaterial({
      color: 0x9ec3ff, transparent: true, opacity: 0.5 * (i + 1) / 14,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    var es = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), em);
    es.visible = false;
    escena.add(es);
    nodos.estela.push({ mesh: es, mat: em });
  }
}

/* — palas: GLB del dueño (goma+carbono) tintado; fallback procedural — */
function grupoPala(quien, fantasma) {
  var grupo = new THREE.Group();
  var interior = new THREE.Group();
  grupo.add(interior);
  var tinte = quien === 'jugador' ? '#e63946' : '#2a6fd6';

  function palaProcedural() {
    var disc = new THREE.Mesh(
      new THREE.CylinderGeometry(PALA_R, PALA_R, 0.02, 26),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(tinte), roughness: 0.5, metalness: 0.1, emissive: new THREE.Color(tinte), emissiveIntensity: 0.22 })
    );
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = !fantasma;
    interior.add(disc);
    var mango = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.115, 0.032),
      new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.6 })
    );
    mango.position.set(0, -PALA_R - 0.05, 0);
    interior.add(mango);
  }
  palaProcedural();

  // — aura en el suelo + halo tras la pala —
  var auraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(tinte), transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  var aura = new THREE.Mesh(new THREE.CircleGeometry(0.20, 26), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.012;
  grupo.add(aura);
  var haloMat = new THREE.SpriteMaterial({
    map: R3.glow, color: new THREE.Color(tinte), transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  var halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(0.24);
  grupo.add(halo);

  grupo.userData = { quien: quien, fantasma: !!fantasma, interior: interior, aura: aura, auraMat: auraMat, halo: halo, haloMat: haloMat, tinte: tinte };
  escena.add(grupo);
  return grupo;
}
function construyePalas() {
  nodos.palaJ = grupoPala('jugador', false);
  nodos.palaC = grupoPala('cpu', false);
  nodos.clones = [grupoPala('jugador', true), grupoPala('jugador', true)];
}
function aplicaPalaGLB(grupo, plantilla) {
  var ud = grupo.userData;
  while (ud.interior.children.length) ud.interior.remove(ud.interior.children[0]);
  var clon = plantilla.clone(true);
  var escala = R3.palaEscala;
  clon.scale.setScalar(escala);
  clon.position.y = -R3.palaCentroY * escala;
  clon.traverse(function (ob) {
    if (ob.isMesh && ob.material) {
      ob.material = ob.material.clone();
      ob.castShadow = !ud.fantasma;
      var nom = (ob.material.name || '').toLowerCase();
      if (ud.fantasma) {
        ob.material.transparent = true;
        ob.material.opacity = 0.45;
      } else if (nom.indexOf('rubber') === 0) {
        ob.material.color.set(ud.tinte);
        ob.material.emissive.set(ud.tinte);
        ob.material.emissiveIntensity = 0.20;
        ob.material.roughness = 0.55;
      } else {
        ob.material.color.set(0x17181c);
      }
    }
  });
  ud.interior.add(clon);
}
function cargaPalaGLB() {
  try {
    var loader = new GLTFLoader();
    loader.load(RUTA_PALA, function (gltf) {
      try {
        var caja = new THREE.Box3().setFromObject(gltf.scene);
        var tam = caja.getSize(new THREE.Vector3());
        if (!tam.y || !isFinite(tam.y) || tam.y <= 0) throw new Error('GLB sin altura');
        R3.palaEscala = 0.34 / tam.y;                  // la pala mide ~34 cm
        R3.palaCentroY = caja.min.y + tam.y / 2;
        R3.palaPlantilla = gltf.scene;
        R3.palaCargada = true;
        aplicaPalaGLB(nodos.palaJ, gltf.scene);
        aplicaPalaGLB(nodos.palaC, gltf.scene);
        nodos.clones.forEach(function (c) { aplicaPalaGLB(c, gltf.scene); });
      } catch (eG1) { /* las palas procedurales siguen en su sitio */ }
    }, undefined, function () { /* fallo de red/parse: procedural ya visible */ });
  } catch (eG) { /* GLTFLoader ausente: procedural */ }
}

/* — pools de efectos 3D: ondas, portales, cristales, rayos, flashes — */
function construyePools() {
  nodos.ondas = []; nodos.portales = []; nodos.cristales = []; nodos.rayos = []; nodos.flashes = [];
  nodos.oscuridad = [null, null];      // planos de niebla (jugador, cpu)
  // niebla OSCURIDAD: plano grande translúcido sobre la mitad del rival
  ['jugador', 'cpu'].forEach(function (quien, idx) {
    var mat = new THREE.MeshBasicMaterial({
      color: 0x07060a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    });
    var plano = new THREE.Mesh(new THREE.PlaneGeometry(MESA_W + 0.9, MESA_HL + 0.4), mat);
    plano.rotation.x = -Math.PI / 2;
    plano.position.set(0, 0.85, quien === 'jugador' ? MESA_HL / 2 : -MESA_HL / 2);
    escena.add(plano);
    nodos.oscuridad[idx] = { mesh: plano, mat: mat };
  });

  // — partículas: un único Points aditivo (chispas + confeti) —
  var MAXP = 320;
  nodos.MAXP = MAXP;
  var posP = new Float32Array(MAXP * 3);
  var colP = new Float32Array(MAXP * 3);
  for (var i = 0; i < MAXP; i++) posP[i * 3 + 1] = -999;
  var geoP = new THREE.BufferGeometry();
  geoP.setAttribute('position', new THREE.BufferAttribute(posP, 3));
  geoP.setAttribute('color', new THREE.BufferAttribute(colP, 3));
  nodos.partesGeo = geoP;
  nodos.partes = new THREE.Points(geoP, new THREE.PointsMaterial({
    size: 0.055, vertexColors: true, transparent: true, opacity: 0.95,
    map: R3.glow, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  escena.add(nodos.partes);

  // — guía PRISMA (línea discontinua del golpeo) —
  var geoG = new THREE.BufferGeometry();
  geoG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  nodos.guiaMat = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.05, gapSize: 0.05, transparent: true, opacity: 0.6 });
  nodos.guia = new THREE.Line(geoG, nodos.guiaMat);
  nodos.guia.visible = false;
  escena.add(nodos.guia);
}

function tomaOnda() {
  var o = nodos.ondas.find(function (x) { return !x.viva; });
  if (!o) {
    if (nodos.ondas.length > 10) return null;
    var mat = new THREE.MeshBasicMaterial({ color: 0x7fb1ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 40), mat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    escena.add(m);
    o = { mesh: m, mat: mat, viva: false };
    nodos.ondas.push(o);
  }
  return o;
}
function tomaPortal() {
  var o = nodos.portales.find(function (x) { return !x.viva; });
  if (!o) {
    if (nodos.portales.length > 6) return null;
    var mat = new THREE.MeshBasicMaterial({ color: 0xc17fff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var m = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.035, 10, 32), mat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    escena.add(m);
    o = { mesh: m, mat: mat, viva: false };
    nodos.portales.push(o);
  }
  return o;
}
function tomaCristal() {
  var o = nodos.cristales.find(function (x) { return !x.viva; });
  if (!o) {
    if (nodos.cristales.length > 14) return null;
    var mat = new THREE.MeshStandardMaterial({ color: 0x54e07f, emissive: 0x54e07f, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.1, transparent: true });
    var m = new THREE.Mesh(new THREE.OctahedronGeometry(1), mat);
    m.visible = false;
    escena.add(m);
    o = { mesh: m, mat: mat, viva: false };
    nodos.cristales.push(o);
  }
  return o;
}
function tomaRayo() {
  var o = nodos.rayos.find(function (x) { return !x.viva; });
  if (!o) {
    if (nodos.rayos.length > 5) return null;
    var mat = new THREE.MeshBasicMaterial({ color: 0xffe97a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    var m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 1, 6, 1), mat);
    m.visible = false;
    escena.add(m);
    o = { mesh: m, mat: mat, viva: false };
    nodos.rayos.push(o);
  }
  return o;
}
function tomaFlash() {
  var o = nodos.flashes.find(function (x) { return !x.viva; });
  if (!o) {
    if (nodos.flashes.length > 12) return null;
    var mat = new THREE.SpriteMaterial({ map: R3.glow, color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    var s = new THREE.Sprite(mat);
    s.visible = false;
    escena.add(s);
    o = { sprite: s, mat: mat, viva: false };
    nodos.flashes.push(o);
  }
  return o;
}

/* — CÁMARA: cenital inclinada; la mesa SIEMPRE completa (fit numérico) — */
var CAM_PUNTOS = null;
function ajustaCamara() {
  if (!R3.ok) return;
  camara.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  var objetivo = new THREE.Vector3(0, -0.12, 0.12);
  var dir = new THREE.Vector3(0, Math.sin(CAM_EL), Math.cos(CAM_EL)).normalize();
  if (!CAM_PUNTOS) {
    // El encuadre lo manda la MESA + zona de palas (el ápice del arco puede
    // rozar el borde superior: es un instante, y el espectáculo gana con la
    // mesa GRANDE — reválida del dueño «solo se ve un trozo pequeño»)
    CAM_PUNTOS = [
      new THREE.Vector3(-MESA_HW - 0.10, 0, -MESA_HL - 0.10),
      new THREE.Vector3(MESA_HW + 0.10, 0, -MESA_HL - 0.10),
      new THREE.Vector3(-MESA_HW - 0.10, 0, MESA_HL + 0.10),
      new THREE.Vector3(MESA_HW + 0.10, 0, MESA_HL + 0.10),
      new THREE.Vector3(-PALA_X_MAX - 0.05, PALA_HOVER, PALA_Z_MAX - 0.05),
      new THREE.Vector3(PALA_X_MAX + 0.05, PALA_HOVER, PALA_Z_MAX - 0.05),
      new THREE.Vector3(-1.27, PALA_HOVER, CPU_Y - 0.08),
      new THREE.Vector3(1.27, PALA_HOVER, CPU_Y - 0.08),
      new THREE.Vector3(0, 0.55, 0),                     // bola a media altura
    ];
  }
  var dist = camDist;
  var v = new THREE.Vector3();
  for (var it = 0; it < 5; it++) {
    camara.position.copy(objetivo).addScaledVector(dir, dist);
    camara.lookAt(objetivo);
    camara.updateMatrixWorld(true);
    camara.updateProjectionMatrix();
    var minX = 1, maxX = -1, minY = 1, maxY = -1;
    for (var i = 0; i < CAM_PUNTOS.length; i++) {
      v.copy(CAM_PUNTOS[i]).project(camara);
      if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
    }
    var facW = (maxX - minX) / 2 / 0.92;      // 92 % del ancho: mesa GRANDE
    var facH = (maxY - minY) / 2 / 0.92;      // 92 % del alto
    var fac = Math.max(facW, facH, 0.0001);
    if (Math.abs(fac - 1) < 0.01) break;
    dist = clamp(dist * fac, 2.2, 10.5);
  }
  camDist = dist;
  camara.position.copy(objetivo).addScaledVector(dir, dist);
  camara.lookAt(objetivo);
  camara.updateProjectionMatrix();
}

/* =====================================================================
 * 13 · RENDER 3D POR FRAME (todo el jugo visual vive aquí)
 * ===================================================================== */
function animaPala(grupo, quien, x, z, t) {
  var ud = grupo.userData;
  grupo.position.set(x, PALA_HOVER, z);
  // v4 «espectáculo»: palas GRANDES (×1.42) en postura real de juego:
  // rubber abierto a la cámara (disco elíptico + canto + mango visibles,
  // lectura 3D inequívoca) · vaivén lateral vivo · swing al golpear
  var mega = (radioPalaVisual(quien) / PALA_R) * 1.42;
  grupo.scale.setScalar(mega);
  // swing al golpear (la pala REAL se lanza a por la bola)
  var uh = (t - F.hitT) / 240;
  var base = -0.35;
  if (uh >= 0 && uh < 1 && F.hitQuien === quien) {
    var sw = Math.sin(uh * Math.PI);
    grupo.rotation.x = base + sw * (quien === 'jugador' ? -0.75 : 0.55);
    grupo.rotation.y = Math.sin(t * 0.0012 + (quien === 'jugador' ? 0 : 2.1)) * 0.10 + sw * (quien === 'jugador' ? -0.22 : 0.22);
    grupo.position.y = PALA_HOVER - sw * 0.16;
  } else {
    grupo.rotation.x = base + Math.sin(t * 0.0016 + (quien === 'jugador' ? 0 : 2)) * 0.04;
    grupo.rotation.y = Math.sin(t * 0.0012 + (quien === 'jugador' ? 0 : 2.1)) * 0.10;
    grupo.position.y = PALA_HOVER + Math.sin(t * 0.0021 + (quien === 'jugador' ? 1 : 3)) * 0.02;
  }
  // aura: pulso con poder activo / barra llena
  var carga = F.barra[quien] >= PODER_META;
  var pulso = activo(quien) ? 0.55 + 0.4 * Math.sin(t * 0.008)
            : carga ? 0.4 + 0.28 * Math.sin(t * 0.011) : 0.16;
  ud.auraMat.opacity = pulso;
  ud.auraMat.color.set(activo(quien) ? colorVigor() : ud.tinte);
  ud.haloMat.opacity = 0.18 + pulso * 0.35;
  ud.haloMat.color.set(activo(quien) ? colorVigor() : ud.tinte);
}

var menuLerp = 1;                       // 1 = encuadre de MENÚ · 0 = encuadre de JUEGO
function render3D(t, dt) {
  if (!R3.ok || !R3.listo) return;

  // — cámara: transición cinematográfica menú→juego + shake + zoom-punch —
  menuLerp += ((F.auto ? 1 : 0) - menuLerp) * Math.min(1, dt * 2.6);
  var objetivo = new THREE.Vector3(
    F.bolax * 0.05,
    -0.12 + 0.72 * menuLerp,            // en el menú mira MÁS ALTO: la mesa baja de bajo el panel
    0.12 + 0.10 * menuLerp);
  var dir = new THREE.Vector3(0, Math.sin(CAM_EL), Math.cos(CAM_EL));
  var distMenu = camDist * (1 + 0.08 * menuLerp);
  camara.position.copy(objetivo).addScaledVector(dir, distMenu);
  if (F.shake > 0) {
    camara.position.x += azar(-1, 1) * F.shake * 0.09;
    camara.position.y += azar(-1, 1) * F.shake * 0.07;
    camara.position.z += azar(-1, 1) * F.shake * 0.05;
  }
  camara.lookAt(objetivo);
  var uz = (t - F.zoomT0) / 600;
  var fov = 40;
  if (uz >= 0 && uz < 1) fov = 40 * (1 + 0.10 * (1 - uz));
  if (Math.abs(camara.fov - fov) > 0.01) { camara.fov = fov; camara.updateProjectionMatrix(); }

  // — bola + sombra + halo + squash —
  var br = radioBola();
  nodos.bola.position.set(F.bolax, Math.max(br, F.bolah + br), F.bolay);
  var uh2 = (t - F.hitT) / 130;
  if (uh2 >= 0 && uh2 < 1) {
    nodos.bola.scale.set(br * (1 + 0.30 * (1 - uh2)), br * (1 - 0.25 * (1 - uh2)), br * (1 + 0.30 * (1 - uh2)));
  } else {
    nodos.bola.scale.setScalar(br);
  }
  var cb = colorBola();
  nodos.bolaMat.color.set(cb.claro);
  nodos.bolaMat.emissive.set(cb.oscuro);
  nodos.sombra.position.set(F.bolax, 0.007, F.bolay);
  var escS = Math.max(0.35, 1 - F.bolah * 0.30);
  nodos.sombra.scale.setScalar(br * 2.4 * escS);
  nodos.sombraMat.opacity = clamp(0.44 - F.bolah * 0.22, 0.08, 0.44);
  nodos.halo.position.set(F.bolax, Math.max(br, F.bolah + br), F.bolay);
  nodos.halo.scale.setScalar(br * 9.5);
  nodos.haloMat.color.set(cb.halo || '#9ec3ff');

  // — estela (posiciones reales 3D guardadas por el bucle) —
  for (var ie = 0; ie < nodos.estela.length; ie++) {
    var ee = nodos.estela[ie];
    var pe = F.trail[ie];
    if (pe) {
      ee.mesh.visible = true;
      ee.mesh.position.set(pe.x, Math.max(br * 0.6, pe.h + br * 0.6), pe.y);
      ee.mesh.scale.setScalar(br * (0.5 + 0.6 * ie / nodos.estela.length));
      ee.mat.color.set(cb.claro);
    } else ee.mesh.visible = false;
  }
  // FÉNIX: la bola suelta llamas
  if (activo('jugador') === 'fenix' || activo('cpu') === 'fenix') {
    if (F.fase === 'vuelo' && Math.random() < 0.6) explota(F.bolax, F.bolay, F.bolah, '#ff8c3a', 1);
  }

  // — palas + clones —
  animaPala(nodos.palaJ, 'jugador', F.palax, F.palay, t);
  animaPala(nodos.palaC, 'cpu', F.cpuX, CPU_Y, t);
  var hayClon = activo('jugador') === 'clon';
  nodos.clones.forEach(function (c, ic) {
    c.visible = hayClon && (F.fase === 'vuelo' || F.fase === 'servicio');
    if (c.visible) animaPala(c, 'jugador', ic === 0 ? -0.5 : 0.5, 1.42, t);
  });

  // — red viva (SÚPER RED la dobla) —
  var hR = alturaRed();
  nodos.redTela.scale.y = hR / RED_H;
  nodos.redTela.position.y = hR / 2;
  nodos.redCinta.position.y = hR;

  // — borde neón con el color del poder + rejilla que late —
  var vigor = colorVigor();
  nodos.neonMat.emissive.set(vigor);
  nodos.neonMat.emissiveIntensity = 1.6 + 0.9 * Math.sin(t * 0.005) + Math.min(1.2, F.rallyGolpeos * 0.09);
  nodos.rejilla.material.opacity = 0.22 + 0.30 * Math.min(1, F.rallyGolpeos / 12);

  // — arena viva —
  FOCOS.forEach(function (f) { f.grupo.rotation.y = Math.sin(t * f.vel + f.fase) * 0.55; });
  nodos.publico.material.opacity = 0.55 + 0.35 * Math.abs(Math.sin(t * 0.0011));
  nodos.polvo.rotation.y = t * 0.00004;

  // — OSCURIDAD: niebla sobre la mitad del rival del poder —
  ['jugador', 'cpu'].forEach(function (quien, idx) {
    var objetivoOp = activo(quien) === 'oscuridad' ? 0.62 : 0;
    var actual = nodos.oscuridad[idx].mat.opacity;
    nodos.oscuridad[idx].mat.opacity = actual + (objetivoOp - actual) * Math.min(1, dt * 6);
  });

  // — ONDAS de choque —
  F.ondas.forEach(function (o) {
    var u = (t - o.t0) / 600;
    if (u > 1) return;
    var pool = tomaOnda();
    if (!pool) return;
    pool.viva = true;
    pool.mesh.visible = true;
    pool.mesh.position.set(o.x, 0.014, o.y);
    var radioMax = o.chico ? 0.55 : 1.15;
    pool.mesh.scale.setScalar(Math.max(0.01, u * radioMax));
    pool.mat.opacity = (1 - u) * (o.chico ? 0.45 : 0.85);
    pool.mat.color.set('#7fb1ff');
  });
  nodos.ondas.forEach(function (o) { if (o.viva && o.mesh.visible && !F.ondas.some(function (p) { return p.x === o.mesh.position.x && p.y === o.mesh.position.z; })) { /* liberación por vida abajo */ } });

  // — PORTALES —
  F.portales.forEach(function (po) {
    var u = (t - po.t0) / 700;
    if (u > 1 || u < 0) return;
    var pool = tomaPortal();
    if (!pool) return;
    pool.viva = true;
    pool.mesh.visible = true;
    pool.mesh.position.set(po.x, 0.03, po.y);
    pool.mesh.rotation.z = t * 0.01;
    var s = 0.5 + 0.7 * Math.sin(Math.PI * u);
    pool.mesh.scale.setScalar(Math.max(0.02, s));
    pool.mat.opacity = (1 - u) * 0.9;
  });

  // — CRISTALES de criptonita —
  F.cristales.forEach(function (c) {
    var pool = tomaCristal();
    if (!pool) return;
    var vida = 1 - (t - c.t0) / c.vida;
    if (vida <= 0) return;
    pool.viva = true;
    pool.mesh.visible = true;
    pool.mesh.position.set(c.x, c.r * 0.75, c.y);
    pool.mesh.scale.setScalar(c.r);
    pool.mesh.rotation.y = t * 0.0012 + c.x * 3;
    pool.mat.opacity = clamp(vida, 0.3, 1);
  });
  nodos.cristales.forEach(function (p) {
    if (p.viva) {
      var libre = !F.cristales.some(function (c) { return Math.abs(c.x - p.mesh.position.x) < 0.01 && Math.abs(c.y - p.mesh.position.z) < 0.01; });
      if (libre) { p.viva = false; p.mesh.visible = false; }
    }
  });

  // — RAYOS (tubo quebrado del cielo al punto) —
  F.rayos.forEach(function (r) {
    var u = (t - r.t0) / 320;
    if (u > 1) return;
    var pool = tomaRayo();
    if (!pool) return;
    pool.viva = true;
    pool.mesh.visible = true;
    var alturaCielo = 2.9;
    var alt = alturaCielo * (1 - u * 0.25);
    pool.mesh.scale.set(1, alt, 1);
    pool.mesh.position.set(r.x, alt / 2, r.y);
    pool.mesh.rotation.z = azar(-0.05, 0.05);
    pool.mesh.rotation.x = azar(-0.05, 0.05);
    pool.mat.opacity = (1 - u) * 0.95;
  });

  // — FLASHES de impacto (sprites aditivos) —
  F.flashes.forEach(function (fl) {
    var u = (t - fl.t0) / 200;
    if (u >= 1) return;
    var pool = tomaFlash();
    if (!pool) return;
    pool.viva = true;
    pool.sprite.visible = true;
    pool.sprite.position.set(fl.x, Math.max(0.06, fl.h), fl.y);
    pool.sprite.scale.setScalar(0.28 + u * 0.55);
    pool.mat.opacity = (1 - u) * 0.85;
    pool.mat.color.set(fl.color || '#ffffff');
  });

  // — PARTÍCULAS (chispas + confeti) —
  var posP = nodos.partesGeo.attributes.position.array;
  var colP = nodos.partesGeo.attributes.color.array;
  var vivas = 0;
  var colTmp = new THREE.Color();
  for (var ip = F.partes.length - 1; ip >= 0; ip--) {
    var p2 = F.partes[ip];
    var vida2 = (t - p2.t0) / (p2.vida * 1000);
    if (vida2 >= 1) { F.partes.splice(ip, 1); continue; }
    p2.x += p2.vx * dt; p2.y += p2.vz * dt;
    p2.h += p2.vh * dt; p2.vh -= G * 0.45 * dt;
    if (p2.h < 0.02 && p2.vh < 0) { p2.h = 0.02; p2.vh = 0; }
    if (vivas < nodos.MAXP) {
      posP[vivas * 3] = p2.x; posP[vivas * 3 + 1] = p2.h; posP[vivas * 3 + 2] = p2.y;
      var fade = 1 - vida2;
      colTmp.set(p2.color || '#ffffff').multiplyScalar(clamp(fade, 0, 1));
      colP[vivas * 3] = colTmp.r; colP[vivas * 3 + 1] = colTmp.g; colP[vivas * 3 + 2] = colTmp.b;
      vivas++;
    }
  }
  for (var iv = vivas; iv < nodos.MAXP; iv++) posP[iv * 3 + 1] = -999;
  nodos.partesGeo.attributes.position.needsUpdate = true;
  nodos.partesGeo.attributes.color.needsUpdate = true;

  // — liberar pools cuya fuente ya no existe —
  nodos.ondas.forEach(function (o) {
    if (o.viva && !F.ondas.some(function (p) { return Math.abs(p.x - o.mesh.position.x) < 0.02 && Math.abs(p.y - o.mesh.position.z) < 0.02; })) {
      o.viva = false; o.mesh.visible = false;
    }
  });
  nodos.portales.forEach(function (o) {
    if (o.viva && !F.portales.some(function (p) { return Math.abs(p.x - o.mesh.position.x) < 0.02 && Math.abs(p.y - o.mesh.position.z) < 0.02; })) {
      o.viva = false; o.mesh.visible = false;
    }
  });
  nodos.rayos.forEach(function (o) {
    if (o.viva && !F.rayos.some(function (p) { return Math.abs(p.x - o.mesh.position.x) < 0.05 && Math.abs(p.y - o.mesh.position.z) < 0.05; })) {
      o.viva = false; o.mesh.visible = false;
    }
  });
  nodos.flashes.forEach(function (o) {
    if (o.viva && !F.flashes.some(function (p) { return Math.abs(p.x - o.sprite.position.x) < 0.03 && Math.abs(p.y - o.sprite.position.z) < 0.03; })) {
      o.viva = false; o.sprite.visible = false;
    }
  });

  // — guía PRISMA —
  if (F.guia && t - F.guia.t0 < 3000) {
    nodos.guia.visible = true;
    var gp = nodos.guia.geometry.attributes.position.array;
    gp[0] = F.guia.x0; gp[1] = 0.016; gp[2] = F.guia.y0;
    gp[3] = F.guia.x1; gp[4] = 0.016; gp[5] = F.guia.y1;
    nodos.guia.geometry.attributes.position.needsUpdate = true;
    nodos.guia.computeLineDistances();
  } else nodos.guia.visible = false;

  // — CRONO: la arena se apaga un poco (tiempo pesado) —
  // (vigneta DOM + azul frío de la bola ya lo venden; sin tocar luces por frame)

  renderer.render(escena, camara);
}

/* =====================================================================
 * 14 · HUD DOM (marcador · barra · poder activo · banner · cuenta)
 * ===================================================================== */
function refrescaHUDMarcador() {
  document.getElementById('mj').textContent = String(F.mj);
  document.getElementById('mc').textContent = String(F.mc);
}
function boomMarcador() {
  try {
    var el = document.getElementById('marcador');
    el.classList.remove('boom');
    void el.offsetWidth;              // reinicia la animación CSS
    el.classList.add('boom');
  } catch (eBM) { /* el jugo nunca rompe la partida */ }
}
function refrescaHUDBarra() {
  var b = document.getElementById('barra');
  var pct = clamp(F.barra['jugador'], 0, 1) * 100;
  b.style.width = pct + '%';
  b.classList.toggle('llena', pct >= 99);
}
function refrescaHUDInfo() {
  var el = document.getElementById('infoRally');
  if (F.fase === 'servicio')
    el.textContent = txtSeguro(F.servidor === 'jugador' ? T.tuServicio : T.sacaCPU);
  else if (F.fase === 'vuelo')
    el.textContent = txtSeguro(T.rally) + ' ' + F.rallyGolpeos + ' · ' + txtSeguro(T.golpeos) + ' ' + F.golpeos;
  else el.textContent = '—';
}
function refrescaHUDPoder() {
  var caja = document.getElementById('poderActivo');
  var a = F.activo['jugador'];
  if (!a) { caja.classList.add('oculto'); return; }
  var p = poderPor(a.id);
  caja.classList.remove('oculto');
  document.getElementById('paIcono').src = p.png;
  document.getElementById('paNombre').textContent = txtSeguro(ES ? p.es : p.en, p.id.toUpperCase());
}

/* — banner cinematográfico (DOM sobre el 3D) — */
var tBanner = null, bannerTok = 0;
function pintaBannerDOM() {
  try {
    var caja = document.getElementById('banner');
    var txt = document.getElementById('bannerTxt');
    var ico = document.getElementById('bannerIcono');
    if (!caja || !txt) return;
    txt.textContent = txtSeguro(F.banner.txt);
    txt.style.color = F.banner.color || '#ffffff';
    caja.style.top = F.auto ? '74%' : '24%';   // en el menú, bajo el panel de vidrio
    txt.style.textShadow = '0 0 18px ' + (F.banner.color || '#35e0ff') + 'cc, 0 0 46px rgba(0,0,0,0.75)';
    if (F.banner.png) {
      ico.src = F.banner.png;
      ico.style.display = 'block';
      imagenPoder(F.banner.png);      // precacha (la sonda cuenta las peticiones)
    } else {
      ico.style.display = 'none';
    }
    caja.classList.add('visible');
    var tok = ++bannerTok;
    if (tBanner) clearTimeout(tBanner);
    tBanner = setTimeout(function () {
      try { if (tok === bannerTok) caja.classList.remove('visible'); } catch (eB2) { }
    }, F.banner.dur);
  } catch (eB1) { /* el banner nunca rompe la partida */ }
}

/* — cuenta atrás gigante — */
function pintaCuentaDOM() {
  try {
    var el = document.getElementById('cuenta');
    if (F.fase === 'cuenta' && F.cuenta) {
      var n = String(F.cuenta.n);
      if (el.textContent !== n) {
        el.textContent = n;
        el.classList.remove('visible');
        void el.offsetWidth;
        el.classList.add('visible');
      }
    } else {
      el.textContent = '';
      el.classList.remove('visible');
    }
  } catch (eC) { /* la cuenta nunca rompe la partida */ }
}

/* — viñeta de color del poder (capa DOM) — */
function pintaVignetaDOM(t) {
  try {
    var el = document.getElementById('vigneta');
    if (F.vigneta) {
      var uv = (t - F.vigneta.t0) / 700;
      if (uv >= 1) { F.vigneta = null; el.style.opacity = '0'; return; }
      el.style.background = 'radial-gradient(ellipse at center, rgba(0,0,0,0) 42%, ' + (F.vigneta.color || '#e8862e') + ' 160%)';
      el.style.opacity = String(0.30 * (1 - uv));
    } else if (el.style.opacity !== '0') el.style.opacity = '0';
  } catch (eV) { /* la viñeta nunca rompe la partida */ }
}

/* — lemas del menú: rotan cada 5,5 s — */
var lemaIdx = 0;
setInterval(function () {
  try {
    var el = document.getElementById('subInicio');
    if (el && !document.getElementById('panelInicio').classList.contains('oculto')) {
      lemaIdx = (lemaIdx + 1) % LEMAS.length;
      el.textContent = txtSeguro(LEMAS[lemaIdx], LEMAS[0]);
    }
  } catch (eL) { /* el lema nunca rompe nada */ }
}, 5500);

/* =====================================================================
 * 15 · ENTRADA (ratón/dedo 1:1 sobre la MESA COMPLETA vía raycast 3D)
 * ===================================================================== */
var prevPala = { x: 0, y: 1.55, t: 0 };
function apuntaCliente(pxx, pyy) {
  var nx = 0, ny = 1.55;
  try {
    if (R3.ok && camara && raycaster) {
      vecTmp.set((pxx / window.innerWidth) * 2 - 1, -(pyy / window.innerHeight) * 2 + 1);
      raycaster.setFromCamera(vecTmp, camara);
      var pto = raycaster.ray.intersectPlane(planoMesa, new THREE.Vector3());
      if (pto) { nx = pto.x; ny = pto.z; }
    } else {
      nx = ((pxx / window.innerWidth) * 2 - 1) * 1.4;
      ny = 1.9 - ((pyy / window.innerHeight) * 2 - 1) * 1.2;
    }
  } catch (eR0) { /* puntero fuera del plano: último valor */ }
  nx = clamp(nx, -PALA_X_MAX, PALA_X_MAX);
  ny = clamp(ny, PALA_Z_MIN, PALA_Z_MAX);
  var t = ahoraMs();
  var dt = Math.max(0.008, (t - prevPala.t) / 1000);
  F.palavx = F.palavx * 0.62 + ((nx - prevPala.x) / dt) * 0.38;   // EMA del gesto
  F.palavy = F.palavy * 0.62 + ((ny - prevPala.y) / dt) * 0.38;
  prevPala = { x: nx, y: ny, t: t };
  F.palax = nx; F.palay = ny;
  if (F.fase === 'servicio' && F.servidor === 'jugador') {
    F.bolax = F.palax; F.bolay = Math.max(F.palay - 0.18, 0.2);
  }
}

/* =====================================================================
 * 16 · BUCLE (rAF · clamp dt 50 ms — lección REC1)
 * ===================================================================== */
var ultimoT = 0;
var dtF = 0.016;
function bucle(t) {
  requestAnimationFrame(bucle);
  try {
    var dt = ultimoT ? clamp((t - ultimoT) / 1000, 0, 0.05) : 0.016;
    ultimoT = t;
    dtF = dt;
    // — CUENTA ATRÁS (solo partida real; 3 · 2 · 1 con blip) —
    if (F.fase === 'cuenta') {
      if (!F.cuenta) { F.cuenta = { n: 3, t0: t }; sonido('cuenta'); }
      else if (t - F.cuenta.t0 >= 650) {
        F.cuenta.n--; F.cuenta.t0 = t;
        if (F.cuenta.n <= 0) { F.cuenta = null; arrancaServicio(); sonido('cuentaGo'); }
        else sonido('cuenta');
      }
    }
    if (F.fase === 'servicio' || F.fase === 'vuelo') {
      if (F.auto) {
        // MODO ATRACCIÓN: las dos palas son IA + poderes espectáculo al azar
        if (t >= F.autoPoderT) {
          F.autoPoderT = t + azar(3600, 6400);
          activarPoder(Math.random() < 0.5 ? 'jugador' : 'cpu',
                       PODERES[Math.floor(Math.random() * PODERES.length)], false);
        }
        if (F.fase === 'vuelo' && F.debeDevolver === 'jugador') tickAutoJugador(dt);
        tickCPU(dt);
        tickBola(dt, t);
        F.trail.push({ x: F.bolax, y: F.bolay, h: F.bolah });
        if (F.trail.length > 14) F.trail.shift();
      } else {
        // el jugador SIEMPRE puede golpear cuando la bola entra en su radio
        if (F.fase === 'vuelo' && F.debeDevolver === 'jugador') {
          if (!golpeoJugador()) { tickClones(); tickSalva(); }
        }
        tickCPU(dt);
        tickBola(dt, t);
        F.trail.push({ x: F.bolax, y: F.bolay, h: F.bolah });
        if (F.trail.length > 14) F.trail.shift();
        refrescaHUDInfo();
      }
    } else if (F.fase === 'punto') {
      tickBola(0, t);   // no-op guardado por fase
    }
    tickPoderes(t);
    if (F.shake > 0) F.shake = Math.max(0, F.shake - dt * 1.4);
    // vida de los efímeros
    for (var i = F.cristales.length - 1; i >= 0; i--)
      if (t - F.cristales[i].t0 > F.cristales[i].vida) F.cristales.splice(i, 1);
    for (var j = F.rayos.length - 1; j >= 0; j--)
      if (t - F.rayos[j].t0 > 320) F.rayos.splice(j, 1);
    for (var k = F.portales.length - 1; k >= 0; k--)
      if (t - F.portales[k].t0 > 700) F.portales.splice(k, 1);
    for (var m = F.ondas.length - 1; m >= 0; m--)
      if (t - F.ondas[m].t0 > 600) F.ondas.splice(m, 1);
    for (var mm = F.flashes.length - 1; mm >= 0; mm--)
      if (t - F.flashes[mm].t0 > 200) F.flashes.splice(mm, 1);
    // HUD del poder activo (anillo de tiempo)
    var a = F.activo['jugador'];
    if (a && !F.auto) {
      var queda = Math.max(0, (a.tFin - t) / 1000);
      document.getElementById('paTiempo').textContent = Math.ceil(queda) + ' s';
    }
    pintaCuentaDOM();
    pintaVignetaDOM(t);
    render3D(t, dt);
  } catch (eB) {
    // FILOSOFÍA DE LA CASA: un fallo JAMÁS congela el frame
    try { console.warn('[RALLY] tick:', eB && eB.message); } catch (eC2) { }
  }
}

/* =====================================================================
 * 17 · ARRANQUE / PARTIDA NUEVA / IDIOMA / SONIDO / CTA / DEBUG
 * ===================================================================== */
function aplicaIdiomaDOM() {
  var mapa = {
    subInicio: LEMAS[0],
    c1: ES ? 'Mueve el ratón (o el dedo): tu pala sigue al cursor 1 a 1' : 'Move your mouse (or finger): the paddle follows 1:1',
    c2: ES ? 'Velocidad del gesto = POTENCIA · curva del gesto = EFECTO' : 'Swipe speed = POWER · swipe curve = SPIN',
    c3: ES ? 'Cada devolución llena la barra: ¡SUPERPODER al azar de los 16 reales!' : 'Every return fills the bar: a RANDOM power from the 16 real ones!',
    c4: ES ? 'Primera a 7 puntos (con 2 de ventaja) · el CPU también carga poderes' : 'First to 7 (win by 2) · the CPU charges powers too',
    btnJugar: T.juega, btnRevancha: T.revancha,
    ctaSub: ES ? 'La experiencia completa · física real, salones y campeonatos · gratis en Quest' : 'The full experience · real physics, halls and championships · free on Quest',
    finCtaTit: ES ? '¿Quieres MÁS?' : 'Want MORE?',
    finCtaSub: ES ? 'El VR real: los mismos poderes en 3D, rivales con IA física y 6 campeonatos' : 'The real VR: same powers in 3D, AI rivals and 6 championships',
    barraTxt: T.poder,
  };
  Object.keys(mapa).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.textContent = txtSeguro(mapa[id]);
  });
  document.documentElement.lang = ES ? 'es' : 'en';
}

function arrancarPartida() {
  ensureAudio();
  F = estadoFresco();
  F.auto = false;
  F.audio = !mudo;
  F.fase = 'cuenta';                       // 3 · 2 · 1 con la arena viva
  F.cuenta = null;
  F.t0Partida = ahoraMs();
  document.getElementById('panelInicio').classList.add('oculto');
  document.getElementById('panelFin').classList.add('oculto');
  TELE.ev('demo_start', { lang: ES ? 'es' : 'en', w: window.innerWidth, h: window.innerHeight, v3: true });
  refrescaHUDMarcador(); refrescaHUDBarra(); refrescaHUDPoder();
  refrescaHUDInfo();
}

var mudo = false;
try { mudo = localStorage.getItem('rally_mute') === '1'; } catch (eM0) { }
function aplicaSonido() {
  var b = document.getElementById('btnSonido');
  if (!b) return;
  b.classList.toggle('mute', mudo);
  if (F) F.audio = !mudo;
}
function alternaSonido() {
  mudo = !mudo;
  try { localStorage.setItem('rally_mute', mudo ? '1' : '0'); } catch (eLS) { }
  aplicaSonido();
  if (!mudo) { ensureAudio(); sonido('combo'); }
}

/* — CTA: el embudo mide TODO clic hacia el juego VR — */
['qrImg', 'ctaLink', 'qrImgFin', 'ctaLinkFin'].forEach(function (id) {
  var el = document.getElementById(id);
  if (el) el.addEventListener('click', function () {
    TELE.ev('demo_cta', { zona: id });
    TELE.flush();                     // el clic es el evento que hay que contar sí o sí
  });
});

// — entrada —
var cvIn = document.getElementById('c');
cvIn.addEventListener('pointermove', function (e) { try { apuntaCliente(e.clientX, e.clientY); } catch (eI) { } });
cvIn.addEventListener('pointerdown', function (e) {
  try {
    apuntaCliente(e.clientX, e.clientY);
    if (F.fase === 'servicio' && F.servidor === 'jugador') sacaJugador();
  } catch (eD) { }
});
window.addEventListener('keydown', function (e) {
  try {
    if (e.code === 'Space' && F.fase === 'servicio' && F.servidor === 'jugador') { e.preventDefault(); sacaJugador(); }
  } catch (eK) { }
});
window.addEventListener('pointerdown', ensureAudio, { passive: true });
window.addEventListener('keydown', ensureAudio);
document.getElementById('btnJugar').addEventListener('click', arrancarPartida);
document.getElementById('btnRevancha').addEventListener('click', arrancarPartida);
document.getElementById('btnSonido').addEventListener('click', alternaSonido);

/* — estado inicial: MODO ATRACCIÓN (la mesa 3D juega sola tras el menú) — */
nuevaAuto();
F.audio = !mudo;
aplicaSonido();
aplicaIdiomaDOM();
init3D();
requestAnimationFrame(bucle);

/* — MANIJA DE DEBUG para las sondas Playwright de la casa — */
window.__RALLY = {
  version: VERSION,
  estado: function () {
    return {
      fase: F.fase, mj: F.mj, mc: F.mc, servidor: F.servidor,
      auto: F.auto, cuenta: F.cuenta ? F.cuenta.n : null,
      barraJ: F.barra['jugador'], barraC: F.barra['cpu'],
      poderJ: activo('jugador'), poderC: activo('cpu'),
      golpeos: F.golpeos, rallyGolpeos: F.rallyGolpeos,
      banner: F.banner ? txtSeguro(F.banner.txt) : null,
      bola: { x: F.bolax, y: F.bolay, h: F.bolah },
      r3: { ok: R3.ok, palaGLB: R3.palaCargada },
    };
  },
  banners: function () { return F.bannersVistos.slice(); },
  cam: function () {
    if (!R3.ok) return { ok: false };
    var lista = [];
    escena.children.slice(0, 30).forEach(function (ob) {
      lista.push({ tipo: ob.type, pos: [ +ob.position.x.toFixed(2), +ob.position.y.toFixed(2), +ob.position.z.toFixed(2) ], hijos: ob.children.length });
    });
    return { ok: true, pos: camara.position.toArray().map(function (v) { return +v.toFixed(2); }),
             fov: +camara.fov.toFixed(1), dist: +camDist.toFixed(2), el: CAM_EL,
             nHijos: escena.children.length, hijos: lista };
  },
  teleCola: function () { return TELE.cola().length; },
  teleEventos: function () { return TELE.cola().slice(); },
  gancho: {
    jugar: function () { arrancarPartida(); },
    servir: function () { sacaJugador(); },
    poder: function (id, quien) { activarPoder(quien || 'jugador', poderPor(id), false); },
    punto: function (quien, motivo) {
      // QA: fuerza la fase a vuelo para puntos DETERMINISTAS seguidos
      if (F.fase === 'fin') return;
      F.fase = 'vuelo';
      punto(quien, motivo || 'fuera');
    },
    latido: function () { return { fase: F.fase, errores: 0 }; },
  },
};
})();

