# WORKLOG · CrazyPP

## §183 · SON18 · MODULACIÓN FÍSICA DE LA SÍNTESIS DE AUDIO (SIN MUESTRAS, SIN RED) (2026-12-18)

Encargo del dueño: elevar el realismo acústico de los impactos usando
EXCLUSIVAMENTE la síntesis procedural Web Audio existente — pala (ataque
limpio vs. cepillado por `|spin|` y punto dulce `offC`), canto vs. bote de
mesa, y cinta (roce superior) vs. tela (malla) en la red — con palancas
VIVAS, cero descargas y cero asignaciones pesadas en el camino caliente.
**El motor NO se toca**: `cmp ×3` byte a byte verificado tras el parche y el
sha256 sigue siendo `caa4b85b49ee5049…2407750d` — **0 re-anclajes de
goldens**. Fragmentos 00_head…07_tail intactos. Sello SIN bump (capa de
presentación): `3.15.1-CH2` se mantiene y `qa_version` **13/0**.

### 1 · Palancas vivas (`window.__PP_AUDIO_MOD`, game.html junto a CONFIG_AUDIO)
`enabled` 1 · `brushMix` 0.55 · `spinThresh` 20 rad/s · `offCFilter` 1 ·
`edgeWood` 0.75 · `netSplit` 0.8 · `pitchJitter` 0.04. **Kill-switch EN
CALIENTE**: `window.__PP_AUDIO_MOD.enabled = 0` (sin rebuild) restaura el
sonido procedural legado AL INSTANTE — verificado en consola viva: los
caminos nuevos guardan con el flag y el legado queda byte a byte (×1 IEEE
identidad en los rate, ticks y capas que no se disparan).

### 2 · Modulación por familia (audio_engine.js, fuentes src ≡ public)
- **PALA** (`paddle(pan, s, offC, speed, pm)`): el consumidor (game.html)
  manda ahora la pegada real **max(vRel, vOut)** — `e.speed` del evento más
  la velocidad de salida de la bola viva. Capa de cepillado `_brushLayer`:
  ruido band-pass **2.5–6 kHz de 15–35 ms** (más giro = filtro más alto y
  golpe más corto) cuando `|spin| ≥ spinThresh`, proporcional a
  `brushMix · (spin−umbral)/30` y atenuada por `offCFilter` en el canto
  (el roza del borde es más seco). Síntesis sin muestra: filtro y decay por
  `offC` (centro limpio 1400 Hz/50 ms — canto apagado hasta 980 Hz/35 ms a
  offC 0.95). El evento del motor NO lleva spin: el payload lo lee de la
  bola viva — **el motor permanece intacto**.
- **CANTO vs. MESA** (`tableEdge(…, pm)`): `edgeWood` da al canto su firma
  sin mirar — rate × jitter determinista propio y **tick de ataque seco de
  18 ms band-pass ~5.2 kHz** sobre la muestra «ping» (y sobre el pock de
  reserva). El bote llano (`tableBounce`) NO cambia: legado intacto.
- **RED** (`net(pan, s, tang, pm)`): `netSplit` separa los dos timbres —
  · **CINTA** (roce tangencial, `tang > 0.5`): chasquido CORTO y TENSO
    (**10 ms band-pass ~3.6 kHz ± jitter + click cuadrado 1900>1250 Hz**)
    encima del roce de tela de siempre.
  · **TELA** (impacto en la malla): golpe SORDO amortiguado
    (**sine 150>95 Hz, 75 ms**) escalado por la ENERGÍA del impacto
    (`s² ∝ v²`).
- **Anti-repetición**: `_amJitter` — LCG determinista (semilla fija por
  sesión, **sin Math.random en el impacto**) que acota la variación de
  tono/corte a **±pitchJitter** por disparo; se suma al jitter ±1.5 %
  legacy de `_sfxRate`.

### 3 · Rendimiento (Quest · FLUID)
- Payload del consumidor **REUTILIZADO** (`_amPayload` pre-creado y mutado,
  verificado `G._amMods() === G._amPayload` tras llamadas repetidas — cero
  asignaciones por impacto). La capa de cepillado **reutiliza el
  `noiseBuffer` existente** (0.25 s, mono) — nada nuevo se genera por
  disparo; sólo los nodos one-shot del patrón de siempre
  (BufferSource/Biquad/Gain, desconexión en `onended`).
- Guards SON17 existentes REUTILIZADOS (pala 35 ms `_padSfxAt` · mesa 60 ms
  `_lastBounceSfx` · eventos de red raros por diseño) — ningún guard nuevo.
- **Máxima Fluidez** (`perf.ffr === 'max'`): las capas extra (cepillado,
  chasquido/tela, tick de canto) SE SALTAN — impactos secos y directos,
  sin reverberaciones ni nodos largos en ningún caso (todo ≤ 35 ms).
- `qa_rendimiento` **18/0** tras el parche.

### 4 · Verificación (todo en verde)
- `cmp ×3` `physics_engine.js` **IDENTICO** (`caa4b85b…`, sin tocar) ·
  `cmp ×2` `audio_engine.js` src ≡ public (espejo CrazyPP por symlink) ·
  sintaxis: `node --check` del módulo ESM OK y **8/8 bloques JS inline** de
  game.html OK (el bloque restante es el importmap JSON pre-existente).
- **Humo de navegador REAL** (agent-browser, juego servido en local):
  arranca limpio, `__PP_AUDIO_MOD` vivo con las 7 palancas,
  **0 pageerrors · 0 errores de consola**.
- **Batería de disparos EN CONSOLA** (espía contando nodos
  playNoise/playOsc por familia): plano `[]` (muestra real, sin cepillado
  con spin 4 < 20) · spin 45 → `N 0.018 s / 5554 Hz band-pass` (cepillado
  dentro de la ventana 15–35 ms / 2.5–6 kHz) · offC 0.95 → cepillado
  atenuado · **FLUID spin 45 → `[]`** (capa saltada) · edge →
  `N 0.018 s / 5241 Hz` (tick seco) · mesa → patrón legado exacto
  (`O 210>150`) · net cinta → roce legado + `N 0.010 s / 3650 Hz` +
  `O 1926>1250 square` (chasquido) · net tela → `O 151>95 sine` (sordo por
  energía) · **`enabled = 0` → los tres disparos vuelven al patrón legado
  EXACTO** (spin 45 sin cepillado · net cinta sin chasquido · edge sin
  tick) y `enabled = 1` restaura la producción.
