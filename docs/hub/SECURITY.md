# CrazyPP Hub · Seguridad, Integridad Competitiva y RGPD

## 1. Autenticación y Sesiones

- **Hash de contraseñas:** `crypto.scryptSync` con salt aleatorio por cuenta y comparación en tiempo constante (`crypto.timingSafeEqual`). Nunca se almacenan contraseñas en texto plano.
- **Sesiones web:** cookies `HttpOnly`, `SameSite=Lax` (`Secure` automático en `NODE_ENV=production`), revocación instantánea al cerrar sesión o suspender cuenta.
- **Vinculación VR por QR:** códigos de un solo uso con caducidad corta (5 minutos), confirmación explícita desde cuenta autenticada en móvil/web y separación estricta entre `Device`, `LocalPlayerProfile` y `UserAccount`.
- **Recuperación de cuenta:** tokens temporales de un solo uso con expiración, sin exponer contraseñas en el visor VR.

## 2. Separación de Permisos y Protección de Endpoints

| Zona | Mecanismo de autorización |
| --- | --- |
| API Pública (`/api/competitions/overview`, `/api/replays`, `/api/clubs`) | Solo lectura y datos públicos; perfiles privados filtrados en servidor. |
| API Autenticada (`/api/account/*`, `/api/clubs/*`, `/api/competitions/tournaments/[id]/join`) | Cookie `cpp_hub_session` o `x-device-sync-token` verificado en servidor (`resolveRequestActor`). |
| Ingesta Competitiva VR (`POST /api/competitions/matches`) | **Rechaza cookies web (`403`)**. Exige `x-game-server-secret` (`GAME_SERVER_SECRET`) o `HUB_ADMIN_TOKEN`. |
| API Administrativa (`/api/admin/*`) | Exige `HUB_ADMIN_TOKEN` comparado con `timingSafeEqual`. En producción, si no está definido, el acceso queda cerrado por defecto. |

## 3. Integridad Competitiva (Glicko-2 + PAL1)

1. **Separación Web / VR:** los minijuegos web no pueden escribir en `CompetitionStore` ni alterar ratings Glicko-2.
2. **Validación en servidor:** toda partida recibida en `POST /api/competitions/matches` pasa por `detectMatchAnomaly`:
   - Marcador reglamentario de tenis de mesa (>= 11 puntos, diferencia >= 2, en deuce diferencia exacta de 2).
   - Duración mínima (>= 15 segundos).
   - Versión de física homologada (`FIS7-PAL1`, `PAL1`, `v2-authoritative`).
   - Protección antifarming (>= 5 partidos entre la misma pareja en 24h).
3. **Cuarentena (`flagged_review`):** cualquier anomalía impide que el partido altere los ratings hasta aprobación o anulación manual en `/admin/competitions`.
4. **Idempotencia:** `externalMatchId` evita duplicar cálculos de rating ante reintentos de red.

## 4. Protección contra Abuso y Moderación

- **Rate limiting** en registro, login, solicitudes beta y envío de mensajes de chat.
- **Economía idempotente (`CurrencyLedger`):** tope diario de 400 monedas por cuenta y deduplicación por `txId`.
- **Moderación de clubes:** roles verificados en servidor (`owner`, `captain`, `recruiter`, `member`), silenciamiento, bloqueo de usuarios y cola de reportes en `/admin/clubs`.

## 5. Privacidad y Cumplimiento RGPD

- **Minimización de datos:** el formulario beta solo solicita email, disponibilidad de visor y consentimiento explícito con marca de tiempo (`consentAcceptedAt`).
- **Control de visibilidad:** cada jugador decide si su perfil, estadísticas y club son públicos o privados.
- **Derecho de portabilidad y supresión:** endpoints autenticados `GET /api/account/export` (descarga JSON completa) y `DELETE /api/account` (anonimización y revocación de sesiones/vínculos).
- **Analítica sin PII:** el panel `/admin/competitions` muestra exclusivamente contadores agregados del ecosistema sin cookies de terceros ni perfilado publicitario.
