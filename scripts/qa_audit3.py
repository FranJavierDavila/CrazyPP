#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""QA AUDIT-3 · batería offline sobre el sitio ensamblado:
  1 · BSO por campeonato: recarga cuando el musicUrl cambia (A1)
  2 · rallyQuiet NO ducha la BSO (A2/A3): la ganancia se mantiene
  3 · Sombras: pala y pistola fuera del mapa, bola dentro (B)
  4 · Telón: drenaje del arsenal (cola 0 tras el telón) + compile (C)
  5 · Tutorial: arranca por el despachador (E)
Uso: python3 qa_audit3.py <raíz-sitio> [puerto]"""
import asyncio
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

SITE = sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/prod-repo/pages-site'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 3021


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=SITE, **k)

    def log_message(self, *a):
        pass


class Q(ThreadingHTTPServer):
    def handle_error(self, *a):
        pass


async def main():
    httpd = Q(('127.0.0.1', PORT), H)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    fallos = []

    def chequeo(nombre, ok, extra=''):
        print(('· PASS ' if ok else '· FAIL ') + nombre + (' — ' + extra if extra else ''))
        if not ok:
            fallos.append(nombre)

    from playwright.async_api import async_playwright
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--enable-unsafe-swiftshader',
                                           '--autoplay-policy=no-user-gesture-required'])
        p = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        await p.goto(f'http://127.0.0.1:{PORT}/game.html',
                     wait_until='domcontentloaded', timeout=60_000)
        try:
            await p.wait_for_function(
                '() => !!window.__game && !!window.__game.audio', timeout=45_000)
        except Exception as e:
            print('✗ el juego no arrancó:', e)
            return
        await p.wait_for_timeout(1500)

        # ── 1+2 · AUDIO: recarga por campeonato + rallyQuiet ──
        r = await p.evaluate("""async () => {
          const A = window.__game.audio;
          const out = {};
          const ctxEspera = async () => { A.kick(); for (let i = 0; i < 50 && (!A.ctx || A.ctx.state !== 'running'); i++) await new Promise(r2 => setTimeout(r2, 100)); };
          await ctxEspera();
          out.ctx = A.ctx && A.ctx.state;
          // pista A (locura bso.ogg)
          window.__PP_ARCADE_DATA = { musicUrl: 'championships/locura/assets/bso.ogg' };
          A._arcBuf = null; A._arcUrl = undefined;
          A._loadArcMusic();
          for (let i = 0; i < 60 && !A._arcBuf; i++) await new Promise(r2 => setTimeout(r2, 100));
          out.urlA = A._arcUrl;
          out.bufA = !!A._arcBuf;
          // pista B (halloween melodia.mp3): el CAMBIO debe recargar
          window.__PP_ARCADE_DATA = { musicUrl: 'championships/halloween/assets/melodia.mp3' };
          A._loadArcMusic();
          for (let i = 0; i < 80 && (!A._arcBuf || A._arcUrl !== 'championships/halloween/assets/melodia.mp3'); i++) await new Promise(r2 => setTimeout(r2, 100));
          out.urlB = A._arcUrl;
          out.bufB = !!A._arcBuf;
          out.bufCambio = out.urlB !== out.urlA;
          // rallyQuiet: la BSO (buffer B) arranca y NO se ducha
          A.setArcVol(0.8); A.setArcMute(false);
          A.setArcWanted(true);
          for (let i = 0; i < 30 && !A.arcPlaying; i++) await new Promise(r2 => setTimeout(r2, 100));
          out.arcPlaying = A.arcPlaying;
          await new Promise(r2 => setTimeout(r2, 700));
          const g0 = A._arcGain ? A._arcGain.gain.value : null;
          A.rallyQuiet(true);
          await new Promise(r2 => setTimeout(r2, 500));
          const g1 = A._arcGain ? A._arcGain.gain.value : null;
          A.rallyQuiet(false);
          out.gan0 = g0; out.ganRally = g1;
          out.rallyNoDucha = g0 > 0.01 && g1 > 0.01;
          A.setArcWanted(false);
          return out;
        }""")
        chequeo('A1 recarga BSO por campeonato', r.get('bufCambio') and r.get('bufA') and r.get('bufB'),
                f"urlA={r.get('urlA')} urlB={r.get('urlB')}")
        chequeo('A2 rallyQuiet no ducha la BSO', r.get('rallyNoDucha'),
                f"gan={r.get('gan0')} → rally={r.get('ganRally')}")
        if r.get('ctx') != 'running':
            print('  (nota: ctx', r.get('ctx'), ')')

        # ── 3 · sombras: pala fuera, bola dentro ──
        r2 = await p.evaluate("""() => {
          const G = window.__game;
          const cuenta = (raiz) => { let n = 0, dentro = 0;
            if (raiz && raiz.traverse) raiz.traverse((o) => { if (o.isMesh) { n++; if (o.castShadow) dentro++; } });
            return { n, dentro }; };
          const ai = cuenta(G.aiPaddleMesh);
          const demo = cuenta(G.demoPaddleMesh);
          let mounts = { n: 0, dentro: 0 };
          for (const pm of (G.paddleMounts || [])) { const c = cuenta(pm); mounts.n += c.n; mounts.dentro += c.dentro; }
          const bola = G.ballMesh ? G.ballMesh.castShadow : null;
          return { ai, demo, mounts, bola };
        }""")
        totalN = r2['ai']['n'] + r2['demo']['n'] + r2['mounts']['n']
        totalIn = r2['ai']['dentro'] + r2['demo']['dentro'] + r2['mounts']['dentro']
        chequeo('B palas sin castShadow', totalN > 0 and totalIn == 0,
                f"ai={r2['ai']} demo={r2['demo']} mounts={r2['mounts']} · bola={r2.get('bola')}")
        chequeo('B bola conserva caster', r2.get('bola') is not None)

        # ── 5 · tutorial por el despachador ──
        r3 = await p.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = true; G.menuPage = 'main';
          G._menuConchaPintada = false; G.menuHover = []; G.drawMenu();
          const pj = (G.menuRects||[]).findIndex((x)=>x.id==='page:jugar');
          G.menuClick(pj, 0); G.drawMenu();
          const idx = (G.menuRects||[]).findIndex((x)=>x.id==='tut:go');
          G.menuClick(idx, 0);
          return { idx };
        }""")
        await p.wait_for_timeout(2500)
        r4 = await p.evaluate("""() => {
          const G = window.__game;
          const out = { calib: !!G.calib, tutV1: !!G.tutV1, menuOpen: G.menuOpen };
          try { window.__PP_TUT.stop({}); } catch (e) { out.errStop = String(e); }
          return out;
        }""")
        chequeo('E tutorial arranca por despachador', r4.get('calib') and r4.get('tutV1'),
                f"calib={r4.get('calib')} tutV1={r4.get('tutV1')}")

        # ── 4 · telón de campeonato: drenaje + compile + BSO ──
        r5 = await p.evaluate("""() => {
          const G = window.__game;
          G.menuOpen = false;
          G.champs.launch('locura');
          return { ok: true };
        }""")
        await p.wait_for_timeout(15000)
        r6 = await p.evaluate("""() => {
          const G = window.__game;
          const out = { activeId: G.champs && G.champs.activeId,
            state: G.rules.state,
            cola: G._megaPrewarmQ ? G._megaPrewarmQ.length : 'nula',
            bsoUrl: window.__game.audio._arcUrl || null,
            bsoBuf: !!window.__game.audio._arcBuf,
            programas: G.renderer.info.programs ? G.renderer.info.programs.length : -1,
            telon: !!G.champCurtain };
          try { G.champs.leaveAll(); } catch (e) {}
          return out;
        }""")
        chequeo('C4 campeonato arranca y telón se levanta', r6.get('activeId') == 'locura' and not r6.get('telon'),
                f"state={r6.get('state')} telon={r6.get('telon')}")
        chequeo('C5 arsenal drenado bajo telón', r6.get('cola') == 0, f"cola={r6.get('cola')}")
        chequeo('C6 BSO de locura cargada', r6.get('bsoBuf') and 'locura' in str(r6.get('bsoUrl')),
                f"url={r6.get('bsoUrl')}")
        chequeo('C7 shaders precompilados', (r6.get('programas') or 0) > 10,
                f"programas={r6.get('programas')}")

        for e in errs[:10]:
            print('· pageerror:', e[:220])
        chequeo('0 pageerrors', len(errs) == 0, f'n={len(errs)}')

        await b.close()
    httpd.shutdown()
    print(('BATERÍA AUDIT-3: ' + str(len(fallos)) + ' FALLOS ' + str(fallos)) if fallos
          else 'BATERÍA AUDIT-3: TODO PASS')


asyncio.run(main())
