#!/bin/bash
set -e
R=/home/z/my-project/repo
# 1) game.html: pages content with the 2 deploy rewrites restored to absolute
git show origin/pages:game.html > /tmp/game_pages.html
python3 - <<'PY'
data = open('/tmp/game_pages.html','r',encoding='utf-8').read()
a = data.replace('src="vendor/socket.io.min.js"','src="/vendor/socket.io.min.js"')
a = a.replace('href="tv.html"','href="/tv.html"')
open('/tmp/game_src.html','w',encoding='utf-8').write(a)
print('replacements done')
PY
sha=$(sha256sum /tmp/game_src.html | cut -d' ' -f1)
echo "game_src sha256=$sha"
echo "expected       =2f440c7a91675193e7c43033ac6d676ab51e92a1d74a037c7f3ed3844038c739"
cp /tmp/game_src.html $R/public/game.html
# 2) physics_engine.js byte-exact from pages into BOTH copies
git show origin/pages:modules/physics_engine.js > /tmp/pe_fis3.js
cp /tmp/pe_fis3.js $R/public/modules/physics_engine.js
cp /tmp/pe_fis3.js $R/src/game/modules/physics_engine.js
# 3) index.html + sw.js straight from pages
git show origin/pages:index.html > $R/public/index.html
git show origin/pages:sw.js > $R/public/sw.js
cmp $R/public/modules/physics_engine.js $R/src/game/modules/physics_engine.js && echo "CMP src/public physics_engine OK"
