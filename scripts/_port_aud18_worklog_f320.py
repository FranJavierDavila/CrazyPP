#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Apendiza al worklog del linaje único las entradas del REPASO AUD18:
§185 (repaso 1/N Locura, portado del linaje r-FLU1) · §186 (repaso 2/N Magia
+ 3/N Oeste + unificación r57, portado) · §187 (fusión fase 320 + batería).
El texto de §185/§186 es el ORIGINAL del linaje r-FLU1 (preservado en
/tmp/port_aud18/worklog_179_180.md) con: nota de porte al frente, cabecera
sufijada -rFLU1 y renumeración de las referencias internas §179→§185.
Idempotente: no duplica si §185 ya existe."""
import sys
from pathlib import Path

WORKLOG = Path('/home/z/my-project/worklog.md')
PRESERVADO = Path('/tmp/port_aud18/worklog_179_180.md')

NOTA_185 = (
    '· NOTA DE PORTE (fase 320): trabajo realizado en el LINAJE r-FLU1 (sandbox '
    'del dueño sobre 3.14.1-FLU1) que NO llegó a main — la fusión del §187 lo '
    'porta al linaje único r-CH2/SON18. El linaje COMÚN de ambas ramas termina '
    'en §178 (fase 312): las referencias §174-§178 del texto son homónimos '
    'válidos de este worklog; los números de línea del monolito son de la era '
    'r-FLU1 (el dispatch champs.rivalEmocion vive hoy en game.html 19488). La '
    'advertencia de pipeline sobre el gemelo src/ es HISTÓRICA de ese linaje: '
    'en el árbol fusionado AUD18-A va aplicado en AMBOS (§187). Texto ORIGINAL '
    'verbatim bajo esta nota.'
)
NOTA_186 = (
    '· NOTA DE PORTE (fase 320): ídem §185 — trabajo del linaje r-FLU1 portado '
    'por la fusión del §187. Referencias internas renumeradas §179→§185. La '
    'numeración §179/§180 de ESTE worklog corresponde a las entradas r-CH2 '
    '(CH1 temporadas / FEEL2), lineage en paralelo. Texto ORIGINAL verbatim '
    'bajo esta nota.'
)

SEC_187 = """§187 · fase 320 · AUD18 · FUSIÓN DEL PROYECTO EN UN SOLO LINAJE — PORT DEL REPASO DE CAMPEONATOS (§185-§186) SOBRE r-CH2/SON18 + BATERÍA DEL ÁRBOL FUSIONADO (el tree llegó RODADO: HEAD 6a96640 fase 204 · working tree con el repaso SIN COMMITS · origin/main en c0cc86b fase 319 v3.16.0-AUD18 desplegado d2e4f67 el 18-12 16:38 — dos líneas en paralelo desde la fase 313: r-FLU1 local con §179-§180 repaso y r-CH2 remota con §179-§184 CH1/FEEL2/PLANTILLA/FIS7/CH2/SON18):
· DIAGNÓSTICO: la numeración del worklog COLISIONÓ (los §179-§180 locales y remota son entradas DISTINTAS) y el repaso 1/N-3/N + la unificación r57 vivían SOLO en el disco local sin commits (sondas untracked incluidas). Los homónimos §174-§178 (fases 309-312) son el linaje COMÚN verificado entre ambas ramas.
· PRESERVACIÓN + RESET QUIRÚRGICO: /tmp/port_aud18 (3 módulos de campeonato · bloque AUD18-A del game.html · gate AUD18-B · texto íntegro §179-§180 · 3 sondas untracked que sobreviven al reset) → spot-check de assets locales IGUALES a origin (voz_en.json · actualizar.html · package-lock.json) → git reset --hard origin/main (c0cc86b) + branch -f pages origin/pages. Pérdida: CERO (todo lo demás del tree rodado ya vive en origin/main vía el tag v3.14.1-FLU1 y las fases 313-319).
· PORT (scripts/_port_aud18_fusion_f320.py · DOBLE PISTA con anclas ÚNICAS · aborta si un ancla no aparece exactamente 1 vez): ① módulos locura/magia/oeste restaurados íntegros (rivalEmocion ×6/×4 · REPASO 3/N ×3 · node --check ESM OK). ② AUD18-B: gate de rivalSfx (powerup+panic+taunt) en src/game/modules/audio_engine.js + cp a public/modules/ — cmp byte a byte d0d9a145c043cc7d. ③ AUD18-A: release try{if(this.audio&&this.audio._rallyQ)this.audio.rallyQuiet(false)}catch antes de champs.onPoint en public/game.html (processIntents caso 'point') y gemelo src/game/core/c12_pingponggame.js — línea de release ÚNICA ×1 en cada archivo. Física/red/ITTF SIN TOCAR (cmp 5/5).
· REGOLDEN: refresca_golden.py → golden 902fa39c99512402 (3,328,459 B · +908 B del bloque AUD18-A) re-estampado en VERSION.json.golden + GOLDEN_SHA256.txt — sello 3.16.0-AUD18 SE MANTIENE (serie AUD18 del dueño; precedente módulo externo sin bump §182).
· BATERÍA DEL ÁRBOL FUSIONADO (verde): cmp src↔public módulos 5/5 byte-idéntico · test_fisica 12/0 · ITTF §12.1 8/8 · c05 17/0 goldens · fis3_red_blanda 21/0 (1.er intento 20/1 flake de sandbox, 2.ª pasada limpia — clase «intermitente» declarada §180) · FIS7 15/0 · FEEL2 17/0 · AIFIS 31/0 · red_nucleo 60/0 · netaaa 62/0 · test_fisica_perf (sweep 45.1/bote 8.9/aero 5.8 ms, en presupuesto) · probe_flu1: todas las aserciones headless VERDE (S0 · A exacta 0.000 mm · alpha ∈ [0,1) · B −0.57 mm) y muerte del navegador en el rally vivo = DECLARADO §182 (infra sandbox, no accionable) · qa_rendimiento 12/12 (tamaños de los 3 módulos portados en presupuesto +1%: locura 220.820 ≤ 221.655) · qa_version 30/31 (el ÚNICO fallo = guard build_game byte-exacto, desviación §174 declarada — golden guards VERDES tras el regolden) · probe_aud18_locura 7/7 · probe_aud18_unif 20/20 · probe_aud18_oeste 10/10 — 0 pageerrors.
· NOTA DE ENTORNO: qa_rendimiento/qa_version derivan la raíz de CPP_RAIZ (default /home/z/my-project/CrazyPP, nombre de carpeta de la sandbox original) — aquí se lanzan con CPP_RAIZ=/home/z/my-project (contrato de env var, sin tocar scripts).
· RELEASE: 4 ZIPs regenerados con build_zip.py (COMPLETO 492.808.751 · ligera 143.524.237 · CLOUDFLARE 273.155.977 · SOLO 1.878.079) — los del deploy d2e4f67 murieron con el reciclado del sandbox (gitignored).
"""


def main() -> None:
    txt = WORKLOG.read_text(encoding='utf-8')
    if '§185 · fase 313-rFLU1' in txt:
        print('ya apendizado — no duplico')
        return
    orig = PRESERVADO.read_text(encoding='utf-8').rstrip('\n').split('\n')
    # separa las dos entradas por la línea en blanco
    idx = next(i for i, l in enumerate(orig) if l.strip() == '')
    e179 = orig[:idx]
    e180 = orig[idx + 1:]

    # ---- §185 (desde §179) -------------------------------------------------
    assert e179[0].startswith('§179 · fase 313 ·'), e179[0][:40]
    e179[0] = e179[0].replace('§179 · fase 313 ·', '§185 · fase 313-rFLU1 ·', 1)
    bloque185 = '\n'.join([e179[0], NOTA_185] + e179[1:])

    # ---- §186 (desde §180) -------------------------------------------------
    assert e180[0].startswith('§180 · fase 314 ·'), e180[0][:40]
    e180[0] = e180[0].replace('§180 · fase 314 ·', '§186 · fase 314-rFLU1 ·', 1)
    e180[0] = e180[0].replace('DOS SONDAS NUEVASplaceholder', 'DOS SONDAS NUEVAS', 1)
    cuerpo = '\n'.join(e180[1:])
    cuerpo = cuerpo.replace(
        'lo marcado PENDIENTE en §179', 'lo marcado PENDIENTE en §185')
    cuerpo = cuerpo.replace(
        '§179 sigue vivo tras la unificación', '§185 sigue vivo tras la unificación')
    cuerpo = cuerpo.replace(
        '(game.html 19299 champs.rivalEmocion:',
        '(game.html champs.rivalEmocion — 19299 en el monolito r-FLU1 · 19488 en el fusionado —:')
    for viejo, nuevo in (('lo marcado PENDIENTE en §179', 'lo marcado PENDIENTE en §185'),
                         ('§179 sigue vivo tras la unificación', '§185 sigue vivo tras la unificación'),
                         ('el forajido YA vivía la norma §179', 'el forajido YA vivía la norma §185')):
        if viejo in cuerpo:
            cuerpo = cuerpo.replace(viejo, nuevo)
    bloque186 = '\n'.join([e180[0], NOTA_186, cuerpo])

    # ---- apéndice ----------------------------------------------------------
    apendice = bloque185 + '\n\n' + bloque186 + '\n\n' + SEC_187.rstrip('\n') + '\n'
    if not txt.endswith('\n'):
        txt += '\n'
    WORKLOG.write_text(txt + '\n' + apendice, encoding='utf-8')
    print(f'worklog apendizado: +{len(apendice.splitlines())} líneas (§185 §186 §187)')


if __name__ == '__main__':
    main()
