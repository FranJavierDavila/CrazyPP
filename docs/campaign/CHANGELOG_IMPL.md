# Campaign of Clubs v1.2.0 — Critical Audit & Implementation Changelog

Branch: `feat/club-campaign-v1-2` (base commit `fda8174b`).
Timezone rule: business windows in `Europe/Madrid`; all persisted timestamps and comparisons in **UTC** (`TIMESTAMPTZ`).

---

## 1. Environment & Execution Audit (Verified vs Blocked)

### Verified locally
- **Node.js / Ajv (`ajv@6.12.6`, JSON Schema draft-07):** available in root `node_modules`.
- **TypeScript (`typescript@5`) & `tsx`:** available in repo.
- All 6 JSON Schemas written in `docs/campaign/schemas/` and validated against the 9 seed JSON files in `config/campaign/v1.2.0/` via `tests/campaign/validate-schemas.mjs`.

- **A4 (`is_hq`) — CONFIRMED:** `TorreBastion` is the base HQ (`isHq: true` in `configLoader.ts` / reference logic). SQL column `is_hq BOOLEAN NOT NULL DEFAULT FALSE` allows explicit overrides in future divisions.
- **A6 (`defenderEnergy` & morale) — CONFIRMED:**
  - `morale_bonus_pct` (capped at `10.0%`) scales **outgoing attack damage**; HQ structural HP bonus (capped at `5.0%`) applies separately to HQ `maxHp`.
  - `defenderEnergy = energyScale * (0.4 * defensiveBot + 0.45 * structuralMitigation + 0.15 * salvoWear)` (`energyScale=100`, `referenceEnergy=100`).
  - `defenseMitigation = min(defenseMitigationCap, max(0, defenderEnergy / referenceEnergy) * defenseMitigationCap)` (zeroed against `SUBSTITUTE_BOT` when `disableDefenderEnergyVsSubstitute=true`).
  - `effectiveMitigation = min(combinedAuraAndDefenseCap, auraMitigation + defenseMitigation)` (`combinedAuraAndDefenseCap=0.28`; division auras still apply to `SUBSTITUTE_BOT` when `divisionAurasApplyToSubstitute=true`).
  - `effectiveDamage = max(ceil(rawDamage * minEffectiveDamageRatio), ceil(rawDamage * (1 - effectiveMitigation)))` with `hpRoundingMode: "CEIL"`.
- **A1 (UTF-8 BOM) — CONFIRMED:** keep the 9 seed JSON files untouched; strip BOM transparently in `configLoader.ts` and `tests/campaign/validate-schemas.mjs`.
- **Test runner & DB driver — ADAPTED TO REPO STACK (SQLite / `node:sqlite` + `node:test`):**
  - Per user directive, Neon/PostgreSQL (`NEON_TEST_DATABASE_URL`, `.env.test`) is **not** used.
  - Campaign persistence is adapted to **SQLite 3** using Node.js v26 built-in `node:sqlite` (`DatabaseSync`) — zero extra runtime dependencies, aligned with `prisma/schema.prisma` (`provider = "sqlite"`).
  - `package.json` and `package-lock.json` were restored so `pg` and `@types/pg` are NOT kept in tracked manifests.
  - Timestamps are persisted as UTC ISO-8601 strings (`YYYY-MM-DDTHH:MM:SS.sssZ`).
  - Concurrency uses `BEGIN IMMEDIATE` write transactions + partial unique index `ux_campaign_active_building_lock` + optimistic `version` checks instead of `SELECT ... FOR UPDATE`.
  - Development `.env` and existing SQLite dev DB are never touched; migration/tests run against isolated temporary SQLite databases (under `os.tmpdir()`).
