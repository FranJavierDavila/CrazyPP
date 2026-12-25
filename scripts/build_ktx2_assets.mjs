/**
 * AAA-7 · Conversor batch de texturas de salas/halls/campeonatos a KTX2 (Basis Universal / ASTC).
 *
 * Uso:
 *   node scripts/build_ktx2_assets.mjs --check   (dry-run: lista candidatos y comprueba CLI)
 *   node scripts/build_ktx2_assets.mjs --apply   (genera .ktx2 junto a cada JPG/PNG fuente)
 *
 * Requiere KTX-Software v4.3+ (`ktx`) o `toktx` en PATH:
 *   Windows: winget install KhronosGroup.KTX-Software
 *   https://github.com/KhronosGroup/KTX-Software/releases
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const DIRS = [
  'public/assets/hall',
  'public/assets/partido',
  'public/championships',
];

function findCli() {
  for (const bin of ['ktx', 'toktx']) {
    try {
      execSync(`${bin} --version`, { stdio: 'pipe', timeout: 3000 });
      return bin;
    } catch { /* no disponible */ }
  }
  return null;
}

function walkImages(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkImages(full, out);
    else if (/\.(jpe?g|png)$/i.test(e.name)) out.push(full);
  }
  return out;
}

function isDataTexture(filePath) {
  return /(lightmap|normal|roughness|metallic|orm|ao|_n\.|_r\.|_m\.)/i.test(path.basename(filePath));
}

function runConvert(cli, src, dst, isData) {
  if (cli === 'ktx') {
    const cmdArgs = isData
      ? ['create', '--format', 'R8G8B8A8_UNORM', '--encode', 'uastc', '--uastc-quality', '2', '--zstd', '18', '--generate-mipmap', src, dst]
      : ['create', '--format', 'R8G8B8A8_SRGB', '--encode', 'basis-lz', '--qlevel', '180', '--generate-mipmap', src, dst];
    execFileSync('ktx', cmdArgs, { stdio: 'inherit' });
    return;
  }
  // toktx legacy
  const cmdArgs = isData
    ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', dst, src]
    : ['--t2', '--encode', 'etc1s', '--qlevel', '180', '--genmipmap', '--assign_oetf', 'srgb', dst, src];
  execFileSync('toktx', cmdArgs, { stdio: 'inherit' });
}

const cli = findCli();
const candidates = DIRS.flatMap((d) => walkImages(path.resolve(d)));
let totalBytes = 0;
let dataCount = 0;
let colorCount = 0;
for (const f of candidates) {
  totalBytes += fs.statSync(f).size;
  if (isDataTexture(f)) dataCount++;
  else colorCount++;
}

console.log(`=== CRAZYPP · AAA-7 KTX2 Asset Pipeline ===`);
console.log(`CLI detectado: ${cli || 'NINGUNO (instala KTX-Software)'}`);
console.log(`Candidatos: ${candidates.length} texturas (${colorCount} color ETC1S/basis-lz, ${dataCount} lightmap/PBR UASTC+Zstd), ${(totalBytes / 1048576).toFixed(2)} MB fuente.`);

if (!cli) {
  console.log('\nPara habilitar la compresion GPU nativa KTX2/ASTC en Meta Quest:');
  console.log('  1. Instala KTX-Software:  winget install KhronosGroup.KTX-Software');
  console.log('     (o desde https://github.com/KhronosGroup/KTX-Software/releases)');
  console.log('  2. Ejecuta:  node scripts/build_ktx2_assets.mjs --apply');
  if (apply) {
    console.error('\nERROR: se solicito --apply pero no se encontro `ktx` ni `toktx` en PATH.');
    process.exit(2);
  }
  process.exit(0);
}

if (!apply) {
  console.log('\nModo --check (dry-run). Usa --apply para generar los ficheros .ktx2.');
  process.exit(0);
}

let converted = 0;
let skipped = 0;
for (const src of candidates) {
  const dst = src.replace(/\.(jpe?g|png)$/i, '.ktx2');
  const srcStat = fs.statSync(src);
  if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= srcStat.mtimeMs) {
    skipped++;
    continue;
  }
  const isData = isDataTexture(src);
  runConvert(cli, src, dst, isData);
  converted++;
}
console.log(`\nListo: ${converted} convertidas, ${skipped} ya actualizadas.`);
