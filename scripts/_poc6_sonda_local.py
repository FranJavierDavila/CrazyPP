"""SONDA LOCAL POC6 · ronda 6 del casco sobre «LA PÓCIMA» + DUELO DE MAGIA.

Arranca public/ en un http.server, abre game.html con Chromium (sin VR) y
conduce el campeonato de Magia hasta «LA PÓCIMA» vía window.__PP_MAGIA.
Verifica la ronda 6 (fase 353):
  A) SUBIDA DEL CONJUNTO wizard+recetario+reloj (wizLiftY 0.90 — la base del
     wizard cae en la línea roja de la captura; banner y pergamino suben con
     él y la proyección del recetario sigue por encima de la cabeza).
  B) FRASCOS E INGREDIENTES SIEMPRE DE FRENTE: billboard (guiñada a cámara).
  C) NÚMEROS x/N ENCIMA de cada cuadrado (plaquita en y 136..172) y banda
     vieja (y 205..239) limpia.
  D) INGREDIENTE CAZADO vuela a SU HUECO del recetario (no al caldero) y al
     llegar DESAPARECE con destello + campanilla.
  E) COMPLETADO = TAPADO (tapa marrón con sello verde) + copias del hueco al
     caldero con estela del color del ingrediente + SACUDIDA del caldero.
  F) PERGAMINO: icono del anunciado SIEMPRE por delante (renderOrder).
  G) RITMO: vuelo 0.85 s · burbuja 0.3 s · reciclaje 0.08 s (fusionados del
     manifest) · pre-burbuja al golpear (vuelo DIRECTO de la siguiente) ·
     bola GOLPEABLE durante el vuelo caldero→mesa (barrido contra la pala).
  H) DUELO DE MAGIA: 66 % enfado (maldicion.png en el pergamino → velo morado
     → amenaza.png → vórtice energia.png que avanza lento creciendo y girando
     de cara) · impacto de barita = retroceso + pausa (y 'n/5') · 5 impactos
     = explosión morada con fragmentos · retorno a wizard_receta · 33 % sólo
     cambia el pergamino · llegada = pantalla violeta + ROBO (levita 2 s →
     hueco → contador A CERO → vuelve a frascos/pergamino) · el duelo pausa
     la recolección.
Regresión POC5 (jarR 0.42 · jarYOff 0.30 · benchZ/calderoZ · ignoreWalls ·
barita en la mano libre) incluida. Cero pageerrors propios = PASS.

NOTA headless: el RAF con swiftshader va lento → comprobaciones con
magnitudes de JUEGO (llamadas directas a los métodos de la etapa), no de pared.
"""
import asyncio
import subprocess
import time

from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/wt-r6/public'
PORT = 8096
URL = f'http://127.0.0.1:{PORT}/game.html'
CORE = "!!(window.__PP_CORE && window.__game && window.__game.rules)"


