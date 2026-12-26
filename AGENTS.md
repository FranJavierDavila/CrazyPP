# CRAZYPP · Protocolo de Coordinación Multi-Agente

> **Arquitecto Jefe / Integrador:** Antigravity (control de arquitectura, revisiones, ramas, integración a `main`/`production` y despliegues).  
> **Agentes colaboradores (`z.ai` / `Z User` u otros):** correcciones puntuales, mejoras acotadas y rondas VR/Hub bajo las reglas de este documento.

---

## 1. Arquitectura de ramas oficial (única fuente de verdad)

1. **`main` — Rama principal única de integración:**
   - Contiene todo el ecosistema unificado: juego VR (`public/` + `src/game/`), Servidor Autoritativo v2 (`server/`), CrazyPP Hub (`hub/`), workflows CI/CD (`.github/workflows/`) y despliegue Podman (`deploy/podman/`).
   - **Toda rama nueva DEBE partir siempre de `main` actualizada (`git pull origin main`).**
2. **`production` — Rama protegida de despliegue de contenedores (GHCR):**
   - Cada `push` / merge aprobado en `production` dispara `.github/workflows/publish-prod.yml`, que compila y publica `ghcr.io/franjavierdavila/crazypp-server:prod` y `ghcr.io/franjavierdavila/crazypp-hub:prod` (`linux/amd64`) para el servidor Debian 12 (`podman auto-update`).
   - **PROHIBIDO para agentes externos commitear, hacer merge o `push` a `production`.** Solo promociona el propietario / Arquitecto Jefe desde `main`.
3. **`pages` — Despliegue automático estático del juego VR.** No editar a mano.
4. **Ramas de trabajo de agentes colaboradores (`z.ai` u otros):**
   - Convenio válido: `w/<tarea>` (rondas `z.ai`), `fix/<zona>-<tarea>` o `feat/<zona>-<tarea>`.
   - Abrir siempre Pull Request hacia **`main`**.
5. **PROHIBIDO para agentes externos:**
   - Commitear directo sobre `production` o hacer `git push --force` / `git reset --hard` en ramas compartidas.
   - Commitear `hub/data/*`, ficheros `.env`, secretos, ni los 21 PNG históricos borrados `public/captura-v234..v249-*.png`.

---

## 2. Mapa de módulos y líneas rojas (archivos protegidos)

| Zona | Ruta | Propietario / Regla |
| --- | --- | --- |
| **Motor físico VR (`PAL1`)** | `public/modules/physics_engine.js`, núcleo físico en `public/game.html` | **LÍNEA ROJA.** No tocar sin autorización expresa del propietario. |
| **Juego VR estático** | `public/`, `src/game/` | Usar siempre rutas relativas (`./`) o `/play/`. El workflow FTP despliega a `/public_html/play/`. |
| **Servidor Autoritativo v2** | `server/src/`, `shared/` | No cambiar protocolos binarios (`/ws`, `0xA1`/`0xA2`) sin coordinar con `hub/`. |
| **CrazyPP Hub (Next.js 16)** | `hub/src/` | Componentes `"use client"` **NUNCA** importan runtime de `hub/src/lib/*` con `node:fs` (usar `import type`). |
| **Despliegue y CI** | `deploy/podman/*`, `.github/workflows/publish-prod.yml` | Solo modificaciones revisadas por el Arquitecto Jefe. Nunca exponer puertos internos (`2567`, `3001`, `6379`) fuera de `127.0.0.1`. |

---

## 2.5 Reglas inviolables de rendimiento VR (Olas 1–3 · 90–120 FPS en Meta Quest)

Cualquier agente (incluidos agentes de `z.ai`) que toque el juego VR (`public/game.html`, `public/modules/avatar_ik.js`, `src/game/modules/avatar_ik.js`) o añada assets visuales **DEBE respetar siempre estas reglas** para no degradar los 90–120 FPS alcanzados en Quest 3:

