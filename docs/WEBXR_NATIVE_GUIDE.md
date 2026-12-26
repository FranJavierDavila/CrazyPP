# CRAZYPP · Guía Oficial de Plataforma WebXR Nativa (AAA-7)

> **Audiencia:** Todos los agentes (`z.ai`, Antigravity, colaboradores humanos) que trabajen en el cliente VR de CrazyPP (`public/` y `src/game/`).  
> **Objetivo:** Exprimir WebXR en **Meta Quest 3 y Quest 2** para competir de tú a tú con apps nativas (Unity/Unreal/OpenXR) sin romper los **90–120 FPS**, ni la compatibilidad con visores antiguos, ni el motor físico (`PAL1`).

---

## 1. Mapa del stack nativo AAA-7

| Pieza | Ruta | Rol |
| --- | --- | --- |
| **Runtime nativo unificado** | `public/modules/xr_native.js` *(espejo byte a byte en `src/game/modules/xr_native.js`)* | KTX2/ASTC, Meshopt, Arenas 3D lightmapped, negociación WebXR Layers + MR Quest 3, `XRQuadLayer` y telemetría. |
| **KTX2Loader (adaptado r170)** | `public/vendor/three/addons/loaders/KTX2Loader.js` | Carga texturas `.ktx2` comprimidas nativas en GPU (`ASTC` en Adreno Quest, `ETC2`, `BC7`). |
| **Transcoder Basis WASM** | `public/vendor/three/addons/libs/basis/basis_transcoder.{js,wasm}` | Transcodificación off-thread (`WorkerPool.js`, `ktx-parse.module.js`, `zstddec.module.js`). |
| **Decodificador Meshopt** | `public/vendor/three/addons/libs/meshopt_decoder.module.js` | Descompresión rápida (`< 5 ms` WASM) de GLBs con `EXT_meshopt_compression`. |
| **Conversor batch KTX2** | `scripts/build_ktx2_assets.mjs` | Convierte JPG/PNG de salas/halls/campeonatos a `.ktx2` (ETC1S / UASTC+Zstd). |
| **Verificador automático** | `scripts/check_perf_invariants.mjs` | Comprueba paridad, invariantes Olas 1–3 y estándares AAA-1..7. |

### Variables globales de diagnóstico y kill-switches en vivo
- **`window.__PP_XR_CAPS`** (solo lectura, publicado por `xr_native.js`):
  `{ initialized, ktx2, meshopt, astc, etc2, bc7, multiview, xrLayers, mrDepth, mrPlanes, mrMeshes, mrPlaneCount, mrMeshCount }`.
- **`window.__PP_XR_NATIVE`** (kill-switches modificables en consola/gafas sin rebuild):
  - `layers: 1` → habilita `XRProjectionLayer` / `XRQuadLayer`.
  - `mrDepth: 1` → solicita `depth-sensing` en `immersive-ar`.
  - `mrPlanes: 1` → solicita `plane-detection` y `mesh-detection` en `immersive-ar`.
  - `mrOcclusion: 0` → activa la malla de oclusión real del salón (`depthSensingMesh`) en Passthrough. *(Desactivada por defecto hasta validar visualmente en Quest 3).*
- **Telemetría en `vr_ping` (`/admin/telemetry`):** reporta `xrLayers`, `astc`, `ktx2`, `meshopt` y `mrDepth` (`0` o `1`) junto con `xrActualHz`, `xrTargetHz`, `cpuMs`, `calls`, `tris`, `scale`, `fovea` y `tier`.

---

## 2. Pipeline KTX2 / Basis Universal (ASTC en Meta Quest)

Las texturas JPG/PNG se descomprimen a **RGBA8** en la VRAM del chip Adreno (~21 MB por textura 2048² con mipmaps). Con **KTX2 + ASTC**, la textura permanece comprimida en GPU (**6×–8× menos VRAM y ancho de banda**).

### Reglas de compresión
- **JPG opacos** (paredes, suelos, techos de salas/halls/campeonatos): **ETC1S / Basis-LZ** (`isUASTC: false`, `qualityLevel: 180`, `generateMipmap: true`, sRGB). Tamaño mínimo en red y carga ultrarrápida.
- **PNG con alfa y mapas de datos** (`arcano.png`, `candado.png`, `decor/*.png`, `insignia.png`, `lightmap`, `normal`, `roughness`, `ao`): **UASTC + Zstd** (`isUASTC: true`, `needSupercompression: true`, `uastcLDRQualityLevel: 2`, `generateMipmap: true`). Sin artefactos de bloque en bordes alfa ni gradientes de luz.
- **Orientación vertical (`flipY`):** `build_ktx2_assets.mjs` hornea el volteo OpenGL (`isYFlip: true` en `ktx2-encoder`, `.flip()` en `sharp` para CLI), así que `loadKTX2Texture()` fija siempre `tex.flipY = false`.

