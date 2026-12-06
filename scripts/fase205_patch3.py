#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FASE 205 · parte 2b: pintores de la TIENDA + hook en _uiCartela +
filtro del ARCANO + fix Criptonita comprada + bump de versión 3.12.0-AVT2.
"""
import io
import shutil
import sys

RAIZ = '/home/z/my-project'
G = RAIZ + '/CrazyPP/public/game.html'
S12 = RAIZ + '/src/game/core/c12_pingponggame.js'
STATS = []


def lee(f):
    with io.open(f, 'r', encoding='utf-8') as fh:
        return fh.read()


def escribe(f, txt):
    shutil.copy(f, f + '.bak_f205')
    with io.open(f, 'w', encoding='utf-8') as fh:
        fh.write(txt)


def sustituye(nombre, ficheros, ancla, nuevo, marca, espera=1,
              obligatorio=True):
    for f in ficheros:
        txt = lee(f)
        tag = f.split('/')[-1]
        if marca in txt:
            STATS.append((nombre, tag, 'ya aplicada'))
            continue
        n = txt.count(ancla)
        if n != espera:
            STATS.append((nombre, tag,
                          'ANCLA x%d (esperaba %d)' % (n, espera)))
            if obligatorio and f == G:
                for nn, tt, ss in STATS:
                    print('  %-40s %-14s %s' % (nn, tt, ss))
                sys.exit(1)
            continue
        escribe(f, txt.replace(ancla, nuevo))
        STATS.append((nombre, tag, 'OK'))


# ── 4.1 · hook en _uiCartela (contenido vivo sobre el arte del dueño)
sustituye(
    '4.1 hook _uiCartela',
    [G, S12],
    "    if (def.escalera) this._uiEscaleraBloques(c, ox, span, def, rects);",
    "    if (def.escalera) this._uiEscaleraBloques(c, ox, span, def, rects);\n"
    "    // FASE 205 · TIENDA: contenido vivo sobre el arte del dueño\n"
    "    // (monedas, más vendidos, promos, máscara de categorías, volver).\n"
    "    if (def.tienda) this._uiTiendaContenido(c, ox, span, rects);",
    "if (def.tienda) this._uiTiendaContenido",
)

# ── 4.2 · bloque de pintores (antes de la sección del ARCANO)
PINTORES = r"""
  /* =====================================================================
   *  FASE 205 · LA TIENDA (encargo del dueño)
   *  ---------------------------------------------------------------------
   *  «montar la cartela de la tienda a la que accedemos desde el menú
   *  principal pinchando sobre shop.png… el mockup manda» (dueño).
   *  · CARTELA TIENDA (unaPieza, arte fondo.png/fondo_en.png compuesto a
   *    2600×1400 desde tienda_es/en.png del dueño): banner, caja de
   *    monedas viva, MÁS VENDIDOS (3 ítems REALES del catálogo), botón
   *    RECARGAR MONEDAS, 2 promos del mockup pintadas a canvas y las 8
   *    categorías del arte — al apuntar, la MÁSCARA amarilla del dueño
   *    cubre el botón; el sonidito lo pone el blip común de menuClick.
   *  · CATEGORÍAS (page:tiendav/ma/bo/pa/ha/me/av3/po): montaje copiado
   *    de MI PERFIL › EDITAR (fichas circulares, candado, precio ◉,
   *    marca COMPRADO, arm de dos toques) pero con TODOS los recursos:
   *    avatares/marcos reusan pavatar:/pmarco:, halls hallv:, bolas tbo:
   *    y poderes tpo: (comprar = desbloquear de verdad).
   *  · PALAS / MESAS / AVATARES 3D: «Próximamente» (sin catálogo aún).
   *  · MI PERFIL muestra SÓLO lo libre o comprado (filtro en su rejilla)
   *    y la galería del ARCANO ídem — el catálogo completo vive aquí.
   *  ===================================================================== */

  /** Geometría del arte compuesto (2600×1400; medido con
   *  scripts/fase205_assets.py sobre tienda_es.png del dueño). */
  _tiendaGeo() {
    return this._tGeo || (this._tGeo = {
      monedas: [2157, 28, 370, 126],
      paneles: [[44, 449, 671, 277], [723, 449, 648, 277],
        [1382, 449, 648, 277]],
      recarga: [2093, 462, 442, 261],
      promos: [[44, 778, 1224, 210], [1332, 778, 1224, 210]],
      btns: [[91, 1034, 276, 333], [406, 1034, 276, 333],
        [718, 1034, 276, 333], [1019, 1034, 276, 333],
        [1314, 1034, 276, 333], [1617, 1034, 276, 333],
        [1924, 1034, 276, 333], [2226, 1034, 276, 333]],
    });
  }

  /** Los 3 «más vendidos» del mockup — ítems REALES del catálogo:
   *  Bola Plasma 450 (nueva) · Avatar Cyber 1.200 (nuevo) · Marco
   *  Neón 700. La compra cae al MISMO cauce de las categorías. */
  _tiendaTop() {
    return [['bola', 'plasma'], ['avatar', 'cyber'], ['marco', 'neon']];
  }

  /** Nombre vivo de un ítem (bola por nameKey; avatar/marco es/en). */
  _tiendaNombre(def) {
    if (def && def.nameKey) return T(def.nameKey);
    if (!def) return '';
    return __ppLang === 'en'
      ? (def.en || def.es || '') : (def.es || def.en || '');
  }

  /** MÁSCARA amarilla del dueño (mascara.png con alfa) para el apuntado
   *  de las categorías; al llegar, repinta la cartela sola. */
  _tiendaMascara() {
    if (this._tMasc !== undefined) return this._tMasc;
    try {
      const img = new Image();
      img.onload = () => {
        try {
          if (this.menuOpen && this.menuPage === 'tienda') this.drawMenu();
        } catch (eM1) { /* */ }
      };
      img.src = 'assets/ui/UI_Default/Tienda/mascara.png';
      this._tMasc = img;
    } catch (eM2) { this._tMasc = null; }
    return this._tMasc;
  }

  /** Iconos de los poderes para la rejilla de la TIENDA (caché propia:
   *  el onload repinta SOLO esta página). */
  _tiendaPoderImg(id) {
    if (this._tPoderImgs && this._tPoderImgs[id]) {
      return this._tPoderImgs[id];
    }
    const p = PODERES_PALA.find((x) => x.id === id);
    if (!p || !p.png) return null;
    try {
      const img = new Image();
      img.onload = () => {
        try {
          if (this.menuOpen && this.menuPage === 'tiendapo') {
            this.drawMenu();
          }
        } catch (eP1) { /* */ }
      };
      img.src = p.png;
      if (!this._tPoderImgs) this._tPoderImgs = {};
      this._tPoderImgs[id] = img;
      return img;
    } catch (eP2) { return null; }
  }

  /** Contenido VIVO de la cartela TIENDA (ox/span = pieza dedicada). */
  _uiTiendaContenido(c, ox, span, rects) {
    const G = this._tiendaGeo();
    const rrP = (px2, py2, pw2, ph2, r2) => {
      c.beginPath();
      c.moveTo(px2 + r2, py2);
      c.arcTo(px2 + pw2, py2, px2 + pw2, py2 + ph2, r2);
      c.arcTo(px2 + pw2, py2 + ph2, px2, py2 + ph2, r2);
      c.arcTo(px2, py2 + ph2, px2, py2, r2);
      c.arcTo(px2, py2, px2 + pw2, py2, r2);
      c.closePath();
    };
    const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
    // — VOLVER (arriba-izquierda: el arte del dueño «pala + Volver») —
    const hovV = this.menuHover.includes(rects.length);
    const wV = this._btnVolverDibuja(c, ox + 24, 30, 92, hovV);
    rects.push(this._mapRect({ x: ox + 18, y: 26,
      w: (wV || 220) + 12, h: 100, id: 'page:main' }));
    // — MONEDAS (la caja del arte con la cifra viva) —
    const [mx, my, mw, mh] = G.monedas;
    c.textAlign = 'right'; c.textBaseline = 'middle';
    c.font = '900 56px system-ui, sans-serif';
    c.fillStyle = '#ffd257';
    c.shadowColor = 'rgba(4,12,30,0.75)'; c.shadowBlur = 8;
    c.fillText(mon.toLocaleString('es-ES'),
      ox + mx + mw - 26, my + mh / 2 + 2);
    c.shadowBlur = 0; c.textAlign = 'left';
    // — MÁS VENDIDOS (3 paneles del arte, ítems reales) —
    this._tiendaTop().forEach((t, i) => {
      const [px, py, pw, ph] = G.paneles[i];
      const def = t[0] === 'bola'
        ? BOLA_ASPECTOS.find((s) => s.id === t[1])
        : (t[0] === 'avatar' ? avatarDe(t[1]) : marcoDe(t[1]));
      if (!def) return;
      const libre = t[0] === 'bola'
        ? this._aspectoLibre('bola', def)
        : this._perfilLibre(t[0], def);
      const comprado = libre && this._comprado(t[0], def.id);
      const hovB = this.menuHover.includes(rects.length);
      if (hovB) {
        c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5;
        c.shadowColor = 'rgba(120,200,255,0.9)'; c.shadowBlur = 16;
        rrP(ox + px + 3, py + 3, pw - 6, ph - 6, 20); c.stroke();
        c.shadowBlur = 0;
      }
      const icx = ox + px + 128, icy = py + ph / 2 - 10;
      if (t[0] === 'bola') {
        c.save();
        c.shadowColor = 'rgba(186,85,255,0.9)'; c.shadowBlur = 26;
        c.fillStyle = '#' + (def.color || 0xb44dff)
          .toString(16).padStart(6, '0');
        c.beginPath(); c.arc(icx, icy, 74, 0, Math.PI * 2); c.fill();
        c.restore();
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.beginPath(); c.arc(icx - 26, icy - 28, 16, 0, Math.PI * 2); c.fill();
      } else if (t[0] === 'avatar') {
        this._avatarDibuja(c, icx, icy, 84, def.id);
      } else {
        this._avatarDibuja(c, icx, icy,
          sbRadioAvatarEnMarco(def.id, 84),
          (this._perfil && this._perfil.avatar) || 'robot');
        this._marcoDibuja(c, icx, icy, 84, def.id);
      }
      c.fillStyle = '#ffffff';
      c.font = '800 40px system-ui, sans-serif';
      c.textBaseline = 'alphabetic';
      c.shadowColor = 'rgba(4,12,30,0.7)'; c.shadowBlur = 6;
      c.fillText(this._tiendaNombre(def), ox + px + 238, py + 96);
      c.shadowBlur = 0;
      if (comprado) {
        // sello COMPRADO bien visible (marca de agua verde inclinada)
        c.save();
        c.translate(ox + px + 238, py + 158); c.rotate(-0.10);
        c.font = '900 38px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillStyle = 'rgba(140,233,154,0.95)';
        c.fillText(T('own_comprado'), 0, 0);
        c.restore();
      } else if (libre) {
        c.fillStyle = '#8ce99a';
        c.font = '800 32px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText('✓ ' + T('own_desbl'), ox + px + 238, py + 158);
      } else {
        c.fillStyle = '#ffd257';
        c.font = '800 34px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText('◉ ' + (def.coste | 0) + ' ' + T('tienda_mon'),
          ox + px + 238, py + 158);
      }
      c.textAlign = 'left';
      rects.push(this._mapRect({ x: ox + px, y: py, w: pw, h: ph,
        id: 'tbest:' + t[0] + ':' + t[1] }));
    });
    // — PROMOS del mockup (pago real: llega en una próxima fase) —
    const PROMOS = [['tienda_pack1_t', 'tienda_pack1_sub'],
      ['tienda_pack2_t', 'tienda_pack2_sub']];
    PROMOS.forEach((p, i) => {
      const [px, py, pw, ph] = G.promos[i];
      const hovP = this.menuHover.includes(rects.length);
      c.save();
      c.shadowColor = hovP ? 'rgba(120,200,255,0.85)'
        : 'rgba(10,30,70,0.6)';
      c.shadowBlur = hovP ? 22 : 10;
      c.fillStyle = 'rgba(8,22,52,0.94)';
      rrP(ox + px, py, pw, ph, 24); c.fill();
      c.restore();
      c.strokeStyle = hovP ? '#7ec8ff' : 'rgba(90,160,240,0.7)';
      c.lineWidth = 3;
      rrP(ox + px, py, pw, ph, 24); c.stroke();
      c.fillStyle = '#ffffff'; c.font = '900 44px system-ui, sans-serif';
      c.textBaseline = 'alphabetic';
      c.fillText(T(p[0]), ox + px + 36, py + 78);
      c.fillStyle = 'rgba(150,214,255,0.95)';
      c.font = '600 26px system-ui, sans-serif';
      c.fillText(T(p[1]), ox + px + 36, py + 126);
      c.save();
      c.translate(ox + px + pw - 180, py + ph / 2); c.rotate(-0.08);
      c.font = '900 34px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillStyle = 'rgba(255,210,87,0.95)';
      c.fillText(T('tienda_prox_t'), 0, 0);
      c.restore();
      c.textAlign = 'left';
      rects.push(this._mapRect({ x: ox + px, y: py, w: pw, h: ph,
        id: 'tpack' }));
    });
    // — RECARGAR MONEDAS (el botón dorado del arte) —
    const [rx, ry, rw, rh] = G.recarga;
    const hovR = this.menuHover.includes(rects.length);
    if (hovR) {
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5;
      c.shadowColor = 'rgba(255,214,60,0.9)'; c.shadowBlur = 18;
      rrP(ox + rx + 3, ry + 3, rw - 6, rh - 6, 20); c.stroke();
      c.shadowBlur = 0;
    }
    rects.push(this._mapRect({ x: ox + rx, y: ry, w: rw, h: rh,
      id: 'page:tiendarec' }));
    // — LAS 8 CATEGORÍAS del arte + MÁSCARA amarilla al apuntar —
    const CATS = [['tiendav', 'tienda_av_t'], ['tiendama', 'tienda_ma_t'],
      ['tiendabo', 'tienda_bo_t'], ['tiendapa', 'tienda_pa_t'],
      ['tiendaha', 'tienda_ha_t'], ['tiendame', 'tienda_me_t'],
      ['tiendaav3', 'tienda_av3_t'], ['tiendapo', 'tienda_po_t']];
    const masc = this._tiendaMascara();
    CATS.forEach((k, i) => {
      const [bx, by, bw2, bh2] = G.btns[i];
      const hovC = this.menuHover.includes(rects.length);
      if (hovC) {
        c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5;
        c.shadowColor = 'rgba(255,214,60,0.9)'; c.shadowBlur = 18;
        rrP(ox + bx + 4, by + 4, bw2 - 8, bh2 - 8, 24); c.stroke();
        c.shadowBlur = 0;
        if (masc && masc.complete && masc.naturalWidth) {
          c.drawImage(masc, ox + bx + 4, by + 4, bw2 - 8, bh2 - 8);
        }
      }
      rects.push(this._mapRect({ x: ox + bx, y: by, w: bw2, h: bh2,
        id: 'page:' + k[0] }));
    });
  }

  /** Despacho de la TIENDA: la cartela del dueño o, si el arte no llegó,
   *  el pintor legado completo; debajo, las categorías. */
  drawMenuTienda(rects) {
    if (this.menuPage === 'tienda') {
      if (this._uiModo('Tienda') && this._uiCartela('Tienda', rects)) return;
      this._tiendaPrincipal(rects);
      return;
    }
    switch (this.menuPage) {
      case 'tiendav': this._tiendaRejillaAspecto(rects, 'avatar'); return;
      case 'tiendama': this._tiendaRejillaAspecto(rects, 'marco'); return;
      case 'tiendabo': this._tiendaBolas(rects); return;
      case 'tiendaha': this._tiendaHalls(rects); return;
      case 'tiendapo': this._tiendaPoderes(rects); return;
      case 'tiendarec': this._tiendaRecarga(rects); return;
      default: this._tiendaProximamente(rects); return;
    }
  }

  /** Fichas circulares de AVATARES / MARCOS con TODO el catálogo (el
   *  montaje r178/r180 de MI PERFIL; los candados aquí SÍ se compran por
   *  el cauce pavatar:/pmarco: existente — equipar, dos toques, precio). */
  _tiendaRejillaAspecto(rects, tab) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 80;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const pf = this._perfil || { pais: '', avatar: 'robot', marco: 'bronce' };
    const lista = tab === 'avatar' ? AVATARES : MARCOS;
    const filasT = Math.ceil(lista.length / 3);
    const sP = this._teScroll || (this._teScroll = {});
    const sc = Math.min(sP[tab] || 0, Math.max(0, filasT - 3));
    const y0 = 330;
    lista.slice(sc * 3, sc * 3 + 9).forEach((it, i) => {
      const cx = x0 + (i % 3) * 360;
      const cy = y0 + Math.floor(i / 3) * 272;
      const libre = this._perfilLibre(tab, it);
      const act = (tab === 'avatar' ? pf.avatar : pf.marco) === it.id;
      const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
      const sinMon = !libre && it.coste != null && (it.coste | 0) > mon;
      const hitoSin = !libre && it.coste == null;
      const comprado = libre && !act && it.coste != null &&
        this._comprado(tab, it.id);
      const idxT = rects.length;
      rects.push(this._mapRect({ x: cx, y: cy, w: 336, h: 248,
        id: (tab === 'avatar' ? 'pavatar:' : 'pmarco:') + it.id }));
      const hovT = this.menuHover.includes(idxT);
      const ccx = cx + 168, ccy = cy + 106;
      c.fillStyle = act ? 'rgba(18,24,36,0.92)' : 'rgba(10,16,28,0.82)';
      c.beginPath(); c.arc(ccx, ccy, 104, 0, Math.PI * 2); c.fill();
      c.lineWidth = act ? 9 : 6;
      c.strokeStyle = act ? '#f5c842'
        : (sinMon || hitoSin) ? 'rgba(150,160,175,0.5)'
        : (hovT ? '#ffffff' : 'rgba(53,196,255,0.55)');
      if (act) {
        c.shadowColor = 'rgba(245,200,66,0.55)'; c.shadowBlur = 18;
      }
      c.beginPath(); c.arc(ccx, ccy, 104, 0, Math.PI * 2); c.stroke();
      c.shadowBlur = 0;
      if (tab === 'avatar') {
        this._avatarDibuja(c, ccx, ccy, 94, it.id);
      } else {
        this._avatarDibuja(c, ccx, ccy,
          sbRadioAvatarEnMarco(it.id, 94), pf.avatar);
        this._marcoDibuja(c, ccx, ccy, 94, it.id);
      }
      if (sinMon || hitoSin) {
        c.fillStyle = 'rgba(6,10,18,0.55)';
        c.beginPath(); c.arc(ccx, ccy, 104, 0, Math.PI * 2); c.fill();
        PP_ICONS.candado(c, ccx, ccy - 6, 2.4);
      } else if (comprado) {
        c.save();
        c.translate(ccx, ccy + 38); c.rotate(-0.12);
        c.font = '900 30px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillStyle = 'rgba(140,233,154,0.5)';
        c.fillText(T('own_comprado'), 0, 0);
        c.restore();
      }
      c.fillStyle = act ? '#10131a' : '#cfe6ff';
      c.font = '700 22px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText(this._tiendaNombre(it), ccx, cy + 228);
      c.fillStyle = libre ? '#8ce99a' : (sinMon ? '#ffa94d' : '#f5c842');
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(libre ? (act ? T('perfil_equipado') : '✓')
        : (it.coste != null
          ? '◉ ' + (it.coste | 0) + ' ' + T('tienda_mon') : '🔒'),
        ccx, cy + 246);
    });
    const byF = y0 + 3 * 272;
    c.fillStyle = 'rgba(154,167,180,0.9)';
    c.font = '600 22px system-ui, sans-serif'; c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(T('shop_hint'), x0, Math.min(byF + 48, 1356));
    if (filasT > 3) {
      const bx2 = x0 + 1080;
      btn('tescup', bx2, 340, 56, 56, '▲', false, undefined, undefined, 26);
      btn('tescdown', bx2, 1100, 56, 56, '▼', false,
        undefined, undefined, 26);
      this._vestRR(c, bx2 + 12, 410, 32, 680, 16);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
      const th = Math.max(60, 680 * 3 / filasT);
      const ty = 410 + (680 - th) * (sc / Math.max(1, filasT - 3));
      this._vestRR(c, bx2 + 12, ty, 32, th, 16);
      c.fillStyle = '#35c8ff'; c.fill();
    }
    c.restore();
  }

  /** TIENDA › BOLAS: BOLA_ASPECTOS completo con bola procedural, candado,
   *  precio y COMPRADO — compra/equipo por tbo: (aspectoLibre + comprar
   *  + _bolaTinte, la maquinaria r21/r85 intacta). */
  _tiendaBolas(rects) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 80;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    let actB = 'blanca';
    try { actB = localStorage.getItem('pp_bolaskin') || 'blanca'; }
    catch (eB0) { /* */ }
    const filasT = Math.ceil(BOLA_ASPECTOS.length / 3);
    const sP = this._teScroll || (this._teScroll = {});
    const sc = Math.min(sP.bola || 0, Math.max(0, filasT - 3));
    const y0 = 330;
    BOLA_ASPECTOS.slice(sc * 3, sc * 3 + 9).forEach((sk, i) => {
      const cx = x0 + (i % 3) * 360;
      const cy = y0 + Math.floor(i / 3) * 272;
      const libre = this._aspectoLibre('bola', sk);
      const act = actB === sk.id;
      const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
      const sinMon = !libre && sk.coste != null && (sk.coste | 0) > mon;
      const hitoSin = !libre && sk.coste == null;
      const comprado = libre && !act && sk.coste != null &&
        this._comprado('bola', sk.id);
      const idxT = rects.length;
      rects.push(this._mapRect({ x: cx, y: cy, w: 336, h: 248,
        id: 'tbo:' + sk.id }));
      const hovT = this.menuHover.includes(idxT);
      const ccx = cx + 168, ccy = cy + 106;
      c.fillStyle = act ? 'rgba(18,24,36,0.92)' : 'rgba(10,16,28,0.82)';
      c.beginPath(); c.arc(ccx, ccy, 104, 0, Math.PI * 2); c.fill();
      c.lineWidth = act ? 9 : 6;
      c.strokeStyle = act ? '#f5c842'
        : (sinMon || hitoSin) ? 'rgba(150,160,175,0.5)'
        : (hovT ? '#ffffff' : 'rgba(53,196,255,0.55)');
      c.beginPath(); c.arc(ccx, ccy, 104, 0, Math.PI * 2); c.stroke();
      c.save();
      c.shadowColor = '#' + (sk.emis || sk.color || 0x666666)
        .toString(16).padStart(6, '0');
      c.shadowBlur = 18;
      c.fillStyle = '#' + (sk.color || 0xffffff)
        .toString(16).padStart(6, '0');
      c.beginPath(); c.arc(ccx, ccy - 4, 62, 0, Math.PI * 2); c.fill();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.beginPath(); c.arc(ccx - 22, ccy - 26, 14, 0, Math.PI * 2); c.fill();
      if (sk.ring) {
        c.strokeStyle = 'rgba(255,212,87,0.85)'; c.lineWidth = 5;
        c.beginPath();
        c.ellipse(ccx, ccy + 44, 52, 12, 0.35, 0, Math.PI * 2); c.stroke();
      }
      if (sinMon || hitoSin) {
        c.fillStyle = 'rgba(6,10,18,0.55)';
        c.beginPath(); c.arc(ccx, ccy - 4, 62, 0, Math.PI * 2); c.fill();
        PP_ICONS.candado(c, ccx, ccy - 10, 1.9);
      } else if (comprado) {
        c.save();
        c.translate(ccx, ccy + 46); c.rotate(-0.12);
        c.font = '900 24px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillStyle = 'rgba(140,233,154,0.7)';
        c.fillText(T('own_comprado'), 0, 0);
        c.restore();
      }
      c.fillStyle = act ? '#10131a' : '#cfe6ff';
      c.font = '700 22px system-ui, sans-serif'; c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText(T(sk.nameKey), ccx, cy + 228);
      c.fillStyle = libre ? '#8ce99a' : (sinMon ? '#ffa94d' : '#f5c842');
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(libre ? (act ? T('own_enuso') : '✓')
        : (sk.coste != null
          ? '◉ ' + (sk.coste | 0) + ' ' + T('tienda_mon') : '🔒'),
        ccx, cy + 246);
    });
    const byF = y0 + 3 * 272;
    c.fillStyle = 'rgba(154,167,180,0.9)';
    c.font = '600 22px system-ui, sans-serif'; c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(T('shop_hint'), x0, Math.min(byF + 48, 1356));
    if (filasT > 3) {
      const bx2 = x0 + 1080;
      btn('tescup', bx2, 340, 56, 56, '▲', false, undefined, undefined, 26);
      btn('tescdown', bx2, 1100, 56, 56, '▼', false,
        undefined, undefined, 26);
      this._vestRR(c, bx2 + 12, 410, 32, 680, 16);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
      const th = Math.max(60, 680 * 3 / filasT);
      const ty = 410 + (680 - th) * (sc / Math.max(1, filasT - 3));
      this._vestRR(c, bx2 + 12, ty, 32, th, 16);
      c.fillStyle = '#35c8ff'; c.fill();
    }
    c.restore();
  }

  /** TIENDA › HALLS: HALL_VARIANTES completo con el frontal de cada
   *  salón (_hallImg) — en uso, desbloqueado o candado por hito (los
   *  halls se GANAN, no se compran). Equipado por el cauce hallv:. */
  _tiendaHalls(rects) {
    const c = this.menuCanvas.getContext('2d');
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 80;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    let hallAct = 'anfitrion';
    try { hallAct = localStorage.getItem('pp_hallvar') || 'anfitrion'; }
    catch (eH0) { /* */ }
    HALL_VARIANTES.forEach((hv, i) => {
      const hx = x0 + (i % 2) * 620, hy = 330 + Math.floor(i / 2) * 300;
      const libreH = !hv.lock || this._mesaLibre(hv.lock);
      const actH = hallAct === hv.id;
      const idxH = rects.length;
      rects.push(this._mapRect({ x: hx, y: hy, w: 600, h: 280,
        id: 'hallv:' + hv.id }));
      const hovH = this.menuHover.includes(idxH);
      this._vestRR(c, hx, hy, 600, 280, 20);
      c.fillStyle = actH ? 'rgba(245,200,66,0.16)' : 'rgba(10,16,28,0.8)';
      c.fill();
      c.strokeStyle = actH ? '#f5c842'
        : (libreH ? (hovH ? '#ffffff' : 'rgba(53,196,255,0.55)')
                  : 'rgba(150,160,175,0.5)');
      c.lineWidth = actH ? 7 : 4;
      c.stroke();
      const imgH = this._hallImg(hv.id,
        (hv.base || 'assets/hall/') + 'frente.jpg');
      if (imgH) c.drawImage(imgH, hx + 16, hy + 60, 300, 140);
      else {
        c.fillStyle = 'rgba(53,196,255,0.12)';
        c.fillRect(hx + 16, hy + 60, 300, 140);
      }
      if (!libreH) {
        c.fillStyle = 'rgba(6,10,18,0.55)';
        c.fillRect(hx + 16, hy + 60, 300, 140);
        PP_ICONS.candado(c, hx + 166, hy + 124, 1.8);
      }
      c.fillStyle = '#ffffff';
      c.font = '800 30px system-ui, sans-serif';
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText(T(hv.nameKey), hx + 340, hy + 106);
      c.fillStyle = libreH ? (actH ? '#ffd257' : '#8ce99a') : '#9aa7b4';
      c.font = '600 24px system-ui, sans-serif';
      c.fillText(libreH ? (actH ? T('own_enuso') : T('own_desbl'))
        : '🔒', hx + 340, hy + 148);
      if (!libreH && hv.lock) {
        c.fillStyle = 'rgba(154,167,180,0.85)';
        c.font = '600 20px system-ui, sans-serif';
        c.fillText(this._mesaLockTxt(hv.lock) || '', hx + 340, hy + 184);
      }
    });
    c.fillStyle = 'rgba(154,167,180,0.9)';
    c.font = '600 22px system-ui, sans-serif';
    c.fillText(T('shop_hint'), x0, 1330);
    c.restore();
  }

  /** TIENDA › SUPERPODERES: PODERES_PALA completo con candado y precio
   *  (TIENDA_PODER_PRECIO) — comprar = desbloqueo REAL: entra en
   *  pp_poderes_v1 y Duelos Locos + la galería del Arcano lo reciben. */
  _tiendaPoderes(rects) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 80;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const des = this.poderesDesbloqueados();
    const filasT = Math.ceil(PODERES_PALA.length / 4);
    const sP = this._teScroll || (this._teScroll = {});
    const sc = Math.min(sP.poder || 0, Math.max(0, filasT - 3));
    const y0 = 320;
    PODERES_PALA.slice(sc * 4, sc * 4 + 12).forEach((p, i) => {
      const cx = x0 + (i % 4) * 328;
      const cy = y0 + Math.floor(i / 4) * 330;
      const tengo = des.indexOf(p.id) >= 0;
      const coste = TIENDA_PODER_PRECIO[p.id] || null;
      const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
      const sinMon = !tengo && coste != null && coste > mon;
      const compradoP = tengo && this._comprado('poder', p.id);
      const tipo = this._arconoTipoDe(p.id);
      const idxT = rects.length;
      rects.push(this._mapRect({ x: cx, y: cy, w: 300, h: 306,
        id: 'tpo:' + p.id }));
      const hovT = this.menuHover.includes(idxT);
      this._vestRR(c, cx, cy, 300, 306, 20);
      c.fillStyle = 'rgba(10,16,28,0.82)'; c.fill();
      c.strokeStyle = tengo
        ? (compradoP ? 'rgba(140,233,154,0.75)' : '#f5c842')
        : (sinMon ? 'rgba(150,160,175,0.5)'
          : (hovT ? '#ffffff' : 'rgba(160,120,255,0.6)'));
      c.lineWidth = tengo ? 6 : 4;
      c.stroke();
      const icx = cx + 150, icy = cy + 108;
      c.beginPath(); c.arc(icx, icy, 74, 0, Math.PI * 2);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();
      c.strokeStyle = tipo[1]; c.lineWidth = 3.5;
      c.beginPath(); c.arc(icx, icy, 74, 0, Math.PI * 2); c.stroke();
      const imgP = this._tiendaPoderImg(p.id);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (imgP && imgP.complete && imgP.naturalWidth) {
        c.drawImage(imgP, icx - 62, icy - 62, 124, 124);
      } else {
        c.fillStyle = '#ffd257'; c.font = '900 64px system-ui, sans-serif';
        c.fillText('⚡', icx, icy + 2);
      }
      if (!tengo) {
        c.fillStyle = 'rgba(6,10,18,0.55)';
        c.beginPath(); c.arc(icx, icy, 74, 0, Math.PI * 2); c.fill();
        PP_ICONS.candado(c, icx, icy - 6, 1.9);
      } else if (compradoP) {
        c.save();
        c.translate(icx, icy + 96); c.rotate(-0.10);
        c.font = '900 22px system-ui, sans-serif';
        c.fillStyle = 'rgba(140,233,154,0.8)';
        c.fillText(T('own_comprado'), 0, 0);
        c.restore();
      }
      c.fillStyle = '#cfe6ff';
      c.font = '700 21px system-ui, sans-serif';
      c.textBaseline = 'alphabetic';
      const nomP = p.nombre();
      let fN = 21;
      while (fN > 14 && c.measureText(nomP).width > 280) {
        fN -= 1; c.font = '700 ' + fN + 'px system-ui, sans-serif';
      }
      c.fillText(nomP, cx + 150, cy + 232);
      c.fillStyle = tengo ? '#8ce99a' : (sinMon ? '#ffa94d' : '#c39bff');
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(tengo ? '✓'
        : '◉ ' + coste + ' ' + T('tienda_mon'), cx + 150, cy + 262);
    });
    c.fillStyle = 'rgba(154,167,180,0.9)';
    c.font = '600 22px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText(T('shop_hint'), x0, Math.min(y0 + 3 * 330 + 40, 1356));
    if (filasT > 3) {
      const bx2 = x0 + 1090;
      btn('tescup', bx2, 330, 56, 56, '▲', false, undefined, undefined, 26);
      btn('tescdown', bx2, 1100, 56, 56, '▼', false,
        undefined, undefined, 26);
    }
    c.restore();
  }

  /** TIENDA › RECARGAR: monedero vivo + los 2 packs del mockup (pago
   *  real: «Próximamente») + apoyo Ko-fi (canal de la portada). */
  _tiendaRecarga(rects) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 80, W = pC.w - 160;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
    this._vestRR(c, x0, 300, W, 110, 20);
    c.fillStyle = 'rgba(10,18,38,0.6)'; c.fill();
    c.strokeStyle = 'rgba(255,210,87,0.7)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#ffd257'; c.font = '900 58px system-ui, sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('◉', x0 + 36, 355);
    c.fillStyle = '#ffffff'; c.font = '900 50px system-ui, sans-serif';
    c.fillText(mon.toLocaleString('es-ES') + ' ' + T('tienda_mon'),
      x0 + 116, 357);
    c.textBaseline = 'alphabetic';
    const packs = [['tienda_pack1_t', 'tienda_pack1_sub'],
      ['tienda_pack2_t', 'tienda_pack2_sub']];
    packs.forEach((p, i) => {
      const pw = W / 2 - 12;
      const px = x0 + i * (W / 2 + 12), py = 450, ph = 330;
      const hovP = this.menuHover.includes(rects.length);
      this._vestPlaca73(c, px, py, pw, ph, 24);
      this._vestRR(c, px, py, pw, ph, 24);
      c.strokeStyle = hovP ? '#ffffff' : 'rgba(232,180,90,0.4)';
      c.lineWidth = hovP ? 5 : 3; c.stroke();
      c.fillStyle = '#ffffff'; c.font = '900 40px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(T(p[0]), px + 30, py + 78);
      c.fillStyle = 'rgba(150,214,255,0.95)';
      c.font = '600 24px system-ui, sans-serif';
      c.fillText(T(p[1]), px + 30, py + 124);
      c.save();
      c.translate(px + pw / 2, py + 210); c.rotate(-0.08);
      c.font = '900 38px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillStyle = 'rgba(255,210,87,0.92)';
      c.fillText(T('tienda_prox_t'), 0, 0);
      c.restore();
      c.textAlign = 'left';
      c.fillStyle = 'rgba(154,167,180,0.85)';
      c.font = '600 19px system-ui, sans-serif';
      c.fillText(T('tienda_packs_sub'), px + 30, py + 288);
      rects.push(this._mapRect({ x: px, y: py, w: pw, h: ph,
        id: 'tpack' }));
    });
    btn('tkofi', x0, 820, W, 120, T('tienda_kofi'), false,
      undefined, undefined, 36);
    c.fillStyle = 'rgba(154,167,180,0.9)';
    c.font = '600 24px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText(T('tienda_ganar'), x0, 986);
    c.restore();
  }

  /** PALAS / MESAS / AVATARES 3D: «Próximamente» — no hay catálogo de
   *  economía para esos recursos todavía (orden del dueño: las 8
   *  categorías existen; el contenido llega en fases siguientes). */
  _tiendaProximamente(rects) {
    const c = this.menuCanvas.getContext('2d');
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const cx = pC.x + pC.w / 2;
    this._vestMedallion(c, cx, 470, 150, 'plus');
    c.fillStyle = '#ffd257';
    c.font = '900 64px system-ui, sans-serif'; c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillText(T('tienda_prox_t'), cx, 700);
    c.fillStyle = 'rgba(154,167,180,0.95)';
    c.font = '600 30px system-ui, sans-serif';
    c.fillText(T('tienda_prox_sub'), cx, 772);
    c.restore();
  }

  /** Fallback LEGADO de la cartela TIENDA si el arte del dueño no llegara
   *  (misma funcionalidad, estética de la casa). */
  _tiendaPrincipal(rects) {
    const c = this.menuCanvas.getContext('2d');
    const btn = this._menuBtn;
    this._menuMap = null;
    const pC = CONFIG_MENUS.arco.panelas[1];
    const x0 = pC.x + 60, W = pC.w - 120;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
    this._vestRR(c, x0 + W - 340, 40, 340, 96, 18);
    c.fillStyle = 'rgba(10,18,38,0.6)'; c.fill();
    c.strokeStyle = 'rgba(255,210,87,0.7)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#ffd257'; c.font = '900 44px system-ui, sans-serif';
    c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillText('◉ ' + mon.toLocaleString('es-ES'), x0 + W - 30, 88);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    this._tiendaTop().forEach((t, i) => {
      const pw = (W - 380) / 3 - 16;
      const px = x0 + i * ((W - 380) / 3), py = 190, ph = 250;
      const def = t[0] === 'bola'
        ? BOLA_ASPECTOS.find((s) => s.id === t[1])
        : (t[0] === 'avatar' ? avatarDe(t[1]) : marcoDe(t[1]));
      if (!def) return;
      const hovB = this.menuHover.includes(rects.length);
      this._vestPlaca73(c, px, py, pw, ph, 20);
      this._vestRR(c, px, py, pw, ph, 20);
      c.strokeStyle = hovB ? '#ffffff' : 'rgba(232,180,90,0.4)';
      c.lineWidth = hovB ? 5 : 3; c.stroke();
      const icx = px + 110, icy = py + 125;
      if (t[0] === 'bola') {
        c.save(); c.shadowColor = 'rgba(186,85,255,0.85)'; c.shadowBlur = 22;
        c.fillStyle = '#' + (def.color || 0xb44dff)
          .toString(16).padStart(6, '0');
        c.beginPath(); c.arc(icx, icy, 58, 0, Math.PI * 2); c.fill();
        c.restore();
      } else if (t[0] === 'avatar') {
        this._avatarDibuja(c, icx, icy, 66, def.id);
      } else {
        this._avatarDibuja(c, icx, icy,
          sbRadioAvatarEnMarco(def.id, 66),
          (this._perfil && this._perfil.avatar) || 'robot');
        this._marcoDibuja(c, icx, icy, 66, def.id);
      }
      c.fillStyle = '#ffffff'; c.font = '800 28px system-ui, sans-serif';
      c.fillText(this._tiendaNombre(def), px + 205, py + 88);
      c.fillStyle = '#ffd257'; c.font = '800 24px system-ui, sans-serif';
      c.fillText('◉ ' + (def.coste | 0) + ' ' + T('tienda_mon'),
        px + 205, py + 130);
      c.fillStyle = 'rgba(150,214,255,0.9)';
      c.font = '600 20px system-ui, sans-serif';
      c.fillText(T('tienda_ver'), px + 205, py + 176);
      rects.push(this._mapRect({ x: px, y: py, w: pw, h: ph,
        id: 'tbest:' + t[0] + ':' + t[1] }));
    });
    const CATS = [['tiendav', 'tienda_av_t'], ['tiendama', 'tienda_ma_t'],
      ['tiendabo', 'tienda_bo_t'], ['tiendapa', 'tienda_pa_t'],
      ['tiendaha', 'tienda_ha_t'], ['tiendame', 'tienda_me_t'],
      ['tiendaav3', 'tienda_av3_t'], ['tiendapo', 'tienda_po_t']];
    CATS.forEach((k, i) => {
      const bx = x0 + (i % 4) * (W / 4 + 4), bw2 = W / 4 - 24;
      const by = 470 + Math.floor(i / 4) * 150;
      btn('page:' + k[0], bx, by, bw2, 130, T(k[1]), false,
        undefined, undefined, 26);
    });
    btn('page:tiendarec', x0, 790, W, 120, T('tienda_recarga'), false,
      undefined, undefined, 36);
    c.restore();
  }

  /** FASE 205 · cauce común de compra de la TIENDA (dos toques, la
   *  economía r85/r180 intacta): libre → equipa; con precio → arma y
   *  compra con _comprar (pp_compras) y aplica el equipado al vuelo. */
  _tiendaCompraFluye(tipo, id) {
    const mon = ((this.stats && this.stats.data.monedas) || 0) | 0;
    if (tipo === 'bola') {
      const skB = BOLA_ASPECTOS.find((s) => s.id === id);
      if (!skB) return;
      const nombreB = this._tiendaNombre(skB);
      if (this._aspectoLibre('bola', skB)) {
        try { localStorage.setItem('pp_bolaskin', skB.id); }
        catch (eB1) { /* */ }
        this._bolaTinte(skB);
        this.rules.message = T('msg_bola_skin', { v: nombreB });
        this.audio.playOsc(720, 900, 0.06, 'sine', 0.14, 0);
        return;
      }
      if (skB.coste == null) {
        this.rules.message =
          this._mesaLockTxt(skB.lock) || T('mesa_lock_hint');
        this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
        return;
      }
      if ((skB.coste | 0) > mon) {
        this.rules.message = T('shop_falta',
          { n: Math.max(1, (skB.coste | 0) - mon) });
        this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
        return;
      }
      const armB = this._compraArm;
      if (armB && armB.tipo === 'bola' && armB.id === skB.id) {
        if (this._comprar('bola', skB.id, skB.coste)) {
          try { localStorage.setItem('pp_bolaskin', skB.id); }
          catch (eB2) { /* */ }
          this._bolaTinte(skB);
          this.rules.message = T('shop_ok', { v: nombreB, n: skB.coste });
          this.audio.playOsc(720, 1180, 0.12, 'triangle', 0.16, 0);
        } else {
          this.rules.message = T('shop_falta', { n: skB.coste });
          this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
        }
        this._compraArm = null;
      } else {
        this._compraArm = { tipo: 'bola', id: skB.id };
        this.rules.message = T('shop_ask', { v: nombreB, n: skB.coste });
      }
      return;
    }
    // avatar / marco — el mismo cauce r156/r180 del MI PERFIL
    const defP = tipo === 'avatar' ? avatarDe(id) : marcoDe(id);
    if (!defP || !this._perfil) return;
    const nombreP = this._tiendaNombre(defP);
    if (this._perfilLibre(tipo, defP)) {
      this._perfil[tipo] = defP.id;
      this._perfilGuarda();
      this.rules.message = T('perfil_guardado');
      this.audio.playOsc(660, 990, 0.09, 'triangle', 0.14, 0);
      return;
    }
    if (defP.coste == null) {
      this.rules.message = this._lockNombre(defP);
      this.audio.playOsc(330, 260, 0.12, 'sine', 0.12, 0);
      return;
    }
    if ((defP.coste | 0) > mon) {
      this.rules.message = T('perfil_falta',
        { n: Math.max(1, (defP.coste | 0) - mon) });
      this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
      return;
    }
    const armP = this._compraArm;
    if (armP && armP.tipo === tipo && armP.id === defP.id) {
      if (this._comprar(tipo, defP.id, defP.coste)) {
        this._perfil[tipo] = defP.id;
        this._perfilGuarda();
        this.rules.message = T('perfil_compra_ok');
        this.audio.playOsc(720, 1180, 0.12, 'triangle', 0.16, 0);
      } else {
        this.rules.message = T('perfil_falta', { n: defP.coste });
        this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
      }
      this._compraArm = null;
    } else {
      this._compraArm = { tipo, id: defP.id };
      this.rules.message = T('perfil_compra',
        { v: nombreP, n: defP.coste });
    }
  }

