#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AUD18 (fase 319) · AUDIO REAL SON18 PORTADO AL LINAJE r-CH2
(v3.16.0-AUD18 · encargo del dueño: «arranca» tras el diagnóstico de las
dos líneas divergidas) — parche en DOBLE PISTA (patrón _r318_parche_aifis).

Lo que se porta (delta SON18 de 2665466a, adaptado al linaje r-CH2):
  · modules/audio_engine.js (fuente directa era MOD90 — se edita y se
    copia a public/modules, cmp byte a byte):
    - _playReal(+offInt): el filtro del punto dulce de FEEL2 (11 kHz −
      9,1 kHz·off²) se atenúa con offCFilter (centro limpio conservado).
    - paddle(+pm): capa de CEPILLADO por spin (band-pass 2.5–6 kHz,
      15–35 ms, spinThresh 20) + jitter determinista + síntesis sin
      muestra modulada por punto dulce. Son21 goma, SON6 madera, SON7
      cooldown y SON20 reloj: INTACTOS.
    - tableEdge(+pm): edgeWood — tick seco 18 ms 5200/4800 Hz + jitter.
    - net(+pm): netSplit — cinta = chasquido 3600 Hz + click cuadrado
      1900→1250; tela = sordo 150→95 Hz escalado por energía (s²).
    - NUEVOS métodos _brushLayer + _amJitter (LCG semilla fija
      0x9E3779B9 — mismo tren de disparos ⇒ misma variación).
  · c02 — const AUDIO_MOD (7 palancas de fábrica) exportado a
    window.__PP_AUDIO_MOD (kill-switch EN CALIENTE: enabled = 0 →
    legado byte a byte, sin rebuild).
  · c12 (espejo) + monolito — método _amMods() (payload REUTILIZADO
    {on, spin, vOut, perfMax, am}; perfMax = perf.maxFluidez del linaje)
    + pm en los 3 call-sites de audio (tableEdge/net/paddle). La pegada
    real vPala = max(speed, salida) del monolito (old-SON18 + piso
    audible SON19) queda INTACTA — aquí sólo se añade el payload.
  · sello bump manual (era DOBLE PISTA: build_game no reproduce el
    monolito, bump_version.py está retirado de esta vía): c00 VERSION +
    03_body badge + monolito (ambos sellos) + sw.js CACHE + hub +
    VERSION.json + regolden (patrón _r313_regolden).

