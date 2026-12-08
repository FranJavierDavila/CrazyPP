#!/usr/bin/env python3
"""Fusión c12 durante el rebase FIN1⇢REST2: mi versión completa (stage 3)
+ el guardia anti-zumbido de REST2 en el caso 'paddle', con el contador
FIN1 de golpes DENTRO del guardia (los micro-roces soft no cuentan)."""
import re

MIO = '/tmp/c12_mio.js'
REST2 = '/tmp/c12_rest2.js'
SALIDA = '/home/z/my-project/src/game/core/c12_pingponggame.js'

mio = open(MIO).read().splitlines()
rest2 = open(REST2).read().splitlines()

# ── su bloque: del comentario REST2 al cierre del guardia (profundidad
# de llaves desde el `if (!e.soft` — robusto ante comentados intermedios)
s2 = next(i for i, l in enumerate(rest2) if '// REST2 · los micro-roces' in l)
i_guard = next(i for i in range(s2, len(rest2)) if 'if (!e.soft' in rest2[i])


def cierre_bloque(lins, i_abre):
    """índice de la llave que cierra el bloque abierto en i_abre (la llave
    de apertura puede venir en la propia línea o MÁS ADELANTE)."""
    prof, vio_apertura = 0, False
    for j in range(i_abre, len(lins)):
        prof += lins[j].count('{') - lins[j].count('}')
        if prof > 0:
            vio_apertura = True
        if vio_apertura and prof == 0:
            return j
    raise ValueError('bloque sin cerrar')


fin2 = cierre_bloque(rest2, i_guard)
bloque2 = rest2[s2:fin2 + 1]

# mi contador FIN1 entra tras SU línea audio.paddle (indent del guardia +2)
i_paddle2 = next(i for i, l in enumerate(bloque2)
                 if 'this.audio.paddle(pan, Math.min(1, e.speed / 9)' in l)
bloque2[i_paddle2 + 1:i_paddle2 + 1] = [
    '            // v3.7.3-FIN1 · GOLPES TOTALES del partido (cartela FIN1)',
    '            if (this._finA) this._finA.golpes++;',
]

# ── mi bloque: del comentario FEEL2 al cierre del if-háptico
s1 = next(i for i, l in enumerate(mio)
          if '// v3.7.1-FEEL2 · el evento lleva offC' in l)
i_hap1 = next(i for i in range(s1, len(mio)) if 'if (e.paddleIndex' in mio[i])
fin1 = cierre_bloque(mio, i_hap1)
assert 'this.audio.paddle' in mio[s1 + 2], 'estructura inesperada en mio'
bloque1 = mio[s1:fin1 + 1]

# ── import: verificar que su línea no aporta nada que me falte
imp_mio = next(l for l in mio if l.startswith('import { AI_PRESETS'))
imp_r2 = next(l for l in rest2 if l.startswith('import { AI_PRESETS'))
faltan = set(re.findall(r'\b(\w+)\b', imp_r2)) - set(re.findall(r'\b(\w+)\b', imp_mio))
faltan.discard('from')
print('tokens que su import añadiría:', faltan or 'ninguno')

# ── empalme
print(f'bloque mío: {len(bloque1)} líneas (mio[{s1}..{fin1}])')
print(f'bloque REST2: {len(bloque2)} líneas (con mi contador dentro)')
mio[s1:fin1 + 1] = bloque2
open(SALIDA, 'w').write('\n'.join(mio) + '\n')
print('c12 fusionado escrito')
