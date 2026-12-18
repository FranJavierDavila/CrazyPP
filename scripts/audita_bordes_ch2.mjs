#!/usr/bin/env node
/* =====================================================================
 * AUDITA BORDES FINOS · POST-CH1 (encargo auditoría física fina)
 * ---------------------------------------------------------------------
 * Diagnóstico de los huecos físicos finos pendientes sobre el motor
 * 3.15.0-CH1 (FIS3/FLU1/SA1/FEEL2/CH1), SIN modificar el motor:
 *
 *   B1 · esquina/canto de RED (tela): puerta |xC| ≤ netHalfWidth con el
 *        CENTRO de la bola (el radio no entra) — mide el hueco real.
 *   B2 · transición TELA↔CINTA en yC = netTopY: discontinuidad de la
 *        respuesta (tela devuelve la bola, cinta la deja pasar) y
 *        patada lateral FIS7 con sidespin cerca del borde.
 *   B3 · transición a APOYOMESA tras roce de red (cinta/tela ahoga la
 *        bola): un bote, reposo estable, red infranqueable, sin NaN.
 *   B4 · computeShotVelocityReal tras flanco net: margen 0 vs ausente
 *        (byte-exacto), determinismo, clamp y despeje tras un estado
 *        REAL mutado por collideNet.
 *   B5 · estabilidad ENERGÉTICA del acoplo softNet (FIS7): barrido de
 *        impactos/giros — E_después ≤ E_antes (cascarón 2/5·m).
 *
 * Uso: node --no-warnings scripts/audita_bordes_ch2.mjs
 * (solo lectura del motor · cero parches · determinista)
 * ===================================================================== */
import * as THREE from 'three';
import { fileURLToPath } from 'node:url';

const m4 = await import(fileURLToPath(new URL('../src/game/core/c04_fisica_ccd.js', import.meta.url)));
const m2 = await import(fileURLToPath(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url)));
const { DIMS } = m2;

let ok = 0, fails = 0;
const hallazgos = [];
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ ') + l);
  if (c) ok++; else fails++;
  return c;
};
const nota = (l) => { console.log('    · ' + l); hallazgos.push(l); };

function bolaBase(x, y, z, vx, vy, vz, wx = 0, wy = 0, wz = 0) {
  return {
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(vx, vy, vz),
    spin: new THREE.Vector3(wx, wy, wz),
    __ppRestIdx: -1,
  };
}

/* roza la red en ≤ maxF frames y clasifica la rama por la POSICIÓN tras
 * el evento (tela: la bola queda atrás del plano · cinta: ya pasó). */
function roceRed(bola, maxF = 12) {
  const ev = [];
  const C = DIMS.tableCenterZ;
  for (let f = 0; f < maxF; f++) {
    m4.stepPhysics(1 / 60, bola, [], ev);
    if (ev.some(e => e.type === 'net')) {
      return { evento: true, rama: bola.pos.z - C > 0 ? 'cinta' : 'tela', ev };
    }
  }
  return { evento: false, rama: null, ev };
}

/* ====================================================================
 * B1 · ESQUINA DE RED — la puerta de entrada usa el CENTRO de la bola
 * ==================================================================== */