### Cómo generar `.ktx2` y `ktx2_manifest.json` (sin instalar `KTX-Software`)
`scripts/build_ktx2_assets.mjs` usa **motor dual**: `ktx2-encoder` + `sharp` (Node.js WASM, no requiere `KTX-Software`) y soporte opcional para CLI nativo `ktx` / `toktx` o ruta `KTX2_ENCODER_PATH`:
```bash
# 1. Revisar candidatos 3D (dry-run, no modifica nada)
node scripts/build_ktx2_assets.mjs --check

# 2. Convertir todas las texturas 3D nuevas/modificadas y regenerar el manifiesto
node scripts/build_ktx2_assets.mjs --apply
```
*(Si `ktx2-encoder` no está en `node_modules` de la raíz, puedes apuntar `KTX2_ENCODER_PATH` a su `dist/node/index.js` o instalar `KTX-Software`.)*

### Enrutamiento automático Zero-404 (`ktx2_manifest.json` + `resolveKTX2Url`)
- Al iniciar en un dispositivo con soporte WebGL de texturas comprimidas (`astc`, `bc7` o `etc2`), `initKTX2Support()` carga `./assets/ktx2_manifest.json` (precacheado en `sw.js`).
- `loadTextureAsync()` consulta `resolveKTX2Url(url)`:
  - Solo pide el `.ktx2` si está listado en el manifiesto (0 peticiones 404).
  - Si falla la red o la transcodificación, cae de forma 100 % transparente al `.jpg`/`.png` original (`loadFallback()`).
- **Kill-switch en caliente:** `window.__PP_XR_NATIVE.ktx2Auto = 0` vuelve al instante a JPG/PNG.
- **PROHIBIDO** usar `new THREE.TextureLoader().load(...)` directo.

---

## 3. Pipeline Meshopt (`EXT_meshopt_compression`)

**PROHIBIDO** instanciar `new GLTFLoader()` directamente en `public/game.html`. Usa siempre:
```js
import { createOptimizedGLTFLoader } from './modules/xr_native.js';
const loader = createOptimizedGLTFLoader(this.renderer);
```
Esto adjunta automáticamente **`MeshoptDecoder`** y el singleton **`KTX2Loader`** (`KHR_texture_basisu`).

Para comprimir cualquier `.glb` nuevo (avatares, palas, accesorios o arenas 3D) antes de subirlo:
```bash
npx @gltf-transform/cli optimize entrada.glb salida.glb --compress meshopt --texture-compress ktx2
```
Presupuestos obligatorios:
- Avatares en `public/assets/avatares/*.glb`: **≤ 2,5 MB**.
- Arenas 3D lightmapped de campeonato: **≤ 3,5 MB**, **≤ 40 000 triángulos**, **≤ 25 draw calls**.

---

## 4. Pipeline de Arenas 3D Lightmapped desde Blender (Cycles)

El salto visual de "juego web" a "app AAA de tienda" (*Red Matter 2*, *Eleven Table Tennis*) consiste en sustituir los planos de 6 caras por **geometría 3D ligera con iluminación global horneada en Blender**:

1. **Modelado:**
   - Respetar el volumen de juego (`X ∈ [-3.05, 3.05]`, `Y ∈ [0, 2.85]`, `Z ∈ [-3.95, 3.95]`, mesa centrada en `DIMS.tableCenterZ`).
   - Fusionar materiales estáticos por atlas; objetivo **≤ 25 draw calls** y **≤ 40k tris**.
2. **Horneado (Blender Cycles):**
   - Crear segundo canal UV (`UVMap.001` → `UV2` en glTF) **sin solapamientos** (`Smart UV Project` con margen).
   - Hornear **Diffuse (Direct + Indirect)** sin `Color` sobre textura `2048×2048` (o `1024×1024` en Quest 2).
   - Exportar en **glTF 2.0 Binary (`.glb`)** sin luces puntuales ni cámaras.
   - Comprimir con `meshopt` + `ktx2` (UASTC para el `lightMap`).
