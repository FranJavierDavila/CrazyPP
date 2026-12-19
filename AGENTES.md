# AGENTES.md — Pizarra de coordinación

Registro vivo de qué agente está trabajando en qué. La norma completa está en
`NORMA-AGENTES.md`.

Todo agente DEBE:
1. Leer esta pizarra al arrancar.
2. Registrar su entrada (tema / rama / agente) ANTES de empezar a trabajar.
3. Actualizar el estado al abrir el PR y cuando termine.

| Tema | Rama | Agente | Estado | Actualizado |
|---|---|---|---|---|
| Integración AUD18 (audio + sello 3.16.0) | main | integrador | merged | 2026-12-18 |
| WebXR Quest fluidez+nitidez: kill-switch __PP_XR_TUNE (fase 321 · XR1) | w/webxr-tune | zcode-xr | merged | 2026-12-19 |
| Sello 3.17.0-XR1 (emisión integrador post-merge XR1) | w/xr1-sello | zcode-xr | merged | 2026-12-19 |
| Rayos VR persistentes tras la cartela de fin (fase 322 · RAY1) | w/rayos-cartela | zcode | merged | 2026-12-19 |
| Avatares 3D: tienda + perfil + campeonatos (fase 323 · AVT5) | w/avatares-3d | zcode | PR abierto | 2026-12-20 |

Estados válidos: `trabajando` → `PR abierto` → `merged` (o `abortado`).

RAY1 (w/rayos-cartela): MERGED (PR #3 fusionado, commit 2e9e993e) · fix
7d09384f + integración del sello 3.17.0-XR1 (c1510c1c) · regolden 20746964 ·
física intacta 2cefe047 · EN PRODUCCIÓN: pages cda48525a (CDN al dígito, game_sha 20746964) · Release v3.17.0-XR1 con 4 ZIPs.

AVT5 (w/avatares-3d · fase 323): COMPLETO EN LA RAMA (código + recursos 10/10).
Código §191: 21 parches sobre el sistema AV3 vivo (Máquina de serie · champs
auto-placement · candados jugado/ganado · coronación · 7ª pestaña Mi Perfil ·
i18n ES/EN) + net_engine t:'av3'→onPeerAvatar3D + catálogo v2 con los 10
avatares de los manifest del dueño · golden 582a9b13 (3,346,451 B) · qa 28
OK·1 FALLO (src/ congelada, declarada). Recursos §192 (lote final del dueño
2026-12-20): elonmusk.glb 9,5 MB + trump.glb 5,1 MB (65 huesos mixamorig,
validados) + miniaturas avt_forajido/avt_zombi (512x512 RGB) → 10 GLB + 10
miniaturas en assets/avatares/. Precios: maquina 0 de serie · chico/chica
1000 · resto 3000 (candado de champ: clown/locura · wizard/magia ·
forajido/oeste · zombi/halloween · astro/estacion_orbital; elonmusk/trump
premium solo tienda) · el rival usa el propio del champ y Máquina fuera de
él · tu avatar sólo lo ven los demás. Pendiente: PR del dueño (PAT 403) +
merge; el integrador emitirá 3.18.0-AVT5 al desplegar. Deuda menor:
scripts/avt5_aplica_av3.py sin comitar (diff del monolito = fuente).

Si tu tema ya aparece como `trabajando` de otro agente: NO lo dupliques;
elige otro tema o espera. Si vas a tocar `game.html` o `src/` (motor),
comprueba que nadie más los esté tocando: son zonas de exclusión mutua.