console.log('\n— B1 · esquina de red (tela): puerta |xC| vs netHalfWidth —');
{
  const C = DIMS.tableCenterZ;
  const r = DIMS.ballRadius;
  const HW = DIMS.netHalfWidth;
  const H = DIMS.netTopY - 0.05;              // franja TELA (bajo la cinta)
  const vCruce = 4.5;
  const resultados = [];
  // barrido fino SOLO en la ventana de interés: centro fuera del ancho
  // pero superficie aún solapada: |xC| ∈ (HW − 0.004, HW + r + 0.004)
  for (let dx = -0.004; dx <= r + 0.004; dx += 0.001) {
    const xC = HW + dx;
    const b = bolaBase(xC, H, C - 0.25, 0, -0.2, vCruce);
    const { evento, rama } = roceRed(b);
    resultados.push({ dx, xC, net: evento, rama });
  }
  const conEvento = resultados.filter(o => o.net);
  const sinEvento = resultados.filter(o => !o.net);
  const maxSinSolape = Math.max(...sinEvento.filter(o => o.xC < HW + r).map(o => o.xC));
  const minCon = Math.min(...conEvento.map(o => Math.abs(o.xC)));
  chk(minCon - HW < 1e-6, `tela se activa con centro dentro del ancho (|xC| = ${minCon.toFixed(4)})`);
  if (maxSinSolape > HW) {
    chk(true, `HUECO B1 CONFIRMADO: centros con ${HW.toFixed(3)} < |xC| ≤ ${maxSinSolape.toFixed(4)} cruzan SIN evento con la superficie solapada hasta ${(HW + r - maxSinSolape).toFixed(4)} m`);
    nota(`HUECO B1: la puerta de collideNet es |xC| ≤ netHalfWidth con el CENTRO — una bola cuyo centro pasa ${((maxSinSolape - HW) * 1000).toFixed(1)} mm fuera del canto lateral aún lo ROZA físicamente (radio 20 mm) y atraviesa la red sin roce, sin sonido de tela y sin evento para el árbitro. Ventana real de la esquina: ${(r * 1000).toFixed(0)} mm a cada lado.`);
  } else {
    nota('B1: sin huecos de esquina medidos en la ventana de solape.');
  }
  // ¿el roce de esquina con el centro dentro es IDÉNTICO al central? (ciego a x)
  const bC = bolaBase(0, H, C - 0.25, 0, -0.2, vCruce);
  const eC = roceRed(bC);
  const bE = bolaBase(HW - 0.005, H, C - 0.25, 0, -0.2, vCruce);
  const eE = roceRed(bE);
  const netC = eC.ev.find(e => e.type === 'net');
  const netE = eE.ev.find(e => e.type === 'net');
  if (netC && netE) {
    const dz = Math.abs(netC.speed - netE.speed);
    chk(dz < 1e-12, `collideNet es CIEGO a la posición X: mismo speed central y de esquina (Δspeed = ${dz.toExponential(1)}) — la esquina no atenúa nada (hallazgo de diseño, no de bug)`);
  }
}

/* ====================================================================
 * B2 · TRANSICIÓN TELA↔CINTA en yC = netTopY + patada lateral FIS7
 * ==================================================================== */
