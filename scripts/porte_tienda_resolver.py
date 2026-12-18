#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
porte_tienda_resolver.py — Resuelve los conflictos del porte FASE 205 (TIENDA)
sobre el linaje ICO2 (3.11.11-ICO2 → destino: pages).

Entradas (generadas antes con git merge-file):
  /tmp/porte/merged_c02_cfg_escena.js      (1 conflicto)
  /tmp/porte/merged_c12_pingponggame.js    (4 conflictos)

Reglas de resolución (validadas a mano sobre el diff):
  c02 #1  → tomar «theirs»: la definición COMPLETA de la cartela Tienda de
            FASE 205 (unaPieza + arte Tienda/fondo.png) sustituye al
            PLACEHOLDER vacío de fase 218 del linaje ICO2.
  c12 #1/#3 → UNIÓN de la cadena de mapeo página→cartela: conservar el
            mapeo opts→Ajustes de ICO2 (AJUS2 fase 214) y el mapeo
            tienda→Tienda de FASE 205.
  c12 #2  → UNIÓN de la lista de páginas que pintan NATIVO a lienzo
            completo: (mjbusca, mjamigos, finpartido de ICO2) +
            (tienda + 9 categorías de FASE 205).
  c12 #4  → CONSERVAR AMBOS bloques: el conmutador de música/voz en
            partida (fase 227-233 de ICO2, termina en método abierto) +
            el bloque TIENDA de FASE 205 (termina en método abierto);
            cada uno se cierra con «  }» propio y el «  }» común del
            tronco cierra el último.
"""
import io
import re
import sys

INI, MED, FIN = '<<<<<<<', '=======', '>>>>>>>'

C12_UNION_CADENA = (
    "      // FASE 205 · LA TIENDA: cartela del dueño (pieza dedicada)\n"
    "      : this.menuPage === 'opts' ? 'Ajustes'   // AJUS2 · fase 214\n"
    "      : this.menuPage === 'tienda' ? 'Tienda' : null;\n"
)

C12_UNION_NATIVO = (
    "        // r205 · FUERA LA PLACA NEGRA (informe del dueño: «un rectángulo\n"
    "        // negro grande sobre la cartela que no tiene ningún sentido» en\n"
    "        // Buscar Rival y Amigos): estas páginas pintan NATIVO a lienzo\n"
    "        // completo (_multiBusca/_multiAmigos) — la placa legado 1024×1536\n"
    "        // asomaba donde el contenido no la cubría. finpartido también\n"
    "        // pinta nativo (su gradiente opaco la tapaba, se deja fuera por\n"
    "        // higiene y ahorro de overdraw). FASE 205 · LA TIENDA (cartela\n"
    "        // + categorías a panel completa).\n"
    "        'mjbusca', 'mjamigos', 'finpartido',\n"
    "        'tienda', 'tiendav', 'tiendama', 'tiendabo', 'tiendapa',\n"
    "        'tiendaha', 'tiendame', 'tiendaav3', 'tiendapo', 'tiendarec']\n"
)


def resuelve(texto, reglas, etiqueta):
    """reglas: lista de funciones (lado_ours, lado_theirs) -> texto final."""
    lineas = texto.split('\n')
    out, i, nconf = [], 0, 0
    while i < len(lineas):
        l = lineas[i]
        if l.startswith(INI):
            j = i + 1
            while not lineas[j].startswith(MED):
                j += 1
            k = j + 1
            while not lineas[k].startswith(FIN):
                k += 1
            ours = '\n'.join(lineas[i + 1:j]) + '\n'
            theirs = '\n'.join(lineas[j + 1:k]) + '\n'
            if nconf >= len(reglas):
                sys.exit(f'{etiqueta}: conflicto {nconf + 1} sin regla')
            out.append(reglas[nconf](ours, theirs).rstrip('\n'))
            nconf += 1
            i = k + 1
            continue
        out.append(l)
        i += 1
    print(f'{etiqueta}: {nconf} conflicto(s) resuelto(s)')
    return '\n'.join(out)


def main():
    # ── c02: 1 conflicto — theirs (definición FASE 205) ──
    p02 = '/tmp/porte/merged_c02_cfg_escena.js'
    t02 = io.open(p02, encoding='utf-8').read()

    def c02_r1(ours, theirs):
        if 'PLACEHOLDER' not in ours and 'fase 218' not in ours:
            # validación blanda: el lado ours es el placeholder ICO2
            if 'Main/fondo.png' not in ours:
                sys.exit('c02 #1: lado ours inesperado')
        if 'Tienda/fondo.png' not in theirs:
            sys.exit('c02 #1: lado theirs inesperado')
        return theirs

    f02 = resuelve(t02, [c02_r1], 'c02_cfg_escena')
    io.open('/tmp/porte/final_c02_cfg_escena.js', 'w',
            encoding='utf-8').write(f02)

    # ── c12: 4 conflictos ──
    p12 = '/tmp/porte/merged_c12_pingponggame.js'
    t12 = io.open(p12, encoding='utf-8').read()

    def c12_cadena(ours, theirs):
        if "'opts' ? 'Ajustes'" not in ours or "'tienda' ? 'Tienda'" not in ours:
            sys.exit('c12 cadena: lado ours inesperado')
        if "'tienda' ? 'Tienda'" not in theirs:
            sys.exit('c12 cadena: lado theirs inesperado')
        return C12_UNION_CADENA

    def c12_nativo(ours, theirs):
        if "'mjbusca'" not in ours or 'finpartido' not in ours:
            sys.exit('c12 nativo: lado ours inesperado')
        if "'tiendarec']" not in theirs:
            sys.exit('c12 nativo: lado theirs inesperado')
        return C12_UNION_NATIVO

    def c12_ambos(ours, theirs):
        if 'CONMUTADOR DE MÚSICA EN PARTIDA' not in ours:
            sys.exit('c12 #4: lado ours (música) inesperado')
        if 'LA TIENDA (encargo del dueño)' not in theirs:
            sys.exit('c12 #4: lado theirs (tienda) inesperado')
        # ambos bloques terminan en método abierto: ciérrase el de ours
        # con «  }»; el «  }» común del tronco cerrará el último de theirs.
        return ours.rstrip('\n') + '\n  }\n\n' + theirs

    f12 = resuelve(t12, [c12_cadena, c12_nativo, c12_cadena, c12_ambos],
                   'c12_pingponggame')
    io.open('/tmp/porte/final_c12_pingponggame.js', 'w',
            encoding='utf-8').write(f12)

    # ── validaciones (por inicio de línea: los comentarios decorativos
    #    contienen «======» como subcadena y darían falsos positivos) ──
    for nom, r in (('c02', f02), ('c12', f12)):
        for i, l in enumerate(r.split('\n')):
            if l.startswith((INI, MED, FIN)):
                sys.exit(f'{nom}: marcador residual en línea {i + 1}: {l[:60]}')
    print('OK sin marcadores residuales')


if __name__ == '__main__':
    main()
