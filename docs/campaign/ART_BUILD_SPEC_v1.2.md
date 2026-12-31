# Especificación de Producción 3D — Campaña de Clubs v1.2.0 (Cierre Técnico A3)

Fuente de verdad automatizada:
- Manifiesto: [art_pipeline_manifest.json](../../config/campaign/v1.2.0/art_pipeline_manifest.json)
- Esquema JSON: [art_pipeline.schema.json](schemas/art_pipeline.schema.json)
- Divisiones: `config/campaign/v1.2.0/divisions/div_5.json` → `div_1.json`

Estado actual verificado en disco: **0/10 `.glb` de edificios generados** (no existen mallas reutilizables de fortificaciones en el repo; todos están marcados honestamente como `assetStatus: "PLACEHOLDER"` / `existsOnDisk: false`). Los **7 assets compartidos del Club sí existen** y están verificados.

---

## 1. Estándar global WebXR (Meta Quest 3 / Quest 2)

| Parámetro | Valor obligatorio |
|-----------|-------------------|
| Formato de entrega | glTF 2.0 binario (`.glb`) |
| Compresión geometría | Meshopt (`meshoptEnabled: true`) |
| Compresión texturas | KTX2 / Basis Universal (`ktx2Enabled: true`) |
| Resolución máxima textura | `1024 × 1024 px` (`maxTextureSizePx: 1024`) |
| Presupuesto triángulos | Máximo **`1800`** tris por edificio (ver límite individual abajo) |
| Draw calls tablero completo | Máximo **`32`** draw calls (`div_1` = 10 edificios + 3 auras + banner) |
| Presupuesto VRAM | **`<= 48 MB`** Quest 2 / **`<= 72 MB`** Quest 3 |
| Física / colisión | `mode: "LIGHTWEIGHT_BOUNDS"`, `colliders: "AABB_ONLY"`, `rigidBodiesAllowed: false` |
| Escala / orientación | Metros, eje Y arriba (hand-righted), frente en `+Z`, pivote en `(0, 0, 0)` base-centro |
| Materiales | 1 único material PBR por edificio (idealmente atlas compartido para mantener `<= 32` draw calls) |
| LOD recomendado | **LOD0**: presupuesto nominal de la tabla (Quest 3 / vista cercana). **LOD1**: ~55% de triángulos (Quest 2 / vista lejana). |

---

## 2. Tabla maestra de los 10 edificios (`div_5` → `div_1`)

| `modelKey` | Div. | Variante | `isHq` | Huella (celdas) | HP base (`div` overrides) | Puntos | Dist. | Máx. tris | LOD1 (~55%) | Socket banner | Placeholder |
|------------|------|----------|--------|-----------------|---------------------------|--------|-------|-----------|-------------|---------------|-------------|
| `TorreBastion` | 5 | — | **Sí** | `2 × 2` | `1000` (d4 `1200`, d2 `1350`, +5% HQ) | `300` (d4 `340`, d2 `380`) | `1.20` | `1800` | `~990` | `Socket_Banner_HQ` | `TOWER` `[1.4, 2.2, 1.4]` |
| `TorreVigilancia` | 5 | — | No | `1 × 1` | `700` | `180` | `1.00` | `1100` | `~605` | — | `CYLINDER` `[0.75, 1.8, 0.75]` |
| `Cuartel` | 5 | — | No | `2 × 1` | `650` | `160` | `0.90` | `1200` | `~660` | — | `BOX` `[1.5, 0.9, 1.0]` |
| `Taller` | 5 | — | No | `1 × 1` | `600` | `150` | `0.85` | `1100` | `~605` | — | `BOX` `[1.0, 0.85, 1.0]` |
| `Almacen` | 5 | — | No | `1 × 1` | `550` | `140` | `0.80` | `900` | `~495` | — | `BOX` `[0.95, 0.75, 0.95]` |
| `PuertaFortificada` | 5 | — | No | `2 × 1` | `750` (d3 `850`) | `200` (d3 `220`) | `0.75` | `1350` | `~740` | — | `WALL` `[1.8, 1.2, 0.6]` |
| `MurallaExterior` | 4 | `FRONT_SCREEN` | No | `2 × 1` | `650` (d1 `800`) | `160` (d1 `210`) | `0.85` | `1200` | `~660` | — | `WALL` `[2.0, 1.0, 0.45]` |
| `TorreArcana` | 3 | `SECTOR_WARD` | No | `1 × 1` | `720` | `190` | `0.95` | `1500` | `~825` | — | `PYRAMID` `[0.9, 1.9, 0.9]` |
| `Polvorin` | 2 | `MAGAZINE_NODE` | No | `1 × 1` | `780` | `210` | `1.05` | `1400` | `~770` | — | `DOME` `[1.05, 1.0, 1.05]` |
| `SantuarioReal` | 1 | `ROYAL_CORE` | No | `2 × 2` | `1100` | `420` | `1.25` | `1800` | `~990` | `Socket_Banner_Royal` | `DOME` `[1.6, 2.0, 1.6]` |

