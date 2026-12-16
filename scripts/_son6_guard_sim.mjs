/* SON6 · simulación unitaria del GUARD DE DOS FASES de c12 (processEvents
 * 'table') — reproduce las expresiones EXACTAS del código (mismo orden y
 * mismos umbrales) y recorre los cuatro escenarios del dueño:
 *   A · rally rápido (40 ms entre botes, velocidad 4-6 m/s)   → SON5 intacto
 *   B · doble bote / esquina+canto (8 ms, velocidad ≥ 0.5)    → disparo garantizado
 *   C · micro-botes (bola muriendo: 5 botes a 0.4 m/s)        → decaimiento tok.. tok.
 *   D · bola rodando (0.1 m/s, ráfagas de 15 ms)              → silencio limpio
 * Imprime la decisión por bote (eco · rateMul · voz) y el pico de voces
 * vivas del pool (_playReal, tope 8). */
let tSim = 0;                      // ms simulados
let _lastBounceSfx = 0;            // estado del guard (c12)
let _microWin = [];                // ventana deslizante 250 ms
const voces = [];                  // pool _playReal (tope 8)
const MUESTRAS_MS = { a: 80, b: 70, c: 60, pala: 95 };

function guard(e) {
  // —— replica byte a byte el bloque SON6 de c12 ——
  const tAhora = tSim;
  const dtB = _lastBounceSfx ? tAhora - _lastBounceSfx : 9999;
  _lastBounceSfx = tAhora;
  while (_microWin.length && tAhora - _microWin[0] > 250) _microWin.shift();
  if (e.speed < 0.5) _microWin.push(tAhora);
  const nMicro = _microWin.length;
  const microSilencio = e.speed < 0.12 || (dtB < 18 && e.speed < 0.5);
  const microFase = !microSilencio && e.speed < 0.5 && nMicro > 4;
  let eco, rateMul = 1;
  if (microFase) {
    eco = Math.max(0.05, Math.pow(0.7, nMicro - 4));
    rateMul = 1 + 0.02 * (nMicro - 4);
  } else {
    eco = dtB < 30 ? 0.5 : (dtB < 70 ? 0.75 : 1);
  }
  return { dtB, nMicro, microSilencio, microFase, eco, rateMul };
}

function playReal(msMuestra) {
  // —— replica el pooling de _playReal ——
  while (voces.length >= 8) voces.shift();
  voces.push({ fin: tSim + msMuestra });
}

let fallos = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ FALLO ') + msg); if (!cond) fallos++; };
const paso = (ms) => { tSim += ms; for (let i = voces.length - 1; i >= 0; i--) if (tSim >= voces[i].fin) voces.splice(i, 1); };
const dispara = (e, msMuestra, tag) => {
  const g = guard(e);
  if (!g.microSilencio) playReal(msMuestra);
  console.log(`    t=${String(tSim).padStart(6)} ms · v=${e.speed.toFixed(2)} m/s · dtB=${String(Math.round(g.dtB)).padStart(4)} · eco ${g.eco.toFixed(2)} · rate ×${g.rateMul.toFixed(2)} · ${g.microSilencio ? 'SILENCIO' : 'voz'}${tag ? ' (' + tag + ')' : ''}`);
  return g;
};

console.log('A · RALLY RÁPIDO (botes cada 40-45 ms · 4-6 m/s):');
let gA = [];
for (const [dt, v] of [[45, 5.2], [40, 4.4], [42, 5.8], [44, 3.9], [41, 6.0]]) {
  paso(dt);
  gA.push(dispara({ speed: v }, 70));
}
ok(gA.every(g => !g.microSilencio), 'A: ningún bote de rally cae en silencio');
ok(gA[0].eco === 1 && gA[1].eco === 0.75 && gA[2].eco === 0.75,
  'A: atenuación SON5 intacta (1 · 0.75 · 0.75…)');
ok(gA.every(g => g.rateMul === 1), 'A: rateMul=1 en rally (física de tono intacta)');

console.log('B · DOBLE BOTE / ESQUINA+CANTO (8 ms · velocidad alta):');
paso(200);
const gB1 = dispara({ speed: 5.5 }, 70, 'bote');
paso(8);
const gB2 = dispara({ speed: 4.8 }, 70, 'rebote del doble');
ok(!gB1.microSilencio && !gB2.microSilencio, 'B: doble bote SIEMPRE suena (disparo garantizado)');
ok(gB2.eco === 0.5, 'B: el rebote a <30 ms suena atenuado ×0.5 (SON5)');

console.log('C · MICRO-BOTES (bola muriendo: 0.4 m/s · cada 30 ms):');
paso(300);
const gC = [];
for (let i = 0; i < 7; i++) {
  paso(30);
  gC.push(dispara({ speed: 0.4 }, 70));
}
ok(!gC.slice(0, 4).some(g => g.microSilencio), 'C: los 4 primeros micro-botes suenan');
ok(gC[4].eco.toFixed(2) === '0.70' && gC[5].eco.toFixed(2) === '0.49' && gC[6].eco.toFixed(2) === '0.34',
  'C: atenuación progresiva ×0.7 acumulativa (0.70 · 0.49 · 0.34)');
ok(gC[4].rateMul.toFixed(2) === '1.02' && gC[5].rateMul.toFixed(2) === '1.04',
  'C: playbackRate +2% por bote (tok.. tok. t-t-t)');

console.log('D · BOLA RODANDO (0.10 m/s · ráfagas de 15 ms):');
paso(300);
const gD = [];
for (let i = 0; i < 6; i++) {
  paso(15);
  gD.push(dispara({ speed: 0.10 }, 70));
}
ok(gD.every(g => g.microSilencio), 'D: bola rodando = SILENCIO LIMPIO (sin saturar)');

console.log('E · POOL DE VOCES (ráfaga de 12 botes a 2 ms, muestra de 60 ms):');
paso(1000);
for (let i = 0; i < 12; i++) { paso(2); playReal(60); }
ok(voces.length <= 8, `E: el pool nunca supera 8 voces vivas (${voces.length} ahora)`);

console.log(fallos === 0 ? '\nRESULTADO: TODO OK' : `\nRESULTADO: ${fallos} FALLOS`);
process.exit(fallos === 0 ? 0 : 1);
