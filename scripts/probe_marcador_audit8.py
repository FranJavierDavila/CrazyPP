#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""probe_marcador_audit8.py — sonda del marcador para 3.11.61-AUDIT8.

Arranca el game.html (servidor local del árbol bajo prueba) en chromium
headless (swiftshader) y verifica, con las asas QA group.userData.sbQA:

  A · ARRANQUE — 0 pageerrors, sello 3.11.61-AUDIT8, asa sbQA presente.
  B · ORDEN DE PINTADO — renderOrder panel 10 < reloj 11 y mensaje 11
      (causa 1 del «el temporizador desaparece»: sin esto, desde la
      izquierda del tablero el arte opaco tapa el reloj).
  C · GEOMETRÍA DEDICADA — planeT 260×110 px·mT y planeM 1504×128 px·mT en
      sus sitios del arte ((1080,235) y (1009,405)), z +0.003.
  D · TICK DEL RELOJ FUERA DE LA PUERTA (causa 2 del bug): con el panel
      SIN cambiar, un update con timer+1 s redibuja el canvas del reloj
      (pre-AUDIT8 el early-return lo congelaba entre punto y mensaje).
  E · MENSAJE DEDICADO: un update con SOLO el mensaje cambia rellena el
      canvas 1504×128 y NO repinta el panel 2048×512 (hash de píxeles del
      panel idéntico — era ~4,2 MB re-subidos por aviso).
  F · BANDA DE MALLA LIMPIA: tras un repinto COMPLETO del panel (punto
      cambiado), la banda y 345..466 del canvas grande coincide con el
      arte marcador.png (sin texto horneado — el texto vive en el plano).
  G · CAMBIO DE PUNTO: el panel grande SÍ repinta (hash cambia) y los
      dedicados quedan intactos si reloj/mensaje no cambian.
  H · PARTIDA REAL: switchMode('match') + 4 s — 0 pageerrors, captura.

