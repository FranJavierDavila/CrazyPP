# BUG grave del dueño: rivales lejos de la mesa + pala sin contacto visual (fase 328)

## Qué rompió y por qué

Informe del dueño sobre 3.19.0-FLU1: «los rivales aparecen más alejados de la mesa y parece que golpean la bola desde lejos y no existe un contacto real entre pala y bola. El árbitro está dando puntos por buenos que no son correctos».

Causa raíz (evidencia con línea): la fase 325 (a868057) puso un margen DURO de cadera de **0.85 m** del borde (`CUERPO_MARGEN_MESA_M`) en **todos** los caminos del envelope de `avatar_ik.js` (margenU 3434 · baseMinDepth 3519 · minDepthU 3528; VR-track también en fase 326). La persecución de alcance («la cadera se acerca hasta que el agarre quede dentro del radio», 3442-3475) quedó vencida por ese clamp: la raíz se clavó en **−3.82** (0.85 m tras el borde) mientras la pala física juega en la mesa (cadena r101 desde `this.pos`, sin clamp). La IK exacta de brazo sólo corre para avatares **sin mocap** (gate 3686 `if (!mcCuerpo)`); los rivales de campeonato son mocap (clips + `_mcImpactReach`, deformación parcial) — con el cuerpo lejos, la pala que sostiene la mano (la VISIBLE: `aiPaddleMesh` se oculta con cuerpo activo, monolito 52717) quedaba a 0.4-0.9 m del punto de contacto real. La física y el árbitro no cambiaron ni un byte (diffs 325/326/FLU1 revisados): el árbitro sigue arbitrando la física — por eso los puntos «parecían» incorrectos.

Dos defectos de la fase 326 hallados al reescribir la guardia: (1) su empuje de raíz medía la profundidad contra el **borde lejano** (desplazada 2·halfLength) → **jamás disparó**; todo el trabajo lo hacía el margen duro. (2) `shoulder|clav` en la familia torso empujaban la raíz en cada estirada natural.

## Qué cambia esta ronda (fase 328)

`public/modules/avatar_ik.js` (+ espejo `src/` sincronizado — estaba 60 líneas atrás, deuda §193):
1. Suelos pre-325 restaurados → la cadera vuelve a seguir a la pala (VR-track mild 0.34).
2. **Clamp de pies stateless** en la guardia universal: los huesos foot/toe del mocap que invaden la huella deslizan al borde (corrección del hueso en local del padre; se deshace y re-mide cada frame; cero allocs por frame tras el bind). La regla del dueño «ningún pie bajo la losa» se sostiene ahora por los pies, no por alejar el cuerpo.
3. Profundidad medida desde el borde PROPIO (`depthIn = halfLength − side·(z − cZS)`) → el empuje de raíz ahora sí dispara como cinturón.
4. `shoulder|clav` eximidos de `_RE_TORSO_MESA` (son del brazo; el alcance sobre la mesa es juego legítimo).

**Física c04/c05, ecuación compartida y árbitro: intocados (2cefe047). Monolito: ni una línea de código.**

## Verificación (evidencia real)

Sonda nueva `scripts/probe_contacto_329.py` (autocontenida, servidor propio; mide gap mano↔hoja por estado, raíz, pies, penetra, torso, hoja sobre losa):

| | contacto wizard avg / p95 | raíz | espejo | veredicto |
|---|---|---|---|---|
| BASELINE (3.19.0-FLU1, lo roto) | 0.520 / 0.697 (n=20) | −3.82 clavada | 0.851 | FALLO |
| POST-FIX (fase 328) | **0.316 / 0.516** (n=17) | −3.25..−3.97 siguiendo la pala | 0.815-0.822 | **PASS** |

· pies=0 · penetra=0 · torso=0 · hoja ≥0.02 · 0 pageerror en ambas fases del probe.
· El gap residual 0.3-0.55 es la conducta mocap de AVT5 desde su origen (IK de brazo exacta gateada a `!mcCuerpo`, r100): no se toca en esta ronda — candidata futura si el dueño la pide.
· Guardia 10 skins (probe_guardia_mesa FIX-329, regex al día): INCOMPLETA por error de proceso del agente (el sello se emitió con el probe vivo y el SW recargó la página) — los 3 skins medidos (maquina/basico/female) verdes: penetra=0, torso=0, raíz siguiendo. **Re-ejecutar la barrida completa ANTES del merge.**
· qa_flu1_p1.py: **TODO OK** sobre el árbol sellado (0 pageerror, sonda end-to-end, kill-switch, regreso por cauce real).
· Sello de parche **3.19.1-AVT5** (fase 328, `scripts/_sello_3191.py`): 6 sellos físicos + node --check monolito (3,187,825 B) + node --check avatar_ik + regolden golden `122ac1d2` (3,362,436 B) + CACHE `crazypp-v3.19.1-AVT5` (avatar_ik en el SHELL del SW: el módulo arreglado llega al casco incluso sin red).

## Ficheros tocados

- `public/modules/avatar_ik.js` — el fix (suelos, clamp de pies, guardia corregida, VR 0.34)
- `src/game/modules/avatar_ik.js` — espejo sincronizado
- `scripts/probe_contacto_329.py` — sonda nueva (evidencia)
- `scripts/probe_guardia_mesa.py` — regex del torso al día con la regla nueva
- `scripts/_sello_3191.py` + sellos físicos + regolden (c00 · 03_body · sw.js · hub · PAGES-VERSION · VERSION.json · GOLDEN_SHA256.txt · game.html badge/const)
- `worklog.md` §200 · `AGENTES.md` (pizarra)

## Notas para el dueño

1. **magia `WIZ_DUEL_Z` −4.50** (fase 326): el mago del duelo quedó a 1.53 m tras el borde cuando el cuerpo GLB estaba clavado a −3.82. Con el cuerpo volviendo a jugar cerca, decide si vuelve a −3.82 (composición aprobada v2.71/v2.75) — esta ronda NO lo toca.
2. La sesión P1 FLU1 en el casco (stage_fps) sigue en pie; el badge ahora dirá V3.19.1-AVT5.
3. Los probes que la fase 325 citó (`probe_mide_invasion/pala_mesa/saque325`) nunca se commitaron (deuda §193) — la sonda nueva cubre sus contratos (invasión de pies incluida).
