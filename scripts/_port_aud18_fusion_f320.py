#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""PORT AUD18 · fase 320 — fusiona en el linaje r-CH2/SON18 (v3.16.0-AUD18)
el REPASO DE CAMPEONATOS del linaje r-FLU1 (trabajo local sin commits, fases
313-314, documentado en los §179-§180 del worklog local preservado en
/tmp/port_aud18/worklog_179_180.md):

(1) Módulos de campeonato locura/magia/oeste con rivalEmocion (unificación
    r57) y risas por el PEND del SDK v1.5.2 — copia íntegra desde
    /tmp/port_aud18 (diffs confinados a las áreas del repaso, verificados).
(2) AUD18-A · release de _rallyQ en processIntents caso 'point' ANTES del
    reparto al campeonato — public/game.html + gemelo src/game/core/
    c12_pingponggame.js (misma cura, ancla idéntica en ambos).
(3) AUD18-B · el gate FLUID2 de rivalSfx deja pasar panic y taunt (avisos
    jugables de un solo disparo) — src/game/modules/audio_engine.js y
    sincronización a public/modules/ con cmp byte a byte.

DOCTRINA DOBLE PISTA (§313/§318): anclas ÚNICAS verificadas; el script
ABORTA sin escribir si cualquier ancla no aparece exactamente una vez.
Física, red, ITTF y el resto del monolito SIN TOCAR.
"""
import hashlib
import shutil
import sys
from pathlib import Path

RAIZ = Path('/home/z/my-project')

# ---------------------------------------------------------------- AUD18-B
GATE_ANTES = """      // r254 · FLUID2 · silencio en el rally: el parloteo espera al punto;
      // el aviso de superpoder es JUGABLE y pasa (v2.35 ya lo protegía).
      // Antes del throttle: no consume los gaps por tipo.
      if (this._rallyQ && kind !== 'powerup') return;
"""
GATE_DESPUES = """      // r254 · FLUID2 · silencio en el rally: el parloteo espera al punto;
      // el aviso de superpoder es JUGABLE y pasa (v2.35 ya lo protegía).
      // AUD18 · también pasan los otros DOS avisos de un solo disparo que
      // la documentación del arcade declara audibles: panic (match-point
      // en contra — guard _panicWarned, UN aviso) y taunt («ña ña ña» del
      // rallye largo — guard _picandoDone, UNO por rallye); sus gaps
      // propios siguen mandando. El RESTO del parloteo espera al punto
      // (el flank + el release AUD18 de processIntents lo levantan).
      // Antes del throttle: no consume los gaps por tipo.
      if (this._rallyQ && kind !== 'powerup' && kind !== 'panic' &&
          kind !== 'taunt') return;
"""

# ---------------------------------------------------------------- AUD18-A
A_ANCLA = """            } catch (eR98) { /* */ }
            this.emitStats();
          }
          // v2.34/2.69: el rival del campeonato ACTIVO reacciona a cada
"""
A_INSERTA = """            } catch (eR98) { /* */ }
            this.emitStats();
          }
          // AUD18 · FIX RISA DEL RIVAL (Campeonato de la Locura): el flank
          // FLUID2 del animate corre AL INICIO del frame — cuando el punto
          // muere DENTRO del update, rallyQuiet(false) llegaba UNA FRAME
          // TARDE y la voz del punto (risa/crazy/sorpresa/enfado) se
          // procesaba AÚN con _rallyQ=true: rivalSfx la descartaba y
          // NUNCA sonaba «al caer el punto» (sonda probe_aud18_locura:
          // rallyQAlPunto=true · risa 0 intentos). rallyQuiet(false) es
          // idempotente — el flank del frame siguiente cae en su
          // early-return — y restaura amb/BSO en el momento documentado
          // de r254 («vuelve a su dato al caer el punto»). El caso online
          // v2 con intent RECHAZADO sale por break ANTES de aquí.
          try { if (this.audio && this.audio._rallyQ) this.audio.rallyQuiet(false); } catch { /* */ }
          // v2.34/2.69: el rival del campeonato ACTIVO reacciona a cada
"""
# Cola del comentario gemelo c12 (se sustituye en la copia para el módulo):
A_INSERTA_C12 = A_INSERTA.replace(
    "v2 con intent RECHAZADO sale por break ANTES de aquí.\n",
    "v2 con intent RECHAZADO sale por break ANTES de aquí. Gemelo EXACTO\n"
    "          // del bloque AUD18 de public/game.html (porte fase 320 del\n"
    "          // linaje r-FLU1, ver worklog AUD18).\n",
)


def aplica(ruta: Path, ancla: str, sustituto: str, etiqueta: str) -> None:
    txt = ruta.read_text(encoding='utf-8')
    n = txt.count(ancla)
    if n != 1:
        sys.exit(f'ABORTA ({etiqueta}): ancla aparece {n} veces en {ruta} '
                 '(se exige exactamente 1)')
    if sustituto.strip() in txt and 'rallyQuiet(false); } catch' in sustituto:
        # idempotencia: ya portado
        print(f'  ya portado: {etiqueta}')
        return
    ruta.write_text(txt.replace(ancla, sustituto, 1), encoding='utf-8')
    print(f'  aplicado: {etiqueta} ({ruta})')


def sha256(ruta: Path) -> str:
    return hashlib.sha256(ruta.read_bytes()).hexdigest()[:16]


def main() -> None:
    print('PORT AUD18 fase 320 — repaso de campeonatos + unificación r57')

    print('[1/3] módulos de campeonato (ya restaurados desde /tmp/port_aud18)')
    for champ in ('locura', 'magia', 'oeste'):
        f = RAIZ / f'public/championships/{champ}/index.js'
        txt = f.read_text(encoding='utf-8')
        marca = 'rivalEmocion' if champ != 'oeste' else 'REPASO 3/N'
        k = txt.count(marca)
        if k == 0:
            sys.exit(f'ABORTA: {f} sin la marca del repaso ({marca})')
        print(f'  {champ}: {f.stat().st_size} B · marca "{marca}" ×{k}')

    print('[2/3] AUD18-B · gate rivalSfx (src → public + cmp)')
    src_ae = RAIZ / 'src/game/modules/audio_engine.js'
    pub_ae = RAIZ / 'public/modules/audio_engine.js'
    aplica(src_ae, GATE_ANTES, GATE_DESPUES, 'AUD18-B audio_engine (src)')
    shutil.copyfile(src_ae, pub_ae)
    if sha256(src_ae) != sha256(pub_ae):
        sys.exit('ABORTA: cmp audio_engine src↔public DIVERGE tras el porte')
    print(f'  cmp src↔public audio_engine OK ({sha256(src_ae)})')

    print('[3/3] AUD18-A · release _rallyQ (game.html + gemelo c12)')
    gh = RAIZ / 'public/game.html'
    c12 = RAIZ / 'src/game/core/c12_pingponggame.js'
    for ruta, ins, et in ((gh, A_INSERTA, 'AUD18-A game.html'),
                          (c12, A_INSERTA_C12, 'AUD18-A gemelo c12')):
        antes = ruta.read_text(encoding='utf-8').count('rallyQuiet(false); } catch')
        aplica(ruta, A_ANCLA, ins, et)
        despues = ruta.read_text(encoding='utf-8').count('rallyQuiet(false); } catch')
        if despues != antes + 1:
            sys.exit(f'ABORTA: {et} — la línea de release no quedó única (+1)')
        print(f'  release _rallyQ ×{despues} en {ruta.name}')

    print('PORT COMPLETO — verifica batería + sondas antes de sellar.')


if __name__ == '__main__':
    main()
