#!/usr/bin/env python3
"""CH1 · inserta el catálogo AI_STYLE_PROFILES en public/game.html
(sin prefijos export, igual que hace build_game.py al ensamblar)."""
import sys
from pathlib import Path

GAME = Path('/home/z/my-project/public/game.html')
ANCLA = 'const AI_PRESETS = CONFIG_DIFICULTAD.presets;'

BLOQUE = '''
/* =====================================================================
 *  CH1 (v3.15.0-CH1) · AI_STYLE_PROFILES — ESTILOS TÁCTICOS DE LA IA
 *  SOBRE LA FÍSICA COMPARTIDA (capa de DECISIÓN, c06). La ecuación única
 *  (RK4 a 1/480 s, bounceOnTable, ITTF spin = 0) NO se toca: el perfil
 *  solo elige TIROS (colocación, brush, profundidad, margen de red, ritmo
 *  de reacción) y la física REAL resuelve las consecuencias — sin trampas
 *  de motor. Doctrina data-driven: cambiar un estilo = editar esta tabla.
 *  ---------------------------------------------------------------------
 *  · AI_STYLE_TUNE — kill-switch VIVO + topes globales:
 *      enabled: 0 → capa CH1 DORMIDA, el juego queda byte a byte como
 *      siempre (c06/c12 guardan todos los caminos nuevos con este flag).
 *      spinIntenRef  |ω| (rad/s) que satura el fallo de lectura de spin
 *      spinErrLado/Prof    tope de error de colocación por misread (m)
 *      spinBrushMax  tope del sesgo de brush por ωx mal leído (rad/s)
 *      tempoUmbral   caída de |v_horizontal| en un frame que cuenta como
 *                    cambio de ritmo / roce de cinta (m/s)
 *      tempoMargen   margen extra de colocación durante el tempo lag (m)
 *      arcadesPermitidos   ids de campeonato con reglas especiales donde
 *                    el perfil arcade es NATIVO; fuera de ellos se degrada
 *                    a allround (modos competitivos/estándar nunca ven arcade)
 *  · AI_STYLE_PROFILES — los cinco perfiles:
 *      looper   ofensivo con topspin y cruzadas profundas (brush bajo la
 *               cinta: netMargenAdd negativo, spin/depth altos)
 *      chopper  defensivo con cortadas: lee el spin mejor (0.92), margen
 *               de red holgado (+0.06 m), devolución larga y lenta (t 1.18)
 *      allround variación táctica de sidespin, ritmo y colocación (equilibrio)
 *      counter  golpe temprano (t 0.88) y ritmo tenso; el peor lector de
 *               spin de los cuatro competitivos (0.72) → vulnerable al
 *               sidespin pesado (el misread escala con |ω| total, y el
 *               sidespin entra en la estimación)
 *      arcade   caos de duelos locos / campeonatos con reglas especiales
 *               (flag arcade: el resolver de c12 lo degrada fuera de su casa)
 *  · AI_STYLE_CH1_MAPA — traducción determinista de los 12 estilos M5a
 *    (carrera/campeonatos/reto) a perfil CH1. null = legado.
 *  ===================================================================== */
const AI_STYLE_TUNE = {
  version: 1,
  enabled: 0,                       // ← KILL-SWITCH VIVO: 0 = legado byte a byte
  spinIntenRef: 32,
  spinErrLado: 0.14,
  spinErrProf: 0.09,
  spinBrushMax: 18,
  tempoUmbral: 1.0,
  tempoMargen: 0.10,
  arcadesPermitidos: ['locura'],
};

const AI_STYLE_PROFILES = {
  looper: { id: 'looper', es: 'LOOPER', en: 'LOOPER',
    spinRead: 0.78, tempoLag: 0.04, netMargenAdd: -0.02,
    depth: 1.12, spin: 1.35, t: 1.02, tx: 1.15,
    kinds: { smash: 1.15, dejada: 0.5, push: 0.6, bloqueo: 0.9 } },
  chopper: { id: 'chopper', es: 'CHOPPER', en: 'CHOPPER',
    spinRead: 0.92, tempoLag: 0.015, netMargenAdd: 0.06,
    depth: 1.05, spin: 1.25, t: 1.18, tx: 0.8,
    kinds: { smash: 0.35, dejada: 1.6, push: 1.8, bloqueo: 1.35 } },
  allround: { id: 'allround', es: 'ALL-ROUND', en: 'ALL-ROUND',
    spinRead: 0.90, tempoLag: 0.025, netMargenAdd: 0.01,
    depth: 1.0, spin: 1.0, t: 1.0, tx: 1.0,
    kinds: { smash: 1.0, dejada: 1.0, push: 1.0, bloqueo: 1.0 } },
  counter: { id: 'counter', es: 'CONTRA', en: 'COUNTER',
    spinRead: 0.72, tempoLag: 0.02, netMargenAdd: 0.0,
    depth: 0.92, spin: 0.9, t: 0.88, tx: 1.1,
    kinds: { smash: 0.9, dejada: 0.4, push: 0.8, bloqueo: 1.5 } },
  arcade: { id: 'arcade', es: 'ARCADE', en: 'ARCADE', arcade: true,
    spinRead: 0.60, tempoLag: 0.06, netMargenAdd: -0.01,
    depth: 1.2, spin: 1.5, t: 1.05, tx: 1.4,
    kinds: { smash: 1.5, dejada: 1.2, push: 0.9, bloqueo: 1.1 } },
};

const AI_STYLE_CH1_MAPA = {
  looper: 'looper', atacante: 'looper',
  chopero: 'chopper', defensivo: 'chopper', gigante: 'chopper',
  bloqueador: 'counter', dejadas: 'counter', veterano: 'counter',
  relampago: 'counter', nervioso: 'allround', allround: 'allround',
  clasico: null,
};

/** CH1 · ¿es el campeonato `id` una casa NATIVA del perfil arcade?
 *  (data-driven: la lista vive en AI_STYLE_TUNE.arcadesPermitidos). */
function estiloCH1PermiteArcade(id) {
  return AI_STYLE_TUNE.enabled === 1 &&
    !!id && AI_STYLE_TUNE.arcadesPermitidos.indexOf(id) >= 0;
}

// CH1 · gancho de QA (patrón __PP_ELO): los arneses leen la tabla viva.
try { if (typeof window !== 'undefined') window.__PP_ESTILOS_CH1 =
  { AI_STYLE_TUNE, AI_STYLE_PROFILES, AI_STYLE_CH1_MAPA, estiloCH1PermiteArcade }; } catch { }
'''

def main() -> None:
    txt = GAME.read_text(encoding='utf-8')
    if 'AI_STYLE_PROFILES' in txt:
        print('SKIP: game.html ya lleva el catálogo CH1')
        return
    n = txt.count(ANCLA)
    if n != 1:
        sys.exit(f'FALLO: ancla AI_PRESETS aparece {n} veces en game.html')
    txt = txt.replace(ANCLA, ANCLA + BLOQUE, 1)
    GAME.write_text(txt, encoding='utf-8')
    print('OK: catálogo CH1 insertado en game.html tras AI_PRESETS')

if __name__ == '__main__':
    main()
