/**
 * Verificador automático de invariantes de rendimiento VR (Olas 1–3 · 90–120 FPS en Quest).
 * Uso obligatorio para todos los agentes (z.ai / colaboradores) antes de abrir PR o hacer push:
 *   node scripts/check_perf_invariants.mjs
 *
 * Cero dependencias externas. Sale con código 0 si todo está intacto, o 1 con diagnóstico exacto.
 */
import fs from 'node:fs';
import path from 'node:path';

const errors = [];
const ok = [];

function check(cond, name, fixHint) {
  if (cond) ok.push(name);
  else errors.push(`FAIL [${name}]: ${fixHint}`);
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.test(e.name)) out.push(full);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. public/game.html
// ---------------------------------------------------------------------------
const gamePath = path.resolve('public/game.html');
const game = fs.readFileSync(gamePath, 'utf8');

const pointLights = (game.match(/new\s+THREE\.PointLight\s*\(/g) || []).length;
check(
  pointLights === 0,
  'game.html: 0 PointLights dinámicos',
  `Se detectaron ${pointLights} new THREE.PointLight(...). Usa HemisphereLight + AmbientLight + mallas emisivas (Ola 1/2).`
);

const ambLights = (game.match(/new\s+THREE\.AmbientLight\s*\(/g) || []).length;
check(
  ambLights >= 1,
  'game.html: AmbientLight omnidireccional activo',
  'Falta new THREE.AmbientLight(...) en buildScene() para iluminar paredes mate sin PointLights (Ola 2).'
);

check(
  /stencil:\s*false/.test(game),
  'game.html: WebGLRenderer con stencil: false',
  'Mantén stencil: false en new THREE.WebGLRenderer(...) para ahorrar GMEM on-chip en Adreno (Ola 3).'
);

check(
  /shadowMap\.autoUpdate\s*=\s*false/.test(game),
  'game.html: shadowMap.autoUpdate = false',
  'Las sombras deben hornearse estáticamente 1 sola vez (autoUpdate = false + _hornearSombras()).'
);

const onDemandMatch = game.match(/_sombrasOnDemand\(\)\s*\{([\s\S]*?)\}/);
check(
  Boolean(onDemandMatch && /^\s*return;\s*$/.test(onDemandMatch[1])),
  'game.html: _sombrasOnDemand() en no-op (0 shadow passes en rally)',
  'No re-hornees shadowMap cada frame durante el rally; usa _hornearSombras() solo en cambios estáticos.'
);

const castTrueLines = game
  .split(/\r?\n/)
  .map((l, idx) => ({ line: idx + 1, text: l.trim() }))
  .filter((x) => /\bcastShadow\s*=\s*true\b/.test(x.text));
const unexpectedCasters = castTrueLines.filter(
  (x) => !/^(top|leg|legsMesh|dir)\.castShadow\s*=\s*true\b/.test(x.text)
);
check(
  unexpectedCasters.length === 0,
  'game.html: castShadow=true solo en mesa estática y dirLight',
  `Objetos dinámicos con castShadow=true detectados: ${unexpectedCasters.map((x) => `L${x.line}: ${x.text}`).join(' | ')}. Solo top, legsMesh y dir pueden proyectar sombra.`
);

check(
  /quest3:\s*\{[^}]*scale:\s*1\.00?[^}]*fovea:\s*0\.25[^}]*rate:\s*90/.test(game) &&
    /gen:\s*\{[^}]*scale:\s*1\.00?[^}]*fovea:\s*0\.25[^}]*rate:\s*90/.test(game),
  'game.html: PERF_TIERS quest3/gen en 1.00 / FFR 0.25 / 90 Hz',
  'No subas scale por defecto ni capes gen a 72 Hz en PERF_TIERS (Ola 1).'
);

check(
  /quest2:\s*\{[^}]*scale:\s*0\.95[^}]*fovea:\s*0\.35[^}]*rate:\s*72/.test(game),
  'game.html: PERF_TIERS quest2 en 0.95 / FFR 0.35 / 72 Hz',
  'Conserva el perfil dedicado Quest 2 (0.95 / FFR 0.35 / 72 Hz) en PERF_TIERS.'
);

