#!/bin/bash
# commit_plumbing_r188 · commit por plumbing de SOLO los ficheros de la ronda
# UI (novedades + actualizar + worklog §91 + arnés) sobre origin/main, sin
# arrastrar el WIP del agente de física ni el disco desincronizado del
# reciclaje. Delta verificado ANTES de crear el commit (doctrina §85).
set -euo pipefail
cd /home/z/my-project

OLD=$(git rev-parse origin/main)
echo "· base: origin/main = $OLD"

# 1 · blobs de los dos HTML (disco) y del arnés
B_NOV=$(git hash-object -w public/novedades.html)
B_ACT=$(git hash-object -w public/actualizar.html)
B_PRB=$(git hash-object -w scripts/probe_novedades_r188.mjs)

# 2 · blob del worklog = el de origin/main + mi sección (el disco está
#     desincronizado: NUNCA usar el disco para un fichero compartido)
git show "$OLD:worklog.md" > /tmp/worklog_r188.md
cat >> /tmp/worklog_r188.md <<'EOF'

## 91 · UI-3.7 · 2026-12-02 — PÁGINA DE NOVEDADES serie 3.7 · ronda en
## PARALELO con el agente de física (sin pisar su WIP)

- CONTEXTO: el dueño reparte rondas — otro agente está en la física; esta
  ronda toca SOLO interfaz en superficies que ni su pipeline (bump pacha
  c00+badge+hub descargas+sw CACHE) ni su física (c02/c04/c05/c12 +
  tests/goldens) pueden pisar.
- PÁGINA NUEVA public/novedades.html: changelog para jugadores de la serie
  3.7 (3.7.2-NETAAA multijugador fiable · 3.7.1-FEEL2 game feel ·
  3.7.0-FIS2 física real), autocontenida (inline CSS, sin JS), paleta de
  actualizar.html, responsive con clamp() — 375 px sin overflow.
- ENTRADA: public/actualizar.html gana el enlace «Ver las novedades de la
  serie 3.7 →» — es la página que abre el juego cuando el casco queda
  viejo, punto de entrada coherente para el changelog.
- ARNÉS scripts/probe_novedades_r188.mjs: overflow 375/900 px, 3 tarjetas,
  enlaces cruzados — TODO OK + captura inspeccionada.
- MÉTODO (noveno incidente del .git en curso: HEAD local rodó a 849704e y
  el disco quedó en la era FEEL2): commit por plumbing contra origin/main
  c35f3f8 con delta verificado = EXACTAMENTE 4 ficheros; el disco local
  desincronizado NO se toca y `git add -A` queda PROHIBIDO en paralelo.
- DEPLOY SELECTIVO a pages: sólo los 2 HTML (blobs idénticos al commit de
  main) sobre origin/pages — game.html ni se mira: regenerarlo hornearía
  la física WIP del otro agente.
EOF
B_WL=$(git hash-object -w /tmp/worklog_r188.md)

# 3 · index = árbol remoto + mis 4 rutas
git read-tree "$OLD"
git update-index --add --cacheinfo 100644,"$B_NOV",public/novedades.html
git update-index --add --cacheinfo 100644,"$B_ACT",public/actualizar.html
git update-index --add --cacheinfo 100644,"$B_PRB",scripts/probe_novedades_r188.mjs
git update-index --add --cacheinfo 100644,"$B_WL",worklog.md

# 4 · delta verificado — tiene que ser EXACTAMENTE 4 ficheros
echo "═══ delta contra origin/main ═══"
git diff --cached "$OLD" --stat
N=$(git diff --cached "$OLD" --name-only | wc -l)
[ "$N" = 4 ] || { echo "✗ delta inesperado ($N ficheros) — ABORTO"; exit 1; }

# 5 · commit y push
TREE=$(git write-tree)
C=$(git commit-tree "$TREE" -p "$OLD" -m "UI-3.7 · página de novedades de la serie 3.7 (ronda en paralelo con el agente de física, sin pisar su WIP): public/novedades.html NUEVO — changelog para jugadores (3.7.2-NETAAA multijugador fiable · 3.7.1-FEEL2 game feel · 3.7.0-FIS2 física real), autocontenida, responsive 375px sin overflow, sin JS · actualizar.html: enlace de entrada al changelog · arnés probe_novedades_r188 (overflow+tarjetas+enlaces TODO OK) · worklog §91 · MÉTODO: plumbing contra origin/main c35f3f8, delta verificado 4 ficheros, disco desincronizado intacto")
echo "· commit $C"
git -c 'credential.helper=!f() { echo username=FranJavierDavila; echo password=$GIT_TOKEN; }; f' push origin "$C:refs/heads/main" 2>&1 | tail -1
echo "OK main"