1. **Resolución nativa, FFR y 90/120 Hz:** Mantener en `PERF_TIERS` `scale: 1.00`, `fovea: 0.25` y `rate: 90` para `quest3` y `gen` (y respetar la preferencia `120 Hz` en Ajustes). Nunca volver a capar `gen` a 72 Hz ni subir el `scale` por defecto.
2. **Sombras estáticas horneadas (0 *shadow passes* en rally):** Mantener `renderer.shadowMap.autoUpdate = false` y `_sombrasOnDemand()` en no-op. **PROHIBIDO** activar `castShadow = true` en objetos dinámicos (bola, palas, avatares 3D, troqueles); solo la mesa estática (`top`, `legsMesh`) y `dirLight` proyectan sombra. Si modificas geometría estática de sala/mesa, llama a `this._hornearSombras()`.
3. **Iluminación y materiales sin sobrecoste:**
   - **PROHIBIDO** añadir `new THREE.PointLight(...)` en escena o salones. Usa `HemisphereLight` + `AmbientLight` + mallas emisivas (`MeshBasicMaterial` / `emissive`).
   - Los techos (`ceil` en `createRoom`, `ceilMat` en `createHall`) deben usar `MeshBasicMaterial` (para no quedar negros sin `PointLight`).
   - Paredes, suelo exterior, marcos (`frameMat`) y troqueles mate deben usar `MeshLambertMaterial`. Solo tablero de mesa (`topMat`), postes metálicos (`postMat`), palas y avatares conservan PBR `MeshStandardMaterial`.
4. **GPU y bucle `animate()` limpio:**
   - Mantener `stencil: false` en `WebGLRenderer`, anisotropía acotada a `<= 4` en sala/decorado (`createChampDecor`, `createChampRoom`), geometría de bola `24×16`, y `mergeStaticGeos` + `freezeStatic` (`matrixAutoUpdate = false`) en geometría estática repetida (recordar llamar a `m.updateMatrix()` si una pieza congelada se reubica en `relayoutMesa` o `_redNetFit`).
   - Mantener el dirty-check (`texGen` + `lastSig`) en `champRoom.update()`: si añades un nuevo `loader.load(...)` en `createChampRoom`, **incrementa siempre `texGen++`** dentro del callback de carga.
   - Cero asignaciones por frame (`new THREE.Vector3/Quaternion/Matrix4`, closures o `scene.traverse()`) dentro de `animate()`.
5. **Avatares 3D (`public/modules/avatar_ik.js` + `src/game/modules/avatar_ik.js`):**
   - **PROHIBIDO** reintroducir `discard` en `applyLowerBodyFadeShader` (rompe Early-Z en Adreno).
   - **PROHIBIDO** activar `castShadow` o `receiveShadow` en mallas del avatar 3D.
   - Mantener `updateBoneChain(...)` (no meter `root.updateMatrixWorld(true)` en bucles IK), `downscaleAvatarTexture` y `maxPasses` adaptativo en `_mcImpactReach`. Mantener sincronizados `public/modules/avatar_ik.js` y `src/game/modules/avatar_ik.js`.
6. **Presupuesto de assets en disco:**
   - Todo `.glb` nuevo o editado en `public/assets/avatares/` debe pesar **≤ 2,5 MB** con texturas embebidas ≤ 1024 px: ejecutar `node scripts/opt_avatar_glbs.mjs`.
   - Toda textura nueva en `public/assets/ui/Campeonatos/` (PNG ≤ 1,5 MB) o `public/assets/hall/` / `public/assets/partido/` (JPG ≤ 650 KB) debe pasarse por `node scripts/opt_scene_assets.mjs`.
7. **Micro-telemetría intacta:** No eliminar de `vr_ping` ni de `hub/src/lib/telemetry-store.ts` los campos `xrActualHz`, `xrTargetHz`, `cpuMs`, `calls`, `tris`, `scale`, `fovea` y `tier`.

---

## 2.6 Estándares AAA-1 de Calidad Visual, Acústica y Háptica VR (obligatorios)

Todo agente (incluidos agentes de `z.ai`) que cree o modifique salas, halls, campeonatos, materiales de juego, audio o háptica **DEBE cumplir siempre estos 5 estándares** sin degradar los 90–120 FPS de §2.5:

