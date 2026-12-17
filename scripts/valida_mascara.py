#!/usr/bin/env python3
"""Valida la composición máscara-sobre-icono: reproduce el estado pulsado
del mockup superponiendo mascara.png sobre la fila 3 (altavoz) de fondo.png
y lo guarda para comparar con mockup_boton pulsado.jpg."""
from PIL import Image

f = Image.open('upload/ajustes_extract/fondo.png').convert('RGBA')
m = Image.open('upload/ajustes_extract/mascara.png').convert('RGBA')

# fila 3 del sprite: y 318..465 (altavoz)
fila3 = f.crop((0, 318, 1234, 466))
print('fila3:', fila3.size)

# el icono: centro del círculo en el sprite ≈ (76, 74) dentro de la fila
# máscara 145×144 centrada sobre el icono
comp = fila3.copy()
mx = 76 - m.size[0] // 2
my = 74 - m.size[1] // 2
comp.alpha_composite(m, (mx, my))
# recorte del icono ampliado
ico = comp.crop((0, 0, 200, 148)).resize((400, 296))
ico.save('/tmp/comp_pulsado.png')

# referencia: icono pulsado del mockup (recorte aproximado fila 3)
mock = Image.open('upload/ajustes_extract/mockup_boton pulsado.jpg').convert('RGB')
# fila 3 pulsada: y 398..518, icono x 357..560 aprox
mock_ico = mock.crop((350, 395, 550, 525)).resize((400, 260))
mock_ico.save('/tmp/mock_pulsado.png')
print('guardados /tmp/comp_pulsado.png y /tmp/mock_pulsado.png')
