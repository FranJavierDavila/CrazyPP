# CrazyPP v2 — Auditoría Técnica y Arquitectura de Servidor Autoritativo

> Documento de arquitectura de la rama `feat/v2-authoritative-server-podman` (base: `origin/main` en `1b45313a`, v3.16.0-AUD18 — Doble Pista con `FIS3`, `FLU1`, `PAL1` y `SON18`).

---

## 1. Diagnóstico del Stack Actual (v1 / P2P)

### 1.1 Cliente WebXR y cadena de ensamblado
- **Motor 3D y renderizado:** JavaScript ES Modules vanilla con **Three.js `0.186.1`** (importmap local `./vendor/three/...`), bucle WebXR en `PingPongGame` (`src/game/core/c12_pingponggame.js`) preparado para 72/90/120 Hz.
- **Fuente modular y ensamblado:** La fuente del juego vive en `src/game/` (wrappers HTML `00_head.html`..`07_tail.html`, 14 subsistemas en `src/game/core/` y 5 motores externos en `src/game/modules/`). El script `scripts/build_game.py` ensambla `public/game.html` verificando el orden `ORDER`, los bloques `DEPS-FASE2`, la versión única (`src/game/VERSION.json`) y el sello `MOD90` en los primeros 800 bytes de cada módulo copiado a `public/modules/`.
- **Inyección de motores (`MOD90`):** `05a_modules.html` carga `modules/physics_engine.js`, `modules/audio_engine.js`, `modules/net_engine.js` y `modules/avatar_ik.js`; `05b_mod_shim.js` los puentea al ámbito compartido e invoca sus `init*`.
- **App auxiliar Next.js 16:** La raíz del repositorio contiene además una web Next.js (`src/app/`, `src/components/`) con Prisma/SQLite y microservicios (`mini-services/live-service`, `peer-server`, `telemetria`).

### 1.2 Física actual y árbitro
- **Física (`src/game/modules/physics_engine.js` + `src/game/core/c02_cfg_escena.js`):**
  - Integrador **RK4 + efecto Magnus + arrastre cuadrático** con constantes en `DIMS` y `SERVE_TUNE`.
  - Detección continua (**CCD por SDF**) de pala (disco con canto redondeado y cápsula), mesa, red y suelo/paredes en rejilla fija `MAX_SUBSTEP_DT = 1/480` s con acumulador por bola (`ball.__ppAcc`), garantizando invarianza a 72/90/120 Hz.
  - Función principal: `stepPhysics(dt, ball, paddles, events, extraCrossObserver)`.
- **Árbitro (`Rules` en `src/game/core/c06_logros_stats_ia_rival.js`):**
  - Máquina de estados (`serve` → `rally` → `point` → `over`), saque ITTF, mejor de 3 (`bestOf`), modo `match`, `duelos` y `survival`, y soporte de dobles por *slots* (`setDobles`).
  - En red v2 P2P activa `_netGuard` y `_isGuest`.

### 1.3 Red Peer-to-Peer actual (`NetLink` y `DoblesMesh`)
- **Señalización:** PeerJS (`peer.connect` con prefijo `ppxr3-` y códigos de 5 caracteres `CODE_CHARS`) + voz por `MediaConnection`.
- **Transporte WebRTC v2 (`net_engine.js`):** El invitado abre un `RTCPeerConnection` contra el anfitrión con dos DataChannels:
  - `fast`: `{ ordered: false, maxRetransmits: 0 }` (semántica UDP) con protocolo binario **`PPNET` (PROTO 3)**: cabecera de 21 B (`seq`, `ack`, `ackBits`, `sendTime`, `echoTime`, `echoDelay`), pose de 31 B (cuaterniones *smallest-three* + ancla Y), bloques de IA opcionales (`F_AI`) y eventos (`HIT`, `HANDOFF`, `SNAP`) con `id` monótono.
  - `rel`: `{ ordered: true }` para control JSON (`hello2`, `tick2/tock2`, `ready2`, `mstart`, `claim/ack`, `resync`, `resync-req`, `pause/resume`, `mend`, `pow`, `av3`, `hallv`, `v2off`, `ice-restart`).
  - Túnel de emergencia (`_tunnel`): envía los paquetes binarios `PPNET` sobre la conexión fiable cuando ICE no abre.