1. **IBL/PMREM dinámico por sala (`ARENA_IBL_PRESETS` + `setArenaEnvironment`):**
   - **PROHIBIDO** volver a usar `new RoomEnvironment()` estático en `PingPongGame`.
   - Mantener caché LRU **≤ 4** entornos horneados (con `dispose()` al expulsar y al destruir la escena temporal).
   - **Todo hall, tema o campeonato nuevo** DEBE registrar su entrada en `ARENA_IBL_PRESETS` (con colores coherentes de cielo/pared/suelo/focos/tiras HDR).
2. **Hero PBR solo en los 3 objetos protagonistas (mesa, pala, bola):**
   - **Mesa (`createTable`):** mantener `getTableMicroGrainTex()` (`roughnessMap` + `bumpMap` sutil) en `topMat` y acero cepillado PBR en `postMat` (`metalness: 0.85, roughness: 0.28, envMapIntensity: 1.35`). El resto de la sala sigue en `MeshLambertMaterial` / `MeshBasicMaterial`.
   - **Pala (`hardenPaddle` / `makePaddleVisual`):** mantener `getPaddleRubberTex()` como `bumpMap` por defecto (si no hay `normalMap`/`bumpMap` propio) y `envMapIntensity: 1.15`, con `castShadow = false`.
   - **Bola (`bolaTex` / `applyBallSkin` / `_bolaSpinTick`):** mantener costura ecuatorial doble + emblema `★★★` / `CRAZY 40+` en las bolas planas, `envMapIntensity: 1.10`, geometría `24×16` y tinte cromático de `ppSpinAro` por eje real de efecto con `_spinCrossTmp` (**0 allocations** en `animate()`).
3. **Audio 3D AAA compatible con SON7/SON8 (`audio_engine.js` + `game.html`):**
   - La **vía seca** (`StereoPannerNode`) **NO** puede sustituirse por `PannerNode` con rolloff Z (igual volumen en lado propio y rival).
   - Mantener el envío paralelo `ConvolverNode` procedural (`ARENA_ACOUSTICS` + `setArenaAcoustics`), con bypass automático en `passthrough` y `perf.maxFluidez`, y limpieza de `_revIRCache` / `_revActiveKey` en `_resetPools()`. **Todo hall, tema o campeonato nuevo** DEBE registrar su preset en `ARENA_ACOUSTICS`.
   - Mantener el paneo horizontal 6DOF ligado a la pose real de la cabeza (`_headRightX`, `_headRightZ`, `_panDe(x, z)`) actualizado una sola vez por frame sin asignaciones.
4. **Háptica diferencial multi-fase (`HAPTIC_TUNE` + `_hapTailTimer`):**
   - Mantener `tableHaptic: 0`, `netHaptic: 0` y el kill-switch `HAPTIC_TUNE.on`.
   - Mantener la guarda única `_hapTailTimer` (`clearTimeout` antes de programar) para que la cola tangencial de cepillado (`brushTailDelayMs`) y el eco del canto (`edgeTailDelayMs`) nunca se solapen ni generen zumbidos.
5. **Paridad obligatoria byte a byte de módulos espejo:**
   - Cualquier cambio en `public/modules/<mod>` o `src/game/modules/<mod>` (`avatar_ik.js`, `audio_engine.js`, `net_engine.js`, `net_server.js`) **DEBE** dejar ambos archivos **idénticos byte a byte**. `scripts/check_perf_invariants.mjs` falla si divergen.

---

## 2.7 Estándares AAA-2 (Profundidad Arquitectónica, Apoyo de Mesa y Presupuesto Global de Assets)

Todo agente (incluidos agentes de `z.ai`) que edite salas, halls, mesa, UI o campeonatos **DEBE respetar estos 3 estándares** (0 ms/frame extra en GPU):

1. **Baked Vertex-Color AO (`bakeSurfaceAO` + `vertexColors: true`):**
   - Mantener `bakeSurfaceAO(geo, kind)` (`'wall'`, `'floor'`, `'ceil'`) y `vertexColors: true` sobre `PlaneGeometry(..., 6, 6)` en `createRoom()` y `createHall()`. Oscurece esquinas, rodapiés y cornisas en 1 pasada al cargar (0 draw calls extra, 0 KB en disco).
