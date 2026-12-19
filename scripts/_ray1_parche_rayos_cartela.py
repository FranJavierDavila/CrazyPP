#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
_ray1_parche_rayos_cartela.py — FASE 322 · RAY1 · LOS RAYOS DE LOS MANDOS
MUEREN CON LA CARTELA DEL FIN (informe del dueño desde el Campeonato de la
Locura: «dichos rayos no desaparecen y al entrar en por ejemplo el juego
siguen presentes»).

Mecanismo reproducido (probe_ray1_live.py sobre el árbol sin parche):
con el panel del fin abierto el láser es SIEMPRE visible (FIN6, diseño).
Al pulsar fin:sig el partido reanuda, el gate del update deja de correr
updateMenu (menuOpen/inHall/_arconoOn/finPanelVivo todos falsos) y el
último estado de los haces quedaba CONGELADO en visible=true durante TODO
el partido siguiente — nada los volvía a apagar.

Patrón §313/§318/§183/§321 (DOBLE PISTA, script reproducible con anclas
únicas): aplica el MISMO conjunto de parches a las DOS copias vivas:
  · src/game/core/c12_pingponggame.js   (espejo fuente)
  · public/game.html                    (monolito — contiene el mismo texto)
El ancla DEBE aparecer EXACTAMENTE una vez en cada fichero; si no, el
script ABORTA sin escribir nada.

Qué añade (cuatro cierres + garantía, sin tocar física/red/motor):
  P1 · cierraBanner (finBannerClick 'menu'/'sig'): los haces y cursores se
       apagan CON el banner (ocultación explícita en la ruta que usó el
       dueño).
  P2 · autocierra por fotograma (partido reanudado con el banner abierto,
       p.ej. mstart del anfitrión online): los haces se apagan AQUÍ.
  P3 · _higieneRestos: la retirada del fin deja los haces sanos también.
  P4 · BARRIDO DEFENSIVO por fotograma (garantía anti-hielo): si hay
       sesión XR y NINGUNA UI viva (menú/salón/Arcano/panel del fin), los
       haces, cursores y anillos de mesa se apagan en el mismo frame —
       cualquier ruta presente o futura se autocura en ≤16 ms. Coste nulo:
       bucles indexados, sólo escrituras de .visible, CERO asignaciones
       (norma Quest de camino caliente).

Tras el parche: node --check del c12 y REGOLDEN (scripts/refresca_golden.py
→ src/game/GOLDEN_SHA256.txt + VERSION.json golden/tamano con el SHA REAL
del artefacto parcheado — el sello NO cambia, es territorio del integrador).

