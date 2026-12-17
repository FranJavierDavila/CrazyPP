#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · GENERADOR MOD90 (v3.8.0-MOD90 · fase 199).

Extrae los TRES MOTORES del monolito a módulos ES reales en
src/game/modules/ (artefactos reproducibles, como game.html):
  · physics_engine.js ← c04_fisica_ccd.js + c05_colisiones_ia_golpeo.js
  · audio_engine.js   ← c03_audio_voz.js
  · net_engine.js     ← c09_red_netlink.js + c09b_red_nucleo.js

LA FUENTE DE VERDAD SIGUE SIENDO core/ (c03..c05, c09, c09b — que pasan a
ser WRAPPERS solo-Node que reexportan el módulo para que TODOS los arneses
ESM sigan importando sus rutas de siempre sin cambios). Regenerar módulos:
  python3 scripts/gen_mod90.py
El ensamblador (build_game.py) copia los módulos a public/modules/ y el
shim 05b_mod_shim.js los puentea al ámbito compartido del monolito.

Transformaciones aplicadas (mínimas y auditables):
  1. FUERA imports (todos): THREE se re-importa canónicamente del
     importmap; DIMS/SERVE_TUNE/T/TLang/CONFIG_AUDIO/mountQuatFor/PALA_*
     llegan por init*() desde el shim del monolito (mismo timing relativo
     que la carga inline) o del wrapper (Node). VOICE_B64/EN via getters
     vivos (c00 REASIGNA el binding al aterrizar voz_*.json).
  2. HIT_ASSIST_BASE (CANTO1): la foto de DIMS.hitAssistRadius pasa de
     «al cargar c05» a «en initPhysicsEngine» — mismo valor, mismo momento
     lógico (tras ejecutar c02).
  3. PPNET.VP.BUILD / ver selfcheck: `typeof VERSION` → __NET_BUILD
     (shim pasa el VERSION real del monolito; wrapper pasa '' — el mismo
     valor que veía Node hasta hoy).
