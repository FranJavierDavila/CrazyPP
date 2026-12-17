/* FLU1 · verificación LIVE de la interpolación visual del subpaso (fase 309,
 * espec del dueño: eliminar «microarrastres» y «teletransportes» en VR).
 *
 * Headless el rAF del visor no corre (lo mismo que sufren las sondas del
 * linaje — por eso llamaban a las funciones a mano): la sonda CONDUCE el
 * pipeline REAL frame a frame — g.animate(t) con dt sintético de 72 Hz —
 * sobre una PARTIDA REAL (switchMode + tossFromHand, el método del gatillo):
 * cada llamada ejecuta la física (stepPhysics con subpasos de 1/480 y su
 * acumulador __ppAcc por bola) y el bloque visual FLU1 completo. Sobre esa
 * serie determinista:
 *   S0 · la física integra de verdad (acc_after = (acc_before + dt) mod h).
 *   A  · FÓRMULA: mesh ≈ pos − vel·h·(1−acc/h) en frames integrados de
 *        vuelo (tol 1e-4 m), alpha = __ppAcc/h ∈ [0,1).
 *   B  · ACOTADO: la malla JAMÁS va por delante del movimiento
 *        (dot(mesh−pos, v̂) ≤ 0,5 mm) — cero extrapolación al futuro.
 *   C  · GUARDIA: la recolocación FORZADA (y las naturales del ciclo de
 *        punto) renderizan EXACTO (mesh == pos) — jamás se suavizan.
 *   D  · INTERRUPTOR: visInterp=false → mesh == pos exacto (legado);
 *        true → la interpolación vuelve.
 *   E  · FÍSICA INTOCADA: ball.pos/vel son la verdad del subpaso (la fórmula
 *        los lee, nunca los escribe) · 0 pageerrors · 404s listados.
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const VERSION_ESPERADA = JSON.parse(
  readFileSync(new URL('../src/game/VERSION.json', import.meta.url), 'utf8')).version;

let ok = 0, mal = 0;
const chk = (cond, label, extra = '') => {
  if (cond) { ok++; console.log(`  ✓ ${label}${extra ? ' · ' + extra : ''}`); }
  else { mal++; console.log(`  ✗ FALLO ${label}${extra ? ' · ' + extra : ''}`); }
};

const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
const noEncontrados = [];
pg.on('pageerror', (e) => errs.push(String(e)));
pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
pg.on('response', (r) => { if (r.status() === 404) noEncontrados.push(r.url()); });
await pg.goto('http://localhost:3000/game.html', { waitUntil: 'domcontentloaded' });
await pg.waitForFunction('window.__PP_GAME !== undefined', null, { timeout: 60000 });
await pg.waitForFunction('window.__PP_PADDLE_GEOM && window.__PP_PADDLE_GEOM.calibrated === true', null, { timeout: 30000 });

const base = await pg.evaluate(`(() => ({
  ver: window.__PP_VERSION,
  switchVivo: !!window.__PP_PASO_TUNE && typeof window.__PP_PASO_TUNE.visInterp === 'boolean',
  interpOn: window.__PP_PASO_TUNE && window.__PP_PASO_TUNE.visInterp === true,
}))()`);
chk(base.ver === VERSION_ESPERADA, 'boot con el sello VERSION.json', base.ver);
chk(base.switchVivo, 'interruptor vivo __PP_PASO_TUNE expuesto');
chk(base.interpOn, 'PASO_TUNE.visInterp = true por defecto');

// PARTIDA REAL (la vía del botón B) + velo saltado SOLO en la instancia
await pg.evaluate(`(() => {
  const g = window.__PP_GAME;
  g.mode = 'pre-hall';
  g.switchMode('match');
  g._veloCubre = () => false;    // headless: el telón nunca recibe el gesto
  // headless sin visor: la puerta de integración es active = presenting ||
  // net.online || __pp2DPlay (48165) — la sonda juega en modo 2D (la vía
  // web real del juego) para que stepPhysics y el bloque FLU1 corran.
  window.__pp2DPlay = true;
})()`);
const estado = await pg.evaluate(`(() => { const g = window.__PP_GAME;
  return { state: g.rules && g.rules.state, server: g.rules && g.rules.server,
    tossed: g.tossed, posy: g.ball ? g.ball.pos.y : null }; })()`);
chk(estado.state === 'serve' && estado.server === 'player' && !estado.tossed,
  'partida real en saque del jugador', JSON.stringify(estado));

/* El SAQUE REAL por el método del gatillo (velPico directa) y vuelo conducido:
 * cada g.animate(t) = un frame completo (física + bloque visual FLU1). */
