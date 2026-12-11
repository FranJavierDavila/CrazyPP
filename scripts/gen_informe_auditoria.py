# -*- coding: utf-8 -*-
"""Informe de auditoría data-driven · Crazy Ping Pong (cuerpo ReportLab).

Genera el cuerpo del PDF (índice + 6 capítulos + anexo). La portada se
genera aparte con html2poster.js (Template 01) y se fusiona con pypdf.
Paleta: salida literal de pdf.py palette.cascade (seed 227, modo minimal).
"""
import hashlib
import os
import sys

PDF_SKILL_DIR = "/home/z/my-project/skills/pdf"
sys.path.insert(0, os.path.join(PDF_SKILL_DIR, "scripts"))

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (CondPageBreak, KeepTogether, NextPageTemplate,
                                PageBreak, Paragraph, SimpleDocTemplate,
                                Spacer, Table, TableStyle)
from reportlab.platypus.tableofcontents import TableOfContents

# ---------------------------------------------------------------- fuentes
FONT_DIR = "/usr/share/fonts"
pdfmetrics.registerFont(TTFont("NotoSerifSC", f"{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf"))
pdfmetrics.registerFont(TTFont("NotoSerifSC-Bold", f"{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf"))
pdfmetrics.registerFont(TTFont("Noto Sans SC", f"{FONT_DIR}/truetype/chinese/NotoSansSC-Regular.ttf"))
pdfmetrics.registerFont(TTFont("Noto Sans SC Bold", f"{FONT_DIR}/truetype/chinese/NotoSansSC-Bold.ttf"))
pdfmetrics.registerFont(TTFont("FreeSerif", f"{FONT_DIR}/truetype/freefont/FreeSerif.ttf"))
pdfmetrics.registerFont(TTFont("FreeSerif-Bold", f"{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf"))
pdfmetrics.registerFont(TTFont("FreeSerif-Italic", f"{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf"))
pdfmetrics.registerFont(TTFont("FreeSerif-BoldItalic", f"{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf"))
pdfmetrics.registerFont(TTFont("DejaVuSans", f"{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf"))

registerFontFamily("NotoSerifSC", normal="NotoSerifSC", bold="NotoSerifSC-Bold")
registerFontFamily("Noto Sans SC", normal="Noto Sans SC", bold="Noto Sans SC Bold")
registerFontFamily("FreeSerif", normal="FreeSerif", bold="FreeSerif-Bold",
                   italic="FreeSerif-Italic", boldItalic="FreeSerif-BoldItalic")
registerFontFamily("DejaVuSans", normal="DejaVuSans", bold="DejaVuSans")

from pdf import install_font_fallback  # noqa: E402
install_font_fallback()

# ------------------------------------------- paleta (palette.cascade seed 227)
PAGE_BG       = colors.HexColor("#f2f3f3")
SECTION_BG    = colors.HexColor("#e9ebec")
CARD_BG       = colors.HexColor("#e3e7e9")
TABLE_STRIPE  = colors.HexColor("#f2f3f4")
HEADER_FILL   = colors.HexColor("#314650")
COVER_BLOCK   = colors.HexColor("#45616e")
BORDER        = colors.HexColor("#aebdc5")
ICON          = colors.HexColor("#417f9e")
ACCENT        = colors.HexColor("#2e7aa0")
ACCENT_2      = colors.HexColor("#ac5639")
TEXT_PRIMARY  = colors.HexColor("#141616")
TEXT_MUTED    = colors.HexColor("#82898c")
SEM_SUCCESS   = colors.HexColor("#3b7e51")
SEM_WARNING   = colors.HexColor("#a48a58")
SEM_ERROR     = colors.HexColor("#934a44")

TABLE_HEADER_COLOR = HEADER_FILL
TABLE_HEADER_TEXT = colors.white
TABLE_ROW_EVEN = colors.white
TABLE_ROW_ODD = TABLE_STRIPE

# ---------------------------------------------------------------- documento
MARGIN = 2.0 * cm
PAGE_W, PAGE_H = A4
AVAIL_W = PAGE_W - 2 * MARGIN
AVAIL_H = PAGE_H - 2 * MARGIN
OUT = "/home/z/my-project/scripts/informe_body.pdf"

# ---------------------------------------------------------------- estilos
st_body = ParagraphStyle("Body", fontName="FreeSerif", fontSize=10.5,
                         leading=16.5, alignment=TA_JUSTIFY,
                         textColor=TEXT_PRIMARY, spaceAfter=8)
st_h1 = ParagraphStyle("H1", fontName="FreeSerif", fontSize=21, leading=27,
                       textColor=HEADER_FILL, spaceBefore=18, spaceAfter=10)
st_h2 = ParagraphStyle("H2", fontName="FreeSerif", fontSize=14.5, leading=20,
                       textColor=HEADER_FILL, spaceBefore=14, spaceAfter=6)
st_kicker = ParagraphStyle("Kicker", fontName="FreeSerif", fontSize=10,
                           leading=14, textColor=TEXT_MUTED, spaceAfter=4)
st_cell = ParagraphStyle("Cell", fontName="FreeSerif", fontSize=9,
                         leading=12.5, alignment=TA_LEFT,
                         textColor=TEXT_PRIMARY)
st_cell_c = ParagraphStyle("CellC", parent=st_cell, alignment=TA_CENTER)
st_head = ParagraphStyle("Head", fontName="FreeSerif", fontSize=9.2,
                         leading=12.5, alignment=TA_CENTER,
                         textColor=colors.white)
st_mono = ParagraphStyle("Mono", fontName="DejaVuSans", fontSize=8.2,
                         leading=11.5, textColor=TEXT_PRIMARY)
st_caption = ParagraphStyle("Caption", fontName="FreeSerif", fontSize=8.5,
                            leading=12, alignment=TA_CENTER,
                            textColor=TEXT_MUTED, spaceBefore=3, spaceAfter=6)
st_stat = ParagraphStyle("Stat", fontName="FreeSerif", fontSize=19,
                         leading=23, textColor=ACCENT, alignment=TA_CENTER)
st_stat_lbl = ParagraphStyle("StatLbl", fontName="FreeSerif", fontSize=8,
                             leading=11, textColor=TEXT_MUTED,
                             alignment=TA_CENTER)
