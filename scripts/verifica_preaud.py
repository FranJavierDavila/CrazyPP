#!/usr/bin/env python3
"""Verificacion forense: que generacion de audios sirve produccion (pages).

Compara los bancos de voz EN VIVO contra los blobs git de:
  - 5c9b5a9c (R258b, fuente del despliegue actual, pre-audios)
  - d2200a7  (VOZ2, audios nuevos del tutorial: 31 clips ES/EN reemplazados)
  - 6581eae  (INT8, ultimo INT desplegado el 12-10 20:56)
y contra los sellos del snapshot R258 (game.html sha256 / sw.js sha1).
"""
import hashlib
import json
import subprocess
import sys
import urllib.request

BASE = "https://franjavierdavila.github.io/CrazyPP/"
REPO = "/home/z/my-project/prod-repo"
PATHS = ["public/assets/audio/voz_es.json", "public/assets/audio/voz_en.json"]
COMMITS = {
    "R258b": "5c9b5a9c72a0e58f80288e819d06dc233ec6ab96",
    "VOZ2": "d2200a7",
    "INT8": "6581eae",
}
EXPECT_GAME_SHA256 = "170cbe9ce922ed20c5ce93706b451a52286cbbee0be0f5735e62b8a5ec1c63c2"
EXPECT_SW_SHA1 = "fbbbe1b10cb6348065393b5155ad6cfa441803a3"


def md5(b):
    return hashlib.md5(b).hexdigest()[:12]


def git_blob(commit, path):
    r = subprocess.run(["git", "-C", REPO, "cat-file", "blob", f"{commit}:{path}"],
                       capture_output=True)
    if r.returncode != 0:
        return None
    return r.stdout


def get(url):
    req = urllib.request.Request(url + ("&" if "?" in url else "?") + "nocache=1")
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def main():
    print("=" * 74)
    print("1) BLOBS GIT por commit (tamanio y md5 de cada banco de voz)")
    blobs = {}
    for tag, sha in COMMITS.items():
        blobs[tag] = {}
        for p in PATHS:
            data = git_blob(sha, p)
            if data is None:
                blobs[tag][p] = None
                print(f"  {tag:6s} {p.split('/')[-1]:12s} NO EXISTE")
            else:
                blobs[tag][p] = data
                print(f"  {tag:6s} {p.split('/')[-1]:12s} {len(data):>10,} B  md5 {md5(data)}")

    print("=" * 74)
    print("2) SERVIDO EN VIVO (github.io)")
    live = {}
    for p in PATHS:
        name = p.split("/")[-1]
        try:
            data = get(BASE + "assets/audio/" + name)
        except Exception as e:
            print(f"  {name}: ERROR {e}")
            sys.exit(1)
        live[name] = data
        print(f"  {name:12s} {len(data):>10,} B  md5 {md5(data)}")

    print("=" * 74)
    print("3) IGUALDAD en vivo <-> blobs")
    for p in PATHS:
        name = p.split("/")[-1]
        for tag in COMMITS:
            d = blobs[tag][p]
            if d is None:
                continue
            igual = md5(d) == md5(live[name])
            marca = {True: "== IGUAL", False: "!= distinto"}[igual]
            print(f"  {name} vs {tag:6s}: {marca}")
    print("  -- clave: en vivo debe ser IGUAL a R258b y DISTINTO a VOZ2/INT8 --")

    print("=" * 74)
    print("4) CLIPS DEL TUTORIAL: R258b vs VOZ2 (cuantos cambiaron)")
    veredicto = []
    viejo_es = json.loads(blobs["R258b"]["public/assets/audio/voz_es.json"])
    nuevo_es = json.loads(blobs["VOZ2"]["public/assets/audio/voz_es.json"])
    ks_v, ks_n = set(viejo_es), set(nuevo_es)
    print(f"  claves R258b ES: {len(ks_v)}  |  claves VOZ2 ES: {len(ks_n)}")
    altas = sorted(ks_n - ks_v)
    bajas = sorted(ks_v - ks_n)
    if altas:
        print(f"  ALTAS en VOZ2: {altas}")
    if bajas:
        print(f"  BAJAS en VOZ2: {bajas}")
    camb = sorted(k for k in (ks_v & ks_n) if viejo_es[k] != nuevo_es[k])
    tut = [k for k in camb if "tut" in k]
    print(f"  clips con contenido DISTINTO: {len(camb)}  (de ellos tutorial: {len(tut)})")
    print(f"  claves tutorial cambiadas: {tut[:20]}{' ...' if len(tut) > 20 else ''}")
    veredicto.append(len(camb) >= 30)

    # y el en vivo, cuales de esas claves tienen: toma vieja o toma nueva?
    vivo_es = json.loads(live["voz_es.json"])
    mismos_viejo = sum(1 for k in camb if vivo_es.get(k) == viejo_es[k])
    mismos_nuevo = sum(1 for k in camb if vivo_es.get(k) == nuevo_es[k])
    print(f"  en vivo: {mismos_viejo}/{len(camb)} clips IGUALES al banco VIEJO (R258b), "
          f"{mismos_nuevo}/{len(camb)} IGUALES al banco NUEVO (VOZ2)")

    print("=" * 74)
    print("5) SELLOS del snapshot en vivo")
    raw = get(BASE + "game.html")
    sha_g = hashlib.sha256(raw).hexdigest()
    ok_g = sha_g == EXPECT_GAME_SHA256
    print(f"  game.html {len(raw):,} B sha256 {'OK' if ok_g else 'MISMATCH ' + sha_g}")
    raw = get(BASE + "sw.js")
    sha_s = hashlib.sha1(raw).hexdigest()
    ok_s = sha_s == EXPECT_SW_SHA1
    print(f"  sw.js     {len(raw):,} B sha1   {'OK' if ok_s else 'MISMATCH ' + sha_s}")
    veredicto += [ok_g, ok_s]

    print("=" * 74)
    ok_global = (
        md5(live["voz_es.json"]) == md5(blobs["R258b"]["public/assets/audio/voz_es.json"])
        and md5(live["voz_en.json"]) == md5(blobs["R258b"]["public/assets/audio/voz_en.json"])
        and md5(live["voz_es.json"]) != md5(blobs["VOZ2"]["public/assets/audio/voz_es.json"])
        and ok_g and ok_s and mismos_nuevo == 0
    )
    print("VEREDICTO GLOBAL:", end=" ")
    if ok_global:
        print("PRODUCCION SIRVE EL BANCO ANTIGUO (pre-audios VOZ2) BYTE-EXACTO")
    else:
        print("FALLO - produccion NO coincide con el snapshot pre-audios")
    sys.exit(0 if ok_global else 1)


if __name__ == "__main__":
    main()
