#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
catalogo_champs.py — GESTOR DE CATÁLOGO DE CAMPEONATOS (r-CH1, fase 313).
Funciona 100% OFFLINE (solo stdlib): trabaja sobre el índice championships.json
y los manifest.json de cada carpeta — no necesita servidor ni despliegue.

Uso:
    python3 scripts/catalogo_champs.py lista                       # tabla del catálogo
    python3 scripts/catalogo_champs.py añade <id>                  # entra en el índice
    python3 scripts/catalogo_champs.py quita <id>                  # sale del índice
    python3 scripts/catalogo_champs.py estado <id> <estado>        # ciclo de vida
    python3 scripts/catalogo_champs.py ventana <id> --desde MM-DD --hasta MM-DD
    python3 scripts/catalogo_champs.py ventana <id> --quita        # siempre activo

Notas:
  · 'MM-DD' = ventana RECURRENTE cada año (temporadas: halloween 10-01→11-03);
    'YYYY-MM-DD' = ABSOLUTA (evento puntual). Extremos inclusivos; giro de año
    permitido (10-01→01-06 = octubre a enero).
  · estado: borrador | validacion | listo | publicado | desactivado.
    Solo 'publicado' sale en el menú; fuera de ventana TAMPOCO (y ?champ=<id>
    sigue abriéndolo para previsualizar).
  · quita NO borra la carpeta: solo la saca del índice (el campeonato deja de
    cargarse; para eliminar de verdad: rm -rf public/championships/<id>).
  · Cada cambio sube la versión del manifest/índice y deja nota en notes.
  · Tras cambiar un manifest: python3 scripts/qa_plantilla.py public/championships/<id>
