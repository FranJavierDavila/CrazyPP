#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
probe_magia3_int.py · arnés MAGIA3 (fase 348) — humo en vivo del módulo
parcheado sobre el juego real (Playwright headless + WebGL SwiftShader).

NOTA DE ENTORNO (igual que MAGIA2): el service worker provoca EXACTAMENTE UNA
recarga del documento en los primeros ~5-25 s; el arnés la ABSORBE en A0. El
servidor local no tiene PAGES-VERSION.txt ni endpoints POST (artefactos de red
contabilizados aparte, no son errores JS del módulo).

Grupos:
  A0  boot limpio + calentamiento (absorbe la recarga única del SW)
  A1  PÓCIMA arranca (etapa 1 = etapa 2 del camino): cartel → gatillo →
      espera de precarga → prueba activa (clase PocimaMagia · mago MC sin
      duelo · laboratorio oscuro montado con los artefactos del dueño)
  A2  escena del dueño: mesa de ping-pong y sala OCULTAS · env oscuro · 5
      mesitas · caldero + mesa de madera · wizard + banner + HUD · frascos
  A3  receta: suma SIEMPRE 12 · entre recetaMin..recetaMax ingredientes ·
      anunciado SIEMPRE necesario y con unidades pendientes · banner pintado
  A4  bola real: espera → burbuja → vuelo → bote sobre la mesa de madera →
      golpeo REAL hacia el frasco anunciado → frasco roto + ingrediente al
      caldero + contador x/N + enfado (mcFlash hungry)
  A5  fallo real: golpeo REAL a un frasco equivocado → fallos + cortina de
      humo oscuro viva (5 s) + risa burlona (mcFlash laughing)
  A6  barita: GLB cargado + montado en la mano libre · _wandShot dispara ·
      bolt llega → wizard_alcanzado 2 s + re-anuncio VÁLIDO
  A7  confusión del mago: al completar un ingrediente, _anuncia(false) sigue
      DENTRO de los necesarios; _anuncia(true) garantiza unidades pendientes
  A8  win: 12 entregas → erupción → resultado 2★ (1 fallo) → etapa 2
      persistida → vuelta al DUELO (rival en modo duelo)
  A9  ESCAPE (etapa 3) INTACTA: clase BolaLocaEscape + 3 jaulas + mcUpdate
  A10 manifest v36 (estructura nueva + bloque receta del dueño + bridge cfg)
  A11 higiene final: leaveAll restaura (net visible, sala visible, pruebas
      inactive+inited false), 0 pageerrors propios y 0 console.error JS

