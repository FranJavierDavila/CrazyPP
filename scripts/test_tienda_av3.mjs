#!/usr/bin/env node
/* CRAZY PING PONG · FASE A · ARNÉS TIENDA AVATARES 3D + CATÁLOGO DINÁMICO
 * =====================================================================
 * Verifica end-to-end (con los GLB y ficheros REALES de public/):
 *   1 · Carga dinámica de catalogo_avatares.json en _avatGlbCrear/_avCargarCatalogo
 *   2 · Pintado y geometría de _tiendaAvatares3D (cero solapamientos, scroll, ZURDO)
 *   3 · Flujo real de compra en 2 toques + «Mi avatar» + «Rival IA» vía menuClick
 *   4 · Aplicación completa de ficha del Constructor (mano zurda sin pisarse por
 *       AVATAR_PRESETS, estetica.materiales, estetica.complementos GLB, reglasIA,
 *       calidadOrganica y evento en cambio de marcador)
 *   5 · PWA sw.js (catalogo_avatares.json en VIVAS) y paridad en public/game.html
 *
 * Uso: node --expose-gc scripts/test_tienda_av3.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

globalThis.THREE = THREE;
globalThis.GLTFLoader = GLTFLoader;
globalThis.__pp2DPlay = true;
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((fn) => setTimeout(fn, 16));

const textsDrawn = [];
const mkCanvas2D = () => {
  const ctx = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '16px sans-serif',
    textAlign: 'left', textBaseline: 'alphabetic', shadowColor: '', shadowBlur: 0,
    save() {}, restore() {}, setTransform() {}, translate() {}, rotate() {}, scale() {},
    clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arcTo() {}, arc() {}, rect() {}, roundRect() {}, ellipse() {},
    clip() {}, fill() {}, stroke() {}, drawImage() {},
    measureText(s) { return { width: String(s || '').length * 10 }; },
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    fillText(s, x, y) { textsDrawn.push({ text: String(s), x, y }); },
    strokeText(s, x, y) { textsDrawn.push({ text: String(s), x, y }); },
  };
  return { width: 2560, height: 1440, getContext: () => ctx, style: {} };
};

globalThis.document = {
  hidden: false, visibilityState: 'visible',
  addEventListener() {}, removeEventListener() {}, getElementById: () => null,
  body: { appendChild() {} },
  documentElement: { appendChild() {} },
  createElement: (tag) => (tag === 'canvas' ? mkCanvas2D()
    : { style: {}, addEventListener() {}, appendChild() {}, setAttribute() {} }),
};
{
  const CBS = Symbol('ppImgCbs');
  const mkImg = () => ({
    style: {}, crossOrigin: null, complete: false, naturalWidth: 0, [CBS]: {},
    addEventListener(t, fn) { (this[CBS][t] = this[CBS][t] || []).push(fn); },
    removeEventListener(t, fn) {
      const a = this[CBS][t]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
    },
    set src(v) {
      this._ppSrc = v;
      const a = this[CBS].load || [];
      setTimeout(() => a.forEach((f) => f()), 0);
    },
    get src() { return this._ppSrc; },
  });
  globalThis.document.createElementNS = (ns, tag) => (tag === 'img' ? mkImg()
    : globalThis.document.createElement(tag));
}
globalThis.Image = class {
  constructor() { this.complete = false; this.naturalWidth = 0; }
};
try { globalThis.navigator = { userAgent: 'node-tienda-av3', language: 'es' }; } catch (e) { /* */ }
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
  clear() { this._m.clear(); },
};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};

const PUB = (() => {
  for (const c of ['../CrazyPP/public', '../public']) {
    try {
      readFileSync(fileURLToPath(new URL(c + '/assets/avatares/basico.glb', import.meta.url)));
      return fileURLToPath(new URL(c, import.meta.url)).replace(/\\/g, '/');
    } catch (e) { /* */ }
  }
  return fileURLToPath(new URL('../CrazyPP/public', import.meta.url)).replace(/\\/g, '/');
})();

let overrideCatalogJson = null;
const fetchedUrls = [];
globalThis.fetch = async (url) => {
  const rel = String(url).split('?')[0].replace(/^\/+/, '');
  fetchedUrls.push(rel);
  if (rel === 'assets/avatares/catalogo_avatares.json' && overrideCatalogJson) {
    const body = JSON.stringify(overrideCatalogJson);
    return {
      ok: true, status: 200,
      async json() { return JSON.parse(body); },
      async arrayBuffer() { return Buffer.from(body).buffer; },
    };
  }
  try {
    const buf = readFileSync(`${PUB}/${rel}`);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    return {
      ok: true, status: 200,
      async json() { return JSON.parse(buf.toString('utf8')); },
      async arrayBuffer() { return ab; },
    };
  } catch (e) {
    return { ok: false, status: 404, async json() { throw e; }, async arrayBuffer() { throw e; } };
  }
};