Uso:  python3 scripts/_ray1_parche_rayos_cartela.py
"""
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
C12 = RAIZ / 'src/game/core/c12_pingponggame.js'
MONO = RAIZ / 'public/game.html'

# ---------------------------------------------------------------- parches --
# Cada parche: (nombre, ancla, reemplazo). Unicidad ×1 verificada en ambos
# ficheros antes de escribir.

HACES_R1 = (
    'for (let hR1 = 0; hR1 < this.menuLines.length; hR1++) {\n'
    '        this.menuLines[hR1].visible = false;\n'
    '      }\n'
    '      for (let hR1 = 0; hR1 < this.menuDots.length; hR1++) {\n'
    '        this.menuDots[hR1].visible = false;\n'
    '      }')

PARCHES = [
    # P1 · cierraBanner (finBannerClick — la ruta del informe del dueño)
    ('P1·cierraBanner',
     '    const cierraBanner = () => {\n'
     '      this.fanfareBanner.mode = \'fanf\';\n'
     '      this.fanfareBanner.rects = [];\n'
     '      this.fanfareBanner.datos = null;\n'
     '      this.fanfareBanner.group.visible = false;\n'
     '      this._sbRestauraFin();   // FIN7: el marcador de mesa vuelve\n'
     '    };',
     '    const cierraBanner = () => {\n'
     '      this.fanfareBanner.mode = \'fanf\';\n'
     '      this.fanfareBanner.rects = [];\n'
     '      this.fanfareBanner.datos = null;\n'
     '      this.fanfareBanner.group.visible = false;\n'
     '      // RAY1 (fase 322) · los haces de los mandos mueren CON el\n'
     '      // banner: al cerrar deja de correr updateMenu (gate del update)\n'
     '      // y el último finAct los dejaba encendidos y CONGELADOS en el\n'
     '      // partido siguiente (informe del dueño desde el Campeonato de\n'
     '      // la Locura). Escrituras planas, cero asignaciones.\n'
     '      ' + HACES_R1 + '\n'
     '      this._sbRestauraFin();   // FIN7: el marcador de mesa vuelve\n'
     '    };'),

    # P2 · autocierra por fotograma (reanudación con banner abierto)
    ('P2·autocierra',
     '      if (this.rules.state !== \'over\') {\n'
     '        this.fanfareBanner.group.visible = false;\n'
     '        this._sbRestauraFin();   // FIN7: el marcador de mesa vuelve\n'
     '      } else if (this.fanfareBanner.mode &&',
     '      if (this.rules.state !== \'over\') {\n'
     '        this.fanfareBanner.group.visible = false;\n'
     '        // RAY1 (fase 322) · el autocierra por fotograma (partido\n'
     '        // reanudado con el banner abierto — p.ej. el mstart del\n'
     '        // anfitrión online) también deja de correr updateMenu: los\n'
     '        // haces se apagan AQUÍ, nunca quedan congelados.\n'
     '        for (let hR1 = 0; hR1 < this.menuLines.length; hR1++) {\n'
     '          this.menuLines[hR1].visible = false;\n'
     '        }\n'
     '        for (let hR1 = 0; hR1 < this.menuDots.length; hR1++) {\n'
     '          this.menuDots[hR1].visible = false;\n'
     '        }\n'
     '        this._sbRestauraFin();   // FIN7: el marcador de mesa vuelve\n'
     '      } else if (this.fanfareBanner.mode &&'),

    # P3 · _higieneRestos (retirada del fin con todo sano)
    ('P3·higiene',
     '      if (this.fanfareBanner && this.fanfareBanner.group) {\n'
     '        this.fanfareBanner.group.visible = false;\n'
     '        this.fanfareBanner.group.scale.setScalar(1);\n'
     '      }\n'
     '      this.fanfareT = 0;\n'
     '      this.fanfareWin = false;',
     '      if (this.fanfareBanner && this.fanfareBanner.group) {\n'
     '        this.fanfareBanner.group.visible = false;\n'
     '        this.fanfareBanner.group.scale.setScalar(1);\n'
     '      }\n'
     '      // RAY1 (fase 322) · la higiene de restos también recoge los\n'
     '      // haces: cualquier ruta de retirada del fin deja el estado sano.\n'
     '      for (let hR1 = 0; hR1 < (this.menuLines || []).length; hR1++) {\n'
     '        this.menuLines[hR1].visible = false;\n'
     '      }\n'
     '      for (let hR1 = 0; hR1 < (this.menuDots || []).length; hR1++) {\n'
     '        this.menuDots[hR1].visible = false;\n'
     '      }\n'
     '      this.fanfareT = 0;\n'
     '      this.fanfareWin = false;'),

    # P4 · barrido defensivo del gate (garantía anti-hielo, coste nulo)
    ('P4·barrido-gate',
     '    if (presenting && (this.menuOpen || this.inHall || this._arconoOn ||\n'
     '        finPanelVivo)) {\n'
     '      this.updateMenu(dt);   // r87: dt para el pulso del medallón\n'
     '    }',
     '    if (presenting && (this.menuOpen || this.inHall || this._arconoOn ||\n'
     '        finPanelVivo)) {\n'
     '      this.updateMenu(dt);   // r87: dt para el pulso del medallón\n'
     '    } else if (presenting) {\n'
     '      // RAY1 (fase 322) · BARRIDO DEFENSIVO (garantía anti-hielo):\n'
     '      // sin UI viva ningún haz puede quedar encendido — el gate de\n'
     '      // arriba deja de correr updateMenu durante el partido y CUALQUIER\n'
     '      // ruta que cierre la cartela sin apagar los haces los congelaba\n'
     '      // encendidos hasta el fin de los tiempos (informe del dueño: los\n'
     '      // rayos de la cartela de victoria/derrota persistían en el\n'
     '      // partido siguiente de campeonato). Coste nulo en el camino\n'
     '      // caliente: bucles indexados, sólo escrituras de .visible, CERO\n'
     '      // asignaciones (norma Quest).\n'
     '      for (let hR1 = 0; hR1 < this.menuLines.length; hR1++) {\n'
     '        if (this.menuLines[hR1].visible) {\n'
     '          this.menuLines[hR1].visible = false;\n'
     '        }\n'
     '      }\n'
     '      for (let hR1 = 0; hR1 < this.menuDots.length; hR1++) {\n'
     '        if (this.menuDots[hR1].visible) {\n'
     '          this.menuDots[hR1].visible = false;\n'
     '        }\n'
     '      }\n'
     '      const anillosR1 = this._mesaRings;\n'
     '      if (anillosR1) {\n'
     '        for (let hR1 = 0; hR1 < anillosR1.length; hR1++) {\n'
     '          const anilloR1 = anillosR1[hR1];\n'
     '          if (anilloR1 && anilloR1.visible) anilloR1.visible = false;\n'
     '        }\n'
     '      }\n'
     '    }'),
]

DESTINOS = [C12, MONO]


def aplicar(nombre_fich, texto):
    n_aplicados = 0
    for (nombre, ancla, reemplazo) in PARCHES:
        n = texto.count(ancla)
        if n != 1:
            raise SystemExit('✗ %s · ancla %s aparece %d veces (esperado 1)'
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
    r = subprocess.run(['node', '--check', str(C12)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('✗ node --check c12:\n%s' % r.stderr[:800])
    resumen.append('node --check c12 ✓')

    # regolden canónico (GOLDEN_SHA256.txt + VERSION.json golden/tamano)
    r = subprocess.run(['python3', str(RAIZ / 'scripts' /
                                        'refresca_golden.py')],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('✗ refresca_golden:\n%s%s'
                         % (r.stdout[:400], r.stderr[:400]))
    resumen.append(r.stdout.strip())

    print('✓ RAY1 parche aplicado:')
    for linea in resumen:
        print('  · ' + linea)
    return 0


if __name__ == '__main__':
    sys.exit(main())
