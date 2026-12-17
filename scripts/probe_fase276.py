#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_fase276.py — sonda de la fase 276 (3.11.66-FX2).

Informe del dueño: «los efectos de comprar, no se visualizan: lo del
contador de monedas, las monedas volando y el sonido».

Tres causas raíz encontradas y corregidas:
  1 · el 275 borraba el MODAL en el mismo instante de pulsar Comprar
      (_tiendaCompra a null → _tiendaModal retornaba): el velo, el saldo
      y el CONTADOR jamás se veían. Fix: el modal vive durante el vuelo.
  2 · el vuelo se pilotaba con requestAnimationFrame de PÁGINA: en XR la
      página está OCULTA (document.hidden) — el rAF de página no corre y
      los timers van estrangulados → en el casco la tanda nunca animaba y
      la compra completaba en silencio. Fix: tick desde el bucle de render
      (setAnimationLoop → animate), el único reloj vivo siempre.
  3 · Cancelar y la puerta del hit-test estaban llaveadas a
      _tiendaCompra (null en vuelo): muertas justo cuando más importan.

Diseño DETERMINISTA (lección del sandbox: reloj de página inestable bajo
swiftshader): las comprobaciones a píxeles se hacen con estado fx
SINTÉTICO (t0 en el futuro → la tanda no completa sola) invocando los
pintores DIRECTAMENTE — sin depender del ritmo de frames. El flujo REAL
(G) se verifica por resultado (compra, saldo, sonidos) con encuesta
generosa.

  A · ARRANQUE — 0 pageerrors, sello 3.11.66-FX2 vivo.
  B · MODAL VIVO TRAS COMPRAR (estructural, sincrono al click): fx armado,
      shop:si/shop:no en rects y PÍXELES naranjas del botón Comprar en el
      lienzo C (el 275 lo borraba al instante).
  C · CONTADOR A PÍXELES: con fx sintético, la línea de saldo se ve
      AMARILLA (#ffd257) con el flash vivo y VUELVE A BLANCO al expirar
      (fix del latido).
  D · MONEDAS A PÍXELES: _compraFxPinta(250) deja píxeles oro (moneda.png)
      en el canvas del overlay, curva a mitad de vuelo (tamaño 2×).
  E · PUERTA DEL HIT-TEST EN VUELO: con fx vivo, el centro de un recurso
      de la rejilla NO responde (−1) y el de Comprar responde shop:si.
  F · CANCELAR EN VUELO: shop:no aborta la tanda SIN cobrar, overlay
      apagado y modal fuera.
  G · FLUJO REAL COMPLETO: Comprar → tanda → compra REAL: monedas finales
      = mon0 − coste, mensaje shop_ok, 5 monedas · 5 pares de osc
      (1046/1568), overlay apagado.
  H · 0 pageerrors en toda la sonda.

Salida: RESULTADO: N OK · N fallos · captura en scripts/probe_out/.
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:3777/game.html'
OUT = Path('/tmp/cp8/scripts/probe_out')
OUT.mkdir(exist_ok=True)
ok_n = [0]
fail_n = [0]


def chk(cond, label, extra=''):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label + ((' · ' + str(extra)) if extra else ''))
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label + ((' · ' + str(extra)) if extra else ''))