- **Autoridad y marcos:**
  - La simulación de bola es distribuida (`BallAuth`: `held` / `own` / `ghost` / `auth`, con `HANDOFF` al cruzar `tableCenterZ = -1.6`).
  - El **casco anfitrión** actúa como reloj de referencia, dicta transiciones (`mstart`, `resync`) y arbitra disputas.
  - Los eventos de bola viajan pre-espejados al marco del receptor (`_stateNet`: `[-x, y - T, -3.2 - z]`, `_velNet`/`_spinNet`: `[-x, y, -z]`); las poses viajan crudas y el receptor espeja X/Z (`posFromNetPose`) y conjuga el cuaternión 180° en Y (`quatFromNet`).
  - **Dobles 4 (`modules/net_dobles.js`):** Malla completa de 6 enlaces P2P (`DoblesMesh`) con árbitro en el casco A1.

---

## 2. Matriz de Reutilización, Refactorización y Reemplazo

| Módulo / Componente | Decisión | Detalle |
|---|---|---|
| `src/game/modules/physics_engine.js` | **Intacto** | Cargado directamente por servidor y cliente como única fuente de verdad física. |
| `src/game/core/c02_cfg_escena.js` | **Intacto** | Constantes `DIMS`, `SERVE_TUNE`, `BOLA_ASPECTOS` compartidas sin duplicación. |
| `PPNET` (códec binario, `JitterBuf`, `NetClock`, `BallAuth`, `Validator`) | **Intacto** | Reutilizado tanto en `ServerLink` como en el servidor (`shared/src/legacy.ts`). |
| `audio_engine.js`, `avatar_ik.js`, `c07`, `c08`, `c10`, `c11`, `c13`, `c14`, IA y modos offline | **Intactos** | Cero regresiones en render, sonido, menús, IA, tienda, avatares y campeonatos offline. |
| `src/game/core/c06_logros_stats_ia_rival.js` (`Rules`) | **Refactor mínimo** | Añade flag `_srvAuth` (desactivado por defecto) para que en modo servidor autoritativo `applyPoint`/`retryServe` locales no muten marcador sin orden del servidor. |
| `src/game/core/c12_pingponggame.js` | **Refactor mínimo** | Instancia `PP_SRV.ServerLink` si `PP_SRV.enabled()` es verdadero; si no, `NetLink` clásico. |
| `04_boot.html`, `05a_modules.html`, `05b_mod_shim.js`, `build_game.py`, `sw.js`, scripts deploy | **Refactor mínimo** | Variables `PP_GAME_SERVER` / `PP_NET_MODE`, carga e init de `modules/net_server.js` y registro en caché/empaquetado. |
| Lógica de host/anfitrión en el visor (`PeerJS` host, árbitro host, malla `DoblesMesh` en modo servidor) | **Reemplazado** | En modo servidor, todos los visores son clientes ligeros (`role = 'guest'`); el servidor dedicado asume señalización, reloj, simulación física, validación y arbitraje. |

---

## 3. Arquitectura Propuesta (v2)