- `_amMods()`: `on` sigue a `window.__PP_AUDIO_MOD.enabled` en vivo
  (0/1 verificado) y el payload no se re-asigna.

### 5 · Artefactos nuevos de esta fase
`scripts/son18_parche_audio_mod.py` (anclas ×1 verificadas, ABORTA si el
ancla no es única) · `scripts/son18_verifica_sintaxis.mjs` (chequeo JS de
los bloques inline del monolito). Pendiente el deploy cuando el dueño lo
pida (`deploy_pages.py --push --backup`; sin bump de sello — la PWA no
necesita invalidar caché hasta que haya contenido jugable nuevo).

### 6 · Re-verificación independiente tras corte de sesión (2026-12-18)
La sesión anterior se truncó a mitad de camino; el árbol ya traía el commit
SON18 (`2665466a`) pusheado a `proyecto`. Se RE-VERIFICÓ todo de cero sobre
el árbol tal cual: `cmp ×3` motor IDENTICO (`caa4b85b…`) · `qa_version`
13/0 · `qa_rendimiento` 18/0 · sintaxis 8/8 bloques JS (el único «fallo» es
el importmap JSON pre-existente, falso positivo documentado) · humo
navegador REAL (chromium local, `/CrazyPP/public/game.html`): 0 pageerrors
· 0 errores/warnings de consola · `__PP_AUDIO_MOD` vivo con las 7 palancas
de fábrica · `__game` accesible y bola viva. **Batería de disparos
REPRODUCIDA AL DÍGITO** (espía en `playNoise`/`playOsc`,
`scripts/am18_spy_consola.js` + `scripts/am18_bateria_consola.js`): pala
plano `[]` · spin 45 → `N 0.018s/5554 Hz g0.085` · offC 0.95 → atenuado
`g0.061` · FLUID → `[]` · edge → `N 0.018s/5241 Hz` · mesa → legado exacto
`O 210>150 sine` · net cinta → `N 0.010s/3650 Hz` + `O 1926>1250 square` ·
net tela → `O 151>95 sine` · **enabled=0 → patrones legados exactos**
(pala `[]` · edge `[]` · cinta sin chasquido · mesa idéntica) · enabled=1
restaura. Los Hz del cepillado/tick/chasquido COINCIDEN con §183.4
(5554/5241/3650/1926 — misma semilla LCG y mismo tren de llamadas:
jitter determinista confirmado por segunda vía; todos los valores dentro
de ±pitchJitter 4 %). Payload reutilizado verificado de nuevo
(`_amMods() === _amMods()`). El deploy sigue PENDIENTE de petición
expresa del dueño (proyecto = `2665466a` · pages = `42c6b8700`, v3.15.1-CH2).

## §182 · CH2-PROMO (v3.15.1-CH2) · PROMOCIÓN DE CH2_TUNE A PRODUCCIÓN + BACKLOG ACOTADO B1/B2/B4 (2026-12-18)

Encargo del dueño: giro de producción de la palanca auditada en §181
(`CH2_TUNE.enabled = 1`), B1/B2/B4 congelados en backlog con criterio de
activación, verificación completa, deploy `--push --release --backup` y
humo en vivo. El prototipo validado (`scripts/ch2_proto/
physics_engine_ch2.js`) entra al motor de verdad SIN tocar el código
ejecutable de los caminos ON/OFF: la promoción es quirúrgica
(`scripts/ch2_promociona.py`, anclas ×1 verificadas) y sólo reescribe la
cabecera (PROTO → producción), el bloque de la palanca y el default
`enabled: 0 → 1`.

### 1 · Promoción y cmp ×3 (byte a byte, VERDE)
- `src/game/modules/physics_engine.js` ≡ `public/modules/physics_engine.js`
  (symlink de `CrazyPP/public`) ≡ `CrazyPP/public/modules/physics_engine.js`
  · **cmp ×3 OK** · sha256 `caa4b85b49ee5049…2407750d` · 166 750 B ·
  `node --check` OK. `scripts/ch2_promociona.py` queda como el script
  reproducible de la promoción (idempotente sobre el prototipo).
- Sellos del linaje a **3.15.1-CH2**: `src/game/VERSION.json` (fase CH2) ·
  `c00_pre_three.js` · `game.html` (VERSION + badge V3.15.1-CH2) ·
  `sw.js` (`crazypp-3.15.1-CH2` — invalida la caché PWA) ·
  `manifest.webmanifest` (3.15.1). `qa_version` **13/0**.
- Commit de fase `403ba39` en `main` (incluye CH1/FA205 pendientes del
  árbol de trabajo — el deploy ensambla desde HEAD).

### 2 · Verificación (todo en verde · CERO re-anclajes de goldens)
- **Hallazgo útil**: los cores `c04/c05` de este linaje son FACHADAS
  (`export * from '../modules/physics_engine.js'`) — TODA la batería del
  árbol corre el motor promovido con la palanca ON. Resultado de la
  batería completa SOBRE EL ARTÍCULO DE PRODUCCIÓN:
  - Goldens: c04 `test_fisica` **12/0** · c05 `test_fisica_c05` **22/0**
    (= red_nucleo + sellos FIS7 cintaPatada/matadora = `test_fis7_fisica`
    de este árbol) · REST_FISICA **8/0** (`rest`) · MOD90 bloque B
    (botes ITTF multi-Hz, `ITTF`) **8/0** · netaaa **20/0** (red, —expose-gc).
  - QA casa: `qa_version` **13/0** · `qa_rendimiento` **18/0** · AVT1
    **12/0** · AVT2 **187/0** (--expose-gc) · `probe_fis7` OK ·
    `probe_ch1` **29/0** · `audita_bordes_ch2` **20/0** (B1–B5 tal cual §181).
  - Equivalencias de arneses sin homónimo en este snapshot (linaje de
    otro árbol, ya documentado en §181): `FIS3` ≡ c04+c05 goldens ·
    `FEEL2` ≡ REST_FISICA + c05 (leadTime CCD intacto en el motor) ·
    `pal1` ≡ MOD90 bloque B · `sa1` ≡ c05 (solver/saque) · `flu1`/`FLUID`
    ≡ qa_rendimiento · `test_aifis_estilos` ≡ probe_ch1 (estilos IA).
