# Plan de Producción 3D por Lotes — Campaña de Clubs v1.2.0 (A3)

Referencias cruzadas:
- Manifiesto automatizado: [art_pipeline_manifest.json](../../config/campaign/v1.2.0/art_pipeline_manifest.json)
- Esquema JSON: [art_pipeline.schema.json](schemas/art_pipeline.schema.json)
- Especificaciones técnicas por edificio: [ART_BUILD_SPEC_v1.2.md](ART_BUILD_SPEC_v1.2.md)
- Herencia de divisiones: `config/campaign/v1.2.0/divisions/div_5.json` → `div_1.json`

**Regla de honestidad en manifiesto:** ningún edificio pasa a `assetStatus: "READY"` ni `existsOnDisk: true` hasta que el archivo `.glb` real (Meshopt + KTX2) esté colocado en `public/assets/club/campaign/buildings/<ModelKey>.glb` y validado por `node tests/campaign/validate-schemas.mjs`.

**Estándares comunes a todos los lotes:** glTF 2.0 `.glb`, Y-up (hand-righted), metros, frente `+Z`, pivote en base-centro `(0, 0, 0)`, escala uniforme `1.0`, textura máx. `1024 px` KTX2, geometría Meshopt, `LOD0 <= maxTriangles`, `LOD1 ~55%`, física `AABB_ONLY` (`rigidBodiesAllowed: false`), 1 material PBR / atlas compartido por edificio.

---

## Lote 0 — Reutilización inmediata (assets ya en disco)
- **Alcance (7 assets verificados, `assetStatus: "READY"`, `existsOnDisk: true`):**
  - `public/assets/club/CLUB.glb` (`club_hall_glb`)
  - `public/assets/club/Estandarte.glb` (`club_banner_glb`, textura dinámica con insignia del club)
  - `public/assets/club/divisions/Division1.png` … `Division5.png` (`division_frame_1..5`)
- **Acción:** validar montaje en la sala del Club (`estrategia` camera en `ClubRoomScene.ts`), iluminación PBR sin saturación excesiva y superposición de estandarte azul/rojo sobre el tablero.
- **Puerta de salida:**
  - `node tests/campaign/validate-schemas.mjs` → `7 verified shared assets` OK.
  - Render base en Meta Quest 3 estable a `72/90 Hz` con márgenes para los edificios del tablero (`<= 32` draw calls totales objetivo).
- **Casos QA que desbloquea:** **`TC-01`** y línea base de **`TC-07`**.

---

## Lote 1 — MVP visual / primer smoke en Quest 3 (`div_5`, 6 edificios base)
- **Alcance (todos heredados por `div_4`..`div_1`):**
  1. `TorreBastion` (**`isHq: true`**, `2×2`, `<= 1800` tris, `LOD1 ~990`, `Socket_Banner_HQ`)
  2. `TorreVigilancia` (`1×1`, `<= 1100` tris, `LOD1 ~605`)
  3. `Cuartel` (`2×1`, `<= 1200` tris, `LOD1 ~660`)
  4. `Taller` (`1×1`, `<= 1100` tris, `LOD1 ~605`)
  5. `Almacen` (`1×1`, `<= 900` tris, `LOD1 ~495`)
  6. `PuertaFortificada` (`2×1`, `<= 1350` tris, `LOD1 ~740`)
- **Entregables por edificio:** estados `intact` / `damaged` / `critical` (`<= 35%` HP) / `destroyed` según tabla exacta de `ART_BUILD_SPEC_v1.2.md`, pivote/escala normalizados y retículas de lock (`ACTIVE`, `RECONNECT_HOLD`, `SALVO_GRACE`).
- **Puerta de salida:**
  - Actualizar únicamente estos 6 edificios en `art_pipeline_manifest.json` (`glbPath`, `assetStatus: "READY"`, `existsOnDisk: true`).
  - `node tests/campaign/validate-schemas.mjs` en verde (comprueba existencia real en disco, `maxTriangles <= 1800` y `TorreBastion.isHq === true`).
  - Medición OVR Metrics Tool en Quest 3 con tablero `div_5` completo: `<= 22` draw calls de tablero, `<= 48 MB` VRAM Quest 2 / `<= 72 MB` Quest 3, `72/90 Hz` sin *stuttering* ni Z-fighting.