st_toc_title = ParagraphStyle("TocTitle", fontName="FreeSerif", fontSize=21,
                              leading=27, textColor=HEADER_FILL,
                              spaceAfter=14)
st_quote = ParagraphStyle("Quote", fontName="FreeSerif-Italic", fontSize=10.5,
                          leading=16.5, leftIndent=24, textColor=TEXT_PRIMARY,
                          spaceAfter=8, borderPadding=6)


class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, "bookmark_name"):
            level = getattr(flowable, "bookmark_level", 0)
            text = getattr(flowable, "bookmark_text", "")
            key = getattr(flowable, "bookmark_key", "")
            self.notify("TOCEntry", (level, text, self.page, key))


ROMANOS = {1: "i", 2: "ii", 3: "iii", 4: "iv", 5: "v", 6: "vi", 7: "vii",
           8: "viii", 9: "ix", 10: "x"}


def pie_frontal(canvas, doc):
    """Índice: numeración romana."""
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.4)
    canvas.line(MARGIN, 1.35 * cm, PAGE_W - MARGIN, 1.35 * cm)
    canvas.setFont("FreeSerif", 9)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawCentredString(PAGE_W / 2, 0.9 * cm,
                             ROMANOS.get(doc.page, str(doc.page)))
    canvas.restoreState()


def pie_cuerpo(canvas, doc):
    """Cuerpo: numeración arábiga reiniciada tras el índice."""
    if not hasattr(doc, "_bodyInicio"):
        doc._bodyInicio = doc.page
    elif doc.page < doc._bodyInicio:
        doc._bodyInicio = doc.page
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.4)
    canvas.line(MARGIN, 1.35 * cm, PAGE_W - MARGIN, 1.35 * cm)
    canvas.setFont("FreeSerif", 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 0.9 * cm,
                      "Auditoría data-driven · Crazy Ping Pong v3.11.37-R258")
    canvas.setFont("FreeSerif", 9)
    canvas.drawRightString(PAGE_W - MARGIN, 0.9 * cm,
                           str(doc.page - doc._bodyInicio + 1))
    canvas.restoreState()


def cabecera(canvas, doc):
    canvas.saveState()
    canvas.setFont("FreeSerif", 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, PAGE_H - 1.2 * cm,
                      "AUDITORÍA DE PARÁMETROS · DATA-DRIVEN")
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 1.45 * cm, PAGE_W - MARGIN,
                PAGE_H - 1.45 * cm)
    canvas.restoreState()


def combina(canvas, doc):
    cabecera(canvas, doc)
    pie_cuerpo(canvas, doc)


# --------------------------------------------------------------- utilidades
def H(texto, nivel=0):
    """Encabezado con marcadores de TOC (bookmark attrs)."""
    clave = "h_" + hashlib.md5(texto.encode()).hexdigest()[:8]
    estilo = st_h1 if nivel == 0 else st_h2
    p = Paragraph(f'<a name="{clave}"/><b>{texto}</b>', estilo)
    p.bookmark_name = clave
    p.bookmark_level = nivel
    p.bookmark_text = texto
    p.bookmark_key = clave
    return p


def parrafo(texto, estilo=st_body):
    return Paragraph(texto, estilo)


def seccion(story, titulo, primero):
    """H1 con anti-huérfano determinista: si no queda sitio para el título
    y al menos la mayor parte del primer párrafo (380pt), página nueva."""
    story.append(CondPageBreak(min(AVAIL_H * 0.6, 380.0)))
    story.extend([H(titulo, 0), primero])
    return story


def tabla(filas, anchos, repite=1):
    """Tabla estándar de la casa: celdas en Paragraph, centrada, rayada."""
    datos = []
    for i, fila in enumerate(filas):
        celdas = []
        for j, celda in enumerate(fila):
            if isinstance(celda, Paragraph):
                celdas.append(celda)
            elif i == 0:
                celdas.append(Paragraph(f"<b>{celda}</b>", st_head))
            else:
                estilo = st_cell_c if len(str(celda)) <= 14 else st_cell
                celdas.append(Paragraph(str(celda), estilo))
        datos.append(celdas)
    t = Table(datos, colWidths=anchos, hAlign="CENTER", repeatRows=repite)
    est = [
        ("BACKGROUND", (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
    ]
    for i in range(1, len(datos)):
        est.append(("BACKGROUND", (0, i), (-1, i),
                    TABLE_ROW_ODD if i % 2 else TABLE_ROW_EVEN))
    t.setStyle(TableStyle(est))
    return t


def callout_stats(pares):
    """Fila de cajas de métrica (Data-to-Ink)."""
    n = len(pares)
    w = (AVAIL_W - (n - 1) * 8) / n
    celdas = []
    for grande, etiqueta in pares:
        caja = Table(
            [[Paragraph(f"<b>{grande}</b>", st_stat)],
             [Paragraph(etiqueta, st_stat_lbl)]],
            colWidths=[w - 2])
        caja.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), CARD_BG),
            ("BOX", (0, 0), (-1, -1), 0.8, ACCENT),
            ("TOPPADDING", (0, 0), (-1, 0), 8),
            ("BOTTOMPADDING", (0, 1), (-1, 1), 8),
            ("TOPPADDING", (0, 1), (-1, 1), 2),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        celdas.append(caja)
    fila = Table([celdas], colWidths=[w] * n, hAlign="CENTER")
    fila.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    return fila


def code(texto):
    return Paragraph(texto.replace("&", "&").replace("<", "<")
                     .replace(">", ">"), st_mono)


def convo(c, fila, col, texto, color):
    c.setFillColor(color)
    c.circle(col, fila, 3.2, stroke=0, fill=1)


# ------------------------------------------------------------------ historia
story = []

# --- índice (front matter, romano) ---
toc = TableOfContents()
toc.levelStyles = [
    ParagraphStyle("TOC0", fontName="FreeSerif", fontSize=11.5, leading=17,
                   leftIndent=16, firstLineIndent=-16, spaceBefore=5,
                   textColor=TEXT_PRIMARY),
    ParagraphStyle("TOC1", fontName="FreeSerif", fontSize=10, leading=15,
                   leftIndent=34, firstLineIndent=-16, spaceBefore=2,
                   textColor=TEXT_PRIMARY),
]
story.append(Paragraph("<b>Índice</b>", st_toc_title))
story.append(toc)
story.append(NextPageTemplate("cuerpo"))
story.append(PageBreak())

