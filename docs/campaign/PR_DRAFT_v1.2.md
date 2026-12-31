# PR Draft: Campaña de Clubs v1.2.0 (`feat/club-campaign-v1-2` → `main`)

> **Estado:** Borrador listo para revisión y QA manual en Meta Quest 3. **NO hacer merge** hasta completar [QA_QUEST3_RUNBOOK.md](QA_QUEST3_RUNBOOK.md) / [QA_QUEST3_RESULTS.md](QA_QUEST3_RESULTS.md) y la checklist de la sección 5 de [CHANGELOG_IMPL.md](CHANGELOG_IMPL.md). Especificación artística 3D (A3): [ART_BUILD_SPEC_v1.2.md](ART_BUILD_SPEC_v1.2.md).

## Resumen de arquitectura v1.2.0
Implementación completa de extremo a extremo de la **Campaña de Clubs v1.2.0** sobre **SQLite 3** (`node:sqlite` `DatabaseSync`, cero dependencias externas nuevas), integrada en el servidor real y en el Hub detrás de feature flags **apagados por defecto**: **`CAMPAIGN_V1_2_ENABLED`** (servidor) y **`NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED`** (Hub) (`false` si no están definidos).

- **Contratos, semillas y manifiesto 3D:**
  - 9 JSON semilla en `config/campaign/v1.2.0/` (`ruleset.json`, `combat_curve.json`, `morale.json`, `rewards_season.json` y `divisions/div_1..5.json` con herencia `div_5 → div_1`).
  - 6 JSON Schemas draft-07 en `docs/campaign/schemas/` (`ruleset`, `combat_curve`, `morale`, `rewards_season`, `division`, `art_pipeline`).
  - Manifiesto `config/campaign/v1.2.0/art_pipeline_manifest.json` (10 edificios únicos con `TorreBastion` como HQ, 3 auras de división, presupuestos Quest 2/3, 7 assets compartidos verificados en disco).
  - Contrato WebSocket UTC en `docs/campaign/contracts/ws-events-v1.2.md`.
- **Persistencia SQLite e idempotencia:**
  - Migración idempotente `db/migrations/2026_v1_2_campaign.sql` (9 tablas, 7 triggers, 23 índices, incluyendo `campaign_club_layouts`, `ruleset_snapshot` y moral inmutables, `competitive_effect = 0`, e índice único parcial para locks activos por edificio).
  - `src/campaign/commitSiegeAttackTx.ts` con transacciones `BEGIN IMMEDIATE`, control optimista `version`, idempotencia por `(siege_id, idempotency_key)` y recolección atómica de locks vencidos (`reapExpiredLocksInTx`).
- **Núcleo puro y reconexión:**
  - `src/campaign/computeAttackResolution.ts` compartible entre cliente y servidor (multiplicadores `HUMAN` / `WILDCARD_BOT` / `SUBSTITUTE_BOT`, `defenderEnergy` con pesos `0.4 / 0.45 / 0.15`, tope combinado 28%, suelo mínimo 25%, redondeo `CEIL`, `TorreBastion` HQ con bonus de HP separado hasta 5%, moral de daño hasta 10%, `optionalMicroAim` puramente cosmético y targeting determinista de bots).
  - `src/campaign/reconnectHoldController.ts` con los 5 timers de `ruleset.json` (`2500 ms`, `10 s`, `18 s`, `60 s`, techo absoluto no extensible `90 s`) y `fromPersisted(...)` para rehidratación exacta tras reinicio.
- **Servidor y feature flag:**
  - `src/campaign/server/campaignWsHandlers.ts`, `src/campaign/server/campaignScheduler.ts` (ventanas `Europe/Madrid` → UTC seguras ante DST: `38 h` / `39 h` / `40 h`) y `src/campaign/server/campaignService.ts`.
  - Puente dinámico `server/src/campaignBridge.ts` (resolución independiente de `cwd` y soporte `CAMPAIGN_V1_2_ROOT`), conectado en `server/src/config.ts`, `server/src/ws/gateway.ts` y `server/src/index.ts` (apagado por defecto y con orden de cierre seguro `gateway.close()` antes de `campaignBridge?.stop()`).
