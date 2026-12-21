# CrazyPP Hub — Contratos API (Fases 1 y 2)

## API Pública
- `POST /api/beta` — Solicitud beta (validación Zod, dedup email, rate limit, consentimiento RGPD).
- `POST /api/auth/register` — Registro de cuenta global + sesión cookie.
- `POST /api/auth/login` — Inicio de sesión (rate limit).
- `POST /api/auth/recover` — Solicitud de token de recuperación (TTL 30 min).
- `POST /api/auth/reset` — Restablecimiento de contraseña con token single-use.
- `GET /api/players/[handle]` — Perfil público respetando flags de privacidad.
- `POST /api/link/qr/create` — Generación de reto QR temporal desde visor VR.
- `GET /api/link/qr/status?challengeId=...` — Estado del reto QR (entrega `deviceSyncToken` una sola vez).
- `POST /api/link/qr/cancel` — Cancelación de reto QR pendiente.

## API Autenticada (Cookie `cpp_hub_session` o `x-device-sync-token`)
- `GET /api/auth/me` — Cuenta actual, perfil, sesiones activas, vínculos VR y resumen de progreso/ledger.
- `POST /api/auth/logout` — Revocación de sesión actual.
- `PATCH /api/account/profile` — Edición de perfil, avatar y controles de privacidad.
- `GET /api/account/export` — Exportación RGPD en JSON.
- `DELETE /api/account` — Eliminación lógica y desvinculación segura (`{ confirm: true }`).
- `GET /api/link/qr/inspect?code=...` — Previsualización del perfil local antes de confirmar.
- `POST /api/link/qr/confirm` — Confirmación explícita (`{ code, confirmed: true }`).
- `POST /api/link/unlink` — Desvinculación segura de un perfil local (`{ linkId }`).
- `POST /api/sync/push` — Reconciliación idempotente por tipo de dato.
- `GET /api/sync/pull` — Descarga del estado reconciliado.

## API Administrativa (`Authorization: Bearer <HUB_ADMIN_TOKEN>`)
- `GET /api/admin/beta` (`?status=...`, `?format=csv`) y `PATCH /api/admin/beta`
- `GET /api/admin/users` y `PATCH /api/admin/users` (suspender/reactivar cuentas + audit log).
- `GET /api/admin/clubs` y `PATCH /api/admin/clubs` (clubes registrados y resolución de reportes de moderación).

## API de Clubes, Chat Compartido, Presencia y Notificaciones (Fase 3)
- `GET /api/clubs` (`?q=...`) y `POST /api/clubs` (crear club).
- `GET /api/clubs/[slug]` (`?invite=...`) y `PATCH /api/clubs/[slug]` (editar sala 3D — `owner`).
- `POST /api/clubs/[slug]/join` y `POST /api/clubs/[slug]/leave`.
- `POST /api/clubs/[slug]/invitations` y `DELETE /api/clubs/[slug]/invitations`.
- `PATCH /api/clubs/[slug]/members` (`set_role`, `transfer_owner`, `mute`, `kick`, `review_request`).
- `GET/POST/DELETE /api/clubs/[slug]/messages` (cookie web o `x-device-sync-token` VR).
- `GET /api/clubs/[slug]/stream` (SSE en tiempo real de chat, moderación, actividad y presencia).
- `POST /api/clubs/[slug]/report` y `POST /api/clubs/[slug]/news`.
- `POST /api/presence/heartbeat` (presencia real con TTL 45 s).
- `GET /api/notifications` y `PATCH /api/notifications`.

## API de Repeticiones 3D y Highlights Compartibles (Fase 4)
- `GET /api/replays` — Lista repeticiones públicas (con etiqueta explícita `vr_match | authoritative_server | ai_demo`).
- `POST /api/replays` — Ingesta comprimida gzip (cookie web, `x-device-sync-token` VR o `HUB_ADMIN_TOKEN`).
- `GET /api/replays/[id]` — Metadatos + frames y eventos descomprimidos.
- `GET /api/highlights` y `POST /api/highlights` — Listado y creación de clips destacados (`1–60 s`).
- `GET /api/highlights/[slug]` — Highlight + repetición asociada para reproducción directa.