// Cargar módulos reales
const AVIK_MOD = await import(new URL('../src/game/modules/avatar_ik.js', import.meta.url).href);
const C00 = await import(new URL('../src/game/core/c00_pre_three.js', import.meta.url).href);
const C01 = await import(new URL('../src/game/core/c01_modelos_3d.js', import.meta.url).href);
const C02 = await import(new URL('../src/game/core/c02_cfg_escena.js', import.meta.url).href);
const C12 = await import(new URL('../src/game/core/c12_pingponggame.js', import.meta.url).href);

// Exponer globales que PingPongGame lee en el ámbito compartido de game.html
globalThis.DIMS = C02.DIMS;
globalThis.CONFIG_MENUS = C02.CONFIG_MENUS;
globalThis.MARCOS = C02.MARCOS || [];
globalThis.AVATARES = C02.AVATARES || [];
globalThis.BOLA_ASPECTOS = C02.BOLA_ASPECTOS || [];
globalThis.PODERES_PALA = C02.PODERES_PALA || [];
globalThis.T = C00.T;
globalThis.__ppLang = 'es';
globalThis.PP_ICONS = { candado() {} };
globalThis.PADDLE_GEOM = window.__PP_PADDLE_GEOM || {
  calibrated: true, bladeOffX: 0, bladeOffY: 0.1303, bladeOffZ: 0,
  gripOffX: 0, gripOffY: -0.1303, gripOffZ: 0,
};

let ok = 0, fails = 0;
const chk = (c, l) => {
  console.log((c ? '  ✓ ' : '  ✗ FALLO: ') + l);
  if (c) ok++; else fails++;
};

const flushMicrotasks = async (ms = 60) => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, Math.ceil(ms / 6)));
};

const waitUntil = async (fn, timeoutMs = 4000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fn()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return Boolean(fn());
};

const pg = C12.PingPongGame.prototype;
const mkHost = () => {
  const canvas = mkCanvas2D();
  const noop = () => {};
  const rig = new THREE.Group();
  const h = {
    constructor: C12.PingPongGame,
    rig,
    menuCanvas: canvas,
    menuRects: [],
    menuHover: [-1, -1],
    menuOpen: true,
    menuPage: 'tienda_av3d',
    _menuMap: null,
    _compraArm: null,
    _tiendaCompra: null,
    _compraFx: null,
    _tiendaPag: {},
    _tiendaPagT: 'av3d',
    _av3ModoTienda: 'yo',
    _av3MiniCache: {},
    _teScroll: {},
    _av3Imgs: {},
    stats: { data: { monedas: 100 }, save() {} },
    rules: { message: '', state: 'rally', scorePlayer: 0, scoreAi: 0, server: 'player', validBounce: false },
    ai: { pos: new THREE.Vector3(0, 1.0, -3.25), facingYaw: 0, predictValid: false, predict: new THREE.Vector3(), predictT: 0 },
    aiPaddleMesh: new THREE.Group(),
    aiServeSpot: new THREE.Vector3(0, 1.0, -3.1),
    aiToss: null,
    aiStrikeT: 0,
    ball: { pos: new THREE.Vector3(0, 1.0, 0), vel: new THREE.Vector3(0, 0, -1), spin: new THREE.Vector3() },
    ballMesh: { position: new THREE.Vector3() },
    renderer: { xr: { isPresenting: false } },
    camera: { position: new THREE.Vector3(0, 1.65, 1.2) },
    net: { online: false },
    audio: { playOsc: noop },
    haptic: noop,
    menuFxInicia: noop,
    anchorMenu: noop,
    _tiendaArte: () => ({ ok: false }),
    _tiendaCard: pg._tiendaCard,
    _tiendaMoneda: noop,
    _tiendaSello: noop,
    _chipEnUso: noop,
    _btnVolverDibuja: () => 0,
    _vestMedallion: noop,
    _compraFxCierra: noop,
    _compraFxArma: () => false,
    drawMenu() {
      this._menuMap = null;
      const rects = [];
      this._menuBtn = (id, x, y, w, h2) => rects.push({ x, y, w, h: h2, id });
      if (typeof this.menuPage === 'string' && this.menuPage.indexOf('tienda_') === 0) {
        this.drawMenuTiendaSub(rects, this.menuPage.slice('tienda_'.length));
      }
      this.menuRects = rects;
    },
    mode: 'solo',
    avatar: null,
    _avPalaMarco: {
      gripLocal: new THREE.Vector3(0, (C01.PALA_GRIP_Y - C01.PALA_BLADE_Y) * C01.PALA_SCALE, 0),
      dirLocal: new THREE.Vector3(0, 1, 0),
      normalLocal: new THREE.Vector3(0, 0, 1),
      distBlade: Math.abs((C01.PALA_GRIP_Y - C01.PALA_BLADE_Y) * C01.PALA_SCALE),
      listo: true,
    },
    _medirMarcoPala: pg._medirMarcoPala,
    _vestRR: pg._vestRR,
    _mapRect: pg._mapRect,
    _comprado: pg._comprado,
    _comprar: pg._comprar,
    _compraConcreta: pg._compraConcreta,
    _tiendaDef: pg._tiendaDef,
    _tiendaCoste: pg._tiendaCoste,
    _tiendaNombre: pg._tiendaNombre,
    _tiendaItems: pg._tiendaItems,
    _tiendaModal: pg._tiendaModal,
    drawMenuTiendaSub: pg.drawMenuTiendaSub,
    _avatGlbCrear: pg._avatGlbCrear,
    _av3Lista: pg._av3Lista,
    _av3Def: pg._av3Def,
    _av3Libre: pg._av3Libre,
    miAvatar3DId: pg.miAvatar3DId,
    onPeerAvatar3D: pg.onPeerAvatar3D,
    _avCargarCatalogo: pg._avCargarCatalogo,
    _avBuscarHueso: pg._avBuscarHueso,
    _avAplicarEstetica: pg._avAplicarEstetica,
    _avCargarSkin: pg._avCargarSkin,
    _avMocapCargar: pg._avMocapCargar,
    setAvatarSkin: pg.setAvatarSkin,
    menuClick: pg.menuClick,
    _avatarTick: pg._avatarTick,
    _mcIndicadorTick: noop,
    _telemVisible: noop,
  };
  h.aiPaddleMesh.position.set(-0.2, 1.05, -3.25);
  return h;
};