2. **Sombra de contacto bajo mesa (`getTableFloorAOTex` / `ppTableFloorAO`) y herrajes fusionados:**
   - Mantener `ppTableFloorAO` (`PlaneGeometry` estático con `depthWrite: false`) para asentar la mesa tanto en salas virtuales como en Passthrough MR.
   - Mantener los pies niveladores fusionados en `legGeos` y la abrazadera/casquillo de torneo fusionados en `postGeos` (`mergeStaticGeos`): cualquier detalle estático nuevo de mesa/postes debe fusionarse sin añadir draw calls.
   - Mantener `Zero-GC` en `_finAncla()` y `_hAutoMuestra()` (reutilizar `_finCabTmp`, `_finRqTmp`, `_finFwdTmp`).
3. **Presupuesto global de assets en disco (UI + Campeonatos + Avatares + Salas):**
   - Todo `.png` en `public/assets/ui/` (dimensiones exactas preservadas) y `public/championships/` ≤ **1,5 MB**.
   - Todo `.jpg` en `public/championships/`, `public/assets/hall/` y `public/assets/partido/` ≤ **650 KB**.
   - Todo `.glb` en `public/assets/avatares/` y `public/championships/` ≤ **2,5 MB**.
   - Tras añadir o editar assets en `public/assets/ui/` o `public/championships/`, ejecutar **`node scripts/opt_champ_assets.mjs`**.

---

## 2.8 Estándares AAA-3 (Partículas/VFX Suaves, Ondas de Bote y Nitidez UI 3D)

Todo agente (incluidos agentes de `z.ai`) que toque partículas, estelas, botes o marcadores 3D **DEBE respetar estos 3 estándares**:

1. **PROHIBIDO `PointsMaterial` sin `map`:** toda estela, chispa o humo en `createBall`, `createChispas` y `createEstelaPoder` DEBE usar los sprites procedurales `getSoftGlowSpriteTex()` o `getSoftSmokeSpriteTex()` (0 KB en disco, sin cuadrados pixelados).
2. **Ondas de bote suaves (`getBounceRippleTex` + `flashMarker` Zero-GC):** conservar el plano de 2 triángulos con `AdditiveBlending`, tinte cromático por spin y `_fmPosTmp` preasignado (0 allocations por bote).
3. **Nitidez UI 3D:** mantener `tex.anisotropy >= 2` (`4` en marcadores y `2` en placas traseras) en los `CanvasTexture` fijos sin mipmaps.

---

## 2.9 Estándares AAA-4 (Estela Ribbon 3D, Decodificación Off-Thread, Disciplina PBR y Haces Cenitales)

Todo agente (incluidos agentes de `z.ai`) que toque estelas, carga de texturas, mobiliario de salas/halls o atmósfera **DEBE respetar estos 4 estándares**:

1. **Estela Ribbon 3D Zero-GC (`getRibbonSoftTex`):** conservar la cinta continua de 1 draw call y la guardia anti-teletransporte (`0.45 m`) en `createBall()`.
2. **Decodificación off-thread (`loadTextureAsync` + `createImageBitmap`):** toda carga de texturas de salas, halls y campeonatos DEBE pasar por `loadTextureAsync` (con fallback a `TextureLoader` en `file://` y `texGen++` en `createChampRoom`).
3. **Disciplina PBR estricta (`MeshStandardMaterial` ≤ 32):** mobiliario y decorado de halls/salas DEBEN usar `MeshLambertMaterial` o `MeshBasicMaterial` (nunca `MeshStandardMaterial`). Solo mesa, pala, bola, postes y avatares conservan PBR.
4. **Haces cenitales (`ppLightShafts`):** 1 sola malla fusionada con `getLightShaftTex()` y `AdditiveBlending`, 0 PointLights, y apagado automático en `quest2`, `maxFluidez` y `passthrough`.

---

## 2.10 Estándares AAA-5 (Compilación paralela de shaders, Cross-Ribbon 3D, Chispas 1-DC + Ondas de golpeo, Off-thread 100 % y Early-Z)

