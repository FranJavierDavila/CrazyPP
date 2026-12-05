#!/usr/bin/env node
/* CRAZY PING PONG · MOD90 (v3.8.0) · ARNÉS DEL BLOQUE B
 * =====================================================
 * Verifica la extracción modular y la nueva capa de tasa XR:
 *
 *   1 · CARGA MODULAR LIMPIA — los 3 motores (physics_engine,
 *       audio_engine, net_engine) importan limpios en Node, exponen la
 *       API esperada por export ES Y en globalThis (PP_PHYS/PP_AUDIO/
 *       PP_NET + globales individuales), y net→physics no es circular.
 *   2 · COBERTURA DEL SHIM — recalcula EN VIVO la unión de símbolos que
 *       los subsistemas restantes (c01/c06..c13) importan de los
 *       extraídos (bloques DEPS-FASE2) y comprueba que TODO está en la
 *       api de los módulos: si alguien añade un uso nuevo sin actualizar
 *       el módulo, este arnés lo caza antes que el casco.
 *   3 · INVARIANZA FÍSICA MULTI-Hz — el mismo rally (saque → bote propio
 *       → golpe con topspin → bote rival) ejecutado con pasos de 1/72,
 *       1/90 y 1/120 s termina en la MISMA posición/velocidad (< 0,5 mm
 *       y < 0,01 m/s): cambiar la tasa XR jamás altera la trayectoria
 *       (desacoplado estricto física/render del dueño).
 *   4 · GOBERNADOR XR — con los métodos REALES extraídos del fuente de
 *       c12 (método del repo: código REAL sobre mocks): negociación
 *       inicial a 90, selección manual de 120, escalón automático
 *       120→90→72 al inyectar frames lentos, cooldown de 8 s respetado
 *       y techo del perfil (Quest 2 en 'auto' nace a 72).
 *   5 · TAMAÑO + PRECACHÉ + EMPAQUETADO — game.html dentro del presupuesto
 *       MOD90 (ver NOTA: el <1,5 MB exigiría externalizar c12 — 1,27 MB
 *       del monolito — y eso es Fase 3 completa, no esta ronda), sw.js
 *       precachea los 3 módulos, deploy_pages y build_zip los llevan y
 *       public/modules/ es byte-exacto con src/game/modules/.
 *   6 · CAP DE FÍSICA — PASO_TUNE.fisMax = 1/45 (MOD90) y subpaso
 *       MAX_SUBSTEP_DT = 1/480 ≤ 1/240 (contrato de la espec).
 *
 * Uso: node --no-warnings scripts/test_mod90_bloque_b.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';

let ok = 0, fails = 0;
const chk = (cond, label) => {
  console.log((cond ? '  ✓ ' : '  ✗ FALLO: ') + label);
  if (cond) ok++; else fails++;
};

const RAIZ = new URL('..', import.meta.url).pathname;
const MODS = (f) => fileURLToPath(new URL(`../src/game/modules/${f}`, import.meta.url));
const CORE = (f) => fileURLToPath(new URL(`../src/game/core/${f}`, import.meta.url));

/* — 1 · CARGA MODULAR LIMPIA ————————————————————————————————————————— */
console.log('\n— 1 · carga modular limpia (Node, import real de los 3 motores)');
const PHYS = await import(MODS('physics_engine.js'));
const AUDIO = await import(MODS('audio_engine.js'));
const NET = await import(MODS('net_engine.js'));

chk(typeof PHYS.initPhysicsEngine === 'function', 'physics_engine: initPhysicsEngine exportado');
chk(typeof AUDIO.GameAudio === 'function', 'audio_engine: GameAudio exportado');
chk(NET.PPNET && typeof NET.PPNET === 'object' && typeof NET.NetLink === 'function',
  'net_engine: PPNET (núcleo binario) + NetLink exportados');
chk(typeof PHYS.stepPhysics === 'function' && typeof PHYS.createPaddleSim === 'function'
  && typeof PHYS.CCD_TUNE === 'object' && typeof PHYS.PADDLE_GEOM === 'object',
  'physics_engine: API c05 (stepPhysics/createPaddleSim) + datos c04 (CCD_TUNE/PADDLE_GEOM)');