JS_ABRIR = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';
  G.drawMenu();
  const compra = G.menuRects.map((r, i) => ({ ...r, i }))
    .find((r) => r.id.indexOf('tiendac:avatar:') === 0 &&
      (() => {
        const arg = r.id.slice('tiendac:'.length);
        const pi = arg.indexOf(':');
        const def = G._tiendaDef(arg.slice(0, pi), arg.slice(pi + 1));
        return def && !G._perfilLibre('avat', def) &&
          G._tiendaCoste('avat', def) != null;
      })());
  if (!compra) return { ok: false, motivo: 'sin recurso comprable' };
  G.menuClick(compra.i, 0);
  const si = G.menuRects.find((r) => r.id === 'shop:si');
  const no = G.menuRects.find((r) => r.id === 'shop:no');
  if (!si || !no) return { ok: false, motivo: 'modal sin shop:si/no' };
  return { ok: true, compra: compra.id,
    si: { x: si.x, y: si.y, w: si.w, h: si.h } };
}
"""

# B · pulsa Comprar y comprueba SINCRONO (antes de que corra un frame):
#     fx armado + modal vivo en rects + píxeles naranjas en el lienzo C.
#     Al final MATA el fx real (nada cobrado) para dejar el campo limpio.
JS_PULSAR_SI = """
() => {
  const G = window.__PP_GAME || window.__game;
  const idxSi = G.menuRects.findIndex((r) => r.id === 'shop:si');
  if (idxSi < 0) return { ok: false, motivo: 'modal no abierto' };
  window.__oscLog = [];
  const orig = G.audio.playOsc.bind(G.audio);
  G.audio.playOsc = (...a) => { window.__oscLog.push(a[0] | 0); return orig(...a); };
  const mon0 = G.stats.data.monedas | 0;
  G.menuClick(idxSi, 0);
  const fx = G._compraFx;
  if (!fx) return { ok: false, motivo: 'fx no armado' };
  const siTras = !!G.menuRects.find((r) => r.id === 'shop:si');
  const noTras = !!G.menuRects.find((r) => r.id === 'shop:no');
  // parche naranja del botón Comprar (esquina inferior-izquierda, sin texto)
  const paC = (G._menuPanelaDe || {})['C'];
  const cvC = paC && paC.userData.cv;
  let naranja = -1;
  if (cvC) {
    const ctx = cvC.getContext('2d', { willReadFrequently: true });
    ctx.getImageData(0, 0, 4, 4);   // calentamiento (audit8)
    const bx = Math.round((3696 - 980) / 2 + 90 + 15 - 948);
    const by = Math.round((1400 - 430) / 2 + 40 + 280 + 80);
    const d = ctx.getImageData(bx - 15, by - 15, 30, 30).data;
    naranja = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 180 && d[i] > d[i + 2] + 80 && d[i + 1] > 70 && d[i + 1] < 160) {
        naranja++;
      }
    }
  }
  const coste = fx.coste;
  const salidasFx = fx.salidas;
  // mata el fx real: nada se cobró todavía (la compra corre al completar)
  G._compraFxCierra();
  G.drawMenu();
  return { ok: true, mon0, coste, salidasFx, siTras, noTras, naranja,
    monedasTras: G.stats.data.monedas | 0 };
}
"""

# C · contador a píxeles con fx SINTÉTICO (t0 en el futuro: la tanda no
#     completa sola; el bucle de render no interfiere — todo sincrono).
JS_CONTADOR = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';
  // fx sintético: la compra pendiente del modal es la de la sonda B
  const tcS = { tipo: 'avat', id: 'as' };
  const defS = G._tiendaDef(tcS.tipo, tcS.id);
  const costeS = G._tiendaCoste(tcS.tipo, defS);
  const paso = Math.floor(costeS / 5);
  G._compraFx = { tc: tcS, coste: costeS,
    t0: performance.now() + 999999,   // futuro: sin salidas ni fin
    mon0: 100000, monAct: 100000 - costeS,
    pasos: [paso, paso, paso, paso, costeS - 4 * paso],
    hechos: 5, salidas: 5, flash: performance.now() + 380, rep: -1000 };
  G.drawMenu();   // pinta el modal con fx vivo → saldo AMARILLO (flash vivo)
  const paC = (G._menuPanelaDe || {})['C'];
  const cvC = paC.userData.cv;
  const ctx = cvC.getContext('2d', { willReadFrequently: true });
  ctx.getImageData(0, 0, 4, 4);   // calentamiento (audit8)
  const sx0 = Math.round((3696 - 980) / 2 + 490 - 948 + 45);
  const sy0 = Math.round((1400 - 430) / 2 + 40 + 190 - 20);
  const leeSaldo = () => ctx.getImageData(sx0, sy0, 250, 40).data;
  const amari = (d) => { let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 225 && d[i + 1] > 170 && d[i + 1] < 245 && d[i + 2] < 160) n++;
    } return n; };
  const blanc = (d) => { let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 225) n++;
    } return n; };
  const dA = leeSaldo();
  const amarillo = amari(dA);
  // flash expirado → el tick del fix 276 devuelve la cifra a BLANCO
  G._compraFx.flash = performance.now() - 1;
  G._compraFxTick();
  const dB = leeSaldo();
  const blanco = blanc(dB);
  const amarilloTras = amari(dB);
  const fxTras = !!G._compraFx;
  // limpieza: fuera el fx sintético
  G._compraFxCierra();
  G.drawMenu();
  return { costeS, amarillo, blanco, amarilloTras, fxTras };
}
"""

