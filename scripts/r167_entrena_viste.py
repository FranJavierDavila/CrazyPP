#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r167 · LA CARTELA DE ENTRENAMIENTO SE VESTE (encargo del dueño):
- La cartela Entrena recibe SU RECURSO GRÁFICO propio (el arte de
  entrenamiento que ya vivía en la cartela Jugar) y DEBAJO los 6 BOTONES
  del entrenamiento.zip del dueño, con los NOMBRES DE LOS ORIGINALES
  (a_dir/a_alt/a_spin/a_saq/a_rit + semana_t) y los IDS ORIGINALES del
  hub de entrenamiento (trv3:area:dir/alt/spin/saque/rit + trv3:semana):
  el despachador trv3 del módulo __PP_TRAIN los entiende desde cualquier
  página — las áreas navegan a su página y el reto semanal lanza el modo.
- El tick admite recursos ESTÁTICOS: si la selección actual no existe en
  el imgs del recurso de esta cartela, cae a defecto (el recurso propio
  de Entrena vive aunque _uiJugarSel venga de Jugar).
- semana_t entra en las tablas T() de c00 (es/en — valores del módulo
  r118: «RETO DE LA SEMANA» / «WEEKLY CHALLENGE»)."""
import sys

F_C00 = '/home/z/my-project/src/game/core/c00_pre_three.js'
F_C02 = '/home/z/my-project/src/game/core/c02_cfg_escena.js'
F_C12 = '/home/z/my-project/src/game/core/c12_pingponggame.js'

P_C00 = [
    ("""    a_dir: 'DIRECCIÓN', a_alt: 'ALTURA', a_spin: 'EFECTO',
    a_saq: 'SAQUE', a_rit: 'RITMO',""",
     """    a_dir: 'DIRECCIÓN', a_alt: 'ALTURA', a_spin: 'EFECTO',
    a_saq: 'SAQUE', a_rit: 'RITMO',
    semana_t: 'RETO DE LA SEMANA',   // r167 · cartela Entrena (valor r118)""", 1),
    ("""    a_dir: 'Direction', a_alt: 'Height', a_spin: 'Spin',
    a_saq: 'Serve', a_rit: 'Rhythm',""",
     """    a_dir: 'Direction', a_alt: 'Height', a_spin: 'Spin',
    a_saq: 'Serve', a_rit: 'Rhythm',
    semana_t: 'WEEKLY CHALLENGE',   // r167 · cartela Entrena (valor r118)""", 1),
]

P_C02 = [
    ("""        Entrena: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_entrena',
          atras: { x: 44, y: 40, d: 66, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
        },""",
     """        Entrena: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_entrena',
          // r167 · RECURSO PROPIO del apartado (el arte de entrenamiento
          // que ya vivía en la cartela Jugar) + DEBAJO los 6 BOTONES del
          // entrenamiento.zip del dueño, con los NOMBRES DE LOS
          // ORIGINALES y los IDS ORIGINALES del hub (trv3:area:* navegan
          // a su área; trv3:semana lanza el reto — módulo __PP_TRAIN).
          // Rejilla 2×3 de 600×150 (mismas filas que la cartela Jugar:
          // y 830/996/1162, x 128/744).
          recurso: { x: 116, y: 170, w: 1240, h: 620,
            imgs: { defecto: 'Jugar/entrenamiento.png' },
            defecto: 'defecto', vaiven: 14 },
          botones: [
            { id: 'trv3:area:dir', img: 'Entrena/btn_direccion', x: 128, y: 830, w: 600, h: 150,
              etiquetaKey: 'a_dir', tx: 150, f: 40 },
            { id: 'trv3:area:alt', img: 'Entrena/btn_altura', x: 744, y: 830, w: 600, h: 150,
              etiquetaKey: 'a_alt', tx: 150, f: 40 },
            { id: 'trv3:area:spin', img: 'Entrena/btn_efecto', x: 128, y: 996, w: 600, h: 150,
              etiquetaKey: 'a_spin', tx: 150, f: 40 },
            { id: 'trv3:area:saque', img: 'Entrena/btn_saque', x: 744, y: 996, w: 600, h: 150,
              etiquetaKey: 'a_saq', tx: 150, f: 40 },
            { id: 'trv3:area:rit', img: 'Entrena/btn_ritmo', x: 128, y: 1162, w: 600, h: 150,
              etiquetaKey: 'a_rit', tx: 150, f: 40 },
            { id: 'trv3:semana', img: 'Entrena/btn_reto_semanal', x: 744, y: 1162, w: 600, h: 150,
              etiquetaKey: 'semana_t', tx: 150, f: 40 },
          ],
          atras: { x: 44, y: 40, d: 66, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
        },""", 1),
]

P_C12 = [
    ("""      if (!this._uiJugarSel) this._uiJugarSel = R.defecto;
      const texIn = this._uiVivaTex(base + this._uiK(R.imgs[this._uiJugarSel]));""",
     """      if (!this._uiJugarSel) this._uiJugarSel = R.defecto;
      // r167 · RECURSO ESTÁTICO (cartela Entrena): la selección puede
      // venir de la cartela Jugar (_uiJugarSel='start') y este recurso
      // no la tiene — cae a su imagen defecto (1 recurso a la vez igual).
      const selR = R.imgs[this._uiJugarSel] ? this._uiJugarSel : R.defecto;
      const texIn = this._uiVivaTex(base + this._uiK(R.imgs[selR]));""", 1),
]

mal = []
for ruta, parches in ((F_C00, P_C00), (F_C02, P_C02), (F_C12, P_C12)):
    with open(ruta, 'r', encoding='utf-8') as fh:
        S = fh.read()
    for i, (old, new, nn) in enumerate(parches):
        cc = S.count(old)
        if cc != nn:
            mal.append((ruta.split('/')[-1], i, old[:60], cc, nn))
            continue
        S = S.replace(old, new)
    with open(ruta, 'w', encoding='utf-8') as fh:
        fh.write(S)
if mal:
    for f, i, o, cc, nn in mal:
        print(f'✗ {f} parche {i} «{o}…»: {cc} (esperaba {nn})')
    sys.exit(1)
print('✓ c00 + c02 + c12 parcheados (r167)')
