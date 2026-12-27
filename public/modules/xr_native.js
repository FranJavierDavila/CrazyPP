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
/**
 * AAA-7E · Orden de render del quad post-escena de oclusion MR.
 * Corre tras la escena 3D y VFX de juego (0..68) y ANTES de toda la UI
 * interactiva (renderOrder >= 69, groupOrder = 0) para que lamparas u
 * objetos reales nunca oculten menus, botones o paneles de control.
 */
export const MR_OCCLUSION_RENDER_ORDER = 68.5;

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
    return { layers: 1, mrDepth: 1, mrPlanes: 1, mrOcclusion: 1, ktx2Auto: 1, featherPx: 2.2, depthBias: 0.0015, ver: 'AAA7E' };
  }
  if (!window.__PP_XR_NATIVE) {
    window.__PP_XR_NATIVE = {
      layers: 1,      // XRQuadLayer / XRProjectionLayer compositor
      mrDepth: 1,     // depth-sensing en immersive-ar (solo si wantDepth === true)
      mrPlanes: 1,    // plane-detection / mesh-detection en immersive-ar (solo si wantDepth === true)
      mrOcclusion: 1, // oclusion suavizada post-escena (SOLO cuando Passthrough esta ON)
      ktx2Auto: 1,    // enrutamiento automatico a .ktx2 via ktx2_manifest.json
      featherPx: 2.2, // radio de suavizado de mascara en texels de profundidad
      depthBias: 0.0015,
      ver: 'AAA7E',
    };
  } else {
    if (window.__PP_XR_NATIVE.ktx2Auto === undefined) window.__PP_XR_NATIVE.ktx2Auto = 1;
    if (window.__PP_XR_NATIVE.featherPx === undefined) window.__PP_XR_NATIVE.featherPx = 2.2;
    if (window.__PP_XR_NATIVE.depthBias === undefined) window.__PP_XR_NATIVE.depthBias = 0.0015;
    window.__PP_XR_NATIVE.ver = 'AAA7E';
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
          const targetAniso = Math.max(1, maxAniso);
          if (tex.anisotropy !== targetAniso) tex.anisotropy = targetAniso;
          if (tex.generateMipmaps || (tex.mipmaps && tex.mipmaps.length > 1)) {
            tex.minFilter = THREE.LinearMipmapLinearFilter;
          }
          tex.needsUpdate = true;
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
const SOFT_OCC_VERT = `
void main() {
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

const SOFT_OCC_FRAG = `
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;
uniform float uDepthBias;
uniform float uFeatherPx;

float sampleDepth( vec2 uv, float eye ) {
  return texture( depthColor, vec3( clamp( uv, 0.001, 0.999 ), eye ) ).r;
}

void main() {
  vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );
  float eye = coord.x >= 1.0 ? 1.0 : 0.0;
  vec2 uv = vec2( coord.x >= 1.0 ? coord.x - 1.0 : coord.x, coord.y );
  vec2 texel = ( 1.0 / max( vec2( textureSize( depthColor, 0 ).xy ), vec2( 256.0 ) ) ) * uFeatherPx;

  float d[17];
  float w[17];

  // Centro + 3 anillos radiales (radio efectivo ~5 texels de profundidad)
  d[0]  = sampleDepth( uv, eye );                                          w[0]  = 2.5;
  d[1]  = sampleDepth( uv + vec2(  1.00 * texel.x,  0.0 ), eye );          w[1]  = 1.8;
  d[2]  = sampleDepth( uv + vec2( -1.00 * texel.x,  0.0 ), eye );          w[2]  = 1.8;
  d[3]  = sampleDepth( uv + vec2(  0.0,  1.00 * texel.y ), eye );          w[3]  = 1.8;
  d[4]  = sampleDepth( uv + vec2(  0.0, -1.00 * texel.y ), eye );          w[4]  = 1.8;
  d[5]  = sampleDepth( uv + vec2(  1.45 * texel.x,  1.45 * texel.y ), eye ); w[5]  = 1.3;
  d[6]  = sampleDepth( uv + vec2( -1.45 * texel.x,  1.45 * texel.y ), eye ); w[6]  = 1.3;
  d[7]  = sampleDepth( uv + vec2(  1.45 * texel.x, -1.45 * texel.y ), eye ); w[7]  = 1.3;
  d[8]  = sampleDepth( uv + vec2( -1.45 * texel.x, -1.45 * texel.y ), eye ); w[8]  = 1.3;
  d[9]  = sampleDepth( uv + vec2(  2.15 * texel.x,  0.0 ), eye );          w[9]  = 0.85;
  d[10] = sampleDepth( uv + vec2( -2.15 * texel.x,  0.0 ), eye );          w[10] = 0.85;
  d[11] = sampleDepth( uv + vec2(  0.0,  2.15 * texel.y ), eye );          w[11] = 0.85;
  d[12] = sampleDepth( uv + vec2(  0.0, -2.15 * texel.y ), eye );          w[12] = 0.85;
  d[13] = sampleDepth( uv + vec2(  2.35 * texel.x,  2.35 * texel.y ), eye ); w[13] = 0.6;
  d[14] = sampleDepth( uv + vec2( -2.35 * texel.x,  2.35 * texel.y ), eye ); w[14] = 0.6;
  d[15] = sampleDepth( uv + vec2(  2.35 * texel.x, -2.35 * texel.y ), eye ); w[15] = 0.6;
  d[16] = sampleDepth( uv + vec2( -2.35 * texel.x, -2.35 * texel.y ), eye ); w[16] = 0.6;

  float dMin = d[0];
  float dMax = d[0];
  float sumD = 0.0;
  float sumW = 0.0;
  for ( int i = 0; i < 17; i++ ) {
    dMin = min( dMin, d[i] );
    dMax = max( dMax, d[i] );
    sumD += d[i] * w[i];
    sumW += w[i];
  }
  float dAvg = sumD / sumW;
  float spread = dMax - dMin;

  if ( spread < 0.006 ) {
    gl_FragDepth = dAvg + uDepthBias;
    gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
    return;
  }

  float threshHi = max( 0.006, spread * 0.48 );
  float sumFgW = 0.0;
  float sumFgD = 0.0;
  for ( int i = 0; i < 17; i++ ) {
    float wFg = 1.0 - smoothstep( 0.0015, threshHi, d[i] - dMin );
    float ww = w[i] * wFg;
    sumFgW += ww;
    sumFgD += ww * d[i];
  }
  float cov = sumFgW / sumW;
  float dFg = sumFgD / max( 1e-5, sumFgW );
  float softA = smoothstep( 0.08, 0.92, cov );

  gl_FragDepth = dFg + uDepthBias;
  gl_FragColor = vec4( 0.0, 0.0, 0.0, softA );
}`;

export class XRNativeRuntime {
  constructor(renderer) {
    this.ver = 'AAA7E';
    this.renderer = renderer || null;
    this.session = null;
    this.quadLayers = [];
    this._depthMesh = null;
    this._depthAttached = false;
    this._passthroughActive = false;
    this._occlusionActive = true;
    this._depthGateInstalled = false;
    this._origHasDepthSensing = null;
    this._origGetDepthSensingMesh = null;
    this._origGetEnvironmentBlendMode = null;
    this._telemetry = {
      xrLayers: 0,
      astc: 0,
      ktx2: 0,
      meshopt: 1,
      mrDepth: 0,
      multiview: 0,
    };
    _ensureNativeTune();
    this._installDepthGate();
    _publishCaps();
  }

  /**
   * AAA-7C · Compuerta estricta de profundidad para Three.js r170:
   * Impide que WebGLRenderer apague scene.background o inyecte su pre-pass
   * binario dentado (-Infinity) cuando Passthrough u Oclusion estan apagados.
   */
  _installDepthGate() {
    if (this._depthGateInstalled) return;
    const xrMgr = this.renderer && this.renderer.xr;
    if (!xrMgr) return;
    this._depthGateInstalled = true;
    if (typeof xrMgr.hasDepthSensing === 'function') {
      this._origHasDepthSensing = xrMgr.hasDepthSensing.bind(xrMgr);
      xrMgr.hasDepthSensing = () => !!(
        this._passthroughActive &&
        this._occlusionActive &&
        this._origHasDepthSensing &&
        this._origHasDepthSensing()
      );
    }
    if (typeof xrMgr.getDepthSensingMesh === 'function') {
      this._origGetDepthSensingMesh = xrMgr.getDepthSensingMesh.bind(xrMgr);
      xrMgr.getDepthSensingMesh = () => null;
    }
    if (typeof xrMgr.getEnvironmentBlendMode === 'function') {
      this._origGetEnvironmentBlendMode = xrMgr.getEnvironmentBlendMode.bind(xrMgr);
      xrMgr.getEnvironmentBlendMode = () => {
        if (!this._passthroughActive) return 'opaque';
        return this._origGetEnvironmentBlendMode();
      };
    }
  }

  /** Devuelve si el visor realmente provee depth-sensing (sin filtrar por la compuerta). */
  hasRawDepthSensing() {
    try {
      return !!(this._origHasDepthSensing && this._origHasDepthSensing());
    } catch {
      return false;
    }
  }

  /** Sincroniza el estado real de Passthrough y Oclusion MR desde el juego/Ajustes. */
  setPassthroughState(pstOn, mrOcclusion) {
    this._passthroughActive = !!pstOn;
    this._occlusionActive = (mrOcclusion === undefined) ? true : !!mrOcclusion;
    if (!(this._passthroughActive && this._occlusionActive) && this._depthMesh) {
      this._depthMesh.visible = false;
    }
  }

  /** Crea (1 sola vez) el quad post-escena de oclusion suavizada de 17 muestras en 3 anillos; corre tras la escena/VFX 0..68 y ANTES de toda la UI >= 69. */
  _ensureSoftOcclusionMesh() {
    if (this._depthMesh) return this._depthMesh;
    const mat = new THREE.ShaderMaterial({
      vertexShader: SOFT_OCC_VERT,
      fragmentShader: SOFT_OCC_FRAG,
      uniforms: {
        depthColor: { value: null },
        depthWidth: { value: 1 },
        depthHeight: { value: 1 },
        uDepthBias: { value: 0.0015 },
        uFeatherPx: { value: 2.2 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.name = 'ppSoftMrOcclusion';
    mesh.frustumCulled = false;
    mesh.renderOrder = MR_OCCLUSION_RENDER_ORDER;
    mesh.visible = false;
    this._depthMesh = mesh;
    return mesh;
  }

  /**
   * Negocia sesion WebXR con fallbacks progresivos.
   * REGLA AAA-7D: 'depth-sensing' SOLO se solicita cuando wantDepth === true
   * (Passthrough ON + Oclusion MR ON) para evitar que Three.js r170 recorte
   * cameraXR.far = depthSensing.depthFar (~4 m) en modo 100 % VR.
   */
  async requestSessionWithFallbacks(xr, arOK, wantDepth = false) {
    const cfg = _ensureNativeTune();
    const base = ['local-floor', 'bounded-floor', 'hand-tracking', 'dom-overlay'];
    const layersOpt = cfg.layers ? [...base, 'layers'] : base;
    const attempts = [];

    if (arOK) {
      if (wantDepth && (cfg.mrDepth || cfg.mrPlanes)) {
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
        this.hasRawDepthSensing()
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
    this._passthroughActive = false;
    if (this._depthMesh) {
      try {
        this._depthMesh.visible = false;
        if (this._depthMesh.parent) this._depthMesh.parent.remove(this._depthMesh);
        if (this._depthMesh.geometry) this._depthMesh.geometry.dispose();
        if (this._depthMesh.material) this._depthMesh.material.dispose();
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

  /** Actualizacion Zero-GC por frame de planos/mallas y oclusion MR suavizada en Passthrough. */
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
    if (!(this._occlusionActive && cfg.mrOcclusion && this.hasRawDepthSensing())) {
      if (this._depthMesh && this._depthMesh.visible) this._depthMesh.visible = false;
      return;
    }
    try {
      const xrMgr = this.renderer && this.renderer.xr;
      const depthTex = xrMgr && typeof xrMgr.getDepthTexture === 'function' ? xrMgr.getDepthTexture() : null;
      const camXR = xrMgr && typeof xrMgr.getCamera === 'function' ? xrMgr.getCamera() : null;
      const vp = camXR && camXR.cameras && camXR.cameras[0] ? camXR.cameras[0].viewport : null;
      if (depthTex && vp && vp.z > 0 && vp.w > 0) {
        const mesh = this._ensureSoftOcclusionMesh();
        if (!this._depthAttached && scene) {
          scene.add(mesh);
          this._depthAttached = true;
        }
        const u = mesh.material.uniforms;
        u.depthColor.value = depthTex;
        u.depthWidth.value = vp.z;
        u.depthHeight.value = vp.w;
        if (Number.isFinite(cfg.featherPx)) u.uFeatherPx.value = cfg.featherPx;
        if (Number.isFinite(cfg.depthBias)) u.uDepthBias.value = cfg.depthBias;
        mesh.visible = true;
      } else if (this._depthMesh && this._depthMesh.visible) {
        this._depthMesh.visible = false;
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