# =========================================================== 1 · RESUMEN
p1 = parrafo(
    "La pregunta que motiva este informe es directa: <b>¿todos los parámetros "
    "del juego son data-driven y no queda nada hardcodeado?</b> La respuesta, "
    "obtenida tras barrer las 66.172 líneas del código fuente de la build "
    "v3.11.37-R258 (fase 227, commit bed802d, la misma que está desplegada en "
    "producción), es un veredicto matizado: <b>el juego es data-driven de "
    "forma sobresaliente en lo reglamentario, en la dificultad, en el "
    "contenido externo y en la estructura 3D, pero no alcanza el cien por "
    "cien</b>. Existen cuatro bolsas de literales identificadas y "
    "cuantificadas: los números finos de respuesta del motor de física, la "
    "cinemática de la IA rival, los tiempos de game-feel y casi toda la capa "
    "de presentación 2D. Ninguna de ellas es un defecto de calidad del "
    "código; son decisiones de alcance que conviene tener fotografiadas para "
    "poder moverlas a datos cuando el tuneo por feedback visual lo pida.")
seccion(story, "Resumen ejecutivo y veredicto", p1)

story.append(Spacer(1, 10))
story.append(callout_stats([
    ("44", "estructuras de config en c02"),
    ("1.196 × 2", "claves i18n ES / EN"),
    ("7", "JSON externos en runtime"),
    ("40-45 %", "constantes de física inline"),
]))
story.append(Spacer(1, 8))
story.append(callout_stats([
    ("~110", "literales de IA inline"),
    ("~35", "tiempos de game-feel inline"),
    ("1.487", "colores 2D inline (547 rgba + 940 hex)"),
    ("283", "cadenas de fuente 'Outfit' inline"),
]))
story.append(Spacer(1, 12))

story.append(parrafo(
    "Por áreas, el veredicto se desglosa así. <b>Verde</b> (data-driven "
    "real): geometría y física reglamentaria en DIMS, reglas ITTF en "
    "CONFIG_TORNEOS.partido, dificultad y presets de IA en "
    "CONFIG_DIFICULTAD, skins y temas en los registros de c02, la economía "
    "de XP y monedas, los campeonatos completos (manifests externos "
    "validados contra esquema JSON), el diccionario i18n con 1.196 claves "
    "por idioma, y los ajustes persistentes del jugador en 48 claves de "
    "localStorage. <b>Ámbar</b> (centralizado en el propio fichero pero no "
    "externalizado): los bloques TUNE del motor de física (CCD_TUNE, "
    "PADDLE_GEOM, BOTE_TUNE, SOLVER_TUNE, KF_TUNE) y el bloque VP del "
    "protocolo de red, que están nombrados y comentados pero viven en el "
    "mismo archivo que la lógica. <b>Rojo</b> (literal en la lógica): la "
    "capa de respuesta fina del motor, la cinemática de la IA, los tiempos "
    "de game-feel dispersos, los colores y fuentes del canvas 2D, y las "
    "coordenadas de HUD. El capítulo 6 propone un orden de prioridades para "
    "reducir la zona roja con esfuerzo razonable."))

story.append(parrafo(
    "Un matiz importante para leer este informe con justicia: una parte de "
    "lo que aquí se clasifica como literal <b>debe</b> seguir siéndolo. Los "
    "márgenes de seguridad de un algoritmo (un epsilon de 0,004 m en la "
    "cinta de la red, un clamp de estabilidad numérica) no son parámetros de "
    "tuneo sino invariantes del algoritmo, y moverlos a datos solo añadiría "
    "superficie de error. El criterio aplicado en el capítulo 4 distingue "
    "por tanto entre literales <b>de diseño</b> (candidatos claros a ser "
    "datos) y literales <b>de algoritmo</b> (razonablemente inline). El "
    "verdadero problema práctico encontrado no son estos literales, sino "
    "cuatro <b>duplicados</b> en los que el mismo parámetro está escrito dos "
    "veces en sitios distintos: afinar uno desincroniza el otro, y eso sí es "
    "un riesgo de regresión real (capítulo 5)."))

# =========================================================== 2 · MÉTODO
p2 = parrafo(
    "La auditoría se ejecutó sobre el <b>commit bed802d</b>, punta de la "
    "rama principal (v3.11.37-R258, fase 227, «conmutador de música en "
    "partida»), restaurada en limpio desde el repositorio remoto. Conviene "
    "aclarar que la referencia inicialmente indicada, el commit 08245fd, "
    "corresponde a la fase 217 (v3.10.16), diez fases por detrás de la "
    "actual; se auditó la punta actual porque es el código que está en "
    "producción y el que recibirá los cambios futuros. El alcance completo "
    "es src/game: 14 ficheros core (c00 a c13, 51.572 líneas), 4 motores "
    "modulares MOD90 (física, audio, red, IK de avatar, 14.600 líneas) y 4 "
    "piezas HTML de envoltorio; los ficheros de respaldo *.pre_r83 quedaron "
    "excluidos por ser copias históricas.")
seccion(story, "Alcance y método de auditoría", p2)

story.append(parrafo(
    "El método combina tres barridos paralelos especializados con una "
    "verificación manual por muestreo. El primer barrido inventarió todas "
    "las estructuras de configuración nombradas del árbol de fuentes, con "
    "tamaños y consumos; el segundo buscó literales en la lógica de juego "
    "(física, árbitro, IA, red); el tercero rastreó la capa de presentación "
    "(textos, colores, fuentes, rutas, CSS y estado persistente). Después, "
    "cada afirmación relevante se verificó a mano contra el código antes de "
    "entrar en este informe: se reprodujeron las cuentas de fillText (358 "
    "llamadas, 272 sin T() en la línea), de literales rgba (547 exactos), "
    "de claves i18n (1.196 por idioma), y se comprobó literalmente cada "
    "ejemplo de duplicado y de constante citado (gravedad -9.81 en DIMS "
    "línea 10, rebotes de cinta -0.18/0.55/0.75/0.4 en physics_engine "
    "líneas 1945-1954, ESPRINT 7.8 en c06 líneas 1210-1212, entre otros). "
    "Las cifras que siguen son, por tanto, reproducibles con un simple "
    "grep sobre el mismo commit."))

