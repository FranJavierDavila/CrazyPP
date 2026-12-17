/* =====================================================================
 * EMBUDO1 · CRAZY RALLY · v2 «SPECTACLE» (rama embudo1 · NO mergeable
 * hasta validarla el dueño)
 * ---------------------------------------------------------------------
 * REVÁLIDA DEL DUEÑO tras ver la candidata 255: «el juego tiene muy poco
 * enganche, es poco atractivo, debe ser algo mucho más llamativo como
 * preludio al juego de VR». Esta v2 es la respuesta:
 *
 *   1 · MODO ATRACCIÓN: detrás del menú, la mesa JUEGA SOLA (CPU vs CPU
 *       con poderes al azar) — espectáculo desde el segundo 0.
 *   2 · JUGO: shake · slow-mo al punto · zoom-punch · ondas de choque en
 *       cada golpe · flashes · confeti · viñeta de color por poder ·
 *       focos de escenario que barren el suelo · destellos de público ·
 *       rejilla que late con el rally · mesa con borde neón.
 *   3 · SONIDO sintético rico (WebAudio, cero assets): golpe con tono que
 *       SUBE con el rally · arpegios de punto · barrido de poder ·
 *       fanfarria final · botón de sonido con memoria.
 *   4 · TELEVENDAS: lemas rotando en el menú · avisos «esto es el 10%»
 *       durante la partida · banner de PUNTO DE PARTIDA · panel final
 *       con el 90% que solo se siente en VR.
 *
 * SE CONSERVA INTACTO EL CONTRATO:
 *   · window.__RALLY (version/estado/gancho/teleEventos) — sondas 18/18
 *   · telemetría pp_tele {e,t,v,sid} batch único, eventos demo_*
 *   · los 16 PODERES REALES (PODERES_PALA + ARCANO_CFG, duraciones exactas)
 *   · QR/CTA a producción · CERO peticiones de red externas
 *   · REC1: dt clamp 50 ms · física try/catch por tick
 *   · main/pages intactas matemáticamente (qa_version / GOLDEN sin tocar)
 * ===================================================================== */
