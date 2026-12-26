#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MAGIA2 · fase 337 · parche del módulo Magia + sellos (DOBLE PISTA con anclas
ÚNICAS — aborta si un ancla no aparece exactamente 1 vez, doctrina §187).
"""
import io, json, os, sys, shutil

RAIZ = '/home/z/my-project'
MOD = RAIZ + '/public/championships/magia/index.js'
PAYLOAD = RAIZ + '/scripts/_magia2_pruebas_nuevas.js'
GAME = RAIZ + '/public/game.html'
SW = RAIZ + '/public/sw.js'

def cargar(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()

def guardar(p, t):
    with io.open(p, 'w', encoding='utf-8') as f:
        f.write(t)

def sust(texto, viejo, nuevo, etiqueta, n=1):
    c = texto.count(viejo)
    if c != n:
        sys.exit('FALLO ANCLA [%s]: %d apariciones (esperaba %d)' % (etiqueta, c, n))
    return texto.replace(viejo, nuevo)

def region(texto, marca, fin_marca, etiqueta):
    """Devuelve (ini, fin) de la región entre el `/* ===` que precede a `marca`
    y el `/* ===` que precede a `fin_marca`."""
    p = texto.find(marca)
    if p < 0:
        sys.exit('FALLO MARCA [%s]: no encontrada' % etiqueta)
    ini = texto.rfind('/* ============================================================================', 0, p)
    if ini < 0:
        sys.exit('FALLO REGIÓN [%s]: sin cabecera' % etiqueta)
    q = texto.find(fin_marca)
    if q < 0:
        sys.exit('FALLO MARCA-FIN [%s]: no encontrada' % etiqueta)
    fin = texto.rfind('/* ============================================================================', 0, q)
    if fin <= ini:
        sys.exit('FALLO REGIÓN [%s]: límites cruzados' % etiqueta)
    return ini, fin

print('== MAGIA2 · parche del módulo Magia ==')
mod = cargar(MOD)
orig_mod = mod

# ---------------------------------------------------------------- cabecera --
HEADER = '''/* ============================================================================
 *  MAGIA2 · fase 337 (módulo v33) · «PRUEBAS MÁGICAS» — REDISEÑO de las dos
 *  pruebas de habilidad (aprobado por el dueño, opción A):
 *   · ETAPA 2 · «LA RECETA DEL GRIMORIO»: atril con la receta de 3
 *     ingredientes EN ORDEN (ojo de sapo · seta · polvo de estrella), 3
 *     frascos-diana con HALO en el activo y caldero receptor. Frasco
 *     equivocado = apagado 3 s con vapor negro SIN perder progreso.
 *     Estrellas: 3 sin fallos · 2 ≤2 fallos · 1 completar.
 *   · ETAPA 4 · «LA BOLA LOCA SE ESCAPA»: la pócima salió MAL y la bola loca
 *     (poder nº 15, nacida en este salón) escapa del laboratorio. Rally de
 *     captura con estados anunciados 0,8 s antes por pictograma (grande ·
 *     diminuta · fantasma · deriva); los botes limpios del jugador llenan 3
 *     jaulas de luz (5/10/15, ajustable); la racha cortada EN SECO dos veces
 *     seguidas ROMPE la jaula en curso; cierre: la bola se encoge en el
 *     sombrero del mago, jaula DORADA y risa.
 *   · EL MAGO SE QUEDA (MAESTRO DE CEREMONIAS en pruebas — re-especificación
 *     del guard v2.63): visible en su hueco del salón, poses por progreso y
 *     eventos (mcUpdate), voz por los cauces AUD334 (risa/enfado por archivo
 *     con respaldo sintético). SIN motor de emociones de duelo ni taunts;
 *     _rivalOn sigue en false (cero superpoderes en pruebas).
 *   · EL ORBE SALE DE MAGIA (posible renacimiento como reto rejugable o en
 *     la Academia): OrbeMagico, su cfg LEVEL/ORBE_COMPLEJO, la pistola, el
 *     bloque-reloj y la bola negra-bomba se retiran del módulo.
 *   · ARTE con FALLBACK PINTADO (frascos, caldero, jaulas, pictogramas,
 *     receta del atril) y overrides por manifest (bloques receta/escape).
 *     PRESUPUESTO QUEST: instancias perezosas (máx. 2 pruebas), pools
 *     pre-creados, cero asignaciones por frame, dispose() completo. La
 *     física de bola del núcleo NO se toca (SHA 2cefe047) — las pruebas
 *     usan testStep/testActive como el orbe de siempre.
 *  ============================================================================
'''
mod = HEADER + mod

# --------------------------------------------------------------- TXT (es) --
VIEJO_ES_ANN = """    announce: 'Bienvenido al Nuevo truco de Magia. Vence a WIZARD y destruye sus orbes mágicos.',
    // v2.106 · cartel explicativo de la prueba del ORBE MÁGICO
    instr_orb_t: 'PRUEBA · EL ORBE MÁGICO',
    instr_orb: [
      'Una ESFERA de bloques mágicos flota ante ti: golpéala con la BOLA usando las PALAS para romper sus bloques.',
      'Se rompe por CAPAS: primero la corteza, luego el interior… hasta apagar el NÚCLEO que brilla.',
      'Tendrás tiempo extra y una PISTOLA MÁGICA en la mano libre para rematar los bloques que la bola no alcanza.',
      'En la versión COMPLEJA el orbe gira y se protege más: ¡calcula bien los ángulos!',
    ],"""
NUEVO_ES_ANN = """    announce: 'Bienvenido al Nuevo truco de Magia. Vence a WIZARD y supera sus pruebas mágicas.',
    // MAGIA2 · fase 337 · carteles explicativos de las DOS pruebas nuevas
    instr_t2_t: 'PRUEBA · LA RECETA DEL GRIMORIO',
    instr_t2: [
      '¡La pócima del campeonato está a medias! El atril del mago muestra la RECETA: tres ingredientes EN ORDEN.',
      'Golpea la BOLA en el frasco del ingrediente que toca (el que tiene HALO dorado). Cada acierto vuela al CALDERO.',
      'Frasco equivocado: se apaga 3 segundos con vapor negro… pero NO pierdes lo conseguido.',
      'Tres aciertos y el caldero ERUPCIONA. ¡Sin fallos = 3 estrellas!',
    ],
    instr_t4_t: 'PRUEBA · LA BOLA LOCA SE ESCAPA',
    instr_t4: [
      '¡La pócima salió MAL y la BOLA LOCA ha escapado del laboratorio!',
      'Devuélvela a su jaula: cada GOLPE LIMPIO llena la JAULA DE LUZ en curso (5 · 10 · 15 golpes).',
      'Sus ESTADOS se anuncian 0,8 s antes por pictograma: GRANDE · DIMINUTA · FANTASMA · DERIVA.',
      'Si la racha se corta EN SECO dos veces seguidas, la jaula en curso SE ROMPE. ¡Tres jaulas y vuelve al sombrero!',
    ],"""
mod = sust(mod, VIEJO_ES_ANN, NUEVO_ES_ANN, 'txt-es-ann')

mod = sust(mod, "    msg_enter: '¡NUEVO TRUCO DE MAGIA! Destruye el ORBE MÁGICO',",
           "    msg_enter: '¡NUEVO TRUCO DE MAGIA! Supera las pruebas del mago',", 'txt-es-enter')
mod = sust(mod, "    cartel_new: '¡EL ORBE MÁGICO!',", "    cartel_new: '¡PRUEBA MÁGICA!',", 'txt-es-cartel')
mod = sust(mod, "    cartel_vs: 'Intento {n} · destruye el orbe entero',",
           "    cartel_vs: 'Intento {n} · supera la prueba',", 'txt-es-cartelvs')
mod = sust(mod, "    rank_empty2: '¡Revienta el orbe para abrir tu palmarés!',",
           "    rank_empty2: '¡Supera las pruebas para abrir tu palmarés!',", 'txt-es-rankempty')
mod = sust(mod, "    win_title: '¡ORBE MÁGICO DESTRUIDO!',", "    win_title: '¡PRUEBA SUPERADA!',", 'txt-es-wintitle')
mod = sust(mod, "    lose_title: 'EL ORBE RESISTIÓ',", "    lose_title: 'LA PRUEBA RESISTIÓ',", 'txt-es-losetitle')
mod = sust(mod, "    retry_sub: 'El orbe se reconstruye…',", "    retry_sub: 'La prueba se reinicia…',", 'txt-es-retrysub')

ES_NUEVAS = """    pw_sombras: '¡NOCHE ARCANA! Todo se apaga · la bola BRILLA',
    // MAGIA2 · fase 337 · «LA RECETA DEL GRIMORIO» (etapa 2)
    receta_title: 'LA RECETA',
    receta_hud: 'RECETA · {n}/3 · FALLOS: {f}',
    receta_start: '¡Mira el atril: el primer ingrediente tiene el HALO!',
    receta_ok: '¡{s} al caldero!',
    receta_fail: '¡Ese no era! El frasco se apaga 3 s',
    receta_done: '¡LA PÓCIMA ESTÁ LISTA!',
    receta_win: '¡RECETA COMPLETADA!',
    receta_lose: 'LA PÓCIMA SE ENFRIÓ',
    // MAGIA2 · fase 337 · «LA BOLA LOCA SE ESCAPA» (etapa 4)
    escape_hud: 'JAULAS: {n}/3 · RACHA: {r}/{m}',
    escape_start: '¡La bola loca ha escapado! Llévala a las jaulas',
    escape_state_grande: '¡GRANDE! Bola enorme y lenta',
    escape_state_diminuta: '¡DIMINUTA! Chiquita y rápida',
    escape_state_fantasma: '¡FANTASMA! Casi invisible',
    escape_state_deriva: '¡DERIVA! Se va de lado',
    escape_cage: '¡JAULA {n} COMPLETA!',
    escape_break: '¡La jaula en curso se ha ROTO!',
    escape_done: '¡Al sombrero, bola loca!',
    escape_win: '¡BOLA LOCA CAPTURADA!',
    escape_lose: 'LA BOLA SIGUE SUELTA',
  },
  en: {"""
mod = sust(mod, """    pw_sombras: '¡NOCHE ARCANA! Todo se apaga · la bola BRILLA',
  },
  en: {""", ES_NUEVAS, 'txt-es-nuevas')

# --------------------------------------------------------------- TXT (en) --
VIEJO_EN_ANN = """    announce: 'Welcome to the New Magic Trick. Beat WIZARD and smash his magic orbs.',
    // v2.106 · instruction poster for the MAGIC ORB test
    instr_orb_t: 'TEST · THE MAGIC ORB',
    instr_orb: [
      'A SPHERE of magic bricks floats ahead: hit it with the BALL using your PADDLES to break its bricks.',
      'It breaks by LAYERS: shell first, then the inner layers… until the glowing CORE goes dark.',
      'You get extra time and a MAGIC GUN in your free hand to finish the bricks the ball cannot reach.',
      'In the COMPLEX version the orb spins and protects itself better: mind your angles!',
    ],"""
NUEVO_EN_ANN = """    announce: 'Welcome to the New Magic Trick. Beat WIZARD and pass his magic tests.',
    // MAGIA2 · fase 337 · instruction posters for the TWO new tests
    instr_t2_t: 'TEST · THE GRIMOIRE RECIPE',
    instr_t2: [
      'The championship potion is HALF-DONE! The wizard lectern shows the RECIPE: three ingredients IN ORDER.',
      'Hit the BALL into the jar of the right ingredient (the one with the golden HALO). Each hit flies to the CAULDRON.',
      'Wrong jar: it goes dark for 3 seconds with black smoke… but you DO NOT lose your progress.',
      'Three hits and the cauldron ERUPTS. No mistakes = 3 stars!',
    ],
    instr_t4_t: 'TEST · THE CRAZY BALL ESCAPES',
    instr_t4: [
      'The potion went WRONG and the CRAZY BALL escaped the lab!',
      'Return it to its cage: each CLEAN HIT fills the active LIGHT CAGE (5 · 10 · 15 hits).',
      'Its STATES are announced 0.8 s early by a pictogram: HUGE · TINY · GHOST · DRIFT.',
      'Two dry cuts in a row BREAK the active cage. Three cages and it returns to the hat!',
    ],"""
mod = sust(mod, VIEJO_EN_ANN, NUEVO_EN_ANN, 'txt-en-ann')

mod = sust(mod, "    msg_enter: 'NEW MAGIC TRICK! Destroy the MAGIC ORB',",
           "    msg_enter: 'NEW MAGIC TRICK! Pass the wizard tests',", 'txt-en-enter')
mod = sust(mod, "    cartel_new: 'THE MAGIC ORB!',", "    cartel_new: 'MAGIC TEST!',", 'txt-en-cartel')
mod = sust(mod, "    cartel_vs: 'Attempt {n} · smash the whole orb',",
           "    cartel_vs: 'Attempt {n} · pass the test',", 'txt-en-cartelvs')
mod = sust(mod, "    rank_empty2: 'Blow up the orb to open your record!',",
           "    rank_empty2: 'Pass the tests to open your record!',", 'txt-en-rankempty')
mod = sust(mod, "    win_title: 'MAGIC ORB DESTROYED!',", "    win_title: 'TEST PASSED!',", 'txt-en-wintitle')
mod = sust(mod, "    lose_title: 'THE ORB HELD ON',", "    lose_title: 'THE TEST HELD ON',", 'txt-en-losetitle')
mod = sust(mod, "    retry_sub: 'The orb rebuilds itself…',", "    retry_sub: 'The test restarts…',", 'txt-en-retrysub')

EN_NUEVAS = """    pw_sombras: 'ARCANE NIGHT! Everything goes dark · the ball GLOWS',
    // MAGIA2 · fase 337 · THE GRIMOIRE RECIPE (stage 2)
    receta_title: 'THE RECIPE',
    receta_hud: 'RECIPE · {n}/3 · MISTAKES: {f}',
    receta_start: 'Check the lectern: the first ingredient has the HALO!',
    receta_ok: '{s} into the cauldron!',
    receta_fail: 'Wrong one! That jar goes dark for 3 s',
    receta_done: 'THE POTION IS READY!',
    receta_win: 'RECIPE COMPLETED!',
    receta_lose: 'THE POTION WENT COLD',
    // MAGIA2 · fase 337 · THE CRAZY BALL ESCAPES (stage 4)
    escape_hud: 'CAGES: {n}/3 · STREAK: {r}/{m}',
    escape_start: 'The crazy ball escaped! Get it into the cages',
    escape_state_grande: 'HUGE! Big and slow ball',
    escape_state_diminuta: 'TINY! Small and fast ball',
    escape_state_fantasma: 'GHOST! Almost invisible',
    escape_state_deriva: 'DRIFT! It slides sideways',
    escape_cage: 'CAGE {n} FULL!',
    escape_break: 'The active cage BROKE!',
    escape_done: 'Into the hat, crazy ball!',
    escape_win: 'CRAZY BALL CAPTURED!',
    escape_lose: 'THE BALL IS STILL OUT',
  },
};"""
mod = sust(mod, """    pw_sombras: 'ARCANE NIGHT! Everything goes dark · the ball GLOWS',
  },
};""", EN_NUEVAS, 'txt-en-nuevas')

# ---------------------------------------------------------------- cfg ------
ini = mod.find('/* Parámetros del NIVEL (19 del diseño + ayudas). Los valores de manifest.json')
fin_marca = '/* v2.71 · REGLA FIJA DE DUELOS (cualquier campeonato, siempre)'
fin = mod.find(fin_marca)
if ini < 0 or fin < 0 or fin <= ini:
    sys.exit('FALLO REGIÓN [cfg]: límites')
CFG_NUEVO = """/* MAGIA2 · fase 337 · cfg de las DOS PRUEBAS (sustituyen al orbe). Los
 * valores de manifest.json (bloques «receta»/«escape») se fusionan en
 * caliente en init() — así el artista ajusta SIN tocar código (números y
 * arrays como cageHits). */
