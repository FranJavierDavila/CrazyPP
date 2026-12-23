#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""GANA1 · cierre documental: worklog §211 + entrada GANA1 en AGENTES.md.

Patrón de cierre de la casa (cierre_f335_docs.py): anclaje EXACTO al final
de ambos ficheros, aborta si la cola no casa (nada de appends a ciegas).
"""
from pathlib import Path

RAIZ = Path('/tmp/cpp_fix')
WORKLOG = RAIZ / 'worklog.md'
AGENTES = RAIZ / 'AGENTES.md'

WORKLOG_COLA = """  3.er intento; game.html byte-exacto bed5dfcb…; avatar_ik c514fae0
  byte-exacto; 10 GLBs al byte; voz 6/6 cableada con assets al byte;
  FIX-BOOT1/FIX-HALL2/FIX-HALL3 servidos).
"""

AGENTES_COLA = """propias en los 5 con room, risa+enfado por archivo en los 6, 0
pageerrors). Golden 4469f817 (3,394,732 B) · sw
crazypp-v3.19.8-F335-voz2 · física y árbitro intocados (2cefe047).
"""

WORKLOG_211 = """

## §211 · GANA1 · fase 336 · SECCIÓN GANANCIAS EN LA TIENDA + TOPE
DIARIO ACTIVO (desbloqueadores permanente y temporal) (24-12)

- ENCARGO DEL DUEÑO (retomado del encargo «3.19.8-TOPE1 · fase 335» de
  otro agente, cuyo trabajo NO está en el repo — el sello TOPE1 jamás se
  publicó y su sandbox se perdió; producción real al heredar era
  3.19.8-F335): «¿Siguiente paso? … monto la sección GANANCIAS en la
  tienda para vender los desbloqueadores que suben el tope». Spec
  cerrada con el dueño: (A) los desbloqueadores de ganancias tienen DOS
  variantes — PERMANENTE (compra única, no caduca) y POTENCIADOR
  TEMPORAL por fechas (+X/día durante N días) — más el de TECHO a
  futuro; (B) «todo convergiendo en ese único número»;
  (C) data-driven («añadir productos nuevos será sólo añadir filas, sin
  tocar lógica»); (D) si un potenciador caduca a mitad del día NO se
  quitan las monedas ya ganadas.
- HALLAZGO PREVIO (cruce de encargos): el monolito de main ya traía la
  economía del tope de las fases r241 ECON1 + 279 (cobra() ÚNICO punto
  de cobro, ECONOMIA.topeDia = 400, topes por modo en MONEDAS_ACCION,
  sub-tope por prueba, ecoHoy() data-driven con panel ECONOMÍA, tiles
  «hoy X/N», aviso FIN + megáfono). GANA1 se monta SOBRE esa
  infraestructura — la física, el árbitro y el cauce de cobro quedan
  byte a byte.
- CURA 1 · TABLA c02 (data-driven, «una fila = un producto»):
  DESBLOQUEADORES_GANANCIAS — gan_perma PERMANENTE +200/día (coste
  1200; 400→600), gan_pot7 POTENCIADOR +300/día × 7 días (coste 600;
  400→700) y gan_techo a VISTA (futuro:true — se muestra con candado y
  «próximamente», SIN precio vivo, NO cliclable).
- CURA 2 · GameStats · EL ÚNICO NÚMERO: estado nuevo
  desbloqueos {perm:[], boosts:[{id, fin YYYY-MM-DD}]} con migración
  tolerante; topeActivo() DERIVADO = base (ECONOMIA.topeDia) + Σ
  permanentes comprados + Σ potenciadores VIGENTES — nunca se guarda:
  comprar recalcula al instante. cobra() recorta contra topeActivo()
  (sigue siendo el ÚNICO punto de cobro: el tope no se esquiva por
  olvido en ninguna actividad) y su rueda del día purga caducados;
  ecoHoy() expone tope/base/extra — y con ello TODO el ecosistema
  preexistente (ECONOMÍA, tiles, aviso FIN, megáfono eco_tope_msg)
  refleja el tope ACTIVO sin tocar pintores. Purga al iniciar sesión
  (constructor) y guard barato en topeActivo(); las monedas ya ganadas
  jamás se tocan.