(function () {
'use strict';

/* =====================================================================
 * 1 · CATÁLOGO REAL DE PODERES (PODERES_PALA de c12_pingponggame.js:33013
 *     + ARCANO_CFG.ventanas de c02_cfg_escena.js:903 — duraciones EXACTAS)
 *     png = la insignia circular 256×256 del dueño (assets/externos).
 *     color = color de viñeta/aura de la v2 (espectáculo).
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
 * 2 · i18n MÍNIMO ES/EN (el juego VR es íntegramente ES con EN).
 * ===================================================================== */
var ES = (navigator.language || 'es').toLowerCase().indexOf('en') !== 0;
var T = {
  tuServicio:   ES ? 'TU SERVICIO · CLIC PARA SACAR' : 'YOUR SERVE · TAP TO SERVE',
  sacaCPU:      ES ? 'SACA LA CPU…' : 'CPU SERVING…',
  rally:        ES ? 'RALLY' : 'RALLY',
  golpeos:      ES ? 'GOLPEOS' : 'HITS',
  poder:        ES ? 'SUPERPODER' : 'SUPERPOWER',
  juega:        ES ? 'JUGAR' : 'PLAY',
  revancha:     ES ? 'REVANCHA' : 'REMATCH',
  victoria:     ES ? '¡VICTORIA!' : 'YOU WIN!',
  derrota:      ES ? '¡DERROTA!' : 'YOU LOSE!',
  // motivos del punto (los del árbitro de la casa, versión 2D)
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

/* — lemas del MENÚ (rotan cada 5,5 s) y AVISOS de televenda en partida — */
var LEMAS = ES ? [
  'La mesa juega sola arriba… IMAGINA ESTO EN VR',
  '16 SUPERPODERES reales del juego VR · gratis',
  '¿Velocidad = potencia? Aquí sí · en VR también',
  'Esto es el 10% · el 90% se siente CON EL CUERPO',
  'Sin visor · sin descargas · 1 minuto y ya juegas',
] : [
  'The table plays by itself… NOW IMAGINE IT IN VR',
  '16 REAL superpowers from the VR game · free',
  'Swipe speed = power? Here yes · in VR too',
  'This is the 10% · the 90% you FEEL in your body',
  'No headset · no downloads · 1 minute to play',
];
var TEASERS = ES ? [
  'Esto en VR se siente en el brazo, no en el ratón',
  'Los 16 poderes existen DE VERDAD en el VR',
  'Física real de ping pong · no es un truco de vídeo',
  'Gratis en Meta Quest · sin instalar nada',
  'En VR la mesa es un SALÓN ENTERO a tu alrededor',
  '¿A que el 2D engancha? El VR es OTRA DIMENSIÓN',
] : [
  'In VR you feel it in your arm, not your mouse',
  'The 16 powers REALLY exist in VR',
  'Real ping pong physics · not a video trick',
  'Free on Meta Quest · nothing to install',
  'In VR the table is a WHOLE HALL around you',
  'Hooked on 2D? VR is ANOTHER DIMENSION',
];

/* =====================================================================
 * 3 · TELEMETRÍA pp_tele (contrato EXACTO de __PP_TELE · c00:4118)
 *     · evento: { e, t: Date.now(), v, sid, ...datos }
 *     · lote: ARRAY JSON plano por sendBeacon text/plain o fetch no-cors
 *     · opt-out: localStorage 'pp_tele' === '0'
 *     · BATCH ÚNICO al fin de la partida + pagehide/ocultar
 *     · v2: el MODO ATRACCIÓN no telemetriza (solo la partida real).
 * ===================================================================== */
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
    var e = { e: String(nombre), t: Date.now(), v: 'embudo1-demo2', sid: sid };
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
 * ===================================================================== */
var MESA_W = 1.525, MESA_L = 2.74;      // mesa reglamentaria ITTF (m)
var MESA_HW = MESA_W / 2, MESA_HL = MESA_L / 2;
var RED_H = 0.1525;                     // altura reglamentaria de la red
var G = 9.8;                            // gravedad del eje de ALTURA (m/s²)
var K_MAGNUS = 0.42;                    // deriva lateral por unidad de spin
var BOLA_R = 0.042;                     // radio de la bola (m) — visual
var PALA_R = 0.16;                      // radio visual de la pala (m)
var HIT_R = 0.34;                       // radio de asistencia de golpeo (m)
var CPU_Y = -1.72;                      // línea de la pala CPU
var GANA_A = 7, VENTAJA = 2, TECHO = 15;
var PODER_META = 1.0, LLENADO = 0.13, LLENADO_RALLY_LARGO = 0.05;

var cv = document.getElementById('c');
var ctx = cv.getContext('2d');
var escala = 200, cx = 0, cy = 0, ancho = 0, alto = 0;   // px/m y centro
var dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));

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
    bolax: 0, bolay: 0.9, bolavx: 0, bolavy: 0,   // bola (m)
    bolah: 0.1, bolavh: 0, bolaSpin: 0,
    trail: [], cristales: [], rayos: [], portales: [], ondas: [], partes: [],
    flashes: [],             // v2: destellos de impacto
    banner: null,            // {txt, color, t0, dur, sub}
    shake: 0,
    slowmoT0: -9999,         // v2: slow-mo al punto
    zoomT0: -9999,           // v2: zoom-punch
    hitT: -9999,             // v2: squash de la bola al golpear
    vigneta: null,           // v2: {color, t0}
    cuenta: null,            // v2: cuenta atrás 3-2-1 {n, t0}
    autoPoderT: 0,           // v2: próximo poder del modo atracción
    mpDicho: false,          // v2: PUNTO DE PARTIDA ya anunciado
    comboDicho: {},          // v2: hitos de rally ya celebrados
    t0Partida: 0, poderesUsados: 0,
    cpuX: 0, cpuVX: 0,
    palax: 0, palay: 1.9, palavx: 0, palavy: 0,   // pala del jugador (m/s)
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
 * 5 · AUDIO SINTÉTICO v2 (WebAudio, cero assets)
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
 * 6 · GEOMETRÍA PANTALLA ⇄ MUNDO (m → px; el +y del mundo es el lado del
 *     jugador y se dibuja ABAJO).
 * ===================================================================== */
function reescala() {
  ancho = cv.clientWidth; alto = cv.clientHeight;
  cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx = ancho / 2; cy = alto / 2;
  var margenV = 0.55;
  escala = Math.min(ancho / ((MUNDO_X()) * 2), alto / ((MUNDO_Y()) * 2 + margenV * 2)) * 0.97;
}
function MUNDO_X() { return 1.95; }
function MUNDO_Y() { return 2.5; }
function px(mx) { return cx + mx * escala; }
function py(my) { return cy + my * escala; }   // el lado del JUGADOR (+y) dibuja ABAJO
function wx(pxx) { return (pxx - cx) / escala; }
function wy(pyy) { return (pyy - cy) / escala; }

/* =====================================================================
 * 7 · PODERES: ACTIVACIÓN, BLOQUEO POR ANCLA Y DERIVADAS DE ESTADO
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
  banner((ES ? p.es : p.en) + ' · ' + p.dur + ' s', p.color || '#e8862e', p);
  // — JUGO v2: viñeta de color + zoom-punch + shake al activar —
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
      var rivalY = quien === 'jugador' ? azar(-1.30, -0.25) : azar(0.25, 1.30);
      var rx = azar(-0.70, 0.70);
      F.rayos.push({ x: rx, y: rivalY, t0: t });
      F.shake = Math.max(F.shake, 0.22);
      F.vigneta = { color: '#ffe97a', t0: t };
      sonido('rayo');
      // si la bola estaba sobre ese lado cerca del impacto: ROMPE (punto)
      var ladoBolaBien = quien === 'jugador' ? (F.bolay < -0.18) : (F.bolay > 0.18);
      var dx = F.bolax - rx, dy = F.bolay - rivalY;
      if (ladoBolaBien && Math.sqrt(dx * dx + dy * dy) < 0.38 && F.fase === 'vuelo') {
        explota(F.bolax, F.bolay, '#ffffff', 14);
        flash(F.bolax, F.bolay, '#ffffff');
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
 * 8 · EFECTOS: banner · partículas · confeti · flashes · televendas
 * ===================================================================== */
function banner(txt, color, p) {
  F.banner = { txt: txt, color: color || '#ffffff', t0: ahoraMs(), dur: p ? 1900 : 1400, png: p ? p.png : null };
  if (p && !F.auto) refrescaHUDPoder();
}
function explota(x, y, color, n) {
  for (var i = 0; i < (n || 8); i++) {
    var a = azar(0, Math.PI * 2), v = azar(0.4, 2.2);
    F.partes.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: azar(0.3, 0.7), t0: ahoraMs(), color: color, r: azar(0.015, 0.04) });
  }
  if (F.partes.length > 260) F.partes.splice(0, F.partes.length - 260);
}
/** Confeti v2: rectangulitos girando (victoria / cierre del modo atracción) */
function confeti(n) {
  var colores = ['#ffd479', '#7fb1ff', '#ff6b74', '#7fff9e', '#35e0ff', '#ff6bd6'];
  for (var i = 0; i < (n || 40); i++) {
    F.partes.push({
      x: azar(-1.6, 1.6), y: azar(0.2, 2.4),
      vx: azar(-0.5, 0.5), vy: azar(0.3, 1.8),
      vida: azar(0.9, 1.9), t0: ahoraMs(),
      color: colores[i % colores.length], r: azar(0.018, 0.045),
      rect: true, rot: azar(0, Math.PI * 2), vrot: azar(-6, 6),
    });
  }
  if (F.partes.length > 300) F.partes.splice(0, F.partes.length - 300);
}
/** Flash aditivo en el punto de impacto (v2) */
function flash(x, y, color) {
  F.flashes.push({ x: x, y: y, color: color, t0: ahoraMs() });
  if (F.flashes.length > 10) F.flashes.shift();
}
/** TELEVENDA v2: tostada discreta cerca del CTA (solo partida real) */
var tTeaser = null;
function ensenaTeaser() {
  try {
    var el = document.getElementById('teaserToast');
    if (!el) return;
    el.textContent = TEASERS[Math.floor(Math.random() * TEASERS.length)];
    el.classList.add('visible');
    if (tTeaser) clearTimeout(tTeaser);
    tTeaser = setTimeout(function () { el.classList.remove('visible'); }, 3400);
  } catch (eT) { /* el televenda nunca rompe la partida */ }
}

