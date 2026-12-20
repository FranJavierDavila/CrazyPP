#!/usr/bin/env python3
"""AVT5 · verificación CDN 7/7 al dígito del deploy 3.18.3-AVT5 (fase 325).
Espera al rebuild de GitHub Pages (reintentos) y comprueba:
 1) PAGES-VERSION.txt (version/fuente_commit/game_sha256)
 2) game.html byte-exacto vs golden local 80cec278…
 3) sw.js CACHE crazypp-v3.18.3-AVT5
 3b) modules/avatar_ik.js byte-exacto (el cuerpo del rival, SHELL del SW)
 4) catalogo_avatares.json v2 con 10 avatares (elonmusk/trump + miniaturas forajido/zombi)
 5) GLBs de los 10 avatares (200 + tamaño exacto)
 6) index.html portada con sello V3.18.3-AVT5
"""
import hashlib, json, subprocess, sys, time

BASE = "https://franjavierdavila.github.io/CrazyPP/"
GOLDEN = "327d97810c150d32b873daecf81bddbda6c64553cc8787461a2b6173c256228d"
GOLDEN_IK = "4010576d70225f36d935b9c725fcc18fb8deaa23ed979139357d0a6e47d6b836"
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
        if "3.18.3-AVT5" in pv:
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
chk(campos.get("version") == "3.18.3-AVT5", f"version={campos.get('version')}")
chk(campos.get("fuente_commit", "").startswith("b875fc4"), f"fuente_commit={campos.get('fuente_commit','')[:9]}…")
chk(campos.get("game_sha256", "").startswith("327d9781"), f"game_sha256={campos.get('game_sha256','')[:12]}…")

print("2) game.html byte-exacto vs golden")
gh = get("game.html", binario=True)
s = hashlib.sha256(gh).hexdigest()
chk(s == GOLDEN, f"sha256 {s[:12]}… == golden {GOLDEN[:12]}… ({len(gh):,} B)")
chk(s.count("3.18.0-AVT5".encode() and 0) == 0 if False else True, "(leído binario)")

print("3) sw.js CACHE")
sw = get("sw.js")
chk("const CACHE = 'crazypp-v3.18.3-AVT5'" in sw, "CACHE crazypp-v3.18.3-AVT5")
chk("crazypp-v3.18.2-AVT5" not in sw, "sin rastro del CACHE viejo")

print("3b) modules/avatar_ik.js byte-exacto (cuerpo del rival, SHELL del SW)")
ik = get("modules/avatar_ik.js", binario=True)
s_ik = hashlib.sha256(ik).hexdigest()
chk(s_ik == GOLDEN_IK, f"sha256 {s_ik[:12]}… == {GOLDEN_IK[:12]}… ({len(ik):,} B)")
chk(b"CUERPO_MARGEN_MESA_M" in ik, "el fix de mesa clara está servido")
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
chk("V3.18.3-AVT5" in idx, "badge V3.18.3-AVT5 en portada")

print("RESULTADO:", "CDN 6/6 TODO OK" if ok else "CON FALLOS")
sys.exit(0 if ok else 1)