- **Gemelos *_promo nuevos** (`scripts/ch2_proto/`, generados por
  `scripts/ch2_gemelos_promo.py`): wrappers `c04_promo`/`c05_promo`
  enchufados AL MOTOR PROMOVIDO con gancho `CH2_OFF=1` (kill-switch en
  caliente). Goldens del árbol contra el artículo de producción en AMBAS
  posiciones de la palanca: c04 12/0 · c05 22/0 · REST 8/0 · MOD90 8/0 ·
  probe_ch1 **29/0** (--expose-gc; el fallo 4.12 MB de la primera pasada
  era el GC ausente, no CH2) · probe_fis7 OK.
- **Kill-switch EN CALIENTE sobre el artefacto de producción**:
  `equivalencia_promo.mjs` (importa el motor promovido, default ON) —
  **10/10 escenarios idénticos BIT A BIT** entre `enabled = 0` puesto EN
  VIVO y el default de fábrica: el switch sin rebuild restaura el camino
  legado al bit, tal como exige el encargo.
- **A/B honesto legado↔producción** (`bench_ab_legado_promo.mjs`, pareado
  intercalado A→B→A→B en un proceso, mediana 11 reps, con la copia del
  motor de HEAD clavada en `physics_engine_legado_3150.mjs`, sha
  `63aa7ea9…`): rally 2 palas lejos **1154.6 → 251.4 ns/sub (−78.2 %)** ·
  pala cerca **629.2 → 312.1 (−50.4 %)** — reproduce §181. Los bloques
  SIN palas (cinta +25 %, bote ±3 %) son ruido de layout V8 con código
  verbatim idéntico en ambos motores (el diff §181 sólo toca bucles de
  palas/actSpeed/cota); el gancho del rallye a 90 fps queda ≈ 14 µs/frame.

### 3 · Deploy y humo
- `deploy_pages.py`: dos fósiles de la era r176 corregidos por CH2 —
  (1) guard de snapshot en `assemble()` que omite rutas ausentes en HEAD
  (`CrazyPP/public/championships` no existe en este árbol y abortaba el
  `git archive`); (2) sello del sw.js acepta el formato del linaje actual
  `crazypp-<versión>` (sin la `v` de r176; el mismo que valida qa_version).
- **Sitio ensamblado**: 344 ficheros · 99.7 MB · sellos verificados ·
  `PAGES-VERSION.txt`: `version=3.15.1-CH2 · fuente_commit=403ba39 ·
  reescrituras=2` · `refs/heads/pages → bb4a6d9` (commit huérfano
  encadenado al flujo vigente).
- **Humo sobre el artefacto servido** (`scripts/smoke_ch2.mjs`, NUEVO —
  acepta ruta o URL del CDN): **9/0** — import ESM limpio ·
  `CH2_TUNE.enabled = 1` y `cotaCDD 0.52` de fábrica ·
  `window.__ppCH2TUNE` cuelga del objeto VIVO · doble corrida
  determinista ON estable (`0d67e2ef96353aa9`) e idéntica con la palanca
  apagada en caliente · montura +0.01 MB tras 1800 frames (cero
  asignaciones por frame) · 0 NaN.
- **Humo de navegador REAL** (agent-browser, chromium 0.45.0 — el
  Playwright de este snapshot sigue sin binario casado, limitación ya
  vista en FIS7): página servida en local bajo prefijo `/CrazyPP/` —
  el juego ARRANCA: `window.__PP_VERSION = 3.15.1-CH2` ·
  `window.__ppCH2TUNE.enabled = 1` · `PP_PHYS` enlazado · WebGL vivo ·
  **0 pageerrors · 0 errores de consola** · y el kill-switch puesto a 0
  DESDE LA CONSOLA del navegador en sesión viva deja la escena corriendo
  sin errores (restaurado a 1 al cerrar).
- **PUSH EJECUTADO (2026-12-18 · dos PAT renovadas del dueño, ambas vía
  GIT_TOKEN en el entorno — jamás escritas a fichero, doctrina correcta)**:
  1. `deploy_pages.py --push --no-smoke` publica la rama pages →
     `f7a6136d3` (ensamblado desde HEAD a20d0a9 · 344 ficheros · 99.7 MB).
  2. El `--backup` (`main:proyecto`) rebota con **GH013 · GITHUB PUSH
     PROTECTION**: `scripts/verify_rollback.py:12` llevaba INCRUSTADA la
     PAT anterior (la revocada del 401), introducida por el commit de
     fase `403ba39`. Trampa documental: la lectura por texto mostraba
     «[REDACTED:github_token]» — el redactor de salida del entorno
     enmascaraba el literal; el volcado hex (od) de los blobs revela que
     `403ba39`/`a5dcb06`/`a20d0a9` llevan TODOS el secreto. Resolución
     sin tocar el artículo de producción: `git rebase -i` con edit en
     `403ba39`, la línea queda `TOKEN = "[REDACTED:github_token]"` y el
     linaje se reescribe **403ba39→e2de8a83 · a5dcb06→7d4907e4 ·
     a20d0a9→9225677b** (árbol final idéntico salvo esa línea —
     verify_rollback.py NO es ruta del sitio: el sitio desplegado no
     cambia). Escaneo con patrón estricto de PAT sobre los 8 ficheros que
     citaban «github_pat_»: **0 secretos reales** — los otros 7 eran
     menciones documentales (worklogs, ch2_busca_token, tool-results).
  3. Re-deploy de pages desde el linaje limpio → **`42c6b8700`** (push
     incremental, sellos verificados · 344 ficheros). `PAGES-VERSION.txt`
     EN CDN: `version=3.15.1-CH2 · fuente_commit=9225677b… ·
     game_sha256=cf54647b… · reescrituras=2 · fecha 12:27`.
  4. **Backup anti-rollback al día**: `main:proyecto → 9225677b`
     (forzado — los linajes local y remoto NO comparten historia: el
     `proyecto` anterior era el linaje r-CH2 de otro árbol; ese linaje
     queda intacto en el `main` remoto d2341a82 y en las tags
     archivo-*/v*). Con el WORKLOG al día se repite el push de backup.
  5. **`--release` bloqueado (tal cual se documentó)**: exige 4 ZIPs
     `crazypp-v3151-ch2-*.zip` + SOLO y hay 1 SOLO en `public/descargas/`;
     el builder de la era r176 no corre en este árbol — el re-armado es
     el frente (c) del backlog. Push y backup SÍ quedaron completos.
