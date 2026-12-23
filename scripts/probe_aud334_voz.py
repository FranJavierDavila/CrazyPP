#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD334 · SONDA DE VOZ DEL RIVAL EN LOS 3 CAMPEONATOS ACTIVOS.

Informe del dueño (23-12): «todos los rivales deben tener sonidos de risas
asociados... añadir sonidos de enfados... creo que al menos el sonido de
Risas cuando nosotros fallábamos un punto estaba creado, pero sólo lo
escucho en Locura».

Esta sonda AUDITA (sin corregir) la carrera REAL del punto en cada
campeonato activo — la misma del FIX AUD18:
  rally vivo → rallyQuiet(true) → applyPoint('ai') DENTRO del update →
  processIntents → champs.onPoint → rivalEmocion('laughing') → módulo.

Métricas por campeonato (ventana de ~2,5 s tras el punto):
  · RISA_BUFFER   — src.start() reales de AudioBufferSourceNode (archivo)
  · OSC           — osciladores creados (síntesis)
  · estado propio — locura: __PP_ARCADE_DATA.sounds + _rivalBufs
                    magia:  ctrl._lastLaugh + SDK tiene('risas.mp3')
                    oeste:  ctrl._laughLast + SDK tiene('risas.mp3')
  · ENFADO_BUFFER — ídem tras applyPoint('player') (hoy: síntesis)