/* =====================================================================
 * 9 · GOLPEOS (jugador + CPU + auto del modo atracción) — el corazón de
 *     «velocidad = potencia, curvatura = efecto»
 * ===================================================================== */
/** Lanza la bola desde (x,y,h) hacia un primer bote legal en el lado rival.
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
  // — JUGO v2: flash + onda + shake proporcional a la potencia + squash —
  F.hitT = ahoraMs();
  F.ondas.push({ x: x, y: y, t0: ahoraMs(), chico: true });
  flash(x, y, quien === 'jugador' ? '#ff9aa2' : '#9ec3ff');
  F.shake = Math.max(F.shake, T < 0.6 ? 0.14 : 0.07);
  // — hitos de rally (solo partida real; el modo atracción celebra también,
  //    pero sin telemetría) —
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

/* — v2 · MODO ATRACCIÓN: la pala del «jugador» también es IA — */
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
  objetivo = clamp(objetivo + azar(-1, 1) * 0.24, -1.30, 1.30);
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
    F.bolax = F.palax; F.bolay = F.palay - 0.15; F.bolah = 0.15;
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
function T0() { return T; }

/* =====================================================================
 * 10 · BOLA: integración, BOTE, RED y resolución de puntos
 * ===================================================================== */
function tickBola(dt, t) {
  if (F.fase !== 'vuelo') return;
  var ts = timeScale();                       // SÚPER CRONO: la bola al 62 %
  if (t - F.slowmoT0 < 550) ts *= 0.30;       // v2: slow-mo al punto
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
      explota(prevX, 0, '#ffffff', 6);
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
      explota(F.bolax, F.bolay, '#cfe0ff', 5);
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
  if (Math.abs(F.bolax) > MUNDO_X() + 0.4 || Math.abs(F.bolay) > MUNDO_Y() + 0.4) {
    if (F.botesRival >= 1) punto(F.lastHitter, 'nolego');
    else punto(F.lastHitter === 'jugador' ? 'cpu' : 'jugador', 'fuera');
  }
}

