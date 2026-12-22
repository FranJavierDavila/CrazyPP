# CRAZYPP · Protocolo de Coordinación Multi-Agente

> **Arquitecto Jefe / Integrador:** Antigravity (control de arquitectura, revisiones, ramas, integración a producción y despliegues).  
> **Agentes colaboradores (z.ai u otros):** correcciones puntuales, mejoras acotadas y tareas aisladas bajo las reglas de este documento.

---

## 1. Rama base obligatoria y política Git

1. **Rama oficial de desarrollo integrado:** `feat/v2-authoritative-server-podman` (consultar siempre [docs/BRANCH_REGISTRY.md](docs/BRANCH_REGISTRY.md)).
2. **Rama de despliegue automático a producción (`production`):** protegida en GitHub. Cada `push`/merge en `production` dispara `.github/workflows/publish-prod.yml`, que compila y publica `ghcr.io/franjavierdavila/crazypp-server:prod` y `ghcr.io/franjavierdavila/crazypp-hub:prod` para que el servidor Debian 12 los descargue con `podman auto-update`. **PROHIBIDO para agentes externos commitear o hacer push a `production`.**
3. **PROHIBIDO partir de la rama legada `main` (`a50929c8`) ni de `avt2-fase201`:** pertenecen a un linaje antiguo de `game.html` (`v3.11.76-AV3`) incompatible con `v3.16.0-AUD18 + Servidor v2 + Hub`.
4. **Cada agente externo DEBE trabajar en su propia rama corta:**
   - Correcciones: `fix/<zona>-<descripcion-corta>` (ej. `fix/hub-mobile-nav`, `fix/vr-audio-gain`)
   - Mejoras: `feat/<zona>-<descripcion-corta>` (ej. `feat/hub-club-badges`)
5. **PROHIBIDO para agentes externos:**
   - Commitear directamente sobre `production`, `feat/v2-authoritative-server-podman`, `main` o `pages`.
   - Hacer `git push --force`, `git reset --hard` sobre ramas compartidas, o fusionar ramas sin revisión del Arquitecto Jefe.
   - Commitear `hub/data/*`, ficheros `.env`, secretos, ni los 21 PNG históricos borrados `public/captura-v234..v249-*.png`.

---

## 2. Mapa de módulos y líneas rojas (archivos protegidos)

| Zona | Ruta | Propietario / Regla |
| --- | --- | --- |
| **Motor físico VR (`PAL1`)** | `public/modules/physics_engine.js`, núcleo físico en `public/game.html` | **LÍNEA ROJA.** No tocar sin autorización expresa del propietario. |
| **Juego VR estático** | `public/`, `src/game/` | Cambios solo bajo alcance explícito. Usar siempre rutas relativas (`./`) o `/play/`. |
| **Servidor Autoritativo v2** | `server/src/`, `shared/` | No cambiar protocolos binarios (`/ws`, `0xA1`/`0xA2`) sin coordinar con `hub/`. |
| **CrazyPP Hub (Next.js 16)** | `hub/src/` | Componentes `"use client"` **NUNCA** importan runtime de `hub/src/lib/*` con `node:fs` (usar `import type`). |
| **Despliegue y MyVestaCP** | `deploy/podman/myvestacp/*`, `deploy-debian12-podman.sh` | Solo modificaciones revisadas por el Arquitecto Jefe. Nunca exponer puertos internos (`2567`, `3001`, `6379`) fuera de `127.0.0.1`. |

---

## 3. Regla de cero duplicidades

- **Telemetría:** Existe **UN ÚNICO** receptor (`POST /api/telemetry/ingest`) y **UN ÚNICO** panel (`/admin/telemetry`). No crear nuevos dashboards HTML sueltos (`telemetria.html`, `metrics.html`) ni microservicios extra en puertos nuevos.
- **Administración:** Todas las pantallas de gestión viven en `hub/src/app/admin/*` y comparten el mismo `HUB_ADMIN_TOKEN`.
- **Correo oficial:** `crazypp2026@gmail.com` gestionado únicamente a través de `hub/src/lib/mailer.ts`.

---

## 4. Checklist obligatorio antes de entregar una rama

Antes de avisar al propietario o al Arquitecto Jefe:

1. Ejecutar la batería de pruebas de la zona modificada:
   - En `hub/`: `node --import tsx --test tests/*.test.ts` y `node node_modules/typescript/bin/tsc --noEmit` (0 errores).
   - En `server/`: `npm test` / `tsc --noEmit`.
2. Comprobar `git status --short` y `git diff --stat`: solo deben aparecer archivos estrictamente ligados a la tarea.
3. Dejar un resumen corto al cerrar la tarea:
   - Rama y commit SHA.
   - Qué se cambió y por qué.
   - Qué pruebas se ejecutaron y resultado.
   - Si requiere reconstruir contenedor (`crazypp-hub`, `crazypp-server`) o subir estáticos a `/public_html/play/`.

---

## 5. Prompt compacto listo para pegar en agentes de z.ai

```text
Trabajas como agente colaborador en el repositorio CRAZYPP. El Arquitecto Jefe (Antigravity) revisa e integra todos los cambios.
REGLAS ESTRICTAS:
1. Antes de tocar nada, lee AGENTS.md y docs/BRANCH_REGISTRY.md.
2. Crea siempre una rama nueva desde `feat/v2-authoritative-server-podman` con nombre `fix/<zona>-<tarea>` o `feat/<zona>-<tarea>`. NUNCA trabajes sobre `main` antigua ni commitees directo en `production` ni en `feat/v2-authoritative-server-podman`.
3. NO modifiques `public/modules/physics_engine.js` (PAL1), ni `deploy/podman/myvestacp/*`, ni `hub/data/*`, ni archivos `.env`, ni hagas `push --force`.
4. En `hub/` (Next.js 16 + Turbopack), los componentes `"use client"` solo pueden usar `import type` al importar módulos que usen `node:fs`.
5. No dupliques sistemas existentes (telemetría unificada en `/api/telemetry/ingest` y `/admin/telemetry`, admin bajo `HUB_ADMIN_TOKEN`, correo en `hub/src/lib/mailer.ts`).
6. Al terminar: ejecuta las pruebas y `tsc --noEmit`, verifica `git status` y entrega: rama, commit, lista de archivos tocados y resultado de tests para revisión del Arquitecto Jefe.
```
