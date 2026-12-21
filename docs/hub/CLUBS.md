# CrazyPP Hub — Clubes 3D, Roles e Invitaciones (Fase 3)

## 1. Arquitectura de Clubes
- **Plantilla 3D común parametrizada (`hub/src/scene/ClubRoomScene.ts`):** Cada club renderiza su propia Sala 3D (mesa ITTF personalizada, palas `pala_pro.glb`, muro principal con escudo/tag/lema, pantalla de noticias/retos y panel de presencia real) impulsada exclusivamente por datos del club (`primaryColor`, `accentColor`, `hallTheme`, `news`, `presence`).
- **Visibilidad configurable:** `public` (descubrible y abierto), `private` (solo accesible a miembros o invitaciones válidas; requiere aprobación o invitación) y `closed` (solo mediante invitación).
- **Roles comprobados en servidor (`hub/src/lib/club-store.ts`):**
  - `owner`: control total, editar sala 3D, cambiar roles, transferir propiedad, moderar, invitaciones.
  - `captain`: publicar noticias/retos, publicar en `#anuncios`, silenciar/expulsar miembros, eliminar mensajes, aprobar solicitudes, crear invitaciones.
  - `recruiter`: crear/revocar invitaciones y revisar solicitudes de acceso.
  - `member`: acceder a la sala 3D, conversar en `#general`, reportar mensajes, salir del club.
- **Invitaciones seguras (`CLB-XXXXXX`):** Caducidad, límite de usos (`maxUses`), revocación, aprobación opcional del capitán y **autenticación obligatoria** (un código jamás sustituye la identidad).
- **Presencia real (sin simulaciones):** Heartbeats con TTL estricto de 45 s (`hub`, `vr`, `spectating`) enviados desde el navegador y desde el SDK opt-in VR (`hub-vr-sync.js`).
