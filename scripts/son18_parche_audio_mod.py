#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
son18_parche_audio_mod.py — SON18 · Modulación física de la síntesis de
audio procedural (SIN muestras, SIN red) en el juego estático.

Qué hace (patrón del repo: ANCLAS ×1 verificadas, el desvío ABORTA):
  1. public/game.html:
     · objeto AUDIO_MOD (palancas vivas) tras CONFIG_AUDIO + hook
       window.__PP_AUDIO_MOD (kill-switch EN CALIENTE enabled = 0).
     · helper _amMods() antes de processEvents: payload REUTILIZADO
       (cero asignaciones por impacto) con spin/vOut leídos de la bola
       viva y perfMax (Máxima Fluidez).
     · case 'paddle': pegada real max(vRel, vOut) + payload (con
       enabled = 0 el call es el legado EXACTO).
     · case 'net' y tableEdge: payload como argumento opcional.
  2. src/game/modules/audio_engine.js (FUENTE) y su espejo
     public/modules/audio_engine.js (copia byte a byte):
     · _playReal gana offInt (intensidad del filtrado por punto dulce;
       1 = FEEL2 exacto, identidad IEEE).
     · paddle: capa de cepillado _brushLayer (band-pass 2.5–6 kHz,
       15–35 ms, |spin| ≥ spinThresh, proporcional al giro) y síntesis
       sin muestra con filtro/decay por offC.
     · tableEdge: edgeWood (tick seco 18 ms + rate × jitter determinista).
     · net: netSplit (cinta = chasquido 8–18 ms tenso; tela = sordo
       escalado por energía s²) + jitter determinista ±pitchJitter.
     · _amJitter: LCG determinista (sin Math.random en el impacto).

NO toca physics_engine.js (cmp ×3 queda intacto) ni los fragmentos
00_head…07_tail. Sello de versión SIN bump (módulo de presentación).