Todo agente (incluidos agentes de `z.ai`) que toque shaders, estelas, chispas, impactos, carga de texturas o `onBeforeCompile` **DEBE respetar estos 5 estándares**:

1. **Compilación paralela (`compileSceneAsync` + `KHR_parallel_shader_compile`):** **PROHIBIDO** llamar directamente a `renderer.compile(...)` fuera de `compileSceneAsync(renderer, scene, camera, timeoutMs)` (siempre con timeout de seguridad para no colgar velos de carga).
2. **Estela Cross-Ribbon 3D estereoscópica (`createBall`):** conservar el perfil en cruz `+` (4 vértices/muestra: horizontal + binormal ortogonal al 0.85× de intensidad, `TRAIL_N * 4 * 3`, `(TRAIL_N - 1) * 12`) en 1 único draw call con `getRibbonSoftTex()` y guardia `0.45 m`.
3. **Chispas 1-DC y Ondas de impacto en pala (`createChispas`, `createPaddleHitRings`, `_flashPaddleHit`):** mantener `createChispas` consolidado en 1 solo `THREE.Points` con `vertexColors: true` y `clear()`; conservar el pool fijo de 3 ondas de choque en pala (1 `PlaneGeometry` compartida, orientadas por velocidad de salida y teñidas por spin/canto, off en `maxFluidez`).
4. **Cobertura 100 % `loadTextureAsync`:** **PROHIBIDO** usar `new THREE.TextureLoader().load(...)` directo en `public/game.html`; usar siempre `loadTextureAsync(...)` (con `_getSharedTexLoader()` como fallback `file://`).
5. **Early-Z y caché de shaders (`onBeforeCompile`):** **PROHIBIDO** `discard` en `createAvatarRival()` (`torsoMat` con `depthWrite: false`), y todo `onBeforeCompile` DEBE definir `customProgramCacheKey`. Mantener Zero-GC en `_updateReplayPick`, `_criptoFrame` y `_oscuridadNiebla`.

---

## 2.11 Estándares AAA-6 (Early-Z en bola y red, Chasis olímpico 0-DC, Sombra horneada 2×, Troqueles AO y Motas volumétricas)

Todo agente (incluidos agentes de `z.ai`) que toque mesa, red, sombra de contacto, troqueles, atmósfera o cargas de texturas **DEBE respetar estos 5 estándares**:

1. **Firma exacta de `loadTextureAsync` (5 argumentos):** `loadTextureAsync(loader, url, opts, onLoad, onError)` NO recibe `onProgress`. **PROHIBIDO** pasar `, undefined, () =>` como 5.º argumento.
2. **Early-Z en sombra de bola y red (`createBlobShadow`, `createTable`):** mantener `PlaneGeometry(0.10, 0.10)` sin `discard` en `createBlobShadow()`; mantener `netTex.anisotropy >= 2` y `netMesh` con `depthWrite: false` sin `alphaTest`.
3. **Chasis olímpico 0-DC (`createTable`):** conservar los 4 faldones (frontales y laterales) fusionados en `apronGeos` y los travesaños en H fusionados en `legGeos` (`mergeStaticGeos`, 0 draw calls extra).
4. **Sombra horneada 2× y troqueles AO (`buildScene`, `createChampDecor`):** mantener el frustum ajustado de `dir.shadow.camera` (`±2.1`, `near: 0.8`, `far: 7.5`, `normalBias: 0.015`) y reutilizar `getTableFloorAOTex()` en `PlaneGeometry` para los troqueles de campeonato.
5. **Motas volumétricas (`createArenaMotes` / `ppArenaMotes`):** 1 único `THREE.Points` (36 motas Zero-GC) con `getSoftGlowSpriteTex()` teñido por `t.spotCol`, y apagado automático en `quest2`, `maxFluidez` y `passthrough`.

---

## 2.12 Estándares AAA-7 (Plataforma WebXR Nativa: KTX2/ASTC, Meshopt, XR Layers, Arenas 3D Lightmapped y MR Quest 3)

