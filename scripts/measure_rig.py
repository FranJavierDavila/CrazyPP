#!/usr/bin/env python3
"""Compone las transformaciones del GLB y mide las longitudes reales de las
cadenas de brazo (Right/Left) y la altura de hombros/cabeza en pose bind —
para fijar las aserciones del arnés test_avt2 contra el GLB real del dueño."""
import json
import struct

import numpy as np

PATH = '/home/z/my-project/CrazyPP/repo/public/assets/avatares/basico.glb'

data = open(PATH, 'rb').read()
cl, = struct.unpack_from('<I', data, 12)
js = json.loads(data[20:20 + cl])
nodes = js['nodes']

# imagenes / texturas
print('imagenes:', len(js.get('images', [])), '· texturas:', len(js.get('textures', [])))
for im in js.get('images', []):
    print('  imagen:', {k: v for k, v in im.items() if k in ('name', 'mimeType', 'uri')})

def quat_mat(q):
    x, y, z, w = q
    return np.array([
        [1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
        [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
        [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)],
    ])

def node_mat(n):
    M = np.eye(4)
    if 'matrix' in n:
        return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4)
    if 'translation' in n:
        T[:3, 3] = n['translation']
    R = np.eye(4)
    if 'rotation' in n:
        R[:3, :3] = quat_mat(n['rotation'])
    S = np.eye(4)
    if 'scale' in n:
        S[0, 0], S[1, 1], S[2, 2] = n['scale']
    return T @ R @ S

# hijos por nombre
hijos = {i: [] for i in range(len(nodes))}
root_idx = []
for i, n in enumerate(nodes):
    for c in n.get('children', []):
        hijos[c].append(i)
    if not hijos[i]:
        pass
seen_parent = {c for i in range(len(nodes)) for c in nodes[i].get('children', [])}
root_idx = [i for i in range(len(nodes)) if i not in seen_parent]
print('raíces:', [nodes[i].get('name') for i in root_idx])

world = {}
def walk(i, M):
    m = M @ node_mat(nodes[i])
    world[i] = m
    for c in nodes[i].get('children', []):
        walk(c, m)

for r in root_idx:
    walk(r, np.eye(4))

def pos(name):
    for i, n in enumerate(nodes):
        if n.get('name') == name:
            return world[i][:3, 3]
    return None

SCALE = 1.80 * 0.678   # modelHolder.scale del módulo para 1.80 m

for side in ('Right', 'Left'):
    arm = pos(f'mixamorig:{side}Arm')
    fore = pos(f'mixamorig:{side}ForeArm')
    hand = pos(f'mixamorig:{side}Hand')
    sh = pos(f'mixamorig:{side}Shoulder')
    upper = np.linalg.norm(fore - arm) * SCALE
    foreL = np.linalg.norm(hand - fore) * SCALE
    print(f'{side}: upper(arm→fore)={upper:.4f} m · fore(fore→hand)={foreL:.4f} m · '
          f'hombro y={sh[1]*SCALE:.3f} m · hombro x={sh[0]*SCALE:+.3f} z={sh[2]*SCALE:+.3f}')

head = pos('mixamorig:Head')
hips = pos('mixamorig:Hips')
spine2 = pos('mixamorig:Spine2')
print(f'Head y={head[1]*SCALE:.3f} m · Hips y={hips[1]*SCALE:.3f} m · Spine2 y={spine2[1]*SCALE:.3f} m')
