# Evidencia y Plantilla de Resultados QA — Meta Quest 3 (Campaña v1.2.0)

Rama: `feat/club-campaign-v1-2` (alineada con `main` `d02d82fa` mediante merge limpio `8b72c1fb`).
Referencia de pasos: [QA_QUEST3_RUNBOOK.md](QA_QUEST3_RUNBOOK.md).

---

## 1. Estado actual por caso (`TC-01` → `TC-07`)

| ID | Caso | Estado actual | Evidencia automatizada / pendiente | Fecha / Responsable |
|----|------|---------------|------------------------------------|---------------------|
| **TC-01** | Regresión `CAMPAIGN_V1_2_ENABLED=false` (partida normal VR + Club) | **PENDIENTE VISOR FÍSICO** *(baseline servidor PASS)* | Servidor `18/18` PASS (`campaignBridge returns null when CAMPAIGN_V1_2_ENABLED is false`). Falta partida 1v1 en Quest 3 + visita al Club. | — |
| **TC-02** | Arranque `CAMPAIGN_V1_2_ENABLED=true` + BD SQLite temporal en disco + reinicio | **PASS (automatizado servidor/disco)** | `server/test/unit/campaign-bridge.smoke.test.ts` (`6129 ms`, reinicio real de `startServer` sobre `.db` en `os.tmpdir()`, conserva asedio y lock `RECONNECT_HOLD`) y `tests/campaign/server-integration.test.ts` (`A11 disk restart`). | Verified auto |
| **TC-03** | Paridad preview (`campaignPreview.ts`) vs servidor (`CEIL`, suelo 25%, tope 28%, `SUBSTITUTE_BOT`) | **PARCIAL** *(matemática PASS; pendiente captura HUD Quest 3)* | `tests/campaign/client-state.test.ts` y `campaign-v1.2.acceptance.test.ts` (`24/24` PASS, diferencia de HP = `0`). Falta captura visual de la retícula/panel en Quest 3. | — |
| **TC-04** | `RECONNECT_HOLD` y *sleep/wake* (`2.5 s`, `10 s`, `18 s`, techo `90 s`) | **PARCIAL** *(timers/contención PASS; pendiente sleep/wake físico)* | `tests/campaign/reconnect-hold.test.ts` + `server-integration.test.ts` (A11 `SALVO_GRACE`, clamp `90 s`, recolección atómica en `closeSiegeTx`). Falta prueba de suspensión real en Quest 3. | — |
| **TC-05** | Reintento duplicado con la misma `idempotency_key` | **PASS (automatizado)** | `tests/campaign/worker-resolving-contention.test.ts` + `server-integration.test.ts` (`idempotentReplay: true`, mismo `attackId`, `0` daño/puntos extra). | Verified auto |
| **TC-06** | Ventanas `Europe/Madrid` → UTC en DST (`38 h` / `39 h` / `40 h`) | **PASS (automatizado)** | `tests/campaign/campaign-v1.2.acceptance.test.ts` + `server-integration.test.ts`: `2026-01-19` → `39 h`, `2026-03-23` → `38 h`, `2026-10-19` → `40 h`. | Verified auto |
| **TC-07** | Presupuesto WebXR Meta Quest 3 (assets compartidos + placeholders `div_1`) | **PENDIENTE VISOR FÍSICO** *(presupuesto validado en esquema)* | `node tests/campaign/validate-schemas.mjs`: `ALL_SCHEMA_VALIDATIONS_OK` (10 edificios `<= 1800` tris, `maxDrawCallsPerBoard = 32`, `rigidBodiesAllowed = false`, 7 assets compartidos en disco). Falta captura OVR Metrics Tool en Quest 3. | — |

---

## 2. Arranque de entorno staging aislado (BD temporal)

