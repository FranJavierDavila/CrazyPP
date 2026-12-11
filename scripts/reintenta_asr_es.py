#!/usr/bin/env python3
"""Reintenta los clips cuya ASR salió en chino/vacía y conserva la toma
en español. Uso: python3 scripts/reintenta_asr_es.py [max_pasadas]"""
import glob
import json
import os
import re
import subprocess
import sys

DIR = '/home/z/my-project/scripts/voz_clips_tutv'
ASR = f'{DIR}/asr'
pasadas = int(sys.argv[1]) if len(sys.argv) > 1 else 2


def es_espanol(t):
    if not t:
        return False
    if re.search(r'[\u4e00-\u9fff]', t):
        return False
    return bool(re.search(r'[a-záéíóúñü]{2,}', t, re.I))


def pasa(clip):
    """Una pasada de ASR sobre un clip; devuelve texto o None."""
    out = f'{ASR}/tmp_toma.json'
    try:
        os.unlink(out)
    except OSError:
        pass
    r = subprocess.run(['z-ai', 'asr', '-f', f'{DIR}/wav/{clip}.wav',
                        '-o', out], capture_output=True, timeout=120)
    try:
        d = json.load(open(out, encoding='utf-8'))
        return d.get('text', '')
    except Exception:
        return None


clips = sorted(os.path.basename(p)[:-5] for p in
               glob.glob(f'{ASR}/*_es.json'))
mejoradas = 0
for clip in clips:
    d = json.load(open(f'{ASR}/{clip}.json', encoding='utf-8'))
    t = (d.get('text') or '').strip()
    if es_espanol(t):
        continue
    print(f'· {clip}: mala toma ({t[:40]!r}) — reintentando...')
    for i in range(pasadas):
        t2 = pasa(clip)
        if t2 and es_espanol(t2):
            json.dump(d | {'text': t2, 'toma': i + 2},
                      open(f'{ASR}/{clip}.json', 'w', encoding='utf-8'),
                      ensure_ascii=False)
            mejoradas += 1
            print(f'    ✓ toma {i + 2}: {t2}')
            break
        import time
        time.sleep(20)
print(f'\nmejoradas={mejoradas}')
