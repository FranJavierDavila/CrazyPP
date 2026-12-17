#!/usr/bin/env node
/* PAL1 · SONDA DEL RESOLVER DATA-DRIVEN DE PALAS (v3.13.0-PAL1).
 * Ejecuta la FUENTE REAL (src/game/core/c04_fisica_ccd.js → módulo MOD90)
 * en Node y verifica la POLÍTICA POR MODO completa del dueño:
 *   · 9 palas realistic con sus parámetros de material en 'match'.
 *   · 2 palas fictional (plasma/caos) → FALLBACK limpio en modos normales
 *     (restricted=true · fallbackFrom · params del equivalente realistic).
 *   · fictional en 'duelos' y en 'arcade'+arcadeRules → perfil arcade
 *     COMPUESTO sobre el material (spinMul·powerMul·magnusBoost·bounceKick).
 *   · fictional en 'arcade' SIN arcadeRules → valores ampliados SIN perfil.
 *   · DOBLE CARA (carbon dual ±1): la cara golpeada manda en el material.
 *   · modos/skins desconocidos → jamás rompen (match/clasica).
 *   · paddlePerkFor('player') con DIMS reales y el kill-switch FIS1 intacto.
 * Uso: node --no-warnings scripts/probe_pal1_resolver.mjs
 */
import * as THREE from 'three';

const m4 = await import(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url));
const m2 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url));
const DIMS = m2.DIMS;

let ok = 0, fails = 0;
function chk(cond, label) {
  if (cond) { ok++; console.log('  ✓ ' + label); }
  else { fails++; console.log('  ✗ FALLO: ' + label); }
}
function cerca(v, e, tol = 1e-9) { return typeof v === 'number' && Math.abs(v - e) <= tol; }
function tiene(p, k, e) { return cerca(p[k], e); }

const R = m4.resolvePaddleForMode;
const CAT = { clasica: [1, 1, 1, 1, 1, 1, 1] };

/* ── 0 · el catálogo completo es EXACTAMENTE el del dueño ──────────── */
const ESPEJO = {
  clasica: { tier: 'realistic', grip: 1.00, mu: 1.00, spin: 1.00, power: 1.00, control: 1.00, spinRead: 1.00, edgeLossMul: 1.00 },
  fuego: { tier: 'realistic', grip: 1.06, mu: 1.08, spin: 1.08, power: 1.12, control: 0.85, spinRead: 0.94, edgeLossMul: 1.12 },
  hielo: { tier: 'realistic', grip: 0.94, mu: 0.92, spin: 1.00, power: 0.90, control: 1.30, spinRead: 1.15, edgeLossMul: 0.80 },
  oro: { tier: 'realistic', grip: 0.96, mu: 0.98, spin: 0.94, power: 1.16, control: 1.00, spinRead: 1.00, edgeLossMul: 1.00 },
  arcoiris: { tier: 'realistic', grip: 1.12, mu: 1.15, spin: 1.22, power: 0.96, control: 1.00, spinRead: 1.08, edgeLossMul: 1.05 },
  carbon: { tier: 'realistic', grip: 1.00, mu: 1.00, spin: 1.06, power: 1.06, control: 1.06, spinRead: 1.00, edgeLossMul: 1.00,
            dual: { '1': { grip: 1.10, mu: 1.08, spin: 1.20, power: 1.00, spinRead: 1.10, edgeLossMul: 1.05 },
                    '-1': { grip: 0.92, mu: 0.95, spin: 0.92, power: 1.18, spinRead: 0.88, edgeLossMul: 0.94 } } },
  neon: { tier: 'realistic', grip: 1.04, mu: 1.06, spin: 1.10, power: 0.98, control: 0.95, spinRead: 1.05, edgeLossMul: 1.08 },
  fantasma: { tier: 'realistic', grip: 0.92, mu: 0.90, spin: 0.96, power: 0.92, control: 1.20, spinRead: 1.18, edgeLossMul: 0.85 },
  campeon: { tier: 'realistic', grip: 1.02, mu: 1.02, spin: 1.04, power: 1.04, control: 1.08, spinRead: 1.04, edgeLossMul: 0.95 },
  plasma: { tier: 'fictional', fallback: 'fuego', grip: 1.30, mu: 1.25, spin: 1.45, power: 1.30, control: 0.78, spinRead: 1.35, edgeLossMul: 1.35,
            arcade: { spinMul: 1.55, powerMul: 1.25, magnusBoost: 1.40, bounceKick: 1.35 } },
  caos: { tier: 'fictional', fallback: 'arcoiris', grip: 1.20, mu: 1.30, spin: 1.30, power: 1.25, control: 0.90, spinRead: 1.20, edgeLossMul: 0.60,
          arcade: { spinMul: 1.45, powerMul: 1.30, magnusBoost: 1.55, bounceKick: 1.60 } },
};
chk(R('clasica', 'match') && typeof R('clasica', 'match').params === 'object',
  '0 · resolvePaddleForMode exportada y con params');

