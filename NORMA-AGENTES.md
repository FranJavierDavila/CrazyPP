# NORMA-AGENTES.md — Reglas de trabajo multi-agente para CrazyPP

Versión 1.0 · 2026-12-19 · Establecida por el dueño del repositorio.

Cualquier agente (IA o humano) que trabaje en este repositorio ACATA esta norma
sin excepciones. La norma es permanente: no se discute en cada ronda, se cumple.

## 0. El proyecto en una línea

CrazyPP es un juego de ping-pong VR/WebGL servido como sitio estático
(`game.html` + `modules/`), con motor físico GENERADO por código y doctrina de
"una sola ecuación compartida" (determinismo 1/480 s).

## 1. Ramas y roles

| Rama | Rol | Quién escribe |
|---|---|---|
| `main` | Verdad compartida. Solo avanza por merges de PR aprobados | Integrador / dueño |
| `w/<tema>` | Rama de trabajo de cada agente | Su agente, exclusivamente |
| `pages` | STAGING (sitio de pruebas del dueño). Commits huérfanos con forced push | SOLO el integrador |
| `proyecto` | Línea de trabajo del dueño | Solo dueño / integrador |
| `prod` | Marcador de versión aprobada para producción (FTP) | Solo integrador, con visto bueno del dueño |

**REGLA DE ORO #1:** un agente de trabajo SOLO empuja a su rama `w/<tema>`.
Jamás a `main`, `pages`, `proyecto` ni `prod`.

## 2. Ciclo de trabajo obligatorio

1. **ARRANQUE:** clona `main` (shallow vale) y lee: `worklog.md` (última
   sección), `AGENTES.md` (pizarra de coordinación) y el sello de la última
   release.
2. **COORDINACIÓN:** comprueba en la pizarra que tu tema no está en curso.
   Registra tu entrada (tema / rama / agente / estado) ANTES de empezar.
3. **TRABAJO:** desde `main`, crea tu rama `w/<tema>`. Commits pequeños y
   descriptivos. Si el sandbox se recicla, se reconstruye desde GitHub: el
   repo es la memoria, no tu disco.
4. **VERIFICACIÓN (antes de abrir PR):**
   - Si tocaste `src/` modules: regenera el motor con
     `python3 scripts/gen_mod90.py` y valida byte a byte (`cmp`) entre
     `src/.../modules/` y `public/modules/`.
     **PROHIBIDO editar `public/modules/physics_engine.js` a mano.**
   - **Invariantes de rendimiento VR (90–120 FPS) y estándares AAA-1:** ejecutar
     siempre `node scripts/check_perf_invariants.mjs` (debe terminar con código
     0 y todas las comprobaciones en verde, incluida la **paridad byte a byte**
     entre `src/game/modules/` y `public/modules/` para `avatar_ik.js` y
     `audio_engine.js`). Si añades/editas `.glb` o texturas de sala/UI/
     campeonatos, pasar antes `scripts/opt_avatar_glbs.mjs`,
     `scripts/opt_scene_assets.mjs` o `scripts/opt_champ_assets.mjs`.
   - Humo local: `scripts/qa_r46_humo_gobernador.py` o arnés equivalente con
     navegador real: cero `pageerror`, cero `console.error`, peticiones OK,
     sin 4xx nuevos.
5. **ENTREGA:** push a `w/<tema>` + **Pull Request a `main`** con:
   qué cambió, qué ficheros tocaste y cómo lo verificaste (evidencia real,
   no afirmaciones). Actualiza la pizarra (estado: "PR abierto").
6. **CIERRE:** tras el merge, el integrador actualiza la pizarra. El agente
   no toca más su rama salvo que se le pida.

## 3. Reglas duras (inviolables)

- **Rendimiento VR 90–120 FPS (Olas 1–3, `AGENTS.md §2.5`):** PROHIBIDO
  introducir regresiones de GPU/CPU/assets (nada de `THREE.PointLight`, nada
  de `castShadow=true` en bola/palas/avatares/troqueles, nada de `discard`
  en shaders de avatar, mantener `stencil:false`, `shadowMap.autoUpdate=false`,
  techos `MeshBasicMaterial`, paredes/suelo `MeshLambertMaterial`,
  `updateBoneChain`, dirty-check `champRoom` con `texGen++` y límites de peso
  de `.glb`/PNG/JPG). Todo PR/commit que toque `public/` o `src/game/` DEBE
  pasar `node scripts/check_perf_invariants.mjs`.
