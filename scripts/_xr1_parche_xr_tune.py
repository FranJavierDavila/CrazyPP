#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
_xr1_parche_xr_tune.py — FASE 321 · XR1 · KILL-SWITCH WEBXR DEL DUEÑO
(window.__PP_XR_TUNE: fluidez + nitidez nativa en Quest, 90/120 Hz)

Patrón §313/§318/§183 (DOBLE PISTA, script reproducible con anclas únicas):
aplica el MISMO conjunto de parches a las DOS copias vivas del motor:
  · src/game/core/c12_pingponggame.js   (espejo fuente)
  · public/game.html                    (monolito — contiene el mismo texto)
Sin bump de sello (la norma lo reserva al integrador): la QA de versión
necesita el REGOLDEN de game.html (golden + tamano en VERSION.json), que
este script recalcula con el SHA real del artefacto parcheado.

Qué añade (todo con kill-switch enabled=0 → legado byte a byte):
  A. window.__PP_XR_TUNE — palancas: enabled, targetHz ('auto'|90|120),
     ffrMode ('off'|'low'|'mid'|'high'|'max'), dynScaleEnabled, minScale
     (1.0 = guarda de nitidez del modo estándar), maxScale,
     poseFilterEnabled; telemetría ligera: drops, workMs, emaMs, hz.
  B. _xrhzObjetivo: fuerza explícita de Hz cuando targetHz ≠ 'auto'.
  C. Gobernador XR: contador de drops (frames sobre presupuesto) y espejo
     de telemetría — escrituras planas, cero asignaciones por frame.
  D. _xr1FiltroPala: suavizado adaptativo SÓLO de la presentación del mesh
     de la pala (alpha 1 en aceleración = cero retardo de fase; 0.25 en
     reposo) — el colisionador sigue leyendo la pose (física intacta).
  E. PerfManager: _foveaXR1 (tope por ffrMode), _escalaXR1 (techo maxScale)
     y _escalaMinXR1 (piso minScale en estándar; FLUID conserva 0.80).
     Aplicado en applyToRenderer, applyLive, _load y el escalón del
     gobernador. La válvula de emergencia GL1 (0.9) queda fuera del tope.

Uso:  python3 scripts/_xr1_parche_xr_tune.py
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
C12 = RAIZ / 'src/game/core/c12_pingponggame.js'
MONO = RAIZ / 'public/game.html'
VERSION = RAIZ / 'src/game/VERSION.json'

# ---------------------------------------------------------------- parches --
# Cada parche: (nombre, ancla, reemplazo). El ancla DEBE aparecer EXACTAMENTE
# una vez en cada fichero destino; si no, el script aborta sin escribir.

