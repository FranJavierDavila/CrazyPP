# WORKLOG · CrazyPP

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
