#!/usr/bin/env python3
"""Extrae la TRANSCRIPCIÓN de la voz del juego para re-generación externa.

Fuentes (nada inventado):
  · c00_pre_three.js        → diccionarios i18n ES/EN (textos tut_* del
                              tutorial, los que se muestran y tut_done_msg,
                              el ÚNICO que se dice por voz al terminar).
  · scripts/archivo/era_legacy/gen_voice.py / gen_voice_en.py
                            → textos EXACTOS de cada átomo de voz que se
                              grabó con Piper (ES y EN).
  · src/game/modules/audio_engine.js
                            → VOICE_FULL (frases completas → átomos) y los
                              planes de marcador (voicePlan).
  · public/assets/audio/voz_es.json / voz_en.json
                            → las claves que REALLY viajan al navegador.

Salida: download/voz_datos_extraidos.json
"""
import ast
import json
import re

REPO = '/home/z/my-project'
OUT = f'{REPO}/download/voz_datos_extraidos.json'

# 1 · átomos de voz (textos literales) desde los generadores ---------------
def atomos_de(ruta):
    src = open(ruta, encoding='utf-8').read()
    tree = ast.parse(src)
    at = {}
    extra_num = None      # lista NUM_WORDS literal (bucle for ... enumerate)
    extra_tens = None     # dict literal {30: 'treinta', ...}
    for nodo in ast.walk(tree):
        if isinstance(nodo, ast.Call) and \
                isinstance(nodo.func, ast.Attribute) and \
                nodo.func.attr == 'update' and \
                isinstance(nodo.func.value, ast.Name) and \
                nodo.func.value.id == 'ATOMS':
            for arg in nodo.args:
                if isinstance(arg, ast.Dict):
                    for k, v in zip(arg.keys, arg.values):
                        at[ast.literal_eval(k)] = ast.literal_eval(v)
        if isinstance(nodo, ast.Assign) and \
                isinstance(nodo.targets[0], ast.Name) and \
                nodo.targets[0].id == 'ATOMS' and \
                isinstance(nodo.value, ast.Dict):
            for k, v in zip(nodo.value.keys, nodo.value.values):
                at[ast.literal_eval(k)] = ast.literal_eval(v)
        # ATOMS['y'] = 'y' (asignación por subíndice con constante)
        if isinstance(nodo, ast.Assign) and \
                len(nodo.targets) == 1 and \
                isinstance(nodo.targets[0], ast.Subscript) and \
                isinstance(nodo.targets[0].value, ast.Name) and \
                nodo.targets[0].value.id == 'ATOMS' and \
                isinstance(nodo.targets[0].slice, ast.Constant):
            try:
                at[ast.literal_eval(nodo.targets[0].slice)] = \
                    ast.literal_eval(nodo.value)
            except Exception:
                pass
        # ATOMS[f"n{t}"] = {30: 'treinta', ...}[t] — dict inline en el
        # subíndice del valor: incorpora TODAS sus entradas como n<clave>
        if isinstance(nodo, ast.Assign) and \
                len(nodo.targets) == 1 and \
                isinstance(nodo.targets[0], ast.Subscript) and \
                isinstance(nodo.targets[0].value, ast.Name) and \
                nodo.targets[0].value.id == 'ATOMS' and \
                isinstance(nodo.value, ast.Subscript) and \
                isinstance(nodo.value.value, ast.Dict):
            try:
                d = ast.literal_eval(nodo.value.value)
                for t, w in d.items():
                    at[f'n{t}'] = w
            except Exception:
                pass
        if isinstance(nodo, ast.Assign) and \
                len(nodo.targets) == 1 and \
                isinstance(nodo.targets[0], ast.Name):
            nombre = nodo.targets[0].id
            if nombre.startswith('NUM_WORDS') and \
                    isinstance(nodo.value, ast.List):
                extra_num = ast.literal_eval(nodo.value)
            if nombre == 'TENS' and isinstance(nodo.value, ast.Dict):
                extra_tens = ast.literal_eval(nodo.value)
    # bucles documentados: n<i> = palabra i-ésima; n<decena> = decena
    if extra_num:
        for i, w in enumerate(extra_num):
            at[f'n{i}'] = w
    if extra_tens:
        for t, w in extra_tens.items():
            at[f'n{t}'] = w
    return at