## Competiciones, Glicko-2 e Integridad VR (Fase 6)
- `GET /api/competitions/overview` — Temporada activa/seleccionada, ranking individual Glicko-2, clasificación de clubes, torneos y partidas verificadas recientes.
- `POST /api/competitions/matches` — Ingesta de resultado VR verificado. **Rechaza cookies web (`403`)**; exige `x-game-server-secret` (`GAME_SERVER_SECRET`) o `HUB_ADMIN_TOKEN`.
- `GET /api/competitions/tournaments` y `POST /api/competitions/tournaments` — Listado público y creación administrativa de torneos (`single_elim` | `round_robin`).
- `POST /api/competitions/tournaments/[id]/join` — Inscripción de jugador autenticado.
- `POST /api/competitions/tournaments/[id]/start` — Inicio administrativo y generación automática de brackets.
- `GET / POST / PATCH /api/admin/competitions` — Analítica agregada RGPD-safe del ecosistema, gestión de temporadas/torneos/embajadores y aprobación/anulación de partidas en cuarentena (`flagged_review`).

## Anuncios Holográficos de Máquina
- `GET /api/announcements` — Feed público de anuncios activos (filtrados por ventana temporal y ordenados por prioridad) + temporización global (`enabled`, `initialDelaySec`, `intervalSec`, `defaultDurationSec`, `pauseOnHover`).
- `GET /api/announcements/media/[filename]` — Streaming seguro de imágenes, vídeos y audios subidos (con soporte `Range` / `206 Partial Content`).
- `GET / POST / PATCH / DELETE /api/admin/announcements` — CRUD administrativo (`HUB_ADMIN_TOKEN`) de anuncios y temporización global del proyector.
- `POST /api/admin/announcements/upload` — Subida administrativa de archivos multimedia (`png`, `jpg`, `webp`, `gif`, `mp4`, `webm`, `mp3`, `ogg`, `wav`, hasta 25 MB) al volumen persistente `data/announcement-media/`.

## CrazyPP Live 3D Broadcast (2 Avatares + Tracking Quest)
- `GET / POST /api/live-broadcast/sessions` — Listado y creación de salas de retransmisión 3D en directo.
- `GET /api/live-broadcast/sessions/[matchId]` — Snapshot completo para incorporación a mitad de partido (`late-join`: ambos `AvatarManifest`, últimas poses, bola, marcador y eventos recientes).
- `POST /api/live-broadcast/sessions/[matchId]/manifest` — Publicación puntual del `AvatarManifest` del jugador A o B (sin transmitir geometría ni texturas).
- `POST /api/live-broadcast/sessions/[matchId]/pose` — Ingesta del `PoseStream` compacto + bola + eventos deportivos deduplicados por `eventId` (descarta poses antiguas `seq <= lastSeq`).
- `POST /api/live-broadcast/sessions/[matchId]/benchmark` — Registro de mediciones A/B/C en Meta Quest (`off` vs `pose_only` vs `pose_and_sport`).
- `GET /api/live-broadcast/sessions/[matchId]/stream` — Stream SSE (`text/event-stream`) con hidratación `init` inmediata y frames en tiempo real.
- `POST /api/live-broadcast/sessions/[matchId]/v2-packet` — Puente binario para paquetes `ROSTER_POSES` (`0xA1`) y `BALL_STATE` (`0xA2`) del Servidor Autoritativo v2 (`application/octet-stream` o base64).
- `POST /api/live-broadcast/sessions/[matchId]/save-replay` — Exportación directa de una sesión LIVE o demo 3D al repositorio comprimido `ReplayStore` (`/replays/[id]`).
