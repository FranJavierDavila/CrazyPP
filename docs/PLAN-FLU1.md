# PLAN-FLU1 · Fluidez ≥72 FPS en las pruebas de campeonato

Agente: zcode-flu · rama `w/fluidez-plan` · base `main` da75e0d (fase 325, sello 3.18.3-AVT5)
Estado: **fase 1 merged** (PR #5, dff5d06d) · **fase 2**: P1 implementado
(sello 3.19.0-FLU1 · qa_flu1_p1 TODO OK) y §3.3 completado (2026-12-21);
siguiente: sesión P1 del dueño en el casco + arnés headless.
Retoma el trabajo perdido de `w/fluidez-pruebas` (sandbox reciclado sin push; el
tag `v3.14.1-FLU1` es un snapshot de la fase 311, no contiene trabajo FLU1).

---

## 1. Misión

El dueño reportó caídas de FPS en las **pruebas de habilidad** de los
campeonatos (etapas 2/4: asedio, arkanoid, orbes, dianas, tren, reactor,
escudo — nombradas así en `c12_pingponggame.js` r25). Los duelos ya miden 78
fps de media en el casco (telemetría r13). El objetivo del proyecto ya está
fijado en el código: `PERF_PISO = 72` (r76, «CADENCIA ASEGURADA»).

Este plan entrega: (a) inventario de lo YA implementado (no reduplicar),
(b) diagnóstico por prueba con evidencia de código, (c) palancas propuestas
con kill-switch, (d) protocolo de medición en dos niveles.

## 2. Lo que YA existe (verificado en el fuente — no reduplicar)

| Sistema | Dónde | Nota |
|---|---|---|
| `PerfManager` con sonda + gobernador (degrada IMAGEN antes que TASA) | `c12` ~33569 | `PERF_TIERS`: Quest 3 scale 1.25 / rate 90 |
| Piso 72 Hz + escala mínima 0.80 (FLUID1: fuera la «cámara lenta» 60 Hz) | `c12` 33555-33561 | `PERF_PISO = 72`, `PERF_ESCALA_MIN = 0.80` |
| Modo MÁXIMA FLUIDEZ del dueño (72 Hz + escala 1.00 + fovea 0.30 + sombras FUERA + gobernador congelado) | `c12` r256 FLUID3 | evidencia térmica si aún cae |
| Palanca 512² de sombras del gobernador (FLUID4) + sombra-bola en máxima fluidez (AUDIT5) | `c12` r257 | |
| Kill-switch XR1 `window.__PP_XR_TUNE.ffrMode` (tope de fóvea del dueño) | `c12` 927-943, 33562-33568 | |
| Exclusión de superpoderes de pala en pruebas (r25: `testActive()`) | `c12` 18991-19007 | |
| Recortes parciales durante pruebas: rival AI oculto (`c12` 16847), chispas de skin pausadas (`c12` 28738, 28835) | | parte del coste ya recortado |
| Renderer global aligerado (r10): framebuffer 1.7→1.4→1.5 (r13), fovea 0.5, sombras PCF 1024² | `c12` (PerfManager) | medido 38→55→78 fps en casco |

## 3. Diagnóstico por prueba (evidencia de código)

### 3.1 magia · orbe (etapas 2 y 4)

- **Ladrillos**: `InstancedMesh` DOBLE (ladrillos + glow del núcleo),
  `magia/index.js` 1722-1776 → **2 draw calls** para 437 (normal) y ~1419
  (complejo) ladrillos. La actualización es PUNTUAL al romper (1791:
  `setMatrixAt(inst,…)` solo de la celda + `needsUpdate`) — NO por frame.
  → **H2 (draw calls masivos de ladrillos) REFUTADA para magia.**
- **Luces**: 3× `PointLight` — `coreLight` (1465) con **intensidad animada por
  frame** (3076: seno a 400 ms), `portalLight` (1444, se enciende con los
  portales), `trophyHalo` (3913). En el forward renderer cada luz encarece
  TODOS los materiales de la escena; la animación por frame impide cualquier
  optimización estática del driver.
- **Glow instanced adicional** (núcleo del orbe) — segunda pasada de la
  misma geometría.
- Pendiente de medir: coste real de `coreLight` animada + glow (fase 2).

### 3.2 locura · arkanoid (etapas 2 y 4)

- **Ladrillos**: mallas INDIVIDUALES (`new THREE.Mesh` ×79 en el módulo),
  pero el muro es PEQUEÑO: **30 ladrillos** (6×5, `ARK_CFG` 1091-1112) y
  **54** (9×6, `ARK2_CFG` 1125-1139). → **H2 REFUTADA también aquí**: 54
  draw calls extra no explican una caída a <72.
- **Candidatos reales del coste** (fase 2 de medición): escombros/flash al
  romper cada ladrillo (¿pool o asignación?), partículas del viento del
  abanico (`arkWindTexture`, pool por verificar), `cloneMesh.castShadow`
  (bola doble, 1305/1320) y `timeMesh.castShadow` (1487) — objetos móviles
  que **regeneran el shadow map cada frame** de la prueba.

### 3.3 oeste (asedio/tren), halloween (dianas), orbital (reactor/escudo)

- **oeste**: CERO `PointLight` y CERO `castShadow` en todo el módulo — la
  lección histórica (el asedio v2.92 retiró el `PointLight` por cartucho:
  recompilación de shaders) está RESPECTADA. `testStep` (14072) delega en
  `_asedio.step(dt)`/`_tren.step(dt)` sin asignaciones en la delegación;
  el coste interno de los motores (escombros del asedio, estampida del
  tren) queda para el arnés (H5).
- **halloween**: CERO `PointLight`; UNA sola mención de `castShadow`
  (162: `castShadow: this.rv.material === 'standard'` — standee del
  rival, condicional por material). Sin candidatos de luz/sombra por
  grep: si el dueño reporta caída en dianas, el sospechoso pasa a H5/H6
  (asignaciones o HUD), a confirmar con arnés.
- **estacion_orbital**: 4× `PointLight` — DOS `coreLight` de reactor
  (2595 · 3555) con intensidad CAMBIADA EN VIVO durante la prueba
  (2909/3091/3125: 0.9→2.0/2.4/2.6 · 3168-3169: pulso
  1.6 + haloPulse×1.6 · 3175: color de alarma · 4040: `pulso`),
  `plataforma` (5092) y `luzAlarma` (5297). Además 4× `castShadow` sobre
  móviles: `cloneMesh` (1133/1148), `timeMesh` (1315 — el reloj de la
  prueba) y un grupo (1427) → H3 y H4 CONFIRMADAS aquí como candidatas
  (mismo patrón que magia: luz animada por frame + shadow map de
  móviles regenerado). Magnitud a medir (arnés, fase 2).

## 4. Hipótesis reconstruidas (estado)

| # | Hipótesis | Estado |
|---|---|---|
| H1 | Renderer base saturado | **Descartada**: optimizado y medido (r10-r13) |
| H2 | Draw calls masivos por ladrillos | **Refutada** en magia (instanced) y locura (30/54) |
| H3 | Luces dinámicas por frame | **Candidata principal CONFIRMADA en 2 champs**: magia (coreLight seno 400 ms) y orbital (coreLight pulso/alarma, §3.3) — magnitud a medir |
| H4 | Shadow map regenerado por frame por móviles con `castShadow` | **Candidata principal**: orbital (timeMesh 1315 + cloneMesh 1133/1315 + grupo 1427), locura (1305/1320/1487, §3.2) — sinergia con FLUID4; magnitud a medir |
| H5 | Asignaciones por frame (GC hitches) | **Pendiente** de arnés (fase 2); oeste sin luz/sombra → si cae, sospechoso aquí |
| H6 | HUD canvas re-render por frame en pruebas | **Pendiente** — los `needsUpdate` vistos son por cambio de estado, no por frame (a confirmar con arnés) |

## 5. Palancas propuestas (SOLO presentación — física y ecuación compartida intactas)

Kill-switch único del dueño: `window.__PP_FLU1_TUNE = { enabled: 1|0 }`
(enabled=0 → conducta byte a byte actual, patrón SON18/XR1).

- **P1 · Telemetría por prueba** (prioridad máxima, coste mínimo): el evento
  `stage` ya lleva `{n, id}` (r11) — añadir `fpsAvg/fpsMin` medidos durante
  la etapa. Sin esta medición en el casco REAL, todo lo demás son
  conjeturas: primero medir, después optimizar (doctrina r10-r13).
  **IMPLEMENTADA (fase 327, re-anclada tras la colisión con la fase 326 de
  AVT5 — ver §7)**: evento NUEVO `stage_fps` desde el NÚCLEO
  (c12 `_flu1Sonda`, gancho único en animate tras `_xr1FiltroPala`):
  ventana `this.champs.testActive` (las pruebas de los 6 champs — todos
  exponen el gancho) con frames + gap máximo; AL CERRARSE emite UN
  `{id, n, fpsAvg, fpsMin, ms, frames}` por `__PP_TELE` (D1 eventos.json
  + GA `gaValor`). `n` = stage del módulo activo (semántica del propio
  módulo); captura TAMBIÉN los intentos fallidos que `stage` jamás ve.
  Evento propio en vez de extender `stage`: los módulos emiten `stage`
  al GANAR (orbital 7405, stage ya incrementado) o al `_setStage`
  (locura 4480) — nunca en el instante del cierre real de la prueba.
  qa_flu1_p1.py TODO OK (evento EXACTO en tren sintónico: frames=12 ·
  ms=182 · fpsAvg=65.9 · fpsMin=20 · kill-switch 0 eventos · duelo sin
  ventana · 0 pageerror).
- **P2 · Sombras de la prueba**: auditar qué objetos de las pruebas llevan
  `castShadow` y cuánto shadow map se regenera por frame; palanca de
  exclusión de móviles de prueba del castShadow (o congelar el mapa si la
  escena lo permite), alineada con la palanca FLUID4 del gobernador.
- **P3 · Luces del orbe**: `coreLight` animada → palanca de intensidad
  ESTÁTICA (el seno pasa a un valor fijo bajo FLU1_TUNE); evaluar fusionar
  `portalLight`/`trophyHalo` (intensidad 0 la mayor parte del tiempo).
- **P4 · Efectos del arkanoid**: verificar pools de escombros/flash/viento;
  si hay asignación por impacto → pool fijo (doctrina «cero asignaciones por
  frame» del proyecto, precedente SA1).
- **P5 · HUD de pruebas**: confirmar con arnés si algún canvas se repinta por
  frame; si sí, throttle a 4-10 Hz (el reloj y contadores no necesitan 72 Hz).

## 6. Protocolo de medición (dos niveles)

1. **Arnés headless (señal RELATIVA)** — Playwright sobre game.html local:
   contador de cadencia rAF por estado (portada → duelo → prueba orbe →
   prueba arkanoid, entrada directa por modo depuración «foro3d» del
   manifest) + métricas CDP (nodos, heap). Declaración expresa: raster
   software ≠ GPU del casco — solo compara coste AÑADIDO por estado.
   Entregable: `scripts/flu1_arnes.py` en la rama.
2. **Casco real (verdad)** — P1 EN STAGING (3.19.0-FLU1): el dueño juega
   las 4 pruebas y `stage_fps` llega por intento a D1 (`eventos.json`) y
   a GA (`gaValor`: media/min/max). Lectura inmediata: endpoint crudo del
   worker (`?eventos`, con la clave del dueño) o GA; el agregado «fps por
   prueba» en el PANEL requiere extender el resumen del worker (infra del
   dueño, fuera del juego). Criterio de éxito: ≥72 sostenido con el
   gobernador sin tocar la escala mínima 0.80 y sin FLUID3 (máxima
   fluidez) activada.

## 7. Orden de ejecución (estado fase 2, 2026-12-21)

1. ✅ **P1 telemetría por prueba** — IMPLEMENTADA y QA verde (fase 327,
   sello 3.19.0-FLU1 re-emitido sobre 3.18.4-AVT5 tras la colisión de
   numeración con la ronda AVT5 «guardia universal» que entró directa en
   main durante esta ronda (085757a7): merge resuelto hacia adelante —
   su §198 intacto, esta ronda pasa a §199 y fase 327;
   `scripts/flu1_p1_sonda.py` + `scripts/qa_flu1_p1.py`;
   física intocada) → deploy staging → **sesión de juego del dueño en el
   casco**.
2. ✅ **Lectura de oeste/halloween/orbital** — §3.3 completado con
   evidencia de código (H3/H4 confirmadas como candidatas en orbital).
3. **Arnés headless (fase 2)** para H3/H4/H5/H6 — SIGUIENTE ronda
   (`scripts/flu1_arnes.py`, patrón probe_flu1.mjs: conducir
   `g.animate(t)` — headless el rAF no corre).
4. Palancas P2-P5 según los datos, UNA por ronda con su batería QA
   (física 11/11 intacta, sello de parche si toca SHELL del SW).

## 8. Declaración honesta

- Evidencia directa (código, línea citada): §2, §3.1, §3.2, §3.3, §4, §5.
- Magnitudes (cuánto cuesta H3/H4) SIN medir aún: arnés headless (§7.3) +
  sesión P1 del dueño (§7.1) — el plan no afirma números no medidos.
- El agregado «fps por prueba» del PANEL D1 depende del resumen del
  worker (infra del dueño); el juego ya entrega los datos por evento.
- Nada de este plan toca la física: la ecuación compartida queda byte a byte
  (`physics_engine.js` solo se regenera vía `gen_mod90.py` si la ronda lo
  requiere, y no lo requiere).
