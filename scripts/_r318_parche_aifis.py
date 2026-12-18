#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r-CH2 (fase 318) · ESTILOS TÁCTICOS Y REACCIONES REALISTAS DE IA
(v3.15.0-CH1) — parche en DOBLE PISTA (patrón _r313_parche_ch1):
  1. FUENTES: src/game/core/{c06,c12,c00} (espejo del rebuild integral).
  2. ARTEFACTO: public/game.html (monolito con las capas PAL1/FLU1/CH1
     intactas — el rebuild desde fuentes las destruiría, lección FLU1).

Contenido:
  · c06 — catálogo AI_STYLE_PROFILES (looper/chopper/allround/counter/
    arcade) + AI_STYLE_TUNE (kill-switches vivos window.__PP_AI_STYLE)
    + hooks en OpponentAI: setEstiloFisico, misread del giro entrante
    (sesgo/ruido determinista por semilla de punto), lag de tempo y de
    roce de red/cinta, firma de golpe (pesos, profundidad, arco/margen
    de red, giro de salida con compensación del giro leído). CERO
    asignaciones por frame; la ecuación compartida NO se toca.
  · c12 — selección pp_aifis_v1 (‹ › AJUSTES › JUEGO), resolución por
    modo (online/calib/tutorial = legado; entrenamiento admite; arcade
    sólo duelos locos/campeonatos con powers → si no degrada a
    allround), aplicación a la IA + anuncio en HUD respetando Máxima
    Fluidez (perf.maxFluidez).
  · c00 — claves i18n aifis_lbl / msg_aifis (es+en).

Módulo externo physics_engine.js: SIN TOCAR (sin bump, patrón §180).
Uso: python3 scripts/_r318_parche_aifis.py [--regolden]
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / 'src' / 'game'
GAME = RAIZ / 'public' / 'game.html'
GOLDEN = SRC / 'GOLDEN_SHA256.txt'
VJSON = SRC / 'VERSION.json'

# ══════════════════════════════════ C06 ══════════════════════════════════

