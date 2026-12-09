#!/usr/bin/env python3
"""r114 · regenera el banco de voz del tutorial con los MP3 nuevos del dueño.

Entrada: upload/_audios_es_ext/*.mp3 y upload/_audios_en_ext/*.mp3
  - 31 claves tutv*/tutok/tutotra (iguales a las existentes)
  - 1 extra: Bienvenido.mp3 (ES) / Welcome.mp3 (EN) -> átomo NUEVO 'tutfin'
    (la frase del megáfono al terminar la academia: tut_done_msg)

Pasos: 1) valida formato (mp3 mono 44.1k) + tabla de duraciones
       2) convierte a OGG Opus 28k mono (mismo recetario del banco:
          ffmpeg libopus -b:a 28k -ac 1 -application audio)
       3) funde en public/assets/audio/voz_es.json / voz_en.json
          (reemplazo de los 31 tutv* + alta de tutfin), con copia .bak.
"""
import base64, json, os, shutil, subprocess, sys

RAIZ = '/home/z/my-project'
EXT = {
    'es': (f'{RAIZ}/upload/_audios_es_ext', 'Bienvenido.mp3', f'{RAIZ}/public/assets/audio/voz_es.json'),
    'en': (f'{RAIZ}/upload/_audios_en_ext', 'Welcome.mp3', f'{RAIZ}/public/assets/audio/voz_en.json'),
}
CLAVES = ['tutv0a', 'tutv0b', 'tutv1a', 'tutv1b', 'tutok', 'tutv1c', 'tutv1d',
          'tutv1e', 'tutv1f', 'tutv2a', 'tutv2b', 'tutv3a', 'tutv3b', 'tutv3c',
          'tutv3d', 'tutv4a', 'tutv4b', 'tutv5a', 'tutv5b', 'tutv6a', 'tutv6b',
          'tutv7a', 'tutv8a', 'tutv8b', 'tutv8c', 'tutv9a', 'tutv9c', 'tutv9b',
          'tutv10a', 'tutv10b', 'tutotra']
TMP = f'{RAIZ}/scripts/_r114_ogg'
os.makedirs(TMP, exist_ok=True)

def ffprobe_json(p):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json',
                        '-show_format', '-show_streams', p],
                       capture_output=True, text=True, timeout=60)
    return json.loads(r.stdout) if r.returncode == 0 else None

def valida(idi):
    carpeta, extra, _ = EXT[idi]
    fichs = sorted(f for f in os.listdir(carpeta) if f.lower().endswith('.mp3'))
    esperadas = set(CLAVES) | {extra[:-4]}          # sin .mp3
    nombres = {f[:-4] for f in fichs}
    falta = esperadas - nombres
    sobra = nombres - esperadas
    if falta or sobra:
        print(f'[FALLO] {idi}: faltan={sorted(falta)} sobran={sorted(sobra)}')
        return None
    tabla = {}
    for f in fichs:
        j = ffprobe_json(os.path.join(carpeta, f))
        if not j or not j['streams']:
            print(f'[FALLO] {idi}: ffprobe no lee {f}')
            return None
        st = j['streams'][0]
        clave = 'tutfin' if f == extra else f[:-4]
        tabla[clave] = {
            'codec': st['codec_name'], 'ch': st['channels'],
            'rate': st['sample_rate'], 'kbps': float(j['format']['bit_rate']) / 1000,
            'dur': float(j['format']['duration']),
        }
    mal = [k for k, v in tabla.items()
           if v['codec'] != 'mp3' or v['ch'] != 1 or v['rate'] != '44100']
    if mal:
        print(f'[FALLO] {idi}: formato inesperado en {mal}')
        return None
    return tabla

def a_opus(src_mp3, dst_ogg):
    r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src_mp3,
                        '-c:a', 'libopus', '-b:a', '28k', '-ac', '1',
                        '-application', 'audio', dst_ogg],
                       capture_output=True, text=True, timeout=120)
    if r.returncode != 0 or not os.path.isfile(dst_ogg) or os.path.getsize(dst_ogg) < 400:
        raise RuntimeError(f'ffmpeg falló {src_mp3}: {r.stderr[-200:]}')

def dur(p):
    j = ffprobe_json(p)
    return float(j['format']['duration']) if j else -1.0

def funde(idi, oggs):
    _, _, ruta = EXT[idi]
    shutil.copy2(ruta, ruta + '.bak_r113')
    banco = json.load(open(ruta))
    for clave, ogg in oggs.items():
        banco[clave] = base64.b64encode(open(ogg, 'rb').read()).decode('ascii')
    json.dump(banco, open(ruta, 'w'), separators=(',', ':'), ensure_ascii=False)
    return banco, ruta

def main():
    todo = {}
    for idi in ('es', 'en'):
        tabla = valida(idi)
        if not tabla:
            sys.exit(1)
        todo[idi] = tabla
        print(f'\n== {idi.upper()} · {len(tabla)} ficheros OK (mp3 mono 44.1k) ==')
        for k in CLAVES + ['tutfin']:
            v = tabla[k]
            print(f"  {k:9s} {v['dur']:6.2f}s  {v['kbps']:6.1f} kbps")
    curta = [k for idi in todo for k, v in todo[idi].items() if v['dur'] < 0.7]
    larga = [k for idi in todo for k, v in todo[idi].items() if v['dur'] > 30]
    if curta or larga:
        print(f'[FALLO] duraciones sospechosas: cortas={curta} largas={larga}')
        sys.exit(1)
    # conversión + fusión
    for idi in ('es', 'en'):
        carpeta, extra, _ = EXT[idi]
        oggs = {}
        for k in CLAVES + ['tutfin']:
            src = os.path.join(carpeta, (extra if k == 'tutfin' else k + '.mp3'))
            dst = f'{TMP}/{k}_{idi}.ogg'
            a_opus(src, dst)
            oggs[k] = dst
        banco, ruta = funde(idi, oggs)
        total = sum(len(v) for v in banco.values())
        print(f'\n[{idi}] fusionado en {ruta}: {len(banco)} átomos, '
              f'{total / 1024:.0f} KB base64 · tutfin {dur(oggs["tutfin"]):.2f}s')

if __name__ == '__main__':
    main()