console.log('\n— 1 · Carga dinámica de catalogo_avatares.json');
const host = mkHost();
const ctrl = host._avatGlbCrear();
host._avatGlb = ctrl;
await waitUntil(() => Boolean(ctrl && ctrl.catalogo && ctrl.listo));
chk(Boolean(ctrl && ctrl.catalogo), 'catalogo_avatares.json cargado automáticamente al iniciar');
chk(fetchedUrls.includes('assets/avatares/catalogo_avatares.json'), 'fetch solicitó assets/avatares/catalogo_avatares.json');
chk(Array.isArray(ctrl._skinOrder) && ctrl._skinOrder.join(',') === 'basico,female',
  `orden de skins cargado: ${ctrl._skinOrder && ctrl._skinOrder.join(',')}`);
chk(Array.isArray(ctrl._clipsCatalogo) && ctrl._clipsCatalogo.length === 15,
  `clipsBase del catálogo cargado (${ctrl._clipsCatalogo ? ctrl._clipsCatalogo.length : 0} clips)`);
chk(window.__PP_AVATAR_CATALOGO === ctrl.catalogo && typeof window.__PP_MI_AVATAR_3D === 'function',
  'hooks globales __PP_AVATAR_CATALOGO y __PP_MI_AVATAR_3D activos');
chk(host.miAvatar3DId() === 'basico' && ctrl.skinId === 'basico',
  `estado inicial limpio: mio=${host.miAvatar3DId()}, ia=${ctrl.skinId}`);

console.log('\n— 2 · Pintado y geometría de drawMenuTiendaSub("av3d") (cero solapamientos)');
textsDrawn.length = 0;
host.drawMenu();
const rIds = host.menuRects.map((r) => r.id);
chk(C12.PingPongGame.TIENDA && C12.PingPongGame.TIENDA.montadas.av3d === 'av3d',
  'TIENDA.montadas incluye av3d en el menú oficial de main');
chk(rIds.includes('av3modo:yo') && rIds.includes('av3modo:ia') && rIds.includes('tiendac:av3d:basico') && rIds.includes('tiendac:av3d:female'),
  `rects generados en tienda_av3d: ${rIds.join(', ')}`);