---

## 3. Estados visuales obligatorios por edificio (`intact` / `damaged` / `critical` / `destroyed`)

Umbrales en runtime (`computeBuildingVisualState`): `INTACT` (`100%`), `DAMAGED` (`< 100%` y `> 35%`), `CRITICAL` (`<= 35%` HP), `DESTROYED` (`0 HP`).

| `modelKey` | `intact` | `damaged` | `critical` (`<= 35%`) | `destroyed` |
|------------|----------|-----------|-----------------------|-------------|
| `TorreBastion` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.35` / `smoke_light` | `#ef4444` / em `0.9` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `TorreVigilancia` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.3` / `smoke_light` | `#ef4444` / em `0.85` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `Cuartel` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.3` / `smoke_light` | `#ef4444` / em `0.8` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `Taller` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.3` / `smoke_light` | `#ef4444` / em `0.8` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `Almacen` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.25` / `smoke_light` | `#ef4444` / em `0.75` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `PuertaFortificada` | `#cbd5e1` / em `0.0` / `none` | `#f59e0b` / em `0.35` / `smoke_light` | `#ef4444` / em `0.9` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `MurallaExterior` | `#cbd5e1` / em `0.0` / `aura_ring_subtle` | `#f59e0b` / em `0.35` / `smoke_light` | `#ef4444` / em `0.9` / `sparks_heavy_smoke` | `#334155` / em `0.0` / `rubble_static` |
| `TorreArcana` | `#e2e8f0` / em `0.25` / `aura_pulse_gold` | `#f59e0b` / em `0.45` / `smoke_arcane` | `#ef4444` / em `1.0` / `arcs_critical` | `#334155` / em `0.0` / `rubble_static` |
| `Polvorin` | `#cbd5e1` / em `0.1` / `none` | `#f59e0b` / em `0.4` / `smoke_amber` | `#dc2626` / em `1.1` / `ember_burst` | `#334155` / em `0.0` / `crater_static` |
| `SantuarioReal` | `#f8fafc` / em `0.35` / `aura_pulse_royal` | `#e879f9` / em `0.55` / `smoke_royal` | `#ef4444` / em `1.2` / `arcs_critical` | `#334155` / em `0.0` / `rubble_static` |

*(Nota: los 4 estados se aplican mediante tint/emisivo y FX ligero sin duplicar mallas pesadas. El estado `destroyed` puede usar variante estática de escombros incluida en el mismo presupuesto de triángulos o swap de sub-malla.)*

---

## 4. Auras de división y feedback de lock

| Elemento | Parámetros |
|----------|------------|
| `MurallaExterior` (aura div 4) | `ADJACENT_MITIGATION_PCT = 0.03`, `#94a3b8`, radio `1.5` celdas, `0.6 Hz`, `RIM_LIGHT` |
| `TorreArcana` (aura div 3) | `ADJACENT_MITIGATION_PCT = 0.04`, `#f59e0b`, radio `1.75` celdas, `0.9 Hz`, `UNLIT_ADDITIVE` |
| `SantuarioReal` (aura div 1) | `ADJACENT_MITIGATION_PCT = 0.05`, `#c026d3`, radio `2.0` celdas, `1.2 Hz`, `UNLIT_ADDITIVE` |
| Lock `ACTIVE` | `#38bdf8`, `1.5 Hz`, `ring_solid_rotating` |
| Lock `RECONNECT_HOLD` (`10 s`) | `#f59e0b`, `2.5 Hz`, `ring_dashed_countdown` |
| Lock `SALVO_GRACE` (`18 s`) | `#c026d3`, `3.0 Hz`, `ring_double_salvo` |