3. **Integración en CrazyPP (cero cambios en `game.html`):**
   - En el manifiesto/módulo del campeonato (`mod.room`), declarar:
     ```js
     room: {
       arenaGlb: 'assets/arena.glb',
       lightMapIntensity: 1.0,
       // floor/ceil/left/right/back/front siguen sirviendo como fallback automatico
     }
     ```
   - `createChampRoom()` detecta `cfg.arenaGlb`, lo carga vía `createOptimizedGLTFLoader()`, lo sanea con `prepareBakedArenaScene()` (elimina `PointLight`/`SpotLight`, apaga sombras dinámicas, congela matrices y acota anisotropía a `≤ 4`) y oculta automáticamente las 6 caras planas al montarse.

---

## 5. WebXR Layers API (`XRProjectionLayer` + `XRQuadLayer`)

Three.js r170 activa automáticamente `XRProjectionLayer` cuando la sesión incluye `'layers'` en `optionalFeatures`. Para paneles de texto ultranitidos (marcador, HUD, menús curvos) que el compositor de Quest dibuja **directamente a resolución nativa del panel** (esquivando foveación y doble re-muestreo):

```js
// Promover un canvas 2D a capa nativa del compositor (retorna null si no hay soporte)
const handle = game.xrNative.createQuadLayer(canvas, {
  position: { x: 0, y: 2.08, z: -2.4 },
  quaternion: { x: 0, y: 0, z: 0, w: 1 },
  width: 3.54,
  height: 0.85,
});

// Cuando cambie el canvas:
game.xrNative.syncQuadCanvas(handle);

// Si se mueve el panel:
game.xrNative.updateQuadPose(handle, pos, quat, w, h);
```

**Reglas de seguridad obligatorias:**
1. Mantener **siempre** el mesh fallback 3D si `createQuadLayer()` devuelve `null` (escritorio, Quest antiguo, `layers: 0`).
2. `onSessionEnd()` llama automáticamente a `disposeAllLayers()` para evitar fugas de recursos GPU.
3. No promocionar un panel que deba ser ocluido parcialmente por la pala o avatares si no se gestiona el orden de composición.

---

## 6. Mixed Reality avanzada en Quest 3 (`depth-sensing`, `plane-detection`, `mesh-detection`)

`XRNativeRuntime.requestSessionWithFallbacks(xr, arOK, wantDepth)` negocia en cascada sin romper nunca la entrada a VR:
1. *(Solo si `wantDepth === true`, es decir Passthrough ON + Oclusión MR ON)* `immersive-ar` + `layers` + `plane-detection` + `mesh-detection` + `depth-sensing`.
2. `immersive-ar` + `layers` *(sin `depth-sensing`: evita que Three.js r170 recorte `cameraXR.far = depthFar` ~4 m en modo 100 % VR)*.
3. `immersive-ar` base.
4. `immersive-vr` + `layers`.
5. `immersive-vr` base.

En cada frame de sesión XR, `animate()` invoca `this.xrNative.updateMRFrame(frame, refSpace, !!(this.inAR && this.pstOn), scene)` (Zero-GC):
- Actualiza contadores `mrPlaneCount` y `mrMeshCount` en `window.__PP_XR_CAPS` cuando Passthrough está activo.
- **Compuerta obligatoria de profundidad (`_installDepthGate()`):** en Three.js r170, al concederse `depth-sensing`, `WebXRManager` apaga `scene.background`, sobrescribe `cameraXR.far = depthFar` e inyecta un pre-pass binario dentado a `-Infinity`. `xr_native.js` intercepta `hasDepthSensing()`, anula `getDepthSensingMesh()` y `enterVR()` no pide `depth-sensing` salvo cuando `wantDepth === true` para garantizar **100 % entorno VR opaco** fuera de Passthrough.
- **Oclusión suavizada post-escena (`ppSoftMrOcclusion`):** solo con **Passthrough ON** y **Oclusión MR ON** (botón `mrocc` en Ajustes › Sala o `window.__PP_XR_NATIVE.mrOcclusion`), aplica un filtro radial de **17 muestras en 3 anillos** (`uFeatherPx = 2.2`, ajustable en vivo vía `window.__PP_XR_NATIVE.featherPx`) sobre `depthColor` con `CustomBlending` premultiplicado (`Zero`, `OneMinusSrcAlpha`) y `smoothstep(0.08, 0.92, cov)` para suavizar siluetas de manos/mandos reales sin dientes de sierra ni halos oscuros.
- **Contrato de capas UI nunca ocluida (AAA-7E):** `ppSoftMrOcclusion` usa **`MR_OCCLUSION_RENDER_ORDER = 68.5`** (`depthWrite: false`), ejecutándose tras toda la escena 3D y los VFX de juego (`0..68`) y **ANTES** de toda la interfaz interactiva (`renderOrder >= 69`, `groupOrder = 0`: menús principales y tienda `9997..10000`, carrusel de campeonatos `69..98`, fin de partida `9992`, botones traseros de sonido/voz `9991`, panel y ejes de calibración `9990`, academia `985..996`, instrucciones y EMPEZAR `9994..9995`, telón y conseguido `73..74`). **Prohibido** subir `ppSoftMrOcclusion` por encima de `68.5` o crear nuevos menús/HUD/botones interactivos con `renderOrder < 69` o `group.renderOrder > 0`.
- **Service Worker (AAA-7D/7E):** `public/sw.js` **DEBE** servir `/modules/*.js` y `/assets/ktx2_manifest.json` en `redPrimero` (Network-First) con purga inmediata de cachés viejas en `activate` para evitar desfase entre `game.html` y `xr_native.js`.