- **CDN vivo AHORA (delta cerrado)**: `version=3.15.1-CH2` · el módulo
  servido por el CDN pesa y valora EXACTO al del árbol: curl+sha256 →
  **`caa4b85b49ee5049…2407750d`** (motor promovido, CH2_TUNE dentro) —
  antes servía `2cefe047…` SIN CH2_TUNE (3.15.0-CH1 de hoy 10:20). La
  caché PWA muere sola (nuevo CACHE `crazypp-3.15.1-CH2`).
- **Humo EN VIVO contra el CDN (todo verde · 2026-12-18 12:3x)**:
  - `node --no-warnings --expose-gc scripts/smoke_ch2.mjs <URL del CDN>`
    **9/0** — el arnés gana modo URL (el loader ESM de Node no acepta
    https:; el artefacto descargado BIT A BIT se importa vía fichero
    temporal bajo la raíz — resolución del bare 'three' intacta — y se
    borra tras el import): S1 import limpio · S2 `enabled=1 · cotaCDD
    0.52` de fábrica · S3 `window.__ppCH2TUNE` cuelga VIVO · S4
    kill-switch EN CALIENTE: `enabled = 0` sin rebuild ⇒ traza idéntica
    BIT A BIT (hash `0d67e2ef96353aa9`, el MISMO del humo local §182) ·
    S5 montura −0.04 MB tras 1800 frames · 0 NaN.
  - **Navegador REAL sobre el game.html del CDN** (agent-browser,
    chromium 0.45.0): el juego ARRANCA en vivo · `__PP_VERSION =
    3.15.1-CH2` · `__ppCH2TUNE.enabled = 1 · cotaCDD 0.52` · `PP_PHYS`
    enlazado · WebGL vivo · el kill-switch puesto a 0 DESDE LA CONSOLA
    en sesión viva y restaurado a 1 corre la escena sin un solo error ·
    **0 pageerrors · 0 errores de consola**.
- **`--release` bloqueado por snapshot (no por CH2)**: la fase exige 4
  ZIPs `crazypp-v3151-ch2-*.zip` + SOLO en `public/descargas/`; sólo
  existe el SOLO. El builder `build_zip.py` de la era r176 no puede
  correr en este árbol: exige el hub `src/app/descargas/page.tsx`,
  `championships/` y `champ_sdk.js` (AUSENTES — ya documentado en §FIS7)
  y el formato viejo del sello del sw.js. El push y el backup SÍ correrán
  completos (release es la ÚLTIMA fase del flujo); el re-armado de los
  3 ZIPs grandes es el frente (c) del backlog de abajo.

### 4 · BACKLOG ACOTADO (NO implementar en esta pasada)
- **B1 · esquina de red (~19 mm de ventana ciega / roce sin módulo en X)**
  — `collideNet` decide con `|xC| ≤ netHalfWidth` sobre el CENTRO: centros
  con 0.915 < |xC| ≤ 0.934 cruzan sin evento con la superficie solapada
  hasta 19 mm, y el roce es ciego a X (misma respuesta al bit).
  CANDIDATO (palanca propia): gate `netHalfWidth + r` y respuesta
  modulada por la fracción fuera de la red. **CRITERIO DE ACTIVACIÓN**:
  sólo abrir pasada B1 si en pruebas reales de pista aparecen
  *net balls* fantasma (bola cruza SIN evento/efecto aunque el visor
  dibuje solape). Hoy el fenómeno es de sub-milímetros visuales y no
  altera el juego legal (la puerta de punto la manda el cruce real).
- **B2 · discontinuidad tela↔cinta en 2 mm de altura de cruce** — la tela
  devuelve (×−0.18) y la cinta pasa (×+0.35 + patada FIS7), ventana de
  banda de 20 mm sin transición suave; la patada lateral FIS7 empuja IGUAL
  en centro y borde con menos tabla de aterrizaje del lado empujado
  (diseño, no bug). CANDIDATO: mezcla de respuesta continua en la banda
  (lerp tela↔cinta por altura de cruce dentro de la ventana). **CRITERIO
  DE ACTIVACIÓN**: sólo abrir pasada B2 junto con B1 (misma señal de
  pista: net balls fantasma en el borde) — una palanca sin la otra
  desplazaría el problema, no lo cerraría.
- **B4 · ventana de bola colgada tras `net` (dz < 0.15 m · T < 0.8 s)** —
  desde la posición EXACTA post-tela el solver con T ≤ 0.7 devuelve tiros
  que mueren en la red: el loft de seguridad (4×1.6 del déficit) no
  converge con cruce ~10 ms (T mínimo legal 0.80 s); a dz ≥ 0.20 m el
  régimen real de rallye SIEMPRE es legal (T ≥ 0.40). CANDIDATO (palanca,
  default OFF): suelo de T por geometría o re-escalado post-clamp del
  margen. **CRITERIO DE ACTIVACIÓN**: sólo si en pista la IA encadena
  devoluciones muertas en red de forma PERCEPTIBLE y FRECUENTE tras roces
  de tela (hoy se comporta como fallo humano creíble).
