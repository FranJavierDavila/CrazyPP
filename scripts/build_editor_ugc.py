#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_editor_ugc.py — Monta public/ugc/index.html desde las fuentes modulares
de scripts/editor_ugc_src/ (restauración del build r85 + mejoras r-HERR).

Montaje: plantilla.html con los marcadores __CSS__ / __CUERPO__ / __APP__.
Sanity de llaves ({} y () balanceadas en app.js, recuento aproximado) y
anti-secretos (ghp_/cfut_/cpp- + \\.clave) en los tres fuentes antes de escribir.

Uso:
    python3 scripts/build_editor_ugc.py            # monta y escribe
    python3 scripts/build_editor_ugc.py --check    # sólo verifica, no escribe
Salida: 0 OK / 1 fallo. Con --check imprime el diff de tamaño servido vs nuevo.
"""
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RAIZ, "scripts", "editor_ugc_src")
DEST = os.path.join(RAIZ, "public", "ugc", "index.html")

PATRON_SECRETO = re.compile(r"ghp_[A-Za-z0-9]{20,}|cfut_[A-Za-z0-9]{20,}|cpp-[A-Za-z0-9_]{20,}|\.clave")


def lee(nombre):
    with open(os.path.join(SRC, nombre), "r", encoding="utf-8") as f:
        return f.read()


def balance(texto, a, b):
    """Recuento simple de delimitadores fuera de strings/char simples."""
    n = 0
    en_cad = None
    esc = False
    for ch in texto:
        if esc:
            esc = False
            continue
        if ch == "\\":
            esc = True
            continue
        if en_cad:
            if ch == en_cad:
                en_cad = None
            continue
        if ch in ("'", '"', "`"):
            en_cad = ch
        elif ch == a:
            n += 1
        elif ch == b:
            n -= 1
            if n < 0:
                return n
    return n


def montar():
    plant = lee("plantilla.html")
    css = lee("estilo.css")
    cuerpo = lee("cuerpo.html")
    app = lee("app.js")
    for nom, txt in (("estilo.css", css), ("cuerpo.html", cuerpo), ("app.js", app)):
        m = PATRON_SECRETO.search(txt)
        if m:
            fallo("%s parece contener un secreto (%s…)" % (nom, m.group(0)[:8]))
        if "__" + nom.split(".")[0].upper() + "__" in txt:
            fallo("%s contiene su propio marcador de montaje" % nom)
    if balance(app, "{", "}") != 0:
        fallo("app.js con llaves desbalanceadas")
    if balance(app, "(", ")") != 0:
        fallo("app.js con paréntesis desbalanceados")
    for marcador, sust, nom in (("/* __CSS__ */", css, "estilo.css"),
                                ("<!-- __CUERPO__ -->", cuerpo, "cuerpo.html"),
                                ("/* __APP__ */", app, "app.js")):
        if marcador not in plant:
            # respaldo: marcador simple (sin el envoltorio de comentario)
            simple = marcador.replace("/* ", "").replace(" */", "").replace("<!-- ", "").replace(" -->", "")
            if simple not in plant:
                fallo("plantilla.html sin marcador %s" % marcador)
            plant = plant.replace(simple, sust)
        else:
            plant = plant.replace(marcador, sust)
    return plant


def fallo(msg):
    print("✗ " + msg)
    sys.exit(1)


def main():
    check = "--check" in sys.argv
    html = montar()
    actual = ""
    if os.path.isfile(DEST):
        with open(DEST, "r", encoding="utf-8") as f:
            actual = f.read()
    if html == actual:
        print("✓ public/ugc/index.html ya está sincronizado con las fuentes (%d B)" % len(html.encode("utf-8")))
        return
    print("· nuevo montaje: %d B (servido: %s B)" % (
        len(html.encode("utf-8")),
        len(actual.encode("utf-8")) if actual else "—"))
    if check:
        print("· --check: no se escribe (hay diferencias)")
        sys.exit(1)
    os.makedirs(os.path.dirname(DEST), exist_ok=True)
    with open(DEST, "w", encoding="utf-8") as f:
        f.write(html)
    print("✓ public/ugc/index.html montado desde scripts/editor_ugc_src/ (%d B)" % len(html.encode("utf-8")))


if __name__ == "__main__":
    main()
