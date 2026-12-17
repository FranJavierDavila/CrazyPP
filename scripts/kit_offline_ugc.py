#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
kit_offline_ugc.py — genera el KIT OFFLINE de la Plantilla Guiada (fase 316).

Un ZIP (y su carpeta suelta) con TODO lo necesario para trabajar el taller
sin conexión y abriéndolo por file:// con doble clic:

  taller-ugc-3.0-plantilla-guiada.html   el taller servido + 3 parches:
    · window.__PRESETS_OFFLINE__ con los manifests de los campeonatos vivos
      (embebidos en JSON — «Nueva plantilla… → cargar del juego» funciona
      offline; sin red no hay fetch que valga).
    · cargarVivo() con fallback al embebido cuando el fetch falla.
    · título sellado «· KIT OFFLINE» para distinguirlo a la vista.
  LEEME-PRIMERO.txt                      los 11 pasos + convención de arte +
                                         4 pasos de instalación + SIMULADOR.
  recursos/campeonato-plantilla/         la _plantilla íntegra (index.js con
                                         el MOD_ID a cambiar, manifest.json,
                                         assets/LEEME-ARTE.txt).
  recursos/manifiestos-ejemplo/          los manifests reales en JSON.
  recursos/championship.schema.json      el contrato + índice del catálogo.
  recursos/championships.json

El repo del juego queda INTACTO: el taller servido no se toca (build
--check ✓). Salida a --dest (default $CPP_KIT_DEST o /home/z/my-project/download).

Uso: python3 scripts/kit_offline_ugc.py [--dest DIR]
"""
import argparse
import json
import shutil
import sys
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TALLER = RAIZ / 'public/ugc/index.html'
CHAMPS = RAIZ / 'public/championships'
VIVOS = ['_plantilla', 'locura', 'magia', 'oeste',
         'estacion_orbital', 'halloween', 'valle_neon']

MARCA_CATCH = "  } catch (e) {\n    aviso('✗ No se pudo cargar"
PARCH_CATCH = ("  } catch (e) {\n"
               "    const emb = (window.__PRESETS_OFFLINE__ || {})[id];\n"
               "    if (emb) { cargarManifest(JSON.stringify(emb)); "
               "aviso('✔ <b>' + id + '</b> cargado del KIT OFFLINE (embebido).', 'ok'); return; }\n"
               "    aviso('✗ No se pudo cargar")
TITULO_VIEJO = ("<title>CRAZY PING PONG · EL TALLER UGC · "
                "Editor de etapas y campeonatos</title>")
TITULO_NUEVO = ("<title>CRAZY PING PONG · EL TALLER UGC · Plantilla Guiada · "
                "KIT OFFLINE</title>")


def lee_json(p: Path):
    return json.loads(p.read_text(encoding='utf-8'))


def genera(dest: Path) -> int:
    html = TALLER.read_text(encoding='utf-8')
    if html.count('<script>') != 1 or html.count(MARCA_CATCH) != 1 \
            or html.count(TITULO_VIEJO) != 1:
        sys.exit('✗ marcadores del taller montado inesperados — ¿build_editor_ugc.py al día?')

    # manifests embebidos (solo los que existen de verdad en el juego)
    embebidos = {}
    for cid in VIVOS:
        m = CHAMPS / cid / 'manifest.json'
        if m.is_file():
            embebidos[cid] = lee_json(m)
    n_emb = len(embebidos)
    sello = ('/* KIT OFFLINE · manifests embebidos por scripts/kit_offline_ugc.py · '
             f'{n_emb} campeonatos */\n'
             'window.__PRESETS_OFFLINE__ = '
             + json.dumps(embebidos, ensure_ascii=False,
                          separators=(',', ':')) + ';')
    html = html.replace('<script>', '<script>' + sello + '</script>\n<script>', 1)
    html = html.replace(MARCA_CATCH, PARCH_CATCH, 1)
    html = html.replace(TITULO_VIEJO, TITULO_NUEVO, 1)
    html = html.replace('<meta charset="utf-8">',
                        '<meta charset="utf-8">\n'
                        '<!-- KIT OFFLINE de la Plantilla Guiada · generado por '
                        'scripts/kit_offline_ugc.py · funciona por file:// sin red -->', 1)

    carpeta = dest / 'plantilla_campeonatos_offline'
    if carpeta.exists():
        shutil.rmtree(carpeta)
    (carpeta / 'recursos' / 'manifiestos-ejemplo').mkdir(parents=True)
    (carpeta / 'recursos' / 'campeonato-plantilla').mkdir(parents=True)

    out = carpeta / 'taller-ugc-3.0-plantilla-guiada.html'
    out.write_text(html, encoding='utf-8')

    # LEEME-PRIMERO.txt
    pasos = ['1 · IDENTIDAD — id (carpeta), versión, título ES/EN, descripción, ventana de temporada.',
             '2 · RIVAL — nombre, oppLabel, personalidad y las POSES (estados) del standee 512×1024.',
             '3 · SALA — los 6 planos de la estancia (floor/ceil/back/front/left/right) y los troqueles del decorado.',
             '4 · AUDIO — BSO, volumen y musicOpts (fadeIn/sync/gates), risa del rival.',
             '5 · CAMINO — patrón duelo↔prueba, puntos del duelo, dificultad (difMul/paso/difFinal/tabla) y leyenda.',
             '6 · MAPA — póster del camino (modo arte) o lienzo, con los nodos de cada etapa.',
             '7 · PODERES — superpoderes del rival: medallón, cooldown, activación y powerTrigger.',
             '8 · PRUEBAS — mecánica de dianas: spawn, radio, maxVivas, tiempos, hold.',
             '9 · TEXTOS — i18n ES/EN completo del juego (bienvenida, duelos, pruebas, leyenda…).',
             '10 · CORONACIÓN — trofeo, insignia, título, mensaje, duración y recompensas.',
             '11 · EXPORT — consolidación de recursos (✓ LISTO / ☐ falta), validar y descargar manifest.json + GUIA-<id>.txt']
    leeme = f"""════════════════════════════════════════════════════════════════════
 CRAZY PING PONG · EL TALLER UGC 3.0 · PLANTILLA GUIADA — KIT OFFLINE