PARCHES = [
    # A · API del dueño + estado preasignado del filtro (constructor c12)
    ('A·API-__PP_XR_TUNE',
     '    try {\n'
     '      window.__PP_XR_HZ = () => ({\n',
     '    // XR1 (fase 321) · KILL-SWITCH WebXR del dueño — window.__PP_XR_TUNE:\n'
     '    // fluidez + nitidez nativa en Quest (90/120 Hz) sobre las capas vivas\n'
     '    // (MOD90 + PERF), sin tocar el legado. enabled=0 → legado byte a byte\n'
     '    // EN CALIENTE. Defaults conservadores: targetHz \'auto\' (manda el\n'
     '    // xrPref del jugador), ffrMode \'off\' (manda la capa PERF — BLINDAJE1\n'
     '    // fovea 0), minScale 1.0 (guarda de nitidez: sin submuestreo fuera de\n'
     '    // Máxima Fluidez o forzado manual) y poseFilterEnabled 0 (cero cambios\n'
     '    // visuales hasta que el dueño lo active en Quest). Contadores de\n'
     '    // telemetría sin asignaciones por frame (escrituras planas).\n'
     '    this._xr1Vis = [];              // visuales de pala por mando (setupControllers)\n'
     '    this._xr1S = new THREE.Vector3();   // pose suavizada (mundo)\n'
     '    this._xr1SG = new THREE.Vector3();  // pose del grip del frame anterior\n'
     '    this._xr1V1 = new THREE.Vector3();  // rascar sin asignar (scratch)\n'
     '    this._xr1V2 = new THREE.Vector3();\n'
     '    this._xr1Init = 0;              // 0 = primera lectura del filtro pendiente\n'
     '    try {\n'
     '      window.__PP_XR_TUNE = {\n'
     "        enabled: 1,             // 0 → legado byte a byte (kill-switch)\n"
     "        targetHz: 'auto',       // 'auto' | 90 | 120 (fuerza explícita)\n"
     "        ffrMode: 'off',         // 'off' legado | low 0.25 | mid 0.5 | high 0.75 | max 0.9 (tope de fovea)\n"
     '        dynScaleEnabled: 1,     // 0 → piso de escala legado (0.80)\n'
     '        minScale: 1.0,          // guarda de nitidez del modo estándar\n'
     '        maxScale: 1.4,          // techo de escala si el dueño lo baja\n'
     '        poseFilterEnabled: 0,   // 1 → suavizado de PRESENTACIÓN de la pala\n'
     '        drops: 0,               // frames sobre presupuesto (telemetría viva)\n'
     '        workMs: 0, emaMs: 0, hz: 0,   // espejo de telemetría ligera\n'
     "        ver: 'XR1',\n"
     '      };\n'
     '    } catch (eXR1A) { /* entorno sin window */ }\n'
     '    try {\n'
     '      window.__PP_XR_HZ = () => ({\n'),

    # B · fuerza explícita de Hz en la negociación (targetHz ≠ 'auto')
    ('B·_xrhzObjetivo-targetHz',
     '  _xrhzObjetivo(supported) {\n'
     '    const rates = Array.from(supported || []).filter((f) => f >= 55);\n'
     '    if (!rates.length) return 0;\n',
     '  /** XR1 · filtro adaptativo de la PRESENTACIÓN de la pala (spec del\n'
     '   *  dueño: «suavizado ligero en reposo, cero retardo de fase en\n'
     '   *  aceleraciones altas, sin alterar la cinemática»). SÓLO el mesh\n'
     '   *  visual dentro del mount: el colisionador sigue leyendo la pose del\n'
     '   *  mando (física c04/c05 byte a byte). Estado preasignado;\n'
     '   *  poseFilterEnabled=0 → no se ejecuta (legado).                    */\n'
     '  _xr1FiltroPala() {\n'
     "    const XT = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     '    if (!XT || !XT.enabled || !XT.poseFilterEnabled) return;\n'
     '    const vis = this._xr1Vis && this._xr1Vis[this.paddleHand];\n'
     '    const grip = this.grips && this.grips[this.paddleHand];\n'
     '    if (!vis || !grip || !vis.visible) return;\n'
     '    try {\n'
     '      grip.getWorldPosition(this._xr1V1);      // pose REAL del mando (mundo)\n'
     '      if (!this._xr1Init) {\n'
     '        this._xr1S.copy(this._xr1V1);          // primera lectura: sin filtro\n'
     '        this._xr1SG.copy(this._xr1V1);\n'
     '        this._xr1Init = 1;\n'
     '        return;\n'
     '      }\n'
     '      const dxSG = this._xr1V1.x - this._xr1SG.x;\n'
     '      const dySG = this._xr1V1.y - this._xr1SG.y;\n'
     '      const dzSG = this._xr1V1.z - this._xr1SG.z;\n'
     '      const v2 = dxSG * dxSG + dySG * dySG + dzSG * dzSG;\n'
     '      // alpha adaptativo: rápido (>0.8 m/s) → 1 (cero retardo de fase);\n'
     '      // reposo / movimiento lento → 0.25 (jitter amortiguado)\n'
     '      const aX1 = v2 > 0.64 ? 1 : 0.25;\n'
     '      this._xr1S.x += (this._xr1V1.x - this._xr1S.x) * aX1;\n'
     '      this._xr1S.y += (this._xr1V1.y - this._xr1S.y) * aX1;\n'
     '      this._xr1S.z += (this._xr1V1.z - this._xr1S.z) * aX1;\n'
     '      this._xr1SG.copy(this._xr1V1);\n'
     '      // suavizada (mundo) → espacio LOCAL del mount (rotante): un único\n'
     '      // worldToLocal con vector preasignado, cero asignaciones por frame\n'
     '      this._xr1V2.copy(this._xr1S);\n'
     '      vis.parent.worldToLocal(this._xr1V2);\n'
     '      vis.position.copy(this._xr1V2);\n'
     '    } catch (eXR1F) { /* sin XR o jerarquía cambiada: nunca rompe */ }\n'
     '  }\n'
     '  /** XR1 · fuerza de Hz explícita del dueño (targetHz): \'auto\' → camino\n'
     '   *  legado (xrPref del jugador); 90/120 → máximo soportado ≤ pedido.  */\n'
     '  _xr1HzForzada() {\n'
     "    const XT = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     "    if (!XT || !XT.enabled || XT.targetHz === 'auto') return 0;\n"
     '    return Number(XT.targetHz) || 0;\n'
     '  }\n'
     '  _xrhzObjetivo(supported) {\n'
     '    const pedX1 = this._xr1HzForzada();\n'
     '    if (pedX1) {\n'
     '      const ratesX1 = Array.from(supported || []).filter((f) => f >= 55);\n'
     '      if (!ratesX1.length) return 0;\n'
     '      const candX1 = ratesX1.filter((f) => f <= pedX1 + 0.5);\n'
     '      return candX1.length ? Math.max(...candX1) : Math.min(...ratesX1);\n'
     '    }\n'
     '    const rates = Array.from(supported || []).filter((f) => f >= 55);\n'
     '    if (!rates.length) return 0;\n'),

    # C · telemetría ligera en el gobernador (drops + espejo)
    ('C·gobernador-drops-telemetria',
     '    const hz = this.xrActualHz;\n'
     '    let objetivoDegradar = 0;\n',
     '    const hz = this.xrActualHz;\n'
     '    // XR1 · telemetría ligera del dueño (escrituras planas, sin asignar):\n'
     '    // drops = frames por encima del presupuesto de la tasa efectiva\n'
     "    const XT1 = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     '    if (XT1 && XT1.enabled) {\n'
     '      if (frameMs > 1000 / hz) XT1.drops++;\n'
     '      XT1.workMs = this._xrLastWorkMs;\n'
     '      XT1.emaMs = Math.round(this._xrEmaMs * 100) / 100;\n'
     '      XT1.hz = hz;\n'
     '    }\n'
     '    let objetivoDegradar = 0;\n'),

    # D · llamada del filtro en el frame XR
    ('D·call-filtro-frame-XR',
     '    try { this._updateXrFrameRateGovernor(this._xrLastWorkMs); } catch (eXG) { /* nunca rompe */ }\n',
     '    try { this._updateXrFrameRateGovernor(this._xrLastWorkMs); } catch (eXG) { /* nunca rompe */ }\n'
     '    try { this._xr1FiltroPala(); } catch (eX1F) { /* XR1: nunca rompe */ }\n'),

    # E · referencia al mesh visual de la pala (setupControllers)
    ('E·ref-mesh-pala',
     "      mount.add(makePaddleVisual(this.paddleModelRef, 'grip'));\n",
     "      const visX1 = makePaddleVisual(this.paddleModelRef, 'grip');\n"
     '      mount.add(visX1);\n'
     '      this._xr1Vis.push(visX1);\n'),

    # F · helpers de palancas en PerfManager
    ('F·helpers-perf',
     '  /** foveation + tasa objetivo al vuelo (dentro de la sesión XR) */\n',
     '  /** XR1 · palancas del dueño (window.__PP_XR_TUNE) — tope de fóvea por\n'
     "   *  ffrMode ('off' = legado manda), techo de escala maxScale y piso de\n"
     '   *  escala minScale=1.0 en modo estándar (guarda de nitidez: sin\n'
     '   *  submuestreo fuera de Máxima Fluidez o de un minScale forzado a\n'
     '   *  mano). enabled=0 → devuelven el valor tal cual (legado).          */\n'
     '  _foveaXR1(v) {\n'
     "    const XT = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     '    if (XT && XT.enabled && XR1_FFR_CAP[XT.ffrMode] != null) return Math.min(v, XR1_FFR_CAP[XT.ffrMode]);\n'
     '    return v;\n'
     '  }\n'
     '  _escalaXR1(s) {\n'
     "    const XT = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     '    if (XT && XT.enabled && XT.dynScaleEnabled) return Math.min(s, XT.maxScale);\n'
     '    return s;\n'
     '  }\n'
     '  _escalaMinXR1() {\n'
     "    const XT = (typeof window !== 'undefined') ? window.__PP_XR_TUNE : null;\n"
     '    if (XT && XT.enabled && XT.dynScaleEnabled && !this.maxFluidez) {\n'
     '      return Math.max(PERF_ESCALA_MIN, XT.minScale);\n'
     '    }\n'
     '    return PERF_ESCALA_MIN;\n'
     '  }\n\n'
     '  /** foveation + tasa objetivo al vuelo (dentro de la sesión XR) */\n'),

    # G · applyToRenderer con palancas (escala + fovea)
    ('G·applyToRenderer',
     '  applyToRenderer() {\n'
     '    try { this.g.renderer.xr.setFramebufferScaleFactor(this.scale); } catch (e) { /* */ }\n'
     '    try { this.g.renderer.xr.setFoveation(this.fovea); } catch (e) { /* */ }\n'
     '  }\n',
     '  applyToRenderer() {\n'
     '    try { this.g.renderer.xr.setFramebufferScaleFactor(this._escalaXR1(this.scale)); } catch (e) { /* */ }\n'
     '    try { this.g.renderer.xr.setFoveation(this._foveaXR1(this.fovea)); } catch (e) { /* */ }\n'
     '  }\n'),

    # H · applyLive con tope ffrMode (el 0.30 de FLUID sigue de techo interno)
    ('H·applyLive-fovea',
     '    try { this.g.renderer.xr.setFoveation(Math.min(this.fovea, 0.30)); } catch (e) { /* */ }\n',
     '    try { this.g.renderer.xr.setFoveation(this._foveaXR1(Math.min(this.fovea, 0.30))); } catch (e) { /* */ }\n'),

    # I · const XR1_FFR_CAP antes de PerfManager
    ('I·const-FFR_CAP',
     'class PerfManager {\n',
     '/* XR1 (fase 321) · CAPS de fóvea de la palanca ffrMode del dueño\n'
     ' * (window.__PP_XR_TUNE.ffrMode). \'off\' = sin control XR1 (la capa PERF\n'
     ' * manda — legado byte a byte); los demás son TOPE: la fovea real queda\n'
     ' * limitada a este valor (más bajo = más nítido). La válvula GL1 (0.9\n'
     ' * tras una ráfaga de pérdidas de contexto) queda FUERA del tope a\n'
     ' * propósito: es un seguro anti-tormenta, no una palanca de calidad. */\n'
     'const XR1_FFR_CAP = { off: null, low: 0.25, mid: 0.5, high: 0.75, max: 0.9 };\n'
     'class PerfManager {\n'),

    # J · _load: el perfil guardado nace dentro del piso XR1
    ('J·_load-clamp',
     '      this.scale = Math.min(PERF_TIERS[this.tier].scale,\n'
     '        Math.max(PERF_ESCALA_MIN, d.scale));\n',
     '      this.scale = Math.min(PERF_TIERS[this.tier].scale,\n'
     '        Math.max(this._escalaMinXR1(), d.scale));\n'),

    # K · escalón del gobernador: piso con guarda de nitidez
    ('K·escalon-gobernador',
     '    } else if (!menuViendo && this.scale > PERF_ESCALA_MIN + 0.005) {\n'
     '      this.scale = Math.max(PERF_ESCALA_MIN, this.scale - 0.10);   // próxima sesión\n'
     '    }\n',
     '    } else if (!menuViendo && this.scale > this._escalaMinXR1() + 0.005) {\n'
     '      this.scale = Math.max(this._escalaMinXR1(), this.scale - 0.10);   // próxima sesión\n'
     '    }\n'),
]