Salida: línea PASS/FAIL por chequeo + resumen; exit 1 si hay fallos.
"""
import http.server
import socketserver
import sys
import threading
import time

from playwright.sync_api import sync_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 3199
SELLO_ESPERADO = 'V3.19.22-RISA3'   # pre-sello: el sello MAGIA3 llega después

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
    js_errors = []
    net_errors = []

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
        ev(page, "window.__pp2DPlay = true")

        # ---------------- A1 · LA PÓCIMA arranca -----------------------------
        # CHAMP-MAP1: el camino entra por SELECCIÓN DE ETAPA en el mapa frontal.
        # La intro de primera vez se marca vista (el gatillo real la cierra en
        # el casco) y el lanzamiento va por el cauce REAL del mapa
        # (_launchingFromMap = true → startChamp → startPrueba).
        ev(page, "localStorage.setItem('pp_champ_magia_stage','1')")
        ev(page, "localStorage.setItem('pp_champ_magia_trophy','0')")
        ev(page, "localStorage.setItem('pp_intro_magia','1')")
        ev(page, "__game.champs.launch('magia')")
        okL = esperar(page, "!!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl())", 30)
        chk('A1.0 módulo importado (puente __PP_MAGIA)', okL)
        okSel = esperar(page, "(()=>__game.champs && __game.champs.stageSelectState==='front')", 20)
        chk('A1.0b selección de etapa en el mapa frontal (CHAMP-MAP1)', okSel)
        ev(page, "(()=>{__game.champs._launchingFromMap = true;"
                 "try { window.__PP_MAGIA.ctrl().startChamp(); } finally { __game.champs._launchingFromMap = false; }})()")
        okCart = esperar(page, "!!__game._instr", 30)
        ev(page, "__game.hideInstrucciones(false)")   # = pulsación del gatillo
        okI = esperar(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                            "return !!(c && c.level && c._instrK===null);})()", 20)
        chk('A1.1 cartel explicativo → arranque de la prueba (gatillo)', okCart and okI)
        # ESPERA DE PRECARGA: active pasa a true cuando los assets del dueño
        # están listos (o por plazo de cortesía con fallback pintado)
        okA = esperar(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                           "return !!(c && c.level && c.level.active);})()", 40)
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "return {k:lv.kind, cls:lv.constructor.name, st:c.stage,"
                     "rules:__game.rules.state, stName:c.stateName, rival:!!(c.rival&&c.rival.sprite&&c.rival.sprite.visible),"
                     "duelMode:!!c.rival._duel, rivalOn:!!c._rivalOn, phase:lv.phase,"
                     "assets:window.__PP_MAGIA.assets.ready(), glb:window.__PP_MAGIA.assets.glbOk()};})()")
        chk('A1.2 clase PocimaMagia en etapa 1 (etapa 2 del camino) activa',
            okA and d and d.get('cls') == 'PocimaMagia' and d.get('k') == 'receta' and d.get('st') == 1, str(d))
        chk('A1.3 árbitro dormido (champtest)', d and d.get('rules') == d.get('stName'), str(d))
        chk('A1.4 mago MC visible y SIN modo duelo (_rivalOn false)', d and d.get('rival') and not d.get('duelMode') and not d.get('rivalOn'), str(d))
        chk('A1.5 precarga de los artefactos del dueño lista (GLB incluidos)',
            d and d.get('assets') and d.get('glb'), str(d))
        okP = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='intro') lv.trigger(); return lv.phase==='play';})", 25, 800)
        chk('A1.6 fase de juego (gatillo salta la intro)', okP)

        # ---------------- A2 · escena del dueño ------------------------------
        okRoom = esperar(page, "(()=>{const g=__game; return !g.roomGroup || g.roomGroup.children.every(k=>!k.visible);})", 6, 300)
        d2 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;const g=__game;"
                     "return {table:g.tableGroup.visible, room:g.roomGroup?g.roomGroup.children.every(k=>!k.visible):null,"
                     "env:lv.envGroup.visible, mesas:lv.mesas.length, mesasVis:lv.mesas.every(m=>m.grp.visible),"
                     "caldero:lv.caldero.visible, bench:lv.bench.visible, wiz:lv.wizPlane.visible,"
                     "banner:lv.bannerMesh.visible, hud:lv.hudGroup.visible, decor:g.champDecorHidden,"
                     "jarPool:lv.jars.length, wand:!!lv._wandInHand, motes:!!lv.motes};})()")
        chk('A2.1 laboratorio oscuro: mesa+sala OCULTAS (hijos del room) · troqueles fuera · env ON',
            okRoom and d2 and not d2.get('table') and d2.get('decor') and d2.get('env'), str(d2))
        chk('A2.2 5 mesitas visibles + caldero + mesa de madera + wizard + banner + HUD',
            d2 and d2.get('mesas') == 5 and d2.get('mesasVis') and d2.get('caldero')
            and d2.get('bench') and d2.get('wiz') and d2.get('banner') and d2.get('hud'), str(d2))
        chk('A2.3 pool de 2 frascos · barita montada · polvo flotando',
            d2 and d2.get('jarPool') == 2 and d2.get('wand') and d2.get('motes'), str(d2))
        # captura para el informe visual
        page.wait_for_timeout(2500)
        page.screenshot(path='/home/z/my-project/scripts/shots/magia3_pocima_viva.png')

        # ---------------- A3 · receta ----------------------------------------
        d3 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                     "const sum=lv.cnt.reduce((a,b)=>a+b,0);"
                     "const nz=lv.cnt.filter(x=>x>0).length;"
                     "return {sum, nz, min:lv.L.recetaMin, max:lv.L.recetaMax,"
                     "ann:lv._announce, annOk:lv.cnt[lv._announce]>0 && lv.done[lv._announce]<lv.cnt[lv._announce],"
                     "time:lv.time, t0:lv.L.timeStart, bannerOk:!lv._bannerDirty};})()")
        chk('A3.1 receta SIEMPRE 12 unidades', d3 and d3.get('sum') == 12, str(d3))
        chk('A3.2 entre recetaMin y recetaMax ingredientes (resto a 0)',
            d3 and d3.get('min') <= d3.get('nz') <= d3.get('max'), str(d3))
        chk('A3.3 anunciado del pergamino: necesario Y con unidades pendientes',
            d3 and d3.get('annOk'), str(d3))
        chk('A3.4 reloj de 4 minutos en marcha', d3 and 0 < d3.get('time') <= d3.get('t0') and d3.get('t0') == 240, str(d3))
        chk('A3.5 banner pintado (contadores x/N + temporizador)', d3 and d3.get('bannerOk'), str(d3))

        # ---------------- A4 · bola real al frasco correcto ------------------
        # frasco determinista en la mesita central con el ingrediente ANUNCIADO
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                 "lv._spawnT=1e9;"
                 "const j=lv.jars[0];"
                 "if(lv.jars[1].state==='live'||lv.jars[1].state==='in'){lv.jars[1].state='dead';lv.jars[1].grp.visible=false;if(lv.jars[1].mesa){lv.jars[1].mesa.occupied=false;lv.jars[1].mesa=null;}}"
                 "j.mesa=lv.mesas[2]; lv.mesas[2].occupied=true; j.ing=lv._announce;"
                 "j.baseY=j.mesa.top+0.255; j.pos.set(j.mesa.x, j.baseY, j.mesa.z);"
                 "j.grp.position.set(j.mesa.x, j.baseY, j.mesa.z); j.t=99; j.state='live'; j.fade=1; j.cd=0;"
                 "j.grp.visible=true; j.grp.scale.setScalar(1);"
                 "const it=window.__PP_MAGIA.assets.ingTex[j.ing]; j.ingPlane.material.map=it||null;})()")
        okJar = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.jars[0].state==='live';})", 6)
        # bola: espera al bote en espera (burbuja → vuelo → hold) y GOLPEA de verdad
        okHold = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv._hold===true && lv.phase==='play';})", 40, 500)
        chk('A4.1 burbuja → vuelo → bote en espera sobre la mesa de madera', okHold and okJar)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;const g=__game;const D=window.__PP_CORE.DIMS;"
                 "const j=lv.jars[0];"
                 "lv._hold=false; lv._flyTime=0; lv._stuckT=0;"
                 "const t=0.65, dy=j.pos.y-g.ball.pos.y, dx=j.pos.x-g.ball.pos.x, dz=j.pos.z-g.ball.pos.z;"
                 "const gAbs=Math.abs(D.gravity);"
                 "g.ball.pos.set(0, lv.L.benchTopY+D.ballRadius+0.3, -0.62);"
                 "g.ball.vel.set(dx/t, (dy+0.5*gAbs*t*t)/t, dz/t);"
                 "g.ball.spin.set(0,0,0);})()")
        okHit = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.entregados===1;})", 25, 400)
        d4 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;const c=window.__PP_MAGIA.ctrl();"
                      "return {e:lv.entregados, done:lv.done[lv.jars[0].ing], dead:lv.jars[0].state==='dead',"
                      "mc:lv._mcSt, banner:!lv._bannerDirty};})()")
        chk('A4.2 GOLPEO REAL: frasco roto → ingrediente al caldero · entregados=1 · done x/N',
            okHit and d4 and d4.get('e') == 1 and d4.get('done') == 1 and d4.get('dead'), str(d4))
        chk('A4.3 el mago SE ENFADA al acertar (mcFlash hungry)', d4 and d4.get('mc') == 'hungry', str(d4))

        # ---------------- A5 · fallo real + humo oscuro + risa ---------------
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                 "lv._spawnT=1e9;"
                 "if(lv.jars[1].state==='live'||lv.jars[1].state==='in'){lv.jars[1].state='dead';lv.jars[1].grp.visible=false;if(lv.jars[1].mesa){lv.jars[1].mesa.occupied=false;lv.jars[1].mesa=null;}}"
                 "const j=lv.jars[0];"
                 "let mal=(j.ing+3)%9; if(mal===lv._announce) mal=(mal+1)%9;"
                 "j.ing=mal; j.mesa=lv.mesas[2]; lv.mesas[2].occupied=true;"
                 "j.baseY=j.mesa.top+0.255; j.pos.set(j.mesa.x, j.baseY, j.mesa.z);"
                 "j.grp.position.set(j.mesa.x, j.baseY, j.mesa.z); j.t=99; j.state='live'; j.fade=1; j.cd=0;"
                 "j.grp.visible=true; j.grp.scale.setScalar(1);"
                 "const it=window.__PP_MAGIA.assets.ingTex[j.ing]; j.ingPlane.material.map=it||null;})()")
        okHold2 = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv._hold===true;})", 40, 500)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;const g=__game;const D=window.__PP_CORE.DIMS;"
                 "const j=lv.jars[0];"
                 "lv._hold=false; lv._flyTime=0; lv._stuckT=0;"
                 "const t=0.65, dy=j.pos.y-g.ball.pos.y, dx=j.pos.x-g.ball.pos.x, dz=j.pos.z-g.ball.pos.z;"
                 "const gAbs=Math.abs(D.gravity);"
                 "g.ball.pos.set(0, lv.L.benchTopY+D.ballRadius+0.3, -0.62);"
                 "g.ball.vel.set(dx/t, (dy+0.5*gAbs*t*t)/t, dz/t);"
                 "g.ball.spin.set(0,0,0);})()")
        okMiss = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv.fallos===1;})", 25, 400)
        d5 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                      "return {f:lv.fallos, e:lv.entregados, cortina:lv._curtain.some(c=>c.life>0),"
                      "mc:lv._mcSt, dead:lv.jars[0].state==='dead'};})()")
        chk('A5.1 GOLPEO REAL al frasco equivocado: fallo contado, progreso intacto, frasco roto',
            okMiss and d5 and d5.get('f') == 1 and d5.get('e') == 1 and d5.get('dead'), str(d5))
        chk('A5.2 cortina de humo OSCURA activa (~5 s)', d5 and d5.get('cortina'), str(d5))
        chk('A5.3 el mago SE RÍE BURLONAMENTE (mcFlash laughing)', d5 and d5.get('mc') == 'laughing', str(d5))

        # ---------------- A6 · barita ----------------------------------------
        d6 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                      "const okShot=lv._wandShot();"
                      "return {shot:okShot, bolt:lv._bolt.life>0||lv._boltSp.visible, ann0:lv._announce,"
                      "annDone:lv.done[lv._announce], annCnt:lv.cnt[lv._announce]};})()")
        chk('A6.1 DISPARO de la barita (rayo WYSIWYG/cámara)', d6 and d6.get('shot'), str(d6))
        okWiz = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; return lv._wizHitT>0;})", 8)
        d6b = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                       "const P=window.__PP_MAGIA.assets;"
                       "return {hitT:lv._wizHitT, texAlc:POCIMA_unused=undefined, mapOk:!P.tex.wizHit||lv.wizMat.map===P.tex.wizHit,"
                       "ann:lv._announce, annOk:lv.done[lv._announce]<lv.cnt[lv._announce]};})()")
        chk('A6.2 IMPACTO en el wizard: wizard_alcanzado 2 s', okWiz and d6b and d6b.get('hitT') > 0, str(d6b))
        chk('A6.3 re-anuncio VÁLIDO tras el golpe (unidades pendientes)',
            d6b and d6b.get('annOk'), str(d6b))
        # el wizard vuelve a wizard_receta tras los 2 s
        okBack = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; const P=window.__PP_MAGIA.assets;"
                               "return lv._wizHitT<=0 && (!P.tex.wizRec || lv.wizMat.map===P.tex.wizRec);})", 40)
        chk('A6.4 el wizard VUELVE a wizard_receta tras 2 s', okBack)

        # ---------------- A7 · confusión del mago ----------------------------
        d7 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                      "let okTrue=true;"
                      "for(let i=0;i<20;i++){lv._anuncia(true); if(!(lv.done[lv._announce]<lv.cnt[lv._announce])) okTrue=false;}"
                      "let okPool=true;"
                      "for(let i=0;i<30;i++){lv._anuncia(false); if(lv.cnt[lv._announce]<=0) okPool=false;}"
                      "lv._anuncia(true);"
                      "return {okTrue, okPool, sum:lv.cnt.reduce((a,b)=>a+b,0)};})()")
        chk('A7.1 _anuncia(true) SIEMPRE con unidades pendientes', d7 and d7.get('okTrue'), str(d7))
        chk('A7.2 _anuncia(false) SIEMPRE dentro de los necesarios (puede salir completo: confusión del dueño)',
            d7 and d7.get('okPool'), str(d7))

        # ---------------- A8 · victoria --------------------------------------
        # (entregados ya vale 1 por A4) → golpes hasta las 12; el cierre llega
        # cuando el ÚLTIMO arco REAL del ingrediente toca el caldero
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                 "const falta=lv.L.totalIng-lv.entregados;"
                 "for(let k=0;k<falta;k++){"
                 "  lv._anuncia(true);"
                 "  const j=lv.jars[k%2]; j.ing=lv._announce; j.pos.set(0,1,-3); j.mesa=null;"
                 "  lv._hitJar(j);"
                 "}})()")
        okCi = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                             "return lv.entregados>=lv.L.totalIng && lv.phase==='cierre';})", 30, 500)
        d8 = ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                      "return {e:lv.entregados, phase:lv.phase};})()")
        chk('A8.1 12 entregas → LA PÓCIMA ESTÁ LISTA (fase cierre por el arco real)',
            okCi and d8 and d8.get('e') >= 12 and d8.get('phase') == 'cierre', str(d8))
        okR = esperar(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='cierre') lv.trigger(); return lv.phase==='result';})", 40, 800)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='result') lv.phaseT=Math.min(lv.phaseT,0.4);})()")
        d = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                     "return {stars:lv._lastStars, ban:lv.banGroup.visible, st:c.stage};})()")
        chk('A8.2 erupción → resultado con estrellas por fallos (1 fallo → 2★) + cartel visible',
            okR and d and d.get('stars') == 2 and d.get('ban'), str(d))
        okS = esperar(page, "localStorage.getItem('pp_champ_magia_stage')==='2'", 15)
        chk('A8.3 etapa 2 del camino superada → etapa 3 persistida', okS)
        okD = esperar(page, "(()=>{const c=window.__PP_MAGIA.ctrl();"
                            "return (c._rivalOn===true && c.rival._duel===true) || __game.champs.stageSelectState==='front';})", 40, 800)
        d8b = ev(page, "(()=>{return {duelo:(window.__PP_MAGIA.ctrl()._rivalOn===true), mapa:__game.champs.stageSelectState};})()")
        chk('A8.4 tras el cartel → vuelve al MAPA (CHAMP-MAP1) o DUELO directo', okD, str(d8b))

        # ---------------- A9 · ESCAPE intacta --------------------------------
        ev(page, "window.__PP_MAGIA.ctrl().stage = 3")
        ev(page, "localStorage.setItem('pp_champ_magia_stage','3')")
        ev(page, "(()=>{__game.champs._launchingFromMap = true;"
                 "try { window.__PP_MAGIA.ctrl().startChamp(); } finally { __game.champs._launchingFromMap = false; }})()")
        okCart2 = esperar(page, "!!__game._instr", 30)
        ev(page, "__game.hideInstrucciones(false)")
        okL2 = esperar(page, "(()=>{const c=window.__PP_MAGIA.ctrl();"
                             "return !!(c && c.level && c.level.active && c._instrK===null && c.level.kind==='escape');})", 25)
        chk('A9.1 «LA BOLA LOCA SE ESCAPA» intacta en etapa 3 (cartel propio + gatillo)', okL2)
        ev(page, "(()=>{const lv=window.__PP_MAGIA.ctrl().level; if(lv.phase==='intro') lv.trigger();})")
        d9 = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                      "return {cls:lv.constructor.name, cages:lv._cages.length, mc:typeof lv.mcUpdate};})()")
        chk('A9.2 clase BolaLocaEscape con 3 jaulas + mcUpdate',
            d9 and d9.get('cls') == 'BolaLocaEscape' and d9.get('cages') == 3 and d9.get('mc') == 'function', str(d9))

        # ---------------- A10 · manifest v36 ---------------------------------
        d10 = ev(page, "fetch('./championships/magia/manifest.json').then(r=>r.json())")
        chk('A10.1 manifest versión 36', d10 and d10.get('version') == 36, str(d10 and d10.get('version')))
        st = d10.get('stages', [])
        chk('A10.2 5 etapas (2 pruebas · 3 duelos)',
            len(st) == 5 and st[1].get('kind') == 'prueba' and st[3].get('kind') == 'prueba', str(st))
        rc = d10.get('receta', {})
        chk('A10.3 bloque receta del dueño (12 unidades · 9 ingredientes · 240 s · humoMalT 5 · alertAt 20)',
            rc.get('totalIng') == 12 and rc.get('nIng') == 9 and rc.get('timeStart') == 240
            and rc.get('humoMalT') == 5 and rc.get('alertAt') == 20 and rc.get('maxJars') == 2
            and rc.get('jarLife') == 5, str({k: rc.get(k) for k in ['totalIng', 'nIng', 'timeStart', 'humoMalT', 'alertAt']}))
        d = ev(page, "fetch('./championships/magia/manifest.json').then(m=>m.json()).then(man=>{"
                     "const c=window.__PP_MAGIA.cfg;"
                     "return {r:!!c.receta, e:!!c.escape, cages:c.escape.cageHits.join(','),"
                     "manCages:(man.escape&&man.escape.cageHits||[]).join(',')};})")
        chk('A10.4 puente QA __PP_MAGIA.cfg {receta, escape} · cageHits = manifest (ajuste del artista)',
            d and d.get('r') and d.get('e') and d.get('cages') == d.get('manCages'), str(d))

        # ---------------- A11 · higiene final --------------------------------
        ev(page, "__game.champs.leaveAll()")
        d11 = ev(page, "(()=>{const c=window.__PP_MAGIA.ctrl();const lv=c.level;"
                       "const D=window.__PP_CORE.DIMS;"
                       "const net=__game.tableGroup.children.filter(m=>Math.abs(m.position.z-D.tableCenterZ)<0.02 && m.position.y>D.tableTopY+0.01);"
                       "return {act:lv?lv.active:null, ini:lv?lv.inited:null, netVis:net.every(m=>m.visible),"
                       "room:__game.roomGroup?__game.roomGroup.visible:null, rivalOn:c._rivalOn, decor:__game.champDecorHidden};})()")
        chk('A11.1 leaveAll: pruebas apagadas · red y sala restauradas · troqueles de vuelta',
            d11 and d11.get('act') is False and d11.get('ini') is False and d11.get('netVis')
            and d11.get('room') is True and not d11.get('rivalOn') and not d11.get('decor'), str(d11))
        heredada = [e for e in pageerrors if "reading 'isReady'" in e]
        propias = [e for e in pageerrors if "reading 'isReady'" not in e]
        chk('A11.2 0 pageerrors MAGIA3 (carrera compileAsync de AAA-7 contada aparte)',
            len(propias) == 0,
            '; '.join(propias[:3]) if propias else ('%d pageerror(es) heredado(s) de la ruta AAA-7 (compileAsync/three): %s' % (len(heredada), '; '.join(heredada[:2]))))
        for _msg, _stk in stackerrors:
            print('    STACK [%s]' % _msg[:80])
            for _ln in _stk.splitlines()[:5]:
                print('        ' + _ln[:170])
        chk('A11.3 0 console.error JS en toda la sesión', len(js_errors) == 0, '; '.join(js_errors[:3]))
        chk('A11.4 red: artefactos del servidor local contados aparte (404/501/CORS)',
            len(net_errors) < 80, '%d avisos de red (PAGES-VERSION.txt y POST de telemetría, esperados en local)' % len(net_errors))

        browser.close()

    httpd.shutdown()

    nfail = sum(1 for _, ok, _ in resultados if not ok)
    print('\n== RESUMEN MAGIA3: %d/%d PASS ==' % (len(resultados) - nfail, len(resultados)))
    return 1 if nfail else 0


if __name__ == '__main__':
    sys.exit(main())