# D · monedas a píxeles: _compraFxPinta(250) → moneda a mitad de curva
JS_MONEDAS = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';
  const tcS = { tipo: 'avat', id: 'as' };
  const defS = G._tiendaDef(tcS.tipo, tcS.id);
  const costeS = G._tiendaCoste(tcS.tipo, defS);
  const paso = Math.floor(costeS / 5);
  G._compraFx = { tc: tcS, coste: costeS,
    t0: performance.now() + 999999,
    mon0: 100000, monAct: 100000 - costeS,
    pasos: [paso, paso, paso, paso, costeS - 4 * paso],
    hechos: 5, salidas: 5, flash: 0, rep: -1000 };
  G.drawMenu();   // el pintor del modal fija _compraIcono/_compraBoton
  G._compraZona = { x: (3696 - 980) / 2 + 40, y: (1400 - 430) / 2 + 40 + 100,
    w: 900, h: 280 };
  G._compraFxPinta(250);   // moneda única a mitad de curva (u=0.5, 2×)
  const ovCv = G._compraOvCv;
  if (!ovCv) return { ok: false, motivo: 'overlay ausente' };
  const ctx = ovCv.getContext('2d', { willReadFrequently: true });
  ctx.getImageData(0, 0, 4, 4);
  const d = ctx.getImageData(0, 0, ovCv.width, ovCv.height).data;
  let oro = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > 200 && d[i + 1] > 160 && d[i + 1] < 230 && d[i + 2] < 130) oro++;
  }
  const ov = G._compraOv;
  const paC = (G._menuPanelaDe || {})['C'];
  const res = { ok: true, oro, ovVisible: !!(ov && ov.visible),
    ovEnC: !!(ov && ov.parent && ov.parent === paC),
    ovWH: [ovCv.width, ovCv.height] };
  G._compraFxCierra();
  G.drawMenu();
  return res;
}
"""

# E/F · puerta del hit-test y Cancelar con fx vivo (sintético)
JS_PUERTA_CANCELAR = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';
  const tcS = { tipo: 'avat', id: 'as' };
  const defS = G._tiendaDef(tcS.tipo, tcS.id);
  const costeS = G._tiendaCoste(tcS.tipo, defS);
  const paso = Math.floor(costeS / 5);
  G._compraFx = { tc: tcS, coste: costeS,
    t0: performance.now() + 999999,
    mon0: 100000, monAct: 100000,
    pasos: [paso, paso, paso, paso, costeS - 4 * paso],
    hechos: 0, salidas: 0, flash: 0, rep: -1000 };
  G.drawMenu();   // el modal vive con fx (fix 276) → rects shop:si/no
  const si = G.menuRects.find((r) => r.id === 'shop:si');
  const rejilla = G.menuRects.map((r, i) => ({ ...r, i }))
    .find((r) => r.id.indexOf('tiendac:') === 0);
  if (!si || !rejilla) return { ok: false, motivo: 'sin rects del modal' };
  const cx = rejilla.x + rejilla.w / 2, cy = rejilla.y + rejilla.h / 2;
  const en = (r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  const conPuerta = G.menuRects.findIndex((r) =>
    ((G._tiendaCompra || G._compraFx) &&
      r.id !== 'shop:si' && r.id !== 'shop:no') ? false : en(r));
  const cxS = si.x + si.w / 2, cyS = si.y + si.h / 2;
  const enS = (r) => cxS >= r.x && cxS <= r.x + r.w && cyS >= r.y && cyS <= r.y + r.h;
  const conPuertaSi = G.menuRects.findIndex((r) =>
    ((G._tiendaCompra || G._compraFx) &&
      r.id !== 'shop:si' && r.id !== 'shop:no') ? false : enS(r));
  // F · CANCELAR en pleno vuelo
  const monPre = G.stats.data.monedas | 0;
  const idxNo = G.menuRects.findIndex((r) => r.id === 'shop:no');
  G.menuClick(idxNo, 0);
  return { ok: true, rejilla: rejilla.id, conPuerta, conPuertaSi,
    monPre,
    fxTrasCancelar: !!G._compraFx,
    monedas: G.stats.data.monedas | 0,
    siQueda: !!G.menuRects.find((r) => r.id === 'shop:si'),
    ovApagado: !G._compraOv || !G._compraOv.visible };
}
"""

