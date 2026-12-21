# CrazyPP Hub — Modelo de Datos y Estrategia de Sincronización

## 1. Separación Conceptual Obligatoria

| Concepto | Definición | Almacenamiento |
|---|---|---|
| **Dispositivo (`Device`)** | Meta Quest, PC o móvil. Puede alojar hasta 5 perfiles locales (`pp1..pp5`) + `invitado`. **Nunca es identidad global.** | Registro en servidor + token de dispositivo |
| **Perfil Local (`LocalPlayerProfile`)** | Identidad local en `localStorage` bajo prefijo `<id>:` (`window.__PP_PERFILES`). Sigue funcionando 100 % offline sin registro. | `window.localStorage` (visor) + vínculo opcional en servidor |
| **Cuenta Global (`UserAccount`)** | Identidad persistente del jugador en el ecosistema CrazyPP (web, móvil, clubes, chat, rankings persistentes). | PostgreSQL (Fase 2+) |

---

## 2. Entidades Principales

- **Identidad y Vinculación:** `UserAccount`, `AuthSession`, `Device`, `LocalPlayerProfile`, `AccountProfileLink` (único activo por perfil local; un casco puede vincular 5 perfiles a 5 cuentas distintas), `QrLinkChallenge` (nonce single-use en Redis, TTL 5 min, confirmación explícita).
- **Perfil y Progreso:** `PlayerProfile` (avatar elegible de tienda, marco, país, `privacyFlags`), `PlayerStatistics` (VR ELO/Glicko-2 separado, XP, victorias, rachas), `CurrencyLedger` (asientos inmutables con `idempotencyKey`), `PlayerInventory` (`UNIQUE(accountId, itemType, itemId)`), `Achievement`, `PlayerAchievement`, `Reward`.
- **Clubes y Comunicaciones:** `Club`, `ClubMembership` (`owner|captain|recruiter|member`), `ClubInvitation` (caducidad, límite de usos, revocación, aprobación opcional), `ChatChannel`, `ClubMessage`, `PresenceSession`, `Notification`.
- **Partidas, Espectador y Competiciones:** `Match` (`engineVersion`, `physicsVersion`, `verifiedByServer`), `MatchResult`, `MatchReplay` (metadatos DB + blob comprimido en Object Storage), `Highlight`, `Competition`, `CompetitionSeason`, `Tournament`, `TournamentParticipant`.
- **Minijuegos Web y Captación:** `WebChallenge`, `WebChallengeAttempt`, `WebLeaderboard` (**estrictamente separado de rankings VR**), `BetaApplication` (**implementado en Fase 1**), `SharedLink`, `ModerationReport`, `AuditLog`.

---

## 3. Contrato Fase 1 — `BetaApplication`

Persistido en Fase 1 tras interfaz `BetaStore` (`hub/src/lib/beta-store.ts`), listo para migrar a tabla PostgreSQL en Fase 2 sin romper la API:

```ts
export type BetaStatus = 'pending' | 'invited' | 'active' | 'rejected';

export interface BetaApplication {
  id: string;                 // UUID
  email: string;              // normalizado minúsculas, único
  alias?: string;             // opcional, max 24 chars
  hasVrHeadset: boolean;
  deviceModel?: string;       // ej. 'Meta Quest 3', 'Meta Quest 2', 'PC / Móvil'
  interest: 'play_vr' | 'club_founder' | 'web_community' | 'creator';
  status: BetaStatus;
  consentAcceptedAt: string;  // ISO-8601 RGPD obligatorio
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
```

---

## 4. Política de Sincronización y Resolución de Conflictos (Fase 2)

| Tipo de dato | Claves locales VR | Regla de sincronización |
|---|---|---|
| Ajustes hardware / confort / audio | `ppxr_perf_v2`, `pp_xrhz`, `ppxr_grips_v1`, `pp_mesaalto*`, audio | `LOCAL_ONLY` (jamás se sincroniza) |
| Monedas | `ppxr_stats_v1.monedas`, `diaEco` | `LEDGER_APPEND` idempotente (nunca sobrescribir saldo absoluto) |
| Compras, desbloqueos y logros | `pp_compras`, `pp_poderes_v1`, `ppxr_train_v1.unlocked`, `ach` | `SET_UNION` monotónica |
| Récords máximos | `bestStreak`, `bestRally`, `ppxr_surv_best`, `comboBest` | `MAX_MERGE` |
| Contadores de partidas | `won`, `lost`, `aces`, `xp` | `DELTA_QUEUE` con `matchUuid` idempotente |
| Rating competitivo VR | `elo` / futuro Glicko-2 | `SERVER_AUTHORITATIVE` |
| Perfil visual y equipamiento | `pp_perfil_v1`, `pp_mesaskin`, `pp_bolaskin`, `skin` | `LWW_PER_FIELD` validado contra `PlayerInventory` |