### PowerShell (Windows)
```powershell
# TC-01 (regresión con flag apagado)
$env:CAMPAIGN_V1_2_ENABLED = "false"
Set-Location server; npm.cmd run dev

# TC-02 a TC-07 (flag encendido + SQLite temporal fuera de producción)
$env:CAMPAIGN_V1_2_ENABLED = "true"
$env:CAMPAIGN_V1_2_DB_PATH = Join-Path $env:TEMP "crazypp_qa_campaign.db"
Set-Location server; npm.cmd run dev
```

### Bash (Linux / macOS / staging)
```bash
# TC-01
CAMPAIGN_V1_2_ENABLED=false npm --prefix server start

# TC-02 a TC-07
CAMPAIGN_V1_2_ENABLED=true CAMPAIGN_V1_2_DB_PATH=/tmp/crazypp_qa_campaign.db npm --prefix server start
```

---

## 3. Pasos exactos de captura en Meta Quest 3 (`TC-01`, `TC-03`, `TC-04`, `TC-07`)

1. **FPS / Frame Time / Draw Calls / VRAM (`TC-07`):**
   - Activar **OVR Metrics Tool** en Meta Quest 3 (overlay en pantalla o log CSV en `Android/data/com.oculus.ovrmetricstool/`).
   - Habilitar métricas: `FPS`, `App CPU/GPU Time`, `Stale Frames`, `Memory (MB)`.
   - Recorrer durante 2 minutos la vista del tablero `div_1` (10 placeholders + 3 auras + lock activo).
   - Guardar captura o CSV verificando: `<= 1800` tris/edificio, `<= 32` draw calls/tablero, `<= 72 MB` VRAM Quest 3 (`<= 48 MB` Quest 2), y `72/90 Hz` estables.
2. **Logs WebSocket e `idempotency_key` (`TC-03`, `TC-05`):**
   - Conectar Chrome DevTools remoto al navegador Quest (`chrome://inspect`) → pestaña **Network → WS → `/ws` → Messages**.
   - Exportar o copiar los frames JSON: `campaign.attack.commit` (incluyendo `idempotencyKey`), `campaign.attack.committed` (verificar `effectiveDamage`, `hpAfter`, `idempotentReplay`).
   - Capturar en el HUD el valor estimado de `campaignPreview.ts` antes del disparo y comparar con `campaign.attack.committed`.
3. **Suspensión *sleep/wake* del visor (`TC-04`):**
   - Registrar hora UTC del último `campaign.lock.heartbeat` (`2500 ms`).
   - Retirar el visor / pulsar botón de reposo **5 s** → volver a ponérselo y guardar frame `campaign.lock.hold` + `campaign.reconnect.resume` (verificar mismo `hardLockExpiresAtUtc`).
   - Repetir dejando el visor en reposo **> 10 s** (sin salva) y **> 18 s** (con salva en vuelo) confirmando evento `campaign.lock.released` con `state: "EXPIRED"`.
4. **Regresión PvP (`TC-01`):**
   - Jugar 1 set completo 1v1 con `CAMPAIGN_V1_2_ENABLED=false` y comprobar: 0 logs de campaña en servidor, marcador `SET` limpio (`3.19.34-NETFIX6`), sin saltos anómalos de bola y carga normal de la sala del Club.

---

## 4. Registro de cierre de sesión QA (rellenar tras prueba física)

| Campo | Valor |
|-------|-------|
| Fecha / Tester | |
| Dispositivos | Meta Quest 3 (OS v__) / Meta Quest 2 (OS v__) |
| Commit probado | |
| Resultado `TC-01` | `PASS` / `FAIL` — Notas: |
| Resultado `TC-03` (captura HUD) | `PASS` / `FAIL` — Notas: |
| Resultado `TC-04` (*sleep/wake*) | `PASS` / `FAIL` — Notas: |
| Resultado `TC-07` (OVR Metrics) | `PASS` / `FAIL` — FPS medio: __ / VRAM: __ MB |
| Aprobado para merge a `main` | `[ ] Sí` / `[ ] No` |