CATALOG = '''\
/* =====================================================================
 *  CH2 · ESTILOS TÁCTICOS Y REACCIONES REALISTAS DE IA (v3.15.0-CH1)
 *  --------------------------------------------------------------------
 *  Catálogo DECLARATIVO de perfiles físicos de la IA. La ecuación
 *  compartida (RK4 1/480 · bounceOnTable · ITTF spin) NO se toca: todo
 *  el estilo vive en la CAPA DE DECISIÓN — qué lee la IA (error de
 *  lectura del giro entrante, sesgo/ruido DETERMINISTA acotado por la
 *  semilla del punto según spinRead y la intensidad del efecto), cuándo
 *  reacciona (lag ante cambios bruscos de ritmo y tras ROCE de red/
 *  cinta — softNet/cintaGrazeMu ya cambian el vuelo de verdad, la IA
 *  los sufre mirando SOLO la bola pública) y qué blanco/profundidad/
 *  arco/giro elige antes de llamar a computeShotVelocityReal, que
 *  sigue resolviendo la física REAL: bounceOnTable y el vuelo deciden
 *  el resultado. Sin trampas de motor, sin asignaciones por frame
 *  (estado preasignado en OpponentAI — rendimiento VR Quest) y con
 *  KILL-SWITCHES VIVOS (patrón FEEL2_TUNE/FIS7): window.__PP_AI_STYLE
 *  es el MISMO objeto AI_STYLE_TUNE — enabled = 0 → LEGADO byte a byte.
 *  ===================================================================== */
export const AI_STYLE_PROFILES = {
  looper: {
    es: 'Looper', en: 'Looper',
    esSub: 'Topspin pesado · cruzadas profundas',
    enSub: 'Heavy topspin · deep crosses',
    spinRead: 0.78, sesgoLectura: -0.10, compSpin: 0.55, fragilSide: 0.002,
    lagTempo: 0.06, lagRed: 0.10, margenRed: 0.22,
    pesoSmash: 1.25, pesoDejada: 0.50, pesoPush: 0.70, pesoBloqueo: 0.80,
    depthMin: 0.74, depthMax: 0.94, tMul: 0.94,
    spinTopMul: 1.35, spinBackMul: 0.80, spinSide: 0.55, earlyMul: 1.0,
    arcade: false,
  },
  chopper: {
    es: 'Chopper', en: 'Chopper',
    esSub: 'Cortada defensiva · margen de red · devolución larga',
    enSub: 'Defensive chop · net margin · deep returns',
    spinRead: 0.92, sesgoLectura: 0.05, compSpin: 0.75, fragilSide: 0.002,
    lagTempo: 0.10, lagRed: 0.12, margenRed: 0.45,
    pesoSmash: 0.45, pesoDejada: 0.70, pesoPush: 1.60, pesoBloqueo: 0.60,
    depthMin: 0.55, depthMax: 0.85, tMul: 1.12,
    spinTopMul: 0.85, spinBackMul: 1.55, spinSide: 0.30, earlyMul: 1.08,
    arcade: false,
  },
  allround: {
    es: 'All-round', en: 'All-round',
    esSub: 'Variación de giro, ritmo y colocación',
    enSub: 'Varied spin, pace and placement',
    spinRead: 0.84, sesgoLectura: 0.0, compSpin: 0.55, fragilSide: 0.002,
    lagTempo: 0.08, lagRed: 0.10, margenRed: 0.30,
    pesoSmash: 1.0, pesoDejada: 1.0, pesoPush: 1.0, pesoBloqueo: 1.0,
    depthMin: 0.60, depthMax: 0.94, tMul: 1.02,
    spinTopMul: 1.05, spinBackMul: 1.05, spinSide: 1.0, earlyMul: 1.0,
    arcade: false,
  },
  counter: {
    es: 'Contraatacador', en: 'Counter-hitter',
    esSub: 'Golpe temprano · ritmo tenso · frágil al sidespin pesado',
    enSub: 'Early hit · tight pace · fragile vs heavy sidespin',
    spinRead: 0.70, sesgoLectura: -0.15, compSpin: 0.35, fragilSide: 0.006,
    lagTempo: 0.04, lagRed: 0.14, margenRed: 0.18,
    pesoSmash: 1.20, pesoDejada: 0.40, pesoPush: 0.60, pesoBloqueo: 1.40,
    depthMin: 0.66, depthMax: 0.92, tMul: 0.88,
    spinTopMul: 1.10, spinBackMul: 0.90, spinSide: 0.25, earlyMul: 0.78,
    arcade: false,
  },
  arcade: {
    es: 'Arcade', en: 'Arcade',
    esSub: 'Sólo duelos locos y campeonatos con reglas especiales',
    enSub: 'Crazy duels and championships with special rules only',
    spinRead: 0.55, sesgoLectura: -0.25, compSpin: 0.20, fragilSide: 0.008,
    lagTempo: 0.12, lagRed: 0.12, margenRed: 0.35,
    pesoSmash: 1.60, pesoDejada: 0.90, pesoPush: 0.90, pesoBloqueo: 0.70,
    depthMin: 0.35, depthMax: 0.94, tMul: 0.95,
    spinTopMul: 1.45, spinBackMul: 1.30, spinSide: 1.6, earlyMul: 0.85,
    arcade: true,
  },
};
export const AI_STYLE_TUNE = {
  enabled: 1,   // maestro: 0 = LEGADO byte a byte (ninguna ruta nueva corre)
  misread: 1,   // error de lectura del giro entrante (sesgo/ruido por semilla)
  tempo: 1,     // lag ante cambios de ritmo y roces de red/cinta
  brush: 1,     // selección de blanco, profundidad, arco y giro por estilo
};
try {
  window.__PP_AI_STYLE = AI_STYLE_TUNE;                  // kill-switches VIVOS
  window.__PP_AI_STYLE_PROFILES = AI_STYLE_PROFILES;     // catálogo para QA
} catch (e) { /* headless: la QA importa los símbolos */ }

export class OpponentAI {'''

PALAVIS_OLD = '''    this._palaVis = this.pos.clone();
  }'''