DESTINOS = [C12, MONO]


def aplicar(nombre_fich, texto):
    n_aplicados = 0
    for (nombre, ancla, reemplazo) in PARCHES:
        n = texto.count(ancla)
        if n != 1:
            raise SystemExit('✗ %s · ancla %r aparece %d veces (esperado 1)'
                             % (nombre_fich, nombre, n))
        texto = texto.replace(ancla, reemplazo, 1)
        n_aplicados += 1
    return texto, n_aplicados


def main():
    for destino in DESTINOS:
        if not destino.exists():
            raise SystemExit('✗ no existe %s' % destino)
    resumen = []
    for destino in DESTINOS:
        texto = destino.read_text(encoding='utf-8')
        nuevo, n = aplicar(destino.name, texto)
        if nuevo == texto:
            raise SystemExit('✗ %s: ningún cambio aplicado' % destino)
        destino.write_text(nuevo, encoding='utf-8', newline='\n')
        resumen.append('%s · %d parches' % (destino.name, n))

    # sintaxis de la fuente parcheada (node --check)
    r = subprocess.run(['node', '--check', str(C12)], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('✗ node --check c12:\n%s' % r.stderr[:800])
    resumen.append('node --check c12 ✓')

    # regolden: golden + tamano del artefacto parcheado (SHA real, no sello)
    datos = json.loads(VERSION.read_text(encoding='utf-8'))
    sha = hashlib.sha256(MONO.read_bytes()).hexdigest()
    datos['golden'] = sha
    datos['tamano'] = MONO.stat().st_size
    VERSION.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n',
                       encoding='utf-8', newline='\n')
    resumen.append('regolden %s… (%d B)' % (sha[:16], datos['tamano']))

    print('✓ XR1 parche aplicado:')
    for linea in resumen:
        print('  · ' + linea)
    return 0


if __name__ == '__main__':
    sys.exit(main())
