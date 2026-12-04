#!/usr/bin/env python3
"""AVT4 · resuelve el conflicto de worklog.md de la fusión
integracion-avt4 (681ce0f + origin/avt2-fase201): conserva AMBOS bloques —
el nuestro (§101 bola fantasma + Outfit + MJ1b) y el suyo renumerado
(§101→102 avatar skinned, §102→103 GLB real) — en orden ascendente,
convención del fichero (secciones añadidas al final)."""
from pathlib import Path

WL = Path('/home/z/my-project/worklog.md')
txt = WL.read_text(encoding='utf-8')

ini = txt.index('<<<<<<< HEAD')
med = txt.index('=======', ini)
fin = txt.index('>>>>>>> origin/avt2-fase201', med)

nuestro = txt[ini + len('<<<<<<< HEAD\n'):med].lstrip('\n')
suyo = txt[med + len('=======\n'):fin].lstrip('\n')

# renumerar SUS secciones (orden inverso para no colisionar)
suyo = suyo.replace('## 102 ·', '## 103 ·', 1)
suyo = suyo.replace('## 101 ·', '## 102 ·', 1)
assert '## 102 ·' in suyo and '## 103 ·' in suyo, 'renumeración fallida'

fusion = (nuestro.rstrip('\n') + '\n\n' + suyo.rstrip('\n') + '\n')
resuelto = txt[:ini] + fusion + txt[fin + len('>>>>>>> origin/avt2-fase201\n'):]
WL.write_text(resuelto, encoding='utf-8')

assert '<<<<<<<' not in resuelto and '>>>>>>>' not in resuelto \
    and '\n=======\n' not in resuelto, 'quedan marcadores de conflicto'
print('worklog.md resuelto: §101 nuestro + §102-103 suyo (renumerados)')
