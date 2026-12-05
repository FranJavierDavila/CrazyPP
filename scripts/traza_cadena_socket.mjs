#!/usr/bin/env node
/* Trazado de la cadena de nodos raíz→RightHand→PaddleSocket: escalas por
 * nodo y comprobación de la posición del socket contra la MALLA skinned
 * (skinning real en reposo) para eliminar toda ambigüedad de unidades. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis.self || globalThis;
const ruta = process.argv[2] || '/home/z/my-project/upload/basico.glb';
const buf = readFileSync(ruta);
new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  scene.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  // sin escala del holder: unidades CRUDAS del GLB
  scene.updateMatrixWorld(true);
  const find = (name) => {
    let out = null;
    scene.traverse((o) => { if (o.name === name) out = o; });
    return out;
  };
  const hand = find('mixamorig:RightHand');
  const sock = find('PaddleSocket');
  // cadena de padres
  const cadena = [];
  for (let n = sock; n; n = n.parent) cadena.push(n);
  console.log('== CADENA socket→raíz (de abajo a arriba) ==');
  for (const n of cadena.reverse()) {
    const p = n.position.toArray().map((v) => v.toFixed(4)).join(',');
    const s = n.scale.toArray().map((v) => v.toFixed(4)).join(',');
    const q = n.quaternion.toArray().map((v) => v.toFixed(3)).join(',');
    const wp = n.getWorldPosition(new THREE.Vector3()).toArray().map((v) => v.toFixed(4)).join(',');
    console.log(`${n.name || '(sin nombre)'}  T=[${p}] R=[${q}] S=[${s}] world=[${wp}]`);
  }
  // escala mundo efectiva del socket (columnas de matrixWorld)
  const mw = sock.matrixWorld;
  const e = new THREE.Matrix3().setFromMatrix4(mw);
  const sx = new THREE.Vector3().setFromMatrixColumn(mw, 0).length();
  const sy = new THREE.Vector3().setFromMatrixColumn(mw, 1).length();
  const sz = new THREE.Vector3().setFromMatrixColumn(mw, 2).length();
  console.log('escala mundo socket (col):', sx.toFixed(6), sy.toFixed(6), sz.toFixed(6));
  const sxh = new THREE.Vector3().setFromMatrixColumn(hand.matrixWorld, 0).length();
  console.log('escala mundo mano (col0):', sxh.toFixed(6));
  // MALLA skinned en reposo: la geometría YA está en pose bind — midamos
  // los vértices alrededor de la zona de la mano derecha para ubicar el
  // punto de agarre real en unidades de malla
  scene.traverse((o) => {
    if (o.isSkinnedMesh || o.isMesh) {
      const g = o.geometry;
      g.computeBoundingBox();
      const bb = g.boundingBox;
      console.log('MALLA:', o.name || '(mesh)', 'bbox min',
        bb.min.toArray().map((v) => v.toFixed(3)).join(','),
        'max', bb.max.toArray().map((v) => v.toFixed(3)).join(','),
        'isSkinned', !!o.isSkinnedMesh);
      if (o.isSkinnedMesh) {
        // posiciones de los huesos según skinning (bind): useSkeleton = true
        const bones = o.skeleton.bones;
        const boneName = (b) => b.name || '';
        const hb = bones.find((b) => boneName(b) === 'mixamorig:RightHand');
        const sb = bones.find((b) => boneName(b) === 'PaddleSocket');
        // localización de un hueso vía skinning: punto (0,0,0) en espacio
        // del hueso → mundo: boneMatrixWorld · (bindInverse⁻¹)... en reposo
        // boneMatrixWorld == bindInverse⁻¹ · (mesh.matrixWorld⁻¹)... más
        // directo: v = (0,0,0) transformado por boneMatrix entonces por
        // bindMatrix inverso NO — usamos fórmula estándar: skinned =
        // boneMatWorld · bindMatrixInverse · (mesh.matrixWorld · v_local)
        // Para v_local = huesoOrigen en coords de malla: boneMatWorld·
        // bindMatrixInverse... investigamos con boneInverses.
        const idxH = bones.indexOf(hb);
        const idxS = bones.indexOf(sb);
        console.log('¿PaddleSocket en skeleton.bones?', idxS >= 0 ? 'SÍ idx ' + idxS : 'NO');
        if (idxS >= 0) {
          const bi = new THREE.Matrix4().copy(o.skeleton.boneInverses[idxS]).invert();
          // el ORIGEN del hueso en espacio de malla: bi · (0,0,0,1)... no:
          // boneInverses[idx] = matrizMundoHueso⁻¹ (en el espacio de la malla)
          // → origen del hueso en espacio malla = boneInverses⁻¹ · 0
          const orig = new THREE.Vector3().applyMatrix4(bi);
          console.log('origen PaddleSocket según boneInverse (espacio malla):',
            orig.toArray().map((v) => v.toFixed(4)).join(', '));
        }
        if (idxH >= 0) {
          const bi = new THREE.Matrix4().copy(o.skeleton.boneInverses[idxH]).invert();
          const orig = new THREE.Vector3().applyMatrix4(bi);
          console.log('origen RightHand según boneInverse (espacio malla):',
            orig.toArray().map((v) => v.toFixed(4)).join(', '));
        }
      }
    }
  });
  process.exit(0);
}, (e) => { console.error('parse fail', e); process.exit(1); });