"""
import argparse
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDICE = os.path.join(RAIZ, "public", "championships", "championships.json")
CARPETAS = os.path.join(RAIZ, "public", "championships")
ESTADOS_VIDA = ("borrador", "validacion", "listo", "publicado", "desactivado")
PATRON_FECHA = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$|^(\d{2})-(\d{2})$")


def fallo(msg):
    print("✗ " + msg)
    sys.exit(1)


def lee_json(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return json.load(f)


def escribe_json(ruta, dato):
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(dato, f, ensure_ascii=False, indent=1)


def ids_indice(reg):
    return [e["id"] if isinstance(e, dict) else e for e in reg.get("championships", [])]


def carpeta_de(cid):
    return os.path.join(CARPETAS, cid)


def manifest_de(cid):
    return os.path.join(carpeta_de(cid), "manifest.json")


def nota(man, texto):
    man.setdefault("notes", []).append(texto)
    man["version"] = int(man.get("version", 1)) + 1


def cmd_lista():
    reg = lee_json(INDICE)
    print("CATÁLOGO DE CAMPEONATOS (índice v%s · %d entradas) · %s" % (
        reg.get("version", 0), len(reg.get("championships", [])),
        reg.get("generado", "")[:60]))
    for raw in reg.get("championships", []):
        cid = raw["id"] if isinstance(raw, dict) else raw
        eager = " [eager]" if isinstance(raw, dict) and raw.get("eager") else ""
        mp = manifest_de(cid)
        if not os.path.isfile(mp):
            print("  %-18s%s · SIN CARPETA (manifest ausente — no se integra)" % (cid, eager))
            continue
        man = lee_json(mp)
        vent = man.get("ventana") or {}
        ventana = "%s→%s" % (vent.get("desde", "?"), vent.get("hasta", "?")) if vent else "siempre activo"
        print("  %-18s%s · v%-3s · %-10s · ventana %s · %s" % (
            cid, eager, man.get("version", "?"), man.get("estado", "?"),
            ventana, (man.get("title") or {}).get("es", "")[:36]))


def cmd_anade(cid):
    if not re.match(r"^[a-z0-9_-]{2,24}$", cid):
        fallo("id '%s' no cumple ^[a-z0-9_-]{2,24}$" % cid)
    if not os.path.isfile(manifest_de(cid)):
        fallo("no existe %s (crea el campeonato primero: gen_campeonato.py o EL TALLER UGC)" % manifest_de(cid))
    reg = lee_json(INDICE)
    if cid in ids_indice(reg):
        fallo("'%s' ya está en el índice (nada que añadir)" % cid)
    reg["championships"].append(cid)
    reg["version"] = int(reg.get("version", 0)) + 1
    reg["generado"] = "catálogo gestionado con catalogo_champs.py (añade %s)" % cid
    escribe_json(INDICE, reg)
    man = lee_json(manifest_de(cid))
    print("✓ '%s' añadido al índice (v%s) · estado del manifest: %s%s" % (
        cid, reg["version"], man.get("estado", "publicado"),
        " · NO sale en el menú hasta 'publicado'" if man.get("estado") != "publicado" else ""))
    print("  · recuerda: python3 scripts/qa_plantilla.py %s" % carpeta_de(cid))


def cmd_quita(cid):
    reg = lee_json(INDICE)
    antes = len(reg["championships"])
    reg["championships"] = [
        e for e in reg["championships"]
        if (e["id"] if isinstance(e, dict) else e) != cid
    ]
    if len(reg["championships"]) == antes:
        fallo("'%s' no está en el índice" % cid)
    reg["version"] = int(reg.get("version", 0)) + 1
    reg["generado"] = "catálogo gestionado con catalogo_champs.py (quita %s)" % cid
    escribe_json(INDICE, reg)
    print("✓ '%s' quitado del índice (v%s) — el juego deja de cargarlo" % (cid, reg["version"]))
    if os.path.isdir(carpeta_de(cid)):
        print("  · la carpeta %s queda en el disco (archivada; elimínala si no la quieres)" % carpeta_de(cid))


def cmd_estado(cid, nuevo):
    if nuevo not in ESTADOS_VIDA:
        fallo("estado '%s' fuera del ciclo: %s" % (nuevo, " | ".join(ESTADOS_VIDA)))
    if not os.path.isfile(manifest_de(cid)):
        fallo("no existe %s" % manifest_de(cid))
    man = lee_json(manifest_de(cid))
    antes = man.get("estado", "publicado")
    nota(man, "estado %s → %s (catalogo_champs.py)" % (antes, nuevo))
    man["estado"] = nuevo
    escribe_json(manifest_de(cid), man)
    extra = ""
    if nuevo == "publicado" and man.get("ventana"):
        extra = " · OJO: tiene ventana %s→%s (fuera de fechas no sale en el menú)" % (
            man["ventana"].get("desde"), man["ventana"].get("hasta"))
    print("✓ %s: estado %s → %s (v%s)%s" % (cid, antes, nuevo, man["version"], extra))


def valida_fecha(s, etiqueta):
    m = PATRON_FECHA.match(s.strip())
    if not m:
        fallo("%s '%s' no cumple MM-DD o YYYY-MM-DD" % (etiqueta, s))
    mes = int(m.group(2) or m.group(4)); dia = int(m.group(3) or m.group(5))
    if not (1 <= mes <= 12 and 1 <= dia <= 31):
        fallo("%s '%s' fuera de rango (mes 1-12, día 1-31)" % (etiqueta, s))
    return s.strip()


def cmd_ventana(cid, desde, hasta, quita):
    if not os.path.isfile(manifest_de(cid)):
        fallo("no existe %s" % manifest_de(cid))
    man = lee_json(manifest_de(cid))
    if quita:
        if "ventana" not in man:
            fallo("'%s' no tiene ventana (ya está siempre activo)" % cid)
        nota(man, "ventana quitada — siempre activo (catalogo_champs.py)")
        man.pop("ventana", None)
        escribe_json(manifest_de(cid), man)
        print("✓ %s: ventana quitada — siempre activo (v%s)" % (cid, man["version"]))
        return
    if not desde or not hasta:
        fallo("ventana necesita --desde y --hasta (o --quita para quitarla)")
    d = valida_fecha(desde, "desde"); h = valida_fecha(hasta, "hasta")
    nota(man, "ventana de activación %s → %s (catalogo_champs.py; anual si MM-DD, absoluta si YYYY-MM-DD)" % (d, h))
    man["ventana"] = {"desde": d, "hasta": h}
    escribe_json(manifest_de(cid), man)
    tipo = "recurrente anual" if (len(d) == 5 or len(h) == 5) else "absoluta"
    print("✓ %s: ventana %s %s → %s (v%s)" % (cid, tipo, d, h, man["version"]))
    print("  · fuera de esas fechas NO sale en el menú; ?champ=%s lo abre igualmente" % cid)
    print("  · recuerda: python3 scripts/qa_plantilla.py %s" % carpeta_de(cid))


def main():
    ap = argparse.ArgumentParser(description="Gestor offline del catálogo de campeonatos")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("lista")
    p_a = sub.add_parser("añade"); p_a.add_argument("id")
    p_q = sub.add_parser("quita"); p_q.add_argument("id")
    p_e = sub.add_parser("estado"); p_e.add_argument("id"); p_e.add_argument("estado")
    p_v = sub.add_parser("ventana"); p_v.add_argument("id")
    p_v.add_argument("--desde", default=""); p_v.add_argument("--hasta", default="")
    p_v.add_argument("--quita", action="store_true")
    a = ap.parse_args()
    if a.cmd == "lista":
        cmd_lista()
    elif a.cmd == "añade":
        cmd_anade(a.id)
    elif a.cmd == "quita":
        cmd_quita(a.id)
    elif a.cmd == "estado":
        cmd_estado(a.id, a.estado)
    elif a.cmd == "ventana":
        cmd_ventana(a.id, a.desde, a.hasta, a.quita)


if __name__ == "__main__":
    main()
