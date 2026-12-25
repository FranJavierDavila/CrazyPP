/* =====================================================================
 *  CRAZYPP · AAA-7 · PLATAFORMA WEBXR NATIVA (KTX2/ASTC + Meshopt +
 *  Arenas 3D Lightmapped + WebXR Layers API + Quest 3 Mixed Reality)
 *  ---------------------------------------------------------------------
 *  Modulo compartido (espejo byte a byte en src/game/modules/xr_native.js).
 *  Mantiene compatibilidad total con Three.js r170, WebXR legado y
 *  entornos headless/2D: todo rasgo avanzado se negocia con fallback.
 * ===================================================================== */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const KTX2_TRANSCODER_PATH = './vendor/three/addons/libs/basis/';
const MAX_KTX2_WORKERS = 2;

const _caps = {
  initialized: false,
  ktx2: false,
  ktx2ManifestCount: 0,
  meshopt: true,
  astc: false,
  etc2: false,
  bc7: false,
  multiview: false,
  xrLayers: false,
  mrDepth: false,
  mrPlanes: false,
  mrMeshes: false,
  mrPlaneCount: 0,
  mrMeshCount: 0,
};

let _ktx2Loader = null;
let _ktx2Renderer = null;
let _ktx2Manifest = null;
let _ktx2ManifestPromise = null;

function _ensureNativeTune() {
  if (typeof window === 'undefined') {
    return { layers: 1, mrDepth: 1, mrPlanes: 1, mrOcclusion: 0, ktx2Auto: 1, ver: 'AAA7' };
  }
  if (!window.__PP_XR_NATIVE) {
    window.__PP_XR_NATIVE = {
      layers: 1,      // XRQuadLayer / XRProjectionLayer compositor
      mrDepth: 1,     // depth-sensing en immersive-ar
      mrPlanes: 1,    // plane-detection / mesh-detection en immersive-ar
      mrOcclusion: 0, // oclusion real por depth mesh (activar tras prueba Quest 3)
      ktx2Auto: 1,    // enrutamiento automatico a .ktx2 via ktx2_manifest.json
      ver: 'AAA7',
    };
  } else if (window.__PP_XR_NATIVE.ktx2Auto === undefined) {
    window.__PP_XR_NATIVE.ktx2Auto = 1;
  }
  return window.__PP_XR_NATIVE;
}

function _publishCaps() {
  if (typeof window !== 'undefined') {
    window.__PP_XR_CAPS = _caps;
  }
}

/** Detecta extensiones GPU y prepara el singleton KTX2Loader (Basis/ASTC). */
export function initKTX2Support(renderer) {
  _ensureNativeTune();
  _publishCaps();
  if (!renderer) return _ktx2Loader;
  if (_ktx2Loader && _ktx2Renderer === renderer) return _ktx2Loader;

  try {
    const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
    if (gl && typeof gl.getExtension === 'function') {
      _caps.astc = !!gl.getExtension('WEBGL_compressed_texture_astc');
      _caps.etc2 = !!gl.getExtension('WEBGL_compressed_texture_etc');
      _caps.bc7 = !!gl.getExtension('EXT_texture_compression_bptc');
      _caps.multiview = !!(gl.getExtension('OVR_multiview2') || gl.getExtension('OCULUS_multiview'));
    }
  } catch { /* entorno sin extensiones WebGL */ }

  try {
    if (!_ktx2Loader) {
      _ktx2Loader = new KTX2Loader();
      _ktx2Loader.setTranscoderPath(KTX2_TRANSCODER_PATH);
      _ktx2Loader.setWorkerLimit(MAX_KTX2_WORKERS);
    }
    if (typeof _ktx2Loader.detectSupport === 'function') {
      _ktx2Loader.detectSupport(renderer);
    }
    _ktx2Renderer = renderer;
    _caps.ktx2 = true;
  } catch {
    _caps.ktx2 = false;
  }

  _caps.initialized = true;
  _publishCaps();
  if (
    _caps.ktx2 &&
    (_caps.astc || _caps.bc7 || _caps.etc2) &&
    typeof location !== 'undefined' &&
    location.protocol !== 'file:'
  ) {
    loadKTX2Manifest();
  }
  return _ktx2Loader;
}