/* ── 1 · realistic en modo NORMAL: material EXACTO de la tabla ──────
 * carbon es DUAL: sin faceSide el resolver aplica la cara +1 (la normal)
 * sobre la base — cada clave toma el valor de la cara si lo define. */
function materialEsperado(e, cara) {
  const f = e.dual && e.dual[String(cara)];
  const out = {};
  for (const k of ['grip', 'mu', 'spin', 'power', 'control', 'spinRead', 'edgeLossMul'])
    out[k] = (f && f[k] !== undefined) ? f[k] : e[k];
  return out;
}
for (const [id, e] of Object.entries(ESPEJO)) {
  if (e.tier !== 'realistic') continue;
  const r = R(id, 'match');
  const ex = materialEsperado(e, 1);
  const b = r.tier === 'realistic' && r.skin === id && r.restricted === false &&
    r.fallbackFrom === '' && r.arcadeOn === false &&
    tiene(r.params, 'grip', ex.grip) && tiene(r.params, 'mu', ex.mu) &&
    tiene(r.params, 'spin', ex.spin) && tiene(r.params, 'power', ex.power) &&
    tiene(r.params, 'control', ex.control) && tiene(r.params, 'spinRead', ex.spinRead) &&
    tiene(r.params, 'edgeLossMul', ex.edgeLossMul) &&
    r.params.magnusBoost === 1 && r.params.bounceKick === 1;
  chk(b, '1 · ' + id + ' realistic en match: material exacto (cara normal si es dual) y sin exageración');
}

/* ── 2 · realistic en TODOS los modos del juego ───────────────────── */
const MODOS = ['match', 'survival', 'training', 'online', 'dobles', 'arcade', 'duelos'];
let todosModos = true;
for (const m of MODOS) {
  const r = R('fuego', m, m === 'arcade' ? true : undefined);
  if (r.tier !== 'realistic' || r.restricted === true || r.params.grip !== 1.06) todosModos = false;
}
chk(todosModos, '2 · una realistic vale en los 7 modos (nunca restricted)');

/* ── 3 · fictional en modo NORMAL → FALLBACK limpio ───────────────── */
for (const modo of ['match', 'survival', 'training', 'online', 'dobles']) {
  const rp = R('plasma', modo), rc = R('caos', modo);
  const bien = rp.skin === 'fuego' && rp.tier === 'realistic' && rp.restricted === true &&
    rp.fallbackFrom === 'plasma' && rp.arcadeOn === false &&
    tiene(rp.params, 'grip', 1.06) && tiene(rp.params, 'spin', 1.08) &&
    rc.skin === 'arcoiris' && rc.tier === 'realistic' && rc.restricted === true &&
    rc.fallbackFrom === 'caos' && tiene(rc.params, 'grip', 1.12);
  chk(bien, '3 · plasma→fuego y caos→arcoíris en ' + modo + ' (partida jamás rota)');
}

/* ── 4 · fictional en DUELOS LOCOS → perfil arcade de SERIE ────────
 * Flujo REAL: el núcleo empuja __PP_SET_PADDLE_MODE('duelos') y el módulo
 * fija arcadeRules=true de serie (los duelos locos lo traen) — la llamada
 * directa al resolver reproduce ese estado con rules=true explícito. */
const dueloPlasma = R('plasma', 'duelos', true);
chk(dueloPlasma.tier === 'fictional' && dueloPlasma.skin === 'plasma' &&
  dueloPlasma.restricted === false && dueloPlasma.arcadeOn === true &&
  cerca(dueloPlasma.params.grip, 1.30) && cerca(dueloPlasma.params.spin, 1.45 * 1.55) &&
  cerca(dueloPlasma.params.power, 1.30 * 1.25) &&
  cerca(dueloPlasma.params.magnusBoost, 1.40) && cerca(dueloPlasma.params.bounceKick, 1.35),
  '4 · plasma en duelos: material × perfil arcade (spin 1.45×1.55 · magnus 1.40 · kick 1.35)');
