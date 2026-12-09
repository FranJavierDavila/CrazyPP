#!/usr/bin/env python3
"""FASE 205 · genera el lab v4 STANDALONE (un único HTML con three + los
6 GLB embebidos en base64) a partir de lab_fase205_v4_fuente.html.

El fuente ES LA VERDAD: este script NUNCA lo modifica.
  1 · extrae el <script type="module"> del fuente
  2 · hoisting de los 2 imports al inicio + GLB_URLS (base64 de basico.glb
      y de los 5 clips de mocap) + envoltorio async con .catch() que escribe
      el error en #etq
  3 · esbuild --bundle --format=iife con alias de three y GLTFLoader al
      vendor del site
  4 · reensambla el HTML SIN importmap ni script de módulo, bundle único
      antes de </body> + asertos de estructura
Salidas: download/lab_fase205_v4.html + site/lab_fase205_v4.html y la copia
compatible lab_fase205.html."""
import base64, os, re, subprocess, sys, tempfile

RAIZ = '/home/z/my-project'
FUENTE = RAIZ + '/fase205_stage/lab_fase205_v4_fuente.html'
SITE = RAIZ + '/fase205_stage/site'
VENDOR = SITE + '/vendor/three'
GLBS = {'basico': SITE + '/assets/avatares/basico.glb',
        'basico_idle': SITE + '/assets/avatares/mocap/basico_idle.glb',
        'basico_golpe_derechas': SITE + '/assets/avatares/mocap/basico_golpe_derechas.glb',
        'basico_bloqueo_reves': SITE + '/assets/avatares/mocap/basico_bloqueo_reves.glb',
        'basico_bloqueo_derecha_defensivo': SITE + '/assets/avatares/mocap/basico_bloqueo_derecha_defensivo.glb',
        'basico_saque_derecha_bajo': SITE + '/assets/avatares/mocap/basico_saque_derecha_bajo.glb'}

src = open(FUENTE, encoding='utf-8').read()

# 1 · extraer el script de módulo
m = re.search(r'<script type="module">(.*?)</script>', src, re.S)
assert m, 'fuente sin script type="module"'
cuerpo = m.group(1)
imports = []
lineas = cuerpo.split('\n')
resto = []
en_imports = True          # los imports pueden ir tras líneas en blanco
for ln in lineas:
    s = ln.strip()
    if en_imports and s.startswith('import ') and ' from ' in s:
        imports.append(s)
    elif en_imports and s == '':
        continue
    else:
        en_imports = False
        resto.append(ln)
assert len(imports) == 2, 'esperaba 2 imports al inicio del módulo, hay %d' % len(imports)
cuerpo = '\n'.join(resto)

# 2 · sustituir las cargas de GLB por GLB_URLS
viejo1 = "await cargador.loadAsync('assets/avatares/basico.glb')"
assert viejo1 in cuerpo, 'fuente: falta la carga de basico.glb'
cuerpo = cuerpo.replace(viejo1, 'await cargador.loadAsync(GLB_URLS.basico)')
viejo2 = "'assets/avatares/mocap/' + URLS[id] + '.glb'"
assert viejo2 in cuerpo, 'fuente: falta la carga de los clips de mocap'
cuerpo = cuerpo.replace(viejo2, 'GLB_URLS[URLS[id]]')

glb_urls = ',\n'.join('  %s: "data:model/gltf-binary;base64,%s"' %
    (k, base64.b64encode(open(p, 'rb').read()).decode())
    for k, p in GLBS.items())
entrada = ('\n'.join(imports) +
    '\nconst GLB_URLS = {\n' + glb_urls + '\n};\n\n' +
    '(async () => {\n' + cuerpo +
    '\n})().catch((e) => {\n'
    '  const q = document.getElementById("etq");\n'
    '  if (q) {\n'
    '    q.textContent = "ERROR · " + (e && e.message || e);\n'
    '    q.className = "err";\n'
    '  }\n'
    '});\n')

# 3 · esbuild
with tempfile.TemporaryDirectory() as tmp:
    ent = os.path.join(tmp, 'entrada.js')
    sal = os.path.join(tmp, 'bundle.js')
    open(ent, 'w', encoding='utf-8').write(entrada)
    cmd = ['npx', 'esbuild', ent, '--bundle', '--format=iife',
           '--charset=utf8', '--outfile=' + sal,
           '--alias:three=' + VENDOR + '/build/three.module.js',
           '--alias:three/addons/loaders/GLTFLoader.js=' +
             VENDOR + '/addons/loaders/GLTFLoader.js']
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=RAIZ)
    if r.returncode != 0:
        print(r.stdout[-3000:]); print(r.stderr[-3000:])
        sys.exit('esbuild falló')
    bundle = open(sal, encoding='utf-8').read()

# 4 · reensamblado del HTML
salida = src
salida = re.sub(r'<script type="importmap">.*?</script>\s*', '', salida,
                flags=re.S)
salida = salida.replace(m.group(0), '<script>\n' + bundle + '\n</script>')

# asertos de estructura (los del contrato original)
assert salida.count('<script') == 1, 'debe quedar UN único <script>'
assert 'importmap' not in salida, 'no debe quedar importmap'
assert 'type="module"' not in salida, 'no debe quedar script de módulo'
assert salida.index('id="etq"') < salida.index('<script>'), \
    '#etq debe estar antes del bundle'
assert salida.index('<script>') < salida.index('</body>'), \
    'el bundle debe ir antes de </body>'
for marca in ('loadAsync(GLB_URLS.basico)', 'GLB_URLS[URLS[id]]',
              'data:model/gltf-binary;base64', 'lab205_marcas_v1',
              'lab205_estetica_v1'):
    assert marca in salida, 'falta el marcador ' + marca
assert '</html>' in salida and salida.rstrip().endswith('</html>')

destinos = [RAIZ + '/download/lab_fase205_v4.html',
            SITE + '/lab_fase205_v4.html']
for d in destinos:
    open(d, 'w', encoding='utf-8').write(salida)
open(SITE + '/lab_fase205.html', 'w', encoding='utf-8').write(salida)
print('standalone OK → %s (%.1f MB)' % (destinos[0],
      os.path.getsize(destinos[0]) / 1e6))
print('copiado a site: lab_fase205_v4.html + lab_fase205.html')
