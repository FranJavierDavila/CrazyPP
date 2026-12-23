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
1. Antes de empezar, lee AGENTS.md y docs/BRANCH_REGISTRY.md.
2. Parte siempre de `main` actualizada y crea una rama propia (`w/<tarea>`, `fix/<zona>-<tarea>` o `feat/<zona>-<tarea>`) con Pull Request hacia `main`. NUNCA toques la rama `production` ni hagas `push --force`.
3. NO modifiques `public/modules/physics_engine.js` (PAL1), ni `deploy/podman/*`, ni `.github/workflows/publish-prod.yml`, ni `hub/data/*`, ni archivos `.env`.
4. En `hub/` (Next.js 16 + Turbopack), los componentes `"use client"` solo pueden usar `import type` al importar módulos que usen `node:fs`.
5. No dupliques sistemas existentes (telemetría unificada en `/api/telemetry/ingest` y `/admin/telemetry`, admin bajo `HUB_ADMIN_TOKEN`, correo en `hub/src/lib/mailer.ts`).
6. RESPETA SIEMPRE las reglas de rendimiento VR 90–120 FPS (AGENTS.md §2.5): 0 PointLights, stencil:false, sombras estáticas horneadas (castShadow=false en bola/palas/avatares/troqueles), techos MeshBasicMaterial + paredes/suelo MeshLambertMaterial + AmbientLight, sin discard ni castShadow en avatar_ik.js, updateBoneChain en IK, texGen++ en champRoom si cargas texturas, y assets optimizados (opt_avatar_glbs.mjs / opt_scene_assets.mjs).
7. Al terminar: ejecuta `node scripts/check_perf_invariants.mjs` (si tocas juego VR/assets), las pruebas y `tsc --noEmit` (si tocas `hub/` o `server/`), verifica `git status` y entrega: rama, commit, archivos tocados y resultado de tests en el PR hacia `main`.
```
