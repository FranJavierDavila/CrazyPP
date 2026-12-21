# CrazyPP Hub — Changelog

## [0.7.2-live-broadcast-complete] - 2026-12-21
### CrazyPP Live 3D Broadcast — Fases B y C completadas en Hub
- Roster completo de **7 avatares 3D reales optimizados** en `sync-assets.mjs` (`basico`, `female`, `maquina`, `clown`, `wizard`, `astro`, `forajido`, 0.54–1.43 MB) con proporciones exactas, agarre shakehand y encuadre adaptativo de cámara para ambos jugadores.
- Fase B (Puente Servidor Autoritativo v2): decodificador binario exacto `v2-ext-decoder.ts` (`0xA1` `ROSTER_POSES` y `0xA2` `BALL_STATE`) + endpoint `POST /api/live-broadcast/sessions/[matchId]/v2-packet`.
- Fase C (Unificación Broadcast → Repeticiones 3D): grabación circular automática en `BroadcastHub`, botón **Guardar Repetición 3D** en `/live/broadcast` (`POST .../save-replay` → `/replays/[id]`), benchmark local de serialización y listado de salas 3D activas en `LiveSection.tsx`.

## [0.7.0-live-3d-broadcast-proto] - 2026-12-21
### CrazyPP Live 3D Broadcast — Auditoría, Contratos y Prototipo 2 Avatares
- Auditoría real y especificación técnica completa en `docs/hub/LIVE_3D_BROADCAST.md` (inventario de avatares/rigs/mocaps, datos de tracking WebXR Quest, diagrama de comunicación, contratos `AvatarManifest` v1 y `PoseStream` v1, estrategia IK híbrida, protocolo de medición en Quest y plan de integración con el servidor autoritativo v2).
- Adaptador aislado read-only para Meta Quest (`hub/public/sdk/live-pose-adapter.js`) con cola acotada no bloqueante, frecuencia adaptativa (`30 -> 20 -> 15 Hz`) y benchmark A/B/C integrado (`off | pose_only | pose_and_sport`) sin modificar `PAL1`.
- Broker SSE con hidratación `late-join`, descarte de poses antiguas y deduplicación de eventos deportivos (`/api/live-broadcast/sessions/*`).
- Escena independiente `/live/broadcast` (`BroadcastAvatarRig.ts` + `LiveBroadcastScene.ts`) con 2 avatares 3D completos (`basico.glb`, `b_female.glb`, `maquina_hub.glb` cacheados con `SkeletonUtils.clone`), palas reales, IK analítica 2-huesos + locomoción procedimental de piernas, 4 cámaras (`lateral`, `top`, `follow`, `replay 0.5×`), 4 perfiles (`desktop`, `mobile`, `event`, `replay`) y simulador 2-avatares en tiempo real.

## [0.6.1-hologram-announcements] - 2026-12-21
### Sistema de Anuncios Holográficos de Máquina
- Coreografía 3D en `MaquinaRig.ts` y `PortalScene.ts`: Máquina apunta frontalmente hacia el espectador con el brazo derecho extendido, dispara un pulso holográfico y se desintegra progresivamente mediante shader GLSL (`uDisintegrate`) mientras el cono láser inferior entra en sobrecarga (`uSurge`) con motas ascendentes.
- Contenedor holográfico futurista (`HologramAnnouncementPanel.tsx`) que emerge desde el cono ocupando el centro de la escena y soporta texto, imágenes, vídeos, audios (principal y complementario), botón CTA, controles de pausa/navegación y barra de progreso, disolviéndose después para rematerializar a Máquina.
- Consola administrativa `/admin/announcements` + APIs (`/api/announcements`, `/api/admin/announcements`, `/api/admin/announcements/upload`, `/api/announcements/media/[filename]` con streaming `Range 206`) para configurar temporización, contenidos y subida directa de recursos multimedia.

## [0.6.0-competitions-deploy] - 2026-12-21
### Fase 6 — Competición Persistente (Glicko-2), Integridad VR, Analítica y Despliegue Podman
- Motor Glicko-2 oficial (`glicko2.ts`) con solver Illinois acotado, decaimiento de incertidumbre (RD) por inactividad, niveles de liga y detector automático de anomalías (`illegal_score`, `<15s`, física no homologada `PAL1`, repetición excesiva).
- Ingesta protegida `POST /api/competitions/matches` exclusiva para el servidor autoritativo (`GAME_SERVER_SECRET`) o administración (`HUB_ADMIN_TOKEN`), bloqueando clientes web con `403`.
- Temporadas, clasificación individual y de clubes, torneos `single_elim` / `round_robin` con inscripción web autenticada y programa de embajadores.
- Sección `Competiciones` renovada en 4 pestañas + panel `/admin/competitions` con cola de revisión de partidas sospechosas y analítica agregada sin PII (Beta, cuentas, clubes, replays y competición).
- Empaquetado Podman rootless independiente (`deploy/podman/hub/Containerfile.hub` y `crazypp-hub.container`) y documentación `DEPLOYMENT.md` y `SECURITY.md`.
- Fase 5 (minijuegos web adicionales) marcada como pausada por decisión de producto.

