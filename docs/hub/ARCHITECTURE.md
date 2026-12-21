# CrazyPP Hub — Arquitectura Técnica

> **Dominio de producción:** `https://crazypp.kendra.es` (Hub en `/`, CrazyPP VR en `/play`, Servidor Autoritativo v2 en `/ws` y `/api/*`).  
> **Principio rector:** Cero acoplamiento con `CrazyPP/public/game.html`, `src/game/modules/physics_engine.js` (`PAL1`) ni con el régimen de Doble Pista del cliente WebXR.

---

## 1. Visión del Ecosistema

CrazyPP se organiza en **3 interfaces** que consumen servicios comunes con despliegue independiente:

1. **CrazyPP VR (`/play`)**: PWA WebXR actual (`3.16.0-AUD18` + `ServerLink v2.0.0`). Mantiene intactos motor físico (`physics_engine.js` / `PAL1`), perfiles locales (`window.__PP_PERFILES` vía proxy `localStorage`), modo offline y PWA.
2. **CrazyPP Hub Desktop & Mobile (`/`)**: Aplicación independiente ubicada en `CrazyPP/hub/` (Next.js 16, React 19, TypeScript `strict: true`, Tailwind CSS v4, Three.js `0.186.1`).
3. **Panel Administrativo (`/admin/beta` y futuros módulos)**: Protegido en servidor por autenticación/token administrativo.

```mermaid
flowchart TB
    VR["CrazyPP VR (/play)<br/>WebXR PWA + Perfiles Locales"]
    HUB["CrazyPP Hub (/)<br/>Desktop & Mobile · Next.js 16 + Three.js"]
    ADMIN["Admin (/admin/*)"]

    CADDY["Caddy TLS Gateway<br/>crazypp.kendra.es"]

    HUB_SRV["Hub App & API (:3001)<br/>Fase 1: Beta/Admin/SSR<br/>Fase 2+: hub-api Fastify + Auth/Sync/Clubs/Chat"]
    GAME_SRV["Authoritative Game Server v2 (:2567)<br/>WS + WebRTC + TableSim + Tournaments + Presencia"]

    PG[("PostgreSQL 16 (Fase 2+)<br/>Fase 1 dev: JSON store desacoplado")]
    REDIS[("Redis 7<br/>Presencia · Rooms · Pub/Sub · QR Nonces")]

    VR <--> CADDY
    HUB <--> CADDY
    ADMIN <--> CADDY

    CADDY -->|/play, /play/*| VR_STATIC["Estáticos VR (public/)"]
    CADDY -->|/ws, /api/rooms, /api/tournaments, /api/presencia, /api/invita| GAME_SRV
    CADDY -->|/, /api/beta, /api/admin/*| HUB_SRV

    HUB_SRV <--> PG
    HUB_SRV <--> REDIS
    GAME_SRV <--> REDIS
```

---

## 2. Reglas de Aislamiento respecto a CrazyPP VR

- **No tocar `PAL1` ni `physics_engine.js`:** Ningún código del Hub importa módulos internos del motor físico.
- **No ejecutar `scripts/build_game.py --escribir`:** El cliente VR opera en régimen Doble Pista; el Hub tiene su propio ciclo de build y despliegue (`CrazyPP/hub`).
- **Activos compartidos versionados por script:** Los recursos visuales y 3D del Hub se generan de forma reproducible mediante `hub/scripts/sync-assets.mjs` desde los orígenes (`ESQUELETOS/Personajes/maquina.glb`, `CrazyPP/public/assets/...`, `Droide/`, `CLANES/`) optimizando peso para web sin alterar jamás los archivos fuente.
- **Integración progresiva con VR (Fases 2–4):**
  - **Fase 1 (actual):** 0 líneas modificadas en el juego VR.
  - **Fase 2:** Módulo opt-in `hub_sync.js` (feature flag `PP_HUB_SYNC`) sobre `window.__PP_LS_NATIVO` + flujo QR sin tocar física ni perfiles sin confirmar.
  - **Fase 3:** Canal de clubes y chat WS común para web y visor.
  - **Fase 4:** Observación no invasiva de partidas sobre `TableSim` (`server/src/rooms/room.ts`) y `window.__PP_LIVE` (`07_tail.html`).

---

## 3. Escena 3D de Máquina en el Hub

- **Modelo real optimizado:** `hub/public/assets/models/maquina_hub.glb` (~0.7–1.2 MB frente a 13.28 MB originales), preservando los 67 nodos `mixamorig` y `PaddleSocket`.
- **Encuadre coherente con geometría medio-cuerpo:** Máquina emerge sobre un pedestal holográfico concéntrico con degradado alpha en espacio mundo (`vWorldY`), eliminando visualmente el corte a medio muslo.
- **Animación Híbrida:** `AnimationMixer` (`basico_idle.glb` retargeteado cuando aplica) + respiración orgánica + IK analítica cerrada de 2 huesos (`solveTwoBoneWorld` + `applyWorldDeltaFromRest`) sobre `mixamorig:{Left|Right}{Shoulder,Arm,ForeArm,Hand}`, pose de dedo índice señalando, torsión de columna (`Spine/Spine1/Spine2`) y mirada amortiguada (`Neck/Head`, clamps anatómicos estrictos).
- **Gestión de GPU:** Cuando se abre una escena secundaria 3D (`En Directo` o `Desafío de Máquina`), la escena del portal se pausa automáticamente (`setPaused(true)`) y cada escena secundaria libera geometrías, materiales y renderer al cerrarse (`dispose()`).
