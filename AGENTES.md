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
| Avatares 3D: tienda + perfil + campeonatos (fase 323 · AVT5) | w/avatares-3d | zcode | PR abierto | 2026-12-19 |

Estados válidos: `trabajando` → `PR abierto` → `merged` (o `abortado`).

RAY1 (w/rayos-cartela): MERGED (PR #3 fusionado, commit 2e9e993e) · fix
7d09384f + integración del sello 3.17.0-XR1 (c1510c1c) · regolden 20746964 ·
física intacta 2cefe047 · EN PRODUCCIÓN: pages cda48525a (CDN al dígito, game_sha 20746964) · Release v3.17.0-XR1 con 4 ZIPs.

AVT5 (w/avatares-3d · fase 323): TRABAJANDO · análisis de la implementación
completo (avatar_ik AVT2 + AVATAR_PRESETS x5 + toggle av3d AVT4 fase 226 +
TIENDA.montadas r85/r238/r250 + pp_compras/pp_perfil_v1/monedero ECON1 +
manifests de campeonatos) · F1 RECURSOS: miniaturas del dueño x8 (512x512
RGB, 1,6 MB) en public/assets/avatares/mini/ — el zip trae elon+trump y NO
trae forajido ni zombi (pendiente del dueño) · código TERMINADO y
pusheado: 21 parches sobre el sistema AV3 vivo (Máquina de serie · champs
auto-placement · candados jugado/ganado · coronación · 7ª pestaña Mi Perfil ·
i18n ES/EN) · net_engine t:'av3'→onPeerAvatar3D · catálogo v2 con 10 avatares
de los manifest del dueño · golden 582a9b13 · qa 28 OK·1 FALLO (src/ congelada,
declarada) · PR pendiente de apertura del dueño (PAT 403) · pendiente del
dueño: GLB elonmusk/trump + miniaturas forajido/zombi.

Si tu tema ya aparece como `trabajando` de otro agente: NO lo dupliques;
elige otro tema o espera. Si vas a tocar `game.html` o `src/` (motor),
comprueba que nadie más los esté tocando: son zonas de exclusión mutua.