- CURA 3 · TIENDA · SECCIÓN GANANCIAS: montadas.gana → sub-cartela
  propia (lenguaje de las salas, tarjetas anchas 2 col): cabecera con
  el estado del día «Hoy: X/tope» + desglose verde «Tope base 400 +
  desbloqueadores +E = T al día» + chip TOPE DIARIO pintado (fallback
  pintado — el arte TopeMonedas.png del dueño se enchufará en su fase,
  hoy el estado se dice con el MISMO texto naranja de Economía/FIN);
  tarjetas con pozo + MONEDA del dueño, nombre con elipsis honesta,
  EFECTO real (des/den), tipo (PERMANENTE / N DÍAS · +M/día) y pie de
  estado (precio con moneda · OWNED · «ACTIVO hasta fecha» · falta ·
  próximamente). DOS ENTRADAS: el hit RECARGAR MONEDAS de la cartela
  TIENDA abre la sección (jubilación honesta del aviso mon_hint) y la
  CTA dorada nueva en MI PERFIL › ECONOMÍA (case 'gana' del
  despachador).
- CURA 4 · COMPRA por el cauce r85 ÍNTEGRO: tiendac intercepta
  ganancia (futuro → aviso; ya activo → aviso; comprable → modal
  shop_ask con saldo), shop:si → FX de vuelo de monedas →
  _compraConcreta → _comprar (monedero −coste, pp_compras) →
  _gananciaAplica: permanente → desbloqueos.perm (no duplica);
  temporal → boost {id, fin = HOY + dias} y RE-COMPRAR un potenciador
  vigente lo EXTIENDE desde hoy (no se apilan). Mensaje de compra con
  el tope nuevo (gan_compra_ok). i18n ES/EN completo (tienda_t_gana +
  9 claves gan_*).
- VERIFICACIÓN (5 baterías): ARNÉS gana1_arnes.mjs 23/0 — extrae del
  MONOLITO REAL (MONEDAS_ACCION/ECONOMIA/ECONOMIA_MODOS/tabla/GameStats
  completa/_gananciaAplica) y corre los 9 escenarios del encargo:
  base 400 · día lleno paga 0 en todos los modos · compra permanente
  →600 y vuelve a pagar · potenciador →900 · caducidad fin=ayer →600
  con purga y monedas intactas (400+50+150+40=640 exacto) · re-compra
  EXTiende (1 entrada, fin HOY+7) · rueda del día purga SOLO el
  caducado · ecoHoy tope/base/extra consistentes · _gananciaAplica sin
  duplicar. SONDA probe_gana1.py 18/18 EN VIVO (juego real servido:
  arranque 0 pageerrors; sección monta 2 tarjetas clicables + techo NO
  clicable; COMPRA REAL con FX: monedero 5000−1200=3800, tope 600;
  potenciador: tope 900, fin=HOY+7; Economía pinta CTA y abre la
  sección; RECARGAR abre la sección; capturas
  gana1_seccion/gana1_modal/gana1_economia_cta). node --check del
  módulo OK tras parche y tras sello.
- SIN REGRESIÓN (re-ejecución): ITTF §12.1 8/8 · test_economia_perfiles
  43/0 (política r241 íntegra) · física c04/c05 y módulos
  physics_engine BYTE A BYTE (git diff vacío contra el F335 publicado
  d5cadbb) · node --check del módulo tras parche y tras sello.
  Desviaciones PRE-EXISTENTES confirmadas IDÉNTICAS en la re-ejecución:
  test_fisica.mjs (4/12 escenarios, golden fisica_golden.json desfasado
  del tuning in-flight del dueño — patrón §174) y test_fisica_c05 (11
  fallos/17) — con el árbol sin mis cambios dan lo mismo (git status:
  sólo sellos + game.html + verificador + scripts de fase).
- SELLO 3.19.9-GANA1 (_sello_gana1.py, re-entrante y atómico: todas
  las escrituras al final): monolito ×2 menciones · sw CACHE
  crazypp-v3.19.9-GANA1 · c00/03_body espejo · PAGES-VERSION ·
  VERSION.json (fase 336 · fecha 2026-12-24 · hub v3199-gana1) ·
  REGOLDEN: golden 6ffffea8cdba… (3,418,139 B — +19,577 B de GANA1) ·
  avt5_verifica_cdn.py re-estampado con bloque 8) GANA1 (9 aserciones
  nuevas: tabla, topeActivo, cobra-recorta, purga, montadas.gana, i18n
  ES, mensaje, estado desbloqueos, _gananciaAplica, página cableada).