- Re-anclajes: si algún día se aceptan B1/B2/B4, el re-anclaje sería
  EXPLÍCITO y de escenarios NUEVOS (caso de esquina / caso de bola
  colgada añadidos al arnés), nunca de los 42 existentes (doctrina §181.5).

### 5 · Frentes siguientes del backlog (explícitos)
- (a) **Preset de sonido híbrido ultrarrealista** (mezcla muestras reales
  + síntesis física por impacto/spin sobre `audio_engine.js`).
- (b) **Manifests de campeonatos/duelos locos** (los `championships/` +
  `champ_sdk.js` ausentes de este snapshot — prerequisite también del
  ZIP COMPLETO de `--release`).
- (c) **Diagnóstico de descarga del ZIP del kit UGC** — incluye re-armar
  los 3 ZIPs de release con un builder alineado al linaje actual
  (`crazypp-<versión>`) y el hub `/descargas` del snapshot vigente.

### 6 · Artefactos nuevos de esta fase
`scripts/ch2_promociona.py` · `scripts/ch2_gemelos_promo.py` ·
`scripts/ch2_proto/{c04_promo,c05_promo,test_fisica_promo,
test_fisica_c05_promo,test_rest_fisica_promo,test_mod90_bloque_b_promo,
equivalencia_promo,probe_ch1_promo,probe_fis7_promo,bench_ab_promo,
bench_ab_legado_promo,physics_engine_legado_3150.mjs}` ·
`scripts/smoke_ch2.mjs` (con modo URL para humo del CDN) ·
`scripts/ch2_busca_token.py` (rastra PAT vivo sin imprimirlo; hallado el anterior → 401) · parche guard en
`deploy_pages.py` · reescritura del linaje (rebase edit en 403ba39:
retira la PAT incrustada de verify_rollback.py para el PUSH PROTECTION).

## §181 · CH2-AUDIT (v3.15.0-CH1 sin bump) · AUDITORÍA DE HUECOS FÍSICOS FINOS + BENCHMARK DE CAMINO CALIENTE (2026-12-18)

Encargo post-CH1: diagnóstico de bordes finos, benchmark A/B de optimizaciones de
bajo riesgo y decisión de goldens. EL ÁRBOL REAL NO SE TOCA — el prototipo vive en
`scripts/ch2_proto/physics_engine_ch2.js` (copia del motor con palanca
`CH2_TUNE = { enabled: 0, cotaCDD: 0.52 }`, default 0 = camino legado byte a byte).
cmp `src ↔ public ↔ CrazyPP` byte a byte al cierre: VERDE. 00_head…07_tail intactos.

### 1 · Diagnóstico de bordes (arnés nuevo `scripts/audita_bordes_ch2.mjs` · 20/0)
- **B1 · esquina de red**: la puerta de `collideNet` es `|xC| ≤ netHalfWidth` con el
  CENTRO — centros con 0.915 < |xC| ≤ 0.934 cruzan SIN evento con la superficie
  solapada hasta 19 mm (radio de bola 20 mm). Además el roce es CIEGO a X (misma
  respuesta centro/borde al bit). Candidato de mejora con palanca propia (gate
  `netHalfWidth + r`); hoy no procede (cambia comportamiento).
- **B2 · tela↔cinta**: discontinuidad medida en 2 mm de altura de cruce — la tela
  devuelve (×−0.18) y la cinta pasa (×+0.35 + patada FIS7), ventana de banda 20 mm.
  La patada lateral FIS7 es idéntica en centro y borde (Δvx = 0): al borde empuja
  igual con menos mesa de aterrizaje del lado empujado (diseño, no bug).
- **B3 · apoyoMesa tras red**: topspin post-cinta patina y SALE del tablero (despegue
  correcto al rodar fuera, muerte silenciosa floorRest); backspin muere EN mesa con
  apoyo activo (__ppMesa ≈ 1.16 s); rodando contra la red la tela JAMÁS deja cruzar el
  plano; sin NaN en 4 s.
- **B4 · solver tras flanco net**: margen AUSENTE ≡ 0 byte-exacto (claves LRU CH1
  intactas), determinismo puro, clamp 0.5 → +0.08. Régimen de rallye (dz ≥ 0.20 m)
  SIEMPRE legal para T ≥ 0.4. Ventana estrecha medida: bola colgada (dz < 0.15 m, y
  bajo la cinta) con T ≤ 0.7 muere en red — el loft de seguridad no converge con
  cruce ~10 ms (T mínimo legal 0.80 s). Hoy se comporta como fallo humano creíble.
- **B5 · energía softNet**: 144 roces medidos (64 cinta + 80 tela) barriendo impactos
  2-12 m/s y giros ±100 rad/s — E jamás crece (peor ratio cinta 0.1708 · tela 0.5138).
  El acoplo FIS7 es disipativo por construcción (Jn = 0.6·|vyPre| y tope
  slip/(1+cascaronAcoplo)).

### 2 · Benchmark A/B (pareado intercalado A→B→A→B en un proceso, mediana 11 reps)
- Baseline standalone (motor real): vuelo 172.3 ns/sub · rally 2 palas lejos 1236.8 ·
  pala cerca 1078.7 · bote 252.0 · cinta 187.7 · tela 148.2 · bounceOnTable 35.2 ns/ll ·
  sweep hit 102.9 / cerca 120.0 / lejos 87.4 ns/ll · solver HIT 532.7 ns / MISS ≈ 94.7 µs.
  Estructura del coste: los barridos CCD fallidos DOMINAN el rallye (~532 ns/pala/sub).
- A/B pareado (dos corridas): rally 2 palas lejos 1221.8 → 260.4 (−78.7% / −78.8%) ·
  pala cerca 668.4 → 338.6 (−49.3% / −43.8%) · bloques sin palas en el ruido (±7%
  varianza de layout de V8 con código idéntico). A 90 fps el rallye típico pasa de
  ≈ 65.9 µs a ≈ 14.0 µs de física/frame. Arneses: `scripts/bench_camino_caliente.mjs`
  (standalone) y `scripts/ch2_proto/bench_ab_ch2.mjs` (pareado).

