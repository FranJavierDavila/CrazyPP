#!/usr/bin/env python3
"""AVT5 · verificación CDN al dígito del deploy 3.19.28-POC6 (fase 335, salas
de campeonato + voz completa del rival + arranque sin crash).
Espera al rebuild de GitHub Pages (reintentos) y comprueba:
 1) PAGES-VERSION.txt (version/fuente_commit/game_sha256)
 2) game.html byte-exacto vs golden local 0e4a6725…
 3) sw.js CACHE crazypp-v3.19.7-F334-voz1
 3b) modules/avatar_ik.js byte-exacto (el cuerpo del rival, SHELL del SW)
 4) catalogo_avatares.json v2 con 10 avatares (elonmusk/trump + miniaturas forajido/zombi)
 5) GLBs de los 10 avatares (200 + tamaño exacto)
 6) index.html portada con sello V3.19.7-F334
 7) VOZ del rival: cableado risa/enfado en los 3 champs + assets al byte
 8) GANA1: sección GANANCIAS + topeActivo() servidos al dígito
 9) CLUB1: el club real del dueño montado como escenario social del Hall
"""
import hashlib, json, subprocess, sys, time

BASE = "https://franjavierdavila.github.io/CrazyPP/"
GOLDEN = "07e436747ba0137af35b37d1cdb075234399004fe5f41142e09d0dfff8b180c0"
GOLDEN_IK = "089ac54b4d4e3eaf36b792c82b7b9869e4667d1d583ca71d014091f0893abf84"   # RISA3 tocó avatar_ik (guardia anti-interpenetración 9c4b7ac1) — re-fijado al sha real del árbol en MAGIA3
TAMANOS = {  # recomprimidos por la Ola 2 del VR-quest (-86.5 %)
    "maquina": 1082280, "basico": 562212, "b_female": 652452, "clown": 584692,
    "wizard": 1113776, "forajido": 847184, "zombi": 1346816, "astro": 668284,
    "elonmusk": 1142660, "trump": 524340,
}
TAM_ENFADO = {  # fase 334 + 335 · enfados por campeonato (al byte)
    "locura": 48526, "magia": 54377, "oeste": 40167,
    "estacion_orbital": 37616,  # vozFiles con sufijo _astro (F335)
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
        if "3.19.28-POC6" in pv:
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
chk(campos.get("version") == "3.19.28-POC6", f"version={campos.get('version')}")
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
chk(campos.get("game_sha256", "").startswith(GOLDEN), f"game_sha256={campos.get('game_sha256','')[:12]}…")

print("2) game.html byte-exacto vs golden")
gh = get("game.html", binario=True)
s = hashlib.sha256(gh).hexdigest()
g_html = gh.decode("utf-8", "replace")
chk(s == GOLDEN, f"sha256 {s[:12]}… == golden {GOLDEN[:12]}… ({len(gh):,} B)")
chk(b"3.19.28-POC6" in gh, "sello 3.19.28-POC6 dentro del game.html servido")
chk("avGlb && avGlb.atado && avGlb.root && avGlb.root.visible" in g_html,
    "FIX-BOOT1 (null-guard del arranque, fin del kick al hall) está servido")
chk("F335 · FIX-HALL2" in g_html,
    "FIX-HALL2 (start roto → enterHall honesto) está servido")
chk("texGen++;   /* F335 · FIX-HALL3" in g_html,
    "FIX-HALL3 (texGen del dirty-check en el room del campeonato) está servido")
chk("F332 · FIX-ARB1" in g_html, "el FIX-ARB1 (revocación del toque cancelado) está servido")
chk("ppxr_trail_v1') === '1'" in g_html, "la estela OPT-IN (default OFF) está servida")
chk("let _ppPesoBolaId = 'ittf'" in g_html, "el peso de la bola NACE en REALISTA ITTF (F333)")
chk("avGlb.sys.ajustaFadeMundial" in g_html, "la calibración del fundido AVFADE-v3 está servida")

print("3) sw.js CACHE")
sw = get("sw.js")
chk("const CACHE = 'crazypp-v3.19.28-POC6'" in sw, "CACHE crazypp-v3.19.28-POC6")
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
chk("V3.19.28-POC6" in idx, "badge V3.19.28-POC6 en portada")

print("7) VOZ del rival (fase 334+335): cableado + assets al byte")
CABLE = {
    "locura": ["angry: A('enfado.mp3')"],
    "magia": ["_playEnfado", "ignoraMute"],
    "oeste": ["_playEnfado", "_playLaugh(0.75, true)"],
    "estacion_orbital": ["F335 · AUD335: la VOZ del ASTRO (risa/enfado)", "suena SIEMPRE"],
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

print("8) GANA1 · economía de ganancias")
chk("const DESBLOQUEADORES_GANANCIAS = [" in g_html,
    "tabla DESBLOQUEADORES_GANANCIAS en c02 (data-driven)")
chk("topeActivo()" in g_html, "topeActivo() en GameStats (el único número)")
chk("this.topeActivo() - (E.total | 0)" in g_html,
    "cobra() recorta contra el tope ACTIVO")
chk("this._ganPurgaBoosts(hoy)" in g_html,
    "la rueda diaria de cobra() purga potenciadores caducados")
chk("gana: 'ganancia'" in g_html,
    "la sección GANANCIAS está montada en la tienda")
chk("tienda_t_gana:" in g_html, "i18n ES del título GANANCIAS")
chk("gan_compra_ok:" in g_html, "i18n del mensaje de compra")
chk("desbloqueos: { perm: [], boosts: [] }" in g_html,
    "estado de desbloqueos en GameStats")
chk("_gananciaAplica(def)" in g_html,
    "_gananciaAplica aplica el desbloqueador comprado")
chk("tienda_gana" in g_html, "la página tienda_gana está cableada")

print("9) CLUB1 · escenario social del Hall")
chk("window.__PP_CLUB_TUNE" in g_html,
    "kill-switch __PP_CLUB_TUNE en el monolito")
chk("'assets/club/CLUB.glb'" in g_html,
    "carga del CLUB.glb por el cauce AAA-7 en createHall")
chk("prepareBakedArenaScene(gltf.scene" in g_html,
    "sanear de la arena con prepareBakedArenaScene")
chk("g.userData.clubCargado = true" in g_html,
    "el hallGroup expone clubCargado")
chk("userData.clubCargado ? 'club' : hvTgt.id" in g_html,
    "env «club» en enterHall (con fallback a la variante)")
chk("club:             { bg: 0x1b1d21" in g_html,
    "preset IBL «club» en ARENA_IBL_PRESETS (valores vivos CLUB2.8/CHAMP-MAP1 — el 0x1b1610 del CLUB1 original quedó atrás, deriva preexistente documentada)")


print("10) RISA1 · puntoperdido + sello al dígito")
r10 = get("assets/puntoperdido.mp3", binario=True)
chk(r10 and len(r10) == 43008, "puntoperdido.mp3 en el CDN (43,008 B byte-exacto del dueño)")
chk(b"puntoPerdido" in gh, "puntoPerdido() dentro del game.html servido")
ae = get("modules/audio_engine.js", binario=True)
chk(ae and b"puntoPerdido" in ae, "audio_engine servido lleva puntoPerdido()")
sk = get("championships/sdk/champ_sdk.js", binario=True)
chk(sk and b"bufCtx" in sk, "champ_sdk servido lleva el guard RISA1 de ctx (bufCtx)")
mg = get("championships/magia/index.js", binario=True)
chk(mg and b"_lastLaugh = 0" in mg, "magia servida lleva el sello RISA1 de la risa del punto")
oe = get("championships/oeste/index.js", binario=True)
chk(oe and b"_playLaugh(0.75, true)" in oe, "oeste servido lleva la risa del punto siempre audible")
chk("crazypp-v3.19.28-POC6" in sw, "CACHE crazypp-v3.19.28-POC6 al dígito RISA1")


print("11) MAGIA3 · LA PÓCIMA al dígito")
mg = get("championships/magia/index.js", binario=True)
chk(mg and b"class PocimaMagia" in mg, "magia servida lleva la clase PocimaMagia (MAGIA3)")
chk(mg and b"assets/pocima/" in mg, "magia servida precarga assets/pocima/")
chk(mg and b"_generaReceta" in mg, "magia servida lleva la receta de 12 unidades")
man = get("championships/magia/manifest.json", binario=True)
chk(man and b'"version": 41' in man, "manifest de magia en v41 (MAGIA3)")
chk(man and b"totalIng" in man and b"12" in man, "manifest receta totalIng 12")
for f, sz in [("caldero_magico.glb", 640980), ("mesa_madera.glb", 711696), ("barita_magica.glb", 941912)]:
    g3 = get("championships/magia/assets/pocima/" + f, binario=True)
    chk(g3 and len(g3) == sz, f + " en el CDN byte-exacto (" + str(sz) + " B)")
i3 = get("championships/magia/assets/pocima/i3.png", binario=True)
chk(i3 and len(i3) == 66242, "i3.png de la pócima en el CDN (66,242 B)")
chk("crazypp-v3.19.28-POC6" in sw, "CACHE crazypp-v3.19.28-POC6 al dígito MAGIA3")


print("12) MAGIA3B · los 12 detalles del casco al dígito")
mg = get("championships/magia/index.js", binario=True)
chk(mg and b"MAGIA3b" in mg, "magia servida lleva el parche MAGIA3b")
chk(mg and b"sinSalaPrevia" in mg, "sala previa oculta (mapa/rival/vórtice) MAGIA3b")
chk(mg and b"_muerta" in mg, "zona muerta de la mesa real oculta MAGIA3b")
chk(mg and b"_texCristal" in mg, "cristales del frasco roto MAGIA3b")
chk(mg and b"benchZ" in mg, "bote sobre la mesa de madera (benchZ) MAGIA3b")
man = get("championships/magia/manifest.json", binario=True)
chk(man and b'"benchTopY": 0.8' in man, "manifest receta benchTopY 0.8 (MAGIA3b)")
chk(man and b'"spawnDelay": 0.35' in man, "manifest receta spawnDelay 0.35 (reciclaje rápido MAGIA3b)")
chk("crazypp-v3.19.28-POC6" in sw, "CACHE crazypp-v3.19.28-POC6 al dígito MAGIA3B")


print("13) POC3 · ronda 3 del casco al dígito")
mg = get("championships/magia/index.js", binario=True)
chk(mg and b"POC3" in mg, "magia servida lleva el parche POC3")
chk(mg and b"_wandSparks" in mg, "VFX del disparo AAA (cometa+anillo+chispas) POC3")
chk(mg and b"_mountRay" in mg, "rayo por el EJE de la garra POC3")
chk(mg and b"cronoMesh" not in mg, "SIN crono duplicado (POC4 lo retira por orden del dueño)")
chk(mg and b"banda(0, 0, 190, 384" in mg, "fundido del mural por BANDAS (fondo.png visible) POC3")
man = get("championships/magia/manifest.json", binario=True)
chk(man and b'"benchZ": -0.52' in man, "manifest receta benchZ -0.52 (mesa ~30 cm POC3)")
chk(man and b'"calderoZ": -1.45' in man, "manifest receta calderoZ -1.45 (POC3)")
chk(man and b'"flightArc": 1.35' in man, "manifest receta flightArc 1.35 (parábola grande POC3)")
chk("crazypp-v3.19.28-POC6" in sw, "CACHE crazypp-v3.19.28-POC6 al dígito POC3")


print("15) POC6 · ronda 6 del casco al dígito")
mg = get("championships/magia/index.js", binario=True)
chk(mg and b"POC6" in mg, "magia servida lleva el parche POC6")
chk(mg and b"this._wizY = 1.07 + LIFT" in mg, "conjunto wizard+recetario SUBIDO (línea roja) POC6")
chk(mg and b"_billboardJar" in mg, "frascos e ingredientes SIEMPRE de frente POC6")
chk(mg and b"cx - 31, 136, 62, 34" in mg, "números x/N ENCIMA de cada cuadrado POC6")
chk(mg and b"_slotPos" in mg, "ingrediente cazado vuela a SU HUECO del recetario POC6")
chk(mg and b"_celebraIng" in mg, "completado = TAPADO + copias al caldero con estela POC6")
chk(mg and b"_sacudida" in mg, "SACUDIDA del caldero POC6")
chk(mg and b"_duelStart" in mg and b"_vorticeOn" in mg, "DUELO DE MAGIA: furia + vórtice energia.png POC6")
chk(mg and b"_robaIngrediente" in mg and b"_violetaStep" in mg, "pantalla violeta + ROBO de ingrediente con animación POC6")
chk(mg and b"duelProb" in mg, "66/33 de enfado tunable POC6")
man = get("championships/magia/manifest.json", binario=True)
chk(man and b'"version": 41' in man, "manifest de magia en v41 (POC6)")
chk(man and b'"wizLiftY": 0.9' in man, "manifest receta wizLiftY 0.90 (subida del conjunto POC6)")
chk(man and b'"flightT": 0.85' in man, "manifest receta flightT 0.85 (ritmo POC6)")
chk(man and b'"spawnDelay": 0.08' in man, "manifest receta spawnDelay 0.08 (cadencia POC6)")
chk(man and b'"duelProb": 0.66' in man, "manifest receta duelProb 0.66 (POC6)")
am = get("championships/magia/assets/pocima/amenaza.png", binario=True)
en = get("championships/magia/assets/pocima/energia.png", binario=True)
mal = get("championships/magia/assets/pocima/maldicion.png", binario=True)
chk(am and en and mal and am[:4] == b"\x89PNG" and en[:4] == b"\x89PNG" and mal[:4] == b"\x89PNG", "assets del duelo servidos (amenaza · energia · maldicion) POC6")
chk("crazypp-v3.19.28-POC6" in sw.decode("utf-8", "ignore"), "CACHE crazypp-v3.19.28-POC6 al dígito POC6")

print("RESULTADO:", "CDN TODO OK (3.19.28-POC6)" if ok else "CON FALLOS")
sys.exit(0 if ok else 1)