- **Hub Alignment (`hub/src/lib/club-types.ts` & `public/modules/club_social.js`):**
  - `ClubDivision = 1 | 2 | 3 | 4 | 5` (5 lowest) matches `div_5 → div_1`.
  - `CLUB_MAX_MEMBERS = 10` matches `ruleset.teamSlots = 10`.
  - `TEXT` IDs for `club_id`, `player_id`, `membership_id`, `siege_id` align cleanly with Hub's string IDs (zero collision with `hub/src/lib/club-store.ts` or `public/modules/club_social.js`).

### Superseded Environment Notes
- **Neon/PostgreSQL:** skipped per user directive; SQLite (`node:sqlite`) replaces it cleanly for this phase.
- **`vitest`:** not installed in repo; Phase 3 uses built-in `node:test`.

---

## 2. Critical Findings on Base Commit `fda8174b`

| # | Severity | Finding | Impact | Proposal / Action Taken |
|---|----------|---------|--------|-------------------------|
| A1 | Medium | All 9 seed JSON files in `config/campaign/v1.2.0/` start with a **UTF-8 BOM (`0xEF 0xBB 0xBF`)**. | Naive `JSON.parse(fs.readFileSync(..., 'utf8'))` throws `SyntaxError` in Node.js without BOM stripping. | Kept seed JSONs untouched in Phase 1; `tests/campaign/validate-schemas.mjs` strips BOM explicitly and logs all affected files. Recommend stripping BOM from seeds in a dedicated cleanup commit. |
| A2 | High | All 14 stub files in `fda8174b` (including `docs/campaign/DOCUMENTO_MAESTRO_v1.2.md`, `ws-events-v1.2.md`, all 6 schemas, SQL migration, 3 TS modules, and 2 test files) are **0 bytes**. | No prose spec exists in repo for exact formulas beyond JSON key names and `CONTEXT_HANDOFF.md`. | Derived strict schemas and SQL migration strictly from the 9 seed JSON files + `CONTEXT_HANDOFF.md`, flagging every formula ambiguity below before Phase 2 implementation. |
| A3 | Medium -> Closed (Manifest) | `art_pipeline.schema.json` originally had no corresponding seed manifest in `config/campaign/v1.2.0/`. | Schema could not be validated against a live campaign asset manifest. | Created `config/campaign/v1.2.0/art_pipeline_manifest.json` (UTF-8 no BOM) covering all 10 unique buildings (`div_5..div_1`), Quest 2/3 budgets, AABB-only lightweight physics (`rigidBodiesAllowed: false`), 4 visual states (`INTACT/DAMAGED/CRITICAL/DESTROYED`), 3 division auras, lock feedback (`ACTIVE/RECONNECT_HOLD/SALVO_GRACE`), and 7 verified on-disk shared assets. All 10 building `.glb`s are honestly flagged `assetStatus: "PLACEHOLDER"` / `existsOnDisk: false` pending 3D art production. |
| A4 | High | `morale.json` defines `hqStructuralHpBonusCapPct: 5.0`, but **no building in `div_1..5.json` has an `isHq` flag**. | Ambiguous whether HQ HP bonus applies to `TorreBastion` (present in all divisions `div_5..1`), `SantuarioReal` (`variant: "ROYAL_CORE"` added only in `div_1`), or both. | SQL migration includes explicit `is_hq BOOLEAN NOT NULL DEFAULT FALSE`. Recommend formalizing `isHq: true` on `TorreBastion` (or `SantuarioReal` overriding in `div_1`) before Phase 2. |
| A5 | Medium | `ruleset.json` defines local windows `FRI 23:59`, `SAT 00:00`, `SUN 15:00` in `Europe/Madrid`. | DST transitions in March (38h window) and October (40h window) occur inside `SAT 00:00 → SUN 15:00`, breaking naive fixed-hour UTC arithmetic. | SQL migration stores materialized UTC instants (`freeze_at_utc`, `opens_at_utc`, `closes_at_utc`) computed with IANA `Europe/Madrid` rules at siege creation. |
| A6 | High | `combat_curve.json` omits exact prose for `defenderEnergy` composition (`weights: { defensiveBot: 0.4, structuralMitigation: 0.45, salvoWear: 0.15 }`, `referenceEnergy: 100`, `energyScale: 100`) and how `morale_bonus_pct` scales attacker damage vs HP. | Two independent implementations could diverge on rounding or mitigation order. | Proposed Phase 2 formula to confirm before coding: `defenderEnergy = energyScale * (0.4 * botFactor + 0.45 * structuralFactor + 0.15 * salvoWearFactor)`, `defenseMitigation = min(defenseMitigationCap, (defenderEnergy / referenceEnergy) * defenseMitigationCap)` (disabled vs `SUBSTITUTE_BOT` when `disableDefenderEnergyVsSubstitute=true`), `effectiveMitigation = min(combinedAuraAndDefenseCap, auraMitigation + defenseMitigation)`, `effectiveDamage = max(ceil(rawDamage * minEffectiveDamageRatio), ceil(rawDamage * (1 - effectiveMitigation)))` using `CEIL`. |
| A7 | Low | `combat_curve.json` defines `botTargeting.weightsByKind` for `WILDCARD_BOT` and `SUBSTITUTE_BOT`, plus `avoidRedTrajectory`, without specifying exact graph adjacency or what marks a trajectory "red". | Needs deterministic tie-breaking and adjacency specification for reproducible bot targeting. | Phase 2 should accept adjacency/threat inputs explicitly as pure parameters and tie-break deterministically by `(score DESC, distanceFactor ASC, slotIndex ASC)`. |
| A8 | Low | `rewards_season.json` includes `vrXpBonusPct: 0.18` and `weeklyVrXpCap: 1500` without specifying whether `1500` is strictly per-player-per-week across all lanes. | SQL migration caps `vr_xp_awarded <= 1500` per row; cross-row weekly aggregation requires a query/constraint against `granted_at_utc` inside the ISO week (`Europe/Madrid` materialized to UTC). | Enforce weekly aggregate cap in reward grant transaction in addition to row CHECK. |
| A9 | Medium | `campaign_siege_buildings` does not enforce `aura_type`/`aura_value` adjacency resolution inside SQL alone, and `campaign_building_locks` enforces single active lock via partial unique index `WHERE released_at_utc IS NULL`. | Under concurrent workers, stale `ACTIVE`/`RECONNECT_HOLD` locks past `hard_lock_expires_at_utc` must be explicitly transitioned to `EXPIRED` with `released_at_utc = NOW()` before inserting a new lock. | SQL adds index `ix_campaign_locks_siege_state_expiry` so the Phase 2 `commitSiegeAttackTx` / lock reaper reclaims expired locks atomically inside the same transaction. |
| A10 | Low | `campaign_siege_attacks` enforces `execution_order_rank` (`1=HUMAN, 2=WILDCARD_BOT, 3=SUBSTITUTE_BOT`) per row, not ordering across the whole siege. | Row-level CHECK prevents mismatched `(executor_kind, rank)`, while cross-row phase enforcement (no `WILDCARD_BOT` before `HUMAN` phase completes) must be guarded in `commitSiegeAttackTx` under the siege lock. | Enforce in Phase 2 transaction logic and verify in Phase 3 contention test. |
| A11 | Medium | `campaign_building_locks.state` SQLite CHECK allows `('ACTIVE','RECONNECT_HOLD','COMMITTED','RELEASED','EXPIRED')` and omits `'SALVO_GRACE'`, whereas `HoldState` (`reconnectHoldController.ts`) and `ws-events-v1.2.md` expose `'SALVO_GRACE'`. | Writing `'SALVO_GRACE'` directly to SQLite throws `CHECK constraint failed`. | Added lossless bridge in `src/campaign/sharedTypes.ts`: `toPersistedLockState('SALVO_GRACE') -> 'RECONNECT_HOLD'` paired with `salvo_grace_until_utc IS NOT NULL`; `fromPersistedLockState` restores `'SALVO_GRACE'` accurately on read. Zero schema migration break needed. |
| A12 | Medium | `src/campaign/*.ts` uses Node v26 native ESM `.ts` import extensions (bundler/type-stripping), whereas `server/tsconfig.json` uses `NodeNext` without `allowImportingTsExtensions`. Additionally, `server/` baseline typecheck reports pre-existing `error TS2339: Property 'Vector3'/'Quaternion'` on `@types/three` in `server/src/sim/tableSim.ts` and `server/test/**` (unrelated to campaign). | Static imports from `server/src/*.ts` into `src/campaign/*.ts` would fail `server/tsconfig.json` compilation. | `server/src/campaignBridge.ts` loads `src/campaign/server/campaignService.ts` dynamically via `pathToFileURL` behind feature flag `CAMPAIGN_V1_2_ENABLED` (OFF by default). Keep `server/src/*` edits strictly error-free. |