FIELDS = '''    this._palaVis = this.pos.clone();
    // CH2 · ESTILOS TÁCTICOS: estado PREASIGNADO (cero asignaciones por
    // frame en el bucle de decisión/golpeo — rendimiento VR Quest).
    // null = comportamiento LEGADO byte a byte (sin estilo físico).
    this.stl = null;                 // perfil activo (AI_STYLE_PROFILES)
    this.stlRead = { x: 0, y: 0 };   // giro entrante LEÍDO (misread acotado)
    this.stlSeed = 0x5EEDC111;       // semilla base del punto (determinista)
    this.stlEstado = 0;              // estado del PRNG mulberry32 (en campo)
    this.stlPuntos = 0;              // semilla de punto: avanza por bola
    this.stlVPrevSq = 0;             // velocidad² observada en el tick anterior
    this.stlVMaxBola = 0;            // pico de velocidad² visto en ESTA bola
    this.stlLagHecho = 0;            // lag de roce de red de esta bola ya pagado
    this.stlTempoHecho = 0;          // lag de acelerón de esta bola ya pagado
    this.stlShockHecho = 0;          // shock de tempo de esta bola ya pagado
    this.stlSalta = 0;               // 1: esta lectura se salta (llega tarde)
  }'''

SETCFG_OLD = '  setConfig(cfg) { this.cfg = cfg; }'

METHODS = '''\
  /* ===== CH2 · API DE ESTILOS TÁCTICOS (v3.15.0-CH1) ================= */
  /** Activa un perfil del catálogo AI_STYLE_PROFILES (null/undefined =
   *  legado byte a byte). El estilo NO toca la física ni las palas
   *  (PAL1 intacto): sólo la lectura, la reacción y la intención que
   *  el solver REAL (computeShotVelocityReal) resuelve después. */
  setEstiloFisico(id) {
    if (!id || !AI_STYLE_TUNE.enabled) { this.stl = null; return; }
    this.stl = AI_STYLE_PROFILES[id] || null;
    if (this.stl) {
      this.stlPuntos = 0;
      this.stlVMaxBola = 0;
      this.stlVPrevSq = 0;
      this.stlLagHecho = 0;
      this.stlTempoHecho = 0;
      this.stlShockHecho = 0;
      this.stlRead.x = 0;
      this.stlRead.y = 0;
    }
  }

  /** PRNG mulberry32 determinista — estado en CAMPO (cero asignaciones):
   *  la MISMA semilla de punto produce la MISMA secuencia de lectura. */
  _stlRnd() {
    let t = (this.stlEstado = (this.stlEstado + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** CH2 · LECTURA DEL GIRO ENTRANTE (una vez por bola): sesgo + ruido
   *  DETERMINISTA acotado por la semilla del punto. El error escala con
   *  la INTENSIDAD del efecto (bola sin giro = lectura perfecta) según
   *  spinRead del estilo. La IA percibe, no modifica: la física manda. */
  _stlLeeGiro(ball) {
    const P = this.stl;
    if (!P || !AI_STYLE_TUNE.enabled || !AI_STYLE_TUNE.misread) return;
    // semilla de punto: cada bola nueva avanza la secuencia determinista
    this.stlPuntos = (this.stlPuntos + 1) >>> 0;
    this.stlEstado = (this.stlSeed ^
      Math.imul(this.stlPuntos, 0x9E3779B9)) >>> 0;
    // intensidad del efecto: |spin| real acotado a efectos humanos (/80)
    const intens = Math.min(1, Math.sqrt(
      ball.spin.x * ball.spin.x + ball.spin.y * ball.spin.y) / 80);
    const ruido = (1 - P.spinRead) * intens;
    const f = 1 + P.sesgoLectura * ruido +
      (this._stlRnd() * 2 - 1) * ruido;
    this.stlRead.x = ball.spin.x * f;
    this.stlRead.y = ball.spin.y * f;
    // fragilidad al sidespin pesado: margen de colocación de ESTA bola
    // (multiplica el error ya sorteado — el draw legacy queda intacto)
    this.errX *= 1 + Math.min(0.8,
      Math.abs(this.stlRead.y) * P.fragilSide * 4);
    this.errY *= 1 + Math.min(0.4,
      Math.abs(this.stlRead.x) * P.fragilSide * 2);
  }

  setConfig(cfg) { this.cfg = cfg; }'''