/** Carga public/assets/ktx2_manifest.json para enrutamiento Zero-404 a .ktx2. */
export function loadKTX2Manifest(manifestUrl = './assets/ktx2_manifest.json') {
  if (_ktx2ManifestPromise) return _ktx2ManifestPromise;
  if (typeof fetch !== 'function' || (typeof location !== 'undefined' && location.protocol === 'file:')) {
    return Promise.resolve(null);
  }
  _ktx2ManifestPromise = fetch(manifestUrl)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.files)) {
        const set = new Set();
        for (const f of data.files) {
          if (typeof f === 'string' && f) set.add(f.replace(/^\.\//, ''));
        }
        _ktx2Manifest = set;
        _caps.ktx2ManifestCount = set.size;
        _publishCaps();
        return set;
      }
      return null;
    })
    .catch(() => null);
  return _ktx2ManifestPromise;
}

/** Resuelve una URL .jpg/.png a su equivalente .ktx2 si existe en manifiesto y la GPU lo soporta. */
export function resolveKTX2Url(url) {
  if (typeof url !== 'string' || !url) return null;
  if (!_caps.ktx2 || !(_caps.astc || _caps.bc7 || _caps.etc2)) return null;
  const cfg = _ensureNativeTune();
  if (cfg.ktx2Auto === 0) return null;
  if (!_ktx2Manifest || _ktx2Manifest.size === 0) return null;
  const clean = url.split('?')[0].replace(/^\.\//, '');
  if (!_ktx2Manifest.has(clean)) return null;
  return url.replace(/\.(jpe?g|png)(\?.*)?$/i, '.ktx2$2');
}

/** Devuelve el singleton KTX2Loader (o lo inicializa si se pasa renderer). */
export function getSharedKTX2Loader(renderer) {
  if (renderer && (!_ktx2Loader || _ktx2Renderer !== renderer)) {
    return initKTX2Support(renderer);
  }
  return _ktx2Loader;
}

/** Devuelve la estructura de capacidades WebXR/GPU actual (sin asignaciones). */
export function getXRNativeCaps() {
  return _caps;
}

/** Crea un GLTFLoader preconfigurado con Meshopt y KTX2/Basis Universal. */
export function createOptimizedGLTFLoader(renderer) {
  const loader = new GLTFLoader();
  try {
    if (typeof loader.setMeshoptDecoder === 'function' && MeshoptDecoder) {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
  } catch { /* fallback sin meshopt */ }

  const ktx2 = getSharedKTX2Loader(renderer);
  if (ktx2 && typeof loader.setKTX2Loader === 'function') {
    try { loader.setKTX2Loader(ktx2); } catch { /* fallback sin KTX2 */ }
  }
  return loader;
}

/** Carga una textura .ktx2 (ASTC/ETC2/BC7 en GPU comprimida) via singleton. */
export function loadKTX2Texture(url, opts, onLoad, onError) {
  const ktx2 = getSharedKTX2Loader();
  if (!ktx2) {
    if (typeof onError === 'function') onError(new Error('KTX2Loader no disponible'));
    return;
  }
  ktx2.load(
    url,
    (tex) => {
      try {
        if (opts && opts.anisotropy) tex.anisotropy = opts.anisotropy;
        if (opts && opts.colorSpace) tex.colorSpace = opts.colorSpace;
        tex.flipY = false;
        tex.needsUpdate = true;
      } catch { /* */ }
      if (typeof onLoad === 'function') onLoad(tex);
    },
    undefined,
    (err) => {
      if (typeof onError === 'function') onError(err);
    },
  );
}

/**
 * Prepara una arena 3D horneada en Blender (Cycles) cumpliendo Olas 1–3 y AAA-1..7:
 * - Elimina cualquier PointLight/SpotLight embebida (0 luces dinamicas).
 * - Congela mallas estaticas (matrixAutoUpdate = false) y apaga sombras dinamicas.
 * - Acota anisotropia (<= 4) y configura lightMapIntensity.
 */
export function prepareBakedArenaScene(gltfScene, opts = {}) {
  const maxAniso = opts.maxAniso || 4;
  const lightMapIntensity = Number.isFinite(opts.lightMapIntensity) ? opts.lightMapIntensity : 1.0;
  const disposables = [];
  const toRemove = [];
  const seenTex = new Set();

  if (!gltfScene) return { root: null, disposables };

  gltfScene.traverse((obj) => {
    if (obj.isPointLight || obj.isSpotLight) {
      toRemove.push(obj);
      return;
    }
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
    if (obj.geometry) disposables.push(obj.geometry);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      disposables.push(m);
      if (m.lightMap) {
        m.lightMapIntensity = lightMapIntensity;
      }
      for (const texKey of ['map', 'lightMap', 'aoMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
        const tex = m[texKey];
        if (!tex || seenTex.has(tex)) continue;
        seenTex.add(tex);
        try {
          if (tex.anisotropy > maxAniso) tex.anisotropy = maxAniso;
        } catch { /* */ }
        disposables.push(tex);
      }
    }
  });

  for (const light of toRemove) {
    if (light.parent) light.parent.remove(light);
  }

  gltfScene.matrixAutoUpdate = false;
  gltfScene.updateMatrix();
  return { root: gltfScene, disposables };
}

/**
 * Gestor en vivo de capacidades WebXR nativas:
 * - Negociacion progresiva de sesion (MR Quest 3 + Layers -> fallback legado).
 * - API de compositor XRQuadLayer para paneles de texto ultranitidos.
 * - Integracion opcional de oclusion/planos MR sin asignaciones por frame.
 */
export class XRNativeRuntime {
  constructor(renderer) {
    this.renderer = renderer || null;
    this.session = null;
    this.quadLayers = [];
    this._depthMesh = null;
    this._depthAttached = false;
    this._telemetry = {
      xrLayers: 0,
      astc: 0,
      ktx2: 0,
      meshopt: 1,
      mrDepth: 0,
      multiview: 0,
    };
    _ensureNativeTune();
    _publishCaps();
  }

  /** Negocia sesion WebXR con fallbacks progresivos para Quest 3, Quest 2 y escritorio. */
  async requestSessionWithFallbacks(xr, arOK) {
    const cfg = _ensureNativeTune();
    const base = ['local-floor', 'bounded-floor', 'hand-tracking', 'dom-overlay'];
    const layersOpt = cfg.layers ? [...base, 'layers'] : base;
    const attempts = [];

    if (arOK) {
      if (cfg.mrDepth || cfg.mrPlanes) {
        const fullOpt = [...layersOpt];
        if (cfg.mrPlanes) {
          fullOpt.push('plane-detection', 'mesh-detection');
        }
        if (cfg.mrDepth) {
          fullOpt.push('depth-sensing');
        }
        const fullInit = { optionalFeatures: fullOpt };
        if (cfg.mrDepth) {
          fullInit.depthSensing = {
            usagePreference: ['gpu-optimized', 'cpu-optimized'],
            dataFormatPreference: ['luminance-alpha', 'float32'],
          };
        }
        attempts.push({ mode: 'immersive-ar', init: fullInit, fellBackToVR: false });
      }
      if (cfg.layers) {
        attempts.push({ mode: 'immersive-ar', init: { optionalFeatures: layersOpt }, fellBackToVR: false });
      }
      attempts.push({ mode: 'immersive-ar', init: { optionalFeatures: base }, fellBackToVR: false });
    }

    if (cfg.layers) {
      attempts.push({ mode: 'immersive-vr', init: { optionalFeatures: layersOpt }, fellBackToVR: !!arOK });
    }
    attempts.push({ mode: 'immersive-vr', init: { optionalFeatures: base }, fellBackToVR: !!arOK });

    let lastErr = null;
    for (const a of attempts) {
      try {
        const session = await xr.requestSession(a.mode, a.init);
        return { session, fellBackToVR: a.fellBackToVR };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('No se pudo iniciar la sesion WebXR');
  }

  onSessionStart(session) {
    this.session = session || null;
    const xrMgr = this.renderer && this.renderer.xr;
    let hasLayers = false;
    try {
      hasLayers = !!(
        session &&
        session.renderState &&
        session.renderState.layers !== undefined &&
        xrMgr &&
        typeof xrMgr.getBinding === 'function' &&
        xrMgr.getBinding()
      );
    } catch { hasLayers = false; }

    let hasDepth = false;
    try {
      hasDepth = !!(
        (session && session.depthUsage) ||
        (xrMgr && typeof xrMgr.hasDepthSensing === 'function' && xrMgr.hasDepthSensing())
      );
    } catch { hasDepth = false; }

    let hasPlanes = false;
    let hasMeshes = false;
    try {
      const proto = typeof XRFrame !== 'undefined' ? XRFrame.prototype : null;
      hasPlanes = !!(proto && 'detectedPlanes' in proto);
      hasMeshes = !!(proto && 'detectedMeshes' in proto);
    } catch { /* */ }

    _caps.xrLayers = hasLayers;
    _caps.mrDepth = hasDepth;
    _caps.mrPlanes = hasPlanes;
    _caps.mrMeshes = hasMeshes;
    _caps.mrPlaneCount = 0;
    _caps.mrMeshCount = 0;
    _publishCaps();
  }

  onSessionEnd() {
    this.disposeAllLayers();
    if (this._depthMesh) {
      try {
        this._depthMesh.visible = false;
        if (this._depthMesh.parent) this._depthMesh.parent.remove(this._depthMesh);
      } catch { /* */ }
    }
    this._depthMesh = null;
    this._depthAttached = false;
    this.session = null;
    _caps.xrLayers = false;
    _caps.mrDepth = false;
    _caps.mrPlanes = false;
    _caps.mrMeshes = false;
    _caps.mrPlaneCount = 0;
    _caps.mrMeshCount = 0;
    _publishCaps();
  }

  /**
   * Promueve un canvas 2D a una XRQuadLayer nativa del compositor (maxima nitidez).
   * Retorna null de forma segura si el runtime no soporta layers.
   */
  createQuadLayer(canvas, opts = {}) {
    const cfg = _ensureNativeTune();
    if (!cfg.layers || !this.session || !this.renderer || !this.renderer.xr) return null;
    if (!canvas || !canvas.width || !canvas.height) return null;

    const xrMgr = this.renderer.xr;
    let binding = null;
    let refSpace = null;
    try {
      binding = typeof xrMgr.getBinding === 'function' ? xrMgr.getBinding() : null;
      refSpace = typeof xrMgr.getReferenceSpace === 'function' ? xrMgr.getReferenceSpace() : null;
    } catch { return null; }

    if (!binding || typeof binding.createQuadLayer !== 'function' || !refSpace) return null;
    if (!this.session.renderState || this.session.renderState.layers === undefined) return null;

    try {
      const pos = opts.position || { x: 0, y: 1.8, z: -2.0 };
      const ori = opts.quaternion || { x: 0, y: 0, z: 0, w: 1 };
      const transform = new XRRigidTransform(
        { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0, w: 1 },
        { x: ori.x || 0, y: ori.y || 0, z: ori.z || 0, w: ori.w != null ? ori.w : 1 },
      );
      const layer = binding.createQuadLayer({
        space: refSpace,
        viewPixelWidth: canvas.width,
        viewPixelHeight: canvas.height,
        layout: 'mono',
        width: opts.width || 1.2,
        height: opts.height || 0.3,
        transform,
      });
      const currentLayers = Array.isArray(this.session.renderState.layers)
        ? this.session.renderState.layers.slice()
        : [];
      const projLayer = typeof xrMgr.getBaseLayer === 'function' ? xrMgr.getBaseLayer() : null;
      if (projLayer && !currentLayers.includes(projLayer)) {
        currentLayers.unshift(projLayer);
      }
      currentLayers.push(layer);
      this.session.updateRenderState({ layers: currentLayers });

      const handle = { layer, canvas, binding, disposed: false };
      this.quadLayers.push(handle);
      this.syncQuadCanvas(handle);
      return handle;
    } catch {
      return null;
    }
  }

  /** Sube el contenido actual del canvas a la textura de la XRQuadLayer. */
  syncQuadCanvas(handle) {
    if (!handle || handle.disposed || !handle.layer || !handle.binding || !handle.canvas) return false;
    try {
      const gl = this.renderer && this.renderer.getContext ? this.renderer.getContext() : null;
      if (!gl) return false;
      const sub = handle.binding.getSubImage(handle.layer);
      if (!sub || !sub.colorTexture) return false;
      gl.bindTexture(gl.TEXTURE_2D, sub.colorTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, handle.canvas);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return true;
    } catch {
      return false;
    }
  }

  /** Actualiza la pose fisica de una XRQuadLayer existente. */
  updateQuadPose(handle, pos, quat, width, height) {
    if (!handle || handle.disposed || !handle.layer) return false;
    try {
      if (pos || quat) {
        const p = pos || { x: 0, y: 1.8, z: -2.0 };
        const q = quat || { x: 0, y: 0, z: 0, w: 1 };
        handle.layer.transform = new XRRigidTransform(
          { x: p.x || 0, y: p.y || 0, z: p.z || 0, w: 1 },
          { x: q.x || 0, y: q.y || 0, z: q.z || 0, w: q.w != null ? q.w : 1 },
        );
      }
      if (Number.isFinite(width) && width > 0) handle.layer.width = width;
      if (Number.isFinite(height) && height > 0) handle.layer.height = height;
      return true;
    } catch {
      return false;
    }
  }

  /** Libera todas las XRQuadLayer creadas y restaura la capa base de proyeccion. */
  disposeAllLayers() {
    if (!this.quadLayers.length) return;
    for (const h of this.quadLayers) {
      h.disposed = true;
      try { if (h.layer && typeof h.layer.destroy === 'function') h.layer.destroy(); } catch { /* */ }
    }
    this.quadLayers.length = 0;
    try {
      const xrMgr = this.renderer && this.renderer.xr;
      const projLayer = xrMgr && typeof xrMgr.getBaseLayer === 'function' ? xrMgr.getBaseLayer() : null;
      if (this.session && projLayer && this.session.renderState && this.session.renderState.layers !== undefined) {
        this.session.updateRenderState({ layers: [projLayer] });
      }
    } catch { /* */ }
  }

  /** Actualizacion Zero-GC por frame de planos/mallas y oclusion MR en Passthrough. */
  updateMRFrame(frame, refSpace, pstOn, scene) {
    if (!frame || !pstOn) {
      if (this._depthMesh && this._depthMesh.visible) this._depthMesh.visible = false;
      return;
    }
    try {
      if (frame.detectedPlanes && typeof frame.detectedPlanes.size === 'number') {
        _caps.mrPlaneCount = frame.detectedPlanes.size;
      }
      if (frame.detectedMeshes && typeof frame.detectedMeshes.size === 'number') {
        _caps.mrMeshCount = frame.detectedMeshes.size;
      }
    } catch { /* */ }

    const cfg = _ensureNativeTune();
    if (!cfg.mrOcclusion) {
      if (this._depthMesh && this._depthMesh.visible) this._depthMesh.visible = false;
      return;
    }
    try {
      const xrMgr = this.renderer && this.renderer.xr;
      if (xrMgr && typeof xrMgr.hasDepthSensing === 'function' && xrMgr.hasDepthSensing()) {
        if (!this._depthMesh && typeof xrMgr.getDepthSensingMesh === 'function') {
          this._depthMesh = xrMgr.getDepthSensingMesh();
        }
        if (this._depthMesh) {
          if (!this._depthAttached && scene) {
            scene.add(this._depthMesh);
            this._depthAttached = true;
          }
          this._depthMesh.visible = true;
        }
      }
    } catch { /* */ }
  }

  /** Banderas compactas de capacidades nativas para vr_ping (sin asignaciones). */
  getTelemetryFlags() {
    const t = this._telemetry;
    t.xrLayers = _caps.xrLayers ? 1 : 0;
    t.astc = _caps.astc ? 1 : 0;
    t.ktx2 = _caps.ktx2 ? 1 : 0;
    t.meshopt = _caps.meshopt ? 1 : 0;
    t.mrDepth = _caps.mrDepth ? 1 : 0;
    t.multiview = _caps.multiview ? 1 : 0;
    return t;
  }
}