- **Estándares AAA-1 y paridad de módulos espejo (`AGENTS.md §2.6`):**
  PROHIBIDO reintroducir `new RoomEnvironment()` estático (usar siempre
  `ARENA_IBL_PRESETS` + `setArenaEnvironment` con caché LRU ≤ 4 y registrar
  preset en todo hall/tema/campeonato nuevo); Hero PBR solo en mesa/pala/bola
  (`getTableMicroGrainTex`, `getPaddleRubberTex`, costura + `★★★` / `CRAZY 40+`,
  `ppSpinAro` cromático sin allocations); Audio 3D respetando SON7/SON8
  (`StereoPannerNode` seco sin rolloff Z + `ConvolverNode` paralelo
  `ARENA_ACOUSTICS` con bypass en passthrough/`maxFluidez` y limpieza en
  `_resetPools()` + paneo 6DOF `_panDe(x, z)`); háptica diferencial con
  `_hapTailTimer` anti-solapamiento (`tableHaptic: 0`, `netHaptic: 0`); y
  **paridad byte a byte** obligatoria entre `src/game/modules/` y
  `public/modules/` (`avatar_ik.js`, `audio_engine.js`, `net_engine.js`,
  `net_server.js`).
- **Estándares AAA-2 y presupuesto global de assets (`AGENTS.md §2.7`):**
  mantener `bakeSurfaceAO` + `vertexColors: true` en sala/hall
  (`PlaneGeometry(..., 6, 6)`), `ppTableFloorAO` (`getTableFloorAOTex`) bajo
  mesa, pies niveladores y herrajes fusionados en `mergeStaticGeos` sin sumar
  draw calls, `Zero-GC` en `_finAncla`/`_hAutoMuestra`, y límites de peso
  globales (UI/Champ PNG ≤ 1,5 MB, Champ/Hall/Partido JPG ≤ 650 KB,
  Avatares/Champ GLB ≤ 2,5 MB — ejecutar `node scripts/opt_champ_assets.mjs`).
- **Estándares AAA-3 (VFX/partículas suaves, ondas de bote y nitidez UI 3D · `AGENTS.md §2.8`):**
  PROHIBIDO `PointsMaterial` sin `map` (usar `getSoftGlowSpriteTex()` /
  `getSoftSmokeSpriteTex()`), conservar `getBounceRippleTex()` en
  `createBounceMarkers()` con `_fmPosTmp` Zero-GC en `flashMarker()` y
  `tex.anisotropy` en marcadores/placas 3D sin mipmaps.
- **Estándares AAA-4 (Ribbon 3D, carga off-thread, disciplina PBR y haces · `AGENTS.md §2.9`):**
  mantener estela continua `getRibbonSoftTex()` (1 draw call, guardia `0.45 m`),
  carga de texturas de salas/halls/campeonatos vía `loadTextureAsync()`
  (`createImageBitmap` off-thread + `texGen++`), decorados en
  `MeshLambertMaterial` (`MeshStandardMaterial` ≤ 32 en `game.html`), y haces
  cenitales `ppLightShafts` fusionados y apagados en `quest2`/`maxFluidez`/
  `passthrough`.
- **Estándares AAA-5 (Compilación paralela, Cross-Ribbon 3D, Chispas 1-DC + Ondas de golpeo, Off-thread 100 % y Early-Z · `AGENTS.md §2.10`):**
  PROHIBIDO llamar directamente a `renderer.compile(...)` fuera de
  `compileSceneAsync()`; mantener Cross-Ribbon 3D (`TRAIL_N * 4 * 3`,
  `(TRAIL_N - 1) * 12`), `createChispas` consolidado en 1 `THREE.Points`
  (`vertexColors: true` + `clear()`), ondas de impacto en pala
  (`createPaddleHitRings` / `_flashPaddleHit`), 0 usos directos de
  `new THREE.TextureLoader().load(` (100 % `loadTextureAsync()`), sin
  `discard` en `createAvatarRival` (`depthWrite: false`), y
  `customProgramCacheKey` en todo `onBeforeCompile`.
- **Estándares AAA-6 (Early-Z en bola/red, Chasis 0-DC, Sombra 2×, Troqueles AO y Motas · `AGENTS.md §2.11`):**
  firma exacta de 5 args en `loadTextureAsync()` (sin `, undefined, () =>`),
  `createBlobShadow()` en `PlaneGeometry` sin `discard`, `netTex.anisotropy` ≥ 2
  y `netMesh` sin `alphaTest` (`depthWrite: false`), 4 faldones y chasis en H
  fusionados 0-DC en `createTable()`, frustum `dir.shadow.camera` ajustado
  (`±2.1`, `normalBias: 0.015`), troqueles AO con `getTableFloorAOTex()`, y
  `createArenaMotes()`/`ppArenaMotes` apagado en `quest2`/`maxFluidez`/
  `passthrough`.