story.append(parrafo(
    "Antes de leer conviene fijar la definición operativa de "
    "<b>data-driven</b> usada en esta auditoría: un parámetro es data-driven "
    "cuando vive en una estructura nombrada e importable (un objeto de "
    "configuración central como DIMS o CONFIG_DIFICULTAD) o en un fichero "
    "externo cargado en tiempo de ejecución (los manifests JSON de "
    "campeonatos, el diccionario de voz), de modo que puede cambiarse sin "
    "tocar la lógica que lo consume. Se considera <b>hardcodeado</b> todo "
    "literal escrito inline en una función de lógica, aunque tenga "
    "comentario justificativo. El estado intermedio —constantes nombradas "
    "declaradas en el mismo fichero del motor— se etiqueta como «central "
    "en fichero», que es mejor que el literal puro pero no permite retocar "
    "desde fuera ni desde datos."))

# =========================================================== 3 · CAPA DE DATOS
p3 = parrafo(
    "El corazón de la capa de datos es <b>c02_cfg_escena.js</b> (2.230 "
    "líneas, 45 declaraciones de nivel superior): la tabla de configuración "
    "central que ya no describe solo la escena, sino el juego entero. La "
    "consume media docena de ficheros y contiene desde la geometría "
    "reglamentaria hasta la economía del perfil. La tabla 1 resume su "
    "inventario agrupado por dominio, con el número aproximado de claves de "
    "cada estructura; en total concentra más de seiscientas claves "
    "paramétricas que la lógica lee y nunca escribe.")
seccion(story, "La capa de datos: lo que sí es data-driven", p3)

story.append(Spacer(1, 6))
t1 = tabla([
    ["Dominio", "Estructuras (claves aprox.)", "Qué gobierna"],
    ["Geometría y física global",
     "DIMS (~83), XR_HZ (7), MESA_ALTOS, MESA_ASPECTOS (5)",
     "Mesa, red, bola, gravedad (-9.81), arrastre, restitución, pala, "
     "tasas 72/90/120 Hz, altura de mesa ajustable y skins de mesa"],
    ["Dificultad e IA",
     "CONFIG_DIFICULTAD (~37), OPPONENT_STYLES (12), SERVE_TUNE (~30)",
     "Presets de IA, fórmula de esfuerzo, ELO de CPU, asistencia de "
     "saque por niveles, estilos de rivales sin trampas"],
    ["Reglas y progresión",
     "CONFIG_TORNEOS (~20), RANGOS_ELO (21), XP_CURVA, XP_ACCION, "
     "MONEDAS_ACCION, CONFIG_RALLY, CONFIG_MEDALLAS, CARRERA_DIVISIONES",
     "Reglas ITTF (11 puntos, ventaja 2, saque cada 2), best-of, "
     "escalera ELO, curva de XP, economía por acción, medallas"],
    ["Contenido y premios",
     "CONFIG_DESAFIO (~12), CONFIG_LOGROS (~13), CONFIG_PIELES",
     "Reto diario determinista por fecha, umbrales y recompensas de "
     "logros, metadatos de pieles de pala"],
    ["Escena y temas",
     "ROOM_THEMES (5), BOLA_ASPECTOS (16), HALL_VARIANTES (6), "
     "COLORS, PAISES (64), AVATARES (24), MARCOS (20)",
     "Temas de sala, skins de bola, variantes del hall, banderas y "
     "avatares procedurales"],
    ["UI y HUD",
     "CONFIG_MENUS (~19), CONFIG_UI_TEMAS (~87), CONFIG_SECCIONES "
     "(~103), ICONOS_MENUS (~28), FIN1_TUNE (~56), ARCANO_CFG (~26)",
     "Panelas del vestíbulo, temas de cartela, rejillas de secciones, "
     "iconos data-URI, pantalla de fin, poderes del Arcano"],
    ["Audio",
     "CONFIG_AUDIO (~19)",
     "Volúmenes, rampas de fundido, invariantes de una melodía, "
     "clamps por impacto"],
], [0.20 * AVAIL_W, 0.40 * AVAIL_W, 0.40 * AVAIL_W])
story.append(t1)
story.append(Paragraph(
    "Tabla 1 · Inventario de c02_cfg_escena.js por dominio (45 estructuras, "
    "600+ claves).", st_caption))
story.append(Spacer(1, 8))

story.append(parrafo(
    "Los motores MOD90 siguen el mismo patrón con su propia convención: "
    "reciben la config de c02 inyectada al inicializar (initPhysicsEngine "
    "recibe DIMS y SERVE_TUNE; initAudioEngine recibe TLang y CONFIG_AUDIO) "
    "y además declaran <b>bloques TUNE nombrados en su cabecera</b> para sus "
    "números finos: en physics_engine, CCD_TUNE (11 claves del barrido "
    "continuo, expuesto en window.__ppDebug.ccdTune), PADDLE_GEOM (~17, "
    "única fuente de verdad de la geometría de la pala calibrada del GLB), "
    "BOTE_TUNE (6), SOLVER_TUNE (7) y KF_TUNE (5, filtro Kalman); en "
    "net_engine, el bloque VP (~40 claves del protocolo binario: POSE_HZ 60, "
    "SNAP_HZ 20, INTERP_MIN 40, EXTRAP_MAX 0.160, MAX_BALL_SPEED 30, entre "
    "otras). Estos bloques son data-driven por convención aunque vivan en "
    "el fichero del motor: tienen nombre, comentario de origen y punto de "
    "consumo único. Lo que queda fuera de ellos se audita en el capítulo 4."))

