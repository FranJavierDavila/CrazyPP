// CLUB1 · Optimizador del CLUB.glb del dueño (pipeline AAA-7 de la casa).
//   - Texturas: PNG embebidos → KTX2 (ETC1S q180 albedo opaco · UASTC+Zstd alfa),
//     resize ≤2048 (grandes) / tal cual (pequeñas), isYFlip=false (convención glTF,
//     el GLB de Babylon ya está en glTF-space: NO se hornea flip).
//   - Materiales: LOGO y Player pasan a MASK (cutoff 0.5) — esquinas transparentes
//     limpias sin sorting (HoF ya era MASK).
//   - Geometría: weld + join de los 10 planos Player (muro 5×2, mismo mat/transform)
//     + EXT_meshopt_compression (level medium). Sin prune (los Dummy_* del dueño
//     se conservan como anclas). Física y árbitro intocados — esto es arte.
// Uso: node optimiza_club.mjs [entrada] [salida]
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { KHRTextureBasisu } from '@gltf-transform/extensions';
import { weld, join, meshopt, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { read as parseKtx2 } from '../../public/vendor/three/addons/libs/ktx-parse.module.js';

const ENTRADA = process.argv[2] || '/home/z/my-project/upload/CLUB.glb';
const SALIDA = process.argv[3] || '/home/z/my-project/work/CrazyPP/public/assets/club/CLUB.glb';

// Reglas por índice de textura (medidas en mide_texturas.mjs)
const REGLAS = [
  { i: 0, nombre: 'CLUB1',    max: 2048, alfa: false, uastc: false }, // carcasa 4096² ETC1S
  { i: 1, nombre: 'LOGO',     max: 512,  alfa: true,  uastc: true  }, // escudo, MASK
  { i: 2, nombre: 'Terreno',  max: 2048, alfa: false, uastc: false }, // césped pista 1024×2048
  { i: 3, nombre: 'Player',   max: 512,  alfa: true,  uastc: true  }, // moneda jugador, MASK
  { i: 4, nombre: 'HallOfFame', max: 1024, alfa: true, uastc: true }, // trofeo, MASK
  { i: 5, nombre: 'Clib2',    max: 2048, alfa: false, uastc: false }, // muebles 4096² ETC1S
];

async function loadSharp() { return sharp; }
async function loadEncoder() {
  const m = await import('ktx2-encoder');
  if (!m || typeof m.encodeToKTX2 !== 'function') throw new Error('ktx2-encoder sin encodeToKTX2');
  return m.encodeToKTX2;
}

function validaKtx2(buf, label) {
  const p = parseKtx2(new Uint8Array(buf));
  if (!p || p.pixelWidth <= 0 || p.pixelHeight <= 0 || !p.levels || p.levels.length < 1) {
    throw new Error(`KTX2 inválido en ${label}`);
  }
  return p;
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
io.registerDependencies({ 'meshopt.encoder': MeshoptEncoder });   // writer: install('meshopt.encoder', …)
console.log(`· leyendo ${ENTRADA} (${(fs.statSync(ENTRADA).size / 1e6).toFixed(1)} MB)…`);
const doc = await io.read(ENTRADA);
const root = doc.getRoot();

// ---- FASE 1 · texturas a KTX2 ----
const encodeToKTX2 = await loadEncoder();
const total0 = root.listTextures().reduce((a, t) => a + t.getImage().length, 0);
for (const regla of REGLAS) {
  const tex = root.listTextures()[regla.i];
  if (!tex) throw new Error(`textura ${regla.i} ausente`);
  const img = tex.getImage();
  const meta = await sharp(img).metadata();
  const objetivoW = Math.min(regla.max, meta.width), objetivoH = Math.min(regla.max, meta.height);
  const imageDecoder = async (buffer) => {
    const m2 = await sharp(buffer).metadata();
    let s = sharp(buffer);
    const w4 = Math.max(4, Math.round(Math.min(regla.max, m2.width) / 4) * 4);
    const h4 = Math.max(4, Math.round(Math.min(regla.max, m2.height) / 4) * 4);
    if (w4 !== m2.width || h4 !== m2.height) s = s.resize(w4, h4, { fit: 'fill' });
    if (!regla.alfa) s = s.removeAlpha();
    const { data, info } = await s.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  };
  const out = await encodeToKTX2(new Uint8Array(img), {
    imageDecoder,
    isUASTC: regla.uastc,
    needSupercompression: regla.uastc,
    isSetKTX2SRGBTransferFunc: true,          // albedo sRGB
    generateMipmap: true,
    isYFlip: false,                            // convención glTF: NO flip
    qualityLevel: 180,
    compressionLevel: 2,
    uastcLDRQualityLevel: 2,
  });
  const parsed = validaKtx2(out, regla.nombre);
  tex.setImage(Buffer.from(out)).setMimeType('image/ktx2');
  console.log(`  tex[${regla.i}] ${regla.nombre}: ${meta.width}x${meta.height} → ${parsed.pixelWidth}x${parsed.pixelHeight} ` +
    `${parsed.levels.length} mips · ${(out.length / 1024).toFixed(0)} KB (${regla.uastc ? 'UASTC+zstd' : 'ETC1S'})`);
}

// ---- FASE 2 · materiales (alfa honesto) ----
for (const mat of root.listMaterials()) {
  const nm = mat.getName();
  if (nm === 'LOGO' || nm === 'Player') {
    mat.setAlphaMode('MASK').setAlphaCutoff(0.5);
    console.log(`  mat ${nm}: OPAQUE → MASK (0.5)`);
  } else if (nm === 'HallOfFame') {
    mat.setAlphaCutoff(0.5);
    console.log(`  mat ${nm}: MASK ya, cutoff fijo 0.5`);
  }
}

// ---- FASE 3 · geometría: weld + join muro de jugadores + dedupe + meshopt ----
await MeshoptEncoder.ready;
await doc.transform(weld());
const players = root.listNodes().filter((n) => (n.getName() || '').match(/^Player(\d+)$/));
if (players.length === 10) {
  join(players);   // mismo material y transform: 1 mesh (muro 5×2) · 10 DC → 1
  console.log('  join: 10 planos Player → 1 mesh (muro de jugadores)');
} else {
  console.log(`  ¡AVISO! ${players.length} players — join omitido`);
}
await doc.transform(dedup());
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
console.log('  meshopt: EXT_meshopt_compression (medium)');

doc.createExtension(KHRTextureBasisu).setRequired(true);
const { EXTMeshoptCompression } = await import('@gltf-transform/extensions');
let nMeshoptExt = 0;
for (const e of root.listExtensionsUsed()) {
  if (e.extensionName === 'EXT_meshopt_compression') {
    e.setRequired(true).install('meshopt.encoder', MeshoptEncoder);
    nMeshoptExt++;
  }
}
console.log(`  · encoder instalado en ${nMeshoptExt} instancia(s) EXT_meshopt_compression`);
for (const e of root.listExtensionsUsed()) console.log('  ext:', e.extensionName, '| encoder seteado:', !!e._encoder);

fs.mkdirSync(SALIDA.substring(0, SALIDA.lastIndexOf('/')), { recursive: true });
await io.write(SALIDA, doc);
const total1 = fs.statSync(SALIDA).size;
console.log(`· escrito ${SALIDA}: ${(total1 / 1e6).toFixed(2)} MB (texturas originales ${(total0 / 1e6).toFixed(1)} MB)`);
