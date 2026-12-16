# r175 · Medición del arte del dueño: hueco interior de los marcos y
# radio del busto de los avatares (para el encaje avatar→marco).
# Recorre cada imagen desde el centro en 8 direcciones y apunta el
# primer píxel opaco (alpha>40); mediana de las 8 = radio medido.
import glob
import os
import statistics

from PIL import Image

DIRS = [(1, 0), (0, 1), (-1, 0), (0, -1),
        (0.7071, 0.7071), (-0.7071, 0.7071),
        (0.7071, -0.7071), (-0.7071, -0.7071)]


def radio_opaco(im, cx, cy, hasta):
    """Mediana de radios al primer píxel opaco en 8 direcciones."""
    px = im.load()
    w, h = im.size
    radios = []
    for dx, dy in DIRS:
        r = 0.0
        paso = 1.0
        while r < hasta:
            x = int(round(cx + dx * r))
            y = int(round(cy + dy * r))
            if x < 0 or y < 0 or x >= w or y >= h:
                break
            a = px[x, y][3] if im.mode == 'RGBA' else 255
            if a > 40:
                break
            r += paso
        radios.append(r)
    return statistics.median(radios)


def main():
    print('== MARCOS (512×512, hueco interior) ==')
    huecos = {}
    for f in sorted(glob.glob('public/assets/ui/Marcos/m*.png')):
        im = Image.open(f).convert('RGBA')
        w, h = im.size
        hole = radio_opaco(im, w / 2, h / 2, w / 2)
        name = os.path.basename(f)
        huecos[name] = hole / (w / 2)   # ratio sobre el semiancho
        print(f'{name}: hueco {hole:.0f}px de {w / 2:.0f} '
              f'→ ratio {hole / (w / 2):.3f}')
    print('ratio mediano marcos:',
          round(statistics.median(list(huecos.values())), 3))

    print('== AVATARES (512×512, círculo de contenido por bbox) ==')
    bustos = {}
    for f in sorted(glob.glob('public/assets/ui/Avatares/b*.png')):
        im = Image.open(f).convert('RGBA')
        w, h = im.size
        alphas = im.split()[3]
        bbox = alphas.point(lambda a: 255 if a > 40 else 0).getbbox()
        if not bbox:
            print(f'{os.path.basename(f)}: VACIO')
            continue
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
        name = os.path.basename(f)
        # radio del círculo que envuelve el contenido (medio diagonal,
        # como pinta el canvas: el busto llena su círculo)
        radio = ((bw / 2) ** 2 + (bh / 2) ** 2) ** 0.5
        bustos[name] = radio / (w / 2)
        print(f'{name}: bbox {bw}×{bh} centro ({cx:.0f},{cy:.0f}) '
              f'radio {radio:.0f}px → ratio {radio / (w / 2):.3f}')
    print('ratio mediano avatares:',
          round(statistics.median(list(bustos.values())), 3))


main()