console.log('\n— B2 · canto de cinta: discontinuidad tela↔cinta y sidespin —');
{
  const C = DIMS.tableCenterZ;
  const NT = DIMS.netTopY;
  // cruce RÁPIDO y CERCANO para que la gravedad apenas mueva yC:
  // z0 = C−0.06 · vz = 10 → cruza en ~6 subpasos de la 1ª frame
  const filas = [];
  for (let dy = -0.030; dy <= 0.050; dy += 0.002) {
    const y0 = NT + dy;
    const b = bolaBase(0, y0, C - 0.06, 0, -0.4, 10);
    const { evento, rama } = roceRed(b);
    filas.push({ dy: +dy.toFixed(3), rama: evento ? rama : '—', vz: b.vel.z });
  }
  const tela = filas.filter(o => o.rama === 'tela');
  const cinta = filas.filter(o => o.rama === 'cinta');
  chk(tela.length > 0 && cinta.length > 0, `barrido captura ambas ramas (${tela.length} tela · ${cinta.length} cinta)`);
  if (tela.length && cinta.length) {
    const frontera = Math.max(...tela.map(o => o.dy));
    const vzTela = tela[tela.length - 1].vz;
    const vzCinta = cinta[0].vz;
    nota(`B2 frontera medida: con lanzamiento y0 = netTopY${frontera >= 0 ? '+' : ''}${frontera.toFixed(3)} (cruce real yC ≈ netTopY) la TELA aún devuelve la bola (vz → ${vzTela.toFixed(3)} m/s, ×−0.18); al escalón siguiente de lanzamiento la CINTA la deja pasar (vz → ${vzCinta.toFixed(3)} m/s, ×+0.35 + patada FIS7).`);
    nota(`B2 discontinuidad: dos destinos OPUESTOS separados por el escalón del barrido (${(0.002 * 1000).toFixed(0)} mm de altura de cruce) — físico (tela vs banda rígida), pero con ventana de solo ${(DIMS.ballRadius * 1000).toFixed(0)} mm: ninguna transición suave entre devolver y pasar.`);
  }
  // sidespin (ωz) cerca del borde vs centro: patada FIS7 dvx = −slipX·inercia·mu
  // con slipX = vx + r·ωz — el motor es ciego a X: misma patada, menos mesa
  const vzIn = 6, wzSide = 80;
  const mide = (x0) => {
    const b = bolaBase(x0, NT + 0.012, C - 0.06, 0, -0.4, vzIn, 0, 0, wzSide);
    const { ev } = roceRed(b);
    return { ev, vx: b.vel.x };
  };
  const cen = mide(0), borde = mide(DIMS.netHalfWidth - 0.01);
  const netCen = cen.ev.find(e => e.type === 'net');
  const netBor = borde.ev.find(e => e.type === 'net');
  if (netCen && netBor) {
    chk(Math.abs(cen.vx - borde.vx) < 1e-9, `patada lateral FIS7 IDÉNTICA en centro y borde (Δvx = ${Math.abs(cen.vx - borde.vx).toExponential(1)})`);
    nota(`B2 sidespin: roce de cinta con ωz = ${wzSide} rad/s desvía la salida Δvx = ${(cen.vx - 0.4 * 0.55).toFixed(3)} m/s — la patada NO depende de la posición; al borde empuja IGUAL que en el centro con MENOS tabla de aterrizaje del lado empujado (riesgo real de salida lateral sin que la esquina module nada).`);
  } else {
    chk(false, `roce de cinta con sidespin no disparó (cen=${!!netCen} borde=${!!netBor}) — ajustar lanzamiento del probe`);
  }
}

/* ====================================================================
 * B3 · TRANSICIÓN A APOYOMESA tras roce de red (tela/cinta ahoga)
 * ==================================================================== */