"""
import re
import sys
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
CORE = RAIZ / 'src' / 'game' / 'core'
MODS = RAIZ / 'src' / 'game' / 'modules'
SRC = RAIZ / 'src' / 'game'

RE_IMPORT = re.compile(r'^import [^\n]*$', re.M)
RE_EXPORT_NAME = re.compile(
    r'^export (?:async function|function|class|const|let|var)\s+([A-Za-z_$][\w$]*)', re.M)


def lee(nombre):
    """Fuente original del subsistema. Si core/<nombre> ya es el wrapper
    MOD90 (migración aterrizada), recupera el original de git HEAD —
    tras el commit de MOD90 los módulos se editan DIRECTAMENTE y este
    generador queda como herramienta de migración histórica."""
    p = CORE / nombre
    txt = p.read_text(encoding='utf-8')
    if 'WRAPPER MOD90' in txt[:400]:
        import subprocess
        r = subprocess.run(['git', 'show', f'HEAD:src/game/core/{nombre}'],
                           capture_output=True, text=True, cwd=RAIZ)
        if r.returncode == 0 and 'WRAPPER MOD90' not in r.stdout[:400]:
            return r.stdout
        sys.exit(f'FALLO: {nombre} es wrapper y no hay original en HEAD. '
                 'Tras el aterrizaje de MOD90 los módulos se editan directo '
                 '(src/game/modules/*.js); este generador ya no aplica.')
    return txt


def sin_imports(txt):
    """Fuera TODAS las líneas import (columna 0) y marcas DEPS residuales."""
    txt = RE_IMPORT.sub('', txt)
    txt = txt.replace('/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */', '')
    txt = txt.replace('/* DEPS-FASE2-FIN */', '')
    # colapsar más de una línea vacía consecutiva fruto de la extracción
    txt = re.sub(r'\n{3,}', '\n\n', txt)
    return txt


def exporta(txt):
    return list(dict.fromkeys(RE_EXPORT_NAME.findall(txt)))


# ─────────────────────────────────────────────────────────────────────
# 1 · physics_engine.js  (c04 + c05)
# ─────────────────────────────────────────────────────────────────────
c04 = sin_imports(lee('c04_fisica_ccd.js'))
c05 = sin_imports(lee('c05_colisiones_ia_golpeo.js'))

# CANTO1 · la foto pasa al init (mismo timing relativo: tras ejecutar c02)
assert 'const HIT_ASSIST_BASE = DIMS.hitAssistRadius;' in c05, \
    'c05: no encuentro la foto HIT_ASSIST_BASE (¿cambió el CANTO1?)'
c05 = c05.replace(
    'const HIT_ASSIST_BASE = DIMS.hitAssistRadius;',
    'let HIT_ASSIST_BASE = 0.05;   // MOD90: foto REAL en initPhysicsEngine (mismo timing: tras c02)',
    1)

# MOD90 · REJILLA FIJA 1/480 con acumulador por bola (desacoplado estricto
# física/render, espec del dueño): la trayectoria pasa a ser función PURA
# del tiempo integrado — cambiar la tasa XR (72/90/120) no altera el vuelo.
# Para dt múltiplo exacto de 1/480 (TODOS los goldens: 1/60 y 1/480) el
# comportamiento es IDÉNTICO al legado: mismo n, mismo h=1/480, resto 0
# exacto en float64 (1/60 = 8·(1/480) exacto por ser escalado ×2³).
VIEJO_SUBPASOS = '''  const n = Math.max(1, Math.min(96, Math.ceil(dt / MAX_SUBSTEP_DT)));
  const h = dt / n;

  for (let i = 0; i < n; i++) {'''
NUEVO_SUBPASOS = '''  // MOD90 (v3.8.0) · rejilla fija con acumulador POR BOLA: se integran
  // subpasos EXACTOS de 1/480 y el sobrante espera al siguiente frame.
  // Cero asignaciones (un número flotante en la bola). Anti-hitch extremo:
  // si el pendiente supera 96 subpasos se descarta el exceso (la bola va
  // lenta, igual que con el cap dt de c12 — jamás barrer 0,2 s de golpe).
  if (!Number.isFinite(ball.__ppAcc)) ball.__ppAcc = 0;
  ball.__ppAcc += dt;
  if (ball.__ppAcc > MAX_SUBSTEP_DT * 96) ball.__ppAcc = MAX_SUBSTEP_DT * 96;
  const n = Math.floor(ball.__ppAcc / MAX_SUBSTEP_DT);
  const h = MAX_SUBSTEP_DT;
  if (n < 1) return;            // pendiente < 1 subpaso: nada que integrar
  ball.__ppAcc -= n * h;

  for (let i = 0; i < n; i++) {'''
assert VIEJO_SUBPASOS in c05, \
    'c05: no encuentro el bloque de subpasos legado (h = dt / n)'
c05 = c05.replace(VIEJO_SUBPASOS, NUEVO_SUBPASOS, 1)

fis_names = exporta(c04) + [n for n in exporta(c05) if n not in exporta(c04)]
fis_api = ', '.join(fis_names)

PHYS = f'''/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE FÍSICA
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c04_fisica_ccd.js + c05_colisiones_ia_golpeo.js (la fuente de verdad
 * sigue en core/). NO editar a mano: regenerar.
 *
 * · RK4 + Magnus, CCD por SDF, bote slip-coupled, solver de tiro, IA de
 *   golpeo — UNA sola ecuación física (doctrina FIS1), ahora en un módulo.
 * · En el navegador lo carga build_game.py ANTES del monolito y el shim
 *   05b enchufa DIMS/SERVE_TUNE/T tras ejecutarse c02 — el MISMO timing
 *   relativo que tenía la carga inline (foto CANTO1 intacta). En Node lo
 *   enchufan los wrappers core/c04|c05 (solo-arneses, rutas de siempre).
 * · Las referencias son LAS del núcleo (sin copias): las mutaciones en
 *   caliente de c12 (poderes sobre DIMS.hitAssistRadius, SERVE_TUNE vivo)
 *   se ven aquí porque son el mismo objeto.
 * · Registro doble: exports ES + globalThis.PP_PHYS {{init, api}} +
 *   globales individuales para QA. Cero asignaciones nuevas en el camino
 *   caliente (todo el código es VERBATIM de c04+c05 salvo lo anotado).
 * ===================================================================== */
import * as THREE from 'three';

/* MOD90 · config enchufable (antes: import de c02/c00). */
let DIMS = null;
let SERVE_TUNE = null;
let T = null;
export function initPhysicsEngine({{ DIMS: d, SERVE_TUNE: s, T: t }} = {{}}) {{
  if (d) DIMS = d;
  if (s) SERVE_TUNE = s;
  if (t) T = t;
  if (DIMS) HIT_ASSIST_BASE = DIMS.hitAssistRadius;   // foto CANTO1
}}

/* ═══════════ c04_fisica_ccd.js (verbatim) ═══════════ */

{c04}

/* ═══════════ c05_colisiones_ia_golpeo.js (verbatim, salvo la foto CANTO1) ═══════════ */

{c05}

/* MOD90 · REGISTRO: exports ES (arriba) + namespace globalThis + globales
 * individuales (los que el shim del monolito y la QA esperan). */
const PP_PHYS_API = {{ {fis_api} }};
if (typeof globalThis !== 'undefined') {{
  globalThis.PP_PHYS = {{ init: initPhysicsEngine, api: PP_PHYS_API }};
  try {{
    const g = globalThis;
    for (const k of ['CCD_TUNE', 'PADDLE_GEOM', 'BOTE_TUNE', 'SOLVER_TUNE',
      'KF_TUNE', 'MAX_SUBSTEP_DT', 'createPaddleSim', 'updatePaddleSim',
      'setPaddleBasis', 'integraVuelo', 'bounceOnTable', 'applyAerodynamics',
      'stepPhysics', 'collidePaddle', 'collidePaddleSweep', 'testPaddleContact',
      'predictStrike', 'computeShotVelocity', 'computeShotVelocityReal',
      'simulateServePath', 'findServeVelocity', 'applyServeProgressiveAssist',
      '__ppServeTelemetry', 'sdfBlade', 'sweepBallVsBlade']) {{
      if (PP_PHYS_API[k] !== undefined) g[k] = PP_PHYS_API[k];
    }}
  }} catch (e) {{ /* entorno sin globalThis mutable */ }}
}}
'''

# ─────────────────────────────────────────────────────────────────────
# 2 · audio_engine.js  (c03)
# ─────────────────────────────────────────────────────────────────────
c03 = sin_imports(lee('c03_audio_voz.js'))
# VOICE_B64/EN → getters vivos (c00 reasigna el binding al aterrizar el JSON)
assert len(re.findall(r'\bVOICE_B64_EN\b', c03)) >= 1 and \
    len(re.findall(r'\bVOICE_B64\b', c03)) >= 1, 'c03: refs de voz no encontradas'
c03 = re.sub(r'\bVOICE_B64_EN\b', '__vozEN()', c03)
c03 = re.sub(r'\bVOICE_B64\b', '__vozES()', c03)

AUD = f'''/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE AUDIO Y VOZ
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c03_audio_voz.js. NO editar a mano: regenerar.
 *
 * · GameAudio completo: canales música/salón/BSO/voz, invariantes UNA
 *   MELODÍA, LRU de buffers, psicoacústica FEEL2 y resonancia espacial
 *   del Bloque A — VERBATIM de c03 salvo el wiring de dependencias.
 * · VOICE_B64/VOICE_B64_EN llegan como GETTERS VIVOS (c00 REASIGNA el
 *   binding cuando aterriza assets/audio/voz_*.json y dispara
 *   pp-voz-lista → reloadVoice: los getters leen SIEMPRE el banco actual).
 * · TLang/CONFIG_AUDIO los enchufa el shim (tras c00/c02) o el wrapper
 *   core/c03 (Node). Registro: exports ES + globalThis.PP_AUDIO.
 * ===================================================================== */

/* MOD90 · dependencias enchufables (antes: import de c00/c02). */
let TLang = null;
let CONFIG_AUDIO = null;
let __vozES = () => null;
let __vozEN = () => null;
export function initAudioEngine({{ TLang: tl, CONFIG_AUDIO: ca, vozES, vozEN }} = {{}}) {{
  if (tl) TLang = tl;
  if (ca) CONFIG_AUDIO = ca;
  if (typeof vozES === 'function') __vozES = vozES;
  if (typeof vozEN === 'function') __vozEN = vozEN;
}}

{c03}

/* MOD90 · REGISTRO: export ES (arriba) + namespace globalThis. */
const PP_AUDIO_API = {{ GameAudio }};
if (typeof globalThis !== 'undefined') {{
  globalThis.PP_AUDIO = {{ init: initAudioEngine, api: PP_AUDIO_API }};
  try {{ globalThis.GameAudio = GameAudio; }} catch (e) {{ /* */ }}
}}
'''

# ─────────────────────────────────────────────────────────────────────
# 3 · net_engine.js  (c09 + c09b)
# ─────────────────────────────────────────────────────────────────────
c09 = sin_imports(lee('c09_red_netlink.js'))
c09b = sin_imports(lee('c09b_red_nucleo.js'))

# `typeof VERSION` → __NET_BUILD (shim: VERSION real · wrapper Node: '')
assert "PPNET.VP.BUILD = (typeof VERSION !== 'undefined') ? VERSION : '';" in c09, \
    'c09: no encuentro PPNET.VP.BUILD'
c09 = c09.replace(
    "PPNET.VP.BUILD = (typeof VERSION !== 'undefined') ? VERSION : '';",
    "PPNET.VP.BUILD = __NET_BUILD;   // MOD90: VERSION via initNetEngine (shim) o '' (Node, como hoy)",
    1)
assert "const mine = (typeof VERSION !== 'undefined') ? VERSION : '';" in c09b, \
    'c09b: no encuentro el ver selfcheck'
c09b = c09b.replace(
    "const mine = (typeof VERSION !== 'undefined') ? VERSION : '';",
    "const mine = __NET_BUILD;   // MOD90: idem",
    1)

net_names = exporta(c09) + [n for n in exporta(c09b) if n not in exporta(c09)]
net_api = ', '.join(net_names)

NET = f'''/* =====================================================================
 * CRAZY PING PONG · MOD90 (v3.8.0) · MOTOR DE RED (NetLink + PPNET)
 * =====================================================================
 * Artefacto REPRODUCIBLE generado por scripts/gen_mod90.py desde
 * c09_red_netlink.js + c09b_red_nucleo.js. NO editar a mano: regenerar.
 *
 * · PPNET (núcleo binario: claims/ACK/watchdog/extrapolación) y NetLink
 *   (salas PeerJS host/guest, voz MediaConnection, NETAAA con sideFromHost,
 *   _sendResync/_applyResync, hitSeq, congestión bufferedAmount) — VERBATIM.
 * · stepPhysics llega por IMPORT REAL del motor de física (mismas reglas:
 *   una sola ecuación); T/DIMS/mountQuatFor/PALA_* por initNetEngine desde
 *   el shim (tras c00/c01/c02) o el wrapper core/c09 (Node).
 * · VERSION via __NET_BUILD: el shim pasa el const VERSION del monolito;
 *   el wrapper pasa '' — EXACTAMENTE lo que Node veía hasta hoy.
 * · La telemetría sigue por window.__PP_TELE (c00 la cuelga de window:
 *   c00:3910) — cero wiring.
 * ===================================================================== */
import * as THREE from 'three';
import {{ stepPhysics }} from './physics_engine.js';

/* MOD90 · dependencias enchufables (antes: import de c00/c01/c02 + ámbito
 * compartido del monolito para VERSION). */
let T = null;
let DIMS = null;
let mountQuatFor = null;
let PALA_BLADE_Y = 0;
let PALA_GRIP_Y = 0;
let PALA_SCALE = 1;
let __NET_BUILD = '';
export function initNetEngine({{ T: t, DIMS: d, mountQuatFor: mq,
    PALA_BLADE_Y: pby, PALA_GRIP_Y: pgy, PALA_SCALE: ps, VERSION: v }} = {{}}) {{
  if (t) T = t;
  if (d) DIMS = d;
  if (mq) mountQuatFor = mq;
  if (typeof pby === 'number') PALA_BLADE_Y = pby;
  if (typeof pgy === 'number') PALA_GRIP_Y = pgy;
  if (typeof ps === 'number') PALA_SCALE = ps;
  __NET_BUILD = (typeof v === 'string') ? v : '';
}}

/* ═══════════ c09_red_netlink.js (verbatim, salvo VP.BUILD) ═══════════ */

{c09}

/* ═══════════ c09b_red_nucleo.js (verbatim, salvo ver selfcheck) ═══════════ */

{c09b}

/* MOD90 · REGISTRO: exports ES (arriba) + namespace globalThis + globales
 * individuales para QA y arneses. */
const PP_NET_API = {{ {net_api} }};
if (typeof globalThis !== 'undefined') {{
  globalThis.PP_NET = {{ init: initNetEngine, api: PP_NET_API }};
  try {{
    globalThis.PPNET = PPNET;
    globalThis.NetLink = NetLink;
  }} catch (e) {{ /* */ }}
}}
'''

MODS.mkdir(parents=True, exist_ok=True)
(MODS / 'physics_engine.js').write_text(PHYS, encoding='utf-8')
(MODS / 'audio_engine.js').write_text(AUD, encoding='utf-8')
(MODS / 'net_engine.js').write_text(NET, encoding='utf-8')

# ─────────────────────────────────────────────────────────────────────
# 4 · WRAPPERS core/ (solo-Node: los arneses siguen importando su ruta)
# ─────────────────────────────────────────────────────────────────────
(CORE / 'c04_fisica_ccd.js').write_text('''/* ==== CRAZY PING PONG · c04 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/physics_engine.js (artefacto de
 * scripts/gen_mod90.py). Este wrapper NO se ensambla (fuera del ORDER de
 * build_game.py): existe para que los ARNESES ESM sigan importando
 * '../src/game/core/c04_fisica_ccd.js' y recibiendo EXACTAMENTE la misma
 * API, con la config real del repo (c02) ya enchufada. ================== */
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE });
export * from '../modules/physics_engine.js';
''', encoding='utf-8')

(CORE / 'c05_colisiones_ia_golpeo.js').write_text('''/* ==== CRAZY PING PONG · c05 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/physics_engine.js (junto al de c04:
 * comparten la ÚNICA ecuación física, doctrina FIS1). Reexporta TODO el
 * motor; los arneses reciben su API de siempre con la c02 real enchufada.
 * initPhysicsEngine es idempotente (importarlo junto a c04 no duplica).
 * IMPORTA c00 (T) EN PRIMER LUGAR — igual que el c05 original: los arneses
 * siembran Math.random ANTES de importar y la carga de c00 (sid de
 * __PP_TELE) consume UN draw del PRNG — sin esta importación la secuencia
 * del arnés c05 se desplazaría y el golden diferiría. NO se ensambla.
 * ====================================================================== */
import { T } from './c00_pre_three.js';
import { DIMS, SERVE_TUNE } from './c02_cfg_escena.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE, T });
export * from '../modules/physics_engine.js';
''', encoding='utf-8')

(CORE / 'c03_audio_voz.js').write_text('''/* ==== CRAZY PING PONG · c03 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/audio_engine.js (artefacto de
 * scripts/gen_mod90.py). Los getters de voz son VIVOS: c00 reasigna
 * VOICE_B64/VOICE_B64_EN al aterrizar voz_*.json y el módulo lee SIEMPRE
 * el banco actual. NO se ensambla (fuera del ORDER de build_game.py). == */
import { TLang, VOICE_B64, VOICE_B64_EN } from './c00_pre_three.js';
import { CONFIG_AUDIO } from './c02_cfg_escena.js';
import { initAudioEngine } from '../modules/audio_engine.js';
initAudioEngine({
  TLang, CONFIG_AUDIO,
  vozES: () => VOICE_B64, vozEN: () => VOICE_B64_EN,
});
export * from '../modules/audio_engine.js';
''', encoding='utf-8')

(CORE / 'c09_red_netlink.js').write_text('''/* ==== CRAZY PING PONG · c09 (WRAPPER MOD90 · solo-Node) =================
 * El código vive en src/game/modules/net_engine.js (PPNET + NetLink,
 * artefacto de scripts/gen_mod90.py). En Node VERSION llega '' — el MISMO
 * valor que veía el arnés hasta hoy (typeof VERSION === 'undefined' en
 * ESM). NO se ensambla (fuera del ORDER de build_game.py). ============== */
import { T } from './c00_pre_three.js';
import { DIMS, mountQuatFor } from './c02_cfg_escena.js';
import { PALA_BLADE_Y, PALA_GRIP_Y, PALA_SCALE } from './c01_modelos_3d.js';
import { initPhysicsEngine } from '../modules/physics_engine.js';
import { initNetEngine } from '../modules/net_engine.js';
initPhysicsEngine({ DIMS, SERVE_TUNE: undefined });
initNetEngine({ T, DIMS, mountQuatFor, PALA_BLADE_Y, PALA_GRIP_Y,
  PALA_SCALE, VERSION: '' });
export * from '../modules/net_engine.js';
''', encoding='utf-8')

(CORE / 'c09b_red_nucleo.js').write_text('''/* ==== CRAZY PING PONG · c09b (WRAPPER MOD90 · solo-Node) ================
 * El código vive en src/game/modules/net_engine.js (junto a NetLink).
 * Reexporta PPNET para que test_red_nucleo / test_r130 / test_r128 y
 * compañía sigan importando su ruta de siempre. NO se ensambla. ======== */
export * from '../modules/net_engine.js';
''', encoding='utf-8')

print('MOD90 · módulos generados en', MODS)
for n in ('physics_engine.js', 'audio_engine.js', 'net_engine.js'):
    p = MODS / n
    print(f'  · {n}: {p.stat().st_size:,} B · {len(p.read_text(encoding="utf-8").splitlines())} líneas')
print('MOD90 · wrappers solo-Node actualizados en core/ (c03, c04, c05, c09, c09b)')
