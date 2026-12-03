#!/usr/bin/env python3
"""AVT2 · ANALISIS DEL FRENTE del GLB real del dueno (Basico_Male).

Verifica EN MUNDO (componiendo TRS de nodos, igual que haria el renderer)
hacia que eje apunta el pecho/cara del avatar al instanciarlo:
  1) Esqueleto: fwd = normalize(cross(IzqDir, up)) con
     IzqDir = normalize(pos(LeftShoulder) - pos(RightShoulder))
     (el hombro izquierdo esta a la IZQUIERDA del personaje).
  2) Malla: banda de cabeza (y > 0.85*maxY) — la nariz sobresale MAS hacia
     el frente que la curva trasera del craneo -> corrobora el eje.
  3) Bounds Y exactos de la malla en bind (para la escala data-driven).
  4) Alturas de hombro/cabeza en mundo con escala 1.80 m.
"""
import json
import struct
import numpy as np

PATH = '/home/z/my-project/CrazyPP/repo/public/assets/avatares/basico.glb'

data = open(PATH, 'rb').read()
cl, = struct.unpack_from('<I', data, 12)
js = json.loads(data[20:20 + cl])
nodes = js['nodes']
accs = js.get('accessors', [])
meshes = js.get('meshes', [])


def quat_mat(q):
    x, y, z, w = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])


def node_mat(n):
    if 'matrix' in n:
        return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4)
    if 'translation' in n:
        T[:3, 3] = n['translation']
    R = np.eye(4)
    if 'rotation' in n:
        R[:3, :3] = quat_mat(n['rotation'])
    S = np.eye(4)
    sx = n.get('scale', [1, 1, 1])
    S[0, 0], S[1, 1], S[2, 2] = sx
    return T @ R @ S


hijos = set()
for n in nodes:
    for c in n.get('children', []):
        hijos.add(c)
roots = [i for i in range(len(nodes)) if i not in hijos]
print('raices:', [nodes[i].get('name', f'#{i}') for i in roots])

world = {}


def walk(i, M):
    m = M @ node_mat(nodes[i])
    world[i] = m
    for c in nodes[i].get('children', []):
        walk(c, m)


for r in roots:
    walk(r, np.eye(4))


def pos(name):
    for i, n in enumerate(nodes):
        if n.get('name') == name:
            return world[i][:3, 3].copy()
    return None


def fwd_desde_hombros():
    ls, rs = pos('mixamorig:LeftShoulder'), pos('mixamorig:RightShoulder')
    if ls is None or rs is None:
        return None, None, None
    ldir = ls - rs                      # hacia la IZQUIERDA del personaje
    ldir = ldir / np.linalg.norm(ldir)
    up = np.array([0.0, 1.0, 0.0])
    fwd = np.cross(ldir, up)
    fwd = fwd / np.linalg.norm(fwd)
    return fwd, ls, rs


fwd, ls, rs = fwd_desde_hombros()
print('\n--- 1) ESQUELETO (bind, mundo, escala GLB nativa) ---')
for nm in ('mixamorig:Hips', 'mixamorig:Spine2', 'mixamorig:Neck',
           'mixamorig:Head', 'mixamorig:LeftShoulder', 'mixamorig:RightShoulder',
           'mixamorig:RightArm', 'mixamorig:RightHand'):
    p = pos(nm)
    if p is not None:
        print(f'  {nm:28s} x={p[0]:+.4f} y={p[1]:+.4f} z={p[2]:+.4f}')
print(f'  FRENTE (cross hombros x up): [{fwd[0]:+.4f} {fwd[1]:+.4f} {fwd[2]:+.4f}]')
yaw = np.degrees(np.arctan2(fwd[0], fwd[2]))
print(f'  yaw del frente vs +Z: {yaw:+.2f} grados')

# separacion de hombros (para corroborar escala)
print(f'  separacion hombros: {np.linalg.norm(ls - rs):.4f} m (nativa)')

# corrobora con la malla: banda de cabeza, extremo frontal vs trasero
print('\n--- 2) MALLA: corroboracion nariz vs craneo (banda cabeza) ---')
for mi, m in enumerate(meshes):
    for pi, p in enumerate(m.get('primitives', [])):
        ai = p.get('attributes', {}).get('POSITION')
        if ai is None:
            continue
        a = accs[ai]
        mn, mx = a.get('min'), a.get('max')
        print(f'  malla[{mi}] bounds locales del accessor: '
              f'min={[round(v, 4) for v in mn]} max={[round(v, 4) for v in mx]}')
        # lee posiciones y transforma por el nodo de la malla (bind pose)
        bv = js['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        nb = a['count'] * 12
        chunk_bin = data[20 + cl:20 + cl + struct.unpack_from('<I', data, 20 + cl)[0]]
        arr = np.frombuffer(chunk_bin[off:off + nb], dtype='<f4').reshape(-1, 3).copy()
        # nodo del mesh: busca el node que referencia este mesh
        nodo_mesh = None
        for i, n in enumerate(nodes):
            if n.get('mesh') == mi:
                nodo_mesh = i
                break
        if nodo_mesh is None:
            continue
        W = world[nodo_mesh]
        P = (W[:3, :3] @ arr.T).T + W[:3, 3]
        ymax = P[:, 1].max()
        ymin = P[:, 1].min()
        print(f'  bounds MUNDO bind: y[{ymin:.4f}, {ymax:.4f}] '
              f'x[{P[:, 0].min():.4f}, {P[:, 0].max():.4f}] '
              f'z[{P[:, 2].min():.4f}, {P[:, 2].max():.4f}]')
        banda = P[P[:, 1] > ymax - 0.15 * (ymax - ymin)]
        fdot = banda @ fwd
        # frente = extremo positivo del eje frente; trasera = negativo
        # recorta 5% de colas para evitar pelos sueltos
        lo, hi = np.percentile(fdot, [2, 98])
        print(f'  banda cabeza n={len(banda)}: extremo FRENTE {hi:+.4f} vs CRANEO {lo:+.4f} '
              f'-> la cara apunta {"FRENTE(+fwd)" if abs(hi) > abs(lo) else "ATRAS"}')
        # la nariz: punto mas alejado del centro en el eje frente, mitad superior
        banda2 = banda[banda[:, 1] > np.percentile(banda[:, 1], 60)]
        f2 = banda2 @ fwd
        print(f'  mitad superior de la cabeza: fwd en [{f2.min():+.4f}, {f2.max():+.4f}] '
              f'(asimetria nariz/cranio: {"frente" if f2.max() > -f2.min() else "atras"})')

print('\n--- 3) ESCALA para 1.80 m (corte de muslo a 0.322 m) ---')
for mi, m in enumerate(meshes):
    for p in m.get('primitives', []):
        ai = p.get('attributes', {}).get('POSITION')
        if ai is None:
            continue
        a = accs[ai]
        mn, mx = a.get('min'), a.get('max')
        h_mesh = mx[1] - mn[1]
        escala = 1.80 * (1 - 0.322) / h_mesh
        print(f'  altura malla nativa {h_mesh:.4f} m -> escala {escala:.4f} '
              f'(si y en [0,1]: escala seria {1.80 * 0.678:.4f})')

print('\n--- 4) ALTURAS en mundo con escala 1.80 m ---')
S = 1.80 * (1 - 0.322)
# recorre hombros con la escala del nodo si existe
for nm in ('mixamorig:LeftShoulder', 'mixamorig:Neck', 'mixamorig:Head'):
    p = pos(nm)
    if p is not None:
        print(f'  {nm:26s} y_nativo={p[1]:.4f} -> y_1.80m={p[1] * S:.3f} m')