const dueloCaos = R('caos', 'duelos', true);
chk(dueloCaos.tier === 'fictional' && cerca(dueloCaos.params.spin, 1.30 * 1.45) &&
  cerca(dueloCaos.params.magnusBoost, 1.55) && cerca(dueloCaos.params.bounceKick, 1.60) &&
  cerca(dueloCaos.params.edgeLossMul, 0.60),
  '4 · caos en duelos: spin 1.30×1.45 · magnus 1.55 · kick 1.60 · canto 0.60');

/* ── 5 · campeonato arcade: el perfil SÓLO con arcadeRules: true ──── */
const arcRules = R('plasma', 'arcade', true);
const arcSinRules = R('plasma', 'arcade', false);
chk(arcRules.tier === 'fictional' && cerca(arcRules.params.spin, 1.45 * 1.55) &&
  cerca(arcRules.params.magnusBoost, 1.40),
  '5 · arcade+arcadeRules:true → perfil exagerado activo');
chk(arcSinRules.tier === 'fictional' && cerca(arcSinRules.params.spin, 1.45) &&
  arcSinRules.params.magnusBoost === 1 && arcSinRules.params.bounceKick === 1,
  '5 · arcade SIN arcadeRules → valores ampliados SIN perfil (magnus/kick = 1)');
const noArcade = R('plasma', 'arcade');
chk(noArcade.tier === 'fictional' && noArcade.params.magnusBoost === 1,
  '5 · arcade sin tercer argumento → reglas del modo vivo (por defecto OFF en Node)');

/* ── 6 · DOBLE CARA de carbon: la cara golpeada manda ─────────────── */
const caraA = R('carbon', 'match', false, 1);
const caraB = R('carbon', 'match', false, -1);
chk(cerca(caraA.params.grip, 1.10) && cerca(caraA.params.spin, 1.20) &&
  cerca(caraA.params.power, 1.00) && cerca(caraA.params.spinRead, 1.10),
  '6 · carbon cara +1 (giro): grip 1.10 · spin 1.20 · power 1.00');
chk(cerca(caraB.params.grip, 0.92) && cerca(caraB.params.spin, 0.92) &&
  cerca(caraB.params.power, 1.18) && cerca(caraB.params.spinRead, 0.88) &&
  cerca(caraB.params.edgeLossMul, 0.94),
  '6 · carbon cara −1 (dura): grip 0.92 · spin 0.92 · power 1.18');
const sinCara = R('carbon', 'match');
chk(cerca(sinCara.params.grip, 1.10) && cerca(sinCara.params.power, 1.00),
  '6 · sin faceSide → CARA +1 del merge dual (la normal es la que mira la bola)');

/* ── 7 · entradas HOSTILES jamás rompen ──────────────────────────── */
const sk = R('no_existe', 'match');
const mo = R('plasma', 'modo_inventado');
chk(sk.tier === 'realistic' && sk.params.grip === 1 && sk.params.spin === 1,
  '7 · skin desconocida → params NEUTROS de clásica (skin eco del id; el alta sanitiza __ppSetPaddleSkin)');
chk(mo.restricted === true && mo.skin === 'fuego',
  '7 · modo desconocido → NO arcade (fallback seguro)');

/* ── 8 · paddlePerkFor: el perk del golpe y el kill-switch FIS1 ─────
 * La skin EQUIPADA en Node es 'clasica' (sin localStorage): el perk de
 * plasma equipado + duelos se verifica EN VIVO con __PP_SET_PADDLE_SKIN. */
const perk = m4.paddlePerkFor('player', 1, { mode: 'duelos', arcadeRules: true });
chk(perk && cerca(perk.grip, 1.00) && cerca(perk.spin, 1.00) &&
  perk.magnusBoost === 1,
  '8 · paddlePerkFor con clásica equipada en duelos → material neutro (sin perfil: no es fictional)');
chk(m4.paddlePerkFor('ia', 1) === null,
  '8 · paddlePerkFor ia → null (el rival usa su propia pala, no perks)');
chk(m4.paddlePerkFor('player', 1, { mode: 'match' }) &&
  m4.paddlePerkFor('player', 1, { mode: 'match' }).spin === 1,
  '8 · paddlePerkFor match con clásica → TODO 1.0 (invariante goldens)');
const DIMS_ORIG = DIMS.paddlePerks;
try {
  DIMS.paddlePerks = 0;
  chk(m4.paddlePerkFor('player', 1, { mode: 'duelos' }) === null,
    '8 · DIMS.paddlePerks < 0.5 → todas neutras (kill-switch FIS1 vivo)');
} finally { DIMS.paddlePerks = DIMS_ORIG; }

/* ── 9 · veredicto ─────────────────────────────────────────────────── */
console.log('PAL1 RESOLVER · %d OK · %d FALLOS', ok, fails);
process.exit(fails ? 1 : 0);
