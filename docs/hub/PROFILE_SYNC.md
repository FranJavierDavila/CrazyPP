# CrazyPP Hub — Vinculación QR y Sincronización de Perfiles (Fase 2)

## 1. Flujo de Vinculación mediante QR (Sin contraseñas en el visor)

1. El visor (cliente opt-in `hub/public/sdk/hub-vr-sync.js`, flag `window.PP_HUB_SYNC`) llama a `POST /api/link/qr/create` enviando `deviceFingerprint`, `localSlotId` (`pp1..pp5`), `legacyPid`, nombre y resumen del perfil local.
2. El servidor emite un código temporal de un solo uso (`CPP-XXXXXX`, TTL 5 min) y URL `https://crazypp.kendra.es/link?code=CPP-XXXXXX`.
3. El jugador escanea el QR con su móvil o entra en `/link`, inicia sesión o crea su cuenta CrazyPP.
4. La web inspecciona el reto (`GET /api/link/qr/inspect?code=...`) y muestra exactamente qué perfil local (nombre, slot, casco, monedas, victorias, XP) se va a vincular.
5. El jugador pulsa **Confirmar vinculación** (`POST /api/link/qr/confirm` con `confirmed: true`). El servidor:
   - Valida que el código no haya caducado ni se haya reutilizado.
   - Verifica que ese perfil local no pertenezca ya de forma activa a otra cuenta.
   - Crea `Device` + `LocalPlayerProfile` + `AccountProfileLink` y ejecuta la reconciliación inicial.
6. El visor consulta `GET /api/link/qr/status?challengeId=...` y recibe **una única vez** su `deviceSyncToken` acotado para futuras sincronizaciones (`x-device-sync-token`).

## 2. Reglas de Reconciliación (`hub/src/lib/sync-engine.ts`)
- `LOCAL_ONLY_KEYS`: `ppxr_perf_v2`, `pp_xrhz`, `ppxr_grips_v1`, `pp_mesaalto*`, audio y diagnósticos son filtrados y nunca persistidos en servidor.
- `CurrencyLedger` (`LEDGER_APPEND`): idempotente por `idempotencyKey`, respeta `DAILY_REWARD_COIN_CAP = 400` y evita saldos negativos.
- `SET_UNION`: compras, poderes, skins de pala, logros y trofeos se unen monotónicamente.
- `MAX_MERGE`: récords (`bestStreak`, `bestRally`, `survBest`, `comboBest`, `stars`).
- `DELTA_QUEUE`: victorias/derrotas/aces/XP por `matchUuid` idempotente.
- `LWW_PER_FIELD`: equipamiento visual validado contra inventario desbloqueado.