TICK_OLD = '''        this.predictTimer = this.cfg.predictInterval;
        const strike = predictStrike(ball, sign, ctx.validBounce);'''

TICK = '''\
        this.predictTimer = this.cfg.predictInterval *
          (this.stl && AI_STYLE_TUNE.enabled ? this.stl.earlyMul : 1);
        // CH2 · TEMPO Y ROCES (una vez por bola cada palanca): el roce de
        // red/cinta MATA la velocidad de la bola (softNet/cintaGrazeMu
        // cambian el vuelo de VERDAD) y un golpe mucho más rápido de lo
        // visto cuesta reacción. Honestidad: sólo mira la bola pública;
        // la física, el árbitro y la ecuación compartida no se tocan.
        this.stlSalta = 0;
        const vSqNow = ball.vel.lengthSq();
        if (this.stl && AI_STYLE_TUNE.enabled && AI_STYLE_TUNE.tempo) {
          if (this.stlVPrevSq > 0 && this.predictValid) {
            const ratio = vSqNow / this.stlVPrevSq;
            if (ratio < 0.30 && !this.stlLagHecho) {
              // ROCE DE RED/CINTA: la bola sale muy cambiada → reacción
              // tardía + margen extra de colocación para ESTA bola
              this.stlLagHecho = 1;
              this.predictTimer += this.stl.lagRed;
              this.errX *= 1 + this.stl.lagRed * 1.5;
              this.errY *= 1 + this.stl.lagRed * 0.8;
            } else if (ratio > 2.6 && !this.stlTempoHecho) {
              // ACELERÓN BRUSCO en pleno rallye (portal/recarga): lag
              this.stlTempoHecho = 1;
              this.predictTimer += this.stl.lagTempo;
            }
          }
          // bola NUEVA mucho más rápida que el pico visto: SHOCK DE TEMPO
          // — esta lectura se SALTA (llega tarde de verdad al próximo tick)
          if (!this.predictValid && !this.stlShockHecho &&
              this.stlVMaxBola > 0 && vSqNow > this.stlVMaxBola * 2.9) {
            this.stlShockHecho = 1;
            this.predictTimer += this.stl.lagTempo;
            this.stlSalta = 1;
          }
        }
        this.stlVPrevSq = vSqNow;
        const strike = this.stlSalta
          ? null : predictStrike(ball, sign, ctx.validBounce);'''

READ_OLD = '''            this.errY = gauss() * this.cfg.errStd * 0.6 * eMulIA;
            this.predict.copy(strike.point);'''

READ = '''\
            this.errY = gauss() * this.cfg.errStd * 0.6 * eMulIA;
            // CH2 · lectura del giro entrante de la bola nueva (UNA vez
            // por bola) + arranque del seguimiento del ritmo de ESTA bola
            this._stlLeeGiro(ball);
            this.stlVMaxBola = ball.vel.lengthSq();
            this.stlVPrevSq = 0;
            this.stlLagHecho = 0;
            this.stlTempoHecho = 0;
            this.stlShockHecho = 0;
            this.predict.copy(strike.point);'''

KIND_OLD = '''    let kind = 'drive';
    const rShot = Math.random();
    if (high && rShot < this.cfg.smash) {
      kind = 'smash';
    } else if (oppDeep && !low && (ctx.rallyHits || 0) >= 2 && rShot < this.cfg.smash + 0.32) {
      kind = 'dejada';
    } else if (low && rShot < 0.5) {
      kind = 'push';
    } else if (ballSpeed > 6.5 && rShot < 0.3) {
      kind = 'bloqueo';
    }'''

