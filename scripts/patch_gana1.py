#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GANA1 · fase 336 · SECCIÓN GANANCIAS EN LA TIENDA + TOPE ACTIVO DERIVADO.

Spec cerrada con el dueño (dos variantes del desbloqueador):
  · Permanente   — compra única, no caduca (p. ej. 400 → 600/día).
  · Temporal     — potenciador por fechas: fin = día de compra + N días.
  · Techo        — a futuro («próximamente»), converge en el mismo número.
topeActivo() = base (ECONOMIA.topeDia=400) + Σ permanentes + Σ vigentes.
Es DERIVADO (nunca se guarda): cobra() recorta contra él, ecoHoy() lo
expone y TODOS los contadores (ECONOMÍA, tiles «hoy X/N», aviso FIN,
megáfono) lo ven al instante — la economía data-driven de la casa (r241
ECON1) hace el resto sin tocar pintores.

Sección GANANCIAS de la tienda: entradas por el hit RECARGAR MONEDAS y
por la CTA nueva de MI PERFIL › ECONOMÍA. Productos 100% data-driven de
DESBLOQUEADORES_GANANCIAS (c02): una fila = un producto.

Patrón de la casa: reemplazo EXACTO con conteo==1 por parche (aborta si
algo no casa — nada a medias). Monolito vivo parcheado in situ (src/
congelada, ver golden).
"""
from pathlib import Path

RAIZ = Path('/tmp/cpp_fix')
GAME = RAIZ / 'public' / 'game.html'

# ──────────────────────────────────────────────────────────────────────
# P1 · c02 · TABLA DESBLOQUEADORES (después de ECONOMIA_MODOS)
# ──────────────────────────────────────────────────────────────────────
P1_VIEJO = """  { id: 'logro',   tile: null,           ek: 'eco_m_logro',   cap: null,               acc: 'logro' },
];
"""
P1_NUEVO = """  { id: 'logro',   tile: null,           ek: 'eco_m_logro',   cap: null,               acc: 'logro' },
];

/* fase 336 · GANA1 · DESBLOQUEADORES DE GANANCIAS — la sección GANANCIAS
 * de la TIENDA vende subidas del tope diario (ECONOMIA.topeDia). UNA fila
 * aquí = un producto en la tienda + su efecto en topeActivo() (spec del
 * dueño: «categoría nueva, tabla de configuración: añadir productos será
 * sólo añadir filas, sin tocar lógica»). Dos variantes cerradas:
 *   · tipo 'permanente' — compra única, no caduca (estado: desbloqueos.perm).
 *   · tipo 'temporal'   — potenciador con FECHA: fin = día de compra +
 *     dias (formato local YYYY-MM-DD, el MISMO del día económico); los
 *     caducados se purgan al iniciar sesión y en la rueda diaria de cobra().
 * mas   = monedas extra por día que concede (se SUMA al tope activo).
 * coste = precio en el monedero (compra por el cauce r85 con FX de vuelo).
 * futuro= fila a VISTA («próximamente») — se muestra SIN precio vivo y su
 *         clic avisa honesto; cuando aterrice, convergerá en el mismo
 *         número: topeActivo() = base + Σ permanentes + Σ potenciadores. */
const DESBLOQUEADORES_GANANCIAS = [
  { id: 'gan_perma', tipo: 'permanente', mas: 200, coste: 1200,
    es: 'Desbloqueador de ganancias', en: 'Earnings Unlock',
    des: 'Tope diario +200 para siempre: 400 → 600 monedas',
    den: 'Daily cap +200 forever: 400 → 600 coins' },
  { id: 'gan_pot7', tipo: 'temporal', dias: 7, mas: 300, coste: 600,
    es: 'Potenciador de ganancias · 7 días',
    en: 'Earnings Booster · 7 days',
    des: 'Tope diario +300 durante 7 días: 400 → 700 monedas',
    den: 'Daily cap +300 for 7 days: 400 → 700 coins' },
  { id: 'gan_techo', tipo: 'permanente', mas: 400, coste: 3000, futuro: true,
    es: 'Desbloqueador de techo de monedas',
    en: 'Coin Ceiling Unlock',
    des: 'Próximamente: el siguiente nivel del tope diario',
    den: 'Coming soon: the next daily-cap level' },
];
"""

# ──────────────────────────────────────────────────────────────────────
# P2 · GameStats · estado desbloqueos en el data literal
# ──────────────────────────────────────────────────────────────────────
P2_VIEJO = """      diaEco: { dia: '', total: 0, cnt: {}, por: {} },
    };
