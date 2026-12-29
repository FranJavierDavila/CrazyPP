"""DIAGNÓSTICO LOCAL POC4 · informe del dueño (ronda 4 sobre «LA PÓCIMA»).

Abre game.html sin VR, entra en la etapa 2 y DIagnostica:
  A) montaje de la barita (POCIMA.barita cargado · gunMounts · _wandInHand ·
     visibilidad del root y de los hijos ocultos del arma)
  B) wizard / recetario / crono (posiciones actuales)
  C) muros invisibles: reproduce un tiro lateral hacia x ±3.5 con collideWorld
  D) captura del canvas en fase play + screenshot 2D
"""
import asyncio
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
        errores = []
        page.on('pageerror', lambda e: errores.append(str(e).split('\n')[0][:200]))
        console_err = []
        page.on('console', lambda m: console_err.append(m.text[:140]) if m.type == 'error' else None)
        notfound = []
        page.on('response', lambda rs: notfound.append(rs.url[-100:]) if rs.status == 404 else None)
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
        print('boot núcleo:', 'OK' if ok else 'FALLO')
        if not ok:
            print('pageerrors:', errores[:3])
            await b.close()
            srv.terminate()
            return 1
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
        await asyncio.sleep(0.4)
        fin = asyncio.get_event_loop().time() + 40
        fase = None
        while asyncio.get_event_loop().time() < fin:
            fase = await page.evaluate("(window.__PP_MAGIA.level()||{}).phase||null")
            if fase == 'play':
                break
            await asyncio.sleep(0.25)
        print('fase de la prueba:', fase)
        await asyncio.sleep(1.0)

        # ── A) MONTAJE DE LA BARITA ──
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level(),
            P=window.__PP_MAGIA.assets;
          const w=l._wandInHand;
          let vis=null, kids=0, inScene=false;
          if (w) { vis=w.root.visible;
            w.root.traverse(o=>{kids++; if(o.visible) inScene=true;}); }
          return { barita: !!P.barita, n: P.n, fails: P.fails, total: P.total,
            gunMounts: !!g.gunMounts, nGM: g.gunMounts?g.gunMounts.length:0,
            paddleHand: g.paddleHand, presenting: !!(g.renderer&&g.renderer.xr&&g.renderer.xr.isPresenting),
            wandInHand: !!w, rootVis: vis, kids, inScene,
            gunHidden: l._gunCoreHidden?l._gunCoreHidden.length:null,
            wandSrc: !!l._wandSrc, gmVis: (g.gunMounts&&g.gunMounts[1-g.paddleHand])?g.gunMounts[1-g.paddleHand].visible:null };})()""")
        print('A · barita:', r)

        # ── B) wizard / recetario / crono ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return { wiz: l.wizPlane?{x:l.wizPlane.position.x,y:l.wizPlane.position.y,z:l.wizPlane.position.z,
                     w:l.wizPlane.geometry.parameters.width,h:l.wizPlane.geometry.parameters.height}:null,
            icon: l._scrollIcon?{x:l._scrollIcon.position.x,y:l._scrollIcon.position.y,z:l._scrollIcon.position.z}:null,
            banner: l.bannerMesh?{x:l.bannerMesh.position.x,y:l.bannerMesh.position.y,z:l.bannerMesh.position.z}:null,
            crono: l.cronoMesh?{x:l.cronoMesh.position.x,y:l.cronoMesh.position.y,z:l.cronoMesh.position.z,vis:l.cronoMesh.visible}:null,
            announce: l._announce };})()""")
        print('B · piezas:', r)

        # ── C) MUROS INVISIBLES hacia los frascos laterales ──
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level(), D=window.__PP_CORE.DIMS;
          const out={roomHalfX:D.roomHalfX, roomFrontZ:D.roomFrontZ, roomBackZ:D.roomBackZ,
            roomHeight:D.roomHeight, ignoreWalls:!!g.ball.ignoreWalls, limX:null, lostX:null};
          // simula un tiro lateral: bola a x=2.9 y=1.2 z=-2.6 con vel (5,0,-3)
          l._hold=false; l._flying=false; l._bubbling=false; l._waiting=false; l._muerta=false;
          g.ball.pos.set(2.9,1.2,-2.6); g.ball.vel.set(5,0.5,-3); g.ball.ignoreWalls=false;
          g.ball.spin.set(0,0,0);
          for(let i=0;i<30;i++){ l._collide(g.ball);
            g.ball.pos.addScaledVector(g.ball.vel, 1/60);
            g.ball.vel.y -= 9.81/60; }
          out.endX=+g.ball.pos.x.toFixed(2); out.endZ=+g.ball.pos.z.toFixed(2); out.endY=+g.ball.pos.y.toFixed(2);
          return out;})()""")
        print('C · muros (con ignoreWalls=false):', r)
        r2 = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          const out={};
          l._hold=false; l._flying=false; l._bubbling=false; l._waiting=false; l._muerta=false;
          g.ball.pos.set(2.9,1.2,-2.6); g.ball.vel.set(5,0.5,-3); g.ball.ignoreWalls=true;
          for(let i=0;i<30;i++){ l._collide(g.ball);
            g.ball.pos.addScaledVector(g.ball.vel, 1/60);
            g.ball.vel.y -= 9.81/60; }
          out.endX=+g.ball.pos.x.toFixed(2); out.endZ=+g.ball.pos.z.toFixed(2); out.endY=+g.ball.pos.y.toFixed(2);
          return out;})()""")
        print('C2 · muros (con ignoreWalls=true):', r2)

        # lanzamiento actual tras golpeo (fijo -5, 2.8)
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._hold=true; g.ball.vel.set(1.5, 0.4, 0.2);
          const evs=[{type:'paddle'}];
          l._holdStep(0.016, [], evs);
          return {vx:+g.ball.vel.x.toFixed(2), vy:+g.ball.vel.y.toFixed(2), vz:+g.ball.vel.z.toFixed(2)};})()""")
        print('D · lanzamiento fijo actual (vx inicial 1.5):', r)

        await page.screenshot(path='/home/z/my-project/scripts/shots/poc4_diag.png')
        cap = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const cv=l.bannerCv; return cv.toDataURL('image/png').length;})()""")
        print('banner canvas dataURL len:', cap)
        print('pageerrors:', len(errores), errores[:3])
        print('console.error:', len(console_err), sorted(set(console_err))[:6])
        print('404s:', sorted(set(notfound))[:8])
        await b.close()
        srv.terminate()
        return 0

asyncio.run(main())
