# CrazyPP Live 3D Broadcast — Auditoría Técnica, Contratos y Arquitectura

> **Estado:** Fase A (Auditoría real + Contratos v1 + Adaptador Quest read-only + Prototipo de 2 avatares en escena independiente `/live/broadcast`).  
> **Regla de oro:** Cero modificaciones en `PAL1` (`physics_engine.js`), `public/game.html`, `src/game/core/*` ni `CrazyPP/server/`.

---

## 1. Inventario Real de Avatares, Rigs, Animaciones y Equipamiento

### 1.1 Modelos 3D ya embarcados en el proyecto

| Archivo | Tamaño | Vértices / Triángulos | Rig / Esqueleto | `PaddleSocket` | Estado Web |
| --- | ---: | ---: | --- | :---: | --- |
| `CrazyPP/public/assets/avatares/basico.glb` | 1.10 MB | 6,263 / 10,451 | Mixamo 66 joints (`mixamorig:*`) | Sí (`RightHand`) | Listo (escenificado en `hub/public/assets/avatars/`) |
| `CrazyPP/public/assets/avatares/b_female.glb` | 1.43 MB | 6,475 / 10,636 | Mixamo 66 joints (`mixamorig:*`) | No (socket sintetizado) | Listo (escenificado en `hub/public/assets/avatars/`) |
| `CrazyPP/hub/public/assets/models/maquina_hub.glb` | 778 KB | 4,674 / 7,159 | Mixamo 52 joints (`mixamorig:*`) | Sí (`RightHand`) | Optimizado (-94% desde 12.67 MB) |
| `CrazyPP/public/assets/pala/pala_pro.glb` | 34 KB | 684 / 384 | Estático (`rubber_pro`, `carbon_pro`) | N/A | Listo (ya en `hub/public/assets/models/`) |
| `CrazyPP/public/assets/pala/pala.glb` | 216 KB | 1,850 / 1,816 | Estático (5 mallas, WebP + quant) | N/A | Listo |
| `CrazyPP/public/vr_arm.glb` | 433 KB | 4,152 / 7,308 | 42 joints no-Mixamo | No | Sin uso en el código actual |