"""
P2_NUEVO = """      diaEco: { dia: '', total: 0, cnt: {}, por: {} },
      // fase 336 · GANA1 · desbloqueadores de GANANCIAS comprados: perm =
      // ids permanentes; boosts = potenciadores {id, fin} con fecha fin
      // (YYYY-MM-DD local — el MISMO formato del día económico). El TOPE
      // ACTIVO es derivado (topeActivo()); aquí sólo vive el estado
      // comprado, nunca el número resultante.
      desbloqueos: { perm: [], boosts: [] },
    };
"""

# ──────────────────────────────────────────────────────────────────────
# P3 · GameStats · migración tolerante + purga AL INICIAR SESIÓN
# ──────────────────────────────────────────────────────────────────────
P3_VIEJO = """    if (!this.data.diaEco || typeof this.data.diaEco !== 'object' ||
        typeof this.data.diaEco.total !== 'number') {
      this.data.diaEco = { dia: '', total: 0, cnt: {}, por: {} };
    }
  }
"""
P3_NUEVO = """    if (!this.data.diaEco || typeof this.data.diaEco !== 'object' ||
        typeof this.data.diaEco.total !== 'number') {
      this.data.diaEco = { dia: '', total: 0, cnt: {}, por: {} };
    }
    // fase 336 · GANA1 · migración tolerante de desbloqueadores (datos
    // viejos) + purga de potenciadores CADUCADOS AL INICIAR SESIÓN — las
    // monedas ya ganadas jamás se tocan: el tope sólo limita lo que ENTRA.
    if (!this.data.desbloqueos || typeof this.data.desbloqueos !== 'object' ||
        !Array.isArray(this.data.desbloqueos.perm)) {
      this.data.desbloqueos = { perm: [], boosts: [] };
    }
    if (!Array.isArray(this.data.desbloqueos.boosts)) {
      this.data.desbloqueos.boosts = [];
    }
    this._ganPurgaBoosts();
  }
"""

# ──────────────────────────────────────────────────────────────────────
# P4a · ecoHoy · el tope visible ES el ACTIVO (+ desglose base/extra)
# ──────────────────────────────────────────────────────────────────────
P4A_VIEJO = """    return {
      dia: E.dia || '',
      total: (E.total | 0),
      tope: ECONOMIA.topeDia,
      globalTope: (E.total | 0) >= ECONOMIA.topeDia,
      monedas: (this.data.monedas | 0),
      filas,
    };
"""
P4A_NUEVO = """    return {
      dia: E.dia || '',
      total: (E.total | 0),
      // fase 336 · GANA1 · el tope visible ES el ACTIVO (base + permanentes
      // + potenciadores vigentes); base/extra para el desglose de ECONOMÍA.
      tope: this.topeActivo(),
      base: ECONOMIA.topeDia | 0,
      extra: Math.max(0, this.topeActivo() - (ECONOMIA.topeDia | 0)),
      globalTope: (E.total | 0) >= this.topeActivo(),
      monedas: (this.data.monedas | 0),
      filas,
    };
