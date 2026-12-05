#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r165 · A JUSTO Y CON GRACIA (informe del dueño, 6 puntos):
1 · Botones seleccionados: el texto NO cambia de color — SIEMPRE BLANCO.
2 · Maquetación: el rótulo cabe dentro del botón sin pisar el diseño
    (margen derecho 26 px, fuente suelo 22 — legible en VR — y elipsis
    a prueba de todo idioma).
3 · Recurso de Jugar AL DOBLE: 830×415 → 1240×620 (×2,23 de área, aspecto
    2:1 del arte intacto) — re-layout: botones a rejilla 2+2+1 debajo.
4 · FUERA los tooltips de los botones (_menuTipDraw queda vacío).
5 · ATRÁS de la cartela = el arte del dueño (btn_volver.png / _on), con
    el medallón de siempre como fallback.
6 · PRESELECCIÓN en Jugar: «contra la máquina» (_uiJugarSel = defecto
    'start') aparece seleccionada desde el arranque — el _on sigue a la
    SELECCIÓN, no solo al apuntado.
7 · TÍTULOS con diseño: placa de cristal navy con borde y brillo de oro,
    flancos con línea + rombo y rótulo en gradiente dorado."""
import sys

F_C02 = '/home/z/my-project/src/game/core/c02_cfg_escena.js'
F_C12 = '/home/z/my-project/src/game/core/c12_pingponggame.js'

P_C02 = [
    ("""          tituloKey: 'hub_jugar',
          // r163c · ATRÁS icono (la concha lo llevaba — al saltarla, la
          // cartela pinta su propio medallón 'atras' con id page:main)
          atras: { x: 44, y: 40, d: 66 },
          recurso: {
            // el recurso ocupa la mayor parte del espacio IZQUIERDO
            x: 36, y: 560, w: 830, h: 415, vaiven: 14,""",
     """          tituloKey: 'hub_jugar',
          // r165 · ATRÁS con el ARTE DEL DUEÑO (btn_volver.png + _on;
          // gemelas _en idénticas por la convención r161): sustituye al
          // medallón pintado, que queda como fallback si el arte no llega
          atras: { x: 44, y: 40, d: 66, img: 'Jugar/btn_volver' },
          recurso: {
            // r165 · EL RECURSO MANDA (petición del dueño: «debe ocupar
            // bastante más espacio, al menos el doble»): 830×415 →
            // 1240×620 (×2,23 de área, aspecto 2:1 del arte intacto) a
            // lo ancho de la panela bajo el título; los botones pasan a
            // rejilla 2+2+1 debajo.
            x: 116, y: 170, w: 1240, h: 620, vaiven: 14,""", 1),

    ("""          botones: [
            // «Todos lanzarán el modo de juego correspondiente salvo el
            // modo escalera» (dueño) — escalera: aviso honesto, su
            // cartela propia llega en la siguiente ronda.
            { id: 'start', img: 'Jugar/btn_maquina', x: 898, y: 490, w: 520, h: 130,
              etiquetaKey: 'jug_maquina', tx: 150, f: 40 },
            { id: 'traingo', img: 'Jugar/btn_entrenamiento', x: 898, y: 638, w: 520, h: 130,
              etiquetaKey: 'jug_entrena', tx: 150, f: 40 },
            { id: 'survgo', img: 'Jugar/btn_supervivencia', x: 898, y: 786, w: 520, h: 130,
              etiquetaKey: 'sec_surv', tx: 150, f: 40 },
            { id: 'escalera:soon', img: 'Jugar/btn_escalera', x: 898, y: 934, w: 520, h: 130,
              etiquetaKey: 'jug_escalera', tx: 150, f: 40 },
            { id: 'tut:go', img: 'Jugar/btn_tutorial', x: 898, y: 1082, w: 520, h: 130,
              etiquetaKey: 'tut_hub', tx: 150, f: 40 },
          ],""",
     """          botones: [
            // r165 · rejilla 2+2+1 (520×130 nativos, centrada: margen 208
            // por lado) — libera el ancho completo para el recurso gigante.
            // «Todos lanzarán el modo de juego correspondiente salvo el
            // modo escalera» (dueño) — escalera: aviso honesto, su
            // cartela propia llega en la siguiente ronda.
            { id: 'start', img: 'Jugar/btn_maquina', x: 208, y: 830, w: 520, h: 130,
              etiquetaKey: 'jug_maquina', tx: 150, f: 40 },
            { id: 'traingo', img: 'Jugar/btn_entrenamiento', x: 744, y: 830, w: 520, h: 130,
              etiquetaKey: 'jug_entrena', tx: 150, f: 40 },
            { id: 'survgo', img: 'Jugar/btn_supervivencia', x: 208, y: 978, w: 520, h: 130,
              etiquetaKey: 'sec_surv', tx: 150, f: 40 },
            { id: 'escalera:soon', img: 'Jugar/btn_escalera', x: 744, y: 978, w: 520, h: 130,
              etiquetaKey: 'jug_escalera', tx: 150, f: 40 },
            { id: 'tut:go', img: 'Jugar/btn_tutorial', x: 476, y: 1126, w: 520, h: 130,
              etiquetaKey: 'tut_hub', tx: 150, f: 40 },
          ],""", 1),
]

P_C12 = [
    # 1 · TÍTULO con diseño
    ("""    // r163 · TÍTULO DE SECCIÓN (cartela Jugar: «JUGAR» arriba en dorado —
    // el arte no hornea texto: el rótulo lo pinta T() como en los botones)
    if (def.tituloKey) {
      const tit = T(def.tituloKey);
      c.font = '900 72px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(255,210,87,0.98)';
      c.shadowColor = 'rgba(6,20,44,0.65)';
      c.shadowBlur = 10;
      c.fillText(tit, ox + pa.w / 2, 104);
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,210,87,0.5)';
      c.lineWidth = 3;
      const tw = Math.min(c.measureText(tit).width, pa.w - 200);
      c.beginPath();
      c.moveTo(ox + pa.w / 2 - tw / 2, 152);
      c.lineTo(ox + pa.w / 2 + tw / 2, 152);
      c.stroke();
      c.textAlign = 'left';
      c.font = '800 34px system-ui, sans-serif';
    }""",
     """    // r165 · TÍTULO CON DISEÑO (dueño: «más diseño y gracia, no tan
    // simplones»): placa de cristal navy con borde de oro y brillo
    // superior, flancos de línea + rombo, rótulo en gradiente dorado —
    // el arte no hornea texto: el rótulo lo pinta T() como en los botones.
    if (def.tituloKey) {
      const tit = T(def.tituloKey);
      const cx2 = ox + pa.w / 2;
      const rrP = (px2, py2, pw2, ph2, r2) => {
        c.beginPath();
        c.moveTo(px2 + r2, py2);
        c.arcTo(px2 + pw2, py2, px2 + pw2, py2 + ph2, r2);
        c.arcTo(px2 + pw2, py2 + ph2, px2, py2 + ph2, r2);
        c.arcTo(px2, py2 + ph2, px2, py2, r2);
        c.arcTo(px2, py2, px2 + pw2, py2, r2);
        c.closePath();
      };
      c.font = '900 64px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const tw = c.measureText(tit).width;
      const pw2 = Math.max(440, tw + 210), ph2 = 92, py = 54;
      const px0 = cx2 - pw2 / 2, cy2 = py + ph2 / 2;
      c.shadowColor = 'rgba(4,12,30,0.55)';
      c.shadowBlur = 16;
      rrP(px0, py, pw2, ph2, 26);
      c.fillStyle = 'rgba(9,22,46,0.78)';
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,210,87,0.9)';
      c.lineWidth = 3;
      rrP(px0, py, pw2, ph2, 26);
      c.stroke();
      c.strokeStyle = 'rgba(255,238,196,0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px0 + 34, py + 12);
      c.lineTo(px0 + pw2 - 34, py + 12);
      c.stroke();
      // flancos: línea + rombo a cada lado de la placa
      c.strokeStyle = 'rgba(255,210,87,0.55)';
      c.lineWidth = 3;
      for (const s of [-1, 1]) {
        const xe = cx2 + s * (pw2 / 2 + 16);
        c.beginPath();
        c.moveTo(xe, cy2);
        c.lineTo(xe + s * 92, cy2);
        c.stroke();
        c.save();
        c.translate(xe + s * 106, cy2);
        c.rotate(Math.PI / 4);
        c.fillStyle = 'rgba(255,210,87,0.9)';
        c.fillRect(-6, -6, 12, 12);
        c.restore();
      }
      const gT = c.createLinearGradient(0, py + 20, 0, py + ph2 - 20);
      gT.addColorStop(0, '#ffeaa0');
      gT.addColorStop(1, '#ffbd3d');
      c.fillStyle = gT;
      c.shadowColor = 'rgba(6,20,44,0.7)';
      c.shadowBlur = 10;
      c.fillText(tit, cx2, cy2 + 2);
      c.shadowBlur = 0;
      c.textAlign = 'left';
      c.font = '800 34px system-ui, sans-serif';
    }""", 1),

    # 2 · BOTONES: _on por selección + blanco siempre + maquetación
    ("""    // botones: estado _on al apuntar (misma nomenclatura + _on) y
    // RÓTULO vivo (r161c · el arte del tema no hornea texto — T() manda)
    for (const b of def.botones || []) {
      const bi = this._uiK(b.img);
      const hov = this.menuHover.includes(rects.length);
      const img = (hov && im(bi + '_on')) || im(bi);
      if (img) c.drawImage(img, ox + b.x, b.y, b.w, b.h);
      const lbl = b.etiquetaKey ? T(b.etiquetaKey) : (b.etiqueta || '');
      if (lbl) {
        // r161d · AUTOAJUSTE: la fuente baja hasta que el rótulo cabe en
        // el botón (tx..borde-26) — cualquier idioma, cualquier tema
        // r163 · TAPA MÁS BAJA: los rótulos solapaban partes del arte del
        // botón (informe del dueño) — la fuente arranca en min(f, 40).
        // r163e · A PRUEBA DE FUENTES: la medición viva dio 565 px a 30 pt
        // con la fuente ancha del entorno y el for salía por el suelo SIN
        // fijar la fuente (pintaba con la anterior → desborde). Ahora el
        // while garantiza fuente pintada = fuente medida y el suelo baja a
        // 14 px: cualquier idioma cabe. tx 150 libra el icono del arte.
        let fUI = Math.min(b.f || 48, 40);
        const txMax = b.w - (b.tx || 150) - 18;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        while (fUI > 14 && c.measureText(lbl).width > txMax) {
          fUI -= 2;
          c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        }
        // r163e · rótulo NAVY sobre el dorado _on (blanco sobre oro se
        // lavaba — la misma idea de los botones activos del legado)
        c.fillStyle = hov ? 'rgba(16,19,26,0.95)'
          : 'rgba(255,255,255,0.98)';
        c.shadowColor = 'rgba(6,20,44,0.6)';
        c.shadowBlur = 8;
        c.fillText(lbl, ox + b.x + (b.tx || 150), b.y + b.h / 2 + 2);
        c.shadowBlur = 0;
        c.font = '800 34px system-ui, sans-serif';   // restaura la del resto
      }
      rects.push(this._mapRect({ x: ox + b.x, y: b.y, w: b.w, h: b.h, id: b.id }));
    }""",
     """    // botones: RÓTULO vivo (r161c · el arte del tema no hornea texto —
    // T() manda) · r165 · el estado _on sigue a la SELECCIÓN en la
    // cartela Jugar (la preselección «contra la máquina» se ve desde el
    // arranque — dueño) y al apuntado en las demás.
    const selJ = (nombre === 'Jugar' && def.recurso)
      ? (this._uiJugarSel || def.recurso.defecto) : null;
    for (const b of def.botones || []) {
      const bi = this._uiK(b.img);
      const hov = this.menuHover.includes(rects.length);
      const on = hov || selJ === b.id;
      const img = (on && im(bi + '_on')) || im(bi);
      if (img) c.drawImage(img, ox + b.x, b.y, b.w, b.h);
      const lbl = b.etiquetaKey ? T(b.etiquetaKey) : (b.etiqueta || '');
      if (lbl) {
        // r165 · MAQUETACIÓN (dueño: «bien maquetados, dentro del botón,
        // sin solapar el diseño»): la fuente arranca en min(f,40) y baja
        // SOLO hasta 22 px (legible en VR); si aún no cabe, ELIPSIS —
        // jamás sale del botón. Margen derecho 26 px respeta el diseño.
        let fUI = Math.min(b.f || 48, 40);
        const txI = b.tx || 150;
        const txMax = b.w - txI - 26;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        while (fUI > 22 && c.measureText(lbl).width > txMax) {
          fUI -= 2;
          c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        }
        let show = lbl;
        if (c.measureText(show).width > txMax) {
          while (show.length > 1 &&
              c.measureText(show + '…').width > txMax) {
            show = show.slice(0, -1);
          }
          show += '…';
        }
        // r165 · TEXTO SIEMPRE BLANCO (dueño: «cuando se seleccione que
        // el texto no cambie de color») — la sombra navy da la lectura
        // sobre el oro del _on sin cambiar el color del rótulo.
        c.fillStyle = 'rgba(255,255,255,0.98)';
        c.shadowColor = 'rgba(6,20,44,0.65)';
        c.shadowBlur = 9;
        c.fillText(show, ox + b.x + txI, b.y + b.h / 2 + 2);
        c.shadowBlur = 0;
        c.font = '800 34px system-ui, sans-serif';   // restaura la del resto
      }
      rects.push(this._mapRect({ x: ox + b.x, y: b.y, w: b.w, h: b.h, id: b.id }));
    }""", 1),

    # 3 · ATRÁS con el arte del dueño (fallback medallón)
    ("""    // r163c · ATRÁS de la cartela (medallón-icono 'atras' — sin texto,
    // directiva r68 del dueño): id page:main del despachador.
    if (def.atras) {
      const A = def.atras;
      const hovA = this.menuHover.includes(rects.length);
      if (hovA) {
        c.save();
        c.shadowColor = 'rgba(255,210,87,0.85)';
        c.shadowBlur = 16;
      }
      this._vestMedallion(c, ox + A.x + A.d / 2, A.y + A.d / 2, A.d / 2,
        'atras');
      if (hovA) c.restore();
      rects.push(this._mapRect({ x: ox + A.x, y: A.y, w: A.d, h: A.d,
        id: 'page:main' }));
    }""",
     """    // r163c · ATRÁS de la cartela: id page:main del despachador.
    // r165 · ARTE DEL DUEÑO (btn_volver.png / _on — petición expresa):
    // aspecto nativo 119×108 respetado dentro del cuadrado de hit; si el
    // arte no llegara, medallón-icono 'atras' de siempre (fallback).
    if (def.atras) {
      const A = def.atras;
      const hovA = this.menuHover.includes(rects.length);
      const kA = A.img ? this._uiK(A.img) : null;
      const imA = kA && im(kA);
      const imAon = kA && im(kA + '_on');
      if (imA) {
        const wV = Math.round(A.d * imA.width / Math.max(1, imA.height));
        c.drawImage((hovA && imAon) || imA,
          ox + A.x + A.d / 2 - wV / 2, A.y, wV, A.d);
      } else {
        if (hovA) {
          c.save();
          c.shadowColor = 'rgba(255,210,87,0.85)';
          c.shadowBlur = 16;
        }
        this._vestMedallion(c, ox + A.x + A.d / 2, A.y + A.d / 2, A.d / 2,
          'atras');
        if (hovA) c.restore();
      }
      rects.push(this._mapRect({ x: ox + A.x, y: A.y, w: A.d, h: A.d,
        id: 'page:main' }));
    }""", 1),

    # 4 · TOOLTIPS FUERA
    ("""  _menuTipDraw(c, rects) {
    const hand = this.menuHover.findIndex((v) => v >= 0);   // mano apuntando
    if (hand < 0) return;""",
     """  _menuTipDraw(c, rects) {
    // r165 · TOOLTIPS RETIRADOS (petición del dueño: «eliminamos los
    // tool tips de los botones»): el cuerpo queda VACÍO a propósito —
    // las llamadas de los painters legados siguen existiendo pero ya no
    // pintan burbuja ninguna cerca del puntero.
    return;
    const hand = this.menuHover.findIndex((v) => v >= 0);   // mano apuntando
    if (hand < 0) return;""", 1),

    # 5 · precarga del arte del ATRÁS (con su gemela _on)
    ("""      // r163 · los recursos dinámicos de la cartela (fade del modo)
      if (def.recurso) {
        for (const uR of Object.values(def.recurso.imgs || {})) {
          this._uiPide(base, uR, false);
        }
      }
    }
  }""",
     """      // r163 · los recursos dinámicos de la cartela (fade del modo)
      if (def.recurso) {
        for (const uR of Object.values(def.recurso.imgs || {})) {
          this._uiPide(base, uR, false);
        }
      }
      // r165 · el arte del ATRÁS de las cartelas (base + variante _on)
      if (def.atras && def.atras.img) this._uiPide(base, def.atras.img, true);
    }
  }""", 1),
]

mal = []
for ruta, parches in ((F_C02, P_C02), (F_C12, P_C12)):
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
print('✓ c02 + c12 parcheados (r165)')