### Phase 5 Hygiene Audit (Verified)
- `docs/campaign/CONTEXT_HANDOFF.md` is already tracked in git (commit `37bf4666`).
- Residual `node_modules/pg` and `node_modules/@types/pg` exist locally on disk but are **absent** from `package.json` and `package-lock.json`; intentionally NOT pruned to avoid disturbing offline `node_modules` or pre-existing truncated `node_modules/csstype/index.d.ts`.
- Hub alignment verified against `hub/src/lib/club-types.ts`: `ClubDivision = 1 | 2 | 3 | 4 | 5` (5 lowest), `CLUB_MAX_MEMBERS = 10` (`CAMPAIGN_TEAM_SLOTS = 10`), and `TEXT` string identifiers throughout.
- Created `src/campaign/sharedTypes.ts` with zero Node runtime imports (shared by server, Hub UI, and WebXR client).

---

## 3. Final Deliverables Status (Phases 1 to 8)
- **Phase 1 (`ee3fb76c`) — PASS:**
  - `docs/campaign/schemas/*.schema.json` (6 draft-07 schemas)
  - `tests/campaign/validate-schemas.mjs` (`ALL_SCHEMA_VALIDATIONS_OK`: 6 schemas, 9 seeds, 5 inheritance levels, 5 negative checks)
  - `db/migrations/2026_v1_2_campaign.sql` (SQLite 3 idempotent, 8 tables, 7 triggers, UTC ISO-8601, zero P2W CHECK, single live building lock partial unique index)
  - `db/migrations/apply_campaign_v1_2.mjs` (2× idempotency verified via `node:sqlite` on isolated temp DB)
