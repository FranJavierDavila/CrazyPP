#!/usr/bin/env node
/* Mide el PaddleSocket NATIVO del nuevo basico.glb (upload) en three.js:
 * jerarquía, transformada local respecto a mixamorig:RightHand, posición
 * mundo en pose bind y ejes del socket. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis.self || globalThis;
if (typeof globalThis.Blob === 'undefined') {
  globalThis.Blob = class Blob { constructor(parts) { this.parts = parts; } };
}

const ruta = process.argv[2] || '/home/z/my-project/upload/basico.glb';
const buf = readFileSync(ruta);
const loader = new GLTFLoader();
loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  scene.traverse((o) => {
    const org = o.userData && o.userData.name;
    if (typeof org === 'string' && org.indexOf('mixamorig:') === 0) o.name = org;
  });
  const caja = new THREE.Box3().setFromObject(scene);
  const h = caja.max.y - caja.min.y;
  console.log('bounds GLB: h =', h.toFixed(4), 'minY', caja.min.y.toFixed(4), 'maxY', caja.max.y.toFixed(4));
  const S = 1.80 / h;
  const holder = new THREE.Group();
  holder.add(scene);
  holder.scale.setScalar(S);
  holder.updateMatrixWorld(true);

  const find = (name) => {
    let out = null;
    scene.traverse((o) => { if (o.name === name) out = o; });
    return out;
  };
  const hand = find('mixamorig:RightHand');
  const sock = find('PaddleSocket');
  if (!sock) { console.log('NO PaddleSocket'); process.exit(1); }
  console.log('padre del socket:', sock.parent && sock.parent.name);
  console.log('socket local pos:', sock.position.toArray().map((v) => v.toFixed(6)));
  console.log('socket local quat (x,y,z,w):', sock.quaternion.toArray().map((v) => v.toFixed(6)));
  console.log('socket local scale:', sock.scale.toArray().map((v) => v.toFixed(6)));
  const hw = hand.getWorldPosition(new THREE.Vector3());
  const sw = sock.getWorldPosition(new THREE.Vector3());
  console.log('hand world pos (m):', hw.toArray().map((v) => v.toFixed(4)));
  console.log('socket world pos (m):', sw.toArray().map((v) => v.toFixed(4)));
  console.log('dist mano→socket (m):', sw.distanceTo(hw).toFixed(4));
  console.log('hijos directos de RightHand:', hand.children.map((c) => c.name).join(', '));
  const ax = (v) => v.applyQuaternion(sock.getWorldQuaternion(new THREE.Quaternion())).toArray().map((x) => x.toFixed(3));
  console.log('eje X socket→mundo:', ax(new THREE.Vector3(1, 0, 0)));
  console.log('eje Y socket→mundo:', ax(new THREE.Vector3(0, 1, 0)));
  console.log('eje Z socket→mundo:', ax(new THREE.Vector3(0, 0, 1)));
  for (const nm of ['mixamorig:RightHandMiddle1', 'mixamorig:RightHandIndex1',
    'mixamorig:RightHandPinky1', 'mixamorig:RightHandThumb2', 'mixamorig:RightForeArm',
    'mixamorig:RightHandThumb1', 'mixamorig:RightHandRing1']) {
    const b = find(nm);
    if (b) console.log(nm, '→', b.getWorldPosition(new THREE.Vector3()).toArray().map((v) => v.toFixed(4)));
  }
  const qRel = hand.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(sock.getWorldQuaternion(new THREE.Quaternion()));
  console.log('quat socket↔mano (world-consistente):', qRel.toArray().map((v) => v.toFixed(6)));
  console.log('offset local en metros (×' + S.toFixed(5) + '):',
    '[' + sock.position.clone().multiplyScalar(S).toArray().map((v) => (v * 1000).toFixed(2) + 'mm').join(', ') + ']');
  process.exit(0);
}, (e) => { console.error('parse fail', e); process.exit(1); });
