#!/usr/bin/env python3
"""SONDA AUDITORA r257 · AUDITORÍA DE RENDER (fase FLUID4).

Mide en una partida real simulada (headless, WebGL real del navegador):
  1 · draw calls + triángulos por frame (renderer.info.render) — con el
      pass de sombras ACTIVO y con el mapa FUERA (la diferencia = su coste).
  2 · cuántas CanvasTexture quedan marcadas needsUpdate al final del frame
      (las superficies 2D que repintaron) — con sus nombres/tamaños.
  3 · luces activas, meshes visibles/total, transparentes visibles (overdraw).
  4 · el estado del gobernador (escala/fovea/rate) y del mapa de sombras.

Uso: python3 scripts/probe_audit_r257.py  (dev :3000)
"""
import asyncio
import sys

from playwright.async_api import async_playwright

ok_n = [0]
fail_n = [0]


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


AUDIT_JS = """() => new Promise((res) => {
  const G = window.__game;
  const R = G.renderer;
  // forzar rally con saque del jugador (patrón qa_r119)
  try {
    G.rules.state = 'rally';
    G.rules.server = 'player';
    if (G.doblesActivo !== undefined) G.doblesActivo = false;
  } catch (e) { return res({ err: 'rally: ' + e }); }
  const captura = () => {
    const info = R.info.render;
    const texVivas = [];
    G.scene.traverse((o) => {
      if (!o.material || !o.visible) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mt of mats) {
        if (!mt) continue;
        const mp = mt.map;
        if (mp && mp.isCanvasTexture && mp.needsUpdate) {
          texVivas.push({ nombre: (mp.image && mp.image.id) || 'cv',
            w: mp.image && mp.image.width, h: mp.image && mp.image.height,
            mesh: (o.name || '').slice(0, 40) });
        }
      }
    });
    let visibles = 0, totales = 0, transp = 0, luces = 0;
    G.scene.traverse((o) => {
      totales++;
      if (o.isLight) luces++;
      if (!o.visible) return;
      visibles++;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mt of mats) if (mt && mt.transparent) { transp++; break; }
    });
    return { calls: info.calls, tris: info.triangles,
      sombras: R.shadowMap.enabled, bola: G.ballMesh ? G.ballMesh.castShadow : null,
      texVivas: texVivas.slice(0, 12), nTexVivas: texVivas.length,
      visibles, totales, transp, luces,
      perf: G.perf ? { scale: G.perf.scale, fovea: G.perf.fovea,
        rate: G.perf.rate, maxF: G.perf.maxFluidez } : null };
  };
  // dejar el loop correr 1,5 s (~90 frames) para estabilizar
  setTimeout(() => res(captura()), 1500);
})"""


async def main():
    errs = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*', lambda route: route.abort())
        await page.goto('http://localhost:3000/game.html', wait_until='load',
                        timeout=60000)

        async def espera_y_ejecuta(js, intentos=4):
            """El juego puede recargar la página (SW/contexto nuevo): re-anclar
            a __game y reintentar el evaluate tras cada recarga."""
            for _ in range(intentos):
                try:
                    await page.wait_for_function(
                        '() => !!window.__game && !!window.__game.ballMesh',
                        timeout=45000)
                    return await page.evaluate(js)
                except Exception as ex:
                    if 'destroyed' in str(ex) or 'navigation' in str(ex):
                        await page.wait_for_timeout(2500)
                        continue
                    raise
            return {}
        try:
            await page.wait_for_function(
                '() => !!window.__PP_PERF && !!window.__game && !!window.__game.ballMesh',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)

        # 1 · rally con el pass de sombras ACTIVO (como el dueño juega)
        con = await espera_y_ejecuta(AUDIT_JS)
        if not con:
            chk(False, 'el auditor no logró anclarse (navegaciones)')
        elif con.get('err'):
            chk(False, 'rally inyectado (' + con['err'] + ')')
        else:
            print('  — CON sombras: %d calls · %s tris · visibles %d/%d · transp %d · luces %d' % (
                con['calls'], con['tris'], con['visibles'], con['totales'],
                con['transp'], con['luces']))
            for tv in con['texVivas']:
                print('      tex viva: %dx%d "%s" (%s)' % (
                    tv['w'] or 0, tv['h'] or 0, tv['mesh'], tv['nombre']))
            chk(con['calls'] > 0, '1 · el rally renderiza (%s calls)' % con['calls'])
            # AUDIT5 (fase 267, decisión del dueño): el pass de sombras del
            # DECORADO sigue activo; la bola proyecta FUERA del mapa (su
            # referencia de bote es el blob de contacto, siempre dibujado).
            chk(con['sombras'] is True and con['bola'] is False,
                '1 · pass de sombras del decorado activo · la bola FUERA del mapa (AUDIT5)')

        # 2 · rally con el mapa FUERA (el coste del pass = calls con − sin)
        sin_ = await espera_y_ejecuta("""() => new Promise((res) => {
          const G = window.__game;
          G.perf.setMaxFluidez(true);   // apaga el mapa de sombras
          setTimeout(() => {
            const info = G.renderer.info.render;
            res({ calls: info.calls, tris: info.triangles,
              sombraMapa: G.renderer.shadowMap.enabled,
              bola: G.ballMesh.castShadow });
          }, 1200);
        })""")
        print('  — SIN sombras: %s calls · %s tris (mapa off=%s, bola off=%s)' % (
            sin_['calls'], sin_['tris'], sin_['sombraMapa'], sin_['bola']))
        chk(sin_['sombraMapa'] is False and sin_['bola'] is False,
            '2 · modo ON apaga el mapa y la bola')
        if con.get('calls') and sin_.get('calls') is not None:
            delta = con['calls'] - sin_['calls']
            print('  — DELTA de draw calls por frame atribuible al pass de sombras: %d' % delta)
            chk(delta >= 0, '2 · el delta es coherente (≥0)')

        # 3 · restaurar el perfil (OFF) para no contaminar otras sondas
        await espera_y_ejecuta('() => { window.__game.perf.setMaxFluidez(false); }')
        await page.wait_for_timeout(400)

        chk(len(errs) == 0, '3 · auditoría sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
