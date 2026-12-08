#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AVT4d · fase 218 · T3 · HORNEA el HALO del cofre: trazo perimetral del
PROPIO RECORTE del cofre (su contorno alfa) con luz azulada difuminada que
en el juego varía en intensidad y transparencia (pulso en _updateChampCartela).
El cofre vive en el reverso de la carta de campeonato (mockup_reverso del
dueño: flotante en la parte superior, centro y 0.289, ancho 0.47 del cartel).
Salida: public/assets/ui/Campeonatos/cofre_halo.png (800×860, contorno azul
gaussiano centrado — el plano del halo se dibuja DETRÁS del cofre)."""
import numpy as np
from PIL import Image, ImageFilter

RAIZ = '/home/z/my-project/'
cofre = Image.open(RAIZ + 'public/assets/ui/Campeonatos/cofre.png').convert('RGBA')
w, h = cofre.size
print(f'cofre.png {w}x{h}')

# lienzo mayor: el halo se extiende ~135 px por lado
CW, CH = w + 270, h + 295
lienzo = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
lienzo.paste(cofre, ((CW - w) // 2, (CH - h) // 2), cofre)

al = np.asarray(lienzo).astype(int)[..., 3]
masc = (al > 110).astype(np.uint8)                       # el cuerpo del cofre
# contorno = cuerpo − cuerpo erosionado (banda perimetral de ~10 px)
ero = masc.copy()
for _ in range(10):
    ero[1:, :] &= ero[:-1, :]; ero[:-1, :] &= ero[1:, :]
    ero[:, 1:] &= ero[:, :-1]; ero[:, :-1] &= ero[:, 1:]
contorno = masc - ero
banda = Image.fromarray((contorno * 255).astype(np.uint8))
# difuminado gaussiano fuerte = halo difuso; dos pasadas (núcleo + corona)
nucleo = banda.filter(ImageFilter.GaussianBlur(7))
corona = banda.filter(ImageFilter.GaussianBlur(26))
n = np.asarray(nucleo).astype(float)
c = np.asarray(corona).astype(float)
alfa = np.clip(n * 0.85 + c * 0.55, 0, 255)

out = np.zeros((CH, CW, 4), np.uint8)
out[..., 0] = 70                                          # azul claro de la casa
out[..., 1] = 175
out[..., 2] = 255
out[..., 3] = alfa.astype(np.uint8)
Image.fromarray(out).save(RAIZ + 'public/assets/ui/Campeonatos/cofre_halo.png')
print(f'cofre_halo.png {CW}x{CH} · alfa media del halo {alfa[alfa>0].mean():.0f}')