"""

# ──────────────────────────────────────────────────────────────────────
# P4b · GameStats · métodos _ganFecha / _ganPurgaBoosts / topeActivo
# ──────────────────────────────────────────────────────────────────────
P4B_VIEJO = """      monedas: (this.data.monedas | 0),
      filas,
    };
  }

  unlock(key) {
"""
P4B_NUEVO = """      monedas: (this.data.monedas | 0),
      filas,
    };
  }

  /* fase 336 · GANA1 · fecha local YYYY-MM-DD — el MISMO formato que
   * cobra() usa para el día económico (una sola verdad por día). */
  _ganFecha(d) {
    const dd = d || new Date();
    const p2 = (v) => (v < 10 ? '0' : '') + v;
    return dd.getFullYear() + '-' + p2(dd.getMonth() + 1) + '-' +
      p2(dd.getDate());
  }

  /* fase 336 · GANA1 · purga los potenciadores CADUCADOS (fin < hoy).
   * Las monedas ya ganadas jamás se tocan: el tope sólo limita lo que
   * ENTRA (spec del dueño). Corre al iniciar sesión, en la rueda diaria
   * de cobra() y como guard barato dentro de topeActivo(). */
  _ganPurgaBoosts(hoy) {
    const D = this.data.desbloqueos;
    if (!D || !Array.isArray(D.boosts)) return;
    const h = hoy || this._ganFecha();
    const antes = D.boosts.length;
    D.boosts = D.boosts.filter((b) => b && b.id &&
      typeof b.fin === 'string' && b.fin >= h);
    if (D.boosts.length !== antes) this.save();
  }

  /* fase 336 · GANA1 · EL ÚNICO NÚMERO (spec del dueño: «convergiendo en
   * ese único número»): tope diario ACTIVO del jugador = base
   * (ECONOMIA.topeDia) + Σ desbloqueadores permanentes comprados +
   * Σ potenciadores temporales vigentes. Es DERIVADO — nunca se guarda:
   * comprar en la tienda lo recalcula al instante en cobra(), ecoHoy(),
   * el panel ECONOMÍA, los tiles «hoy X/N» y el aviso FIN. */
  topeActivo() {
    const base = (typeof ECONOMIA === 'object' && ECONOMIA)
      ? (ECONOMIA.topeDia | 0) : 0;
    let extra = 0;
    const D = this.data.desbloqueos;
    if (D) {
      const TAB = (typeof DESBLOQUEADORES_GANANCIAS !== 'undefined')
        ? DESBLOQUEADORES_GANANCIAS : [];
      for (const id of (D.perm || [])) {
        const def = TAB.find((d) => d.id === id);
        if (def && def.mas) extra += def.mas | 0;
      }
      this._ganPurgaBoosts();
      for (const b of (D.boosts || [])) {
        const def = TAB.find((d) => d.id === b.id);
        if (def && def.mas) extra += def.mas | 0;
      }
    }
    return base + extra;
  }

  unlock(key) {
"""

# ──────────────────────────────────────────────────────────────────────
# P5 · cobra() · el recorte global va contra el tope ACTIVO
# ──────────────────────────────────────────────────────────────────────
P5_VIEJO = "    const libre = Math.max(0, (ECONOMIA.topeDia | 0) - (E.total | 0));"
P5_NUEVO = ("    // fase 336 · GANA1 · el recorte global va contra el tope ACTIVO\n"
            "    // (base + desbloqueadores comprados — cobra() sigue siendo el\n"
            "    // ÚNICO punto de cobro y el tope NO se esquiva por olvido).\n"
            "    const libre = Math.max(0, this.topeActivo() - (E.total | 0));")

# ──────────────────────────────────────────────────────────────────────
# P6 · cobra() · la rueda del día purga potenciadores caducados
# ──────────────────────────────────────────────────────────────────────
P6_VIEJO = """    if (!this.data.diaEco || typeof this.data.diaEco !== 'object' ||
        this.data.diaEco.dia !== hoy) {
      this.data.diaEco = { dia: hoy, total: 0, cnt: {}, por: {}, sub: {} };   // rueda del día
    }
"""
P6_NUEVO = """    if (!this.data.diaEco || typeof this.data.diaEco !== 'object' ||
        this.data.diaEco.dia !== hoy) {
      this.data.diaEco = { dia: hoy, total: 0, cnt: {}, por: {}, sub: {} };   // rueda del día
    }
    this._ganPurgaBoosts(hoy);   // fase 336 · GANA1 · el nuevo día purga caducados
"""

# ──────────────────────────────────────────────────────────────────────
# P7 · _tiendaDef · resolver defs de ganancia
# ──────────────────────────────────────────────────────────────────────
P7_VIEJO = """    if (tipo === 'av3d') return this._av3Def(id);
    return null;
  }
"""
P7_NUEVO = """    if (tipo === 'av3d') return this._av3Def(id);
    // fase 336 · GANA1 · los desbloqueadores de ganancias viven en su
    // tabla c02 (data-driven: una fila = un producto).
    if (tipo === 'ganancia') {
      return DESBLOQUEADORES_GANANCIAS.find((g) => g.id === id) || null;
    }
    return null;
  }
"""

# ──────────────────────────────────────────────────────────────────────
# P8 · _tiendaItems · rama ganancia (estados: comprado/precio/candado/
#      proximo)
# ──────────────────────────────────────────────────────────────────────
P8_VIEJO = """          precio: pr });
      }
    }
    return out;
  }
"""
P8_NUEVO = """          precio: pr });
      }
    } else if (tipo === 'ganancia') {
      // fase 336 · GANA1 · desbloqueadores de GANANCIAS (spec del dueño):
      // permanente (compra única) · temporal (potenciador con fecha) ·
      // techo a futuro (VISTA, sin precio vivo). Data-driven de c02.
      const Dg = (this.stats && this.stats.data.desbloqueos) ||
        { perm: [], boosts: [] };
      for (const it of DESBLOQUEADORES_GANANCIAS) {
        if (it.futuro) {
          out.push({ def: it, nombre: this._tiendaNombre('ganancia', it),
            estado: 'proximo', precio: null });
          continue;
        }
        const yaG = it.tipo === 'permanente'
          ? (Dg.perm || []).indexOf(it.id) >= 0
          : (Dg.boosts || []).some((b) => b && b.id === it.id);
        out.push({ def: it, nombre: this._tiendaNombre('ganancia', it),
          estado: yaG ? 'comprado'
            : ((it.coste | 0) <= mon ? 'precio' : 'candado'),
          precio: it.coste | 0 });
      }
    }
    return out;
  }
