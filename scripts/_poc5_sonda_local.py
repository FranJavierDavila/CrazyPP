"""SONDA LOCAL POC5 · ronda 5 del casco sobre «LA PÓCIMA» (8 curas).

Arranca public/ en un http.server, abre game.html con Chromium (sin VR) y
conduce el campeonato de Magia hasta «LA PÓCIMA» vía window.__PP_MAGIA.
Verifica la ronda 5:
  1) DISPARO EN LA PUNTA REAL de la barita: _wandRay nace en la GARRA del
     GLB montado (extremo de la caja alineado con dir + 4 cm) y dirección =
     punta−cola; el cometa (_bolt.pos) nace EXACTAMENTE ahí (espacio rig ==
     mundo con rig en identidad); fallback _cameraRay jamás con wand montada.
  2) GOLPEO RECTO Y CONTROLABLE: attractStrength 0 (sin curvas) · la escala
     del módulo es UNIFORME (dirección vx:vy:vz PRESERVADA) · ventana
     hitVMin 4.3 / hitVMax 9.5.
  3) NÚMEROS x/N CENTRADOS SOBRE cada marco: chip oscuro con centro x≈94
     (marco 1 medido con PIL) — el centro VIEJO (137, POC4) queda limpio.
  4) FRASCOS ELEVADOS: baseY = top + jarYOff 0.30 → el cristal (base −0.255)
     APOYA sobre la tapa dibujada (≥ top+0.02).
  5) HUMILLO BLANCO REALISTA: _humoOk con la textura de nubes _texPuf (34
     blobs), turbulencia/giro, y puff blanco en la boca del caldero.
  6) NIEBLA VERDOSA del fallo: 16 volutas _texPuf pegadas a la cara (el
     grupo copia la pose de la cámara), velo poco visible → espesa 0.97 →
     disipa; sin cortina negra.
  7) LÓCICA: _spawnJar SOLO trae ingredientes PENDIENTES de la receta.
  8) COMPLETADO DESAPARECE: al llegar x/N sus frascos vivos pasan a 'out'.
Regresión POC4 (wizard muro −7.42 · recetario 2.42 · manos · sin crono
duplicado · ignoreWalls · cruza x±3.05 · jarR 0.42) incluida.
Cero pageerrors propios = PASS.

NOTA headless: el RAF con swiftshader va lento → ventanas amplias y
comprobaciones con magnitudes de JUEGO (fórmulas/config), no de pared.
"""
import asyncio
import subprocess
import time

from playwright.async_api import async_playwright