- **Phase 2 (`4b16a327`) — PASS:**
  - `src/campaign/configLoader.ts` (BOM stripping, `div_5 → div_1` inheritance, `TorreBastion.isHq = true`, DST-safe `Europe/Madrid` → UTC window materializer)
  - `src/campaign/computeAttackResolution.ts` (pure, deterministic, client+server shareable, A4/A6 confirmed formulas, `CEIL`, 28% cap, 25% floor, bot targeting + fallbacks, cosmetic-only microAim)
  - `src/campaign/sqliteTypes.ts` (`node:sqlite` typed wrapper, WAL, FK, busy timeout)
  - `src/campaign/commitSiegeAttackTx.ts` (`BEGIN IMMEDIATE`, optimistic `version`, idempotency replay, lock reaper, atomic `closeSiegeTx`)
- **Phase 3 (`62851ee2`) — PASS:**
  - `tests/campaign/campaign-v1.2.acceptance.test.ts` (ruleset DST 38h/39h/40h, combat curve, morale, rewards, inheritance, reconnect hold)
  - `tests/campaign/worker-resolving-contention.test.ts` (multi-connection SQLite WAL contention, triggers, idempotent replay, expiry reclamation, atomic close)
- **Phase 4 (`a7a089e6`) — PASS:**
  - `src/campaign/reconnectHoldController.ts` (all 5 `ruleset.json` timers, absolute non-extendable `hardLockCeilingSeconds = 90s`)
  - `docs/campaign/contracts/ws-events-v1.2.md` (complete WS event contract, UTC envelopes, error codes, state diagram, Hub/VR alignment)
