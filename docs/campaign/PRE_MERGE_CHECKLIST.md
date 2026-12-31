# Checklist de Revisión Pre-Merge — Campaña de Clubs v1.2.0

Rama: `feat/club-campaign-v1-2` → `main` (`d02d82fabcddac6d6905e675adcccda90b16eda9`, integrada vía merge limpio `8b72c1fb`).
**Regla:** no hacer merge a `main` hasta que todos los ítems `PENDING` de QA física en Meta Quest 3 pasen a `PASS` y el PR sea revisado.

---

## 1. Auditoría de diff e higiene de repositorio

| Estado | Verificación | Evidencia |
|--------|--------------|-----------|
| `PASS` | 0 fugas de los 21 borrados de `public/captura-*.png` | `git diff --name-only main...HEAD` → **61 archivos**, **0** en `public/`. |
| `PASS` | 0 cambios en `.env`, `.env.test`, `package.json` ni `package-lock.json` (`pg` / `@types/pg`) | `git diff --name-only main...HEAD` → **0** coincidencias. |
| `PASS` | Alineación limpia con `main` (`d02d82fa` `3.19.34-NETFIX6`) | Merge limpio `8b72c1fb` sin conflictos. |
| `PASS` | Feature flags desactivados por defecto | `server/src/config.ts`: `CAMPAIGN_V1_2_ENABLED=false`; `hub/src/lib/campaign-adapter.ts`: `NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED=false` salvo activación explícita. |
| `PASS` | Sin secretos, URLs ni tokens en logs/commits | Ningún archivo de entorno añadido ni impreso. |

---

## 2. Puertas técnicas automatizadas

| Estado | Puerta | Resultado |
|--------|--------|-----------|
| `PASS` | Migración SQLite idempotente (`node db/migrations/apply_campaign_v1_2.mjs`) | `SQLITE_MIGRATION_IDEMPOTENCY_OK` (`9` tablas, `7` triggers, `23` índices). |
| `PASS` | Validación de esquemas y manifiesto (`node tests/campaign/validate-schemas.mjs`) | `ALL_SCHEMA_VALIDATIONS_OK` (6 schemas, 9 semillas + `art_pipeline_manifest.json` con `catapult_siege_v1`, 5 niveles herencia, 9 checks negativos). |
| `PASS` | Typecheck estricto `src/campaign/**/*.ts` (`tsc --noEmit --strict ... --types node`) | `CAMPAIGN_TSC_EXIT=0` (0 errores). |
| `PASS` | Suite campaña (`node --test tests/campaign/*.test.ts`) | `32/32` pass (`7` archivos), `0` fail (incluye A11 `SALVO_GRACE`, catapulta, auth WS, orquestador de liga, `vrCampaignBridge`, clamp `90 s`, reinicio en disco). |
| `PASS` | Suite servidor (`npm test` en `server/`) | `18/18` pass, `0` fail (16 existentes + 2 smoke tests con `CAMPAIGN_V1_2_ENABLED=true` y persistencia en disco temporal tras reinicio). |
| `PASS` | Typecheck `hub/` (`tsc --noEmit --incremental false -p tsconfig.json`) | `HUB_TSC_EXIT=0` (0 errores). |
| `PASS` | Typecheck `server/` sin regresiones | 0 errores nuevos en `config.ts`, `campaignBridge.ts`, `ws/gateway.ts`, `index.ts`, `campaign-bridge.smoke.test.ts` (solo línea base preexistente `@types/three`). |

---

## 3. Documentación, rollback y riesgos conocidos

| Estado | Ítem | Referencia / Nota |
|--------|------|-------------------|
| `PASS` | Borrador de PR completo (resumen, commits, resultados, riesgos, rollback) | [PR_DRAFT_v1.2.md](PR_DRAFT_v1.2.md) |
| `PASS` | Plan de rollback sin tiempo de inactividad claro | `CAMPAIGN_V1_2_ENABLED=false` + `NEXT_PUBLIC_CAMPAIGN_V1_2_ENABLED=false` + reinicio del servidor; BD aislada de PvP. |
| `PASS` | Guion ejecutable y plantilla de evidencia QA Quest 3 | [QA_QUEST3_RUNBOOK.md](QA_QUEST3_RUNBOOK.md) · [QA_QUEST3_RESULTS.md](QA_QUEST3_RESULTS.md) |
| `PASS` | Especificación y plan por lotes 3D (cierre técnico A3) | [ART_BUILD_SPEC_v1.2.md](ART_BUILD_SPEC_v1.2.md) · [ART_BATCH_PLAN_v1.2.md](ART_BATCH_PLAN_v1.2.md) |
| `PASS` | Guía de montaje no invasiva en Hub / WebXR | [CLIENT_INTEGRATION.md](CLIENT_INTEGRATION.md) |
| `PASS` | Riesgos abiertos aceptados/documentados (`A1`, `A3`, `A11`, `A12`, `pg` residual local) | [CHANGELOG_IMPL.md](CHANGELOG_IMPL.md) |

---

## 4. Criterios QA Meta Quest 3 (`TC-01` → `TC-07`)

| Estado | Caso | Detalle |
|--------|------|---------|
| `PENDING` | **TC-01** — Regresión con `CAMPAIGN_V1_2_ENABLED=false` | Baseline servidor `PASS`; falta partida 1v1 física en Quest 3 + sala del Club. |
| `PASS` | **TC-02** — Arranque `CAMPAIGN_V1_2_ENABLED=true` + SQLite temporal en disco + reinicio | Verificado automáticamente en `campaign-bridge.smoke.test.ts` y `A11 disk restart`. |
| `PENDING` | **TC-03** — Paridad preview vs servidor (`CEIL`, 25%, 28%, `SUBSTITUTE_BOT`) | Matemática `PASS` (`32/32`); falta captura visual del HUD en Quest 3. |
| `PENDING` | **TC-04** — `RECONNECT_HOLD` y *sleep/wake* (`2.5 s`, `10 s`, `18 s`, techo `90 s`) | Timers/contención `PASS`; falta prueba de reposo físico en Quest 3. |
| `PASS` | **TC-05** — Reintento duplicado con `idempotency_key` | Verificado automáticamente (`idempotentReplay: true`, 0 doble daño/puntos). |
| `PASS` | **TC-06** — Ventanas `Europe/Madrid` → UTC en DST (`38 h` / `39 h` / `40 h`) | Verificado automáticamente para `2026-01-19`, `2026-03-23` y `2026-10-19`. |
| `PENDING` | **TC-07** — Presupuesto WebXR Meta Quest 3 (OVR Metrics Tool) | Presupuesto validado en esquema; falta medición física (`<= 32` draw calls, `<= 72 MB` VRAM, `72/90 Hz`). |

---

## 5. Recordatorio: Apertura manual del PR en borrador
`gh` CLI no está instalado en este entorno. Abrir el PR manualmente **en modo borrador** antes de revisar/aprobar:

```powershell
gh pr create --draft --base main --head feat/club-campaign-v1-2 --title "feat(campaign): Club Campaign v1.2.0 (behind CAMPAIGN_V1_2_ENABLED)" --body-file docs/campaign/PR_DRAFT_v1.2.md
```

- **Enlace directo en GitHub:** https://github.com/FranJavierDavila/CrazyPP/compare/main...feat/club-campaign-v1-2?expand=1
