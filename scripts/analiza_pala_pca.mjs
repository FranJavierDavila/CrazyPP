#!/usr/bin/env node
/* Análisis profundo de pala_real.glb: nodos, transforms, bboxes por malla,
 * PCA de la hoja y detección de rotación residual. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis.self || globalThis;
const ruta = process.argv[2] || '/home/z/my-project/upload/pala_real.glb';
const buf = readFileSync(ruta);
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  console.log('== NODOS ==');
  scene.traverse((o) => {
    const bb = new THREE.Box3().setFromObject(o);
    console.log(`${o.name || o.type} T=${o.position.toArray().map((v) => v.toFixed(4))} R=${o.rotation.toArray().slice(0, 3).map((v) => v.toFixed(4))} S=${o.scale.toArray().map((v) => v.toFixed(3))} bb=${bb.isEmpty() ? 'vacío' : `[${bb.min.toArray().map((v) => v.toFixed(4))} → ${bb.max.toArray().map((v) => v.toFixed(4))}]`}`);
  });
  // PCA de TODOS los vértices en mundo
  const pts = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const pos = o.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      pts.push([v.x, v.y, v.z]);
    }
  });
  const n = pts.length;
  const mean = [0, 0, 0];
  for (const p of pts) { mean[0] += p[0]; mean[1] += p[1]; mean[2] += p[2]; }
  mean[0] /= n; mean[1] /= n; mean[2] /= n;
  // covarianza
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) {
    const d = [p[0] - mean[0], p[1] - mean[1], p[2] - mean[2]];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) cov[a][b] += d[a] * d[b];
  }
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) cov[a][b] /= n;
  // autovalores/autovectores por Jacobi simple (3x3 simétrica)
  const jacobiEigen = (m) => {
    const a = m.map((r) => [...r]);
    let v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let sweep = 0; sweep < 50; sweep++) {
      let off = 0;
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) off += a[i][j] * a[i][j];
      if (off < 1e-18) break;
      for (let p = 0; p < 3; p++) for (let q = p + 1; q < 3; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const theta = 0.5 * Math.atan2(2 * a[p][q], a[p][p] - a[q][q]);
        const c = Math.cos(theta), s = Math.sin(theta);
        for (let k = 0; k < 3; k++) {
          const akp = a[k][p], akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < 3; k++) {
          const apk = a[p][k], aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < 3; k++) {
          const vkp = v[k][p], vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
    }
    return a.map((r, i) => ({ val: r[i], vec: [v[0][i], v[1][i], v[2][i]] }))
      .sort((x, y) => y.val - x.val);
  };
  const eig = jacobiEigen(cov);
  console.log('== PCA (autovalores σ² y ejes) ==');
  for (const e of eig) {
    console.log(`λ=${Math.sqrt(Math.max(0, e.val)).toFixed(4)} eje=[${e.vec.map((x) => x.toFixed(4)).join(', ')}]`);
  }
  // proyección en los 3 ejes PCA: extents
  for (const e of eig) {
    let mn = 1e9, mx = -1e9;
    for (const p of pts) {
      const d = p[0] * e.vec[0] + p[1] * e.vec[1] + p[2] * e.vec[2];
      if (d < mn) mn = d; if (d > mx) mx = d;
    }
    console.log(`extent eje [${e.vec.map((x) => x.toFixed(3))}] = ${(mx - mn).toFixed(5)} (de ${mn.toFixed(5)} a ${mx.toFixed(5)})`);
  }
  process.exit(0);
}, (e) => { console.error('parse fail', e); process.exit(1); });