story.append(parrafo(
    "En segundo lugar, <b>el contenido externo es genuinamente data-driven "
    "y hasta tiene esquema de validación</b>. Los cinco campeonatos "
    "(oeste, magia, locura, estacion_orbital, halloween) viven en "
    "public/championships como JSON: championships.json (índice con carga "
    "diferida), championship.schema.json (contrato con requeridos "
    "id/version/contract/title/description/rival/storage/assets y opcionales "
    "de 32 claves de gameplay), y un manifest por campeonato que define la "
    "personalidad del rival (5 rasgos), sus 12 estados, el nivel completo, "
    "poderes, fases, audio y recompensas; el cargador (c11) los valida en "
    "runtime contra el esquema. A esto se suman voz_es.json y voz_en.json "
    "(112 frases habladas por idioma que rellenan VOICE_B64 al aterrizar), "
    "el MANIFEST.json del vendor de three.js vendado, y PAGES-VERSION.txt "
    "como sello de versión del Service Worker. Cambiar un campeonato no "
    "requiere tocar una línea de código del juego."))

story.append(parrafo(
    "En tercer lugar, <b>los textos están casi por completo en el "
    "diccionario</b>: I18N_STRINGS en c00 declara 1.196 claves en español y "
    "las mismas 1.196 en inglés, la función T(key, params) resuelve con "
    "placeholders {v} y {n}, y la casa la usa sistemáticamente "
    "(this._uiCase(T('clave'))). Las fugas existen pero son excepciones "
    "acotadas (sección 4.6). Por último, la <b>configuración del jugador</b> "
    "es también una capa de datos: 48 claves literales de localStorage "
    "(pp_* y ppxr_*) más tres familias dinámicas (pp_intro_*, pp_champ_*, "
    "pp_arcade_*) persisten preferencias de audio, skins, telemetría, "
    "tutorial y progreso; su problema no es la existencia sino la dispersión "
    "(170+ llamadas directas sin almacén central, sección 4.7). Cerran el "
    "inventario DEPS.json y VERSION.json, que no se leen en runtime sino "
    "que gobiernan el build y el SDK de refactor."))

# =========================================================== 4 · HARDCODEADO
p4 = parrafo(
    "Esta sección fotografía las bolsas de literales restantes, área por "
    "área, con ejemplos verificables por fichero y línea. El criterio de "
    "clasificación combina dos preguntas: ¿es un parámetro que el dueño "
    "puede querer tunear (de diseño) o un invariante numérico del "
    "algoritmo (de algoritmo)? y ¿cuántos son? Donde la densidad es alta, "
    "el coste de cada ajuste por feedback visual crece: hay que recompilar, "
    "y cada cambio toca código productivo.")
seccion(story, "Lo que sigue hardcodeado, área por área", p4)

story.append(H("Física: los números finos de respuesta (40-45 % inline)", 1))
story.append(parrafo(
    "En physics_engine.js conviven ~110-130 constantes que afectan a la "
    "simulación. Unas 45 viven en los bloques TUNE del propio fichero y "
    "unas 30 más llegan de DIMS y SERVE_TUNE; quedan <b>entre 50 y 70 "
    "literales inline (~40-45 %)</b>, casi todos de respuesta de contacto. "
    "Los grupos más notables: los rebotes de la cinta de la red "
    "(vel.z × -0.18, vel.x × 0.55, vel.y × 0.75, spin × 0.4, líneas "
    "1945-1948) y del cuerpo de la red (0.35/0.4/0.5, líneas 1952-1954); "
    "los cuatro rebotes de techo y paredes (vel × -0.4, líneas 2008-2027); "
    "el suelo con dos regímenes (muerto si impact < 0.3 con fricción "
    "0.9/0.9, vivo con vel.y = impact × 0.45 y arrastres 0.85/0.35); la "
    "esponja no lineal de la goma ((impact - 0.8) / 6.5 sobre una curva "
    "0.68→0.90, líneas 1306-1307); la rampa de asistencia de golpeo "
    "((actSpeed - 1.2) / 1.8, línea 948); los tres relojes anti "
    "doble-golpe (0.010/0.035 y 0.22/0.05 s, líneas 1688-1689); y los "
    "topspin y velocidades literales de los poderes (el misil del Súper "
    "Imán lanza con spin -32 rad/s fijo, línea 1635). De algoritmo, y por "
    "tanto razonablemente inline, son en cambio el paso fijo "
    "MAX_SUBSTEP_DT = 1/480 y los epsilones de estabilidad del solver."))
story.append(Spacer(1, 4))
t2 = tabla([
    ["Grupo (fichero:línea)", "Literales", "Clase"],
    ["Cinta de la red (pe:1945-1948)", "-0.18 / 0.55 / 0.75 / 0.4", "Diseño"],
    ["Cuerpo de la red (pe:1952-1954)", "0.35 / 0.4 / 0.5", "Diseño"],
    ["Techo y paredes de la sala (pe:2008-2027)", "× -0.4 (4 sitios)", "Diseño"],
    ["Suelo, dos regímenes (pe:1979-1998)",
     "0.3 / 0.9 / 0.9 / 0.5 / 0.45 / 0.85 / 0.35", "Diseño"],
    ["Esponja de goma (pe:1306-1307)",
     "(i-0.8)/6.5 · e 0.68→0.90", "Diseño"],
    ["Rampa de asistencia (pe:948)", "(v-1.2)/1.8", "Diseño"],
    ["Relojes anti doble-golpe (pe:1688-1689)",
     "0.010/0.035 · 0.22/0.05 s", "Diseño"],
    ["Paso fijo del integrador (pe:36)", "1/480, cap 96 subpasos", "Algoritmo"],
], [0.46 * AVAIL_W, 0.34 * AVAIL_W, 0.20 * AVAIL_W])
story.append(t2)
story.append(Paragraph(
    "Tabla 2 · Literales de respuesta en physics_engine.js (pe). "
    "Verificados línea a línea sobre bed802d.", st_caption))
story.append(Spacer(1, 8))

