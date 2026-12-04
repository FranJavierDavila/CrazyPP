#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""r166 · LA CARTELA MANDA (informe del dueño, 5 puntos):
1 · Los recursos gráficos DESAPARECEN al pulsar el botón correspondiente
    y se re-invocan al abrir la cartela según el estado del botón (1 a la
    vez): _uiVivasTick deja de retornar sin ocultar — con el menú cerrado
    o fuera de una cartela con recurso, TODAS las mallas vivas se ocultan
    (bug del dueño: «las palas del menú principal siguen presentes al
    entrar dentro de otra cartela»).
2 · Textos SIN CORTES dentro de los botones con SANGRE en todo su
    perímetro: botones de Jugar 600×150 (4:1 nativo del arte intacto),
    tx y techo de fuente escalan con el ancho, sangre derecha 30 px,
    suelo de fuente 16 px y ELIPSIS RETIRADA — el rótulo sale completo.
3 · ESCALERA DE CAMPEONATO y ENTRENAMIENTO llevan a sus cartelas nuevas,
    vacías: título con diseño + volver (page:jugar).
4 · Las cartelas siguen estáticas (r164) y los recursos animados sólo
    viven en su cartela, nunca fuera."""
import sys

F_C02 = '/home/z/my-project/src/game/core/c02_cfg_escena.js'
F_C12 = '/home/z/my-project/src/game/core/c12_pingponggame.js'

P_C02 = [
    # 1 · imgs del recurso con claves = ids nuevos de navegación
    ("""            imgs: {
              start: 'Jugar/jugar.png',
              traingo: 'Jugar/entrenamiento.png',
              survgo: 'Jugar/supervivencia.png',
              'escalera:soon': 'Jugar/escalera.png',
              'tut:go': 'Jugar/tutorial.png',
            },""",
     """            imgs: {
              // r166 · claves = ids EXACTOS del despachador (el hover y
              // la preselección resuelven rects[.].id aquí): entrenamiento
              // y escalera ABREN sus cartelas nuevas (page:entrena /
              // page:escalera) en lugar de lanzar el modo.
              start: 'Jugar/jugar.png',
              'page:entrena': 'Jugar/entrenamiento.png',
              survgo: 'Jugar/supervivencia.png',
              'page:escalera': 'Jugar/escalera.png',
              'tut:go': 'Jugar/tutorial.png',
            },""", 1),

    # 2 · botones 600×150 + ids de navegación
    ("""          botones: [
            // r165 · rejilla 2+2+1 (520×130 nativos, centrada: margen 208
            // por lado) — libera el ancho completo para el recurso gigante.
            // «Todos lanzarán el modo de juego correspondiente salvo el
            // modo escalera» (dueño) — escalera: aviso honesto, su
            // cartela propia llega en la siguiente ronda.
            { id: 'start', img: 'Jugar/btn_maquina', x: 208, y: 830, w: 520, h: 130,
              etiquetaKey: 'jug_maquina', tx: 150, f: 40 },
            { id: 'traingo', img: 'Jugar/btn_entrenamiento', x: 744, y: 830, w: 520, h: 130,
              etiquetaKey: 'jug_entrena', tx: 150, f: 40 },
            { id: 'survgo', img: 'Jugar/btn_supervivencia', x: 208, y: 978, w: 520, h: 130,
              etiquetaKey: 'sec_surv', tx: 150, f: 40 },
            { id: 'escalera:soon', img: 'Jugar/btn_escalera', x: 744, y: 978, w: 520, h: 130,
              etiquetaKey: 'jug_escalera', tx: 150, f: 40 },
            { id: 'tut:go', img: 'Jugar/btn_tutorial', x: 476, y: 1126, w: 520, h: 130,
              etiquetaKey: 'tut_hub', tx: 150, f: 40 },
          ],
        },
      },
    },
  },
};""",
     """          botones: [
            // r166 · BOTONES 600×150 (dueño: «los textos deben entrar sin
            // cortes… espacio suficiente para tener sangre en todo su
            // perímetro; si es preciso agranda la cartela y todos sus
            // elementos»): 600×150 mantiene el 4:1 nativo del arte
            // (512×128, cero distorsión); tx y techo de fuente escalan
            // con el ancho (painter). Rejilla 2+2+1: x 128/744/436,
            // filas 830/996/1162. «El botón Escalera de Campeonato y el
            // de entrenamiento nos llevan a sus respectivas nuevas
            // cartelas» (dueño) — page:escalera / page:entrena.
            { id: 'start', img: 'Jugar/btn_maquina', x: 128, y: 830, w: 600, h: 150,
              etiquetaKey: 'jug_maquina', tx: 150, f: 40 },
            { id: 'page:entrena', img: 'Jugar/btn_entrenamiento', x: 744, y: 830, w: 600, h: 150,
              etiquetaKey: 'jug_entrena', tx: 150, f: 40 },
            { id: 'survgo', img: 'Jugar/btn_supervivencia', x: 128, y: 996, w: 600, h: 150,
              etiquetaKey: 'sec_surv', tx: 150, f: 40 },
            { id: 'page:escalera', img: 'Jugar/btn_escalera', x: 744, y: 996, w: 600, h: 150,
              etiquetaKey: 'jug_escalera', tx: 150, f: 40 },
            { id: 'tut:go', img: 'Jugar/btn_tutorial', x: 436, y: 1162, w: 600, h: 150,
              etiquetaKey: 'tut_hub', tx: 150, f: 40 },
          ],
        },
        // r166 · CARTELAS NUEVAS (encargo del dueño): ESCALERA DE
        // CAMPEONATO y ENTRENAMIENTO — vacías por ahora, sólo título con
        // diseño + botón de volver (que regresa a la cartela de Jugar,
        // de donde se viene). El contenido de cada una llega en las
        // siguientes rondas.
        Escalera: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_escalera',
          atras: { x: 44, y: 40, d: 66, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
        },
        Entrena: {
          panela: 'C',
          lados: ['C'],
          fondo: 'Main/fondo.png',
          tituloKey: 'jug_entrena',
          atras: { x: 44, y: 40, d: 66, img: 'Jugar/btn_volver',
            id: 'page:jugar' },
        },
      },
    },
  },
};""", 1),
]

P_C12 = [
    # 1 · el tick oculta TODO cuando el menú se cierra o se sale de la cartela
    ("""  _uiVivasTick(ahora) {
    const mC = this._menuPanelaDe && this._menuPanelaDe.C;
    if (!mC || !mC.visible || !this.menuOpen) return;
    const pag = this.menuPage === 'main' ? 'Main'
      : this.menuPage === 'jugar' ? 'Jugar' : null;
    const def = (pag && this._uiModoVals[pag]) ? this._uiCartelaDef(pag)
      : null;
    if (!def) return;""",
     """  _uiVivasTick(ahora) {
    const mC = this._menuPanelaDe && this._menuPanelaDe.C;
    // r166 · LOS RECURSOS VIVOS SÓLO VIVEN EN SU CARTELA (dueño: «deben
    // desaparecer una vez se pulsa sobre el botón correspondiente… se
    // vuelven a invocar al abrir la cartela… las palas del menú principal
    // siguen presentes al entrar dentro de otra cartela»): el tick ya NO
    // retorna sin ocultar — con el menú cerrado (modo lanzado) o fuera de
    // una cartela con recurso, TODAS las mallas se esconden al instante.
    const pag = (mC && mC.visible && this.menuOpen)
      ? (this.menuPage === 'main' ? 'Main'
        : this.menuPage === 'jugar' ? 'Jugar'
        : this.menuPage === 'escalera' ? 'Escalera'
        : this.menuPage === 'entrena' ? 'Entrena' : null)
      : null;
    const def = (pag && this._uiModoVals[pag]) ? this._uiCartelaDef(pag)
      : null;
    if (!def) {
      if (this._uiMallaPalas && this._uiMallaPalas.visible) {
        this._uiMallaPalas.visible = false;
      }
      if (this._uiMallaRecIn) {
        if (this._uiMallaRecIn.visible) this._uiMallaRecIn.visible = false;
        this._uiMallaRecIn.material.opacity = 0;   // re-entrada con fade
      }
      if (this._uiMallaRecOut && this._uiMallaRecOut.visible) {
        this._uiMallaRecOut.visible = false;
      }
      return;
    }""", 1),

    # 2 · re-invocación con fade al reabrir la cartela
    ("""        const mi = this._uiMallaRecIn;
        if (mi.material.map !== texIn) {""",
     """        const mi = this._uiMallaRecIn;
        // r166 · «se vuelven a invocar al abrir la cartela en función del
        // estado del botón»: si la malla vino oculta, la entrada se
        // re-arma con el crossfade de siempre (sólo 1 recurso a la vez).
        if (mi.material.map !== texIn || !mi.visible) {""", 1),

    # 3 · maquetación: escala con el botón, sangre 30, suelo 16, sin elipsis
    ("""      if (lbl) {
        // r165 · MAQUETACIÓN (dueño: «bien maquetados, dentro del botón,
        // sin solapar el diseño»): la fuente arranca en min(f,40) y baja
        // SOLO hasta 22 px (legible en VR); si aún no cabe, ELIPSIS —
        // jamás sale del botón. Margen derecho 26 px respeta el diseño.
        let fUI = Math.min(b.f || 48, 40);
        const txI = b.tx || 150;
        const txMax = b.w - txI - 26;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        while (fUI > 22 && c.measureText(lbl).width > txMax) {
          fUI -= 2;
          c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        }
        let show = lbl;
        if (c.measureText(show).width > txMax) {
          while (show.length > 1 &&
              c.measureText(show + '…').width > txMax) {
            show = show.slice(0, -1);
          }
          show += '…';
        }""",
     """      if (lbl) {
        // r166 · SIN CORTES (dueño: «los textos deben entrar sin cortes
        // dentro de los botones… sangre en todo su perímetro; si es
        // preciso agranda la cartela y todos sus elementos»): tx y techo
        // de fuente ESCALAN con el ancho real del botón (referencia 520),
        // la sangre derecha es de 30 px, el suelo baja a 16 px y la
        // elipsis se RETIRA — el rótulo se pinta SIEMPRE completo.
        const kE = b.w / 520;
        let fUI = Math.min((b.f || 48) * kE, 40 * kE);
        const txI = Math.round((b.tx || 150) * kE);
        const txMax = b.w - txI - 30;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        while (fUI > 16 && c.measureText(lbl).width > txMax) {
          fUI -= 2;
          c.font = '800 ' + fUI + 'px system-ui, sans-serif';
        }
        const show = lbl;""", 1),

    # 4 · el volver respeta el id del def (Escalera/Entrena → page:jugar)
    ("""      rects.push(this._mapRect({ x: ox + A.x, y: A.y, w: A.d, h: A.d,
        id: 'page:main' }));""",
     """      rects.push(this._mapRect({ x: ox + A.x, y: A.y, w: A.d, h: A.d,
        id: A.id || 'page:main' }));""", 1),

    # 5 · _uiArteLlego conoce las cartelas nuevas
    ("""    const pag = this.menuPage === 'main' ? 'Main'
      : this.menuPage === 'jugar' ? 'Jugar' : null;
    if (!pag) return;
    if (this._uiCartelaLista(pag)) {""",
     """    const pag = this.menuPage === 'main' ? 'Main'
      : this.menuPage === 'jugar' ? 'Jugar'
      : this.menuPage === 'escalera' ? 'Escalera'
      : this.menuPage === 'entrena' ? 'Entrena' : null;
    if (!pag) return;
    if (this._uiCartelaLista(pag)) {""", 1),

    # 6 · despachador: páginas nuevas en la lista blanca
    ("""            arg === 'jugar' || arg === 'perfil' || arg === 'perfil_edit' ||   // r156 · MI PERFIL + JUGAR""",
     """            arg === 'jugar' || arg === 'perfil' || arg === 'perfil_edit' ||   // r156 · MI PERFIL + JUGAR
            arg === 'escalera' || arg === 'entrena' ||   // r166 · cartelas del modo ESCALERA y ENTRENAMIENTO""", 1),

    # 7 · drawMenu: ramas de las cartelas nuevas
    ("""    // v2.110 · páginas del HUB: CAMPEONATOS y AJUSTES
    if (this.menuPage === 'champs') {""",
     """    // r166 · CARTELAS NUEVAS ESCALERA / ENTRENAMIENTO (encargo del
    // dueño: vacías, con título con diseño y volver → la cartela de
    // Jugar). Si el arte no llegara, regresa a la cartela de Jugar (de
    // donde se viene) en vez de pintar un legacy que no existe.
    if (this.menuPage === 'escalera' || this.menuPage === 'entrena') {
      const nomC = this.menuPage === 'escalera' ? 'Escalera' : 'Entrena';
      if (this._uiModo(nomC) && this._uiCartela(nomC, rects)) {
        this.menuRects = rects;
        this._menuState = this.rules.state;
        this._menuTexSube();
        return;
      }
      this.menuPage = 'jugar';
      this.drawMenu();
      return;
    }
    // v2.110 · páginas del HUB: CAMPEONATOS y AJUSTES
    if (this.menuPage === 'champs') {""", 1),
]

mal = []
for ruta, parches in ((F_C02, P_C02), (F_C12, P_C12)):
    with open(ruta, 'r', encoding='utf-8') as fh:
        S = fh.read()
    for i, (old, new, nn) in enumerate(parches):
        cc = S.count(old)
        if cc != nn:
            mal.append((ruta.split('/')[-1], i, old[:70], cc, nn))
            continue
        S = S.replace(old, new)
    with open(ruta, 'w', encoding='utf-8') as fh:
        fh.write(S)
if mal:
    for f, i, o, cc, nn in mal:
        print(f'✗ {f} parche {i} «{o}…»: {cc} (esperaba {nn})')
    sys.exit(1)
print('✓ c02 + c12 parcheados (r166)')