KIND = '''\
    // CH2 · SELECCIÓN PONDERADA POR ESTILO (los ternarios devuelven 1
    // sin estilo → comparaciones LEGADO idénticas, un solo sorteo como
    // siempre: mismo Math.random, mismo golpe).
    const stlAct = (this.stl && AI_STYLE_TUNE.enabled && AI_STYLE_TUNE.brush)
      ? this.stl : null;
    let kind = 'drive';
    const rShot = Math.random();
    if (high && rShot < this.cfg.smash * (stlAct ? stlAct.pesoSmash : 1)) {
      kind = 'smash';
    } else if (oppDeep && !low && (ctx.rallyHits || 0) >= 2 &&
        rShot < this.cfg.smash * (stlAct ? stlAct.pesoSmash : 1) +
        0.32 * (stlAct ? stlAct.pesoDejada : 1)) {
      kind = 'dejada';
    } else if (low && rShot < 0.5 * (stlAct ? stlAct.pesoPush : 1)) {
      kind = 'push';
    } else if (ballSpeed > 6.5 &&
        rShot < 0.3 * (stlAct ? stlAct.pesoBloqueo : 1)) {
      kind = 'bloqueo';
    }'''

BRUSH_OLD = '''        spinX = -sign * (9 + Math.random() * 9);
    }'''

BRUSH = '''\
        spinX = -sign * (9 + Math.random() * 9);
    }
    // CH2 · FIRMA DEL ESTILO: profundidad, arco (margen de red) y giro
    // de salida — la INTENCIÓN es del estilo; el RESULTADO lo resuelven
    // el vuelo real, bounceOnTable y la red (la ecuación compartida
    // manda). El giro compensa el giro LEÍDO: lift contra cortada,
    // plana contra liftado (corrección acotada ±12 unidades de spin).
    if (stlAct) {
      depthRel = stlAct.depthMin +
        (stlAct.depthMax - stlAct.depthMin) * this._stlRnd();
      T *= stlAct.tMul;
      // MARGEN DE RED: bolas bajas suben el arco según el estilo (el
      // chopper las levanta con margen; el counter pasa rasante)
      if (_aiInt.y < DIMS.tableTopY + 0.20) T *= (1 + stlAct.margenRed);
      T = Math.max(T, this.cfg.minT * 0.6);
      // firma de giro: topspin del looper, cortada del chopper…
      spinX *= (-spinX * sign) > 0 ? stlAct.spinTopMul
        : stlAct.spinBackMul;
      // compensación del giro ENTRANTE LEÍDO (misread): lift contra
      // backspin leído, bloqueo/plana contra topspin leído
      spinX += Math.max(-12, Math.min(12,
        -sign * stlAct.compSpin * this.stlRead.x * 0.15));
      spinX = Math.max(-30, Math.min(30, spinX));
    }'''

SPINY_OLD = '    const spinY = (Math.random() - 0.5) * 6;'

SPINY = '''\
    const spinY = stlAct
      ? (this._stlRnd() * 2 - 1) * 6 * stlAct.spinSide
      : (Math.random() - 0.5) * 6;'''

# ══════════════════════════════════ C12 ══════════════════════════════════

SEL_OLD = '''    this.ppEstilo = (() => {
      try { return localStorage.getItem('pp_estilo_v1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();'''

SEL = '''\
    this.ppEstilo = (() => {
      try { return localStorage.getItem('pp_estilo_v1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();
    // CH2 · ESTILOS TÁCTICOS DE LA IA (v3.15.0-CH1): perfil FÍSICO del
    // rival (lectura de giro, reacciones de tempo/red, blanco y brush) —
    // canal SEPARADO del estilo visible M5a. Persiste en pp_aifis_v1;
    // 'clasico' = LEGADO byte a byte. Catálogo y kill-switches en c06
    // (window.__PP_AI_STYLE / window.__PP_AI_STYLE_PROFILES).
    this.aiEstiloFis = (() => {
      try { return localStorage.getItem('pp_aifis_v1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();
    this._aifisAnunciado = undefined;   // último estilo RESUELTO anunciado'''

ROW_OLD = '''            })(), act: this.ppEstilo !== 'clasico' },'''

