#!/usr/bin/env python3
"""Verificacion en vivo del despliegue 3.11.60-PREAUD."""
import hashlib
import sys
import time
import urllib.request

BASE = "https://franjavierdavila.github.io/CrazyPP/"
RAIZ = "/tmp/preaud-deploy"
ESPERA_SELLO = "version=3.11.60-PREAUD"
GAME_SHA = "0b8e76546fa7befafa24c8e5484f8d5b3d600da02beb25e2779c643a53c87f71"
MODS = ["physics_engine.js", "audio_engine.js", "net_engine.js", "avatar_ik.js"]


def get(url, raw=True):
    req = urllib.request.Request(url + ("&" if "?" in url else "?") + "nocache=%d" % time.time())
    with urllib.request.urlopen(req, timeout=60) as r:
        d = r.read()
        return d if raw else d.decode("utf-8", "replace")


def main():
    # 1) esperar el build de Pages
    print("esperando build de Pages (sello %s)..." % ESPERA_SELLO, flush=True)
    pv = ""
    deadline = time.time() + 12 * 60
    while time.time() < deadline:
        try:
            pv = get(BASE + "PAGES-VERSION.txt", raw=False)
        except Exception as e:
            print("  pv:", str(e)[:80], flush=True)
        if ESPERA_SELLO in pv:
            break
        time.sleep(25)
    else:
        print("FALLO: el build no mostro el sello nuevo en 12 min")
        sys.exit(1)
    print("PAGES-VERSION.txt OK:", pv.strip().replace("\n", " · ")[:150], flush=True)

    fallos = []

    # 2) game.html byte-exacto contra el arbol parcheado
    g = get(BASE + "game.html")
    sha = hashlib.sha256(g).hexdigest()
    local = open(f"{RAIZ}/game.html", "rb").read()
    ok_g = sha == GAME_SHA and g == local
    print(f"game.html {len(g):,} B sha {'OK' if ok_g else 'MISMATCH ' + sha}", flush=True)
    if not ok_g:
        fallos.append("game.html")

    # 3) bancos de voz en ugc/ == bytes del banco viejo (R258)
    for b in ["voz_es.json", "voz_en.json"]:
        live = get(BASE + "ugc/audio/" + b)
        ref = open(f"{RAIZ}/assets/audio/" + b, "rb").read()
        ok = live == ref
        print(f"ugc/audio/{b} {len(live):,} B {'== banco viejo OK' if ok else 'MISMATCH'}", flush=True)
        if not ok:
            fallos.append(b)
        viejo = get(BASE + "assets/audio/" + b)
        print(f"  (ruta vieja assets/audio/{b}: {len(viejo):,} B sigue disponible)", flush=True)

    # 4) motores en ugc/mods/ == bytes R258
    for m in MODS:
        live = get(BASE + "ugc/mods/" + m)
        ref = open(f"{RAIZ}/modules/" + m, "rb").read()
        ok = live == ref
        print(f"ugc/mods/{m} {len(live):,} B {'== R258 OK' if ok else 'MISMATCH'}", flush=True)
        if not ok:
            fallos.append(m)

    # 5) sw.js con cache nueva
    sw = get(BASE + "sw.js", raw=False)
    ok_s = "crazypp-v3.11.60-PREAUD" in sw and "./ugc/mods/" in sw
    print(f"sw.js cache nueva + SHELL ugc/mods {'OK' if ok_s else 'MISMATCH'}", flush=True)
    if not ok_s:
        fallos.append("sw.js")

    print("VEREDICTO:", "PASS - produccion = 3.11.60-PREAUD blindada" if not fallos else f"FAIL {fallos}")
    sys.exit(0 if not fallos else 1)


if __name__ == "__main__":
    main()
