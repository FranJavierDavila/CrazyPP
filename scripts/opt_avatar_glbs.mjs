/**
 * Ola 2 — Optimizador seguro de texturas embebidas en avatares GLB.
 * Preserva BYTE A BYTE toda geometría, rig mixamorig:*, pesos, morphs,
 * animaciones y PaddleSocket; únicamente redimensiona a <= 1024px y
 * recomprime los bufferViews de imágenes con sharp.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

function pad4(n) {
  return (n + 3) & ~3;
}

function parseGlb(buf) {
  assert.equal(buf.readUInt32LE(0), GLB_MAGIC, 'Invalid GLB magic');
  assert.equal(buf.readUInt32LE(4), 2, 'Expected glTF v2');
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), CHUNK_JSON, 'Expected JSON chunk');
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHeaderOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHeaderOff);
  assert.equal(buf.readUInt32LE(binHeaderOff + 4), CHUNK_BIN, 'Expected BIN chunk');
  const bin = buf.subarray(binHeaderOff + 8, binHeaderOff + 8 + binLen);
  return { json, bin };
}

function summarizeGlb(buf) {
  const { json } = parseGlb(buf);
  const nodes = json.nodes || [];
  const names = new Set(nodes.map((n) => n.name || ''));
  let bones = 0;
  for (const n of nodes) {
    if (n.name && /mixamorig/i.test(n.name)) bones++;
  }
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
  return {
    meshes,
    tris: Math.round(tris),
    bones,
    hasHips: names.has('mixamorig:Hips') || [...names].some((x) => /hips/i.test(x)),
    hasPaddleSocket: names.has('PaddleSocket'),
    images: (json.images || []).length,
  };
}

function buildGlb(json, binBuf) {
  const jsonRaw = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPaddedLen = pad4(jsonRaw.length);
  const jsonPad = Buffer.alloc(jsonPaddedLen - jsonRaw.length, 0x20);

  const binPaddedLen = pad4(binBuf.length);
  const binPad = Buffer.alloc(binPaddedLen - binBuf.length, 0x00);

  const totalLen = 12 + 8 + jsonPaddedLen + 8 + binPaddedLen;
  const out = Buffer.alloc(totalLen);
  out.writeUInt32LE(GLB_MAGIC, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);

  let off = 12;
  out.writeUInt32LE(jsonPaddedLen, off);
  out.writeUInt32LE(CHUNK_JSON, off + 4);
  off += 8;
  jsonRaw.copy(out, off);
  jsonPad.copy(out, off + jsonRaw.length);
  off += jsonPaddedLen;

  out.writeUInt32LE(binPaddedLen, off);
  out.writeUInt32LE(CHUNK_BIN, off + 4);
  off += 8;
  binBuf.copy(out, off);
  binPad.copy(out, off + binBuf.length);
  return out;
}

async function optimizeGlbFile(filePath, maxSize = 1024) {
  const origBuf = fs.readFileSync(filePath);
  const beforeSum = summarizeGlb(origBuf);
  const { json, bin } = parseGlb(origBuf);

  if (!json.images || json.images.length === 0 || !json.bufferViews) {
    return { skipped: true, beforeBytes: origBuf.length, afterBytes: origBuf.length };
  }

  // Identify normalMap image indices so we preserve 4:4:4 chroma for normals
  const normalImgIndices = new Set();
  for (const mat of json.materials || []) {
    if (mat.normalTexture && typeof mat.normalTexture.index === 'number') {
      const tex = json.textures && json.textures[mat.normalTexture.index];
      if (tex && typeof tex.source === 'number') normalImgIndices.add(tex.source);
    }
  }

  // Map image bufferViews and ensure none are shared with accessors
  const accessorBvs = new Set(
    (json.accessors || [])
      .map((a) => a.bufferView)
      .filter((x) => typeof x === 'number')
  );
  const imgBvToImgIdx = new Map();
  for (let i = 0; i < json.images.length; i++) {
    const im = json.images[i];
    if (typeof im.bufferView === 'number') {
      assert.equal(
        accessorBvs.has(im.bufferView),
        false,
        `Image bufferView ${im.bufferView} in ${path.basename(filePath)} is shared with an accessor`
      );
      imgBvToImgIdx.set(im.bufferView, i);
    }
  }

  // Re-encode each image bufferView
  const replacedBvSlices = new Map();
  for (const [bvIdx, imgIdx] of imgBvToImgIdx.entries()) {
    const bv = json.bufferViews[bvIdx];
    const start = bv.byteOffset || 0;
    const raw = bin.subarray(start, start + bv.byteLength);
    const imgSharp = sharp(raw);
    const meta = await imgSharp.metadata();
    const stats = await sharp(raw).stats();
    const needsAlpha = Boolean(
      meta.hasAlpha && stats.channels && stats.channels[3] && stats.channels[3].min < 255
    );

    const pipeline = sharp(raw).resize({
      width: maxSize,
      height: maxSize,
      fit: 'inside',
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    });

    let encoded;
    let mimeType;
    if (needsAlpha) {
      encoded = await pipeline.png({ compressionLevel: 9 }).toBuffer();
      mimeType = 'image/png';
    } else if (normalImgIndices.has(imgIdx)) {
      encoded = await pipeline
        .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true })
        .toBuffer();
      mimeType = 'image/jpeg';
    } else {
      encoded = await pipeline.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
      mimeType = 'image/jpeg';
    }

    // Validate output image
    const outMeta = await sharp(encoded).metadata();
    assert.ok(outMeta.width > 0 && outMeta.width <= maxSize, 'Invalid resized width');
    assert.ok(outMeta.height > 0 && outMeta.height <= maxSize, 'Invalid resized height');

    replacedBvSlices.set(bvIdx, { data: encoded, mimeType, imgIdx });
  }

  // Rebuild BIN chunk preserving all non-image bufferViews byte-for-byte
  const parts = [];
  let cursor = 0;
  for (let bvIdx = 0; bvIdx < json.bufferViews.length; bvIdx++) {
    const bv = json.bufferViews[bvIdx];
    const rep = replacedBvSlices.get(bvIdx);
    let slice;
    if (rep) {
      slice = rep.data;
      json.images[rep.imgIdx].mimeType = rep.mimeType;
    } else {
      const start = bv.byteOffset || 0;
      slice = bin.subarray(start, start + bv.byteLength);
    }
    const aligned = pad4(cursor);
    if (aligned > cursor) {
      parts.push(Buffer.alloc(aligned - cursor, 0));
      cursor = aligned;
    }
    bv.byteOffset = cursor;
    bv.byteLength = slice.length;
    parts.push(slice);
    cursor += slice.length;
  }

  const finalPad = pad4(cursor);
  if (finalPad > cursor) {
    parts.push(Buffer.alloc(finalPad - cursor, 0));
    cursor = finalPad;
  }
  const newBin = Buffer.concat(parts, cursor);
  json.buffers[0].byteLength = newBin.length;

  const newBuf = buildGlb(json, newBin);
  const afterSum = summarizeGlb(newBuf);

  // Strict structural invariants
  assert.deepEqual(afterSum, beforeSum, `Structural mismatch in ${path.basename(filePath)}`);

  if (newBuf.length < origBuf.length) {
    fs.writeFileSync(filePath, newBuf);
    return {
      skipped: false,
      beforeBytes: origBuf.length,
      afterBytes: newBuf.length,
      summary: afterSum,
    };
  }
  return { skipped: true, beforeBytes: origBuf.length, afterBytes: origBuf.length, summary: afterSum };
}

const dir = path.resolve('public/assets/avatares');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).sort();
let totBefore = 0;
let totAfter = 0;
for (const f of files) {
  const res = await optimizeGlbFile(path.join(dir, f), 1024);
  totBefore += res.beforeBytes;
  totAfter += res.afterBytes;
  const mb0 = (res.beforeBytes / 1048576).toFixed(2);
  const mb1 = (res.afterBytes / 1048576).toFixed(2);
  const pct = (((res.beforeBytes - res.afterBytes) / res.beforeBytes) * 100).toFixed(1);
  console.log(
    `${f.padEnd(14)} ${mb0.padStart(6)} MB -> ${mb1.padStart(6)} MB (-${pct.padStart(5)}%) | tris=${res.summary?.tris} bones=${res.summary?.bones} socket=${res.summary?.hasPaddleSocket}`
  );
}
console.log(
  `TOTAL: ${(totBefore / 1048576).toFixed(2)} MB -> ${(totAfter / 1048576).toFixed(2)} MB (-${(((totBefore - totAfter) / totBefore) * 100).toFixed(1)}%)`
);
