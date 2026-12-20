#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
_avt5_sello3181_worklog.py — añade §195 (sello de parche 3.18.1-AVT5) al
worklog y actualiza la nota FIX de la pizarra AGENTES.md del clon dado.
Commitea quien llama.
Uso: python3 scripts/_avt5_sello3181_worklog.py <raiz_del_clon>
"""
import pathlib
import sys

CZ = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/cpp_fix')

S195 = '''## §195 · AVT5 · fase 324 · SELLO DE PARCHE 3.18.1-AVT5 — el casco seguía
sirviendo el game.html VIEJO (informe del dueño: «seguimos con el problema»)

- INFORME DEL DUEÑO (20-12, tras el deploy del fix §194): «seguimos con el
  problema de que ahora al entrar en jugar, la imagen se congela y nos saca
  fuera a la web. ESTO ES MUY GRAVE».
- DIAGNÓSTICO (descarte por emulación, el CDN ya servía el fix): la build
  ARREGLADA (60e4817 · golden 380ed12b) pasa LIMPIA en TODA la batería
  emulada — probe_confirma_rotura 2D (0 pageerrors) · probe_xr_match (VR
  fake, bucle vivo 88→873 frames, 0 errores) · probe_jugar_real NUEVA (el
  flujo REAL de la cartela: tile page:jugar del vestíbulo → menúClick →
  botón start → case 'start' completo con exitHall+switchMode+closeMenu ·
  salida enHall=false · LIMPIA) y la MISMA sonda con CPU THROTTLE ×6 (CDP,
  Quest-like: maquina.glb 13 MB descargada en 10.8 s SIN colgar el bucle) ·
  0 menciones del escudo del bucle. La única explicación consistente: el
  casco seguía corriendo el game.html VIEJO de su caché SW — red-primero
  con límite 8 s y no-store (sw.js:90): si el fetch de 3.3 MB no llega en
  8 s (WiFi del casco <0.4 MB/s), cae SIEMPRE a la copia cacheada VIEJA y
  el cache.put no se ejecuta jamás; y como el CACHE del SW no cambió, esa
  copia vieja no se renueva NUNCA. El badge además es idéntico en ambas
  builds (V3.18.0-AVT5): el dueño no podía saber qué build corría.
- CURA DETERMINISTA (scripts/_avt5_fix_sello_3181.py, patrón _avt5_sello
  §193 — bump_version retirado §174): sello de parche 3.18.1-AVT5 — los 6
  sellos físicos parcheados QUIRÚRGICAMENTE (c00 const VERSION · badge
  verBadge del monolito · sw.js CACHE → crazypp-v3.18.1-AVT5 · hub
  descargas 3×sello+3×tag · PAGES-VERSION repo · espejos src c00/03_body) y
  el COMENTARIO HISTÓRICO del fix (game.html «Rotura del dueño
  (3.18.0-AVT5…)») INTACTO — la rotura FUE en 3.18.0. node --check OK.
  Regolden → golden 0f788a96 (3,351,505 B, +0 bytes de lógica). La clave:
  el CACHE NUEVO borra la caché vieja en activate y el SHELL PRECACHEA el
  game.html ARREGLADO en el install — el fix llega al casco INCLUSO con la
  red muerta (la copia de respaldo de redPrimero ya es la buena), y el
  badge V3.18.1-AVT5 deja VER qué build corre.
- SANITY post-sello: probe_confirma_rotura SELLO-3181 verde (partido en
  marcha, 0 pageerrors). Física intocada (2cefe047). Sin --release: los
  4 ZIPs de v3.18.0-AVT5 quedan vigentes (nota: el ZIP COMPLETO lleva el
  game.html roto — regenerar en la próxima emisión de sello del
  integrador). VERIFICACIÓN DEL DUEÑO: abrir el juego y mirar el BADGE —
  V3.18.1-AVT5 = build arreglada; si aún dijera V3.18.0-AVT5, una pasada
  por actualizar.html (borra SW+cachés) la fuerza.
'''


def main() -> None:
    wl = CZ / 'worklog.md'
    t = wl.read_text(encoding='utf-8')
    assert '## §195 · AVT5 · fase 324' not in t, '§195 ya está en el worklog'
    assert '## §194 · AVT5 · fase 324' in t, '§194 no encontrada — clon equivocado'
    wl.write_text(t.rstrip('\n') + '\n\n' + S195, encoding='utf-8')

    ag = CZ / 'AGENTES.md'
    a = ag.read_text(encoding='utf-8')
    MARCA = ('física intocada (2cefe047). PUSH main + DEPLOY pages PENDIENTES DEL\n'
             'GIT_TOKEN del dueño (sandbox reciclado).')
    assert MARCA in a, 'marca FIX §194 no encontrada en la pizarra'
    CIERRE = (MARCA + '''
SEGUIMIENTO §195 (20-12 · «seguimos con el problema»): la build arreglada
pasó LIMPIA en toda la batería emulada (2D · VR fake · cartela real ·
CPU ×6) → el casco seguía sirviendo el game.html VIEJO de su caché SW
(red-primero 8 s no-store: con WiFi lenta cae SIEMPRE a la copia vieja y
el CACHE no cambió, así que nunca se renovaba; badge idéntico en ambas
builds). Sello de parche 3.18.1-AVT5 (_avt5_fix_sello_3181.py): CACHE
nuevo crazypp-v3.18.1-AVT5 borra la caché vieja en activate y PRECACHEA
el game.html arreglado (SHELL) — el fix llega al casco incluso sin red ·
golden 0f788a96 (3,351,505 B) · badge del visor pasa a V3.18.1-AVT5 en la
primera carga (= build arreglada; si no cambia, actualizar.html la
fuerza). Física intocada (2cefe047).''')
    a = a.replace(MARCA, CIERRE)
    assert 'SEGUIMIENTO §195' in a
    ag.write_text(a, encoding='utf-8')
    print('worklog §195 + pizarra SEGUIMIENTO OK')


if __name__ == '__main__':
    main()