---

## 7. Empaquetado PWA / Meta Horizon Store

CrazyPP ya cuenta con `public/manifest.webmanifest` (`display: "fullscreen"`, `scope: "./"`, iconos `192/512/maskable`) y Service Worker `public/sw.js` precacheando `xr_native.js` y todos los motores.
- Para publicar como app nativa en **Meta Horizon Store**:
  1. Usar *Meta Quest Developer Hub* → *Package Web App (PWA)* apuntando a la URL HTTPS de producción (`/play/manifest.webmanifest`).
  2. Verificar que el Service Worker sirve `./modules/xr_native.js` y los ficheros de `./vendor/three/addons/libs/basis/` offline sin errores 404.
  3. Validar 90/120 Hz sostenidos en `/admin/telemetry` (`xrActualHz`, `cpuMs`, `calls`, `tris`, `xrLayers`, `astc`).

---

## 8. Verificación obligatoria antes de abrir PR

Todo cambio que toque `public/`, `src/game/`, `public/vendor/three/addons/` o `public/modules/xr_native.js` DEBE pasar:
```bash
node scripts/check_perf_invariants.mjs
```
Debe terminar con código `0` y verificar paridad byte a byte entre `src/game/modules/` y `public/modules/` para `xr_native.js`, `club_social.js`, `avatar_ik.js` y `audio_engine.js`.

## 9. Sede Social Interactiva «Mi Club 3D» (`CLUB2`)

- Módulo compartido: `public/modules/club_social.js` (espejo byte a byte en `src/game/modules/club_social.js`), cargado bajo demanda al entrar en `MI CLUB 3D` desde Multijugador (los Halls clásicos permanecen intactos en `createHall`).
- Modelo optimizado: `public/assets/club/CLUB.glb` (`2.71 MB`, Meshopt + KTX2), preparado con `createOptimizedGLTFLoader()` + `prepareBakedArenaScene()` (0 `PointLight`/`SpotLight`, materiales arquitectónicos en `MeshLambertMaterial`).
- Contrato de nodos: `Dummy_Mesa` (mesa oficial centrada en `(0, 0, tableCenterZ)`), `LOGO_CLUB`/`LOGO` (emblema dinámico `setClubInfo()`), `PantallaRelax` (multimedia 3 canales), `Pantalla_Estrategias` (campeonatos sociales), `Terreno` (mesa circular de conquista `setConquestPieces()`), `Player1..Player10` (muro dinámico máx. 10 miembros con liberación a textura por defecto vía `setMemberSlot(n, null)`), `Dummy_P001..Dummy_P009` (estantería de palas 3D, 2 por defecto) y `Dummy_t001..Dummy_t048` (vitrina de logros en 1 `InstancedMesh`).
- Locomoción e interacción AAA-7E: teletransporte parabólico VR, snap-turn `±30°`, 8 asientos en gradas de 2 niveles, 4 asientos en sofás relax, 2 anclas de reto en mesa y haces/anillos en `renderOrder >= 9997` (`groupOrder = 0`).
