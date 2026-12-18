#!/usr/bin/env node
/* SONDA AUDITO · auditoría en vivo del rendimiento y de los ciclos de
 * carga/destrucción sobre el sitio DESPLEGADO (el que juega el dueño).
 * ---------------------------------------------------------------------
 * Mide, durante ~100 s de campeonato de la LOCURA (vs CLOW):
 *   1) FPS: dt de cada frame rAF · media · p95 · frames >50 ms y >100 ms
 *   2) RED: cada petición con marca de tiempo → perezosas (tras el saque
 *      de arranque), DUPLICADAS (misma URL >1 vez = ciclo carga/destrucción)
 *   3) AUDIO: envolturas sobre start/stop de BSO, música y salón +
 *      rallyQuiet → reinicios del tema por punto (posición perdida)
 *   4) GPU/memoria: renderer.info (geometrías, texturas, programas) cada
 *      150 ms → oscilaciones = montar/destruir recursos en vivo
 *   5) VELO CARGA: cuántas veces se muestra en partida (¿precarga real?)
 * Uso: node --no-warnings scripts/sonda_audito_rendimiento.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = 'https://franjavierdavila.github.io/CrazyPP/';
const OBS_MS = Number(process.env.OBS_MS || 100000);
const SALIDA = '/home/z/my-project/download/audito_rendimiento.json';

/* ---------- 0 · versión en vivo (¿qué estamos auditando?) ---------- */
const verTxt = await (await fetch(BASE + 'PAGES-VERSION.txt?t=' + Date.now())).text();
console.log('· sitio en vivo:');
for (const l of verTxt.trim().split('\n').slice(0, 3)) console.log('   ' + l);
if (!/3\.11\.53-SRVFIX1/.test(verTxt)) {
  console.log('! AVISO: el vivo NO es 3.11.53-SRVFIX1 — se audita igualmente');
}

const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });

const pageErrors = [];
p.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));

/* ---------- 1 · registro de red ---------- */
const red = [];
p.on('requestfinished', (r) => {
  const u = r.url();
  if (!/github\.io|githubusercontent/.test(u)) return;
  let ct = '', len = 0;
  try { const rs = r.response(); ct = rs.headerValue('content-type') || ''; len = Number(rs.headerValue('content-length') || 0); } catch { /* */ }
  red.push({ d: Date.now(), url: u, ct, len });
});
p.on('requestfailed', (r) => {
  const u = r.url();
  if (!/github\.io|githubusercontent/.test(u)) return;
  red.push({ d: Date.now(), url: u, ct: 'FALLO', len: 0 });
});

/* ---------- 2 · muestreador de frames (rAF) ---------- */
await p.addInitScript(() => {
  window.__PP_FRAMES = [];
  const oRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => oRAF((t) => {
    if (window.__PP_FRAMES.length < 200000) window.__PP_FRAMES.push(t);
    return cb(t);
  });
});