Salida: RESULTADO: N OK · N fallos · capturas en scripts/probe_out/.
"""
import asyncio
import io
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


JS_AYUDAS = """
() => {
  const G = window.__PP_GAME || window.__game;
  const qa = G && G.scoreboardGroup && G.scoreboardGroup.userData &&
             G.scoreboardGroup.userData.sbQA;
  if (!G || !qa) return null;
  const mT = 3.54114 / 1974;
  return {
    ver: (window.__PP_VERSION || ''),
    panel: qa.panel, planeT: qa.planeT, planeM: qa.planeM,
    cv: qa.cv, cvT: qa.cvT, cvM: qa.cvM, mT,
  };
}
"""

JS_DATO = """
(base) => Object.assign({
  mode: 'match', player: 0, ai: 0, server: 'player', message: '',
  gamesPlayer: 0, gamesAi: 0, gameNo: 1, bestOf: 0, rally: 0, best: 0,
  timer: 0, pName: 'QA', pPais: '', pAvatar: 'robot', pMarco: 'bronce',
  rName: 'CPU', rPais: '', rAvatar: 'robot', rMarco: 'bronce',
  netPing: -1, netDeg: false,
}, base)
"""

JS_HASH = """
(sel) => {
  const G = window.__PP_GAME || window.__game;
  const qa = G.scoreboardGroup.userData.sbQA;
  const cv = sel === 'panel' ? qa.cv : sel === 'cvT' ? qa.cvT : qa.cvM;
  const g = cv.getContext('2d');
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  let h = 0x811c9dc5, alfa = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]) alfa++;
    h ^= d[i]; h = (h * 0x01000193) >>> 0;
    h ^= d[i + 1]; h = (h * 0x01000193) >>> 0;
    h ^= d[i + 3]; h = (h * 0x01000193) >>> 0;
  }
  return { hash: String(h), alfa };
}
"""

JS_ORDEN = """
() => {
  const G = window.__PP_GAME || window.__game;
  const qa = G.scoreboardGroup.userData.sbQA;
  return {
    ro: qa.panel.renderOrder, rT: qa.planeT.renderOrder,
    rM: qa.planeM.renderOrder,
    wT: qa.planeT.geometry.parameters.width,
    hT: qa.planeT.geometry.parameters.height,
    wM: qa.planeM.geometry.parameters.width,
    hM: qa.planeM.geometry.parameters.height,
    xT: qa.planeT.position.x, yT: qa.planeT.position.y, zT: qa.planeT.position.z,
    xM: qa.planeM.position.x, yM: qa.planeM.position.y, zM: qa.planeM.position.z,
    cvTW: qa.cvT.width, cvTH: qa.cvT.height,
    cvMW: qa.cvM.width, cvMH: qa.cvM.height,
  };
}
"""

# banda de malla del arte: y 345..466 en el canvas 2048×512 (fila completa)
JS_BANDA_VS_ARTE = """
async () => {
  const G = window.__PP_GAME || window.__game;
  const qa = G.scoreboardGroup.userData.sbQA;
  const arte = new Image();
  arte.src = 'assets/ui/marcador.png';
  await new Promise((r) => { arte.onload = r; arte.onerror = r; });
  if (!arte.naturalWidth) return { ok: false, motivo: 'arte no cargó' };
  const off = document.createElement('canvas');
  off.width = 2048; off.height = 512;
  const g = off.getContext('2d', { willReadFrequently: true });
  g.drawImage(arte, 0, 0, 2048, 512);
  const a = g.getImageData(0, 345, 2048, 122).data;
  const b = qa.cv.getContext('2d', { willReadFrequently: true })
            .getImageData(0, 345, 2048, 122).data;
  let dif = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > 8 || Math.abs(a[i + 1] - b[i + 1]) > 8 ||
        Math.abs(a[i + 2] - b[i + 2]) > 8 || Math.abs(a[i + 3] - b[i + 3]) > 8) dif++;
  }
  return { ok: true, dif, total: a.length / 4 };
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

        # — A · arranque + asa QA —
        await page.wait_for_function('window.__PP_GAME || window.__game',
                                     timeout=60000)
        await page.wait_for_timeout(1200)
        ayuda = await page.evaluate(JS_AYUDAS)
        chk(ayuda is not None, 'A · asa QA sbQA presente (scoreboardGroup.userData)')
        if ayuda is None:
            print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
            sys.exit(1)
        # sello dinámico (arnés permanente): la versión esperada vive en
        # src/game/VERSION.json — la sonda no se rompe en cada fase
        import json as _json
        import pathlib as _pl
        _vjson = _pl.Path(__file__).resolve().parent.parent / 'src' / 'game' / 'VERSION.json'
        _esperada = _json.loads(_vjson.read_text(encoding='utf-8')).get('version', '')
        chk(str(_esperada) in str(ayuda.get('ver', '')),
            'A · sello de versión en vivo', ayuda.get('ver'))

        orden = await page.evaluate(JS_ORDEN)
        mT = 3.54114 / 1974

        # — B · orden de pintado —
        chk(orden['ro'] == 10 and orden['rT'] == 11 and orden['rM'] == 11,
            'B · renderOrder panel 10 · reloj 11 · mensaje 11',
            f"panel={orden['ro']} reloj={orden['rT']} msg={orden['rM']}")
        chk(orden['rT'] > orden['ro'] and orden['rM'] > orden['ro'],
            'B · los dedicados SIEMPRE tras el panel (orden por renderOrder)')

        # — C · geometría dedicada —
        chk(abs(orden['wT'] - 260 * mT) < 1e-9 and abs(orden['hT'] - 110 * mT) < 1e-9,
            'C · planeT 260×110 px·mT', f"{orden['wT']:.4f}×{orden['hT']:.4f}")
        chk(abs(orden['wM'] - 1504 * mT) < 1e-9 and abs(orden['hM'] - 128 * mT) < 1e-9,
            'C · planeM 1504×128 px·mT', f"{orden['wM']:.4f}×{orden['hM']:.4f}")
        chk(abs(orden['xT'] - (1080 - 20 - 987) * mT) < 1e-9 and
            abs(orden['yT'] - (237 - 235) * mT) < 1e-9 and abs(orden['zT'] - 0.003) < 1e-9,
            'C · planeT en (1080,235) del arte +3 mm',
            f"x={orden['xT']:.4f} y={orden['yT']:.4f} z={orden['zT']}")
        chk(abs(orden['xM'] - (1009 - 20 - 987) * mT) < 1e-9 and
            abs(orden['yM'] - (237 - 405) * mT) < 1e-9 and abs(orden['zM'] - 0.003) < 1e-9,
            'C · planeM en (1009,405) del arte +3 mm',
            f"x={orden['xM']:.4f} y={orden['yM']:.4f} z={orden['zM']}")
        chk((orden['cvTW'], orden['cvTH']) == (256, 96) and
            (orden['cvMW'], orden['cvMH']) == (1504, 128),
            'C · canvases dedicados 256×96 (reloj) y 1504×128 (mensaje)')

        # — D/E/G · secuencias DETERMINISTAS: call→hash→call→hash en UN
        # evaluate síncrono — el bucle del juego (rAF) no puede intercalar
        # su propio scoreboardUpdate dentro de un script bloqueante.
        base_panel = {'mode': 'match', 'player': 5, 'ai': 3, 'server': 'ai',
                      'message': '', 'gamesPlayer': 1, 'gamesAi': 0,
                      'gameNo': 2, 'bestOf': 3, 'rally': 0, 'best': 0,
                      'pName': 'QA', 'pPais': '', 'pAvatar': 'robot',
                      'pMarco': 'bronce', 'rName': 'CPU', 'rPais': '',
                      'rAvatar': 'robot', 'rMarco': 'bronce',
                      'netPing': -1, 'netDeg': False}
        SECUENCIA = """
(args) => {
  const [baseA, baseB, baseC] = args;
  const G = window.__PP_GAME || window.__game;
  const upd = (d) => G.scoreboardUpdate(d);
  const hash = (sel) => {
    const qa = G.scoreboardGroup.userData.sbQA;
    const cv = sel === 'panel' ? qa.cv : sel === 'cvT' ? qa.cvT : qa.cvM;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let h = 0x811c9dc5, alfa = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3]) alfa++;
      h ^= d[i]; h = (h * 0x01000193) >>> 0;
      h ^= d[i + 1]; h = (h * 0x01000193) >>> 0;
      h ^= d[i + 3]; h = (h * 0x01000193) >>> 0;
    }
    return { hash: String(h), alfa };
  };
  const r = {};
  // calentamiento de readback: la PRIMERA getImageData tras un frame del
  // juego (rAF, rasterizado GPU) puede devolver bytes distintos del mismo
  // contenido — se descarta una lectura de cada canvas antes de medir.
  hash('panel'); hash('cvT'); hash('cvM');
  // D · tick del reloj CON el panel congelado (el bug de AUDIT7)
  upd(baseA);                       // timer 65 · panel P
  r.reloj65 = hash('cvT');
  upd(baseB);                       // timer 66 · MISMO panel P
  r.reloj66 = hash('cvT');
  // E · mensaje dedicado sin repintar el panel
  upd(baseB);
  r.panel0 = hash('panel');
  upd(baseC);                       // SOLO cambia message
  r.cvM = hash('cvM');
  r.panel1 = hash('panel');
  // G · un PUNTO sí repinta el panel y no toca los dedicados
  upd(baseB);
  r.cvt0 = hash('cvT'); r.cvm0 = hash('cvM');
  upd(Object.assign({}, baseB, { player: baseB.player + 1 }));
  r.panel2 = hash('panel');
  r.cvt1 = hash('cvT'); r.cvm1 = hash('cvM');
  return r;
}
"""
        panel = {**base_panel, 'timer': 66}
        res = await page.evaluate(
            SECUENCIA,
            [
                {**base_panel, 'timer': 65},
                panel,
                {**panel, 'message': 'AUDIT8 · MENSAJE DE PRUEBA EN SU CANVAS'},
            ])

        # — D · tick del reloj con el panel congelado —
        chk(res['reloj65']['alfa'] > 20, 'D · reloj pinta la cifra (1:05)',
            f"píxeles con tinta: {res['reloj65']['alfa']}")
        chk(res['reloj66']['hash'] != res['reloj65']['hash'],
            'D · tick 1 Hz vivo CON el panel sin cambiar (fuera de la puerta)')

        # — E · mensaje dedicado sin repintar el panel —
        chk(res['cvM']['alfa'] > 50, 'E · mensaje dedicado pinta (canvas 1504×128)',
            f"píxeles con tinta: {res['cvM']['alfa']}")
        chk(res['panel0']['hash'] == res['panel1']['hash'],
            'E · el panel 2048×512 NO repinta con un aviso (solo reloj/mensaje)',
            f"panel0={res['panel0']['hash'][:8]} panel1={res['panel1']['hash'][:8]}")

        # — F · banda de malla del panel limpio tras repinto completo —
        # (un punto distinto fuerza la puerta: player 6 → repaint completo)
        banda = await page.evaluate(JS_BANDA_VS_ARTE)
        chk(banda.get('ok') and banda.get('dif', 1) == 0,
            'F · banda de malla del panel = arte puro (0 px de texto horneado)',
            f"px distintos: {banda.get('dif')}/{banda.get('total')}")

        # — G · un PUNTO (score) sí repinta el panel y no toca los dedicados —
        chk(res['panel2']['hash'] != res['panel0']['hash'],
            'G · cambio de punto SÍ repinta el panel grande')
        chk(res['cvt1']['hash'] == res['cvt0']['hash'] and
            res['cvm1']['hash'] == res['cvm0']['hash'],
            'G · los dedicados intactos si reloj/mensaje no cambian')

        # — H · partida real —
        try:
            await page.evaluate(
                "() => { const G = window.__PP_GAME || window.__game;"
                " G.mode = 'survival'; G.switchMode('match'); }")
            await page.wait_for_timeout(4200)
            chk(True, 'H · switchMode a partida real ejecutado')
        except Exception as eH:
            chk(False, 'H · switchMode a partida real', str(eH)[:120])
        await page.screenshot(path=str(OUT / 'audit8_partida.png'))
        chk(not pageerrors, 'H · 0 pageerrors en toda la sonda',
            pageerrors[:2])

        await browser.close()

    print()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    sys.exit(1 if fail_n[0] else 0)


if __name__ == '__main__':
    asyncio.run(main())