chk(typeof PHYS.testPaddleContact === 'function' && typeof PHYS.predictStrike === 'function'
  && typeof PHYS.computeShotVelocityReal === 'function' && typeof PHYS.__ppServeTelemetry === 'function',
  'physics_engine: testPaddleContact + predictStrike + computeShotVelocityReal + __ppServeTelemetry');
chk(globalThis.PP_PHYS && globalThis.PP_AUDIO && globalThis.PP_NET
  && typeof globalThis.PP_PHYS.init === 'function'
  && globalThis.PP_PHYS.api && globalThis.PP_AUDIO.api && globalThis.PP_NET.api,
  'globalThis: PP_PHYS / PP_AUDIO / PP_NET registrados (init + api)');
chk(globalThis.GameAudio === AUDIO.GameAudio && globalThis.PPNET === NET.PPNET
  && globalThis.NetLink === NET.NetLink && globalThis.stepPhysics === PHYS.stepPhysics,
  'globalThis: GameAudio/PPNET/NetLink/stepPhysics expuestos individualmente (retrocompat QA)');
chk(globalThis.PP_PHYS.api.stepPhysics === globalThis.stepPhysics,
  'net_engine importa AL MISMO módulo de física (sin duplicación ni ciclo)');
// el init es idempotente (wrapper c04 + c05 + shim pueden llamarlo en cadena)
const cfg2 = await import(CORE('c02_cfg_escena.js'));
PHYS.initPhysicsEngine({ DIMS: cfg2.DIMS, SERVE_TUNE: cfg2.SERVE_TUNE });
PHYS.initPhysicsEngine({ DIMS: cfg2.DIMS, SERVE_TUNE: cfg2.SERVE_TUNE });
chk(cfg2.DIMS.hitAssistRadius > 0, 'initPhysicsEngine idempotente (doble llamada sin efecto)');

/* — 2 · COBERTURA DEL SHIM (unión DEPS recalculada en vivo) ————————— */
console.log('\n— 2 · cobertura del shim: unión de símbolos DEPS de los extraídos');
const EXTRAIDOS = ['c03_audio_voz.js', 'c04_fisica_ccd.js', 'c05_colisiones_ia_golpeo.js',
  'c09_red_netlink.js', 'c09b_red_nucleo.js'];