Módulo físico physics_engine.js: SIN TOCAR (cmp guard).
Uso: python3 scripts/_aud18_parche_audio_mod.py
"""
import hashlib
import json
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / 'src' / 'game'
GAME = RAIZ / 'public' / 'game.html'
MODS = SRC / 'modules'
PUBMODS = RAIZ / 'public' / 'modules'
SWJS = RAIZ / 'public' / 'sw.js'
HUB = RAIZ / 'src' / 'app' / 'descargas' / 'page.tsx'
VJSON = SRC / 'VERSION.json'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'

SELLO_VIEJO = '3.15.0-CH1'
SELLO_NUEVO = '3.16.0-AUD18'
TAG_VIEJO = 'v3150-ch1'
TAG_NUEVO = 'v3160-aud18'


def aplica(texto, pares, ruta):
    """Aplica (old, new) contando: cada ancla debe existir EXACTAMENTE 1 vez."""
    for i, (old, new) in enumerate(pares, 1):
        n = texto.count(old)
        if n != 1:
            raise SystemExit(
                f'FALLO {ruta} par #{i}: {n} apariciones del ancla '
                f'({old[:70]!r}…)')
        texto = texto.replace(old, new, 1)
    return texto


# ══════════════════════════ AUDIO ENGINE ══════════════════════════

AM_REAL = '''    const muestraOk = this._playReal('pala', pan, ganP, rate, offC, s);
    if (muestraOk) return;
    this.playNoise(0.05, 1400, 1.2, 0.55 * s, pan);
    this.playOsc(190 - 40 * s, 110, 0.09, 'triangle', 0.5 * s, pan);
  }'''

AM_NUEVO = '''    // AUD18 · MODULACIÓN FÍSICA del golpe (port SON18, sin muestras, sin
    // red): pm = payload vivo del consumidor (c12 _amMods, objeto
    // REUTILIZADO — cero asignaciones por impacto) con { on, spin,
    // vOut, perfMax, am }. pm null / enabled = 0 ⇒ camino LEGADO byte a
    // byte (kill-switch instantáneo sin rebuild). SON7 cooldown, SON20
    // reloj, SON6 madera y la curva de pegada SON7: sin cambios.
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const offInt = AM ? Math.max(0, Math.min(1, AM.offCFilter)) : 1;
    const muestraOk = this._playReal('pala', pan, ganP, rate, offC, s, offInt);
    if (muestraOk) {
      if (AM) this._brushLayer(pan, pm, off, s);
      return;
    }
    if (!AM) {
      this.playNoise(0.05, 1400, 1.2, 0.55 * s, pan);
      this.playOsc(190 - 40 * s, 110, 0.09, 'triangle', 0.5 * s, pan);
      return;
    }
    // AUD18 · síntesis sin muestra: filtro/decay por punto dulce
    // (offCFilter: centro limpio — canto/mango seco y apagado) y tono
    // con jitter determinista anti-ametralladora.
    const jS = this._amJitter(AM);
    const dOff = off * offInt;
    this.playNoise(0.05 - 0.015 * dOff, 1400 * (1 - 0.30 * dOff) * jS, 1.2,
      0.55 * s, pan);
    this.playOsc((190 - 40 * s) * jS, 110, 0.09 - 0.02 * dOff, 'triangle',
      0.5 * s, pan);
    this._brushLayer(pan, pm, off, s);
  }'''

AM_EDGE_VIEJO = '''  tableEdge(pan, strength, normX = 0, normZ = 0) {
    const P = CONFIG_AUDIO.sfx.canto;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;
    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;
    const cuerpo = 0.88 + 0.2 * Math.max(nx, nz);
    if (this._playReal('canto', pan, P.nivel * s,
        this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo, 0, s)) return;
    this.tableBounce(pan, s, normX, normZ);
  }'''

AM_EDGE_NUEVO = '''  tableEdge(pan, strength, normX = 0, normZ = 0, pm = null) {
    const P = CONFIG_AUDIO.sfx.canto;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, strength));
    const nx = Number.isFinite(normX) ? Math.min(1, Math.max(0, normX)) : 0;
    const nz = Number.isFinite(normZ) ? Math.min(1, Math.max(0, normZ)) : 0;
    const cuerpo = 0.88 + 0.2 * Math.max(nx, nz);
    // AUD18 · edgeWood: el canto SE RECONOCE SIN MIRAR — más hueco y
    // agudo (rate × jitter determinista propio) y más SECO (tick de
    // ataque 18 ms band-pass alto). pm absent / enabled = 0 ⇒ jit = 1
    // y ew = 0: el camino es el legado byte a byte (×1 IEEE identidad).
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const ew = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.edgeWood)) : 0;
    const jit = AM ? this._amJitter(AM) : 1;
    if (this._playReal('canto', pan, P.nivel * s,
        this._sfxRate(strength, P.tonoMin, P.tonoMax) * cuerpo * jit, 0, s)) {
      if (ew > 0) this.playNoise(0.018, 5200 * jit, 4, 0.14 * s * ew, pan, 'bandpass');
      return;
    }
    this.tableBounce(pan, s, normX, normZ);
    if (ew > 0) this.playNoise(0.014, 4800 * jit, 4, 0.10 * s * ew, pan, 'bandpass');
  }'''

AM_NET_VIEJO = '''  net(pan, strength, tang = 0) {
    const P = CONFIG_AUDIO.sfx.red;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, Number.isFinite(strength) ? strength : 0.5));
    // BLOC1 · PARTE 3.2 · roce tangencial vs golpe seco: el ROCE (tang alta)
    // alarga la resonancia y la apaga (tela que se desliza, capa de ruido
    // bandpass suave); el SECO queda corto y vivo. tang ∈ [0,1] lo calcula
    // c12 con la medida de c05 (tangNet/(tangNet+impactZ), roce suave ≥ 0.65).
    const tz = Number.isFinite(tang) ? Math.min(1, Math.max(0, tang)) : 0;
    const roce = tz > 0.5;
    if (this._playReal('red', pan, P.nivel * s * (roce ? 0.85 : 1),
        this._sfxRate(s, P.tonoMin, P.tonoMax) * (1 - 0.2 * tz), 0, s)) {
      if (roce) this.playNoise(0.09, 620, 0.9, 0.06 + 0.06 * tz, pan, 'bandpass');
      return;
    }
    this.playOsc(210 * (1 - 0.18 * tz), 150 * (1 - 0.18 * tz), 0.1 + 0.05 * tz,
      'sine', 0.35 * (1 - 0.25 * tz), pan);
    this.playNoise(0.06 + 0.04 * tz, 420 + 300 * tz, 1, 0.25 * (1 - 0.3 * tz), pan, 'lowpass');
    if (roce) this.playNoise(0.09, 620, 0.9, 0.05 + 0.06 * tz, pan, 'bandpass');
  }'''

AM_NET_NUEVO = '''  net(pan, strength, tang = 0, pm = null) {
    const P = CONFIG_AUDIO.sfx.red;   // r59: la fila MANDA
    const s = Math.max(P.piso, Math.min(1, Number.isFinite(strength) ? strength : 0.5));
    // BLOC1 · PARTE 3.2 · roce tangencial vs golpe seco: el ROCE (tang alta)
    // alarga la resonancia y la apaga (tela que se desliza, capa de ruido
    // bandpass suave); el SECO queda corto y vivo. tang ∈ [0,1] lo calcula
    // c12 con la medida de c05 (tangNet/(tangNet+impactZ), roce suave ≥ 0.65).
    const tz = Number.isFinite(tang) ? Math.min(1, Math.max(0, tang)) : 0;
    const roce = tz > 0.5;
    // AUD18 · netSplit: separación TÍMBRICA cinta vs malla —
    // · CINTA (roce superior/tangencial — cintaGrazeMu): chasquido CORTO
    //   y TENSO (8–18 ms, band-pass ~3.6 kHz ± jitter + click cuadrado).
    // · TELA (impacto en la malla): golpe SORDO amortiguado escalado por
    //   la ENERGÍA del impacto (s² ∝ v²) — cuerpo grave corto.
    // pm absent / enabled = 0 ⇒ AM null, jitR = 1 y split = 0: el cuerpo
    // de arriba y estas llamadas son el legado byte a byte. En Máxima
    // Fluidez las capas extra se saltan.
    const AM = (pm && pm.on === 1 && pm.am) ? pm.am : null;
    const split = (AM && !pm.perfMax) ? Math.max(0, Math.min(1, AM.netSplit)) : 0;
    const jitR = AM ? this._amJitter(AM) : 1;
    if (this._playReal('red', pan, P.nivel * s * (roce ? 0.85 : 1),
        this._sfxRate(s, P.tonoMin, P.tonoMax) * (1 - 0.2 * tz) * jitR, 0, s)) {
      if (roce) this.playNoise(0.09, 620, 0.9, 0.06 + 0.06 * tz, pan, 'bandpass');
      if (split > 0 && roce) {
        this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,
          0.15 * s * split, pan, 'bandpass');
        this.playOsc(1900 * jitR, 1250, 0.010, 'square', 0.06 * s * split, pan);
      }
      if (split > 0 && !roce) {
        this.playOsc(150 * jitR, 95, 0.075, 'sine', 0.30 * s * s * split, pan);
      }
      return;
    }
    this.playOsc(210 * (1 - 0.18 * tz) * jitR, 150 * (1 - 0.18 * tz), 0.1 + 0.05 * tz,
      'sine', 0.35 * (1 - 0.25 * tz), pan);
    this.playNoise(0.06 + 0.04 * tz, 420 + 300 * tz, 1, 0.25 * (1 - 0.3 * tz), pan, 'lowpass');
    if (roce) this.playNoise(0.09, 620, 0.9, 0.05 + 0.06 * tz, pan, 'bandpass');
    if (split > 0 && roce) {
      this.playNoise(0.008 + 0.010 * (1 - split), 3600 * jitR, 6,
        0.13 * s * split, pan, 'bandpass');
    } else if (split > 0) {
      this.playOsc(150 * jitR, 95, 0.07, 'sine', 0.26 * s * s * split, pan);
    }
  }'''

AM_METODOS = '''  /* AUD18 · MICRO-CAPA DE CEPILLADO (spin) del golpe de pala: ruido
   * band-pass 2.5–6 kHz de 15–35 ms cuando |spin| ≥ spinThresh,
   * proporcional al giro aplicado y atenuado por el punto dulce
   * (offCFilter: el canto roza más seco). REUTILIZA this.noiseBuffer
   * (cero asignaciones por disparo: sólo los nodos one-shot de siempre)
   * y se salta en Máxima Fluidez (impactos secos y directos). */
  _brushLayer(pan, pm, off, s) {
    try {
      const AM = pm.am;
      if (pm.perfMax) return;
      const spin = Number.isFinite(pm.spin) ? pm.spin : 0;
      const th = Number.isFinite(AM.spinThresh) ? Math.max(0, AM.spinThresh) : 20;
      if (spin < th) return;
      const w = Math.min(1, (spin - th) / 30);   // saturación a +30 rad/s
      const mix = Math.max(0, Math.min(1, AM.brushMix));
      const offF = Math.max(0, Math.min(1, AM.offCFilter));
      const g = 0.20 * mix * w * (1 - 0.35 * off * offF);
      if (g < 0.008) return;
      const jit = this._amJitter(AM);
      const f0 = (2500 + 3500 * w) * jit;        // 2.5–6 kHz ± jitter
      const dur = 0.035 - 0.020 * w;             // 35 → 15 ms (más giro = menos)
      this.playNoise(dur, f0, 3.5, g, pan, 'bandpass');
    } catch { /* el audio NUNCA rompe el bucle del juego */ }
  }
  /* AUD18 · jitter DETERMINISTA y ACOTADO ±pitchJitter (LCG con semilla
   * fija por sesión — el mismo tren de disparos produce la misma
   * variación; nada de Math.random en el camino de impacto). */
  _amJitter(AM) {
    this._amSeed = ((this._amSeed || 0x9E3779B9) * 1664525 + 1013904223) >>> 0;
    const j = ((this._amSeed >>> 8) & 0xffff) / 65535;   // [0, 1]
    const p = Math.max(0, Math.min(0.12, (AM && AM.pitchJitter) || 0));
    return 1 - p + 2 * p * j;                            // [1−p, 1+p]
  }
  tableBounce(pan, strength, normX = 0, normZ = 0, rateMul = 1) {'''

PARES_AUD = [
    ('  _playReal(nombre, pan, gain, rate, offC = 0, fuerza = 0.5) {',
     '  _playReal(nombre, pan, gain, rate, offC = 0, fuerza = 0.5, offInt = 1) {'),
    ('        filt.frequency.value = 11000 - 9100 * (off * off);',
     '        filt.frequency.value = 11000 - 9100 * (off * off) *'
     ' Math.max(0, Math.min(1, offInt));'),
    ('  paddle(pan, strength, offC = 0, speed = 0) {',
     '  paddle(pan, strength, offC = 0, speed = 0, pm = null) {'),
    (AM_REAL, AM_NUEVO),
    ('  tableBounce(pan, strength, normX = 0, normZ = 0, rateMul = 1) {',
     AM_METODOS),
    (AM_EDGE_VIEJO, AM_EDGE_NUEVO),
    (AM_NET_VIEJO, AM_NET_NUEVO),
]

# ══════════════════════════ C02 · AUDIO_MOD ══════════════════════════

BLOQUE_AM = '''/* AUD18 · AUDIO_MOD — MODULACIÓN FÍSICA DE LA SÍNTESIS DE AUDIO
 * (port del SON18 de la línea Pages al linaje r-CH2, encargo del dueño:
 * más realismo acústico SIN muestras ni descargas de red, sobre la
 * síntesis y las muestras existentes). Palancas VIVAS en
 * window.__PP_AUDIO_MOD (misma referencia al objeto): enabled = 0 EN
 * CALIENTE restaura el sonido legado AL INSTANTE (sin rebuild — los
 * caminos nuevos guardan con el flag y el legado queda byte a byte:
 * SON7 cooldown 15 ms · SON20 reloj · gates c12 35/60 ms intactos).
 * En Máxima Fluidez (perf.maxFluidez) las capas extra se saltan:
 * impactos secos y directos. Los guards existentes se REUTILIZAN —
 * nada nuevo en el camino caliente.
 * · brushMix    0..1   peso de la capa de cepillado (|spin|) en pala
 * · spinThresh  rad/s  umbral de |spin| para el cepillado (20)
 * · offCFilter  0..1   intensidad del filtrado/decay por punto dulce
 * · edgeWood    0..1   carácter seco/hueco del canto de mesa
 * · netSplit    0..1   separación tímbrica cinta (chasquido) vs tela
 * · pitchJitter 0..    micro-variación determinista ±0.04 por disparo */
const AUDIO_MOD = {
  enabled: 1,
  brushMix: 0.55,
  spinThresh: 20,
  offCFilter: 1,
  edgeWood: 0.75,
  netSplit: 0.8,
  pitchJitter: 0.04,
};
try { window.__PP_AUDIO_MOD = AUDIO_MOD; } catch (eAM18) { /* */ }

'''

TORNEOS_ANCLA = '''};

/* =====================================================================
 *  r61 · FASE 155 · CONFIG_TORNEOS — ÚNICA FUENTE DE VERDAD DE LOS'''

AM_MODS_METODO = '''  /* AUD18 · payload REUTILIZADO para la capa de modulación de audio
   * (port SON18 · cero asignaciones por impacto: UN objeto pre-creado y
   * mutado en cada evento). Los datos físicos del golpe se leen del
   * ESTADO VIVO de la bola (el evento del motor no lleva spin/Jn y el
   * motor NO se toca: cmp byte a byte intacto). Máxima Fluidez:
   * perf.maxFluidez (linaje r-CH2) — las capas extra se saltan. */
  _amMods() {
    if (!this._amPayload) {
      this._amPayload = { on: 0, spin: 0, vOut: 0, perfMax: 0, am: null };
    }
    const p = this._amPayload;
    const AM = (typeof window !== 'undefined') ? window.__PP_AUDIO_MOD : null;
    if (!AM || AM.enabled !== 1) { p.on = 0; p.am = null; return p; }
    p.on = 1;
    p.am = AM;
    p.spin = (this.ball && this.ball.spin) ?
      Math.hypot(this.ball.spin.x, this.ball.spin.y, this.ball.spin.z) : 0;
    p.vOut = (this.ball && this.ball.vel) ? this.ball.vel.length() : 0;
    p.perfMax = !!(this.perf && this.perf.maxFluidez);
    return p;
  }

  processEvents(events) {'''

NET_LLAMADA_VIEJA = '''          this.audio.net(pan, Math.min(1, spN / 5),
            spN < 1.2 ? Math.max(tangR, 0.65) : tangR);'''
NET_LLAMADA_NUEVA = '''          this.audio.net(pan, Math.min(1, spN / 5),
            spN < 1.2 ? Math.max(tangR, 0.65) : tangR, this._amMods());'''

# c12 lleva el ESPEJO (forma de su era: sin eco del canto y sin la pegada
# real del monolito — el espejo refleja EL MISMO CAMBIO sobre SU base).
EDGE_C12_VIEJA = '''              this.audio.tableEdge(pan, Math.min(1, 0.45 + e.speed / 8), nxM, nzM);'''
EDGE_C12_NUEVA = '''              this.audio.tableEdge(pan, Math.min(1, 0.45 + e.speed / 8), nxM, nzM,
                this._amMods());'''
PALA_C12_VIEJA = '''            this.audio.paddle(pan, Math.min(1, e.speed / 9), e.offC || 0, e.speed || 0);'''
PALA_C12_NUEVA = '''            this.audio.paddle(pan, Math.min(1, e.speed / 9), e.offC || 0, e.speed || 0,
              this._amMods());'''

# monolito (capas SON7 eco/rateMul + old-SON18 pegada real + SON19 piso)
EDGE_MONO_VIEJA = '''            this.audio.tableEdge(pan, Math.min(1, (0.45 + e.speed / 8) * eco), nxM, nzM);'''
EDGE_MONO_NUEVA = '''            this.audio.tableEdge(pan, Math.min(1, (0.45 + e.speed / 8) * eco), nxM, nzM,
              this._amMods());'''
PALA_MONO_VIEJA = '''            this.audio.paddle(pan, fuerzaP, e.offC || 0, vPala);'''
PALA_MONO_NUEVA = '''            // AUD18 · payload de modulación (spin/offC/perfMax) — con
            // enabled = 0 el call interior es el legado EXACTO de siempre.
            this.audio.paddle(pan, fuerzaP, e.offC || 0, vPala, this._amMods());'''

PARES_C02 = [
    (TORNEOS_ANCLA, '};\n\n' + BLOQUE_AM +
        '/* =====================================================================\n'
        ' *  r61 · FASE 155 · CONFIG_TORNEOS — ÚNICA FUENTE DE VERDAD DE LOS'),
]

PARES_C12 = [
    ('  processEvents(events) {', AM_MODS_METODO),
    (EDGE_C12_VIEJA, EDGE_C12_NUEVA),
    (NET_LLAMADA_VIEJA, NET_LLAMADA_NUEVA),
    (PALA_C12_VIEJA, PALA_C12_NUEVA),
]

PARES_C00 = [
    (f"const VERSION = '{SELLO_VIEJO}'", f"const VERSION = '{SELLO_NUEVO}'"),
]

PARES_BODY = [
    (f'>V{SELLO_VIEJO}</span>', f'>V{SELLO_NUEVO}</span>'),
]

PARES_MONO = [
    (TORNEOS_ANCLA, '};\n\n' + BLOQUE_AM +
        '/* =====================================================================\n'
        ' *  r61 · FASE 155 · CONFIG_TORNEOS — ÚNICA FUENTE DE VERDAD DE LOS'),
    ('  processEvents(events) {', AM_MODS_METODO),
    (EDGE_MONO_VIEJA, EDGE_MONO_NUEVA),
    (NET_LLAMADA_VIEJA, NET_LLAMADA_NUEVA),
    (PALA_MONO_VIEJA, PALA_MONO_NUEVA),
    (f"const VERSION = '{SELLO_VIEJO}'", f"const VERSION = '{SELLO_NUEVO}'"),
    (f'>V{SELLO_VIEJO}</span>', f'>V{SELLO_NUEVO}</span>'),
]


def sintaxis_bloques_mono():
    """FLU1 · valida los bloques <script> del monolito con node --check."""
    import re as _re
    html = GAME.read_text(encoding='utf-8')
    tmp = Path('/tmp/aud18_sintaxis')
    tmp.mkdir(exist_ok=True)
    fallos = 0
    for i, m in enumerate(_re.finditer(r'<script([^>]*)>([\s\S]*?)</script>', html)):
        attrs, js = m.group(1), m.group(2)
        if 'importmap' in attrs or 'json' in attrs or not js.strip():
            continue
        ext = '.mjs' if 'module' in attrs else '.js'
        f = tmp / f'bloque_{i:02d}{ext}'
        f.write_text(js, encoding='utf-8')
        r = subprocess.run(['node', '--check', str(f)],
                           capture_output=True, text=True)
        if r.returncode != 0:
            fallos += 1
            print(f'  ✗ bloque {i}: {r.stderr[:300]}')
    return fallos


def main():
    # ---- 1 · módulo de audio (fuente directa era MOD90) + espejo public ----
    aud = (MODS / 'audio_engine.js').read_text('utf-8')
    aud = aplica(aud, PARES_AUD, 'modules/audio_engine.js')
    (MODS / 'audio_engine.js').write_text(aud, 'utf-8')
    shutil.copyfile(MODS / 'audio_engine.js', PUBMODS / 'audio_engine.js')
    print('· modules/audio_engine.js parcheado y copiado a public/modules/')

    # ---- 2 · fuentes espejo ----
    c02 = (SRC / 'core' / 'c02_cfg_escena.js').read_text('utf-8')
    c02 = aplica(c02, PARES_C02, 'c02')
    (SRC / 'core' / 'c02_cfg_escena.js').write_text(c02, 'utf-8')

    c12 = (SRC / 'core' / 'c12_pingponggame.js').read_text('utf-8')
    c12 = aplica(c12, PARES_C12, 'c12')
    (SRC / 'core' / 'c12_pingponggame.js').write_text(c12, 'utf-8')

    c00 = (SRC / 'core' / 'c00_pre_three.js').read_text('utf-8')
    c00 = aplica(c00, PARES_C00, 'c00')
    (SRC / 'core' / 'c00_pre_three.js').write_text(c00, 'utf-8')

    body = (SRC / '03_body.html').read_text('utf-8')
    body = aplica(body, PARES_BODY, '03_body.html')
    (SRC / '03_body.html').write_text(body, 'utf-8')
    print('· fuentes espejo: c02 (AUDIO_MOD) · c12 (_amMods + 3 llamadas) · '
          'c00 (VERSION) · 03_body (badge)')

    # ---- 3 · monolito (capas PAL1/FLU1/CH1 intactas) ----
    art = GAME.read_text('utf-8')
    art = aplica(art, PARES_MONO, 'game.html')
    GAME.write_text(art, 'utf-8')
    print('· monolito game.html parcheado (AUDIO_MOD + _amMods + 3 llamadas + sellos)')

    # ---- 4 · sw.js + hub + VERSION.json ----
    sw = SWJS.read_text('utf-8')
    sw = aplica(sw, [(f"const CACHE = 'crazypp-v{SELLO_VIEJO}'",
                      f"const CACHE = 'crazypp-v{SELLO_NUEVO}'")], 'sw.js')
    SWJS.write_text(sw, 'utf-8')

    hub = HUB.read_text('utf-8')
    n1, n2 = hub.count(SELLO_VIEJO), hub.count(TAG_VIEJO)
    if n1 < 1 or n2 < 1:
        raise SystemExit(f'FALLO hub: {n1}×{SELLO_VIEJO}, {n2}×{TAG_VIEJO}')
    HUB.write_text(hub.replace(SELLO_VIEJO, SELLO_NUEVO)
                     .replace(TAG_VIEJO, TAG_NUEVO), 'utf-8')
    print(f'· sellos físicos: sw.js CACHE (1) · hub ({n1}×sello + {n2}×tag)')

    # ---- 5 · verificaciones ----
    for f in ('modules/audio_engine.js', 'core/c02_cfg_escena.js',
              'core/c12_pingponggame.js', 'core/c00_pre_three.js'):
        r = subprocess.run(['node', '--check', str(SRC / f)],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit(f'SINTAXIS FALLA en {f}:\n{r.stderr[:800]}')
    print('node --check fuentes OK (audio_engine · c02 · c12 · c00)')

    fb = sintaxis_bloques_mono()
    if fb:
        raise SystemExit(f'SINTAXIS DEL MONOLITO: {fb} bloques en fallo')
    print('sintaxis monolito: todos los bloques <script> OK (node --check)')

    r = subprocess.run(['cmp', str(MODS / 'audio_engine.js'),
                        str(PUBMODS / 'audio_engine.js')])
    if r.returncode != 0:
        raise SystemExit('MÓDULO DE AUDIO DESINCRONIZADO src↔public/modules')
    print('cmp audio_engine src↔public byte a byte OK')

    r = subprocess.run(['cmp', str(MODS / 'physics_engine.js'),
                        str(PUBMODS / 'physics_engine.js')])
    if r.returncode != 0:
        raise SystemExit('MÓDULO FÍSICO ALTERADO — debía quedar SIN TOCAR')
    print('cmp módulo físico src↔public byte a byte OK (SIN TOCAR)')

    # ---- 6 · regolden (patrón _r313_regolden) ----
    sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
    tam = GAME.stat().st_size
    vdat = json.loads(VJSON.read_text('utf-8'))
    GOLDEN.write_text(
        f'# SHA256 del game.html que produjo esta división '
        f'({SELLO_NUEVO}, fase 319 · AUD18 · AUDIO REAL SON18 PORTADO AL '
        f'LINAJE r-CH2; golden re-estampado en el parche AUD18 doble pista '
        f'(patrón _r313_regolden)\n{sha}\n', encoding='utf-8')
    vdat['version'] = SELLO_NUEVO
    vdat['fase'] = 319
    vdat['faseNombre'] = ('AUD18 · AUDIO REAL SON18 PORTADO AL LINAJE '
                          'r-CH2 (modulación física de la síntesis)')
    vdat['fecha'] = date.today().isoformat()
    vdat['hub'] = TAG_NUEVO
    vdat['golden'] = sha
    vdat['tamano'] = tam
    VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                     encoding='utf-8')
    print(f'regolden: {sha[:16]}… ({tam:,} B) · sello {SELLO_VIEJO} → '
          f'{SELLO_NUEVO}')
    print('PARCHE AUD18 APLICADO')


if __name__ == '__main__':
    main()
