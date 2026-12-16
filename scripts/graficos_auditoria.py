#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""graficos_auditoria.py — 2 gráficas del informe de auditoría (14-dic-2026).
Datos reales medidos hoy: du public/ y git show --shortstat de las fases."""
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

plt.rcParams["axes.unicode_minus"] = False
OUT = "/tmp/charts_auditoria"
os.makedirs(OUT, exist_ok=True)

ACCENT = "#1B6B7A"   # DM-1 table accent (darkened, apto para página blanca)
GREY = "#B0B0B0"
TEXT = "#333333"
GRID = "#E0E0E0"

# ── Gráfica 1: peso del contenido desplegable (du -sm public/, hoy) ──
cats = ["assets (audio, avatares,\nexternos, ui)", "championships\n(4 mundos)",
        "resto (juego, vendor,\npáginas)"]
vals = [135, 133, 19.3]
fig, ax = plt.subplots(figsize=(10, 5.5))
bars = ax.barh(cats[::-1], vals[::-1], color=[GREY, GREY, ACCENT],
               height=0.55, edgecolor="white")
for b, v in zip(bars, vals[::-1]):
    ax.text(b.get_width() + 3, b.get_y() + b.get_height() / 2,
            f"{v:g} MB", va="center", fontsize=11, color=TEXT)
ax.set_xlabel("MB", fontsize=11, color=TEXT)
ax.set_title("Peso del contenido desplegable de public/ · 287,3 MB totales",
             fontsize=14, pad=15, color=TEXT)
ax.spines[["top", "right"]].set_visible(False)
ax.grid(axis="x", alpha=0.3, color=GRID)
ax.set_xlim(0, 165)
fig.savefig(f"{OUT}/peso_public.png", dpi=200, bbox_inches="tight",
            pad_inches=0.1, facecolor="white")
plt.close(fig)

# ── Gráfica 2: líneas añadidas por fase (git show --shortstat) ──
fases = ["281\nFX7", "282\nFX8", "283\nFX9", "284\nTEL1", "285\nTEL2",
         "286\nconsola", "287\nAV3"]
ins = [451, 477, 447, 1096, 910, 599, 26874]
colors = [GREY] * 6 + [ACCENT]
fig, ax = plt.subplots(figsize=(10, 6))
bars = ax.bar(fases, ins, color=colors, width=0.6, edgecolor="white")
for b, v in zip(bars, ins):
    ax.text(b.get_x() + b.get_width() / 2, b.get_height() + max(ins) * 0.015,
            f"{v:,}".replace(",", "."), ha="center", va="bottom",
            fontsize=10, color=TEXT)
ax.set_ylabel("líneas añadidas (insertions)", fontsize=11, color=TEXT)
ax.set_title("Líneas añadidas por fase · commits 6ca1dc54…a50929c8",
             fontsize=14, pad=15, color=TEXT)
ax.spines[["top", "right"]].set_visible(False)
ax.grid(axis="y", alpha=0.3, color=GRID)
fig.savefig(f"{OUT}/lineas_fase.png", dpi=200, bbox_inches="tight",
            pad_inches=0.1, facecolor="white")
plt.close(fig)

# ── verificación ──
from PIL import Image
for n in ("peso_public.png", "lineas_fase.png"):
    p = f"{OUT}/{n}"
    im = Image.open(p).convert("L")
    h = im.histogram()
    ratio = 1 - h[255] / sum(h)
    print(n, im.size, "non-white", round(ratio, 3))
print("OK")
