"""CAPTURA del recetario (bannerCv) actual — ver el recorte de los números."""
import asyncio
import base64
import subprocess
import time

from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 8079
URL = f'http://127.0.0.1:{PORT}/game.html'
CORE = "!!(window.__PP_CORE && window.__game && window.__game.rules)"


async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', RAIZ],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.0)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--enable-unsafe-swiftshader',
                                           '--disable-dev-shm-usage'])
        ctx = await b.new_context(viewport={"width": 960, "height": 640},
                                  service_workers='block')
        page = await ctx.new_page()
        await page.goto(URL, wait_until='domcontentloaded', timeout=90000)
        await page.evaluate("window.__pp2DPlay = true")
        fin = asyncio.get_event_loop().time() + 90
        ok = False
        while asyncio.get_event_loop().time() < fin:
            try:
                if await page.evaluate(CORE):
                    ok = True
                    break
            except Exception:
                pass
            await asyncio.sleep(0.5)
        assert ok
        await page.evaluate("localStorage.setItem('pp_champ_magia_stage','1')")
        await page.evaluate("localStorage.setItem('pp_champ_magia_trophy','0')")
        await page.evaluate("__game.champs.launch('magia')")
        fin = asyncio.get_event_loop().time() + 30
        while asyncio.get_event_loop().time() < fin:
            try:
                if await page.evaluate("!!(window.__PP_MAGIA && window.__PP_MAGIA.ctrl())"):
                    break
            except Exception:
                pass
            await asyncio.sleep(0.4)
        await asyncio.sleep(2.0)
        if await page.evaluate("!!__game.champIntro"):
            await page.evaluate("__game.hideChampIntro(true)")
            await asyncio.sleep(1.0)
        await page.evaluate("__game.champs.selectStage(1)")
        await asyncio.sleep(1.2)
        if await page.evaluate("!!__game._instr"):
            await page.evaluate("__game.hideInstrucciones(false)")
        await asyncio.sleep(1.5)
        await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          if (c && (!c.level || !c.level.active)) { c.startPrueba(1); } })()""")
        fin = asyncio.get_event_loop().time() + 40
        while asyncio.get_event_loop().time() < fin:
            fase = await page.evaluate("(window.__PP_MAGIA.level()||{}).phase||null")
            if fase == 'play':
                break
            await asyncio.sleep(0.25)
        await asyncio.sleep(1.0)
        await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          // una receta con variedad para la captura
          l.cnt=[1,2,1,0,2,1,0,3,2]; l.done=[1,0,0,0,1,0,0,1,0];
          l._bannerDirty=true; l._paintBanner();})()""")
        data = await page.evaluate("window.__PP_MAGIA.level().bannerCv.toDataURL('image/png')")
        png = base64.b64decode(data.split(',', 1)[1])
        open('/home/z/my-project/scripts/shots/poc4_banner_actual.png', 'wb').write(png)
        print('banner guardado', len(png), 'bytes')
        await b.close()
        srv.terminate()

asyncio.run(main())