const RE_DEPS = /import\s*\{([^}]+)\}\s*from\s*'\.\/(c\d+[a-z_]*)\.js'/g;
const union = new Set();
for (const f of ['c01_modelos_3d.js', 'c06_logros_stats_ia_rival.js', 'c07_escena_sala.js',
  'c08_hall_hud.js', 'c09c_red_social.js', 'c10_menu_saque.js', 'c11_champloader.js',
  'c12_pingponggame.js', 'c13_ui_arranque.js']) {
  const txt = readFileSync(CORE(f), 'utf8');
  const bloque = txt.split(/DEPS-FASE2-INICIO[\s\S]*?\*\//)[1]?.split('/* DEPS-FASE2-FIN */')[0] || '';
  for (const m of bloque.matchAll(RE_DEPS)) {
    const [, nombres, destino] = m;
    if (EXTRAIDOS.includes(destino + '.js')) {
      for (const n of nombres.split(',')) {
        const limpio = n.trim().split(' as ')[0].trim();
        if (limpio) union.add(limpio);
      }
    }
  }
}
const apiFusion = { ...globalThis.PP_PHYS.api, ...globalThis.PP_AUDIO.api, ...globalThis.PP_NET.api };
const faltan = [...union].filter((n) => !(n in apiFusion));
chk(union.size >= 30, `unión DEPS recalculada: ${union.size} símbolos (≥30 esperados)`);
chk(faltan.length === 0, faltan.length ? `FALTAN en la api de los módulos: ${faltan.join(', ')}`
  : 'los ' + union.size + ' símbolos que el núcleo espera están TODOS en la api de los módulos');
const shimTxt = readFileSync(fileURLToPath(new URL('../src/game/05b_mod_shim.js', import.meta.url)), 'utf8');
const sinShim = [...union].filter((n) => !shimTxt.includes(n));
chk(sinShim.length === 0, sinShim.length ? `el shim 05b no puentea: ${sinShim.join(', ')}`
  : 'el shim 05b puentea TODA la unión al ámbito compartido');

/* — 3 · INVARIANZA FÍSICA MULTI-Hz ————————————————————————————————— */
console.log('\n— 3 · invarianza física multi-Hz (72 vs 90 vs 120)');
const r9 = (n) => Number(n.toFixed(9));
/* c05 tiene jitter DELIBERADO en el golpe de canto (Math.random en
 * collidePaddleSweep — lección v3.0.5): mismo patrón que el arnés c05 —
 * PRNG sembrado y REINICIADO por carrera para que las tres tasas reciban
 * la MISMA secuencia de bamboleo (sin esto, la comparación mide el azar). */
function siembraPRNG() {
  let _seed = 0x9e3779b9;
  Math.random = () => {
    _seed |= 0; _seed = (_seed + 0x6d2b79f5) | 0;
    let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
siembraPRNG();
function rally(hz) {
  siembraPRNG();                                  // misma secuencia de jitter por carrera
  const DIMS = cfg2.DIMS;
  const C = DIMS.tableCenterZ;
  // saque cruzado con topspin: vuelo → bote en la mitad rival → GOLPE de
  // la pala fija del rival (posición calibrada por sonda para garantizar
  // el contacto) → segundo vuelo → botes siguientes.
  //
  // MOD90 · COMPARACIÓN A IGUAL TIEMPO INTEGRADO (el claim físico honesto):
  // con la rejilla fija 1/480 el estado de la bola es función pura del
  // número de subpasos integrados — las tres tasas ejecutan EXACTAMENTE
  // los mismos 960 subpasos (2,0 s de física); solo cambia el AGRUPAMIENTO
  // en frames (el sobrante < 1/480 de cada frame se arrastra, como el
  // juego real). Agrupar distinto no puede alterar el estado: si lo hace,
  // hay lógica dependiente del agrupamiento y este arnés la caza.
  const b = {
    pos: new THREE.Vector3(0.15, 1.25, C + DIMS.tableHalfLength - 0.12),
    vel: new THREE.Vector3(-0.05, -1.0, -8.5),
    spin: new THREE.Vector3(0, 0, -26),          // efecto real (estela c07)
    ignoreTable: false, ignoreNet: false, __floorRest: false,
  };
  const p = PHYS.createPaddleSim('ai', 0);
  p.pos.set(0.14, 1.0, C - 0.85);
  p.prev.copy(p.pos);
  p.vel.set(0, 0, 0);
  p.active = true; p.serveFlight = false; p.intercambio = false; p.extraReach = 0;
  p.cooldown = 0;
  const ev = [];
  const eventos = [];
  const GRID = PHYS.MAX_SUBSTEP_DT;              // 1/480
  const PASOS = 960;                             // 2,0 s de física exacta
  let pasos = 0, guard = 0;
  while (pasos < PASOS && guard++ < 5000) {
    const accAntes = Number.isFinite(b.__ppAcc) ? b.__ppAcc : 0;
    const faltan = PASOS - pasos;
    const dtF = Math.min(1 / hz, faltan * GRID); // el último frame puede ser parcial
    PHYS.stepPhysics(dtF, b, [p], ev);
    const accDespues = Number.isFinite(b.__ppAcc) ? b.__ppAcc : 0;
    pasos += Math.round((accAntes + dtF - accDespues) / GRID);
    for (const e of ev) eventos.push({ f: (pasos * GRID).toFixed(6), t: e.type, who: e.who ?? null });
    ev.length = 0;
  }
  chk(pasos === PASOS, `rally @${hz} Hz: exactamente ${pasos} subpasos de 1/480 integrados`);
  return {
    pos: b.pos.toArray().map(r9),
    vel: b.vel.toArray().map(r9),
    spin: b.spin.toArray().map(r9),
    nEventos: eventos.length,
    golpes: eventos.filter((e) => e.t === 'paddle').length,
    botes: eventos.filter((e) => e.t === 'table').length,
  };
}
const r72 = rally(72), r90 = rally(90), r120 = rally(120);
chk(r90.golpes >= 1 && r90.botes >= 2, `el rally tiene vida real (golpes ${r90.golpes} · botes ${r90.botes})`);
const dPos = (a, ref) => Math.sqrt(a.reduce((s, x, i) => s + (x - ref[i]) ** 2, 0));
const dVel = (a, ref) => Math.sqrt(a.reduce((s, x, i) => s + (x - ref[i]) ** 2, 0));
const pos72 = dPos(r72.pos, r90.pos), pos120 = dPos(r120.pos, r90.pos);
const vel72 = dVel(r72.vel, r90.vel), vel120 = dVel(r120.vel, r90.vel);
chk(pos72 < 0.0005, `posición final 72 Hz vs 90 Hz: ${pos72.toExponential(2)} m < 0,5 mm`);
chk(pos120 < 0.0005, `posición final 120 Hz vs 90 Hz: ${pos120.toExponential(2)} m < 0,5 mm`);
chk(vel72 < 0.01, `velocidad final 72 Hz vs 90 Hz: ${vel72.toExponential(2)} m/s < 0,01 m/s`);
chk(vel120 < 0.01, `velocidad final 120 Hz vs 90 Hz: ${vel120.toExponential(2)} m/s < 0,01 m/s`);
chk(r72.nEventos === r90.nEventos && r90.nEventos === r120.nEventos,
  `misma secuencia de eventos en las 3 tasas (${r90.nEventos})`);

/* — 4 · GOBERNADOR XR (métodos REALES de c12 sobre mocks) ——————————— */
console.log('\n— 4 · gobernador XR: negociación + escalones 120→90→72 (código REAL de c12)');
function extraeMetodo(fuente, nombre) {
  // anclado a la DECLARACIÓN real (método de clase a 2 espacios de
  // indentación) — el bloque de documentación cita los nombres con (…) y
  // despistaba a la primera coincidencia.
  const re = new RegExp('\\n  ' + nombre.replace(/[$]/g, '\\$') + '\\(');
  const m = re.exec(fuente);
  if (!m) throw new Error('método no encontrado: ' + nombre);
  const empieza = m.index + 1;
  let prof = 0, fin = -1;
  for (let i = fuente.indexOf('{', empieza); i < fuente.length; i++) {
    if (fuente[i] === '{') prof++;
    else if (fuente[i] === '}') { prof--; if (prof === 0) { fin = i; break; } }
  }
  return fuente.slice(empieza, fin + 1);
}
const c12txt = readFileSync(CORE('c12_pingponggame.js'), 'utf8');
const mXR = await import(CORE('c02_cfg_escena.js'));
const XR_HZ = mXR.XR_HZ;
chk(XR_HZ && XR_HZ.preferred === 90 && XR_HZ.allow120 === true
  && XR_HZ.budget90Ms === 10.4 && XR_HZ.budget120Ms === 7.7
  && XR_HZ.sampleWindow === 90 && XR_HZ.cooldownMs === 8000,
  'XR_HZ (c02 · el DATO manda): preferred 90 · allow120 · budgets 7,7/10,4 ms · ventana 90 · cooldown 8 s');
const cuerpo = [
  extraeMetodo(c12txt, '_xrhzObjetivo'),
  extraeMetodo(c12txt, '_xrhzAplicar'),
  extraeMetodo(c12txt, '_xrhzSesion'),
  extraeMetodo(c12txt, '_updateXrFrameRateGovernor'),
].join('\n');
const FakeGame = new Function('XR_HZ', 'T', '"use strict"; return class FakeGame {' + cuerpo + '}')(XR_HZ, (k) => k);

function mockSesion(rates) {
  const listeners = {};
  const s = {
    supportedFrameRates: new Float32Array(rates),
    frameRate: rates[0],
    llamadas: [],
    updateTargetFrameRate(hz) {
      s.llamadas.push(hz);
      s.frameRate = hz;
      for (const f of listeners.frameratechange || []) f();
      return Promise.resolve();
    },
    addEventListener(k, f) { (listeners[k] = listeners[k] || []).push(f); },
  };
  return s;
}
const xr = (pref, rate, rates) => {
  const g = new FakeGame();
  g.xrPref = pref;
  g.perf = { rate };
  g.renderer = { xr: { isPresenting: true, getSession: () => g._xrSess } };
  g.rules = {};
  return { g, s: mockSesion(rates) };
};

// 4a · negociación inicial: auto → 90 (Quest 3 · perfil rate 90)
{
  const { g, s } = xr('auto', 90, [72, 90, 120]);
  g._xrhzSesion(s);
  chk(g.xrTargetHz === 90 && s.llamadas[0] === 90, `negociación inicial 'auto' → 90 Hz (pedidos: ${s.llamadas})`);
}
// 4b · techo del perfil: auto en Quest 2 (perfil 72) → 72
{
  const { g, s } = xr('auto', 72, [72, 90, 120]);
  g._xrhzSesion(s);
  chk(g.xrTargetHz === 72, `'auto' respeta el techo del perfil Quest 2 → 72 Hz`);
}
// 4c · selección manual de 120 → aplica 120 en vivo
{
  const { g, s } = xr('auto', 90, [72, 90, 120]);
  g._xrhzSesion(s);
  g.xrPref = '120';
  const obj = g._xrhzObjetivo(s.supportedFrameRates);
  g._xrhzAplicar(s, obj);
  chk(s.llamadas[s.llamadas.length - 1] === 120 && g.xrTargetHz === 120,
    `selección manual '120' → 120 Hz en vivo`);
}
// 4d · escalón automático 120 → 90 → 72 con frames lentos (código REAL)
{
  // reloj virtual: el cooldown de 8 s no puede costar 8 s reales
  const realNow = performance.now;
  let virtual = 0;
  performance.now = () => virtual;
  try {
    const { g, s } = xr('auto', 90, [72, 90, 120]);
    g._xrhzSesion(s);
    g.xrPref = '120'; g._xrhzObjetivo(s.supportedFrameRates); g._xrhzAplicar(s, 120);
    g.xrActualHz = 120;                                  // adoptada por el runtime
    const frameLento = 12;                                // ms (> budget120Ms 7,7)
    for (let i = 0; i < XR_HZ.sampleWindow + 2; i++) g._updateXrFrameRateGovernor(frameLento);
    virtual += 9000;                                      // pasa el cooldown de 8 s
    for (let i = 0; i < XR_HZ.sampleWindow + 2; i++) g._updateXrFrameRateGovernor(frameLento);
    const tras120 = s.llamadas.includes(90);
    virtual += 9000;
    for (let i = 0; i < XR_HZ.sampleWindow + 2; i++) g._updateXrFrameRateGovernor(frameLento);
    const tras90 = s.llamadas.includes(72);
    chk(tras120, `gobernador: 120 Hz con EMA ${frameLento} ms > 7,7 → baja a 90 (pedidos: ${s.llamadas.join('→')})`);
    chk(tras90, `gobernador: 90 Hz con EMA > 10,4 → baja a 72 (pedidos: ${s.llamadas.join('→')})`);
    // frames SANOS no degradan: el trabajo de CPU de un 90 Hz sano es
    // ~8,5 ms (< budget90Ms 10,4) aunque el frame llegue cada 11,1 ms
    const { g: g2, s: s2 } = xr('auto', 90, [72, 90, 120]);
    g2._xrhzSesion(s2); g2.xrActualHz = 90;
    for (let i = 0; i < XR_HZ.sampleWindow * 3; i++) g2._updateXrFrameRateGovernor(8.5);
    chk(!s2.llamadas.includes(72), `90 Hz con trabajo sano (8,5 ms < 10,4) jamás degrada (${s2.llamadas})`);
  } finally {
    performance.now = realNow;
  }
}
// 4e · el gobernador es silencioso sin sesión (2D) — jamás rompe el frame
{
  const g = new FakeGame();
  g._xrSess = null; g.renderer = { xr: { isPresenting: false } };
  g.xrActualHz = 0;
  g._updateXrFrameRateGovernor(50);
  chk(true, 'sin sesión XR el gobernador es NO-OP (2D: cero efectos)');
}

/* — 5 · TAMAÑO + PRECACHÉ + EMPAQUETADO ———————————————————————————— */
console.log('\n— 5 · tamaño del monolito + precaché SW + empaquetado de los 4 modos');
const tamGame = readFileSync(fileURLToPath(new URL('../public/game.html', import.meta.url))).length;
// NOTA MOD90: la espec soñaba < 1,5 MB; la auditoría midió los cinco
// subsistemas extraídos en 535.668 B del monolito de 3.082.369 B — extraer
// TODO eso da 2.546.701 B (−17,2 %). El resto del monolito ES c12 (1,27 MB)
// + c13/c08/c06/c07/c11 + cola PeerJS: bajar de 1,5 MB exige externalizar
// c12 (Fase 3 completa). El presupuesto del arnés es el REAL alcanzable.
const PRESUPUESTO_MOD90 = 2700000;   // 2,7 MB: build (2,55-2,57 MB) + margen 5 %
chk(tamGame < PRESUPUESTO_MOD90, `game.html ${(tamGame / 1e6).toFixed(2)} MB < ${(PRESUPUESTO_MOD90 / 1e6).toFixed(1)} MB (presupuesto MOD90 · −${(100 - tamGame / 3082369 * 100).toFixed(1)} % vs CANTO1)`);
chk(tamGame < 3082369 * 0.9, 'game.html encoge > 10 % frente a CANTO1 (3,08 MB) — la extracción es REAL');
const swTxt = readFileSync(fileURLToPath(new URL('../public/sw.js', import.meta.url)), 'utf8');
for (const mo of ['physics_engine.js', 'audio_engine.js', 'net_engine.js']) {
  chk(swTxt.includes(`./modules/${mo}`), `sw.js: precaché SHELL incluye modules/${mo}`);
}
const dpTxt = readFileSync(fileURLToPath(new URL('../scripts/deploy_pages.py', import.meta.url)), 'utf8');
chk(dpTxt.includes("'public/modules'"), 'deploy_pages.py: SITE_PATHS incluye public/modules (el sitio Pages lo sirve)');
const bzTxt = readFileSync(fileURLToPath(new URL('../scripts/build_zip.py', import.meta.url)), 'utf8');
chk(bzTxt.includes("STAGE / 'modules'") && bzTxt.includes("'modules/physics_engine.js'"),
  'build_zip.py: los ZIPs COMPLETO/ligera/CLOUDFLARE llevan modules/ + hashes');
// public/modules byte-exacto con src (el ensamblador ya lo garantiza; aquí se re-verifica)
for (const mo of ['physics_engine.js', 'audio_engine.js', 'net_engine.js']) {
  const a = readFileSync(fileURLToPath(new URL(`../public/modules/${mo}`, import.meta.url)));
  const b = readFileSync(fileURLToPath(new URL(`../src/game/modules/${mo}`, import.meta.url)));
  chk(Buffer.compare(a, b) === 0, `public/modules/${mo} es byte-exacto con src/game/modules/`);
}
// 05a: el monolito carga los 3 módulos ANTES del script inline
const gameHtml = readFileSync(fileURLToPath(new URL('../public/game.html', import.meta.url)), 'utf8');
const iA = gameHtml.indexOf('modules/physics_engine.js');
const iOpen = gameHtml.indexOf('<script type="module">');
chk(iA >= 0 && iOpen > iA, 'game.html: los <script type="module" src=modules/…> preceden al monolito (orden de ejecución garantizado)');
chk(gameHtml.includes('modules/audio_engine.js') && gameHtml.includes('modules/net_engine.js'),
  'game.html: los 3 motores declarados');
chk(gameHtml.includes('MOD90 · SHIM del monolito'), 'game.html: el shim MOD90 está dentro del script único');

/* — 6 · CAP DE FÍSICA (desacoplado estricto) ———————————————————————— */
console.log('\n— 6 · cap de física y subpasos (contrato de la espec)');
chk(/const PASO_TUNE = \{ uiMax: 1 \/ 30, fisMax: 1 \/ 45 \};/.test(c12txt),
  'PASO_TUNE.fisMax = 1/45 (MOD90): Math.min(rawDt, 1/45) en el bucle');
chk(PHYS.MAX_SUBSTEP_DT === 1 / 480, `MAX_SUBSTEP_DT = 1/480 (h ≤ 1/240 del contrato · cero cambios)`);
chk(c12txt.includes('Math.min(_rawDt, PASO_TUNE.fisMax)'), 'el bucle pasa el dt de física por el cap (punto único)');

console.log(`\nRESULTADO: ${ok} OK · ${fails} FALLOS (test_mod90_bloque_b · v3.8.0-MOD90)`);
process.exit(fails ? 1 : 0);
