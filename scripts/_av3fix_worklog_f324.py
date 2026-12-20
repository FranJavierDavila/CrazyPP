#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
_av3fix_worklog_f324.py — registra el §196 del worklog (FIX rival de
campeonato + sello de parche 3.18.2-AVT5) y la nota de la pizarra
AGENTES.md. Determinista: aserciones de presencia/ausencia antes de escribir.

Uso: python3 scripts/_av3fix_worklog_f324.py <raiz_del_clon>
"""
import pathlib
import sys

RAIZ = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/cpp_fix')
WORKLOG = RAIZ / 'worklog.md'
PIZARRA = RAIZ / 'AGENTES.md'

SECCION = '''

## §196 · AVT5 · fase 324 · FIX «los campeonatos muestran al rival MÁQUINA
como avatar 3D» + sello de parche 3.18.2-AVT5

- INFORME DEL DUEÑO (20-12, sobre 3.18.1-AVT5 en producción): «los
  campeonatos siguen mostrando en las partidas al rival Máquina como avatar
  3d, cuando cada campeonato usa su propio avatar 3d, En Locura usa a Clown,
  en Magia a wizard y en Oeste a Forajido. debes corregirlo para que
  aparezcan los rivales IA correspondientes».
- CAUSA RAÍZ 1 · LECTURAS MUERTAS (probada leyendo el monolito): el acceso
  «this.champs.active.man» es INVÁLIDO — champs.active es el GETTER
  BOOLEANO (!!activeId, constructor ChampLoader c12) y NO expone el
  campeonato: el manifest vive en champLoader.entries (patrón r97 del
  propio núcleo: entries.find(x => x.id === activeId).manifest — así lo
  usan __PP_CHAMP_PERS r97 y __PP_CHAMP_ARC PAL1). El espec AVT5 (fase
  323) y el fix 324 escribieron 5 lecturas con ese acceso muerto (11
  menciones): paso 8 del tick del avatar (idT → SIEMPRE 'player') ·
  _avRivalId (fallback → SIEMPRE '') · _rivStyleCalc · _champReglasLocas ·
  _estiloFisicoActivo · _estiloActivo (personalidad/estilo/powers del
  rival del champ en silencio muertos desde entonces). Con rid='' el paso
  9 caía a «LS usuario || MÁQUINA» → el rival IA salía MÁQUINA en todos
  los campeonatos. Los probes de fase 324 NO lo vieron: _avRivalId se
  probó con el id EN MANO (mapa directo ✓) y el probe de partido real no
  activaba campeonato.
- CAUSA RAÍZ 2 · CARRERA DE CARGA del paso 9 (probada con instrumentación
  in situ, __cslog): _avCargarSkin se lanzaba EN CADA FRAME mientras
  skinId≠tgt — cada llamada hace ++_skinSeq y el guard del bind callback
  (seq !== ctrl._skinSeq) DESCARTABA el bind del fetch anterior → el skin
  NUNCA se montaba (0 bindOK / 0 errores en 11 llamadas) — ni el del champ
  NI el del LS usuario: el paso 9 es nuevo de fase 323 y JAMÁS funcionó
  (el estado estable visible era la autocuración a Máquina). La carga
  directa fuera del tick (diag_carga_clown, sin partido) sí montaba
  clown.glb — discrimina la carrera del GLB.
- FIX (scripts/av3_fix_rival_champ.py, 12 parches con ancla ÚNICA y
  aserción ×1): (1) helper NUEVO _champManActivo() = entries.find por
  activeId (patrón r97); (2) las 5 lecturas muertas reescritas al helper;
  (3) alias EXACTOS en AVATAR_IDENTIDADES (forajido≡outlaw · zombi≡zombie ·
  halloween_rival≡ZOMBI — MISMO personaje del catálogo v2, colores ya
  medidos; astro/ZETA-7 sin medición → setIdentidad cae a player, seguro);
  (4) guard de carga ÚNICA _skinReq en el paso 9 (no relanzar mientras hay
  una en vuelo del MISMO skin) + limpieza en bindOK/fetchErr/parseErr
  (reintento si falla). node --check módulo OK. Física intocada (2cefe047
  ×2 copias). GOLDEN 80cec278 (3,352,962 B) tras el regolden del sello.
- PROBES: probe_rival_champ.py NUEVO — flujo REAL de campeonato
  (champs.launch cauce real + partido __pp2DPlay + rules.startMatch):
  Locura→clown · Magia→wizard · Oeste→forajido MONTADOS (skinId real tras
  el bind, espera condicional), el champ MANDA sobre pp_avatar_skin (LS
  female puesto a propósito), sin champ LS usuario/serie intactos, 0
  pageerrors — y la MISMA sonda sobre la build de producción 0f788a96
  reprodujo la rotura (skinId maquina en los 3 champs) ANTES del fix ·
  probe_contratos_fix PASS (mapa de identidades vivos: clown/wizard→sí
  mismo, outlaw→forajido, zombie→zombi, halloween_rival→zombi,
  estacion_orbital_rival→astro) · probe_confirma_rotura sin errores ·
  _rivStyleCalc del Oeste revive (zIdle 0.16 · bias 0.09 · celeb 1) y
  _estiloActivo devuelve 'atacante' (herencia M5a de vuelta).
- CURA DE ENTREGA (lección §195): sello de parche 3.18.2-AVT5
  (scripts/_avt5_fix_sello_3182.py, patrón _avt5_fix_sello_3181 §195 / §193)
  — 6 sellos físicos (c00 const VERSION · badge verBadge del monolito ·
  sw.js CACHE → crazypp-v3.18.2-AVT5 · hub descargas 3×sello+3×tag
  v3182-avt5 · PAGES-VERSION repo · espejos src c00/03_body), comentario
  histórico del fix 3.18.0 INTACTO. El CACHE nuevo borra la caché vieja en
  activate y el SHELL PRECACHEA el game.html arreglado en install: el fix
  llega al casco INCLUSO SIN RED (game.html red-primero 8 s con WiFi lenta
  cae a la copia precacheada BUENA). node --check OK · regolden golden
  80cec278 (3,352,962 B) · badge del visor V3.18.2-AVT5 = build con el
  rival de campeonato arreglado.
- SIN --release (norma §3): los 4 ZIPs de v3.18.0-AVT5 quedan viejos
  (además el COMPLETO lleva el game.html roto de 3.18.0 — regenerar en la
  próxima emisión de sello del integrador). VERIFICACIÓN DEL DUEÑO: abrir
  el juego y mirar el BADGE (V3.18.2-AVT5) y entrar en el Campeonato de la
  Locura → el rival debe verse el CLOWN en 3D (Magia → WIZARD · Oeste →
  FORAJIDO · Halloween → ZOMBI · Estación → ASTRO).
'''

NOTA_PIZARRA = '''
FIX §196 (fase 324 · «los campeonatos muestran al rival MÁQUINA como
avatar 3D» sobre 3.18.1-AVT5): causa doble — (1) champs.active es el
GETTER BOOLEANO (¡.man nunca existió!): 5 lecturas muertas (11 menciones)
reescritas al patrón r97 entries.find por activeId vía helper NUEVO
_champManActivo() · (2) CARRERA del paso 9: _avCargarSkin cada frame
invalidaba el bind anterior (guard seq) → el skin NUNCA se montaba (ni
champ ni LS) → guard de carga única _skinReq + limpieza en
bindOK/fetchErr/parseErr. Alias exactos en AVATAR_IDENTIDADES
(forajido≡outlaw · zombi≡zombie · halloween_rival≡ZOMBI). Sello de parche
3.18.2-AVT5 (_avt5_fix_sello_3182.py, lección §195): CACHE nuevo borra la
caché vieja y precachea el game.html arreglado — llega al casco incluso
sin red · golden 80cec278 (3,352,962 B) · probe_rival_champ.py NUEVO:
Locura→clown · Magia→wizard · Oeste→forajido MONTADOS en partido real ·
física intocada (2cefe047).
'''


def main():
    wl = WORKLOG.read_text(encoding='utf-8')
    assert '## §196' not in wl, '§196 ya existe en el worklog — abortado'
    assert wl.rstrip().endswith('fuerza.'), \
        'el worklog no acaba donde se esperaba (§195) — revisar'
    WORKLOG.write_text(wl.rstrip() + SECCION, encoding='utf-8')
    print(f'worklog: §196 añadido (+{len(SECCION):,} B)')

    pz = PIZARRA.read_text(encoding='utf-8')
    assert 'FIX §196' not in pz, 'pizarra ya tiene la nota §196 — abortado'
    MARCA = 'Si tu tema ya aparece como `trabajando` de otro agente:'
    assert MARCA in pz, 'pizarra: marca final no encontrada'
    PIZARRA.write_text(
        pz.replace(MARCA, NOTA_PIZARRA.strip() + '\n\n' + MARCA, 1),
        encoding='utf-8')
    print('pizarra: nota §196 añadida antes del pie')
    print('WORKLOG Y PIZARRA ACTUALIZADOS')


if __name__ == '__main__':
    main()