"""

# ──────────────────────────────────────────────────────────────────────
# P9 · static TIENDA · montada la sección gana → ganancia
# ──────────────────────────────────────────────────────────────────────
P9_VIEJO = """    montadas: { avat: 'avatar', marco: 'marco', bola: 'bola', mesa: 'mesa',
                hall: 'hall', poder: 'poder', av3d: 'av3d' },
"""
P9_NUEVO = """    montadas: { avat: 'avatar', marco: 'marco', bola: 'bola', mesa: 'mesa',
                hall: 'hall', poder: 'poder', av3d: 'av3d',
                gana: 'ganancia' },   // fase 336 · GANA1 · la sección GANANCIAS
"""

# ──────────────────────────────────────────────────────────────────────
# P10 · drawMenuTiendaSub · rama GANANCIAS (cabecera con el estado del
#      día + tarjetas anchas con efecto real, tipo y caducidad honesta)
# ──────────────────────────────────────────────────────────────────────
P10_VIEJO = """      c.restore();
      return true;
    }
    // rejilla de MEDALLONES (el montaje Mi perfil) — 3 por página
"""
P10_NUEVO = """      c.restore();
      return true;
    }
    if (tipo === 'ganancia') {
      // fase 336 · GANA1 · SECCIÓN GANANCIAS (dueño: «categoría nueva
      // Desbloqueadores de ganancias»): tarjetas anchas (lenguaje de las
      // salas) — icono de moneda + nombre + EFECTO real + tipo + estado
      // honesto. El tope HOY (el número único) arriba. Productos de la
      // tabla c02 DESBLOQUEADORES_GANANCIAS (una fila = un producto).
      const ecoG = (this.stats && this.stats.ecoHoy)
        ? this.stats.ecoHoy()
        : { total: 0, tope: ECONOMIA.topeDia | 0, globalTope: false,
            extra: 0, base: ECONOMIA.topeDia | 0 };
      const Dg = (this.stats && this.stats.data.desbloqueos) ||
        { perm: [], boosts: [] };
      // ── cabecera: estado del día + tope ACTIVO (el único número)
      const yH = y0 - 6;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.font = '800 30px Outfit, system-ui, sans-serif';
      c.fillStyle = ecoG.globalTope ? '#ff9d5c' : '#ffffff';
      c.fillText(T('eco_tile_hoy', { m: ecoG.total, t: ecoG.tope }),
        T2.x + 44, yH + 30);
      if (ecoG.extra > 0) {
        c.font = '700 24px Outfit, system-ui, sans-serif';
        c.fillStyle = '#8ce99a';
        c.fillText(T('gan_desglose', { b: ecoG.base, e: ecoG.extra,
          t: ecoG.tope }), T2.x + 44, yH + 66);
      }
      if (ecoG.globalTope) {
        // chip TOPE DIARIO (fallback pintado — el arte TopeMonedas.png del
        // dueño se enchufará en su fase; hoy el estado se dice AQUÍ, con
        // el MISMO texto naranja que la Economía y el FIN)
        const chT = T('eco_tile_global');
        c.font = '900 20px Outfit, system-ui, sans-serif';
        const wCh = c.measureText(chT).width + 34;
        this._vestRR(c, T2.x + T2.w - wCh - 44, yH + 2, wCh, 44, 22);
        c.fillStyle = 'rgba(255,120,60,0.18)'; c.fill();
        c.strokeStyle = 'rgba(255,157,92,0.9)'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#ff9d5c';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(chT, T2.x + T2.w - wCh / 2 - 44, yH + 25);
        c.textBaseline = 'alphabetic'; c.textAlign = 'left';
      }
      // ── tarjetas anchas (2 columnas — 3 productos caben sobrados)
      const cW3 = 800, cH3 = 250, gx3 = 30, gy3 = 28;
      const x03 = T2.x + (T2.w - (cW3 * 2 + gx3)) / 2;
      const y03 = y0 + 88;
      items.forEach((it, i) => {
        const gx = x03 + (i % 2) * (cW3 + gx3);
        const gy = y03 + Math.floor(i / 2) * (cH3 + gy3);
        const defG = it.def;
        const proximo = it.estado === 'proximo';
        const tuyo = it.estado === 'comprado';
        const esPerm = defG.tipo === 'permanente';
        const boostVig = (!esPerm && tuyo)
          ? (Dg.boosts || []).find((b) => b && b.id === defG.id) : null;
        const idxG = rects.length;
        if (!proximo) {
          rects.push({ x: gx, y: gy, w: cW3, h: cH3,
            id: 'tiendac:ganancia:' + defG.id });
        }
        const hovG = this.menuHover.includes(idxG);
        this._vestPlaca73(c, gx, gy, cW3, cH3, 22);
        this._vestRR(c, gx, gy, cW3, cH3, 22);
        c.fillStyle = tuyo ? 'rgba(245,200,66,0.14)' : 'rgba(10,16,28,0.8)';
        c.fill();
        c.strokeStyle = tuyo ? 'rgba(255,210,87,0.9)'
          : (proximo ? 'rgba(150,160,175,0.5)'
            : (hovG ? '#ffffff' : 'rgba(53,196,255,0.6)'));
        c.lineWidth = tuyo ? 6 : (hovG && !proximo ? 5 : 3);
        c.stroke();
        // pozo del icono: la MONEDA del dueño (la misma de los precios)
        const icX = gx + 96, icY = gy + cH3 / 2;
        c.fillStyle = 'rgba(8,14,28,0.82)';
        c.beginPath(); c.arc(icX, icY, 62, 0, Math.PI * 2); c.fill();
        c.strokeStyle = tuyo ? '#f5c842'
          : (proximo ? 'rgba(150,160,175,0.5)' : '#35c8ff');
        c.lineWidth = tuyo ? 7 : 5;
        c.beginPath(); c.arc(icX, icY, 62, 0, Math.PI * 2); c.stroke();
        this._tiendaMoneda(c, icX, icY, 34);
        if (proximo) {
          c.fillStyle = 'rgba(6,10,18,0.75)';
          c.beginPath(); c.arc(icX, icY, 62, 0, Math.PI * 2); c.fill();
          PP_ICONS.candado(c, icX, icY, 1.6);
        }
        if (tuyo) this._tiendaSello(c, icX, icY, 56);
        // nombre (elipsis honesta de la casa — nunca cortar a ciegas)
        c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        const txG = gx + 190, maxW3 = gx + cW3 - txG - 28;
        c.fillStyle = '#ffffff';
        let f3 = 30;
        c.font = `800 ${f3}px Outfit, system-ui, sans-serif`;
        let nm3 = String(it.nombre);
        while (f3 > 20 && c.measureText(nm3).width > maxW3) {
          f3 -= 2;
          c.font = `800 ${f3}px Outfit, system-ui, sans-serif`;
        }
        c.fillText(nm3, txG, gy + 64);
        // efecto REAL (des/den del producto — data-driven)
        let ef3 = __ppLang === 'en' ? String(defG.den || defG.des || '')
          : String(defG.des || defG.den || '');
        const ef0 = ef3;
        c.fillStyle = '#9fc3e8';
        c.font = '600 22px Outfit, system-ui, sans-serif';
        while (c.measureText(ef3).width > maxW3 && ef3.length > 4) {
          ef3 = ef3.slice(0, -1);
        }
        if (ef3 !== ef0) ef3 = ef3.replace(/[\\s!.]+$/, '') + '…';
        c.fillText(ef3, txG, gy + 104);
        // tipo: PERMANENTE o N DÍAS (+M/DÍA)
        c.fillStyle = '#7dd7ff';
        c.font = '700 20px Outfit, system-ui, sans-serif';
        c.fillText(esPerm ? T('gan_perm_lbl')
          : T('gan_temp_lbl', { d: defG.dias | 0, m: defG.mas | 0 }),
          txG, gy + 138);
        // pie de estado (precio · activo · candado · próximamente)
        const pieG = gy + cH3 - 34;
        if (proximo) {
          c.fillStyle = '#93a1b0';
          c.font = '700 24px Outfit, system-ui, sans-serif';
          c.fillText(T('gan_proximo'), txG, pieG);
        } else if (tuyo) {
          const estTxt = boostVig
            ? T('gan_activo_hasta', { f: boostVig.fin || '' })
            : T('own_comprado');
          c.fillStyle = '#ffdf7e';
          c.font = '800 24px Outfit, system-ui, sans-serif';
          c.fillText(estTxt, txG, pieG);
        } else if (it.estado === 'precio') {
          c.font = '700 26px Outfit, system-ui, sans-serif';
          const wP3 = c.measureText(String(it.precio)).width;
          this._tiendaMoneda(c, txG + wP3 / 2 - 17, pieG - 9, 14);
          c.fillStyle = '#f5c842';
          c.fillText(String(it.precio), txG + wP3 / 2, pieG);
        } else {
          c.fillStyle = '#ffa94d';
          c.font = '700 24px Outfit, system-ui, sans-serif';
          const monG2 = ((this.stats && this.stats.data.monedas) || 0) | 0;
          c.fillText(T('shop_falta',
            { n: Math.max(1, (defG.coste | 0) - monG2) }), txG, pieG);
        }
      });
      // el modal del cauce r85 por encima de las tarjetas (mismo contrato)
      this._tiendaModal(c, rects, T2);
      c.restore();
      return true;
    }
    // rejilla de MEDALLONES (el montaje Mi perfil) — 3 por página