- **Casos QA que desbloquea:** **`TC-03`** (visualización de daño/retícula en HUD Quest 3) y **`TC-07 (div_5)`**.

---

## Lote 2 — Escalado de ligas (`div_4`, `div_3` y `div_2`, 3 edificios + 2 auras)
- **Alcance (desbloqueables progresivos):**
  1. `MurallaExterior` (`div_4`, `variant: "FRONT_SCREEN"`, `2×1`, `<= 1200` tris, `LOD1 ~660`, aura `0.03`, `RIM_LIGHT`, `#94a3b8`, radio `1.5` celdas)
  2. `TorreArcana` (`div_3`, `variant: "SECTOR_WARD"`, `1×1`, `<= 1500` tris, `LOD1 ~825`, aura `0.04`, `UNLIT_ADDITIVE`, `#f59e0b`, radio `1.75` celdas)
  3. `Polvorin` (`div_2`, `variant: "MAGAZINE_NODE"`, `1×1`, `<= 1400` tris, `LOD1 ~770`, FX `ember_burst` / `crater_static`)
- **Puerta de salida:**
  - Actualizar estas 3 entradas en `art_pipeline_manifest.json` tras verificar los `.glb` en disco.
  - `node tests/campaign/validate-schemas.mjs` en verde (incluye coincidencia exacta `auraValue` de `MurallaExterior` y `TorreArcana`).
  - Confirmar en Quest 3 que las auras `RIM_LIGHT` / `UNLIT_ADDITIVE` no proyectan sombras dinámicas y el tablero `div_2` (9 edificios) se mantiene `<= 28` draw calls y dentro del presupuesto VRAM Quest 2/3.
- **Casos QA que desbloquea:** **`TC-03` (mitigación combinada / tope `28%`)** y **`TC-07 (div_4..div_2)`**.

---

## Lote 3 — Cierre de cumbre (`div_1`, 1 edificio + aura 5% y cierre total de A3)
- **Alcance:**
  1. `SantuarioReal` (`div_1`, `variant: "ROYAL_CORE"`, `2×2`, `<= 1800` tris, `LOD1 ~990`, `Socket_Banner_Royal`, aura `0.05`, `UNLIT_ADDITIVE`, `#c026d3`, radio `2.0` celdas)
- **Puerta de salida:**
  - Actualizar `SantuarioReal` en `art_pipeline_manifest.json` → **10/10 edificios `READY`, `existsOnDisk: true`, 0 placeholders**.
  - `node tests/campaign/validate-schemas.mjs` en verde (verificando los 10 `.glb` y las 3 auras).
  - Stress test completo de `div_1` (10 edificios + 3 auras + banner + lock activo) en Meta Quest 3 (y Quest 2 si aplica): **`<= 32` draw calls**, **`<= 72 MB` VRAM Quest 3** (`<= 48 MB` Quest 2), `rigidBodiesAllowed: false`, **`72/90 Hz` estables**.
- **Casos QA que desbloquea:** cierre definitivo de **`TC-07`** y cierre artístico total de **`A3`**.

---

## Resumen de seguimiento por lote

| Lote | División / Alcance | Edificios / Assets | Estado | Gate esquema | Desbloquea QA |
|------|--------------------|--------------------|--------|--------------|---------------|
| **Lote 0** | Club base (compartidos) | 7/7 en disco | `READY` | `PASS` | `TC-01`, base `TC-07` |
| **Lote 1** | `div_5` (MVP visual) | 6 edificios (`TorreBastion` HQ + 5) | `PENDING` | — | `TC-03`, `TC-07 (div_5)` |
| **Lote 2** | `div_4` / `div_3` / `div_2` | 3 edificios + 2 auras | `PENDING` | — | `TC-03 (28% cap)`, `TC-07 (div_4..2)` |
| **Lote 3** | `div_1` (cumbre) | 1 edificio (`SantuarioReal`) + aura 5% | `PENDING` | — | Cierre `TC-07` y `A3` |
