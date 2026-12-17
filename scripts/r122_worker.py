#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r122_worker.py — sustituye _loadVoice en audio_engine.js por la versión
que se alimenta del worker (fetch+parse+atob fuera del hilo)."""
from pathlib import Path

P = Path('/home/z/my-project/src/game/modules/audio_engine.js')
t = P.read_text()

INICIO = '  /** Decodifica el banco de voz del idioma activo para el contexto dado.'
FIN = '  /** Normaliza texto para comparar: minúsculas, sin acentos ni signos. */'

NUEVO = '''  /** Decodifica el banco de voz del idioma activo para el contexto dado.
   *  v2.120: los AudioBuffer son válidos en CUALQUIER contexto — se
   *  decodifican UNA vez por idioma y se reusan en cada _wire().
   *  Normalización 0.60.
   *  r122 · BANCO POR WORKER — LA CURA DEL «BLOQUEO DE LAS PARTIDAS»
   *  (informe del dueño: «empezó cuando metimos los audios nuevos, antes
   *  jamás se había bloqueado una partida»). Hasta hoy este hilo hacía el
   *  fetch+JSON.parse de ~58 MB (c00), el atob+charCodeAt de ~77 MB de
   *  base64 EN UNA SOLA TAREA y disparaba TODAS las decodificaciones a la
   *  vez; el ctx de audio nace con el PRIMER GESTO («JUGAR») y la partida
   *  arrancaba dentro de la tormenta: imagen congelada. Ahora voz_worker.js
   *  hace fetch+parse+atob FUERA DEL HILO y entrega clips transferibles;
   *  aquí sólo queda decodeAudioData (fuera de hilo) y el escaneo de pico/
   *  recorte por pieza (~1-3 ms). El banco queda usable pieza a pieza (los
   *  planes con una pieza aún ausente cantan el chime sólo, unos segundos,
   *  y SOLO la primera sesión: la caché de idioma hace el resto instantáneo).
   *  Fallback SIN worker (file://, CSP estricta): la carga escalonada en el
   *  propio hilo — una pieza por tarea, jamás una ráfaga. */
  _loadVoice(ctx) {
    this.vb = null; this.vbGain = null; this.vbTrim = null; this.vbCtx = ctx;
    const BANK = this._voiceBank();
    const lang = TLang();
    const C = (this._voiceCache && this._voiceCache.lang === lang)
      ? this._voiceCache : null;
    if (C && C.bufs && C.bufs.size) {
      this.vb = C.bufs; this.vbGain = C.gains; this.vbTrim = C.trims;
      console.info('[Audio] banco de voz listo (caché ' + lang + ') ·',
        C.bufs.size, 'fragmentos');
      return;
    }
    const bank = new Map();
    const gains = new Map();
    const trims = new Map();
    // disponible DESDE YA: los planes van encontrando sus piezas según se
    // decodifican (una pieza ausente invalida el plan → chime sólo, sin
    // medias frases)
    this.vb = bank; this.vbGain = gains; this.vbTrim = trims;
    this._voiceJob = (this._voiceJob || 0) + 1;
    const job = this._voiceJob;
    const procesa = (k, buf, alTerminar) => {
      let ok = false;
      try {
        let peak = 0;
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i += 16) {
          const v = Math.abs(ch[i]);
          if (v > peak) peak = v;
        }
        bank.set(k, buf);
        gains.set(k, peak > 1e-4 ? Math.min(2.4, Math.max(0.35, 0.6 / peak)) : 1);
        // v2.22 · RECORTE DE SILENCIOS: Piper deja ~0,1-0,3 s de silencio
        // a cada lado de cada fragmento; al encadenarlos se acumulaba una
        // pausa artificial (el "corte" antes de la segunda cifra).
        try {
          const sr = buf.sampleRate || 44100;
          const thr = Math.max(0.012, peak * 0.07);   // umbral relativo al pico
          const n = ch.length;
          let i0 = 0, i1 = n - 1;
          while (i0 < n && Math.abs(ch[i0]) < thr) i0++;
          while (i1 > i0 && Math.abs(ch[i1]) < thr) i1--;
          if (i1 > i0) {
            const t0 = Math.max(0, i0 / sr - 0.010);   // pre-roll corto
            const t1 = Math.min(buf.duration, i1 / sr + 0.030); // cola natural
            if (t1 - t0 > 0.04) trims.set(k, [t0, t1]);
          }
        } catch { /* sin recorte: se reproduce el buffer entero */ }
        ok = true;
      } catch { /* pieza mal herida: se omite */ }
      if (alTerminar) alTerminar();
      return ok;
    };
    const termina = () => {
      if (job !== this._voiceJob || this.vbCtx !== ctx) return;
      if (bank.size) {
        this._voiceCache = { lang, bufs: bank, gains, trims };
        try { window.dispatchEvent(new Event('pp-voz-lista')); } catch { /* */ }
        console.info('[Audio] banco de voz listo (' + lang + ') ·',
          bank.size, 'fragmentos · por worker · escalonado');
      }
    };
    // ——— CAMINO WORKER (el normal en la web) ———
    let w = null;
    try {
      if (typeof Worker !== 'undefined' && typeof location !== 'undefined' &&
          /^https?:$/.test(location.protocol)) {
        const urlW = new URL('modules/voz_worker.js', location).href;
        const urlBanco = new URL('assets/audio/voz_' + lang + '.json', location).href;
        w = new Worker(urlW);
        this._vozWorker = w;
        w.onmessage = (eW) => {
          const d = eW.data || {};
          if (d.lang !== lang || job !== this._voiceJob) return;   // obsoleto
          if (d.claves) { this._voiceClaves = d.claves; return; }
          if (d.error) { console.warn('[Audio] worker de voz:', d.error); return; }
          if (d.fin) { termina(); try { w.terminate(); } catch { /* */ }
            if (this._vozWorker === w) this._vozWorker = null; return; }
          if (d.k && d.buf) {
            try {
              ctx.decodeAudioData(d.buf).then((buf) => {
                if (job !== this._voiceJob) return;
                procesa(d.k, buf);
              }, () => { /* pieza indecodificable: se omite */ });
            } catch { /* pieza perdida: se omite */ }
          }
        };
        w.onerror = () => {          // sin worker: fallback escalonado
          try { w.terminate(); } catch { /* */ }
          if (this._vozWorker === w) this._vozWorker = null;
          if (job === this._voiceJob) this._cargaEscalonada(ctx, lang, BANK,
            bank, gains, trims, job, procesa, termina);
        };
        w.postMessage({ url: urlBanco, lang });
        return;
      }
    } catch { /* cae al fallback */ }
    // ——— FALLBACK ESCALONADO (una pieza por tarea, sin ráfaga) ———
    this._cargaEscalonada(ctx, lang, BANK, bank, gains, trims, job,
      procesa, termina);
  }

  /** r122 · carga del banco en el PROPIO hilo cuando no hay worker: UNA
   *  pieza por tarea (setTimeout entre piezas) — ninguna tarea pasa de
   *  ~15 ms y el hilo nunca se para. Es el respaldo del camino worker. */
  _cargaEscalonada(ctx, lang, BANK, bank, gains, trims, job, procesa, termina) {
    if (!BANK || !ctx || !ctx.decodeAudioData) return;
    const keys = Object.keys(BANK);
    if (!keys.length) return;
    let i = 0;
    const paso = () => {
      if (job !== this._voiceJob || this.vbCtx !== ctx) return;  // obsoleta
      if (i >= keys.length) { termina(); return; }
      const k = keys[i++];
      try {
        const bin = atob(BANK[k]);                 // UNA pieza por tarea
        const ab = new Uint8Array(bin.length);
        for (let j = 0; j < bin.length; j++) ab[j] = bin.charCodeAt(j);
        try {
          ctx.decodeAudioData(ab.buffer.slice(0)).then((buf) => {
            if (job !== this._voiceJob) return;
            procesa(k, buf);
            setTimeout(paso, 0);                   // siguiente: OTRA tarea
          }, () => { if (job === this._voiceJob) setTimeout(paso, 0); });
        } catch { setTimeout(paso, 0); }
      } catch { setTimeout(paso, 0); }
    };
    setTimeout(paso, 0);
  }
'''

i0 = t.index(INICIO)
i1 = t.index(FIN)
t = t[:i0] + NUEVO + t[i1:]
P.write_text(t)
print('_loadVoice → worker + fallback escalonado')