"""

# ──────────────────────────────────────────────────────────────────────
# P11 · case 'tiendac' · intercept de ganancia (antes del yaTiene genérico)
# ──────────────────────────────────────────────────────────────────────
P11_VIEJO = """        const defC = this._tiendaDef(tipoC, idC);
        if (defC) {
          // AVT5 · fase 323 · AVATAR 3D con candado de campeonato: el
"""
P11_NUEVO = """        const defC = this._tiendaDef(tipoC, idC);
        if (defC) {
          // fase 336 · GANA1 · DESBLOQUEADORES: los futuros avisan
          // «próximamente» (sin precio vivo); ya activos avisan; los
          // comprables abren el modal del cauce r85 (shop:si) como toda
          // la tienda. El APLICA vive en _compraConcreta → _gananciaAplica.
          if (tipoC === 'ganancia') {
            if (defC.futuro) {
              this.rules.message = T('gan_proximo');
              this.audio.playOsc(330, 260, 0.12, 'sine', 0.16, 0);
            } else {
              const Dg = (this.stats && this.stats.data.desbloqueos) ||
                { perm: [], boosts: [] };
              const yaG = defC.tipo === 'permanente'
                ? (Dg.perm || []).indexOf(idC) >= 0
                : (Dg.boosts || []).some((b) => b && b.id === idC);
              const monG = ((this.stats && this.stats.data.monedas) || 0) | 0;
              if (yaG) {
                this.rules.message = defC.tipo === 'permanente'
                  ? T('gan_ya_perm') : T('gan_ya_temp');
                this.audio.playOsc(720, 720, 0.06, 'sine', 0.10, 0);
              } else if ((defC.coste | 0) <= monG) {
                this._tiendaCompra = { tipo: 'ganancia', id: idC };
                this.audio.playOsc(520, 780, 0.08, 'sine', 0.12, 0);
              } else {
                this.rules.message = T('shop_falta',
                  { n: Math.max(1, (defC.coste | 0) - monG) });
                this.audio.playOsc(330, 260, 0.12, 'sine', 0.16, 0);
              }
            }
            this.drawMenu();
            break;
          }
          // AVT5 · fase 323 · AVATAR 3D con candado de campeonato: el
"""

# ──────────────────────────────────────────────────────────────────────
# P12 · _compraConcreta · aplicar ganancia + mensaje con el nuevo tope
# ──────────────────────────────────────────────────────────────────────
P12_VIEJO = """              try { this.net.sendRel({ k: 'av3', id: def.id }); } catch { /* */ }
            }
          }
        }
        this.rules.message = tc.tipo === 'av3d'
          ? T('tienda_av3_compra_ok')
          : T('shop_ok', { v: this._tiendaNombre(tc.tipo, def), n: coste });