════════════════════════════════════════════════════════════════════

QUÉ ES ESTE KIT
  Un único HTML (taller-ugc-3.0-plantilla-guiada.html) que funciona
  SIN CONEXIÓN con doble clic: lleva EMBEBIDOS los {n_emb} campeonatos
  del juego ({', '.join(embebidos)}) para «Nueva plantilla… → cargar
  del juego» sin servidor. Todo se autoguarda como borrador en tu
  navegador (pp_ugc_draft3) y los recursos marcados en pp_ugc_rec3.

EMPIEZA ASÍ
  1 · Doble clic en el HTML → estás dentro de una plantilla clásica de
      5 etapas (aviso verde PLANTILLA LISTA).
  2 · Recorre los 11 pasos del asistente: cada caja 📦 te pide SUS
      recursos (planos, poses, BSO, medallones, póster…) — marca
      «✓ lo tengo» cuando lo tengas.
  3 · 🧊 SIMULADOR (botón de la barra superior): abre una ventana
      flotante con la MAQUETA 3D de la estancia que estás montando.
      Se decora EN TIEMPO REAL con cada elemento que incorpores: los
      planos de la sala, la mesa ITTF, el rival, los troqueles, la
      BSO (con notas), los medallones de poderes, el póster, el
      trofeo… cada pieza sale MONTADA (verde, «✓ lo tengo») o
      FANTASMA (borde discontinuo, pendiente). Arrastra para orbitar,
      rueda para zoom, doble clic re-centra; la ventana se arrastra por
      su barra y se redimensiona por la esquina ◢.
  4 · Todo se autoguarda; «🗑 Empezar de cero» limpia. En el paso 11:
      ✔ Validar → ⬇ Exportar manifest.json + 📖 guía con la lista de
      assets (✓ LISTO / ☐ falta).

LOS 11 PASOS
{chr(10).join(pasos)}

CONVENCIÓN DE ARTE (carpeta championships/<id>/assets/)
  sala_floor/ceil/back/front/left/right.jpg   6 planos de la estancia
  present.webp + <estado>.webp                poses del rival 512×1024 con ALFA
  mapa.webp (o .png)                          póster del camino ~1380×752
  normas_<id>.png                             cartel de normas 1024×512 (opcional)
  bso.mp3/wav · risas.mp3 · power_N.png · insignia.png
  REGLAS DE ORO: PNG/WebP con transparencia = recorte exacto al alfa ·
  sprites del rival PLANOS 512×1024, pies al borde inferior · el nombre
  del fichero ES el contrato: no renames.

CUANDO LO TENGAS — 4 PASOS PARA INSTALARLO EN EL JUEGO REAL
  1 · ARTE — copia tu carpeta assets/ a public/championships/<id>/assets/.
  2 · MANIFEST — guarda tu manifest.json en public/championships/<id>/.
  3 · VALIDAR — botón «Validar» del taller (o qa_plantilla.py) sin rojos.
  4 · REGISTRAR — añade el <id> a public/championships/championships.json.
      Con estado «publicado» el menú CAMPEONATOS lo descubre SOLO
      (botón, ranking y registros incluidos). Previsualiza sin publicar
      abriendo el juego con ?champ=<id>.

CONTENIDO DEL KIT
  recursos/campeonato-plantilla/     la _plantilla íntegra (index.js con el
                                     MOD_ID a cambiar, manifest.json y el
                                     LEEME de arte con la nomenclatura exacta)
  recursos/manifiestos-ejemplo/      los {n_emb} manifests reales para practicar
  recursos/championship.schema.json  el contrato completo
  recursos/championships.json        el índice del catálogo
"""
    (carpeta / 'LEEME-PRIMERO.txt').write_text(leeme, encoding='utf-8')

    # recursos
    pl = CHAMPS / '_plantilla'
    if pl.is_dir():
        shutil.copytree(pl, carpeta / 'recursos' / 'campeonato-plantilla',
                        dirs_exist_ok=True)
    for cid, m in embebidos.items():
        (carpeta / 'recursos' / 'manifiestos-ejemplo' / (cid + '.json')).write_text(
            json.dumps(m, ensure_ascii=False, indent=2), encoding='utf-8')
    for f in ('championship.schema.json', 'championships.json'):
        src = CHAMPS / f
        if src.is_file():
            shutil.copy2(src, carpeta / 'recursos' / f)

    # ZIP
    zip_path = dest / 'plantilla_campeonatos_offline.zip'
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in sorted(carpeta.rglob('*')):
            if p.is_file():
                z.write(p, 'plantilla_campeonatos_offline/' + str(p.relative_to(carpeta)))
    kb = zip_path.stat().st_size / 1024
    print(f'✓ KIT OFFLINE en {dest} · html {out.stat().st_size:,} B · '
          f'zip {kb:.1f} KB · {n_emb} campeonatos embebidos')
    return 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--dest', default=None)
    args = ap.parse_args()
    destino = Path(args.dest) if args.dest else \
        Path(__import__('os').environ.get('CPP_KIT_DEST') or '/home/z/my-project/download')
    destino.mkdir(parents=True, exist_ok=True)
    sys.exit(genera(destino))