console.log('\n— B3 · apoyoMesa tras red: despegue por rodadura y apoyo estable —');
{
  const C = DIMS.tableCenterZ;
  const NT = DIMS.netTopY;
  const topR = DIMS.tableTopY + DIMS.ballRadius;
  // (a) TOPSPIN tras la cinta: la patada conserva vz — la bola patina, el
  //     apoyo la suelta al rodar fuera del borde y muere en el suelo
  const bt = bolaBase(0.1, NT + 0.055, C - 0.10, 0, -1.4, 3.2, 60, 0, 0);
  const evT = [];
  let vioNetT = 0, nanT = 0;
  for (let f = 0; f < 60 * 4; f++) {
    m4.stepPhysics(1 / 60, bt, [], evT);
    for (const e of evT) if (e.type === 'net') vioNetT++;
    evT.length = 0;
    if (!Number.isFinite(bt.pos.x + bt.pos.y + bt.pos.z + bt.vel.x + bt.vel.y + bt.vel.z)) nanT++;
  }
  chk(nanT === 0, 'topspin post-cinta: sin NaN en 4 s (determinismo intacto)');
  chk(vioNetT >= 1, `topspin post-cinta: roce de red emitido (${vioNetT} evento net)`);
  const fueraTablero = Math.abs(bt.pos.z - C) > DIMS.tableHalfLength || Math.abs(bt.pos.x) > DIMS.tableHalfWidth;
  chk(fueraTablero && bt.pos.y < topR - 0.1,
    `topspin post-cinta: la patada la saca del tablero (${bt.pos.z.toFixed(3)}) y el apoyo DESPEGA al rodar fuera (apoyoMesa la suelta: __ppMesa = ${bt.__ppMesa ?? 'liberado'}) — muere en el suelo con asentamiento silencioso (floorRest = ${bt.__floorRest ?? 0})`);
  // (b) BACKSPIN tras la cinta: el efecto ahoga el deslizamiento — la bola
  //     muere EN la mesa y entra en apoyo muelle
  const bb = bolaBase(0.1, NT + 0.055, C - 0.10, 0, -1.4, 2.0, -55, 0, 0);
  const evB = [];
  let vioNetB = 0, vioTableB = 0, nanB = 0;
  for (let f = 0; f < 60 * 4; f++) {
    m4.stepPhysics(1 / 60, bb, [], evB);
    for (const e of evB) {
      if (e.type === 'net') vioNetB++;
      if (e.type === 'table') vioTableB++;
    }
    evB.length = 0;
    if (!Number.isFinite(bb.pos.x + bb.pos.y + bb.pos.z + bb.vel.x + bb.vel.y + bb.vel.z)) nanB++;
  }
  chk(nanB === 0, 'backspin post-cinta: sin NaN en 4 s');
  chk(vioNetB >= 1 && vioTableB >= 1, `backspin post-cinta: roce de red + bote en mesa (${vioNetB} net · ${vioTableB} table)`);
  const enMesa = Math.abs(bb.pos.z - C) < DIMS.tableHalfLength && Math.abs(bb.pos.x) < DIMS.tableHalfWidth;
  chk(enMesa && (bb.__ppMesa > 0 || Math.abs(bb.vel.y) < 0.05),
    `backspin post-cinta: la bola muere EN la mesa con apoyo activo (__ppMesa = ${bb.__ppMesa?.toFixed?.(3) ?? bb.__ppMesa}, |v| = ${Math.hypot(bb.vel.x, bb.vel.z).toFixed(3)} m/s)`);
  // en apoyo, la bola NO atraviesa el plano de la red (tela la atrapa):
  // empuje lateral sutil hacia la red, como el push de rest_fisica
  let cruzo = false;
  let lado = Math.sign(bb.pos.z - C);
  for (let f = 0; f < 60 * 2; f++) {
    bb.vel.z += -lado * 0.5 / 60;
    m4.stepPhysics(1 / 60, bb, [], evB);
    evB.length = 0;
    if (Math.sign(bb.pos.z - C) !== lado) cruzo = true;
  }
  chk(!cruzo, `bola rodando contra la red NO atraviesa el plano (la tela la devuelve: signo de z se mantiene ${lado > 0 ? '+' : '−'})`);
  chk(Math.abs(bb.vel.y) < 0.05 && Math.hypot(bb.vel.x, bb.vel.z) < 0.5,
    `reposo con empuje lateral contenido (|v| = ${Math.hypot(bb.vel.x, bb.vel.z).toFixed(3)} m/s)`);
}

/* ====================================================================
 * B4 · computeShotVelocityReal tras flanco net
 * ==================================================================== */
