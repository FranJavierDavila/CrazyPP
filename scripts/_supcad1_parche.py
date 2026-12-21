#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SUPCAD1 · fase 329 — LA NORMA DEL DUEÑO EN TODO EL REGISTRO DE PODERES:
«los superpoderes mueren cuando termina una partida y no se pueden conservar
para la siguiente».

La FASE 41 (ronda 47) fijó la norma «PARTIDA NUEVA = PALA LIMPIA» con el hook
`rules.onMatchStart` → `_megaNormReset` (un solo punto, todos los caminos de
startMatch). PROBLEMA: `_megaNormReset` drena SOLO los 7 poderes de su era
(mega/efecto/imán/portal/clon/red/elec) — los 9 incorporados DESPUÉS (fenix/
crono/oscuridad r26b · prisma/onda/salva/ancla r33 · cripto r108 · bolaloca
FASE 160) NO viven en él. Evidencia (main 8e2f369, _supcad1_parche.py):
  · PODERES_PALA = 15 ids (c12:34392) · ventanas 8-20 s (c02:916: oscuridad
    20 s · cripto 12 s · resto 8-10 s).
  · _megaNormReset (c12:24105-24340): cero referencias a los 9 nuevos.
  · El contexto «on» NO muere con la partida: megaEnabled() depende de
    champs.active (viva durante el 'over' y el panel FIN1) y updateMega corre
    siempre que el menú no congela (c12:29796) → los relojes propios siguen
    tics bajo el panel FIN1 (rama «contexto muerto → fin» de updateMega jamás
    dispara entre partidas del mismo campeonato).
  · Camino de fuga mínimo: ventana armada en el rally final (p.ej. OSCURIDAD,
    20 s) → 'over' → panel FIN1 abre al fotograma siguiente (_finVigila) →
    botón «Siguiente juego» (c12 fin:sig → rules.startMatch en el mismo
    tick) o auto-revancha del árbitro (c06:918, 8 s) → el hook recoge el
    ARSENAL (matriz/icono/FX) pero la VENTANA viva cruza a la partida nueva
    (pwViva = on && t>0 sigue true).

CURA (misma en los DOS gemelos — patrón AUD18-A, doctrina doble pista):
una línea en el hook, después de _megaNormReset: `this._poderesCortina()` —
la cortina de r258 (goHomeHall) apaga los 15+1 poderes con sus _xxxFin
propios (restaura rapidez del crono, disipa niebla, libera tránsito del
portal...) y es IDEMPOTENTE (guardas `if (t > 0)` + try propio por pieza).
El hook es el punto ÚNICO: cubre menú, revancha por gatillo y de menú, cambio
de modo, online (anfitrión e invitado vía onNetMatchStart→startMatch), vuelta
de calibración y el reinicio automático del 'over' — cualquier startMatch
futuro hereda la recogida gratis (lección FASE 41).

Los 8 caminos verificados en la revisión (main 8e2f369): 22 startMatch en
c12 + 1 en c13 (7204) + 1 auto-revancha c06:918 + online convergente
(onNetMatchStart 2280 → startMatch 2355). Sin persistencia en localStorage
de las cargas de pala (pp_poderes_v1 es el inventario META de desbloqueados,
sistema distinto por diseño — DUELOS LOCOS).

Física c04/c05 y árbitro c06 INTACTOS. El script ABORTA sin escribir si el
ancla no aparece EXACTAMENTE una vez en cada gemelo.

