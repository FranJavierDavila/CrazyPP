# PLANTILLA DE CAMPEONATOS · Guía de fabricación
### CRAZY PING PONG · Ronda 25 · Modelo unificado de los 5 campeonatos · r-HERR

> **Objetivo:** crear un campeonato nuevo = **subir arte + rellenar config + elegir
> comportamientos existentes (o añadir nuevos)**. Esta plantilla destila TODO lo que
> oeste, locura, magia, estacion_orbital y valle_neon tienen entre todos, unificando
> las 3 fuentes de verdad que convivían (manifest.stages / CFG.etapas / taller.retos)
> en una sola: **el manifest**.
>
> valle_neon fue la prueba de concepto (100% data-driven); esta plantilla lo
> generaliza y le añade lo que le faltaba a todos: coronación épica, RUTA LEYENDA,
> bolsa rotatoria de poderes, pistola opcional, mapa arte|canvas e i18n en manifest.
>
> **r-HERR (2.0):** la fábrica vive otra vez en `scripts/` (generador + validador),
> el paso 4 (`--registrar`) funciona sobre la carpeta ya creada (SOLO registra),
> el esquema conoce `dianas` y los 4 superpoderes de Halloween, y el **TALLER UGC
> 2.0** (`public/ugc/`) ofrece la vía visual: presets de plantilla, carga y edición
> de los campeonatos del juego y exportación de manifest + guía.

---

## 1 · Los 4 pasos para crear un campeonato

```bash
# 1) Prepara el arte con los nombres exactos de _plantilla/assets/LEEME-ARTE.txt
#    (mínimo viable: 6 paredes de sala + rival + estados + bso + insignia)

# 2) Genera el campeonato (crea carpeta, adapta manifest, copia arte y valida)
python3 scripts/gen_campeonato.py \
    --id bosque --titulo-es "Bosque Encantado" --rival-nombre "DRÍADA" \
    --dificultad media --arte ./mi-arte/

# 3) Valida cuando quieras (mismo informe que imprime el generador)
python3 scripts/qa_plantilla.py public/championships/bosque

# 4) Regístralo SOLO cuando esté validado en el headset
python3 scripts/gen_campeonato.py --id bosque --titulo-es "Bosque Encantado" --registrar
#    (sobre la carpeta ya creada SOLO registra en el índice: no toca el manifest;
#     estado 'borrador' = invisible en el menú; pásalo a 'listo'/'publicado' al final)
```

El generador: copia el módulo, sustituye el `MOD_ID`, adapta manifest
(id/storage/título/rival/dificultad/coronación), copia el arte por nombre
convencional, **desactiva la pistola sola si falta `pistol.glb`** y ejecuta el
validador al terminar. Sin sorpresas. Sin arte subido, el QA corre en `--compat`
(los assets ausentes son AVISO; el ROJO duro llega al publicar).