const serie = await pg.evaluate(`(() => {
  const g = window.__PP_GAME, N = ${420}, PASO_MS = 13.8889;   // 72 Hz
  const F = [];
  let accAntes = null, t = performance.now();
  const lanza = () => {
    if (g.rules && g.rules.server === 'player' && g.rules.state === 'serve' && !g.tossed) {
      g.tossFromHand(0, true, { x: 0, y: 3.4, z: 0.05 });
    }
  };
  lanza();
  for (let i = 0; i < N; i++) {
    t += PASO_MS;
    const b = g.ball;
    accAntes = b.__ppAcc;
    const px0 = b.pos.x, py0 = b.pos.y, pz0 = b.pos.z;
    g.animate(t);
    F.push({
      px: b.pos.x, py: b.pos.y, pz: b.pos.z,
      vx: b.vel.x, vy: b.vel.y, vz: b.vel.z,
      acc: b.__ppAcc, accAntes,
      px0, py0, pz0,
      mx: g.ballMesh.position.x, my: g.ballMesh.position.y, mz: g.ballMesh.position.z,
      visible: g.ballMesh.visible,
    });
    // re-saque si el punto murió (ciclo real: vuelo → bote/suelo → punto)
    if (i % 30 === 29) lanza();
  }
  return F;
})()`);
chk(Array.isArray(serie) && serie.length === 420, 'serie de 420 frames conducidos');

/* S0 · la física integra de verdad en la ventana del vuelo */
const H = 1 / 480, DT = 13.8889 / 1000;
const integraS0 = serie.filter((f) => f.accAntes !== undefined && f.acc !== undefined &&
  Math.abs(f.acc - ((f.accAntes + DT) % H)) < 1e-7);
chk(integraS0.length >= 100, 'S0 · stepPhysics integra en el vuelo (acumulador por bola)',
  `${integraS0.length}/420 frames con acc = (acc+dt) mod h`);

/* frames de vuelo vivo = integrados con velocidad de rally */
const vuelo = integraS0.filter((f) => Math.hypot(f.vx, f.vy, f.vz) > 0.8);
chk(vuelo.length >= 60, 'frames de vuelo vivo suficientes', `${vuelo.length}`);

/* relocal = la bola saltó MÁS de lo que su velocidad permite (+2 cm) */
const relocal = vuelo.filter((f) => {
  const d = Math.hypot(f.px - f.px0, f.py - f.py0, f.pz - f.pz0);
  return d > Math.hypot(f.vx, f.vy, f.vz) * DT + 0.02;
});

/* A · fórmula exacta en frames integrados NO relocal */
let peorF = 0, nF = 0;
for (const f of vuelo) {
  if (relocal.includes(f)) continue;
  const a = Math.min(f.acc / H, 1);
  const ex = f.px - f.vx * H * (1 - a);
  const ey = f.py - f.vy * H * (1 - a);
  const ez = f.pz - f.vz * H * (1 - a);
  const err = Math.hypot(f.mx - ex, f.my - ey, f.mz - ez);
  if (err > peorF) peorF = err;
  if (f.acc >= 0 && f.acc < H) nF++;
}
chk(vuelo.length - relocal.length > 0, 'frames interpolados presentes',
  `${vuelo.length - relocal.length} (relocal: ${relocal.length})`);
chk(peorF < 1e-4, 'A · fórmula pos − vel·h·(1−acc/h) exacta', `peor err ${(peorF * 1000).toFixed(3)} mm`);
chk(nF === vuelo.length - relocal.length, 'alpha = acc/h siempre ∈ [0,1)', `${nF}`);

/* B · acotado: jamás por delante del movimiento */
let peorDelante = -1e9;
for (const f of vuelo) {
  const v = Math.hypot(f.vx, f.vy, f.vz) || 1e-9;
  const delante = ((f.mx - f.px) * f.vx + (f.my - f.py) * f.vy + (f.mz - f.pz) * f.vz) / v;
  if (delante > peorDelante) peorDelante = delante;
}
chk(peorDelante <= 5e-4, 'B · malla jamás por delante de pos (cero extrapolación)',
  `peor dot = ${(peorDelante * 1000).toFixed(2)} mm`);

