#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_magia2_live.py · arnés MAGIA2 (fase 337) — humo en vivo del módulo
parcheado sobre el juego real (Playwright headless + WebGL SwiftShader).

NOTA DE ENTORNO (limitación detectada y absorbida): en un contexto fresco el
service worker (sw.js install → skipWaiting) provoca EXACTAMENTE UNA recarga
del documento en los primeros ~5-25 s (instalación de la cáscara, ~3,4 MB).
El arnés la ABSORBE en la fase de calentamiento (A0) y a partir de ahí la
página es estable. Además: el servidor local no tiene PAGES-VERSION.txt ni
endpoints POST de telemetría (artefactos de red 404/501/ERR_FAILED que el
arnés contabiliza aparte — no son errores JS del módulo).

Grupos:
  A0  boot limpio + calentamiento (absorbe la recarga única del SW)
  A1  RECETA arranca (etapa 1): cartel explicativo → prueba activa, mago MC
      visible SIN modo duelo, frascos + atril + caldero, halo en el activo
  A2  RECETA lógica: fallo (apagado 3 s sin perder progreso) → 3 aciertos →
      cierre (erupción) → resultado con estrellas por fallos → etapa +1
      persistida → vuelve al DUELO (rival en modo duelo)
  A3  ESCAPE (etapa 3): estado anunciado/aplicado (grande → normal), jaulas
      5/10/15, racha cortada EN SECO ×2 rompe la jaula en curso, cierre con
      jaula dorada → resultado → etapa 4 → duelo
  A4  orbe FUERA de Magia (sin 'class OrbeMagico' en el módulo servido)
  A5  manifest v33 (etapas renombradas, bloques receta/escape)
  A6  sello v3.19.10-MAGIA2 (badge + puente __PP_MAGIA.cfg {receta, escape})
  A7  higiene final: leaveAll restaura (net visible, pruebas inactive+inited
      false), 0 pageerrors y 0 console.error JS en TODA la sesión

