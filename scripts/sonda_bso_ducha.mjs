#!/usr/bin/env node
/* SONDA BSO · prueba sintética del fix AUDIT1 en el sitio en vivo:
 * la fuente de la BSO del campeonato debe SOBREVIVIR a rallyQuiet(true)
 * (ducha) y recuperar su volumen al soltar — antes moría (stop) y
 * renacía en cero por cada punto.
 * Uso: node --no-warnings scripts/sonda_bso_ducha.mjs */
import { chromium } from 'playwright';

const BASE = 'https://franjavierdavila.github.io/CrazyPP/';
const b = await chromium.launch({
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader',
         '--disable-dev-shm-usage', '--no-sandbox',
         '--autoplay-policy=no-user-gesture-required'],
});
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errores = [];
p.on('pageerror', (e) => errores.push(String(e)));

await p.goto(BASE + 'game.html?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 40000 });
await p.waitForFunction(() => window.__PP_VERSION && window.__PP_GAME, null, { timeout: 40000 });
await p.waitForTimeout(1500);

const R = await p.evaluate(async () => {
  const A = window.__PP_GAME.audio;
  const out = { version: window.__PP_VERSION };
  // pista conocida del sitio: hace el test determinista (sin campeonato
  // cargado la BSO tarda y el test medía antes de que naciera)
  try {
    A.kick();
    // buffer SINTÉTICO de 2 s: el test no depende de red ni de que haya
    // campeonato cargado (sin él, __PP_ARCADE_DATA.musicUrl es null y la
    // BSO nunca nacería — la sonda anterior medía contra una 404)
    const buf = A.ctx.createBuffer(2, 88200, 44100);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.sin(i * 0.02) * 0.4;
    A._arcBuf = buf; A._arcLoading = false;
  } catch (eI) { out.errKick = String(eI); }
  // 1) nace la BSO del campeonato (como en un campeonato: setArcWanted)
  A.setArcVol(0.6);
  A.setArcWanted(true);
  await new Promise((r) => setTimeout(r, 600));
  out.bsoNacio = !!(A.arcPlaying && A._arcSrc);
  const src1 = A._arcSrc;
  // 2) empieza el rally → ducha: la fuente VIVE
  A.rallyQuiet(true);
  await new Promise((r) => setTimeout(r, 700));
  out.enRally = {
    fuenteViva: A._arcSrc === src1 && !!A._arcSrc,
    arcPlaying: A.arcPlaying,
    ganancia: A._arcGain ? Number(A._arcGain.gain.value.toFixed(4)) : null,
  };
  // 3) cae el punto → vuelve SU volumen, la MISMA fuente (posición intacta)
  A.rallyQuiet(false);
  await new Promise((r) => setTimeout(r, 900));
  out.alCairPunto = {
    mismaFuente: A._arcSrc === src1,
    arcPlaying: A.arcPlaying,
    ganancia: A._arcGain ? Number(A._arcGain.gain.value.toFixed(3)) : null,
  };
  // 4) segundo ciclo de rally (otro punto): la fuente sigue siendo LA MISMA
  A.rallyQuiet(true);
  await new Promise((r) => setTimeout(r, 400));
  A.rallyQuiet(false);
  await new Promise((r) => setTimeout(r, 400));
  out.segundoPunto = {
    mismaFuente: A._arcSrc === src1,
    ganancia: A._arcGain ? Number(A._arcGain.gain.value.toFixed(3)) : null,
  };
  A.rallyQuiet(true); await new Promise((r) => setTimeout(r, 300));
  A.setArcWanted(false);          // fin del campeonato: parada REAL
  out.alSalir = { fuenteMuerta: A._arcSrc === null && !A.arcPlaying };
  return out;
});
await b.close();
console.log(JSON.stringify(R, null, 1));
const ok = R.bsoNacio && R.enRally.fuenteViva && R.enRally.arcPlaying &&
  R.enRally.ganancia <= 0.001 && R.alCairPunto.mismaFuente &&
  R.alCairPunto.ganancia > 0.3 && R.segundoPunto.mismaFuente &&
  R.segundoPunto.ganancia > 0.3 && R.alSalir.fuenteMuerta;
console.log(ok ? 'RESULTADO: PASS — la BSO sobrevive a los rallies (posición conservada)' : 'RESULTADO: FALLO');
process.exit(ok && errores.length === 0 ? 0 : 1);