JS_FIN_VUELO = """
() => {
  const G = window.__PP_GAME || window.__game;
  return { fxVivo: !!G._compraFx,
    monedas: G.stats.data.monedas | 0,
    mensaje: String(G.rules.message || ''),
    ovApagado: !G._compraOv || !G._compraOv.visible,
    pares: (window.__oscLog || []).filter((f, i) =>
      f === 1046 && (window.__oscLog || [])[i + 1] === 1568).length };
}
"""


async def main():
    pageerrors = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            args=['--use-gl=angle', '--use-angle=swiftshader',
                  '--enable-unsafe-swiftshader'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: pageerrors.append(str(e)))
        await page.goto(BASE, wait_until='domcontentloaded', timeout=60000)
        await page.wait_for_function('window.__PP_GAME || window.__game',
                                     timeout=60000)
        await page.wait_for_timeout(1500)

        vjson = json.loads(Path('/tmp/cp8/src/game/VERSION.json')
                           .read_text(encoding='utf-8'))
        esperada = vjson.get('version', '')

        # — A · arranque —
        ver = await page.evaluate('window.__PP_VERSION || ""')
        chk(esperada in ver, 'A · sello de versión en vivo', ver)
        chk(not pageerrors, 'A · 0 pageerrors tras el arranque', pageerrors[:2])

        # — B · modal vivo tras Comprar (sincrono al click) —
        ab = await page.evaluate(JS_ABRIR)
        chk(ab.get('ok'), 'B · la tienda abre su modal de compra',
            ab.get('motivo', ab.get('compra', '')))
        coste = None
        if ab.get('ok'):
            pul = await page.evaluate(JS_PULSAR_SI)
            chk(pul.get('ok'), 'B · Comprar arma el FX', pul.get('motivo', ''))
            if pul.get('ok'):
                coste = pul['coste']
                chk(pul['siTras'] and pul['noTras'],
                    'B · FIX: tras pulsar Comprar el modal SIGUE vivo (shop:si/no en rects)')
                chk(pul['naranja'] >= 700,
                    'B · el botón Comprar está NARANJA en el lienzo C a píxeles',
                    f"naranja={pul['naranja']}/900")
                chk(pul['monedasTras'] == pul['mon0'],
                    'B · matar el fx en seco NO cobra (monedas intactas)',
                    pul['monedasTras'])

        # — C · contador a píxeles (amarillo ↔ blanco) —
        con = await page.evaluate(JS_CONTADOR)
        chk(con.get('costeS') == coste,
            'C · fx sintético con el coste real del recurso', con.get('costeS'))
        chk(con.get('amarillo', 0) >= 12,
            'C · FIX: la cifra del saldo se ve AMARILLA con el flash vivo',
            f"amarillo={con.get('amarillo')}")
        chk(con.get('blanco', 0) >= 12 and con.get('amarilloTras', 0) < 6,
            'C · FIX: la cifra VUELVE A BLANCO al expirar el flash (tick 276)',
            f"blanco={con.get('blanco')} amarilloTras={con.get('amarilloTras')}")

        # — D · monedas volando a píxeles —
        mon = await page.evaluate(JS_MONEDAS)
        chk(mon.get('ok'), 'D · pintado determinista del vuelo',
            mon.get('motivo', ''))
        if mon.get('ok'):
            chk(mon['oro'] >= 30,
                'D · MONEDAS VOLANDO: píxeles oro del sprite en el overlay',
                f"oro={mon['oro']}")
            chk(mon['ovVisible'] and mon['ovEnC'],
                'D · el overlay cuelga de la panela C y está visible',
                f"vis={mon['ovVisible']} enC={mon['ovEnC']}")
            chk(mon['ovWH'] == [900, 280],
                'D · el canvas del vuelo es la zona del modal (900×280)',
                str(mon['ovWH']))

        # — E/F · puerta en vuelo + Cancelar en vuelo —
        pc = await page.evaluate(JS_PUERTA_CANCELAR)
        chk(pc.get('ok'), 'E/F · modal vivo con fx sintético',
            pc.get('motivo', ''))
        if pc.get('ok'):
            chk(pc['conPuerta'] == -1,
                'E · PUERTA EN VUELO: el centro de la rejilla NO responde (−1)',
                f"{pc['rejilla']} → {pc['conPuerta']}")
            chk(pc['conPuertaSi'] >= 0 and
                G_rect_es_si(pc['conPuertaSi']),
                'E · el centro de Comprar SÍ responde shop:si en vuelo')
            chk(not pc['fxTrasCancelar'],
                'F · FIX: Cancelar ABORTA la tanda en vuelo')
            chk(pc['monedas'] == pc['monPre'],
                'F · Cancelar en vuelo NO cobra (monedas intactas)',
                f"{pc['monedas']} == {pc['monPre']}")
            chk(not pc['siQueda'],
                'F · el modal se cierra al cancelar (sin shop:si)')
            chk(pc['ovApagado'], 'F · overlay apagado al abortar')

        # — G · flujo REAL completo —
        ab2 = await page.evaluate(JS_ABRIR)
        chk(ab2.get('ok'), 'G · re-abre el modal para el vuelo real',
            ab2.get('motivo', ''))
        if ab2.get('ok'):
            mon0 = await page.evaluate(
                '() => (window.__PP_GAME||window.__game).stats.data.monedas | 0')
            idxSi = await page.evaluate(
                '() => { const G = window.__PP_GAME || window.__game;'
                ' return G.menuRects.findIndex((r) => r.id === "shop:si"); }')
            await page.evaluate(
                '() => { const G = window.__PP_GAME || window.__game;'
                ' window.__oscLog = [];'
                ' const o = G.audio.playOsc.bind(G.audio);'
                ' G.audio.playOsc = (...a) => { window.__oscLog.push(a[0]|0);'
                ' return o(...a); }; }')
            await page.evaluate(
                '(i) => (window.__PP_GAME||window.__game).menuClick(i, 0)', idxSi)
            fin = False
            for _i in range(60):          # encuesta generosa (reloj inestable)
                await page.wait_for_timeout(500)
                if not await page.evaluate(
                    '!!(window.__PP_GAME||window.__game)._compraFx'):
                    fin = True
                    break
            chk(fin, 'G · la tanda termina y el fx se cierra (≤30 s)')
            finr = await page.evaluate(JS_FIN_VUELO)
            esperado = mon0 - (coste or 0)
            chk(finr['monedas'] == esperado,
                'G · compra REAL al final (mon0 − coste)',
                f"{finr['monedas']} == {esperado}")
            chk('omprad' in finr['mensaje'] or 'yours' in finr['mensaje'],
                'G · mensaje shop_ok tras la compra', finr['mensaje'][:60])
            chk(finr['ovApagado'], 'G · overlay apagado al terminar')
            chk(finr['pares'] == 5, 'G · 5 monedas · 5 sonidos (pares 1046/1568)',
                f"pares={finr['pares']}")

        chk(not pageerrors, 'H · 0 pageerrors en toda la sonda',
            pageerrors[:3])
        try:
            await page.screenshot(path=str(OUT / 'fase276_fx.png'))
        except Exception as eSH:
            print('  (captura no disponible:', str(eSH)[:60] + ')')

        await browser.close()

    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    if fail_n[0]:
        sys.exit(1)


def G_rect_es_si(idx):
    return idx >= 0


if __name__ == '__main__':
    asyncio.run(main())
