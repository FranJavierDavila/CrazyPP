#!/usr/bin/env node
/* Medición EXACTA de pala_real.glb: bbox en metros, centro de la goma,
 * ejes del contrato (+Y mango→hoja · +Z normal forehand · +X = cross). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis.self || globalThis;
const ruta = process.argv[2] || '/home/z/my-project/upload/pala_real.glb';
const buf = readFileSync(ruta);
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(scene);
  const h = caja.max.y - caja.min.y;
  console.log('bbox: min', caja.min.toArray().map((v) => v.toFixed(5)).join(', '),
    'max', caja.max.toArray().map((v) => v.toFixed(5)).join(', '));
  console.log('alto Y =', h.toFixed(5), 'm  · ancho X =', (caja.max.x - caja.min.x).toFixed(5),
    '· grosor Z =', (caja.max.z - caja.min.z).toFixed(5));
  // perfiles por franja Y: anchura X y clasificación hoja/mango
  const verts = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const pos = o.geometry.attributes.position;
    const m = o.matrixWorld;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      verts.push(v.clone());
    }
  });
  console.log('vértices:', verts.length);
  const NS = 40;
  const franjas = [];
  for (let s = 0; s < NS; s++) franjas.push({ n: 0, minX: 1e9, maxX: -1e9, zMin: 1e9, zMax: -1e9, y: 0 });
  for (const v of verts) {
    const s = Math.min(NS - 1, Math.max(0, Math.floor((v.y - caja.min.y) / h * NS)));
    const f = franjas[s];
    f.n++; f.y += v.y;
    if (v.x < f.minX) f.minX = v.x;
    if (v.x > f.maxX) f.maxX = v.x;
    if (v.z < f.zMin) f.zMin = v.z;
    if (v.z > f.zMax) f.zMax = v.z;
  }
  const anch = franjas.map((f) => f.n ? f.maxX - f.minX : 0);
  const orden = [...anch].sort((a, b) => a - b);
  const p90 = orden[Math.floor(orden.length * 0.9)];
  console.log('P90 anchura =', p90.toFixed(4));
  // hoja = franjas anchas; mango = estrechas
  let maxFranjaHoja = -1, minFranjaMango = 1e9;
  let sumaHojaY = 0, nHoja = 0;
  for (let s = 0; s < NS; s++) {
    if (!franjas[s].n) continue;
    const esHoja = anch[s] > 0.6 * p90;
    if (esHoja) { maxFranjaHoja = s; sumaHojaY += franjas[s].y / franjas[s].n; nHoja++; }
    else if (maxFranjaHoja < 0) minFranjaMango = Math.min(minFranjaMango, s);
  }
  console.log('primera franja hoja (franja index):', maxFranjaHoja < 0 ? '?' : franjas.map((f,i)=>({i,a:anch[i]})).filter(x=>x.a>0.6*p90)[0]?.i);
  const centroGomaY = sumaHojaY / Math.max(1, nHoja);
  console.log('centro goma Y (media franjas hoja) =', centroGomaY.toFixed(5), 'm');
  // extremos del mango
  const franjasMango = franjas.filter((f) => f.n && (f.maxX - f.minX) <= 0.6 * p90);
  if (franjasMango.length) {
    const minY = Math.min(...franjasMango.map((f) => f.y / f.n));
    const maxY = Math.max(...franjasMango.map((f) => f.y / f.n));
    console.log('mango: de', minY.toFixed(5), 'a', maxY.toFixed(5), 'm');
  }
  process.exit(0);
}, (e) => { console.error('parse fail', e); process.exit(1); });
