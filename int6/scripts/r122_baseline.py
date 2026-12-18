#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r122_baseline.py — deja audio_engine.js en versión RÁFAGA (INT2) o
ESCALONADA (r122), según argv, intercambiando _loadVoice con bloques exactos."""
import sys
from pathlib import Path

P = Path('/home/z/my-project/src/game/modules/audio_engine.js')

INICIO = '  /** Decodifica el banco de voz del idioma activo para el contexto dado.'
FIN = '  /** Normaliza texto para comparar: minúsculas, sin acentos ni signos. */'

VIEJO = '''  /** Decodifica el banco de voz del idioma activo para el contexto dado.
   *  v2.120: los AudioBuffer son válidos en CUALQUIER contexto (igual que la
   *  música de _loadMusic) — se decodifican UNA vez por idioma y se reusan
   *  en cada _wire(): entrar/salir de VR ya no re-decodifica el banco entero.
   *  Normalización 0.60. */
  _loadVoice(ctx) {
    this.vb = null; this.vbGain = null; this.vbTrim = null; this.vbCtx = ctx;
    const BANK = this._voiceBank();
    if (!BANK || !ctx || !ctx.decodeAudioData) return;
    const lang = TLang();
    const C = (this._voiceCache && this._voiceCache.lang === lang)
      ? this._voiceCache : null;
    if (C && C.bufs && C.bufs.size) {
      this.vb = C.bufs; this.vbGain = C.gains; this.vbTrim = C.trims;
      console.info('[Audio] banco de voz listo (caché ' + lang + ') ·',
        C.bufs.size, 'fragmentos');
      return;
    }
    const keys = Object.keys(BANK);
    if (!keys.length) return;
    const bank = new Map();
    const gains = new Map();
    const trims = new Map();
    let pend = keys.length;
    const done = () => {
      if (pend > 0) return;
      if (this.vbCtx === ctx && bank.size) {
        this.vb = bank;
        this.vbGain = gains;
        this.vbTrim = trims;
        this._voiceCache = { lang, bufs: bank, gains, trims };
        console.info('[Audio] banco de voz listo (' + TLang() + ') ·', bank.size, 'fragmentos · silencios recortados');
      }
    };
    for (const k of keys) {
      try {
        const bin = atob(BANK[k]);
        const ab = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) ab[i] = bin.charCodeAt(i);
        const onOk = (buf) => {
          try {
            let peak = 0;
            const ch = buf.getChannelData(0);
            for (let i = 0; i < ch.length; i += 16) {
              const v = Math.abs(ch[i]);
              if (v > peak) peak = v;
            }
            bank.set(k, buf);
            gains.set(k, peak > 1e-4 ? Math.min(2.4, Math.max(0.35, 0.6 / peak)) : 1);
            try {
              const sr = buf.sampleRate || 44100;
              const thr = Math.max(0.012, peak * 0.07);
              const n = ch.length;
              let i0 = 0, i1 = n - 1;
              while (i0 < n && Math.abs(ch[i0]) < thr) i0++;
              while (i1 > i0 && Math.abs(ch[i1]) < thr) i1--;
              if (i1 > i0) {
                const t0 = Math.max(0, i0 / sr - 0.010);
                const t1 = Math.min(buf.duration, i1 / sr + 0.030);
                if (t1 - t0 > 0.04) trims.set(k, [t0, t1]);
              }
            } catch { }
          } catch { }
          pend--; done();
        };
        const onErr = () => { pend--; done(); };
        try { ctx.decodeAudioData(ab.buffer.slice(0)).then(onOk, onErr); }
        catch { onErr(); }
      } catch { pend--; done(); }
    }
  }
'''

modo = sys.argv[1] if len(sys.argv) > 1 else 'rafaga'
t = P.read_text()
i0 = t.index(INICIO)
i1 = t.index(FIN)
if modo == 'rafaga':
    t2 = t[:i0] + VIEJO + t[i1:]
else:
    raise SystemExit('para escalonada: git/copia del fix (este modo no regenera)')
P.write_text(t2)
print('audio_engine.js en versión', modo)