"""
P12_NUEVO = """              try { this.net.sendRel({ k: 'av3', id: def.id }); } catch { /* */ }
            }
          }
        } else if (tc.tipo === 'ganancia') {
          // fase 336 · GANA1 · el desbloqueador se APLICA al estado (perm
          // o boost con fecha) — el tope ACTIVO sube al instante en
          // cobra(), ecoHoy(), ECONOMÍA, tiles y aviso FIN.
          this._gananciaAplica(def);
        }
        this.rules.message = tc.tipo === 'av3d'
          ? T('tienda_av3_compra_ok')
          : tc.tipo === 'ganancia'
            ? T('gan_compra_ok', { t: (this.stats && this.stats.topeActivo)
              ? this.stats.topeActivo() : 0 })
            : T('shop_ok', { v: this._tiendaNombre(tc.tipo, def), n: coste });
"""

# ──────────────────────────────────────────────────────────────────────
# P13 · case 'shop' · RECARGAR MONEDAS abre la sección GANANCIAS
# ──────────────────────────────────────────────────────────────────────
P13_VIEJO = """        if (arg === 'recargar') {
          this.rules.message = T('mon_hint');
          this.audio.playOsc(880, 1180, 0.09, 'triangle', 0.13, 0);
          this.drawMenu();
          break;
        }
"""
P13_NUEVO = """        if (arg === 'recargar') {
          // fase 336 · GANA1 · «RECARGAR MONEDAS» abre la SECCIÓN GANANCIAS
          // (dueño: «categoría nueva de desbloqueadores que suben el tope»)
          // — el aviso mon_hint se jubila: la superficie real sustituye al
          // texto. Mismo blip de entrada que las secciones montadas.
          this.audio.playOsc(660, 990, 0.07, 'triangle', 0.14, 0);
          this.menuPage = 'tienda_gana';
          this.drawMenu();
          break;
        }