### 3.1 Estructura de carpetas
```text
/
├── shared/
│   ├── three.mjs                  # Re-export único de three (evita instancias duplicadas)
│   └── src/
│       ├── constants.ts           # Constantes de red, modos, roles y límites
│       ├── frames.ts              # Involuciones de marco (A/B <-> canónico) y perspectiva
│       ├── lobby.ts               # Contratos y validadores del protocolo WS de control
│       ├── extPacket.ts           # Paquetes binarios de extensión (nibble 0xA: ROSTER_POSES, BALL_STATE)
│       ├── legacy.ts              # Cargador Node de physics_engine, c02, c06 (Rules) y PPNET
│       └── legacy.d.ts
├── server/
│   ├── package.json               # Node 22 + TS + ws + node-datachannel + ioredis + esbuild
│   ├── tsconfig.json
│   ├── scripts/build-client.mjs   # Empaqueta /client -> src/game/modules/net_server.js
│   ├── src/
│   │   ├── config.ts / log.ts / metrics.ts / http.ts / session.ts / index.ts
│   │   ├── ws/gateway.ts          # WebSocket WSS (señalización, lobby, control, túnel binario)
│   │   ├── rtc/rtcManager.ts      # WebRTC DataChannels en servidor (answerer) con node-datachannel
│   │   ├── compat/v2host.ts       # Emulador de anfitrión v2 (seq/ack, clock, hello2/mstart/resync)
│   │   ├── sim/                   # tableSim.ts, history.ts (rewind), hitValidator.ts
│   │   ├── rooms/                 # room.ts, roomManager.ts, roles.ts (1v1, 2v2, equipos <=10)
│   │   ├── tournament/            # bracket.ts, service.ts
│   │   └── store/                 # store.ts (MemoryStore + RedisStore)
│   └── test/
│       ├── unit/                  # Tests unitarios (frames, extPacket, legacy, brackets, roles)
│       ├── contract/              # Tests de contrato con NetLink y ServerLink reales (WS y RTC)
│       └── load/                  # Prueba de carga 4 y 10 clientes a 60 Hz
├── client/
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts               # Exposición global PP_SRV
│       ├── serverLink.ts          # ServerLink extends NetLink (cliente ligero + fallback WSS/P2P)
│       ├── wsTransport.ts         # Cliente WS con reconexión, ping RTT y canales binarios 0x01/0x02
│       ├── voice.ts               # VoiceMesh P2P de audio señalizado por el servidor
│       ├── remoteRoster.ts        # Buffer adaptativo e interpolación para <=9 entidades remotas
│       └── types/legacy.d.ts
└── deploy/podman/
    ├── Containerfile              # Multi-stage rootless (USER node)
    ├── podman-compose.yml         # crazypp-server + crazypp-redis
    ├── .env.example
    ├── quadlet/                   # crazypp.network, crazypp-redis.container, crazypp-server.container
    ├── scripts/                   # up-local.sh, up-local.ps1, install-quadlets.sh
    ├── Caddyfile.example
    ├── nginx.conf.example
    └── SYSADMIN_HANDOFF.md
```

### 3.2 Decisiones de arquitectura
1. **Stack del servidor:** Node.js 22 LTS + TypeScript con arquitectura modular propia (`ws` + `node-datachannel` + `ioredis` opcional). Se elige frente a Colyseus porque Colyseus solo provee transporte WebSocket y su propio serializador, mientras que CrazyPP requiere **WebRTC DataChannels no ordenados/no fiables**, compatibilidad directa con el códec binario `PPNET` y control determinista del bucle de simulación.
2. **Única fuente de verdad física:** `shared/src/legacy.ts` carga directamente en Node `physics_engine.js`, `c02_cfg_escena.js`, `Rules` (`c06`) y `PPNET` (`net_engine.js`). No se reescriben ecuaciones.
3. **Topología estrella y cliente ligero:** Todos los visores operan con `role = 'guest'`. El servidor actúa como reloj de referencia y árbitro neutral, emulando el protocolo v2 de anfitrión (`v2host.ts`) para aprovechar sin regresiones toda la interpolación, predicción fantasma y *catch-up* visual ya probados en el cliente.
4. **Transporte híbrido con fallback:** WebRTC DataChannels (`fast` no fiable/no ordenado + `rel` fiable) cuando UDP está abierto; si el canal no abre en 8 s (o `?srvws=1`), *fallback* automático al túnel binario sobre WSS (`0x01` PPNET, `0x02` extensiones).
5. **Autoridad por modo:**
   - **`match` (normal):** Simulación autoritativa completa en el servidor (`TICK_RATE` 60–120 Hz), validación de golpes con *rewind* de historial (`HIT_MAX_REWIND_MS`), `HANDOFF` autoritativo en el cruce de red, y puntos dictados exclusivamente por el servidor (`Rules._srvAuth = true` en clientes).
   - **`duelos` (poderes de pala):** Modo arbitraje de reclamos (`_srvAuth = false`), donde el servidor media, valida plausibilidad y resincroniza ante disputas sin romper los poderes locales.