Uso: python3 scripts/son18_parche_audio_mod.py
"""
import os
import shutil
import hashlib
import sys

RAIZ = os.environ.get('CPP_RAIZ') or '/home/z/my-project'
GAME = os.path.join(RAIZ, 'public', 'game.html')
AUD_SRC = os.path.join(RAIZ, 'src', 'game', 'modules', 'audio_engine.js')
AUD_PUB = os.path.join(RAIZ, 'public', 'modules', 'audio_engine.js')


def aplica(texto, cambios, fichero):
    """Aplica (viejo, nuevo) verificando que el ancla aparece EXACTAMENTE ×1."""
    for viejo, nuevo in cambios:
        n = texto.count(viejo)
        if n != 1:
            sys.exit(f'✗ [{fichero}] ancla esperada ×1, encontrada ×{n}: '
                     f'{viejo[:70]!r}…')
        texto = texto.replace(viejo, nuevo)
    return texto


sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()

# ------------------------------------------------------------------ game.html
texto = open(GAME, encoding='utf-8').read()
sha_game_antes = sha(GAME)

CAMBIOS_GAME = [
    # (1) AUDIO_MOD tras el cierre de CONFIG_AUDIO (fila suelo única)
    ("    suelo: { nivel: 0.42, piso: 0.05, tonoMin: 0.86, tonoMax: 1.18 },\n"
     "  },\n"
     "};\n",
     "    suelo: { nivel: 0.42, piso: 0.05, tonoMin: 0.86, tonoMax: 1.18 },\n"
     "  },\n"
     "};\n"
     "\n"
     "/* SON18 · AUDIO_MOD — MODULACIÓN FÍSICA DE LA SÍNTESIS DE AUDIO\n"
     " * (encargo del dueño: más realismo acústico SIN muestras ni descargas\n"
     " * de red, sobre la síntesis procedural existente). Palancas VIVAS en\n"
     " * window.__PP_AUDIO_MOD (misma referencia al objeto): enabled = 0 EN\n"
     " * CALIENTE restaura el sonido procedural legado AL INSTANTE (sin\n"
     " * rebuild — los caminos nuevos guardan con el flag y el legado queda\n"
     " * byte a byte). En Máxima Fluidez (perf.ffr 'max') las capas extra se\n"
     " * saltan: impactos secos y directos, sin reverberaciones ni nodos\n"
     " * largos. Los guards SON17 existentes (pala 35 ms · mesa 60 ms) se\n"
     " * REUTILIZAN — nada nuevo en el camino caliente.\n"
     " * · brushMix    0..1   peso de la capa de cepillado (|spin|) en pala\n"
     " * · spinThresh  rad/s  umbral de |spin| para el cepillado (20)\n"
     " * · offCFilter  0..1   intensidad del filtrado/decay por punto dulce\n"
     " * · edgeWood    0..1   carácter seco/hueco del canto de mesa\n"
     " * · netSplit    0..1   separación tímbrica cinta (chasquido) vs tela\n"
     " * · pitchJitter 0..    micro-variación determinista ±0.04 por disparo */\n"
     "const AUDIO_MOD = {\n"
     "  enabled: 1,\n"
     "  brushMix: 0.55,\n"
     "  spinThresh: 20,\n"
     "  offCFilter: 1,\n"
     "  edgeWood: 0.75,\n"
     "  netSplit: 0.8,\n"
     "  pitchJitter: 0.04,\n"
     "};\n"
     "try { window.__PP_AUDIO_MOD = AUDIO_MOD; } catch (eAM18) { /* */ }\n"),

    # (2) helper _amMods antes de processEvents
    ("  processEvents(events) {",
     "  /* SON18 · payload REUTILIZADO para la capa de modulación de audio\n"
     "   * (cero asignaciones por impacto: UN objeto pre-creado y mutado en\n"
     "   * cada evento). Los datos físicos del golpe se leen del ESTADO VIVO\n"
     "   * de la bola (el evento del motor no lleva spin/Jn y el motor NO se\n"
     "   * toca: cmp ×3 intacto · 0 re-anclajes). */\n"
     "  _amMods() {\n"
     "    if (!this._amPayload) {\n"
     "      this._amPayload = { on: 0, spin: 0, vOut: 0, perfMax: 0, am: null };\n"
     "    }\n"
     "    const p = this._amPayload;\n"
     "    const AM = (typeof window !== 'undefined') ? window.__PP_AUDIO_MOD : null;\n"
     "    if (!AM || AM.enabled !== 1) { p.on = 0; p.am = null; return p; }\n"
     "    p.on = 1;\n"
     "    p.am = AM;\n"
     "    p.spin = (this.ball && this.ball.spin) ?\n"
     "      Math.hypot(this.ball.spin.x, this.ball.spin.y, this.ball.spin.z) : 0;\n"
     "    p.vOut = (this.ball && this.ball.vel) ? this.ball.vel.length() : 0;\n"
     "    p.perfMax = !!(this.perf && this.perf.ffr === 'max');\n"
     "    return p;\n"
     "  }\n"
     "\n"
     "  processEvents(events) {"),

    # (3) case 'paddle' · pegada real max(vRel, vOut) + payload
    ("            this.audio.paddle(pan, Math.min(1, e.speed / 9), e.offC || 0, e.speed || 0);",
     "            // SON18 · pegada real = max(vRel, vOut) y payload de\n"
     "            // modulación (spin/offC/perfMax) — con enabled = 0 el\n"
     "            // call es el legado EXACTO de siempre.\n"
     "            const pMod = this._amMods();\n"
     "            if (pMod.on) {\n"
     "              this.audio.paddle(pan, Math.min(1, Math.max(e.speed, pMod.vOut) / 9),\n"
     "                e.offC || 0, e.speed || 0, pMod);\n"
     "            } else {\n"
     "              this.audio.paddle(pan, Math.min(1, e.speed / 9), e.offC || 0, e.speed || 0);\n"
     "            }"),

    # (4) case 'net' · payload como argumento opcional (el módulo guarda)
    ("          this.audio.net(pan, Math.min(1, spN / 5),\n"
     "            spN < 1.2 ? Math.max(tangR, 0.65) : tangR);",
     "          this.audio.net(pan, Math.min(1, spN / 5),\n"
     "            spN < 1.2 ? Math.max(tangR, 0.65) : tangR, this._amMods());"),

    # (5) tableEdge · payload como argumento opcional
    ("              this.audio.tableEdge(pan, Math.min(1, 0.45 + e.speed / 8), nxM, nzM);",
     "              this.audio.tableEdge(pan, Math.min(1, 0.45 + e.speed / 8), nxM, nzM,\n"
     "                this._amMods());"),
]

texto = aplica(texto, CAMBIOS_GAME, 'game.html')
open(GAME, 'w', encoding='utf-8', newline='').write(texto)
print(f'· game.html parcheado: {sha_game_antes[:12]}… → {sha(GAME)[:12]}…')

# --------------------------------------------------------------- audio_engine
texto = open(AUD_SRC, encoding='utf-8').read()
sha_aud_antes = sha(AUD_SRC)

CAMBIOS_AUD = [
    # (1) _playReal gana offInt (1 = FEEL2 exacto · identidad IEEE)
    ("  _playReal(nombre, pan, gain, rate, offC = 0) {",
     "  _playReal(nombre, pan, gain, rate, offC = 0, offInt = 1) {"),
    ("        filt.frequency.value = 11000 - 9100 * (off * off);",
     "        filt.frequency.value = 11000 - 9100 * (off * off) * Math.max(0, Math.min(1, offInt));"),

    # (2) paddle: payload + cepillado + síntesis por offC
    ("  paddle(pan, strength, offC = 0, speed = 0) {",
     "  paddle(pan, strength, offC = 0, speed = 0, pm = null) {"),
    ("    if (this._playReal('pala', pan, P.nivel * s, rate, offC)) return;\n"
     "    this.playNoise(0.05, 1400, 1.2, 0.55 * s, pan);\n"
     "    this.playOsc(190 - 40 * s, 110, 0.09, 'triangle', 0.5 * s, pan);\n"
     "  }",
     "    // SON18 · MODULACIÓN FÍSICA del golpe (sin muestras, sin red):\n"
     "    // pm = payload vivo del consumidor (game.html processEvents, objeto\n"
     "    // REUTILIZADO — cero asignaciones por impacto) con { on, spin,\n"
     "    // vOut, perfMax, am }. AM null / enabled = 0 ⇒ camino LEGADO byte a\n"
     "    // byte (kill-switch instantáneo sin rebuild).\n"
     "    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;\n"
     "    const offInt = AM ? Math.max(0, Math.min(1, AM.offCFilter)) : 1;\n"
     "    if (this._playReal('pala', pan, P.nivel * s, rate, offC, offInt)) {\n"
     "      if (AM) this._brushLayer(pan, pm, off, s);\n"
     "      return;\n"
     "    }\n"
     "    if (!AM) {\n"
     "      this.playNoise(0.05, 1400, 1.2, 0.55 * s, pan);\n"
     "      this.playOsc(190 - 40 * s, 110, 0.09, 'triangle', 0.5 * s, pan);\n"
     "      return;\n"
     "    }\n"
     "    // SON18 · síntesis sin muestra: filtro/decay por punto dulce\n"
     "    // (offCFilter: centro limpio — canto/mango seco y apagado) y tono\n"
     "    // con jitter determinista anti-ametralladora.\n"
     "    const jS = this._amJitter(AM);\n"
     "    const dOff = off * offInt;\n"
     "    this.playNoise(0.05 - 0.015 * dOff, 1400 * (1 - 0.30 * dOff) * jS, 1.2,\n"
     "      0.55 * s, pan);\n"
     "    this.playOsc((190 - 40 * s) * jS, 110, 0.09 - 0.02 * dOff, 'triangle',\n"
     "      0.5 * s, pan);\n"
     "    this._brushLayer(pan, pm, off, s);\n"
     "  }"),

    # (3) _brushLayer + _amJitter tras _woodCrack (antes de tableBounce)
    ("      osc.start(t); osc.stop(t + 0.022);\n"
     "    } catch { /* el audio NUNCA rompe el bucle del juego */ }\n"
     "  }\n"
     "  tableBounce(pan, strength, normX = 0, normZ = 0) {",
     "      osc.start(t); osc.stop(t + 0.022);\n"
     "    } catch { /* el audio NUNCA rompe el bucle del juego */ }\n"
     "  }\n"
     "  /* SON18 · MICRO-CAPA DE CEPILLADO (spin) del golpe de pala: ruido\n"
     "   * band-pass 2.5–6 kHz de 15–35 ms cuando |spin| ≥ spinThresh,\n"
     "   * proporcional al giro aplicado y atenuado por el punto dulce\n"
     "   * (offCFilter: el canto roza más seco). REUTILIZA this.noiseBuffer\n"
     "   * (cero asignaciones por disparo: sólo los nodos one-shot de siempre)\n"
     "   * y se salta en Máxima Fluidez (impactos secos y directos). */\n"
     "  _brushLayer(pan, pm, off, s) {\n"
     "    try {\n"
     "      const AM = pm.am;\n"
     "      if (pm.perfMax) return;\n"
     "      const spin = Number.isFinite(pm.spin) ? pm.spin : 0;\n"
     "      const th = Number.isFinite(AM.spinThresh) ? Math.max(0, AM.spinThresh) : 20;\n"
     "      if (spin < th) return;\n"
     "      const w = Math.min(1, (spin - th) / 30);   // saturación a +30 rad/s\n"
     "      const mix = Math.max(0, Math.min(1, AM.brushMix));\n"
     "      const offF = Math.max(0, Math.min(1, AM.offCFilter));\n"
     "      const g = 0.20 * mix * w * (1 - 0.35 * off * offF);\n"
     "      if (g < 0.008) return;\n"
     "      const jit = this._amJitter(AM);\n"
     "      const f0 = (2500 + 3500 * w) * jit;        // 2.5–6 kHz ± jitter\n"
     "      const dur = 0.035 - 0.020 * w;             // 35 → 15 ms (más giro = menos)\n"
     "      this.playNoise(dur, f0, 3.5, g, pan, 'bandpass');\n"
     "    } catch { /* el audio NUNCA rompe el bucle del juego */ }\n"
     "  }\n"
     "  /* SON18 · jitter DETERMINISTA y ACOTADO ±pitchJitter (LCG con semilla\n"
     "   * fija por sesión — el mismo tren de disparos produce la misma\n"
     "   * variación; nada de Math.random en el camino de impacto). */\n"
     "  _amJitter(AM) {\n"
     "    this._amSeed = ((this._amSeed || 0x9E3779B9) * 1664525 + 1013904223) >>> 0;\n"
     "    const j = ((this._amSeed >>> 8) & 0xffff) / 65535;   // [0, 1]\n"
     "    const p = Math.max(0, Math.min(0.12, (AM && AM.pitchJitter) || 0));\n"
     "    return 1 - p + 2 * p * j;                            // [1−p, 1+p]\n"
     "  }\n"
     "  tableBounce(pan, strength, normX = 0, normZ = 0) {"),

    # (4) tableEdge: edgeWood (seco/hueco + jitter propio)
    ("  tableEdge(pan, strength, normX = 0, normZ = 0) {\n"
     "    const P = CONFIG_AUDIO.sfx.canto;   // r59: la fila MANDA\n"
     "    const s = Math.max(P.piso, Math.min(1, strength));\n"
     "    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;\n"
     "    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;\n"
     "    const cuerpo = 0.88 + 0.2 * Math.max(nx, nz);\n"
     "    if (this._playReal('canto', pan, P.nivel * s,\n"
     "        this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo)) return;\n"
     "    this.tableBounce(pan, s, normX, normZ);\n"
     "  }",
     "  tableEdge(pan, strength, normX = 0, normZ = 0, pm = null) {\n"
     "    const P = CONFIG_AUDIO.sfx.canto;   // r59: la fila MANDA\n"
     "    const s = Math.max(P.piso, Math.min(1, strength));\n"
     "    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;\n"
     "    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;\n"
     "    const cuerpo = 0.88 + 0.2 * Math.max(nx, nz);\n"
     "    // SON18 · edgeWood: el canto SE RECONOCE SIN MIRAR — más hueco y\n"
     "    // agudo (rate × jitter determinista propio) y más SECO (tick de\n"
     "    // ataque 18 ms band-pass alto). pm absent / enabled = 0 ⇒ jit = 1\n"
     "    // y ew = 0: el camino es el legado byte a byte (×1 IEEE identidad).\n"
     "    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;\n"
     "    const ew = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.edgeWood)) : 0;\n"
     "    const jit = AM ? this._amJitter(AM) : 1;\n"
     "    if (this._playReal('canto', pan, P.nivel * s,\n"
     "        this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo * jit)) {\n"
     "      if (ew > 0) this.playNoise(0.018, 5200 * jit, 4, 0.14 * s * ew, pan, 'bandpass');\n"
     "      return;\n"
     "    }\n"
     "    this.tableBounce(pan, s, normX, normZ);\n"
     "    if (ew > 0) this.playNoise(0.014, 4800 * jit, 4, 0.10 * s * ew, pan, 'bandpass');\n"
     "  }"),

    # (5) net: netSplit (cinta chasquido vs tela sordo por energía)
    ("  net(pan, strength, tang = 0) {",
     "  net(pan, strength, tang = 0, pm = null) {"),
    ("    const tz = Number.isFinite(tang) ? Math.min(1, Math.max(0, tang)) : 0;\n"
     "    const roce = tz > 0.5;\n"
     "    if (this._playReal('red', pan, P.nivel * s * (roce ? 0.85 : 1),\n"
     "        this._sfxRate(s, P.tonoMin, P.tonoMax) * (1 - 0.2 * tz))) {\n"
     "      if (roce) this.playNoise(0.09, 620, 0.9, 0.06 + 0.06 * tz, pan, 'bandpass');\n"
     "      return;\n"
     "    }\n"
     "    this.playOsc(210 * (1 - 0.18 * tz), 150 * (1 - 0.18 * tz), 0.1 + 0.05 * tz,\n"
     "      'sine', 0.35 * (1 - 0.25 * tz), pan);\n"
     "    this.playNoise(0.06 + 0.04 * tz, 420 + 300 * tz, 1, 0.25 * (1 - 0.3 * tz), pan, 'lowpass');\n"
     "    if (roce) this.playNoise(0.09, 620, 0.9, 0.05 + 0.06 * tz, pan, 'bandpass');\n"
     "  }",
     "    const tz = Number.isFinite(tang) ? Math.min(1, Math.max(0, tang)) : 0;\n"
     "    const roce = tz > 0.5;\n"
     "    // SON18 · netSplit: separación TÍMBRICA cinta vs malla —\n"
     "    // · CINTA (roce superior/tangencial — cintaGrazeMu): chasquido CORTO\n"
     "    //   y TENSO (8–18 ms, band-pass ~3.6 kHz ± jitter + click cuadrado).\n"
     "    // · TELA (impacto en la malla): golpe SORDO amortiguado escalado por\n"
     "    //   la ENERGÍA del impacto (s² ∝ v²) — cuerpo grave corto.\n"
     "    // pm absent / enabled = 0 ⇒ AM null, jitR = 1 y split = 0: el cuerpo\n"
     "    // de arriba y estas llamadas son el legado byte a byte. En Máxima\n"
     "    // Fluidez las capas extra se saltan.\n"
     "    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;\n"
     "    const split = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.netSplit)) : 0;\n"
     "    const jitR = AM ? this._amJitter(AM) : 1;\n"
     "    if (this._playReal('red', pan, P.nivel * s * (roce ? 0.85 : 1),\n"
     "        this._sfxRate(s, P.tonoMin, P.tonoMax) * (1 - 0.2 * tz) * jitR)) {\n"
     "      if (roce) this.playNoise(0.09, 620, 0.9, 0.06 + 0.06 * tz, pan, 'bandpass');\n"
     "      if (split > 0 && roce) {\n"
     "        this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,\n"
     "          0.15 * s * split, pan, 'bandpass');\n"
     "        this.playOsc(1900 * jitR, 1250, 0.010, 'square', 0.06 * s * split, pan);\n"
     "      }\n"
     "      if (split > 0 && !roce) {\n"
     "        this.playOsc(150 * jitR, 95, 0.075, 'sine', 0.30 * s * s * split, pan);\n"
     "      }\n"
     "      return;\n"
     "    }\n"
     "    this.playOsc(210 * (1 - 0.18 * tz) * jitR, 150 * (1 - 0.18 * tz), 0.1 + 0.05 * tz,\n"
     "      'sine', 0.35 * (1 - 0.25 * tz), pan);\n"
     "    this.playNoise(0.06 + 0.04 * tz, 420 + 300 * tz, 1, 0.25 * (1 - 0.3 * tz), pan, 'lowpass');\n"
     "    if (roce) this.playNoise(0.09, 620, 0.9, 0.05 + 0.06 * tz, pan, 'bandpass');\n"
     "    if (split > 0 && roce) {\n"
     "      this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,\n"
     "        0.13 * s * split, pan, 'bandpass');\n"
     "    } else if (split > 0) {\n"
     "      this.playOsc(150 * jitR, 95, 0.07, 'sine', 0.26 * s * s * split, pan);\n"
     "    }\n"
     "  }"),
]

texto = aplica(texto, CAMBIOS_AUD, 'audio_engine.js')
open(AUD_SRC, 'w', encoding='utf-8', newline='').write(texto)
shutil.copyfile(AUD_SRC, AUD_PUB)
os.chmod(AUD_SRC, 0o755)
os.chmod(AUD_PUB, 0o664)
print(f'· audio_engine.js  : {sha_aud_antes[:12]}… → {sha(AUD_SRC)[:12]}…')
print(f'· espejo public    : {sha(AUD_PUB)[:12]}…')
print('✓ parche SON18 escrito (caminos legado intactos con enabled = 0)')