- **Phase 5 (`579aae6d`) — PASS:**
  - `docs/campaign/CONTEXT_HANDOFF.md` verified tracked (`37bf4666`)
  - `src/campaign/sharedTypes.ts` (zero Node runtime imports, Hub alignment, A11 `SALVO_GRACE` persistence bridge, full WS envelope types)
- **Phase 6 (`c0605f0a`) — PASS:**
  - `docs/campaign/schemas/art_pipeline.schema.json` extended (`physicsPolicy`, `CRITICAL` damage state, `divisionAuras`, `lockFeedback`, `sharedClubAssets`)
  - `config/campaign/v1.2.0/art_pipeline_manifest.json` (UTF-8 no BOM, all 10 buildings honestly marked `PLACEHOLDER`/`existsOnDisk: false`, 7 verified on-disk shared club assets)
  - `tests/campaign/validate-schemas.mjs` (`ALL_SCHEMA_VALIDATIONS_OK`: 6 schemas, 9 seeds + art manifest, 5 inheritance levels, 7 negative checks)
- **Phase 7 (`178fae5c`) — PASS:**
  - `src/campaign/server/campaignWsHandlers.ts`, `campaignScheduler.ts`, `campaignService.ts`
  - `server/src/campaignBridge.ts` + feature flag `CAMPAIGN_V1_2_ENABLED` (**OFF by default**) in `server/src/config.ts`, `server/src/ws/gateway.ts`, `server/src/index.ts`
  - `tests/campaign/server-integration.test.ts` (full WS lifecycle, idempotent retry, DST 38h/39h/40h, feature flag check)
- **Phase 8 (`839fb261`) — PASS:**
  - `src/campaign/client/campaignClientState.ts` & `src/campaign/client/campaignPreview.ts` (zero `node:*` runtime imports, browser/WebXR safe)
  - `docs/campaign/CLIENT_INTEGRATION.md` (non-invasive Hub UI, `ClubRoomScene`, and Quest 3 mount points)
  - `tests/campaign/client-state.test.ts`
- **Phase 9 — PASS:**
  - **A11 contention hardening:** updated `reapExpiredLocksInTx` in `src/campaign/commitSiegeAttackTx.ts` to atomically reap `reconnect_grace_until_utc` and `salvo_grace_until_utc` alongside `hard_lock_expires_at_utc` inside `BEGIN IMMEDIATE` (preventing races with `closeSiegeTx` and rival locks). Added `ReconnectHoldController.fromPersisted(...)` so server restarts preserve exact millisecond deadlines without drift.
  - **A12 packaging hardening:** made `configLoader.ts`, `sqliteTypes.ts`, and `server/src/campaignBridge.ts` CWD-independent with explicit `CAMPAIGN_V1_2_ROOT` override support.
  - **Real server smoke test:** added `server/test/unit/campaign-bridge.smoke.test.ts` booting real `startServer` with `CAMPAIGN_V1_2_ENABLED=true` against a temporary disk SQLite file and verifying siege + `RECONNECT_HOLD` lock persistence across full restart. Fixed shutdown ordering race (`gateway.close()` before `campaignBridge?.stop()` in `server/src/index.ts` + `stopped` guard in `server/src/campaignBridge.ts`) caught by the smoke test.
  - **PR Draft:** added `docs/campaign/PR_DRAFT_v1.2.md`.