ROW = '''\
            })(), act: this.ppEstilo !== 'clasico' },
          // CH2 · ESTILOS TÁCTICOS: ciclo ‹ › del perfil físico del rival
          // (sk muestra el RESUELTO del modo actual — degradación honesta)
          { id: 'aifis:next', icono: 'partido',
            izq: { id: 'aifis:prev', et: '‹' }, et: T('aifis_lbl'),
            sk: (() => {
              const stA = this._estiloFisicoActivo();
              const defA = stA && window.__PP_AI_STYLE_PROFILES
                ? window.__PP_AI_STYLE_PROFILES[stA] : null;
              return defA ? (__ppLang === 'en' ? defA.en : defA.es)
                : 'Clásico';
            })(), act: this.aiEstiloFis !== 'clasico' },'''

CASE_OLD = '''      case 'carrera': {'''

CASE = '''\
      case 'aifis': {
        // CH2 · ESTILOS TÁCTICOS: ‹ › cicla clasico → looper → chopper →
        // allround → counter → arcade. Persiste en pp_aifis_v1 y aplica
        // el perfil EN VIVO (applyAISkill → _estiloFisicoAplicar anuncia
        // el RESUELTO, con la degradación honesta del arcade fuera de
        // duelos locos/campeonatos con reglas especiales).
        const CICLO = ['clasico', 'looper', 'chopper', 'allround',
          'counter', 'arcade'];
        const idxA = CICLO.indexOf(this.aiEstiloFis || 'clasico');
        const niA = (idxA + (arg === 'prev' ? -1 : 1) + CICLO.length) %
          CICLO.length;
        this.aiEstiloFis = CICLO[niA];
        try { localStorage.setItem('pp_aifis_v1', this.aiEstiloFis); }
        catch { /* */ }
        this.applyAISkill();          // coloca el perfil EN VIVO
        this.audio.playOsc(720, 900, 0.06, 'sine', 0.14, 0);
        this.drawMenu();
        break;
      }
      case 'carrera': {'''

RESOLVER_OLD = '''  _rivStyleAplicar() {
    const st = this._rivStyleCalc();
    if (this.ai) this.ai.style = st;
    if (this.demoAI) this.demoAI.style = st;   // el demo espeja el estilo
  }'''