- REEJECUCIÓN 24-12 (recuperación del linaje): el sandbox /tmp/cpp_fix
  del 23-dic se perdió por el reciclado del entorno ANTES del push (el
  PAT efímero murió con él). Árbol reconstruido desde la rama PUBLICADA
  «proyecto» (d5cadbb = el deploy 3.19.8-F335 verificado en vivo) y la
  fase re-corrida COMPLETA con los scripts reproducibles que
  sobrevivieron en scripts/ (patrón de la casa): patch 19/19 anclas al
  primer intento · arnés 23/0 · sonda 18/18 · sello atómico · colas de
  §210/AGENTES restauradas al estado publicado. Diferencia honesta con
  la primera ejecución: el árbol perdido llevaba ~1.8 KB de retoques
  post-deploy sin publicar (era del sw -q2) NO recuperables — esta
  re-ejecución parte del F335 publicado (golden bed5dfcb, 3,398,562 B),
  por lo que el golden difiere del registrado entonces (f987cc5f ·
  3,419,948 B). El commit GANA1 sale a main y al deploy
  (deploy_pages.py --push --release --backup) con el PAT nuevo pegado
  por el dueño en la sesión del 24-12.
"""

AGENTES_GANA = """

GANA1 · FASE 336 (2026-12-24): SECCIÓN GANANCIAS EN LA TIENDA + TOPE
DIARIO ACTIVO (encargo del dueño, dos variantes cerradas: desbloqueador
PERMANENTE y POTENCIADOR TEMPORAL por fechas; el de techo a futuro —
«todo convergiendo en ese único número», data-driven «una fila = un
producto»). NÚCLEO: tabla c02 DESBLOQUEADORES_GANANCIAS (gan_perma
+200/día · 1200 · gan_pot7 +300/día × 7 días · 600 · gan_techo a
VISTA) + GameStats.topeActivo() DERIVADO (base 400 + Σ permanentes +
Σ vigentes — nunca se guarda) con estado desbloqueos {perm, boosts
{fin}} y purga de caducados al iniciar sesión y en la rueda diaria de
cobra() — que recorta contra el tope ACTIVO y sigue siendo el ÚNICO
punto de cobro; ecoHoy() expone tope/base/extra y TODOS los contadores
(ECONOMÍA, tiles, aviso FIN, megáfono) lo ven al instante. Las monedas
ya ganadas JAMÁS se tocan al caducar. TIENDA: sub-cartela GANANCIAS
(cabecera del día + desglose + chip TOPE DIARIO pintado; tarjetas con
efecto real, tipo y caducidad honesta), entradas por RECARGAR MONEDAS
y por CTA nueva en MI PERFIL › ECONOMÍA; compra por el cauce r85
íntegro (modal + FX de vuelo) y _gananciaAplica (perm o boost;
re-compra = EXTENSIÓN desde hoy). VEREDICTO: arnés 23/0 (piezas reales
del monolito) · sonda en vivo 18/18 (compra real con FX, 400→600→900,
fin=HOY+7, 0 pageerrors) · ITTF 8/8 · economía perfiles 43/0 · física
byte a byte · node --check OK. Golden 6ffffea8cdba… (3,418,139 B) · sw
crazypp-v3.19.9-GANA1 · física y árbitro intocados (2cefe047).
REEJECUCIÓN + DESPLIEGUE 24-12: el sandbox del 23-dic se perdió antes
del push; fase re-corrida desde la rama publicada «proyecto» (d5cadbb)
con los scripts de fase y PAT nuevo del dueño → push main:proyecto +
deploy_pages + verificación CDN al cierre del acta.
"""


def main():
    w = WORKLOG.read_text(encoding='utf-8')
    if not w.rstrip().endswith('voz 6/6 al byte).'):
        raise SystemExit('ABORTA: la cola del worklog no casó')
    a = AGENTES.read_text(encoding='utf-8')
    if not a.rstrip().endswith(
            'crazypp-v3.19.8-F335-voz2 · física y árbitro intocados '
            '(2cefe047).'):
        raise SystemExit('ABORTA: la cola de AGENTES no casó')
    if '§211' in w or 'GANA1 · FASE 336' in a:
        raise SystemExit('ABORTA: GANA1 ya está documentado')
    WORKLOG.write_text(w.rstrip() + WORKLOG_211, encoding='utf-8')
    AGENTES.write_text(a.rstrip() + AGENTES_GANA, encoding='utf-8')
    print('worklog §211 + AGENTES GANA1 escritos')


if __name__ == '__main__':
    main()