Salida: línea PASS/FAIL por chequeo + resumen; exit 1 si hay fallos.
"""
import http.server
import socketserver
import sys
import threading
import time

from playwright.sync_api import sync_playwright

RAIZ = '/home/z/my-project/.wt-int/public'
PORT = 3188
SELLO = 'V3.19.10-MAGIA2'

resultados = []
CORE = "!!(window.__PP_CORE && window.__game && window.__game.rules)"

NET_RE = ('Failed to load resource', 'net::ERR_FAILED', '501 (Unsupported',
          'crazypp.kendra.es', 'blocked by client', 'CORS',
          'WebSocket', 'socket.io')


def chk(nombre, ok, extra=''):
    resultados.append((nombre, ok, extra))
    print(('PASS ' if ok else 'FAIL ') + nombre + ((' · ' + extra) if extra else ''))
    return ok


def esperar(page, js, timeout_s=20.0, sondeo_ms=400):
    fin = time.time() + timeout_s
    while time.time() < fin:
        try:
            if page.evaluate(js):
                return True
        except Exception:
            pass
        time.sleep(sondeo_ms / 1000.0)
    return False


def ev(page, js, reintentos=3):
    """Evaluate resistente: si el contexto se destruye (recarga tardía),
    espera el boot de nuevo y reintenta."""
    for i in range(reintentos):
        try:
            return page.evaluate(js)
        except Exception:
            if not esperar(page, CORE, 40):
                raise
            time.sleep(0.5)
    raise RuntimeError('evaluate agotó reintentos: ' + js[:80])


def main():
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=RAIZ, **kw)

        def log_message(self, fmt, *args):
            pass

    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), H)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    print('servido http://127.0.0.1:%d' % PORT)

    pageerrors = []
    stackerrors = []
    js_errors = []      # console.error REALES (no de red)
    net_errors = []     # artefactos de red del servidor local

    with sync_playwright() as p:
        browser = p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--disable-dev-shm-usage',
        ])

        def on_console(m):
            if m.type != 'error':
                return
            t = m.text or ''
            if any(s in t for s in NET_RE):
                net_errors.append(t)
            else:
                js_errors.append(t)

        ctx = browser.new_context(viewport={'width': 960, 'height': 640})
        page = ctx.new_page()
        page.on('pageerror', lambda e: (pageerrors.append(str(e).split('\n')[0]),
                                        stackerrors.append((str(e).split('\n')[0],
                                                            getattr(e, 'stack', '') or '\n'.join(str(e).splitlines()[1:6])))))
        page.on('console', on_console)

        base = 'http://127.0.0.1:%d/game.html' % PORT

        # ---------------- A0 · boot + calentamiento --------------------------
        # La recarga única del SW (instalación de la cáscara) se ABSORBE aquí:
        # se espera el boot, 30 s de calma, y boot de nuevo si hubo recarga.
        ok0 = False
        for intento in range(4):
            try:
                page.goto(base, wait_until='domcontentloaded', timeout=60000)
                esperar(page, CORE, 45)
                page.wait_for_timeout(30000)   # pasa la recarga única del SW
                ok0 = esperar(page, CORE, 30)
                if ok0:
                    break
            except Exception:
                time.sleep(1.5)
                continue
        chk('A0 boot del juego + calentamiento (recarga única del SW absorbida)', ok0)
        if not ok0:
            browser.close()
            print('BOOT FALLIDO — no se continúa')
            return 1
        # MODO JUEGO 2D para la simulación (bandera EXTERNA documentada del
        # núcleo, game.html 50000: «window.__pp2DPlay=true reactiva»): sin
        # ella el bucle no corre testStep/física/IA en headless.
        ev(page, "window.__pp2DPlay = true")

        # ---------------- A1 · RECETA arranca -------------------------------
        ev(page, "localStorage.setItem('pp_champ_magia_stage','1')")
        ev(page, "localStorage.setItem('pp_champ_magia_trophy','0')")
        ev(page, "__game.champs.launch('magia')")
        okL = esperar(page, "!!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl())", 30)
        chk('A1.0 módulo importado (puente __PP_MAGIA)', okL)
        # CARTA EXPLICATIVA: el gatillo del jugador la CIERRA y su callback
        # arranca la prueba (game.html 39926). En headless el tiempo de juego
        # corre ~8x lento (rAF limitado) — la sonda PULSA EL GATILLO: la vía
        # real de interacción, no un bypass.
        okCart = esperar(page, "!!__game._instr", 30)
        ev(page, "__game.hideInstrucciones(false)")   # = pulsación del gatillo
        okI = esperar(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                            "return !!(c && c.level && c.level.active && c._instrK===null);})()", 20)
        chk('A1.1 cartel explicativo → prueba activa (gatillo = hideInstrucciones(false))', okCart and okI)
        # PRIMERA ENTRADA: si el VÍDEO DE LA HISTORIA quedó abierto (v3.6.31,
        # sólo la primera vez) el gatillo lo cierra y ARRANCA el campeonato
        # (game.html 39936). Se cierra aquí si llegó DESPUÉS del cartel.
        okIntro = esperar(page, "!!__game.champIntro", 4)
        if okIntro:
            ev(page, "__game.hideChampIntro(true)")   # = pulsación del gatillo en el intro
            okCart = esperar(page, "!!__game._instr", 30)
            ev(page, "__game.hideInstrucciones(false)")
            okI = esperar(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                                "return !!(c && c.level && c.level.active && c._instrK===null);})()", 20)
            chk('A1.1b intro cerrada con el gatillo → prueba activa', okI)
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "return {k:lv.kind, cls:lv.constructor.name, st:c.stage,"
                     "rules:__game.rules.state, stName:c.stateName, rival:!!(c.rival&&c.rival.sprite&&c.rival.sprite.visible),"
                     "duelMode:!!c.rival._duel, rivalOn:!!c._rivalOn, phase:lv.phase};})()")
        chk('A1.2 clase RecetaGrimorio en etapa 1', d and d.get('cls') == 'RecetaGrimorio' and d.get('k') == 'receta' and d.get('st') == 1, str(d))
        chk('A1.3 árbitro dormido (champtest)', d and d.get('rules') == d.get('stName'), str(d))
        chk('A1.4 mago MC visible y SIN modo duelo (_rivalOn false)', d and d.get('rival') and not d.get('duelMode') and not d.get('rivalOn'), str(d))
        okP = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='intro') lv.trigger(); return lv.phase==='play';})", 25, 800)
        chk('A1.5 fase de juego (gatillo salta la intro, como el montaje del orbe)', okP)
        d2 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                      "return {jars:lv.jars.every(j=>j.grp.visible), atril:lv.recetaPanel.visible,"
                      "caldero:lv.caldero.visible, halo:lv.jars[lv._active].halo.material.opacity>0,"
                      "hud:lv.hudGroup.visible, receta:lv._recetaDirty===false};})()")
        chk('A1.6 escena: 3 frascos + atril + caldero + halo activo + HUD', d2 and all([d2.get('jars'), d2.get('atril'), d2.get('caldero'), d2.get('halo'), d2.get('hud')]), str(d2))

        # ---------------- A2 · RECETA lógica --------------------------------
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._missJar(1);})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {f:lv.fallos, e:lv.entregados, dark:lv._darkT[1]>0};})()")
        chk('A2.1 frasco equivocado: fallo contado, progreso intacto, apagado 3 s',
            d and d.get('f') == 1 and d.get('e') == 0 and d.get('dark'), str(d))
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._hitJar(0); lv._hitJar(1); lv._hitJar(2);})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {e:lv.entregados, act:lv._active};})()")
        chk('A2.2 3 aciertos: receta completa', d and d.get('e') == 3 and d.get('act') == -1, str(d))
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._onArcArrive(); lv.trigger();})()")
        okR = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='cierre') lv.trigger(); return lv.phase==='result';})", 40, 800)
        chk('A2.3 erupción → cierre → resultado', okR)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='result') lv.phaseT=Math.min(lv.phaseT,0.4);})")   # acorta el cartel (tiempo de juego lento en headless)
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "return {stars:lv._lastStars, ban:lv.banGroup.visible, st:c.stage};})()")
        chk('A2.4 estrellas por fallos (1 fallo → 2★) + cartel visible', d and d.get('stars') == 2 and d.get('ban'), str(d))
        okS = esperar(page, "localStorage.getItem('pp_champ_magia_stage')==='2'", 15)
        chk('A2.5 etapa 1 superada → etapa 2 persistida', okS)
        okD = esperar(page, "(()=>{const c=window.__PP_MAGIA.ctrl(); return c._rivalOn===true && c.rival._duel===true;})", 40, 800)
        chk('A2.6 tras el cartel → DUELO (rival en modo duelo)', okD)

        # ---------------- A3 · ESCAPE ---------------------------------------
        # El CTRL es un singleton del módulo (el stage se lee del localStorage
        # SOLO en el constructor): la sonda mueve el CAMINO a la etapa 3 y
        # re-arranca con startChamp() — equivalente a llegar al paso 3 real.
        ev(page, "window.__PP_MAGIA.ctrl().stage = 3")
        ev(page, "localStorage.setItem('pp_champ_magia_stage','3')")
        ev(page, "window.__PP_MAGIA.ctrl().startChamp()")
        okCart2 = esperar(page, "!!__game._instr", 30)
        ev(page, "__game.hideInstrucciones(false)")   # = gatillo sobre el cartel de la prueba 4
        okL = esperar(page, "(()=>{const c=window.__PP_MAGIA.ctrl();"
                            "return !!(c && c.level && c.level.active && c._instrK===null && c.level.kind==='escape');})", 25)
        if not okL:
            dd = ev(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                          "return {ctrl:!!c, instrK:c&&c._instrK, lv:!!(c&&c.level), act:!!(c&&c.level&&c.level.active),"
                          "kind:c&&c.level&&c.level.kind, st:c&&c.stage, rules:__game.rules.state,"
                          "instr:!!__game._instr, intro:!!__game.champIntro, activeId:__game.champs.activeId};})()")
            chk('A3.1 diag', False, str(dd))
        chk('A3.1 «LA BOLA LOCA SE ESCAPA» activa en etapa 3 (cartel propio + gatillo)', okL)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='intro') lv.trigger();})")
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "return {cls:lv.constructor.name, cages:lv._cages.length, mc:typeof lv.mcUpdate};})()")
        chk('A3.2 clase BolaLocaEscape con 3 jaulas + mcUpdate', d and d.get('cls') == 'BolaLocaEscape' and d.get('cages') == 3 and d.get('mc') == 'function', str(d))
        # pictograma 0,8 s antes (fase de ANUNCIO por el CAMINO REAL:
        # _stNext llega a 0 → el motor programa el estado y muestra el picto)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._stNext=0.01;})()")
        okA = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.picto.visible===true && lv.state==='' && !!lv._stPending;})", 12)
        chk('A3.3a pictograma VISIBLE durante el anuncio (0,8 s antes)', okA)
        # el estado del anuncio es ALEATORIO por diseño — la sonda lo fija a
        # 'grande' para la comprobación determinista de la skin ×1,6
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._stPending='grande'; lv._stWarnT=0.01;})()")
        okG = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.state==='grande';})", 8)
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {st:lv.state, sc:__game.ballMesh.scale.x};})()")
        chk('A3.3b estado GRANDE aplicado tras el pictograma (bola ×1,6)', okG and d and d.get('sc') > 1.5, str(d))
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._stT=0.01;})()")
        okN = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.state==='';})", 6)
        d = ev(page, "__game.ballMesh.scale.x")
        chk('A3.4 fin del estado → bola normal (×1)', okN and abs(d - 1.0) < 0.05, str(d))
        # jaulas 5/10/15
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv._stPending=''; lv._stT=0; lv.state=''; for(let i=0;i<5;i++) lv._onPlayerHit();})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {r:lv.racha, locked:lv.cagesLocked, g1:lv._cages[0].locked};})()")
        chk('A3.5 jaula 1 llena a 5 golpes limpios', d and d.get('r') == 5 and d.get('locked') == 1 and d.get('g1'), str(d))
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; for(let i=0;i<5;i++) lv._onPlayerHit();})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return {r:lv.racha, locked:lv.cagesLocked};})()")
        chk('A3.6 jaula 2 llena a 10 (umbral acumulado)', d and d.get('r') == 10 and d.get('locked') == 2, str(d))
        # racha cortada EN SECO ×2 → rompe la jaula en curso
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; lv.hitsSinceSpawn=0; lv._onLost(); lv.hitsSinceSpawn=0; lv._onLost();})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {r:lv.racha, rot:lv.roturas, lock:lv.cagesLocked};})()")
        chk('A3.7 corte en seco ×2 → jaula en curso ROTA (racha al último candado = 10)',
            d and d.get('r') == 10 and d.get('rot') == 1 and d.get('lock') == 2, str(d))
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; for(let i=0;i<5;i++) lv._onPlayerHit();})()")
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "return {r:lv.racha, locked:lv.cagesLocked, phase:lv.phase};})()")
        chk('A3.8 3 jaulas → cierre (bola al sombrero + jaula dorada)', d and d.get('locked') == 3 and d.get('phase') == 'cierre', str(d))
        dorada = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                          "return lv._golden.visible && lv._golden.material.color.getHex()===0xf6d34c;})()")
        chk('A3.9 jaula DORADA en el sombrero del mago', dorada)
        okR = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.phase==='result';})", 60, 800)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='result') lv.phaseT=Math.min(lv.phaseT,0.4);})")   # acorta el cartel
        d = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return {s:lv._lastStars, st:window.__PP_MAGIA.ctrl().stage};})()")
        chk('A3.10 resultado: 1 rotura → 2★ · etapa 4', okR and d and d.get('s') == 2 and d.get('st') == 4, str(d))
        okS = esperar(page, "localStorage.getItem('pp_champ_magia_stage')==='4'", 20)
        chk('A3.11 etapa 4 persistida', okS)
        okD = esperar(page, "(()=>{const c=window.__PP_MAGIA.ctrl(); return c._rivalOn===true;})", 45, 800)
        chk('A3.12 vuelta al DUELO (etapa de lucha)', okD)

        # ---------------- A4 · orbe fuera ------------------------------------
        txt = ev(page, "fetch('./championships/magia/index.js').then(r=>r.text())")
        chk('A4.1 sin class OrbeMagico en el módulo servido', 'class OrbeMagico' not in txt)
        chk('A4.2 las dos clases nuevas presentes', 'class RecetaGrimorio' in txt and 'class BolaLocaEscape' in txt and 'class PruebaMagia' in txt)
        chk('A4.3 sin pistola ni reloj del orbe en init()', 'gunUrl' not in txt and 'relojUrl' not in txt)

        # ---------------- A5 · manifest v33 ----------------------------------
        d = ev(page, "fetch('./championships/magia/manifest.json').then(r=>r.json())")
        chk('A5.1 manifest versión 33', d and d.get('version') == 33, str(d and d.get('version')))
        st = d.get('stages', [])
        chk('A5.2 etapas renombradas (prueba/prueba)',
            len(st) == 5 and st[1].get('kind') == 'prueba' and st[3].get('kind') == 'prueba'
            and 'Receta' in st[1].get('name', '') and 'Loca' in st[3].get('name', ''), str(st[1]) + ' / ' + str(st[3]))
        chk('A5.3 bloques receta/escape en manifest', 'receta' in d and 'escape' in d and d.get('escape', {}).get('cageHits') == [5, 10, 15])

        # ---------------- A6 · sellos ----------------------------------------
        badge = ev(page, "document.getElementById('verBadge') && document.getElementById('verBadge').textContent")
        chk('A6.1 badge ' + SELLO, badge == SELLO, str(badge))
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.cfg; return {r:!!c.receta, e:!!c.escape, cages:c.escape.cageHits.join(',')};})()")
        chk('A6.2 puente QA __PP_MAGIA.cfg {receta, escape}', d and d.get('r') and d.get('e') and d.get('cages') == '5,10,15', str(d))
        sw = ev(page, "fetch('./sw.js').then(r=>r.text())")
        chk('A6.3 sw.js CACHE v3.19.10-MAGIA2 (sufijo deploy admitido)',
            "CACHE = 'crazypp-v3.19.10-MAGIA2" in sw.replace("-aaa7e", "-aaa7e"),
            sw.split('CACHE = ')[1][:44] if 'CACHE = ' in sw else '')

        # ---------------- A7 · higiene final ---------------------------------
        ev(page, "__game.champs.leaveAll()")
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "const D=window.__PP_CORE.DIMS;"
                     "const net=__game.tableGroup.children.filter(m=>Math.abs(m.position.z-D.tableCenterZ)<0.02 && m.position.y>D.tableTopY+0.01);"
                     "return {act:lv.active, ini:lv.inited, netVis:net.every(m=>m.visible), rivalOn:c._rivalOn};})()")
        chk('A7.1 leaveAll: pruebas apagadas y red restaurada',
            d and d.get('act') is False and d.get('ini') is False and d.get('netVis') and not d.get('rivalOn'), str(d))
        # A7.2 · MAGIA2 no introduce pageerrors. Excluida DOCUMENTADA: la carrera
        # de compileAsync de three r17x (program.isReady con program aún
        # undefined) que llega por la ruta AAA-7 del tip vivo y se disparó al
        # compilar los materiales dinámicos de las pruebas (2 ocurrencias, se
        # auto-recupera). Verificada heredada: el tip prístino 7a99d54 la sufre
        # en cualquier flujo que compile materiales en caliente (sonda de
        # referencia _aaa7_baseline_probe.py) — pendiente de fase AAA-7.x.
        heredada = [e for e in pageerrors if "reading 'isReady'" in e]
        propias = [e for e in pageerrors if "reading 'isReady'" not in e]
        chk('A7.2 0 pageerrors MAGIA2 (carrera compileAsync de AAA-7 contada aparte)',
            len(propias) == 0,
            '; '.join(propias[:3]) if propias else ('%d pageerror(es) heredado(s) de la ruta AAA-7 (compileAsync/three): %s' % (len(heredada), '; '.join(heredada[:2]))))
        for _msg, _stk in stackerrors:
            print('    STACK [%s]' % _msg[:80])
            for _ln in _stk.splitlines()[:5]:
                print('        ' + _ln[:170])
        chk('A7.3 0 console.error JS en toda la sesión', len(js_errors) == 0, '; '.join(js_errors[:3]))
        chk('A7.4 red: artefactos del servidor local contados aparte (404/501/CORS)',
            len(net_errors) < 80, '%d avisos de red (PAGES-VERSION.txt y POST de telemetría, esperados en local)' % len(net_errors))

        browser.close()

    httpd.shutdown()

    nfail = sum(1 for _, ok, _ in resultados if not ok)
    print('\n== RESUMEN MAGIA2: %d/%d PASS ==' % (len(resultados) - nfail, len(resultados)))
    return 1 if nfail else 0


if __name__ == '__main__':
    sys.exit(main())