- **Cliente WebXR / Hub (sin imports `node:*`):**
  - `src/campaign/client/campaignClientState.ts` (store/reductor inmutable compatible con React y WebXR, incluyendo fases y salvas activas de catapulta).
  - `src/campaign/client/campaignPreview.ts` (preview no autoritativo alineado 100% al núcleo puro + `estimatedFlightDurationMs`).
  - `src/campaign/client/catapultTrajectory.ts` (interpolación parabólica pura para Three.js / WebXR).
  - Guía de montaje no invasiva en `docs/campaign/CLIENT_INTEGRATION.md`.
- **Catapulta (`catapult_siege_v1`, Fase 11):**
  - `siegeUnits` añadido a `art_pipeline.schema.json` y `art_pipeline_manifest.json` (`PLACEHOLDER` / `existsOnDisk: false`, `<= 2200` LOD0 / `<= 1100` LOD1, `fire_salvo` `0.75 s` sin bucle, `rigidBodiesAllowed: false`, pool de 12 proyectiles).
  - Ciclo autoritativo `IDLE → CHARGING → FIRING → IN_FLIGHT → IMPACT` (`600..900 ms`) en `campaignWsHandlers.ts` y `campaignScheduler.ts` (`HUMAN`, `WILDCARD_BOT`, `SUBSTITUTE_BOT`), sin duplicación en reintento idempotente y con `SALVO_GRACE` automático al desconectar en `IN_FLIGHT`.
- **Autorización WS, orquestación de liga, puente VR y Hub (Fase 12):**
  - `src/campaign/server/campaignAuth.ts` (`SqliteMembershipAuthVerifier`) y `src/campaign/server/campaignLeagueOrchestrator.ts` (emparejamientos por división + bye NPC, clasificación/ascensos, tope semanal A8 de 1500 VR XP y layout de preparación editable bloqueado en `freeze_at_utc`).
  - `src/campaign/client/vrCampaignBridge.ts` (capa segura para navegador/Meta Quest 3 lista para conectar en `public/modules/club_social.js`).
  - Montaje en Hub detrás de `NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED` (apagado por defecto): `hub/src/lib/campaign-adapter.ts`, `hub/src/components/sections/ClubCampaignPanel.tsx`, pestaña `"Campaña"` en `hub/src/components/sections/ClubRoomView.tsx` y preview 3D parabólico de catapulta (`triggerCatapultSalvoPreview`) en `hub/src/scene/ClubRoomScene.ts`.

## Lista completa de commits (`fda8174b` → `24d1937c`)
- `fda8174b` — `chore(campaign): add v1.2.0 seed configs and campaign stubs`
- `ee3fb76c` — `feat(campaign): validate v1.2.0 schemas and add sqlite migration`
- `4b16a327` — `feat(campaign): implement pure attack resolution and authoritative tx`
- `62851ee2` — `test(campaign): add v1.2.0 acceptance and contention tests`
- `a7a089e6` — `feat(campaign): add reconnect hold controller and ws contract`
- `37bf4666` — `docs(campaign): add v1.2.0 context handoff`
- `579aae6d` — `chore(campaign): commit context handoff and align shared types`
- `c0605f0a` — `feat(campaign): add v1.2.0 art pipeline manifest and validation`
- `178fae5c` — `feat(campaign): wire ws handlers, scheduler and integration tests`
- `839fb261` — `feat(campaign): add client state store, damage preview and qa checklist`
- `454eae7c` — `test(campaign): harden salvo-grace contention, bridge check and pr draft`
- `7c6b9269` — `docs(campaign): add quest3 qa runbook and finalize pr draft`
- `8b72c1fb` — `Merge branch 'main' into feat/club-campaign-v1-2` *(alineación limpia con `d02d82fa` `3.19.34-NETFIX6` sin conflictos)*
- `c869e5d8` — `docs(campaign): add quest3 qa results template and v1.2 art build spec`
- `e9e1d4d9` — `docs(campaign): add pre-merge checklist and 3d batch plan`
- `b721a452` — `feat(campaign): add catapult salvo mechanic, ws contract and 3d spec`
- `ac7974ef` — `feat(campaign): add ws auth, league orchestrator, prep layout and vr bridge`
- `24d1937c` — `feat(hub): add club campaign tab and 3d catapult salvo preview`

*(Nota de auditoría: tras el merge limpio `8b72c1fb`, `git diff --name-only main...HEAD` contiene **61** archivos y **0** cambios en `public/`, `.env*` o `package*.json`.)*

