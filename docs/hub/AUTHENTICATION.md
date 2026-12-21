# CrazyPP Hub — Autenticación, Cuentas y Privacidad (Fase 2)

## 1. Principios de Diseño
- **Cuentas opcionales:** CrazyPP VR sigue funcionando en modo local y sin conexión contra la IA sin registro obligatorio.
- **Separación estricta:** Dispositivo (`Device`) ≠ Perfil Local (`LocalPlayerProfile`) ≠ Cuenta Global (`UserAccount`). Un mismo Meta Quest con 5 perfiles locales (`pp1..pp5`) puede vincular cada perfil a una cuenta CrazyPP diferente.
- **Seguridad de credenciales:** Contraseñas hasheadas con `scrypt` + salt aleatorio de 16 B y comparación `timingSafeEqual`. Jamás se envían contraseñas al visor VR.
- **Sesiones:** Cookie `cpp_hub_session` (`HttpOnly`, `SameSite=Lax`, `Secure` en producción) respaldada por hashes `SHA-256` revocables en servidor (TTL 14 días).
- **Recuperación:** Token temporal single-use (TTL 30 min) que revoca sesiones previas al restablecer la contraseña.
- **RGPD:** Consentimiento explícito obligatorio en registro, exportación íntegra en JSON (`/api/account/export`) y eliminación/desvinculación segura (`DELETE /api/account`) sin borrar datos locales del visor.
- **Privacidad y Avatares:** Nunca se impone un avatar humano predeterminado (`avatarId: 'none'` por defecto). Controles granulares (`profilePublic`, `showStats`, `showActivity`, `showClub`, `allowInvites`) aplicados en `/u/[handle]` y `/api/players/[handle]`.
