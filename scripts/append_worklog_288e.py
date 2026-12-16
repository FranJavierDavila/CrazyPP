#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""append_worklog_288e.py — añade §185 (fase 288e · política de peso del repo,
H4 de la auditoría §184) al worklog.md en el formato de las secciones recientes."""

TEXTO = """
§185 · fase 288e · POLÍTICA DE PESO DEL REPO (H4 de la auditoría §184 — el dueño pidió entenderlo bien y aprobó el Nivel 1):
· MEDICIÓN DE CORTE (qa_peso.py NUEVO — guardián con umbrales): pack de git 1.20 GiB · public trackeado 300.8 MB (championships 131.8 = 44% · assets 153.3 · modules 0.9) · scripts trackeado 224.7 MB (scripts/archivo 174.0 — era_legacy 148 + capturas 20, 1.919 ficheros — + voz_clips_tutv 14.8) · COMPLETO de release 475.4 MB · mayor fichero trackeado 8.1 MB.
· HISTORIA: game.html acumula 404 versiones = 2.525 MB en bruto (motor ESTRUCTURAL del crecimiento — el monolito se reconstruye entero en cada fase; el pack real es 1.20 GiB gracias al delta de git) · cadáveres ~192 MB (2× ONNX de voz 60.3 · piper.tar.gz 25 · libonnxruntime 15.6 · upload/Racket 19 · maaal.mp4 12 — borrados del árbol, inmortales en el pack) · campeonatos: solo 30 MB en toda la historia (NO son el problema git — se añaden una vez y no se reescriben).
· CORRECCIÓN a la recomendación primera (dada de memoria): el peso no lo dominan los campeonatos sino (1) el monolito por diseño y (2) scripts/archivo, un archivo IN-REPO de 174 MB sin NINGUNA referencia en build_game/build_zip/deploy_pages que viaja en cada clone, en cada reciclaje del sandbox y dentro del COMPLETO.
· POLÍTICA ADOPTADA (INFORME-MAESTRO §21 nuevo + cheat sheet): binario >5 MB reemplazable → release, no repo (Releases sin cuota, 2 GB/fichero) · archivos/reservas → release ARCHIVO, fuera de los ZIPs (build_zip ya excluye *_reserva*) · LFS solo para binarios casi-congelados (cuota GitHub 1 GiB + 1 GiB/mes — JAMÁS game.html: texto comprimible por deltas, reventaría la cuota) · cirugía filter-repo solo con pack > 3 GiB (reescribe TODOS los SHAs — rompe fuente_commit de worklog/auditoría/PAGES-VERSION — decisión en frío del dueño).
· VIGILANCIA: python3 -I scripts/qa_peso.py — 5 checks (pack 2/3 GiB · public 450/600 · scripts 200/300 · COMPLETO 550/600 · fichero 50/100 MB) · resultado de corte 4 OK · 1 AVISO (scripts/archivo) · 0 FALLOS. PENDIENTE DEL DUEÑO: aprobar la mudanza de scripts/archivo → release ARCHIVO (scripts/ bajaría a ~51 MB y el COMPLETO unos ~165 MB en bruto).
"""

with open('/home/z/my-project/worklog.md', 'a', encoding='utf-8') as f:
    f.write(TEXTO)
print('§185 añadida a worklog.md')
