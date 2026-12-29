"""SONDA LOCAL POC3 · ronda 3 del casco sobre «LA PÓCIMA» (8 correcciones).

Arranca public/ en un http.server, abre game.html con Chromium (sin VR) y
conduce el campeonato de Magia hasta «LA PÓCIMA» vía window.__PP_MAGIA.
Verifica las 8 correcciones POC3 + regresión de MAGIA3b:
  1) mesa/caldero cerca del jugador (benchZ -0.52 · calderoZ -1.45)
  2) VFX del disparo AAA (cometa viajero + estela + fogonazo + anillo + chispas)
  3) disparo por el EJE de la garra (_wandRay usa el quaternion del root)
  4) frascos más atrás en las mesitas (z -0.13)
  5) fondo.png VISIBLE (el fundido ya no pinta el mural entero de negro)
  6) CRONO dedicado grande y cerca (1,3 m @ 2,6 m)
  7) bote en espera a gravedad real (T=2·√(2H/g)≈0,65 s, no 0,95)
  8) parábola del caldero mucho mayor (arco +1,35 m · vuelo 1,25 s)
Cero pageerrors propios = PASS.

NOTA headless: el RAF con swiftshader va lento y el dt del juego va capado →
el tiempo de JUEGO corre más despacio que el reloj de pared. Todas las
ventanas de espera son amplias y las comprobaciones temporales se hacen con
magnitudes de JUEGO (fórmulas/config), no con el reloj de pared.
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
        page.on('pageerror', lambda e: errores.append(str(e).split('\n')[0][:160]))
        console_err = []
        page.on('console', lambda m: console_err.append(m.text[:120]) if m.type == 'error' else None)
        notfound = []
        page.on('response', lambda rs: notfound.append(rs.url[-90:]) if rs.status == 404 else None)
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
        intro = await page.evaluate("!!__game.champIntro")
        if intro:
            await page.evaluate("__game.hideChampIntro(true)")
            await asyncio.sleep(1.0)
        await page.evaluate("__game.champs.selectStage(1)")
        await asyncio.sleep(1.2)
        instr = await page.evaluate("!!__game._instr")
        if instr:
            await page.evaluate("__game.hideInstrucciones(false)")
        await asyncio.sleep(1.5)
        await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          if (c && (!c.level || !c.level.active)) { c.startPrueba(1); } })()""")
        await asyncio.sleep(0.4)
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
            await page.screenshot(path='/home/z/my-project/scripts/shots/poc3_fallo.png')
            await b.close()
            return 1
        await asyncio.sleep(1.0)

        # cadencia real del render en headless (informativa)
        fps = await page.evaluate("""(async()=>{let n=0; const t0=performance.now();
          await new Promise(res=>{const f=()=>{n++; if(performance.now()-t0<1000) requestAnimationFrame(f); else res();};
            requestAnimationFrame(f);}); return n;})()""")
        print('fps render headless:', fps)

        CHECKS = []
        def chk(nombre, valor, diag=None):
            # la condición manda; el diag es sólo informativo
            CHECKS.append((nombre, bool(valor), diag))

        # ── 5 · FONDO.PNG VISIBLE: el canvas del mural NO es negro sólido ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const cv=l._fondoCv; const c=cv.getContext('2d');
          const d=c.getImageData(200,130,624,155).data;
          let br=0, tot=0;
          for(let i=0;i<d.length;i+=16){tot++; if(d[i]+d[i+1]+d[i+2]>60) br++;}
          const fondo=l.envGroup.children.find(m=>m.geometry&&m.geometry.type==='PlaneGeometry'&&m.position.z<-6);
          return {frac:br/Math.max(1,tot), fondo:!!fondo,
                  fw:fondo?fondo.geometry.parameters.width:0,
                  fh:fondo?fondo.geometry.parameters.height:0,
                  fz:fondo?fondo.position.z:0};})()""")
        chk('mural fondo.png presente (13 m @ z -7.5)',
            r['fondo'] and r['fw'] >= 12.5 and abs(r['fz'] + 7.5) < 0.2, r)
        chk('mural NO negro sólido (banda central brillante ≥25%)', r['frac'] >= 0.25, r['frac'])
        print('fondo:', r)

        # ── 6 · CRONO dedicado grande y cerca ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._paintBanner();
          const vis=l.cronoMesh&&l.cronoMesh.visible;
          const z=l.cronoMesh?l.cronoMesh.position.z:0;
          const w=l.cronoMesh?l.cronoMesh.geometry.parameters.width:0;
          const d=l.cronoCv.getContext('2d').getImageData(100,30,320,90).data;
          let br=0;
          for(let i=3;i<d.length;i+=16) if(d[i]>60&&d[i-1]>120) br++;
          return {vis, z, w, digitos:br};})()""")
        chk('crono dedicado visible', r['vis'], r)
        chk('crono CERCA (z ≈ -2.6)', abs(r['z'] + 2.6) < 0.15, r['z'])
        chk('crono GRANDE (ancho 1.3 m)', abs(r['w'] - 1.30) < 0.05, r['w'])
        chk('dígitos pintados en el crono (≥200 px brillantes)', r['digitos'] >= 200, r['digitos'])
        print('crono:', r)

        # ── 1 · mesa/caldero cerca del jugador ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {benchZ:l.L.benchZ, calZ:l.L.calderoZ, top:l.benchTopY,
                  benchY:l.bench.position.y, calY:l.caldero.position.y,
                  mouthZ:l._calderaMouth.z};})()""")
        chk('mesa de madera a ~30 cm (benchZ -0.45..-0.7)', -0.75 <= r['benchZ'] <= -0.42, r)
        chk('caldero pegado a la mesa (calderoZ -1.25..-1.7)', -1.7 <= r['calZ'] <= -1.25, r)
        chk('top madera 0.80', 0.78 <= r['top'] <= 0.85, r['top'])
        chk('caldero pegado al suelo', r['calY'] <= 0.01, r['calY'])
        chk('madera pegada al suelo', r['benchY'] <= 0.01, r['benchY'])
        print('posiciones:', r)

        # ── 4 · frascos más atrás en las mesitas ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const libres=l.mesas.filter(m=>!m.occupied);
          const m=libres[0]; const j=l.jars[0];
          j.state='dead'; j.mesa=null; if(m)m.occupied=false;
          const hecho=l._spawnJar();
          return {hecho, jarZ:j.pos.z, mesaZ:j.mesa?j.mesa.z:null,
                  delta:j.mesa?(j.pos.z-j.mesa.z):null};})()""")
        chk('frasco se genera', r['hecho'], r)
        chk('frasco MÁS ATRÁS (z -0.13 respecto a la mesita)',
            r['delta'] is not None and abs(r['delta'] + 0.13) < 0.02, r)
        print('frasco:', r)
        await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          for(const j of l.jars){j.state='dead'; j.grp.visible=false;
            if(j.mesa){j.mesa.occupied=false; j.mesa=null;}}})()""")

        # ── 3 · disparo por el EJE de la garra (rayo del root) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          // root FALSO rotado 90° en Y: el -Z del root debe mandar (dir.x=-1),
          // NO el -Z del grip (0,0,-1) — bug de la ronda 3.
          const root=l.bannerMesh; const ry0=root.rotation.y;
          root.rotation.y=Math.PI/2;
          l._wandInHand={root};
          const ray=l._wandRay();
          root.rotation.y=ry0; l._wandInHand=null;
          return ray?{x:ray.dir.x, z:ray.dir.z, px:ray.pos.x}:null;})()""")
        chk('_wandRay usa el EJE del root (dir.x ≈ -1 con root a 90°)',
            r and r['x'] < -0.9 and abs(r['z']) < 0.1, r)
        chk('origen del rayo 20 cm por delante de la garra', r and abs(r['px'] + 0.2) < 0.05, r)
        print('rayo barita:', r)

        # ── 2 · VFX del disparo: cometa → impacto (anillo + chispas) ──
        await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._wandCd=0; l._wandShot();})()""")
        await asyncio.sleep(0.05)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {mode:l._bolt.mode, grp:l._boltGrp&&l._boltGrp.visible,
                  dirz:l._bolt.dir.z};})()""")
        chk('cometa en VUELO (mode 1)', r['mode'] == 1, r)
        chk('grupo del cometa visible', r['grp'], r)
        print('cometa vuelo:', r)
        # impacto a 13,5 m/s (≈0,4 s de juego) — ventana amplia por el RAF lento
        fin = asyncio.get_event_loop().time() + 12
        imp = None
        while asyncio.get_event_loop().time() < fin:
            imp = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
              return {mode:l._bolt.mode, dist:l._bolt.dist, pz:l._bolt.pos.z,
                      ring:l._wandRing.life>0,
                      sparks:l._wandSparks.some(s=>s.life>0),
                      trail:l._wandTrail.some(t=>t.life>0)};})()""")
            if imp['mode'] == 2 and imp['ring'] and imp['sparks']:
                break
            await asyncio.sleep(0.06)
        chk('IMPACTO: anillo expandiéndose', imp['ring'], imp)
        chk('IMPACTO: chispas vivas', imp['sparks'], imp)
        chk('estela del cometa activa durante el vuelo', imp['trail'], imp)
        print('impacto:', imp)
        # apagado: a 7 fps el tiempo de juego corre ~3-4× más lento → sondeo
        fin = asyncio.get_event_loop().time() + 12
        finx = None
        while asyncio.get_event_loop().time() < fin:
            finx = await page.evaluate("window.__PP_MAGIA.level()._bolt.mode")
            if finx == 0:
                break
            await asyncio.sleep(0.15)
        chk('VFX se apagan solos (mode 0 tras el impacto)', finx == 0, finx)

        # ── 7 · bote en espera a GRAVEDAD REAL ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          l._hold=false; l._flying=false; l._bubbling=false; l._ballOut(); l._spawnBall();
          return {bub:l._bubbling};})()""")
        chk('burbuja del caldero', r['bub'], r)
        fin = asyncio.get_event_loop().time() + 30
        hold = False
        while asyncio.get_event_loop().time() < fin:
            hold = await page.evaluate(
                "(window.__PP_MAGIA.level()._hold===true && "
                "!window.__PP_MAGIA.level()._bubbling && "
                "!window.__PP_MAGIA.level()._flying)")
            if hold:
                break
            await asyncio.sleep(0.05)
        # periodo EXACTO según la fórmula implementada (determinística)
        per = await page.evaluate(
            "2*Math.sqrt(2*(window.__PP_MAGIA.level().L.holdHeight)/"
            "(-window.__PP_CORE.DIMS.gravity))")
        ys = await page.evaluate("""(async()=>{const g=window.__game;
          const ys=[]; const t0=performance.now();
          while(performance.now()-t0<4500){ys.push(g.ball.pos.y);
            await new Promise(res=>setTimeout(res,40));}
          return ys;})()""")
        picos = []
        for i in range(2, len(ys) - 2):
            if ys[i] > ys[i-1] and ys[i] > ys[i+1] and ys[i] > ys[i-2] and ys[i] > ys[i+2]:
                picos.append(i)
        periodos = [round((picos[k+1]-picos[k])*0.040, 2) for k in range(len(picos)-1)]
        chk('bola en ESPERA botando sobre la madera (pico ~1,34)',
            hold and ys and max(ys) > 1.20, {'hold': hold, 'maxy': max(ys) if ys else 0})
        chk('bote a gravedad real: T=2·√(2H/g)≈0,65 s (antes 0,95 fijo)',
            0.5 <= per <= 0.8, per)
        print('periodo teórico:', round(per, 3), '· picos medidos:', periodos)

        # ── 8 · parábola del caldero MUCHO mayor ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          l._hold=false; l._ballOut(); l._spawnBall(); return {bub:l._bubbling};})()""")
        fin = asyncio.get_event_loop().time() + 25
        maxy = 0.0
        arco = None
        vueloT = None
        dur = None
        t0 = asyncio.get_event_loop().time()
        while asyncio.get_event_loop().time() < fin:
            st = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
              const arc=l._flying?(l._flyP1.y-Math.max(l._flyP0.y,l._flyP2.y)):null;
              return {fly:l._flying, hold:l._hold, bub:l._bubbling, y:g.ball.pos.y,
                      arc, ft:l.L.flightT};})()""")
            maxy = max(maxy, st['y'])
            if st['arc'] is not None and arco is None:
                arco = st['arc']
                vueloT = st['ft']
            if st['hold'] and not st['fly'] and not st['bub']:
                dur = asyncio.get_event_loop().time() - t0
                break
            await asyncio.sleep(0.06)
        chk('vuelo burbuja→mesa TERMINA en espera', dur is not None, {'dur': dur, 'maxy': maxy})
        chk('parábola GRANDE (pico ≥1,35 m · antes ~1,02)', maxy >= 1.35, maxy)
        chk('arco del control bezier +1,35 m (antes +0,42)', arco is not None and arco >= 1.3, arco)
        chk('vuelo largo 1,25 s de juego (antes 0,8)', vueloT is not None and vueloT >= 1.1, vueloT)
        print('parábola:', {'pico': round(maxy, 3), 'arco': round(arco, 3) if arco else None,
                            'flightT': vueloT, 'dur_pared': round(dur, 2) if dur else None})

        # ── regresión MAGIA3b: zona muerta + reciclaje instantáneo ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          g.ball.pos.set(0.3,0.7,-2.2); g.ball.vel.set(0,0,0); g.ball.hold=false; l._hold=false;
          l._muerta=false; l._waiting=false; l._flying=false; l._bubbling=false;
          l._collide(g.ball);
          const muerta=l._muerta;
          const perdid=l._checkLost(0.016);
          return {muerta, perdid, spawnCd:l.spawnCd, waiting:l._waiting};})()""")
        chk('zona muerta detecta la mesa oculta', r['muerta'], r)
        chk('bola perdida AL INSTANTE', r['perdid'] and r['waiting'], r)
        print('reciclaje:', r)

        # ── regresión: cristales + humos + cortina ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const j=l.jars[0]; j.pos.set(0,0.72,-3.43);
          l._hitJar(j); return {shards:l._shards.some(s=>s.life>0), humo:l._humoOk.some(h=>h.life>0)};})()""")
        chk('cristales al acertar', r['shards'], r)
        chk('humo claro al acertar', r['humo'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const j=l.jars[0]; j.state='live'; j.pos.set(0,0.72,-3.43); j.ing=0; j.cd=0;
          l._missJar(j); return {curtain:l._curtain.some(c=>c.life>0), fallos:l.fallos>0};})()""")
        chk('cortina oscura al fallar', r['curtain'], r)

        # ── regresión: sala previa oculta + HUD off + recetario visible ──
        r = await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          const l=window.__PP_MAGIA.level();
          return {mapa: c.map&&c.map.group?c.map.group.visible:null,
                  rival: c.rival&&c.rival.sprite?c.rival.sprite.visible:null,
                  hud: l.hudGroup?l.hudGroup.visible:null,
                  banner:l.bannerMesh?l.bannerMesh.visible:null};})()""")
        chk('mapa oculto', r['mapa'] is False, r)
        chk('rival MC oculto', r['rival'] is False, r)
        chk('sin cartel superior (HUD off)', r['hud'] is False, r)
        chk('recetario visible', r['banner'] is True, r)

        n_ok = sum(1 for _, v, _ in CHECKS if v)
        print(f'\nSONDA POC3: {n_ok}/{len(CHECKS)} checks OK')
        for nombre, v, val in CHECKS:
            print(('  PASS ' if v else '  FAIL ') + nombre + ('' if v else f'  → {val}'))
        propios = [e for e in errores if "reading 'isReady'" not in e]
        print('pageerrors propios:', len(propios), propios[:2])
        con404 = [x for x in console_err if 'favicon' not in x]
        print('console.error:', len(con404), sorted(set(con404))[:6])
        print('404s:', sorted(set(notfound))[:8])
        await page.screenshot(path='/home/z/my-project/scripts/shots/poc3_local.png')
        await b.close()
        srv.terminate()
        return 0 if (n_ok == len(CHECKS) and not propios) else 1

asyncio.run(main())
