#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""append_worklog_288d.py — añade §183 (fase 287 AV3, llegada por push directo)
y §184 (fase 288 · auditoría del 14-dic + remediación: golden, release AV3)
al worklog.md, en el formato de las secciones recientes (§179-§182)."""

TEXTO = """
§183 · fase 287 · 3.11.76-AV3 · AVATARES 3D COMPLETOS (ejecutada fuera de este sandbox y llegada por push directo a50929c8 del 14-dic 20:30 — detectado y documentado por la auditoría §184; este §183 incorpora la entrada que la fase no dejó):
· ALCANCE: 40 ficheros, +26.874/−1.013 líneas — la fase de mayor volumen del ciclo FX/TEL. mocap de 15 clips (flujo Cascadeur a 30 FPS) con retargeting sobre el esqueleto b_female · módulo de IK avatar_ik.js (~402 KB, espejado en public/modules y src/game/modules) · constructor de avatares independiente constructor_avatares.html (~174 KB) con kit de prueba GLB en public/lab (avatar_prueba_nombres.glb, accesorio_prueba.glb) y sincronización portable para Windows (scripts/sync_constructor_portable.ps1) · Tienda av3d nativa con catálogo dinámico · Tracking VR de 3 puntos con avatar visible en red · red av3 sobre net_engine.js · sincronización del saque de la IA y gate Nuevo Set (c12_pingponggame.js +1.338, game.html +1.358) · sw.js al día y página de descargas actualizada.
· SUITES NUEVAS (~5.160 líneas de test): test_avt2.mjs (1.660 — arnés del avatar skinned GLB/Mixamo) · test_mocap2_fase205.mjs (528 — arnés mocap/clips reales) · test_mocap3_fluidez.mjs (1.733 — fluidez, transiciones y timing) · test_tienda_av3.mjs (427 — tienda + catálogo dinámico) · test_vr_tracking_faseB.mjs (807 — tracking VR 3-puntos + avatar en red). Las suites llegaron sin cifras de QA registradas (hallazgo H3): quedan pendientes de ejecución en este entorno.
· PRODUCCIÓN: Pages sirve la 3.11.76-AV3 desde el mismo commit (PAGES-VERSION: fuente_commit a50929c8) — el despliegue del sitio NO esperó al release (desajuste H1, cerrado en §184).

§184 · fase 288 · AUDITORÍA TÉCNICA DEL PROYECTO (14-dic) + REMEDIACIÓN — informe docx en download/auditoria_crazy_ping_pong_2026-12-14.docx (11 págs, índice, 5 tablas, 2 figuras, postcheck 9/9):
· AUDITORÍA (bb25860b): coherencia de los 3 planos verificada (main a50929c8 ↔ Pages AV3 ↔ release TEL2 desfasado) · evidencia fresca: tel_probe verde con el colector re-arrancado con claves (el sandbox dejaba corriendo uno abierto:true sin claves — corregido durante la auditoría) · qa_version 28/3 con causa raíz PROBADA: el build es determinista y reproduce byte-exacto 01229d0d… (el golden registrado 1d1abc43… era de un estado anterior a las últimas fuentes de la fase 287) · git local re-alineado (el reciclado del sandbox lo había devuelto a la era r113, 279 commits atrás — H6, mitigación: alinear tras cada recycle) · hallazgos H1-H6 con severidad y recomendaciones con criterio de cierre.
· 288b GOLDEN REGENERADO (40b525c8) — H2 CERRADO: VERSION.json (golden 01229d0d… + tamano real 3.250.096 B) y GOLDEN_SHA256.txt re-sellados · c2_sellar.py era-agnóstico (leía fase 188 clavada en el código — un re-sello machacaba la fase real; ahora deriva versión/fase de VERSION.json) · qa_version 31 OK · 0 FALLOS.
· 288c RELEASE v3.11.76-AV3 — H1 CERRADO: publica_release_av3.py (nuevo, formato de la casa, idempotente por tag) + completador de assets parametrizado reutilizado sin cambios (completa_release_ga2.py v3.11.76-AV3) · 4 paquetes desde build_zip.py: COMPLETO 498.518.203 B · ligera 163.834.974 B · CLOUDFLARE 298.370.117 B · SOLO 1.878.079 B · pre-vuelo: CRC de los 4 ZIPs OK e index.html único (3.250.096 B = el golden byte-exacto) · subida 4/4 limpia (0 reintentos, 0 renombres ANTIGUO) · Releases/latest = v3.11.76-AV3 con 4 assets.
· HALLAZGOS: H1 ✓ (release publicado) · H2 ✓ (golden + qa 31/0) · H3 ✓ (este §183/§184) · H4 PENDIENTE decisión del dueño (peso: COMPLETO 475 MB · pack git 961,75 MiB — política LFS/archivado antes de la próxima fase de contenido) · H5 PENDIENTE decisión del dueño (Telémetro de producción: host público HTTPS + PP_TEL en 04_boot.html) · H6 mitigado (alinear git con GitHub antes de trabajar tras cada reciclado del sandbox).
"""

with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§183-§184 añadidas a worklog.md')
