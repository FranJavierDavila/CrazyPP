#!/usr/bin/env python3
"""CH1 · espeja las ediciones CH1 de c12 en public/game.html.
Cada ancla debe aparecer el número esperado de veces; si no, ABORTA sin escribir."""
import sys
from pathlib import Path

GAME = Path('/home/z/my-project/public/game.html')

# (old, new, esperado)
PARES = [
# 1 · constructor: persistencia ppEstiloCH1 (el comentario CH1 ya entró con el catálogo? NO: entra aquí)
("""    this.ppEstilo = (() => {
      try { return localStorage.getItem('pp_estilo_v1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();""",
"""    this.ppEstilo = (() => {
      try { return localStorage.getItem('pp_estilo_v1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();
    // CH1 (v3.15.0) · ESTILO TÁCTICO IA (AI_STYLE_PROFILES): 'auto' sigue a
    // los rivales (carrera/campeonato/reto vía el mapa M5a→CH1), 'clasico' =
    // capa dormida (legado byte a byte). Arcade NO se ofrece aquí: vive SOLO
    // en duelos locos / campeonatos con reglas especiales (el resolver lo
    // degrada a allround en modos competitivos/estándar).
    this.ppEstiloCH1 = (() => {
      try { return localStorage.getItem('pp_estilo_ch1') || 'clasico'; }
      catch (e) { return 'clasico'; }
    })();""", 1),
# 2 · applyAISkill tail
("""    this._aiKAplica();
    this._rivStyleAplicar();   // r95: estilo del rival vigente en cada recalculo
  }""",
"""    this._aiKAplica();
    this._rivStyleAplicar();   // r95: estilo del rival vigente en cada recalculo
    this._estiloCH1Aplicar();  // CH1: perfil táctico vigente en cada recalculo
  }""", 1),
# 3 · métodos nuevos tras _estiloActivo
("""    if (!this.ppEstilo || this.ppEstilo === 'clasico') return null;
    return OPPONENT_STYLES.find((s) => s.id === this.ppEstilo) || null;
  }""",
"""    if (!this.ppEstilo || this.ppEstilo === 'clasico') return null;
    return OPPONENT_STYLES.find((s) => s.id === this.ppEstilo) || null;
  }

  /** CH1 (v3.15.0) · resuelve el PERFIL TÁCTICO activo de la IA:
   *  kill-switch → selección explícita (partida/entrenamiento) → 'auto'
   *  (mapa M5a→CH1 de carrera/campeonato/reto) → null (legado). El arcade
   *  SOLO es nativo en duelos locos / campeonatos con reglas especiales
   *  (AI_STYLE_TUNE.arcadesPermitidos): en modos competitivos/estándar se
   *  DEGRADA a allround. Online (palas humanas) siempre null. */
  _estiloCH1Perfil() {
    if (!AI_STYLE_TUNE.enabled) return null;
    if (this.net && this.net.online) return null;
    const sel = this.ppEstiloCH1 || 'clasico';
    if (sel === 'clasico') return null;
    let id = null;
    if (sel !== 'auto') id = sel;
    else {
      const est = this._estiloActivo();
      id = est ? (AI_STYLE_CH1_MAPA[est.id] || null) : null;
    }
    if (!id) return null;
    const p = AI_STYLE_PROFILES[id];
    if (p && p.arcade) {
      let champId = null;
      try {
        champId = (this.champs && this.champs.active &&
          this.champs.active.man && this.champs.active.man.id) || null;
      } catch { /* */ }
      return estiloCH1PermiteArcade(champId) ? p : AI_STYLE_PROFILES.allround;
    }
    return p || null;
  }

  /** CH1 · aplica el perfil resuelto a las palas IA del núcleo (rival,
   *  rival 2 de dobles y demo). null = decisión legada byte a byte. */
  _estiloCH1Aplicar() {
    const p = this._estiloCH1Perfil();
    this.ai.estiloCH1 = p;
    if (this.aiRiv2) this.aiRiv2.estiloCH1 = p;   // el rival 2 juega con el 1
    if (this.demoAI) this.demoAI.estiloCH1 = p;   // el demo espeja (como r95)
    return p;
  }

  /** CH1 · etiqueta del selector (bilingüe, sin claves T nuevas). */
  _estiloCH1Etiqueta() {
    const sel = this.ppEstiloCH1 || 'clasico';
    const en = __ppLang === 'en';
    if (sel === 'clasico') return en ? 'Classic (off)' : 'Clásico (apagado)';
    if (sel === 'auto') return en ? 'Auto (follows rival)' : 'Auto (sigue al rival)';
    const p = AI_STYLE_PROFILES[sel];
    return p ? (en ? p.en : p.es) : sel;
  }""", 1),
# 4 · ctx netTouched (3 call-sites: rival, compañero, rival 2)
("      rallyHits: this.rules.rallyHits,",
"""      rallyHits: this.rules.rallyHits,
      netTouched: this.rules.netTouched === true,   // CH1: flanco de roce de cinta""", 3),
# 5 · onMatchStart CH1 HUD/estado/telemetría
("""        if (this.ppEstilo && this.ppEstilo !== 'clasico' &&
            !(this.net && this.net.online)) {
          try { __PP_TELE.ev('ai_style', { est: this.ppEstilo, dif: this.difficulty }); } catch (eAS) { /* */ }
        }""",
"""        if (this.ppEstilo && this.ppEstilo !== 'clasico' &&
            !(this.net && this.net.online)) {
          try { __PP_TELE.ev('ai_style', { est: this.ppEstilo, dif: this.difficulty }); } catch (eAS) { /* */ }
        }
        // CH1 (v3.15.0) · ESTILO TÁCTICO EN HUD/ESTADO: cartel del árbitro
        // al empezar + estado consultable (rules.estiloIAActivo) + telemetría.
        // Ocultamiento en MÁXIMA FLUIDEZ (perf.ffr 'max'): la capa sigue
        // activa en cancha, el HUD calla.
        try {
          const perCH1 = this._estiloCH1Aplicar();
          const hudOculto = this.perf && this.perf.ffr === 'max';
          this.rules.estiloIAActivo = (perCH1 && !hudOculto &&
            !(this.net && this.net.online))
            ? (__ppLang === 'en' ? perCH1.en : perCH1.es) : null;
          if (this.rules.estiloIAActivo) {
            this.rules.message = __ppLang === 'en'
              ? 'Rival style: ' + perCH1.en
              : 'Estilo del rival: ' + perCH1.es;
          }
          if (perCH1 && !(this.net && this.net.online)) {
            try { __PP_TELE.ev('ai_style_ch1',
              { est: perCH1.id, dif: this.difficulty }); } catch (eAS2) { /* */ }
          }
        } catch (eCH1) { this.rules.estiloIAActivo = null; }""", 1),
# 6 · fila del selector en AJUSTES › JUEGO
("""          { id: 'estilo:next', icono: 'partido',
            izq: { id: 'estilo:prev', et: '‹' }, et: T('estilo_lbl'),
            sk: (() => {
              const estAct = OPPONENT_STYLES.find((s0) => s0.id ===
                (this.ppEstilo || 'clasico')) || OPPONENT_STYLES[0];
              return __ppLang === 'en' ? estAct.en : estAct.es;
            })(), act: this.ppEstilo !== 'clasico' },""",
"""          { id: 'estilo:next', icono: 'partido',
            izq: { id: 'estilo:prev', et: '‹' }, et: T('estilo_lbl'),
            sk: (() => {
              const estAct = OPPONENT_STYLES.find((s0) => s0.id ===
                (this.ppEstilo || 'clasico')) || OPPONENT_STYLES[0];
              return __ppLang === 'en' ? estAct.en : estAct.es;
            })(), act: this.ppEstilo !== 'clasico' },
          // CH1 (v3.15.0) · ESTILO TÁCTICO IA: clasico/auto + 4 perfiles.
          // Arcade NO está en el ciclo: vive SOLO en campeonatos con reglas
          // especiales (AI_STYLE_TUNE.arcadesPermitidos).
          { id: 'estiloch1:next', icono: 'partido',
            izq: { id: 'estiloch1:prev', et: '‹' },
            et: __ppLang === 'en' ? 'IA tactical style' : 'Estilo táctico IA',
            sk: this._estiloCH1Etiqueta(), act: this.ppEstiloCH1 !== 'clasico' },""", 1),
# 7 · caso del despachador
("""        this.rules.message = T('msg_estilo', { v: __ppLang === 'en' ? OPPONENT_STYLES[ni0].en : OPPONENT_STYLES[ni0].es });
        this.audio.playOsc(720, 900, 0.06, 'sine', 0.14, 0);
        this.drawMenu();
        break;
      }""",
"""        this.rules.message = T('msg_estilo', { v: __ppLang === 'en' ? OPPONENT_STYLES[ni0].en : OPPONENT_STYLES[ni0].es });
        this.audio.playOsc(720, 900, 0.06, 'sine', 0.14, 0);
        this.drawMenu();
        break;
      }
      case 'estiloch1': {
        // CH1 (v3.15.0) · cicla clasico → auto → looper → chopper → allround
        // → counter. Persiste en pp_estilo_ch1 y recalcula EN VIVO.
        const CH1_CICLO = ['clasico', 'auto', 'looper', 'chopper',
          'allround', 'counter'];
        const CH1_NOMBRES = {
          clasico: ['Clásico', 'Classic'],
          auto: ['Automático', 'Auto'],
          looper: ['Looper', 'Looper'],
          chopper: ['Chopper', 'Chopper'],
          allround: ['All-round', 'All-round'],
          counter: ['Contraataque', 'Counter'],
        };
        const iCH1 = CH1_CICLO.indexOf(this.ppEstiloCH1 || 'clasico');
        const nCH1 = (iCH1 + (arg === 'prev' ? -1 : 1) + CH1_CICLO.length) % CH1_CICLO.length;
        this.ppEstiloCH1 = CH1_CICLO[nCH1];
        try { localStorage.setItem('pp_estilo_ch1', this.ppEstiloCH1); } catch { /* */ }
        this.applyAISkill();
        const nomCH1 = CH1_NOMBRES[this.ppEstiloCH1] || ['Clásico', 'Classic'];
        this.rules.message = __ppLang === 'en'
          ? 'IA style: ' + nomCH1[1]
          : 'Estilo IA: ' + nomCH1[0];
        this.audio.playOsc(720, 900, 0.06, 'sine', 0.14, 0);
        this.drawMenu();
        break;
      }""", 1),
]


def main() -> None:
    txt = GAME.read_text(encoding='utf-8')
    for i, (old, new, esperado) in enumerate(PARES, 1):
        n = txt.count(old)
        if n != esperado:
            sys.exit(f'FALLO par {i}: ancla aparece {n} veces (esperado {esperado}):\n  {old[:90]!r}')
    for i, (old, new, esperado) in enumerate(PARES, 1):
        txt = txt.replace(old, new)
    GAME.write_text(txt, encoding='utf-8')
    print(f'OK: {len(PARES)} parches CH1 espejados en game.html')


if __name__ == '__main__':
    main()