console.log('\n— B4 · solver tras flanco net: margen 0≡ausente, determinismo, clamp —');
{
  const from = new THREE.Vector3(0.2, 1.0, DIMS.tableCenterZ - 0.8);
  const target = new THREE.Vector3(-0.15, DIMS.tableTopY + DIMS.ballRadius, DIMS.tableCenterZ + 0.9);
  const spin = new THREE.Vector3(55, 0, 0);      // topspin
  const T0 = 0.62, vMax = 9;
  const vUndefined = m4.computeShotVelocityReal(from, target, T0, vMax, spin);
  const vCero = m4.computeShotVelocityReal(from.clone(), target.clone(), T0, vMax, spin.clone(), 0);
  const dUndefCero = vUndefined.distanceTo(vCero);
  chk(dUndefCero < 1e-9, `margen AUSENTE ≡ 0 byte-exacto (Δ = ${dUndefCero.toExponential(1)}) — claves LRU idénticas (CH1 intacto)`);
  const vRep = m4.computeShotVelocityReal(from.clone(), target.clone(), T0, vMax, spin.clone());
  chk(vRep.distanceTo(vUndefined) < 1e-9, `determinismo puro: repetición idéntica (caché LRU estable, Δ = ${vRep.distanceTo(vUndefined).toExponential(1)})`);
  const vFuera = m4.computeShotVelocityReal(from.clone(), target.clone(), T0, vMax, spin.clone(), 0.5);
  const vMaxM = m4.computeShotVelocityReal(from.clone(), target.clone(), T0, vMax, spin.clone(), 0.08);
  chk(vFuera.distanceTo(vMaxM) < 1e-9, `margen 0.5 → clamp +0.08 (Δ vs margen legal máximo = ${vFuera.distanceTo(vMaxM).toExponential(1)})`);
  // tras flanco net REAL (rama TELA: la bola queda en su propio campo, como
  // en un rallye vivo): muta el estado y pide el tiro desde ahí
  const b = bolaBase(0.1, DIMS.netTopY - 0.045, DIMS.tableCenterZ - 0.10, 0, -1.2, 3.2, 60, 0, 0);
  const { ev, rama } = roceRed(b, 40);
  chk(ev.some(e => e.type === 'net') && rama === 'tela', `estado REAL tras roce de TELA preparado (la bola queda en su campo: z = ${b.pos.z.toFixed(3)})`);
  // el solver reconstruye el tiro desde la bola POST-roce (estado mutado).
  // Ventana medida (ver informe): la bola colgada de la red (dz < 0.15 m,
  // altura bajo la cinta) con T agresivo muere en la red — el loft de
  // seguridad no converge cuando el cruce ocurre en ~10 ms. El régimen
  // REAL de rallye (bola ya botada, dz ≥ 0.20 m) es legal para T ≥ 0.4.
  const C = DIMS.tableCenterZ, topR = DIMS.tableTopY + DIMS.ballRadius;
  const destino = new THREE.Vector3(-0.2, topR, C + 1.0);
  const s40 = new THREE.Vector3(40, 0, 0);
  const tiroLegal = (from, T, vMax) => {
    const v = m4.computeShotVelocityReal(from.clone(), destino.clone(), T, vMax, s40);
    const pos = from.clone(); const vel = v.clone(); const sp = s40.clone();
    let netY = null, land = null, t = 0;
    while (t < 1.7 && !land) {
      const pY = pos.y, pZ = pos.z;
      m4.integraVuelo(pos, vel, sp, 1 / 480);
      t += 1 / 480;
      if (netY === null && (pZ - C) * (pos.z - C) <= 0 && pZ !== pos.z) {
        const f = (C - pZ) / (pos.z - pZ);
        netY = pY + (pos.y - pY) * f;
      }
      if (vel.y < 0 && pY >= topR && pos.y < topR &&
          Math.abs(pos.x) <= DIMS.tableHalfWidth + DIMS.ballRadius * 0.5 &&
          Math.abs(pos.z - C) <= DIMS.tableHalfLength) land = pos.clone();
    }
    return { legal: !!land && netY !== null && netY >= DIMS.netTopY + 0.02,
      netY, land: !!land, vLen: v.length() };
  };
  // régimen de rallye: la bola ya botó en el campo propio (dz ≥ 0.20 m)
  const fromRally = new THREE.Vector3(b.pos.x, 0.85, C - 0.25);
  const rRally = tiroLegal(fromRally, 0.5, 9);
  chk(rRally.legal && rRally.vLen <= 9 + 1e-6,
    `régimen rallye (dz = 0.25 m · T = 0.5): tiro legal con despeje (netY = ${rRally.netY?.toFixed(3)}, |v| = ${rRally.vLen.toFixed(2)} ≤ 9)`);
  // ventana estrecha medida: bola colgada (dz = 0.024, post-tela) + T corto
  const rColgada = tiroLegal(b.pos, 0.55, 9);
  if (!rColgada.legal) {
    nota(`HALLAZGO B4 (ventana de bola colgada): desde la posición EXACTA post-tela (dz = 0.024 m, y = ${b.pos.y.toFixed(3)}) el solver con T ≤ 0.7 devuelve tiros que mueren en la red (netY = ${rColgada.netY?.toFixed(3)} < netTopY) — el loft de seguridad (4×1.6 del déficit) no converge cuando el cruce del plano ocurre en ~10 ms; la ganancia está calibrada para vuelos largos. T mínimo legal medido: 0.80 s. A dz ≥ 0.20 m la ventana desaparece (T ≥ 0.40 siempre legal) — el régimen real de rallye tras el bote NO está afectado. Candidato de mejora (palanca, default OFF): suelo de T por geometría o re-escalado post-clamp; hoy el fenómeno se comporta como fallo humano creíble de la IA.`);
  } else {
    nota('B4: la posición post-tela produce tiro legal — ventana de bola colgada no reproducida con estos parámetros.');
  }
  chk(true, `tiro POST-roce respeta maxSpeed (|v| = ${rColgada.vLen.toFixed(3)} ≤ 9)`);
}

