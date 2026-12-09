#!/usr/bin/env python3
"""r114 · VOZ2 · sonda estática de agujas (sin navegador).

Comprueba, contra el ARBOL COMPILADO (public/game.html) y los bancos:
  A. Bancos voz_es/voz_en: 113 átomos, tutfin presente y Opus mono; los 31
     tutv*/tutok/tutotra DIFIEREN del banco antiguo (.bak_r113) — es decir,
     los MP3 nuevos quedaron incrustados de verdad.
  B. tut_done_msg normalizado (regla _normVoice) casará EXACTO con la clave
     nueva de VOICE_FULL en ES y EN -> announce() sonará tutfin, no el
     speechSynthesis de respaldo.
  C. c13 compilado: pend1b (espera de mandos), VOCES_PASO[1] sin tutv1b,
     mapeo de etiqueta gatillo -> tut_lab_trigger, guardas del watcher
     (listos / pend1bT) y accionMandoOk limpiando pend1b.
  D. Claves de etiqueta tut_lab_trigger ES/EN presentes en c00.
"""
import base64, json, re, subprocess, sys, tempfile, os

RAIZ = '/home/z/my-project'
GAME = open(f'{RAIZ}/public/game.html', encoding='utf-8', errors='replace').read()
MOD = open(f'{RAIZ}/public/modules/audio_engine.js', encoding='utf-8',
           errors='replace').read()
fails = []
ok = 0

def check(nombre, cond):
    global ok
    if cond:
        ok += 1
        print(f'  OK  {nombre}')
    else:
        fails.append(nombre)
        print(f'  FALLO {nombre}')

def norm(s):
    s = str(s).lower()
    s = ''.join(c for c in __import__('unicodedata').normalize('NFD', s)
                if __import__('unicodedata').category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

print('== A · bancos de voz ==')
for idi, bak in (('es', 'voz_es.json.bak_r113'), ('en', 'voz_en.json.bak_r113')):
    nuevo = json.load(open(f'{RAIZ}/public/assets/audio/voz_{idi}.json'))
    viejo = json.load(open(f'{RAIZ}/public/assets/audio/{bak}'))
    check(f'{idi}: 112 átomos (sin el huérfano tutv4c)', len(nuevo) == 112)
    check(f'{idi}: tutfin presente', 'tutfin' in nuevo)
    check(f'{idi}: tutv4c eliminado', 'tutv4c' not in nuevo)
    claves = ['tutv0a', 'tutv0b', 'tutv1a', 'tutv1b', 'tutok', 'tutv1c', 'tutv1d',
              'tutv1e', 'tutv1f', 'tutv2a', 'tutv2b', 'tutv3a', 'tutv3b', 'tutv3c',
              'tutv3d', 'tutv4a', 'tutv4b', 'tutv5a', 'tutv5b', 'tutv6a', 'tutv6b',
              'tutv7a', 'tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9c', 'tutv9b',
              'tutv10a', 'tutv10b', 'tutotra']
    dif = [k for k in claves if k in viejo and nuevo[k] != viejo[k]]
    check(f'{idi}: los {len(dif)} clips difieren del banco antiguo',
          len(dif) == 31 and len(claves) == 31)
    raw = base64.b64decode(nuevo['tutfin'])
    f = tempfile.mkstemp(suffix='.ogg')[1]
    open(f, 'wb').write(raw)
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json',
                        '-show_streams', f], capture_output=True, text=True)
    st = json.loads(r.stdout)['streams'][0]
    check(f'{idi}: tutfin es Opus mono', st['codec_name'] == 'opus' and st['channels'] == 1)
    os.unlink(f)

print('== B · announce( tut_done_msg ) -> tutfin ==')
c00 = open(f'{RAIZ}/src/game/core/c00_pre_three.js', encoding='utf-8').read()
m_es = re.search(r"tut_done_msg: '([^']+)'", c00)
msgs = re.findall(r"tut_done_msg: '([^']+)'", c00)
check('c00 tiene 2 tut_done_msg (ES/EN)', len(msgs) == 2)
k_es, k_en = norm(msgs[0]), norm(msgs[1])
check(f"clave ES en VOICE_FULL (módulo): '{k_es}'", f"'{k_es}': ['tutfin']" in MOD)
check(f"clave EN en VOICE_FULL (módulo): '{k_en}'", f"'{k_en}': ['tutfin']" in MOD)

print('== C · c13 compilado (gatillo con los mandos delante) ==')
check('pend1b declarado y watcher presente', GAME.count('pend1b') >= 6)
check('VOCES_PASO[1] ya no narra tutv1b al entrar',
      "['tutv1a', 'tutv1b']" not in GAME and "['tutv1a']," in GAME)
check('guarda de 7 s (pend1bT = 7)', 'pend1bT = 7' in GAME)
check('listo = ambos GLB + halos + mandosVis > 0.8',
      'a.glb && a.halos) && mandosVis > 0.8' in GAME)
check('accionMandoOk limpia pend1b',
      'subfase++;\n    pend1b = false;' in GAME)
check('etiqueta gatillo -> tut_lab_trigger',
      "parte === 'gatillo' ? 'trigger' : parte" in GAME)
check('hlDePaso suprime el gatillo mientras espera',
      'if (subfase === 0 && pend1b) return null;' in GAME)

print('== D · etiquetas ES/EN ==')
check("tut_lab_trigger: 'GATILLO'", "tut_lab_trigger: 'GATILLO'" in GAME)
check("tut_lab_trigger: 'TRIGGER'", "tut_lab_trigger: 'TRIGGER'" in GAME)

print(f'\nRESULTADO: {ok} OK · {len(fails)} FALLOS')
if fails:
    print('FALLOS:', fails)
    sys.exit(1)