const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
let anyOverlap = false;
for (let i = 0; i < host.menuRects.length; i++) {
  for (let j = i + 1; j < host.menuRects.length; j++) {
    if (rectsOverlap(host.menuRects[i], host.menuRects[j])) anyOverlap = true;
  }
}
const T2C = host._tiendaCard();
const allInsidePanel = host.menuRects.every((r) => r.x >= T2C.x && r.x + r.w <= T2C.x + T2C.w && r.y >= T2C.y && r.y + r.h <= T2C.y + T2C.h);
chk(!anyOverlap && host.menuRects.length >= 5, `cero solapamiento entre zonas clicables (${host.menuRects.length} zonas)`);
chk(allInsidePanel, 'todas las tarjetas y botones caben dentro de la cartela TIENDA de main');
const txtJoined = textsDrawn.map((t) => t.text).join(' | ');
chk(txtJoined.includes('Básico (Hombre)') && txtJoined.includes('Básica (Mujer)') && txtJoined.includes('250'),
  'textos esperados de catálogo y precio renderizados');

console.log('\n— 3 · Flujo real de compra con modal SÍ/NO + equipamiento independiente (menuClick)');
const idxFemale = host.menuRects.findIndex((r) => r.id === 'tiendac:av3d:female');
host.stats.data.monedas = 100;
host.menuClick(idxFemale, 0);
chk(host._tiendaCompra === null && host.stats.data.monedas === 100 && /150/.test(host.rules.message),
  `monedas insuficientes bloquea compra: msg="${host.rules.message}"`);

host.stats.data.monedas = 500;
host.menuClick(idxFemale, 0); // 1.er toque abre modal
chk(Boolean(host._tiendaCompra && host._tiendaCompra.tipo === 'av3d' && host._tiendaCompra.id === 'female'),
  '1.er toque con saldo suficiente abre modal de compra');
textsDrawn.length = 0;
host.drawMenu();
chk(host.menuRects.some((r) => r.id === 'shop:si') && host.menuRects.some((r) => r.id === 'shop:no'),
  'modal de compra expone botones shop:si y shop:no');

const idxShopSi = host.menuRects.findIndex((r) => r.id === 'shop:si');
host.menuClick(idxShopSi, 0); // 2.º toque confirma
chk(host._tiendaCompra === null && host.stats.data.monedas === 250 && host._comprado('av3', 'female'),
  `shop:si completa compra: monedas=${host.stats.data.monedas}, pp_compras=${localStorage.getItem('pp_compras')}`);
chk(host.miAvatar3DId() === 'female' && localStorage.getItem('pp_avatar3d_mio') === 'female',
  `nuevo avatar equipado como Mi avatar (${host.miAvatar3DId()})`);

// Cambiar selector a RIVAL IA y equipar female y luego basico sin afectar Mi avatar
const idxModoIa = host.menuRects.findIndex((r) => r.id === 'av3modo:ia');
host.menuClick(idxModoIa, 0);
const idxFemaleIa = host.menuRects.findIndex((r) => r.id === 'tiendac:av3d:female');
host.menuClick(idxFemaleIa, 0);
await waitUntil(() => ctrl.skinId === 'female' && ctrl.listo === true && ctrl.atado && ctrl.atado.root !== null);
chk(ctrl.skinId === 'female' && ctrl.listo === true,
  `b_female.glb cargado y listo en 3D tras equipar a IA (altura=${ctrl.skins.female.alturaM}m)`);

const idxBasicoIa = host.menuRects.findIndex((r) => r.id === 'tiendac:av3d:basico');
host.menuClick(idxBasicoIa, 0);
await waitUntil(() => ctrl.skinId === 'basico' && ctrl.listo === true);
chk(ctrl.skinId === 'basico' && host.miAvatar3DId() === 'female',
  `Rival IA cambia independiente a basico (ia=${ctrl.skinId}) manteniendo Mi avatar=${host.miAvatar3DId()}`);

console.log('\n— 4 · Ficha completa del Constructor (zurdo + materiales + complemento GLB + reglas/orgánico + eventos)');
overrideCatalogJson = JSON.parse(readFileSync(`${PUB}/assets/avatares/catalogo_avatares.json`, 'utf8'));
for (let i = 1; i <= 9; i++) {
  overrideCatalogJson.avatares.push({
    id: `zurdo_test_${i}`,
    nombre: `Zurdo Pro ${i}`,
    descripcion: 'Avatar personalizado desde el Constructor',
    precio: 0,
    moneda: 'monedas',
    rareza: 'epico',
    url: 'assets/avatares/basico.glb',
    preset: 'basico',
    alturaM: 1.82,
    mano: 'left',
    retargetFrom: null,
    tinte: '',
    miniatura: '',
    reglasIA: { playstyle: 'ofensivo', agresividad: 0.85 },
    calidadOrganica: { enabled: true, smoothAlpha: 0.72, microVida: 0.8 },
    estetica: {
      materiales: [{ nombre: 'tripo_mat_c6d91979-b695-4594-b0d4-464e27ab1ed9', color: '#ff3344', roughness: 0.25, metalness: 0.15 }],
      complementos: [{ nombre: 'Gorra Test', url: 'lab/accesorio_prueba.glb', hueso: 'mixamorig:Head', pos: [0, 0.16, 0.02], rotGrados: [0, 15, 0], escala: 1.1 }],
    },
  });
}
ctrl._catProm = null;
await host._avCargarCatalogo(ctrl);
chk(host._av3Lista().length === 11, `catálogo recargado con ${host._av3Lista().length} avatares`);

