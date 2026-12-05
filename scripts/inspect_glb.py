#!/usr/bin/env python3
"""Inspector GLB: huesos, mallas, bounds, animaciones, materiales.
Verifica el contrato del módulo avatar_ik.js (rig mixamorig, orientación +Z,
rango Y de la malla) para el GLB real del dueño (Basico_Male.glb)."""
import json
import struct
import sys

def inspect(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic, version, length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF', f'no es GLB: {magic}'
    chunk_len, chunk_type = struct.unpack_from('<I4s', data, 12)
    js = json.loads(data[20:20 + chunk_len])

    print(f'=== {path} ({len(data)} bytes) ===')
    print(f'generator: {js.get("asset", {}).get("generator", "?")}')
    print(f'version glTF: {js.get("asset", {}).get("version")}')

    nodes = js.get('nodes', [])
    meshes = js.get('meshes', [])
    skins = js.get('skins', [])
    anims = js.get('animations', [])
    mats = js.get('materials', [])
    accs = js.get('accessors', [])
    print(f'nodos: {len(nodes)} · mallas: {len(meshes)} · skins: {len(skins)} · '
          f'animaciones: {len(anims)} · materiales: {len(mats)}')

    nom = {n.get('name', '') for n in nodes}
    clave = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
             'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
             'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand']
    print(f'huesos mixamorig: {sum(1 for x in nom if x.startswith("mixamorig"))}')
    for c in clave:
        full = 'mixamorig:' + c
        print(f'  {full}: {"OK" if full in nom else "FALTA"}')

    print('--- mallas (bounds locales del accessor POSITION) ---')
    for mi, m in enumerate(meshes):
        for pi, p in enumerate(m.get('primitives', [])):
            pos_i = p.get('attributes', {}).get('POSITION')
            if pos_i is None:
                continue
            a = accs[pos_i]
            mn, mx = a.get('min'), a.get('max')
            mats_idx = p.get('material')
            mat_name = ''
            if mats_idx is not None and mats_idx < len(mats):
                mat_name = mats[mats_idx].get('name', f'mat{mats_idx}')
            print(f'  malla[{mi}] {m.get("name","")} mat={mat_name} '
                  f'min={[round(v,3) for v in mn]} max={[round(v,3) for v in mx]} '
                  f'verts={a.get("count")}')

    scene = js.get('scenes', [{}])[js.get('scene', 0)]
    print(f'raíces de escena: {[nodes[i].get("name") for i in scene.get("nodes", [])]}')
    for n in scene.get('nodes', []):
        rn = nodes[n]
        print(f'raíz {rn.get("name")}: scale={rn.get("scale")} rotation={rn.get("rotation")} translation={rn.get("translation")}')
        for ch in rn.get('children', [])[:8]:
            cn = nodes[ch]
            print(f'  hijo: {cn.get("name")} scale={cn.get("scale")} translation={cn.get("translation")}')

    if anims:
        print(f'animaciones: {[a.get("name") for a in anims][:8]}')

if __name__ == '__main__':
    inspect(sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/upload/Basico_Male.glb')
