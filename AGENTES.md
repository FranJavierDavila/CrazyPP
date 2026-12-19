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
| WebXR Quest fluidez+nitidez: kill-switch __PP_XR_TUNE (fase 321 · XR1) | w/webxr-tune | zcode-xr | PR abierto | 2026-12-19 |
| Rayos VR persistentes tras la cartela de fin (fase 322 · RAY1) | w/rayos-cartela | zcode | trabajando | 2026-12-19 |

Estados válidos: `trabajando` → `PR abierto` → `merged` (o `abortado`).

Si tu tema ya aparece como `trabajando` de otro agente: NO lo dupliques;
elige otro tema o espera. Si vas a tocar `game.html` o `src/` (motor),
comprueba que nadie más los esté tocando: son zonas de exclusión mutua.