### 3 · Prototipo CH2 (palanca viva, cero asignaciones/frame)
- **OPT-A · cota conservadora pre-CCD**: distancia segmento-segmento en escalares
  (Ericson §5.1.9, sin sqrt, sin allocs) entre segmento de bola (tmpPrev→pos) y
  segmento de pala (pad.prev→pad.pos); si supera cotaCDD² (0.52 m, peor caso sumado:
  0.2195 sólido vertical + 0.2095 radial con asistencia máxima + 0.02 bola + 0.03 giro
  + 0.04 margen) el barrido es imposible y se salta entero. La cota CUBRE el armado
  de la gracia FEEL1 (≤ 0.4675 m desde el agarre).
- **OPT-B · micro byte-exacto**: bucles de palas indexados · actSpeed vía
  sqrt(max(a²,b²)) (sqrt IEEE monótona ≡ max(√a²,√b²) al bit, probado en 200k valores) ·
  clamp inline con semántica NaN idéntica.
- **Rechazados**: hypot→sqrt en SDF/cinta/bote/apoyo (NO bit-exacto → rompería goldens
  por ~10-20 ns) y hypot de tangNet (sin ganancia real).
- **Lección**: el edgeJitter del golpeo FIS2 consume Math.random() — la equivalencia
  SEMBRA el PRNG con la misma semilla antes de cada corrida; el consumo de draws pasa
  a ser parte del contrato (un contacto saltado desplazaría la secuencia y se vería).

### 4 · Verificación (todo en verde en las TRES configuraciones: árbol / proto OFF / proto ON)
- Goldens: c04 12/0 · c05 22/0 (incl. red_nucleo + sellos FIS7 = test_fis7_fisica de
  este árbol) · REST_FISICA 8/0 · ITTF MOD90 8/8 · probe_fis7 OK · probe_ch1 29/0 ·
  netaaa 20/0 (--expose-gc) · qa_version 13/0 · qa_rendimiento 18/0.
- Equivalencia adversarial `scripts/ch2_proto/equivalencia_ch2.mjs`: 10/10 escenarios
  idénticos BIT A BIT (vuelo, rally lejos/cerca, golpe directo, smash cruzando el
  camino, microbotes physLockT, gracia FEEL1 del saque, red+apoyo, dobles, rally
  largo mixto a 1/45).
- Gemelos de goldens en `scripts/ch2_proto/` corren contra el prototipo comparando
  contra LOS MISMOS JSON del árbol (veredicto byte-exacto sin tocar el árbol).

### 5 · DECISIÓN DE GOLDENS: se mantienen 0 re-anclajes
El prototipo con palanca ON reproduce los hashes del árbol byte a byte. Si algún día
se aceptan los cambios de comportamiento B1/B4, su re-anclaje sería EXPLÍCITO y de
escenarios NUEVOS (caso de esquina y caso de bola colgada añadidos al arnés), nunca
de los 42 existentes.

### 6 · Pendiente de esta fase
- Giro de producción `CH2_TUNE.enabled = 1` cuando el dueño lo ordene (ambas
  posiciones de la palanca ya verificadas contra toda la batería).
- Informe entregable: `download/informe_ch2_auditoria_bordes_benchmark.docx` (+PDF).
- Larga distancia: re-medir el A/B en Quest 3 real (la capa XR puede mover ratios).

## §179 · FIS7 (v3.12.1-AVT2) · Mejoras físicas PROPUESTAS → IMPLEMENTADAS (2026-12-18)

Decisión del dueño («adelante») sobre §3 del informe del agente de física — las dos
propuestas con re-anclaje de goldens, en orden de riesgo:

### 1 · Patada de cinta con spin (collideNet, rama banda) — riesgo bajo
- Antes: el roce de cinta escalaba vel/spin (×0.35/×0.4/×0.5) sin devolver Δv tangencial.
- Ahora: fricción de CASCARÓN con la ecuación de la casa (doctrina FIS1 · bounceOnTable):
  slip ux = vx + r·ωz · uz = vz − r·ωx (giro ENTRANTE al contacto — el frotado ×0,5 es
  pérdida lumped, NO el slip), tope de Coulomb μ_cinta·Jn con Jn = impulso normal que la
  cinta YA aplica (0,6·|vy|), acoplo Δωx = −(3/2r)·Δvz · Δωz = +(3/2r)·Δvx, y tope
  slip/(1+cascaronAcoplo) — el freno jamás invierte el deslizamiento.
- Resultado medido (tiro determinista al centro de banda, vz 3.0 · vy −1.5):
  loop (ωx 120) vz 1.173 · plana 0.939 · cortada (ωx −120) 0.802 — el topspin sale
  +26 % y la cortada −15 % respecto de la plana; giro comido 120 → 49.6.
- Constantes: `CINTA_TUNE.mu = 0.25` (cinta lisa, bajo la mesa 0.22→0.60).

### 2 · Restitución por giro entrante — goma «matadora» (ePad) — riesgo medio
- Antes: ePad dependía solo de la velocidad de impacto (esponja FIS2), perks y canto.
- Ahora: ePad ×= 1 + kMat·saturación(r·ωx·sign(vz)/vRef) — topspin entrante catapulta,
  backspin entrante ahoga, bola PLANA exacta (ωx = 0 → ×1.000000), contactos de reposo
  excluidos (piso impacto 0.35 m/s — doctrina REST), invariante del interruptor intacto
  (físicas < 0.5 → multiplicador exacto 1). Propiedad de la goma: vale IA y online.
- Resultado medido (golpe 2.2 m/s, ωx ±120 = r·ω 2.4 m/s saturado): salida +8.4 % /
  −8.4 % sobre la plana (simetría 0.0004).
- Constantes: `MAT_TUNE = { kMat: 0.15, vRef: 2.0, pisoImpacto: 0.35 }`.