story.append(H("IA rival: la bolsa más grande (~110 literales)", 1))
story.append(parrafo(
    "El árbitro (Rules) es prácticamente 100 % data-driven: lee las reglas "
    "de CONFIG_TORNEOS.partido y los umbrales de CONFIG_LOGROS; solo "
    "quedan inline los 8 segundos de auto-revancha en dos sitios (c06:668 y "
    "c06:680), la fórmula de rotación de sacador por juego impar y un "
    "fallback -1.6 del centro de mesa que es en realidad un duplicado "
    "(capítulo 5). La bolsa grande es la <b>cinemática de la IA (OpponentAI, "
    "~1.200 líneas)</b>: consume ~25 valores de las tablas de dificultad "
    "pero contiene ~90-120 literales propios. Destacan la forma del error "
    "(gauss mezcla dos uniformes 0.7/0.3, c06:727-729), el error vertical "
    "fijo (× 0.6, c06:1432), la preferencia de drive (0.55 de probabilidad "
    "con bola centrada, c06:1440), el esprint con velocidad máxima de "
    "piernas 7.8 m/s y mínimo 1.8 (c06:1210-1212), el tope de paso por "
    "frame de 0.13 m (c06:1233), la ventana de contacto de 0.085 m con "
    "anticipación 2/60 (c06:1255), la selección de golpe con umbrales "
    "literales (bloqueo si bola > 6.5 m/s, push con rShot < 0.5) y sus "
    "recetas por golpe (smash depthRel 0.72+0.32 con spin 16+8; dejada "
    "T 0.92+0.25; push T minT+0.14+0.2; drive 0.62+0.5), y el reparto de "
    "fallo mishit 50/30/20 con velocidades literales (c06:1923-1937). Es "
    "el área con mejor ratio beneficio/esfuerzo para externalizar, porque "
    "tunear la IA por feedback del dueño es precisamente la operación más "
    "frecuente del proyecto."))

story.append(H("Reglas y tiempos de game-feel (~35 literales)", 1))
story.append(parrafo(
    "Las reglas de puntuación son datos, pero sus tiempos circundantes no "
    "siempre. Inline en c12 y c06 quedan: la gracia exacta de 2,0 s tras el "
    "cartel de NUEVO SET (_setGateT = 2.0, c12:27455, literal de la "
    "petición del dueño), el dedupe de 80 ms del mapa de calor (c12), los "
    "600 ms de gracia de mano en saque (c12:24147), la caducidad de 2,5 s "
    "de la bola remota retenida (c12:16880), el rescate de saque caído a "
    "los 8 s (c12:24215), la duración del lanzamiento de la IA "
    "(AI_TOSS_T = 0.55 s) y el golpe de demo (0.22 s), los 8 s de "
    "auto-revancha del árbitro (dos sitios), la coreografía de la fanfarria "
    "(entrada /0.45, pulso sin(t×5.2)×0.045, fade /4) y la batería de "
    "timeouts del menú y tutorial (2600/4700/5000/400/1200/2500/350/900 ms). "
    "En la red, fuera del bloque VP quedan ~20 umbrales inline: el envío de "
    "control a 30 Hz (0.033 s), el watchdog de silencio con tres umbrales "
    "según el estado ICE (30000/25000/12000 ms), los dedupes de golpeo "
    "(150 ms), la calidad «excelente» (ping < 60, jitter < 15, pérdida "
    "< 2 %) y varios timeouts de señalización (15000/22000/4000 ms). "
    "Casi todos llevan comentario de incidencia en vivo que los justificó; "
    "el problema no es su legitimidad sino su dispersión."))

story.append(H("Presentación 2D: colores, fuentes y coordenadas", 1))
story.append(parrafo(
    "La capa de presentación canvas es la menos data-driven del proyecto. "
    "<b>Colores</b>: 547 literales rgba y ~940 hex en los ficheros core "
    "(1.487 puntos), concentrados en c12 (313/440), c13 (111/141) y c08 "
    "(102/133). El objeto central COLORS existe en c02 pero su consumo en "
    "la capa UI es cero: los temas centralizados reales son ROOM_THEMES, "
    "los aspectos de mesa/bola y FIN1_TUNE.heatTermico, todos del lado 3D. "
    "<b>Fuentes</b>: 283 cadenas inline repiten la familia «Outfit, "
    "system-ui, sans-serif» (193 en c12, 87 en c08, 75 en c13) sin "
    "constante central; la declaración @font-face sí es única. "
    "<b>Coordenadas</b>: los paneles mayores usan objetos nombrados "
    "(FIN1_TUNE con 51 usos de FT en la cartela de fin, DIMS en la escena) "
    "pero el HUD fino va a coordenadas peladas con factores locales tipo "
    "kC = wC/972. <b>CSS</b>: ~210 valores entre 00_head.html (83 colores, "
    "~107 px), 07_tail y 04_boot, sin custom properties, e incluyendo CSS "
    "muerto de la portada retirada (.bgblur, .rays, .star con display:none) "
    "que sigue en el bundle."))

story.append(H("Rutas de assets, red y textos fuera del diccionario", 1))
story.append(parrafo(
    "Las <b>rutas de assets</b> (~150 literales) mezclan tres mecanismos: "
    "constantes nombradas para la voz de poderes (VOZ_PODER_*/VOZ_SEL_* en "
    "c12, ~30 rutas), el manifiesto externo de campeonatos, y literales "
    "directos para assets/ui y la música de salones; las imágenes de normas "
    "de cada campeonato están escritas una a una en c11 fuera de su propio "
    "manifest, que es una incoherencia fácil de cerrar. La <b>red</b> está "
    "razonablemente centralizada: un endpoint de telemetría del que c09 "
    "deriva la base /api, PeerJS con override configurable PP_SIGNAL_ENDPOINT "
    "y dos STUN literales; cinco puntos en total, sin credenciales en "
    "código. Los <b>textos fuera de T()</b> suman ~90 puntos de fuga sobre "
    "un diccionario de 1.196 claves: 38 fillText con literal real (títulos "
    "como 'PRO TRAINING' en c08:2890 o 'MODO DEPURACIÓN' en c11:929, el "
    "fallback 'Métricas' de c08:1486), 32 ternarios bilingües "
    "__ppLang === 'en' solo en c12 que se saltan el diccionario, las "
    "unidades ('km/h', 'RPM'), el branding de las bolas ('CRAZY') y los "
    "textos ES/EN literales de la pantalla de error pre-boot. Las de las "
    "283 restantes sin T() en la línea son números, símbolos y valores "
    "procedurales, que no requieren traducción."))