- **Phase 11 (`b721a452`) — PASS (Catapult Salvo Mechanic & 3D Pipeline):**
  - Extended `art_pipeline.schema.json` and `art_pipeline_manifest.json` with `siegeUnits` (`catapult_siege_v1`, honestly marked `PLACEHOLDER`/`existsOnDisk: false`, `<= 2200` LOD0 / `<= 1100` LOD1, `fire_salvo` `0.75 s` non-looping, `rigidBodiesAllowed: false`, 12-slot projectile pool). Added Section 7 to `docs/campaign/ART_BUILD_SPEC_v1.2.md` and 2 negative checks in `validate-schemas.mjs` (`9/9`).
  - Added deterministic salvo lifecycle (`IDLE → CHARGING → FIRING → IN_FLIGHT → IMPACT`, `600..900 ms`) across `sharedTypes.ts`, `campaignWsHandlers.ts`, `campaignScheduler.ts`, `ws-events-v1.2.md`, `campaignClientState.ts`, `campaignPreview.ts`, and `src/campaign/client/catapultTrajectory.ts`.
  - Preserved A11 resilience (disconnect during `IN_FLIGHT` auto-enters `SALVO_GRACE` without cancelling the committed salvo; `salvo_resolved` still emits at `impactAtUtc`) and idempotency (duplicate `idempotencyKey` never triggers a second `salvo_launched`).
- **Phase 12 — PASS (WS Auth, League Orchestrator, VR Bridge & Hub Mounting):**
  - Added `campaign_club_layouts` (9th idempotent SQLite table) for MON–FRI editable layouts locked at `freeze_at_utc`.
  - Added `src/campaign/server/campaignAuth.ts` (`SqliteMembershipAuthVerifier` enforcing club membership + anti-mercenary grace window) and `src/campaign/server/campaignLeagueOrchestrator.ts` (odd-club NPC bye pairing, standings/promotions/relegations, A8 weekly 1500 VR XP aggregate cap with `competitive_effect = 0`, prep layout save/load).
  - Added browser/WebXR-safe `src/campaign/client/vrCampaignBridge.ts` (2.5 s heartbeat, retry with stable `idempotencyKey`, sleep/wake resume, parabolic projectile sampling).
  - Mounted `"Campaña"` tab in `hub/src/components/sections/ClubRoomView.tsx` via `ClubCampaignPanel.tsx` + `hub/src/lib/campaign-adapter.ts` and reusable parabolic salvo preview in `hub/src/scene/ClubRoomScene.ts` (`NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED` OFF by default).

## 4. Residual Notes / Future Integration
- **A1 cleanup:** seed JSON files in `config/campaign/v1.2.0/` still contain UTF-8 BOM (handled cleanly by `configLoader.ts` and `validate-schemas.mjs`).
- **A3 art production:** `art_pipeline_manifest.json` is validated and complete; all 10 building `.glb` meshes remain `assetStatus: "PLACEHOLDER"` / `existsOnDisk: false` until 3D modeling/KTX2/meshopt export completes.
- **A11:** `SALVO_GRACE` mapped losslessly to SQLite `('RECONNECT_HOLD', salvo_grace_until_utc != NULL)` via `sharedTypes.ts`; atomic expiry reclamation verified for `reconnect_grace_until_utc`, `salvo_grace_until_utc`, and `hard_lock_expires_at_utc` inside `BEGIN IMMEDIATE`.
- **A12 (Deployment / Packaging Requirements for `CAMPAIGN_V1_2_ENABLED=true`):**
  - Runtime: Node.js with built-in `node:sqlite` and native `.ts` type-stripping (verified on `v26.15.0`).
  - Required files reachable relative to `server/` (or pointed to by `CAMPAIGN_V1_2_ROOT`):
    - `src/campaign/server/campaignService.ts` (and its `src/campaign/*.ts` imports)
    - `config/campaign/v1.2.0/` (all 9 seed JSONs + `art_pipeline_manifest.json`)
    - `db/migrations/2026_v1_2_campaign.sql`
  - Environment variables:
    - `CAMPAIGN_V1_2_ENABLED=true` (default `false` — safe rollback by setting `false`/unsetting and restarting)
    - `CAMPAIGN_V1_2_DB_PATH=/path/to/writable/campaign.db` (defaults to `:memory:` when unset; MUST point to persistent disk volume for restarts)
    - `CAMPAIGN_V1_2_ROOT=/abs/path/to/repo` (optional override when running compiled `server/dist` outside repo root or inside Docker)
  - Pre-existing `server/` baseline `@types/three` errors (`Vector3`/`Quaternion` in `tableSim.ts` & `test/**`) remain untouched.
