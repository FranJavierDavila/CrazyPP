"""SONDA LIVE · arranque del staging (CDN) con el sello MAGIA3."""
import asyncio
from playwright.async_api import async_playwright

URL = 'https://franjavierdavila.github.io/CrazyPP/game.html'
CORE = "!!(window.__PP_CORE && window.__game && window.__game.rules)"

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
        ctx = await b.new_context(viewport={"width": 960, "height": 640})
        page = await ctx.new_page()
        errores = []
        page.on('pageerror', lambda e: errores.append(str(e).split('\n')[0][:150]))
        await page.goto(URL, wait_until='domcontentloaded', timeout=60000)
        fin = asyncio.get_event_loop().time() + 60
        ok = False
        while asyncio.get_event_loop().time() < fin:
            try:
                if await page.evaluate(CORE):
                    ok = True
                    break
            except Exception:
                pass
            await asyncio.sleep(0.5)
        print('boot CDN:', 'OK' if ok else 'FALLO')
        badge = await page.evaluate("document.getElementById('verBadge') && document.getElementById('verBadge').textContent")
        print('badge:', badge)
        cache = await page.evaluate("caches.keys().then(ks=>ks.join(','))")
        print('caches SW:', cache)
        magia = await page.evaluate("fetch('./championships/magia/manifest.json').then(r=>r.json()).then(m=>m.version)")
        print('manifest magia:', magia)
        # módulo + assets del dueño servidos
        poc = await page.evaluate("fetch('./championships/magia/index.js').then(r=>r.text()).then(t=>t.includes('class PocimaMagia') && t.includes('assets/pocima/'))")
        print('PocimaMagia + pocima/ servidos:', poc)
        propias = [e for e in errores if "reading 'isReady'" not in e]
        print('pageerrors propios:', len(propias), propias[:2])
        heredados = len(errores) - len(propias)
        print('pageerrors heredados AAA-7 (isReady):', heredados)
        await page.screenshot(path='/home/z/my-project/scripts/shots/magia3_cdn_live.png')
        await b.close()

asyncio.run(main())
