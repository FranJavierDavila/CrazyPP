# CrazyPP Hub — Chat Compartido VR / Web y Moderación (Fase 3)

## 1. Canal Unificado VR ↔ Web
- El backend de chat (`GET/POST/DELETE /api/clubs/[slug]/messages` y `GET /api/clubs/[slug]/stream`) es completamente independiente de la interfaz cliente:
  - Los usuarios web autentican con la cookie `cpp_hub_session` (`clientSource: 'web'`).
  - Los jugadores en Meta Quest autentican con `x-device-sync-token` vía `hub/public/sdk/hub-vr-sync.js` (`clientSource: 'vr'`).
- Ambos ven el mismo historial y reciben los mensajes al instante mediante **Server-Sent Events (SSE)** con cierre automático del stream al abandonar la sala (`request.signal` abort) y recuperación de mensajes perdidos vía `?since=<ISO>`.

## 2. Moderación y Seguridad
- Canales soportados: `#general` (todos los miembros no silenciados) y `#announcements` (solo `owner` y `captain`).
- Protección anti-spam: rate limit de 10 mensajes / 30 s por cuenta en servidor.
- Silenciado temporal (`mutedUntil`), eliminación de mensajes (autor / `owner` / `captain`), bloqueo de usuarios (`privacy.blockedHandles`) y reportes de moderación revisables en `/admin/clubs`.
