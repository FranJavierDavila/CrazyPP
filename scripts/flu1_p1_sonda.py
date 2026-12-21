#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CRAZY PING PONG · FLU1 fase 326 · P1 SONDA DE CADENCIA POR PRUEBA
(P1 de docs/PLAN-FLU1.md — «una línea de datos, cero riesgo»).

QUÉ HACE (5 parches quirúrgicos sobre public/game.html, física intocada):
  1 · kill-switch del dueño window.__PP_FLU1_TUNE = { enabled: 1 } junto al
      bloque XR1 (patrón XR1/SON18: enabled=0 → inerte al frame siguiente).
  2 · gancho por frame en animate (tras _xr1FiltroPala, línea que corre
      SIEMPRE — 2D y XR): this._flu1Sonda(time) bajo try propio.
  3 · método _flu1Sonda en c12 (tras _poderesEnPrueba): mientras
      this.champs.testActive (las pruebas de TODOS los campeonatos — los 6
      módulos exponen el gancho) cuenta frames y gap máximo; AL CERRARSE la
      ventana (fin/derrota/salida/rejugada) suelta UN evento 'stage_fps'
      {id, n, fpsAvg, fpsMin, ms, frames} por la casa (__PP_TELE → D1
      eventos.json + GA gaValor). fpsMin = el peor frame instantáneo
      (1000/gapMax). Cero asignaciones por frame (campos numéricos); el
      payload nace UNA vez por intento de prueba.
  4 · GA gaParte: case 'stage_fps' → etiqueta id:n (paridad con 'stage').
  5 · GA gaValor: case 'stage_fps' → gaNum(d.fpsAvg) (GA pinta media/min/max).

POR QUÉ UN EVENTO PROPIO Y NO EXTENDER 'stage': los módulos emiten 'stage'
AL GANAR (orbital 7405: this.stage ya incrementado) o al _setStage (locura
4480) — semánticas distintas por champ y SIEMPRE fuera del instante de
cierre de la prueba. stage_fps nace en el núcleo en el cierre real de la
ventana testActive: n = la stage del módulo ACTIVO medida EN SU PROPIO
instante, captura también los intentos FALLIDOS (que 'stage' jamás ve) y
cubre los 6 champs sin tocar ni uno (championships sin espejo en src/).

n: la stage del módulo activo (semántica del propio módulo — locura 0-base
del camino, orbital 1-base al ganar…); el embudo 'stage' sigue siendo la
línea canónica de progresión. halloween/_plantilla exponen testActive pero
no this.stage numérica → n=null (id + fps siguen llegando).

