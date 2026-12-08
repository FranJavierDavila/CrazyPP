#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUDITORÍA PROFUNDA r244 · sobre el release v3.11.36-R258 (fase 243).
Cruces estáticos que la batería estándar no cubre:
  A · node --check de toda la fuente (core/ + modules/ + shim)
  B · assets referenciados ↔ disco ↔ precache de sw.js (ida y vuelta)
  C · CONFIG_MENU: toda referencia punteada debe resolver en el objeto real
  D · funciones/clases/const top-level duplicadas en el orden de ensamblado
  E · ids DOM duplicados en las piezas HTML
  F · patrones de riesgo: debugger / eval( / new Function( / TODO/FIXME
  G · localStorage fuera de c00 (fuga multi-perfil) + claves sin prefijo pp
  H · pins de versión de las sondas vivas vs VERSION.json
Salida: RESULTADO: N OK · N avisos · N fallos
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(os.environ.get('CPP_RAIZ') or
    Path(__file__).resolve().parent.parent)   # r249 · portátil
SRC = RAIZ / 'src' / 'game'
PUB = RAIZ / 'public'

V = json.loads((SRC / 'VERSION.json').read_text(encoding='utf-8'))
VER = V['version']

# Orden real de ensamblado (build_game.py ORDER): solo JS ensamblado + HTML
ORDER_JS = ['core/c00_pre_three.js', 'core/c01_modelos_3d.js', 'core/c02_cfg_escena.js',
            '05b_mod_shim.js', 'core/c06_logros_stats_ia_rival.js', 'core/c07_escena_sala.js',
            'core/c08_hall_hud.js', 'core/c09c_red_social.js', 'core/c10_menu_saque.js',
            'core/c11_champloader.js', 'core/c12_pingponggame.js', 'core/c13_ui_arranque.js']
SOLO_NODE = ['core/c03_audio_voz.js', 'core/c04_fisica_ccd.js',
             'core/c05_colisiones_ia_golpeo.js', 'core/c09_red_netlink.js', 'core/c09b_red_nucleo.js']
HTML_PIEZAS = ['00_head.html', '01_vendor.html', '02_importmap.html', '03_body.html',
               '04_boot.html', '05a_modules.html', '05_module_open.html',
               '06_module_close.html', '07_tail.html']
MODS = ['modules/audio_engine.js', 'modules/avatar_ik.js', 'modules/net_engine.js',
        'modules/physics_engine.js']

ok = avisos = fallos = 0
def chk(cond, label, aviso=False):
    global ok, avisos, fallos
    if cond:
        ok += 1; print('  ✓ ' + label)
    else:
        if aviso:
            avisos += 1; print('  · AVISO: ' + label)
        else:
            fallos += 1; print('  ✗ FALLO: ' + label)

print(f'== AUDITORÍA PROFUNDA · {VER} · {RAIZ} ==')

# ── A · node --check ─────────────────────────────────────────────
print('A · SINTAXIS (node --check)')
piezas = [p for p in ORDER_JS + SOLO_NODE + MODS if (SRC / p).exists()]
sin = [p for p in ORDER_JS + SOLO_NODE + MODS if not (SRC / p).exists()]
chk(not sin, f'todas las piezas de fuente presentes ({len(piezas)}/{len(ORDER_JS+SOLO_NODE+MODS)})' if not sin
    else 'faltan piezas: ' + ', '.join(sin))
mal = []
for p in piezas:
    r = subprocess.run(['node', '--check', str(SRC / p)], capture_output=True, text=True)
    if r.returncode != 0:
        mal.append(f'{p}: {r.stderr.strip().splitlines()[0] if r.stderr else "?"}')
chk(not mal, f'node --check OK en {len(piezas)} piezas' if not mal else ' | '.join(mal))

# fuente concatenada (ámbito compartido, orden de build)
piezas_src = {}
for p in ORDER_JS + HTML_PIEZAS:
    piezas_src[p] = (SRC / p).read_text(encoding='utf-8', errors='replace')
def strip_export(txt):
    return re.sub(r'(?m)^export (?=(?:async function\b|function\b|class\b|const\b|let\b|var\b))', '', txt)
def script_solo(txt):
    return '\n'.join(re.findall(r'(?is)<script[^>]*>(.*?)</script>', txt))

concat = ''
for p in ORDER_JS:
    concat += strip_export(piezas_src[p]) + '\n'
concat += '\n'.join(script_solo(piezas_src[h]) for h in ['03_body.html', '04_boot.html', '07_tail.html'])

# ── B · assets ↔ disco ↔ sw.js ──────────────────────────────────
print('B · ASSETS (referencias ↔ disco ↔ sw.js)')
RE_COMENT = re.compile(r'/\*.*?\*/|//[^\n]*', re.S | re.M)
RE_LIT = re.compile(r"['\"]([^'\"\\\n]{3,200}?)['\"]")
EXTS = 'png|jpg|jpeg|webp|js|json|mp3|wav|ogg|glb|gltf|bin|css|html|ico|txt|webmanifest'

def literales(txt):
    return set(RE_LIT.findall(RE_COMENT.sub('', txt)))

refs = set()
for p in ORDER_JS + SOLO_NODE + MODS + HTML_PIEZAS:
    ruta = SRC / p
    if not ruta.exists():
        continue
    txt = ruta.read_text(encoding='utf-8', errors='replace')
    txt = re.sub(r'DEPS-FASE2-INICIO.*?DEPS-FASE2-FIN', '', txt, flags=re.S)  # bloques del arnés ESM: fuera del build
    txt = RE_COMENT.sub('', txt)
    if p.endswith('.js'):
        txt = strip_export(txt)
    for lit in RE_LIT.findall(txt):
        if '${' in lit or '<' in lit or lit.startswith(('http', 'data:', 'blob:', '#')):
            continue
        if re.fullmatch(rf'[\w\-./]+\.(?:{EXTS})', lit):
            refs.add(lit.lstrip('./'))
basenames = {p.name for p in PUB.rglob('*') if p.is_file()}
# referencias con degradación elegante por diseño (arte pendiente de entrega)
GRACEFUL = {'shop_en.png'}   # c12:6792 intenta shop_en.png y cae al arte neutro shop.png (r235)
faltan = sorted(r for r in refs
                if not (PUB / r).exists() and not (SRC / 'core' / r).exists()
                and r.split('/')[-1] not in basenames)
grace = [r for r in faltan if r in GRACEFUL]
faltan = [r for r in faltan if r not in GRACEFUL]
if grace:
    chk(True, f'arte pendiente de entrega con caída al neutro por diseño: {", ".join(grace)}')
chk(not faltan, f'{len(refs)} rutas referenciadas resuelven (public/, src/game o base relativa)' if not faltan
    else 'referenciado y SIN resolución: ' + ', '.join(faltan[:12]))

sw = (PUB / 'sw.js').read_text(encoding='utf-8')
mshell = re.search(r'const SHELL\s*=\s*\[(.*?)\]', sw, re.S)
shell = [s.lstrip('./') for s in re.findall(r"['\"]([^'\"]+)['\"]", mshell.group(1))] if mshell else []
shell_faltan = [s for s in shell if not (PUB / s).exists()]
chk(mshell and not shell_faltan, f'SHELL de sw.js ({len(shell)} rutas) completo y en disco' if mshell and not shell_faltan
    else 'SHELL ausente/incompleto: ' + ', '.join(shell_faltan))
mods_shell = ['modules/' + m.split('/')[-1] for m in MODS]
fmods = [m for m in mods_shell if m not in shell]
chk(not fmods, 'los 4 módulos MOD90 están en la SHELL (boot offline garantizado)' if not fmods
    else 'módulos MOD90 fuera de SHELL: ' + ', '.join(fmods))
chk(VER in sw, f'sw.js CACHE lleva la versión {VER}')

# ── C · CONFIG_MENU ─────────────────────────────────────────────
print('C · CONFIG_MENU (referencias ↔ objeto real)')
mdef = re.search(r'CONFIG_MENU\s*(?::|=)\s*\{', concat)
chk(bool(mdef), 'CONFIG_MENU definido en la fuente ensamblada')
cfg = {}
if mdef:
    ini = concat.index('{', mdef.start())
    prof, i, n = 0, ini, len(concat)
    while i < n and prof >= 0:
        c = concat[i]
        if c == '{': prof += 1
        elif c == '}':
            prof -= 1
            if prof == 0: break
        i += 1
    cuerpo = concat[ini + 1:i]
    # claves a 2 niveles (sub-objeto: { clave: {...} })
    nivel1 = []
    p1, i, n = 0, 0, len(cuerpo)
    while i < n:
        c = cuerpo[i]
        if c == '{':
            prof = 1; j = i + 1
            while j < n and prof:
                if cuerpo[j] == '{': prof += 1
                elif cuerpo[j] == '}': prof -= 1
                j += 1
            i = j; continue
        if c == ',':
            nivel1.append(cuerpo[p1:i]); p1 = i + 1
        i += 1
    nivel1.append(cuerpo[p1:])
    cfg = set()
    for frag in nivel1:
        mk = re.match(r'\s*([\w$]+)\s*:', frag)
        if mk:
            cfg.add(mk.group(1))
refs_cm = set(re.findall(r'CONFIG_MENU\??\.([\w$]+(?:\.[\w$]+)+)', concat))
refs_cm1 = set(re.findall(r'CONFIG_MENU\??\.([\w$]+)\b(?!\.)', concat))
mal_cm = sorted(r for r in refs_cm if r.split('.')[0] not in cfg)
mal_cm1 = sorted(r for r in refs_cm1 if r not in cfg)
chk(not mal_cm, f'{len(refs_cm)} referencias sub-ruta de CONFIG_MENU resuelven' if not mal_cm
    else 'sub-rutas sin clave: ' + ', '.join(mal_cm))
chk(not mal_cm1, f'{len(refs_cm1)} claves de 1er nivel de CONFIG_MENU resuelven' if not mal_cm1
    else 'claves 1er nivel ausentes: ' + ', '.join(mal_cm1))

# ── D · duplicados top-level en el ámbito ensamblado ────────────
print('D · DUPLICADOS top-level (orden de ensamblado)')
RE_TOP = re.compile(r'^(?:async )?function\s+([A-Za-z_$][\w$]*)\s*\(|^class\s+([A-Za-z_$][\w$]*)|^const\s+([A-Za-z_$][\w$]*)\s*=', re.M)
vistos, dup = {}, []
for m in RE_TOP.finditer(concat):
    nombre = m.group(1) or m.group(2) or m.group(3)
    if nombre in vistos:
        dup.append(nombre)
    else:
        vistos[nombre] = m.start()
chk(not dup, f'{len(vistos)} símbolos top-level, 0 duplicados' if not dup
    else 'DUPLICADOS (el último tapa al anterior): ' + ', '.join(sorted(set(dup))))

# ── E · ids DOM duplicados ──────────────────────────────────────
print('E · IDS DOM duplicados')
ids = re.findall(r'(?i)\bid\s*=\s*["\']([\w\-]+)["\']', '\n'.join(piezas_src[h] for h in HTML_PIEZAS))
dups_ids = sorted({i for i in ids if ids.count(i) > 1})
chk(not dups_ids, f'{len(set(ids))} ids DOM, 0 duplicados' if not dups_ids
    else 'ids duplicados: ' + ', '.join(dups_ids))

# ── F · patrones de riesgo ──────────────────────────────────────
print('F · PATRONES DE RIESGO')
for pat, etiqueta in [(r'(?m)^\s*debugger\s*;?', 'debugger;'), (r'\beval\s*\(', 'eval('),
                      (r'new\s+Function\s*\(', 'new Function(')]:
    hits = [p for p in ORDER_JS + MODS
            if re.search(pat, RE_COMENT.sub('', strip_export((SRC / p).read_text(encoding='utf-8', errors='replace'))))]
    chk(not hits, f'0 «{etiqueta}» en la fuente' if not hits else f'«{etiqueta}» en: ' + ', '.join(hits), aviso=True)
todo = [p for p in ORDER_JS
        if re.search(r'\b(?:TODO\s*:|FIXME|XXX|HACK)\b',
                     RE_COMENT.sub('', strip_export((SRC / p).read_text(encoding='utf-8', errors='replace'))))]
chk(not todo, 'sin TODO/FIXME/XXX/HACK' if not todo else 'marcadores en: ' + ', '.join(todo), aviso=True)

# ── G · localStorage multi-perfil ───────────────────────────────
print('G · LOCALSTORAGE y perfiles (fuga de namespace)')
uso = {}
for p in ORDER_JS + SOLO_NODE + MODS:
    t = strip_export((SRC / p).read_text(encoding='utf-8', errors='replace'))
    n_usos = len(re.findall(r'(?:window\.)?localStorage\s*\.\s*(?:getItem|setItem|removeItem|key|clear)', t))
    if n_usos: uso[p] = n_usos
proxy_ls = re.search(r"defineProperty\(window,\s*['\"]localStorage['\"]",
                     (SRC / 'core/c00_pre_three.js').read_text(encoding='utf-8', errors='replace'))
chk(bool(proxy_ls), 'c00 instala el proxy de perfiles sobre window.localStorage (todo uso posterior cae en él)')
fuera = {p: n for p, n in uso.items() if p != 'core/c00_pre_three.js'}
if proxy_ls:
    chk(True, f'{len(fuera)} ficheros con uso directo de localStorage (monolito+módulos) pasan por el proxy por diseño')
else:
    chk(not fuera, 'sin proxy y sin usos fuera de c00' if not fuera
        else 'FUGA multi-perfil: usos FUERA de c00 sin proxy: ' +
             ', '.join(f'{k}×{v}' for k, v in sorted(fuera.items())))
claves = set(re.findall(r'(?:getItem|setItem|removeItem)\(\s*([\'"])([^\'"`]{2,60}?)\1', concat))
sin_pp = sorted({k for _, k in claves if not k.startswith('pp') and not k.startswith('pp_')})
chk(not sin_pp, f'todas las claves literales ({len({k for _, k in claves})}) van con prefijo pp' if not sin_pp
    else 'claves SIN prefijo pp: ' + ', '.join(sin_pp[:15]), aviso=True)

# ── H · pins de sondas vivas ────────────────────────────────────
print('H · PINS de sondas/QA vivas vs VERSION.json')
pin_mal, pin_ok_n = [], 0
sc = RAIZ / 'scripts'
for f in sorted(sc.glob('*.py')) + sorted(sc.glob('*.mjs')):
    nombre = f.name
    if not re.match(r'(?:probe|qa|test)_', nombre):
        continue
    if re.search(r'_r(\d+)', nombre):
        rnum = int(re.search(r'_r(\d+)', nombre).group(1))
    else:
        continue
    if rnum < 218:
        continue  # era antigua: se espera pin histórico
    txt = f.read_text(encoding='utf-8', errors='replace')
    pins_asert = set(re.findall(r"==\s*['\"](3\.11\.\d+-[A-Z0-9]+)['\"]", txt))
    if pins_asert:
        if pins_asert == {VER}:
            pin_ok_n += 1
        else:
            pin_mal.append(f'{nombre}→{",".join(sorted(pins_asert))}')
chk(not pin_mal, f'{pin_ok_n} sondas vivas (r218+) pineadas a {VER}' if not pin_mal
    else f'{len(pin_mal)} sondas con pin viejo (deuda de re-pin en el próximo bump): ' + '; '.join(pin_mal), aviso=True)

print(f'RESULTADO: {ok} OK · {avisos} avisos · {fallos} fallos')
sys.exit(1 if fallos else 0)
