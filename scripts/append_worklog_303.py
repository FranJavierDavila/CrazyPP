#!/usr/bin/env python3
# -*- coding: utf-8 -*-
TEXTO = """
§193 · fase 303 · 3.11.91-SON14 · AL LANZAR NO SUENA NADA + PALA = BOTE SIN DESFIGURAR:
· PETICIÓN del dueño: «NO me estás entendiendo, cuando la bola se lanza al aire NO puede sonar un golpe, no tiene sentido. Los golpes de la pala son una variación del sonido del bote, no es otro sonido diferente, es exactamente el bote pero amortiguado por el impacto sobre una superficie de la madera de la pala. No uses otros sonidos diferentes. Si te quedas sin espacio haz limpieza de todas las releases salvo las de esta semana».
① TOSS TOTALMENTE MUDO: el culpable real que seguía sonando al lanzar era el audio.tick() de 1320 Hz del PUNTO MUERTO del toss (c12 29499 — «señal clara para golpear»): un «toc» en el apex que el dueño percibe como golpe. FUERA (queda apexPulse visual + haptic 0.22). serve() ya era mudo (SON13) → del lanzamiento al contacto real NO suena NADA. audio.tick() queda en el engine sin llamadas.
② PALA = BOTE SIN DESFIGURAR: SON13 amortiguaba demasiado (LP 1800 Hz · cola 75 %) y el timbre ya no era reconocible como el bote. SON14: low-pass SUAVE 2400 Hz (el cuerpo del bote ~1.3 kHz queda intacto — la madera solo redondea el brillo del ataque) + cola al 85 % (la madera absorbe un poco de resonancia). El dueño: «es exactamente el bote pero amortiguado por el impacto sobre una superficie de la madera de la pala». Sin muestras aparte (19 claves · buffer del bote de la gama activa por fuerza).
③ LIMPIEZA DE RELEASES (scripts/limpia_releases.py, paginado 100/100): borrados TODOS los anteriores al lunes de la semana (2026-12-14) → quedan 16: TEL2 · AV3 (lunes 14) + SON1→SON13 (15). Borrados desde v3.11.52-GA2 (11-dic) hasta v3.6.x (noviembre) — decenas de releases con 4 assets cada uno.
④ ARNÉS: test_son13.mjs 12 OK · 0 FALLOS (LP 2400 en la cadena · cola 85 % · tick fuera del toss · serve mudo · paddle suena · buffer=BOTE del preset · gama cemento usa su bote) · test_son12.mjs 11/0 (receta 2400/85 · 1800 fuera · c12 sin audio.tick · apex visual+háptica) · REGRESIÓN: test_son11 13/0 · test_son10 10/0 · test_3partidas 23/0 · test_son7 38/0 · test_son8 19/0 · qa_version 29/0 · qa_peso 0 fallos 1 AVISO · bump 3.11.91-SON14 · commit 52230b10 · deploy pages + respaldo main→proyecto · release v3.11.91-SON14 (4 ZIPs CRC · assets 4/4 · Latest).
"""
with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§193 añadida a worklog.md')
