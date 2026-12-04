#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r169 · mide el marcador.png ACTUALIZADO (huecos de avatar ahora son
CÍRCULOS con anillo de neón): centros/radios exactos, interiores de los
paneles (para puntos/nombre sin tocar líneas), icono del reloj, banda de
mensajes y círculos indicadores de saque."""
from PIL import Image

im = Image.open('/home/z/my-project/upload/marcador.png').convert('RGBA')
W, H = im.size
px = im.load()
print('tamaño:', W, H)


def bbox(x0, x1, y0, y1, prueba):
    mnx, mny, mxx, mxy = 10**9, 10**9, -1, -1
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = px[x, y]
            if a > 40 and prueba(r, g, b):
                if x < mnx: mnx = x
                if x > mxx: mxx = x
                if y < mny: mny = y
                if y > mxy: mxy = y
    return (mnx, mny, mxx, mxy)


# anillo AZUL del hueco de avatar: píxeles muy azules y brillantes
ring_azul = bbox(150, 500, 40, 360, lambda r, g, b: b > 170 and b > r + 60 and g > 120)
print('anillo azul:', ring_azul,
      'centro', ((ring_azul[0] + ring_azul[2]) / 2, (ring_azul[1] + ring_azul[3]) / 2),
      'radio ~', (ring_azul[2] - ring_azul[0]) / 2, (ring_azul[3] - ring_azul[1]) / 2)
# anillo ROJO del hueco rival
ring_rojo = bbox(1500, 1900, 40, 360, lambda r, g, b: r > 170 and r > b + 60 and g < 120)
print('anillo rojo:', ring_rojo,
      'centro', ((ring_rojo[0] + ring_rojo[2]) / 2, (ring_rojo[1] + ring_rojo[3]) / 2),
      'radio ~', (ring_rojo[2] - ring_rojo[0]) / 2, (ring_rojo[3] - ring_rojo[1]) / 2)

# paneles (opacos)
print('panel azul:', bbox(0, 780, 0, 360, lambda r, g, b: True))
print('panel centro:', bbox(782, 1180, 0, 360, lambda r, g, b: True))
print('panel rojo:', bbox(1182, W, 0, 360, lambda r, g, b: True))
print('banda mensajes:', bbox(0, W, 360, H, lambda r, g, b: True))

# icono del reloj (trazo claro gris en el centro)
reloj = bbox(800, 1050, 150, 330, lambda r, g, b: r > 150 and g > 150 and b > 150 and abs(r - b) < 30)
print('icono reloj:', reloj, 'centro', ((reloj[0] + reloj[2]) / 2, (reloj[1] + reloj[3]) / 2))

# círculos indicadores de saque (trazos tenues dentro de los paneles)
ind_azul = bbox(620, 800, 170, 300, lambda r, g, b: b > 100 and b > r + 25 and a > 60)
ind_rojo = bbox(1200, 1380, 170, 300, lambda r, g, b: r > 100 and r > b + 25 and a > 60)
print('indicador azul:', ind_azul, 'centro', ((ind_azul[0] + ind_azul[2]) / 2, (ind_azul[1] + ind_azul[3]) / 2))
print('indicador rojo:', ind_rojo, 'centro', ((ind_rojo[0] + ind_rojo[2]) / 2, (ind_rojo[1] + ind_rojo[3]) / 2))

# líneas del panel azul: borde superior/inferior por columna central (x=600)
col = 600
ys = [y for y in range(0, 380) if px[col, y][3] > 40]
print('panel azul en x=600: y de', min(ys), 'a', max(ys))
col = 1400
ys = [y for y in range(0, 380) if px[col, y][3] > 40]
print('panel rojo en x=1400: y de', min(ys), 'a', max(ys))
# la banda en x=1000
col = 1000
ys = [y for y in range(360, 512) if px[col, y][3] > 40]
print('banda en x=1000: y de', min(ys), 'a', max(ys))