## Resultados verificados
- `node db/migrations/apply_campaign_v1_2.mjs` → **exit 0** (`SQLITE_MIGRATION_IDEMPOTENCY_OK`: `9` tablas, `7` triggers, `23` índices).
- `node tests/campaign/validate-schemas.mjs` → **exit 0** (`ALL_SCHEMA_VALIDATIONS_OK`: 6 schemas, 9 semillas + `art_pipeline_manifest.json` con `catapult_siege_v1`, 5 niveles de herencia, 9 checks negativos).
- Typecheck estricto `src/campaign/**/*.ts` (`tsc --noEmit --strict ... --types node`) → **exit 0** (`CAMPAIGN_TSC_EXIT=0`, 0 errores).
- `node --test tests/campaign/*.test.ts` (7 archivos) → **32/32 pass, 0 fail**.
- Tests de `server/` (`npm test`) → **18/18 pass, 0 fail** (16 unitarios existentes + 2 smoke tests de puente/servidor real con `CAMPAIGN_V1_2_ENABLED=true` y persistencia verificada en archivo SQLite temporal tras reinicio completo).
- Typecheck `hub/` (`node ./node_modules/typescript/bin/tsc --noEmit --incremental false -p tsconfig.json`) → **exit 0** (`HUB_TSC_EXIT=0`, 0 errores).
- `tsc -p tsconfig.json --noEmit` en `server/` → **0 errores nuevos** en los archivos de campaña/puente (solo permanece la línea base preexistente de `@types/three` en `tableSim.ts` y `test/**`).

## Riesgos y decisiones abiertas
| ID | Riesgo / Estado | Mitigación / Acción |
|----|-----------------|---------------------|
| **A1** | Los 9 JSON semilla mantienen BOM UTF-8. | Strip transparente en `configLoader.ts` y `validate-schemas.mjs`; limpieza opcional futura. |
| **A3** | Los 10 `.glb` de edificios aún no están producidos por arte 3D. | Marcados honestamente como `PLACEHOLDER` / `existsOnDisk: false` en `art_pipeline_manifest.json` con geometría provisional y presupuestos Quest 2/3. Los 7 assets compartidos sí existen en disco. |
| **A11** | SQLite `CHECK` en `campaign_building_locks.state` excluye `'SALVO_GRACE'`. | Mapeo sin pérdida `SALVO_GRACE` ↔ `('RECONNECT_HOLD', salvo_grace_until_utc != NULL)` + recolección atómica en `reapExpiredLocksInTx` + `ReconnectHoldController.fromPersisted`. |
| **A12** | `server/tsconfig.json` (`NodeNext`) no usa `allowImportingTsExtensions`. | Carga dinámica vía `pathToFileURL` en `server/src/campaignBridge.ts` (soporta `CAMPAIGN_V1_2_ROOT` y es independiente de `cwd`). Requiere Node con `node:sqlite` + strip de tipos TS y acceso a `src/campaign/`, `config/campaign/v1.2.0/` y `db/migrations/2026_v1_2_campaign.sql`. Errores preexistentes de `@types/three` en `server/` (`Vector3`/`Quaternion` en `tableSim.ts` y `test/**`) documentados y no modificados. |
| **`pg` residual** | `node_modules/pg` y `@types/pg` existen solo en local (ausentes de `package.json` y `package-lock.json`). | No se ejecutó `npm prune` para evitar alterar `node_modules/csstype` preexistente. |

## Plan de rollback (sin tiempo de inactividad)
1. Establecer `CAMPAIGN_V1_2_ENABLED=false` (servidor) y `NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED=false` (Hub) si alguno fue activado, o eliminar dichas variables del entorno.
2. Reiniciar el servidor (y reconstruir/redesplegar el Hub si el flag público llegó a activarse): `createCampaignBridgeIfEnabled` devuelve `null`, el gateway WS ignora eventos `campaign.*`, la pestaña `"Campaña"` del Hub permanece oculta y el tráfico PvP/Hub funciona exactamente igual que en `main`.
3. La BD SQLite de campaña (`CAMPAIGN_V1_2_DB_PATH`) está aislada y no comparte tablas con el modo PvP actual ni con la BD de desarrollo.
