# -*- coding: utf-8 -*-
"""
kit_offline_ugc.py · Genera el Kit offline de la Plantilla Guiada de campeonatos (UGC)
para Crazy Ping Pong. Todo el kit funciona con doble clic vía file:// (sin servidor,
sin red, sin CDN): el taller es un único HTML autocontenido con los 7 campeonatos
embebidos y el Simulador (maqueta 3D en tiempo real).

Salida (en download/):
  plantilla_campeonatos_offline/            ← carpeta navegable
    taller-ugc-3.0-plantilla-guiada.html
    LEEME-PRIMERO.txt
    recursos/campeonato-plantilla/…         ← la _plantilla íntegra del juego
    recursos/manifiestos-ejemplo/*.json     ← los 7 manifests reales
    recursos/championship.schema.json
    recursos/championships.json
    recursos/PLANTILLA-GUIA.md
  plantilla_campeonatos_offline.zip         ← el kit comprimido para descargar

Uso:  python3 scripts/kit_offline_ugc.py
"""
import json, shutil, zipfile, datetime, pathlib, sys

RAIZ = pathlib.Path('/home/z/my-project')
CHAMPS = RAIZ / 'int6' / 'public' / 'championships'
SALIDA = RAIZ / 'download'
CARPETA = SALIDA / 'plantilla_campeonatos_offline'

sys.path.insert(0, str(RAIZ / 'scripts'))
from kit_html_taller import PART1
from kit_html_taller2 import PART2

EMBED_IDS = ['_plantilla', 'halloween', 'oeste', 'magia', 'locura', 'estacion_orbital', 'valle_neon']

LEEME = """PLANTILLA GUIADA DE CAMPEONATOS (UGC) · CRAZY PING PONG
Kit offline · Taller UGC 3.0
=========================================================

QUÉ ES
------
Un único archivo HTML (taller-ugc-3.0-plantilla-guiada.html) que te guía, en 11
pasos, para crear un campeonato nuevo de Crazy Ping Pong sin tocar código.
Doble clic y funciona: sin conexión, sin instalar nada, sin servidor. El progreso
se guarda solo en el navegador (aunque cierres la pestaña).

EMPEZAR EN 30 SEGUNDOS
----------------------
1. Doble clic en taller-ugc-3.0-plantilla-guiada.html.
2. Botón «Nueva plantilla…» -> «Cargar y editar»: elige la Plantilla base
   (_plantilla) o parte de uno de los 7 campeonatos reales del juego
   (halloween, oeste, magia, locura, estacion_orbital, valle_neon). Todo va
   embebido en el HTML: no necesita leer ficheros.
   También puedes «Cargar manifest.json…» de tu disco si ya tienes uno.
3. Recorre los 11 pasos. En cada paso hay cajas de recursos: márcalas
   «lo tengo» cuando tengas el fichero con ESE nombre exacto.
4. Paso 11: «Validar» y «Exportar manifest.json».

EL SIMULADOR (maqueta 3D de la estancia)
----------------------------------------
Botón «Simulador» en la barra superior. Abre una VENTANA FLOTANTE con la
maqueta 3D de la sala que estás montando, y se decora EN TIEMPO REAL con cada
elemento que incorporas a la plantilla:

  · Los 6 planos de la sala (paso 3) visten las paredes al marcarlos.
  · El rival (paso 2) aparece de pie detrás de la mesa con sus estados.
  · Los troqueles decor (paso 4) se colocan en su x/z y altura reales.
  · El cartel de bienvenida muestra el título del paso 1 EN VIVO (escribe y míralo).
  · El póster present, el mapa del camino, la pantalla del intro, la insignia
    con su pedestal, la nota musical de la BSO, los chips de superpoderes y la
    pistola sobre la mesa aparecen según marques cada caja / campo.

Manejo de la ventana: arrastra por la cabecera para moverla; esquina inferior
derecha para redimensionarla; arrastra DENTRO de la escena para orbitar la
cámara; rueda del ratón para acercar/alejar; botones de vista (jugador,
cenital, esquina). La posición se recuerda para la próxima vez.

La maqueta es una vista previa de ORDEN Y COLOCACIÓN: los colores son
provisionales ( derivan del id del campeonato ) hasta que subas tu arte real.
No sustituye al juego: te evita sorpresas de composición.

LOS 11 PASOS (asistente)
------------------------
  1  Identidad (id, title es/en, description es/en, estado)
  2  El rival y sus poses (kind, estados .webp, personalidad)
  3  La sala · 6 planos (sala_floor/ceil/back/front/left/right.jpg)
  4  Decoración · troqueles de cartón (decor1/2/3.png + h, x, z, sway)
  5  Póster y cartel de bienvenida (mapa.modo canvas|arte, present.webp)
  6  Superpoderes (kinds, iconos power_N.png, chance/cooldown/warn/duration)
  7  BSO y sonidos (bso.mp3/ogg/wav, risas.mp3, musicVolume)
  8  Medallones y trofeos (insignia.png, textos de coronación)
  9  Mapa del camino y etapas (5 etapas: duelo→prueba→duelo→prueba→final)
  10 Vídeo de introducción y pistola (intro.mp4, playerGun + pistol.glb)
  11 Validar y exportar (informe contra el contrato + manifest.json)

El botón «Guía de assets» muestra SIEMPRE el estado de las 24 cajas:
✓ LISTO / ☐ falta, con dimensiones recomendadas.

CONVENCIÓN DE ARTE (resumen)
----------------------------
Los nombres de fichero SON el contrato (ver
recursos/campeonato-plantilla/assets/LEEME-ARTE.txt para el detalle completo):
  · sala_floor/ceil/back/front/left/right.jpg — los 6 planos de la sala
  · rival.webp (512x1024, cuerpo entero, pies al borde inferior) + un
    <estado>.webp por estado marcado (idle.webp, duelo.webp…)
  · decor1.png, decor2.png… — PNG con transparencia, recorte exacto al alfa
  · superpoder.webp, power_0.png… — avisos e iconos de superpoderes
  · bso.mp3 (o .ogg/.wav) — música; risas.mp3 — risa del rival
  · insignia.png — trofeo al coronar; mapa.png — camino (si modo arte)
  · intro.mp4 y pistol.glb — opcionales

INSTALAR EL CAMPEONATO EN EL JUEGO (4 pasos)
--------------------------------------------
1. Copia recursos/campeonato-plantilla/ a la carpeta del juego como
   public/championships/<tu_id>/ (el id del paso 1).
2. Sube tu arte a esa carpeta assets/ con los nombres exactos de la guía.
3. Sustituye el manifest.json de esa carpeta por el que exporta el taller
   (paso 11). Comprueba el contrato con recursos/championship.schema.json.
4. Abre index.js y cambia el MOD_ID («_plantilla») por tu id; añade tu id a
   public/championships/championships.json. El menú CAMPEONATOS del juego lo
   descubre solo (botón, ranking, reinicio de registros).

CONTENIDO DEL KIT
-----------------
  taller-ugc-3.0-plantilla-guiada.html   el taller (únicos ficheros que abres)
  LEEME-PRIMERO.txt                      este texto
  recursos/campeonato-plantilla/         la _plantilla íntegra para copiar
  recursos/manifiestos-ejemplo/          los 7 manifests reales del juego
  recursos/championship.schema.json      el contrato completo (schema)
  recursos/championships.json            el catálogo de campeonatos del juego
  recursos/PLANTILLA-GUIA.md             guía de fabricación del manifest

NOTAS
-----
· Todo offline: el taller no hace ninguna petición de red; los 7 manifests van
  embebidos dentro del propio HTML.
· «Empezar de cero» borra borrador y marcas de este navegador.
· El Simulador y el autoguardado también funcionan al abrir el HTML desde una
  memoria USB sin conexión.
"""