RESOLVER = '''\
  _rivStyleAplicar() {
    const st = this._rivStyleCalc();
    if (this.ai) this.ai.style = st;
    if (this.demoAI) this.demoAI.style = st;   // el demo espeja el estilo
  }

  /* ======================================================================
   *  CH2 · ESTILOS TÁCTICOS DE LA IA (v3.15.0-CH1) — resolución por modo.
   *  Prioridad: campeonato (rival.estiloFisico del manifest) → partido/
   *  entrenamiento local (elegido en AJUSTES › JUEGO). Reglas de modo:
   *   · NUNCA online (la mesa la acuerda el anfitrión) ni calibración/
   *     tutorial (legado); el ENTRENAMIENTO SÍ admite estilos (practicar
   *     contra un chopper, un looper… es el propósito del catálogo).
   *   · arcade SOLO duelos locos / campeonatos con reglas especiales
   *     (powers del manifest) — fuera se DEGRADA a 'allround' (perfil
   *     estándar del catálogo).
   *   · No toca las palas (PAL1) ni la ecuación compartida: c06 aplica
   *     el perfil SOLO en la capa de decisión del rival.
   *  ====================================================================== */
  _champReglasLocas() {
    try {
      const man = this.champs && this.champs.active && this.champs.active.man;
      return !!(man && man.powers && man.powers.length);
    } catch { return false; }
  }
  _estiloFisicoActivo() {
    if (this.net && this.net.online) return null;
    if (this.calib || this.tutV1) return null;
    const PROFS = (typeof window !== 'undefined' &&
      window.__PP_AI_STYLE_PROFILES) || null;
    if (!PROFS) return null;
    // campeonato: el manifest puede DECLARAR el estilo físico del rival
    if (this.champs && this.champs.active) {
      let ef = null;
      try { ef = this.champs.active.man && this.champs.active.man.rival &&
        this.champs.active.man.rival.estiloFisico; } catch { /* */ }
      if (ef && PROFS[ef]) {
        return (PROFS[ef].arcade && !this._champReglasLocas())
          ? 'allround' : ef;
      }
    }
    const loc = PROFS[this.aiEstiloFis] ? this.aiEstiloFis : null;
    if (loc === 'arcade') {
      // arcade fuera de duelos locos → se degrada al perfil estándar
      return (this.champs && this.champs.active && this._champReglasLocas())
        ? 'arcade' : 'allround';
    }
    return loc;
  }
  _estiloFisicoAplicar() {
    const id = this._estiloFisicoActivo();
    if (this.ai) this.ai.setEstiloFisico(id);
    // DOBLES: el rival 2 corre el MISMO perfil (misma cfg que el rival 1)
    if (this.doblesActivo && this.aiRiv2) this.aiRiv2.setEstiloFisico(id);
    this.aiEstiloFisico = id;   // estado para HUD/sonda (SIEMPRE expone)
    // anuncio en el HUD sólo al CAMBIAR el estilo resuelto (la primera
    // resolución del arranque no suena); Máxima Fluidez lo oculta — el
    // estado sigue expuesto para QA/sonda.
    if (this._aifisAnunciado === undefined && id === null) {
      this._aifisAnunciado = null;   // arranque clásico: sin anuncio
    } else if (id !== this._aifisAnunciado) {
      // CAMBIO del estilo resuelto → anuncio en el HUD (incluido ENTRAR
      // en partido con estilo guardado — la exposición HUD del encargo);
      // Máxima Fluidez lo oculta, el ESTADO sigue expuesto para QA.
      this._aifisAnunciado = id;
      if (!this.perf || !this.perf.maxFluidez) {
        const PROFS = (typeof window !== 'undefined' &&
          window.__PP_AI_STYLE_PROFILES) || null;
        const def = id && PROFS ? PROFS[id] : null;
        try {
          this.rules.message = T('msg_aifis', { v: def ?
            (__ppLang === 'en' ? def.en : def.es) : 'Clásico' });
        } catch { /* sin rules aún (arranque) */ }
      }
    }
  }'''

AIAPPLY_OLD = '''      this.aiComp.setConfig(scalePreset(AI_PRESETS.easy, 1));
    }
  }'''

AIAPPLY = '''\
      this.aiComp.setConfig(scalePreset(AI_PRESETS.easy, 1));
    }
    // CH2 · ESTILO TÁCTICO: perfil físico del rival (lectura/tempo/brush)
    // — canal propio, sin tocar las palas (PAL1) ni la física compartida
    this._estiloFisicoAplicar();
  }'''

# ══════════════════════════════════ C00 ══════════════════════════════════

ES_OLD = "    msg_estilo: 'Rival: {v} · misma física, otro carácter',"

ES_KEY = '''\
    msg_estilo: 'Rival: {v} · misma física, otro carácter',
    // CH2 · ESTILOS TÁCTICOS: selector y anuncio del perfil físico
    aifis_lbl: 'Estilo físico del rival',
    msg_aifis: 'Rival (físico): {v}','''

EN_OLD = "    msg_estilo: 'Rival: {v} · same physics, new character',"

EN_KEY = '''\
    msg_estilo: 'Rival: {v} · same physics, new character',
    // CH2 · TACTICAL AI STYLES: physical-style selector and announcement
    aifis_lbl: 'Rival physical style',
    msg_aifis: 'Rival (physical): {v}','''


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


PARES_C06 = [
    ('export class OpponentAI {', CATALOG),
    (PALAVIS_OLD, FIELDS),
    (SETCFG_OLD, METHODS),
    (TICK_OLD, TICK),
    (READ_OLD, READ),
    (KIND_OLD, KIND),
    (BRUSH_OLD, BRUSH),
    (SPINY_OLD, SPINY),
]

PARES_C12 = [
    (SEL_OLD, SEL),
    (ROW_OLD, ROW),
    (CASE_OLD, CASE),
    (RESOLVER_OLD, RESOLVER),
    (AIAPPLY_OLD, AIAPPLY),
]