- **Residual `pg` / `@types/pg`:** present locally under `node_modules/` only; absent from `package.json` / `package-lock.json` (not pruned to avoid disturbing offline `node_modules` / truncated `csstype`).
- **Root `tsconfig.json` note:** repo root `node_modules/csstype/index.d.ts(11697,32)` has a pre-existing syntax truncation unrelated to campaign code; campaign files typecheck cleanly with `tsc --noEmit --strict ... --types node` (exit 0).
- **Future PostgreSQL/Neon port:** if the project later migrates off SQLite, `db/migrations/2026_v1_2_campaign.sql` can be re-ported to `TIMESTAMPTZ` + `SELECT ... FOR UPDATE` keeping all table/column names and pure resolution logic (`computeAttackResolution.ts`, `reconnectHoldController.ts`) completely unchanged.

## 5. Manual QA Checklist for Meta Quest 3 (Pre-Merge to `main`)
- [ ] **Feature flag OFF regression check:** Boot real server with `CAMPAIGN_V1_2_ENABLED` unset/false; confirm normal 1v1 PvP matchmaking, ball physics, scoreboard, and Hub Club room behave identically to `main`.
- [ ] **Feature flag ON smoke test (disk DB):** Boot staging server with `CAMPAIGN_V1_2_ENABLED=true` and persistent `CAMPAIGN_V1_2_DB_PATH`; verify `campaign.siege.subscribe` returns immutable `rulesetSnapshot`, frozen morale, and survives server restart without losing active locks.
- [ ] **WebXR *frame budget* (Quest 3 & Quest 2):** Confirm strategy board stays within `maxDrawCallsPerBoard = 32`, `maxTrianglesPerBuilding <= 1800`, `maxVramMbQuest2 <= 48 MB`, `maxVramMbQuest3 <= 72 MB`, and `rigidBodiesAllowed = false` with stable 72/90 Hz frame pacing.
- [ ] **Visual states & auras:** Verify placeholder primitives (and final `.glb` meshes once ready) transition cleanly across `INTACT`, `DAMAGED`, `CRITICAL` (`<= 35%`), and `DESTROYED`; confirm aura rings (`MurallaExterior`, `TorreArcana`, `SantuarioReal`) render without shadow-map cost or Z-fighting.
- [ ] **`reconnectHold`, `SALVO_GRACE` & headset *sleep/wake*:** Confirm `2500 ms` heartbeat keeps lock `ACTIVE`; trigger Wi-Fi drop and headset sleep/wake to verify `RECONNECT_HOLD` (`10 s`) and `SALVO_GRACE` (`18 s`) reticle countdowns, exact resume within grace, clean expiry past grace, and that `hardLockCeilingSeconds` (`90 s`) never extends on reconnect.
- [ ] **Idempotency:** Drop packet immediately after firing `campaign.attack.commit`, resend with the same `idempotencyKey`, and verify `idempotentReplay: true` with zero duplicate damage or points.
- [ ] **Preview vs server parity & `CEIL` HP:** Confirm client preview (`authoritative: false`) matches authoritative server commit damage (`hpRoundingMode: "CEIL"`), flags 28% combined mitigation cap, 25% minimum damage floor, disabled `defenderEnergy` vs `SUBSTITUTE_BOT`, and cosmetic-only `optionalMicroAim`.
- [ ] **`Europe/Madrid` DST display & UTC wire:** Confirm UI displays `FRI 23:59`, `SAT 00:00`, `SUN 15:00` correctly in `Europe/Madrid` (38 h spring, 39 h standard, 40 h autumn) while all WebSocket envelopes and SQLite timestamps remain UTC ISO-8601.