---

## 5. Assets compartidos del Club ya verificados en disco (`public/assets/club/`)
- `CLUB.glb` (`READY`, `existsOnDisk: true`)
- `Estandarte.glb` (`READY`, `existsOnDisk: true`)
- `divisions/Division1.png` … `divisions/Division5.png` (`READY`, `existsOnDisk: true`)

---

## 6. Protocolo de entrega e integración cuando se reciban los `.glb`
1. Colocar cada archivo comprimido (Meshopt + KTX2) en `public/assets/club/campaign/buildings/<ModelKey>.glb`.
2. Verificar sockets de estandarte en `TorreBastion` (`Socket_Banner_HQ`) y `SantuarioReal` (`Socket_Banner_Royal`).
3. Actualizar **solo** las entradas entregadas en `config/campaign/v1.2.0/art_pipeline_manifest.json`: `glbPath`, `assetStatus: "READY"` y `existsOnDisk: true`.
4. Ejecutar `node tests/campaign/validate-schemas.mjs` — comprobará automáticamente la existencia real en disco, límites de triángulos y `isHq`.

---

## 7. Unidad de Asedio: Catapulta (`catapult_siege_v1`)

Estado actual en disco: **`assetStatus: "PLACEHOLDER"` / `existsOnDisk: false`** (ruta esperada al entregar: `public/assets/club/campaign/units/catapult_siege_v1.glb`).

### Jerarquía obligatoria de nodos
```text
Catapult_Root                  (origen 0,0,0 base-centro, frente +Z, escala 1.0)
├── catapult_base              (estructura fija, ruedas decorativas sin físicas)
└── catapult_arm               (pivote en eje de torsión, rotación ÚNICA en eje X)
    ├── catapult_counterweight (opcional)
    ├── projectile_slot        (hueco del proyectil durante CHARGING/FIRING)
    └── fx_anchor_muzzle       (ancla de humo/chispas y origen de parábola IN_FLIGHT)
```

### Presupuesto WebXR Meta Quest 3 y animación
| Parámetro | Especificación |
|-----------|----------------|
| Triángulos `LOD0` | **`<= 2200` tris** (rango permitido en esquema `1200–2500`) |
| Triángulos `LOD1` | **`<= 1100` tris** (Quest 2 / vista lejana) |
| Materiales / texturas | **1 material PBR / atlas compartido** (`ktx2Enabled: true`, máx. `1024 px`) |
| Físicas en cliente | **Ninguna** (`rigidBodiesAllowed: false`; trayectoria parabólica pura) |
| Animación / ciclo | `fire_salvo`, duración **`0.75 s`** (`0.6–1.0 s`), **`loop: false`**; alternativa procedural: rotación de `catapult_arm` en eje **`X`** (`-55°` carga → `+45°` disparo) |
| Pooling de proyectiles | Pool prealocado de **`12`** instancias reutilizables (`maxSimultaneousSalvos: 4`), vuelo acotado **`600..900 ms`**, altura de arco **`1.35 m`** |

### Checklist de exportación en Blender 5 (glTF 2.0 `.glb`)
1. Unidades en metros, **Apply Scale & Rotation** (`1.0, 1.0, 1.0`) en todos los nodos; origen de `Catapult_Root` en base-centro `(0, 0, 0)` con el frente mirando a `+Z` (tras conversión Y-up de glTF).
2. Verificar que el origen local de `catapult_arm` coincide exactamente con el eje de giro **`X`** (no desplazar la malla en modo objeto sin recalibrar el pivote).
3. Incluir clip único `fire_salvo` (`0.75 s`, sin bucle) **o** dejar `catapult_arm` en reposo `-55°` para rotación procedural desde WebXR.
4. Exportar **glTF Binary (`.glb`)** con **+Y Up**, *Meshopt* + texturas *KTX2*, sin luces ni cámaras ni colliders.
5. Colocar en `public/assets/club/campaign/units/catapult_siege_v1.glb`, actualizar `art_pipeline_manifest.json` (`assetStatus: "READY"`, `existsOnDisk: true`) y ejecutar `node tests/campaign/validate-schemas.mjs`.