**Vía visual (sin comandos):** el **TALLER UGC** (`public/ugc/index.html` en el
juego, botón «Nueva plantilla…»): presets clásico/rápido/pruebas, carga y edición
de los campeonatos publicados, validación en vivo y exportación del `manifest.json`
con una **guía del campeonato** (los assets citados y los 4 pasos con el id ya
rellenado). El `index.js` se copia de `_plantilla/` cambiando el `MOD_ID` — la
guía exportada lo explica paso a paso. **TODO funciona OFFLINE**: abre el fichero
 directamente en el navegador (file://) y edita; lo único que pide red es el
listado de campeonatos del juego (usa entonces «Cargar manifest.json»).

### 1b · Gestionar el catálogo offline (r-CH1 · fase 313)

```bash
# Tabla del catálogo: id · estado · ventana · título (todo desde el disco)
python3 scripts/catalogo_champs.py lista

# Añadir / quitar del catálogo (quita NO borra la carpeta: solo sale del índice)
python3 scripts/catalogo_champs.py añade bosque
python3 scripts/catalogo_champs.py quita bosque

# Ciclo de vida (solo 'publicado' sale en el menú)
python3 scripts/catalogo_champs.py estado bosque publicado

# VENTANA DE ACTIVACIÓN por fechas — campeonatos de temporada:
python3 scripts/catalogo_champs.py ventana halloween --desde 10-01 --hasta 11-03
python3 scripts/catalogo_champs.py ventana navidad   --desde 12-01 --hasta 01-06  # giro de año ✓
python3 scripts/catalogo_champs.py ventana evento    --desde 2027-02-14 --hasta 2027-02-21
python3 scripts/catalogo_champs.py ventana bosque --quita   # volver a SIEMPRE ACTIVO
```

`MM-DD` = ventana **recurrente cada año** (temporadas); `YYYY-MM-DD` = **absoluta**
(evento puntual). Extremos inclusivos; giro de año permitido. **Fuera de ventana el
campeonato NO aparece en el menú** — y `?champ=<id>` lo sigue abriendo para
previsualizar, igual que los borradores. Sin ventana (o malformada) = siempre
activo. Cada cambio sube la versión del manifest y deja nota; el gestor es puro
stdlib y funciona **sin servidor ni despliegue** (también en local offline).

---

## 2 · Catálogo unificado de parámetros (manifest.json)

Cada bloque indica su **ORIGEN** (qué campeonato lo aportó). La plantilla completa
está en `_plantilla/manifest.json` con comentarios bloque a bloque.

### 2.1 Contrato base (championship.schema.json, contract 1 — ya existía)
| Bloque | Quées | Notas |
|---|---|---|
| `id` / `version` / `contract` | identidad | id = nombre de carpeta, inmutable |
| `estado` | `borrador→validacion→listo→publicado→desactivado` | solo `publicado` sale en el menú |
| `title` / `description` | i18n `{es,en}` | tienda y HUB |
| `rival` | `{id,name,kind,states[],oppLabel,personalidad}` | kind: `stock|clown|wizard|forajido` libre |
| `storage` | `pp_champ_<id>_*` | locura usa `pp_arcade_*` por legado |
| `audio` | `{music, musicVolume, sounds{}}` | mp3/ogg/wav |

### 2.2 Bloques unificados NUEVOS (lo que estaba disperso/hardcodeado)
| Bloque | Unifica | Detalle clave |
|---|---|---|
| `camino` | manifest.stages (valle) vs CFG.etapas (orbital) vs taller.retos | `patron: "duelo_prueba"` genera duelo1→prueba1→duelo2→prueba2→final |
| `camino.dificultad` | 4 curvas de IA distintas | `modo:"formula"` (valle: `difMul·(1+paso·i)+personalidad`, final `difFinal`) **o** `modo:"tabla"` (oeste: valores exactos por duelo) |
| `camino.leyenda` | RUTA LEYENDA NG+ (oeste R24) | `aiMulMul 1.15 · chanceSuma 0.06 (max 0.60) · cooldownResta 1.5 (min 6.0) · primerResta 1.0 · pruebaExtra +1` — desactivable |
| `camino.worldMetric` | wins (locura) / duelwins (magia+orbital+valle) / puntos (oeste) | métrica del ranking mundial `{n,p,a}`; a = `★` campeón / `🏆` trofeo / `✔` victoria |
| `rivalVisual` | createRival del SDK (2 modos) | `modo:"precarga"\|"perezoso"`, `alto 2.15`, `pos`, `material`, `flotacion`, `aspecto` |
| `pruebas` | constantes JS (ARK_CFG, IMP_CFG, LEVEL…) | params por kind; la plantilla trae `dianas` completa |
| `powerTrigger` | powerTrigger (locura) = WIZ_POWER (magia) = OESTE_POWER = orbital | `chance 0.32 · cooldown 13 · minRallyHits 1 · warn 2.0 · bolsa:"rotatoria"\|"antirepeticion" · primerCd 6 · garantiaS 22 · postCd 10..15` |
| `playerPower` | mega_pala (locura) | opcional |
| `playerGun` | pistola de locura/magia/orbital | `glb pistol.glb · cadencia 0.16 · alcance 6.0` — se autodesactiva si falta el GLB |
| `mapa` | 5 mapas distintos | `modo:"canvas"` (valle, sin arte) **o** `"arte"` + `nodos[]` en píxeles; anillo de rejugada estándar |
| `cartel` / `hud` | carteles y HUDs de los 5 | createCartel del SDK; HUD canvas de las pruebas |
| `coronacion` | `_championFlow` (oeste R24) + showChampConseguido (los 5) | panel épico con `stats: [puntos, duelos, fecha]` + insignia en la sala |
| `i18n` | TXT de magia/oeste | las claves mínimas viajan en el manifest |

### 2.3 Claves de progreso (derivadas del storage, las mismas para todos)
`stage · champ · fecha · puntos · duelwins · wins · rank · leyenda_1..5 · leyenda`

---

## 3 · Comportamientos (kinds de prueba)

### Implementados por la plantilla
| kind | Descripción | Origen |
|---|---|---|
| `duelo` | Partida real a N puntos contra el rival, curva por duelo, expresiones, poderes | los 5 |
| `dianas` | Dianas flotantes con 3 modos: `objetivos` / `movimiento` / `contrarreloj` (+`rules.objetivo/puntos/premio`) | valle generalizado |

### Puntos de extensión (portar cuando se necesite)
| kind | Portar desde | Esfuerzo estimado |
|---|---|---|
| `arkanoid` | `locura/index.js` → `ArcadeArkanoid` (ARK_CFG/ARK2_CFG + abanico + ladrillo negro) | medio |
| `orbe` | `magia/index.js` → `OrbeMagico` (rejilla 3D + montaje + pistola por capas) | alto |
| `impulso` | `estacion_orbital/index.js` → `ReactorImpulso` | alto |
| `escudo` | `estacion_orbital/index.js` → `EscudoCasco` | alto |
| `tren` | `oeste/index.js` → `TrenAction` (parallax + paradas + túnel) | alto |
| `asedio` | `oeste/index.js` → `AsedioAction` (oleadas + casas destruibles) | alto |
| `custom` | el tuyo | `stage.module` apunta a tu clase |

**Cómo añadir un kind nuevo** — en `_plantilla/index.js` (o en tu copia):

```js
class MiPrueba {
  constructor(ctrl, game, stage, cfg) { /* cfg = manifest.pruebas[stage.kind] + stage.rules */ }
  start() {}                    // cartel/instrucciones
  activa() { return true; }     // true durante el juego (el núcleo llama testStep)
  step(dt) {}                   // tu simulación (usa CORE.stepPhysics para física real)
  stop() {}                     // limpia escena/flags de la bola
  dispose() {}
}
PLANTILLA_PRUEBAS.mikind = MiPrueba;   // y en manifest: { "kind": "mikind" }
```

**Cómo añadir un superpoder nuevo:**

```js
PLANTILLA_PODERES.mipoder = {
  inicio(game, p, ctrl, ctx) {},   // aplica el efecto (p = entrada de manifest.powers)
  paso(dt, game, p, ctrl, ctx) {}, // cada frame mientras dura
  fin(game, p, ctrl, ctx) {},      // restauración EXACTA (regla de oro del proyecto)
};
```

---

## 4 · Convención de arte (resumen)

Nombres exactos en `assets/` (lista completa y medidas en `LEEME-ARTE.txt`):
`sala_{floor,ceil,back,front,left,right}.jpg` · `rival.webp` + un fichero por estado
(`idle.webp`, `duelo.webp`…) · `bso.mp3` · `superpoder.webp` · `insignia.png` ·
`power_N.png` · opcionales: `mapa.png` (solo modo `arte`), `intro.mp4`,
`pistol.glb`, `risas.mp3`, `decorN.png`.

Reglas: PNG con alfa = recorte exacto sin borde · rival 512×1024 cuerpo entero ·
medidas de sala canónicas 6.10×7.90 / 6.10×2.85 / 7.90×2.85 m.

---

## 5 · Validación y ciclo de vida

- **`qa_plantilla.py`** (sin navegador): contrato 1, rangos del modelo unificado,
  inventario de assets, contrato champ_sdk en index.js (16 métodos), patrón del
  camino, secretos. `--compat` para los campeonatos orgánicos pre-plantilla.
- Ciclo: `borrador` (invisible) → `validacion` → `listo` → **`publicado`** →
  `desactivado`. El registro en `championships.json` se hace con `--registrar`.
- Antes de publicar valen además los sellos del proyecto (sella_rXX + qa_todo),
  igual que cualquier ronda.

## 6 · Reglas de oro (no negociables)

1. **Sólo positivo**: un campeonato nuevo NUNCA toca el núcleo ni los otros 5.
2. **Restauración exacta**: todo poder/efecto tiene `fin()` que devuelve el estado byte-idéntico.
3. **Contract 1**: el módulo habla con el núcleo SOLO vía champ_sdk.js y el export del contrato.
4. **Quest first**: pools pre-creados, sin asignaciones por frame, dispose en leave.
5. **Sin secretos** en ningún fichero versionado (GitHub Push Protection lo vigila).

## 7 · Auditoría de origen (qué aportó cada campeonato a esta plantilla)

| Campeonato | Aportaciones al modelo unificado |
|---|---|
| **oeste** | Coronación épica (panel+fecha+stats), RUTA LEYENDA NG+ completa, curva de IA por tabla, poderes de dos fases, métrica mundial por puntos |
| **locura** | Bolsa rotatoria de poderes + lanzamiento garantizado, powerTrigger canónico, playerPower (mega_pala), pistola láser, room `variants.final` |
| **magia** | Estrellas 1-3 por fracción de tiempo (0.25/0.08), trofeo 3D, i18n en el módulo (aquí elevada a manifest), `champIntroPause` |
| **estacion_orbital** | createRival modo perezoso, poderes `custom` con `module`, timings de poderes (primerCd/garantía/post), HUD de prueba |
| **valle_neon** | 100% data-driven (la prueba de concepto), `personalidad` del rival, activación de poderes `rally\|puntos` + `cadaCuantos`, mapa canvas, firma createMusic |
| **champ_sdk v1.4.0** | El contrato: getCore, congela, createSfx/Music/PowerSign/Rival/Cartel |
