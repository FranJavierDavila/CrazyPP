"""Captura LIMPIA (solo canvas 3D) de la etapa 2 «LA PÓCIMA» para el informe."""
import http.server, socketserver, threading, time
from playwright.sync_api import sync_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 3203
CORE = "!!(window.__PP_CORE && window.__game && window.__game.rules)"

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

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=RAIZ, **kw)
    def log_message(self, fmt, *args):
        pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), H)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

with sync_playwright() as p:
    b = p.chromium.launch(args=['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('pageerror', lambda e: print('PAGEERROR:', str(e).split(chr(10))[0][:160]))
    page.goto('http://127.0.0.1:%d/game.html' % PORT, wait_until='domcontentloaded', timeout=60000)
    page.evaluate("localStorage.setItem('pp_lang','es')")
    page.evaluate("localStorage.setItem('pp_champ_magia_stage','1')")
    page.evaluate("localStorage.setItem('pp_champ_magia_trophy','0')")
    page.evaluate("localStorage.setItem('pp_intro_magia','1')")
    page.reload(wait_until='domcontentloaded')
    esperar(page, CORE, 45)
    page.wait_for_timeout(30000)
    esperar(page, CORE, 30)
    page.evaluate("window.__pp2DPlay = true")
    page.evaluate("__game.champs.launch('magia')")
    esperar(page, "!!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl())", 30)
    esperar(page, "(()=>__game.champs && __game.champs.stageSelectState==='front')", 20)
    page.evaluate("(()=>{__game.champs._launchingFromMap = true;"
                  "try { window.__PP_MAGIA.ctrl().startChamp(); } finally { __game.champs._launchingFromMap = false; }})()")
    esperar(page, "!!__game._instr", 30)
    page.evaluate("__game.hideInstrucciones(false)")
    esperar(page, "(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                  "return !!(c && c.level && c.level.active && c.level.phase==='play');})", 40, 500)
    page.wait_for_timeout(9000)   # deja que salga la burbuja + el primer frasco
    # el mapa del camino y el ranking se van (en el flujo REAL el mapa vuela a
    # la pared al seleccionar la etapa; aquí el arnés entra directa)
    page.evaluate("(()=>{const c=window.__PP_MAGIA.ctrl();"
                  "__game.champs.stageSelectState='playing';"
                  "if(c.map&&c.map.group)c.map.group.visible=false;"
                  "if(c.rankPanel&&c.rankPanel.group)c.rankPanel.group.visible=false;"
                  "if(c.cartel&&c.cartel.group)c.cartel.group.visible=false;"
                  "const h=__game.champs&&__game.champs._ensureStageHeader&&__game.champs._ensureStageHeader();"
                  "if(h)h.visible=false;})()")
    page.evaluate("(()=>{const lv=window.__PP_MAGIA.ctrl().level;"
                  "const j=lv.jars[0]; j.mesa=lv.mesas[1]; lv.mesas[1].occupied=true;"
                  "j.ing=lv._announce; j.baseY=j.mesa.top+0.255;"
                  "j.pos.set(j.mesa.x, j.baseY, j.mesa.z);"
                  "j.grp.position.set(j.mesa.x, j.baseY, j.mesa.z);"
                  "j.t=99; j.state='live'; j.fade=1; j.grp.visible=true; j.grp.scale.setScalar(1);"
                  "const it=window.__PP_MAGIA.assets.ingTex[j.ing]; if(it) j.ingPlane.material.map=it;})()")
    page.wait_for_timeout(2500)
    page.evaluate("(()=>{if(__game.champs.stageSelectState!=='playing')__game.champs.stageSelectState='playing';"
                  "const c=window.__PP_MAGIA.ctrl(); if(c.map&&c.map.group)c.map.group.visible=false;})()")
    # ¿dónde está el frasco en pantalla? (NDC → píxeles) + estado del pool
    ndc = page.evaluate("(()=>{const lv=window.__PP_MAGIA.ctrl().level;const g=__game;"
                        "const cam=g.camera; const j=lv.jars[0];"
                        "const v=j.pos.clone().project(cam);"
                        "const v2=(j.grp? j.grp.getWorldPosition(new (v.constructor)( )) : null);"
                        "return {state:j.state, vis:j.grp.visible, pos:{x:j.grp.position.x,y:j.grp.position.y,z:j.grp.position.z},"
                        "ndc:{x:v.x,y:v.y}, scale:j.grp.scale.x, map:!!j.ingPlane.material.map};})()")
    print('JAR:', ndc)
    # captura del canvas 3D (sin capa 2D)
    canvases = page.query_selector_all('canvas')
    big = max(canvases, key=lambda c: c.bounding_box()['width'] * c.bounding_box()['height'])
    big.screenshot(path='/home/z/my-project/scripts/shots/magia3_canvas.png')
    print('captura canvas OK')
    b.close()
httpd.shutdown()