## [0.4.0-replays-highlights] - 2026-12-21
### Fase 4 — Espectador, Repeticiones 3D Fieles y Highlights Compartibles
- Formato compacto de keyframes (tuplas de 10 valores) + eventos discretos comprimidos con `gzip` en `replay-store.ts`.
- Reproductor 3D fiel (`ReplayViewer3D.ts`) con scrub, velocidades `0.25×`–`1.5×`, 3 cámaras, estela, marcas de bote y distinción estricta `vr_match | authoritative_server | ai_demo`.
- Páginas compartibles `/replays/[id]` y `/highlights/[slug]` con metadatos OpenGraph/Twitter y creación de highlights desde el reproductor.
- Grabador no invasivo `createReplayRecorder()` + `uploadReplay()` añadido al SDK opt-in VR (`hub-vr-sync.js`).

## [0.3.0-clubs-chat] - 2026-12-21
### Fase 3 — Clubes 3D, Presencia Real, Chat Compartido VR/Web y Notificaciones
- Sistema completo de clubes (`public|private|closed`), roles validados en servidor (`owner|captain|recruiter|member`), invitaciones con caducidad/límites/revocación y solicitudes de acceso.
- Sala 3D personalizable del club (`ClubRoomScene.ts`) con colores, tema, mesa ITTF, palas reales y pantallas 3D de escudo, noticias y presencia real.
- Chat compartido VR ↔ Web con SSE en tiempo real, moderación (silenciar, eliminar, reportar, bloqueo), presencia real por heartbeat (TTL 45 s) y sistema de notificaciones.
- Página compartible `/clubs/[slug]`, panel administrativo `/admin/clubs` y métodos de chat/presencia añadidos al SDK opt-in `hub-vr-sync.js`.

## [0.2.0-auth-qr] - 2026-12-20
### Mejora visual del portal 3D
- Proyector holográfico volumétrico GLSL bajo Máquina con barrido láser perimetral 360°, scanlines ascendentes, ráfagas de micro-glitch orgánico, motas ascendentes y borde de materialización cian en Máquina.

### Fase 2 — Identidad, Cuentas, Vinculación QR y Sincronización
- Cuentas globales opcionales con hashing `scrypt`, sesiones cookie `HttpOnly`, recuperación single-use, exportación y eliminación RGPD.
- Perfil global editable con avatares reales opcionales, controles de privacidad y página pública `/u/[handle]`.
- Vinculación mediante QR de un solo uso (`/link` y `/api/link/qr/*`) diferenciando Dispositivo, Perfil Local y Cuenta Global (múltiples perfiles en un mismo casco).
- Motor de reconciliación segura (`sync-engine.ts`) con `CurrencyLedger` idempotente, filtrado estricto de `LOCAL_ONLY_KEYS` y cliente opt-in `hub/public/sdk/hub-vr-sync.js`.
- Panel administrativo `/admin/users` con registro de auditoría y pruebas unitarias de seguridad/reconciliación.

## [0.1.0-mvp] - 2026-12-20
### Fase 0
- Auditoría integral del repositorio CrazyPP (`3.16.0-AUD18`, Doble Pista, Servidor Autoritativo v2, proxy `localStorage` de perfiles, `avatar_ik.js`, `maquina.glb` y activos).
- Definición de arquitectura desacoplada (`crazypp.kendra.es/` para Hub y `/play` para CrazyPP VR).

### Fase 1 (MVP completado)
- Documentación técnica inicial en `docs/hub/` y ejemplo de enrutado Caddy (`deploy/podman/Caddyfile.hub.example`) para `crazypp.kendra.es/` y `/play`.
- Aplicación aislada en `CrazyPP/hub/` (Next.js 16 + React 19 + TS strict + Tailwind v4 + Three.js 0.186) con 0 modificaciones sobre el cliente WebXR y `PAL1`.
- Optimización reproducible de `maquina.glb` (`12.67 MB -> 0.76 MB`, 67 nodos Mixamo + `PaddleSocket` intactos) y staging de activos reales (`basico_idle.glb`, `pala_pro.glb`, `Droide/`, `avt_*.png`, `Outfit`).
- Portal interactivo 3D con Máquina (IK analítica de 2 huesos, mirada amortiguada Head/Neck, dedos señaladores, pedestal holográfico + fade inferior en mundo, 6 paneles en arco, adaptación móvil y fallback 2D).
- Las 6 secciones iniciales, Demo IA 3D (`En Directo`), minijuego jugable *Desafío de Máquina* (`Juega sin Visor`), captación Beta (`/api/beta`) con RGPD y panel administrativo protegido (`/admin/beta`).
- Pruebas unitarias (6/6), `tsc --noEmit` (0 errores), `next build` y verificación HTTP en vivo.
