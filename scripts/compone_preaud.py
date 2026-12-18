#!/usr/bin/env python3
"""Compone el despliegue 3.11.60-PREAUD sobre el arbol R258 desplegado.

Base: /tmp/preaud-deploy (clon del branch pages, snapshot R258 pre-audios).
Parche anti-cache de casco:
  · El SW viejo (INT8) del casco sirve 'modules/*.js' y 'assets/audio/voz_*.json'
    CACHE-FIRST con ignoreSearch -> aunque la pagina sea nueva, el casco mete
    banco de voz nuevo y motores viejos de INT8 (chimera: audios nuevos +
    bloqueo). Reubicamos esos 6 ficheros a rutas ugc/ que NINGUN SW tiene en
    su cache (clave nueva -> primera peticion va SIEMPRE a la red).
  · Sello de version visible 3.11.35-R258 -> 3.11.60-PREAUD (imposible confundir).
  · sw.js: nombre de cache nuevo + SHELL apuntando a las rutas nuevas.
  · PAGES-VERSION.txt nuevo (el actualizador auto de INT8 lo lee network-first
    y disparara el overlay ACTUALIZANDO -> convergencia garantizada).
"""
import hashlib
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone

RAIZ = "/tmp/preaud-deploy"
VIEJO_SELLO = "3.11.35-R258"
NUEVO_SELLO = "3.11.60-PREAUD"
MODS = ["physics_engine.js", "audio_engine.js", "net_engine.js", "avatar_ik.js"]
BANCOS = ["voz_es.json", "voz_en.json"]


def sha256(ruta):
    with open(ruta, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    # 0) comprobaciones previas: los conteos DEBEN cuadrar o se aborta
    game = open(f"{RAIZ}/game.html", encoding="utf-8").read()
    sw = open(f"{RAIZ}/sw.js", encoding="utf-8").read()
    esperados = {
        "src=\"modules/": 4,
        "'assets/audio/voz_es.json'": 1,
        "'assets/audio/voz_en.json'": 1,
        VIEJO_SELLO: 2,
    }
    for pat, n in esperados.items():
        real = game.count(pat)
        if real != n:
            print(f"ABORTA: game.html contiene {real}x {pat!r} (esperado {n})")
            sys.exit(1)
    if sw.count("const CACHE = 'crazypp-v" + VIEJO_SELLO + "'") != 1:
        print("ABORTA: sello de CACHE inesperado en sw.js")
        sys.exit(1)
    if sw.count("'./modules/") != 4:
        print("ABORTA: SHELL de sw.js inesperado")
        sys.exit(1)

    # 1) copias byte-exactas a las rutas ugc/ (claves de cache nuevas)
    shutil.copytree(f"{RAIZ}/modules", f"{RAIZ}/ugc/mods", dirs_exist_ok=True)
    shutil.copytree(f"{RAIZ}/assets/audio", f"{RAIZ}/ugc/audio", dirs_exist_ok=True)

    # 2) parcheo de game.html
    nuevo = game.replace('src="modules/', 'src="ugc/mods/')
    nuevo = nuevo.replace("'assets/audio/voz_es.json'", "'ugc/audio/voz_es.json'")
    nuevo = nuevo.replace("'assets/audio/voz_en.json'", "'ugc/audio/voz_en.json'")
    nuevo = nuevo.replace(VIEJO_SELLO, NUEVO_SELLO)
    assert nuevo.count('src="ugc/mods/') == 4, "tags de modulos no parcheados"
    assert nuevo.count("'ugc/audio/voz_es.json'") == 1
    assert nuevo.count("'ugc/audio/voz_en.json'") == 1
    assert nuevo.count(VIEJO_SELLO) == 0, "queda algun sello viejo"
    assert nuevo.count(NUEVO_SELLO) == 2
    with open(f"{RAIZ}/game.html", "w", encoding="utf-8") as f:
        f.write(nuevo)

    # 3) parcheo de sw.js (nombre de cache + SHELL)
    sw_nuevo = sw.replace("const CACHE = 'crazypp-v" + VIEJO_SELLO + "'",
                          "const CACHE = 'crazypp-v" + NUEVO_SELLO + "'")
    for m in MODS:
        sw_nuevo = sw_nuevo.replace(f"'./modules/{m}'", f"'./ugc/mods/{m}'")
    assert sw_nuevo.count("'./modules/") == 0, "queda SHELL viejo"
    assert sw_nuevo.count("'./ugc/mods/") == 4
    with open(f"{RAIZ}/sw.js", "w", encoding="utf-8") as f:
        f.write(sw_nuevo)

    # 4) PAGES-VERSION.txt (nuevo sello, lo lee el actualizador de INT8)
    gsha = sha256(f"{RAIZ}/game.html")
    ahora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
    pv = (
        f"version={NUEVO_SELLO}\n"
        "fuente_commit=386e2f7527804df94f10202df88f6b30d63372b2 (R258 pre-audios)\n"
        f"game_sha256={gsha}\n"
        "parche=banco de voz y 4 motores reubicados a ugc/ (clave de cache nueva + red-primero en todo SW) · anti-caché de casco INT8\n"
        f"fecha={ahora}\n"
    )
    with open(f"{RAIZ}/PAGES-VERSION.txt", "w", encoding="utf-8") as f:
        f.write(pv)

    # 5) resumen
    print("SELLO:", NUEVO_SELLO)
    print("game.html sha256:", gsha)
    print("cambios:", {
        "tags_modulos": 4, "banco_es": 1, "banco_en": 1,
        "sellos": 2, "sw_cache": 1, "sw_shell": 4,
    })
    print("rutas nuevas (deben existir):")
    for m in MODS:
        print("  ugc/mods/" + m)
    for b in BANCOS:
        print("  ugc/audio/" + b)
    print("PAGES-VERSION.txt escrito")


if __name__ == "__main__":
    main()