const RECETA = {
  timeStart: 150,          // s de reloj (generoso: la dificultad son los fallos)
  jarR: 0.26,              // radio de la DIANA del frasco (m, patrón dianas)
  jarDarkT: 3.0,           // s de frasco apagado por fallo (vapor negro)
  spawnDelay: 0.7,         // s para recambiar la bola tras el lanzamiento
  holdHeight: 0.52,        // arco del bote en espera (v2.62: 0,52 m)
  minBounceHeight: 0.45,   // v2.64: ARCO MÍNIMO de cada bote
  minReturnSpeed: 2.6,     // velocidad mínima de retorno
  attractStrength: 0.5,    // ayuda: la bola curva hacia el frasco ACTIVO
  attractMaxAngle: 18,
  attractRange: 7,
  pointsHit: 100,          // puntos por ingrediente correcto
  pointsPerfect: 250,      // bono SIN fallos
  pointsTime: 50,          // puntos por cada 10 s restantes
  starGood: 2,             // fallos máximos para 2 estrellas (3★ = 0 fallos)
};

/* MAGIA2 · fase 337 · «LA BOLA LOCA SE ESCAPA» (etapa 4): jaulas 5/10/15
 * (AJUSTABLE por manifest), estados anunciados stateWarn s antes y vivos
 * stateDur s, deriva lateral, skin arcoíris de la bola loca. */