Guía operativa completa y obligatoria para **todos los agentes**: **[docs/WEBXR_NATIVE_GUIDE.md](docs/WEBXR_NATIVE_GUIDE.md)**.

1. **Un único cargador GLTF optimizado (`createOptimizedGLTFLoader`):** **PROHIBIDO** usar `new GLTFLoader()` directamente en `public/game.html`. Usar siempre `createOptimizedGLTFLoader(renderer)` de `./modules/xr_native.js` (adjunta `MeshoptDecoder` + singleton `KTX2Loader` con Basis WASM compatible con Three.js r170).
2. **Texturas comprimidas en GPU (`.ktx2` / ASTC / ETC2 + manifiesto Zero-404):** `loadTextureAsync()` enruta automáticamente vía `resolveKTX2Url()` + `public/assets/ktx2_manifest.json` (con fallback transparente al `.jpg`/`.png` y kill-switch `window.__PP_XR_NATIVE.ktx2Auto`). Tras añadir o editar texturas 3D de salas/halls/campeonatos, ejecutar **`node scripts/build_ktx2_assets.mjs --apply`** (usa `ktx2-encoder` + `sharp`, sin requerir `KTX-Software`, ETC1S para JPG opacos y UASTC+Zstd para PNG alfa/lightmaps).
3. **Arenas 3D Lightmapped (`room.arenaGlb` + `prepareBakedArenaScene`):** toda arena horneada en Blender debe pasar por `prepareBakedArenaScene()` (0 `PointLight`/`SpotLight`, `castShadow = false`, matrices congeladas y anisotropía ≤ 4).
4. **WebXR Layers y MR Quest 3 (`XRNativeRuntime`):** negociar sesiones exclusivamente vía `this.xrNative.requestSessionWithFallbacks(xr, arOK, wantDepth)` (`depth-sensing` SOLO si `pendingAR && mrOcclusion`), mantener la compuerta `_installDepthGate()` y el escudo anti-SW viejo (`ver === 'AAA7E'`), conservar la oclusión suavizada `ppSoftMrOcclusion` (17-tap en 3 anillos, `uFeatherPx = 2.2`, blending premultiplicado, **`MR_OCCLUSION_RENDER_ORDER = 68.5`**) ligada a Ajustes (`psthru` / `mrocc`), garantizar que **toda UI/menú/botón interactivo en VR/Passthrough tenga `renderOrder >= 69` y `groupOrder = 0`** para que la oclusión MR nunca oculte la interfaz, y exponer `xrLayers`, `astc`, `ktx2`, `meshopt` y `mrDepth` en `vr_ping`.
5. **Paridad y caché offline:** mantener `src/game/modules/xr_native.js` y `src/game/modules/club_social.js` **idénticos byte a byte** a sus espejos en `public/modules/`, conservar ambos + `./assets/club/CLUB.glb` en `SHELL` de `public/sw.js`, y servir `/modules/*.js` y `/assets/ktx2_manifest.json` en `redPrimero` con purga inmediata de cachés viejas.
6. **Sede social Club 3D (`club_social.js`, `CLUB2`):** sede dedicada sobre `public/assets/club/CLUB.glb` (sin pisar los Halls clásicos en `createHall`, donde `__PP_CLUB_TUNE.enabled = 0` por defecto). Conserva `CLUB_MAX_MEMBERS = 10`, los nodos interactivos (`Dummy_Mesa`, `LOGO_CLUB`, `PantallaRelax`, `Pantalla_Estrategias`, `Terreno`, `Player1..Player10`, `Dummy_P001..Dummy_P009`, `Dummy_t001..Dummy_t048`), `createOptimizedGLTFLoader` + `prepareBakedArenaScene`, 0 luces dinámicas y teletransporte/láser en `renderOrder >= 9997` (AAA-7E).

---

## 3. Regla de cero duplicidades

- **Telemetría:** Existe **UN ÚNICO** receptor (`POST /api/telemetry/ingest`) y **UN ÚNICO** panel (`/admin/telemetry`). No crear nuevos dashboards HTML sueltos (`telemetria.html`, `metrics.html`) ni microservicios extra en puertos nuevos.
- **Administración:** Todas las pantallas de gestión viven en `hub/src/app/admin/*` y comparten el mismo `HUB_ADMIN_TOKEN`.
- **Correo oficial:** `crazypp2026@gmail.com` gestionado únicamente a través de `hub/src/lib/mailer.ts`.