6. **Coexistencia y cero regresiones:** Controlado por `window.PP_GAME_SERVER` y `window.PP_NET_MODE` (`auto` | `server` | `p2p`). Si no hay servidor configurado o falla el WS en `auto`, `ServerLink` delega en `NetLink` P2P (`_p2p = true`).

### 3.3 Diagramas

```mermaid
flowchart LR
  subgraph Visores["Clientes WebXR (role='guest')"]
    C1["Visor A (1v1 / Activo)"]
    C2["Visor B (1v1 / Activo)"]
    C3["Banquillo / Espectadores (<=8)"]
  end
  subgraph Cloud["Podman Rootless"]
    Proxy["Nginx / Caddy (TLS 443)"]
    Srv["CrazyPP Server (Node 22 + TS)\nWSS + WebRTC DataChannels\nSimulación 120 Hz + Rules"]
    Red["Redis (Opcional)\nSalas / Torneos"]
  end
  C1 -- "WSS 443 + WebRTC UDP 40000-40100" --> Proxy
  C2 -- "WSS 443 + WebRTC UDP 40000-40100" --> Proxy
  C3 -- "WSS / WebRTC 20 Hz" --> Proxy
  Proxy -- "WS /ws + HTTP /api" --> Srv
  Srv <--> Red
```

```mermaid
sequenceDiagram
  participant A as Visor A (guest)
  participant S as Servidor Autoritativo
  participant B as Visor B (guest)
  A->>S: WS hello + room.create
  S-->>A: room.created (code)
  B->>S: WS hello + room.join (code)
  S-->>A: room.ready (role=guest)
  S-->>B: room.ready (role=guest)
  Note over A,B: Handshake v2 (SDP/ICE -> DataChannels fast/rel + hello2 + tick2/tock2)
  S-->>A: rel mstart (serverTime + 3s, fs='host')
  S-->>B: rel mstart (serverTime + 3s, fs='ai')
  A->>S: fast HIT (saque, tHit) [respuesta local instantánea + háptica]
  S->>S: Valida + rewind + stepPhysics(now - tHit)
  S-->>B: fast HIT (espejado a marco B)
  S-->>B: fast HANDOFF (al cruzar tableCenterZ)
  S-->>A: fast SNAP (30 Hz mientras vuela)
  Note over S: Bola bota doble o sale -> Rules.applyPoint()
  S-->>A: rel claim + resync completo
  S-->>B: rel claim + resync completo
```

---

## 4. Alcance de Integración en el Visor (Honesto)

- **1v1 (`normal` y `duelos`, mejor de 3, revancha, pausa/reanudación, reconexión, skins/hall/avatar 3D):** Integrado de punta a punta en el visor WebXR vía `ServerLink`.
- **2v2, equipos (hasta 10 jugadores con roles `active_player` / `bench` / `spectator`, rotación y múltiples mesas) y torneos (brackets y REST):** Implementados al 100 % en el servidor, protocolo compartido (`/shared`), bots de prueba de carga (`npm run test:load`) y librería cliente (`RemoteRoster` + paquetes de extensión `0x02`).
- **Fase siguiente (fuera de este refactor mínimo del visor):** Conectar la UI/escena VR del casco para pintar hasta 9 avatares simultáneos mediante `RemoteRoster` y navegar entre mesas en salas `team`; actualmente las salas `doblesIA`/`dobles4` en el casco siguen usando el camino P2P clásico (`_p2p = true`) sin regresiones.


