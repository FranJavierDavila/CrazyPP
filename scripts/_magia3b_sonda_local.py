"""SONDA LOCAL MAGIA3b · los 12 detalles del casco sobre el árbol de trabajo.

Arranca public/ en un http.server, abre game.html con Chromium (sin VR) y
conduce el campeonato de Magia hasta «LA PÓCIMA» vía el puente
window.__PP_MAGIA. Verifica: escenario infinito sin paredes, fondo frontal,
mesitas sin solapar, sala previa oculta, HUD fuera, recetario+reloj visibles,
bote sobre la mesa de madera, caldero/mesita alineados al suelo, barita que
dispara, cristales + humos, zona muerta (sin mesa fantasma) y reciclaje
instantáneo. Cero pageerrors propios = PASS.
"""
import asyncio
import os
import subprocess
import time

from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 8077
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
        page.on('pageerror', lambda e: errores.append(str(e).split('\n')[0][:160]))
        console_err = []
        page.on('console', lambda m: console_err.append(m.text[:120]) if m.type == 'error' else None)
        await page.goto(URL, wait_until='domcontentloaded', timeout=90000)
        # patrón _magia3_debug: auto-play 2D para que el núcleo arranque sin VR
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
            print('console_err:', console_err[:5])
            await b.close()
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
        # cerrar la intro del campeonato (flujo _magia3_debug)
        intro = await page.evaluate("!!__game.champIntro")
        if intro:
            await page.evaluate("__game.hideChampIntro(true)")
            await asyncio.sleep(1.0)
        # CAMINO REAL del usuario: selección frontal → selectStage(1) →
        # (to_wall 0.65 s) → playing → replayLaunch → startPrueba(1)
        st0 = await page.evaluate("__game.champs.stageSelectState")
        await page.evaluate("__game.champs.selectStage(1)")
        await asyncio.sleep(1.2)
        st1 = await page.evaluate("__game.champs.stageSelectState")
        instr = await page.evaluate("!!__game._instr")
        if instr:
            await page.evaluate("__game.hideInstrucciones(false)")
        await asyncio.sleep(1.5)
        print('stage-select:', st0, '→', st1)
        # asegurar que la etapa 2 (pocima) está en marcha
        await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          if (c && (!c.level || !c.level.active)) { c.startPrueba(1); } })()""")
        await asyncio.sleep(0.4)
        # esperar fase 'play' (intro 0.6 s + assets)
        fin = asyncio.get_event_loop().time() + 40
        fase = None
        while asyncio.get_event_loop().time() < fin:
            fase = await page.evaluate(
                "(window.__PP_MAGIA.level()||{}).phase||null")
            if fase == 'play':
                break
            await asyncio.sleep(0.25)
        print('fase de la prueba:', fase)
        if fase != 'play':
            print('pageerrors:', errores[:3])
            await page.screenshot(path='/home/z/my-project/scripts/shots/magia3b_fallo.png')
            await b.close()
            return 1
        await asyncio.sleep(1.5)   # deja correr el step() real del juego

        CHECKS = []
        def chk(nombre, valor, esperado=True):
            CHECKS.append((nombre, bool(valor) == bool(esperado), valor))

        # 1/2 · escenario infinito sin paredes + fondo frontal
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const env=l.envGroup; const tipos=env.children.map(m=>m.geometry&&m.geometry.type);
          const fondo=env.children.find(m=>m.geometry&&m.geometry.type==='PlaneGeometry'&&m.position.z<-6);
          return {hijos:env.children.length, tipos, fondo:!!fondo,
                  fw:fondo?fondo.geometry.parameters.width:0,
                  fz:fondo?fondo.position.z:0, vis:env.visible};})()""")
        chk('envGroup visible', r['vis'])
        chk('sin paredes/techo (3 hijos: suelo+fondo+polvo)', r['hijos'] == 3, r['hijos'])
        chk('fondo.png frontal grande (13 m @ z<-6)', r['fondo'] and r['fw'] >= 12.5)
        print('entorno:', r)

        # 3 · mesitas en fila sin solapar
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const xs=l.mesas.map(m=>m.x); const zs=l.mesas.map(m=>m.z);
          let minGap=99; for(let i=1;i<xs.length;i++) minGap=Math.min(minGap,xs[i]-xs[i-1]);
          return {xs, zs, minGap, mismaZ:new Set(zs).size===1};})()""")
        chk('5 mesitas mismas z (fila única)', r['mismaZ'])
        chk('mesitas sin solaparse (hueco>=1.6)', r['minGap'] >= 1.6, r['minGap'])
        print('mesitas:', r)

        # 4/5 · sala previa oculta + sin cartel superior
        r = await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          const l=window.__PP_MAGIA.level();
          return {mapa: c.map&&c.map.group?c.map.group.visible:null,
                  rival: c.rival&&c.rival.sprite?c.rival.sprite.visible:null,
                  gift: c.rival&&c.rival.gift?c.rival.gift.visible:null,
                  rank: c.rankPanel&&c.rankPanel.group?c.rankPanel.group.visible:null,
                  hud: l.hudGroup?l.hudGroup.visible:null};})()""")
        chk('mapa oculto', r['mapa'] is False)
        chk('rival MC oculto', r['rival'] is False)
        chk('esfera/vórtice oculta', r['gift'] is False)
        chk('ranking oculto', r['rank'] is False)
        chk('sin cartel superior (HUD off)', r['hud'] is False)
        print('sala previa:', r)

        # 6 · recetario + reloj visibles
        r = await page.evaluate("window.__PP_MAGIA.level().bannerMesh.visible")
        chk('recetario visible (banner)', r is True)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._paintBanner(); const d=l.bannerCv.getContext('2d').getImageData(366,4,292,66).data;
          let n=0; for(let i=3;i<d.length;i+=40) if(d[i]>40) n++;
          return n>50;})()""")
        chk('reloj pintado en el recetario', r)

        # 7/8 · bote en la mesa de madera + alineación al suelo
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {benchTopY:l.benchTopY, benchZ:l.L.benchZ, calZ:l.L.calderoZ,
                  bx:l.benchHalfX, bz:l.benchHalfZ,
                  benchY:l.bench.position.y, calY:l.caldero.position.y};})()""")
        chk('top de la madera 0.80 (sobre el plano real 0.76)', 0.78 <= r['benchTopY'] <= 0.9, r['benchTopY'])
        chk('madera más pequeña (semiancho<=0.6)', r['bx'] <= 0.62, r['bx'])
        chk('madera más alejada (z<=-1.0)', r['benchZ'] <= -1.0, r['benchZ'])
        chk('caldero más pequeño y alejado (z<=-2.0)', r['calZ'] <= -2.0, r['calZ'])
        chk('caldero PEGADO al suelo (base y<=0.01)', r['calY'] <= 0.01, r['calY'])
        chk('madera PEGADA al suelo (base y<=0.01)', r['benchY'] <= 0.01, r['benchY'])
        print('caldero/madera:', r)

        # ciclo de bola: burbuja → vuelo → bote en espera sobre la madera
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          l._spawnBall(); return {bub:l._bubbling};})()""")
        chk('burbuja del caldero', r['bub'])
        fin = asyncio.get_event_loop().time() + 8
        hold = False
        while asyncio.get_event_loop().time() < fin:
            hold = await page.evaluate("window.__PP_MAGIA.level()._hold===true")
            if hold:
                break
            await asyncio.sleep(0.1)
        r2 = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          return {hold:l._hold, pos:{x:g.ball.pos.x,y:g.ball.pos.y,z:g.ball.pos.z},
                  benchZ:l.L.benchZ, top:l.benchTopY};})()""")
        chk('bola en ESPERA botando sobre la madera', hold and abs(r2['pos']['z'] - r2['benchZ']) < 0.25
            and r2['pos']['y'] > r2['top'], r2)
        print('bote en espera:', r2)

        # 9 · la barita DISPARA
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const ok=l._wandShot(); return {ok, life:l._bolt.life>0};})()""")
        chk('barita dispara (bolt vivo)', r['ok'] and r['life'], r)

        # 10/11 · cristales + humos
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const j=l.jars[0]; j.pos.set(0,0.72,-3.43);
          l._hitJar(j); return {shards:l._shards.some(s=>s.life>0), humo:l._humoOk.some(h=>h.life>0)};})()""")
        chk('cristales al acertar', r['shards'])
        chk('humo claro al acertar', r['humo'])
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const j=l.jars[0]; j.state='live'; j.pos.set(0,0.72,-3.43); j.ing=0; j.cd=0;
          l._missJar(j); return {curtain:l._curtain.some(c=>c.life>0), fallos:l.fallos>0};})()""")
        chk('cortina oscura al fallar', r['curtain'])
        chk('fallo contabilizado', r['fallos'])

        # 12 · zona muerta + reciclaje instantáneo
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          g.ball.pos.set(0.3,0.7,-2.2); g.ball.vel.set(0,0,0); g.ball.hold=false; l._hold=false;
          l._muerta=false; l._waiting=false; l._flying=false; l._bubbling=false;
          l._collide(g.ball);
          const muerta=l._muerta;
          const perdid=l._checkLost(0.016);
          return {muerta, perdid, spawnCd:l.spawnCd, waiting:l._waiting};})()""")
        chk('zona muerta detecta la mesa oculta', r['muerta'])
        chk('bola perdida AL INSTANTE', r['perdid'] and r['waiting'])
        chk('nueva burbuja en 0.35 s', 0.3 <= r['spawnCd'] <= 0.4, r['spawnCd'])
        print('reciclaje:', r)

        # suelo delante = perdida (bola EN el contacto del suelo, 1 subpaso real)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          g.ball.pos.set(0.3,0.015,0.4); g.ball.vel.set(0,-2,0); g.ball.hold=false;
          l._muerta=false; l._waiting=false; l._flying=false; l._bubbling=false;
          l._collide(g.ball); return {perdid:l._checkLost(0.016), y:g.ball.pos.y};})()""")
        chk('bola al suelo = perdida', r['perdid'] and r['y'] < 0.05, r)

        n_ok = sum(1 for _, v, _ in CHECKS if v)
        print(f'\nSONDA MAGIA3b: {n_ok}/{len(CHECKS)} checks OK')
        for nombre, v, val in CHECKS:
            print(('  PASS ' if v else '  FAIL ') + nombre + ('' if v else f'  → {val}'))
        propios = [e for e in errores if "reading 'isReady'" not in e]
        print('pageerrors propios:', len(propios), propios[:2])
        print('console.error:', len([x for x in console_err if 'favicon' not in x][:3]))
        await page.screenshot(path='/tmp/magia3b_local.png')
        await b.close()
        srv.terminate()
        return 0 if (n_ok == len(CHECKS) and not propios) else 1

asyncio.run(main())
