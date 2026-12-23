/**
 * Ola 3 — Optimizador seguro de texturas pesadas de UI (Campeonatos) y Salones/Partido.
 * Mantiene exactamente los mismos nombres de archivo (.png / .jpg) y relaciones de aspecto.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.test(entry.name)) out.push(full);
  }
  return out.sort();
}

async function optimizePng(filePath) {
  const raw = fs.readFileSync(filePath);
  if (raw.length < 80 * 1024) return { before: raw.length, after: raw.length, changed: false };
  const inMeta = await sharp(raw).metadata();
  const encoded = await sharp(raw)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 8 })
    .toBuffer();
  const outMeta = await sharp(encoded).metadata();
  assert.equal(outMeta.width, inMeta.width, `PNG width changed: ${filePath}`);
  assert.equal(outMeta.height, inMeta.height, `PNG height changed: ${filePath}`);
  if (encoded.length < raw.length) {
    fs.writeFileSync(filePath, encoded);
    return { before: raw.length, after: encoded.length, changed: true };
  }
  return { before: raw.length, after: raw.length, changed: false };
}

async function optimizeJpg(filePath, maxDim = 1536) {
  const raw = fs.readFileSync(filePath);
  if (raw.length < 150 * 1024) return { before: raw.length, after: raw.length, changed: false };
  const inMeta = await sharp(raw).metadata();
  const needResize = (inMeta.width || 0) > maxDim || (inMeta.height || 0) > maxDim;
  let pipe = sharp(raw);
  if (needResize) {
    pipe = pipe.resize({
      width: maxDim,
      height: maxDim,
      fit: 'inside',
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    });
  }
  const encoded = await pipe
    .jpeg({ quality: 85, mozjpeg: true, progressive: true })
    .toBuffer();
  const outMeta = await sharp(encoded).metadata();
  assert.ok(outMeta.width > 0 && outMeta.width <= maxDim, `JPG width invalid: ${filePath}`);
  assert.ok(outMeta.height > 0 && outMeta.height <= maxDim, `JPG height invalid: ${filePath}`);
  if (encoded.length < raw.length) {
    fs.writeFileSync(filePath, encoded);
    return { before: raw.length, after: encoded.length, changed: true };
  }
  return { before: raw.length, after: raw.length, changed: false };
}

const pngTargets = [
  ...walkFiles('public/assets/ui/Campeonatos', /\.png$/i),
  ...(fs.existsSync('public/assets/hall/arcano.png') ? ['public/assets/hall/arcano.png'] : []),
];
const jpgTargets = [
  ...walkFiles('public/assets/hall', /\.jpe?g$/i),
  ...walkFiles('public/assets/partido', /\.jpe?g$/i),
];

let pngBefore = 0, pngAfter = 0, pngChanged = 0;
for (const f of pngTargets) {
  const r = await optimizePng(f);
  pngBefore += r.before;
  pngAfter += r.after;
  if (r.changed) pngChanged++;
}
console.log(
  `PNG (Campeonatos + arcano): ${pngChanged}/${pngTargets.length} optimized | ${(pngBefore / 1048576).toFixed(2)} MB -> ${(pngAfter / 1048576).toFixed(2)} MB (-${(((pngBefore - pngAfter) / Math.max(1, pngBefore)) * 100).toFixed(1)}%)`
);

let jpgBefore = 0, jpgAfter = 0, jpgChanged = 0;
for (const f of jpgTargets) {
  const r = await optimizeJpg(f, 1536);
  jpgBefore += r.before;
  jpgAfter += r.after;
  if (r.changed) jpgChanged++;
}
console.log(
  `JPG (Hall + Partido):       ${jpgChanged}/${jpgTargets.length} optimized | ${(jpgBefore / 1048576).toFixed(2)} MB -> ${(jpgAfter / 1048576).toFixed(2)} MB (-${(((jpgBefore - jpgAfter) / Math.max(1, jpgBefore)) * 100).toFixed(1)}%)`
);

const totBefore = pngBefore + jpgBefore;
const totAfter = pngAfter + jpgAfter;
console.log(
  `TOTAL:                      ${(totBefore / 1048576).toFixed(2)} MB -> ${(totAfter / 1048576).toFixed(2)} MB (-${(((totBefore - totAfter) / Math.max(1, totBefore)) * 100).toFixed(1)}%)`
);
