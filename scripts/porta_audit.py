#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""PORT AUDIT1+AUDIT2 al árbol fuente reconstruido (99b15c22).
Los cambios viven SOLO en el game.html desplegado (la fuente de la otra
sesión no se pusheó) — este script los aplica a los módulos src canónicos.
Después: build_game.py --escribir + comparación byte-exacto contra el tip
de pages (reescrituras invertidas) → garantía de reconstrucción fiel."""
import os, sys, shutil

RAIZ = '/home/z/my-project/prod-repo'
WT = '/home/z/my-project/pages-wt'

def parcha(path, viejo, nuevo, etiqueta):
    p = os.path.join(RAIZ, path)
    txt = open(p, encoding='utf-8').read()
    n = txt.count(viejo)
    if n != 1:
        sys.exit(f'✗ [{etiqueta}] {path}: patrón {n} veces (esperaba 1)')
    open(p, 'w', encoding='utf-8').write(txt.replace(viejo, nuevo))
    print(f'· [{etiqueta}] {path} OK')

# ── 1 · c11 · precarga bajo el telón al arrancar campeonato ──
parcha('src/game/core/c11_champloader.js',
'''      return;
    }
    this.leaveAll();
    this.activeId = id;''',
'''      return;
    }
    // AUDIT1 · PRECARGA REAL BAJO EL TELÓN (el dueño: «que todo esté
    // montado antes de empezar las partidas» — auditado en vivo, la BSO
    // del campeonato decodificaba a mitad de partido (+7,5 s del arranque)
    // y las voces de poder caían en los primeros rallies con hitches de
    // ~0,5 s). El módulo ya publicó __PP_ARCADE_DATA (init en preload):
    // la BSO se descarga AQUÍ y el arsenal de superpoderes se precalienta
    // mientras el telón tapa; una sola descarga por fichero (cachés
    // federadas megáfono/selector).
    try {
      if (g.audio && typeof g.audio._loadArcMusic === 'function') g.audio._loadArcMusic();
    } catch (ePA0) { /* */ }
    try { if (typeof g._megaPrewarm === 'function') g._megaPrewarm(); } catch (ePA1) { /* */ }
    try { if (typeof g._vozSelPrewarm === 'function') g._vozSelPrewarm(); } catch (ePA2) { /* */ }
    try { if (typeof g._arconoPrecalentar === 'function') g._arconoPrecalentar(); } catch (ePA3) { /* */ }
    this.leaveAll();
    this.activeId = id;''',
'1 c11 telón')

# ── 2 · c12 cambiarModo · precarga bajo el velo ──
parcha('src/game/core/c12_pingponggame.js',
'''      try {
        this._switchModeCuerpo(mode);
      } finally {
        try { CARGA.cierraAuto(500); } catch (eVeloC) { /* */ }
      }''',
'''      try {
        this._switchModeCuerpo(mode);
        // AUDIT1 · PRECARGA REAL BAJO EL VELO (lo que el dueño siempre
        // entendió que hacía la pantalla de carga y NO hacía: el velo era
        // solo cosmético — auditado en vivo, el arsenal caía a mitad de
        // partido). El bucle sigue detrás del negro y el cierre estable
        // RETIENE el velo mientras los decodes tiren (frames >120 ms
        // reinician la cuenta de estabilidad, MAX_ESPERA 6 s de techo).
        try { this._megaPrewarm(); } catch (ePW0) { /* */ }
        try { this._vozSelPrewarm(); } catch (ePW1) { /* */ }
        try { this._arconoPrecalentar(); } catch (ePW2) { /* */ }
      } finally {
        try { CARGA.cierraAuto(500); } catch (eVeloC) { /* */ }
      }''',
'2 c12 velo')

# ── 3 · c12 _vozSelPrewarm · federación de cachés (selector → megáfono) ──
parcha('src/game/core/c12_pingponggame.js',
'''        fetch(fuente)
          .then((r2) => r2.arrayBuffer())
          .then((ab) => A.ctx.decodeAudioData(ab))
          .then((buf) => { entry.buf = buf; entry.busy = false; })
          .catch(() => { entry.busy = false; entry.failed = true; });''',
'''        fetch(fuente)
          .then((r2) => r2.arrayBuffer())
          .then((ab) => A.ctx.decodeAudioData(ab))
          .then((buf) => {
            entry.buf = buf; entry.busy = false;
            // AUDIT1 · FEDERACIÓN de cachés: el MISMO fichero lo comparten
            // la voz del selector (sel_<id>) y la voz del megáfono (<id>) —
            // antes cada mapa lo descargaba y decodificaba POR SU CUENTA
            // (el auditivo en vivo vio poder_31..57.mp3 descargados DOS
            // veces: hitches de ~0,5 s repartidos por la partida). Quien
            // llega primero alimenta AL MAPA HERMANO si su hueco está libre.
            try {
              const ex = A._megaVozBuf[key];
              if (!ex || (!ex.buf && !ex.busy)) A._megaVozBuf[key] = entry;
            } catch (eF) { /* nunca rompe */ }
          })
          .catch(() => { entry.busy = false; entry.failed = true; });''',
'3 c12 fed selector')

# ── 4 · c12 _megaVozPrecalentar · federación (megáfono → selector) ──
parcha('src/game/core/c12_pingponggame.js',
'''        .then((buf) => { entry.buf = buf; entry.busy = false; })
        .catch(() => { entry.busy = false; entry.failed = true; });
    } catch { /* el audio NUNCA rompe el bucle del juego */ }''',
'''        .then((buf) => {
          entry.buf = buf; entry.busy = false;
          // AUDIT1 · FEDERACIÓN (espejo de _vozSelPrewarm): el buffer del
          // megáfono alimenta también la voz del selector — un solo fetch
          // y un solo decode por fichero de voz, en ambos idiomas.
          try {
            const ex = A._megaVozBuf['sel_' + key];
            if (!ex || (!ex.buf && !ex.busy)) A._megaVozBuf['sel_' + key] = entry;
          } catch (eF2) { /* nunca rompe */ }
        })
        .catch(() => { entry.busy = false; entry.failed = true; });
    } catch { /* el audio NUNCA rompe el bucle del juego */ }''',
'4 c12 fed megáfono')

# ── 5 · c14 · icono de carga a 2,15 m (petición del dueño AUDIT1) ──
parcha('src/game/core/c14_carga.js',
'''    plano.position.z = -0.55;''',
'''    // AUDIT1 · el dueño: «el icono está pegado a la cara, debería estar
    // metro y medio o dos más alejado de la cabeza» — era 0,55 m (a un
    // palmo del visor); 2,15 m = 0,55 + 1,60 de más, zona cómoda del HUD.
    plano.position.z = -2.15;''',
'5 c14 icono')

# ── 6 · audio_engine.js desplegado (AUDIT1 ducha + AUDIT2 rallyQ) → src ──
shutil.copy('/tmp/audio_engine_deployed.js',
            os.path.join(RAIZ, 'src/game/modules/audio_engine.js'))
print('· [6] src/game/modules/audio_engine.js ← tip desplegado OK')

print('PORTA_AUDIT COMPLETO')
