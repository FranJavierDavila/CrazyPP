#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-CH1 (fase 313) · PARCHE DEL ARTEFACTO public/game.html — el camino
PAL1/FLU1 (la capa de parche vive en el artefacto; la fuente queda como
espejo para el futuro rebuild integral).

Aplica la VENTANA DE ACTIVACIÓN de c11 al monolito (helpers + filtro de
list()) y sube los sellos internos 3.14.1-FLU1 → 3.15.0-CH1, SIN
regenerar desde fuentes (el rebuild destruiría PAL1 __PP_CHAMP_ARC y
FLU1 visInterp — lección VERSION.json FLU1). Luego re-estampa el golden
sobre el artefacto parcheado (GOLDEN_SHA256.txt + VERSION.json).

Contra-verificación incluida: las tres capas de parche presentes (PAL1,
FLU1, CH1) + sellos nuevos + el filtro de list() exacto."""
import hashlib
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
GAME = RAIZ / 'public' / 'game.html'
GOLDEN = RAIZ / 'src' / 'game' / 'GOLDEN_SHA256.txt'
VJSON = RAIZ / 'src' / 'game' / 'VERSION.json'

html = GAME.read_text(encoding='utf-8')
n0 = len(html)

SENTINELAS = {
    'PAL1 (capa de parche)': "window.__PP_CHAMP_ARC = !!(manP && manP.arcadeRules);",
    'FLU1 (capa de parche)': "visInterp",
    'alias del dato c11': "const CHAMP_STAGE_TOTAL = CONFIG_TORNEOS.caminos;   // r61: alias del dato",
    'filtro viejo de list()': "      .filter((e) => (e.estado || 'publicado') === 'publicado')",
    'sello interno viejo': "const VERSION = '3.14.1-FLU1'",
}
for nom, s in SENTINELAS.items():
    if s not in html:
        sys.exit(f'✗ sentinela ausente en el artefacto: {nom}')
    if nom == 'sello interno viejo' and html.count("3.14.1-FLU1") < 2:
        sys.exit('✗ el artefacto no parece llevar los sellos viejos')

HELPERS = '''/* r-CH1 (fase 313) · VENTANA DE ACTIVACIÓN — campeonatos de temporada.
 * man.ventana = { desde, hasta } con 'MM-DD' (recurrente cada año, para
 * temporadas: halloween 10-01→11-03) o 'YYYY-MM-DD' (absoluta, evento
 * puntual). Extremos INCLUSIVOS; se permite el giro de año (10-01→01-06
 * = de octubre a enero). Sin ventana o vacía → SIEMPRE activo
 * (compatibilidad: los 7 manifests actuales no la declaran y su
 * comportamiento no cambia un byte). Una ventana MALFORMADA también deja
 * pasar el campeonato — filosofía del módulo: visible, no mudo (lo roto
 * lo avisa qa_plantilla, el menú no esconde campeonatos por accidente).
 * Puras: sin reloj ni DOM (hoy llega como 'YYYY-MM-DD'); espejo EXACTO de
 * src/game/core/c11_champloader.js (allí exportadas para el arnés
 * headless) — la capa de parche vive en el artefacto, camino PAL1/FLU1. */
function ventanaActiva(v, hoy) {
  if (!v || !v.desde || !v.hasta) return true;
  const extrae = (s) => {
    const m = /^(\\d{4})-(\\d{2})-(\\d{2})$|^(\\d{2})-(\\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    if (m[1]) return { ano: +m[1], mes: +m[2], dia: +m[3], anual: false };
    return { ano: null, mes: +m[4], dia: +m[5], anual: true };
  };
  const d = extrae(v.desde), h = extrae(v.hasta), t = extrae(hoy);
  if (!d || !h || !t) return true;
  if (d.anual || h.anual) {                    // recurrente: comparar mes-día
    const a = d.mes * 100 + d.dia, b = h.mes * 100 + h.dia, c = t.mes * 100 + t.dia;
    if (a <= b) return c >= a && c <= b;
    return c >= a || c <= b;                   // giro de año
  }
  if (!t.ano) return true;                     // absoluta + hoy sin año: fail-open
  const A = d.ano * 10000 + d.mes * 100 + d.dia,
        B = h.ano * 10000 + h.mes * 100 + h.dia,
        T = t.ano * 10000 + t.mes * 100 + t.dia;
  if (A <= B) return T >= A && T <= B;
  return T >= A || T <= B;                     // giro de año también en absolutas
}

function fechaHoyStr() {
  try {
    const f = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return f.getFullYear() + '-' + p(f.getMonth() + 1) + '-' + p(f.getDate());
  } catch (e) { return ''; }
}
'''

# 1 · helpers antes del alias del dato (fin de la pieza c11 del monolito)
html = html.replace(
    "const CHAMP_STAGE_TOTAL = CONFIG_TORNEOS.caminos;   // r61: alias del dato",
    HELPERS + "const CHAMP_STAGE_TOTAL = CONFIG_TORNEOS.caminos;   // r61: alias del dato",
    1)

# 2 · filtro de list() (igual que la fuente)
html = html.replace(
    "      .filter((e) => (e.estado || 'publicado') === 'publicado')\n",
    "      .filter((e) => (e.estado || 'publicado') === 'publicado')\n"
    "      .filter((e) => ventanaActiva(e.manifest && e.manifest.ventana, fechaHoyStr()))\n",
    1)

# 3 · sellos internos del artefacto (todas las menciones, como bump_version)
n_sellos = html.count("3.14.1-FLU1")
html = html.replace("3.14.1-FLU1", "3.15.0-CH1")

GAME.write_text(html, encoding='utf-8')

# 4 · verificación de las tres capas + sellos + filtro
final = GAME.read_text(encoding='utf-8')
comprobaciones = [
    ('PAL1 intacto', '__PP_CHAMP_ARC' in final),
    ('FLU1 intacto (visInterp)', final.count('visInterp') >= 5),
    ('CH1 helpers', 'function ventanaActiva' in final and 'function fechaHoyStr' in final),
    ('CH1 filtro en list()', "ventanaActiva(e.manifest && e.manifest.ventana, fechaHoyStr())" in final),
    ('sellos internos nuevos', "const VERSION = '3.15.0-CH1'" in final and "3.14.1-FLU1" not in final),
    ('sin duplicar helpers', final.count('function ventanaActiva') == 1),
]
mal = [n for n, ok in comprobaciones if not ok]
for n, ok in comprobaciones:
    print(('  ✓ ' if ok else '  ✗ FALLO ') + n)
if mal:
    sys.exit('✗ parche incompleto: ' + ', '.join(mal))

# 5 · re-estampado del golden sobre el artefacto parcheado
sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
tam = GAME.stat().st_size
vdat = json.loads(VJSON.read_text(encoding='utf-8'))
GOLDEN.write_text(
    f'# SHA256 del game.html que produjo esta división ({vdat["version"]}, fase '
    f'{vdat.get("fase")} · {vdat.get("faseNombre", "")}; sello actualizado\n'
    f'# por _r313_parche_ch1.py: parche CH1 sobre el artefacto con la capa '
    f'PAL1+FLU1 intacta (camino PAL1/FLU1 — el rebuild desde fuentes destruiría la capa de parche)\n{sha}\n',
    encoding='utf-8')
vdat['golden'] = sha
vdat['tamano'] = tam
vdat['nota'] = vdat.get('nota', '').replace(
    'Física y núcleo restantes byte a byte: el único cambio de fuente es c11 (helpers + filtro de list()).',
    'APLICADO EN DOBLE PISTA (camino PAL1/FLU1): el artefacto public/game.html lleva el parche CH1 (helpers + filtro de list() + sellos internos 3.15.0-CH1) con las capas PAL1 (__PP_CHAMP_ARC) y FLU1 (visInterp) INTACTAS — el rebuild desde fuentes las destruiría (lección FLU1) · la fuente src/game/core/c11_champloader.js queda como espejo para el futuro rebuild integral (allí las helpers van exportadas).')
VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                 encoding='utf-8')
print(f'· sellos internos cambiados: {n_sellos} menciones 3.14.1-FLU1 → 3.15.0-CH1')
print(f'· golden nuevo: {sha[:16]}… ({tam:,} B, era {n0:,} B)')
print('· VERSION.json: golden + tamano + nota (doble pista) actualizados')
