# PR Draft: Campaña de Clubs v1.2.0 (`feat/club-campaign-v1-2` → `main`)

> **Estado:** Borrador listo para revisión y QA manual en Meta Quest 3. **NO hacer merge** hasta completar la checklist de la sección 5 de `docs/campaign/CHANGELOG_IMPL.md`.

## Resumen
Implementación completa de extremo a extremo de la **Campaña de Clubs v1.2.0** sobre **SQLite 3** (`node:sqlite` `DatabaseSync`, cero dependencias externas nuevas), integrada en el servidor real detrás del feature flag **`CAMPAIGN_V1_2_ENABLED`** (**apagado por defecto**).

- **Contratos y esquemas:** 6 JSON Schemas draft-07 (`ruleset`, `combat_curve`, `morale`, `rewards_season`, `division`, `art_pipeline`), validación de 9 semillas + `art_pipeline_manifest.json` (10 edificios únicos `div_5 → div_1`, 3 auras, 7 assets compartidos verificados en disco) y 7 tests negativos fail-closed.
- **Base de datos y concurrencia:** Migración SQLite idempotente (`db/migrations/2026_v1_2_campaign.sql`) con 8 tablas, 7 triggers (`ruleset_snapshot` y moral inmutables, `competitive_effect = 0`), locks exclusivos por edificio (índice único parcial), transacciones `BEGIN IMMEDIATE` + control optimista `version`, e idempotencia por `(siege_id, idempotency_key)`.
- **Núcleo puro y determinista:** `computeAttackResolution.ts` compartible entre cliente y servidor (multiplicadores `HUMAN` / `WILDCARD_BOT` / `SUBSTITUTE_BOT`, `defenderEnergy` con pesos `0.4 / 0.45 / 0.15`, tope combinado 28%, suelo mínimo 25%, redondeo `CEIL`, `TorreBastion` como HQ con bonus de HP separado hasta 5%, moral de daño hasta 10%, `optionalMicroAim` puramente cosmético y selección determinista de objetivos bot).
- **Servidor y ciclo de vida:** `CampaignWsHandlers`, `CampaignScheduler` (ventanas `Europe/Madrid` → UTC seguras ante DST: 38 h / 39 h / 40 h), `CampaignService` y puente dinámico `server/src/campaignBridge.ts` (desacoplado de `server/tsconfig.json` `NodeNext`).
- **Cliente WebXR / Hub:** `campaignClientState.ts` (reductor/store inmutable sin imports `node:*`) y `campaignPreview.ts` (preview no autoritativo alineado al núcleo puro), con guía de montaje no invasiva en `docs/campaign/CLIENT_INTEGRATION.md`.
- **Reconexión y contención (A11):** `ReconnectHoldController` con los 5 timers de `ruleset.json` (`2500 ms`, `10 s`, `18 s`, `60 s`, techo absoluto `90 s`), rehidratación exacta tras reinicio (`fromPersisted`) y recolección atómica de `reconnect_grace_until_utc` / `salvo_grace_until_utc` dentro de `BEGIN IMMEDIATE`.

## Historial de commits (`fda8174b` → HEAD)
- `ee3fb76c` — `feat(campaign): validate v1.2.0 schemas and add sqlite migration`
- `4b16a327` — `feat(campaign): implement pure attack resolution and authoritative tx`
- `62851ee2` — `test(campaign): add v1.2.0 acceptance and contention tests`
- `a7a089e6` — `feat(campaign): add reconnect hold controller and ws contract`
- `37bf4666` — `docs(campaign): add v1.2.0 context handoff`
- `579aae6d` — `chore(campaign): commit context handoff and align shared types`
- `c0605f0a` — `feat(campaign): add v1.2.0 art pipeline manifest and validation`
- `178fae5c` — `feat(campaign): wire ws handlers, scheduler and integration tests`
- `839fb261` — `feat(campaign): add client state store, damage preview and qa checklist`
- *(Fase 9)* — `test(campaign): harden salvo-grace contention, bridge check and pr draft`

## Riesgos, auditoría y compromisos conocidos
| ID | Riesgo / Estado | Mitigación |
|----|-----------------|------------|
| **A1** | Los 9 JSON semilla mantienen BOM UTF-8. | Strip transparente en `configLoader.ts` y `validate-schemas.mjs`. |
| **A3** | Los 10 `.glb` de edificios aún no existen en producción artística. | Marcados honestamente como `PLACEHOLDER` / `existsOnDisk: false` en `art_pipeline_manifest.json` con geometría provisional y presupuestos Quest 2/3. |
| **A11** | SQLite CHECK en `campaign_building_locks.state` excluye `'SALVO_GRACE'`. | Mapeo sin pérdida `SALVO_GRACE` ↔ `('RECONNECT_HOLD', salvo_grace_until_utc != NULL)` + recolección atómica en `reapExpiredLocksInTx` + `ReconnectHoldController.fromPersisted`. |
| **A12** | `server/tsconfig.json` (`NodeNext`) no usa `allowImportingTsExtensions`. | Carga dinámica vía `pathToFileURL` en `server/src/campaignBridge.ts` (soporta `CAMPAIGN_V1_2_ROOT` y es independiente de `cwd`). Requiere Node con `node:sqlite` + strip de tipos TS y acceso a `src/campaign/`, `config/campaign/v1.2.0/` y `db/migrations/2026_v1_2_campaign.sql`. |
| **`pg` residual** | `node_modules/pg` y `@types/pg` siguen en local (no en `package.json` / `package-lock.json`). | No se ejecutó `npm prune` para evitar alterar `node_modules/csstype` preexistente. |

## Puertas de verificación (Fase 9)
- `node tests/campaign/validate-schemas.mjs` → **OK** (`ALL_SCHEMA_VALIDATIONS_OK`)
- Typecheck estricto `src/campaign/**/*.ts` → **exit 0**
- `node --test tests/campaign/*.test.ts` → **pass / 0 fail** (incluye A11 `SALVO_GRACE`, clamp de techo 90 s y reinicio en BD temporal)
- Tests `server/` (`npm test`) → **pass / 0 fail** (16 existentes + smoke test real `CAMPAIGN_V1_2_ENABLED=true` con persistencia en disco tras reinicio)

## Plan de rollback (sin tiempo de inactividad)
1. Establecer `CAMPAIGN_V1_2_ENABLED=false` (o eliminar la variable) en el entorno del servidor.
2. Reiniciar el proceso del servidor: `createCampaignBridgeIfEnabled` devuelve `null`, el gateway WS no procesa eventos `campaign.*` y el tráfico PvP/Hub sigue funcionando exactamente igual que en `main`.
3. La BD SQLite de campaña (`CAMPAIGN_V1_2_DB_PATH`) queda aislada y no comparte tablas con el modo PvP actual ni con la BD de desarrollo.
