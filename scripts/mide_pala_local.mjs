#!/usr/bin/env node
/* pala_real.glb en ESPACIO LOCAL de malla (sin el transform del nodo raíz):
 * bboxes por malla, centro de la goma, eje del mango y ancho real de hoja. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis.self || globalThis;
const buf = readFileSync('/home/z/my-project/upload/pala_real.glb');
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const raiz = scene.children[0];   // 'Pala_real' (R −5°X/+10°Z, S 0.818)
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const v = new THREE.Vector3();
  console.log('transform del nodo raíz:', raiz.rotation.toArray().slice(0, 3),
    'scale', raiz.scale.toArray());
  const meshes = [];
  raiz.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const todo = [];
  for (const m of meshes) {
    const bb = { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9, minZ: 1e9, maxZ: -1e9, n: 0 };
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(inv);
      bb.minX = Math.min(bb.minX, v.x); bb.maxX = Math.max(bb.maxX, v.x);
      bb.minY = Math.min(bb.minY, v.y); bb.maxY = Math.max(bb.maxY, v.y);
      bb.minZ = Math.min(bb.minZ, v.z); bb.maxZ = Math.max(bb.maxZ, v.z);
      bb.n++;
    }
    console.log(`${m.name || '(malla)'} n=${bb.n} X[${bb.minX.toFixed(4)}, ${bb.maxX.toFixed(4)}] Y[${bb.minY.toFixed(4)}, ${bb.maxY.toFixed(4)}] Z[${bb.minZ.toFixed(4)}, ${bb.maxZ.toFixed(4)}]`);
    todo.push(bb);
  }
  // en espacio local: ¿la hoja es simétrica en X?
  const hoja = todo.slice(2);   // Pala_real_3/4/5
  const gX = (hoja.reduce((s, b) => s + (b.minX + b.maxX) / 2, 0) / hoja.length).toFixed(4);
  const wX = Math.max(...hoja.map((b) => b.maxX - b.minX)).toFixed(4);
  console.log('hoja: centro X medio =', gX, '· ancho X =', wX,
    '· Y de', Math.min(...hoja.map((b) => b.minY)).toFixed(4), 'a', Math.max(...hoja.map((b) => b.maxY)).toFixed(4),
    '· centro Y =', ((Math.min(...hoja.map((b) => b.minY)) + Math.max(...hoja.map((b) => b.maxY))) / 2).toFixed(4));
  const mango = todo.slice(0, 2);
  console.log('mango: Y de', Math.min(...mango.map((b) => b.minY)).toFixed(4), 'a', Math.max(...mango.map((b) => b.maxY)).toFixed(4),
    '· centro X =', ((Math.min(...mango.map((b) => b.minX)) + Math.max(...mango.map((b) => b.maxX))) / 2).toFixed(4));
  console.log('alto total local =', (Math.max(...todo.map((b) => b.maxY)) - Math.min(...todo.map((b) => b.minY))).toFixed(4));
  process.exit(0);
}, (e) => { console.error('parse fail', e); process.exit(1); });