story.append(H("Estado persistente disperso (localStorage)", 1))
story.append(parrafo(
    "Hay 47 claves únicas más tres familias dinámicas repartidas en 8 "
    "ficheros con más de 170 llamadas directas localStorage.getItem/"
    "setItem, sin almacén central ni capa de acceso. Existe convención de "
    "versión en el sufijo _v1 y un guard de debug sobre Storage.setItem que "
    "suprime escrituras de las claves de progreso en modo QA, pero el "
    "registro de claves no existe como dato: está repartido por el código. "
    "Esto no es hardcodeo de parámetros del juego sino de la capa de "
    "persistencia, y su coste hoy es operativo (cambiar el nombre de una "
    "clave exige grep global); lo señalamos porque un registro central de "
    "claves (STORAGE_KEYS como constante) cerraría la última bolsa de "
    "strings mágicas del runtime."))

# =========================================================== 5 · DUPLICADOS
p5 = parrafo(
    "El hallazgo de mayor riesgo operativo de la auditoría no son los "
    "literales aislados sino <b>cuatro parámetros escritos dos veces</b> en "
    "sitios distintos. En un juego que se afina por feedback visual del "
    "dueño —como es el caso, documentado en los comentarios de fase—, el "
    "patrón «ajusto el valor en la config, el juego sigue comportándose "
    "igual porque hay una copia inline» genera regresiones difíciles de "
    "diagnosticar. Los cuatro casos, verificados en el commit:")
seccion(story, "Duplicados peligrosos: el mismo parámetro, dos veces", p5)
story.append(Spacer(1, 4))
t3 = tabla([
    ["Parámetro", "Copia A (config)", "Copia B (inline)", "Riesgo"],
    ["Geometría mango-hoja de la pala",
     "PADDLE_GEOM / CCD_TUNE (physics_engine:134, 91)",
     "clampPaddlePose: D = 0.1303, hHalf = 0.05 (c12:26723-26729)",
     "Afinar el CCD deja la anti-colisión con medidas viejas: la pala se "
     "hunde en la mesa o flota"],
    ["Centro de la mesa",
     "DIMS.tableCenterZ (c02)",
     "fallback : -1.6 en c06:533",
     "Si se mueve la mesa en DIMS, la IA usa -1.6 en el fallback y "
     "apunta a un sitio que ya no existe"],
    ["Radio de asistencia de golpeo",
     "DIMS.hitAssistRadius",
     "HIT_ASSIST_BASE = 0.05 (physics_engine:912)",
     "Dos fotos del mismo parámetro; la inicial del motor puede quedar "
     "desfasada de la del config"],
    ["Umbral de bola en reposo",
     "DIMS (umbral de reposo)",
     "0.65 × 0.65 = 0.4225 m<super>2</super>/s<super>2</super> (pe:1230)",
     "El «bola realmente quieta» del motor y el del config divergen "
     "silenciosamente al afinar"],
], [0.20 * AVAIL_W, 0.26 * AVAIL_W, 0.30 * AVAIL_W, 0.24 * AVAIL_W])
story.append(t3)
story.append(Paragraph(
    "Tabla 3 · Duplicados verificados en bed802d (pe = physics_engine.js).",
    st_caption))
story.append(Spacer(1, 8))
story.append(parrafo(
    "La corrección de los cuatro es mecánica y de bajo riesgo: que la copia "
    "inline lea el mismo símbolo de config (o que la constante del motor se "
    "calibre una única vez desde DIMS en initPhysicsEngine, como ya hace "
    "HIT_ASSIST_BASE con su foto en la inicialización). Ninguno exige "
    "rediseño; todos cerrarían la única vía real de regresión silenciosa "
    "detectada. Merecen una fase corta propia, con sus probes de "
    "regresión re-anclados, antes de cualquier trabajo de externalización "
    "grande del capítulo 6."))

# =========================================================== 6 · EVALUACIÓN
p6 = parrafo(
    "La tabla 4 resume la salud data-driven por área. La lectura general es "
    "positiva: el esqueleto paramétrico del juego está construido y bien "
    "disciplinado (DIMS es la fuente de verdad que ya no se discute, el "
    "contenido externo tiene esquema, el i18n es ejemplar), y lo que falta "
    "es una cola de afinado, no un agujero de arquitectura. En porcentaje "
    "aproximado de parámetros de diseño bajo control de datos: "
    "<b>reglamentario y escena ~100 %</b>, reglas y progresión ~95 %, "
    "contenido externo 100 %, red ~60 % (VP concentra lo estructural), "
    "física de respuesta ~55-60 %, IA ~25 %, presentación 2D ~10 % y "
    "persistencia de jugador sin registro central.")
seccion(story, "Evaluación global y hoja de ruta", p6)
story.append(Spacer(1, 4))
t4 = tabla([
    ["Área", "Estado", "Evidencia principal"],
    ["Geometría y física reglamentaria", "VERDE",
     "DIMS (~83 claves) única fuente; la lógica no repite medidas"],
    ["Reglas, dificultad y progresión", "VERDE",
     "CONFIG_TORNEOS.partido, CONFIG_DIFICULTAD, economía en datos"],
    ["Contenido externo (campeonatos, voz)", "VERDE",
     "JSON + schema validado en runtime; cero código por campeonato"],
    ["i18n", "VERDE",
     "1.196 × 2 claves; fugas ~90 puntos, excepciones acotadas"],
    ["Motores MOD90 (TUNEs internos)", "ÁMBAR",
     "Nombrados y comentados pero en el fichero del motor"],
    ["Física de respuesta", "ÁMBAR/ROJO",
     "~50-70 literales inline (40-45 %) + 3 duplicados"],
    ["IA rival (cinemática)", "ROJO",
     "~110 literales frente a ~25 de las tablas de dificultad"],
    ["Tiempos de game-feel y red", "ÁMBAR/ROJO",
     "~35 inline en c12/c06 + ~20 fuera de VP, con comentario"],
    ["Presentación 2D (color/fuente/layout)", "ROJO",
     "1.487 colores, 283 fuentes, coordenadas peladas, CSS plano"],
    ["Persistencia de jugador", "ÁMBAR",
     "48 claves + 3 familias en 8 ficheros sin registro central"],
], [0.30 * AVAIL_W, 0.14 * AVAIL_W, 0.56 * AVAIL_W])
story.append(t4)
story.append(Paragraph("Tabla 4 · Semáforo por área sobre bed802d.",
                       st_caption))
