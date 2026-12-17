#!/bin/bash
# deploy_selectivo_r188 · publica en el branch pages SOLO los 2 HTML de la
# ronda UI (novedades + actualizar), sin regenerar game.html (hornearía el
# WIP de física del otro agente). Receta plumbing sobre origin/pages.
set -euo pipefail
cd /home/z/my-project

OLD=$(git rev-parse origin/pages)
NOV=$(git rev-parse origin/main:public/novedades.html)
ACT=$(git rev-parse origin/main:public/actualizar.html)
echo "· base: origin/pages = $OLD · blobs desde main (idénticos al commit)"

git read-tree "$OLD"
git update-index --add --cacheinfo 100644,"$NOV",novedades.html
git update-index --add --cacheinfo 100644,"$ACT",actualizar.html

echo "═══ delta contra origin/pages ═══"
git diff --cached "$OLD" --stat
N=$(git diff --cached "$OLD" --name-only | wc -l)
[ "$N" = 2 ] || { echo "✗ delta inesperado ($N ficheros) — ABORTO"; exit 1; }
if git cat-file -e "$OLD:novedades.html" 2>/dev/null; then
  echo "✗ novedades.html ya existía en pages — ABORTO"; exit 1
fi

TREE=$(git write-tree)
C=$(git commit-tree "$TREE" -p "$OLD" -m "UI-3.7 · novedades.html (changelog serie 3.7) + enlace en actualizar.html — deploy selectivo de la ronda UI (caa50ac), game.html/sellos intactos")
echo "· commit pages $C"
git -c 'credential.helper=!f() { echo username=FranJavierDavila; echo password=$GIT_TOKEN; }; f' push origin "$C:refs/heads/pages" 2>&1 | tail -1
echo "OK pages"