await p.goto(BASE + 'game.html?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 40000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME, null, { timeout: 40000 });
await p.waitForTimeout(2000);

/* ---------- 3 · envolturas de audio + velo + marca t0 ---------- */
await p.evaluate(() => {
  const a = window.__PP_GAME.audio;
  const W = window.__PP_AUD = { starts: [], stops: [], rally: [], velo: [], acciones: [] };
  const fecha = () => Date.now();
  for (const m of ['startArcadeMusic', 'stopArcadeMusic', 'startHallMusic',
                   'stopHallMusic', 'startMusic', 'stopMusic']) {
    const orig = a[m].bind(a);
    a[m] = (...xs) => {
      W[m.startsWith('start') ? 'starts' : 'stops'].push({ m, d: fecha() });
      return orig(...xs);
    };
  }
  const oRQ = a.rallyQuiet.bind(a);
  a.rallyQuiet = (v) => { W.rally.push({ v: !!v, d: fecha() }); return oRQ(v); };
  try {
    const C = window.__PP_CARGA;
    if (C) { const oM = C.muestra.bind(C);
      C.muestra = (t) => { W.velo.push({ d: fecha(), t: String(t || '') }); return oM(t); }; }
  } catch (e) { /* */ }
  W.t0 = fecha();
  W.t0perf = performance.now();
});

/* ---------- 4 · entrar al campeonato de la LOCURA ---------- */
const lanzado = await p.evaluate(async () => {
  const g = window.__PP_GAME;
  try {
    await g.champs.preload('locura');
    await g.champs.launch('locura');
    window.__PP_AUD.champT0 = Date.now();
    return { ok: true };
  } catch (e) { return { ok: false, err: String(e) }; }
});
console.log('· launch(locura):', JSON.stringify(lanzado));
if (!lanzado.ok) { await b.close(); process.exit(1); }

/* ---------- 5 · muestreo + auto-saque para mantener rallies ---------- */
await p.evaluate(() => {
  const g = window.__PP_GAME;
  const W = window.__PP_AUD;
  W.muestra = [];
  W.serveDesde = null;
  const t0d = W.champT0, t0p = W.t0perf;
  W.iv = setInterval(() => {
    try {
      const st = g.rules && g.rules.state || '?';
      const inf = g.renderer && g.renderer.info;
      const mem = inf ? { g: inf.memory.geometries, t: inf.memory.textures, pr: inf.programs ? inf.programs.length : -1 } : null;
      const tri = inf && inf.render ? inf.render.triangles : -1;
      const veil = window.__PP_CARGA && window.__PP_CARGA._estado ? window.__PP_CARGA._estado().visible : null;
      W.muestra.push({ d: Date.now(), s: st, srv: g.rules && g.rules.server || '?', mem, tri, veil });
      // auto-saque del jugador: golpe asistido; si el saque se atasca 5 s,
      // pasamos el turno al rival (su saque ES automático — ruta reparada)
      if (st === 'serve' && g.rules.server === 'player') {
        if (W.serveDesde === null) W.serveDesde = Date.now();
        else if (Date.now() - W.serveDesde > 1200 && !W.__hitReciente) {
          W.__hitReciente = true;
          setTimeout(() => { W.__hitReciente = false; }, 1500);
          try {
            g.ball.pos.set(0.0, 1.02, -1.75);
            g.ball.vel.set(0, (window.__PP_GAME.DIMS && window.__PP_GAME.DIMS.serveAssistVy) || 6.4, 0.9);
            g.ball.spin.set(0, 0, 0);
            W.acciones.push({ d: Date.now(), a: 'saque-asistido' });
          } catch (eH) {
            try { g.rules.server = 'ai'; W.acciones.push({ d: Date.now(), a: 'server->ai' }); } catch (eS) { /* */ }
          }
        }
      } else W.serveDesde = null;
      if (st === 'serve' && g.rules.server === 'player' && Date.now() - (W.serveDesde || Date.now()) > 5000) {
        try { g.rules.server = 'ai'; W.acciones.push({ d: Date.now(), a: 'server->ai (atasco 5s)' }); W.serveDesde = null; } catch (eS2) { /* */ }
      }
      void t0d; void t0p;
    } catch (eM) { /* */ }
  }, 150);
});

console.log('· observando', (OBS_MS / 1000).toFixed(0), 's de campeonato…');
await p.waitForTimeout(OBS_MS);
await p.evaluate(() => { try { clearInterval(window.__PP_AUD.iv); } catch { /* */ } });

/* ---------- 6 · recogida ---------- */
const aud = await p.evaluate(() => ({
  frames: window.__PP_FRAMES,
  aud: window.__PP_AUD,
  version: window.__PP_VERSION,
}));
await b.close();

const champT0 = aud.aud.champT0;
const champFin = champT0 + OBS_MS;

/* ---------- 7 · análisis ---------- */
const R = { version: aud.version, champT0, obsMs: OBS_MS };

// 7.1 FPS
const fr = aud.frames.filter((t) => {
  const d = Date.now() - (performance.now() - t) * 0 - 0; // marco abajo
  return true;
});
// convertir rAF t (timebase performance.now) a fecha: date ≈ champT0align
// alineamos con el par (t0perf, t0) tomado justo antes del launch
const alignDate = (tPerf) => aud.aud.t0 + (tPerf - aud.aud.t0perf);
const dts = [];
for (let i = 1; i < fr.length; i++) dts.push(fr[i] - fr[i - 1]);
const orden = [...dts].sort((a, b2) => a - b2);
const pct = (q) => orden.length ? orden[Math.min(orden.length - 1, Math.floor(q * orden.length))] : 0;
const media = dts.length ? dts.reduce((s, x) => s + x, 0) / dts.length : 0;
const framesLargos50 = dts.filter((x) => x > 50).length;
const framesLargos100 = dts.filter((x) => x > 100).length;
R.fps = {
  frames: dts.length, mediaMs: +media.toFixed(1), fpsMedio: +(1000 / Math.max(0.01, media)).toFixed(1),
  p50Ms: +pct(0.5).toFixed(1), p95Ms: +pct(0.95).toFixed(1), p99Ms: +pct(0.99).toFixed(1),
  largos50: framesLargos50, largos100: framesLargos100,
  peores: dts.length ? [...dts].sort((a, b2) => b2 - a).slice(0, 10).map((x) => +x.toFixed(0)) : [],
};
// frames largos con fecha (para correlación con red)
const largosFecha = [];
for (let i = 1; i < fr.length; i++) {
  const dt = fr[i] - fr[i - 1];
  if (dt > 100) largosFecha.push({ d: alignDate(fr[i]), ms: +dt.toFixed(0) });
}
R.largosConFecha = largosFecha.slice(0, 40);

// 7.2 red: perezosas en partida + duplicadas
const enPartida = red.filter((r) => r.d >= champT0);
const porUrl = {};
for (const r of enPartida) {
  const path = r.url.replace(BASE, '');
  porUrl[path] = (porUrl[path] || 0) + 1;
}
const duplicadas = Object.entries(porUrl).filter(([, n]) => n > 1).sort((a, b2) => b2[1] - a[1]);
const pesadasEnPartida = enPartida.filter((r) => /\.(glb|mp3|png|webp|jpg|ktx2|bin)$/i.test(r.url) || r.len > 100000);
R.red = {
  peticionesTotales: red.length, enPartida: enPartida.length,
  duplicadasEnPartida: duplicadas.map(([u, n]) => ({ u, n })),
  pesadasEnPartida: pesadasEnPartida.map((r) => ({
    d: r.d - champT0, u: r.url.replace(BASE, ''), kb: Math.round(r.len / 1024),
  })).sort((a, b2) => a.d - b2.d).slice(0, 60),
};

// 7.3 audio: reinicios de BSO por punto
const { starts, stops, rally, velo, acciones, muestra } = aud.aud;
const arcStarts = starts.filter((x) => x.m === 'startArcadeMusic').filter((x) => x.d >= champT0);
const arcStops = stops.filter((x) => x.m === 'stopArcadeMusic').filter((x) => x.d >= champT0);
const rallyOn = rally.filter((x) => x.v && x.d >= champT0);
const rallyOff = rally.filter((x) => !x.v && x.d >= champT0);
const bsoFetch = enPartida.filter((r) => /\.mp3$/i.test(r.url));
R.audio = {
  rallyInicios: rallyOn.length, rallyFines: rallyOff.length,
  bsoStarts: arcStarts.map((x) => x.d - champT0),
  bsoStops: arcStops.map((x) => x.d - champT0),
  bsoFetchesEnPartida: bsoFetch.map((r) => ({ d: r.d - champT0, u: r.url.replace(BASE, '') })),
  acciones: (acciones || []).map((x) => ({ d: x.d - champT0, a: x.a })),
  veloMuestras: (velo || []).map((x) => ({ d: x.d - champT0, t: x.t })),
};

// 7.4 GPU/memoria: oscilaciones (montar/destruir)
if (muestra && muestra.length) {
  const mConMem = muestra.filter((m) => m.mem);
  let subidas = 0, bajadas = 0, drops = 0;
  let prevG = null, prevT = null;
  for (const m of mConMem) {
    if (prevG !== null) {
      if (m.mem.g > prevG) subidas++;
      if (m.mem.g < prevG) { bajadas++; if (prevG - m.mem.g > Math.max(5, prevG * 0.15)) drops++; }
    }
    prevG = m.mem.g; prevT = m.mem.t;
  }
  const estados = {};
  for (const m of muestra) estados[m.s] = (estados[m.s] || 0) + 1;
  R.gpu = {
    muestras: mConMem.length,
    geoMin: Math.min(...mConMem.map((m) => m.mem.g)), geoMax: Math.max(...mConMem.map((m) => m.mem.g)),
    texMin: Math.min(...mConMem.map((m) => m.mem.t)), texMax: Math.max(...mConMem.map((m) => m.mem.t)),
    subidasGeo: subidas, bajadasGeo: bajadas, dropsGrandes: drops,
    estadosReglas: estados,
    triMax: Math.max(...muestra.map((m) => m.tri || 0)),
  };
}

writeFileSync(SALIDA, JSON.stringify(R, null, 2));
console.log('\n===== AUDITO · RESUMEN =====');
console.log(JSON.stringify({ fps: R.fps, audio: { ...R.audio, bsoStarts: R.audio.bsoStarts.length + ' ciclos', bsoStops: R.audio.bsoStops.length + ' paradas', bsoFetches: R.audio.bsoFetchesEnPartida.length }, gpu: R.gpu, red: { enPartida: R.red.enPartida, duplicadas: R.red.duplicadasEnPartida.length, pesadas: R.red.pesadasEnPartida.length } }, null, 2));
console.log('\n· duplicadas (ciclo carga/destrucción):');
for (const d of R.red.duplicadasEnPartida.slice(0, 15)) console.log('   ×' + d.n, d.u);
console.log('· pesadas llegadas EN partida (perezosas, primeras 20):');
for (const d of R.red.pesadasEnPartida.slice(0, 20)) console.log('   +' + d.d + 'ms', d.u, d.kb + 'KB');
console.log('· frames >100ms (primeros 15 con fecha):');
for (const d of R.largosConFecha.slice(0, 15)) console.log('   +' + d.d + 'ms', d.ms + 'ms');
console.log('\nJSON completo en', SALIDA);
