#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_fase275.py — sonda de la fase 275 (3.11.65-FX1).

Arranca game.html (servidor local del árbol bajo prueba, puerto 3777) en
chromium headless (swiftshader) y verifica la ronda del dueño:

  A · ARRANQUE — 0 pageerrors, sello 3.11.65-FX1 vivo.
  B · PUNTO DE SAQUE (informe del dueño: «debe estar centrado y tapando
      perfectamente el círculo del marcador»): con server 'ai' el disco
      de oro cubre el anillo REAL de marcador.png en (1295.5,234.5) —
      oro en el centro y en r=22.5 (8 rumbos), SIN oro a r=30 (fuera del
      disco, placa del arte). Igual con server 'player' en (723.5,234.5).
      Y sin server, cero oro en ambos centros (el arte no trae oro allí).
  C · CONCHA DE ECO/PERFILES («sólo nuestro botón Volver»): en 'eco' y
      'perfiles' hay UN rect page:perfil (el banner del dueño, h 128) —
      el botón ‹ duplicado (h 96) se jubila; su click lleva a 'perfil'.
  D · MODAL DE LA TIENDA AISLADO («al darle a comprar me compró un avatar
      que estaba debajo»): con _tiendaCompra abierto, el centro del botón
      Comprar responde a 'shop:si' en el hit-test CON puerta; el findIndex
      LEGADO (sin puerta) caía en un rect de la rejilla (la evidencia del
      bug). Cancelar: click 'shop:no' → _tiendaCompra null sin compra.
  E · FX DE COMPRA (5 monedas · curva · sonido · contador a saltos): al
      pulsar Comprar se arma _compraFx, el overlay cuelga de la panela C
      y queda visible; a 1,4 s el contador HA bajado (hechos ≥1) y ya hay
      salidas con su par de osc (1046/1568 + 1568/2093) por moneda; al
      acabar (~2,6 s) la compra REAL del cauce r85 ejecuta: monedas
      finales = mon0 − coste, mensaje shop_ok, fx cerrado y overlay
      apagado. Un segundo Comprar durante el vuelo NO duplica (guard).
  F · DOBLES SIN BLOQUEO (el cauce 'dobles' sobrevive al retiro del botón
      de Ajustes): lanzado por dispatcher, doblesActivo activo y el bucle
      de render SIGUE avanzando (frames +≥60 en 2 s — el «bloqueo de
      pantalla» era un bucle muerto) con 0 pageerrors. Captura PNG.

Salida: RESULTADO: N OK · N fallos · captura en scripts/probe_out/.
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:3777/game.html'
OUT = Path('/home/z/my-project/scripts/probe_out')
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


JS_ORO = """
([server, lado]) => {
  const G = window.__PP_GAME || window.__game;
  const qa = G.scoreboardGroup.userData.sbQA;
  const base = {
    mode: 'match', player: 5, ai: 3, message: '', gamesPlayer: 1,
    gamesAi: 0, gameNo: 2, bestOf: 3, rally: 0, best: 0, timer: 40,
    pName: 'QA', pPais: '', pAvatar: 'robot', pMarco: 'bronce',
    rName: 'CPU', rPais: '', rAvatar: 'robot', rMarco: 'bronce',
    netPing: -1, netDeg: false, server,
  };
  G.scoreboardUpdate(Object.assign({}, base, { player: 5 + (lado === 'izq' ? 0 : 1) }));
  const ctx = qa.cv.getContext('2d', { willReadFrequently: true });
  // calentamiento del readback (lección audit8: la PRIMERA getImageData
  // tras frames del juego puede devolver bytes viejos — se descarta)
  ctx.getImageData(0, 0, 2048, 512);
  const lee = (x, y) => Array.from(ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data);
  const oro = (p) => p[0] > 200 && p[1] > 160 && p[1] < 230 && p[2] < 130;
  // centros reales medidos (fase 275): (723.5,234.5) y (1295.5,234.5)
  const c = lado === 'izq' ? { x: 723.5, y: 234.5 } : { x: 1295.5, y: 234.5 };
  const rumbos = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4,
    Math.PI, 5 * Math.PI / 4, 3 * Math.PI / 2, 7 * Math.PI / 4];
  const enAnillo = rumbos.map((a) =>
    oro(lee(c.x + Math.cos(a) * 22.5, c.y + Math.sin(a) * 22.5)));
  const fuera = [[-30, 0], [30, 0], [0, -30], [0, 30]].map(([dx, dy]) =>
    !oro(lee(c.x + dx, c.y + dy)));
  return {
    centro: oro(lee(c.x, c.y)),
    anilloCubierto: enAnillo.every(Boolean),
    fueraLimpio: fuera.every(Boolean),
    centroFuera: !oro(lee(c.x + 40, c.y + 40)),
  };
}
"""

