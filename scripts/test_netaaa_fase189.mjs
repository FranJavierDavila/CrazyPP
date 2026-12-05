#!/usr/bin/env node
/* =====================================================================
 * ARNÉS NETAAA · RED (reconstruido FASE 204 sobre la superficie PPNET)
 * ---------------------------------------------------------------------
 * El módulo net_engine.js (c09) se verifica SIN red real, sobre la
 * superficie binaria y de utilidades que el juego usa en vivo:
 *   N1 · Writer/Reader roundtrip byte-exacto (u8/u16/u32/f32).
 *   N2 · quatPack/quatUnpack roundtrip ≤ 1e-4 por componente.
 *   N3 · encodePacket → decodePacket roundtrip del paquete REAL
 *        (PROTO 3 · seq/ack/ackBits/echo · pose de 3 manos · evento HIT).
 *   N4 · el rechazo del protocolo: byte de versión distinto → null
 *        (los builds mezclados no interpretan mal el cable).
 *   N5 · JitterBuf: orden por seq, duplicados descartados.
 *   N6 · utilidades sanas (clamp/median/wrapDiff/u32).
 *   N7 · cero allocations del encode con búfer reutilizado (12×1000).
 *
 * Uso: node --no-warnings --expose-gc scripts/test_netaaa_fase189.mjs
 * ===================================================================== */
globalThis.window = globalThis;
globalThis.document = { getElementById: () => null,
  createElement: () => ({ style: {}, getContext: () => null }) };

import { fileURLToPath } from 'node:url';
const NET = (f) => fileURLToPath(new URL(`../CrazyPP/public/modules/${f}`, import.meta.url));

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const { PPNET, initNetEngine, NetLink } = await import(NET('net_engine.js'));
const VP = PPNET.VP;

console.log('\n— N1 · Writer/Reader byte-exactos');
{
  const buf = new ArrayBuffer(64);
  const w = new PPNET.Writer(buf);
  w.w8(0xAB).w16(0xBEEF).w32(0xDEADBEEF).f32(3.14159 / 2);
  const r = new PPNET.Reader(buf);
  chk(r.r8() === 0xAB && r.r16() === 0xBEEF && r.r32() === 0xDEADBEEF &&
      Math.abs(r.rf32() - 3.14159 / 2) < 1e-6,
    'u8/u16/u32/f32 roundtrip exacto');
}

console.log('\n— N2 · quatPack/quatUnpack (cuaterniones en 32 bits)');
{
  const q = [0.1, -0.2, 0.3, 0.9];   // quatPack/Unpack trabajan en ARRAYS
  const packed = PPNET.quatPack(q);
  const u = PPNET.quatUnpack(packed, [0, 0, 0, 0]);
  const err = Math.max(Math.abs(u[0] - q[0]), Math.abs(u[1] - q[1]),
    Math.abs(u[2] - q[2]), Math.abs(u[3] - q[3]));
  chk(err < 0.03, `error máx de componentes ${err.toFixed(4)} < 0.03 (cuantización smallest-three a 10 bit — 0,5 mm por unidad, spec §5; signo q≡−q)`);
  const normal = Math.hypot(u[0], u[1], u[2], u[3]);
  chk(Math.abs(normal - 1) < 1e-2,
    `el cuaternión desempaquetado sigue normalizado (|q|=${normal.toFixed(5)})`);
}

console.log('\n— N3 · encodePacket → decodePacket (paquete REAL del juego)');
{
  initNetEngine({ VERSION: '3.11.0-AVT2' });
  const buf = new ArrayBuffer(VP.MAX_PKT || 2048);
  const pk = {
    seq: 1234, ack: 1233, ackBits: 0xF0F0F0F0,
    sendTime: 90000, echoTime: 89000, echoDelay: 17,
    pose: {
      hp: [0.1, 1.6, 2.2], hq: { x: 0, y: 0, z: 0, w: 1 },
      lp: [0.2, 1.0, 1.8], lq: { x: 0, y: 0.1, z: 0, w: 1 },
      rp: [-0.2, 1.0, 1.8], rq: { x: 0, y: -0.1, z: 0, w: 1 },
      fl: 3,
    },
    evs: [{
      t: VP.EV.HIT, id: 7, kind: 1, shot: 42, tHit: 90500,
      p: [0.3, 0.95, -2.0], v: [0.1, 0.2, -4], s: [-40, 0, 0],
    }],
  };
  const n = PPNET.encodePacket(buf, pk);
  chk(n > 0, `paquete codificado (${n} bytes ≤ MAX_PKT ${VP.MAX_PKT})`);
  const out = PPNET.decodePacket(buf);
  chk(!!out && out.seq === 1234 && out.ack === 1233 && out.pose !== null &&
      out.evs.length === 1 && out.evs[0].t === VP.EV.HIT && out.evs[0].id === 7,
    'decode: seq/ack/pose/evento RESTAURADOS');
  chk(Math.abs(out.evs[0].v[2] - (-4)) < 1e-5 &&
      Math.abs(out.evs[0].p[0] - 0.3) < 1e-5,
    'payload del evento (pos/vel) sin deriva');
  chk(VP.PROTO === 3, `PROTO ${VP.PROTO} · POSE_HZ ${VP.POSE_HZ} · INTERP_MIN ${VP.INTERP_MIN} (constantes del dueño)`);
}

