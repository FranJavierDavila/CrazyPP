#!/usr/bin/env python3
"""AVT5 · verificación CDN 7/7 al dígito del deploy 3.19.5-F332 (fase 331, REALISTA ITTF).
Espera al rebuild de GitHub Pages (reintentos) y comprueba:
 1) PAGES-VERSION.txt (version/fuente_commit/game_sha256)
 2) game.html byte-exacto vs golden local a82c0e2e…
 3) sw.js CACHE crazypp-v3.19.5-F332
 3b) modules/avatar_ik.js byte-exacto (el cuerpo del rival, SHELL del SW)
 4) catalogo_avatares.json v2 con 10 avatares (elonmusk/trump + miniaturas forajido/zombi)
 5) GLBs de los 10 avatares (200 + tamaño exacto)
 6) index.html portada con sello V3.19.5-F332
"""
import hashlib, json, subprocess, sys, time

BASE = "https://franjavierdavila.github.io/CrazyPP/"
GOLDEN = "23a3739bb6011dc3738084b2e111025983f371cc0a2c62d2a6d5035340c1bbd9"
GOLDEN_IK = "0d9c9e9b40c00cb1de8dffc8b8c2f74a812b07671d0a5c425443aa5cafc1f342"
TAMANOS = {  # del catálogo v2 verificado en repo
    "maquina": 13280616, "basico": 1125276, "b_female": 1464500, "clown": 1407552,
    "wizard": 2531128, "forajido": 8754840, "zombi": 14417840, "astro": 5863400,
    "elonmusk": 9482368, "trump": 5050540,
}
ok = True

def get(path, binario=False):
    """GET vía curl (la arista Fastly sirve estados distintos a urllib y a
    curl para ficheros recién desplegados; curl muestra el contenido real)."""
    ultimo = None
    for intento in range(5):
        r = subprocess.run(["curl", "-sf", "--max-time", "60",
                            "-A", "Mozilla/5.0 CrazyPP-verify/3.18", BASE + path],
                           capture_output=True)
        if r.returncode == 0 and r.stdout:
            return r.stdout if binario else r.stdout.decode("utf-8", "replace")
        ultimo = RuntimeError(f"curl rc={r.returncode} {path}")
        print(f"    (reintento {intento+1}/5 {path}: rc={r.returncode})")
        time.sleep(20)
    raise ultimo

def chk(c, m):
    global ok
    print(("  OK  " if c else "  FALLO ") + m)
    if not c:
        ok = False

print("Esperando al rebuild de Pages…")
pv = None
for i in range(24):  # hasta 12 min
    try:
        pv = get("PAGES-VERSION.txt")
        if "3.19.5-F332" in pv:
            print(f"  · rebuild activo tras intento {i+1}")
            break
        print(f"  · intento {i+1}: aún {pv.splitlines()[0] if pv else '(vacío)'}")
    except Exception as e:
        print(f"  · intento {i+1}: {type(e).__name__}")
    time.sleep(30)
else:
    print("  FALLO Pages no sirve el sello nuevo a los 12 min")
    sys.exit(1)

print("1) PAGES-VERSION.txt")
campos = dict(l.split("=", 1) for l in pv.strip().splitlines() if "=" in l)
chk(campos.get("version") == "3.19.5-F332", f"version={campos.get('version')}")
import os
CPP_RAIZ = os.environ.get("CPP_RAIZ", "/tmp/cpp_fix")
try:
    cabeza = subprocess.run(["git", "-C", CPP_RAIZ, "rev-parse", "--short=7",
                             "HEAD"], capture_output=True,
                            text=True).stdout.strip()
except Exception:
    cabeza = ""
chk(bool(cabeza) and campos.get("fuente_commit", "").startswith(cabeza),
    f"fuente_commit={campos.get('fuente_commit','')[:9]}… == HEAD local {cabeza}")
chk(campos.get("game_sha256", "").startswith("23a3739b"), f"game_sha256={campos.get('game_sha256','')[:12]}…")

print("2) game.html byte-exacto vs golden")
gh = get("game.html", binario=True)
s = hashlib.sha256(gh).hexdigest()
chk(s == GOLDEN, f"sha256 {s[:12]}… == golden {GOLDEN[:12]}… ({len(gh):,} B)")
chk(b"3.19.5-F332" in gh, "sello 3.19.5-F332 dentro del game.html servido")
g_html = gh.decode("utf-8", "replace")
chk("F332 · FIX-ARB1" in g_html, "el FIX-ARB1 (revocación del toque cancelado) está servido")
chk("ppxr_trail_v1') === '1'" in g_html, "la estela OPT-IN (default OFF) está servida")

print("3) sw.js CACHE")
sw = get("sw.js")
chk("const CACHE = 'crazypp-v3.19.5-F332'" in sw, "CACHE crazypp-v3.19.5-F332")
chk("crazypp-v3.19.4-FIS4" not in sw, "sin rastro del CACHE viejo")

print("3b) modules/avatar_ik.js byte-exacto (cuerpo del rival, SHELL del SW)")
ik = get("modules/avatar_ik.js", binario=True)
s_ik = hashlib.sha256(ik).hexdigest()
chk(s_ik == GOLDEN_IK, f"sha256 {s_ik[:12]}… == {GOLDEN_IK[:12]}… ({len(ik):,} B)")
chk(b"CUERPO_MARGEN_MESA_M" in ik, "el fix de mesa clara está servido")
chk(b"_RE_TORSO_MESA" in ik, "la guardia universal con el SIGNO corregido (fase 328) está servida")
chk("3.17.0-XR1" not in sw, "sin rastro del sello viejo")

print("4) catálogo v2 en CDN")
cat = json.loads(get("assets/avatares/catalogo_avatares.json"))
ids = [a["id"] for a in cat["avatares"]]
chk(cat.get("version") == 2, f"catalogo version={cat.get('version')}")
chk(len(ids) == 10, f"10 avatares: {','.join(ids)}")
chk(all(a["miniatura"] for a in cat["avatares"]), "10 miniaturas apuntando a fichero")
precio_ok = {a["id"]: a["precio"] for a in cat["avatares"]} == {
    "maquina": 0, "basico": 1000, "female": 1000, "clown": 3000, "wizard": 3000,
    "forajido": 3000, "zombi": 3000, "astro": 3000, "elonmusk": 3000, "trump": 3000}
chk(precio_ok, "precios del dueño (0/1000/1000/3000×7)")

print("5) GLBs ×10 en CDN (tamaño al byte)")
for glb, tam in TAMANOS.items():
    d = get(f"assets/avatares/{glb}.glb", binario=True)
    chk(len(d) == tam, f"{glb}.glb {len(d):,} B == {tam:,} B")
print("   miniaturas nuevas:")
for m in ("avt_forajido.png", "avt_zombi.png"):
    d = get(f"assets/avatares/mini/{m}", binario=True)
    chk(len(d) > 0, f"mini/{m} {len(d):,} B")

print("6) portada index.html")
idx = get("index.html")
chk("V3.19.5-F332" in idx, "badge V3.19.5-F332 en portada")

print("RESULTADO:", "CDN 6/6 TODO OK" if ok else "CON FALLOS")
sys.exit(0 if ok else 1)