RAIZ = '/home/z/my-project/work/CrazyPP/public'
PORT = 8081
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
            await page.screenshot(path='/home/z/my-project/scripts/shots/poc5_fallo.png')
            await b.close()
            srv.terminate()
            return 1
        await asyncio.sleep(1.0)

        CHECKS = []

        def chk(nombre, valor, diag=None):
            CHECKS.append((nombre, bool(valor), diag))

        # ── 1 · DISPARO EN LA PUNTA REAL DE LA BARITA ──
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._wandSync();
          if (!l._wandInHand) return {montada:false};
          const w=l._wandInHand, root=w.root, gm=w.mount;
          // pose ARBITRARIA en la MONTURA (como el mando en VR): el root
          // conserva SU rotación de encaje — la verificación sale con cualquier
          // pose del controlador
          gm.position.set(-0.42, 1.13, -0.66);
          gm.rotation.set(0.4, 1.1, -0.7);
          root.updateMatrixWorld(true);
          const ray=l._wandRay();
          return {montada:true, ray:{px:+ray.pos.x.toFixed(4), py:+ray.pos.y.toFixed(4), pz:+ray.pos.z.toFixed(4),
                     dx:+ray.dir.x.toFixed(4), dy:+ray.dir.y.toFixed(4), dz:+ray.dir.z.toFixed(4)},
                     tipL:+(w.tipL||0).toFixed(4), tailL:+(w.tailL||0).toFixed(4)};})()""")
        if not r.get('montada'):
            chk('barita REAL montada (GLB cargado)', False, r)
        else:
            chk('barita REAL montada (GLB cargado)', True, r)
            chk('tipL/tailL REALES del GLB en unidades locales (suman el eje largo 1.586)',
                r['tipL'] > 0.5 and r['tailL'] > 0.5 and
                abs(r['tipL'] + r['tailL'] - 1.586) < 0.02, r)
            # comparación INDEPENDIENTE con la GEOMETRÍA REAL (vértices del GLB,
            # no cajas): punta = vértice del mallado más lejano a lo largo de
            # ray.dir; el rayo debe nacer ~4 cm más allá de ese vértice
            r4 = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
              const w=l._wandInHand, root=w.root, ray=l._wandRay();
              root.updateMatrixWorld(true);
              const V=new (g.ball.pos.constructor)();
              let mn=1e9, mx=-1e9, tip=null;
              root.traverse(o=>{
                if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
                const pos=o.geometry.attributes.position;
                for (let i=0;i<pos.count;i++){
                  V.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
                  const d=V.x*ray.dir.x+V.y*ray.dir.y+V.z*ray.dir.z;
                  if(d>mx){mx=d; tip={x:V.x,y:V.y,z:V.z};}
                  if(d<mn)mn=d;
                }
              });
              const dx=ray.pos.x-tip.x, dy=ray.pos.y-tip.y, dz=ray.pos.z-tip.z;
              return {dist:+Math.sqrt(dx*dx+dy*dy+dz*dz).toFixed(4),
                rango:+(mx-mn).toFixed(4), tipL:w.tipL};})()""")
            chk('rayo nace EN LA GARRA (≤ 6 cm del vértice real más lejano)',
                r4['dist'] <= 0.06, r4)
            chk('dir = EJE REAL de la varita (rango de vértices sobre dir ≈ 0.36)',
                abs(r4['rango'] - 0.36) < 0.015, r4['rango'])
        # cometa nace EXACTAMENTE en el rayo (espacio rig == mundo con rig identidad)
        r6 = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          const ray=l._wandRay();
          l._wandCd=0; l._wandShot();
          const b=l._bolt;
          const d=b.pos.distanceTo(ray.pos);
          return {d:+d.toFixed(5), rig:{x:+g.rig.position.x.toFixed(3), y:+g.rig.position.y.toFixed(3), z:+g.rig.position.z.toFixed(3)},
            modo:b.mode};})()""")
        chk('rig en IDENTIDAD (cancha) — el mundo del juego es rig-local', 
            abs(r6['rig']['x']) < 1e-4 and abs(r6['rig']['y']) < 1e-4 and abs(r6['rig']['z']) < 1e-4, r6['rig'])
        chk('el COMETA nace EN EL RAYO (bolt.pos == ray.pos, < 1 cm)',
            r6['d'] < 0.01 and r6['modo'] == 1, r6)
        # rig DESPLAZADO: la conversión a espacio rig mantiene el disparo pegado a la garra
        r7 = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._bolt.mode=0;
          const saved=g.rig.position.clone();
          g.rig.position.set(0, 0, 2.3);          // como en el HALL (cz+2.3)
          g.rig.updateMatrixWorld(true);
          const w=l._wandInHand, root=w.root;
          root.updateMatrixWorld(true);
          const ax=w.axis===undefined?2:w.axis, sg=w.sign===undefined?-1:w.sign;
          const tipLocal=new (root.children[0].position.constructor)(
            ax===0? sg*w.tipL:0, ax===1? sg*w.tipL:0, ax===2? sg*w.tipL:0);
          const ray=l._wandRay();
          const rigInv=g.rig.matrixWorld.clone().invert();
          const tipRig=root.localToWorld(tipLocal).applyMatrix4(rigInv);
          const d=ray.pos.distanceTo(tipRig);
          g.rig.position.copy(saved); g.rig.updateMatrixWorld(true);
          l._bolt.mode=0;
          return {d:+d.toFixed(4)};})()""")
        chk('con rig DESPLAZADO (hall) el rayo sigue en la garra EN ESPACIO RIG (≈ garra + 4 cm)',
            0.03 <= r7['d'] <= 0.05, r7)
        # restaurar: pose neutra de la montura + remonte limpio de la barita
        await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          const gm=l._wandInHand?l._wandInHand.mount:g.gunMounts[1-g.paddleHand];
          if (gm) { gm.position.set(0,0,0); gm.rotation.set(0,0,0); }
          l._wandMount(false); l._wandRetryT=0; l._wandSync();
          l._bolt.mode=0; if(l._boltGrp) l._boltGrp.visible=false;})()""")
        print('barita:', r, r4, r6, r7)

        # ── 2 · GOLPEO RECTO Y CONTROLABLE (el swing manda el 100%) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          const out={};
          l._hold=true; g.ball.vel.set(3.0,0.5,-6.5);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          const v=g.ball.vel, s=v.length();
          out.swing={vx:+v.x.toFixed(3), vy:+v.y.toFixed(3), vz:+v.z.toFixed(3), s:+s.toFixed(3),
            rx:+(v.x/v.z).toFixed(4), ry:+(v.y/v.z).toFixed(4)};
          l._hold=true; g.ball.vel.set(0.2,0,-0.5);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          const f=g.ball.vel; out.flojo={s:+f.length().toFixed(3), rx:+(f.x/f.z).toFixed(4)};
          l._hold=true; g.ball.vel.set(0,0,-12);
          l._holdStep(0.016,[],[{type:'paddle'}]);
          out.smash={s:+g.ball.vel.length().toFixed(3)};
          out.att=l.L.attractStrength; out.vmin=l.L.hitVMin; out.vmax=l.L.hitVMax;
          return out;})()""")
        s = r['swing']
        chk('attractStrength 0 (FUERA las trayectorias curvas)', r['att'] == 0, r['att'])
        chk('swing lateral: DIRECCIÓN PRESERVADA (vx/vz exacto 3.0/-6.5)',
            abs(s['rx'] - (3.0 / -6.5)) < 0.01, s)
        chk('swing lateral: DIRECCIÓN PRESERVADA (vy/vz exacto 0.5/-6.5)',
            abs(s['ry'] - (0.5 / -6.5)) < 0.01, s)
        chk('módulo dentro de la ventana (4.3..9.5)', 4.3 <= s['s'] <= 9.5, s)
        chk('toque flojo: escala UNIFORME a 4.3 (dirección intacta)',
            abs(r['flojo']['s'] - 4.3) < 0.05 and abs(r['flojo']['rx'] - (0.2 / -0.5)) < 0.01,
            r['flojo'])
        chk('smash con TOPE UNIFORME (9.5)', abs(r['smash']['s'] - 9.5) < 0.05, r['smash'])
        print('golpeo:', r)

        # ── 3 · NÚMEROS x/N CENTRADOS SOBRE CADA MARCO ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          l.cnt=[1,2,1,0,2,1,0,3,2]; l.done=[1,0,0,0,1,0,0,1,0];
          l._bannerDirty=true; l._paintBanner();
          const c=l.bannerCv.getContext('2d');
          // centróide del CHIP oscuro alrededor del marco 1 (centro real x 94)
          const zona=(x0,x1)=>{const d=c.getImageData(x0,205,x1-x0,34).data;
            let n=0,sx=0;
            for(let y=0;y<34;y+=2)for(let x=0;x<x1-x0;x+=2){
              const i=(y*(x1-x0)+x)*4;
              if(d[i+3]>60&&d[i]+d[i+1]+d[i+2]<200){n++;sx+=x;}}
            return {n, cx:n? sx/n + x0 : -1};};
          const nuevo=zona(60,130);      // alrededor de 94
          const viejo=zona(105,175);     // alrededor de 137 (posición POC4)
          return {nuevo, viejo};})()""")
        chk('chip del contador CENTRADO en el marco real (centroide ≈ 94±8)',
            abs(r['nuevo']['cx'] - 94) <= 8, r['nuevo'])
        # la posición VIEJA POC4 (texto centrado en x 137, y ~160) debe quedar
        # VACÍA: banda y 148..174 (encima de los marcos, y 176) donde el texto
        # antiguo se veía — sin chip nuevo ni texto
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const c=l.bannerCv.getContext('2d');
          const d=c.getImageData(117,148,40,26).data; let n=0;
          for(let i=0;i<d.length;i+=4) if(d[i+3]>120&&d[i]+d[i+1]+d[i+2]<210) n++;
          return {n};})()""")
        chk('posición VIEJA POC4 (texto y 160 · centro 137) SIN contadores',
            r['n'] < 12, r['n'])
        # el chip cae DENTRO del marco vertical (y 176..267 del canvas)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          const c=l.bannerCv.getContext('2d');
          const d=c.getImageData(70,176,50,95).data; let n=0;
          for(let i=0;i<d.length;i+=8) if(d[i+3]>60&&d[i]+d[i+1]+d[i+2]<200) n++;
          return {n, dentro:n>40};})()""")
        chk('contador DENTRO del marco (y 176..267, «colocados sobre los ingredientes»)',
            r['dentro'], r)
        print('contadores:', r)

        # ── 4 · FRASCOS ELEVADOS (sin hundirse en la mesita) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          l.cnt=[3,0,0,0,0,0,0,0,0]; l.done=[0,0,0,0,0,0,0,0,0];
          l._announce=0;
          for(const m of l.mesas) m.occupied=false;
          for(const j of l.jars){j.state='dead'; j.grp.visible=false; if(j.mesa){j.mesa.occupied=false; j.mesa=null;}}
          const okSpawn=l._spawnJar();
          const j=l.jars.find(q=>q.state!=='dead');
          const top=l.L.mesaTopY;
          return {okSpawn, baseY:j?+j.baseY.toFixed(3):null, top,
            off:j?+(j.baseY-top).toFixed(3):null,
            grpY:j?+j.grp.position.y.toFixed(3):null,
            cristalBottom:j?+(j.baseY-0.255).toFixed(3):null,
            jarYOff:l.L.jarYOff};})()""")
        chk('frasco spawn OK', r['okSpawn'], r)
        chk('jarYOff 0.30 (más elevado, antes 0.23)', abs(r['jarYOff'] - 0.30) < 0.01, r['jarYOff'])
        chk('baseY = top + 0.30', abs(r['off'] - 0.30) < 0.005, r)
        chk('el CRISTAL apoya sobre la tapa dibujada (bottom ≥ top + 0.02)',
            r['cristalBottom'] >= r['top'] + 0.02, r)
        print('frascos:', r)

        # ── 5 · HUMILLO BLANCO REALISTA ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          const j=l.jars[0]; j.state='live'; j.ing=l._announce; j.pos.set(0.9,0.75,-3.4); j.cd=0;
          j.mesa=null;
          l._rompeFrasco(j,false);
          const activos=l._humoOk.filter(h=>h.life>0);
          const puf=activos.length>0 && activos[0].sp.material.map === l._pufTex;
          return {n:activos.length, texturaPuf:puf, pufTex:!!l._pufTex};})()""")
        chk('humillo blanco con VOLUTAS (≥6 activas)', r['n'] >= 6, r)
        chk('textura de NUBES fractal (_texPuf, no el halo liso)', r['texturaPuf'] and r['pufTex'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          for(const h of l._humoOk){h.life=0; h.sp.visible=false;}
          l._onArcArrive();
          const act=l._humoOk.filter(h=>h.life>0);
          const cerca=act.some(h=>h.sp.position.distanceTo(l._calderaMouth)<0.3);
          return {n:act.length, cerca};})()""")
        chk('el ingrediente entra en el caldero con humillo blanco (puff en la boca)',
            r['n'] >= 6 and r['cerca'], r)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          // animación: turbulencia + campana de opacidad
          const h=l._humoOk.find(q=>q.life>0);
          const op0=h.sp.material.opacity;
          h.life=Math.max(0.05,h.T*0.5);
          l._fxStepExtra(0.016);
          const giro=Math.abs(h.sp.material.rotation)>0;
          return {op0:+op0.toFixed(3), opMed:+h.sp.material.opacity.toFixed(3), giro};})()""")
        chk('volutas ANIMADAS (giro + opacidad en campana > 0.3 a mitad de vida)',
            r['giro'] and r['opMed'] > 0.3, r)
        print('humo blanco:', r)

        # ── 6 · NIEBLA VERDOSA del fallo (velo pegado a la cara) ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          for(const h of l._humoOk){h.life=0; h.sp.visible=false;}
          const fal0=l.fallos;
          const j=l.jars[1]; j.state='live'; j.ing=(l._announce+1)%9; j.pos.set(1.2,0.75,-3.4); j.cd=0;
          j.mesa=null;
          l._prevBallPos.copy(j.pos); l._hasPrevBall=true; g.ball.pos.copy(j.pos);
          l._jarChecks();
          const fallo=l.fallos===fal0+1;
          const on=l._nieblaGrp.visible && l._niebla.filter(n=>n.sp.visible).length>=16;
          // camina el tiempo: velo poco visible → espeso → disipa
          const g2=g.camera.position;
          const pasos=(s)=>{for(let i=0;i<s;i++) l._nieblaStep(1/60);};
          pasos(40);                                  // 0.67 s
          const opPrimeras=l._niebla.slice(0,4).map(n=>+n.sp.material.opacity.toFixed(2));
          const pegada=Math.abs(l._nieblaGrp.position.x-g2.x)<0.01
            && Math.abs(l._nieblaGrp.position.y-g2.y)<0.01;
          pasos(220);                                 // +3.67 s → 4.33 s (densidad plena)
          const ops=l._niebla.slice(0,8).map(n=>n.sp.material.opacity);
          const opEspesa=+(ops.reduce((a,b)=>a+b,0)/ops.length).toFixed(3);
          const opMax=+Math.max(...ops).toFixed(3);
          pasos(240);                                 // +4.0 s → 8.33 s (disipada)
          const vivos=l._niebla.filter(n=>n.life>0).length;
          const verdesOk=l._niebla.slice(0,4).every(n=>{const h=n.sp.material.color.getHex();
            return h>=0x270000 && h<=0x557a4e && ((h>>8)&0xff) > (h&0xff);});
          const prinOk=l._niebla.slice(0,4).every(n=>n.sp.material.opacity<0.45);
          return {fallo, on, pegada, prinOk, opPrimeras, opEspesa, opMax, vivos, verdesOk,
            verdes:l._niebla.slice(0,4).map(n=>n.sp.material.color.getHex())};})()""")
        chk('bote DISTINTO del pergamino = FALLO', r['fallo'], r)
        chk('NIEBLA ENCENDIDA (16 volutas _texPuf)', r['on'], r)
        chk('pegada A LA CARA (el grupo sigue a la cámara)', r['pegada'], r)
        chk('VERDOSA (paleta verde pócima)', r['verdesOk'], r['verdes'])
        chk('AL PRINCIPIO poco visible (op < 0.45 a los 0.7 s)',
            r['prinOk'], r['opPrimeras'])
        chk('SE ESPESA hasta casi no dejar ver (media > 0.7 · máx > 0.9 a los 4.3 s)',
            r['opEspesa'] > 0.7 and r['opMax'] > 0.9, r)
        chk('SE DISIPA (sin volutas vivas tras 8.3 s)', r['vivos'] == 0, r['vivos'])
        await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          for(const n of l._niebla){n.life=0;n.sp.visible=false;n.sp.material.opacity=0;}
          l._nieblaGrp.visible=false; l.fallos=0; l._ballOut();})()""")
        print('niebla:', r)

        # ── 7 · LÓGICA: frascos SOLO con ingredientes PENDIENTES ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // receta: ing0 pendiente (2), ing1 completo, ing4 pendiente (1); el resto FUERA de receta
          l.cnt=[2,1,1,0,1,0,0,0,0]; l.done=[1,1,0,0,0,0,0,0,0];
          l._anuncia();
          const a=l._announce;
          const pergaminoValido=a!==1 && l.cnt[a]>0 && l.done[a]<l.cnt[a];
          for(const m of l.mesas) m.occupied=false;
          for(const j of l.jars){j.state='dead'; j.grp.visible=false; if(j.mesa){j.mesa.occupied=false; j.mesa=null;}}
          const vistos=new Set(); let ok=true;
          for(let i=0;i<60;i++){
            for(const jj of l.jars){jj.state='dead'; jj.grp.visible=false; if(jj.mesa){jj.mesa.occupied=false; jj.mesa=null;}}
            if(!l._spawnJar()) continue;
            const jj=l.jars.find(q=>q.state!=='dead');
            vistos.add(jj.ing);
            if(!(l.cnt[jj.ing]>0 && l.done[jj.ing]<l.cnt[jj.ing])) ok=false;
          }
          return {a, pergaminoValido, ok, vistos:[...vistos].sort()};})()""")
        chk('el pergamino NUNCA marca un ingrediente completo', r['pergaminoValido'], r)
        chk('60 spawns: TODOS los frascos con ingredientes PENDIENTES (sin fuera-de-receta ni completos)',
            r['ok'] and len(r['vistos']) >= 1, r)
        # ACIERTO: el bote del pergamino cuenta en el marcador
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          const a=l._announce;
          const ent0=l.entregados, sc0=l.score, fal0=l.fallos;
          const j=l.jars[0]; j.state='live'; j.ing=a; j.pos.set(0,0.75,-3.4); j.cd=0; j.mesa=null;
          l._prevBallPos.copy(j.pos); l._hasPrevBall=true; g.ball.pos.copy(j.pos);
          l._jarChecks();
          return {a, acierto:l.entregados===ent0+1, score:+l.score-sc0, sinFallo:l.fallos===fal0,
            done:+l.done[a]};})()""")
        chk('romper el bote DEL PERGAMINO = ACIERTO que CUENTA (marcador +1 · sin fallo)',
            r['acierto'] and r['score'] > 0 and r['sinFallo'], r)
        print('lógica:', r)

        # ── 8 · COMPLETADO DESAPARECE PARA SIEMPRE ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          // ing0 a punto de completarse: cnt 2, done 1 → al acertar el 2º,
          // CUALQUIER frasco vivo con ing0 se desvanece
          l.cnt[0]=2; l.done[0]=1; l._announce=0;
          for(const m of l.mesas) m.occupied=false;
          for(const j of l.jars){j.state='dead'; j.grp.visible=false; if(j.mesa){j.mesa.occupied=false; j.mesa=null;}}
          l._spawnJar();
          const a=l.jars[0], b=l.jars[1];
          a.state='live'; a.ing=0; a.pos.set(0,0.75,-3.4); a.cd=0; a.mesa=null;
          b.state='live'; b.ing=0; b.pos.set(1.4,0.75,-3.4); b.cd=0; b.mesa=null;
          l._prevBallPos.copy(a.pos); l._hasPrevBall=true; g.ball.pos.copy(a.pos);
          l._jarChecks();                        // rompe el primero → done[0]=2=cnt
          const completo=l.done[0]>=l.cnt[0];
          const bFuera=b.state==='out';
          // y NUNCA vuelve a spawnear
          let nunca=true;
          for(let i=0;i<40;i++){
            for(const jj of l.jars){jj.state='dead'; jj.grp.visible=false; if(jj.mesa){jj.mesa.occupied=false; jj.mesa=null;}}
            if(!l._spawnJar()) continue;
            const jj=l.jars.find(q=>q.state!=='dead');
            if(jj.ing===0 && l.done[0]>=l.cnt[0]) nunca=false;
          }
          return {completo, bFuera, nunca};})()""")
        chk('al COMPLETAR x/N, sus frascos vivos se desvanecen al instante',
            r['completo'] and r['bFuera'], r)
        chk('el completado NUNCA vuelve a aparecer en frascos', r['nunca'], r)
        print('completados:', r)

        # ── regresión POC4 · wizard muro · recetario · manos · sin crono · muros ──
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level(); const g=window.__game;
          const w=l.wizPlane;
          return {wz:+w.position.z.toFixed(2), wy:+w.position.y.toFixed(2),
            by:+l.bannerMesh.position.y.toFixed(2),
            jarR:l.L.jarR, ign:g.ball.ignoreWalls===true,
            crono:(typeof l.cronoMesh!=='undefined')||(typeof l.cronoCv!=='undefined'),
            benchZ:l.L.benchZ};})()""")
        chk('regresión: wizard EN EL MURO (z -7.42)', abs(r['wz'] + 7.42) < 0.1, r)
        chk('regresión: recetario y 2.42 (reloj único)', abs(r['by'] - 2.42) < 0.02, r)
        chk('regresión: SIN crono duplicado', r['crono'] is False, r)
        chk('regresión: jarR 0.42 · ignoreWalls (frascos laterales alcanzables)',
            abs(r['jarR'] - 0.42) < 0.01 and r['ign'], r)
        chk('regresión: mesa cerca (benchZ -0.52)', abs(r['benchZ'] + 0.52) < 0.02, r)
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._wandSync();
          const fh=1-g.paddleHand;
          const m0=l._wandInHand?l._wandInHand.mount:null;
          return {wandIn:!!l._wandInHand, ok:m0===g.gunMounts[fh]};})()""")
        chk('regresión: barita en la MANO LIBRE', r['wandIn'] and r['ok'], r)
        r = await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          // cambio de mano → recolocación instantánea
          const antes=l._wandInHand?l._wandInHand.mount:null;
          g.setPaddleHand(1); l._wandSync();
          const fh=1-g.paddleHand;
          const ok=l._wandInHand&&l._wandInHand.mount===g.gunMounts[fh]&&l._wandInHand.mount!==antes;
          g.setPaddleHand(0); l._wandSync();
          const fh2=1-g.paddleHand;
          const ok2=l._wandInHand&&l._wandInHand.mount===g.gunMounts[fh2];
          return {ok, ok2};})()""")
        chk('regresión: al cambiar la pala la barita SE RECOLOCA (ida y vuelta)',
            r['ok'] and r['ok2'], r)
        # disparo al muro con root FALSO (el flujo completo: cometa → impacto → alcanzado)
        await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l._savedBpos=l.bannerMesh.position.clone();
          l._savedWand=l._wandInHand;
          l.bannerMesh.position.set(0,1.2,-1.5);
          l._wandInHand={root:l.bannerMesh, mount:g.gunMounts[1-g.paddleHand]};
          l._wandCd=0; l._wandShot();})()""")
        await asyncio.sleep(0.05)
        r = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
          return {mode:l._bolt.mode, hit:l._bolt.hit,
                  tz:+l._bolt.target.z.toFixed(2)};})()""")
        chk('cometa en vuelo hacia el MURO (hit=true)', r['mode'] == 1 and r['hit'], r)
        chk('objetivo en el plano del wizard (z -7.40)', abs(r['tz'] + 7.40) < 0.05, r)
        fin = asyncio.get_event_loop().time() + 14
        imp = None
        while asyncio.get_event_loop().time() < fin:
            imp = await page.evaluate("""(()=>{const l=window.__PP_MAGIA.level();
              return {mode:l._bolt.mode, ring:l._wandRing.life>0,
                sparks:l._wandSparks.some(s=>s.life>0),
                alcanzado:l._wizHitT>0};})()""")
            if imp['mode'] == 2 and imp['alcanzado']:
                break
            await asyncio.sleep(0.06)
        chk('IMPACTO en el muro: anillo + chispas + wizard_alcanzado',
            imp and imp['ring'] and imp['sparks'] and imp['alcanzado'], imp)
        await page.evaluate("""(()=>{const g=window.__game, l=window.__PP_MAGIA.level();
          l.bannerMesh.position.copy(l._savedBpos); l._savedBpos=null;
          l._wandInHand=l._savedWand; l._savedWand=null; l._wandSync();
          l._bolt.mode=0; if(l._boltGrp) l._boltGrp.visible=false;
          l._wizHitT=0; l.wizMat.map=window.__PP_MAGIA.assets.tex.wizRec;})()""")
        print('regresión:', r, imp)

        await page.screenshot(path='/home/z/my-project/scripts/shots/poc5_play.png')
        n_ok = sum(1 for _, v, _ in CHECKS if v)
        print(f'\nSONDA POC5: {n_ok}/{len(CHECKS)} checks OK')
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
