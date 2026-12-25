/**
 * AAA-7B · Conversor batch de texturas 3D de salas/halls/campeonatos a KTX2 (Basis Universal / ASTC).
 *
 * Motor dual (sin obligar a instalar KTX-Software):
 *   1. `ktx2-encoder` + `sharp` (Node.js WASM; busca en node_modules raiz o env KTX2_ENCODER_PATH)
 *   2. CLI nativo `ktx` / `toktx` en PATH (si esta instalado)
 *
 * Uso:
 *   node scripts/build_ktx2_assets.mjs --check   (dry-run: lista candidatos y estado)
 *   node scripts/build_ktx2_assets.mjs --apply   (genera .ktx2 + public/assets/ktx2_manifest.json)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync, execSync } from 'node:child_process';
import { read as parseKtx2 } from '../public/vendor/three/addons/libs/ktx-parse.module.js';

const require = createRequire(import.meta.url);
const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const PUBLIC_DIR = path.resolve('public');
const MANIFEST_PATH = path.resolve('public/assets/ktx2_manifest.json');

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, out);
    else if (/\.(jpe?g|png)$/i.test(e.name)) out.push(full);
  }
  return out;
}

/** Selecciona solo texturas 3D reales cargadas por loadTextureAsync() (evita duplicar UI 2D). */
function collectCandidates() {
  const rel = (abs) => path.relative(PUBLIC_DIR, abs).replace(/\\/g, '/');
  const partido = walkFiles(path.resolve('public/assets/partido')).filter((f) => /\.(jpe?g)$/i.test(f));
  const hall = walkFiles(path.resolve('public/assets/hall')).filter((f) => /\.(jpe?g|png)$/i.test(f));
  const champs = walkFiles(path.resolve('public/championships')).filter((f) => {
    const r = rel(f);
    return /\.(jpe?g)$/i.test(r) || /\/decor\/[^/]+\.png$/i.test(r) || /\/insignia\.png$/i.test(r);
  });
  return [...partido, ...hall, ...champs].sort((a, b) => rel(a).localeCompare(rel(b)));
}

function isDataTexture(filePath) {
  return /(lightmap|normal|roughness|metallic|orm|ao|_n\.|_r\.|_m\.)/i.test(path.basename(filePath));
}

function useUastc(filePath) {
  return /\.png$/i.test(filePath) || isDataTexture(filePath);
}

async function loadSharp() {
  for (const spec of ['sharp', path.resolve('hub/node_modules/sharp')]) {
    try {
      return require(spec);
    } catch { /* probar siguiente */ }
  }
  return null;
}

async function loadKtx2Encoder() {
  try {
    const m = await import('ktx2-encoder');
    if (m && typeof m.encodeToKTX2 === 'function') return m.encodeToKTX2;
  } catch { /* probar KTX2_ENCODER_PATH */ }
  const customPath = process.env.KTX2_ENCODER_PATH;
  if (customPath && fs.existsSync(customPath)) {
    const m = await import(pathToFileURL(path.resolve(customPath)).href);
    if (m && typeof m.encodeToKTX2 === 'function') return m.encodeToKTX2;
  }
  return null;
}

function findCli() {
  for (const bin of ['ktx', 'toktx']) {
    try {
      execSync(`${bin} --version`, { stdio: 'pipe', timeout: 3000 });
      return bin;
    } catch { /* no disponible */ }
  }
  return null;
}

function validateKtx2(buf, label) {
  const parsed = parseKtx2(new Uint8Array(buf));
  if (!parsed || parsed.pixelWidth <= 0 || parsed.pixelHeight <= 0 || !parsed.levels || parsed.levels.length < 1) {
    throw new Error(`KTX2 invalido en ${label}`);
  }
  return parsed;
}

async function convertWithNodeEncoder(encodeToKTX2, sharp, src, dst) {
  const srcBuf = fs.readFileSync(src);
  const uastc = useUastc(src);
  const isData = isDataTexture(src);
  const imageDecoder = async (buffer) => {
    const meta = await sharp(buffer).metadata();
    const w = Math.max(4, Math.round(meta.width / 4) * 4);
    const h = Math.max(4, Math.round(meta.height / 4) * 4);
    let img = sharp(buffer);
    if (w !== meta.width || h !== meta.height) img = img.resize(w, h, { fit: 'fill' });
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  };
  const out = await encodeToKTX2(new Uint8Array(srcBuf), {
    imageDecoder,
    isUASTC: uastc,
    needSupercompression: uastc,
    isSetKTX2SRGBTransferFunc: !isData,
    generateMipmap: true,
    isYFlip: true,
    qualityLevel: 180,
    compressionLevel: 2,
    uastcLDRQualityLevel: 2,
  });
  const outBuf = Buffer.from(out);
  const parsed = validateKtx2(outBuf, dst);
  fs.writeFileSync(dst, outBuf);
  return { inBytes: srcBuf.length, outBytes: outBuf.length, uastc, w: parsed.pixelWidth, h: parsed.pixelHeight, levels: parsed.levels.length };
}

