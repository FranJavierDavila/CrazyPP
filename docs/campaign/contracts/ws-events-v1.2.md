# Campaign of Clubs v1.2.0 — WebSocket Event Contract

All timestamps are strictly **UTC ISO-8601 strings** (`YYYY-MM-DDTHH:MM:SS.sssZ`). Business schedule windows are authored in `Europe/Madrid` (`FRI 23:59`, `SAT 00:00`, `SUN 15:00`) and materialized to UTC when the siege is created.

Backend persistence target: SQLite (`db/migrations/2026_v1_2_campaign.sql`, `node:sqlite` `DatabaseSync` with `BEGIN IMMEDIATE` write serialization and optimistic `version` checks).

---

## 1. Envelope

```json
{
  "t": "campaign.<domain>.<event>",
  "v": "1.2.0",
  "tsUtc": "2026-01-24T12:00:00.000Z",
  "siegeId": "siege_...",
  "payload": {}
}
```

---

## 2. Client → Server Events

| Event `t` | Purpose | Key Payload Fields |
|-----------|---------|--------------------|
| `campaign.lock.acquire` | Request exclusive attack lock on a building | `{ buildingId, attackerClubId, executorKind, executorId }` |
| `campaign.lock.heartbeat` | Keep live lock alive (every `2500 ms` per `attackHeartbeatMs`) | `{ lockId, buildingId }` |
| `campaign.lock.release` | Release lock voluntarily without firing | `{ lockId, buildingId }` |
| `campaign.attack.commit` | Submit authoritative attack resolution (idempotent) | `{ idempotencyKey, buildingId, lockId?, attackerClubId, defenderClubId, executorKind, executorId, attackerEnergy, optionalMicroAim? }` |
| `campaign.catapult.charge` | Signal catapult arm charging on an owned lock (pure presentation cue) | `{ lockId, buildingId, executorKind, executorId }` |
| `campaign.layout.update` | Save club building placements during MON–FRI prep window (before `freezeAtUtc`) | `{ clubId, playerId, placements: [{ slotIndex, modelKey, posX, posZ }] }` |
| `campaign.reconnect.resume` | Resume a lock currently in `RECONNECT_HOLD` or `SALVO_GRACE` | `{ lockId, buildingId, executorId }` |
| `campaign.siege.subscribe` | Subscribe to real-time siege board diffs | `{ siegeId }` |

### Notes
- `optionalMicroAim` (`{ angleDeg }`) is purely cosmetic (`affectsCompetitiveResult: false`).
- `idempotencyKey` MUST be unique per `(siegeId, idempotencyKey)` so retries after network blips replay the stored authoritative result without double damage.

---

## 3. Server → Client Events

| Event `t` | Purpose | Key Payload Fields |
|-----------|---------|--------------------|
| `campaign.siege.snapshot` | Initial full state + immutable `rulesetSnapshot` + frozen morale | `{ status, division, rulesetVersion, freezeAtUtc, opensAtUtc, closesAtUtc, attackerPoints, defenderPoints, moraleSnapshot, buildings[], activeLocks[] }` |
| `campaign.lock.acquired` | Broadcast new exclusive lock | `{ lockId, buildingId, executorKind, executorId, acquiredAtUtc, graceExpiresAtUtc, hardLockExpiresAtUtc }` |
| `campaign.lock.hold` | Lock entered `RECONNECT_HOLD` (`10 s`) or `SALVO_GRACE` (`18 s`) | `{ lockId, buildingId, state, reason, reconnectGraceUntilUtc?, salvoGraceUntilUtc?, hardLockExpiresAtUtc }` |
| `campaign.lock.resumed` | Lock returned to `ACTIVE` before expiry | `{ lockId, buildingId, resumedAtUtc, hardLockExpiresAtUtc }` |
| `campaign.lock.released` | Lock ended (`COMMITTED`, `RELEASED`, or `EXPIRED`) | `{ lockId, buildingId, state, reason, releasedAtUtc }` |
| `campaign.attack.committed` | Authoritative attack committed & applied (carries optional `salvo`) | `{ attackId, idempotentReplay, executorKind, executionOrderRank, buildingId, shotsFired, defenderEnergy, defenderEnergyDisabled, moraleBonusPct, effectiveMitigationPct, rawDamage, effectiveDamage, hpBefore, hpAfter, buildingDestroyed, pointsAwarded, fallbackOutcome, committedAtUtc, salvo? }` |
| `campaign.catapult.charging` | Catapult entered `CHARGING` phase for a valid lock | `{ lockId, buildingId, executorKind, executorId, phase: "CHARGING", chargingAtUtc }` |
| `campaign.catapult.salvo_launched` | Deterministic catapult salvo launched (`HUMAN`, `WILDCARD_BOT`, or `SUBSTITUTE_BOT`); never duplicated on idempotent retry | `{ salvoId, attackId, idempotencyKey, attackerType, attackerClubId, targetBuildingId, originAnchor, targetAnchor, flightDurationMs, arcHeightM, shotsFired, launchAtUtc, impactAtUtc, phase: "IN_FLIGHT" }` |
| `campaign.catapult.salvo_resolved` | Authoritative impact resolution emitted when `impactAtUtc` elapses (fires even if client disconnected during `IN_FLIGHT`) | `{ salvoId, attackId, idempotencyKey, attackerType, targetBuildingId, phase: "IMPACT", effectiveDamage, hpBefore, hpAfter, buildingDestroyed, pointsAwarded, impactAtUtc, resolvedAtUtc }` |
| `campaign.layout.updated` | Broadcast updated club prep layout while siege is `SCHEDULED` and `< freezeAtUtc` | `{ clubId, placements, updatedAtUtc }` |
| `campaign.siege.closed` | Siege finalized atomically | `{ siegeId, status: "CLOSED", attackerPoints, defenderPoints, winnerClubId, expiredLocks, closedAtUtc }` |
| `campaign.error` | Typed rejection | `{ code, message, retryable, buildingId?, lockId? }` |

