"""Debug MAGIA3: navega a la etapa 1 y vuelca estado + errores."""
import http.server, socketserver, threading, time, sys
from playwright.sync_api import sync_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 3201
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
    page = b.new_context(viewport={'width': 960, 'height': 640}).new_page()
    page.on('pageerror', lambda e: print('PAGEERROR:', str(e).split(chr(10))[0][:200]))
    page.on('console', lambda m: print('CONSOLE-' + m.type + ':', (m.text or '')[:220]) if m.type in ('error', 'warning') else None)
    page.goto('http://127.0.0.1:%d/game.html' % PORT, wait_until='domcontentloaded', timeout=60000)
    esperar(page, CORE, 45)
    page.wait_for_timeout(30000)
    esperar(page, CORE, 30)
    page.evaluate("window.__pp2DPlay = true")
    page.evaluate("localStorage.setItem('pp_champ_magia_stage','1')")
    page.evaluate("localStorage.setItem('pp_champ_magia_trophy','0')")
    page.evaluate("__game.champs.launch('magia')")
    ok = esperar(page, "!!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl())", 30)
    print('ctrl ok?', ok)
    instr = esperar(page, "!!__game._instr", 20)
    print('instr ok?', instr)
    intro = page.evaluate("!!__game.champIntro")
    print('intro abierto?', intro)
    if intro and not instr:
        page.evaluate("__game.hideChampIntro(true)")
        print('intro cerrado con gatillo')
        instr = esperar(page, "!!__game._instr", 25)
        print('instr tras intro?', instr)
    if instr:
        page.evaluate("__game.hideInstrucciones(false)")
    time.sleep(3)
    st = page.evaluate("(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                       "return {ctrl:!!c, active:c?c.active:null, inited:c?c.inited:null,"
                       "lv:c?!!c.level:null, lvAct:c&&c.level?c.level.active:null,"
                       "lvPhase:c&&c.level?c.level.phase:null, lvCls:c&&c.level?c.level.constructor.name:null,"
                       "instr:!!__game._instr,"
                       "intro:!!__game.champIntro, assets:(window.__PP_MAGIA&&window.__PP_MAGIA.assets)?{n:window.__PP_MAGIA.assets.n,fails:window.__PP_MAGIA.assets.fails,total:window.__PP_MAGIA.assets.total}:null};})()")
    print('estado:', st)
    time.sleep(6)
    st2 = page.evaluate("(()=>{const c=window.__PP_MAGIA&&window.__PP_MAGIA.ctrl();"
                        "return {active:c?c.active:null, lvAct:c&&c.level?c.level.active:null,"
                        "lvPhase:c&&c.level?c.level.phase:null, lvInited:c&&c.level?c.level.inited:null};})()")
    print('estado 6s:', st2)
    page.screenshot(path='/home/z/my-project/scripts/shots/magia3_debug.png')
    b.close()
httpd.shutdown()
