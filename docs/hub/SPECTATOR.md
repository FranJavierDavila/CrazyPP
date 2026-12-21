# CrazyPP Hub — Espectador, Repeticiones 3D y Highlights (Fase 4)

## 1. Modalidades Diferenciadas (Sin Falsas Partidas Reales)
- **Demostración Permanente IA (`origin: 'ai_demo'`):** Etiquetada explícitamente como `DEMO IA · NO ES PARTIDA REAL`. Disponible 24/7 en ordenador y móvil sin visor.
- **Canales Reales en Vivo (CRAZY TV):** Solo se muestran cuando `NEXT_PUBLIC_LIVE_CHANNELS_URL` devuelve emisiones reales activas.
- **Repeticiones 3D Fieles (`origin: 'vr_match' | 'authoritative_server'`):** Reconstrucción fiel por keyframes compactos `[tMs, bx, by, bz, p1x, p1y, p1z, p2x, p2y, p2z]` + eventos discretos (`hit`, `bounce`, `net`, `point`, `serve`, `match_end`), interpolados con búsqueda binaria `O(log N)` en `replay-math.ts` sin alterar trayectorias ni tocar `PAL1`.
- **Highlights Compartibles:** Clips recortados (`1–60 s`) con URL estable `/highlights/[slug]` y metadatos OpenGraph/Twitter para compartir jugadas en redes y mensajería sin instalar nada.

## 2. Almacenamiento Eficiente
- Los índices ligeros viven en `hub/data/hub-replays-index.json` y cada payload de frames/eventos se almacena comprimido con **gzip nivel 9** en `hub/data/replays/<id>.json.gz` (reducción > 75 % frente a JSON plano).

## 3. Grabación No Invasiva desde VR
- `hub/public/sdk/hub-vr-sync.js` expone `createReplayRecorder()` y `uploadReplay()` para capturar a 30 Hz desde el gancho read-only `window.__PP_LIVE` sin modificar `physics_engine.js` ni `PAL1`.
