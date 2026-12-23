#!/usr/bin/env python3
"""AVT5 · verificación CDN al dígito del deploy 3.19.8-F335 (fase 335, salas
de campeonato + voz completa del rival + arranque sin crash).
Espera al rebuild de GitHub Pages (reintentos) y comprueba:
 1) PAGES-VERSION.txt (version/fuente_commit/game_sha256)
 2) game.html byte-exacto vs golden local dc3924bc…
 3) sw.js CACHE crazypp-v3.19.7-F334-voz1
 3b) modules/avatar_ik.js byte-exacto (el cuerpo del rival, SHELL del SW)
 4) catalogo_avatares.json v2 con 10 avatares (elonmusk/trump + miniaturas forajido/zombi)
 5) GLBs de los 10 avatares (200 + tamaño exacto)
 6) index.html portada con sello V3.19.7-F334
 7) VOZ del rival: cableado risa/enfado en los 3 champs + assets al byte
"""
import hashlib, json, subprocess, sys, time

BASE = "https://franjavierdavila.github.io/CrazyPP/"
GOLDEN = "bed5dfcbc174206673d22dfe9e85ab0a9dc7957ab71b37c598fe1026f2fce27d"
GOLDEN_IK = "c514fae0ddeebde20b67bc08c84b96e9a81af2b9dee49bb4284f28f71092d977"
TAMANOS = {  # recomprimidos por la Ola 2 del VR-quest (-86.5 %)
    "maquina": 1082280, "basico": 562212, "b_female": 652452, "clown": 584692,
    "wizard": 1113776, "forajido": 847184, "zombi": 1346816, "astro": 668284,
    "elonmusk": 1142660, "trump": 524340,
}
TAM_ENFADO = {  # fase 334 + 335 · enfados por campeonato (al byte)
    "locura": 48526, "magia": 54377, "oeste": 40167,
    "halloween": 59393, "valle_neon": 50198,
}
TAM_RISA_NUEVA = {  # fase 335 · risa nueva de ZETA-7 (al byte)
    "valle_neon": 69424,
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
        if "3.19.8-F335" in pv:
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
chk(campos.get("version") == "3.19.8-F335", f"version={campos.get('version')}")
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
chk(campos.get("game_sha256", "").startswith("bed5dfcb"), f"game_sha256={campos.get('game_sha256','')[:12]}…")

print("2) game.html byte-exacto vs golden")
gh = get("game.html", binario=True)
s = hashlib.sha256(gh).hexdigest()
chk(s == GOLDEN, f"sha256 {s[:12]}… == golden {GOLDEN[:12]}… ({len(gh):,} B)")
chk(b"3.19.8-F335" in gh, "sello 3.19.8-F335 dentro del game.html servido")
chk("avGlb && avGlb.atado && avGlb.root && avGlb.root.visible" in gh.decode("utf-8", "replace"),
    "FIX-BOOT1 (null-guard del arranque, fin del kick al hall) está servido")
chk("F335 · FIX-HALL2" in gh.decode("utf-8", "replace"),
    "FIX-HALL2 (start roto → enterHall honesto) está servido")
chk("texGen++;   /* F335 · FIX-HALL3" in gh.decode("utf-8", "replace"),
    "FIX-HALL3 (texGen del dirty-check en el room del campeonato) está servido")
g_html = gh.decode("utf-8", "replace")
chk("F332 · FIX-ARB1" in g_html, "el FIX-ARB1 (revocación del toque cancelado) está servido")
chk("ppxr_trail_v1') === '1'" in g_html, "la estela OPT-IN (default OFF) está servida")
chk("let _ppPesoBolaId = 'ittf'" in g_html, "el peso de la bola NACE en REALISTA ITTF (F333)")
chk("avGlb.sys.ajustaFadeMundial" in g_html, "la calibración del fundido AVFADE-v3 está servida")

print("3) sw.js CACHE")
sw = get("sw.js")
chk("const CACHE = 'crazypp-v3.19.8-F335-voz2'" in sw, "CACHE crazypp-v3.19.8-F335-voz2")
chk("crazypp-v3.19.6-F333" not in sw, "sin rastro del CACHE viejo")

print("3b) modules/avatar_ik.js byte-exacto (cuerpo del rival, SHELL del SW)")
ik = get("modules/avatar_ik.js", binario=True)
s_ik = hashlib.sha256(ik).hexdigest()
chk(s_ik == GOLDEN_IK, f"sha256 {s_ik[:12]}… == {GOLDEN_IK[:12]}… ({len(ik):,} B)")
chk(b"CUERPO_MARGEN_MESA_M" in ik, "el fix de mesa clara está servido")
chk(b"_RE_TORSO_MESA" in ik, "la guardia universal con el SIGNO corregido (fase 328) está servida")
chk(b"vPpWorldY" in ik, "el fundido AVFADE-v3 en ALTURA MUNDIAL está servido")
chk(b"smoothstep(ppFadeY0, ppFadeY1, vPpWorldY)" in ik, "el degradado alfa malla→vacío está servido")
chk("3.19.6-F333" not in sw, "sin rastro del sello viejo")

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
chk("V3.19.8-F335" in idx, "badge V3.19.8-F335 en portada")

print("7) VOZ del rival (fase 334+335): cableado + assets al byte")
CABLE = {
    "locura": ["angry: A('enfado.mp3')"],
    "magia": ["_playEnfado", "ignoraMute"],
    "oeste": ["_playEnfado", "_playLaugh(0.75)"],
    "estacion_orbital": ["F335 · AUD335: la VOZ del ASTRO"],
    "halloween": ["F335: el zombi ESTRENA enfado", "angry: 'angry'"],
    "valle_neon": ["F335 · AUD335 · LA VOZ DE ZETA-7"],
}
ASSETS_VOZ = {  # (enfado, risa) por campeonato — el astro lleva SU nombre
    "locura": ("enfado.mp3", "risas.mp3"),
    "magia": ("enfado.mp3", "risas.mp3"),
    "oeste": ("enfado.mp3", "risas.mp3"),
    "estacion_orbital": ("enfado_astro.mp3", "risa_astro.mp3"),
    "halloween": ("enfado.mp3", "risas.mp3"),
    "valle_neon": ("enfado.mp3", "risas.mp3"),
}
TAM_ASTRO = {"enfado_astro.mp3": 37616, "risa_astro.mp3": 81408}
for champ, claves in CABLE.items():
    mod = get(f"championships/{champ}/index.js")
    for cv in claves:
        chk(cv in mod, f"{champ}/index.js sirve «{cv}»")
    enf_nom, ris_nom = ASSETS_VOZ[champ]
    enf = get(f"championships/{champ}/assets/{enf_nom}", binario=True)
    esperado = TAM_ASTRO.get(enf_nom, TAM_ENFADO.get(champ))
    chk(len(enf) == esperado,
        f"{champ}/{enf_nom} {len(enf):,} B == {esperado:,} B")
    ris = get(f"championships/{champ}/assets/{ris_nom}", binario=True)
    if champ in TAM_RISA_NUEVA:
        chk(len(ris) == TAM_RISA_NUEVA[champ],
            f"{champ}/{ris_nom} {len(ris):,} B == {TAM_RISA_NUEVA[champ]:,} B")
    else:
        chk(len(ris) > 0, f"{champ}/{ris_nom} {len(ris):,} B")

print("RESULTADO:", "CDN TODO OK (3.19.8-F335)" if ok else "CON FALLOS")
sys.exit(0 if ok else 1)