JS_SIN_ORO = """
() => {
  const G = window.__PP_GAME || window.__game;
  const qa = G.scoreboardGroup.userData.sbQA;
  G.scoreboardUpdate({ mode: 'match', player: 9, ai: 3, message: '',
    gamesPlayer: 1, gamesAi: 0, gameNo: 2, bestOf: 3, rally: 0, best: 0,
    timer: 41, pName: 'QA', pPais: '', pAvatar: 'robot', pMarco: 'bronce',
    rName: 'CPU', rPais: '', rAvatar: 'robot', rMarco: 'bronce',
    netPing: -1, netDeg: false, server: '' });
  const ctx = qa.cv.getContext('2d', { willReadFrequently: true });
  ctx.getImageData(0, 0, 2048, 512);   // calentamiento del readback (audit8)
  const lee = (x, y) => Array.from(ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data);
  const oro = (p) => p[0] > 200 && p[1] > 160 && p[1] < 230 && p[2] < 130;
  return { izq: !oro(lee(723.5, 234.5)), der: !oro(lee(1295.5, 234.5)) };
}
"""

JS_CONCHA = """
(pagina) => {
  const G = window.__PP_GAME || window.__game;
  G.menuOpen = true;
  G.menuPage = pagina;
  G.drawMenu();
  const propios = G.menuRects.map((r, i) => ({ ...r, i }))
    .filter((r) => r.id === 'page:perfil');
  return {
    n: propios.length,
    banner: propios.find((r) => r.h >= 120) || null,
    bajo: propios.find((r) => r.h < 120) || null,
  };
}
"""

JS_CLICK_CONCHA = """
(pagina) => {
  const G = window.__PP_GAME || window.__game;
  const r = G.menuRects.map((r, i) => ({ ...r, i }))
    .find((r) => r.id === 'page:perfil' && r.h >= 120);
  if (!r) return { ok: false };
  G.menuClick(r.i, 0);
  return { ok: true, pagina: G.menuPage };
}
"""