def genera_html():
    embed = {}
    for cid in EMBED_IDS:
        p = CHAMPS / cid / 'manifest.json'
        embed[cid] = json.loads(p.read_text(encoding='utf-8'))
    catalog = json.loads((CHAMPS / 'championships.json').read_text(encoding='utf-8'))

    def js(x):
        s = json.dumps(x, ensure_ascii=False, indent=1)
        return s.replace('</', '<\\/')

    html = (PART1 + PART2)
    fecha = datetime.date.today().strftime('%d/%m/%Y')
    html = html.replace('__FECHA__', fecha)
    html = html.replace('__EMBED__', js(embed))
    html = html.replace('__CATALOG__', js(catalog))
    return html, embed, catalog

def main():
    SALIDA.mkdir(exist_ok=True)
    if CARPETA.exists():
        shutil.rmtree(CARPETA)
    rec = CARPETA / 'recursos'
    (rec / 'campeonato-plantilla').mkdir(parents=True)
    (rec / 'manifiestos-ejemplo').mkdir(parents=True)

    html, embed, catalog = genera_html()
    (CARPETA / 'taller-ugc-3.0-plantilla-guiada.html').write_text(html, encoding='utf-8')
    (CARPETA / 'LEEME-PRIMERO.txt').write_text(LEEME, encoding='utf-8')

    # la _plantilla íntegra (index.js + manifest.json + assets/LEEME-ARTE.txt)
    src_p = CHAMPS / '_plantilla'
    shutil.copy(src_p / 'index.js', rec / 'campeonato-plantilla' / 'index.js')
    shutil.copy(src_p / 'manifest.json', rec / 'campeonato-plantilla' / 'manifest.json')
    (rec / 'campeonato-plantilla' / 'assets').mkdir()
    shutil.copy(src_p / 'assets' / 'LEEME-ARTE.txt', rec / 'campeonato-plantilla' / 'assets' / 'LEEME-ARTE.txt')

    # los 7 manifests reales como ejemplos
    for cid in EMBED_IDS:
        shutil.copy(CHAMPS / cid / 'manifest.json', rec / 'manifiestos-ejemplo' / (cid + '.manifest.json'))
    shutil.copy(CHAMPS / 'championship.schema.json', rec / 'championship.schema.json')
    (rec / 'championships.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=1), encoding='utf-8')
    if (CHAMPS / 'PLANTILLA-GUIA.md').exists():
        shutil.copy(CHAMPS / 'PLANTILLA-GUIA.md', rec / 'PLANTILLA-GUIA.md')

    # zip
    zpath = SALIDA / 'plantilla_campeonatos_offline.zip'
    if zpath.exists():
        zpath.unlink()
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in sorted(CARPETA.rglob('*')):
            if f.is_file():
                z.write(f, str(f.relative_to(CARPETA.parent)))

    kb = lambda p: p.stat().st_size / 1024
    print('KIT GENERADO EN VERDE')
    print('  HTML   :', f'{kb(CARPETA / "taller-ugc-3.0-plantilla-guiada.html"):.1f} KB · '
                       f'{len(EMBED_IDS)} manifests embebidos · simulador incluido')
    print('  carpeta:', CARPETA)
    print('  ZIP    :', zpath, f'({kb(zpath):.1f} KB)')

if __name__ == '__main__':
    main()