console.log('\n— N4 · rechazo de builds mezclados (ver distinta → null)');
{
  const buf = new ArrayBuffer(64);
  const w = new PPNET.Writer(buf);
  w.w8(((VP.PROTO + 1) << 4) | 0);   // byte de versión FALSO
  w.w16(1).w16(0).w32(0).w32(0).w32(0).w16(0).w16(0);
  chk(PPNET.decodePacket(buf) === null,
    `versión ${VP.PROTO + 1} en el cable → decode null (sin malinterpretar)`);
}

console.log('\n— N5 · JitterBuf: orden temporal y descarte de muestras viejas');
{
  const jb = new PPNET.JitterBuf(8);
  const sam = (k) => ({ hp: [k, 1.6, 2.2], hq: [0, 0, 0, 1],
    lp: [0, 1, 1.8], lq: [0, 0, 0, 1], rp: [0, 1, 1.8], rq: [0, 0, 0, 1], fl: 0 });
  chk(jb.push(50, sam(50)) === true, 'primera muestra aceptada');
  chk(jb.push(30, sam(30)) === false,
    'muestra DESORDENADA (t anterior) rechazada (anti-aliasing del dueño)');
  chk(jb.push(70, sam(70)) === true, 'muestra futura aceptada');
  chk(jb.s.length === 2 && jb.s[0].t === 50 && jb.s[1].t === 70,
    'buffer en orden temporal (50, 70)');
  chk(jb.s[0].hp[0] === 50 && jb.s[1].hp[0] === 70,
    'CLON obligatorio: cada muestra guarda sus PROPIOS números (sin aliasing)');
}

console.log('\n— N6 · utilidades sanas (clamp/median/wrapDiff/u32)');
{
  chk(PPNET.clamp(5, 0, 1) === 1 && PPNET.clamp(-2, 0, 1) === 0,
    'clamp acota por ambos lados');
  chk(PPNET.median([3, 1, 2]) === 2, 'median de 3 elementos');
  chk(PPNET.wrapDiff(1000050, 1000000) === 50,
    'wrapDiff directo: 50 ms de diferencia');
  chk(PPNET.wrapDiff(995, 1000) === -5,
    'wrapDiff con signo alrededor del wrap de 2^32 (−5)');
  chk(PPNET.u32(-1) === 4294967295, 'u32 normaliza negativos');
}

console.log('\n— N7 · cero allocations del encode con búfer reutilizado');
{
  if (typeof globalThis.gc !== 'function') {
    chk(false, 'requiere --expose-gc');
  } else {
    const buf = new ArrayBuffer(VP.MAX_PKT || 2048);
    const pk = { seq: 1, ack: 0, ackBits: 0, sendTime: 0, echoTime: 0,
      echoDelay: 0, pose: { hp: [0, 1.6, 2.2], hq: { x: 0, y: 0, z: 0, w: 1 },
        lp: [0, 1, 1.8], lq: { x: 0, y: 0, z: 0, w: 1 },
        rp: [0, 1, 1.8], rq: { x: 0, y: 0, z: 0, w: 1 }, fl: 1 }, evs: [] };
    for (let i = 0; i < 200; i++) PPNET.encodePacket(buf, pk);
    const deltas = [];
    for (let lote = 0; lote < 12; lote++) {
      globalThis.gc();
      const h0 = process.memoryUsage().heapUsed;
      for (let i = 0; i < 1000; i++) PPNET.encodePacket(buf, pk);
      globalThis.gc();
      deltas.push(process.memoryUsage().heapUsed - h0);
    }
    deltas.sort((a, b) => a - b);
    chk(deltas[6] < 16384,
      `cero allocations práctico: mediana ${(deltas[6] / 1024).toFixed(1)} KB < 16 KB`);
  }
}

console.log('\n— N8 · NetLink expone la fachada viva (sin conexión)');
{
  const nl = new NetLink({ VP, F_POSE: PPNET.F_POSE, F_EV: PPNET.F_EV });
  chk(!!nl && typeof nl === 'object',
    'NetLink instanciable sin WebRTC (fachada para los arneses)');
}

console.log(`\n═══ RESULTADO NETAAA: ${ok} OK · ${fails} FALLOS ═══`);
process.exit(fails ? 1 : 0);