PARES_C00 = [
    (ES_OLD, ES_KEY),
    (EN_OLD, EN_KEY),
]


def main():
    regolden = '--regolden' in sys.argv

    # ---- fuentes (espejo del rebuild integral) ----
    c06 = (SRC / 'core' / 'c06_logros_stats_ia_rival.js').read_text('utf-8')
    c06 = aplica(c06, PARES_C06, 'c06')
    (SRC / 'core' / 'c06_logros_stats_ia_rival.js').write_text(c06, 'utf-8')

    c12 = (SRC / 'core' / 'c12_pingponggame.js').read_text('utf-8')
    c12 = aplica(c12, PARES_C12, 'c12')
    (SRC / 'core' / 'c12_pingponggame.js').write_text(c12, 'utf-8')

    c00 = (SRC / 'core' / 'c00_pre_three.js').read_text('utf-8')
    c00 = aplica(c00, PARES_C00, 'c00')
    (SRC / 'core' / 'c00_pre_three.js').write_text(c00, 'utf-8')

    # ---- artefacto (monolito con capas PAL1/FLU1/CH1 intactas) ----
    art = GAME.read_text('utf-8')
    art = aplica(art, [
        ('class OpponentAI {', CATALOG.replace(
            'export const AI_STYLE_PROFILES', 'const AI_STYLE_PROFILES')
            .replace('export const AI_STYLE_TUNE', 'const AI_STYLE_TUNE')),
        (PALAVIS_OLD, FIELDS),
        (SETCFG_OLD, METHODS),
        (TICK_OLD, TICK),
        (READ_OLD, READ),
        (KIND_OLD, KIND),
        (BRUSH_OLD, BRUSH),
        (SPINY_OLD, SPINY),
        (SEL_OLD, SEL),
        (ROW_OLD, ROW),
        (CASE_OLD, CASE),
        (RESOLVER_OLD, RESOLVER),
        (AIAPPLY_OLD, AIAPPLY),
        (ES_OLD, ES_KEY),
        (EN_OLD, EN_KEY),
    ], 'game.html')
    GAME.write_text(art, 'utf-8')

    print('PARCHE CH2 APLICADO · fuentes c06/c12/c00 + game.html')

    # ---- verificación de sintaxis ----
    for f in ('core/c06_logros_stats_ia_rival.js', 'core/c12_pingponggame.js',
              'core/c00_pre_three.js'):
        r = subprocess.run(['node', '--check', str(SRC / f)],
                           capture_output=True, text=True)
        if r.returncode != 0:
            raise SystemExit(f'SINTAXIS FALLA en {f}:\n{r.stderr[:800]}')
    print('node --check fuentes OK')

    # ---- módulo externo SIN tocar (cmp byte a byte) ----
    r = subprocess.run(['cmp', str(SRC / 'modules' / 'physics_engine.js'),
                        str(RAIZ / 'public' / 'modules' / 'physics_engine.js')])
    if r.returncode != 0:
        raise SystemExit('MÓDULO DESINCRONIZADO src↔public/modules')
    print('cmp módulo físico src↔public byte a byte OK (sin bump)')

    if regolden:
        sha = hashlib.sha256(GAME.read_bytes()).hexdigest()
        tam = GAME.stat().st_size
        vdat = json.loads(VJSON.read_text('utf-8'))
        GOLDEN.write_text(
            f'# SHA256 del game.html que produjo esta división '
            f'({vdat["version"]}, fase {vdat.get("fase")} · '
            f'{vdat.get("faseNombre", "")}; golden re-estampado en el '
            f'parche CH2 doble pista (patrón _r313_regolden)\n{sha}\n',
            encoding='utf-8')
        vdat['golden'] = sha
        vdat['tamano'] = tam
        VJSON.write_text(json.dumps(vdat, ensure_ascii=False, indent=2) + '\n',
                         encoding='utf-8')
        print(f'regolden: {sha[:16]}… ({tam:,} B) · sello '
              f'{vdat["version"]} SE MANTIENE')


if __name__ == '__main__':
    main()