"""

# ──────────────────────────────────────────────────────────────────────
# P14 · drawMenuEconomia · desglose del tope activo + CTA a GANANCIAS
# ──────────────────────────────────────────────────────────────────────
P14_VIEJO = """    // nota de política al pie
    c.fillStyle = '#6b7a8a'; c.font = '600 22px Outfit, system-ui, sans-serif';
    c.fillText(T('eco_politica', { t: eco0.tope }), x0 + 10,
      y0 + Math.ceil(filas.length / 2) * (hF + sep) + 46);
    c.textAlign = 'left';
    c.restore();
  }
"""
P14_NUEVO = """    // nota de política al pie
    const yFoot = y0 + Math.ceil(filas.length / 2) * (hF + sep) + 46;
    c.fillStyle = '#6b7a8a'; c.font = '600 22px Outfit, system-ui, sans-serif';
    c.fillText(T('eco_politica', { t: eco0.tope }), x0 + 10, yFoot);
    c.textAlign = 'left';
    // fase 336 · GANA1 · DESGLOSE del tope ACTIVO + CTA a la sección
    // GANANCIAS de la tienda (comprar desbloqueadores que suben el tope).
    if (eco0.extra > 0) {
      c.fillStyle = '#8ce99a';
      c.font = '700 24px Outfit, system-ui, sans-serif';
      c.fillText(T('gan_desglose', { b: eco0.base, e: eco0.extra,
        t: eco0.tope }), x0 + 10, yFoot + 40);
    }
    btn('gana:tienda', x0 + 10, yFoot + 62, 560, 58,
      T('gan_subir'), false, 'gold', undefined, 26);
    c.restore();
  }
"""

# ──────────────────────────────────────────────────────────────────────
# P15 · despachador · case 'gana' (CTA de ECONOMÍA abre la sub-cartela)
# ──────────────────────────────────────────────────────────────────────
P15_VIEJO = """      case 'tpag': {
        // TIENDA1 · fase 238 · paginación ‹ › de las sub-cartelas (el
"""
P15_NUEVO = """      case 'gana': {
        // fase 336 · GANA1 · CTA de MI PERFIL › ECONOMÍA: abre la sección
        // GANANCIAS de la tienda (desbloqueadores que suben el tope
        // diario). La sub-cartela es la página 'tienda_gana' estándar.
        if (arg === 'tienda') {
          this.audio.playOsc(660, 990, 0.07, 'triangle', 0.14, 0);
          this.menuPage = 'tienda_gana';
          this.drawMenu();
        }
        break;
      }
      case 'tpag': {
        // TIENDA1 · fase 238 · paginación ‹ › de las sub-cartelas (el
"""

# ──────────────────────────────────────────────────────────────────────
# P16 · i18n ES + EN (junto a tienda_t_*)
# ──────────────────────────────────────────────────────────────────────
P16A_VIEJO = "    tienda_t_poder: 'SUPERPODERES',"
P16A_NUEVO = """    tienda_t_poder: 'SUPERPODERES',
    /* fase 336 · GANA1 · desbloqueadores de ganancias (tienda): el tope
     * diario se compra en la sección GANANCIAS y TODO converge en el
     * topeActivo() de GameStats (base + permanentes + potenciadores). */
    tienda_t_gana: 'GANANCIAS',
    gan_subir: 'GANANCIAS · Subir el tope diario',
    gan_desglose: 'Tope base {b} + desbloqueadores +{e} = {t} al día',
    gan_compra_ok: '¡Tope diario subido: {t} monedas al día!',
    gan_activo_hasta: 'ACTIVO hasta {f}',
    gan_proximo: 'Próximamente',
    gan_ya_perm: 'Ya tienes este desbloqueador (permanente)',
    gan_ya_temp: 'Este potenciador ya está activo',
    gan_perm_lbl: 'PERMANENTE',
    gan_temp_lbl: '{d} DÍAS · +{m}/día',"""
P16B_VIEJO = "    tienda_t_poder: 'SUPERPOWERS',"
P16B_NUEVO = """    tienda_t_poder: 'SUPERPOWERS',
    /* fase 336 · GANA1 · earnings unlockers (shop): the daily cap is
     * bought in the EARNINGS section and everything converges on
     * GameStats' topeActivo() (base + permanent + boosters). */
    tienda_t_gana: 'EARNINGS',
    gan_subir: 'EARNINGS · Raise the daily cap',
    gan_desglose: 'Base cap {b} + unlocks +{e} = {t} a day',
    gan_compra_ok: 'Daily cap raised: {t} coins a day!',
    gan_activo_hasta: 'ACTIVE until {f}',
    gan_proximo: 'Coming soon',
    gan_ya_perm: 'You already own this unlock (permanent)',
    gan_ya_temp: 'This booster is already active',
    gan_perm_lbl: 'PERMANENT',
    gan_temp_lbl: '{d} DAYS · +{m}/day',"""

# ──────────────────────────────────────────────────────────────────────
# P17 · Game class · _gananciaAplica (junto a _compraConcreta)
# ──────────────────────────────────────────────────────────────────────
P17_VIEJO = """      } else {
        this.rules.message = T('shop_falta', { n: coste });
        this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
      }
    }
    this.drawMenu();
  }
