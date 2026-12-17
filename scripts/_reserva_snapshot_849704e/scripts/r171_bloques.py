#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r171 · reemplaza _uiEscaleraBloques (líneas 5002..5141 del c12) por la
versión de ARCO COMPLETO con textos legibles: bloques 2048×256 a escala
1.04 (~2129×266, aspecto 8:1 intacto) encajados al span de las 3 panelas
con solape del margen transparente (29 px del arte), lista de rivales en
UNA LÍNEA POR RIVAL a fs ~31 lienzo (vs 21 de r170) y botón/tapas/victoria
a la geometría medida del arte escalada."""

F, A, B = ('src/game/core/c12_pingponggame.js', 5002, 5141)

NUEVO = '''  /** r170/r171 · LOS 5 BLOQUES DE LA ESCALERA (encargo del dueño):
   *  bloques largos y horizontales (arte 2048×256, aspecto 8:1 INTACTO)
   *  encajados al SPAN de las 3 panelas (arco completo — «casi el doble
   *  de tamaño»: los textos de los rivales se leen SIN dificultad).
   *  Geometría r171: escala s=1.04 → bloque 2129.6×266.2, solape del
   *  margen transparente del arte (visible y 29-224) en cada costura,
   *  cinco filas de y 158 a ~1380 bajo el título del arco. Estados vivos
   *  del pp_carrera_v1:
   *   · abierta (tu división o escalera coronada) → arte _open + botón
   *     JUGAR (btn_play/_on con el rótulo T('esc_jugar') sobreimpreso y
   *     centrado) — al pulsar lanza el duelo con el primer rival
   *     pendiente (esc:play:<i> del despachador).
   *   · superada (pre-corona) → arte _close + rosetón icono_victoria
   *     EXACTO sobre el candado (1873,160): se ve superada, no se juega.
   *   · bloqueada (aún no alcanzada) → arte _close con su candado.
   *   · rivales vencidos → tapa icono_ganar_bronce_plata (bronce/plata,
   *     hueco circular) o icono_ganar_otros (resto, hexagonal) sobre los
   *     huecos horneados del arte (x 1025/1197/1370 · y 105) — medidas
   *     EXACTAS para que cubran el icono de avatar de cada carrera.
   *  Textos del panel claro (el arte no hornea texto): título de la
   *  carrera + UNA LÍNEA POR RIVAL a fs 31 (art 30×1.04), blanco con
   *  sombra navy (regla r165). Con la escalera COMPLETA (crowned) los
   *  cinco bloques se abren con su botón y desaparecen los rosetones. */
  _uiEscaleraBloques(c, ox, spanW, def, rects) {
    const base = CONFIG_UI_TEMAS.temas[this._uiTema()].base;
    const im = (k) => this._uiCv[base + this._uiK(k)];
    const st = this._carreraEstado();
    // geometría r171: escala del arte, bloque y pitch (solape del
    // margen transparente 29+3 px del arte entre filas)
    const s = 1.04;
    const BW = Math.round(2048 * s);          // 2129
    const BH = 256 * s;                       // 266.24
    const PITCH = BH - 32 * s;                // solape del padding inferior
    const Y0 = 158;
    const X0 = ox + Math.round((spanW - BW) / 2);
    // huecos de avatar y candado MEDIDOS del arte (r170), escalados
    const HUECOS = [[1025, 105], [1197, 105], [1370, 105]];
    const CANDADO = [1873, 160];
    const BTN = [1640, 128, 300, 128];        // centro+size nativos del arte
    const juegaTodos = !!st.crowned;
    for (let i = 0; i < CARRERA_DIVISIONES.length; i++) {
      const div = CARRERA_DIVISIONES[i];
      const by = Y0 + i * PITCH;
      const hecho = div.rivales.every((r) => st.done[r.id]);
      const abierta = juegaTodos || i === st.div;
      // el nombre del FICHERO del arte (def.escalera.bloques — r170: la
      // división 'leyenda' guarda su arte como 'Carrera_Leyenda_*')
      const artId = (def.escalera.bloques || [])[i] || div.id;
      const arte = im('Escalera/Carrera_' + artId + '_' +
        (abierta ? 'open' : 'close'));
      if (!arte) continue;   // sin arte no se pinta (la lista lo gatea)
      const bx = X0;
      c.drawImage(arte, bx, by, BW, BH);
      // textos del panel claro: título + UNA LÍNEA POR RIVAL — el arte
      // no hornea texto: T() manda, blanco con sombra navy (regla r165)
      c.save();
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.shadowColor = 'rgba(6,20,44,0.65)';
      c.shadowBlur = 8;
      c.fillStyle = 'rgba(255,255,255,0.98)';
      const tit = T('esc_tt_' + div.id);
      let fT = Math.round(54 * s);
      c.font = '900 ' + fT + 'px system-ui, sans-serif';
      const maxT = (959 - 230) * s;
      while (fT > 24 && c.measureText(tit).width > maxT) {
        fT -= 2;
        c.font = '900 ' + fT + 'px system-ui, sans-serif';
      }
      c.fillText(tit, bx + 230 * s, by + 88 * s);
      const maxL = (940 - 230) * s;
      let fL = Math.round(31 * s);
      c.font = '700 ' + fL + 'px system-ui, sans-serif';
      // un rebaje común: la línea más larga manda (mismo tamaño las 3)
      const lineas = [1, 2, 3].map((n, j) => {
        const r = div.rivales[j];
        return T('esc_rlist', { n, v: this._uiLang() === 'en' ? r.en : r.es });
      });
      while (fL > 18 && Math.max(...lineas.map((l2) => c.measureText(l2).width)) > maxL) {
        fL -= 2;
        c.font = '700 ' + fL + 'px system-ui, sans-serif';
      }
      c.fillStyle = 'rgba(255,244,222,0.94)';
      lineas.forEach((l2, j) => {
        c.fillText(l2, bx + 230 * s, by + (134 + j * 38) * s);
      });
      c.restore();
      // tapas de los rivales vencidos: EXACTAS sobre los huecos horneados
      const tapa = im('Escalera/' +
        (i <= 1 ? 'icono_ganar_bronce_plata' : 'icono_ganar_otros'));
      if (tapa) {
        div.rivales.forEach((r, j) => {
          if (!st.done[r.id]) return;
          c.drawImage(tapa,
            bx + (HUECOS[j][0] - 64) * s, by + (HUECOS[j][1] - 64) * s,
            128 * s, 128 * s);
        });
      }
      // rosetón de victoria EXACTO sobre el candado (sólo pre-corona)
      if (hecho && !juegaTodos) {
        const v = im('Escalera/icono_victoria');
        if (v) c.drawImage(v,
          bx + (CANDADO[0] - 64) * s, by + (CANDADO[1] - 64) * s,
          128 * s, 128 * s);
      }
      // botón JUGAR sobreimpreso y centrado (sólo donde se puede jugar)
      if (abierta) {
        const hov = this.menuHover.includes(rects.length);
        const bBase = im('Escalera/btn_play');
        const bOn = im('Escalera/btn_play_on');
        const bImg = (hov && bOn) || bBase;
        const bw2 = BTN[2] * s, bh2 = BTN[3] * s;
        const bx2 = bx + (BTN[0] - BTN[2] / 2) * s;
        const by2 = by + (BTN[1] - BTN[3] / 2) * s;
        if (bImg) {
          if (hov && bOn) {
            c.save();
            c.shadowColor = 'rgba(255,210,87,0.85)';
            c.shadowBlur = 18;
            c.drawImage(bImg, bx2, by2, bw2, bh2);
            c.restore();
          } else c.drawImage(bImg, bx2, by2, bw2, bh2);
        }
        // rótulo centrado en el botón (blanco + sombra navy, regla r165)
        c.save();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 ' + Math.round(52 * s) + 'px system-ui, sans-serif';
        c.fillStyle = 'rgba(255,255,255,0.98)';
        c.shadowColor = 'rgba(6,20,44,0.7)';
        c.shadowBlur = 9;
        c.fillText(T('esc_jugar'), bx2 + bw2 / 2, by2 + bh2 / 2 + 2);
        c.restore();
        rects.push(this._mapRect({ x: bx2, y: by2, w: bw2, h: bh2,
          id: 'esc:play:' + i }));
      }
    }
    // pie: pista de progreso centrada EN EL ARCO, sobre el margen
    // transparente del último bloque (el texto no pisa el arte)
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 34px system-ui, sans-serif';
    c.fillStyle = 'rgba(238,244,250,0.95)';
    c.shadowColor = 'rgba(6,20,44,0.7)';
    c.shadowBlur = 8;
    c.fillText(T(juegaTodos ? 'esc_hint_full' : 'esc_hint'),
      ox + spanW / 2, Y0 + 4 * PITCH + BH - 8);
    c.restore();
  }
'''

lines = open(F).read().split('\n')
# localiza el método por marcadores (las líneas mudaron con los edits r171)
A0 = next(i for i, l in enumerate(lines) if 'r170 · LOS 5 BLOQUES' in l)
B0 = next(i for i, l in enumerate(lines) if 'r163 · BANDERA MINI' in l)
fin = B0 - 2   # 0-based: línea en blanco (B0-1) y cierre '}' (B0-2)
assert lines[fin].strip() == '}', repr(lines[fin])
nuevo = lines[:A0] + NUEVO.rstrip('\n').split('\n') + lines[fin + 1:]
open(F, 'w').write('\n'.join(nuevo))
print('bloques reemplazados OK · filas', A0 + 1, '→', fin + 1)