const ESCAPE = {
  timeStart: 120,
  cageHits: [5, 10, 15],   // racha acumulada que llena cada jaula de luz
  stateEveryMin: 6,        // s mínimo entre estados de la bola loca
  stateEveryMax: 10,       // s máximo entre estados
  stateWarn: 0.8,          // s de pictograma ANTES de aplicar el estado
  stateDur: 5.0,           // s de duración del estado
  grandeScale: 1.6,        // bola GRANDE (x1,6 visual, como el poder nº 15)
  miniScale: 0.55,         // bola DIMINUTA
  ghostAlpha: 0.28,        // opacidad FANTASMA
  drift: 2.6,              // deriva lateral (m/s²) del estado DERIVA
  spawnDelay: 0.8,
  holdHeight: 0.52,
  minBounceHeight: 0.5,
  minReturnSpeed: 2.8,
};

"""
mod = mod[:ini] + CFG_NUEVO + mod[fin:]

# ------------------------------------------------------ clase OrbeMagico ---
ini, fin = region(mod, ' *  OrbeMagico (v2.60) — EL NIVEL NUEVO.',
                  ' *  WizardController — orquestador del campeonato (v2.60)', 'clase')
payload = cargar(PAYLOAD)
mod = mod[:ini] + payload + '\n' + mod[fin:]

# ------------------------------------------------------------ constructor --
mod = sust(mod, """    // v2.70 · CAMINO DE 6 PASOS (arquitectura de 5 etapas + trofeo, idéntica
    // a La Locura): 0 duelo WIZARD Nv.1 · 1 PRUEBA orbe · 2 duelo WIZARD
    // Nv.2 (×1,22) · 3 PRUEBA orbe COMPLEJO · 4 duelo WIZARD Nv.3 JEFE
    // (×1,5) · 5 campeón (Varita Dorada en el palmarés).
    this.orbQueued = false;      // victoria de duelo pendiente de derivar al orbe
    this._replay = null;         // v2.96: rejugada en curso ({stage, round, play})
    this._orbDelay = 0;""",
"""    // v2.70 · CAMINO DE 6 PASOS (arquitectura de 5 etapas + trofeo, idéntica
    // a La Locura): 0 duelo WIZARD Nv.1 · 1 PRUEBA «LA RECETA DEL GRIMORIO»
    // · 2 duelo WIZARD Nv.2 (×1,22) · 3 PRUEBA «LA BOLA LOCA SE ESCAPA»
    // · 4 duelo WIZARD Nv.3 JEFE (×1,5) · 5 campeón (Varita Dorada).
    this.pruebaQueued = false;   // MAGIA2: victoria de duelo pendiente de derivar a la PRUEBA
    this._replay = null;         // v2.96: rejugada en curso ({stage, round, play})
    this._pruebaDelay = 0;""", 'ctor-camino')

mod = sust(mod, """    this.level = new OrbeMagico(this);
    this.loadLaugh();""",
"""    // MAGIA2 · fase 337: las DOS pruebas sustituyen al orbe (sale de Magia).
    // Instancias PEREZOSAS: se crean al entrar la primera vez y se conservan
    // (máximo 2 — pools pre-creados, presupuesto Quest), dispose() al salir.
    this._pruebas = { receta: null, escape: null };
    this.level = null;           // la PRUEBA activa (interfaz común PruebaMagia)
    this.loadLaugh();""", 'ctor-level')

# ------------------------------------------------------------- startChamp --
mod = sust(mod, """    this.build();
    this.level.stop();
    this.active = true;""",
"""    this.build();
    if (this.level) this.level.stop();   // MAGIA2: puede no haber prueba aún
    this.active = true;""", 'startChamp-stop')

mod = sust(mod, """    // v2.70 · CAMINO: si la etapa actual es una PRUEBA (1 orbe · 3 orbe
    // complejo) se entra DIRECTAMENTE en ella (sin duelo del WIZARD);
    // en las etapas de lucha (0/2/4) toca el DUELO contra el mago.
    if (this.stage === 1 || this.stage === 3) {
      this.startOrb(this.stage === 3);
      return;
    }""",
"""    // MAGIA2 · fase 337 · CAMINO: si la etapa actual es una PRUEBA (1 «LA
    // RECETA DEL GRIMORIO» · 3 «LA BOLA LOCA SE ESCAPA») se entra
    // DIRECTAMENTE en ella (sin duelo del WIZARD); en las etapas de lucha
    // (0/2/4) toca el DUELO contra el mago.
    if (this.stage === 1 || this.stage === 3) {
      this.startPrueba(this.stage);
      return;
    }""", 'startChamp-ruta')

mod = sust(mod, "    this.level.stop();          // por si venimos de una prueba (restaura escena)",
           "    if (this.level) this.level.stop();   // por si venimos de una prueba (restaura escena)", '_startDuel-stop')

# --------------------------------------------------- startOrb → startPrueba -
ini = mod.find('  /** v2.70 · PRUEBA del camino (etapas 1/3): el ORBE MÁGICO (normal en la')
fin = mod.find('  /** SALIR del campeonato (se juega otro modo). Todo se restaura. */')
if ini < 0 or fin < 0 or fin <= ini:
    sys.exit('FALLO REGIÓN [startOrb]')
STARTPRUEBA = """  /** MAGIA2 · fase 337 · PRUEBA del camino (etapas 1/3): «LA RECETA DEL
   *  GRIMORIO» en la 1 y «LA BOLA LOCA SE ESCAPA» en la 3 (el orbe sale de
   *  Magia). Re-especificación del guard v2.63: el mago SE QUEDA en la
   *  prueba como MAESTRO DE CEREMONIAS (poses por progreso/eventos + voz
   *  por los cauces AUD334) pero SIN superpoderes de duelo (_rivalOn en
   *  false). v2.106: cartel explicativo propio de cada prueba. */
  startPrueba(stage) {
    const g = this.game;
    const kind = stage === 3 ? 'escape' : 'receta';
    if (this._instrK !== kind) {
      if (g && g.showInstrucciones) {
        this._instrK = kind;
        g.showInstrucciones(tx(kind === 'escape' ? 'instr_t4_t' : 'instr_t2_t'),
          tx(kind === 'escape' ? 'instr_t4' : 'instr_t2'), 7.5,
          () => { try { this.startPrueba(stage); } catch (e) { /* */ } },
          'magia',   // v2.107: pergamino arcano de MAGIA
          { empezar: true });   // v2.130: espera al botón EMPEZAR (común)
        return;
      }
    }
    this._instrK = null;
    this.pruebaQueued = false;
    this._pruebaDelay = 0;
    this._rivalOn = false;      // sin superpoderes de DUELO en las pruebas (v2.63)
    this._endPower();
    // MAGIA2 · MAESTRO DE CEREMONIAS: el mago VISIBLE en su hueco del salón
    if (this.rival) {
      this.rival.setDuel(false);
      this.rival.sprite.visible = true;
      this.rival.stars.visible = false;
      if (this.rival.gift) this.rival.gift.visible = true;
      this.rival.setState('present');
    }
    // prueba perezosa (máx. 2 instancias, pools pre-creados — regla Quest)
    if (!this._pruebas[kind]) {
      this._pruebas[kind] = kind === 'escape'
        ? new BolaLocaEscape(this)
        : new RecetaGrimorio(this);
    }
    this.level = this._pruebas[kind];
    this.level.start();
    this.state = 'present';
    this._transient = 2.2;
    this.rankPanel.group.visible = true;
    this.rankPanel.refresh();
    if (this.map) { this.map.group.visible = true; this.map.refresh(); }
    this.cartel.show(this.round, 'prueba');
    g.audio.announce(tx('announce'), true);
    this.voice('present');
    this.musicOn();
  }

  /** Compatibilidad: nombre histórico del arranque de la prueba del orbe.
   *  MAGIA2 lo desvía a startPrueba (complex → etapa 3). */
  startOrb(complex) {
    this.startPrueba(complex ? 3 : 1);
  }