"""


def aplica_pintores():
    """Inserta el bloque de pintores ANTES del banner de la sección del
    ARCANO (que empieza en el comentario previo a poderesDesbloqueados)."""
    marca = 'FASE 205 · LA TIENDA (encargo del dueño)'
    for f in [G, S12]:
        txt = lee(f)
        tag = f.split('/')[-1]
        if marca in txt:
            STATS.append(('4.2 pintores TIENDA', tag, 'ya aplicada'))
            continue
        i = txt.find('  poderesDesbloqueados() {')
        if i < 0:
            STATS.append(('4.2 pintores TIENDA', tag,
                          'poderesDesbloqueados ausente'))
            continue
        j = txt.rfind('  /* ============', 0, i)
        if j < 0:
            STATS.append(('4.2 pintores TIENDA', tag, 'banner no hallado'))
            continue
        escribe(f, txt[:j] + PINTORES + txt[j:])
        STATS.append(('4.2 pintores TIENDA', tag, 'OK'))


aplica_pintores()

# ── 4.3 · la galería del ARCANO muestra SÓLO los libres o comprados
sustituye(
    '4.3 ARCANO repinta (lista filtrada)',
    [G, S12],
    ("    const n = PODERES_PALA.length;\n"
     "    if (this._arconoIdx >= n) this._arconoIdx = n - 1;\n"
     "    if (this._arconoIdx < 0) this._arconoIdx = 0;\n"
     "    const p = PODERES_PALA[this._arconoIdx];"),
    ("    // FASE 205 · la galería muestra SÓLO los libres o comprados\n"
     "    // (orden del dueño): el registro completo vive en la TIENDA.\n"
     "    const listaA = this._arconoLista();\n"
     "    const n = listaA.length;\n"
     "    if (!n) return;\n"
     "    if (this._arconoIdx >= n) this._arconoIdx = n - 1;\n"
     "    if (this._arconoIdx < 0) this._arconoIdx = 0;\n"
     "    const p = listaA[this._arconoIdx];"),
    "const listaA = this._arconoLista();",
)

sustituye(
    '4.3b ARCANO flecha derecha',
    [G, S12],
    "      this._arconoIdx = Math.min(PODERES_PALA.length - 1, this._arconoIdx + 1);",
    "      this._arconoIdx = Math.min(this._arconoLista().length - 1,\n"
    "        this._arconoIdx + 1);",
    "this._arconoLista().length - 1,",
)

sustituye(
    '4.3c ARCANO entrar (índice en la lista filtrada)',
    [G, S12],
    ("      this._arconoIdx = Math.max(0, PODERES_PALA.findIndex(\n"
     "        (x) => x.id === 'bolaloca'));"),
    ("      this._arconoIdx = Math.max(0, this._arconoLista().findIndex(\n"
     "        (x) => x.id === 'bolaloca'));"),
    "this._arconoLista().findIndex(",
)

sustituye(
    '4.3d helper _arconoLista',
    [G, S12],
    "  /** REPIINTA el panel de la galería con el poder del índice vivo.",
    ("  /** FASE 205 · la galería del ARCANO muestra SÓLO los superpoderes\n"
     "   *  libres o comprados (orden del dueño: «el resto estarán en la\n"
     "   *  tienda») — el catálogo completo con candados vive en TIENDA ›\n"
     "   *  SUPERPODERES, donde además se COMPRAN con monedas. */\n"
     "  _arconoLista() {\n"
     "    let des = [];\n"
     "    try { des = this.poderesDesbloqueados(); } catch (eAL) { des = []; }\n"
     "    return PODERES_PALA.filter((p) => des.indexOf(p.id) >= 0);\n"
     "  }\n\n"
     "  /** REPIINTA el panel de la galería con el poder del índice vivo."),
    "_arconoLista() {\n",
    modo_antiguo := None,
) if False else sustituye(
    '4.3d helper _arconoLista',
    [G, S12],
    "  /** REPIINTA el panel de la galería con el poder del índice vivo.",
    ("  /** FASE 205 · la galería del ARCANO muestra SÓLO los superpoderes\n"
     "   *  libres o comprados (orden del dueño: «el resto estarán en la\n"
     "   *  tienda») — el catálogo completo con candados vive en TIENDA ›\n"
     "   *  SUPERPODERES, donde además se COMPRAN con monedas. */\n"
     "  _arconoLista() {\n"
     "    let des = [];\n"
     "    try { des = this.poderesDesbloqueados(); } catch (eAL) { des = []; }\n"
     "    return PODERES_PALA.filter((p) => des.indexOf(p.id) >= 0);\n"
     "  }\n\n"
     "  /** REPIINTA el panel de la galería con el poder del índice vivo."),
    "_arconoLista() {\n",
)

# ── 4.4 · la Criptonita COMPRADA ya no se retira (compra = desbloqueo)
sustituye(
    '4.4 cripto comprada se respeta',
    [G, S12],
    ("      const iCripto = lista.indexOf('cripto');\n"
     "      if (iCripto >= 0) {"),
    ("      const iCripto = lista.indexOf('cripto');\n"
     "      // FASE 205 · si la Criptonita se COMPRÓ en la TIENDA, el retiro\n"
     "      // r108 no corre: la compra es un desbloqueo real y estable.\n"
     "      if (iCripto >= 0 && !this._comprado('poder', 'cripto')) {"),
    "la compra es un desbloqueo real y estable",
)

print('PARTE 2b (pintores + ARCANO) aplicada:')
for n, t, s in STATS:
    print('  %-40s %-14s %s' % (n, t, s))