Uso: python3 scripts/_supcad1_parche.py <raiz_del_clon>
"""
import hashlib
import subprocess
import sys
from pathlib import Path

RAIZ = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/z/my-project')
GAME = RAIZ / 'public/game.html'
SRC12 = RAIZ / 'src/game/core/c12_pingponggame.js'

ANCLA = (
    "    try {\n"
    "      this.rules.onMatchStart = () => {\n"
    "        try { this._megaNormReset(); } catch (e) { /* nunca rompe el árbitro */ }\n"
    "        // M5b (r115) · el nombre del rival de la escalera (o su retirada)\n"
)

INSERCION = (
    "    try {\n"
    "      this.rules.onMatchStart = () => {\n"
    "        try { this._megaNormReset(); } catch (e) { /* nunca rompe el árbitro */ }\n"
    "        // SUPCAD1 · fase 329 · LA NORMA DEL DUEÑO EN TODO EL REGISTRO:\n"
    "        // los poderes NUEVOS del Arcano (fenix/crono/oscuridad/prisma/\n"
    "        // onda/salva/ancla/bolaloca/cripto) NO viven en _megaNormReset\n"
    "        // (la FASE 41 la escribió con el registro de 7). Una ventana\n"
    "        // viva al morir la partida CRUZABA a la partida siguiente —\n"
    "        // «Siguiente juego» del FIN1, auto-revancha del 'over' o avance\n"
    "        // de escalera: el reloj propio sigue tics bajo el panel FIN1\n"
    "        // (el contexto «on» no muere con la partida; oscuridad son 20 s).\n"
    "        // La cortina de r258 los apaga TODOS con sus _xxxFin — la misma\n"
    "        // recogida que la salida al Hall. Idempotente, con try propio:\n"
    "        // jamás rompe el arranque.\n"
    "        try { this._poderesCortina(); } catch (eCort) { /* nunca rompe el árbitro */ }\n"
    "        // M5b (r115) · el nombre del rival de la escalera (o su retirada)\n"
)


def aborta(msg):
    sys.exit('ABORTA (nada escrito): ' + msg)


def main():
    if not GAME.exists() or not SRC12.exists():
        aborta('faltan los gemelos (¿raiz correcta?)')
    game = GAME.read_text(encoding='utf-8')
    src = SRC12.read_text(encoding='utf-8')

    # 0. la cortina debe existir ANTES de enchufarla (el método del mismo this)
    if game.count('_poderesCortina()') < 2 or src.count('_poderesCortina()') < 2:
        aborta('_poderesCortina no está definida en los gemelos (¿repo correcto?)')

    # 1. asserts — el parche debe estar 0 o 1 veces, jamás 2 (idempotente)
    ya = INSERCION in game and INSERCION in src
    if ya and (game.count(INSERCION) != 1 or src.count(INSERCION) != 1):
        aborta('INSERCION duplicada (estado corrupto)')
    if not ya:
        n_game = game.count(ANCLA)
        n_src = src.count(ANCLA)
        if n_game != 1 or n_src != 1:
            aborta(f'ancla no única: game.html={n_game} src={n_src} (¿drift?)')
    print(f'· anclas únicas: game.html=1 · src c12=1 · cortina presente en ambos'
          + (' · YA APLICADO (re-verificación)' if ya else ''))

    # 2. parche quirúrgico idéntico en los DOS gemelos (salta si ya aplicado)
    if not ya:
        GAME.write_text(game.replace(ANCLA, INSERCION, 1), encoding='utf-8')
        SRC12.write_text(src.replace(ANCLA, INSERCION, 1), encoding='utf-8')
        print('· parche aplicado: hook onMatchStart llama _poderesCortina tras '
              '_megaNormReset (game.html + src c12, misma cura)')

    # 3. contra-verificación del estado nuevo
    for p in (GAME, SRC12):
        t = p.read_text(encoding='utf-8')
        if t.count(INSERCION) != 1:
            aborta(f'post-parche: {p.name} lleva {t.count(INSERCION)} inserciones')
        if t.count(ANCLA) != 0:
            aborta(f'post-parche: {p.name} conserva la ancla vieja')
    print('· contra-verificación: inserción ×1 en ambos, ancla vieja ×0')

    # 4. node --check de ambos gemelos (sintaxis del módulo)
    game_n = GAME.read_text(encoding='utf-8')
    cuerpo = game_n.split('<script type="module">', 1)[1].split('</script>', 1)[0]
    mod = RAIZ / 'scripts' / '_supcad1_modulo.js'
    mod.write_text(cuerpo, encoding='utf-8')
    r = subprocess.run(['node', '--check', str(mod)], capture_output=True, text=True)
    sha_game = hashlib.sha256(game_n.encode('utf-8')).hexdigest()
    tam_game = len(game_n.encode('utf-8'))
    mod.unlink()
    if r.returncode != 0:
        aborta(f'node --check FALLA (monolito): {r.stderr[:400]}')
    print(f'· node --check monolito OK ({len(cuerpo):,} B · sha256 {sha_game[:16]}… · {tam_game:,} B)')
    mod2 = RAIZ / 'scripts' / '_supcad1_c12.mjs'
    mod2.write_text(SRC12.read_text(encoding='utf-8'), encoding='utf-8')
    r2 = subprocess.run(['node', '--check', str(mod2)], capture_output=True, text=True)
    sha_src = hashlib.sha256(mod2.read_text(encoding='utf-8').encode('utf-8')).hexdigest()
    mod2.unlink()
    if r2.returncode != 0:
        aborta(f'node --check FALLA (src c12): {r2.stderr[:400]}')
    print(f'· node --check src c12 OK (sha256 {sha_src[:16]}…)')
    print(f'· NUEVO GOLDEN del monolito (para _sello_3192/regolden): {sha_game}')


if __name__ == '__main__':
    main()
