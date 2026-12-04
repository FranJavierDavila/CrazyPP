#!/usr/bin/env python3
"""Inspección completa de basico.glb (PaddleSocket + dedos) y pala_real.glb
(bbox, ejes, medidas reales) para la integración del dueño."""
import json
import struct
import sys
import numpy as np


def cargar(path):
    data = open(path, 'rb').read()
    magic, ver, length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF'
    cl, = struct.unpack_from('<I', data, 12)
    js = json.loads(data[20:20 + cl])
    bin_off = 20 + cl
    bl, bt = struct.unpack_from('<I4s', data, bin_off)
    bin_data = data[bin_off + 8: bin_off + 8 + bl]
    return js, bin_data


def compone(nodos, idx):
    """Matriz local (T*R*S) de un nodo como matriz 4x4 numpy."""
    n = nodos[idx]
    m = np.eye(4)
    if 'matrix' in n:
        return np.array(n['matrix']).reshape(4, 4).T
    T = np.eye(4); S = np.eye(4)
    t = n.get('translation', [0, 0, 0])
    T[:3, 3] = t
    if 'rotation' in n:
        x, y, z, w = n['rotation']
        R = np.eye(4)
        R[:3, :3] = np.array([
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ])
        m = m @ R
    if 'scale' in n:
        s = n['scale']
        S[:3, :3] = np.diag(s)
        m = m @ S
    return T @ m


def ruta_mundo(nodos, padres, idx):
    m = compone(nodos, idx)
    p = padres.get(idx)
    while p is not None:
        m = compone(nodos, p) @ m
        p = padres.get(p)
    return m