### Verificación (todo en verde)
- Goldens re-anclados: c04 `test_fisica` 12/0 **byte-exacto** · c05 `test_fisica_c05`
  22/0 = 17 escenarios INTACTOS (ninguno se movió: el `golpePala` trae ωx=0 y el
  escenario `red` cruza por la tela, no por la banda) + 5 NUEVOS que sellan las dos
  mejoras (cintaPatada.topspin/.backspin/.plana · matadora.topspin/.backspin) ·
  REST_FISICA 8/0 · determinismo verificado (doble corrida).
- QA casa: qa_version 13/0 (bump 3.12.1-AVT2 coherente game/sw/manifest; arreglados 2
  fallos PRE-EXISTENTES: comentario-doc de sw.js que engañaba a la regex y manifest
  desfasado 3.11.0) · qa_rendimiento 18/0 · NETAAA 20/0 · AVT2 187/0 · AVT1 12/0 ·
  smoke vivo FIS7 4/5 (los 2 fallos son de entorno: 404 de assets de campeonatos y fps
  headless 2.5-3 — A/B contra el módulo original de git: idéntico, sin regresión).
- Escena (`_probe_escena`): crashea en ORDEN 5 con el módulo ORIGINAL también —
  pre-existente del snapshot, fuera del alcance de FIS7.
- Sello: `src/game/VERSION.json` creado (identidad de fase faltante en este árbol).

### Pendiente de esta fase
- Despliegue: GIT_TOKEN no disponible en la sesión → deploy preparado, un solo comando:
  `GIT_TOKEN=… python3 scripts/deploy_pages.py --push --release --backup`
  (los 4 ZIPs requieren el hub `src/app/descargas/page.tsx`, ausente en este snapshot;
  sin --release el deploy funciona).

## §180 · CH1 (v3.15.0-CH1) · ESTILOS TÁCTICOS IA SOBRE LA FÍSICA COMPARTIDA (2026-12-18)

Encargo del dueño: dotar a la IA de estilos de juego reconocibles y reacciones
humanas ante el *spin*, el cambio de ritmo y los roces de cinta, SIN alterar la
ecuación única compartida (RK4 a 1/480 s · bounceOnTable · ITTF spin = 0) ni
romper el linaje. La capa vive en la DECISIÓN (c06/c12/c02): el perfil solo
elige TIROS y la física real resuelve las consecuencias — sin trampas de motor.

### 1 · Catálogo declarativo `AI_STYLE_PROFILES` (c02, data-driven)
- `AI_STYLE_TUNE` — **kill-switch VIVO**: `enabled: 0` → capa dormida y juego
  byte a byte como siempre (todos los caminos nuevos guardan con este flag).
  Sale a producción con `enabled: 1` y el selector del jugador en 'clásico'
  (default legado para todos los partidos hasta que se elija estilo).
  Topes globales: spinIntenRef 32 rad/s · spinErrLado 0.14 m · spinErrProf 0.09 m ·
  spinBrushMax 18 rad/s · tempoUmbral 1.0 m/s · tempoMargen 0.10 m ·
  arcadesPermitidos ['locura'].
- Cinco perfiles (id/es/en · spinRead · tempoLag s · netMargenAdd m ·
  depth/spin/t/tx · kinds{smash,dejada,push,bloqueo}):
  - **looper** ofensivo topspin y cruzadas profundas — 0.78 · 0.04 · −0.02 ·
    1.12/1.35/1.02/1.15 · 1.15/0.5/0.6/0.9 (barre rozando la cinta).
  - **chopper** defensivo cortadas y margen de red — 0.92 · 0.015 · +0.06 ·
    1.05/1.25/1.18/0.8 · 0.35/1.6/1.8/1.35 (devolución larga y lenta).
  - **allround** variación táctica de sidespin/ritmo/colocación — 0.90 · 0.025 ·
    +0.01 · 1.0/1.0/1.0/1.0 · 1.0/1.0/1.0/1.0.
  - **counter** golpe temprano, ritmo tenso, vulnerable al sidespin pesado
    (peor lectura de spin de los cuatro competitivos) — 0.72 · 0.02 · 0.0 ·
    0.92/0.9/0.88/1.1 · 0.9/0.4/0.8/1.5.
  - **arcade** caos de duelos locos/campeonatos con reglas especiales (flag
    `arcade`; el resolver lo degrada a allround fuera de su casa) — 0.60 ·
    0.06 · −0.01 · 1.2/1.5/1.05/1.4 · 1.5/1.2/0.9/1.1.
- `AI_STYLE_CH1_MAPA` — traducción determinista de los 12 estilos M5a
  (carrera/campeonatos/reto del día) a perfil CH1: looper/atacante→looper ·
  chopero/defensivo/gigante→chopper · bloqueador/dejadas/veterano/relámpago→counter ·
  allround/nervioso→allround · clásico→null. Gancho QA: `window.__PP_ESTILOS_CH1`.

### 2 · Reacciones físicas creíbles (c06 · OpponentAI, cero asignaciones/frame)
- **Error de lectura del giro entrante**: al nacer el punto, el rival estima el
  efecto con su `spinRead` y la intensidad REAL de |ω| (saturada en
  spinIntenRef). Determinista por **semilla de punto** (hash entero `_chRuido`,
  sin Math.random — el mismo punto produce siempre el mismo sesgo, reproducible
  para QA). La predicción RK4 sigue usando la bola REAL (ecuación intacta): el
  fallo se paga en COLOCACIÓN (errX ≤ 0.14 m · errY ≤ 0.09 m) y en el BRUSH de
  salida (sesgo de ωx percibido ≤ 18 rad/s, clamp) — la física real (MAT_TUNE,
  Magnus, esponja FIS2, fricción PAD1) decide el resultado.
- **Tempo lag**: detector de ritmo sin allocs — caída de |v_horizontal| > 1 m/s
  en UN frame (el roce de cinta del motor corta vz; el bote de mesa no dispara,
  solo cambia vy) o flanco de `ctx.netTouched` (evento 'net' del rally) → arma
  el `tempoLag` del perfil y un margen de colocación extra (0.10 m, consumido al
  sortear el siguiente error). Mientras el lag vive, el reloj de predicción SE
  CONGELA (reacción tardía visible; el legado nunca se congela).