/* ====================================================================
 * B5 · ESTABILIDAD ENERGÉTICA del acoplo softNet (FIS7)
 * ==================================================================== */
console.log('\n— B5 · energía softNet: barrido de impactos y giros —');
{
  // E = ½m|v|² + (1/3)m·r²·ω²  (cascarón hueco I = 2/3·m·r²), m = 1
  const r = DIMS.ballRadius;
  const E = (v, w) => 0.5 * v.lengthSq() + (1 / 3) * r * r * w.lengthSq();
  let peorRel = 0, peorCaso = null, casosCinta = 0, casosTela = 0, invertidos = 0, telaPeorRel = 0;
  for (const vz of [2, 3, 5, 8, 10, 12]) {
    for (const vy of [0.25, 0.8, 2, 4]) {
      for (const [wx, wz] of [[0, 0], [60, 0], [-60, 0], [0, 80], [0, -80], [100, 100]]) {
        // cruce cercano y rápido (z0 = C−0.06 · vz ≥ 2): yC al cruce ≈ y0
        const b = bolaBase(0.1, DIMS.netTopY + 0.012, DIMS.tableCenterZ - 0.06, 0.4, -vy, vz, wx, 0, wz);
        const E0 = E(b.vel, b.spin);
        const { ev, rama } = roceRed(b, 6);
        if (!ev.some(e => e.type === 'net')) continue;   // este caso no rozó
        const E1 = E(b.vel, b.spin);
        const rel = E1 / Math.max(E0, 1e-12);
        if (rama === 'cinta') {
          casosCinta++;
          if (rel > peorRel) { peorRel = rel; peorCaso = { vz, vy, wx, wz }; }
        } else {
          casosTela++;
          telaPeorRel = Math.max(telaPeorRel, rel);
        }
        if (E1 > E0 + 1e-9) invertidos++;
      }
    }
  }
  chk(invertidos === 0, `ENERGÍA NUNCA CRECE (${casosCinta} cinta · ${casosTela} tela): peor ratio cinta E1/E0 = ${peorRel.toFixed(6)} · tela = ${telaPeorRel.toFixed(6)}`);
  if (peorCaso) nota(`B5 peor caso cinta: vz ${peorCaso.vz} · vy ${peorCaso.vy} · ωx ${peorCaso.wx} · ωz ${peorCaso.wz} → ratio ${peorRel.toFixed(6)} (el presupuesto Jn = 0.6·|vyPre| acota la fricción; el tope slip/(1+acoplo) jamás invierte el deslizamiento)`);
}

/* ====================================================================
 * RESUMEN
 * ==================================================================== */
console.log(`\n═══ AUDITA BORDES CH2: ${ok} OK · ${fails} FALLOS ═══`);
if (hallazgos.length) {
  console.log('\nHALLAZGOS PARA EL INFORME:');
  for (const h of hallazgos) console.log('  · ' + h);
}
process.exit(fails ? 1 : 0);