def main(path_basico, path_pala):
    # ---------- basico.glb ----------
    js, _ = cargar(path_basico)
    nodos = js['nodes']
    nom = {i: n.get('name', f'node{i}') for i, n in enumerate(nodos)}

    # árbol
    padres = {}
    for i, n in enumerate(nodos):
        for h in n.get('children', []):
            padres[h] = i

    # PaddleSocket: hijo directo de mixamorig:RightHand
    rh = [i for i, n in enumerate(nodos) if nom[i] == 'mixamorig:RightHand']
    print('=== basico.glb ===')
    print('RightHand idx:', rh)
    assert rh, 'no hay mixamorig:RightHand'
    hijos_rh = nodos[rh[0]].get('children', [])
    print('hijos de RightHand:', [nom[h] for h in hijos_rh])
    ps = [h for h in hijos_rh if nom[h] == 'PaddleSocket']
    print('PaddleSocket hijo directo:', [nom[p] for p in ps])
    if ps:
        n_ps = nodos[ps[0]]
        print('  translation:', n_ps.get('translation'))
        print('  rotation:', n_ps.get('rotation'))
        print('  scale:', n_ps.get('scale'))
        # cadena completa con escalas
        cad = []
        i = ps[0]
        while i is not None:
            cad.append(i)
            i = padres.get(i)
        cad.reverse()
        esc_prod = 1.0
        for ci in cad:
            e = nodos[ci].get('scale')
            print(f'  cadena: {nom[ci]} scale={e}')
            if e:
                esc_prod *= e[0]
        print(f'  producto de escalas de la cadena: {esc_prod:.8f}')
        # matrix del socket relativa a RightHand
        Mrh = ruta_mundo(nodos, padres, rh[0])
        M = ruta_mundo(nodos, padres, ps[0])
        Mrel = np.linalg.inv(Mrh) @ M
        print('  M_rel(RightHand→Socket) [offset en unidades de RightHand]:')
        print(np.round(Mrel, 7))
        t = Mrel[:3, 3]
        print(f'  offset local RH→Socket: {t} (len={np.linalg.norm(t):.8f})')
        # en unidades de mundo GLB (×100 por la cadena): descomponer
        esc_rh = 1.0
        i = rh[0]
        while i is not None:
            e = nodos[i].get('scale')
            if e:
                esc_rh *= e[0]
            i = padres.get(i)
        print(f'  escala mundo heredada por RightHand: {esc_rh}')
        print(f'  offset en metros mundo GLB: {t * esc_rh} (len={np.linalg.norm(t) * esc_rh:.6f} m)')
        # ejes del socket en mundo GLB (bind)
        Rs = M[:3, :3] / esc_prod  # normalizar por escala
        eje_y = Rs[:, 1] / np.linalg.norm(Rs[:, 1])
        eje_z = Rs[:, 2] / np.linalg.norm(Rs[:, 2])
        eje_x = Rs[:, 0] / np.linalg.norm(Rs[:, 0])
        print(f'  ejes socket en mundo GLB: X={np.round(eje_x, 4)} Y={np.round(eje_y, 4)} Z={np.round(eje_z, 4)}')
        # matriz mundo de RightHand: ejes
        Rrh = Mrh[:3, :3] / esc_rh
        print(f'  ejes RightHand en mundo GLB: X={np.round(Rrh[:, 0], 4)} Y={np.round(Rrh[:, 1], 4)} Z={np.round(Rrh[:, 2], 4)}')

    # orientación global del rig: Hips
    hips_i = [i for i, n in enumerate(nodos) if nom[i] == 'mixamorig:Hips'][0]
    print('--- Hips ---')
    print('  rotation:', nodos[hips_i].get('rotation'))
    Mh = ruta_mundo(nodos, padres, hips_i)
    print('  matriz mundo Hips (rot parte /100):')
    print(np.round(Mh[:3, :3] / 100.0, 4))
    # hombros en mundo (bind): X de RightArm y LeftArm para detectar espejo/frente
    for nm2 in ('mixamorig:RightArm', 'mixamorig:LeftArm'):
        ii = [i for i, n in enumerate(nodos) if nom[i] == nm2]
        if ii:
            Ma = ruta_mundo(nodos, padres, ii[0])
            v = Ma[:3, 3] / 100.0
            print(f'  {nm2} pos mundo: {np.round(v, 4)}')
    for nm2 in ('mixamorig:RightHand', 'mixamorig:LeftHand', 'mixamorig:Head'):
        ii = [i for i, n in enumerate(nodos) if nom[i] == nm2]
        if ii:
            Ma = ruta_mundo(nodos, padres, ii[0])
            v = Ma[:3, 3] / 100.0
            print(f'  {nm2} pos mundo: {np.round(v, 4)}')

    # dedos de la mano derecha: quaternions de frame 0 (nodos, sin anims)
    print('--- dedos Right (rotación local en el nodo) ---')
    for i, n in enumerate(nodos):
        nm = nom[i]
        if 'Right' in nm and any(k in nm for k in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
            if n.get('rotation'):
                r = [round(x, 4) for x in n['rotation']]
            else:
                r = None
            print(f'  {nm}: rot={r} trans={n.get("translation")}')

    # ¿la mano izquierda está relajada?
    print('--- dedos Left (muestra 4) ---')
    c = 0
    for i, n in enumerate(nodos):
        nm = nom[i]
        if 'Left' in nm and any(k in nm for k in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
            if c < 4:
                print(f'  {nm}: rot={n.get("rotation")}')
                c += 1

    # bounds de la malla en bind (usando inverseBindMatrices = pose de reposo)
    sk = js['skins'][0]
    jids = sk['joints']
    acc_idx = sk['inverseBindMatrices']
    acc = js['accessors'][acc_idx]
    bv = js['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    ibm = np.frombuffer(_, dtype=np.float32, count=16 * acc['count'], offset=off).reshape(-1, 4, 4)
    print(f'skin: {len(jids)} joints · ibm count={acc["count"]}')

    # mesh POSITION bounds
    mesh = js['meshes'][0]
    prim = mesh['primitives'][0]
    pacc = js['accessors'][prim['attributes']['POSITION']]
    bv2 = js['bufferViews'][pacc['bufferView']]
    off2 = bv2.get('byteOffset', 0) + pacc.get('byteOffset', 0)
    pos = np.frombuffer(_, dtype=np.float32, count=3 * pacc['count'], offset=off2).reshape(-1, 3)
    print(f'malla: {pacc["count"]} verts · min={pacc.get("min")} · max={pacc.get("max")}')
    print('NOTA: la malla skinned se posiciona vía las IBM (bind pose). '
          'Los bounds globales del rig se miden en three.js en el probe.')

    # nodo PaddleSocket: ¿está en la skin? (no debería)
    en_skin = [jids[k] for k in range(len(jids)) if nom.get(jids[k]) == 'PaddleSocket']
    print('PaddleSocket en skin joints:', en_skin)

    # ---------- pala_real.glb ----------
    js2, bin2 = cargar(path_pala)
    print()
    print('=== pala_real.glb ===')
    nodos2 = js2['nodes']
    print('nodos:', len(nodos2), '· mallas:', len(js2.get('meshes', [])),
          '· anims:', len(js2.get('animations', [])))
    nom2 = {i: n.get('name', f'node{i}') for i, n in enumerate(nodos2)}
    for i, n in enumerate(nodos2):
        print(f'  [{i}] {nom2[i]}: rot={n.get("rotation")} t={n.get("translation")} s={n.get("scale")}')
    for mi, m in enumerate(js2['meshes']):
        for pi, pr in enumerate(m['primitives']):
            pa = js2['accessors'][pr['attributes']['POSITION']]
            bv3 = js2['bufferViews'][pa['bufferView']]
            off3 = bv3.get('byteOffset', 0) + pa.get('byteOffset', 0)
            p3 = np.frombuffer(bin2, dtype=np.float32, count=3 * pa['count'], offset=off3).reshape(-1, 3)
            print(f'  mesh[{mi}] prim[{pi}] "{m.get("name","")}" verts={pa["count"]}')
            print(f'    min={np.min(p3, axis=0)} · max={np.max(p3, axis=0)}')
            d = np.max(p3, axis=0) - np.min(p3, axis=0)
            print(f'    dim (X,Y,Z) = {np.round(d, 5)} m')
            # centro por eje Y: alto total debe ser 0.26365
            ymin, ymax = np.min(p3[:, 1]), np.max(p3[:, 1])
            print(f'    alto Y={ymax - ymin:.5f} · base Y={ymin:.5f} · punta Y={ymax:.5f}')
            # centro de goma: +0.1165 desde origen; franja de goma Y∈[0.03545, 0.19755]
            goma = p3[(p3[:, 1] > 0.036) & (p3[:, 1] < 0.197)]
            if len(goma):
                print(f'    franja goma Y(0.036-0.197): X∈[{np.min(goma[:, 0]):.4f},{np.max(goma[:, 0]):.4f}] '
                      f'· Z∈[{np.min(goma[:, 2]):.4f},{np.max(goma[:, 2]):.4f}]')
            # centro de hoja (aprox franja superior de la goma)
            hoja = p3[p3[:, 1] > 0.12]
            if len(hoja):
                cx = (np.min(hoja[:, 0]) + np.max(hoja[:, 0])) / 2
                cz = (np.min(hoja[:, 2]) + np.max(hoja[:, 2])) / 2
                print(f'    centro hoja aprox: X={cx:.5f} · Z={cz:.5f}')


if __name__ == '__main__':
    main('/home/z/my-project/upload/basico.glb', '/home/z/my-project/upload/pala_real.glb')
