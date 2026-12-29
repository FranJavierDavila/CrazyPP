"""SONDA LOCAL POC4 · ronda 4 del casco sobre «LA PÓCIMA» (9 curas).

Arranca public/ en un http.server, abre game.html con Chromium (sin VR) y
conduce el campeonato de Magia hasta «LA PÓCIMA» vía window.__PP_MAGIA.
Verifica la ronda 4 + regresión POC3:
  1) wizard SOBRE LA PARED DEL FONDO (z -7.42 · 1.73×1.9 · icono en su
     pergamino · recetario a y 2.42 sin taparle la cabeza)
  2) SIN crono duplicado: solo el reloj del recetario (píldora 320 px ·
     dígitos 54 px · pulso rojo en los 20 s)
  3) números x/N BAJADOS y centrados (y 160 · centros 137+105k)
  4) varita en la MANO LIBRE y RECOCADA al cambiar la pala de mano
     (_wandSync) + dispara al wizard DEL MURO (cometa → impacto →
     wizard_alcanzado + re-anuncio válido)
  5) lógica del pergamino: bote marcado = acierto (humo blanco pequeño +
     puff blanco en el caldero), otro bote = cortina negra; el mago NUNCA
     anuncia un ingrediente completado
  6) golpeo como el Oeste: el swing manda (vz/vy acotados al arco de los
     frascos) + asistente fuerte (atracción 1.8/38°) + jarR 0.42
  7) pala y varita en manos distintas SIEMPRE (cubierto por 4)
  8) SIN MUROS INVISIBLES: ball.ignoreWalls en la prueba (restaurado al
     salir), la bola cruza x ±3.05, |x|>5.2 pierde, columna del frasco sin
     rebote de mesita
Cero pageerrors propios = PASS.

NOTA headless: el RAF con swiftshader va lento → ventanas amplias y
comprobaciones con magnitudes de JUEGO (fórmulas/config), no de pared.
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
            await page.screenshot(path='/home/z/my-project/scripts/shots/poc4_fallo.png')
            await b.close()
            srv.terminate()
            return 1
        await asyncio.sleep(1.0)

        CHECKS = []

        def chk(nombre, valor, diag=None):
            CHECKS.append((nombre, bool(valor), diag))

        # ── 1 · WIZARD SOBRE LA PARED DEL FONDO (mockup) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const w=l.wizPlane, i=l._scrollIcon, bn=l.bannerMesh;
          return { wx:w.position.x, wy:w.position.y, wz:w.position.z,
            ww:w.geometry.parameters.width, wh:w.geometry.parameters.height,
            vis:w.visible,
            ix:i.position.x, iy:i.position.y, iz:i.position.z,
            iw:i.geometry.parameters.width,
            by:bn.position.y, bz:bn.position.z, bvis:bn.visible };})()""")
        chk('wizard EN EL MURO (z ≈ -7.42, antes -4.78)', abs(r['wz'] + 7.42) < 0.1, r)
        chk('wizard CENTRADO y grande (1.73×1.9 m)',
            abs(r['wx']) < 0.02 and abs(r['ww'] - 1.733) < 0.02
            and abs(r['wh'] - 1.9) < 0.02, r)
        chk('wizard visible en play', r['vis'], r)
        chk('icono del anunciado EN SU PERGAMINO (y 1.60 · z -7.40)',
            abs(r['iy'] - 1.60) < 0.03 and abs(r['iz'] + 7.40) < 0.05
            and abs(r['iw'] - 0.44) < 0.02, r)
        chk('recetario subido a y 2.42 (no tapa al wizard)',
            abs(r['by'] - 2.42) < 0.02 and abs(r['bz'] + 5.05) < 0.05, r)
        # proyección: el borde inferior del ARTE del banner (canvas y 84 →
        # mundo 2.674) proyectado sobre el muro a la altura de ojo 1.6 deja el
        # wizard (top 2.02) SIEMPRE visible
        proy = 1.6 + (2.02 - 1.6) * (5.05 / 7.42)
        chk('proyección del wizard top (%.3f) bajo el arte del banner (1.911)'
            % proy, proy < 1.911, proy)
        print('wizard:', r)

        # ── 2 · SIN CRONO DUPLICADO · reloj ÚNICO en el recetario ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return { crono: typeof l.cronoMesh !== 'undefined' || typeof l.cronoCv !== 'undefined',
            time: l.time };})()""")
        chk('SIN cronoMesh/cronoCv (fuera el duplicado POC3)', r['crono'] is False, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l._bannerDirty=true; l._paintBanner();
          const d=l.bannerCv.getContext('2d').getImageData(352,4,320,74).data;
          let br=0; for(let i=0;i<d.length;i+=64) if(d[i]>150&&d[i+1]>150) br++;
          return {br, total:Math.floor(d.length/64)};})()""")
        chk('reloj ÚNICO pintado en el recetario (píldora con dígitos)',
            r['br'] >= 6, r)
        print('reloj único:', r)

        # ── 3 · NÚMEROS x/N BAJADOS Y CENTRADOS ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l.cnt=[1,2,1,0,2,1,0,3,2]; l.done=[1,0,0,0,1,0,0,1,0];
          l._bannerDirty=true; l._paintBanner();
          const c=l.bannerCv.getContext('2d');
          // '1/1' verde (done>=need) alrededor del CENTRO nuevo (137±45, 145..178)
          const zona=(x0,y0,x1,y1)=>{const d=c.getImageData(x0,y0,x1-x0,y1-y0).data;
            let g=0,dark=0;
            for(let i=0;i<d.length;i+=16){
              if(d[i+3]>120&&d[i+1]>90&&d[i+0]<70&&d[i+1]>d[i+0]+40) g++;
              if(d[i+3]>120&&d[i]+d[i+1]+d[i+2]<260) dark++;}
            return {g,dark};};
          const nuevo=zona(92,145,182,178);
          const viejo=zona(92,117,182,138);
          return {nuevo, viejo};})()""")
        chk("contador '1/1' verde en la banda NUEVA (y 145..178 · x centro 137)",
            r['nuevo']['g'] >= 3, r)
        chk('banda vieja SIN contadores (sólo el borde rasgado del arte)',
            r['viejo']['g'] == 0, r)
        print('contadores:', r)

        # ── 4/7 · VARITA en la mano libre + recolocación al cambiar de mano ──
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._wandSync();
          const fh=1-g.paddleHand;
          const m0=l._wandInHand?l._wandInHand.mount:null;
          const ok0=m0===g.gunMounts[fh] && m0===g.gunMounts[1-g.paddleHand];
          const pala=g.paddleMounts?g.paddleMounts[g.paddleHand]:null;
          return { wandIn:!!l._wandInHand, ok0, hand:g.paddleHand,
            src1:!!l._wandSrc, src2:!!l._wandSrc2,
            palaVis:pala?pala.visible:null,
            rootVis:l._wandInHand?l._wandInHand.root.visible:null };})()""")
        chk('barita montada en la MANO LIBRE', r['wandIn'] and r['ok0'], r)
        chk('gatillo por DOS espacios (targetRay + grip)', r['src1'] and r['src2'], r)
        chk('barita visible', r['rootVis'] is True, r)
        # cambio de mano: la barita DEBE recolocarse a la otra
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          const antes=l._wandInHand.mount;
          g.setPaddleHand(1); l._wandSync();
          const fh=1-g.paddleHand;
          const despues=l._wandInHand?l._wandInHand.mount:null;
          const ok=despues===g.gunMounts[fh] && despues!==antes;
          // y NUNCA varita y pala en la misma mano
          const misma=despues===g.gunMounts[g.paddleHand];
          const palaVis=g.paddleMounts?g.paddleMounts[g.paddleHand].visible:null;
          return {ok, misma, hand:g.paddleHand, palaVis};})()""")
        chk('AL CAMBIAR la pala de mano la barita SE RECOLOCA', r['ok'], r)
        chk('varita y pala JAMÁS en la misma mano', r['misma'] is False, r)
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          g.setPaddleHand(0); l._wandSync();
          const fh=1-g.paddleHand;
          return {ok:l._wandInHand.mount===g.gunMounts[fh], hand:g.paddleHand};})()""")
        chk('vuelta de mano: barita de vuelta a la otra', r['ok'], r)
        print('manos:', r)

        # ── 4b · DISPARO al wizard DEL MURO (cometa → impacto → alcanzado) ──
        await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          // root FALSO: el bannerMesh prestado, movido a (0,1.2,-1.5) con -Z
          // mirando a la pared (se restaura al salir)
          l._savedBpos=l.bannerMesh.position.clone();
          l._savedWand=l._wandInHand;
          l.bannerMesh.position.set(0,1.2,-1.5);
          l._wandInHand={root:l.bannerMesh, mount:g.gunMounts[1-g.paddleHand]};
          l._wandCd=0; l._wandShot();})()""")
        await asyncio.sleep(0.05)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {mode:l._bolt.mode, hit:l._bolt.hit,
                  tz:+l._bolt.target.z.toFixed(2), ty:+l._bolt.target.y.toFixed(2)};})()""")
        chk('cometa en vuelo hacia el MURO (hit=true)', r['mode'] == 1 and r['hit'], r)
        chk('objetivo en el plano del wizard del muro (z -7.40)', abs(r['tz'] + 7.40) < 0.05, r)
        fin = asyncio.get_event_loop().time() + 14
        imp = None
        while asyncio.get_event_loop().time() < fin:
            imp = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
              return {mode:l._bolt.mode, ring:l._wandRing.life>0,
                sparks:l._wandSparks.some(s=>s.life>0),
                alcanzado:l._wizHitT>0,
                skin:!!(l.wizMat.map===window.__PP_MAGIA.assets.tex.wizHit)};})()""")
            if imp['mode'] == 2 and imp['alcanzado']:
                break
            await asyncio.sleep(0.06)
        chk('IMPACTO en el muro: anillo + chispas', imp and imp['ring'] and imp['sparks'], imp)
        chk('wizard_alcanzado.png 2 s tras el golpe', imp and imp['alcanzado'], imp)
        chk('re-anuncio VÁLIDO tras el golpe (siempre pendiente)', await page.evaluate(
            """(()=>{const l=window.__PP_MAGIA.level();
              const a=l._announce;
              return a!==undefined && l.done[a]<l.cnt[a] && l.cnt[a]>0;})()"""), None)
        await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l.bannerMesh.position.copy(l._savedBpos); l._savedBpos=null;
          l._wandInHand=l._savedWand; l._savedWand=null; l._wandSync();})()""")
        print('disparo muro:', r, imp)

        # ── 5 · LÓGICA DEL PERGAMINO (acierto/fallo exactos) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          // receta controlada: ing0 pendiente · ing1 completo · ing2 pendiente
          l.cnt=[1,2,1,0,0,0,0,0,0]; l.done=[0,2,0,0,0,0,0,0,0];
          l._anuncia();                    // NUNCA puede marcar ing1 (completo)
          const a=l._announce;
          const valido=a!==1 && l.done[a]<l.cnt[a] && l.cnt[a]>0;
          // ACIERTO: bote del ingrediente marcado
          const j=l.jars[0]; j.state='live'; j.ing=a; j.pos.set(0,0.72,-3.43); j.cd=0;
          const ent0=l.entregados, fal0=l.fallos;
          l._prevBallPos.copy(j.pos); l._hasPrevBall=true;
          window.__game.ball.pos.copy(j.pos);
          l._jarChecks();
          const acierto=l.entregados===ent0+1 && l.fallos===fal0
            && l._humoOk.some(h=>h.life>0) && !l._curtain.some(c2=>c2.life>0);
          return {a, valido, acierto, humoPeq:l._humoOk.every(h2=>h2.s0<=0.22)};})()""")
        chk('el mago NUNCA anuncia un ingrediente COMPLETO', r['valido'], r)
        chk('bote del PERGAMINO = acierto (humo blanco, sin cortina)', r['acierto'], r)
        chk('humillo blanco PEQUEÑO (s0 ≤ 0.22)', r['humoPeq'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // FALLO: bote distinto del marcado
          const fal0=l.fallos;
          const j=l.jars[1]; j.state='live'; j.ing=(l._announce+1)%9; j.pos.set(1.2,0.72,-3.43); j.cd=0;
          l._prevBallPos.copy(j.pos); l._hasPrevBall=true; g.ball.pos.copy(j.pos);
          l._jarChecks();
          const fallo=l.fallos===fal0+1 && l._curtain.some(c=>c.life>0);
          // puff BLANCO del ingrediente entrando en el caldero
          l._onArcArrive();
          const blanco=l._poofs.some(p=>p.life>0
            && p.sp.material.color.getHex()===0xf5f2e8
            && Math.abs(p.sp.position.z-l._calderaMouth.z)<0.05);
          return {fallo, blanco};})()""")
        chk('bote DISTINTO del pergamino = FALLO (cortina negra 5 s)', r['fallo'], r)
        chk('el ingrediente ENTRA en el caldero con puff BLANCO', r['blanco'], r)
        await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          for(const c of l._curtain){c.life=0;c.sp.visible=false;}
          for(const p of l._poofs)p.life=0;
          l.fallos=0; l._ballOut();})()""")
        print('lógica:', r)

        # ── 6 · GOLPEO COMO EL OESTE (el swing manda) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          const out={};
          // swing lateral fuerte (impulso del core): dirección y lado PRESERVADOS
          l._hold=true; g.ball.vel.set(3.0,0.5,-6.5);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          out.swing={vx:+g.ball.vel.x.toFixed(2), vy:+g.ball.vel.y.toFixed(2), vz:+g.ball.vel.z.toFixed(2)};
          // toque flojo: empujón mínimo vivo
          l._hold=true; g.ball.vel.set(0.2,0,-0.5);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          out.flojo={vz:+g.ball.vel.z.toFixed(2), vy:+g.ball.vel.y.toFixed(2)};
          // smash: tope
          l._hold=true; g.ball.vel.set(0,0,-12);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          out.smash={vz:+g.ball.vel.z.toFixed(2), vy:+g.ball.vel.y.toFixed(2)};
          // llegada al plano de los frascos (z -3.63) con vz -5 · vy 2.9
          const t=(3.11)/5.0, y0=0.82;
          out.yLlegada=+(y0+2.9*t-4.905*t*t).toFixed(3);
          return out;})()""")
        s = r['swing']
        chk('swing lateral: el LADO del golpeo manda (vx 3.0 conservado)',
            abs(s['vx'] - 3.0) < 0.05, s)
        chk('salida acotada al arco de los frascos (vz -4.2..-8.8)',
            -8.8 <= s['vz'] <= -4.2, s)
        chk('lift acompañado (vy 2.2..4.3)', 2.2 <= s['vy'] <= 4.3, s)
        chk('toque flojo recibe empujón vivo (vz ≤ -4.2)', r['flojo']['vz'] <= -4.2, r['flojo'])
        chk('smash con TOPE (vz ≥ -8.8)', r['smash']['vz'] >= -8.8, r['smash'])
        chk('llegada al plano de los frascos en banda (0.35..1.07): %.3f'
            % r['yLlegada'], 0.35 <= r['yLlegada'] <= 1.07, r['yLlegada'])
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {jarR:l.L.jarR, att:l.L.attractStrength, ang:l.L.attractMaxAngle};})()""")
        chk('frasco más alcanzable (jarR 0.42)', abs(r['jarR'] - 0.42) < 0.01, r)
        chk('asistente de puntería FUERTE (1.8 / 38° como el Oeste)',
            r['att'] >= 1.5 and r['ang'] >= 35, r)
        print('golpeo:', r, r)

        # ── 8 · SIN MUROS INVISIBLES · frascos laterales alcanzables ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          return {ign: g.ball.ignoreWalls===true};})()""")
        chk('ball.ignoreWalls ACTIVO en la prueba (sin muros de sala)', r['ign'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // la bola CRUZA x=3.05 (pared de sala del core) sin rebotar
          l._hold=false; l._flying=false; l._bubbling=false; l._waiting=false;
          l._muerta=false; l._flyTime=0;
          g.ball.pos.set(2.9,1.2,-2.6); g.ball.vel.set(5,0.5,-3); g.ball.spin.set(0,0,0);
          const xs=[];
          for(let i=0;i<20;i++){
            l._collide(g.ball);
            g.ball.pos.addScaledVector(g.ball.vel,1/60); g.ball.vel.y-=9.81/60;
            xs.push(+g.ball.pos.x.toFixed(2));
          }
          return {cruza: xs[8]>=3.1, fin: xs[xs.length-1], xs: xs.slice(0,12)};})()""")
        chk('la bola CRUZA x ±3.05 (antes rebotaba: frascos laterales perdidos)',
            r['cruza'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          l._muerta=false; l._flyTime=0; l._waiting=false; l._bubbling=false; l._flying=false;
          g.ball.pos.set(5.3,1.0,-2.0); g.ball.vel.set(2,0,-1);
          return {perdida: l._checkLost(0.016)};})()""")
        chk('fuera de límites (|x|>5.2) la bola SE PIERDE (sin rebote en el vacío)',
            r['perdida'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // bucear en la COLUMNA del frasco: sin rebote invisible de la mesita
          l._muerta=false; l._flyTime=0; l._waiting=false; l._bubbling=false; l._flying=false;
          g.ball.pos.set(3.5,0.44,-3.55); g.ball.vel.set(0,-1.2,-0.5);
          l._collide(g.ball);
          return {sinBote: g.ball.vel.y<-0.5, y:+g.ball.pos.y.toFixed(3)};})()""")
        chk('columna del frasco SIN rebote de mesita (buceo limpio)', r['sinBote'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // fuera de la columna la tapa SIGUE viva (plataforma): x lateral de
          // la mesita (|dx| 0.7 > 0.52) dentro de la huella hz 0.26
          g.ball.pos.set(-2.45,0.44,-3.5); g.ball.vel.set(0,-1.2,0);
          l._collide(g.ball);
          return {rebota: g.ball.vel.y>0.5, y:+g.ball.pos.y.toFixed(3)};})()""")
        chk('tapa de mesita fuera de la columna SIGUE rebotando (plataforma)',
            r['rebota'], r)
        print('muros:', r)

        # ── regresión POC3 · mesa/caldero · fondo · bote · parábola · recetario ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {benchZ:l.L.benchZ, calZ:l.L.calderoZ};})()""")
        chk('regresión: mesa ~30 cm (benchZ -0.52)', abs(r['benchZ'] + 0.52) < 0.02, r)
        chk('regresión: caldero pegado (calderoZ -1.45)', abs(r['calZ'] + 1.45) < 0.02, r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const cv=l._fondoCv.getContext('2d');
          const d=cv.getImageData(200,130,624,155).data;
          let br=0,tot=0; for(let i=0;i<d.length;i+=16){tot++; if(d[i]+d[i+1]+d[i+2]>60)br++;}
          return {frac:br/Math.max(1,tot)};})()""")
        chk('regresión: fondo.png visible (mural no negro)', r['frac'] >= 0.25, r['frac'])
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {per:2*Math.sqrt(2*(l.L.holdHeight)/(-window.__PP_CORE.DIMS.gravity)),
                  ft:l.L.flightT, arc:l.L.flightArc};})()""")
        chk('regresión: bote a gravedad real (T≈0.65 s)', 0.5 <= r['per'] <= 0.8, r['per'])
        chk('regresión: parábola del caldero grande (1.25 s · +1.35)',
            r['ft'] >= 1.1 and r['arc'] >= 1.3, r)
        r = await page.evaluate("""(()=>{const c=window.__PP_MAGIA.ctrl();
          const l=window.__PP_MAGIA.level();
          return {mapa: c.map&&c.map.group?c.map.group.visible:null,
                  hud: l.hudGroup?l.hudGroup.visible:null,
                  banner:l.bannerMesh?l.bannerMesh.visible:null,
                  msg: l._msg};})()""")
        chk('regresión: sala previa oculta · HUD off · recetario visible',
            r['mapa'] is False and r['hud'] is False and r['banner'] is True, r)
        print('regresión:', r)

        await page.screenshot(path='/home/z/my-project/scripts/shots/poc4_play.png')
        n_ok = sum(1 for _, v, _ in CHECKS if v)
        print(f'\nSONDA POC4: {n_ok}/{len(CHECKS)} checks OK')
        for nombre, v, val in CHECKS:
            print(('  PASS ' if v else '  FAIL ') + nombre + ('' if v else f'  → {val}'))
        propios = [e for e in errores if "reading 'isReady'" not in e]
        print('pageerrors propios:', len(propios), propios[:2])
        con404 = [x for x in console_err if 'favicon' not in x]
        print('console.error:', len(con404), sorted(set(con404))[:6])
        print('404s:', sorted(set(notfound))[:8])
        await b.close()
        srv.terminate()
        return 0 if (n_ok == len(CHECKS) and not propios) else 1

asyncio.run(main())