- **Estándares AAA-7 (Plataforma WebXR Nativa · `AGENTS.md §2.12` y `docs/WEBXR_NATIVE_GUIDE.md`):**
  PROHIBIDO `new GLTFLoader()` directo en `public/game.html` (usar siempre
  `createOptimizedGLTFLoader()` con Meshopt + KTX2/Basis r170); enrutar
  `.ktx2` vía `loadTextureAsync()` + `resolveKTX2Url()` +
  `public/assets/ktx2_manifest.json` (regenerar con
  `node scripts/build_ktx2_assets.mjs --apply` al añadir/editar texturas 3D) y
  preparar arenas Blender (`cfg.arenaGlb`) con `prepareBakedArenaScene()`;
  negociar sesiones XR exclusivamente con `requestSessionWithFallbacks(xr, arOK, wantDepth)`
  (`depth-sensing` SOLO cuando `pendingAR && mrOcclusion`), manteniendo
  `_installDepthGate()`, el escudo `ver === 'AAA7E'` y la oclusión suavizada
  `ppSoftMrOcclusion` (17-tap en 3 anillos, **`MR_OCCLUSION_RENDER_ORDER = 68.5`**) controlada desde Ajustes (`psthru`/`mrocc`);
  mantener **toda UI/menú/HUD/botón interactivo con `renderOrder >= 69` y `groupOrder = 0`** (la oclusión MR nunca debe tapar la interfaz);
  conservar telemetría `xrLayers`/`astc`/`ktx2`/`meshopt`/`mrDepth` en
  `vr_ping`; incluir `./modules/xr_native.js` y `./assets/ktx2_manifest.json`
  en `public/sw.js` (servidos siempre con `redPrimero` y purga inmediata de cachés viejas); y mantener **paridad byte a byte** de `xr_native.js` y `club_social.js`
  entre `src/game/modules/` y `public/modules/` (conservando la sede social `CLUB2` sobre `CLUB.glb` con máx. 10 miembros, 0 luces dinámicas y todos sus nodos/dummys `Dummy_Mesa`, `LOGO_CLUB`, `PantallaRelax`, `Pantalla_Estrategias`, `Terreno`, `Player1..Player10`, `Dummy_P001..Dummy_P009`, `Dummy_t001..Dummy_t048`).
- **Motor:** una sola ecuación compartida. Los cambios al motor físico son
  SERIALIZADOS: un agente a la vez. Si la pizarra indica otro agente tocando
  `src/`, espera.
- **`game.html` es un monolito:** solo un agente lo modifica a la vez.
  Coordínate en la pizarra o trabaja con zonas asignadas explícitas.
- **`pages` es recurso exclusivo del integrador:** NINGÚN agente de trabajo
  deploya staging (los commits huérfanos con forced push se pisarían).
- **Sellos y numeración:** los emite el integrador. No inventes versiones,
  SHA ni fechas.
- **Worklog:** una entrada por ronda (fichero propio o sección al final);
  nunca renumerar secciones existentes.
- Nada de "pendiente", "TODO", "se completará más adelante" en lo entregado.
  Lo no verificable se marca explícitamente como suposición.
- Hechos y números solo con verificación real (código, arnés, API).
  Prohibido inventar datos, referencias o resultados.

## 4. Definición de HECHO (definition of done)

Un trabajo está terminado cuando: el código está empujado a la rama, la
verificación pasó con evidencia real, el PR está abierto con su resumen y la
pizarra está actualizada. **Nada cuenta como terminado "en el chat".**

## 5. Seguridad de credenciales

- Tokens/credenciales: SOLO en línea de comando (variables de entorno,
  helpers de git inline). JAMÁS en ficheros, logs, commits o mensajes.
- Al terminar la ronda, el dueño revoca los tokens.
- Nunca imprimir credenciales ni pegarlas en el chat.

## 6. Integración (solo integrador)

- Merges a `main` SERIALIZADOS, uno a uno, en el orden que decida el dueño.
- Tras cada merge: regenerar motor si tocó `src/`, humo contra `main`,
  deploy de staging a `pages` (`scripts/deploy_pages.py`), humo contra el
  vivo, sello nuevo, worklog.
- Fijar `prod` (FTP a producción) solo con visto bueno explícito del dueño
  ("promociona").

## 7. Candados técnicos

- `main` está protegida: push directo rechazado; todo entra por PR.
- El historial de `main` no se reescribe (no force push).