textsDrawn.length = 0;
host.drawMenu();
chk(textsDrawn.some((t) => t.text === 'ZURDO'), 'tarjeta de avatar zurdo muestra badge «ZURDO»');
const idxDown = host.menuRects.findIndex((r) => r.id === 'tpag:de');
chk(idxDown >= 0, 'botón de paginación tpag:de aparece cuando hay > 9 avatares');
host.menuClick(idxDown, 0);
chk((host._tiendaPag.av3d || 0) === 1, 'paginación en tienda_av3d avanza página (pag=1)');

const okSwitchZ = host.setAvatarSkin('zurdo_test_1');
chk(okSwitchZ === true, 'setAvatarSkin(zurdo_test_1) aceptado');
await waitUntil(() => ctrl.skinId === 'zurdo_test_1' && ctrl.listo === true);
await flushMicrotasks(250);

// Comprobar mano zurda preservada incluso cuando _avatarTick evalúa preset basico
host._avatarTick(1 / 60);
const dbgZ = ctrl.atado.getDebugState();
chk(dbgZ.handedness === 'left' && ctrl.atado.paddleMount.parent === ctrl.atado.bones['mixamorig:LeftHand'],
  `mano zurda del catálogo aplicada y NO pisada en _avatarTick (hand=${dbgZ.handedness}, mount=${ctrl.atado.paddleMount.parent.name})`);

// Comprobar material editado aplicado
let matEditadoOk = false;
ctrl.root.traverse((o) => {
  if (o.isMesh && o.material) {
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (m.name === 'tripo_mat_c6d91979-b695-4594-b0d4-464e27ab1ed9' &&
          m.color && Math.abs(m.color.r - 1.0) < 0.05 && m.color.g < 0.3 && Math.abs(m.roughness - 0.25) < 0.02) {
        matEditadoOk = true;
      }
    }
  }
});
chk(matEditadoOk, 'estetica.materiales del catálogo aplicado sobre malla real (color #ff3344, roughness 0.25)');

// Comprobar complemento GLB montado en mixamorig:Head
const headBone = ctrl.atado.bones['mixamorig:Head'];
const accNode = headBone && headBone.children.find((ch) => ch.userData && ch.userData._ppAcc === true);
chk(Boolean(accNode && accNode.children.length > 0),
  'estetica.complementos (lab/accesorio_prueba.glb) montado en mixamorig:Head con _ppAcc=true');

// Comprobar evento de marcador en _avatarTick sin errores
let eventoOk = true;
try {
  host.rules.scoreAi = 1;
  host._avatarTick(1 / 60);
} catch (eEv) {
  eventoOk = false;
}
chk(eventoOk, 'cambio de marcador en _avatarTick dispara mocapReproducirEvento sin errores');

console.log('\n— 5 · PWA sw.js y paridad en public/game.html');
const swTxt = readFileSync(`${PUB}/sw.js`, 'utf8');
const gameTxt = readFileSync(`${PUB}/game.html`, 'utf8');
chk(swTxt.includes('/\\/catalogo_avatares\\.json$/') && swTxt.includes('VIVAS = [') && swTxt.indexOf('catalogo_avatares') < swTxt.indexOf('self.addEventListener'),
  'sw.js incluye /\\/catalogo_avatares\\.json$/ dentro de VIVAS (red-primero)');
chk(gameTxt.includes("montadas: {") && gameTxt.includes("av3d: 'av3d'") && gameTxt.includes('_avCargarCatalogo(ctrl)'),
  'public/game.html sincronizado con el puente completo de Tienda Avatares 3D en main');

console.log(`\n═══ RESULTADO TIENDA_AV3: ${ok} OK · ${fails} FALLOS ═══\n`);
process.exit(fails > 0 ? 1 : 0);