async function convertWithCli(cli, sharp, src, dst) {
  const tmpPng = path.join(os.tmpdir(), `cpp_ktx2_${Date.now()}_${Math.random().toString(16).slice(2)}.png`);
  try {
    let inputPath = src;
    if (sharp) {
      const meta = await sharp(src).metadata();
      const w = Math.max(4, Math.round(meta.width / 4) * 4);
      const h = Math.max(4, Math.round(meta.height / 4) * 4);
      let img = sharp(src).flip();
      if (w !== meta.width || h !== meta.height) img = img.resize(w, h, { fit: 'fill' });
      await img.png().toFile(tmpPng);
      inputPath = tmpPng;
    }
    const uastc = useUastc(src);
    const isData = isDataTexture(src);
    if (cli === 'ktx') {
      const cmdArgs = uastc
        ? ['create', '--format', isData ? 'R8G8B8A8_UNORM' : 'R8G8B8A8_SRGB', '--encode', 'uastc', '--uastc-quality', '2', '--zstd', '18', '--generate-mipmap', inputPath, dst]
        : ['create', '--format', 'R8G8B8A8_SRGB', '--encode', 'basis-lz', '--qlevel', '180', '--generate-mipmap', inputPath, dst];
      execFileSync('ktx', cmdArgs, { stdio: 'inherit' });
    } else {
      const cmdArgs = uastc
        ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', isData ? 'linear' : 'srgb', dst, inputPath]
        : ['--t2', '--encode', 'etc1s', '--qlevel', '180', '--genmipmap', '--assign_oetf', 'srgb', dst, inputPath];
      execFileSync('toktx', cmdArgs, { stdio: 'inherit' });
    }
    const outBuf = fs.readFileSync(dst);
    const parsed = validateKtx2(outBuf, dst);
    return { inBytes: fs.statSync(src).size, outBytes: outBuf.length, uastc, w: parsed.pixelWidth, h: parsed.pixelHeight, levels: parsed.levels.length };
  } finally {
    try { if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng); } catch { /* */ }
  }
}

const candidates = collectCandidates();
const sharp = await loadSharp();
const encodeToKTX2 = await loadKtx2Encoder();
const cli = encodeToKTX2 ? null : findCli();

let totalSrcBytes = 0;
let uastcCount = 0;
let etc1sCount = 0;
for (const f of candidates) {
  totalSrcBytes += fs.statSync(f).size;
  if (useUastc(f)) uastcCount++;
  else etc1sCount++;
}

console.log('=== CRAZYPP · AAA-7B KTX2/ASTC Asset Pipeline ===');
console.log(`Backend: ${encodeToKTX2 ? 'ktx2-encoder + sharp (WASM)' : (cli ? `CLI ${cli}` : 'NINGUNO')}`);
console.log(`Candidatos 3D: ${candidates.length} texturas (${etc1sCount} JPG ETC1S, ${uastcCount} PNG/data UASTC+Zstd), ${(totalSrcBytes / 1048576).toFixed(2)} MB fuente.`);

if (!encodeToKTX2 && !cli) {
  console.log('\nPara generar los .ktx2:');
  console.log('  Opcion A: npm install --save-dev ktx2-encoder (o define KTX2_ENCODER_PATH)');
  console.log('  Opcion B: instalar KTX-Software (ktx / toktx) en PATH');
  if (apply) process.exit(2);
  process.exit(0);
}

if (encodeToKTX2 && !sharp) {
  console.error('ERROR: ktx2-encoder requiere `sharp` para decodificar JPG/PNG en Node.js.');
  process.exit(2);
}

if (!apply) {
  console.log('\nModo --check (dry-run). Usa --apply para generar los .ktx2 y public/assets/ktx2_manifest.json.');
  process.exit(0);
}

let converted = 0;
let skipped = 0;
let totalOutBytes = 0;
let estRgbaVramBytes = 0;
const manifestFiles = [];

const tStart = Date.now();
for (let i = 0; i < candidates.length; i++) {
  const src = candidates[i];
  const relSrc = path.relative(PUBLIC_DIR, src).replace(/\\/g, '/');
  const dst = src.replace(/\.(jpe?g|png)$/i, '.ktx2');
  const srcStat = fs.statSync(src);

  if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= srcStat.mtimeMs) {
    try {
      const existing = validateKtx2(fs.readFileSync(dst), dst);
      totalOutBytes += fs.statSync(dst).size;
      estRgbaVramBytes += Math.round(existing.pixelWidth * existing.pixelHeight * 4 * 1.333);
      manifestFiles.push(relSrc);
      skipped++;
      continue;
    } catch { /* regenerar si estaba corrupto */ }
  }

  const res = encodeToKTX2
    ? await convertWithNodeEncoder(encodeToKTX2, sharp, src, dst)
    : await convertWithCli(cli, sharp, src, dst);
  totalOutBytes += res.outBytes;
  estRgbaVramBytes += Math.round(res.w * res.h * 4 * 1.333);
  manifestFiles.push(relSrc);
  converted++;
  if ((i + 1) % 10 === 0 || i + 1 === candidates.length) {
    console.log(`[${i + 1}/${candidates.length}] ${relSrc} -> ${(res.outBytes / 1024).toFixed(1)} KB (${res.uastc ? 'UASTC' : 'ETC1S'}, ${res.w}x${res.h}, ${res.levels} mips)`);
  }
}

manifestFiles.sort();
const manifest = {
  version: 1,
  flipYBaked: true,
  count: manifestFiles.length,
  files: manifestFiles,
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const estAstcVramBytes = Math.round(estRgbaVramBytes / 4); // ASTC 4x4 = 8 bpp vs RGBA8 32 bpp (4x; ~6x con 6x6)
console.log(`\nListo en ${((Date.now() - tStart) / 1000).toFixed(1)}s: ${converted} convertidas, ${skipped} reutilizadas.`);
console.log(`Disco: fuente ${(totalSrcBytes / 1048576).toFixed(2)} MB | KTX2 ${(totalOutBytes / 1048576).toFixed(2)} MB.`);
console.log(`VRAM GPU estimada (100% cargadas): RGBA8 ${(estRgbaVramBytes / 1048576).toFixed(1)} MB -> ASTC 4x4 ~${(estAstcVramBytes / 1048576).toFixed(1)} MB.`);
console.log(`Manifiesto escrito en public/assets/ktx2_manifest.json (${manifest.count} entradas).`);