---

## 4. Checklist obligatorio antes de entregar un PR hacia `main`

1. Ejecutar la batería de pruebas de la zona modificada:
   - En `hub/`: `node --import tsx --test tests/*.test.ts` y `node node_modules/typescript/bin/tsc --noEmit` (0 errores).
   - En `server/`: `npm run build` / `tsc --noEmit`.
   - En juego VR (`public/` / `src/game/`): ejecutar **`node scripts/check_perf_invariants.mjs`** (obligatorio, 0 fallos), arneses/sondas correspondientes y comprobar física/árbitro intocados.
2. Comprobar `git status --short` y `git diff --stat`: solo deben aparecer archivos estrictamente ligados a la tarea.
3. Dejar un resumen corto en el PR / entrega: rama, commit SHA, qué se cambió, pruebas ejecutadas y si afecta a `/play/` o requiere promocionar `main → production` para regenerar contenedores GHCR.

---

## 5. Prompt compacto listo para pegar en agentes de z.ai

```text
Trabajas como agente colaborador en el repositorio CRAZYPP. El Arquitecto Jefe (Antigravity) coordina la arquitectura e integración final.
REGLAS ESTRICTAS:
1. Antes de empezar, lee AGENTS.md, docs/WEBXR_NATIVE_GUIDE.md y docs/BRANCH_REGISTRY.md.
2. Parte siempre de `main` actualizada y crea una rama propia (`w/<tarea>`, `fix/<zona>-<tarea>` o `feat/<zona>-<tarea>`) con Pull Request hacia `main`. NUNCA toques la rama `production` ni hagas `push --force`.
3. NO modifiques `public/modules/physics_engine.js` (PAL1), ni `deploy/podman/*`, ni `.github/workflows/publish-prod.yml`, ni `hub/data/*`, ni archivos `.env`.
4. En `hub/` (Next.js 16 + Turbopack), los componentes `"use client"` solo pueden usar `import type` al importar módulos que usen `node:fs`.
5. No dupliques sistemas existentes (telemetría unificada en `/api/telemetry/ingest` y `/admin/telemetry`, admin bajo `HUB_ADMIN_TOKEN`, correo en `hub/src/lib/mailer.ts`).
6. RESPETA SIEMPRE las reglas de rendimiento VR 90–120 FPS (AGENTS.md §2.5): 0 PointLights, stencil:false, sombras estáticas horneadas (castShadow=false en bola/palas/avatares/troqueles), techos MeshBasicMaterial + paredes/suelo MeshLambertMaterial + AmbientLight, sin discard ni castShadow en avatar_ik.js, updateBoneChain en IK, texGen++ en champRoom si cargas texturas, y assets optimizados (opt_avatar_glbs.mjs / opt_scene_assets.mjs).
7. RESPETA SIEMPRE los estándares AAA-1 (AGENTS.md §2.6): IBL/PMREM dinámico por sala (`ARENA_IBL_PRESETS` + `setArenaEnvironment`, LRU ≤ 4, sin `new RoomEnvironment()` estático), Hero PBR solo en mesa/pala/bola (`getTableMicroGrainTex`, `getPaddleRubberTex`, `★★★`/`CRAZY 40+`, `ppSpinAro` con `_spinCrossTmp`), Audio 3D compatible SON7/SON8 (`StereoPannerNode` seco sin rolloff Z + `ConvolverNode` paralelo `ARENA_ACOUSTICS` + paneo 6DOF `_panDe(x, z)`), háptica diferencial (`HAPTIC_TUNE` + `_hapTailTimer`, manteniendo `tableHaptic: 0` y `netHaptic: 0`), y paridad byte a byte entre `src/game/modules/` y `public/modules/` (`avatar_ik.js`, `audio_engine.js`, `net_engine.js`, `net_server.js`).
8. RESPETA SIEMPRE los estándares AAA-2 (AGENTS.md §2.7): `bakeSurfaceAO` + `vertexColors: true` en sala/hall (`PlaneGeometry(..., 6, 6)`), `ppTableFloorAO` bajo mesa, herrajes/pies fusionados en `mergeStaticGeos` sin draw calls extra, y presupuesto global de assets (`node scripts/opt_champ_assets.mjs`: UI/Champ PNG ≤ 1,5 MB, Champ/Hall/Partido JPG ≤ 650 KB, Avatares/Champ GLB ≤ 2,5 MB).
9. RESPETA SIEMPRE los estándares AAA-3 (AGENTS.md §2.8): prohibido `PointsMaterial` sin `map` (usar `getSoftGlowSpriteTex()` / `getSoftSmokeSpriteTex()`), ondas de bote suaves (`getBounceRippleTex()` + `_fmPosTmp` Zero-GC + `AdditiveBlending`), y `tex.anisotropy` en marcadores/placas 3D.
10. RESPETA SIEMPRE los estándares AAA-4 (AGENTS.md §2.9): estela continua Ribbon 3D (`getRibbonSoftTex()` + guardia `0.45 m`), carga de texturas de sala/hall/campeonato con `loadTextureAsync()` (`createImageBitmap` off-thread + `texGen++`), disciplina PBR estricta (`MeshStandardMaterial` ≤ 32; decorados en `MeshLambertMaterial`), y haces cenitales fusionados (`ppLightShafts`, off en `quest2`/`maxFluidez`/`passthrough`).
11. RESPETA SIEMPRE los estándares AAA-5 (AGENTS.md §2.10): compilación paralela con `compileSceneAsync()` (0 llamadas directas a `renderer.compile()` fuera de ella), Cross-Ribbon 3D estereoscópico (`TRAIL_N * 4 * 3`, `(TRAIL_N - 1) * 12`), `createChispas` en 1 único `THREE.Points` (`vertexColors: true` + `clear()`), ondas de impacto en pala (`createPaddleHitRings` / `_flashPaddleHit`), 0 `new THREE.TextureLoader().load(` directos (100 % `loadTextureAsync`), sin `discard` en `createAvatarRival` y `customProgramCacheKey` obligatorio en todo `onBeforeCompile`.
12. RESPETA SIEMPRE los estándares AAA-6 (AGENTS.md §2.11): firma de 5 args en `loadTextureAsync` (sin `, undefined, () =>`), `createBlobShadow()` en `PlaneGeometry` sin `discard`, `netTex.anisotropy` ≥ 2 y `netMesh` sin `alphaTest`, faldones laterales y chasis en H fusionados 0-DC en `createTable()`, frustum `dir.shadow.camera` ajustado (`±2.1`, `normalBias: 0.015`), troqueles AO reutilizando `getTableFloorAOTex()`, y `createArenaMotes()`/`ppArenaMotes` apagado en `quest2`/`maxFluidez`/`passthrough`.
13. RESPETA SIEMPRE los estándares AAA-7 (AGENTS.md §2.12 y docs/WEBXR_NATIVE_GUIDE.md): **PROHIBIDO** `new GLTFLoader()` directo en `public/game.html` (usar siempre `createOptimizedGLTFLoader()` de `./modules/xr_native.js` con Meshopt + KTX2/ASTC), enrutamiento Zero-404 `.ktx2` vía `resolveKTX2Url()` + `public/assets/ktx2_manifest.json` (regenerar con `node scripts/build_ktx2_assets.mjs --apply` al editar texturas 3D), arenas 3D horneadas vía `cfg.arenaGlb` + `prepareBakedArenaScene()`, negociación XR vía `requestSessionWithFallbacks()`, telemetría `xrLayers`/`astc`/`ktx2`/`meshopt`/`mrDepth` en `vr_ping`, y paridad byte a byte de `xr_native.js`.
14. Al terminar: ejecuta `node scripts/check_perf_invariants.mjs` (si tocas juego VR/assets), las pruebas y `tsc --noEmit` (si tocas `hub/` o `server/`), verifica `git status` y entrega: rama, commit, archivos tocados y resultado de tests en el PR hacia `main`.
```