### 1.2 Personajes y accesorios fuente fuera de `CrazyPP/public/` (`ESQUELETOS/`)
- Personajes en `Y:\TRABAJOS\IA\CRAZYPP\ESQUELETOS\Personajes\`: `zombi.glb` (14.42 MB), `maquina.glb` (13.28 MB), `ElonMusk.glb` (9.48 MB), `forajido.glb` (8.75 MB), `zuki.glb` (5.98 MB), `astro.glb` (5.86 MB), `trump.glb` (5.05 MB), `Wizard.glb` (2.41 MB), `Clown.glb` (1.34 MB).
- Accesorios estáticos ligeros: `Hat.glb` (92 KB) y `sun_glasses.glb` (112 KB).
- **Diagnóstico de peso:** todas las mallas tienen conteo poligonal bajo (7k–14k tris); **>90% del peso son texturas PNG 2048² sin compresión**. Aplicando el mismo pipeline ya validado en `hub/scripts/sync-assets.mjs` (1024² WebP/JPEG + cuantización), cada personaje baja a **400–850 KB** manteniendo intactos `mixamorig:*` y `PaddleSocket`.

### 1.3 Clips de animación mocap (`CrazyPP/public/assets/avatares/mocap/`)
- **15 clips mesh-less listos para web** (123–266 KB cada uno, ~2.95 MB en conjunto): `idle`, `saque`, `saque_reves`, `golpe_bajo`, `golpe`, `golpe_alto`, `defensivo`, `reves`, `reves_bajo`, `reves_medio`, `reves_alto`, `dejada_derecha`, `dejada_reves`, `estirada_derecha`, `estirada_reves`.
- 2 clips adicionales en `ESQUELETOS/Movimientos/` aún sin depurar (`basico_victoria.glb` 1.30 MB y `basico_saque_pendulo_reverso.glb` 1.22 MB).

### 1.4 Personalización, equipamiento y advertencia de divergencia
- **Avatar 3D propio:** almacenado en `localStorage: pp_avatar3d_mio` (`basico | female`), compartido online vía `{ k: 'av3', id }`.
- **Palas y skins:** 9 skins en `CONFIG_PIELES.pieles` (`clasica`, `fuego`, `hielo`, `oro`, `arcoiris`, `carbon`, `neon`, `fantasma`, `campeon`) guardadas en `ppxr_train_v1.skin` y sincronizadas vía campo `sp` (`carbon` sustituye la malla por `pala_pro.glb`).
- **Insignias y perfil 2D:** 24 avatares 2D (`b0..b23`), 20 marcos (`m1..m20`), país (`pp_perfil_v1`), 6 logros core (`ppxr_stats_v1.ach`) y 6 insignias de campeonato.
- **Indumentaria y accesorios 3D:** aún no existe UI de tienda de ropa, pero `public/game.html` ya dispone del gancho data-driven `_avAplicarEstetica` (`spec.estetica.materiales` y `spec.estetica.complementos` sobre huesos o `headAccessoryMount`).
- **Divergencia detectada:** `CrazyPP/public/game.html` (65,154 líneas) va adelantado respecto a `src/game/core/c12_pingponggame.js` (34,691 líneas) en la tienda 3D (`tienda:av3d`) y `_avAplicarEstetica`, mientras que `avatar_ik.js` (7,984 líneas) es idéntico byte a byte en ambos sitios.

---

## 2. Inventario de Datos de Tracking Existentes en Quest

| Fuente en runtime (`window.__PP_GAME`) | Datos disponibles | Espacio de coordenadas |
| --- | --- | --- |
| `game.camera` | Posición + cuaternión del HMD (cabeza) | Rig-local (`rig` recentrado al inicio XR) |
| `game.grips[0..1]` | Posición + cuaternión de ambos mandos | Rig-local |
| `game.paddleMounts[0..1]` | Transformación visual exacta de la pala (`grip * offset`) | Mundo / Rig-local |
| `game.paddleHand`, `game.ballHand`, `game.handOf`, `game.connected` | Mano dominante, mano libre, lateralidad y estado de tracking | Metadatos |
| `game.controllerPaddles[i]` | `pos`, `prevQuat`, `vel` (Kalman), `velInst`, `omega` | Rig-local (solo lectura) |
| `game.ball` / `game.events` / `game.rules` | Posición/velocidad/spin de pelota, eventos (`paddle`, `table`, `net`), marcador/sets/saque/rally | Rig-local (centro mesa `z = -1.6`, `y = 0.76`) |
| `window.__PP_PERF`, `window.__PP_XR_HZ()` | FPS EMA/min, tiempo CPU XR por frame (`emaMs`), frecuencia real | Telemetría |

- **Tracking de torso/pelvis/piernas:** Quest NO expone tracking nativo de pelvis ni piernas. `avatar_ik.js` ya implementa reconstrucción 3-puntos (`vrTrackActive`) con filtros One-Euro, `vrCrouchM`, `vrBodyYaw`, IK analítica de 2 huesos en ambos brazos y descomposición de muñeca (`70% ForeArm / 30% Hand`), sin IK de piernas.
- **Protocolos ya existentes en el repo:**
  - `PPNET` (`net_engine.js`): bloque binario de **31 bytes** (`hp, hq, lp, lq, rp, rq, fl`) a `60 Hz` (degrada a `30 Hz`).
  - Servidor v2 (`shared/src/extPacket.ts`): `ROSTER_POSES` (`0xA1`, 33 B/jugador) y `BALL_STATE` (`0xA2`, 49 B), pero actualmente bloqueados en salas `1v1` (`maxMembers = 2` y `if (this.mode !== '1v1')` en `server/src/rooms/room.ts`).
  - `window.__PP_LIVE` (`07_tail.html`): emite a `30 Hz` solo pelota + 2 palas (sin cabeza, mano libre ni `AvatarManifest`).

---

## 3. Diagrama de Comunicación (Dos Visores Quest → LIVE → Espectadores)

```mermaid
flowchart LR
  QA["Visor Quest A<br/>(PAL1 intacto)"] -->|Read-only __PP_GAME| LA["LivePoseAdapter A<br/>Manifest 1x + Pose 30Hz"]
  QB["Visor Quest B<br/>(PAL1 intacto)"] -->|Read-only __PP_GAME| LB["LivePoseAdapter B<br/>Manifest 1x + Pose 30Hz"]

  LA -->|POST /manifest + /pose| RELAY["Live Broadcast Hub<br/>(Fase A: Hub SSE<br/>Fase B: v2 Server 0xA1/0xA2)"]
  LB -->|POST /manifest + /pose| RELAY

  RELAY -->|SSE init: Manifests + Score + Poses| V1["Live 3D Scene<br/>Escritorio / Móvil"]
  RELAY -->|SSE frame + event| V2["Pantalla de Evento / TV"]
  V1 -.->|Caché local GLB| ASSETS["CDN / Hub Assets<br/>basico.glb · b_female.glb · pala_pro.glb"]