es_atoms = atomos_de(f'{REPO}/scripts/archivo/era_legacy/gen_voice.py')
en_atoms = atomos_de(f'{REPO}/scripts/archivo/era_legacy/gen_voice_en.py')

# 2 · claves REALES del banco actual (sin volcar los base64) ---------------
def claves_json(ruta):
    d = json.load(open(ruta, encoding='utf-8'))
    return {k: len(v) for k, v in d.items()}

banco_es = claves_json(f'{REPO}/public/assets/audio/voz_es.json')
banco_en = claves_json(f'{REPO}/public/assets/audio/voz_en.json')

# 3 · textos tut_* del tutorial (ES y EN) desde c00 ------------------------
c00 = open(f'{REPO}/src/game/core/c00_pre_three.js', encoding='utf-8').read()
pat = re.compile(r"^    (tut_[a-z0-9_]+):\s*'((?:[^'\\]|\\.)*)'", re.M)
tut_es, tut_en = {}, {}
for m in pat.finditer(c00):
    linea = c00[:m.start()].count('\n') + 1
    txt = m.group(2).replace("\\'", "'").replace('\\\\', '\\')
    (tut_es if linea < 2500 else tut_en)[m.group(1)] = txt

# 4 · VOICE_FULL (frases completas normalizadas → átomos) desde el motor --
motor = open(f'{REPO}/src/game/modules/audio_engine.js', encoding='utf-8').read()
bloque = motor[motor.index('const VOICE_FULL'):]
bloque = bloque[:bloque.index('\n};')]
frases = {'es': {}, 'en': {}}
lang = None
for ln in bloque.splitlines():
    s = ln.strip()
    if s.startswith('es: {'):
        lang = 'es'
        continue
    if s.startswith('en: {'):
        lang = 'en'
        continue
    m = re.match(r"^'(.+?)':\s*\[(.+?)\],?$", s)
    if m and lang:
        frases[lang][m.group(1)] = [a.strip().strip("'\"")
                                    for a in m.group(2).split(',')]

# 5 · VOICE_ACH (nombres de logros por idioma) -----------------------------
m = re.search(r'const VOICE_ACH = \{(.*?)\n\};', motor, re.S)
ach = {'es': {}, 'en': {}}
if m:
    for mm in re.finditer(r"(es|en):\s*\{(.*?)\}", m.group(1), re.S):
        for x in re.finditer(r"'(.+?)':\s*'(.+?)'", mm.group(2)):
            ach[mm.group(1)][x.group(1)] = x.group(2)

datos = {
    'atomos_es': es_atoms, 'atomos_en': en_atoms,
    'banco_es_claves': banco_es, 'banco_en_claves': banco_en,
    'tut_es': tut_es, 'tut_en': tut_en,
    'frases_full_es': frases['es'], 'frases_full_en': frases['en'],
    'logros_voz': ach,
}
json.dump(datos, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

print(f'átomos ES: {len(es_atoms)} · átomos EN: {len(en_atoms)}')
print(f'banco voz_es.json: {len(banco_es)} claves · voz_en.json: '
      f'{len(banco_en)} claves')
print(f'tut_ ES: {len(tut_es)} · tut_ EN: {len(tut_en)}')
print(f'frases VOICE_FULL es: {len(frases["es"])} · en: {len(frases["en"])}')
print(f'logros voz es: {len(ach["es"])} · en: {len(ach["en"])}')
faltan = [k for k in banco_es if k not in es_atoms]
if faltan:
    print('CLAVES DEL BANCO ES sin texto en gen_voice.py:',
          ', '.join(faltan[:12]))
faltan_en = [k for k in banco_en if k not in en_atoms]
if faltan_en:
    print('CLAVES DEL BANCO EN sin texto en gen_voice_en.py:',
          ', '.join(faltan_en[:12]))
print('OK ->', OUT)
