# Runbook de QA Manual en Meta Quest 3 — Campaña de Clubs v1.2.0

Guion ejecutable **antes de hacer merge** de `feat/club-campaign-v1-2` a `main`.
Registra `PASS` / `FAIL`, fecha y evidencia (captura/log) por cada caso.

---

## TC-01 — Regresión con `CAMPAIGN_V1_2_ENABLED=false`
- **Precondición:** Servidor staging arrancado sin definir `CAMPAIGN_V1_2_ENABLED` (o `=false`). Dos visores (Quest 3 + Quest 2) o Quest 3 + bot.
- **Acción:**
  1. Verificar en logs de arranque que **no** aparece `"Campaign v1.2.0 habilitado por feature flag"`.
  2. Entrar en una partida normal 1v1 PvP en Quest 3, jugar 1 juego completo y entrar a la sala del Club.
- **Resultado esperado:** Emparejamiento, física de bola, marcador, audio y sala del Club funcionan igual que en `main` (`d02d82fa`).
- **PASS/FAIL:** `PASS` si 0 errores nuevos en consola/logs y 0 regresiones visuales/red. `FAIL` ante cualquier desconexión, freeze o error WS.

---

## TC-02 — Arranque con `CAMPAIGN_V1_2_ENABLED=true` y BD en disco temporal
- **Precondición:** Variable `CAMPAIGN_V1_2_ENABLED=true` y `CAMPAIGN_V1_2_DB_PATH=/tmp/crazypp_qa_campaign.db` (ruta escribible fuera de producción). Si el servidor corre desde `dist/` o Docker, definir `CAMPAIGN_V1_2_ROOT` apuntando a la raíz del repo.
- **Acción:**
  1. Arrancar servidor y comprobar log `"Campaign v1.2.0 habilitado por feature flag"` con la ruta `dbPath` y `campaignRoot` esperadas.
  2. Desde cliente/WS de QA, enviar `campaign.siege.subscribe` sobre un asedio `OPEN` y adquirir un lock (`campaign.lock.acquire`).
  3. Cerrar WS (debe pasar a `RECONNECT_HOLD`), **reiniciar** el proceso del servidor manteniendo `/tmp/crazypp_qa_campaign.db`, y volver a enviar `campaign.siege.subscribe`.
- **Resultado esperado:** El asedio conserva estado `OPEN`, edificios/HP, moral congelada y el lock persistido en estado `RECONNECT_HOLD` con los mismos timestamps UTC.
- **PASS/FAIL:** `PASS` si el estado tras reinicio coincide exactamente y no hay excepciones `CampaignService not started`. `FAIL` si se pierde el lock o falla la migración.

---

## TC-03 — Paridad entre preview de cliente (`campaignPreview.ts`) y servidor autoritativo
- **Precondición:** Asedio `OPEN` con moral congelada conocida (ej. `5.0%`), un edificio intacto, uno con auras adyacentes (`>= 28%` sumando `defenderEnergy`) y uno objetivo de `SUBSTITUTE_BOT`.
- **Acción:**
  1. Calcular daño estimado con `computeClientAttackPreview(...)` (`authoritative: false`) para: (a) ataque `HUMAN` normal, (b) ataque con mitigación total `>= 28%`, (c) ataque con daño próximo al suelo `25%`, (d) ataque `SUBSTITUTE_BOT` con `defenderEnergy` activa, y (e) ataque con `optionalMicroAim: { angleDeg: 6 }`.
  2. Enviar cada `campaign.attack.commit` real al servidor y comparar campo a campo con el preview.
- **Resultado esperado:**
  - `effectiveDamage` y `hpAfter` (`CEIL`) coinciden **exactamente** entre preview y servidor.
  - Se activan las alertas `MITIGATION_CAP_28_PCT` (tope 28%), `MIN_DAMAGE_FLOOR_25_PCT` (suelo 25%), `DEFENDER_ENERGY_DISABLED_VS_SUBSTITUTE` (`defenderEnergyDisabled: true` y auras aún activas) y `MICRO_AIM_COSMETIC_ONLY` (sin efecto en daño).
- **PASS/FAIL:** `PASS` si diferencia de HP = `0` en todos los casos. `FAIL` ante cualquier discrepancia de redondeo o mitigación.

---