---

## 5. Auditoría de `net.role` en `c12_pingponggame.js`

Todos los puntos donde `c12_pingponggame.js` consulta `this.net.role` fueron auditados para garantizar que operar siempre como `role = 'guest'` en `ServerLink` no bloquea ningún flujo de 1v1:

| Categoría | Líneas aproximadas | Comportamiento con `role = 'guest'` en `ServerLink` |
|---|---|---|
| Arranque / `mstart` / revancha | `2249, 2454` | `guest` llama `sendRematch()` (`{k:'r'}`) y arranca al recibir `mstart` del servidor. |
| Espejo de marcador y sacador | `2313, 2344, 33586` | `guest` traduce perspectivas de `mstart`/`resync` recibidos del servidor. |
| Skins / Hall del anfitrión | `16801..17871` | `guest` aplica `sk` y `hp` enviados por el servidor en `hello2`. |
| Resync / autoridad de puntos | `2429, 33115, 33226, 33284` | En `match`, `Rules._srvAuth = true` delega puntos/resync al servidor; en `duelos`, el servidor arbitra `claim`/`ack`/`resync`. |
| Dobles (`doblesIA` / `dobles4`) | `2064..2215, 30429..30467` | En el visor, `hostRoom()`/`joinRoom()` activan `_p2p = true` para estos modos hasta la fase siguiente. |

---

## 6. Especificación de Protocolo v2

### 6.1 Canal WebSocket de Control (`/ws`, JSON texto)
| Dirección | Mensaje (`t`) | Campos clave | Propósito |
|---|---|---|---|
| C → S | `hello` | `proto`, `build`, `name`, `resume?` | Registro de sesión o reanudación tras corte |
| S → C | `welcome` | `sid`, `resumeToken`, `serverTime`, `ice` | Entrega token de reconexión y servidores ICE |
| C → S | `room.create` | `mode`, `md`, `vis`, `sk`, `sp`, `hp`, `av3`, `teamCfg?`, `tournamentMatchId?` | Crea sala 1v1, 2v2 o equipo (≤10) |
| C → S | `room.lookup` / `room.join` | `code`, `role?`, `sp`, `av3` | Consulta o unión a sala existente |
| S → C | `room.state` | `code`, `mode`, `members[]`, `tables[]`, `teamScore?`, `paused` | Estado vivo del roster, roles y marcadores |
| S → C | `room.ready` | `code`, `side`, `team`, `slot`, `tableId`, `mode`, `md` | Señal de inicio de handshake v2 como `guest` |
| C ↔ S | `sig` | `to?`, `pay` | Señalización SDP/ICE (servidor o voz P2P) |
| C ↔ S | `rel` | `m` | Túnel fiable JSON (`hello2`, `tick2`, `tock2`, `ready2`, `mstart`, `claim`, `resync`, `mend`, `pause`, `resume`) |
| C ↔ S | `ping` / `pong` | `t0`, `st` | Medición de RTT en túnel WS |
| C → S | `room.watch` / `room.setRole` | `table` / `role`, `team` | Cambio de mesa observada o rol en salas de equipo |

### 6.2 Canales Binarios (WebRTC `fast` o WS binario)
- **Canal `0x01` (`PPNET` PROTO 3):** Cabecera de 21 B (`seq`, `ack`, `ackBits`, `sendTime`, `echoTime`, `echoDelay`) + pose de 31 B (cuaterniones *smallest-three*) + hasta 8 eventos (`HIT`, `HANDOFF`, `SNAP`).
- **Canal `0x02` (Extensiones nibble `0xA`):**
  - `0xA1` `ROSTER_POSES`: hasta 9 entidades (`memberIdx`, `roleCode`, pose de 31 B) a `SPECTATOR_HZ` (20 Hz).
  - `0xA2` `BALL_STATE`: 49 B con `tableId`, `tick`, `serverTime`, `hitSeq`, `state`, `pos/vel/spin` f32 para banquillo y espectadores.