story.append(Spacer(1, 8))

story.append(H("Hoja de ruta propuesta (por prioridad y coste)", 1))
story.append(parrafo(
    "<b>P1 · Cerrar los cuatro duplicados (fase corta, riesgo bajo).</b> Que "
    "clampPaddlePose lea PADDLE_GEOM/CCD_TUNE, que el fallback de c06 use "
    "DIMS sin literal, que HIT_ASSIST_BASE se derive de DIMS y que el "
    "umbral de reposo se unifique. Es la única parte que elimina un riesgo "
    "de regresión real, y cabe en una fase con probes re-anclados. "
    "<b>P2 · RESP_TUNE en physics_engine (1-2 fases).</b> Subir los ~50-70 "
    "literales de respuesta (tablas 2) a un bloque nombrado al inicio del "
    "motor, como ya existe CCD_TUNE: mismo fichero, pero punto único de "
    "edición con comentario de origen; exponerlo en __ppDebug como los "
    "otros. <b>P3 · La IA a datos (2 fases).</b> Traslada la cinemática "
    "(ESPRINT, ventana de contacto, recetas de golpe, mishit) a una "
    "estructura en c02 junto a CONFIG_DIFICULTAD, con presets por estilo; "
    "es el área que más se tunea y la que más gana."))
story.append(parrafo(
    "<b>P4 · Paleta y fuente central (1 fase).</b> Un objeto TEMA_UI "
    "(colores del canvas) y una constante FONT_CSS en c02, con migración "
    "progresiva por fichero; no exige tocar las coordenadas. <b>P5 · Las "
    "normas de campeonatos al manifest (pequeña).</b> Mover las rutas "
    "inline de c11 al JSON externo que ya existe para cada campeonato, que "
    "es el único hueco del modelo externo. <b>P6 · Registro de claves "
    "localStorage (1 fase).</b> Un STORAGE_KEYS central y helpers de "
    "lectura/escrita con versión. <b>P7 · Textos residuales a T() "
    "(trabajo menor, acumulativo).</b> Los ~38 fillText literales y los 32 "
    "ternarios de c12, sin prisa, repartidos en las fases que ya toquen "
    "esos ficheros. En cambio, <b>no recomendamos</b> externalizar los "
    "epsilones de algoritmo ni intentar una UI 2D totalmente declarativa: "
    "el coste supera el beneficio y la casa ya distingue bien ambos mundos. "
    "Con P1 a P3 ejecutadas, la respuesta a la pregunta del dueño pasa a "
    "ser «sí, salvo la capa de presentación estética», y con P4 a P7 el "
    "código queda en estado de data-driven completo defendible."))

# =========================================================== ANEXO
pax = parrafo(
    "Las cifras clave de este informe se reprodujeron manualmente sobre el "
    "commit auditado. Comandos y resultados, para que cualquiera pueda "
    "refrescarlos tras las próximas fases: claves i18n por idioma, densidad "
    "de fillText y rgba, los TUNEs del motor, los literales de cinta de red "
    "y la cinemática de la IA, y los duplicados. Si tras ejecutar la hoja "
    "de ruta se repite esta batería, la comparación de números mide el "
    "progreso sin ambigüedad.")
seccion(story, "Anexo: verificación numérica reproducible", pax)
story.append(Spacer(1, 4))
t5 = tabla([
    ["Comprobación", "Resultado", "Verificado"],
    ["Estructuras de nivel superior en c02_cfg_escena.js",
     "45 declaraciones const/export", "grep -c"],
    ["Claves i18n (bloque es: 33-1381 / en: 1382-2700)",
     "1.196 y 1.196", "grep -cE"],
    ["fillText en core / sin T() en la línea",
     "358 / 272 (mayoría números y símbolos)", "grep -rn"],
    ["Literales rgba en core", "547 (c12 313 · c13 111 · c08 102)",
     "grep -rh"],
    ["Gravedad en DIMS", "-9.81 (c02:10)", "lectura directa"],
    ["Rebotes de cinta de red", "-0.18/0.55/0.75/0.4 (pe:1945-1948)",
     "lectura directa"],
    ["Gauss de la IA y esprint", "0.7/0.3 (c06:727) · 7.8/1.8 (c06:1210)",
     "lectura directa"],
    ["clampPaddlePose D/hHalf", "0.1303 / 0.05 (c12:26723-26729)",
     "lectura directa"],
    ["Fallback centro de mesa", ": -1.6 (c06:533)", "lectura directa"],
    ["Bloques TUNE del motor",
     "CCD_TUNE:91 · PADDLE_GEOM:134 · BOTE_TUNE:163 · SOLVER_TUNE:189 · "
     "KF_TUNE:215", "grep -n"],
    ["Manifests externos",
     "5 campeonatos + schema + championships.json + voz ES/EN",
     "find public"],
], [0.42 * AVAIL_W, 0.40 * AVAIL_W, 0.18 * AVAIL_W])
story.append(t5)
story.append(Paragraph(
    "Tabla 5 · Batería de verificación (pe = physics_engine.js, "
    "c02/c06/c12 = core).", st_caption))

# ------------------------------------------------------------------- build
doc = TocDocTemplate(
    OUT, pagesize=A4,
    leftMargin=MARGIN, rightMargin=MARGIN,
    topMargin=MARGIN, bottomMargin=1.9 * cm,
    title="Auditoría data-driven del código de Crazy Ping Pong",
    author="Z.ai", creator="Z.ai",
    subject="Verificación de parámetros data-driven vs hardcodeados")

from reportlab.platypus.frames import Frame  # noqa: E402
from reportlab.platypus import PageTemplate  # noqa: E402

frame_f = Frame(MARGIN, 1.9 * cm, AVAIL_W, PAGE_H - MARGIN - 1.9 * cm,
                id="frente")
frame_c = Frame(MARGIN, 1.9 * cm, AVAIL_W, PAGE_H - MARGIN - 1.9 * cm,
                id="cuerpo")
doc.addPageTemplates([
    PageTemplate(id="frente", frames=[frame_f], onPage=pie_frontal),
    PageTemplate(id="cuerpo", frames=[frame_c], onPage=combina),
])

doc.multiBuild(story)
print("OK cuerpo:", OUT)
