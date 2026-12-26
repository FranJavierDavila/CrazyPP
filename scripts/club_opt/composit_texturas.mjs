// Composit visual de las 6 texturas del CLUB.glb (1 imagen etiquetada)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('/home/z/my-project/upload/CLUB.glb');
const texs = doc.getRoot().listTextures();

const nombres = ['CLUB1 (carcasa 4K)', 'LOGO (600)', 'Terreno (1024x2048)', 'Player (512)', 'HallOfFame (1024)', 'Clib2 (muebles 4K)'];
const cell = 400;
const W = cell * 3 + 40, H = cell * 2 + 90;
const comps = [];
for (let i = 0; i < texs.length; i++) {
  const buf = await sharp(texs[i].getImage())
    .resize(cell, cell, { fit: 'inside', withoutEnlargement: true })
    .png().toBuffer();
  const meta = await sharp(buf).metadata();
  const col = i % 3, row = Math.floor(i / 3);
  const x = 10 + col * (cell + 10), y = 60 + row * (cell + 25);
  // respaldo gris + checker para ver alfa
  const bg = await sharp({ create: { width: cell, height: cell, channels: 3, background: { r: 120, g: 120, b: 140 } } })
    .png().toBuffer();
  const over = await sharp(bg).composite([{ input: buf, left: Math.floor((cell - meta.width) / 2), top: Math.floor((cell - meta.height) / 2) }]).png().toBuffer();
  comps.push({ input: over, left: x, top: y });
  const label = Buffer.from(`<svg width="${cell}" height="30"><rect width="${cell}" height="30" fill="#111"/><text x="6" y="21" font-size="18" fill="#fff" font-family="sans-serif">${i}: ${nombres[i]}</text></svg>`);
  comps.push({ input: label, left: x, top: y - 30 });
}
await sharp({ create: { width: W, height: H, channels: 3, background: { r: 25, g: 25, b: 30 } } })
  .composite(comps).jpeg({ quality: 82 }).toFile('/tmp/club_tex.jpg');
console.log('OK /tmp/club_tex.jpg');
