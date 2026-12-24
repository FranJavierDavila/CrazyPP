/**
 * AAA-2 — Optimizador masivo seguro de assets de UI y Campeonatos (.png, .jpg, .glb).
 * - UI PNG (public/assets/ui/): recomprime con sharp preservando EXACTAMENTE width×height.
 * - Campeonatos PNG (public/championships/): recomprime; si sigue > 1.5 MB y > 1536 px, escala a <= 1536 px (lanczos3 + alfa).
 * - Campeonatos JPG (public/championships/): escala a <= 1536 px y recomprime mozjpeg q=85 progresivo.
 * - Campeonatos GLB (public/championships/): preserva geometría/nodos/animaciones byte a byte y recomprime imágenes embebidas <= 1024 px.
 * Uso: node scripts/opt_champ_assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const MAX_PNG_BYTES = Math.round(1.5 * 1024 * 1024);

function pad4(n) {
  return (n + 3) & ~3;
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.test(e.name)) out.push(full);
  }
  return out.sort();
}

function parseGlb(buf) {
  assert.equal(buf.readUInt32LE(0), GLB_MAGIC, 'Invalid GLB magic');
  assert.equal(buf.readUInt32LE(4), 2, 'Expected glTF v2');
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), CHUNK_JSON, 'Expected JSON chunk');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binOff);
  assert.equal(buf.readUInt32LE(binOff + 4), CHUNK_BIN, 'Expected BIN chunk');
  const bin = buf.subarray(binOff + 8, binOff + 8 + binLen);
  return { json, bin };
}

function buildGlb(json, binBuf) {
  const jsonRaw = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPaddedLen = pad4(jsonRaw.length);
  const binPaddedLen = pad4(binBuf.length);
  const out = Buffer.alloc(12 + 8 + jsonPaddedLen + 8 + binPaddedLen);
  out.writeUInt32LE(GLB_MAGIC, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  let off = 12;
  out.writeUInt32LE(jsonPaddedLen, off);
  out.writeUInt32LE(CHUNK_JSON, off + 4);
  off += 8;
  jsonRaw.copy(out, off);
  out.fill(0x20, off + jsonRaw.length, off + jsonPaddedLen);
  off += jsonPaddedLen;
  out.writeUInt32LE(binPaddedLen, off);
  out.writeUInt32LE(CHUNK_BIN, off + 4);
  off += 8;
  binBuf.copy(out, off);
  return out;
}

function summarizeGlb(buf) {
  const { json } = parseGlb(buf);
  const meshes = (json.meshes || []).length;
  const tris = (json.meshes || []).reduce(
    (acc, m) =>
      acc +
      (m.primitives || []).reduce(
        (pAcc, p) => pAcc + (p.indices != null ? json.accessors[p.indices].count / 3 : 0),
        0
      ),
    0
  );
  return { meshes, tris: Math.round(tris), images: (json.images || []).length, nodes: (json.nodes || []).length };
}

async function optimizeUiPng(filePath) {
  const raw = fs.readFileSync(filePath);
  if (raw.length < 80 * 1024) return { before: raw.length, after: raw.length, changed: false };
  const inMeta = await sharp(raw).metadata();
  const encoded = await sharp(raw)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 8 })
    .toBuffer();
  const outMeta = await sharp(encoded).metadata();
  assert.equal(outMeta.width, inMeta.width, `UI PNG width changed: ${filePath}`);
  assert.equal(outMeta.height, inMeta.height, `UI PNG height changed: ${filePath}`);
  if (encoded.length < raw.length) {
    fs.writeFileSync(filePath, encoded);
    return { before: raw.length, after: encoded.length, changed: true };
  }
  return { before: raw.length, after: raw.length, changed: false };
}

async function optimizeChampPng(filePath, maxDim = 1536) {
  const raw = fs.readFileSync(filePath);
  if (raw.length < 80 * 1024) return { before: raw.length, after: raw.length, changed: false };
  const inMeta = await sharp(raw).metadata();
  let best = await sharp(raw)
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 8 })
    .toBuffer();
  if (best.length > MAX_PNG_BYTES && ((inMeta.width || 0) > maxDim || (inMeta.height || 0) > maxDim)) {
    const resized = await sharp(raw)
      .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true, kernel: sharp.kernel.lanczos3 })
      .png({ compressionLevel: 9, palette: true, quality: 92, effort: 8 })
      .toBuffer();
    if (resized.length < best.length) best = resized;
  }
  if (best.length < raw.length) {
    fs.writeFileSync(filePath, best);
    return { before: raw.length, after: best.length, changed: true };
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
    pipe = pipe.resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true, kernel: sharp.kernel.lanczos3 });
  }
  const encoded = await pipe.jpeg({ quality: 85, mozjpeg: true, progressive: true }).toBuffer();
  const outMeta = await sharp(encoded).metadata();
  assert.ok(outMeta.width > 0 && outMeta.width <= maxDim, `JPG width invalid: ${filePath}`);
  assert.ok(outMeta.height > 0 && outMeta.height <= maxDim, `JPG height invalid: ${filePath}`);
  if (encoded.length < raw.length) {
    fs.writeFileSync(filePath, encoded);
    return { before: raw.length, after: encoded.length, changed: true };
  }
  return { before: raw.length, after: raw.length, changed: false };
}

async function optimizeGlbFile(filePath, maxSize = 1024) {
  const origBuf = fs.readFileSync(filePath);
  if (origBuf.length < Math.round(1.5 * 1024 * 1024)) {
    return { before: origBuf.length, after: origBuf.length, changed: false, skipped: 'small' };
  }
  const beforeSum = summarizeGlb(origBuf);
  const { json, bin } = parseGlb(origBuf);
  if ((json.extensionsUsed || []).some((x) => /draco|basis|meshopt/i.test(x))) {
    return { before: origBuf.length, after: origBuf.length, changed: false, skipped: 'ext' };
  }
  if (!json.images || json.images.length === 0 || !json.bufferViews) {
    return { before: origBuf.length, after: origBuf.length, changed: false, skipped: 'no-images' };
  }
  const normalImgIndices = new Set();
  for (const mat of json.materials || []) {
    if (mat.normalTexture && typeof mat.normalTexture.index === 'number') {
      const tex = json.textures && json.textures[mat.normalTexture.index];
      if (tex && typeof tex.source === 'number') normalImgIndices.add(tex.source);
    }
  }
  const accessorBvs = new Set(
    (json.accessors || []).map((a) => a.bufferView).filter((x) => typeof x === 'number')
  );
  const imgBvToImgIdx = new Map();
  for (let i = 0; i < json.images.length; i++) {
    const im = json.images[i];
    if (typeof im.bufferView === 'number') {
      assert.equal(accessorBvs.has(im.bufferView), false, `Shared image bufferView in ${filePath}`);
      imgBvToImgIdx.set(im.bufferView, i);
    }
  }
  const replaced = new Map();
  for (const [bvIdx, imgIdx] of imgBvToImgIdx.entries()) {
    const bv = json.bufferViews[bvIdx];
    const start = bv.byteOffset || 0;
    const raw = bin.subarray(start, start + bv.byteLength);
    const meta = await sharp(raw).metadata();
    const stats = await sharp(raw).stats();
    const needsAlpha = Boolean(meta.hasAlpha && stats.channels && stats.channels[3] && stats.channels[3].min < 255);
    const pipe = sharp(raw).resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true, kernel: sharp.kernel.lanczos3 });
    let encoded, mimeType;
    if (needsAlpha) {
      encoded = await pipe.png({ compressionLevel: 9 }).toBuffer();
      mimeType = 'image/png';
    } else if (normalImgIndices.has(imgIdx)) {
      encoded = await pipe.jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
      mimeType = 'image/jpeg';
    } else {
      encoded = await pipe.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
      mimeType = 'image/jpeg';
    }
    replaced.set(bvIdx, { data: encoded, mimeType, imgIdx });
  }
  const parts = [];
  let cursor = 0;
  for (let bvIdx = 0; bvIdx < json.bufferViews.length; bvIdx++) {
    const bv = json.bufferViews[bvIdx];
    const rep = replaced.get(bvIdx);
    const slice = rep ? rep.data : bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    if (rep) json.images[rep.imgIdx].mimeType = rep.mimeType;
    const aligned = pad4(cursor);
    if (aligned > cursor) { parts.push(Buffer.alloc(aligned - cursor, 0)); cursor = aligned; }
    bv.byteOffset = cursor;
    bv.byteLength = slice.length;
    parts.push(slice);
    cursor += slice.length;
  }
  const finalPad = pad4(cursor);
  if (finalPad > cursor) { parts.push(Buffer.alloc(finalPad - cursor, 0)); cursor = finalPad; }
  const newBin = Buffer.concat(parts, cursor);
  json.buffers[0].byteLength = newBin.length;
  const newBuf = buildGlb(json, newBin);
  const afterSum = summarizeGlb(newBuf);
  assert.deepEqual(afterSum, beforeSum, `GLB structural mismatch: ${filePath}`);
  if (newBuf.length < origBuf.length) {
    fs.writeFileSync(filePath, newBuf);
    return { before: origBuf.length, after: newBuf.length, changed: true, summary: afterSum };
  }
  return { before: origBuf.length, after: origBuf.length, changed: false, summary: afterSum };
}

async function runBatch(label, files, fn) {
  let b = 0, a = 0, c = 0;
  for (const f of files) {
    const r = await fn(f);
    b += r.before;
    a += r.after;
    if (r.changed) c++;
  }
  const pct = b > 0 ? (((b - a) / b) * 100).toFixed(1) : '0.0';
  console.log(`${label}: ${c}/${files.length} optimized | ${(b / 1048576).toFixed(2)} MB -> ${(a / 1048576).toFixed(2)} MB (-${pct}%)`);
  return { b, a, c };
}

const uiPngs = walkFiles(path.resolve('public/assets/ui'), /\.png$/i);
const champPngs = walkFiles(path.resolve('public/championships'), /\.png$/i);
const champJpgs = walkFiles(path.resolve('public/championships'), /\.jpe?g$/i);
const champGlbs = walkFiles(path.resolve('public/championships'), /\.glb$/i);

const r1 = await runBatch('UI PNG (exact dims)', uiPngs, optimizeUiPng);
const r2 = await runBatch('Champ PNG (<=1.5MB)', champPngs, optimizeChampPng);
const r3 = await runBatch('Champ JPG (<=1536px)', champJpgs, optimizeJpg);
const r4 = await runBatch('Champ GLB (<=1024px)', champGlbs, optimizeGlbFile);

const totB = r1.b + r2.b + r3.b + r4.b;
const totA = r1.a + r2.a + r3.a + r4.a;
const totPct = totB > 0 ? (((totB - totA) / totB) * 100).toFixed(1) : '0.0';
console.log(`TOTAL: ${(totB / 1048576).toFixed(2)} MB -> ${(totA / 1048576).toFixed(2)} MB (-${totPct}%) · ahorro ${((totB - totA) / 1048576).toFixed(2)} MB`);
