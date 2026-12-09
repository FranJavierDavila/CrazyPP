#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Construye download/transcripcion_voz_tutorial.xlsx desde las fuentes
extraídas (voz_datos_extraidos.json) + las transcripciones ASR disponibles.

Hojas:
  1 · VOZ DEL TUTORIAL   (los 31+2 clips tutv/tutok/tutotra: momento,
                          transcripción ASR ES y EN, confianza, fichero)
  2 · GUION EN PANTALLA  (los 102 textos tut_* del tutorial, ES + EN)
  3 · ATOMOS DEL MEGAFONO(átomos de voz ES/EN con texto exacto del
                          generador + frases completas VOICE_FULL)
  4 · COMO ENTREGAR LOS AUDIOS (instrucciones de integración)
"""
import glob
import json
import os
import re
import sys

REPO = '/home/z/my-project'
SKILL = f'{REPO}/skills/xlsx'
sys.path.insert(0, os.path.join(SKILL, 'templates'))
from base import *  # noqa: F401,F403 — tokens y estilos del skill
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

DATOS = json.load(open(f'{REPO}/download/voz_datos_extraidos.json',
                       encoding='utf-8'))
ASR_DIR = f'{REPO}/scripts/voz_clips_tutv/asr'


# ---------- sentido aproximado de los clips donde la ASR no fiable -------
GLOSAS = {
    'tutv0a': 'Bienvenido a la academia de ping pong (saludo de entrada)',
    'tutv10a': 'Ya lo sabes todo: pulsa JUGAR YA — nos vemos en la mesa',
    'tutv10b': 'Bienvenido al Circuito Campeón',
    'tutv1a': 'Presenta tus mandos: el de la izquierda y el de la derecha',
    'tutv1c': 'Invita a pulsar GRIP (el botón de agarre, a la izquierda)',
    'tutv1d': 'Pide inclinar el mando en todas las direcciones',
    'tutv3a': 'Presenta el saque de demostración del profesor sobre la mesa',
    'tutv4a': 'Da paso al intercambio: ahora devuelve el profesor',
    'tutv4b': 'Explica cómo se gana un intercambio',
    'tutv6a': 'La práctica: el profesor da varias bolas y tú las devuelves',
    'tutv8a': 'Los 6 modos de juego: partido, supervivencia, multijugador '
              'y campeonatos',
    'tutok': 'Refuerzo breve tipo «¡Bien! / ¡OK!» (ASR no recuperó '
             'palabras reconocibles)',
}


def lee_asr(clave, lang):
    ruta = f'{ASR_DIR}/{clave}_{lang}.json'
    if not os.path.isfile(ruta):
        return '', 'pendiente'
    d = json.load(open(ruta, encoding='utf-8'))
    t = (d.get('text') or '').strip()
    if not t:
        return '', 'vacía'
    if re.search(r'[\u4e00-\u9fff]', t):
        glosa = GLOSAS.get(clave, '')
        txt = (f'«{glosa}»' if glosa
               else '(sentido no recuperable por ASR)')
        conf = ('baja — el reconocedor falla el idioma en este clip; el '
                'guion oficial de la pizarra de ese paso está en la '
                'hoja GUION EN PANTALLA')
        return txt, conf
    return t, 'alta'


# ---------- paso/momento de cada clip (del VOCES_PASO y narra() de c13) ---
PASOS = [
    ('tutv0a', '0 · BIENVENIDA — al entrar en la Academia'),
    ('tutv0b', '0 · BIENVENIDA — al entrar (2ª frase)'),
    ('tutv1a', '1 · TU MANDO, TU RAQUETA — al entrar el paso'),
    ('tutv1b', '1 · TU MANDO, TU RAQUETA — al entrar (2ª frase)'),
    ('tutok',  '1 · refuerzo «¡Bien!» antes de cada instrucción de acción'),
    ('tutv1c', '1 · acción cumplida 1 (botón/grip)'),
    ('tutv1d', '1 · acción cumplida 2'),
    ('tutv1e', '1 · acción cumplida 3'),
    ('tutv1f', '1 · vaivén — intro'),
    ('tutv2a', '1 · vaivén — instrucción'),
    ('tutv2b', '1 · vaivén — «Muévela de lado a lado, con firmeza» '
               '(citado literal en release r70)'),
    ('tutv3a', '2 · EL SAQUE — demo del profesor (entrada)'),
    ('tutv3b', '2 · EL SAQUE — demo del profesor (primer ciclo)'),
    ('tutv3c', '2 · EL SAQUE — ahora los tuyos'),
    ('tutv3d', '2 · EL SAQUE — en la práctica'),
    ('tutv4a', '3 · EL INTERCAMBIO — al entrar el paso'),
    ('tutv4b', '3 · EL INTERCAMBIO — al ganarlo'),
    ('tutv5a', '4 · EL MARCADOR — al entrar el paso'),
    ('tutv5b', '4 · EL MARCADOR — narración secundaria'),
    ('tutv6a', '5 · LA PRÁCTICA — al entrar (6 devoluciones)'),
    ('tutv6b', '5 · LA PRÁCTICA — al entrar (2ª frase)'),
    ('tutv7a', '6 · LOS BOTONES — al entrar el paso'),
    ('tutv8a', '7 · LOS MODOS — al entrar'),
    ('tutv8b', '7 · LOS MODOS — con calma (r74)'),
    ('tutv8c', '7 · LOS MODOS — tercera frase'),
    ('tutv9a', '7 · LOS MODOS — campeonatos (r78)'),
    ('tutv9c', '7 · LOS MODOS — campeonatos (2ª)'),
    ('tutv9b', '7 · LOS MODOS — campeonatos (3ª)'),
    ('tutv10a', '8 · ¡A JUGAR! — frase 1'),
    ('tutv10b', '8 · ¡A JUGAR! — frase 2 (Circuito Campeón)'),
    ('tutotra', 'reintentos — suena al fallar saque/práctica/intercambio '
                '«Otra vez»'),
]
FICHERO = ('Con nombre <clave>.ogg — el juego lo lee incrustado en '
           'public/assets/audio/voz_<idioma>.json (ver hoja 4)')


def hoja_tabla(wb, nombre, titulo, cabeceras, filas, anchuras=None,
               notas=None):
    ws = wb.create_sheet(nombre)
    last_col = len(cabeceras) + 1
    setup_sheet(ws, title=titulo, last_col=last_col)
    for c, h in enumerate(cabeceras, 2):
        ws.cell(row=4, column=c, value=h)
    style_header_row(ws, row_num=4, col_start=2, col_end=last_col)
    for i, fila in enumerate(filas):
        rn = 5 + i
        for c, v in enumerate(fila, 2):
            ws.cell(row=rn, column=c, value=v)
        style_data_row(ws, row_num=rn, col_start=2, col_end=last_col,
                       row_index=i)
    fila_fin = 5 + len(filas) + 1
    if notas:
        for j, nota in enumerate(notas):
            celda = ws.cell(row=fila_fin + j, column=2, value=nota)
            celda.font = font_caption()
    if anchuras:
        from openpyxl.utils import get_column_letter
        for c, an in enumerate(anchuras, 2):
            ws.column_dimensions[get_column_letter(c)].width = an
    ws.freeze_panes = 'C5'
    return ws


wb = Workbook()
wb.remove(wb.active)

# ══ Hoja 1 · VOZ DEL TUTORIAL ══════════════════════════════════════════
filas = []
for clave, momento in PASOS:
    es, conf_es = lee_asr(clave, 'es')
    en, conf_en = lee_asr(clave, 'en')
    filas.append([clave, momento, es, conf_es, en, conf_en, FICHERO])
hoja_tabla(
    wb, 'VOZ DEL TUTORIAL',
    'Voz del tutorial (Academia) — clips tutv · transcripción ASR',
    ['Clave', '¿Cuándo suena?', 'Texto ES (transcripción)',
     'Confianza ES', 'Texto EN (transcripción)', 'Confianza EN',
     'Fichero esperado'],
    filas, anchuras=[10, 34, 52, 22, 44, 22, 26],
    notas=['Procedencia: transcripción automática (ASR) del audio REAL '
           'embebido en voz_es.json / voz_en.json. Confianza «alta» = '
           'resultado legible en el idioma del clip. Donde el '
           'reconocedor no alcanzó el idioma se entrega el SENTIDO '
           'aproximado entre «» — regrabable con libertad; el texto '
           'oficial de la pizarra de cada paso está en la hoja GUION EN '
           'PANTALLA.',
           'El texto ES de tutv2b está además confirmado por las notas '
           'de release: «Muévela de lado a lado, con firmeza».',
           'La única frase del tutorial que el juego dice con el '
           'megáfono estándar al terminar: T(\'tut_done_msg\') — ver '
           'hoja 2.'])

# ══ Hoja 2 · GUION EN PANTALLA ═════════════════════════════════════════
tut_es = DATOS['tut_es']
tut_en = DATOS['tut_en']
filas = [[k, tut_es.get(k, ''), tut_en.get(k, ''), 'voz: SÍ (megáfono) '
          if k == 'tut_done_msg' else 'pantalla']
         for k in sorted(tut_es)]
hoja_tabla(
    wb, 'GUION EN PANTALLA',
    'Textos del tutorial (Academia) tal como están en el juego (ES/EN)',
    ['Clave i18n', 'Texto ES (exacto del código)', 'Texto EN (exacto)',
     '¿Se dice por voz?'],
    filas, anchuras=[16, 56, 52, 16],
    notas=['Fuente: diccionarios i18n de src/game/core/c00_pre_three.js '
           '(nada reescrito). La pizarra de cada paso usa estos textos; '
           'la voz narrada (hoja 1) fue grabada aparte con guion propio.',
           'tut_done_msg = la única cadena de este hoja que el juego '
           'pronuncia por voz (megáfono estándar al cerrar la Academia).'])

# ══ Hoja 3 · ATOMOS DEL MEGAFONO ═══════════════════════════════════════
a_es = DATOS['atomos_es']
a_en = DATOS['atomos_en']
banco_es = DATOS['banco_es_claves']
full_es = DATOS['frases_full_es']
full_en = DATOS['frases_full_en']
mega_extra = {
    'bienvenida_modo': 'Bienvenido a Crazy Ping Pong, escoge una '
                       'modalidad de juego',
    'duelo_acepta': 'Un jugador ha aceptado tu invitación de duelo',
    'mega_salida_dg': 'Pasajeros al tren, partimos hacia Dry Gulch',
    'mega_salida_pd': 'Pasajeros al tren, partimos hacia Perdido',
    'mega_salida_br': 'Pasajeros al tren, partimos hacia Bravos',
    'mega_llega_dg': 'En menos de 25 segundos llegaremos a Dry Gulch',
    'mega_llega_pd': 'En menos de 25 segundos llegaremos a Perdido',
    'mega_llega_br': 'En menos de 25 segundos llegaremos a Bravos',
    'mega_oro': 'Cargamento de oro a buen recaudo',
    'mega_salida_gd': 'Pasajeros al tren, partimos hacia Gold Dust',
    'mega_salida_sc': 'Pasajeros al tren, partimos hacia Silver Creek',
    'mega_llega_gd': 'En menos de 25 segundos llegaremos a Gold Dust',
    'mega_llega_sc': 'En menos de 25 segundos llegaremos a Silver Creek',
}
filas = []
for k in sorted(banco_es):
    if k.startswith('tutv') or k in ('tutok', 'tutotra'):
        continue
    texto_es = a_es.get(k) or mega_extra.get(k) or ''
    fuente = ('generador Piper (exacto)' if k in a_es
              else 'frase normalizada del motor (sin acentos)' if
              any(k in v for v in full_es.values())
              else 'reconstruida desde la frase del motor')
    texto_en = a_en.get(k) or ''
    filas.append([k, texto_es, fuente, texto_en])
hoja_tabla(
    wb, 'ATOMOS DEL MEGAFONO',
    'Resto del banco de voz (marcador, modos, tren, logros) — el '
    'megáfono concatena estos átomos',
    ['Clave', 'Texto ES', 'Procedencia del texto ES', 'Texto EN'],
    filas, anchuras=[18, 46, 34, 40],
    notas=['Los átomos de números (n0-n90, y, a) se combinan para '
           'anunciar el marcador: «2 a 1, saque para ti» = '
           '[n2, a, n1, saque_para_ti].',
           'Frases completas ya grabadas (VOICE_FULL): ' +
           ' · '.join(sorted(full_es)[:6]) + ' …(26 en total, ver '
           'voz_datos_extraidos.json).'])

# ══ Hoja 4 · COMO ENTREGAR LOS AUDIOS ══════════════════════════════════
pasos = [
    ['1', 'Graba/genera cada frase con tu voz nueva en un fichero por '
     'frase. Nombra cada fichero EXACTAMENTE con la clave de la hoja 1 '
     '(tutv0a, tutv0b, ... tutok, tutotra). Sin espacios ni mayúsculas: '
     'las claves distinguen mayúsculas.', 'Regla de oro'],
    ['2', 'Formato de origen libre (WAV, MP3, M4A, OGG, FLAC). El script '
     'los convierte todos a OGG Opus 28 kbps MONO (48000 Hz), el formato '
     'exacto que el juego decodifica. Necesitas ffmpeg instalado '
     '(`ffmpeg -version`).', 'Formato'],
    ['3', 'Mete los ficheros en una carpeta, p. ej. mis_audios/, y '
     'ejecuta:  python3 regenera_voz.py mis_audios --idioma es  '
     '(o --idioma en para el inglés). El script ACTUALIZA solo las '
     'claves que entregues y conserva el resto del banco.', 'Conversión'],
    ['4', 'El resultado es un voz_es.json nuevo. Si solo cambiaste el '
     'tutorial, el banco queda idéntico fuera de tus claves — no hay '
     'que tocar nada más del juego.', 'Salida'],
    ['5', 'Coloca el JSON en public/assets/audio/voz_es.json (y el EN '
     'en voz_en.json). Aviso de caché: el service worker del juego '
     'cachea assets con cacheFirst — tras sustituir, regenera el juego '
     'y despliega para que la versión del SW suba y los jugadores '
     'reciban la voz nueva.', 'Integración'],
    ['6', 'Verifica en el juego: AJUSTES › SONIDO, y entra en la '
     'Academia (HUB › TUTORIAL). Si un clip no suena, revisa que la '
     'clave del fichero coincide letra a letra con la hoja 1.', 'Prueba'],
    ['7', 'Si prefieres, entrégame la carpeta de audios y yo integro, '
     'compilo y despliego (igual que el resto de rondas).', 'Alternativa'],
]
hoja_tabla(
    wb, 'COMO ENTREGAR LOS AUDIOS',
    'Cómo entregar tus audios para que el juego los use',
    ['Paso', 'Instrucción', 'Tema'],
    pasos, anchuras=[7, 100, 16],
    notas=['El motor: src/game/modules/audio_engine.js (voicePlan '
           'concatena átomos con gaps de 40-260 ms). El cargador: '
           'c00_pre_three.js descarga assets/audio/voz_*.json y emite '
           '«pp-voz-lista»; sin banco el juego sigue sin megafonía.',
           'Receta histórica (misma que produjo los clips actuales): '
           'Piper TTS es_ES-davefx-medium / en_US-lessac → WAV 22 kHz '
           'mono → ffmpeg libopus 28k mono.'])

wb.properties.creator = 'Z.ai'
SALIDA = f'{REPO}/download/transcripcion_voz_tutorial.xlsx'
wb.save(SALIDA)
print('OK →', SALIDA)
for ws in wb.worksheets:
    print(f'  {ws.title}: {ws.max_row - 4} filas aprox.')