async def main():
    srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', RAIZ],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.0)
    rc = 1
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
        if fase != 'play':
            print('pageerrors:', errores[:3])
            await page.screenshot(path='/home/z/my-project/wt-r6/scripts/shots/poc6_fallo.png')
            await b.close()
            srv.terminate()
            return 1
        await asyncio.sleep(1.0)

        CHECKS = []

        def chk(nombre, valor, diag=None):
            CHECKS.append((nombre, bool(valor), diag))

        # ── A · SUBIDA DEL CONJUNTO (línea roja del dueño) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const w=l.wizPlane, bm=l.bannerMesh, sc=l._scrollIcon;
          const base = w.position.y - 0.95;
          const proyMuro = 1.6 + (bm.position.y - 0.5085 - 1.6) * (7.42 / 5.05);
          return {lift:l.L.wizLiftY, wizY:l._wizY, wy:+w.position.y.toFixed(4), wz:+w.position.z.toFixed(4),
            base:+base.toFixed(4), by:+bm.position.y.toFixed(4), bz:+bm.position.z.toFixed(4),
            sy:+sc.position.y.toFixed(4), roW:w.renderOrder, roS:sc.renderOrder, roB:bm.renderOrder,
            proy:+proyMuro.toFixed(3), wizTop:+(w.position.y+0.95).toFixed(3)};})()""")
        chk('wizLiftY 0.90 en cfg', abs(r['lift'] - 0.90) < 0.001, r)
        chk('wizard SUBIDO: centro y 1.97 · z −7.42', abs(r['wy'] - 1.97) < 0.002 and abs(r['wz'] + 7.42) < 0.01, r)
        chk('base del wizard en la LÍNEA ROJA (1.02 = 0.12 + 0.90)', abs(r['base'] - 1.02) < 0.002, r)
        chk('recetario sube con el conjunto (y 3.32 · z −5.05)', abs(r['by'] - 3.32) < 0.002 and abs(r['bz'] + 5.05) < 0.01, r)
        chk('pergamino del anunciado sube (y 2.50)', abs(r['sy'] - 2.50) < 0.002, r)
        chk('rect de impacto de la barita SUBE con el wizard (0.98..2.92)',
            abs((r['wizY'] - 0.99) - 0.98) < 0.002 and abs((r['wizY'] + 0.95) - 2.92) < 0.002, r)
        chk('proyección del recetario sigue SOBRE la cabeza del wizard (POC4)',
            r['proy'] > r['wizTop'], r)
        # ── F · PERGAMINO SIEMPRE POR DELANTE (orden explícito) ──
        chk('renderOrder: wizard(2) < icono pergamino(3) < recetario(4)',
            r['roW'] == 2 and r['roS'] == 3 and r['roB'] == 4, r)

        # ── B · FRASCOS E INGREDIENTES SIEMPRE DE FRENTE ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const okSpawn = l._spawnJar();
          const j = l.jars.find(x=>x.state==='live'||x.state==='in');
          if (!j) return {okSpawn:false};
          const camY = g.camera.position.y;
          g.camera.position.set(1.2, camY, 0.8); g.camera.updateMatrixWorld(true);
          l._spawnStep(0.016);
          const esperado = Math.atan2(1.2 - j.grp.position.x, 0.8 - j.grp.position.z);
          const real = j.grp.rotation.y;
          // restaurar cámara y estado limpio del frasco
          g.camera.position.set(0, camY, 0); g.camera.updateMatrixWorld(true);
          j.state = 'dead'; j.grp.visible = false;
          if (j.mesa) { j.mesa.occupied = false; j.mesa = null; }
          return {okSpawn, real:+real.toFixed(4), esperado:+esperado.toFixed(4),
            diff:+Math.abs(real-esperado).toFixed(4)};})()""")
        chk('frasco nace y BILLBOARD gira hacia la cámara (guiñada exacta)',
            r.get('okSpawn') and r.get('diff', 1) < 0.02, r)

        # ── C · NÚMEROS ENCIMA DE CADA CUADRADO (recuento de píxeles oscuros:
        # los glifos del texto son claros — se mide la MANCHA de la plaquita) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._paintBanner();
          const c = l.bannerCv.getContext('2d');
          const oscuros = (x0, x1, y0, y1) => { let n = 0, tot = 0;
            const img = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
            for (let i = 0; i < img.length; i += 4) {
              if (img[i + 3] < 40) continue;
              tot++;
              if ((img[i] + img[i + 1] + img[i + 2]) / 3 < 95) n++;
            }
            return {n, tot}; };
          return {nuevo: oscuros(64, 124, 138, 168), viejo: oscuros(64, 124, 207, 237),
            centro: (()=>{const d = c.getImageData(512, 42, 1, 1).data;
              return {r:d[0], g:d[1], b:d[2], a:d[3]};})()};})()""")
        chk('plaquita del contador ENCIMA del cuadrado (mancha oscura en y 138..168)',
            r['nuevo']['n'] > 700, r)
        chk('banda vieja (y 205..239) LIMPIA — el número ya no tapa el ingrediente',
            r['viejo']['n'] < r['nuevo']['n'] * 0.25, r)
        chk('reloj intacto en su píldora', r['centro']['a'] > 100, r)

        # ── D · INGREDIENTE CAZADO → SU HUECO DEL RECETARIO ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const k = l._announce;
          const j = l.jars.find(x=>x.state==='dead');
          if (!j) return {err:'sin frasco muerto'};
          j.state='live'; j.ing=k; j.mesa=null; j.cd=0;
          j.pos.set(0, 1.0, -3.6);
          const antes = {ent:l.entregados, done:l.done[k]};
          l._hitJar(j);
          const a = l._ingArcs[0].life > 0 ? l._ingArcs[0] : l._ingArcs[1];
          const to = a.to;
          const slot = l._slotPos(k);
          const dSlot = Math.hypot(to.x-slot.x, to.y-slot.y, to.z-slot.z);
          const dCal = Math.hypot(to.x-l._calderaMouth.x, to.y-l._calderaMouth.y, to.z-l._calderaMouth.z);
          const res = {k, recetario:a.recetario===true, dSlot:+dSlot.toFixed(5), dCal:+dCal.toFixed(3),
            ent:l.entregados-antes.ent, done:l.done[k]-antes.done, msg:l._msg};
          l._fxStepExtra(0.7);              // casi todo el vuelo
          l._fxStepExtra(0.1);              // LLEGADA (el destello sigue vivo)
          res.flash = l._flashes.some(f=>f.life>0);
          res.fase = l.phase;
          return res;})()""")
        chk('el ingrediente CAZADO vuela al RECETARIO (arc.recetario true)',
            r.get('recetario') is True, r)
        chk('destino = hueco exacto del ingrediente (no el caldero)',
            r.get('dSlot', 1) < 0.001 and r.get('dCal', 0) > 1.5, r)
        chk('contador +1 (entregados y done)', r.get('ent') == 1 and r.get('done') == 1, r)
        chk('aviso del recetario («al recetario» / «onto the scroll»)',
            'recetario' in (r.get('msg') or '') or 'scroll' in (r.get('msg') or ''), r)
        chk('al llegar: DESAPARECE con DESTELLO', r.get('flash') is True, r)
        chk('la pócima NO se cierra antes de tiempo', r.get('fase') == 'play', r)

        # ── E · COMPLETADO = TAPADO + COPIAS AL CALDERO + SACUDIDA ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const k = l._announce;
          l.done[k] = Math.max(0, (l.cnt[k]|0) - 1);   // a falta de 1 unidad
          const j2 = l.jars.find(x=>x.state==='dead');
          if (!j2) return {err:'sin frasco muerto 2'};
          j2.state='live'; j2.ing=k; j2.mesa=null; j2.cd=0; j2.pos.set(0, 1.0, -3.6);
          // otro frasco vivo del MISMO ingrediente (POC5: se desvanece)
          const j3 = l.jars.find(x=>x.state==='dead');
          let hay3 = !!j3;
          if (hay3) { j3.state='live'; j3.ing=k; j3.mesa=null; j3.cd=0; j3.pos.set(1.5, 1.0, -3.6); }
          l._hitJar(j2);
          const activos = l._celebra.filter(a=>a.life>0 || a.delay>0);
          const primero = activos[0];
          const slot = l._slotPos(k);
          const dSlot = primero ? Math.hypot(primero.from.x-slot.x, primero.from.y-slot.y, primero.from.z-slot.z) : 9;
          const dCal = primero ? Math.hypot(primero.to.x-l._calderaMouth.x, primero.to.y-l._calderaMouth.y, primero.to.z-l._calderaMouth.z) : 9;
          const esperado = Math.max(1, Math.min(6, l.cnt[k]|0));
          return {k, cnt:l.cnt[k], nCopias:activos.length, esperado,
            dSlot:+dSlot.toFixed(4), dCal:+dCal.toFixed(3),
            col:primero?primero.col:-1, colEsperado:window.__PP_MAGIA.colores[k],
            j3out: hay3 ? j3.state : 'n/a', completo:l.done[k]>=l.cnt[k]};})()""")
        chk('COMPLETADO al alcanzar x/N', r.get('completo') is True, r)
        chk('salen TANTAS COPIAS como unidades cogidas (%s)' % r.get('esperado'),
            r.get('nCopias') == r.get('esperado') and r.get('nCopias', 0) >= 1, r)
        chk('las copias NACEN en el HUECO y VAN al CALDERO (parábola)',
            r.get('dSlot', 9) < 0.001 and r.get('dCal', 9) < 0.01, r)
        chk('estela del COLOR del ingrediente', r.get('col') == r.get('colEsperado'), r)
        chk('otros frascos del ingrediente completado se desvanecen (POC5)',
            r.get('j3out') in ('out', 'n/a'), r)
        r2 = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          for (let i=0;i<6;i++) l._fxStepExtra(0.2);   // vuelo de las copias
          l._fxStepExtra(1.6);                          // llegadas al caldero
          const shake = l._shakeT;
          l._paintBanner();
          const c = l.bannerCv.getContext('2d');
          const CX9 = [94, 197.5, 301.5, 410, 514, 618, 721, 825, 929.5];
          const cx = Math.round(CX9[%d]);
          const d = c.getImageData(cx, 223, 1, 1).data;
          return {shake:+shake.toFixed(3), tapa:{r:d[0], g:d[1], b:d[2], a:d[3]},
            msg:l._msg};})()""" % (r.get('k') or 0))
        chk('SACUDIDA del caldero al llegar las copias', r2.get('shake', 0) > 0.2, r2)
        chk('el cuadrado queda TAPADO (tapa marrón con sello en el banner)',
            r2['tapa']['a'] > 200 and r2['tapa']['r'] > 120 and r2['tapa']['r'] > r2['tapa']['b'] + 30, r2)
        chk('aviso «COMPLETADO» (es/en)',
            'COMPLETADO' in (r2.get('msg') or '') or 'COMPLETED' in (r2.get('msg') or ''), r2)
        # el ingrediente completado NO vuelve en frascos (POC5)…
        r3 = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const k = %d;
          const ok = l._spawnJar();
          const j = l.jars.find(x=>x.state==='live'||x.state==='in');
          const traen = j ? j.ing : -1;
          if (j) { j.state='dead'; j.grp.visible=false; if (j.mesa) { j.mesa.occupied=false; j.mesa=null; } }
          return {ok, traen, evita:k};})()""" % (r.get('k') or 0))
        chk('el completado NO vuelve a los frascos (POC5 intacta)',
            (not r3.get('ok')) or r3.get('traen') != r3.get('evita'), r3)

        # ── G · RITMO ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const cfg = {f:l.L.flightT, b:l.L.bubbleT, s:l.L.spawnDelay};
          // pre-burbuja al golpear en espera
          l._hold = true; g.ball.vel.set(3.0, 0.5, -6.5);
          l._holdStep(0.016, [], [{type:'paddle'}]);
          const v = g.ball.vel, sp = v.length();
          const rx = +(v.x/v.z).toFixed(4), ry = +(v.y/v.z).toFixed(4);
          return {cfg, pre:l._preBub===true, sp:+sp.toFixed(3),
            rx, rx0:+(3.0/-6.5).toFixed(4), ry};})()""")
        chk('cfg del manifest: vuelo 0.85 · burbuja 0.3 · reciclaje 0.08',
            abs(r['cfg']['f'] - 0.85) < 0.01 and abs(r['cfg']['b'] - 0.3) < 0.01 and
            abs(r['cfg']['s'] - 0.08) < 0.01, r)
        chk('al GOLPEAR arranca la SIGUIENTE (pre-burbuja)', r.get('pre') is True, r)
        chk('golpeo recto POC5 intacto: dirección preservada + ventana 4.3..9.5',
            4.3 <= r.get('sp', 0) <= 9.5 and abs(r.get('rx', 9) - r.get('rx0', -9)) < 0.01, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          // pre-burbuja TERMINADA → la siguiente entra en VUELO DIRECTO
          l._preBubDone = true; l._waiting = true; l.spawnCd = 0; l._bubbling = false;
          l._spawnBall();
          const d0 = g.ball.pos.distanceTo(l._calderaMouth);
          return {vuelo:l._flying===true, sinBurbuja:l._bubbling===false,
            d0:+d0.toFixed(4), consumida:l._preBubDone===false};})()""")
        chk('pre-burbuja hecha → VUELO DIRECTO desde la boca (cero tiempo muerto)',
            r.get('vuelo') and r.get('sinBurbuja') and r.get('d0', 1) < 0.01 and r.get('consumida'), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          // bola GOLPEABLE en el vuelo caldero→mesa (barrido contra la pala)
          l._flying = true; l._hold = false; l._flyT = 0; l._flyHitCd = 0;
          l._flyP0.set(0, 0.9, -1.45);
          l._flyP2.set(0, 0.9, -0.5);
          l._flyP1.set(0, 2.2, -0.975);
          const ps = g.controllerPaddles[g.paddleHand];
          const savedActive = ps.active, savedPos = ps.pos.clone(), savedVel = ps.vel.clone();
          // punto de la bezier en u=0.5
          const px = 0, py = 0.25*0.9 + 0.5*2.2 + 0.25*0.9, pz = 0.25*-1.45 + 0.5*-0.975 + 0.25*-0.5;
          ps.active = true; ps.pos.set(px, py, pz); ps.vel.set(2.5, 1.2, -7.5);
          let hit = false;
          for (let i=0;i<45 && !hit;i++) { l._flyStep(0.016); hit = !l._flying; }
          const v = g.ball.vel.clone();
          const norm = Math.sqrt(2.5*2.5+1.2*1.2+7.5*7.5);
          const dot = (v.x*2.5+v.y*1.2+v.z*(-7.5))/(v.length()*norm);
          ps.active = savedActive; ps.pos.copy(savedPos); ps.vel.copy(savedVel);
          return {hit, sp:+v.length().toFixed(3), dot:+dot.toFixed(4),
            dentro: v.length()>=4.3-0.01 && v.length()<=9.5+0.01};})()""")
        chk('la bola ES golpeable DURANTE el vuelo (ya no atraviesa la pala)',
            r.get('hit') is True, r)
        chk('impulso del núcleo: MISMA dirección del swing + módulo acotado',
            r.get('dentro') and r.get('dot', 0) > 0.99, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._ballOut();
          return {cd:+l.spawnCd.toFixed(3)};})()""")
        chk('reciclaje exprés tras perder la bola (spawnDelay 0.08)',
            abs(r.get('cd', 1) - 0.08) < 0.005, r)

        # ── H · DUELO DE MAGIA ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const A = window.__PP_MAGIA.assets;
          return {mald:!!A.tex.maldicion, amen:!!A.tex.amenaza, ener:!!A.tex.energia,
            ready:A.ready(), total:A.total};})()""")
        chk('assets del duelo cargados (maldicion · amenaza · energia)',
            r.get('mald') and r.get('amen') and r.get('ener'), r)
        chk('POCIMA.ready() con los 22 assets', r.get('ready') is True and r.get('total') == 22, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l.L.duelProb = 1.01;              // forzar el 66 %
          l._wizAlcanzado();
          return {duel:l._duel, mapEsMaldicion: l._scrollMat.map === window.__PP_MAGIA.assets.tex.maldicion,
            msg:l._msg, opa:+l.wizMat.opacity.toFixed(2)};})()""")
        chk('66 %%: el mago se ENFADA (fase 1 furia)', r.get('duel') == 1, r)
        chk('CALAVERA (maldicion.png) en SU pergamino', r.get('mapEsMaldicion') is True, r)
        chk('aviso «FURIOSO · DUELO DE MAGIA» (es/en)',
            'FURIOSO' in (r.get('msg') or '') or 'FURIOUS' in (r.get('msg') or ''), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._duelStep(1.0);                   // furia → velo/swap
          const f2 = l._duel;
          l._duelStep(1.0);                   // swap → vórtice ON
          const A = window.__PP_MAGIA.assets;
          const op = l._orbPos;
          return {f2, f3:l._duel, orbOn:l._orb.visible,
            mapEsAmenaza: l.wizMat.map === A.tex.amenaza, opa:+l.wizMat.opacity.toFixed(2),
            mapEsEnergia: l._orb.material.map === A.tex.energia,
            px:+op.x.toFixed(3), py:+op.y.toFixed(3), pz:+op.z.toFixed(3),
            sc:+l._orb.scale.x.toFixed(3)};})()""")
        chk('velo morado → aparece AMENAZA (amenaza.png en el plano del wizard)',
            r.get('f2') == 2 and r.get('mapEsAmenaza') is True, r)
        chk('VÓRTICE ON en la PIEDRA del báculo (0.32, wizY+0.50, −7.35) y pequeño',
            r.get('f3') == 3 and r.get('orbOn') and abs(r.get('px', 9) - 0.32) < 0.02 and
            abs(r.get('py', 9) - 2.47) < 0.02 and abs(r.get('pz', 9) + 7.35) < 0.02 and
            abs(r.get('sc', 9) - 0.34) < 0.01, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const tmp = l._vTmp;
          l._camPosRig(tmp);
          const d0 = l._orbPos.distanceTo(tmp);
          l._vorticeStep(0.5);              // avanza 0.5 s (0.425 m a 0.85 m/s)
          const d1 = l._orbPos.distanceTo(tmp);
          return {d0:+d0.toFixed(3), d1:+d1.toFixed(3), avanza:+(d0-d1).toFixed(3),
            sc:+l._orb.scale.x.toFixed(3), giro:+l._orb.material.rotation.toFixed(3),
            msg:l._msg};})()""")
        chk('avanza LENTO hacia la cabeza (0.425 m en 0.5 s)',
            abs(r.get('avanza', 0) - 0.425) < 0.03, r)
        chk('CRECE al acercarse', r.get('sc', 0) > 0.34, r)
        chk('GIRO rápido SIEMPRE de cara (Sprite + rotación en su plano)',
            r.get('giro', 0) > 4.0, r)
        chk('aviso del vórtice (5 disparos) (es/en)',
            'VÓRTICE' in (r.get('msg') or '') or 'VORTEX' in (r.get('msg') or ''), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          const impactos = [];
          for (let n=1; n<=5; n++) {
            const tmp = l._vTmp;
            l._camPosRig(tmp);
            const dir = l._vTmp2.subVectors(l._orbPos, tmp).normalize();
            const b = l._bolt;
            b.mode = 1; b.t = 0; b.dist = 0; b.hit = false;
            b.pos.copy(l._orbPos).addScaledVector(dir, -0.3);
            b.dir.copy(dir);
            const dAntes = l._orbPos.distanceTo(tmp);
            l._boltStep(0.016);
            const dDespues = l._orbPos.distanceTo(tmp);
            impactos.push({n:l._duelHits, duel:l._duel,
              dAntes:+dAntes.toFixed(3), dDespues:+dDespues.toFixed(3),
              stun:+l._orbStun.toFixed(3), msg:l._msg, opaVis:l._orb.visible});
            if (l._duel !== 3) break;
            // esperar la pausa de avance antes del siguiente disparo
            l._orbStun = 0;
          }
          const frags = l._duelFrag.filter(s=>s.sp.visible).length;
          return {impactos, frags, ring:l._duelRing.life>0, msg:l._msg};})()""")
        imps = r.get('impactos') or []
        chk('cada disparo IMPACTA el vórtice (barrido del cometa)',
            len(imps) == 5 and all(i['n'] == idx + 1 for idx, i in enumerate(imps)), imps)
        chk('cada impacto lo RETRASA (pausa de avance impulsada)',
            all(i['stun'] > 0.2 for i in imps[:-1]), imps)
        chk('contador n/5 en el recetario',
            all(('/5' in i['msg']) for i in imps[:-1]) and len(imps) == 5, imps)
        chk('5 impactos → EXPLOSIÓN MORADA (fragmentos + anillo)',
            r.get('frags', 0) >= 10 and r.get('ring') is True and (r.get('impactos') or [{}])[-1].get('duel') == 4, r)
        chk('aviso «VÓRTICE DESTRUIDO» (es/en)',
            'DESTRUIDO' in (r.get('msg') or '') or 'DESTROYED' in (r.get('msg') or ''), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const A = window.__PP_MAGIA.assets;
          l._duelStep(1.0);
          const f5 = l._duel;
          l._duelStep(0.8);
          return {f5, fin:l._duel, mapRec:l.wizMat.map === A.tex.wizRec,
            opa:+l.wizMat.opacity.toFixed(2),
            scrollNoMaldicion: l._scrollMat.map !== A.tex.maldicion};})()""")
        chk('velo de vuelta → wizard_receta.png y opacidad 1',
            r.get('fin') == 0 and r.get('mapRec') is True and r.get('opa') == 1, r)
        chk('el pergamino vuelve al ingrediente', r.get('scrollNoMaldicion') is True, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l.L.duelProb = -0.5;              // forzar el 33 %
          l._wizAlcanzado();
          const sinDuelo = l._duel === 0 && l._wizHitT > 1.5;
          l._wizHitT = 0;
          return {sinDuelo, msg:l._msg};})()""")
        chk('33 %%: sólo CAMBIA el pergamino (comportamiento anterior)',
            r.get('sinDuelo') is True and ('cambia' in (r.get('msg') or '') or 'changes' in (r.get('msg') or '')), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          // ROBO: pantalla violeta + ingrediente reseteado con su animación
          l.L.duelProb = 1.01;
          l._wizAlcanzado();
          l._duelStep(1.0); l._duelStep(1.0);
          const enDuelo = l._duel === 3;
          // asegurar un candidato con unidades conseguidas
          const kCand = l.cnt.findIndex((c,i)=>c>0 && l.done[i]>0);
          if (kCand < 0) l.done[l._announce] = Math.max(1, l.done[l._announce]);
          l._duelLlega();
          const kRobado = l._resetArc.ing;
          const doneAntes = l.done[kRobado];
          l._fxStepExtra(2.3);              // levita grande ~2 s
          const faseVuela = l._resetArc.phase;
          l._fxStepExtra(1.2);              // vuela a su hueco
          return {enDuelo, violeta:l._violetaT>0 || l._violetaGrp.visible,
            kRobado, doneAntes, faseVuela, faseFin:l._resetArc.phase,
            doneDespues:l.done[kRobado], msg:l._msg, robo:l._duelRobo===true};})()""")
        chk('el vórtice ALCANZA la cara → PANTALLA VIOLETA',
            r.get('enDuelo') and r.get('violeta'), r)
        chk('ROBO: el ingrediente sale del caldero y LEVITA grande (~2 s)',
            r.get('faseVuela') == 'vuela', r)
        chk('al llegar al hueco: contador A CERO',
            r.get('faseFin') == '' and r.get('doneAntes', 0) > 0 and r.get('doneDespues') == 0, r)
        chk('aviso «La maldición te roba {s}» (es/en)',
            'roba' in (r.get('msg') or '') or 'steals' in (r.get('msg') or ''), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          let vis = false;
          l._violetaT = 0.3; l._violetaT0 = 0.3;
          l._violetaStep(0.05); vis = l._violetaGrp.visible;
          for (let i=0;i<8;i++) l._violetaStep(0.1);
          return {vis, apagada:!l._violetaGrp.visible};})()""")
        chk('velo violeta UN INSTANTE y se apaga solo', r.get('vis') and r.get('apagada'), r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          // el DUELO pausa la recolección: sin frascos nuevos ni puntúa
          l._duel = 3; l._spawnT = -1;
          const vivos = l._jarsLive();
          l._playStep(0.016);
          const vivos2 = l._jarsLive();
          l._duel = 0; l._spawnT = 1.0;
          return {vivos, vivos2};})()""")
        chk('el duelo PAUSA la recolección (sin frascos nuevos)',
            r.get('vivos') == r.get('vivos2'), r)

        # ── REGRESIÓN POC5 (magnitudes clave) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(), g=window.__game;
          l._wandSync();
          return {jarR:l.L.jarR, jarYOff:l.L.jarYOff, benchZ:l.L.benchZ, calderoZ:l.L.calderoZ,
            ignoreWalls:g.ball.ignoreWalls===true, wand:!!l._wandInHand,
            tipL:+(l._wandInHand?l._wandInHand.tipL:0).toFixed(3),
            hitVMin:l.L.hitVMin, hitVMax:l.L.hitVMax,
            attract:l.L.attractStrength};})()""")
        chk('regresión POC4/5: jarR 0.42 · jarYOff 0.30 · benchZ −0.52 · calderoZ −1.45',
            r.get('jarR') == 0.42 and r.get('jarYOff') == 0.3 and
            r.get('benchZ') == -0.52 and r.get('calderoZ') == -1.45, r)
        chk('bola.ignoreWalls en el laboratorio (POC4)', r.get('ignoreWalls') is True, r)
        chk('barita REAL en la mano libre (POC4/5)', r.get('wand') is True and r.get('tipL', 0) > 0.5, r)
        chk('golpeo sin curvas (attractStrength 0 · 4.3..9.5)',
            r.get('attract') == 0 and r.get('hitVMin') == 4.3 and r.get('hitVMax') == 9.5, r)

        # ── red / errores ──
        nf_pocima = [u for u in notfound if 'pocima/' in u]
        chk('0 pageerrors propios', len(errores) == 0, errores[:4])
        chk('los 3 PNG del duelo SIRVEN (sin 404)', len(nf_pocima) == 0, nf_pocima)

        print('\\n===== RESULTADOS POC6 =====')
        fallos = 0
        for nombre, okk, diag in CHECKS:
            marca = 'OK  ' if okk else 'FAIL'
            if not okk:
                fallos += 1
            print(f'{marca} · {nombre}' + ('' if okk else f'  → {diag}'))
        print(f'\\nTOTAL: {len(CHECKS) - fallos}/{len(CHECKS)} PASS · pageerrors={len(errores)} · 404 pocima={len(nf_pocima)}')
        await page.screenshot(path='/home/z/my-project/wt-r6/scripts/shots/poc6_play.png')
        rc = 0 if fallos == 0 else 1
        await b.close()
    srv.terminate()
    return rc


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