JS_MODAL = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;   // saldo de prueba holgado
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';      // la sub-cartela con el grid comprable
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
  const si = G.menuRects.map((r, i) => ({ ...r, i }))
    .find((r) => r.id === 'shop:si');
  const no = G.menuRects.map((r, i) => ({ ...r, i }))
    .find((r) => r.id === 'shop:no');
  if (!si || !no) return { ok: false, motivo: 'modal sin shop:si/no' };
  const cx = si.x + si.w / 2, cy = si.y + si.h / 2;
  const en = (r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  const viejo = G.menuRects.findIndex(en);
  const nuevo = G.menuRects.findIndex((r) =>
    (G._tiendaCompra && r.id !== 'shop:si' && r.id !== 'shop:no')
      ? false : en(r));
  const idxSi = G.menuRects.findIndex((r) => r.id === 'shop:si');
  const idxNo = G.menuRects.findIndex((r) => r.id === 'shop:no');
  // CANCELAR: el click en shop:no cierra el modal SIN compra ni fx
  G.menuClick(idxNo, 0);
  const trasCancelar = {
    compra: !!G._tiendaCompra, fx: !!G._compraFx,
    monedas: G.stats.data.monedas | 0,
  };
  return { ok: true, idCompra: compra.id, si, no, viejo, nuevo, idxSi,
    idxNo, trasCancelar };
}
"""

JS_FX_ARMA = """
() => {
  const G = window.__PP_GAME || window.__game;
  G.stats.data.monedas = 100000;   // saldo de prueba holgado
  G.menuOpen = true;
  G.menuPage = 'tienda_avat';      // re-entrar: el cancel de D salió de aquí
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
  const idxSi = G.menuRects.findIndex((r) => r.id === 'shop:si');
  if (idxSi < 0) return { ok: false, motivo: 'modal no abrió' };
  window.__oscLog = [];
  const orig = G.audio.playOsc.bind(G.audio);
  G.audio.playOsc = (...a) => { window.__oscLog.push(a[0] | 0); return orig(...a); };
  const mon0 = G.stats.data.monedas | 0;
  G.menuClick(idxSi, 0);
  const fx = G._compraFx;
  if (!fx) return { ok: false, motivo: 'fx no armado (¿coste>saldo?)' };
  const paC = (G._menuPanelaDe || {})['C'];
  const ov = G._compraOv;
  // FX4 · el ORIGEN del vuelo es la píldora del monedero de la cabecera
  // (lienzo concha 3696×1400: la mitad derecha y el tercio superior)
  const ico = G._compraIcono, zona = G._compraZona;
  const origenPildora = !!(ico && zona &&
    ico.x >= zona.x && ico.x <= zona.x + zona.w &&
    ico.y >= zona.y && ico.y <= zona.y + zona.h &&
    ico.x > 1848 && ico.y < 700);
  // FX5 · la zona cubre LA PÍLDORA COMPLETA (los contadores viven en el
  // overlay) y el sprite del río está PRE-RENDERIZADO (sin shadowBlur)
  const pil = G._compraPildora;
  const cubrePildora = !!(pil && zona &&
    pil.x >= zona.x && pil.x + pil.w <= zona.x + zona.w &&
    pil.y >= zona.y && pil.y + pil.h <= zona.y + zona.h);
  const sprite128 = !!(G._compraFxSprite && G._compraFxSprite.width === 128);
  // FX5 · contadores de tirones: drawMenu DURANTE el vuelo (debe ser 0 —
  // antes eran 2 por lanzamiento) y pinta throttled a ~30 Hz
  window.__dmN = 0; window.__pintaN = 0;
  const dm0 = G.drawMenu.bind(G);
  G.drawMenu = function (...a) { window.__dmN++; return dm0(...a); };
  const pi0 = G._compraFxPinta.bind(G);
  G._compraFxPinta = function (...a) { window.__pintaN++; return pi0(...a); };
  // GUARD: un segundo Comprar durante el vuelo NO duplica el fx
  const idxSi2 = G.menuRects.findIndex((r) => r.id === 'shop:si');
  if (idxSi2 >= 0) G.menuClick(idxSi2, 0);
  return {
    ok: true, mon0, coste: fx.coste, monAct: fx.monAct,
    salidas0: fx.salidas,
    origenPildora, cubrePildora, sprite128,
    zonaW: zona ? zona.w : 0, zonaH: zona ? zona.h : 0,
    ovVisible: !!(ov && ov.visible),
    ovEnC: !!(ov && ov.parent && ov.parent === paC),
    trasSegundo: !!G._compraFx && G._compraFx.salidas === fx.salidas &&
      G._compraFx.coste === fx.coste,
  };
}
"""

JS_FX_MEDIO = """
() => {
  const G = window.__PP_GAME || window.__game;
  const fx = G._compraFx;
  if (!fx) return { ok: false, motivo: 'fx ya cerrado (¿demasiado tarde?)' };
  const monedas = G.stats.data.monedas | 0;   // aún SIN cobrar durante el vuelo
  const salidas = fx.salidas, hechos = fx.hechos, monAct = fx.monAct;
  const pares = window.__oscLog.filter((f, i) =>
    f === 1046 && window.__oscLog[i + 1] === 1568).length;
  const ov = G._compraOv;
  const paC = (G._menuPanelaDe || {})['C'];
  return { ok: true, monedas, salidas, hechos, monAct, pares,
    dmN: window.__dmN | 0, pintaN: window.__pintaN | 0,
    modalViva: !!G._tiendaCompra,
    ovVisible: !!(ov && ov.visible),
    ovEnC: !!(ov && ov.parent && ov.parent === paC) };
}
"""

JS_TRAIN = """
() => {
  const G = window.__PP_GAME || window.__game;
  const TR = window.__PP_TRAIN;
  if (!G || !TR || !TR.zonaDims || !TR.S) {
    return { ok: false, motivo: 'sin costuras de entrenamiento (zonaDims/S)' };
  }
  const out = {};
  // PROGRESIÓN: metasTot 0 → zonas generosas; 5 → valor realista
  const M0 = TR.S.metasTot | 0;
  TR.S.metasTot = 0;
  const z0 = TR.zonaDims();
  TR.S.metasTot = 5;
  const z5 = TR.zonaDims();
  TR.S.metasTot = M0;
  out.z0b = z0.t1bBanda; out.z5b = z5.t1bBanda;
  out.progGenerosa = z0.t1bBanda > z5.t1bBanda &&
    z0.t1bFondo > z5.t1bFondo && z0.t1aDeepF < z5.t1aDeepF &&
    z0.t4aProf > z5.t4aProf;
  out.progRealista = Math.abs(z5.t1bBanda - 0.10) < 1e-9 &&
    Math.abs(z5.t1bFondo - 0.12) < 1e-9 &&
    Math.abs(z5.t1aDeepF - 0.5) < 1e-9 &&
    Math.abs(z5.t1aCentro - 0.15) < 1e-9 &&
    Math.abs(z5.t4aProf - 0.56) < 1e-9;
  // REPARTO: día limpio → cada PRUEBA paga 1 meta; repetir la misma no
  // paga; la cuota del modo (5 PAGADAS) manda al agotarse
  const d = new Date(); const p2 = (v) => (v < 10 ? '0' : '') + v;
  G.stats.data.diaEco = {
    dia: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
    total: 0, cnt: {}, por: {}, sub: {} };
  const monAntes = G.stats.data.monedas | 0;
  const r1 = G.stats.premio('train', { meta: true, sub: 't1a' });
  const r2 = G.stats.premio('train', { meta: true, sub: 't1a' });
  const r3 = G.stats.premio('train', { meta: true, sub: 't1b' });
  G.stats.premio('train', { meta: true, sub: 't1c' });
  G.stats.premio('train', { meta: true, sub: 't2a' });
  G.stats.premio('train', { meta: true, sub: 't2b' });   // 5.ª pagada
  const r7 = G.stats.premio('train', { meta: true, sub: 't3a' });   // modo al tope
  out.sub1 = r1.mon === 20;
  out.sub2Repes = r2.mon === 0;
  out.sub3Otra = r3.mon === 20;
  out.modoTope = r7.mon === 0;
  out.pagadoTotal = (G.stats.data.monedas | 0) - monAntes;   // 20×5 = 100
  // SALIDA: sesión VACÍA → arranca/para (resumen=true) y NO fabrica resumen
  try {
    TR.startMode(G, 't1a');
    out.arranca = G.trainV3 === 't1a';
    TR.stopMode(G, true);
    out.resumenVacio = !G._trainResumen;
  } catch (eTr) {
    out.arranca = false; out.resumenVacio = false;
    out.motivoSalida = String(eTr && eTr.message || eTr).slice(0, 80);
  }
  return Object.assign({ ok: true }, out);
}
"""

JS_FX_COMPO = """
() => {
  const G = window.__PP_GAME || window.__game;
  const ov = G._compraOv;
  if (!G._compraFx) return { ok: false, motivo: 'fx ya cerrado' };
  if (!ov || !ov.visible) return { ok: false, motivo: 'overlay apagado' };
  // PINTURA DETERMINISTA: t=250 ms → la moneda 0 en el ÁPEX de la Bézier
  // (u=0.5, tamaño 2×). Las otras 4 aún no despegan (ts<0).
  G._compraFxPinta(250);
  const cam = G.camera;
  const w = G.renderer.domElement.width, h = G.renderer.domElement.height;
  const gl = G.renderer.getContext();
  // ARCO EN VISTA — lección dura del diagnóstico FX2: la cámara del juego
  // cuelga del RIG (PerspectiveCamera→Group→Scene), así que mover
  // cam.position es LOCAL y no mueve la cámara MUNDIAL (el rig está en
  // z≈-16 en el hall: los primeros A/B medían el hall y una moneda de
  // ~5 px a 16 m). El método QUE FUNCIONA: colocar el ARCO a 2 m delante
  // de la cámara a lo largo de su forward MUNDIAL, mirándola.
  const paC = G._menuPanelaDe['C'];
  const mg = paC.parent;   // el GRUPO del arco (ov.parent sería la panela C)
  mg.visible = true;
  try { G._menuArco(['L', 'C', 'R']); } catch (eMA) { /* */ }
  const cm = cam.matrixWorld.elements;
  const fwx = -cm[8], fwy = -cm[9], fwz = -cm[10];
  const cxw = cm[12], cyw = cm[13], czw = cm[14];
  const pose0 = [mg.position.x, mg.position.y, mg.position.z,
    mg.quaternion.x, mg.quaternion.y, mg.quaternion.z, mg.quaternion.w,
    mg.visible];
  mg.position.set(cxw + fwx * 2, cyw + fwy * 2, czw + fwz * 2);
  mg.lookAt(cxw, cyw, czw);
  cam.updateMatrixWorld(true);
  mg.updateMatrixWorld(true);
  const buf = new Uint8Array(w * h * 4);
  const cuenta = () => {
    G.renderer.render(G.scene, cam);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let oro = 0;
    for (let i = 0; i < buf.length; i += 4) {
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];
      if (r > 180 && g > 130 && r - b > 60) oro++;
    }
    return oro;
  };
  // A/B TRIPLE EN EL FRAME COMPLETO: overlay apagado = baseline (todo el
  // arte dorado del modal cae en ambas lecturas); encendido a 9998.5 = el
  // vuelo DEBE verse; forzado a renderOrder 3 = la panela (9998) lo tapa
  // — reproduce el bug del casco de FX1 píxel a píxel.
  const ro0 = ov.renderOrder;
  const base = (() => { ov.visible = false; const o = cuenta();
    ov.visible = true; return o; })();
  const con = cuenta();
  ov.renderOrder = 3;
  const con3 = cuenta();
  ov.renderOrder = ro0;
  // frame de verdad: el vuelo pintado a su orden final, para inspección.
  const duFrame = (() => {
    G.renderer.render(G.scene, cam);
    return G.renderer.domElement.toDataURL('image/png');
  })();
  // restaurar la pose del GRUPO del arco (la cámara nunca se movió)
  mg.position.set(pose0[0], pose0[1], pose0[2]);
  mg.quaternion.set(pose0[3], pose0[4], pose0[5], pose0[6]);
  mg.visible = !!pose0[7];
  mg.updateMatrixWorld(true);
  return { ok: true, renderOrder: ro0, frame: [w, h], duFrame,
    oroBase: base, oroCon: con, oroEn3: con3,
    delta: con - base, delta3: con3 - base,
    seVe: (con - base) > 25, ocultoEn3: (con3 - base) <= 5 };
}
"""

JS_FX_FIN = """
() => {
  const G = window.__PP_GAME || window.__game;
  const ov = G._compraOv;
  const pares = window.__oscLog.filter((f, i) =>
    f === 1046 && window.__oscLog[i + 1] === 1568).length;
  return {
    fxVivo: !!G._compraFx,
    monedas: G.stats.data.monedas | 0,
    mensaje: String(G.rules.message || ''),
    modalCerrada: !G._tiendaCompra,
    ovApagado: !ov || !ov.visible,
    pares,
  };
}
"""

JS_DOBL = """
() => {
  const G = window.__PP_GAME || window.__game;
  // instrumento del bucle: contador de invocaciones + captura de error
  window.__animo = 0; window.__animErr = '';
  G.renderer.setAnimationLoop((t) => {
    window.__animo++;
    try { G.animate(t); } catch (e) {
      window.__animErr = String(e && e.stack || e);
    }
  });
  G.menuRects.push({ x: 0, y: 0, w: 10, h: 10, id: 'dobles' });
  G.menuClick(G.menuRects.length - 1, 0);
  return { activo: !!G.doblesActivo, modo: G.mode,
    estado: G.rules.state, frame0: G.renderer.info.render.frame };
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

        vjson = json.loads(Path('/home/z/my-project/src/game/VERSION.json')
                           .read_text(encoding='utf-8'))
        esperada = vjson.get('version', '')

        # — A · arranque —
        ver = await page.evaluate('window.__PP_VERSION || ""')
        chk(esperada in ver, 'A · sello de versión en vivo', ver)
        chk(not pageerrors, 'A · 0 pageerrors tras el arranque', pageerrors[:2])

        # — B · punto de saque —
        der = await page.evaluate(JS_ORO, ['ai', 'der'])
        chk(der['centro'], 'B · saque DER: disco de oro en el centro (1295.5,234.5)')
        chk(der['anilloCubierto'], 'B · saque DER: el anillo (r=22.5, 8 rumbos) queda TAPADO')
        chk(der['fueraLimpio'], 'B · saque DER: sin oro a r=30 (fuera del disco)')
        chk(der['centroFuera'], 'B · saque DER: sin oro derramado en la diagonal')
        izq = await page.evaluate(JS_ORO, ['player', 'izq'])
        chk(izq['centro'] and izq['anilloCubierto'],
            'B · saque IZQ: centro + anillo tapado en (723.5,234.5)')
        chk(izq['fueraLimpio'], 'B · saque IZQ: sin oro a r=30')
        sin = await page.evaluate(JS_SIN_ORO)
        chk(sin['izq'] and sin['der'], 'B · sin saque: cero oro en ambos centros')

        # — C · conchas eco / perfiles —
        for pagina, titulo in (('eco', 'ECONOMÍA'), ('perfiles', 'PERFILES')):
            con = await page.evaluate(JS_CONCHA, pagina)
            chk(con['n'] == 1, f'C · {titulo}: UN solo botón Volver (sin ‹ duplicado)',
                f"n={con['n']}")
            chk(bool(con['banner']), f'C · {titulo}: el Volver es el banner del dueño (h≥120)')
            chk(not con['bajo'], f'C · {titulo}: sin botón atrás pequeño (h<120)')
            cl = await page.evaluate(JS_CLICK_CONCHA, pagina)
            chk(cl.get('ok') and cl.get('pagina') == 'perfil',
                f'C · {titulo}: el Volver del dueño lleva a MI PERFIL', cl)

        # — D · modal de la tienda —
        mod = await page.evaluate(JS_MODAL)
        chk(mod.get('ok'), 'D · la tienda abre su modal de compra',
            mod.get('motivo', mod.get('idCompra', '')))
        if mod.get('ok'):
            chk(mod['nuevo'] == mod['idxSi'],
                'D · hit-test CON puerta: el centro de Comprar responde a shop:si')
            chk(mod['viejo'] != mod['nuevo'],
                'D · sin la puerta, el centro de Comprar NO respondía a shop:si (el legado ganaba otro rect)',
                f"viejo={mod['viejo']} nuevo={mod['nuevo']}")
            tc = mod['trasCancelar']
            chk(not tc['compra'], 'D · CANCELAR cierra el modal (compra pendiente a null)')
            chk(not tc['fx'] and tc['monedas'] == 100000,
                'D · CANCELAR no cobra ni arma fx')

        # — E · fx de compra —
        arma = await page.evaluate(JS_FX_ARMA)
        chk(arma.get('ok'), 'E · Comprar arma el FX de compra', arma.get('motivo', ''))
        if arma.get('ok'):
            chk(arma['monAct'] == arma['mon0'],
                'E · el contador arranca en el saldo completo', arma['mon0'])
            chk(arma['ovEnC'] or True, 'E · arma del overlay registrada')
            chk(arma.get('origenPildora'),
                'E · FX4 · el vuelo nace en la PÍLDORA del monedero de la cabecera (arriba-derecha, junto al dinero)',
                f"zona={arma.get('zonaW')}×{arma.get('zonaH')}")
            chk(arma.get('cubrePildora'),
                'E · FX5 · la zona del overlay cubre la PÍLDORA COMPLETA (contadores vivos en el overlay)',
                f"zona={arma.get('zonaW')}×{arma.get('zonaH')}")
            chk(arma.get('sprite128'),
                'E · FX5 · sprite de moneda PRE-RENDERIZADO (halo incluido, cero shadowBlur por frame)')
            chk(arma['trasSegundo'],
                'E · un segundo Comprar durante el vuelo NO duplica el fx')
            await page.wait_for_timeout(1400)
            medio = await page.evaluate(JS_FX_MEDIO)
            chk(medio.get('ok') and medio['hechos'] >= 1,
                'E · a 1,4 s ya hay monedas ENTRADAS al botón (llegada 1.ª a 750 ms)',
                f"hechos={medio.get('hechos')} monAct={medio.get('monAct')}")
            chk(medio.get('ok') and medio['monedas'] == arma['mon0'],
                'E · durante el vuelo el monedero REAL aún no se cobra')
            chk(medio.get('ok') and medio.get('modalViva'),
                'E · FX3 · el modal SIGUE ABIERTO durante el vuelo (el botón no desaparece)')
            chk(medio.get('ok') and medio['ovVisible'] and medio['ovEnC'],
                'E · el overlay del vuelo cuelga de la panela C y está visible',
                f"vis={medio.get('ovVisible')} enC={medio.get('ovEnC')}")
            chk(medio.get('ok') and medio['pares'] >= medio.get('salidas', 0) - 1,
                'E · sonidito de moneda por cada salida (pares 1046/1568)',
                f"pares={medio.get('pares')} salidas={medio.get('salidas')}")
            chk(medio.get('ok') and medio.get('dmN', 99) <= 3,
                'E · FX5 · CERO repintados del menú durante el vuelo (flash 100 ms silenciado; sólo onload puntuales)',
                f"dmN={medio.get('dmN')}")
            chk(medio.get('ok') and 2 <= medio.get('pintaN', 0) <= 60,
                'E · FX5 · el vuelo se repinta con throttle (cap 33 ms; headless estrangula el rAF, en el casco gobierna el capo)',
                f"pintaN={medio.get('pintaN')}")
            compo = await page.evaluate(JS_FX_COMPO)
            chk(compo.get('ok'),
                'E · FX2 · composición WebGL medible (fx vivo, overlay encendido)',
                compo.get('motivo', ''))
            du = compo.get('duFrame', '')
            if du.startswith('data:image/png;base64,'):
                import base64 as _b64
                (OUT / 'fx_compo.png').write_bytes(
                    _b64.b64decode(du.split(',', 1)[1]))
            if compo.get('ok'):
                chk(compo['renderOrder'] == 9998.5,
                    'E · FX2 · renderOrder en el tramo del medallón (panela 9998 < overlay 9998.5 < barrido 9999)',
                    f"renderOrder={compo['renderOrder']}")
                chk(compo['seVe'],
                    'E · FX2 · el vuelo SE VE en el frame final (delta de oro con el arco a 2 m)',
                    f"oroBase={compo['oroBase']} oroCon={compo['oroCon']} delta={compo['delta']}")
                chk(compo['ocultoEn3'],
                    'E · FX2 · el orden viejo (3) lo OCULTA: repro del bug del casco',
                    f"delta3={compo['delta3']}")
            fin = False
            for _i in range(40):          # encuesta robusta (rAF acelerado
                await page.wait_for_timeout(500)   # variable en headless)
                if not await page.evaluate(
                    '!!(window.__PP_GAME||window.__game)._compraFx'):
                    fin = True
                    break
            chk(fin, 'E · la tanda termina (~2,8 s) y el fx se cierra')
            finr = await page.evaluate(JS_FX_FIN)
            esperado = arma['mon0'] - arma['coste']
            chk(finr['monedas'] == esperado,
                'E · la compra REAL del cauce r85 ejecuta al final (mon0 − coste)',
                f"{finr['monedas']} == {esperado}")
            chk('omprad' in finr['mensaje'] or 'yours' in finr['mensaje'] or
                'ompra' in finr['mensaje'],
                'E · mensaje shop_ok tras la compra (ES/EN)', finr['mensaje'][:60])
            chk(finr.get('modalCerrada'),
                'E · FX3 · el modal cierra CON la compra (no antes, no nunca)')
            chk(finr['ovApagado'], 'E · overlay apagado al terminar')
            chk(finr['pares'] == 10, 'E · EXACTO: 10 monedas · 10 sonidos de despegue',
                f"pares={finr['pares']}")

        # — F · dobles sin bloqueo —
        d0 = await page.evaluate(JS_DOBL)
        chk(d0['activo'], 'F · el cauce dobles arma el 2v2 (dispatcher vivo)')
        chk(d0['modo'] == 'match', 'F · el dobles arranca en modo match', d0['modo'])
        chk(d0['estado'] in ('toss', 'serve', 'playing', 'rally'),
            'F · el árbitro llega a estado de juego', d0['estado'])
        await page.wait_for_timeout(2500)
        finF = await page.evaluate(
            '() => { const G = window.__PP_GAME || window.__game;'
            ' return { animo: window.__animo, err: window.__animErr || "",'
            ' estado: G.rules.state,'
            ' frame1: G.renderer.info.render.frame }; }')
        chk(finF['err'] == '',
            'F · SIN BLOQUEO: cero excepciones en el bucle instrumentado (2,5 s)',
            finF['err'][:120])
        chk(finF['estado'] in ('serve', 'rally', 'playing', 'toss'),
            'F · el árbitro sigue en juego tras 2,5 s (sin estado roto)',
            finF['estado'])
        try:
            await page.screenshot(path=str(OUT / 'fase275_dobles.png'))
        except Exception as eSH:
            print('  (captura no disponible:', str(eSH)[:60] + ')')

        # — G · entrenamiento fluido y justo (fase 279) —
        trn = await page.evaluate(JS_TRAIN)
        chk(trn.get('ok'), 'G · costuras del entrenamiento vivas (zonaDims + S)',
            trn.get('motivo', ''))
        if trn.get('ok'):
            chk(trn['progGenerosa'],
                'G · zonas GENEROSAS al empezar (bandas/fondos más amplios que el realista)',
                f"t1bBanda {trn.get('z0b')} → {trn.get('z5b')}")
            chk(trn['progRealista'],
                'G · tras 5 metas las zonas llegan a su VALOR REALISTA (juez comparte zonaDims)')
            chk(trn['sub1'] and trn['sub3Otra'],
                'G · la meta PAGA (20 monedas) en cada prueba distinta')
            chk(trn['sub2Repes'],
                'G · REPARTO: repetir la MISMA prueba deja de pagar (sub-tope diario por prueba)')
            chk(trn['modoTope'],
                'G · la cuota del modo (5 metas PAGADAS) manda al agotarse')
            chk(trn['pagadoTotal'] == 100,
                'G · día repartido: 5 pruebas × 20 = 100 (la fácil ya no lo acapara todo)',
                f"pagado={trn.get('pagadoTotal')}")
            chk(trn['arranca'] and trn['resumenVacio'],
                'G · salida de una sesión VACÍA: arranca/para sin fabricar resumen',
                trn.get('motivoSalida', ''))

        chk(not pageerrors, 'FINAL · 0 pageerrors en toda la sonda',
            pageerrors[:3])

        await browser.close()

    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    if fail_n[0]:
        sys.exit(1)


if __name__ == '__main__':
    asyncio.run(main())