"""
P17_NUEVO = """      } else {
        this.rules.message = T('shop_falta', { n: coste });
        this.audio.playOsc(330, 260, 0.12, 'sine', 0.14, 0);
      }
    }
    this.drawMenu();
  }

  /* fase 336 · GANA1 · aplica el desbloqueador COMPRADO (el cauce r85 ya
   * descontó el monedero y registró la compra): permanente →
   * desbloqueos.perm; temporal → boost {id, fin} con fin = HOY + dias
   * (el día de compra cuenta). Re-comprar un potenciador vigente lo
   * EXTIENDE desde hoy (nueva fecha fin, no se apilan). topeActivo() es
   * derivado: TODOS los contadores lo ven al instante. */
  _gananciaAplica(def) {
    if (!this.stats || !this.stats.data || !this.stats.save) return;
    if (!this.stats.data.desbloqueos ||
        typeof this.stats.data.desbloqueos !== 'object') {
      this.stats.data.desbloqueos = { perm: [], boosts: [] };
    }
    const D = this.stats.data.desbloqueos;
    if (def.tipo === 'permanente') {
      if (!Array.isArray(D.perm)) D.perm = [];
      if (D.perm.indexOf(def.id) < 0) D.perm.push(def.id);
    } else {
      if (!Array.isArray(D.boosts)) D.boosts = [];
      const fin = new Date();
      fin.setDate(fin.getDate() + Math.max(1, def.dias | 0));
      const finS = this.stats._ganFecha(fin);
      const ya = D.boosts.find((b) => b && b.id === def.id);
      if (ya) ya.fin = finS;   // re-compra = EXTENSIÓN desde hoy
      else D.boosts.push({ id: def.id, fin: finS });
    }
    this.stats.save();
  }
"""


def main():
    txt = GAME.read_text(encoding='utf-8')
    total = 0
    for nombre, viejo, nuevo in [
        ('P1 tabla DESBLOQUEADORES_GANANCIAS (c02)', P1_VIEJO, P1_NUEVO),
        ('P2 data.desbloqueos en GameStats', P2_VIEJO, P2_NUEVO),
        ('P3 migración + purga al iniciar sesión', P3_VIEJO, P3_NUEVO),
        ('P4a ecoHoy con topeActivo + base/extra', P4A_VIEJO, P4A_NUEVO),
        ('P4b métodos _ganFecha/_ganPurgaBoosts/topeActivo', P4B_VIEJO, P4B_NUEVO),
        ('P5 cobra() recorta contra topeActivo', P5_VIEJO, P5_NUEVO),
        ('P6 cobra() rueda diaria purga', P6_VIEJO, P6_NUEVO),
        ('P7 _tiendaDef ganancia', P7_VIEJO, P7_NUEVO),
        ('P8 _tiendaItems rama ganancia', P8_VIEJO, P8_NUEVO),
        ('P9 montadas gana', P9_VIEJO, P9_NUEVO),
        ('P10 drawMenuTiendaSub rama ganancia', P10_VIEJO, P10_NUEVO),
        ('P11 tiendac intercept ganancia', P11_VIEJO, P11_NUEVO),
        ('P12 _compraConcreta aplica + mensaje', P12_VIEJO, P12_NUEVO),
        ('P13 recargar abre GANANCIAS', P13_VIEJO, P13_NUEVO),
        ('P14 Economía desglose + CTA', P14_VIEJO, P14_NUEVO),
        ('P15 case gana en despachador', P15_VIEJO, P15_NUEVO),
        ('P16a i18n ES', P16A_VIEJO, P16A_NUEVO),
        ('P16b i18n EN', P16B_VIEJO, P16B_NUEVO),
        ('P17 _gananciaAplica en Game', P17_VIEJO, P17_NUEVO),
    ]:
        n = txt.count(viejo)
        if n != 1:
            raise SystemExit('FALLO %s: %d ocurrencias (esperaba 1)' % (nombre, n))
        txt = txt.replace(viejo, nuevo)
        total += 1
        print('· OK', nombre)
    GAME.write_text(txt, encoding='utf-8')
    print('GANA1 · %d parches aplicados a %s' % (total, GAME))


if __name__ == '__main__':
    main()
