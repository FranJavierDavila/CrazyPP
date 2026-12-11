#!/usr/bin/env python3
"""SONDA PERFIL1 r255 · CARTELA SECUNDARIA DE PERFIL en la Principal.

1 · La malla: existe, visible SÓLO en main, hija de la panela C, con el
    ancho físico de la panela (aspecto 1760:330) y renderOrder sobre ella.
2 · El canvas: 1760×330 pintado (no vacío) con las dos zonas — la derecha
    con el arte temporal clan_temporal.png dibujado.
3 · Redibujado por FIRMA: cambiar el monedero repinta (el hash del canvas
    cambia); repetir la llamada sin cambios NO repinta.
4 · Visibilidad: drawMenu con otra página la oculta; volver a main la
    re-muestra. Cero pageerrors.

Uso: python3 scripts/probe_perfil_r255.py  (necesita dev :3000)
Salida: RESULTADO: N OK · N fallos · exit 0/1
"""
import asyncio
import sys

from playwright.async_api import async_playwright

BASE = 'http://localhost:3000'
ok_n = [0]
fail_n = [0]


def chk(cond, label):
    if cond:
        ok_n[0] += 1
        print('  ✓ ' + label)
    else:
        fail_n[0] += 1
        print('  ✗ FALLO: ' + label)


async def main():
    errs = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.route('**/actualizar.html*', lambda route: route.abort())
        await page.goto(BASE + '/game.html', wait_until='load', timeout=60000)
        try:
            await page.wait_for_function(
                '() => !!window.__PP_GAME && !!window.__game.menuMesh',
                timeout=45000)
        except Exception:
            pass
        await page.wait_for_timeout(2500)
        chk(len(errs) == 0, '0 · arranque sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])

        # ── 1 · la malla ────────────────────────────────────────────────
        malla = await page.evaluate("""() => {
          const G = window.__game;
          G.menuPage = 'main';
          try { G.drawMenu(); } catch (eD) { return { error: String(eD) }; }
          const m = G._perfilBannerMalla;
          if (!m) return { error: 'sin malla' };
          const geo = G.menuMesh.geometry;
          geo.computeBoundingBox();
          const bb = geo.boundingBox;
          return {
            visible: m.visible,
            padre: m.parent === G.menuMesh,
            orden: m.renderOrder,
            ancho: +(m.geometry.parameters.width).toFixed(4),
            anchoPanela: +(bb.max.x - bb.min.x).toFixed(4),
            aspecto: +(m.geometry.parameters.width /
              m.geometry.parameters.height).toFixed(3),
            aspectoEsperado: +(1760 / 330).toFixed(3),
            encima: m.position.y > 0,
          };
        }""")
        chk(malla and not malla.get('error'), '1 · drawMenu(main) crea la malla (%s)' % (malla and malla.get('error', '')))
        chk(malla and malla.get('visible') is True, '1 · visible en la página main')
        chk(malla and malla.get('padre') is True, '1 · hija de la panela C (hereda yaw del arco)')
        chk(malla and malla.get('ancho') == malla.get('anchoPanela'),
            '1 · ancho físico = el de la panela (%s m)' % (malla and malla.get('ancho')))
        chk(malla and malla.get('aspecto') == malla.get('aspectoEsperado'),
            '1 · aspecto 1760:330 intacto')
        chk(malla and malla.get('encima') is True, '1 · colocada ENCIMA de la panela')
        chk(malla and malla.get('orden') == 9998.5, '1 · renderOrder sobre la panela (9998.5)')

        # ── 2 · el canvas pintado, dos zonas ────────────────────────────
        cv = await page.evaluate("""() => {
          const G = window.__game;
          const cv = G._perfilBannerMalla.userData.cv;
          const c2 = cv.getContext('2d');
          const img = c2.getImageData(0, 0, cv.width, cv.height).data;
          let opacos = 0, clanOpacos = 0, clanTotal = 0;
          for (let i = 3; i < img.length; i += 4) {
            if (img[i] > 0) opacos++;
          }
          // zona derecha (x > 1048): el arte temporal debe estar dibujado
          for (let y = 40; y < 300; y += 4) {
            for (let x = 1060; x < 1740; x += 6) {
              const i2 = (y * cv.width + x) * 4 + 3;
              clanTotal++;
              if (img[i2] > 0) clanOpacos++;
            }
          }
          return { w: cv.width, h: cv.height,
            opacosR: +(opacos / (cv.width * cv.height)).toFixed(3),
            clanR: +(clanOpacos / clanTotal).toFixed(3) };
        }""")
        chk(cv and cv['w'] == 1760 and cv['h'] == 330, '2 · canvas 1760×330')
        chk(cv and 0.7 < cv['opacosR'] <= 1.0, '2 · banner pintado (%s opacos)' % (cv and cv['opacosR']))
        chk(cv and cv['clanR'] > 0.5,
            '2 · zona CLAN con el arte temporal dibujado (%s)' % (cv and cv['clanR']))

        # ── 3 · redibujado por firma ────────────────────────────────────
        firma = await page.evaluate("""() => {
          const G = window.__game;
          const cv = G._perfilBannerMalla.userData.cv;
          const hash = () => {
            const d = cv.getContext('2d').getImageData(0, 0, 1760, 330).data;
            let s = 0;
            for (let i = 0; i < d.length; i += 997) s = (s + d[i]) | 0;
            return s;
          };
          const h0 = hash();
          G._perfilBanner(true);            // sin cambios: NO repinta
          const h1 = hash();
          const sig0 = G._perfilBannerSig;
          G.stats.data.monedas = ((G.stats.data.monedas | 0) + 7) | 0;
          G._perfilBanner(true);            // el monedero cambió: repinta
          const h2 = hash();
          const sig1 = G._perfilBannerSig;
          G.stats.data.monedas = Math.max(0, ((G.stats.data.monedas | 0) - 7));
          G._perfilBanner(true);
          return { sinCambio: h1 === h0 && sig1 !== sig0, repinta: h2 !== h0 };
        }""")
        chk(firma and firma['sinCambio'], '3 · sin cambios NO repinta (firma estable)')
        chk(firma and firma['repinta'], '3 · el monedero cambió → repinta (firma por datos)')

        # ── 4 · visibilidad por página ──────────────────────────────────
        vis = await page.evaluate("""() => {
          const G = window.__game;
          const r = {};
          G.menuPage = 'perfil';
          try { G.drawMenu(); } catch (eP) { /* la página real puede fallar en headless */ }
          r.enPerfil = G._perfilBannerMalla.visible;
          G.menuPage = 'main';
          try { G.drawMenu(); } catch (eM) { /* */ }
          r.vuelveMain = G._perfilBannerMalla.visible;
          G._perfilBanner(false);
          r.ocultoManual = !G._perfilBannerMalla.visible;
          G.menuPage = 'main';
          try { G.drawMenu(); } catch (eM2) { /* */ }
          return r;
        }""")
        chk(vis and vis['enPerfil'] is False, '4 · otra página (perfil) la OCULTA')
        chk(vis and vis['vuelveMain'] is True, '4 · volver a main la RE-MUESTRA')
        chk(vis and vis['ocultoManual'] is True, '4 · oculto manual respetado')
        chk(len(errs) == 0, '5 · la sonda completa sin pageerrors (%d)' % len(errs))
        for e in errs[:3]:
            print('      · ' + e[:160])
        await browser.close()
    print('RESULTADO: %d OK · %d fallos' % (ok_n[0], fail_n[0]))
    return 1 if fail_n[0] else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