/* — CRIPTONITA: cristales y su rotura — */
function siembraCristales(ladoObjetivo) {
  var n = 1 + Math.floor(Math.random() * 3);            // 1..5 según met; demo 1..3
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
      explota(c.x, c.y, '#7fff9e', 12);
      flash(c.x, c.y, '#7fff9e');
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
 * 11 · PUNTOS, MARCADOR, SERVICIO, CUENTA ATRÁS Y FIN
 * ===================================================================== */
function punto(quien, motivo) {
  if (F.fase !== 'vuelo') return;
  if (quien === 'jugador') F.mj++; else F.mc++;
  F.rallyMax = Math.max(F.rallyMax, F.rallyGolpeos);
  if (!F.auto) TELE.ev('demo_punto', { quien: quien, motivo: motivo, mj: F.mj, mc: F.mc, rg: F.rallyGolpeos });
  // — JUGO v2: slow-mo + zoom + shake + flash + arpegio —
  F.slowmoT0 = ahoraMs();
  F.zoomT0 = ahoraMs();
  F.shake = Math.max(F.shake, 0.26);
  flash(F.bolax, F.bolay, quien === 'jugador' ? '#ffd479' : '#7fb1ff');
  if (F.auto) { sonido(quien === 'jugador' ? 'puntoMas' : 'puntoMenos'); }
  else { sonido(quien === 'jugador' ? 'puntoMas' : 'puntoMenos'); }
  if (motivo === 'rayo') F.shake = Math.max(F.shake, 0.3);
  banner(T[motivo] || motivo, quien === 'jugador' ? '#ff6b74' : '#7fb1ff');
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
    F.bolax = F.palax; F.bolay = F.palay - 0.18; F.bolah = 0.12;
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
  document.getElementById('finTitulo').textContent = gana ? T.victoria : T.derrota;
  document.getElementById('finTitulo').style.color = gana ? '#ffd479' : '#ff6b74';
  document.getElementById('finMarcador').textContent = F.mj + ' · ' + F.mc;
  document.getElementById('finStats').textContent = T.finStats(F.golpeos, F.rallyMax, F.poderesUsados);
  document.getElementById('panelFin').classList.remove('oculto');
  confeti(gana ? 70 : 40);
  F.shake = Math.max(F.shake, 0.3);
  F.zoomT0 = ahoraMs();
  sonido('fin');
}

/* — v2 · arranque del MODO ATRACCIÓN (menú con la mesa viva) — */
function nuevaAuto() {
  F = estadoFresco();
  F.auto = true;
  F.fase = 'servicio';
  F.servidor = Math.random() < 0.5 ? 'jugador' : 'cpu';
  F.autoPoderT = ahoraMs() + 2200;
  arrancaServicio();
}

/* =====================================================================
 * 12 · CPU: predicción del cruce (misma integración, copia barata)
 * ===================================================================== */
function predecirCruce(yObjetivo) {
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
    if ((prevY - yObjetivo) * (y - yObjetivo) <= 0 && Math.abs(prevY - y) > 1e-6) return x;
    if (Math.abs(y) > MUNDO_Y() + 0.4 || Math.abs(x) > MUNDO_X() + 0.4) break;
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
 * 13 · RENDER v2 (canvas 2D · vista cenital · espectáculo: focos, neón,
 *     viñetas, flashes, confeti, slow-mo/zoom — todo en escalas reales)
 * ===================================================================== */
function hexA(hex, alfa) {
  try {
    var h = String(hex).replace('#', '');
    var r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(alfa, 0, 1) + ')';
  } catch (eH) { return 'rgba(255,255,255,' + clamp(alfa, 0, 1) + ')'; }
}
function colorVigor() {
  if (!F) return '#4d9fff';
  var a = F.activo['jugador'], b = F.activo['cpu'];
  if (a) return poderPor(a.id).color;
  if (b) return poderPor(b.id).color;
  return '#4d9fff';
}
/* — destellos de «público» (posiciones fijas, parpadeo aleatorio) — */
var CHISPAS = [];
(function () {
  for (var i = 0; i < 16; i++) {
    var lado = Math.random() < 0.5 ? -1 : 1;
    CHISPAS.push({
      fx: lado * azar(0.72, 0.97),
      fy: azar(0.06, 0.42),
      periodo: azar(1.6, 4.2), fase: azar(0, 4),
    });
  }
})();

function dibujaFocos(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (var i = 0; i < 2; i++) {
    var faseL = t * 0.00035 * (i === 0 ? 1 : -1.3) + i * 2.1;
    var ang = Math.sin(faseL) * 0.55;
    var origenX = i === 0 ? ancho * 0.22 : ancho * 0.78;
    var largo = alto * 1.15;
    var despl = Math.tan(ang) * largo;
    var c = i === 0 ? '77,124,255' : '184,92,255';
    var grad = ctx.createLinearGradient(origenX, -40, origenX + despl * 0.5, largo);
    grad.addColorStop(0, 'rgba(' + c + ',0.13)');
    grad.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(origenX - 34, -40);
    ctx.lineTo(origenX + despl - 150, largo);
    ctx.lineTo(origenX + despl + 150, largo);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function dibuja(t) {
  ctx.clearRect(0, 0, ancho, alto);
  // sacudida (REC1-style honesta: se mide, no se finge)
  var sx = 0, sy = 0;
  if (F.shake > 0) { sx = azar(-6, 6) * F.shake * 4; sy = azar(-6, 6) * F.shake * 4; }
  ctx.save(); ctx.translate(sx, sy);
  // — zoom-punch v2 (al punto y al activar poder) —
  var uz = (t - F.zoomT0) / 600;
  if (uz >= 0 && uz < 1) {
    var z = 1 + 0.055 * (1 - uz);
    ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy);
  }

  // — suelo con rejilla que LATE con el rally (v2) —
  var gSuelo = ctx.createLinearGradient(0, 0, 0, alto);
  gSuelo.addColorStop(0, '#0a1530'); gSuelo.addColorStop(0.5, '#081020'); gSuelo.addColorStop(1, '#0a1530');
  ctx.fillStyle = gSuelo; ctx.fillRect(0, 0, ancho, alto);
  dibujaFocos(t);
  var alfaGrid = 0.08 + 0.10 * Math.min(1, F.rallyGolpeos / 12);
  ctx.strokeStyle = 'rgba(60,90,166,' + alfaGrid.toFixed(3) + ')'; ctx.lineWidth = 1;
  for (var gy = -3; gy <= 3; gy += 0.5) {
    ctx.beginPath(); ctx.moveTo(px(-MUNDO_X()), py(gy)); ctx.lineTo(px(MUNDO_X()), py(gy)); ctx.stroke();
  }
  for (var gx = -2; gx <= 2; gx += 0.5) {
    ctx.beginPath(); ctx.moveTo(px(gx), py(-MUNDO_Y())); ctx.lineTo(px(gx), py(MUNDO_Y())); ctx.stroke();
  }
  // — chispas del público (v2) —
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (var ic = 0; ic < CHISPAS.length; ic++) {
    var ch = CHISPAS[ic];
    var uc = ((t / 1000 + ch.fase) % ch.periodo);
    if (uc < 0.16) {
      var alfaCh = Math.sin(Math.PI * uc / 0.16);
      ctx.fillStyle = 'rgba(255,244,214,' + (0.8 * alfaCh).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(ch.fx * ancho, ch.fy * alto, 1.4 + 1.3 * alfaCh, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();

  // — mesa ITTF azul con borde NEÓN del poder activo (v2) + líneas blancas —
  var mx0 = px(-MESA_HW), mx1 = px(MESA_HW), my0 = py(MESA_HL), my1 = py(-MESA_HL);
  var vigor = colorVigor();
  var gMesa = ctx.createLinearGradient(0, my0, 0, my1);
  gMesa.addColorStop(0, '#1a6ac9'); gMesa.addColorStop(0.5, '#1560b4'); gMesa.addColorStop(1, '#125399');
  ctx.fillStyle = gMesa;
  ctx.fillRect(mx0, my0, mx1 - mx0, my1 - my0);
  ctx.save();
  ctx.shadowColor = vigor; ctx.shadowBlur = 18;
  ctx.strokeStyle = hexA(vigor, 0.85); ctx.lineWidth = 3;
  ctx.strokeRect(mx0, my0, mx1 - mx0, my1 - my0);
  ctx.restore();
  ctx.strokeStyle = '#dbe7f5'; ctx.lineWidth = 1.4;
  ctx.strokeRect(mx0, my0, mx1 - mx0, my1 - my0);
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(219,231,245,0.75)';
  ctx.beginPath(); ctx.moveTo(px(0), my0); ctx.lineTo(px(0), my1); ctx.stroke();   // línea central

  // — CRISTALES de criptonita —
  F.cristales.forEach(function (c) {
    var vida = 1 - (t - c.t0) / c.vida;
    if (vida <= 0) return;
    ctx.globalAlpha = clamp(vida, 0.25, 1);
    ctx.fillStyle = '#54e07f';
    ctx.strokeStyle = '#a9ffc4'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px(c.x), py(c.y + c.r));
    ctx.lineTo(px(c.x + c.r * 0.8), py(c.y));
    ctx.lineTo(px(c.x), py(c.y - c.r));
    ctx.lineTo(px(c.x - c.r * 0.8), py(c.y));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
  });

  // — red (cinta blanca; SÚPER RED la dobla) —
  var altoRed = alturaRed();
  var banda = Math.max(3, altoRed * escala * 0.85);
  ctx.fillStyle = 'rgba(233,237,242,0.92)';
  ctx.fillRect(px(-MESA_HW - 0.06), py(0) - banda / 2, (MESA_HW + 0.06) * 2 * escala, banda);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(px(-MESA_HW - 0.06), py(0) + banda / 2, (MESA_HW + 0.06) * 2 * escala, 2);

  // — guía PRISMA (línea punteada de tu golpeo) —
  if (F.guia && t - F.guia.t0 < 3000) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.setLineDash([6, 6]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px(F.guia.x0), py(F.guia.y0));
    ctx.lineTo(px(F.guia.x1), py(F.guia.y1)); ctx.stroke();
    ctx.setLineDash([]);
  }

  // — estela de la bola (v2: aditiva, brillo neón) —
  var efectoBola = colorBola();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  F.trail.forEach(function (p, i) {
    var a = (i / F.trail.length) * 0.55;
    ctx.globalAlpha = a;
    ctx.fillStyle = efectoBola.trail;
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), radioBola() * escala * (0.4 + 0.6 * i / F.trail.length), 0, 7);
    ctx.fill();
  });
  ctx.restore(); ctx.globalAlpha = 1;

  // — niebla OSCURIDAD sobre la mitad del rival del poder —
  ['jugador', 'cpu'].forEach(function (quien) {
    if (activo(quien) !== 'oscuridad') return;
    var yRival = quien === 'jugador' ? -1 : 1;
    var yc = py(yRival * 0.85);
    var gN = ctx.createRadialGradient(cx, yc, 10, cx, yc, MESA_HL * escala * 1.15);
    gN.addColorStop(0, 'rgba(10,8,12,0.72)');
    gN.addColorStop(1, 'rgba(10,8,12,0)');
    ctx.fillStyle = gN;
    ctx.fillRect(0, Math.min(yc - MESA_HL * escala, 0), ancho, MESA_HL * escala * 2.3);
  });

  // — clones (palas fantasma a ±50 cm) —
  if (activo('jugador') === 'clon') {
    [-0.50, 0.50].forEach(function (gx2) {
      ctx.strokeStyle = 'rgba(127,212,255,0.75)'; ctx.lineWidth = 2.5;
      ctx.fillStyle = 'rgba(127,212,255,0.22)';
      ctx.beginPath(); ctx.arc(px(gx2), py(1.42), PALA_R * escala, 0, 7);
      ctx.fill(); ctx.stroke();
    });
  }

  // — palas (jugador roja · CPU azul · MEGA las agranda · aura v2) —
  dibujaPala(F.palax, F.palay, 'jugador', t);
  dibujaPala(F.cpuX, CPU_Y, 'cpu', t);

  // — ondas de choque (golpes chicos · SMASH grandes) —
  F.ondas.forEach(function (o) {
    var u = (t - o.t0) / 600;
    if (u > 1) return;
    var radioMax = o.chico ? 0.55 : 1.1;
    ctx.strokeStyle = 'rgba(127,177,255,' + ((1 - u) * (o.chico ? 0.45 : 0.9)).toFixed(3) + ')';
    ctx.lineWidth = o.chico ? 2 : 3;
    ctx.beginPath(); ctx.arc(px(o.x), py(o.y), u * radioMax * escala, 0, 7); ctx.stroke();
  });

  // — portales (vórtices de entrada/salida) —
  F.portales.forEach(function (po) {
    var u = (t - po.t0) / 700;
    if (u > 1 || u < 0) return;
    ctx.strokeStyle = 'rgba(193,127,255,' + (1 - u) + ')'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px(po.x), py(po.y), (0.5 - u * 0.3) * escala, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(px(po.x), py(po.y), (0.3 - u * 0.2) * escala, 0, 7); ctx.stroke();
  });

  // — sombra + bola (tamaño/altura: sombra se separa, bola crece · squash v2) —
  if (F.fase !== 'menu' && F.fase !== 'fin' && F.fase !== 'cuenta') {
    var br = radioBola() * escala;
    var sombraA = clamp(1 - F.bolah * 1.2, 0.15, 0.55);
    ctx.fillStyle = 'rgba(0,0,0,' + sombraA + ')';
    ctx.beginPath();
    ctx.ellipse(px(F.bolax), py(F.bolay), br * 0.9, br * 0.6, 0, 0, 7); ctx.fill();
    var offY = -F.bolah * escala * 0.35;          // la bola "sube" en pantalla
    var rVis = br * (1 + F.bolah * 0.25);
    var uh = (t - F.hitT) / 130;
    var rx = rVis, ry = rVis, rotB = Math.atan2(F.bolavy, F.bolavx);
    if (uh >= 0 && uh < 1) { rx *= 1 + 0.35 * (1 - uh); ry *= 1 - 0.25 * (1 - uh); }  // squash v2
    var grad = ctx.createRadialGradient(px(F.bolax) - rVis * 0.3, py(F.bolay) + offY - rVis * 0.3, rVis * 0.2,
                                        px(F.bolax), py(F.bolay) + offY, rVis * 1.1);
    grad.addColorStop(0, efectoBola.claro); grad.addColorStop(1, efectoBola.oscuro);
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (uh >= 0 && uh < 1) ctx.ellipse(px(F.bolax), py(F.bolay) + offY, rx, ry, rotB, 0, 7);
    else ctx.arc(px(F.bolax), py(F.bolay) + offY, rVis, 0, 7);
    ctx.fill();
    // halo de la bola (v2, aditivo)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexA(vigor, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(F.bolax), py(F.bolay) + offY, rVis * 1.6, 0, 7); ctx.stroke();
    if (efectoBola.halo) {
      ctx.strokeStyle = efectoBola.halo; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(px(F.bolax), py(F.bolay) + offY, rVis * 2.0, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }

  // — rayos (SÚPER ELECTRICIDAD) —
  F.rayos.forEach(function (r) {
    var u = (t - r.t0) / 320;
    if (u > 1) return;
    ctx.strokeStyle = 'rgba(255,255,180,' + (1 - u) + ')';
    ctx.lineWidth = 2.5;
    var yo = py(r.y) - 260;   // los rayos caen SIEMPRE desde arriba
    ctx.beginPath();
    ctx.moveTo(px(r.x), yo);
    var pasos = 4;
    for (var i = 1; i <= pasos; i++) {
      var fy = yo + (py(r.y) - yo) * (i / pasos);
      var fx = px(r.x) + (i < pasos ? azar(-12, 12) : 0);
      ctx.lineTo(fx, fy);
    }
    ctx.stroke();
  });

  // — partículas + confeti (v2) —
  for (var ip = F.partes.length - 1; ip >= 0; ip--) {
    var p2 = F.partes[ip];
    var viva = (t - p2.t0) / (p2.vida * 1000);
    if (viva >= 1) { F.partes.splice(ip, 1); continue; }
    ctx.globalAlpha = 1 - viva;
    ctx.fillStyle = p2.color;
    p2.x += p2.vx * dtF; p2.y += p2.vy * dtF;
    var rp = Math.max(1, p2.r * escala);
    if (p2.rect) {
      p2.rot += p2.vrot * dtF;
      ctx.save();
      ctx.translate(px(p2.x), py(p2.y));
      ctx.rotate(p2.rot);
      ctx.fillRect(-rp, -rp * 0.55, rp * 2, rp * 1.1);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(px(p2.x), py(p2.y), rp, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // — flashes de impacto (v2, aditivos, dentro del mundo) —
  for (var ifl = F.flashes.length - 1; ifl >= 0; ifl--) {
    var fl = F.flashes[ifl];
    var ufl = (t - fl.t0) / 200;
    if (ufl >= 1) { F.flashes.splice(ifl, 1); continue; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var rf = 0.55 * escala * (0.4 + ufl);
    var gf = ctx.createRadialGradient(px(fl.x), py(fl.y), 2, px(fl.x), py(fl.y), rf);
    gf.addColorStop(0, hexA(fl.color, 0.5 * (1 - ufl)));
    gf.addColorStop(1, hexA(fl.color, 0));
    ctx.fillStyle = gf;
    ctx.beginPath(); ctx.arc(px(fl.x), py(fl.y), rf, 0, 7); ctx.fill();
    ctx.restore();
  }

  ctx.restore();   // fin sacudida/zoom

  // — VIÑETA de color del poder (v2, sobre todo el escenario) —
  if (F.vigneta) {
    var uv = (t - F.vigneta.t0) / 700;
    if (uv >= 1) { F.vigneta = null; }
    else {
      var gv = ctx.createRadialGradient(cx, cy, Math.min(ancho, alto) * 0.32, cx, cy, Math.max(ancho, alto) * 0.74);
      gv.addColorStop(0, 'rgba(0,0,0,0)');
      gv.addColorStop(1, hexA(F.vigneta.color, 0.34 * (1 - uv)));
      ctx.fillStyle = gv;
      ctx.fillRect(0, 0, ancho, alto);
    }
  }

  // — banner central (motivos de punto / concesión de poder) —
  if (F.banner) {
    var u2 = (t - F.banner.t0) / F.banner.dur;
    if (u2 >= 1) { F.banner = null; }
    else {
      var alfa = u2 < 0.15 ? u2 / 0.15 : (u2 > 0.7 ? (1 - u2) / 0.3 : 1);
      ctx.globalAlpha = clamp(alfa, 0, 1);
      if (F.banner.png) {
        var img = imagenPoder(F.banner.png);
        if (img) {
          var taman = 74;
          ctx.drawImage(img, cx - taman / 2, alto * 0.30 - taman, taman, taman);
        }
      }
      ctx.font = '800 ' + Math.max(22, Math.round(escala * 0.19)) + 'px Outfit, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = F.banner.color;
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
      ctx.fillText(F.banner.txt, cx, alto * 0.30 + (F.banner.png ? 22 : 0));
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  // — CUENTA ATRÁS v2 (número gigante con pop) —
  if (F.fase === 'cuenta' && F.cuenta) {
    var uc2 = clamp((t - F.cuenta.t0) / 650, 0, 1);
    var escC = 1 + 0.5 * (1 - Math.min(1, uc2 * 2.4));
    var alfaC = uc2 < 0.8 ? 1 : (1 - uc2) / 0.2;
    ctx.globalAlpha = clamp(alfaC, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = '900 ' + Math.round(120 * escC) + 'px Outfit, system-ui, sans-serif';
    ctx.fillStyle = '#e8862e';
    ctx.shadowColor = '#e8862e'; ctx.shadowBlur = 42;
    ctx.fillText(String(F.cuenta.n), cx, cy + 42);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function dibujaPala(x, y, quien, t) {
  var r = radioPalaVisual(quien) * escala;
  var base = quien === 'jugador' ? '#e63946' : '#2a6fd6';
  var borde = quien === 'jugador' ? '#ff8a92' : '#7fb1ff';
  if (activo(quien) === 'mega') { base = '#e8b03a'; borde = '#ffe9b3'; }
  // — AURA v2: brillo pulsante (poder activo · barra llena · base) —
  var carga = F.barra[quien] >= PODER_META;
  var pulso = activo(quien) ? 0.55 + 0.45 * Math.sin(t * 0.008)
            : carga ? 0.40 + 0.30 * Math.sin(t * 0.011) : 0.20;
  var gA = ctx.createRadialGradient(px(x), py(y), r * 0.4, px(x), py(y), r * 2.2);
  gA.addColorStop(0, hexA(base, 0.38 * pulso + 0.08));
  gA.addColorStop(1, hexA(base, 0));
  ctx.fillStyle = gA;
  ctx.beginPath(); ctx.arc(px(x), py(y), r * 2.2, 0, 7); ctx.fill();
  ctx.fillStyle = base;
  ctx.strokeStyle = borde; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px(x), py(y), r, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.arc(px(x) - r * 0.3, py(y) - r * 0.3, r * 0.35, 0, 7); ctx.fill();
  // anillo de asistencia (el margen CANTO1 hecho visible, sutil)
  var rg = (quien === 'jugador' ? radioGolpeoJugador() : 0.36) * escala;
  ctx.strokeStyle = quien === 'jugador' ? 'rgba(230,57,70,0.28)' : 'rgba(42,111,214,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px(x), py(y), rg, 0, 7); ctx.stroke();
}

function colorBola() {
  var a = activo('jugador'), b = activo('cpu');
  if (a === 'fenix' || b === 'fenix')
    return { claro: '#ffd7a1', oscuro: '#e8641e', trail: 'rgba(232,100,30,0.8)' };
  if (a === 'oscuridad' || b === 'oscuridad')
    return { claro: '#3a3a3a', oscuro: '#0c0c0c', trail: 'rgba(20,20,20,0.85)', halo: 'rgba(255,80,40,0.8)' };
  if (a === 'cripto' || b === 'cripto')
    return { claro: '#b4ffc8', oscuro: '#28b45c', trail: 'rgba(84,224,127,0.8)' };
  if (a === 'bolaloca' || b === 'bolaloca')
    return { claro: 'hsl(' + F.hueLoca + ',90%,78%)', oscuro: 'hsl(' + ((F.hueLoca + 40) % 360) + ',85%,45%)',
             trail: 'hsla(' + F.hueLoca + ',90%,60%,0.8)' };
  return { claro: '#ffffff', oscuro: '#b9c4d6', trail: 'rgba(160,190,255,0.8)' };
}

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

/* =====================================================================
 * 14 · HUD DOM (marcador · barra · poder activo · info · televendas)
 * ===================================================================== */
function refrescaHUDMarcador() {
  document.getElementById('mj').textContent = F.mj;
  document.getElementById('mc').textContent = F.mc;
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
    el.textContent = F.servidor === 'jugador' ? T.tuServicio : T.sacaCPU;
  else if (F.fase === 'vuelo')
    el.textContent = T.rally + ' ' + F.rallyGolpeos + ' · ' + T.golpeos + ' ' + F.golpeos;
  else el.textContent = '—';
}
function refrescaHUDPoder() {
  var caja = document.getElementById('poderActivo');
  var a = F.activo['jugador'];
  if (!a) { caja.classList.add('oculto'); return; }
  var p = poderPor(a.id);
  caja.classList.remove('oculto');
  document.getElementById('paIcono').src = p.png;
  document.getElementById('paNombre').textContent = ES ? p.es : p.en;
}

/* — lemas del menú: rotan cada 5,5 s (televenda suave) — */
var lemaIdx = 0;
setInterval(function () {
  try {
    var el = document.getElementById('subInicio');
    if (el && !document.getElementById('panelInicio').classList.contains('oculto')) {
      lemaIdx = (lemaIdx + 1) % LEMAS.length;
      el.textContent = LEMAS[lemaIdx];
    }
  } catch (eL) { /* el lema nunca rompe nada */ }
}, 5500);

/* =====================================================================
 * 15 · ENTRADA (ratón/dedo 1:1 · clic/space saca · audio al primer gesto)
 * ===================================================================== */
var prevPala = { x: 0, y: 1.9, t: 0 };
function apuntaCliente(pxx, pyy) {
  var nx = clamp(wx(pxx), -1.55, 1.55);
  var ny = clamp(wy(pyy), 0.12, 2.55);
  var t = ahoraMs();
  var dt = Math.max(0.008, (t - prevPala.t) / 1000);
  F.palavx = F.palavx * 0.62 + ((nx - prevPala.x) / dt) * 0.38;   // EMA del gesto
  F.palavy = F.palavy * 0.62 + ((ny - prevPala.y) / dt) * 0.38;
  prevPala = { x: nx, y: ny, t: t };
  F.palax = nx; F.palay = ny;
  if (F.fase === 'servicio' && F.servidor === 'jugador') {
    F.bolax = F.palax; F.bolay = F.palay - 0.18;
  }
}
cv.addEventListener('pointermove', function (e) { try { apuntaCliente(e.clientX, e.clientY); } catch (eI) { } });
cv.addEventListener('pointerdown', function (e) {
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
// — el audio nace con el PRIMER GESTO (política autoplay de los navegadores)
window.addEventListener('pointerdown', ensureAudio, { passive: true });
window.addEventListener('keydown', ensureAudio);

/* — botón de sonido (v2 · memoria en localStorage) — */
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

/* =====================================================================
 * 16 · BUCLE (rAF · clamp dt 50 ms — lección REC1: la pestaña oculta no
 *      acumula tiempo; al volver, el dt nace pequeño y sin teletransportes)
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
        F.trail.push({ x: F.bolax, y: F.bolay - F.bolah * 0.35 });
        if (F.trail.length > 14) F.trail.shift();
      } else {
        // el jugador SIEMPRE puede golpear cuando la bola entra en su radio
        if (F.fase === 'vuelo' && F.debeDevolver === 'jugador') {
          if (!golpeoJugador()) { tickClones(); tickSalva(); }
        }
        tickCPU(dt);
        tickBola(dt, t);
        F.trail.push({ x: F.bolax, y: F.bolay - F.bolah * 0.35 });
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
    // HUD del poder activo (anillo de tiempo)
    var a = F.activo['jugador'];
    if (a && !F.auto) {
      var queda = Math.max(0, (a.tFin - t) / 1000);
      document.getElementById('paTiempo').textContent = Math.ceil(queda) + ' s';
    }
    dibuja(t);
  } catch (eB) {
    // FILOSOFÍA DE LA CASA: un fallo JAMÁS congela el frame
    try { console.warn('[RALLY] tick:', eB && eB.message); } catch (eC) { }
  }
}

/* =====================================================================
 * 17 · ARRANQUE / PARTIDA NUEVA / IDIOMA / DEBUG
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
    if (el) el.textContent = mapa[id];
  });
  document.documentElement.lang = ES ? 'es' : 'en';
}

function arrancarPartida() {
  ensureAudio();
  F = estadoFresco();
  F.auto = false;
  F.audio = !mudo;
  F.fase = 'cuenta';                       // v2: 3 · 2 · 1 con la arena viva
  F.cuenta = null;
  F.t0Partida = ahoraMs();
  document.getElementById('panelInicio').classList.add('oculto');
  document.getElementById('panelFin').classList.add('oculto');
  TELE.ev('demo_start', { lang: ES ? 'es' : 'en', w: window.innerWidth, h: window.innerHeight });
  refrescaHUDMarcador(); refrescaHUDBarra(); refrescaHUDPoder();
  refrescaHUDInfo();
}

document.getElementById('btnJugar').addEventListener('click', arrancarPartida);
document.getElementById('btnRevancha').addEventListener('click', arrancarPartida);
document.getElementById('btnSonido').addEventListener('click', alternaSonido);
window.addEventListener('resize', reescala);

/* — estado inicial: MODO ATRACCIÓN (la mesa juega sola detrás del menú) — */
nuevaAuto();
F.audio = !mudo;
aplicaSonido();
aplicaIdiomaDOM();
reescala();
requestAnimationFrame(bucle);

/* — MANIJA DE DEBUG para las sondas Playwright de la casa (patrón
 *   window.__PP_GAME): inerte en juego normal, determinista en QA — */
window.__RALLY = {
  version: 'embudo1-demo2',
  estado: function () {
    return {
      fase: F.fase, mj: F.mj, mc: F.mc, servidor: F.servidor,
      auto: F.auto, cuenta: F.cuenta ? F.cuenta.n : null,
      barraJ: F.barra['jugador'], barraC: F.barra['cpu'],
      poderJ: activo('jugador'), poderC: activo('cpu'),
      golpeos: F.golpeos, rallyGolpeos: F.rallyGolpeos,
      bola: { x: F.bolax, y: F.bolay, h: F.bolah },
    };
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