Uso: python3 scripts/flu1_p1_sonda.py <raiz_del_clon>
"""
import hashlib
import subprocess
import sys
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/cpp_flu1')
GAME = RAIZ / 'public' / 'game.html'

# ── P1 · kill-switch (tras el bloque XR1 del constructor — mismo patrón) ──
ANCLA_KS = ("        ver: 'XR1',\n"
            "      };\n"
            "    } catch (eXR1A) { /* entorno sin window */ }")
P1_KS = ANCLA_KS + """
    // FLU1 (fase 326) · KILL-SWITCH del dueño — window.__PP_FLU1_TUNE:
    // sonda de cadencia por prueba (P1 de docs/PLAN-FLU1.md). enabled=0 →
    // sonda INERTE al frame siguiente (sin ventanas ni eventos — patrón
    // XR1/SON18). Los demás knobs se reservan a las palancas P2-P5.
    try {
      if (!window.__PP_FLU1_TUNE) {
        window.__PP_FLU1_TUNE = { enabled: 1, ver: 'FLU1' };
      }
    } catch (eF1K) { /* entorno sin window */ }"""

# ── P2 · gancho por frame en animate (tras XR1 filtro de pala) ──
ANCLA_AN = "    try { this._xr1FiltroPala(); } catch (eX1F) { /* XR1: nunca rompe */ }"
P2_AN = ANCLA_AN + "\n" + \
    "    try { this._flu1Sonda(time); } catch (eF1S) { /* FLU1: nunca rompe */ }"

# ── P3 · método _flu1Sonda (tras _poderesEnPrueba, mismo nivel de clase) ──
ANCLA_MT = """  _poderesEnPrueba() {
    try {
      return !!(this.champs && this.champs.active && this.champs.testActive);
    } catch (ePP) { return false; }
  }"""
P3_MT = ANCLA_MT + """

  /** FLU1 · fase 326 · SONDA DE CADENCIA POR PRUEBA (P1 de docs/PLAN-FLU1.md).
   *  Gancho ÚNICO por frame (animate, tras el filtro XR1). Mide SOLO mientras
   *  hay una prueba de campeonato activa (this.champs.testActive — etapas
   *  2/4: asedio, arkanoid, orbes, dianas, tren, reactor, escudo) y AL
   *  CERRARSE la ventana suelta UN evento «stage_fps» por la casa
   *  (__PP_TELE → D1 eventos.json + GA). fpsAvg sobre la ventana entera;
   *  fpsMin = el peor frame instantáneo (1000/gapMax, sin buckets: cero
   *  asignaciones por frame — doctrina de la casa). Los saltos ≥1 s (pestaña
   *  oculta, GL perdido) no contaminan el gap máximo. n = stage del módulo
   *  activo (semántica del propio módulo); el embudo «stage» sigue siendo
   *  la línea canónica. Kill-switch: window.__PP_FLU1_TUNE.enabled = 0. */
  _flu1Sonda(time) {
    if (!(time >= 0)) return;                         // frame sin marca: fuera
    const tune = (typeof window !== 'undefined') ? window.__PP_FLU1_TUNE : null;
    if (tune && tune.enabled === 0) return;           // kill-switch: inerte
    const mgr = this.champs;
    const ta = !!(mgr && mgr.testActive);
    if (ta !== this._flu1Ta) {
      if (ta) {                                       // abre ventana (intento)
        this._flu1T0 = time;
        this._flu1Last = time;
        this._flu1Frames = 0;
        this._flu1MaxGap = 0;
      } else if (this._flu1T0 >= 0) {                 // cierra: emite UNA vez
        const msT = Math.max(1, time - this._flu1T0);
        const m = mgr ? mgr.mod : null;
        const fpsAvg = Math.round((this._flu1Frames * 1000 / msT) * 10) / 10;
        const fpsMin = this._flu1MaxGap > 0
          ? Math.round((1000 / this._flu1MaxGap) * 10) / 10
          : null;
        const idF = (mgr && mgr.activeId) ? mgr.activeId
          : (m && m.man && m.man.id) ? m.man.id : '?';
        const nF = (m && typeof m.stage === 'number') ? m.stage : null;
        try {
          if (window.__PP_TELE && window.__PP_TELE.ev) {
            window.__PP_TELE.ev('stage_fps', {
              id: idF, n: nF, fpsAvg: fpsAvg, fpsMin: fpsMin,
              ms: Math.round(msT), frames: this._flu1Frames,
            });
          }
        } catch (eF1T) { /* la telemetría jamás rompe la prueba */ }
        this._flu1T0 = -1;                            // guard: sin doble emisión
      }
      this._flu1Ta = ta;
    } else if (ta) {                                  // frame dentro de la prueba
      const gapF = time - this._flu1Last;
      if (gapF > 0 && gapF < 1000) {                  // salto de pestaña: fuera
        if (gapF > this._flu1MaxGap) this._flu1MaxGap = gapF;
        this._flu1Frames++;
      }
      this._flu1Last = time;
    }
  }"""

# ── P4 · GA gaParte (etiqueta, paridad con 'stage') ──
ANCLA_GA1 = ("      case 'stage':\n"
             "        return gaIdParte(d && d.id) + ':' + String((d && (d.n | 0)) || 0);")
P4_GA1 = ANCLA_GA1 + ("\n"
                      "      case 'stage_fps':\n"
                      "        return gaIdParte(d && d.id) + ':' +"
                      " String((d && (d.n | 0)) || 0);")

# ── P5 · GA gaValor (el número del evento: fpsAvg) ──
ANCLA_GA2 = "      case 'vr_latido': return gaNum(d.huecoMedio);"
P5_GA2 = ANCLA_GA2 + "\n" + "      case 'stage_fps': return gaNum(d.fpsAvg);"


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def main():
    game = GAME.read_text(encoding='utf-8')

    # 1 · precondiciones: cada ancla EXACTAMENTE una vez (patrón de la casa)
    for nombre, ancla in (('kill-switch XR1', ANCLA_KS),
                          ('gancho animate', ANCLA_AN),
                          ('_poderesEnPrueba', ANCLA_MT),
                          ('GA gaParte stage', ANCLA_GA1),
                          ('GA gaValor vr_latido', ANCLA_GA2)):
        n = game.count(ancla)
        if n != 1:
            aborta(f'ancla {nombre} aparece {n} veces (esperado 1)')
    if '__FLU1_TUNE' in game:
        aborta('el monolito ya menciona __FLU1_TUNE (¿parche repetido?)')
    if '_flu1Sonda' in game or "'stage_fps'" in game:
        aborta('el monolito ya lleva la sonda FLU1 (¿parche repetido?)')
    print('· precondiciones OK (5 anclas ×1 · sin restos previos de FLU1)')

    # 2 · parche quirúrgico
    game2 = (game
             .replace(ANCLA_KS, P1_KS, 1)
             .replace(ANCLA_AN, P2_AN, 1)
             .replace(ANCLA_MT, P3_MT, 1)
             .replace(ANCLA_GA1, P4_GA1, 1)
             .replace(ANCLA_GA2, P5_GA2, 1))
    GAME.write_text(game2, encoding='utf-8')
    print('· parches aplicados: kill-switch (1) · gancho animate (1) · '
          'método _flu1Sonda (1) · GA gaParte (1) · GA gaValor (1)')

    # 3 · node --check del módulo monolito parcheado (patrón _sello3182)
    game_n = GAME.read_text(encoding='utf-8')
    cuerpo = game_n.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_flu1p1_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)], capture_output=True, text=True)
    mod.unlink()
    if r.returncode != 0:
        aborta(f'node --check FALLA: {r.stderr[:400]}')
    print(f'· node --check módulo OK ({len(cuerpo):,} B)')

    # 4 · contra-verificación de unicidad en el estado nuevo
    n_sf = game_n.count("'stage_fps'")
    n_ft = game_n.count('__PP_FLU1_TUNE')
    n_so = game_n.count('_flu1Sonda')
    if n_sf != 3:
        aborta(f"stage_fps literal ×{n_sf} (esperado 3: emisión + gaParte + gaValor)")
    if n_ft != 5:
        aborta(f'__PP_FLU1_TUNE ×{n_ft} (esperado 5: def-if + def-asig + '
               'lectura sonda + 2 comentarios del patrón)')
    if n_so != 2:
        aborta(f'_flu1Sonda ×{n_so} (esperado 2: gancho + método)')
    for ancla in (ANCLA_KS, ANCLA_AN, ANCLA_MT, ANCLA_GA1, ANCLA_GA2):
        if ancla not in game_n:
            aborta('un ancla original desapareció tras el parche')
    print("· contra-verificación OK (stage_fps x3 - FLU1_TUNE x5 - "
          '_flu1Sonda x2 · anclas originales intactas)')

    # 5 · golden del artefacto parcheado (el sello 3.19.0-FLU1 lo re-estampa)
    sha = hashlib.sha256(game_n.encode('utf-8')).hexdigest()
    tam = len(game_n.encode('utf-8'))
    print(f'· golden parcheado (pre-sello): {sha} ({tam:,} B)')
    print('FLU1 P1 OK — física intocada (modules/physics_engine.js sin abrir)')


if __name__ == '__main__':
    main()
