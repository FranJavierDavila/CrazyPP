#!/usr/bin/env python3
"""Hoja de contactos con rectángulos candidatos sobre la captura para
verificar a la vista los bordes detectados."""
from PIL import Image, ImageDraw

IM = '/home/z/my-project/upload/pasted_image_1796375701455.png'
im = Image.open(IM).convert('RGB')
W, H = im.size
d = ImageDraw.Draw(im)

def caja(x0, y0, x1, y1, color, tag):
    d.rectangle([x0, y0, x1, y1], outline=color, width=3)
    d.text((x0+4, y0+4), tag, fill=color)

# candidatos de medición
caja(6, 8, 1657, 1017, (255, 0, 255), 'panel')
caja(545, 145, 1145, 941, (0, 255, 0), 'central A')
caja(168, 190, 613, 826, (255, 255, 0), 'clown')
caja(1041, 190, 1486, 826, (0, 255, 255), 'cowboy')
caja(31, 400, 130, 580, (255, 0, 0), 'flechaL')
caja(1530, 400, 1640, 580, (255, 0, 0), 'flechaR')
caja(15, 15, 235, 90, (255, 128, 0), 'volver')
caja(482, 6, 1181, 119, (128, 255, 128), 'cinta')
caja(390, 780, 1272, 986, (255, 255, 255), 'banner')

im.save('/tmp/captura_anotada.png')
print('guardada /tmp/captura_anotada.png', im.size)

# recortes de detalle en una sola hoja 2x3
crops = {
    'central': (430, 80, 1250, 1010),
    'izq': (0, 120, 620, 900),
    'der': (1040, 120, 1665, 900),
    'top_izq': (0, 0, 560, 200),
    'top_der': (1100, 0, 1665, 200),
    'banner': (330, 740, 1330, 1027),
}
cw, ch = 640, 620
hoja = Image.new('RGB', (cw*2, ch*3), (30, 30, 30))
dd = ImageDraw.Draw(hoja)
for i, (k, (x0, y0, x1, y1)) in enumerate(crops.items()):
    c = im.crop((x0, y0, x1, y1))
    c.thumbnail((cw-10, ch-10))
    x = (i % 2) * cw
    y = (i // 2) * ch
    hoja.paste(c, (x+5, y+5))
    dd.text((x+8, y+2), k, fill=(255, 255, 0))
hoja.save('/tmp/captura_crops.png')
print('guardada /tmp/captura_crops.png', hoja.size)