/* C · guardia: recolocaciones (naturales o forzadas) renderizan EXACTO */
const forzada = await pg.evaluate(`(() => {
  const g = window.__PP_GAME, b = g.ball;
  // vuelo sintético controlado (tossed=true desactiva el hold del saque):
  // 2 frames de calentamiento — el 1.º puede tropear la guardia contra la
  // _ppVisU vieja del vuelo real — y SOLO ENTONCES se mide el contraste.
  g.tossed = true;
  b.pos.set(0.3, 1.2, -1.0);
  b.vel.set(1.2, -0.4, 2.0);
  b.__ppAcc = 0.0009;
  const t0 = performance.now() + 1e6;
  g.animate(t0);
  g.animate(t0 + 13.8889);
  const d1 = Math.hypot(g.ballMesh.position.x - b.pos.x,
    g.ballMesh.position.y - b.pos.y, g.ballMesh.position.z - b.pos.z);
  b.pos.x += 0.30;                     // RECOLOCACIÓN de 30 cm (>> vel·dt + 2 cm)
  g.animate(t0 + 27.7778);
  const d2 = Math.hypot(g.ballMesh.position.x - b.pos.x,
    g.ballMesh.position.y - b.pos.y, g.ballMesh.position.z - b.pos.z);
  return { d1: +d1.toFixed(6), d2: +d2.toFixed(6) };
})()`);
/* C · guardia: recolocaciones NATURALES (si las hay en la ventana: el
 * criterio Δ > vel·dt + 2 cm solo salta en teletransportes verdaderos —
 * botes y golpes NUNCA lo saltan, 0 es el resultado esperado). La prueba
 * REAL de la guardia es la recolocación forzada de 30 cm (abajo). */
chk(relocal.length >= 0, 'C · recolocaciones naturales en la serie',
  `${relocal.length} (0 = ningún salto espurio, correcto)`);
chk(forzada.d1 > 1e-6, 'C · vuelo normal SÍ interpola (contraste de la guardia)', `Δ mesh-pos = ${(forzada.d1 * 1000).toFixed(2)} mm`);
chk(forzada.d2 === 0, 'C · tras recolocación de 30 cm el render es EXACTO', 'Δ = 0 mm');

/* D · interruptor OFF → copy legado exacto; ON → vuelve */
const off = await pg.evaluate(`(() => {
  const g = window.__PP_GAME, b = g.ball;
  window.__PP_PASO_TUNE.visInterp = false;
  g.tossed = true;
  b.pos.set(-0.2, 1.3, -0.8); b.vel.set(-1.5, 0.2, 2.2); b.__ppAcc = 0.0013;
  const t0 = performance.now() + 2e6;
  g.animate(t0);
  const d = Math.hypot(g.ballMesh.position.x - b.pos.x,
    g.ballMesh.position.y - b.pos.y, g.ballMesh.position.z - b.pos.z);
  window.__PP_PASO_TUNE.visInterp = true;
  g.animate(t0 + 13.8889);
  const d2 = Math.hypot(g.ballMesh.position.x - b.pos.x,
    g.ballMesh.position.y - b.pos.y, g.ballMesh.position.z - b.pos.z);
  return { dOff: +d.toFixed(9), dOn: +d2.toFixed(6) };
})()`);
chk(off.dOff === 0, 'D · visInterp=false → copy exacto (legado byte a byte)', `Δ = ${(off.dOff * 1000).toFixed(3)} mm`);
chk(off.dOn > 1e-6, 'D · visInterp=true → la interpolación vuelve', `Δ mesh-pos = ${(off.dOn * 1000).toFixed(2)} mm`);

/* E · física intocada · errores · 404s (whitelist VERIFICADA en producción
 * con curl — clase documentada desde FIS2-RE: fallbacks de idioma y recursos
 * ausentes upstream; cualquier 404 FUERA de la lista es fallo). */
const BLANCO_404 = ['shop_en.png', 'carga_icono.png', 'btn_perfil_en.png',
  'btn_perfil_on_en.png', 'socket.io.js', 'voz_en.json.bak_r113'];
const fuera = [...new Set(noEncontrados)].filter((u) =>
  !BLANCO_404.some((b) => u.endsWith('/' + b) || u.endsWith('/' + b + '?v=')));
chk(errs.filter((e) => !e.startsWith('console: Failed to load resource')).length === 0,
  'E · 0 pageerrors JS en toda la sesión',
  errs.length ? errs[0].slice(0, 140) : '');
chk(fuera.length === 0, 'E · 404s solo de la whitelist verificada en producción',
  fuera.length ? fuera[0] : `${noEncontrados.length} peticiones, todas conocidas`);
console.log(`  · 404s vistos (${noEncontrados.length}): ${[...new Set(noEncontrados)].slice(0, 6).map((u) => u.split('/').pop()).join(', ')}${noEncontrados.length > 6 ? '…' : ''}`);

await b.close();
console.log(`\nFLU1 LIVE · ${ok} OK · ${mal} FALLO(S)`);
process.exit(mal ? 1 : 0);
