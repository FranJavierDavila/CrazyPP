#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CrazyPP - Especificaciones del Sistema de Sonido (v3.11.82-SON5).
Cuerpo del PDF via ReportLab (TocDocTemplate + multiBuild).
Portada aparte (Template 07 Crystal Blue, html2poster) y merge con pypdf.
"""
import hashlib
import os
import sys

PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'
sys.path.insert(0, os.path.join(PDF_SKILL_DIR, 'scripts'))

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (CondPageBreak, HRFlowable, Image,
                                KeepTogether, PageBreak, Paragraph,
                                SimpleDocTemplate, Spacer, Table, TableStyle)
from reportlab.platypus.tableofcontents import TableOfContents
from PIL import Image as PILImage

# ---------------- Fuentes (solo las registradas permitidas) ----------------
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

from pdf import install_font_fallback
install_font_fallback()

# ---------------- Paleta fija (Template 07 Crystal Blue - cuerpo claro) ----
PAGE_BG      = colors.HexColor('#f5f8fc')   # XL (no usado en cuerpo ReportLab: blanco)
CARD_BG      = colors.HexColor('#e4ecf5')   # L
TABLE_STRIPE = colors.HexColor('#eef3fa')   # L
HEADER_FILL  = colors.HexColor('#1a4a7a')   # M
BORDER       = colors.HexColor('#c0d0e2')   # S
ACCENT       = colors.HexColor('#2d7ab3')   # XS
TEXT_PRIMARY = colors.HexColor('#142840')
TEXT_MUTED   = colors.HexColor('#5a7a96')

# ---------------- Documento ----------------
OUT = '/home/z/my-project/scripts/doc_sonido/cuerpo_sonido.pdf'
MARGIN = 2.0 * cm
PAGE_W, PAGE_H = A4
AVAIL = PAGE_W - 2 * MARGIN
H1_ORPHAN = (PAGE_H - 2 * MARGIN) * 0.25
DOC_TITULO = 'CrazyPP · Especificaciones del Sistema de Sonido'


class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            # +1: la portada se inserta despues como pagina 1 del PDF final
            self.notify('TOCEntry', (level, text, self.page + 1, key))


def _cab_pie(canvas, doc):
    canvas.saveState()
    # Cabecera
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, PAGE_H - 34, DOC_TITULO + ' · v3.11.82-SON5')
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 40, PAGE_W - MARGIN, PAGE_H - 40)
    # Pie
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.6)
    canvas.line(MARGIN, 40, PAGE_W - MARGIN, 40)
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 28, 'Proyecto CrazyPP · documento de especificaciones · 15/12/2026')
    canvas.drawRightString(PAGE_W - MARGIN, 28, 'Página %d' % (doc.page + 1))
    canvas.restoreState()


doc = TocDocTemplate(
    OUT, pagesize=A4,
    leftMargin=MARGIN, rightMargin=MARGIN,
    topMargin=MARGIN + 14, bottomMargin=MARGIN,
    title='CrazyPP - Especificaciones del Sistema de Sonido v3.11.82-SON5',
    author='Z.ai', creator='Z.ai',
    subject='Especificaciones del motor de audio y ajustes - CrazyPP v3.11.82-SON5 (fase 294d)',
)

# ---------------- Estilos ----------------
S = {}
S['body'] = ParagraphStyle('body', fontName='FreeSerif', fontSize=10.5,
                           leading=16.5, alignment=TA_JUSTIFY,
                           textColor=TEXT_PRIMARY, spaceBefore=0, spaceAfter=9)
S['lead'] = ParagraphStyle('lead', parent=S['body'], fontSize=10.5,
                           textColor=TEXT_PRIMARY, spaceAfter=10)
S['h1'] = ParagraphStyle('h1', fontName='FreeSerif', fontSize=19, leading=24,
                         textColor=HEADER_FILL, spaceBefore=16, spaceAfter=4)
S['h2'] = ParagraphStyle('h2', fontName='FreeSerif', fontSize=13.5, leading=18,
                         textColor=TEXT_PRIMARY, spaceBefore=13, spaceAfter=6)
S['bullet'] = ParagraphStyle('bullet', parent=S['body'], leftIndent=16,
                             bulletIndent=4, spaceAfter=5, alignment=TA_LEFT)
S['quote'] = ParagraphStyle('quote', fontName='FreeSerif-Italic', fontSize=10.5,
                            leading=16, leftIndent=24, rightIndent=12,
                            textColor=TEXT_MUTED, spaceBefore=6, spaceAfter=10,
                            borderPadding=(0, 0, 0, 6))
S['caption'] = ParagraphStyle('caption', fontName='FreeSerif', fontSize=8.5,
                              leading=12, alignment=TA_CENTER,
                              textColor=TEXT_MUTED, spaceBefore=3, spaceAfter=6)
S['th'] = ParagraphStyle('th', fontName='FreeSerif', fontSize=9.5, leading=12.5,
                         alignment=TA_CENTER, textColor=colors.white)
S['td'] = ParagraphStyle('td', fontName='FreeSerif', fontSize=9, leading=12.5,
                         alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['tdc'] = ParagraphStyle('tdc', parent=S['td'], alignment=TA_CENTER)
S['stat'] = ParagraphStyle('stat', fontName='FreeSerif', fontSize=21, leading=25,
                           alignment=TA_CENTER, textColor=ACCENT)
S['statlbl'] = ParagraphStyle('statlbl', fontName='FreeSerif', fontSize=8.5,
                              leading=11.5, alignment=TA_CENTER,
                              textColor=TEXT_MUTED)
S['biblio'] = ParagraphStyle('biblio', fontName='FreeSerif', fontSize=9.5,
                             leading=14.5, leftIndent=24, firstLineIndent=-24,
                             textColor=TEXT_PRIMARY, spaceAfter=7,
                             alignment=TA_LEFT)
S['toc0'] = ParagraphStyle('toc0', fontName='FreeSerif', fontSize=11.5,
                           leading=20, leftIndent=6, textColor=TEXT_PRIMARY)
S['toc1'] = ParagraphStyle('toc1', fontName='FreeSerif', fontSize=10,
                           leading=16, leftIndent=26, textColor=TEXT_MUTED)

story = []

# ---------------- Helpers ----------------
def add_heading(text, style, level=0):
    key = 'h_%s' % hashlib.md5(text.encode()).hexdigest()[:8]
    p = Paragraph('<a name="%s"/><b>%s</b>' % (key, text), style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p


def h1(num, titulo):
    """Capitulo H1 con regla de acento y proteccion contra encabezado huerfano."""
    p = add_heading('%d.  %s' % (num, titulo), S['h1'], level=0)
    regla = HRFlowable(width='100%', color=ACCENT, thickness=1.2,
                       spaceBefore=0, spaceAfter=10)
    return [CondPageBreak(H1_ORPHAN), p, regla]


def h2(texto):
    return Paragraph('<b>%s</b>' % texto, S['h2'])


def parrafo(texto, estilo='body'):
    return Paragraph(texto, S[estilo])


def vineta(texto):
    return Paragraph(texto, S['bullet'], bulletText='•')


MAX_KEEP = A4[1] * 0.4

def safe_keep(elems):
    total = 0
    for e in elems:
        w, h = e.wrap(AVAIL, A4[1])
        total += h
    if total <= MAX_KEEP:
        return [KeepTogether(elems)]
    if len(elems) >= 2:
        return [KeepTogether(elems[:2])] + list(elems[2:])
    return list(elems)


def tabla(datos, ratios, alinear_centro=None, repetir=1):
    """Tabla con cabecera oscura, celdas Paragraph y anchos proporcionales."""
    alinear_centro = alinear_centro or []
    anchos = [r * AVAIL for r in ratios]
    assert sum(anchos) <= AVAIL + 0.5, 'tabla excede el ancho disponible'
    filas = []
    for i, fila in enumerate(datos):
        celdas = []
        for j, celda in enumerate(fila):
            if i == 0:
                celdas.append(Paragraph('<b>%s</b>' % celda, S['th']))
            else:
                est = S['tdc'] if j in alinear_centro else S['td']
                celdas.append(Paragraph(celda, est))
        filas.append(celdas)
    t = Table(filas, colWidths=anchos, hAlign='CENTER', repeatRows=repetir)
    estilos = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(datos)):
        estilos.append(('BACKGROUND', (0, i), (-1, i),
                        TABLE_STRIPE if i % 2 == 1 else colors.white))
    t.setStyle(TableStyle(estilos))
    return t


def bloque_tabla(titulo_tabla, t, caption, partible=False):
    """Spacer + tabla + pie de figura, con anti-desgarro controlado.
    partible=True deja que tablas largas fluyan entre páginas (repeatRows)."""
    salida = [Spacer(1, 14)]
    if partible:
        salida += [t, Paragraph(caption, S['caption'])]
    else:
        salida += safe_keep([t, Paragraph(caption, S['caption'])])
    salida.append(Spacer(1, 12))
    return salida


def embed_image(path, max_width=None, max_height=None):
    if max_width is None:
        max_width = AVAIL
    if max_height is None:
        max_height = A4[1] * 0.35
    im = PILImage.open(path)
    ow, oh = im.size
    ratio = min(max_width / ow if ow > max_width else 1.0,
                max_height / oh if oh > max_height else 1.0)
    return Image(path, width=ow * ratio, height=oh * ratio)


def figura(path, caption, max_h=270):
    img = embed_image(path, max_width=AVAIL, max_height=max_h)
    salida = [Spacer(1, 20)]
    salida += safe_keep([img, Paragraph(caption, S['caption'])])
    salida.append(Spacer(1, 16))
    return salida


def callouts(items):
    """Fila de 3 cajas de datos destacados (regla data-to-ink)."""
    celdas = []
    for grande, etiqueta in items:
        interior = Table(
            [[Paragraph('<b>%s</b>' % grande, S['stat'])],
             [Paragraph(etiqueta, S['statlbl'])]],
            colWidths=[(AVAIL - 24) / 3.0])
        interior.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), CARD_BG),
            ('BOX', (0, 0), (-1, -1), 1, ACCENT),
            ('TOPPADDING', (0, 0), (-1, 0), 9),
            ('BOTTOMPADDING', (0, -1), (-1, -1), 9),
            ('TOPPADDING', (0, 1), (-1, 1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        celdas.append(interior)
    fila = Table([celdas], colWidths=[AVAIL / 3.0] * 3, hAlign='CENTER')
    fila.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    return [Spacer(1, 12), KeepTogether(fila), Spacer(1, 14)]


def cita(texto):
    return [Spacer(1, 4),
            Table([[Paragraph(texto, S['quote'])]], colWidths=[AVAIL],
                  hAlign='CENTER',
                  style=TableStyle([
                      ('LINEBEFORE', (0, 0), (0, 0), 2, ACCENT),
                      ('LEFTPADDING', (0, 0), (-1, -1), 10),
                      ('TOPPADDING', (0, 0), (-1, -1), 2),
                      ('BOTTOMPADDING', (0, 0), (-1, -1), 2)])),
            Spacer(1, 8)]

# ======================================================================
# INDICE (pagina 1 del cuerpo; con portada sera la pagina 2)
# ======================================================================
story.append(Paragraph('<b>Índice</b>', ParagraphStyle(
    'titulo_toc', fontName='FreeSerif', fontSize=20, leading=26,
    textColor=HEADER_FILL, spaceAfter=14)))
toc = TableOfContents()
toc.levelStyles = [S['toc0'], S['toc1']]
story.append(toc)
story.append(PageBreak())

# ======================================================================
# 1. RESUMEN EJECUTIVO
# ======================================================================
story += h1(1, 'Resumen ejecutivo')
story.append(parrafo(
    'Este documento especifica, con el nivel de detalle del código desplegado, '
    'cómo funciona hoy el sistema de sonido de CrazyPP y qué ajustes tiene el '
    'jugador. La versión de referencia es la <b>v3.11.82-SON5</b> (fase 294, con '
    'el remate 294d), publicada en la rama <i>pages</i> el 15 de diciembre de 2026 '
    'a las 12:52. Todo lo que se describe aquí proviene de los módulos reales '
    '(audio_engine.js, c02_cfg_escena.js, c12_pingponggame.js) y de los commits de '
    'las fases 290 a 294d, no de estimaciones.'))
story.append(parrafo(
    'La motivación inmediata del dueño del proyecto es conocida y se recoge '
    'íntegra en el capítulo 9: <b>los botes y los golpeos siguen percibiéndose '
    'poco sonoros dentro del visor</b>, cuando en una partida real de ping-pong '
    'el «pock» de la bola es el sonido dominante de la sala. La investigación '
    'interna de las fases SON4 y SON5 encontró tres causas técnicas concretas y '
    'las corrigió o palió: un compresor de la salida master que aplastaba el '
    'transitorio del bote <b>−13 dB</b> (eliminado hoy en la fase 294d), un '
    'anti-ametralladora que silenciaba por completo 60 ms de botes rápidos (hoy '
    'solo atenúa) y un contenido de graves de sala por debajo de 100 Hz que los '
    'altavoces del visor no pueden reproducir (re-normalización audible de las '
    'muestras). El capítulo 10 enumera además las palancas que quedan abiertas, '
    'incluido un hallazgo nuevo de esta revisión: el deslizador de calibración '
    'solo afecta a los presets Torneo y Real, no a Clásico ni a Realista.'))
story += callouts([
    ('−13 dB', 'lo que el compresor antiguo le quitaba al bote (fase 294d: eliminado)'),
    ('0,918', 'pico del bote tras el techo suave: −0,7 dBFS, el sonido más alto del juego'),
    ('≈12 dB', 'margen del bote de mesa sobre el pico de la música de fábrica'),
])
story.append(parrafo(
    'La estructura del documento es de arriba abajo: primero la arquitectura '
    'completa (capítulo 2), luego la cadena específica del sonido del bote '
    '(capítulo 3), sus cuatro presets (4), el inventario de muestras con sus '
    'salvaguardas (5), los golpeos y demás efectos (6), todos los ajustes '
    'disponibles y sus claves de guardado (7), las medidas verificadas (8), el '
    'diagnóstico de la percepción en el visor (9) y las recomendaciones para la '
    'siguiente fase SON6 (10). Cierra el documento la lista de referencias '
    'científicas y fuentes internas (11).'))

# ======================================================================
# 2. ARQUITECTURA DEL SISTEMA DE AUDIO
# ======================================================================
story += h1(2, 'Arquitectura del sistema de audio')
story.append(parrafo(
    'El audio de CrazyPP vive en un único módulo, <b>src/game/modules/'
    'audio_engine.js</b> (2.832 líneas), que encapsula el AudioContext de Web '
    'Audio y expone una API de eventos: tableBounce (bote de mesa), paddle '
    '(golpeo de pala), tableEdge (canto), net (red) y thud (suelo y muros). La '
    'única fuente de verdad de sus parámetros es <b>CONFIG_AUDIO</b>, exportado '
    'por c02_cfg_escena.js y versionado (version: 1): el motor nunca inventa '
    'números, los lee de esa tabla. Los ajustes del jugador se inyectan por '
    'encima mediante localStorage, en claves pp_ que se leen en caliente.'))
story.append(parrafo(
    'La salida es un grafo de tres tramos, representado en la figura 1. Cada '
    'fuente entra en su <b>bus de canal</b>: todo efecto de juego pasa por el '
    'fxBus, cuya ganancia es en vivo el volumen de efectos del jugador '
    '(pp_fxvol); la música de menú y campeonatos pasa por su propio bus '
    '(base 0,26 escalada por pp_musicvol, con ducking de 250/500 ms cuando '
    'habla el megáfono); y el ambiente del pabellón entra por ambBus a ganancia '
    'fija 1,0 (murmullo base 0,05, aplausos y «ohh»). Los tres buses convergen '
    'en el <b>master</b> (0,9) y de ahí a la salida. Desde la fase 294d, entre '
    'master y destino no hay un DynamicsCompressor sino un <b>techo suave</b>: '
    'un WaveShaper determinista (curva de 4.096 puntos, oversample 2x) que es '
    'identidad exacta por debajo de 0,75 y aplica después un techo exponencial '
    'hacia 0,995 con constante τ = 0,15. Bajo la rodilla no añade ni quita '
    'nada; arriba, las sumas extremas se saturan suavemente sin clipear.'))
story += figura('/home/z/my-project/scripts/doc_sonido/cadena_audio.png',
                'Figura 1. Grafo de salida del audio: fuentes, buses de canal, '
                'master y techo suave (fase 294d). El compresor DynamicsCompressor '
                'anterior ocupaba el hueco del techo suave.', max_h=250)
story.append(parrafo(
    'El motor es además responsable de la <b>resiliencia</b> del audio en el '
    'visor, que históricamente fue la mitad de los reportes de «no se oye '
    'nada». Cualquier toque en la página reactiva el contexto (gesto obligatorio '
    'de los navegadores XR); al recuperar la visibilidad tras ajustar el visor '
    '(el sensor de proximidad de la Quest suspende la pestaña) hay un rescate '
    'suave que reanuda el contexto sin destruirlo; al recuperar el foco de la '
    'ventana suena un blip de confirmación; y desde la fase 292 cada partida o '
    'sesión de entrenamiento adopta una <b>salida fresca</b> '
    '(_salidaFrescaAudio), que re-vincula los nodos al contexto vivo si el '
    'sistema cambió la ruta de audio (por ejemplo al montar el casco).'))
story += bloque_tabla('t21', tabla([
    ['Parámetro', 'Valor', 'Qué hace'],
    ['buses.master', '0,9', 'Ganancia final antes del techo suave.'],
    ['buses.techo', 'rodilla 0,75 · techo 0,995 · τ 0,15',
     'Curva del WaveShaper de salida (fase 294d, sustituye al compresor).'],
    ['buses.ambiente', '1,0', 'Ganancia del ambBus (murmullo base 0,05, aplausos).'],
    ['buses.reajusteFxS', '0,1 s', 'Rampa del cambio de volumen de efectos en vivo.'],
    ['canales.musica / efectos', '1,0 / 1,0',
     'Volumen de fábrica de música y efectos (el jugador los pisa con pp_musicvol / pp_fxvol).'],
    ['canales.locutor', '0,18', 'Volumen de fábrica de la música arcade de mesa (pp_arcade_vol).'],
    ['musica.base', '0,26', 'Nivel base del bus de música de menú y BSO.'],
    ['bso.duckMs / restauraMs', '250 / 500 ms',
     'Ducking de la BSO cuando el megáfono anuncia resultados.'],
    ['salon.base', '0,30', 'Música del salón/hall (silenciable con pp_hallmus).'],
    ['sfx.jitterBase / jitterAmplitud', '0,985 / 0,03',
     'Jitter de tono ±1,5 %: dos botes idénticos jamás suenan clavados.'],
    ['sfx.tonoMinAbs / tonoMaxAbs', '0,5 / 2,2', 'Clamp de playbackRate de cualquier muestra.'],
    ['sfx.gananciaMaxAbs', '3,0',
     'Clamp de ganancia por muestra (subió de 1,2 a 3,0 en SON5 para dar espacio al deslizador).'],
], [0.30, 0.20, 0.50]),
    'Tabla 1. CONFIG_AUDIO: buses, canales y clamps del motor '
    '(c02_cfg_escena.js, líneas 1675-1710).')

# ======================================================================
# 3. LA CADENA DEL SONIDO DEL BOTE
# ======================================================================
story += h1(3, 'La cadena del sonido del bote')
story.append(parrafo(
    'El bote de mesa es el efecto más vigilado del juego y tiene la cadena más '
    'larga. Todo empieza en la física: physics_engine emite un evento '
    '<i>table</i> por cada contacto real, con la velocidad del impacto y la '
    'posición (x, z). El procesador de eventos de c12_pingponggame.js '
    '(processEvents) calcula el paneo estéreo con la posición, normaliza la '
    'posición contra las dimensiones reales de la mesa (normX/normZ de 0 en el '
    'centro a 1 en borde/esquina) y aplica el <b>anti-ametralladora</b>: desde '
    'la fase 294, si el bote anterior sonó hace menos de 30 ms el nuevo sale al '
    '50 %, entre 30 y 70 ms al 75 %, y fuera de esa ventana a pleno. Antes de '
    'esa fase el guard silenciaba por completo los 60 ms, y ahí se perdían los '
    'botes dobles, los esquina-más-canto y los rallies rápidos.'))
story.append(parrafo(
    'La fuerza llega a <b>tableBounce</b> como s = min(1, velocidad/6 × eco), '
    'con un piso de 0,1 (nunca hay un bote a intensidad cero). El motor decide '
    'entonces entre dos regímenes según el preset activo: para <b>Torneo y '
    'Real</b> (los «calcos») el tono es fijo con jitter ±1,5 % y la ganancia es '
    'casi constante — 1,08 × (0,6 + 0,4·s) × calibración del dueño — porque '
    'las variantes de cada preset ya codifican la física por fuerza; para '
    '<b>Realista y Clásico</b> se conserva su física histórica de tono '
    '(0,86-1,30 por fuerza) y cuerpo (0,86 en el centro hasta 1,10 en el '
    'borde). La posición añade color: en el centro un sub-oscilador de 210 Hz '
    'da cuerpo grave, hacia los bordes el sonido se vuelve más brillante y '
    'seco. La fórmula completa de ganancia del bote calco es, por tanto:'))
story += cita(
    'gn = nivelReal (1,08) × (0,6 + 0,4·s) × pp_botevol (0,3-2,5) · '
    'rate = jitter (0,985-1,015) · paso por fxBus (pp_fxvol) · master (0,9) · '
    'techo suave.')
story.append(parrafo(
    'La reproducción real la hace <b>_playReal</b>, que elige la variante por '
    'fuerza (<i>_a</i> suave por debajo de 0,34, <i>_b</i> media hasta 0,67, '
    '<i>_c</i> fuerte por encima), ajusta el tono con la velocidad y conecta '
    'BufferSource → Gain → panNode con limpieza total de nodos en onended '
    '(regla FEEL2: nada queda colgado del grafo). Si la muestra no existe o no '
    'se decodificó, responde la <b>síntesis de respaldo</b> (oscilador de 950 '
    'Hz escalado por cuerpo más ráfaga de ruido): el bote nunca calla. La '
    'háptica del mando va dentro del mismo guard del bote, proporcional a la '
    'velocidad (0,10 en bote suave, 0,24 en fuerte), para que la mano reciba '
    'lo mismo que el oído.'))
story += bloque_tabla('t31', tabla([
    ['Etapa', 'Comportamiento', 'Dato clave'],
    ['1 · Física', 'Emite evento table por cada contacto real, sin filtro previo.',
     'velocidad, posición x/z'],
    ['2 · Anti-ametralladora', 'Atenúa botes muy seguidos (antes los silenciaba 60 ms).',
     '<30 ms → ×0,5 · <70 ms → ×0,75'],
    ['3 · Fuerza', 's = min(1, velocidad/6 × eco), piso 0,1.',
     's entra en la ganancia y en la variante'],
    ['4 · Preset', 'torneo/real: calco (rate fijo, ganancia alta). '
     'son1/clasico: física de tono propia.', 'pp_sfxbote_v1, leído en cada bote'],
    ['5 · Calibración', 'Deslizador del dueño; solo en presets calco (hallazgo, ver cap. 9).',
     'pp_botevol 0,3-2,5, fábrica 1,0'],
    ['6 · Variante', 'suave _a · media _b · fuerte _c por fuerza de impacto.',
     'umbrales 0,34 y 0,67'],
    ['7 · Reproducción', 'BufferSource → Gain (clamp 3,0) → panNode, limpieza onended.',
     'fallback a síntesis si no hay muestra'],
], [0.16, 0.52, 0.32]),
    'Tabla 2. Las siete etapas entre el impacto físico y el altavoz '
    '(c12_pingponggame.js processEvents y audio_engine.js tableBounce).')

# ======================================================================
# 4. LOS CUATRO PRESETS DEL BOTE
# ======================================================================
story += h1(4, 'Los cuatro presets del bote')
story.append(parrafo(
    'Desde la fase 290 el sonido del bote es seleccionable, y desde SON5 el '
    'ciclo es <b>Torneo → Real → Realista (son1) → Clásico</b>, con Torneo '
    'como preset de fábrica. La lista vive en <b>SFX_BOTES</b> (c02_cfg_escena.'
    'js, línea 535) y los textos del menú son bilingües es/en. El motor re-lee '
    'la clave pp_sfxbote_v1 <b>en cada bote</b> (_presetBote), así que cambiar '
    'de preset en Ajustes suena en vivo sin reiniciar nada, y al ciclar se '
    'dispara un bote de prueba al 75 % de fuerza.'))
story.append(parrafo(
    '<b>Torneo</b> (nuevo en SON5) es síntesis modal calibrada con los papers '
    'del estudio del capítulo 11, generada por _son5_genera.py (semilla '
    'determinista 73051) en tres capas: un <b>click hertziano</b> de 0,8-1,4 ms '
    'con resonador en torno a 11 kHz — la banda donde Gossard et al. midieron '
    'la energía del impacto real —; la <b>cáscara hueca de la bola</b> con sus '
    'modos en 5,4 / 6,2 / 8,1 kHz (Russell, JASA 141); y el <b>anillo de la '
    'mesa</b> en 710-960 Hz, los modos medidos en el vídeo del dueño, con cola '
    'T60 de 90/75/60 ms según la fuerza. Un waveshaper tanh suave (k 1,4, '
    'crest 5,2-7,3) da pegada y la normalización se hace por <b>energía '
    'audible</b> en la banda 150 Hz-12 kHz, que es lo que realmente reproducen '
    'los altavoces del visor. El ataque a 20 ms (0,27-0,40) iguala al del '
    'Clásico, que la auditoría interna mostró como el de mejor balance.'))
story.append(parrafo(
    '<b>Real</b> es el calco del vídeo de referencia del dueño (fase 290), '
    're-normalizado en SON5: la auditoría _son5_audita.py demostró que su pico '
    'quedaba absorbido por el rumble de sala por debajo de 100 Hz — inaudible '
    'en el visor — así que ahora lleva highpass de 130 Hz doble más makeup '
    '(mismo timbre, +15 % de ataque medible). <b>Realista (son1)</b> es el '
    'modelo físico v2 de la fase 289 (clic + cáscara), intacto. '
    '<b>Clásico</b> es la muestra r62 original de siempre, también intacta: '
    'fue durante semanas el preferido del dueño y conserva su fila de ganancia '
    'general (0,72).'))
story += bloque_tabla('t41', tabla([
    ['Preset (id)', 'Origen', 'Técnica y firma', 'Tratamiento de nivel'],
    ['Torneo (torneo)', 'Síntesis modal de laboratorio (SON5, semilla 73051)',
     'click 0,8-1,4 ms ~11 kHz + cáscara 5,4/6,2/8,1 kHz + anillo mesa '
     '710-960 Hz, T60 90/75/60 ms',
     'Nivel de calco 1,08 + deslizador; normalizado por energía audible'],
    ['Real (real)', 'Vídeo de referencia del dueño (fase 290)',
     'ataque seco + anillo ~868 Hz, cola ~100 ms; 3 tomas naturales',
     'Re-normalizado audible (highpass 130 Hz ×2 + makeup); nivel de calco 1,08 + deslizador'],
    ['Realista (son1)', 'Modelo físico v2 (fase 289)', 'clic + cáscara hueca sintética',
     'Nivel general 0,72 · el deslizador NO le afecta'],
    ['Clásico (clasico)', 'Muestra r62 original', 'el «pock» histórico del juego',
     'Nivel general 0,72 · el deslizador NO le afecta'],
], [0.16, 0.22, 0.34, 0.28]),
    'Tabla 3. Los cuatro presets de SFX_BOTES y su tratamiento de ganancia '
    'en el motor (audio_engine.js, líneas 1616-1661).')

# ======================================================================
# 5. MUESTRAS Y SALVAGUARDAS DEL MOTOR
# ======================================================================
story += h1(5, 'Muestras internas y salvaguardas del motor')
story.append(parrafo(
    'Las muestras viven dentro del módulo de audio, entre los marcadores '
    '<b>PP_SFX_REALES-INICIO / FIN</b>, como un diccionario base64 '
    '(PP_SFX_REALES_B64) de <b>15 claves · 189 KB</b> en WAV 44100 Hz, mono, '
    'PCM 16 bits. Son generadas por scripts (sin arte externo) y no se editan '
    'a mano: _son5_insertar.py regenera el bloque y el pipeline de la casa '
    'vuelve a ensamblar el golden. El bloque creció de 12 a 15 claves en SON5 '
    'con las tres variantes del preset Torneo (a/b/c).'))
story += bloque_tabla('t51', tabla([
    ['Grupo', 'Claves', 'Contenido'],
    ['Torneo', 'torneo_mesa_a / _b / _c', 'síntesis modal de 3 capas por fuerza (SON5)'],
    ['Real', 'real_mesa_a / _b / _c', '3 tomas del vídeo del dueño, re-normalizadas'],
    ['Realista', 'son1_mesa_a / _b / _c', 'modelo físico v2 de la fase 289'],
    ['Clásico', 'clasico_mesa', 'muestra única r62 (sin variantes por fuerza)'],
    ['Compartidos', 'pala_a / pala_b · canto · red · suelo',
     'tock de goma+hoja, ping metálico de canto, tela de red, knock del suelo'],
], [0.14, 0.34, 0.52]),
    'Tabla 4. Inventario del bloque PP_SFX_REALES_B64 (15 claves, 189 KB).')
story.append(parrafo(
    'Sobre esa base, el motor mantiene cuatro salvaguardas que explican por '
    'qué «algunos botes no suenan» dejó de ser un misterio: <b>(1) carga con '
    'umbral</b> — solo se acepta el banco si decodificó pala_a más al menos un '
    'preset de mesa; lo que falte cae a su síntesis sin bloquear el juego; '
    '<b>(2) conciencia de contexto</b> (_sfxBufsCtx, fase 292) — si el '
    'AudioContext se recrea (cambio de salida al casco), los buffers del '
    'contexto viejo se re-decodifican en el nuevo por el _wire único, porque '
    'un AudioBuffer nacido en un contexto cerrado queda mudo para toda la '
    'sesión; <b>(3) guardia anti-buffer degenerado</b> — un buffer sin '
    'canales o con duración absurda se descarta y responde la síntesis; '
    '<b>(4) clamps de seguridad</b> — el rate se limita a 0,5-2,2 y la '
    'ganancia a 0,0001-3,0, así el deslizador a 2,5× no puede clipear el '
    'destino (lo captura el techo suave).'))

# ======================================================================
# 6. GOLPEOS Y DEMÁS EFECTOS
# ======================================================================
story += h1(6, 'Golpeos y demás efectos de juego')
story.append(parrafo(
    'El golpeo de pala (<b>paddle</b>) comparte motor con el bote: muestra '
    'real «tock» de goma+hoja (pala_a/pala_b), tono por velocidad con jitter, '
    'y psicoacústica añadida en FEEL2: el golpe en el <b>canto</b> de la pala '
    'suena sordo (pitch −8 %) y el smash fuerte y centrado sube de tono hasta '
    '+12 % y añade un «crack» de madera de 18 ms (_woodCrack, triangle '
    '2400→950 Hz): el oído confirma lo que la mano siente. El <b>canto de la '
    'mesa</b> (tableEdge) usa la muestra propia de «ping» metálico con cola '
    'inarmónica; la <b>red</b> (net) distingue golpe seco de roce tangencial '
    '(el roce alarga y apaga la resonancia, con capa de ruido bandpass a 620 '
    'Hz); el <b>suelo</b> (thud) es el knock sordo de las caídas y muros. '
    'Todos heredan el mismo clamp de rate y ganancia y el mismo esquema de '
    'fallback a síntesis.'))
story += bloque_tabla('t61', tabla([
    ['Fila sfx', 'Nivel', 'Piso', 'Tono (min-max)', 'Gatillo y timbre'],
    ['pala', '0,72', '0,15', '0,84-1,34',
     'tock real; canto −8 %; smash +12 % + crack de madera 18 ms'],
    ['mesa (bote)', 'general 0,72 · calco 1,08', '0,1', '0,86-1,30',
     'pock real; rate fijo con jitter en calcos; resonancia por posición'],
    ['canto', '0,42', '0,2', '0,90-1,18',
     'ping metálico con cola; lowpass 11 kHz → 1,9 kHz según cercanía al borde'],
    ['red', '0,50', '0,25', '0,88-1,22',
     'tela: seco corto o roce tangencial alargado (×0,85)'],
    ['suelo', '0,42', '0,05', '0,86-1,18', 'knock sordo de caídas y muros'],
], [0.14, 0.16, 0.08, 0.14, 0.48], alinear_centro=[1, 2, 3]),
    'Tabla 5. Filas de CONFIG_AUDIO.sfx: nivel, piso de fuerza y barras de '
    'tono. El nivel del bote depende del preset activo (calco o general).')
story.append(parrafo(
    'Dos notas de mezcla importantes. Primera: la <b>pala suena al mismo '
    'nivel que el bote general</b> (0,72 ambas) desde la fase 293, cuando el '
    'bote subió de 0,50 a 0,72 (+3,2 dB) precisamente para igualarlo; con el '
    'preset de calco el bote queda unos 3,5 dB por encima de la pala, que es '
    'la jerarquía que el dueño pidió («el bote manda»). Segunda: los toques de '
    'UI (720→900 Hz), el megáfono y la fanfarria tienen volúmenes propios que '
    'no pasan por las filas de la tabla; el deslizador de calibración del '
    'bote, por diseño, <b>solo</b> toca el bote de mesa — calibrar el bote no '
    'debe reequilibrar la mezcla entera.'))

# ======================================================================
# 7. AJUSTES DISPONIBLES Y PERSISTENCIA
# ======================================================================
story += h1(7, 'Ajustes disponibles y persistencia')
story.append(parrafo(
    'Todos los controles de audio del jugador viven en <b>Ajustes › Sonido</b> '
    '(drawMenuOptsCat, case "sonido", de c12_pingponggame.js). La fila del '
    'sonido del bote se mudó aquí desde Ajustes › Juego en la fase 293 por '
    'petición del dueño, y en SON5 se añadió debajo el deslizador de '
    'calibración. Cada control aplica en vivo: las barras re-dibujan el raíl, '
    'anuncian el porcentaje y, en el caso del deslizador de calibración, '
    'disparan un bote de prueba al pulsar −/+ (el arrastre continuo no suena '
    'botes de prueba para no crear otra ametralladora).'))
story += bloque_tabla('t71', tabla([
    ['Control (Ajustes › Sonido)', 'Valores', 'Clave', 'Aplica'],
    ['Música sí/no', 'on / off', 'pp_music', 'en vivo'],
    ['Ambiente sí/no (pabellón)', 'on / off', 'ppxr_amb_v1', 'en vivo'],
    ['Voz sí/no (megáfono)', 'on / off', 'ppxr_voz_v1', 'en vivo'],
    ['Probar sonido', 'acción', 'sin clave', 'suena un tono de prueba'],
    ['Volumen de música (barra)', '0-100 %, paso 10', 'pp_musicvol', 'en vivo, rampa 0,15 s'],
    ['Volumen de efectos (barra)', '0-100 %, paso 10', 'pp_fxvol', 'en vivo, rampa 0,1 s'],
    ['Sonido del bote (‹ ›)', 'torneo · real · son1 · clasico', 'pp_sfxbote_v1',
     'en vivo, leído en cada bote; suena bote de prueba'],
    ['Calibración del bote (barra)', '0,3-2,5×, paso 0,1', 'pp_botevol',
     'en vivo; −/+ con bote de prueba; solo presets torneo/real'],
], [0.30, 0.22, 0.20, 0.28]),
    'Tabla 6. Controles de Ajustes › Sonido en la v3.11.82-SON5 '
    '(c12_pingponggame.js, líneas 11311-11353 y 14437-14527).')
story.append(parrafo(
    'Fuera de esa pantalla quedan los canales secundarios con su propia '
    'persistencia: la música arcade de la mesa (pp_arcade_vol, fábrica 0,18, '
    'con silencio pp_arcade_mute), la música del salón (pp_hallmus) y la '
    'preferencia global de música de fondo (pp_music). El sonido del bote de '
    'prueba que se oye al ciclar presets o al mover el deslizador con −/+ usa '
    'exactamente la misma ruta tableBounce(0, 0.75) que un bote de partida: '
    'lo que se calibra en el menú es lo que suena después en el juego.'))
story.append(parrafo(
    'Sobre el valor de fábrica de la calibración conviene ser explícito: '
    '<b>pp_botevol nace a 1,0</b>. El multiplicador no se aplica a ningún '
    'preset que no sea calco, y el techo suave está diseñado para que incluso '
    'a 2,5× la suma bote+pala+música se sature suave en 0,995 sin clipear: '
    'el techo, no el deslizador, pone el límite absoluto. La recomendación '
    'práctica para el visor está en el capítulo 10.'))

# ======================================================================
# 8. MEDIDAS VERIFICADAS
# ======================================================================
story += h1(8, 'Medidas verificadas')
story.append(parrafo(
    'Todas las cifras de esta sección son medibles: o vienen de los renders '
    'offline (OfflineAudioContext) que el propio proyecto ejecuta contra el '
    'módulo vivo, o se calculan de la cadena de ganancia del código. Con '
    'volúmenes de fábrica (fx 1,0 · música 1,0 · calibración 1,0) y muestras '
    'a pico 0,95, el bote calco alcanza 1,08 × 1,0 × 0,9 × 0,95 = 0,923 antes '
    'del techo; el techo suave lo deja en <b>0,918 (−0,7 dBFS)</b>, es decir, '
    'casi sin tocarlo (−0,05 dB). La pala queda en 0,61 (−4,3 dBFS) y la '
    'música en 0,23 (−12,6 dBFS): el bote manda con unos <b>12 dB</b> sobre '
    'la música y unos 3,5 dB sobre la pala. La figura 2 resume los picos '
    'máximos de cada fuente.'))
story += figura('/home/z/my-project/scripts/doc_sonido/niveles.png',
                'Figura 2. Picos máximos teóricos por fuente al destino, con '
                'volúmenes de fábrica y techo suave aplicado (cálculo propio '
                'sobre CONFIG_AUDIO y la curva del WaveShaper).', max_h=240)
story += bloque_tabla('t81', tabla([
    ['Magnitud', 'Valor', 'Origen de la medida'],
    ['Pico del bote (calco, slider 1,0)', '0,918 (−0,7 dBFS)',
     'render offline fase 294d: 0,923 → 0,918 tras el techo (−0,05 dB)'],
    ['Pico de la pala', '0,61 (−4,3 dBFS)', 'auditoría de mezcla fase 293/294d'],
    ['Pico de la música', '0,23 (−12,6 dBFS)', 'cálculo: base 0,26 × master 0,9'],
    ['Reducción del compresor antiguo', '−13 dB sobre el transitorio',
     'render offline fase 294d, con cualquier umbral/knee/ratio'],
    ['Suma extrema (slider 2,5×)', 'satura suave en 0,995, sin clip',
     'curva del techo: identidad ≤ 0,75, techo exponencial τ 0,15'],
    ['Ataque a 20 ms del preset Torneo', '0,27-0,40',
     'auditoría _son5_audita.py (iguala al Clásico, 1,84 de ratio ataque/RMS)'],
    ['Crest factor del Torneo', '5,2-7,3', 'generador _son5_genera.py (tanh k 1,4)'],
    ['QA del despliegue', 'qa_version 29/0 · qa_peso 4/0/0 · smoke 39/39',
     'pipeline de la casa, fase 294d (commit d17d3bfa)'],
], [0.34, 0.26, 0.40]),
    'Tabla 7. Medidas de mezcla y verificación del despliegue SON5.',
    partible=True)
story.append(parrafo(
    'Una aclaración honesta sobre la figura 2: son <b>picos máximos '
    'teóricos</b> — el valor que alcanza cada fuente en el golpe más fuerte '
    'posible con volúmenes de fábrica. En juego real, la mayoría de botes '
    'suaves salen por el piso 0,6 de la fórmula de ganancia (0,6/1,0 del '
    'máximo), y la percepción humana de un transitorio de 15 ms depende mucho '
    'más de su ataque y de la banda de presencia (2-12 kHz) que del pico '
    'numérico; por eso el estudio SON5 optimizó el ataque y no solo el '
    'volumen (capítulo 11, Erlandsson 2020).'))

# ======================================================================
# 9. DIAGNOSTICO: POR QUE SE PERCIBE BAJO EN LAS GAFAS
# ======================================================================
story += h1(9, 'Diagnóstico: por qué se percibe bajo en el visor')
story.append(parrafo(
    'La queja del dueño («más allá de los parámetros físicos, es cómo se '
    'siente en las gafas: falta sonoridad, y en una partida real es el sonido '
    'predominante») tiene ahora una explicación técnica completa, con tres '
    'causas encontradas y corregidas y dos limitaciones que siguen abiertas. '
    'Ninguna de las causas corregidas era percepción: eran pérdidas medibles '
    'en la cadena.'))
story.append(h2('9.1. Causas encontradas y ya corregidas'))
story.append(vineta(
    '<b>El compresor «secuestrador silencioso» (causa de fondo, desde r62).</b> '
    'La salida master llevaba un DynamicsCompressor (umbral −16 dB, ratio 5) '
    'pensado para «dar pegada», pero el detector de Chrome ve el click del '
    'bote y aplica la reducción de régimen <b>al buffer entero</b>: −13 dB '
    'medidos en render offline con cualquier combinación de umbral, knee y '
    'ratio (un tono estable pasa intacto; solo los transitorios son '
    'castigados). Por eso subidas de ganancia anteriores (SON4: +6,7 dB al '
    'calco) se comían en la salida. La fase 294d lo sustituyó por el techo '
    'suave, que no tiene detector y no reduce nada.'))
story.append(vineta(
    '<b>Botes mudos del anti-ametralladora.</b> El guard de 60 ms de c12 '
    'silenciaba por completo cualquier bote dentro de la ventana: botes '
    'dobles, esquina+canto y rallies rápidos caían en hueco, y eso era '
    'exactamente el «algunos botes no suenan». Desde la fase 294 atenúa '
    '(×0,5 / ×0,75) en vez de silenciar, y la física emite todos los '
    'eventos de mesa.'))
story.append(vineta(
    '<b>Energía inaudible por el hardware del visor.</b> El pico del calco '
    'original vivía en el rumble de sala por debajo de 100 Hz, banda que los '
    'altavoces pequeños del visor apenas reproducen. El preset Real fue '
    're-normalizado (highpass 130 Hz + makeup) y el Torneo se normaliza por '
    'energía audible 150 Hz-12 kHz: mismo timbre percibido, más nivel útil.'))
story.append(h2('9.2. Limitaciones abiertas (hallazgos de esta revisión)'))
story.append(vineta(
    '<b>El deslizador de calibración no afecta a Clásico ni Realista.</b> En '
    'tableBounce el multiplicador pp_botevol solo entra cuando el preset es '
    'calco (real o torneo): «gn = (esCalco ? 1,08 : 0,72) × (0,6+0,4·s) × '
    '(esCalco ? _boteVol() : 1)». Con Clásico — el preset que el dueño más '
    'ha defendido — el deslizador es inoperante incluso en el bote de prueba '
    'del menú. Es un cambio de una línea en el motor y es la primera '
    'recomendación del capítulo 10.'))
story.append(vineta(
    '<b>La fábrica nace a calibración 1,0 y el visor tiene un canal propio '
    'de volumen del sistema.</b> El nivel útil final depende del volumen '
    'global que el jugador tenga en el sistema del casco, del pp_fxvol '
    'guardado (si algún día se bajó, persiste) y de la acústica del propio '
    'aparato: los altavoces del visor disparan lateralmente junto a la oreja '
    'y una sala silenciosa de noche enmascara menos que una partida real, '
    'donde el bote real es un transitorio seco de ~15 ms con energía 2-12 '
    'kHz que domina la sala. El margen de mezcla ya es correcto (≈12 dB '
    'sobre la música), así que la palanca restante es la ganancia '
    'perceptual, no más picos.'))
story += callouts([
    ('−13 dB', 'aplastamiento medible del compresor antiguo — ya eliminado (294d)'),
    ('60 ms', 'de silencio que el anti-ametralladora imponía — hoy atenúa ×0,5/×0,75'),
    ('<100 Hz', 'banda inaudible en el visor que se comía el pico del calco — re-normalizada'),
])

# ======================================================================
# 10. RECOMENDACIONES Y PLAN SON6
# ======================================================================
story += h1(10, 'Recomendaciones y plan SON6')
story.append(h2('10.1. Lo que el dueño puede hacer hoy (sin desplegar nada)'))
story.append(vineta(
    '<b>Forzar la recarga del PWA en las gafas.</b> El techo suave (294d) '
    'entró hoy a las 12:52 en Pages; sin recarga con instalación de la nueva '
    'caché de service worker, el visor sigue ejecutando el compresor viejo.'))
story.append(vineta(
    '<b>Subir la calibración del bote a 1,6-2,0</b> en Ajustes › Sonido '
    '(con Torneo o Real activos; −/+ suena bote de prueba). A 2,5× el techo '
    'suave satura suave sin clipear: no hay riesgo de distorsión dura.'))
story.append(vineta(
    '<b>Verificar los dos volúmenes que no son del juego:</b> volumen del '
    'sistema del visor y Volumen de efectos (pp_fxvol) a 100 %. Si la música '
    'enmascara en los campeonatos, bajarla a 60-70 % gana sonoridad '
    'percibida de efectos sin tocar nada más.'))
story.append(h2('10.2. Propuesta de desarrollo para la fase SON6'))
story.append(vineta(
    '<b>SON6-1 · Calibración universal:</b> aplicar pp_botevol a los cuatro '
    'presets (una línea en tableBounce). Hallazgo 9.2, impacto directo en la '
    'queja con el preset Clásico.'))
story.append(vineta(
    '<b>SON6-2 · Calibración guiada:</b> al mover el deslizador, sonar '
    'alternados un bote al 100 % y un tono de referencia fijo, para calibrar '
    '«el bote por encima de todo» sin salir del menú, y recordar el último '
    'valor en la propia fila.'))
story.append(vineta(
    '<b>SON6-3 · Fábrica con sonoridad de visor:</b> valor inicial 1,4 en '
    'primer arranque (o perfil «Visor Quest» junto al «Altavoces»), ya que '
    'el techo suave deja headroom hasta 2,5× sin clip.'))
story.append(vineta(
    '<b>SON6-4 · Presencia en el bus de efectos:</b> shelf suave de +2 a +4 '
    'dB en 2-5 kHz conmutado («Modo visor»), dirigido a la banda donde '
    'Gossard et al. sitúan la energía del impacto real y donde los '
    'altavoces del casco son más eficientes.'))
story.append(vineta(
    '<b>SON6-5 · Ducking musical en rally:</b> reaprovechar el duck de la '
    'BSO (250/500 ms ya existentes) para bajar la música 3-4 dB mientras la '
    'bola está viva, liberando espacio al bote sin tocar la mezcla global.'))
story.append(parrafo(
    'Las cinco piezas son independientes y las tres primeras caben en una '
    'fase única; 10.2 no reabre nada de lo corregido (techo, anti-ametralladora '
    'ni normalización) porque actúan por encima de esas capas. Criterio de '
    'aceptación sugerido: con la recarga hecha y calibración ≥1,6, el bote de '
    'prueba del menú debe notarse «por encima de cualquier otra cosa» al '
    'primer pulso, y ningún bote de rally (incluidos dobles y esquina+canto) '
    'puede caer en silencio.'))

# ======================================================================
# 11. REFERENCIAS
# ======================================================================
story += h1(11, 'Referencias')
story.append(parrafo(
    'Las dos referencias científicas del estudio SON5 se verificaron '
    'independientemente para este documento; la tercera se cita tal como la '
    'recoge el estudio interno del proyecto. Las fuentes internas son el '
    'código desplegado y su historial.'))
refs = [
    'Gossard, T. et al. (2024). <i>Sound-Based Spin Estimation in Table '
    'Tennis: Dataset and Real-World Evaluation</i>. arXiv:2409.11760. '
    'https://arxiv.org/abs/2409.11760 — energía del impacto consistentemente '
    'en torno a 11 kHz, firma de ~15 ms, el volumen codifica la fuerza.',
    'Russell, D. A. (2017). <i>Vibroacoustic analysis of table tennis rackets '
    'and balls: The acoustics of ping-pong</i>. Journal of the Acoustical '
    'Society of America, 141(5, Suplemento), 3979. '
    'https://pubs.aip.org/asa/jasa/article/141/5_Supplement/3979 — modos '
    'vibracionales de la bola cáscara hueca y del golpeo bola-pala.',
    'Erlandsson (2020). Referencia del papel del <i>onset</i> en la sonoridad '
    'percibida, tal como la recoge el estudio interno de la fase 294 '
    '(worklog §191 del proyecto): la sonoridad la gobierna el ataque, no el '
    'nivel sostenido.',
    'Fuentes internas CrazyPP: commits de las fases 290 (SON2) a 294d '
    '(techo suave, d17d3bfa); scripts/_son5_genera.py y scripts/_son5_audita.'
    'py; src/game/core/c02_cfg_escena.js (CONFIG_AUDIO y SFX_BOTES); '
    'src/game/modules/audio_engine.js (PP_SFX_REALES_B64, tableBounce, '
    '_techoCurva); src/game/core/c12_pingponggame.js (processEvents, '
    'drawMenuOptsCat, despachos sfxbote/bvol). Despliegue pages aa60cd19 '
    '(3.11.82-SON5, fuente d17d3bfa4, 15/12/2026 12:52).',
]
for r in refs:
    story.append(Paragraph(r, S['biblio']))

# ======================================================================
# BUILD
# ======================================================================
doc.multiBuild(story, onFirstPage=_cab_pie, onLaterPages=_cab_pie)
print('cuerpo_sonido.pdf OK ->', OUT)



