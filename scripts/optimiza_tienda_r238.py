#!/usr/bin/env python3
"""r238 · Optimización de tienda_es.png / tienda_en.png para el repo.
Compara PNG paleta 256 (patrón SALIR1) contra WebP q85/q92 — el arte de la
tienda es fotográfico (gradientes + personajes), decide por error opaco medio
y p99 con un presupuesto de peso. Elige el mejor y lo instala en
public/assets/ui/UI_Default/Shop/ (nombres canónicos tienda_es/tienda_en.png).
mascara.png se copia tal cual (3,8 KB)."""
from PIL import Image
import numpy as np
import os, shutil

SRC = '/home/z/my-project/upload'
DST = '/home/z/my-project/public/assets/ui/UI_Default/Shop'

def mide(orig, comp):
    a = np.array(orig.convert('RGB')).astype(int)
    b = np.array(comp.convert('RGB')).astype(int)
    err = np.abs(a - b).mean()
    p99 = np.percentile(np.abs(a - b).mean(axis=2), 99)
    return err, p99

for nombre in ['tienda_es.png', 'tienda_en.png']:
    im = Image.open(os.path.join(SRC, nombre)).convert('RGB')
    pesos = {}
    # 1 · paleta 256 (SALIR1)
    p256 = im.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    # 2 · WebP q92 / q85
    import io
    w92 = io.BytesIO(); im.save(w92, 'WEBP', quality=92, method=6)
    w85 = io.BytesIO(); im.save(w85, 'WEBP', quality=85, method=6)
    p85 = im.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    e256, p99_256 = mide(im, p256.convert('RGB'))
    ew92, p99_w92 = mide(im, Image.open(w92).convert('RGB'))
    ew85, p99_w85 = mide(im, Image.open(w85).convert('RGB'))
    print(f'== {nombre} original {im.size} {os.path.getsize(os.path.join(SRC,nombre))//1024} KB')
    print('   paleta256: ', end='')
    pa = os.path.join('/tmp', nombre.replace('.png', '_p256.png'))
    p256.save(pa, optimize=True)
    print(f'{os.path.getsize(pa)//1024} KB · err {e256:.2f} · p99 {p99_256:.1f}')
    wa92 = os.path.join('/tmp', nombre.replace('.png', '_w92.webp'))
    open(wa92, 'wb').write(w92.getvalue())
    wa85 = os.path.join('/tmp', nombre.replace('.png', '_w85.webp'))
    open(wa85, 'wb').write(w85.getvalue())
    print(f'   webp92: {os.path.getsize(wa92)//1024} KB · err {ew92:.2f} · p99 {p99_w92:.1f}')
    print(f'   webp85: {os.path.getsize(wa85)//1024} KB · err {ew85:.2f} · p99 {p99_w85:.1f}')
    # decisión: WebP si err medio < 2.5 y p99 < 14 (fotográfico) y pesa menos de la mitad;
    # si no, paleta256
    usar_webp = (ew92 < 2.5 and p99_w92 < 14.0 and os.path.getsize(wa92) < os.path.getsize(pa))
    if usar_webp:
        dst = os.path.join(DST, nombre)  # nombre .png… no: WebP vive como .webp
        dst = os.path.join(DST, nombre.replace('.png', '.webp'))
        shutil.copy(wa92, dst)
        print(f'   ⇒ INSTALADO {os.path.basename(dst)} ({os.path.getsize(dst)//1024} KB)')
    else:
        dst = os.path.join(DST, nombre)
        shutil.copy(pa, dst)
        print(f'   ⇒ INSTALADO {os.path.basename(dst)} ({os.path.getsize(dst)//1024} KB)')

shutil.copy(os.path.join(SRC, 'mascara.png'), os.path.join(DST, 'mascara.png'))
print('mascara.png instalado')
print('--- carpeta final:')
for f in sorted(os.listdir(DST)):
    print('  ', f, os.path.getsize(os.path.join(DST, f)) // 1024, 'KB')
