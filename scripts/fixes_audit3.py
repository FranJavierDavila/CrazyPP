#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIXES AUDIT-3 (informe del dueño sobre 3.11.55-AUDIT2):
  A · AUDIO — la BSO del campeonato ya NO se ducha en el rally (el dueño:
      «el sonido no se inicia, se congela y pasado un momento vuelve a
      sonar» — el corte por punto se leía como avería; el tema en bucle por
      un gain no cuesta nada y el ambiente SIGUE duchado, r254) +
      _loadArcMusic recarga cuando el campeonato publica OTRA pista
      (_arcBuf era eterno: el 2.º campeonato heredaba la BSO del 1.º).
  B · SOMBRAS — la pala (GLB, incrustada y fallback) y la pistola salen del
      mapa de sombras: un caster que se mueve CADA FRAME forzaba el volcado
      1024² continuo (FLUID4 derrotado). La bola se queda (petición literal
      del dueño) con su blob de contacto + caster.
  C · PRECARGA HONESTA — el velo/telón AHORA drena la cola de precaliente
      del arsenal (35 piezas iban a 1/frame EN PARTIDA) y precompila los
      shaders de TODA la escena (renderer.compile) ANTES de levantarse:
      «que todo esté montado antes de empezar» (el dueño) — los primeros
      rallies ya no compilan programas ni suben texturas.
  D · CÁMARA LENTA — fisMax 1/45 → 1/30: entre 30 y 45 FPS el frame cae
      bajo el cap y la bola iba al 50-66 % (el dueño: «van a cámara lenta…
      se recupera con el tiempo»); el barrido sigue blindado (33 ms máx =
      16 subpasos a 480 Hz dentro del tope 96).
  E · TUTORIAL — start() se autocura: si `active` quedó pegado de una
      sesión media-muerta (return silencioso = «el botón no funciona»), se
      desmonta el resto y arranca limpio; los guardias que antes callaban
      ahora AVISAN en el mensaje del árbitro."""
import os, sys

RAIZ = '/home/z/my-project/prod-repo'

def parcha(path, viejo, nuevo, etiqueta):
    p = os.path.join(RAIZ, path)
    txt = open(p, encoding='utf-8').read()
    n = txt.count(viejo)
    if n != 1:
        sys.exit(f'✗ [{etiqueta}] {path}: patrón {n} veces (esperaba 1)')
    open(p, 'w', encoding='utf-8').write(txt.replace(viejo, nuevo))
    print(f'· [{etiqueta}] {path} OK')

# ══════════════ A1 · _loadArcMusic con recarga por campeonato ══════════════
parcha('src/game/modules/audio_engine.js',
'''  _loadArcMusic() {
    if (this._arcBuf || this._arcLoading) return;
    let url = null;
    try {
      url = (typeof window !== 'undefined' && window.__PP_ARCADE_DATA &&
        window.__PP_ARCADE_DATA.musicUrl) || null;
    } catch { /* */ }
    if (!url || typeof fetch !== 'function') return;''',
'''  _loadArcMusic() {
    if (this._arcLoading) return;
    let url = null;
    try {
      url = (typeof window !== 'undefined' && window.__PP_ARCADE_DATA &&
        window.__PP_ARCADE_DATA.musicUrl) || null;
    } catch { /* */ }
    if (!url || typeof fetch !== 'function') return;
    // AUDIT3 · la BSO es POR CAMPEONATO (locura bso.ogg · halloween
    // melodia.mp3 · oeste/magia bso.mp3 · valle/orbital bso.wav) y el
    // buffer era ETERNO: el 2.º campeonato de la sesión heredaba la pista
    // del 1.º (o no tenía ninguna). Si el musicUrl publicado cambió, el
    // buffer viejo NO vale: fuera (el tema vivo muere con su rampa de
    // salida — la recarga llega bajo el telón/telón de carga) y fetch del
    // nuevo. Mismo tema → el buffer sigue sirviendo (cero descargas).
    if (this._arcBuf && this._arcUrl !== url) {
      this._arcBuf = null;
      if (this.arcPlaying) this.stopArcadeMusic();
    }
    if (this._arcBuf) return;''',
'A1a arcUrl')
parcha('src/game/modules/audio_engine.js',
'''    ).then((buf) => {
      this._arcBuf = buf;
      console.info('[Audio] BSO del campeonato lista (' +
        (buf.duration || 0).toFixed(1) + ' s)');
      if (this.ctx && this.arcWanted && !this.arcMute) this.startArcadeMusic();
    }).catch(() => { /* sin BSO: nunca rompe el juego */ })''',
'''    ).then((buf) => {
      this._arcBuf = buf;
      this._arcUrl = url;
      console.info('[Audio] BSO del campeonato lista (' +
        (buf.duration || 0).toFixed(1) + ' s)');
      if (this.ctx && this.arcWanted && !this.arcMute) this.startArcadeMusic();
    }).catch(() => { /* sin BSO: nunca rompe el juego */ })''',
'A1b arcUrl set')

# ══════════════ A2 · rallyQuiet: la BSO se queda FUERA de la ducha ══════════════
parcha('src/game/modules/audio_engine.js',
'''      const volArc = (this.arcMute || this._arcDucked)
        ? 0.0001 : this.arcVol * this.musicVol;
      const volHall = (this.hallMute && !this._hallSinMute)
        ? 0.0001 : CONFIG_AUDIO.salon.base * this.musicVol;
      const volMenu = (!this.musicOn)
        ? 0.0001 : CONFIG_AUDIO.musica.base * this.musicVol;
      // en rally → 0,0001 (silencio del intercambio); al caer el punto →
      // SU volumen (respetando mutes/ducks vigentes)
      ducha(this._arcGain, v ? 0.0001 : volArc);
      ducha(this._hallGain, v ? 0.0001 : volHall);
      ducha(this._musicGain, v ? 0.0001 : volMenu);''',
'''      const volHall = (this.hallMute && !this._hallSinMute)
        ? 0.0001 : CONFIG_AUDIO.salon.base * this.musicVol;
      const volMenu = (!this.musicOn)
        ? 0.0001 : CONFIG_AUDIO.musica.base * this.musicVol;
      // AUDIT3 · la BSO del campeonato queda FUERA de la ducha del rally:
      // informe del dueño sobre AUDIT2 — «el sonido no se inicia, se
      // congela y pasado un momento vuelve a sonar»: el silencio por punto
      // (r254/AUDIT2) se leía como avería. El tema en bucle tras un gain
      // no cuesta CPU alguna (el coste real del rally lo pagaba el
      // DECODE, que ya corre bajo el telón); los mutes/ducks vigentes
      // siguen mandando por sus propios caminos. El AMBIENTE sí se ducha
      // (murmullo/aplausos fuera del intercambio, r254 intacto).
      ducha(this._hallGain, v ? 0.0001 : volHall);
      ducha(this._musicGain, v ? 0.0001 : volMenu);''',
'A2 rallyQuiet')

# ══════════════ A3 · _applyArcGain sin _rallyQ ══════════════
parcha('src/game/modules/audio_engine.js',
'''      const to = (this.arcMute || this._arcDucked || this._rallyQ)
        ? 0.0001 : Math.max(0.0001, this.arcVol * this.musicVol);   // r95: canal música · AUDIT1: el duchado del rally resiste reajustes''',
'''      const to = (this.arcMute || this._arcDucked)
        ? 0.0001 : Math.max(0.0001, this.arcVol * this.musicVol);   // r95: canal música · AUDIT3: la BSO ya no se ducha en el rally (rallyQuiet)''',
'A3 applyArcGain')

# ══════════════ B1 · hardenPaddle: la pala sale del mapa de sombras ══════════════
parcha('src/game/core/c01_modelos_3d.js',
'''  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        // Doble cara: evita caras invertidas del GLB; la pala se ve bien
        // por ambos lados (goma roja / madera) desde cualquier ángulo.
        m.side = THREE.DoubleSide;
        m.shadowSide = THREE.DoubleSide;''',
'''  model.traverse((o) => {
    if (o.isMesh) {
      // AUDIT3 · SIN SOMBRA DE PALA (petición del dueño: «la raqueta está
      // proyectando sombra… si suprimimos la sombra de la pala igual
      // ganamos también fluidez. La pelota sí, dejarla»): un caster que se
      // mueve CADA FRAME forzaba el volcado del mapa 1024² continuo
      // (FLUID4 de dump-a-demanda, derrotado). La sombra visible de la
      // bola vive en su blob de contacto (updateBlobShadow) y su caster
      // se queda; la pala NO aporta al gameplay — fuera del depth pass.
      o.castShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        // Doble cara: evita caras invertidas del GLB; la pala se ve bien
        // por ambos lados (goma roja / madera) desde cualquier ángulo.
        m.side = THREE.DoubleSide;
        m.shadowSide = THREE.DoubleSide;''',
'B1 hardenPaddle')

# ══════════════ B2 · pala procedural de reserva ══════════════
parcha('src/game/core/c01_modelos_3d.js',
'''    blade.rotation.x = Math.PI / 2;
    blade.position.y = mode === 'grip' ? 0.14 : 0;
    blade.castShadow = true;''',
'''    blade.rotation.x = Math.PI / 2;
    blade.position.y = mode === 'grip' ? 0.14 : 0;
    blade.castShadow = false;   // AUDIT3 · sin sombra de pala (como el GLB)''',
'B2 fallback')

# ══════════════ B3 · la pistola (mismo coste, misma cura) ══════════════
parcha('src/game/core/c01_modelos_3d.js',
'''        loader.parse(buf, '', (gltf) => {
        const model = gltf.scene;
        fixInvertedMeshes(model);
        model.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;''',
'''        loader.parse(buf, '', (gltf) => {
        const model = gltf.scene;
        fixInvertedMeshes(model);
        model.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = false;   // AUDIT3 · la pistola acompaña a la mano
                                  // CADA FRAME — mismo coste que la pala, fuera''',
'B3 pistola')

# ══════════════ C1 · telón: drena el arsenal + precompila shaders ══════════════
parcha('src/game/core/c11_champloader.js',
'''    try {
      if (g.audio && typeof g.audio._loadArcMusic === 'function') g.audio._loadArcMusic();
    } catch (ePA0) { /* */ }
    try { if (typeof g._megaPrewarm === 'function') g._megaPrewarm(); } catch (ePA1) { /* */ }
    try { if (typeof g._vozSelPrewarm === 'function') g._vozSelPrewarm(); } catch (ePA2) { /* */ }
    try { if (typeof g._arconoPrecalentar === 'function') g._arconoPrecalentar(); } catch (ePA3) { /* */ }
    this.leaveAll();''',
'''    try {
      if (g.audio && typeof g.audio._loadArcMusic === 'function') g.audio._loadArcMusic();
    } catch (ePA0) { /* */ }
    try { if (typeof g._megaPrewarm === 'function') g._megaPrewarm(); } catch (ePA1) { /* */ }
    try { if (typeof g._vozSelPrewarm === 'function') g._vozSelPrewarm(); } catch (ePA2) { /* */ }
    try { if (typeof g._arconoPrecalentar === 'function') g._arconoPrecalentar(); } catch (ePA3) { /* */ }
    // AUDIT3 · DRENAJE DEL ARSENAL BAJO EL TELÓN: la cola del precaliente
    // consumía UNA pieza por frame DENTRO de la partida (35 construcciones
    // THREE repartidas por los primeros segundos = tirones del arranque).
    // Con el telón delante se hace TODO ahora (es lo que el dueño siempre
    // entendió que hacía la pantalla de carga).
    try {
      const qPA = (typeof g._megaPrewarm === 'function') ? g._megaPrewarmQ : null;
      if (qPA) { while (qPA.length) { const pPA = qPA.shift(); try { pPA(); } catch (ePA4) { /* */ } } }
    } catch (ePA5) { /* */ }
    this.leaveAll();''',
'C1 drenaje telón')

parcha('src/game/core/c11_champloader.js',
'''        try {
          telon.espera(() => {
            const room = g.champRoom;
            if (!room || room.builtFor !== id) return false;
            const mod = this.moduleIfLoaded(id);
            const cfg = (mod && mod.room) || null;
            const KEYS = ['floor', 'ceil', 'left', 'right', 'back', 'front'];
            const want = cfg ? KEYS.filter((k) => cfg[k]) : [];
            if (!want.length) return true;   // sin arte propio: la sala clásica ya está
            const have = room.loadedKeys || [];
            return want.every((k) => have.includes(k));
          });
        } catch (eT6) { try { telon.cierra(); } catch (eT7) { /* */ } }''',
'''        let __compilo = false;
        try {
          telon.espera(() => {
            const room = g.champRoom;
            if (!room || room.builtFor !== id) return false;
            const mod = this.moduleIfLoaded(id);
            const cfg = (mod && mod.room) || null;
            const KEYS = ['floor', 'ceil', 'left', 'right', 'back', 'front'];
            const want = cfg ? KEYS.filter((k) => cfg[k]) : [];
            const have = room.loadedKeys || [];
            const ok = want.length
              ? want.every((k) => have.includes(k)) : true;
            // AUDIT3 · PRECOMPILACIÓN DE SHADERS BAJO EL TELÓN (una sola
            // vez, en cuanto el arte del campeonato está): sin esto, cada
            // material nuevo compilaba SU programa en el primer render
            // real — hitches de cientos de ms al empezar la partida (el
            // dueño: «empieza muy lento y con el tiempo se recupera»).
            // renderer.compile recorre TODA la escena (incluidas las
            // piezas del arsenal aún invisibles) y cachea programas.
            if (ok && !__compilo && g.renderer) {
              __compilo = true;
              try { g.renderer.compile(g.scene, g.camera); } catch (eC1) { /* */ }
            }
            return ok;
          });
        } catch (eT6) { try { telon.cierra(); } catch (eT7) { /* */ } }''',
'C2 compile telón')

# ══════════════ C3 · velo de partida: drena + precompila ══════════════
parcha('src/game/core/c12_pingponggame.js',
'''        try { this._megaPrewarm(); } catch (ePW0) { /* */ }
        try { this._vozSelPrewarm(); } catch (ePW1) { /* */ }
        try { this._arconoPrecalentar(); } catch (ePW2) { /* */ }
      } finally {
        try { CARGA.cierraAuto(500); } catch (eVeloC) { /* */ }
      }''',
'''        try { this._megaPrewarm(); } catch (ePW0) { /* */ }
        try { this._vozSelPrewarm(); } catch (ePW1) { /* */ }
        try { this._arconoPrecalentar(); } catch (ePW2) { /* */ }
        // AUDIT3 · drenaje COMPLETO del arsenal bajo el velo (una pieza
        // por frame EN PARTIDA = tirones del arranque) + precompilación de
        // shaders de toda la escena: la partida arranca caliente, sin
        // compilar programas en el primer intercambio.
        try {
          const qPW = this._megaPrewarmQ;
          if (qPW) { while (qPW.length) { const pPW = qPW.shift(); try { pPW(); } catch (ePW3) { /* */ } } }
        } catch (ePW4) { /* */ }
        try { if (this.renderer && this.renderer.compile) this.renderer.compile(this.scene, this.camera); } catch (ePW5) { /* */ }
      } finally {
        try { CARGA.cierraAuto(500); } catch (eVeloC) { /* */ }
      }''',
'C3 velo partida')

# ══════════════ D · fisMax 1/45 → 1/30 ══════════════
parcha('src/game/core/c12_pingponggame.js',
'''const PASO_TUNE = { uiMax: 1 / 30, fisMax: 1 / 45 };''',
'''// AUDIT3 · fisMax 1/45 → 1/30 (informe del dueño: «las partidas van muy
 * lentas, van a cámara lenta… con el tiempo se recupera»): con el cap de
 * 22,2 ms todo frame de 22-33 ms (30-45 FPS) integraba MENOS tiempo del
 * real — la bola al 66-100 % y el vuelo se LEÍA a cámara lenta justo en
 * los baches del arranque. El cap sigue blindando el barrido (33 ms máx =
 * 16 subpasos a 480 Hz, dentro del tope 96) y a 72/90/120 Hz nunca toca.
const PASO_TUNE = { uiMax: 1 / 30, fisMax: 1 / 30 };''',
'D fisMax')

# ══════════════ E · tutorial: autocura + avisos ══════════════
parcha('src/game/core/c13_ui_arranque.js',
'''  function start(gme) {
    const gm = gme || g();
    if (!gm || active) return;
    if (gm.net && gm.net.online) {
      gm.rules.message = T('tut_bad_online');
      try { gm.closeMenu(); } catch (e) { /* */ }
      return;
    }
    if (gm.champs && gm.champs.testActive) {
      gm.rules.message = T('tut_bad_busy');
      return;
    }''',
'''  function start(gme) {
    const gm = gme || g();
    if (!gm) return;
    // AUDIT3 · AUTOCURA (el dueño: «el botón de tutorial no funciona» —
    // sin MENSAJE ni reacción: el guardia silencioso de `active` pegado).
    // Si una sesión media-muerta dejó active=true pero la academia ya no
    // está en escena (sin tutV1 vivo / sin panel visible), el resto se
    // desmonta y el arranque PROSIGUE limpio. Los guardias que callan
    // ahora AVISAN en el mensaje del árbitro.
    if (active) {
      const viva = !!(G && G.tutV1 && grp && grp.visible);
      if (viva) return;              // de verdad en marcha: no duplicar
      try { stop({}); } catch (eAu) { active = false; }   // restos fuera
      active = false;
    }
    if (gm.net && gm.net.online) {
      gm.rules.message = T('tut_bad_online');
      try { gm.closeMenu(); } catch (e) { /* */ }
      return;
    }
    if (gm.champs && gm.champs.testActive) {
      gm.rules.message = T('tut_bad_busy');
      return;
    }''',
'E tutorial')

print('FIXES AUDIT-3 COMPLETOS')