Uso: python3 scripts/probe_aud334_voz.py
"""
import asyncio
import functools
import http.server
import socketserver
import threading
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PUERTO = 3150

CHAMPS = [
    ("locura", "__PP_LOCURA"),
    ("magia", "__PP_MAGIA"),
    ("oeste", "__PP_OESTE"),
]


def sirve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler,
                                directory=str(RAIZ / 'public'))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', PUERTO), handler) as httpd:
        httpd.serve_forever()


JS_INSTR = """() => {
  const A = window.__game.audio;
  window.__AUD334 = { starts: 0, durs: [], oscs: 0,
    coreBuf: [], rallyQAlPunto: null };
  const origBS = A.ctx.createBufferSource.bind(A.ctx);
  A.ctx.createBufferSource = (...a) => {
    const s = origBS(...a);
    const os = s.start.bind(s);
    s.start = (...b) => {
      window.__AUD334.starts++;
      try { window.__AUD334.durs.push(s.buffer ? +s.buffer.duration.toFixed(2) : null); } catch (e) {}
      return os(...b);
    };
    return s;
  };
  const origOsc = A.ctx.createOscillator.bind(A.ctx);
  A.ctx.createOscillator = (...a) => { window.__AUD334.oscs++; return origOsc(...a); };
  try {
    const C = window.__game.champs;
    const orig = C.onPoint.bind(C);
    C.onPoint = (it) => {
      window.__AUD334.rallyQAlPunto = !!A._rallyQ;
      return orig(it);
    };
  } catch (e) {}
  return true;
}"""

JS_ESTADO = """() => {
  const G = window.__game, A = G.audio;
  const id = G.champs.activeId;
  const out = { id, starts: window.__AUD334.starts,
    durs: window.__AUD334.durs, oscs: window.__AUD334.oscs,
    ctx: A.ctx ? A.ctx.state : 'sin-ctx',
    rallyQAlPunto: window.__AUD334.rallyQAlPunto };
  try {
    if (id === 'locura') {
      const C = window.__PP_LOCURA.ctrl();
      out.core = {
        url: (window.__PP_ARCADE_DATA && window.__PP_ARCADE_DATA.sounds &&
              window.__PP_ARCADE_DATA.sounds.laugh) || '',
        buf: !!(A._rivalBufs && A._rivalBufs.laugh && A._rivalBufs.laugh.buf),
        fail: !!(A._rivalBufs && A._rivalBufs.laugh && A._rivalBufs.laugh.failed),
        estado: C.state || '',
      };
    } else if (id === 'magia') {
      const C = window.__PP_MAGIA.ctrl();
      out.sdk = { tiene: !!C.__sfxSDK().tiene('risas.mp3'),
        lastLaugh: C._lastLaugh || 0, estado: C.stateName || C.state || '' };
    } else if (id === 'oeste') {
      const C = window.__PP_OESTE.ctrl();
      out.sdk = { tiene: !!C.__sfxSDK().tiene('risas.mp3'),
        lastLaugh: C._laughLast || 0, estado: C.state || '' };
    }
  } catch (e) { out.err = String(e).slice(0, 120); }
  return out;
}"""

JS_PUNTO = """(ganador) => {
  const G = window.__game;
  G.rules.state = 'rally';
  G.audio.rallyQuiet(true);
  return true;
}"""

JS_DISPARA = """(ganador) => {
  const G = window.__game;
  G.processIntents(G.rules.applyPoint(ganador, 'mesa'));
  return true;
}"""


async def uno(pw, champ, var, errores):
    browser = await pw.chromium.launch(args=[
        '--autoplay-policy=no-user-gesture-required'])
    page = await browser.new_page()
    page.on('pageerror', lambda e: errores.append(champ + ': ' + str(e)))
    await page.route('**/actualizar.html*', lambda r: r.abort())
    await page.goto('http://localhost:%d/game.html' % PUERTO,
                    wait_until='load', timeout=60000)
    await page.wait_for_function('() => !!window.__game', timeout=45000)
    await page.evaluate("() => localStorage.setItem('pp_intro_%s', '1')" % champ)
    await page.evaluate("() => window.__game.champs.preload('%s')" % champ)
    await page.evaluate("() => window.__game.champs.launch('%s')" % champ)
    activo = False
    try:
        await page.wait_for_function(
            "() => !!(window.%s && window.%s.ctrl() && window.%s.ctrl().active)"
            % (var, var, var), timeout=30000)
        activo = True
    except Exception:
        pass
    await page.wait_for_timeout(1200)
    res = {"champ": champ, "activo": activo}
    if not activo:
        await browser.close()
        return res

    await page.evaluate(JS_INSTR)

    # ── RISA: el jugador FALLA el punto (winner 'ai') ──
    await page.evaluate(JS_PUNTO, "ai")
    await page.wait_for_timeout(250)
    s0 = (await page.evaluate(JS_ESTADO))["starts"]
    await page.evaluate(JS_DISPARA, "ai")
    await page.wait_for_timeout(2600)
    e1 = await page.evaluate(JS_ESTADO)
    res["risa_starts"] = e1["starts"] - s0
    res["risa_durs"] = e1["durs"]
    res["risa_osc"] = e1["oscs"]
    res["ctx"] = e1["ctx"]
    res["rallyQAlPunto"] = e1["rallyQAlPunto"]
    res["estado"] = {k: v for k, v in e1.items()
                     if k in ("core", "sdk", "err")}
    await page.wait_for_timeout(1200)   # respira los gaps

    # ── ENFADO: el jugador GANA el punto (winner 'player') ──
    o0 = (await page.evaluate(JS_ESTADO))["oscs"]
    s1 = (await page.evaluate(JS_ESTADO))["starts"]
    await page.evaluate(JS_PUNTO, "player")
    await page.wait_for_timeout(250)
    await page.evaluate(JS_DISPARA, "player")
    await page.wait_for_timeout(2200)
    e2 = await page.evaluate(JS_ESTADO)
    res["enfado_starts"] = e2["starts"] - s1
    res["enfado_osc"] = e2["oscs"] - o0
    res["estado_enfado"] = {k: v for k, v in e2.items()
                            if k in ("core", "sdk", "err")}
    await page.evaluate("() => window.__game.audio.rallyQuiet(false)")
    await browser.close()
    return res


async def main():
    hilo = threading.Thread(target=sirve, daemon=True)
    hilo.start()
    import socket as _s
    import time as _t
    for _ in range(30):
        try:
            _s.create_connection(('127.0.0.1', PUERTO), 0.3).close()
            break
        except OSError:
            _t.sleep(0.2)
    from playwright.async_api import async_playwright
    errores = []
    async with async_playwright() as pw:
        filas = []
        for champ, var in CHAMPS:
            filas.append(await uno(pw, champ, var, errores))
    print()
    for r in filas:
        print('== %s ==' % r['champ'].upper())
        print('  activo=%s ctx=%s rallyQAlPunto=%s' %
              (r.get('activo'), r.get('ctx'), r.get('rallyQAlPunto')))
        print('  RISA  : buffer_starts=%s osc=%s durs=%s' %
              (r.get('risa_starts'), r.get('risa_osc'), r.get('risa_durs')))
        print('  ENFADO: buffer_starts=%s osc=%s' %
              (r.get('enfado_starts'), r.get('enfado_osc')))
        if r.get('estado'):
            print('  estado: %s' % r['estado'])
        if r.get('estado_enfado'):
            print('  estado2: %s' % r['estado_enfado'])
        print()
    print('pageerrors: %d' % len(errores))
    for e in errores[:6]:
        print('  · ' + e[:170])
    # veredicto de la AUDITORÍA: risa por ARCHIVO en los tres + enfado ausente
    verdes, rojos = [], []
    for r in filas:
        c = r['champ']
        if r.get('risa_starts', 0) > 0:
            verdes.append('risa-archivo:' + c)
        else:
            rojos.append('risa-archivo:' + c)
        if r.get('enfado_starts', 0) > 0:
            verdes.append('enfado-archivo:' + c)
        else:
            rojos.append('enfado-archivo:' + c)
    print('AUDITORÍA AUD334 · verdes: %s' % ', '.join(verdes) if verdes else '')
    print('pendientes (sin archivo): %s' % ', '.join(rojos) if rojos else '')
    return 0


if __name__ == '__main__':
    import sys
    sys.exit(asyncio.run(main()))
