#!/usr/bin/env python3
"""r187 · auditoría i18n: claves T('…') usadas vs diccionario ES/EN + textos duros en cartelas."""
import re, os

RAIZ = '/home/z/my-project'
CORE = os.path.join(RAIZ, 'src/game/core')
pre = open(os.path.join(CORE, 'c00_pre_three.js'), encoding='utf-8').read()

# diccionarios: ES = bloque de I18N_STRINGS { (línea 31) hasta 'en: {' (1283); EN = 'en: {' hasta fin del objeto
i_es0 = pre.index('const I18N_STRINGS = {')
i_en0 = pre.index('  en: {', i_es0)
es_block = pre[i_es0:i_en0]
en_block = pre[i_en0:]
# fin del objeto: el cierre "};" tras en: {
en_end = en_block.index('\n};')
en_block = en_block[:en_end]

def claves(block):
    return set(re.findall(r'^\s{4}([A-Za-z0-9_]+):', block, re.M))

ES, EN = claves(es_block), claves(en_block)

usadas = {}
for fn in sorted(os.listdir(CORE)):
    if not fn.endswith('.js') or fn.endswith('.pre_r83'):
        continue
    txt = open(os.path.join(CORE, fn), encoding='utf-8').read()
    for m in re.finditer(r"\bT\('([A-Za-z0-9_]+)'", txt):
        usadas.setdefault(m.group(1), set()).add(fn)

faltan_es = sorted(k for k in usadas if k not in ES)
faltan_en = sorted(k for k in usadas if k not in EN)
muertas_es = sorted(ES - set(usadas))

print(f"claves usadas: {len(usadas)} · diccionario ES: {len(ES)} · EN: {len(EN)}")
print(f"\n== SIN CLAVE EN ES ({len(faltan_es)}) — se pintaría el nombre de la clave ==")
for k in faltan_es:
    print(f"  {k}  ← {', '.join(sorted(usadas[k]))}")
print(f"\n== SIN CLAVE EN EN ({len(faltan_en)}) — cae a español (no traducido) ==")
for k in faltan_en:
    mm = re.search(r'^\s{4}' + re.escape(k) + r": '([^']*)'", es_block, re.M)
    val = mm.group(1) if mm else '?'
    print(f"  {k} = '{val}'  ← {', '.join(sorted(usadas[k]))}")

# textos duros en fillText de c12/c13/c08: literales con letras que NO pasan por T(
print("\n== fillText con LITERAL duro (posible sin traducir) en c12/c13/c08 ==")
pat = re.compile(r"\.fillText\(\s*(['\"`])((?:\\.|(?!\1).)+?)\1")
for fn in ('c12_pingponggame.js', 'c13_ui_arranque.js', 'c08_hall_hud.js', 'c10_menu_saque.js', 'c11_champloader.js'):
    txt = open(os.path.join(CORE, fn), encoding='utf-8').read()
    lineas = txt.split('\n')
    for i, ln in enumerate(lineas, 1):
        for m in pat.finditer(ln):
            s = m.group(2)
            if len(s) >= 3 and re.search(r'[A-Za-zÀ-ÿ]{3}', s) and 'T(' not in ln.split(m.group(0))[0][-8:]:
                print(f"  {fn}:{i}: \"{s[:60]}\"")