---

## 7. Comandos de Despliegue (Podman Rootless)

### Local (desarrollo)
```bash
# Desde la raíz del repositorio:
./deploy/podman/scripts/up-local.sh
# Verificar salud:
curl -fsS http://127.0.0.1:2567/healthz
```
Para conectar el visor en local sin recompilar: añadir `?srv=ws://localhost:2567/ws` a la URL de `game.html`.

### Producción (Linux con Quadlets `systemd --user`)
```bash
podman build -t crazypp-server:latest -f deploy/podman/Containerfile .
./deploy/podman/scripts/install-quadlets.sh
sudo loginctl enable-linger "$USER"
```
Completar firewall (`80/443 TCP` + `40000-40100 UDP`) y proxy inverso TLS según [deploy/podman/SYSADMIN_HANDOFF.md](../deploy/podman/SYSADMIN_HANDOFF.md).

---

## 8. Resultados de Pruebas de Carga y Verificación

Prueba ejecutada en localhost (`server/test/load/load.ts --rooms4=25 --rooms10=10 --duration=30 --hz=60`, **200 clientes virtuales simultáneos**: 25 salas 2v2 + 10 salas de 10 jugadores, 30 s a 60 Hz):

| Métrica | Antes de optimizar hot-path | Tras optimización (buffer reutilizado + escalonamiento) |
|---|---|---|
| Paquetes enviados / recibidos | 267,092 / 254,366 | 270,623 / 252,060 |
| Huecos de secuencia | 0 | 0 |
| **RTT medio / p99 / máx** | 4.719 ms / 14.221 ms / 39.319 ms | **3.103 ms / 8.94 ms / 18.371 ms** |
| **Tick p99** | 11.456 ms | **5.274 ms** |
| **RSS máx / CPU máx** | 113.6 MB / 87.8 % | **100.2 MB / 87.4 %** |

*(Nota: en la prueba local los 200 bots comparten CPU con el servidor en la misma máquina Windows.)*

---

## 9. Mejoras frente a P2P y Limitaciones Honestas

### Mejoras logradas
1. **Cero carga de host en el visor:** El casco ya no ejecuta simulación autoritativa, arbitraje de puntos ni retransmisión para otros jugadores, liberando CPU/batería para mantener 90/120 FPS estables.
2. **Topología estrella:** Cada visor mantiene una única conexión de datos hacia el servidor en lugar de mallas P2P de hasta `N - 1` enlaces.
3. **Conectividad fiable sin NAT simétrico:** El servidor tiene IP pública estable y *fallback* automático a túnel binario WSS si UDP está bloqueado.
4. **Autoridad neutral y anti-trampas:** Validación de golpes con *rewind* de historial (`HIT_MAX_REWIND_MS`), límites físicos (`MAX_BALL_SPEED`, `MAX_SPIN`), reloj de referencia único y reconexión sin perder el partido.
5. **Escalable:** Base lista para 2v2, equipos de hasta 10 miembros con rotación y múltiples mesas, y torneos con brackets oficiales.

### Limitaciones y Fase Siguiente
- **Podman no ejecutado en este entorno:** `podman` no está instalado en la máquina Windows de desarrollo; `Containerfile`, `podman-compose.yml` y Quadlets han sido validados estáticamente.
- **Sin visor VR físico en esta sesión:** La integración de `ServerLink` está verificada mediante tests de contrato E2E en Node con el bundle real `net_server.js` y `NetLink` real, no sobre hardware Quest.
- **Fase siguiente:** Conectar `RemoteRoster` en `c12_pingponggame.js` para renderizar hasta 9 avatares simultáneos y selector de mesa VR en salas `2v2`/`team` (actualmente `doblesIA`/`dobles4` en el visor siguen usando `_p2p = true`).
