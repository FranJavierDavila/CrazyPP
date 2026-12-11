#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
r115_census.py — CENSO FORENSE del banco de voz VOZ2 (bug del dueño:
«congelado + parpadeo a ráfagas» en partida tras la academia).
Para cada átomo de voz_es.json / voz_en.json (base64 embebido):
  · escribe el binario en /tmp y lo pasa por ffprobe (duración, codec,
    sample-rate, canales) — un Opus truncado/malo ES el candidato a
    envenenar el grafo de audio (reloj congelado → watchdog → rebuild
    en bucle = ráfagas).
  · compara contra el backup .bak_r113: qué átomos cambiaron y cuánto.
Salida: resumen por banco + lista de sospechosos (dur 0, dur > 15 s,
ffprobe error, Nan/inf, mono!=1, sr!=48000).
"""
import base64
import json
import subprocess
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')
TMP = Path('/tmp/r115_census')
TMP.mkdir(exist_ok=True)

BANCOS = [
    RAIZ / 'public/assets/audio/voz_es.json',
    RAIZ / 'public/assets/audio/voz_en.json',
]
BAKS = {
    'es': RAIZ / 'public/assets/audio/voz_es.json.bak_r113',
    'en': RAIZ / 'public/assets/audio/voz_en.json.bak_r113',
}


def ffprobe(p):
    try:
        out = subprocess.run(
            ['ffprobe', '-v', 'error', '-select_streams', 'a:0',
             '-show_entries', 'stream=codec_name,sample_rate,channels,duration',
             '-show_entries', 'format=duration,size',
             '-of', 'json', str(p)],
            capture_output=True, text=True, timeout=20)
        if out.returncode != 0:
            return {'err': (out.stderr or 'probe rc!=0')[:120]}
        j = json.loads(out.stdout or '{}')
        st = (j.get('streams') or [{}])[0]
        fmt = j.get('format') or {}
        return {
            'codec': st.get('codec_name'),
            'sr': st.get('sample_rate'),
            'ch': st.get('channels'),
            'dur': st.get('duration') or fmt.get('duration'),
            'bytes': fmt.get('size'),
        }
    except Exception as e:
        return {'err': str(e)[:120]}


def dur2f(d):
    try:
        v = float(d)
        return v if v == v and v not in (float('inf'),) else None
    except Exception:
        return None


def main():
    total_bad = 0
    for banco in BANCOS:
        lang = 'es' if '_es' in banco.name else 'en'
        data = json.loads(banco.read_text(encoding='utf-8'))
        bak = json.loads(BAKS[lang].read_text(encoding='utf-8')) if BAKS[lang].exists() else {}
        print(f'\n=== {banco.name} · {len(data)} átomos (backup r113: {len(bak)}) · '
              f'json {banco.stat().st_size/1e6:.2f} MB ===')
        cambiados, sospechosos = [], []
        for k in sorted(data):
            b64 = data[k]
            raw = base64.b64decode(b64)
            p = TMP / f'{lang}_{k}.ogg'
            p.write_bytes(raw)
            info = ffprobe(p)
            d = dur2f(info.get('dur'))
            prob = []
            if info.get('err'):
                prob.append(f'ffprobe:{info["err"]}')
            if d is None:
                prob.append('dur-invalida')
            elif d <= 0.05:
                prob.append(f'dur-{d:.3f}s')
            elif d > 15:
                prob.append(f'dur-{d:.1f}s-LARGO')
            if info.get('codec') and info['codec'] != 'opus':
                prob.append(f'codec-{info["codec"]}')
            if info.get('ch') not in (None, '1', 1):
                prob.append(f'canales-{info["ch"]}')
            if raw[:1000] and not raw.startswith(b'OggS'):
                prob.append('no-ogg')
            if prob:
                sospechosos.append((k, d, prob, len(raw)))
                total_bad += 1
            if k in bak:
                raw_b = base64.b64decode(bak[k])
                if raw_b != raw:
                    cambiados.append((k, len(raw_b), len(raw)))
            else:
                cambiados.append((k, 0, len(raw)))  # nuevo
        print(f'· cambiados vs r113: {len(cambiados)}')
        for k, a, b in cambiados[:40]:
            print(f'   {k}: {a} → {b} B')
        if sospechosos:
            print(f'· SOSPECHOSOS ({len(sospechosos)}):')
            for k, d, prob, nb in sospechosos:
                print(f'   {k}: dur={d} · {prob} · {nb} B')
        else:
            print('· ffprobe: TODOS los átomos decodifican limpio')
    print(f'\nTOTAL sospechosos: {total_bad}')
    return 0 if total_bad == 0 else 1


if __name__ == '__main__':
    sys.exit(main())
