#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""EMBUDO1 · CRAZY RALLY · generador del QR del CTA (fase CANDIDATA 255).

El embudo de captación necesita un QR SIEMPRE igual (el sitio de producción
no cambia con la fase): https://franjavierdavila.github.io/CrazyPP/
Regenerable byte-idéntico en cualquier sandbox: `python3 scripts/_embudo1_qr.py`
Salida: public/demo/qr_crazypp.png (PNG 660×660 · relleno oscuro casa sobre
claro · margen 2 módulos · corrección de error M — lee bien en pantallas).
"""
from pathlib import Path

import qrcode

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / 'public' / 'demo' / 'qr_crazypp.png'
URL = 'https://franjavierdavila.github.io/CrazyPP/'


def main() -> None:
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,
                       box_size=15, border=2)
    qr.add_data(URL)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#1a2c52', back_color='white')
    img = img.resize((660, 660))
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    img.save(DESTINO, 'PNG', optimize=True)
    print(f'QR OK · {DESTINO} · {DESTINO.stat().st_size} B · url={URL}')


if __name__ == '__main__':
    main()
