// Mide las 6 texturas embebidas del CLUB.glb (dimensiones + alfa real)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('/home/z/my-project/upload/CLUB.glb');
const root = doc.getRoot();

console.log('== TEXTURAS ==');
for (const [i, tex] of root.listTextures().entries()) {
  const img = tex.getImage();
  const meta = await sharp(img).metadata();
  const stats = await sharp(img).stats();
  const alpha = meta.hasAlpha ? stats.channels[3] : null;
  const alphaReal = alpha ? (alpha.min < 250 ? `min=${alpha.min} (REAL)` : 'todo 255 (inutil)') : 'sin alfa';
  const nameGuess = tex.getURI() || tex.getName() || '(embebida)';
  console.log(`tex[${i}] ${meta.width}x${meta.height} ${meta.format} bytes=${img.length} alfa: ${alphaReal} uri/name=${nameGuess}`);
}
console.log('== SAMPLERS ==');
for (const s of root.listTextures()) {
  const si = s.getSampler();
  console.log('  sampler:', si ? JSON.stringify({ wrapS: si.getWrapS(), wrapT: si.getWrapT(), min: si.getMinFilter(), mag: si.getMagFilter() }) : 'null');
}
console.log('== MESHES de players (para join) ==');
for (const node of root.listNodes()) {
  const nm = node.getName();
  if (nm && nm.startsWith('Player')) {
    const mesh = node.getMesh();
    console.log(`  ${nm}: tr=${JSON.stringify(node.getTranslation())} mesh=${mesh ? mesh.getName() : null}`);
  }
}