check(
  /foveaMax\(\)\s*\{[\s\S]*?this\.tier\s*===\s*'quest2'\s*\?\s*0\.45\s*:\s*0\.30/.test(game),
  'game.html: foveaMax() diferenciado Quest 2 (0.45) vs Quest 3/gen (0.30)',
  'Mantén foveaMax() en 0.45 solo para Quest 2 (Fresnel) y 0.30 para Quest 3/gen.'
);

for (const field of ['xrActualHz', 'xrTargetHz', 'cpuMs', 'calls', 'tris', 'scale', 'fovea', 'tier']) {
  check(
    new RegExp(`\\b${field}\\s*:`).test(game),
    `game.html: vr_ping reporta ${field}`,
    `Falta el campo ${field} en la micro-telemetría de vr_ping (Ola 1).`
  );
}

check(
  /const ceil = new THREE\.Mesh\(\s*new THREE\.PlaneGeometry\([^)]*\),\s*new THREE\.MeshBasicMaterial/.test(game) &&
    /const ceilMat = new THREE\.MeshBasicMaterial/.test(game),
  'game.html: techos de sala y Hall en MeshBasicMaterial',
  'Los techos deben usar MeshBasicMaterial para conservar el 100 % de techo.jpg sin PointLights (Ola 2).'
);

check(
  /const floorMat = new THREE\.MeshLambertMaterial/.test(game) &&
    /wallMats\s*=\s*\[0,\s*1,\s*2,\s*3\]\.map\(\(\)\s*=>\s*new THREE\.MeshLambertMaterial/.test(game),
  'game.html: suelo y paredes mate en MeshLambertMaterial',
  'Paredes y suelo mate de sala deben usar MeshLambertMaterial (Ola 1).'
);

check(
  /function mergeStaticGeos\s*\(/.test(game) &&
    /function freezeStatic\s*\(/.test(game) &&
    (game.match(/mergeStaticGeos\(/g) || []).length >= 7,
  'game.html: fusión de geometría estática y freezeStatic activos',
  'Conserva mergeStaticGeos() y freezeStatic() en sala/mesa/Hall (Ola 3).'
);

check(
  /let texGen = 0;/.test(game) && /if \(sig === lastSig\) return;/.test(game),
  'game.html: dirty-check en champRoom.update()',
  'Mantén el dirty-check (texGen + lastSig) en createChampRoom y recuerda incrementar texGen++ al cargar texturas nuevas.'
);

check(
  /new THREE\.SphereGeometry\(DIMS\.ballRadius,\s*24,\s*16\)/.test(game),
  'game.html: geometría de bola optimizada (24×16)',
  'No vuelvas a subir SphereGeometry(DIMS.ballRadius, ...) a 48×32 (Ola 2).'
);

check(
  (game.match(/Math\.min\(4,\s*game\.renderer\.capabilities\.getMaxAnisotropy\(\)/g) || []).length >= 2,
  'game.html: anisotropía de sala/decorado acotada a 4×',
  'Mantén maxAniso = Math.min(4, ...) en createChampDecor y createChampRoom (Ola 2).'
);

// ---------------------------------------------------------------------------
// 2. public/modules/avatar_ik.js y src/game/modules/avatar_ik.js
// ---------------------------------------------------------------------------
for (const rel of ['public/modules/avatar_ik.js', 'src/game/modules/avatar_ik.js']) {
  const src = fs.readFileSync(path.resolve(rel), 'utf8');
  const fadeBlock = src.match(/function applyLowerBodyFadeShader[\s\S]*?customProgramCacheKey/);
  check(
    Boolean(fadeBlock && !/\bdiscard\b/.test(fadeBlock[0])),
    `${rel}: sin discard en applyLowerBodyFadeShader`,
    `No uses discard en el shader del avatar en ${rel} (rompe Early-Z en Adreno, Ola 1).`
  );
  check(
    !/obj\.castShadow\s*=\s*true/.test(src) && !/obj\.receiveShadow\s*=\s*true/.test(src),
    `${rel}: avatar 3D sin castShadow/receiveShadow`,
    `Mantén obj.castShadow = false y obj.receiveShadow = false en ${rel} (Ola 1).`
  );
  check(
    /function downscaleAvatarTexture\s*\(/.test(src) && /function updateBoneChain\s*\(/.test(src),
    `${rel}: downscaleAvatarTexture y updateBoneChain activos`,
    `Conserva downscaleAvatarTexture y updateBoneChain en ${rel} (Ola 1).`
  );
  check(
    /const maxPasses\s*=/.test(src),
    `${rel}: pasadas IK adaptativas en _mcImpactReach`,
    `Conserva maxPasses adaptativo (2 fuera de impacto, 5 en impacto) en ${rel} (Ola 2).`
  );
  check(
    /secondaryTexMaxSize/.test(src) && /\bisLowCpu\b/.test(src),
    `${rel}: perfil Quest 2 (secondaryTexMaxSize + isLowCpu) activo`,
    `Conserva secondaryTexMaxSize (512 px mapas PBR secundarios) e isLowCpu en ${rel}.`
  );
}

// ---------------------------------------------------------------------------
// 2.5 Estándares AAA-1 (IBL dinámico, Hero PBR, Audio 3D + SON7/SON8, Háptica)
// ---------------------------------------------------------------------------
check(
  /const ARENA_IBL_PRESETS\s*=/.test(game) &&
    /\bsetArenaEnvironment\s*\(/.test(game) &&
    !/new\s+RoomEnvironment\s*\(/.test(game),
  'game.html: IBL/PMREM dinámico por sala (sin RoomEnvironment estático)',
  'Usa ARENA_IBL_PRESETS + setArenaEnvironment() (LRU ≤ 4) en lugar de new RoomEnvironment() (AAA-1).'
);

check(
  /function getTableMicroGrainTex\s*\(/.test(game) &&
    /function getPaddleRubberTex\s*\(/.test(game) &&
    /\b_spinCrossTmp\b/.test(game) &&
    /\b_headRightX\b/.test(game) &&
    /\b_hapTailTimer\b/.test(game) &&
    /\bbrushTailDelayMs\b/.test(game),
  'game.html: Hero PBR mesa/pala/bola, spin cromático, paneo 6DOF y háptica diferencial',
  'Conserva getTableMicroGrainTex, getPaddleRubberTex, _spinCrossTmp, _headRightX, _hapTailTimer y brushTailDelayMs (AAA-1).'
);

for (const rel of ['public/modules/audio_engine.js', 'src/game/modules/audio_engine.js']) {
  const src = fs.readFileSync(path.resolve(rel), 'utf8');
  check(
    /const ARENA_ACOUSTICS\s*=/.test(src) &&
      /\bsetArenaAcoustics\s*\(/.test(src) &&
      /\b_revConvolver\b/.test(src),
    `${rel}: acústica espacial por sala (ARENA_ACOUSTICS + ConvolverNode)`,
    `Conserva ARENA_ACOUSTICS, setArenaAcoustics y _revConvolver paralelo en ${rel} (AAA-1).`
  );
  const resetBlock = src.match(/_resetPools\(\)\s*\{([\s\S]*?)resetAudioState\(\)/);
  check(
    Boolean(resetBlock && /_revIRCache\s*=\s*null/.test(resetBlock[1]) && /_revActiveKey\s*=\s*''/.test(resetBlock[1])),
    `${rel}: limpieza de caché reverb en _resetPools()`,
    `Limpia this._revIRCache = null y this._revActiveKey = '' dentro de _resetPools() en ${rel} (AAA-1 / SON7).`
  );
}

for (const mod of ['avatar_ik.js', 'audio_engine.js', 'xr_native.js', 'club_social.js']) {
  const pubBuf = fs.readFileSync(path.resolve('public/modules', mod));
  const srcBuf = fs.readFileSync(path.resolve('src/game/modules', mod));
  check(
    pubBuf.equals(srcBuf),
    `paridad byte a byte: src/game/modules/${mod} === public/modules/${mod}`,
    `src/game/modules/${mod} y public/modules/${mod} han divergido. Sincronízalos byte a byte.`
  );
}

// ---------------------------------------------------------------------------
// 2.6 Estándares AAA-2 (Baked Vertex AO, Apoyo de Mesa, Zero-GC, Assets Globales)
// ---------------------------------------------------------------------------
check(
  /function bakeSurfaceAO\s*\(/.test(game) &&
    /const floorMat = new THREE\.MeshLambertMaterial\(\{[^}]*vertexColors:\s*true/.test(game) &&
    /const ceilMat = new THREE\.MeshBasicMaterial\(\{[^}]*vertexColors:\s*true/.test(game) &&
    /function getTableFloorAOTex\s*\(/.test(game) &&
    /ppTableFloorAO/.test(game) &&
    /\b_finCabTmp\b/.test(game),
  'game.html: baked vertex AO, sombra de contacto mesa y Zero-GC _finAncla',
  'Conserva bakeSurfaceAO, vertexColors: true en sala/hall, getTableFloorAOTex/ppTableFloorAO y _finCabTmp (AAA-2).'
);

// ---------------------------------------------------------------------------
// 2.7 Estándares AAA-3 (Sprites radiales VFX, Ondas de bote, Nitidez UI 3D)
// ---------------------------------------------------------------------------
check(
  /function getSoftGlowSpriteTex\s*\(/.test(game) &&
    /function getSoftSmokeSpriteTex\s*\(/.test(game) &&
    /function getBounceRippleTex\s*\(/.test(game) &&
    /map:\s*getSoftGlowSpriteTex\(\)/.test(game) &&
    /getSoftSmokeSpriteTex\(\)/.test(game) &&
    /\b_fmPosTmp\b/.test(game),
  'game.html: sprites radiales VFX, ondas de bote suaves y _fmPosTmp Zero-GC',
  'Conserva getSoftGlowSpriteTex, getSoftSmokeSpriteTex, getBounceRippleTex y _fmPosTmp en flashMarker (AAA-3).'
);

// ---------------------------------------------------------------------------
// 2.8 Estándares AAA-4 (Ribbon 3D, createImageBitmap, PBR <= 32, Haces)
// ---------------------------------------------------------------------------
const stdMatCount = (game.match(/new\s+THREE\.MeshStandardMaterial/g) || []).length;
check(
  /function getRibbonSoftTex\s*\(/.test(game) &&
    /function loadTextureAsync\s*\(/.test(game) &&
    /\bcreateImageBitmap\b/.test(game) &&
    /function getLightShaftTex\s*\(/.test(game) &&
    /ppLightShafts/.test(game),
  'game.html: Ribbon 3D, createImageBitmap off-thread y haces cenitales',
  'Conserva getRibbonSoftTex, loadTextureAsync (createImageBitmap), getLightShaftTex y ppLightShafts (AAA-4).'
);
check(
  stdMatCount <= 32,
  `game.html: disciplina PBR (MeshStandardMaterial ${stdMatCount} <= 32)`,
  `Se detectaron ${stdMatCount} new THREE.MeshStandardMaterial (> 32). Usa MeshLambertMaterial en decorados de halls/salas (AAA-4).`
);

// ---------------------------------------------------------------------------
// 2.9 Estándares AAA-5 (compileAsync, Cross-Ribbon, Chispas 1-DC, Impact Rings, 100% off-thread, Early-Z)
// ---------------------------------------------------------------------------
const compileDirectCalls = (game.match(/renderer\.compile\s*\(/g) || []).length;
check(
  /function compileSceneAsync\s*\(/.test(game) &&
    /\brenderer\.compileAsync\b/.test(game) &&
    compileDirectCalls === 1,
  `game.html: compileSceneAsync paralelo (renderer.compile directo = ${compileDirectCalls})`,
  `Usa compileSceneAsync() en lugar de renderer.compile(...) directo (actualmente ${compileDirectCalls}, esperado 1 solo fallback dentro de compileSceneAsync) (AAA-5).`
);

check(
  /posBuf\s*=\s*new\s+Float32Array\(TRAIL_N\s*\*\s*4\s*\*\s*3\)/.test(game) &&
    /indices\s*=\s*new\s+Uint16Array\(\(TRAIL_N\s*-\s*1\)\s*\*\s*12\)/.test(game),
  'game.html: estela Cross-Ribbon 3D estereoscópica (1 draw call)',
  'Conserva el perfil en cruz (TRAIL_N * 4 * 3 y (TRAIL_N - 1) * 12) en createBall() (AAA-5).'
);

const chispasBlock = game.match(/function createChispas\s*\([\s\S]*?^}/m);
check(
  Boolean(
    chispasBlock &&
      (chispasBlock[0].match(/new\s+THREE\.Points\s*\(/g) || []).length === 1 &&
      /vertexColors:\s*true/.test(chispasBlock[0]) &&
      /\bclear\s*\(\s*\)/.test(chispasBlock[0])
  ),
  'game.html: createChispas consolidado en 1 draw call con clear()',
  'Mantén createChispas() con 1 único THREE.Points, vertexColors: true y método clear() (AAA-5).'
);

check(
  /function createPaddleHitRings\s*\(/.test(game) &&
    /\b_flashPaddleHit\s*\(/.test(game),
  'game.html: ondas de impacto en pala (createPaddleHitRings + _flashPaddleHit)',
  'Conserva createPaddleHitRings() y _flashPaddleHit() orientados por velocidad y spin (AAA-5).'
);

const directTexLoaders = (game.match(/new\s+THREE\.TextureLoader\s*\(\s*\)\.load\s*\(/g) || []).length;
check(
  directTexLoaders === 0,
  'game.html: cobertura 100 % loadTextureAsync (0 TextureLoader().load directos)',
  `Se detectaron ${directTexLoaders} llamadas directas a new THREE.TextureLoader().load(...). Usa loadTextureAsync() (AAA-5).`
);

const rivalBlock = game.match(/function createAvatarRival\s*\([\s\S]*?const torsoG\s*=/);
const obcCount = (game.match(/\.onBeforeCompile\s*=/g) || []).length;
const cacheKeyCount = (game.match(/\.customProgramCacheKey\s*=/g) || []).length;
check(
  Boolean(
    rivalBlock &&
      !/\bdiscard\b/.test(rivalBlock[0]) &&
      obcCount > 0 &&
      cacheKeyCount >= obcCount
  ),
  `game.html: Early-Z sin discard en createAvatarRival + customProgramCacheKey (${cacheKeyCount}/${obcCount})`,
  'Elimina discard en torsoMat de createAvatarRival() y define customProgramCacheKey en cada onBeforeCompile (AAA-5).'
);

// ---------------------------------------------------------------------------
// 2.10 Estándares AAA-6 (Early-Z bola/red, Chasis 0-DC, Sombra 2x, Motas, firma loadTextureAsync)
// ---------------------------------------------------------------------------
const blobBlock = game.match(/function createBlobShadow\s*\([\s\S]*?^}/m);
check(
  Boolean(
    blobBlock &&
      /new\s+THREE\.PlaneGeometry\s*\(/.test(blobBlock[0]) &&
      !/\bdiscard\b/.test(blobBlock[0])
  ),
  'game.html: createBlobShadow en PlaneGeometry sin discard (Early-Z)',
  'Usa PlaneGeometry(0.10, 0.10) y elimina discard en createBlobShadow() (AAA-6).'
);

const netBlock = game.match(/netTex\.repeat\.set[\s\S]*?ppTableNet/);
check(
  Boolean(
    netBlock &&
      /netTex\.anisotropy\s*=\s*[2-9]/.test(netBlock[0]) &&
      !/\balphaTest\b/.test(netBlock[0]) &&
      /depthWrite:\s*false/.test(netBlock[0])
  ),
  'game.html: red con anisotropía >= 2 y sin alphaTest (Early-Z)',
  'Mantén netTex.anisotropy = 4 y depthWrite: false sin alphaTest en netMesh (AAA-6).'
);

check(
  /dir\.shadow\.camera\.left\s*=\s*-2\.1/.test(game) &&
    /dir\.shadow\.normalBias\s*=/.test(game),
  'game.html: frustum de sombra horneada ajustado (±2.1 + normalBias)',
  'Conserva dir.shadow.camera.left/right/top/bottom = ±2.1 y dir.shadow.normalBias en buildScene() (AAA-6).'
);

check(
  /function createArenaMotes\s*\(/.test(game) &&
    /ppArenaMotes/.test(game) &&
    /ud\.motes\.visible\s*=/.test(game),
  'game.html: motas volumétricas ppArenaMotes con apagado Quest 2/maxFluidez/MR',
  'Conserva createArenaMotes() y el control de visibilidad ud.motes.visible en applyTheme() (AAA-6).'
);

let badLoadTex = 0;
let _ltPos = 0;
while ((_ltPos = game.indexOf('loadTextureAsync(', _ltPos)) !== -1) {
  const _ltSnip = game.slice(_ltPos, _ltPos + 1400);
  const _ltEnd = _ltSnip.indexOf(');');
  const _ltCall = _ltEnd >= 0 ? _ltSnip.slice(0, _ltEnd + 2) : _ltSnip;
  if (/\},\s*undefined\s*,\s*\(\)\s*=>/.test(_ltCall)) badLoadTex++;
  _ltPos += 17;
}
check(
  badLoadTex === 0,
  'game.html: firma exacta de 5 args en loadTextureAsync (0 ", undefined, () =>")',
  `Se detectaron ${badLoadTex} llamadas a loadTextureAsync con onProgress undefined sobrante (AAA-6).`
);

// ---------------------------------------------------------------------------
// 2.11 Estándares AAA-7 (KTX2/ASTC, Meshopt, XR Layers, Arenas Lightmapped, MR Quest 3)
// ---------------------------------------------------------------------------
const vendoredFiles = [
  'public/vendor/three/addons/loaders/KTX2Loader.js',
  'public/vendor/three/addons/libs/basis/basis_transcoder.js',
  'public/vendor/three/addons/libs/basis/basis_transcoder.wasm',
  'public/vendor/three/addons/libs/meshopt_decoder.module.js',
  'public/vendor/three/addons/utils/WorkerPool.js',
  'public/vendor/three/addons/libs/ktx-parse.module.js',
  'public/vendor/three/addons/libs/zstddec.module.js',
];
for (const rel of vendoredFiles) {
  check(
    fs.existsSync(path.resolve(rel)),
    `vendor AAA-7: ${rel}`,
    `Falta el archivo vendored ${rel} requerido para KTX2/ASTC y Meshopt (AAA-7).`
  );
}

const ktxSrc = fs.readFileSync(path.resolve('public/vendor/three/addons/loaders/KTX2Loader.js'), 'utf8');
check(
  !/\b(R11_EAC_Format|SIGNED_R11_EAC_Format|RG11_EAC_Format|SIGNED_RG11_EAC_Format|UnsignedInt101111Type|DisplayP3ColorSpace)\b/.test(ktxSrc),
  'vendor AAA-7: KTX2Loader.js compatible con Three.js r170',
  'KTX2Loader.js importa símbolos post-r170 incompatibles con public/vendor/three/build/three.module.js.'
);

const xrNativeSrc = fs.readFileSync(path.resolve('public/modules/xr_native.js'), 'utf8');
for (const sym of ['export class XRNativeRuntime', 'export function createOptimizedGLTFLoader', 'export function initKTX2Support', 'export function loadKTX2Texture', 'export function loadKTX2Manifest', 'export function resolveKTX2Url', 'export function prepareBakedArenaScene']) {
  check(
    xrNativeSrc.includes(sym),
    `xr_native.js: exporta ${sym.replace('export ', '')}`,
    `Falta ${sym} en public/modules/xr_native.js (AAA-7).`
  );
}

const directGltf = (game.match(/new\s+GLTFLoader\s*\(/g) || []).length;
check(
  directGltf === 0,
  'game.html: 0 new GLTFLoader() directos (100 % createOptimizedGLTFLoader)',
  `Se detectaron ${directGltf} llamadas directas a new GLTFLoader(). Usa createOptimizedGLTFLoader() de ./modules/xr_native.js (AAA-7).`
);

check(
  /from\s+['"]\.\/modules\/xr_native\.js['"]/.test(game) &&
    /\.ktx2/.test(game) &&
    /\bresolveKTX2Url\s*\(/.test(game) &&
    /\barenaGlb\b/.test(game) &&
    /\bprepareBakedArenaScene\s*\(/.test(game) &&
    /\brequestSessionWithFallbacks\s*\(/.test(game) &&
    /\bsetPassthroughState\s*\(/.test(game) &&
    /\bbtn_mrocc\b/.test(game),
  'game.html: integración AAA-7/7C (xr_native, .ktx2, resolveKTX2Url, arenaGlb, fallbacks, mrocc)',
  'Conserva la integración de xr_native.js y la compuerta/toggle mrocc en public/game.html (AAA-7/7C).'
);

check(
  xrNativeSrc.includes('_installDepthGate') &&
    xrNativeSrc.includes('setPassthroughState') &&
    xrNativeSrc.includes('ppSoftMrOcclusion') &&
    xrNativeSrc.includes('export const MR_OCCLUSION_RENDER_ORDER = 68.5;') &&
    xrNativeSrc.includes('mesh.renderOrder = MR_OCCLUSION_RENDER_ORDER;') &&
    !/ppSoftMrOcclusion[\s\S]{0,160}renderOrder\s*=\s*9999/.test(xrNativeSrc) &&
    xrNativeSrc.includes('wantDepth = false') &&
    xrNativeSrc.includes("this.ver = 'AAA7E'") &&
    xrNativeSrc.includes('float d[17]'),
  'xr_native.js: AAA-7E depth-sensing bajo demanda, oclusión 17-tap en 68.5 (UI nunca ocluida)',
  'Conserva MR_OCCLUSION_RENDER_ORDER=68.5, wantDepth=false, this.ver=AAA7E, _installDepthGate, setPassthroughState y float d[17] en xr_native.js.'
);

check(
  game.includes("this.xrNative.ver !== 'AAA7E'") &&
    game.includes("this.xrNative.ver === 'AAA7E'") &&
    /mesh\.renderOrder = 9992;[\s\S]{0,320}group\.renderOrder = 0;/.test(game) &&
    /plane\.renderOrder = 9990;/.test(game) &&
    (game.match(/mesh\.renderOrder = 9991;/g) || []).length >= 2,
  'game.html: AAA-7E escudo y UI interactiva en renderOrder >= 69 (groupOrder = 0)',
  'Mantén el escudo AAA7E y los paneles interactivos (fanfareBanner 9992, calibPanel 9990, música/voz 9991) por encima de 68.5 con groupOrder=0.'
);

for (const field of ['xrLayers', 'astc', 'ktx2', 'meshopt', 'mrDepth']) {
  check(
    new RegExp(`\\b${field}\\s*:`).test(game),
    `game.html: vr_ping reporta ${field}`,
    `Falta el campo ${field} en la telemetría AAA-7 de vr_ping.`
  );
}

check(
  fs.existsSync(path.resolve('docs/WEBXR_NATIVE_GUIDE.md')) &&
    fs.existsSync(path.resolve('scripts/build_ktx2_assets.mjs')),
  'docs/WEBXR_NATIVE_GUIDE.md y scripts/build_ktx2_assets.mjs presentes',
  'Mantén la guía oficial AAA-7 y el conversor batch KTX2 en el repositorio.'
);

const swSrc = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
check(
  swSrc.includes("'./modules/xr_native.js'") &&
    swSrc.includes("'./modules/club_social.js'") &&
    swSrc.includes("'./assets/ktx2_manifest.json'") &&
    /\/\\\/modules\\\/.*redPrimero/.test(swSrc.replace(/\r?\n/g, ' ')),
  'sw.js: precachea xr_native.js/club_social.js/ktx2_manifest.json y sirve /modules/ en redPrimero',
  'Mantén ./modules/xr_native.js, ./modules/club_social.js y ./assets/ktx2_manifest.json en SHELL y /modules/*.js por redPrimero (AAA-7D/CLUB2).'
);

const clubSocialSrc = fs.readFileSync(path.resolve('public/modules/club_social.js'), 'utf8');
const clubSocialCode = clubSocialSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
check(
  clubSocialSrc.includes('export const CLUB_MAX_MEMBERS = 10;') &&
    clubSocialSrc.includes('export class ClubSocialScene') &&
    clubSocialSrc.includes('createOptimizedGLTFLoader') &&
    clubSocialSrc.includes('prepareBakedArenaScene') &&
    !/new\s+GLTFLoader\s*\(/.test(clubSocialCode) &&
    !/new\s+THREE\.(PointLight|SpotLight)\s*\(/.test(clubSocialCode),
  'club_social.js: CLUB2 cumple AAA-7 (createOptimizedGLTFLoader, prepareBakedArenaScene, 0 luces dinámicas, máx 10)',
  'Conserva CLUB_MAX_MEMBERS=10, ClubSocialScene, createOptimizedGLTFLoader, prepareBakedArenaScene y 0 PointLight/SpotLight en club_social.js.'
);

const ktxManifestPath = path.resolve('public/assets/ktx2_manifest.json');
let ktxManifestOk = false;
let ktxManifestMsg = 'Falta public/assets/ktx2_manifest.json. Ejecuta: node scripts/build_ktx2_assets.mjs --apply';
if (fs.existsSync(ktxManifestPath)) {
  try {
    const mf = JSON.parse(fs.readFileSync(ktxManifestPath, 'utf8'));
    if (mf && Array.isArray(mf.files) && mf.count > 0 && mf.count === mf.files.length) {
      const missingKtx = mf.files.filter((rel) => {
        const ktxRel = rel.replace(/\.(jpe?g|png)$/i, '.ktx2');
        return !fs.existsSync(path.resolve('public', ktxRel));
      });
      if (missingKtx.length === 0) {
        ktxManifestOk = true;
      } else {
        ktxManifestMsg = `Faltan ${missingKtx.length} ficheros .ktx2 referenciados en ktx2_manifest.json (ej. ${missingKtx[0]}).`;
      }
    } else {
      ktxManifestMsg = 'public/assets/ktx2_manifest.json tiene formato inválido o count === 0.';
    }
  } catch (e) {
    ktxManifestMsg = `public/assets/ktx2_manifest.json no es JSON válido: ${e.message}`;
  }
}
check(
  ktxManifestOk,
  'assets KTX2: public/assets/ktx2_manifest.json válido y 100 % de .ktx2 presentes',
  ktxManifestMsg
);

// ---------------------------------------------------------------------------
// 3. Presupuesto de tamaño de assets en disco
// ---------------------------------------------------------------------------
const MAX_GLB_BYTES = Math.round(2.5 * 1024 * 1024);
for (const dir of ['public/assets/avatares', 'public/championships']) {
  for (const f of walkFiles(path.resolve(dir), /\.glb$/i)) {
    const sz = fs.statSync(f).size;
    const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
    const hint = dir.includes('championships') ? 'node scripts/opt_champ_assets.mjs' : 'node scripts/opt_avatar_glbs.mjs';
    check(
      sz <= MAX_GLB_BYTES,
      `asset ${rel} <= 2.5 MB`,
      `${rel} pesa ${(sz / 1048576).toFixed(2)} MB (> 2.5 MB). Ejecuta: ${hint}`
    );
  }
}

const MAX_UI_PNG_BYTES = Math.round(1.5 * 1024 * 1024);
for (const dir of ['public/assets/ui', 'public/championships']) {
  for (const f of walkFiles(path.resolve(dir), /\.png$/i)) {
    const sz = fs.statSync(f).size;
    const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
    check(
      sz <= MAX_UI_PNG_BYTES,
      `asset ${rel} <= 1.5 MB`,
      `${rel} pesa ${(sz / 1048576).toFixed(2)} MB (> 1.5 MB). Ejecuta: node scripts/opt_champ_assets.mjs`
    );
  }
}

const MAX_ROOM_JPG_BYTES = 650 * 1024;
for (const dir of ['public/assets/hall', 'public/assets/partido', 'public/championships']) {
  for (const f of walkFiles(path.resolve(dir), /\.jpe?g$/i)) {
    const sz = fs.statSync(f).size;
    const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
    const hint = dir.includes('championships') ? 'node scripts/opt_champ_assets.mjs' : 'node scripts/opt_scene_assets.mjs';
    check(
      sz <= MAX_ROOM_JPG_BYTES,
      `asset ${rel} <= 650 KB`,
      `${rel} pesa ${(sz / 1024).toFixed(0)} KB (> 650 KB). Ejecuta: ${hint}`
    );
  }
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
if (errors.length > 0) {
  console.error(`\n❌ PERF INVARIANTS FAILED (${errors.length} fallo(s), ${ok.length} OK):\n`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
} else {
  console.log(`✅ PERF INVARIANTS PASS: ${ok.length}/${ok.length} comprobaciones OK (Olas 1–3 + Quest 2 + AAA-1..7 intactas).`);
}
