#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r121_anclas_forense.py — mide las piezas del mando del tutorial SOBRE EL
MODELO REAL (mando_izq/der.glb cargados por el juego, transformaciones de
nodos aplicadas). Extrae: vértices RAW del GLB (reconstructibles),
cen, esc, posiciones actuales de los halos; y captura el mando de frente
con cada pieza resaltada (qaHl) para verificación visual.
"""
import asyncio
import json
from pathlib import Path

RAIZ = Path('/home/z/my-project')
URL = 'http://localhost:3007/game.html'
SALIDA = RAIZ / 'download' / 'r121_anclas'
SALIDA.mkdir(exist_ok=True)

JS_PREPARA = """
(async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = window.__PP_GAME, T = window.__PP_TUT;
  if (!G || !T) return { error: 'sin juego' };
  window.__pp2DPlay = true;
  try { G.renderer.xr.isPresenting = true; } catch (e) { /* */ }
  // lateralidad distinta por mano para montar IZQ y DER (el default del
  // juego es ['right','right'] y montaría el derecho dos veces)
  G.handOf = ['left', 'right'];
  T.start(G);
  // esperar montaje de los dos GLB (fetch + parse)
  let ok = false;
  for (let i = 0; i < 120; i++) {
    await espera(500);
    ok = [0, 1].every((h) => {
      const mont = G.grips && G.grips[h] &&
        G.grips[h].children.find((c) => c.name === 'ppTutMando' + h);
      return mont && mont.children[0];
    });
    if (ok) break;
  }
  if (!ok) return { error: 'mandos no montados en 60 s' };
  return { ok: true };
})()
"""

JS_MIDE = """
() => {
  const G = window.__PP_GAME, T = window.__PP_TUT;
  const V3 = Object.getPrototypeOf(G.ball.pos).constructor;
  const M4 = Object.getPrototypeOf(G.camera.matrixWorld).constructor;
  const B3 = T.__qaB3 || null;
  const sal = [];
  for (let h = 0; h < 2; h++) {
    const mont = G.grips[h].children.find((c) => c.name === 'ppTutMando' + h);
    const glb = mont.children[0];
    const modelo = glb.children[0];
    modelo.updateMatrix();
    // cen = -modelo.position ; esc = modelo.scale.x
    const cen = [-modelo.position.x, -modelo.position.y, -modelo.position.z];
    const esc = modelo.scale.x;
    // vértices RAW: aplicar la inversa de modelo.matrix a cada vértice
    const inv = new M4().copy(modelo.matrix).invert();
    let pos = null;
    modelo.traverse((o) => { if (o.isMesh && !pos) pos = o.geometry.attributes.position; });
    const n = pos.count;
    const paso = Math.max(1, Math.floor(n / 9000));
    const v = new V3();
    const raws = [];
    for (let i = 0; i < n; i += paso) {
      v.fromBufferAttribute(pos, i).applyMatrix4(inv);
      raws.push([v.x, v.y, v.z]);
    }
    // halos (espacio glb, pre-π — igual que las posiciones ancla×esc)
    const halos = {};
    for (const k in (T.__qaHalos ? T.__qaHalos(h) : {})) {
      const sp = T.__qaHalos(h)[k];
      halos[k] = [sp.position.x, sp.position.y, sp.position.z];
    }
    sal.push({ mano: h, verts: n, muestreo: raws.length, cen, esc, halos,
               raws: raws.map((p) => p.map((x) => Math.round(x * 100000) / 100000)) });
  }
  return sal;
}
"""

JS_EXPO_HALOS = """
() => {
  const G = window.__PP_GAME, T = window.__PP_TUT;
  // exponer los registros de anclados vía los grips (nombres estables)
  T.__qaHalos = (h) => {
    const mont = G.grips[h] &&
      G.grips[h].children.find((c) => c.name === 'ppTutMando' + h);
    const glb = mont && mont.children[0];
    if (!glb) return {};
    const hs = {};
    glb.children.forEach((c) => {
      if (c.isSprite && c.material && c.material.map) {
        // los sprites no llevan nombre: orden de creación = claves de anclas
      }
    });
    return hs;
  };
  return true;
}
"""

JS_COLOCA_FRENTE = """
([lado, escala]) => {
  // sonda visual: saca UN mando del grip y lo coloca frente a la cámara 2D
  const G = window.__PP_GAME;
  const h = lado;
  const mont = G.grips[h].children.find((c) => c.name === 'ppTutMando' + h);
  const glb = mont.children[0];
  if (!window.__qaRespaldo) window.__qaRespaldo = glb.parent;
  window.__qaRespaldo.remove(glb);
  G.scene.add(glb);
  glb.position.set(0, 1.05, -1.15);
  glb.rotation.set(0, Math.PI, 0);   // de frente (ya lleva π interno; este lo gira al jugador)
  glb.scale.setScalar(escala);
  return true;
}
"""


async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        br = await p.chromium.launch(args=[
            '--enable-unsafe-swiftshader',
            '--autoplay-policy=no-user-gesture-required',
        ])
        pg = await br.new_page(viewport={'width': 1280, 'height': 800})
        errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)[:120]))
        await pg.goto(URL, wait_until='domcontentloaded')
        await pg.wait_for_function('() => window.__PP_GAME', timeout=60000)
        await asyncio.sleep(5)
        r = await pg.evaluate(JS_PREPARA)
        print('prepara:', r)
        if not r.get('ok'):
            print('ABORT:', r, errores[:3])
            await br.close()
            return
        # halos reales: recorrer sprites por orden de creación del código
        # (gatillo, stick, botones, grip = orden de inserción en _montaMando)
        datos = await pg.evaluate("""
        () => {
          const G = window.__PP_GAME, T = window.__PP_TUT;
          const V3 = Object.getPrototypeOf(G.ball.pos).constructor;
          const M4 = Object.getPrototypeOf(G.camera.matrixWorld).constructor;
          const CLAVES = ['gatillo', 'stick', 'botones', 'grip'];
          const sal = [];
          for (let h = 0; h < 2; h++) {
            const mont = G.grips[h].children.find((c) => c.name === 'ppTutMando' + h);
            const glb = mont.children[0];
            const modelo = glb.children[0];
            modelo.updateMatrix();
            const cen = [-modelo.position.x, -modelo.position.y, -modelo.position.z];
            const esc = modelo.scale.x;
            // espacio del GRUPO glb (donde viven los halos, pre-π):
            // vértice mundo → inversa de glb.matrixWorld
            const invG = new M4().copy(glb.matrixWorld).invert();
            glb.updateWorldMatrix(true, true);
            let pos = null, meshM = null;
            modelo.traverse((o) => {
              if (o.isMesh && !pos) { pos = o.geometry.attributes.position; meshM = new M4().copy(o.matrixWorld).premultiply(invG); }
            });
            const n = pos.count;
            const paso = Math.max(1, Math.floor(n / 9000));
            const v = new V3();
            const raws = [];
            for (let i = 0; i < n; i += paso) {
              v.fromBufferAttribute(pos, i).applyMatrix4(meshM);
              raws.push([Math.round(v.x * 100000) / 100000,
                         Math.round(v.y * 100000) / 100000,
                         Math.round(v.z * 100000) / 100000]);
            }
            const sprites = glb.children.filter((c) => c.isSprite);
            const halos = {};
            sprites.forEach((sp, i) => {
              halos[CLAVES[i] || ('sp' + i)] =
                [sp.position.x, sp.position.y, sp.position.z];
            });
            sal.push({ mano: h, verts: n, muestreo: raws.length, cen, esc,
                       halos, raws });
          }
          return sal;
        }""")
        (SALIDA / 'medicion.json').write_text(json.dumps(datos, ensure_ascii=False))
        for d in datos:
            print('mano', d['mano'], '· verts', d['verts'], '· muestreo',
                  d['muestreo'], '· esc', round(d['esc'], 4),
                  '· cen', [round(c, 5) for c in d['cen']])
            print('  halos actuales:', {k: [round(x, 5) for x in v]
                                         for k, v in d['halos'].items()})
        # capturas visuales: mando izq frente a la cámara, cada pieza resaltada
        await pg.evaluate(JS_COLOCA_FRENTE, [0, 6.0])
        await pg.evaluate("() => window.__PP_TUT.qaHl('gatillo')")
        await asyncio.sleep(2)
        await pg.screenshot(path=str(SALIDA / 'pieza_gatillo.png'))
        await pg.evaluate("() => window.__PP_TUT.qaHl('grip')")
        await asyncio.sleep(1.2)
        await pg.screenshot(path=str(SALIDA / 'pieza_grip.png'))
        await pg.evaluate("() => window.__PP_TUT.qaHl('stick')")
        await asyncio.sleep(1.2)
        await pg.screenshot(path=str(SALIDA / 'pieza_stick.png'))
        await pg.evaluate("() => window.__PP_TUT.qaHl('botones')")
        await asyncio.sleep(1.2)
        await pg.screenshot(path=str(SALIDA / 'pieza_botones.png'))
        await pg.evaluate("() => window.__PP_TUT.qaHl(null)")
        print('capturas en', SALIDA)
        print('errores:', errores[:3])
        await br.close()

asyncio.run(main())