"""
mod = mod[:ini] + STARTPRUEBA + mod[fin:]

# ------------------------------------------------------------------ leave --
mod = sust(mod, "    this.orbQueued = false; this._orbDelay = 0;    // v2.70: sin derivas pendientes",
           "    this.pruebaQueued = false; this._pruebaDelay = 0;   // MAGIA2: sin derivas pendientes", 'leave')

# ------------------------------------------------------------- onMatchOver -
mod = sust(mod, """      } else if (this.stage % 2 === 0) {
        // vencer a un WIZARD par manda a la PRUEBA del orbe que toque
        this._setStage(this.stage + 1);
        this.orbQueued = true;
        this._orbDelay = 4.4;""",
"""      } else if (this.stage % 2 === 0) {
        // MAGIA2: vencer a un WIZARD par manda a la PRUEBA que toque
        this._setStage(this.stage + 1);
        this.pruebaQueued = true;
        this._pruebaDelay = 4.4;""", 'onMatchOver')

# ------------------------------------------------------------------ update -
mod = sust(mod, """    // v2.70 · COLA AL ORBE: tras vencer a un WIZARD par el camino avanza
    // SOLO (si el jugador no relanza un partido antes).
    if (this.orbQueued) {
      if (r.state !== 'over') {
        this.orbQueued = false;   // hubo revancha manual: se cancela
      } else {
        this._orbDelay -= dt;
        if (this._orbDelay <= 0) {
          this.orbQueued = false;
          this.startOrb(this.stage === 3);
        }
      }
    }""",
"""    // MAGIA2 · COLA A LA PRUEBA: tras vencer a un WIZARD par el camino
    // avanza SOLO (si el jugador no relanza un partido antes).
    if (this.pruebaQueued) {
      if (r.state !== 'over') {
        this.pruebaQueued = false;   // hubo revancha manual: se cancela
      } else {
        this._pruebaDelay -= dt;
        if (this._pruebaDelay <= 0) {
          this.pruebaQueued = false;
          this.startPrueba(this.stage);
        }
      }
    }""", 'update-cola')

mod = sust(mod, """    if (!this.active || !this.inited) return;
    const g = this.game;
    const lv = this.level;
    const r = g.rules;""",
"""    if (!this.active || !this.inited) return;
    const g = this.game;
    const r = g.rules;""", 'update-lv')

mod = sust(mod, """    // reacciones del mago según cuánto orbe queda (v2.63: sólo con mago en
    // escena — desde v2.70 el mago NO está en la prueba, así que esto es
    // residual y sólo actuaría con MAGIA.wizardOn a propósito)
    if (!MAGIA.wizardOn) return;
    if (this._transient > 0) {
      this._transient -= dt;
    } else if (lv.active && lv.phase === 'play' && lv.totalBricks > 0) {
      const frac = 1 - lv.aliveBricks / lv.totalBricks;
      const want = frac >= 0.9 ? 'crazy' : frac >= 0.65 ? 'panic' : frac >= 0.35 ? 'hungry' : 'focused';
      if (this.state !== want) this._setStateSilent(want, 0);
    }
  }
}""",
"""    // MAGIA2 · fase 337 · EL MAGO EN LAS PRUEBAS (maestro de ceremonias):
    // la prueba activa conduce sus poses (progreso + eventos con transitorio)
    // directamente sobre el rival visible. Sin motor de emociones de duelo
    // ni taunts (guard v2.63 re-especificado: _rivalOn sigue en false).
    if (this.level && this.level.active && this.level.mcUpdate) {
      this.level.mcUpdate(dt);
    }
  }
}""", 'update-mc')

# ------------------------------------------------------- onLevelWon/Lost ---
mod = sust(mod, """  onLevelWon() {
    this._setStateSilent('defeated', 5);""",
"""  onLevelWon() {
    // MAGIA2: el mago CELEBRA la prueba superada (maestro de ceremonias)
    try { if (this.level && this.level._mcFlash) this.level._mcFlash('crazy', 3.0); } catch (e0) { /* */ }
    this._playLaugh();""", 'onLevelWon')

mod = sust(mod, """  onLevelLost() {
    this._setStateSilent('victory', 4);""",
"""  onLevelLost() {
    // MAGIA2: ¡alarma en el laboratorio! (maestro de ceremonias)
    try { if (this.level && this.level._mcFlash) this.level._mcFlash('panic', 3.0); } catch (e0) { /* */ }""", 'onLevelLost')

# ------------------------------------------------------------------- init --
mod = sust(mod, """      portalsUrl: A('portals.webp'),
      relojUrl: new URL('../../assets/championships/reloj.png', import.meta.url).href,
      gunUrl: new URL('../../assets/championships/pistol.glb', import.meta.url).href,
      laughUrl: A('risas.mp3'),""",
"""      portalsUrl: A('portals.webp'),
      laughUrl: A('risas.mp3'),""", 'init-assets')

mod = sust(mod, """        .then((man) => {
          if (!man || !man.level) return;
          for (const k of Object.keys(LEVEL)) {
            const v = man.level[k];
            if (v === undefined) continue;
            if (k === 'layerPoints' && Array.isArray(v) && v.length === 3) LEVEL[k] = v.slice();
            else if (typeof LEVEL[k] === 'number' && typeof v === 'number' && isFinite(v)) LEVEL[k] = v;
          }
          if (CTRL && CTRL.level) CTRL.level.L = CTRL.level.buildCfg();
        })""",
"""        .then((man) => {
          // MAGIA2 · fase 337: DOS bloques de cfg (receta/escape) en el
          // manifest — el artista ajusta SIN tocar código (números y arrays).
          const merge = (cfg, block) => {
            if (!man || !man[block]) return;
            for (const k of Object.keys(cfg)) {
              const v = man[block][k];
              if (v === undefined) continue;
              if (Array.isArray(cfg[k]) && Array.isArray(v)) cfg[k] = v.slice();
              else if (typeof cfg[k] === 'number' && typeof v === 'number' && isFinite(v)) cfg[k] = v;
            }
          };
          merge(RECETA, 'receta');
          merge(ESCAPE, 'escape');
          if (CTRL && CTRL._pruebas) {
            for (const p of [CTRL._pruebas.receta, CTRL._pruebas.escape]) {
              if (p) p.L = p.buildCfg();
            }
          }
        })""", 'init-merge')

mod = sust(mod, "    try { window.__PP_MAGIA = { ctrl: () => CTRL, cfg: LEVEL, level: () => CTRL && CTRL.level }; } catch (e) { /* */ }",
           "    try { window.__PP_MAGIA = { ctrl: () => CTRL, cfg: { receta: RECETA, escape: ESCAPE }, level: () => CTRL && CTRL.level }; } catch (e) { /* */ }", 'init-puente')

mod = sust(mod, "  /** GATILLO: salta el MONTAJE o dispara la pistola en JUEGO. */",
           "  /** GATILLO: salta la INTRO o acelera el CIERRE de la prueba (MAGIA2). */", 'export-trigger')

# ------------------------------------------------ comentario wizardOn cfg --
mod = sust(mod, "  wizardOn: false,          // v2.63: el mago NO participa en la fase del orbe",
           "  wizardOn: false,          // MAGIA2: el mago SÍ está en las pruebas (maestro de ceremonias) — _rivalOn sigue en false", 'cfg-wizardon')

guardar(MOD, mod)
print('módulo parcheado: %d → %d bytes' % (len(orig_mod.encode('utf-8')), len(mod.encode('utf-8'))))

# -------------------------------------------------------------- sellos -----
for p in (GAME, SW):
    t = cargar(p)
    n = t.count('3.19.9-GANA1')
    if n == 0:
        sys.exit('FALLO SELLO [%s]: sin 3.19.9-GANA1' % p)
    t = t.replace('3.19.9-GANA1', '3.19.10-MAGIA2')
    guardar(p, t)
    print('sello %s: %d sustituciones' % (os.path.basename(p), n))

# ---------------------------------------------------------- manifest.json --
MP = RAIZ + '/public/championships/magia/manifest.json'
man = json.load(io.open(MP, 'r', encoding='utf-8'))
man['version'] = 33
man['structure'] = ('v33 (MAGIA2 · fase 337) · ARQUITECTURA (5 etapas + trofeo, idéntica a La Locura): '
                    'etapa 1 DUELO contra WIZARD Nv. 1 (partida a 11) · etapa 2 PRUEBA «LA RECETA DEL '
                    'GRIMORIO» (receta de 3 ingredientes en orden: frascos-diana + caldero; frasco '
                    'equivocado apagado 3 s sin perder progreso) · etapa 3 DUELO contra WIZARD Nv. 2 '
                    '(x1.22) · etapa 4 PRUEBA «LA BOLA LOCA SE ESCAPA» (rally de captura con estados '
                    'anunciados por pictograma; jaulas de luz 5/10/15; racha cortada en seco x2 rompe '
                    'la jaula en curso) · etapa 5 DUELO FINAL contra WIZARD Nv. 3 (JEFE, x1.5). '
                    'El mago es MAESTRO DE CEREMONIAS en las pruebas (sin superpoderes de duelo). '
                    'El ORBE sale de Magia (renacimiento futuro: reto rejugable o Academia).')
man['stages'] = [
    {'id': 'etapa1', 'name': 'Duelo inicial', 'kind': 'duelo'},
    {'id': 'etapa2', 'name': 'La Receta del Grimorio', 'kind': 'prueba'},
    {'id': 'etapa3', 'name': 'Duelo caliente', 'kind': 'duelo'},
    {'id': 'etapa4', 'name': 'La Bola Loca se Escapa', 'kind': 'prueba'},
    {'id': 'etapa5', 'name': 'Jefe final', 'kind': 'duelo'},
]
man.pop('level', None)
man['receta'] = {'timeStart': 150, 'jarR': 0.26, 'jarDarkT': 3.0, 'spawnDelay': 0.7,
                 'holdHeight': 0.52, 'minBounceHeight': 0.45, 'minReturnSpeed': 2.6,
                 'attractStrength': 0.5, 'attractMaxAngle': 18, 'attractRange': 7,
                 'pointsHit': 100, 'pointsPerfect': 250, 'pointsTime': 50, 'starGood': 2}
man['escape'] = {'timeStart': 120, 'cageHits': [5, 10, 15], 'stateEveryMin': 6,
                 'stateEveryMax': 10, 'stateWarn': 0.8, 'stateDur': 5.0,
                 'grandeScale': 1.6, 'miniScale': 0.55, 'ghostAlpha': 0.28,
                 'drift': 2.6, 'spawnDelay': 0.8, 'holdHeight': 0.52,
                 'minBounceHeight': 0.5, 'minReturnSpeed': 2.8}
man['powers'] = [
    {'kind': 'loca', 'name': 'Bola loca', 'chance': 0.32},
    {'kind': 'portales', 'name': 'Portales mágicos', 'chance': 0.32},
]
man['assets'] = ('assets/ (12 poses webp del artista + regalo.webp + mapa.webp + superpoder.webp + '
                 'portals.webp + tapa.webp + risas.mp3 + bso.mp3) + room/ 6 JPEG del laboratorio. '
                 'MAGIA2: frascos, caldero, jaulas, pictogramas y receta con FALLBACK PINTADO '
                 '(canvas) — arte del artista futuro por overrides en los bloques receta/escape.')
man['note_magia2'] = ('MAGIA2 · fase 337 · «Pruebas mágicas»: etapa 2 «LA RECETA DEL GRIMORIO» y etapa 4 '
                      '«LA BOLA LOCA SE ESCAPA» sustituyen a las pruebas del orbe (que sale de Magia). '
                      'Mago maestro de ceremonias en pruebas (re-especificación del guard v2.63). '
                      'cfg por prueba en los bloques receta/escape (manifest merge en caliente).')
with io.open(MP, 'w', encoding='utf-8') as f:
    json.dump(man, f, ensure_ascii=False, indent=2)
    f.write('\n')
print('manifest v33 escrito')

print('OK · parche MAGIA2 aplicado')