## TC-04 — Ciclo de `RECONNECT_HOLD` y *sleep/wake* del Meta Quest 3
- **Precondición:** Cliente VR en Quest 3 con asedio `OPEN` y lock `ACTIVE` sobre un edificio.
- **Acción:**
  1. Mantener el visor activo 10 s enviando `campaign.lock.heartbeat` cada `2500 ms`.
  2. Quitarse el visor / provocar *sleep* o cortar Wi-Fi **5 s** (sin salva en vuelo) → reconectar y enviar `campaign.reconnect.resume`.
  3. Repetir con corte **> 10 s** (sin salva en vuelo) y observar resultado.
  4. Repetir con `salvoInFlight: true`: reconectar a los **12 s** (debe reanudar) y luego repetir esperando **> 18 s** (debe expirar).
  5. Mantener reconexiones consecutivas y comprobar comportamiento al alcanzar **`90 s`** desde `acquiredAtUtc`.
- **Resultado esperado:**
  - Heartbeat `2.5 s` mantiene el lock `ACTIVE`.
  - Corte `5 s` entra en `RECONNECT_HOLD` (`10 s`) y reanuda a `ACTIVE` **sin extender** `hardLockExpiresAtUtc`.
  - Corte `> 10 s` expira (`EXPIRED`).
  - Con salva en vuelo (`SALVO_GRACE`, `18 s`), reconectar a los `12 s` reanuda y pasado `18 s` expira y libera el edificio.
  - A los `90 s` (`hardLockCeilingSeconds`), el lock expira obligatoriamente.
- **PASS/FAIL:** `PASS` si todos los plazos y estados coinciden con margen ±1 s. `FAIL` si el techo de `90 s` se extiende o un lock vencido sigue bloqueando el edificio.

---

## TC-05 — Reintento duplicado con `idempotency_key`
- **Precondición:** Lock válido adquirido en un edificio con HP conocido (ej. `Almacen`, `550 HP`).
- **Acción:**
  1. Enviar `campaign.attack.commit` con `idempotencyKey: "qa_idem_001"`.
  2. Reenviar el mismo payload con `"qa_idem_001"` (simulando pérdida de ACK por Wi-Fi).
- **Resultado esperado:**
  - Primera respuesta: `idempotentReplay: false`, daño aplicado y HP actualizado.
  - Segunda respuesta: `idempotentReplay: true`, mismo `attackId`, **0 daño adicional** y **0 puntos duplicados**.
- **PASS/FAIL:** `PASS` si el HP y la puntuación en SQLite y en UI no cambian en el segundo envío. `FAIL` si se aplica daño o puntuación dos veces.

---

## TC-06 — Ventanas `Europe/Madrid` → UTC en transiciones DST
- **Precondición:** Acceso a `CampaignScheduler.computeWeeklyWindowUtc` o panel de calendario de campaña.
- **Acción:** Evaluar las semanas lunes `2026-01-19` (invierno), `2026-03-23` (cambio primavera `02:00→03:00` dom `29/03`) y `2026-10-19` (cambio otoño `03:00→02:00` dom `25/10`).
- **Resultado esperado:**
  - UI muestra siempre `FRI 23:59`, `SAT 00:00`, `SUN 15:00` hora de `Europe/Madrid`.
  - Payloads WS y columnas SQLite en UTC ISO-8601 con duraciones exactas: **`39 h`** (invierno), **`38 h`** (primavera) y **`40 h`** (otoño).
- **PASS/FAIL:** `PASS` si las tres duraciones y horas locales son exactas. `FAIL` si alguna ventana tiene un desfase de 1 h.

---

## TC-07 — Presupuesto de rendimiento WebXR en Meta Quest 3
- **Precondición:** Sala del Club cargando los 7 assets compartidos verificados (`CLUB.glb`, `Estandarte.glb`, `Division1..5.png`) y los 10 placeholders de edificios según `config/campaign/v1.2.0/art_pipeline_manifest.json`. Overlay de rendimiento Quest (OVR Metrics Tool) activo.
- **Acción:** Recorrer el tablero de estrategia en `div_1` (10 edificios + 3 auras de división + retícula de lock activa) durante 2 minutos.
- **Resultado esperado:**
  - Triángulos por edificio `<= 1800`, draw calls del tablero `<= 32`, VRAM `<= 72 MB` en Quest 3 (`<= 48 MB` en Quest 2).
  - Sin cuerpos rígidos activos (`rigidBodiesAllowed: false`, solo colisión ligera AABB).
  - Transición fluida de estados `INTACT` → `DAMAGED` → `CRITICAL` (`<= 35%`) → `DESTROYED` sin Z-fighting.
  - Frame rate estable a `72/90 Hz` sin picos sostenidos de frame time.
- **PASS/FAIL:** `PASS` si se cumplen todos los presupuestos y no hay *stuttering* perceptible. `FAIL` si supera draw calls/VRAM o cae sostenidamente por debajo del objetivo Hz.