```

---

## 4. Contrato `AvatarManifest` (v1)

Definido en [`broadcast-types.ts`](../../hub/src/lib/broadcast-types.ts). Se envía **una sola vez al entrar** y solo se reenvía si el jugador cambia de avatar o pala; nunca se transmiten mallas ni texturas por el canal de poses.

```json
{
  "manifestVersion": "1.0",
  "playerId": "acc_player_a",
  "displayName": "AlexVR",
  "clubTag": "SPIN",
  "countryIso2": "ES",
  "avatarId": "basico",
  "avatarVersion": "1.0",
  "bodyVariant": "male",
  "rigVersion": "mixamo-65-v1",
  "heightM": 1.78,
  "handedness": "right",
  "outfit": {
    "primaryHex": "#0e3b70",
    "secondaryHex": "#162447",
    "accentHex": "#ffd257"
  },
  "accessories": [],
  "paddle": {
    "skinId": "fuego",
    "modelUrl": "/assets/models/pala_pro.glb",
    "rubberHex": "#ef4444",
    "edgeHex": "#f97316",
    "gripHex": "#7c2d12"
  },
  "badges": {
    "avatar2dId": "b0",
    "frameId": "m4",
    "insigniaIds": ["primera", "racha3"]
  },
  "assets": {
    "modelUrl": "/assets/avatars/basico.glb",
    "fallbackAvatarId": "basico"
  },
  "updatedAt": "2026-12-21T01:00:00.000Z"
}
```

---

## 5. Contrato `PoseStream` (v1)

- **Coordenadas canónicas:** centradas en la mesa (`centro = (0, 0.76, 0)`, Jugador A en `+Z` mirando hacia `-Z`, Jugador B en `-Z` mirando hacia `+Z`).
- **Frame compacto (`CompactPlayerPose`):** `slot ("A"|"B")`, `seq` (monótono), `gameTimeMs`, `serverTimeMs`, `flags` (bitmask de tracking HMD/izq/der/manoPala/mega), `root? [x,y,z,yaw]`, `head [px,py,pz,qx,qy,qz,qw]`, `leftHand [7]`, `rightHand [7]`, `paddle [7]`, `animState`.
- **Reglas de red y sincronización:**
  - Frecuencia adaptativa en Quest: `30 Hz` nominal → `20 Hz` si FPS `< 70` o cola activa → `15 Hz` si FPS `< 65` o latencia `> 180 ms`.
  - En el broker y en los espectadores se **descartan poses antiguas (`seq <= lastSeq`)** y se interpola con retardo de render de `90 ms` (extrapolación máxima `120 ms`).
  - Los eventos deportivos críticos (`hit`, `bounce`, `net`, `point`, `serve`, `match_end`) llevan `eventId` único y se deduplican en servidor para no perder ni duplicar puntos.
  - Un espectador que entra a mitad de partido recibe inmediatamente `event: init` con ambos `AvatarManifest`, marcador, última bola y últimas poses.

---

## 6. Estrategia de IK y Retargeting Híbrida (`BroadcastAvatarRig.ts`)

1. **Caché compartida + `SkeletonUtils.clone`:** si dos jugadores usan `basico.glb`, la malla y texturas se descargan una sola vez.
2. **Cabeza y cuello:** orientación real del HMD repartida `75% Head / 25% Neck` con límites anatómicos.
3. **Brazos y pala (fidelidad 100%):** IK analítica de 2 huesos (`solveTwoBoneWorld`) en ambos brazos siguiendo las posiciones exactas de `paddle` y mano libre; **nunca se sustituye un golpe real por una animación pregrabada**.
4. **Torso y pelvis:** posición XZ bajo HMD con margen de mesa, orientación `bodyYaw` combinando mirada HMD + línea de hombros, y agachamiento `vrCrouchM` repartido en `Spine / Spine1 / Spine2` (`30/35/35%`).
5. **Locomoción procedimental de piernas:** fase de zancada lateral/frontal proporcional a la velocidad horizontal de la raíz + flexión de rodillas proporcional a `vrCrouchM`, para ofrecer avatares de cuerpo completo desde cualquier cámara de retransmisión.

---

## 8. Protocolo y Harness de Medición en Quest

El adaptador [`hub/public/sdk/live-pose-adapter.js`](../../hub/public/sdk/live-pose-adapter.js) incorpora `window.CrazyPPLiveAdapter.runBenchmark(mode, durationSec)` para medir sobre un visor Quest real los tres escenarios exigidos:

1. **`off`:** partida normal sin publicación LIVE (línea base).
2. **`pose_only`:** publicación de poses corporales a `30 Hz`.
3. **`pose_and_sport`:** publicación completa de poses + pelota + eventos deportivos.

Cada prueba registra `fpsAvg`, `fpsMin`, `xrCpuWorkMsAvg` (`__PP_XR_HZ()`), `serializeUsAvg`, `serializeUsP95`, `heapUsedMb`, `bandwidthKbps`, `sentFrames` y `droppedFrames`, y sube el informe a `/api/live-broadcast/sessions/[matchId]/benchmark` para compararlo en directo en `/live/broadcast`.

---

## 9. Plan de Integración Progresiva con LIVE y Servidor Autoritativo v2

- **Fase A (Completada — Prototipo Real 2 Avatares):** `LivePoseAdapter` read-only para 2 visores Quest + broker SSE en Hub (`/api/live-broadcast/*`) + escena independiente `/live/broadcast` con 2 avatares completos, 4 cámaras adaptativas, 4 perfiles y simulador de saque + rally.
- **Fase B (Completada en Hub — Puente Binario Servidor Autoritativo v2):** decodificador binario exacto [`v2-ext-decoder.ts`](../../hub/src/lib/v2-ext-decoder.ts) compatible byte a byte con `CrazyPP/shared/src/extPacket.ts` (`0xA1` `ROSTER_POSES` y `0xA2` `BALL_STATE`) y endpoint `POST /api/live-broadcast/sessions/[matchId]/v2-packet`. Nota para el despliegue paralelo de `CrazyPP/server/`: cuando se integre la rama del servidor v2, basta habilitar el rol `spectator` en `Room.maxMembers` y abrir `emitExtRosterAndSpectators()` en modo `1v1` en `CrazyPP/server/src/rooms/room.ts` (3 líneas, sin tocar `PAL1`).
- **Fase C (Completada — Unificación Broadcast → Repeticiones 3D y Roster Completo):**
  - Los 7 avatares reales de CrazyPP optimizados y escenificados (`basico`, `female`, `maquina`, `clown`, `wizard`, `astro`, `forajido`, 0.54–1.43 MB cada uno con `PaddleSocket` intacto).
  - Grabación circular acotada en `BroadcastHub` y `LiveBroadcastScene` con exportación directa en 1 clic a `ReplayStore` (`POST /api/live-broadcast/sessions/[matchId]/save-replay` → `/replays/[id]`).
  - Descubrimiento automático de salas 3D activas dentro de la sección `EN DIRECTO` del Hub (`LiveSection.tsx`).
