#!/usr/bin/env node
/* _diag_glb · facts reales del basico.glb actual (nombres, socket, material) */
globalThis.window = globalThis;
globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener: () => {}, removeEventListener: () => {},
  getElementById: () => null,
  createElement: () => ({ style: {}, getContext: () => new Proxy({}, {
    get: () => () => ({}) }), addEventListener() {}, setAttribute() {} }),
};
globalThis.self = globalThis.self || globalThis;
try { globalThis.navigator = { userAgent: 'node', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = { _m: new Map(),
  getItem(k) { return this._m.get(k) ?? null; },
  setItem(k, v) { this._m.set(k, String(v)); } };
const CBS = Symbol('cbs');
globalThis.document.createElementNS = (ns, tag) => ({
  style: {}, crossOrigin: null, [CBS]: {},
  addEventListener(t, fn) { (this[CBS][t] ||= []).push(fn); },
  set src(v) { setTimeout(() => (this[CBS].load || []).forEach((f) => {
    try { f({ target: this }); } catch (e) { /* */ }
  }), 0); },
});
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const buf = readFileSync('/home/z/my-project/CrazyPP/public/assets/avatares/basico.glb');
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej));
let huesos = [], sockets = [], mat = null, ud = 0, sinUd = 0;
gltf.scene.traverse((o) => {
  if (o.isBone) huesos.push(o.name);
  if (o.name && /socket/i.test(o.name)) sockets.push(o.name + ' < ' + (o.parent && o.parent.name));
  if (o.isMesh && !mat) mat = o.material;
  if (o.userData && typeof o.userData.name === 'string') ud++; else if (o.name) sinUd++;
});
console.log('primeros huesos:', huesos.slice(0, 3).join(' | '));
console.log('n huesos:', huesos.length, '· mixamorig::', huesos.filter((n) => n.startsWith('mixamorig:')).length);
console.log('sockets:', sockets.join(' · ') || '(ninguno)');
console.log('material:', mat && mat.name, '· transparent:', mat && mat.transparent,
  '· onBeforeCompile:', !!(mat && mat.onBeforeCompile));
console.log('userData.name presente en', ud, 'objetos · objetos con nombre sin ud:', sinUd);
console.log('el loader sanea?:', huesos.some((n) => n === 'mixamorigHips'));
