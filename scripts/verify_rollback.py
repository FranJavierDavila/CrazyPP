#!/usr/bin/env python3
"""Verifica en vivo que pages sirve el snapshot 3.11.35-R258 (rollback pre-audios)."""
import base64
import hashlib
import json
import subprocess
import sys
import time
import urllib.request

BASE = "https://franjavierdavila.github.io/CrazyPP/"
TOKEN = "[REDACTED:github_token]"
EXPECT_PV_VERSION = "version=3.11.35-R258"
EXPECT_GAME_SHA256 = "170cbe9ce922ed20c5ce93706b451a52286cbbee0be0f5735e62b8a5ec1c63c2"
EXPECT_VOZ_ES = 1214629
EXPECT_VOZ_EN = 1117853
SW_BLOB = "fbbbe1b10cb6348065393b5155ad6cfa441803a3"


def get(url, raw=False, headers=None):
    req = urllib.request.Request(url)
    if headers:
        for k, v in headers.items():
            req.add_header(k, v)
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
        if raw:
            return data, dict(r.headers)
        return data.decode("utf-8", "replace")


def swjs_reference():
    req = urllib.request.Request(
        f"https://api.github.com/repos/FranJavierDavila/CrazyPP/git/blobs/{SW_BLOB}")
    req.add_header("Authorization", f"Bearer {TOKEN}")
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.loads(r.read().decode())
    return base64.b64decode(d["content"])


def main():
    ref_sw = swjs_reference()
    print(f"referencia sw.js R258: {len(ref_sw)} bytes", flush=True)

    # 1) esperar a que el build de Pages publique R258
    deadline = time.time() + 15 * 60
    pv = ""
    while time.time() < deadline:
        try:
            pv = get(BASE + "PAGES-VERSION.txt")
        except Exception as e:
            print("  pv fetch:", e, flush=True)
        if EXPECT_PV_VERSION in pv:
            break
        head = " ".join(pv.split("\n")[:1])
        print(f"  [{time.strftime('%H:%M:%S')}] pages sirve: {head[:80]}", flush=True)
        time.sleep(25)
    else:
        print("FALLO: PAGES-VERSION.txt nunca mostro R258 en 15 min")
        sys.exit(1)

    print("PAGES-VERSION.txt == R258 OK", flush=True)
    print(pv.strip(), flush=True)

    # 2) game.html sha256
    raw, hdrs = get(BASE + "game.html", raw=True)
    sha = hashlib.sha256(raw).hexdigest()
    ok_game = sha == EXPECT_GAME_SHA256
    print(f"game.html: {len(raw)} B sha256 {'OK' if ok_game else 'MISMATCH: ' + sha}", flush=True)

    # 3) sw.js byte-exacto contra el blob R258
    raw_sw, _ = get(BASE + "sw.js", raw=True)
    ok_sw = raw_sw == ref_sw
    print(f"sw.js: {len(raw_sw)} B {'byte-exacto OK' if ok_sw else 'MISMATCH'}", flush=True)

    # 4) banco de voz antiguo (pre-audios)
    ok_es = ok_en = False
    try:
        _, h_es = get(BASE + "assets/audio/voz_es.json", raw=True)
        _, h_en = get(BASE + "assets/audio/voz_en.json", raw=True)
        n_es = int(h_es.get("Content-Length", 0))
        n_en = int(h_en.get("Content-Length", 0))
        ok_es = n_es == EXPECT_VOZ_ES
        ok_en = n_en == EXPECT_VOZ_EN
        print(f"voz_es.json: {n_es} B (esperado {EXPECT_VOZ_ES}) {'OK' if ok_es else 'MISMATCH'}", flush=True)
        print(f"voz_en.json: {n_en} B (esperado {EXPECT_VOZ_EN}) {'OK' if ok_en else 'MISMATCH'}", flush=True)
    except Exception as e:
        print("voz fetch:", e, flush=True)

    # 5) ref pages sigue en el snapshot objetivo
    req = urllib.request.Request(
        "https://api.github.com/repos/FranJavierDavila/CrazyPP/git/refs/heads/pages")
    req.add_header("Authorization", f"Bearer {TOKEN}")
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.loads(r.read().decode())
    ref_ok = d["object"]["sha"] == "386e2f7527804df94f10202df88f6b30d63372b2"
    print(f"ref pages: {d['object']['sha'][:12]} {'OK' if ref_ok else 'MOVIDA POR OTRA SESION!'}", flush=True)

    verdict = all([ok_game, ok_sw, ok_es, ok_en, ref_ok])
    print("VEREDICTO:", "PASS - produccion = 3.11.35-R258 (pre-audios)" if verdict else "FAIL", flush=True)
    sys.exit(0 if verdict else 1)


if __name__ == "__main__":
    main()