---

## 4. Error Codes

| `code` | HTTP/WS Meaning | Retryable |
|--------|-----------------|-----------|
| `BUILDING_LOCKED` | Another executor holds an unexpired lock on `buildingId` | Yes (after lock release/expiry) |
| `SIEGE_CLOSED` | Siege is `CLOSED` or timestamp is outside `[opensAtUtc, closesAtUtc]` | No |
| `OPTIMISTIC_CONCURRENCY` | Target building `version` changed concurrently | Yes (refresh snapshot) |
| `INVALID_PAYLOAD` | Payload failed schema/contract validation | No |
| `UNAUTHORIZED` | Executor does not belong to attacker club / lock owner | No |

---

## 5. Reconnect Hold State Machine (`ruleset.json` Timers)

```mermaid
stateDiagram-v2
  [*] --> ACTIVE: ACQUIRED
  ACTIVE --> ACTIVE: HEARTBEAT (<= 2500ms)
  ACTIVE --> RECONNECT_HOLD: HEARTBEAT_TIMEOUT / DISCONNECT (10s)
  ACTIVE --> SALVO_GRACE: DISCONNECT (salvoInFlight, 18s)
  RECONNECT_HOLD --> ACTIVE: RECONNECT
  SALVO_GRACE --> ACTIVE: RECONNECT
  ACTIVE --> COMMITTED: COMMIT
  RECONNECT_HOLD --> COMMITTED: COMMIT
  SALVO_GRACE --> COMMITTED: COMMIT
  ACTIVE --> RELEASED: RELEASE
  RECONNECT_HOLD --> RELEASED: RELEASE
  SALVO_GRACE --> RELEASED: RELEASE
  RECONNECT_HOLD --> EXPIRED: RECONNECT_TIMEOUT (10s)
  SALVO_GRACE --> EXPIRED: SALVO_TIMEOUT (18s)
  ACTIVE --> EXPIRED: GRACE_TIMEOUT (60s) / HARD_LOCK_CEILING (90s)
  RECONNECT_HOLD --> EXPIRED: GRACE_TIMEOUT (60s) / HARD_LOCK_CEILING (90s)
  SALVO_GRACE --> EXPIRED: GRACE_TIMEOUT (60s) / HARD_LOCK_CEILING (90s)
```

**Hard Invariant:** `hardLockCeilingSeconds` (`90 s` from `acquiredAtUtc`) and `graceSeconds` (`60 s`) are **never** extended by heartbeats or disconnect/reconnect cycles.

---

## 6. Catapult Salvo Lifecycle (`catapult_siege_v1`)
- Deterministic phases: `IDLE` → `CHARGING` → `FIRING` → `IN_FLIGHT` → `IMPACT`.
- Flight duration is deterministically bounded to **`600..900 ms`** from target `distanceFactor` (`computeSalvoFlightDurationMs`).
- Authority invariant: server commits damage (`CEIL`), 25% floor, 28% combined cap, frozen morale, and `defenderEnergy` once per `(siegeId, idempotencyKey)`. Duplicate retries return `idempotentReplay: true` and **never** emit a second `campaign.catapult.salvo_launched`.
- Disconnect resilience (A11): disconnecting while a salvo is `IN_FLIGHT` automatically enters `SALVO_GRACE` (`18 s`, clamped to `hardLockCeilingSeconds = 90 s`) without cancelling the committed salvo. `campaign.catapult.salvo_resolved` still emits at `impactAtUtc`, and reconnecting clients rehydrate final authoritative state via `campaign.siege.snapshot`.

## 7. Alignment with Existing Hub / VR Modules
- Division numbers match `hub/src/lib/club-types.ts` (`ClubDivision: 1..5`, 5 lowest).
- Roster cap matches `CLUB_MAX_MEMBERS = 10`.
- Club/player identifiers use `TEXT` strings compatible with Hub records and `public/modules/club_social.js`.
- Rewards are strictly cosmetic / XP (`competitiveEffect: false`, `payToWinAllowed: false`).
