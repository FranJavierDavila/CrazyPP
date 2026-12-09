#!/usr/bin/env python3
"""Crea un accesorio de prueba .glb (cubo rojo 'mascara_prueba') para
verificar el flujo de COMPLEMENTOS del estudio de estética del lab:
malla sin esqueleto, sin animaciones → el lab lo debe tratar como
complemento anclable a un hueso."""
import json, struct

POS = [
    # 24 vértices (4 por cara) · cara: v0..v3
    # frontal (z+)
    -5,-5, 5,  5,-5, 5,  5, 5, 5, -5, 5, 5,
    # trasera (z-)
    5,-5,-5, -5,-5,-5, -5, 5,-5,  5, 5,-5,
    # superior (y+)
    -5, 5, 5,  5, 5, 5,  5, 5,-5, -5, 5,-5,
    # inferior (y-)
    -5,-5,-5,  5,-5,-5,  5,-5, 5, -5,-5, 5,
    # derecha (x+)
    5,-5, 5,  5,-5,-5,  5, 5,-5,  5, 5, 5,
    # izquierda (x-)
    -5,-5,-5, -5,-5, 5, -5, 5, 5, -5, 5,-5,
]
NOR = []
for i in range(6):
    n = [[0,0,1],[0,0,-1],[0,1,0],[0,-1,0],[1,0,0],[-1,0,0]][i]
    for _ in range(4):
        NOR += n
IDX = []
for f in range(6):
    b = f * 4
    IDX += [b, b+1, b+2, b, b+2, b+3]

def acc(v, tipo, comp, n):
    return {'bufferView': len(BVS), 'componentType': tipo, 'count': n,
            'type': comp}

BVS, BUF, ACCS = [], bytearray(), []
# posiciones
BVS.append({'buffer': 0, 'byteOffset': len(BUF),
            'byteLength': len(POS) * 4})
BUF += struct.pack('<%df' % len(POS), *POS)
ACCS.append({'bufferView': 0, 'componentType': 5126, 'count': 24,
             'type': 'VEC3', 'min': [-5]*3, 'max': [5]*3})
# normales
BVS.append({'buffer': 0, 'byteOffset': len(BUF),
            'byteLength': len(NOR) * 4})
BUF += struct.pack('<%df' % len(NOR), *NOR)
ACCS.append({'bufferView': 1, 'componentType': 5126, 'count': 24,
             'type': 'VEC3'})   # count = nº de VECTORES (24), no de floats
# índices
BVS.append({'buffer': 0, 'byteOffset': len(BUF),
            'byteLength': len(IDX) * 2})
BUF += struct.pack('<%dH' % len(IDX), *IDX)
ACCS.append({'bufferView': 2, 'componentType': 5123, 'count': 36,
             'type': 'SCALAR'})

gltf = {
    'asset': {'version': '2.0',
              'generator': 'lab205 accesorio de prueba'},
    'scene': 0, 'scenes': [{'nodes': [0]}],
    'nodes': [{'name': 'mascara_prueba', 'mesh': 0}],
    'meshes': [{'name': 'mascara_prueba_malla',
                'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1},
                                'indices': 2, 'material': 0}]}],
    'materials': [{'name': 'rojo', 'pbrMetallicRoughness':
                   {'baseColorFactor': [0.85, 0.15, 0.1, 1.0],
                    'metallicFactor': 0.0, 'roughnessFactor': 0.5}}],
    'accessors': ACCS, 'bufferViews': BVS,
    'buffers': [{'byteLength': len(BUF)}],
}

js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4:
    js += b' '
while len(BUF) % 4:
    BUF += b'\0'

# cabecera GLB: magic + version + LONGITUD TOTAL del fichero
total = 12 + (8 + len(js)) + (8 + len(BUF))
out = b'glTF' + struct.pack('<II', 2, total)
out += struct.pack('<II', len(js), 0x4E4F534A) + js
out += struct.pack('<II', len(BUF), 0x004E4942) + BUF

p = '/home/z/my-project/fase205_stage/accesorio_prueba.glb'
open(p, 'wb').write(out)
print('accesorio OK →', p, len(out), 'bytes')