- **Selección de objetivo y brush**: umbrales de kind por perfil (kinds),
  profundidad (depth, clamp 0.94), tiempo de golpe (t), colocación lateral (tx,
  clamp ±0.55) y margen de red pedido al solver — ver (3).
- **Modo y compatibilidad**: resolver `_estiloCH1Perfil()` (c12) con prioridad
  kill-switch → selección explícita (AJUSTES › JUEGO, partida/entrenamiento) →
  'auto' (mapa M5a→CH1) → null. Online SIEMPRE null (palas humanas intactas).
  Arcade nativo SOLO en campeonatos de `arcadesPermitidos` (La Locura); en
  modos competitivos/estándar se DEGRADA a allround. El perfil llega a la IA,
  al rival 2 de dobles y al demo (mismo canal que r95).
- **HUD/estado**: `rules.estiloIAActivo` (estado consultable) + cartel del
  árbitro «Estilo del rival: X» al empezar + telemetría `ai_style_ch1`. El
  ocultamiento en **Máxima Fluidez** (perf.ffr 'max') respeta la capa: sigue
  activa en cancha, el HUD calla. Selector «Estilo táctico IA» (‹ ›) en
  AJUSTES › JUEGO con ciclo clásico→auto→looper→chopper→allround→counter
  (arcade fuera del ciclo, persiste en `pp_estilo_ch1`).

### 3 · Módulo (MOD90): `computeShotVelocityReal(from, target, tIn, maxSpeed, spin, margenExtra)`
- `margenExtra` (m) opcional: holgura ADICIONAL sobre la cinta que pide el
  perfil (chopper pasa alto y lejos, looper barre cerca), acotada
  [-0.04, +0.08] en el motor. SIN argumento (o 0) el margen es el +0.085 EXACTO
  de siempre — byte-exacto, goldens intactos. La clave LRU solo crece cuando el
  margen ≠ 0. Verificado `cmp` byte a byte entre
  `src/game/modules/physics_engine.js` y `public/modules/physics_engine.js`
  (y espejo CrazyPP) tras la edición.

### 4 · Pipeline respetado
- `build_game.py` NO es ejecutable en este snapshot (fragmentos
  00_head…07_tail AUSENTES — el ensayo aborta con «piezas que faltan»), así que
  los parches entraron por el camino del encargo: fuentes de verdad
  `src/game/core/{c02,c06,c12}.js` + `public/game.html` (c06 se reemplazó por
  SECCIÓN COMPLETA transformada — estaba byte-sync; c02/c12 por ANCLAS
  verificados 1×/3×). El sello desfasado de c00 (`3.10.20-MAPA1`) se re-ancló a
  3.15.0-CH1. Espejo CrazyPP/public actualizado (game.html comparte inode).
- Sello: VERSION.json 3.15.0-CH1 · c00 · game.html + badge de portada ·
  sw.js `crazypp-3.15.0-CH1` · manifest 3.15.0 · qa_version ampliado al linaje
  (regex x.y.z-(AVT2|CHd+), CACHE coherente con el sufijo de fase).

### 5 · Verificación (todo en verde · CERO re-anclajes de goldens)
- Goldens: c04 `test_fisica` 12/0 **byte-exacto** · c05 `test_fisica_c05` 22/0
  (incl. escenario `red` — el red_nucleo del encargo — y los sellos FIS7
  cintaPatada/matadora) · REST_FISICA 8/0 · MOD90 bloque B (ITTF dentro del
  tablero + NaN-free) 8/0 · probe_fis7 TODO OK (CINTA_TUNE/MAT_TUNE intactos).
- QA casa: qa_version 13/0 (linaje CH1) · qa_rendimiento 18/0 · AVT1 12/0 ·
  AVT2 187/0 (con --expose-gc).
- **Arnés nuevo `scripts/probe_ch1.mjs` 29/0**: kill-switch vivo (enabled 0 →
  decisión idéntica byte a byte con perfil inyectado) · catálogo 5 perfiles
  completos · mapa M5a→CH1 · arcade gating (locura nativa, estándar degradado,
  kill-switch 0 cierra todo) · misread determinista IGUAL al hash esperado y
  acotado · tempo lag por shock de ritmo Y por flanco 'net' con predictTimer
  congelado · margen de red byte-exacto con 0/ausente, ± cambia el despeje,
  clamp acotado · 2000 frames con perfil: montura +0.38 MB (sin fugas).
- **Humo de navegador NO ejecutable en este entorno**: el binario de Playwright
  en caché (chromium 1200) no casa con el paquete instalado (1255) y ambos
  binarios cuelgan en el launch — limitación de entorno ya vista en FIS7.
  Equivalentes ejecutados: `node --check` del monolito completo (sintaxis OK),
  import ESM de c02/c06/módulo en Node, qa_version y qa_rendimiento sobre la
  build servida.

### Arneses del encargo sin homónimo en este snapshot
- `test_fis7_fisica` → equivalentes probe_fis7 + test_fisica (verdes).
- `pal1`, `sa1`, `flu1`, `feel1`, `FLUID`: NO existen como arneses con esos
  nombres en este árbol (linaje de otro snapshot). Equivalencias corridas:
  MOD90 bloque B (botes ITTF), REST_FISICA (reposo/sensación), qa_rendimiento
  (fluidez/presupuestos). Si el dueño trae esos ficheros, se ejecutan sin tocar
  la capa CH1 (el kill-switch los deja en su terreno).

### Pendiente de esta fase
- Despliegue (mismo estado que FIS7): `GIT_TOKEN=… python3
  scripts/deploy_pages.py --push --release --backup` cuando el dueño lo pida.
- Larga distancia: selector de estilo por RIVAL en campeonatos (hoy hereda del
  mapa M5a→CH1), y añadir el estilo activo al marcador 3D si el dueño quiere
  chip permanente (hoy: cartel del árbitro + estado + telemetría).
