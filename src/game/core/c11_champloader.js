export class ChampLoader {
  constructor(game) {
    this.game = game;
    // v2.125: entries lleva { id, folder, title, storage, eager, estado,
    //   manifest, error } — el manifest YA PARSEADO viaja al módulo vía
    //   ctx.manifest (adiós al doble fetch obligatorio).
    this.entries = [];
    this.modules = {};      // id -> módulo importado (perezoso)
    this.activeId = '';     // '' = ningún campeonato externo activo
    this.replayHover = -1;  // v2.96: nodo del mapa apuntado con la pala (-1 = ninguno)
    // r73 · estado de la carga del índice (el menú pinta «CARGANDO…»)
    this.cargando = false;
    this._idxListo = false;
    this._loadIndex();
  }

  get active() { return !!this.activeId; }
  get mod() { return this.activeId ? (this.modules[this.activeId] || null) : null; }

  /* r72 · CANDADO: campeonatos en PRÓXIMAMENTE — se VEN en el menú con un
   * candado sobre el nombre, pero la puerta está cerrada: al intentar
   * entrar una voz dice «Próximamente». Las reglas para desbloquearlos
   * llegaran después; HOY sólo abre el MODO DEPURACIÓN (nombre de
   * usuario FORO3D → ppDebugMode, ya existente en el núcleo). */
  // r85 · el campeonato retirado por el dueño se va con su candado, y
  // HALLOWEEN nace desbloqueado (juega desde el primer día). Sigue con
  // candado lo que el dueño tenía cerrado: la Estación Orbital (r72).
  // r61 · FASE 155: la lista de candados es DATO (CONFIG_TORNEOS.candados).
  static LOCKED = CONFIG_TORNEOS.candados;
  isLocked(id) {
    if (!ChampLoader.LOCKED.includes(id)) return false;
    try { return !ppDebugMode(); } catch (e) { return true; }
  }

  /** v2.125 · ID del campeonato de PORTADA (BSO del núcleo, rankings 2D/VR):
   *  el primero marcado eager en el índice — sustituye a los literales
   *  'locura' repartidos por el núcleo (descubrimiento dinámico real). */
  get portadaId() {
    const e = this.entries.find((x) => x.eager);
    return e ? e.id : CONFIG_TORNEOS.portada;   // r61: respaldo como dato
  }

  /** ¿Hay una PRUEBA externa con la bola tomada? (El núcleo consulta
   *  SIEMPRE antes la prueba de La Locura: arkanoid tiene prioridad.) */
  get testActive() {
    const m = this.mod;
    return !!(m && typeof m.testActive === 'function' && m.testActive());
  }

  get testHasRival() {
    const m = this.mod;
    return !!(m && typeof m.testHasRival === 'function' && m.testHasRival());
  }

  /** r73 · FETCH CON REINTENTOS: el índice y los manifest se pedían UNA
   *  sola vez — una petición perdida (WiFi de la Quest, caché, un 502
   *  puntual de Pages) eliminaba el campeonato del menú PARA SIEMPRE
   *  (el «Salvaje Oeste desaparecido»). Ahora: cache:'no-cache' + hasta
   *  N intentos con espera exponencial. Devuelve null si agota. */
  async _fetchJSON(url, intentos) {
    const n = intentos || 3;
    for (let i = 0; i < n; i++) {
      try {
        const r = await fetch(url, { cache: 'no-cache' });
        if (r.ok) return await r.json();
      } catch (e) { /* red dormida: reintento */ }
      if (i < n - 1) {
        await new Promise((res) => setTimeout(res, 700 * Math.pow(2, i)));
      }
    }
    return null;
  }

  _loadIndex() {
    // file:// no puede fetchear el índice: sin botones y sin ruido en
    // consola (lección v2.52). El juego local sigue igual que siempre.
    if (typeof location !== 'undefined' && !/^https?:$/.test(location.protocol)) return;
    this.cargando = true;            // r73: el menú puede mostrar «CARGANDO…»
    this._idxListo = false;
    this._cargaIdx().catch(() => { /* sin índice: sólo el núcleo */ });
  }

  /** r73 · CARGA DEL ÍNDICE (async real): índice con 4 intentos, manifest
   *  en PARALELO (3 intentos cada uno) y DOS OLAS DE RECUPERACIÓN para las
   *  carpetas que fallaron (+8 s y +25 s). Cada éxito repinta el menú. */
  async _cargaIdx() {
    const idx = await this._fetchJSON('championships/championships.json', 4);
    if (!idx) { this.cargando = false; this._idxListo = true; return; }
    const list = (idx && Array.isArray(idx.championships)) ? idx.championships : [];

    /** r74 · ORDEN CANÓNICO del índice (el dueño: «me has puesto el
     *  campeonato del Salvaje Oeste de primero y sería el tercero — el
     *  primero es el de Clow, el segundo el de Wizard y el tercero el de
     *  forajido»): con los manifest en PARALELO (r73) el orden del menú era
     *  el orden de LLEGADA de la red — una carpeta rápida adelantaba a la
     *  siguiente. Cada entrada guarda SU posición del índice (0 Clow ·
     *  1 Wizard · 2 Forajido…) y list() ordena SIEMPRE por ella. */
    const ordenDe = (raw) => {
      const idq = (typeof raw === 'string') ? raw : String((raw && raw.id) || '');
      const ix = list.findIndex((r2) =>
        ((typeof r2 === 'string') ? r2 : String((r2 && r2.id) || '')) === idq);
      return ix >= 0 ? ix : 99;
    };

    /** integra UN manifest (mismo contrato que siempre) → bool éxito */
    const integra = (raw, man) => {
      // v2.69: cada entrada es "id" o { id, eager } — eager importa e
      // inicializa el módulo AL ARRANCAR (sin lanzarlo): La Locura
      // existe desde el primer frame, igual que hasta v2.68.
      // v2.125: la entrada también puede llevar "estado" (el del ciclo
      // de vida); el del manifest manda si lo declara.
      const ent = (typeof raw === 'string') ? { id: raw } : (raw || {});
      const id = String(ent.id || '');
      if (!/^[a-z0-9_-]+$/i.test(id)) return false;
      if (this.entries.some((x) => x.id === id)) return true;   // ya está
      if (!man) return false;
      // r128 · F3 (auditoría r120): validación MÍNIMA del manifest en
      // runtime (antes el esquema sólo lo revisaban scripts de build): id
      // coherente con la carpeta y version numérica. Un manifest roto o
      // suplantado queda VISIBLE como incompatible, no rompe el núcleo.
      if (man.id && man.id !== id) {
        this.entries.push({
          id, folder: `championships/${id}/`,
          title: (man.title && man.title.es) || id, storage: '',
          eager: false, estado: 'incompatible', manifest: man,
          error: `manifest.id ${man.id} ≠ carpeta ${id}`,
        });
        return true;
      }
      if (typeof man.version !== 'number' || man.version < 1) {
        this.entries.push({
          id, folder: `championships/${id}/`,
          title: (man.title && man.title.es) || id, storage: '',
          eager: false, estado: 'incompatible', manifest: man,
          error: 'manifest sin version numérica',
        });
        return true;
      }
      // v2.125 · CONTRATO: un manifest de un contrato futuro no se
      // integra (y queda VISIBLE, no mudo).
      const contrato = man.contract || 1;
      if (contrato > 1) {
        console.warn(`[champs] ${id} declara contract ${contrato} > 1 ` +
          '(núcleo más viejo que el campeonato): no se integra');
        this.entries.push({
          id, folder: `championships/${id}/`,
          title: man.title || { es: id, en: id }, storage: man.storage || '',
          eager: false, estado: 'incompatible', manifest: man,
          error: `contract ${contrato} > 1`,
        });
        return true;
      }
      // r129 · F3b (auditoría r120 · ola 3): el resto del CONTRATO
      // OBLIGATORIO del championship.schema.json se valida aquí en runtime
      // — un módulo de tercero con el manifest incompleto (sin rival, sin
      // storage, sin assets, sin título) no entra: degrade elegante a
      // «incompatible» con el motivo visible, igual que arriba. Los 7
      // manifests del dueño cumplen el esquema completo (verificado al
      // sellar esta ronda).
      const faltan = [];
      if (!man.title || !man.title.es) faltan.push('title.es');
      if (!man.description || !man.description.es) faltan.push('description.es');
      if (!man.rival || !man.rival.id || !man.rival.name || !man.rival.kind) faltan.push('rival{id,name,kind}');
      if (typeof man.storage !== 'string' || !man.storage) faltan.push('storage');
      if (typeof man.assets !== 'string' || !man.assets) faltan.push('assets');
      if (faltan.length) {
        this.entries.push({
          id, folder: `championships/${id}/`,
          title: (man.title && man.title.es) || id, storage: '',
          eager: false, estado: 'incompatible', manifest: man,
          error: 'manifest incompleto: falta ' + faltan.join(', '),
        });
        return true;
      }
      // v2.125 · CICLO DE VIDA: sólo "publicado" sale en el menú;
      // borrador/validación/listo se cargan bajo demanda (previsualización
      // con ?champ=<id>); desactivado ni eso.
      const estado = man.estado || ent.estado || 'publicado';
      if (estado === 'desactivado') return true;
      this.entries.push({
        id,
        folder: `championships/${id}/`,
        title: man.title || { es: id, en: id },
        storage: man.storage || '',
        eager: !!ent.eager,
        estado,
        orden: ordenDe(raw),          // r74 · posición del índice (orden estable)
        manifest: man,
        error: null,
      });
      return true;
    };

    // r73 · PARALELO: una carpeta lenta ya no retrasa a las demás.
    const fallados = [];
    await Promise.all(list.map(async (raw) => {
      const ent = (typeof raw === 'string') ? { id: raw } : (raw || {});
      const id = String(ent.id || '');
      if (!/^[a-z0-9_-]+$/i.test(id)) return;
      const man = await this._fetchJSON(`championships/${id}/manifest.json`, 3);
      if (!integra(raw, man)) fallados.push(raw);
    }));

    // v2.69: módulos eager — importar SIN lanzar (init puede devolver
    // promesa: el campeonato fusiona su data.json antes de estar listo)
    for (const e of this.entries) {
      if (!e.eager) continue;
      try { await this.preload(e.id); }
      catch (err) { console.warn('[champs.eager] ' + e.id, err); }
    }
    this.cargando = false;
    this._idxListo = true;
    // el menú pudo dibujarse antes de llegar la carpeta: repíntalo
    try { if (this.game && this.game.drawMenu) this.game.drawMenu(); } catch (e) { /* */ }
    this._previsualiza();

    // r73 · OLAS DE RECUPERACIÓN: lo que falló vuelve a intentarlo a los
    // 8 s y a los 25 s — un campeonato ya NO se pierde por un hipo de red.
    for (let ola = 0; ola < 2 && fallados.length; ola++) {
      await new Promise((res) => setTimeout(res, ola === 0 ? 8000 : 17000));
      const deNuevo = fallados.splice(0, fallados.length);
      await Promise.all(deNuevo.map(async (raw) => {
        const ent = (typeof raw === 'string') ? { id: raw } : (raw || {});
        const id = String(ent.id || '');
        if (this.entries.some((x) => x.id === id)) return;
        const man = await this._fetchJSON(`championships/${id}/manifest.json`, 3);
        if (integra(raw, man)) {
          try { if (this.game && this.game.drawMenu) this.game.drawMenu(); } catch (eR) { /* */ }
        } else {
          fallados.push(raw);
        }
      }));
    }
    if (fallados.length) {
      console.warn('[champs] sin manifest tras las olas:', fallados.map((r) =>
        (typeof r === 'string' ? r : (r && r.id))).join(', '));
    }
  }

  /** r73 · RECARGA MANUAL del índice (botón REINTENTAR del menú cuando no
   *  llegó ninguno). Idempotente: no duplica entradas ya integradas. */
  recargar() {
    if (this.cargando) return;
    this._loadIndex();
  }

  /** v2.125 · PREVISUALIZACIÓN AISLADA: ?champ=<id> lanza un campeonato
   *  aunque esté en borrador/validación (jamás altera el menú público).
   *  r73: vive en método propio — también dispara si la carpeta llegó
   *  tarde en una ola de recuperación (una sola vez). */
  _previsualiza() {
    if (this._prevLanzada) return;
    try {
      const q = new URLSearchParams(location.search).get('champ');
      const ent = q && this.entries.find((x) => x.id === q && x.estado !== 'incompatible');
      if (ent) {
        this._prevLanzada = true;
        console.info('[champs] previsualización de ' + q);
        this.launch(q);
      }
    } catch (e) { /* */ }
  }

  /** v2.69 · IMPORTA E INICIALIZA un módulo SIN lanzarlo (idempotente).
   *  La usa el arranque eager y launch() justo antes de start(). */
  async preload(id) {
    if (!/^[a-z0-9_-]+$/i.test(id)) return null;
    let m = this.modules[id];
    if (!m) {
      try {
        // El prefijo './' es OBLIGATORIO: sin él el navegador trata la
        // ruta como nombre de paquete y el import falla (lección v2.52).
        m = (await import(`./championships/${id}/index.js`)).default;
      } catch (e) {
        console.warn('[champs] import ' + id, e);
        return null;
      }
      this.modules[id] = m;
    }
    if (!m || typeof m.start !== 'function') return null;
    if (!m._ppInited) {
      m._ppInited = true;
      try {
        // v2.125: el manifest ya parseado viaja en el ctx — el módulo puede
        // seguir re-fetcheando su bloque propio, pero el fetch doble deja de
        // ser obligatorio.
        const ent = this.entries.find((x) => x.id === id);
        const r = m.init({ game: this.game, id, stateName: CHAMPS_STATE,
          manifest: ent ? ent.manifest : null });
        // v3.6.32 (ronda 40): la promesa de init queda REGISTRADA en el
        // módulo — el bloque de abajo espera las init EN VUELO.
        m._ppInitP = (r && typeof r.then === 'function') ? r : null;
        if (m._ppInitP) await m._ppInitP;                 // data.json listo
      } catch (e) {
        // v2.120: un init roto NO deja pasar el módulo a start() — se
        // re-permite el reintento en el siguiente intento de launch.
        console.warn('[champs] init ' + id, e);
        m._ppInited = false;
        m._ppInitP = null;
        return null;
      }
    } else if (m._ppInitP) {
      // v3.6.32 (ronda 40): CARRERA eager↔launch — el arranque eager marca
      // _ppInited ANTES de que su init (fetch del manifest) resuelva; un
      // launch() dentro de esa ventana recibía el módulo con CTRL aún null
      // y m.start() era un NO-OP silencioso (el campeonato no arrancaba:
      // informe del QA capa AA). Esperamos la init en vuelo: start() SIEMPRE
      // encuentra el módulo cableado.
      try { await m._ppInitP; } catch (eI) { /* init rota: start decidirá */ }
    }
    return m;
  }

  /** Entradas para el menú: [{ id, label }] con el idioma del jugador.
   *  r74 · ORDEN DEL ÍNDICE SIEMPRE: Clow (1.º) · Wizard (2.º) · Forajido
   *  (3.º) y los que vengan detrás — jamás el orden de llegada de la red. */
  list() {
    const lang = (typeof __ppLang !== 'undefined' && __ppLang === 'en') ? 'en' : 'es';
    // v2.125: el catálogo público son SOLO los publicados (los borradores se
    // prueban con ?champ=<id>; los incompatibles se avisan en consola).
    // r-CH1: los campeonatos de temporada salen del menú FUERA de su
    // ventana (man.ventana) — ?champ=<id> sigue abriéndolos para
    // previsualizar, igual que los borradores.
    return this.entries
      .filter((e) => (e.estado || 'publicado') === 'publicado')
      .filter((e) => ventanaActiva(e.manifest && e.manifest.ventana, fechaHoyStr()))
      .sort((a, b) => ((a.orden == null ? 99 : a.orden) -
                       (b.orden == null ? 99 : b.orden)) ||
             String(a.id).localeCompare(String(b.id)))
      .map((e) => ({
        id: e.id,
        // r72 · flag de CANDADO para el menú (tarjeta atenuada + candado)
        locked: this.isLocked(e.id),
        label: '▶  ' + String((e.title && (e.title[lang] || e.title.es)) || e.id).toUpperCase(),
      }));
  }

  /** v3.6.31 · ¿TOCA INTRO? — la primera vez que se entra al campeonato
   *  (registro pp_intro_<id> aún vacío). Las siguientes entradas van
   *  DIRECTAS a jugar; re-ver el vídeo queda OPCIONAL (botón VER
   *  PRESENTACIÓN de su tarjeta → launch(id, { intro: true })). */
  introPendiente(id) {
    try { return !localStorage.getItem('pp_intro_' + id); } catch (e) { return true; }
  }

  /** Lanza un campeonato externo (botón del menú CRAZY). Importa el
   *  módulo de su carpeta LA PRIMERA VEZ y le entrega el juego.
   *  v3.6.31 · opts.intro = fuerza el vídeo de la historia (VER
   *  PRESENTACIÓN); sin él, la intro SOLO se muestra la primera vez. */
  async launch(id, opts) {
    const g = this.game;
    // r72 · CANDADO ANTES DE NADA: un campeonato PRÓXIMAMENTE no abre —
    // voz «Próximamente» (chime + locución, force) y FUERA. Cubre el
    // botón de la tarjeta, VER PRESENTACIÓN y la previsualización ?champ=.
    if (this.isLocked(id)) {
      try { g.audio.announce(T('champ_locked_soon'), true); } catch (eV) { /* */ }
      try { g.rules.message = T('champ_locked_soon'); } catch (eM) { /* */ }
      return;
    }
    if (g.closeTrainingV3) g.closeTrainingV3();   // v3.0.3 · estanqueidad
    if (!/^[a-z0-9_-]+$/i.test(id)) return;
    if (g.net.online) { g.rules.message = T('msg_guest_mode'); return; }
    g.exitHall();             // v3.1.0-SRV2: un campeonato se juea en la cancha
    // AUDIT6 · NOMBRES · ESTANQUEIDAD de la escalera: el campeonato nace
    // LIMPIO del estado de la escalera/matchmaking/desafío. Si una escalera
    // quedó SIN cerrar (abandono a mitad de partido: _carreraResultado sólo
    // corre con ganador), su carreraMatch sobrevivía y el re-ancla de
    // oppName en CADA startMatch (M5b) ponía SU rival — el marcador del
    // campeonato mostraba «CARLA CUCHILLA» en el duelo contra el Clown.
    // Limpieza espejo de la del caso DOBLES y del lanzador de la escalera.
    g.carreraMatch = null;
    g.mmMatch = null;
    g.desafioMatch = null;
    try { if (g.rules) g.rules.oppName = null; } catch (eON6) { /* */ }
    // r74 · EL MENÚ SE RECOGE AL ENTRAR EN CUALQUIER CAMPEONATO (el dueño:
    // «al seleccionar este campeonato dentro no desaparece el menú principal
    // desde el que se llamó»): locura/magia lo cerraban en SU start() y el
    // oeste NO — comportamiento distinto entre campeonatos. Ahora lo cierra
    // el NÚCLEO, una sola vez y para todos, ANTES de levantar el telón.
    try { g.closeMenu(); } catch (eCM0) { /* */ }
    // r72 · TELÓN DE CARGA: pantalla negra «Montando el escenario…» desde
    // ANTES de importar el módulo (la importación + texturas son lo que el
    // dueño veía montarse en vivo). Se levanta solo cuando TODO está.
    let telon = null;
    try { if (g.showChampCurtain) telon = g.showChampCurtain(id); } catch (eT0) { /* */ }
    // v2.69: import + init viven en preload() (compartido con el arranque
    // eager); aquí sólo falta arrancar. Excluyente con TODO campeonato.
    const m = await this.preload(id);
    if (!m) {
      g.rules.message = T('arc_no_data');
      try { if (telon) telon.cierra(); } catch (eT1) { /* */ }
      return;
    }
    // AUDIT1 · PRECARGA REAL BAJO EL TELÓN (el dueño: «que todo esté
    // montado antes de empezar las partidas» — auditado en vivo, la BSO
    // del campeonato decodificaba a mitad de partido (+7,5 s del arranque)
    // y las voces de poder caían en los primeros rallies con hitches de
    // ~0,5 s). El módulo ya publicó __PP_ARCADE_DATA (init en preload):
    // la BSO se descarga AQUÍ y el arsenal de superpoderes se precalienta
    // mientras el telón tapa; una sola descarga por fichero (cachés
    // federadas megáfono/selector).
    try {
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
    this.leaveAll();
    this.activeId = id;
    // r97 · VOZ DE PERSONALIDAD DEL RIVAL: (a) los ARCHIVOS de voz del
    // manifest activo (audio.sounds kind→archivo) quedan a la vista del
    // motor rivalSfx del núcleo — antes SÓLO La Locura los publicaba a
    // mano (window.__PP_ARCADE_DATA); ahora cualquier campeonato que
    // declare sounds en SU manifest tiene la voz del rival por ARCHIVO en
    // los estados estándar (laugh/crazy/angry/victory…), con la síntesis
    // como respaldo. (b) la personalidad (manifest.rival.personalidad)
    // queda publicada para que la síntesis se TIÑA (agresivo grave,
    // defensivo agudo — c03 rivalSfx). El propio módulo sigue mandando:
    // si él ya publicó __PP_ARCADE_DATA (La Locura, más rico) NO se pisa.
    try {
      const entV = this.entries.find((x) => x.id === id);
      const manV = entV && entV.manifest;
      if (manV) {
        window.__PP_CHAMP_PERS = (manV.rival && manV.rival.personalidad) || null;
        const sndV = (manV.audio && manV.audio.sounds) || {};
        const claves = Object.keys(sndV);
        if (claves.length && !(typeof window !== 'undefined' && window.__PP_ARCADE_DATA)) {
          const urlsV = {};
          for (const k of claves) {
            try {
              urlsV[k] = new URL('championships/' + id + '/' +
                String(sndV[k]).replace(/^assets\//, 'assets/'), import.meta.url).href;
            } catch (eU) { /* */ }
          }
          window.__PP_ARCADE_DATA = { __ppCoreVoz: true, sounds: urlsV };
        }
      }
    } catch (eV0) { /* la voz jamás rompe el lanzamiento */ }
    // r96 · REGLA DEL DUEÑO: las pieles de la mesa son de PARTIDAS y
    // ENTRENAMIENTO — el campeonato ARRANCA con su mesa nativa (azul
    // oficial), sin heredar el tinte que el dueño eligió en AJUSTES.
    try { if (g._mesaNativo) g._mesaNativo(); } catch (eMN) { /* */ }
    // v3.6.29 · MEJOR DE 3: los duelos de campeonato siguen siendo a UN juego
    // (el mejor de 3 es del partido libre; se reactiva al arrancar cualquier
    // modo libre — menú/B/online). Así el camino calibrado no se altera.
    g.rules.bestOf = 1;
    try { m.start(); }
    catch (e) {
      console.warn('[champs] start ' + id, e);
      this.leaveAll();   // un módulo roto nunca deja el juego colgado
      try { if (telon) telon.cierra(); } catch (eT2) { /* */ }
      return;
    }
    // AUDIT3 · segundo drenaje: el reset de partida (que corre DENTRO de
    // m.start()) re-llena la cola del precaliente (c12 «arranca al empezar
    // la partida») — con el telón todavía delante se vuelve a vaciar AQUÍ:
    // la cola queda a cero y el updateMega ya no construye nada en juego.
    try {
      const qPA2 = (typeof g._megaPrewarm === 'function') ? g._megaPrewarmQ : null;
      if (qPA2) { while (qPA2.length) { const pPA2 = qPA2.shift(); try { pPA2(); } catch (ePA6) { /* */ } } }
    } catch (ePA7) { /* */ }
    // r72 · ¿CUÁNDO SE LEVANTA EL TELÓN? La sala del campeonato con sus
    // claves de arte cargadas (champRoom.loadedKeys tras el update() que
    // recoloca builtFor) + la calma del propio tick (0,9 s mínimo + 0,3 s
    // estable · tope 12 s). Si toca INTRO, YA: la presentación es ella
    // misma la ventana de espera con su póster/vídeo.
    if (telon) {
      let verIntroTemprana = false;
      try { verIntroTemprana = !!(opts && opts.intro); } catch (eT3) { /* */ }
      try {
        verIntroTemprana = verIntroTemprana || this.introPendiente(id);
      } catch (eT4) { /* */ }
      if (verIntroTemprana) {
        try { telon.cierra(); } catch (eT5) { /* */ }
      } else {
        let __compilo = false;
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
        } catch (eT6) { try { telon.cierra(); } catch (eT7) { /* */ } }
      }
    }
    // v2.130 · INTRO común: vídeo de la historia del rival + gran botón
    // JUGAR (estructura común de todos los campeonatos; el vídeo es
    // opcional y si falta assets/intro.mp4 queda un póster con el título).
    // v3.6.31 · SÓLO LA PRIMERA VEZ: la primera entrada muestra el vídeo
    // (conocer al rival y dar contexto); las siguientes entran directo a
    // jugar. Re-verlo: botón VER PRESENTACIÓN de la tarjeta, o ?intro=1
    // en la URL (pruebas del dueño). Si no hay localStorage, se muestra
    // (camino seguro: nadie se pierde la historia).
    let verIntro = this.introPendiente(id);
    try {
      if (verIntro) localStorage.setItem('pp_intro_' + id, '1');
    } catch (eI0) { /* sin localStorage: se muestra siempre */ }
    if (!verIntro && opts && opts.intro) verIntro = true;
    if (!verIntro) {
      try { verIntro = new URLSearchParams(location.search).has('intro'); }
      catch (eI1) { /* */ }
    }
    if (verIntro) { try { this.game.showChampIntro(id); } catch (e2) { /* */ } }
  }

  /* ---------------- v2.69 · enchufe universal del núcleo ----------------
   *  El núcleo YA NO CONOCE campeonatos: todo pasa por aquí. Cada método
   *  delega en el módulo ACTIVO con guard (un módulo roto no tumba nada). */

  /** Módulo ya cargado (aunque no activo) — menú: menuItems/menú extras. */
  moduleIfLoaded(id) { return this.modules[id] || null; }

  /** Acción de menú de un campeonato (case 'champact'). */
  menuAction(id, act) {
    const m = this.modules[id];
    if (m && m.menuAction) {
      try { m.menuAction(act); } catch (e) { console.warn('[champs.menuAction] ' + id, e); }
    }
  }

  /** Subtítulo de la sección CAMPEONATOS: récord del activo o del último
   *  con victorias (campo "storage" del manifest de cada carpeta). */
  menuHint() {
    const m = this.mod;
    if (m && m.hint) {
      try { const h = m.hint(); if (h) return h; } catch (e) { /* */ }
    }
    try {
      for (const e of this.entries) {
        const base = String(e.storage || '').replace(/\*$/, '');
        if (!base) continue;
        if (this.leyendaFlag(e.id)) return T('champ_leyenda_hint');   // v3.6.18 (ronda 24): LEYENDA > SUPERADO
        if (this.championFlag(e.id)) return T('champ_done_hint');   // v2.128
        // v3.6.17 (ronda 21): etapa en curso antes que victorias
        const st = this._stageHint(e.id, base);
        if (st) return st;
        const w = parseInt(localStorage.getItem(base + 'wins') || '0', 10) || 0;
        if (w > 0) return T('best_arcade', { n: w });
      }
    } catch (e) { /* */ }
    return '';
  }

  /** v2.128 · ¿CAMPEONATO SUPERADO? — primero pregunta al módulo
   *  (isChampion()); si no lo expone, aplica la CONVENCIÓN de registros:
   *  <base>trophy (locura pp_arcade_trophy, magia pp_champ_magia_trophy)
   *  o <base>champ (oeste pp_champ_oeste_champ; plantilla stock). */
  championFlag(id) {
    try {
      const m = this.moduleIfLoaded(id);
      if (m && typeof m.isChampion === 'function') {
        const v = m.isChampion();
        if (v === true || v === false) return v;
      }
    } catch (e) { /* */ }
    try {
      const ent = (this.entries || []).find((x) => x.id === id);
      const base = String((ent && ent.storage) || '').replace(/\*$/, '');
      if (base) {
        if (localStorage.getItem(base + 'champ') === '1') return true;
        if (localStorage.getItem(base + 'trophy') === '1') return true;
      }
    } catch (e2) { /* */ }
    return false;
  }

  /** v3.6.18 · ronda 24 · ¿LEYENDA? — el campeón que selló las 5 etapas
   *  en modo leyenda (registro <base>leyenda = '1'; hoy sólo oeste,
   *  convención extensible a cualquier campeonato por su storage). */
  leyendaFlag(id) {
    try {
      const ent = (this.entries || []).find((x) => x.id === id);
      const base = String((ent && ent.storage) || '').replace(/\*$/, '');
      if (base && localStorage.getItem(base + 'leyenda') === '1') return true;
    } catch (e) { /* */ }
    return false;
  }

  /** M7e (r124) · HISTORIAL DE TORNEOS — escanea los campeonatos y sella
   *  en 'pp_torneos_historial_v1' la FECHA en que cada uno se ve campeón
   *  por primera vez (retroactivo y honesto: lo ya ganado entra con la
   *  fecha de esta primera pasada — nunca se inventa una fecha antigua).
   *  Una fila por torneo, append-only; victorias y LEYENDA se refrescan
   *  de sus registros en cada pasada; cap 50 (historialFusionar). Barata:
   *  ~10 lecturas de localStorage por pasada — el menú la llama al pintar
   *  las páginas CAMPEONATOS e HISTORIAL. Devuelve el historial vigente. */
  historialTorneos() {
    const KEY = 'pp_torneos_historial_v1';
    let hist = [];
    try { hist = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { hist = []; }
    if (!Array.isArray(hist)) hist = [];
    const filas = [];
    try {
      for (const e of this.entries || []) {
        const base = String(e.storage || '').replace(/\*$/, '');
        if (!base) continue;
        let w = 0;
        try { w = parseInt(localStorage.getItem(base + 'wins') || '0', 10) || 0; } catch (eW) { /* */ }
        filas.push({
          id: e.id,
          esCampeon: this.championFlag(e.id) === true,
          wins: w,
          leyenda: this.leyendaFlag(e.id) === true,
        });
      }
    } catch (e2) { /* sin registros: el historial queda como esté */ }
    const [nuevo, dirty] = historialFusionar(hist, filas);
    if (dirty) {
      try { localStorage.setItem(KEY, JSON.stringify(nuevo)); } catch { /* */ }
    }
    return nuevo;
  }

  /** v3.6.17 · ronda 21 · «Etapa X/5 · sigue donde la dejaste» — hint de
   *  progreso para las tarjetas del menú y el subtítulo de la sección.
   *  Convención de registros: <base>stage. Oeste guarda 1..5 (su constructor
   *  carga clamp(1,5)); los otros 4 guardan 0..total-1 (por eso el +1). La
   *  etapa de SALIDA (oeste 1 / resto 0) no se anuncia: no es progreso. Si
   *  el registro supera el camino (p. ej. locura marca 5 al ser campeón) se
   *  calla: el chip ★ SUPERADO ya lo cubre. Devuelve '' si nada que anunciar. */
  _stageHint(id, base) {
    try {
      const sv = parseInt(localStorage.getItem(base + 'stage') || '', 10);
      if (isNaN(sv)) return '';
      // r61 · FASE 155: el camino de cada campeonato es DATO
      // (CONFIG_TORNEOS.caminos, antes CHAMP_STAGE_TOTAL) con respaldo.
      const total = CONFIG_TORNEOS.caminos[id] || CONFIG_TORNEOS.etapasPorDefecto;
      let n;                                                            // 1..total
      if (id === 'oeste') n = (sv >= 2 && sv <= total) ? sv : 0;        // 1-indexed
      else n = (sv >= 1 && sv <= total - 1) ? sv + 1 : 0;               // 0-indexed
      if (!n) return '';
      return T('champ_stage_hint', { n: n, total: total });
    } catch (e) { return ''; }
  }

  /** Al guardar TU NOMBRE: cada módulo cargado repinta sus paneles. */
  refreshAll() {
    for (const id of Object.keys(this.modules || {})) {
      const m = this.modules[id];
      try { if (m && typeof m.refresh === 'function') m.refresh(); } catch (e) { /* */ }
    }
  }

  /** PISTOLA (v2.38): sólo el campeonato activo decide si está armada. */
  get gunArmed() {
    const m = this.mod;
    return !!(m && m.gunArmed);
  }
  /** v2.89 · EL DUELO del forajido convierte la PALA en un revólver: mientras
   *  el módulo lo declare, el gatillo de ESA mano también dispara (ventana
   *  de 3 s). Aditivo: los módulos que no lo definan quedan como siempre. */
  get paddleGunArmed() {
    const m = this.mod;
    return !!(m && m.paddleGunArmed);
  }
  fireGun(i) {
    // v3.6.143 · CONTRATO DE CONSUMO (igual que megaTrigger): el módulo
    // devuelve true SOLO cuando el pulso es del ARMA (dispara o está en su
    // ventana de fuego). false/undefined = «no es mío» — el núcleo deja
    // caer el pulso al siguiente candidato (superpoder de pala).
    const m = this.mod;
    if (m && m.fireGun) {
      try { return m.fireGun(i) === true; } catch (e) { console.warn('[champs.fireGun]', e); }
    }
    return false;
  }

  /** v3.6.33 · MEGA PALA VOLUNTARIA: con la bola en juego el gatillo llega
   *  al módulo activo (hoy sólo La Locura lo define). Devuelve true si la
   *  pulsación fue CONSUMIDA (el módulo liberó el poder, avisó de recarga o
   *  la ignoró por suya) — así el núcleo no la reenvía a saque/revancha. */
  megaTrigger(i) {
    const m = this.mod;
    if (m && m.megaTrigger) {
      try { return m.megaTrigger(i) === true; } catch (e) { console.warn('[champs.megaTrigger]', e); }
    }
    return false;
  }

  /** BOLA DOBLE (v2.44): clon vivo de la bola del campeonato activo. */
  get _split() {
    const m = this.mod;
    return (m && m._split) ? m._split : null;
  }
  splitFilterEvents(evs) {
    const m = this.mod;
    if (m && m.splitFilterEvents) { try { m.splitFilterEvents(evs); } catch (e) { console.warn('[champs.splitFilter]', e); } }
  }
  updateSplit(dt) {
    const m = this.mod;
    if (m && m.updateSplit) { try { m.updateSplit(dt); } catch (e) { console.warn('[champs.updateSplit]', e); } }
  }

  /** SALIR del campeonato externo activo (se juega otro modo). */
  leaveAll() {
    // r60 (petición del dueño): «ME HAS QUITADO DE TODOS LOS ESCENARIOS LOS
    // TROQUELES» — no se borraron: las pruebas especiales (asedio/vagón de
    // oeste, recortables heredados de orbital) alzan game.champDecorHidden
    // para esconderlos y lo bajan al terminar; si la salida se cuela por
    // cualquier camino no previsto (error engullido por un guard, B a mitad
    // de prueba, red…), el cerrojo quedaba PECHO y los troqueles no volvían
    // en NINGÚN escenario hasta recargar la página. AUTOCURACIÓN: al salir
    // SIEMPRE se libera (también en el return temprano, porque el cerrojo
    // es global); el módulo que quiera esconderlos lo volverá a hacer en su
    // propio arranque (launch() corre DESPUÉS de leaveAll y antes de start).
    try { this.game.champDecorHidden = false; } catch (e) { /* */ }
    if (!this.activeId) return;
    const m = this.mod;
    try { this.game.hideChampIntro(false); } catch (e0) { /* */ }
    try { if (m && m.leave) m.leave(); }
    catch (e) { console.warn('[champs] leave', e); }
    // r97 · INFORME DEL DUEÑO («salí al Hall y seguía escuchando en bucle
    // al zombi»): candado UNIVERSAL de salida — todo módulo con musicOff()
    // (música propia + one-shots/bucles propios) lo calla TODO aquí. La
    // fuga real: los one-shots del zombi son BUCLES cortados por un reloj
    // que sólo corre desde update(); al salir a mitad de sonido el reloj
    // muere y el bucle suena eterno en el Hall (más aún con la música del
    // Hall muteada, porque entonces NADIE llama a mod.musicOff()). El
    // módulo halloween además corta SU tren en leave() — doble seguro.
    try { if (m && typeof m.musicOff === 'function') m.musicOff(); }
    catch (eM) { console.warn('[champs] musicOff', eM); }
    this.activeId = '';
    // r97 · fuera del campeonato se RETIRA la voz publicada por el núcleo
    // (los archivos del manifest activo y su personalidad — el siguiente
    // campeonato publica la suya; fuera de campeonato manda la síntesis
    // neutra de siempre). El bloque rico de La Locura (__ppCoreVoz ausente)
    // NO se toca: lo gestiona su propio módulo.
    try { if (typeof window !== 'undefined' && window.__PP_ARCADE_DATA &&
              window.__PP_ARCADE_DATA.__ppCoreVoz) window.__PP_ARCADE_DATA = null; }
    catch (eV1) { /* */ }
    try { if (typeof window !== 'undefined') window.__PP_CHAMP_PERS = null; }
    catch (eV2) { /* */ }
    // r96 · fuera del campeonato vuelve el aspecto de mesa ELEGIDO por el
    // dueño (partidas/entrenamiento) — tras m.leave(), que restaura lo suyo.
    try { if (this.game._mesaSkinReapply) this.game._mesaSkinReapply(); } catch (eMR) { /* */ }
  }

  /* v2.130 · INTRO DE CAMPEONATO: puentes con el módulo activo — la BSO
   *  del campeonato se silencia mientras suena el vídeo de la historia y
   *  se reanuda al pulsar JUGAR (hook OPCIONAL champIntroPause del módulo;
   *  un módulo sin el hook simplemente no se silencia). */
  introShown() {
    const m = this.mod;
    if (m && typeof m.champIntroPause === 'function') {
      try { m.champIntroPause(true); } catch (e) { /* nunca rompe */ }
    }
  }
  introClosed() {
    const m = this.mod;
    if (m && typeof m.champIntroPause === 'function') {
      try { m.champIntroPause(false); } catch (e) { /* nunca rompe */ }
    }
  }

  /** v2.66: pide a cada campeonato CARGADO que borre SUS registros (método
   *  opcional resetRecords() del módulo; si no existe, se ignora).
   *  v2.68: además se borra FÍSICAMENTE de localStorage TODA clave del
   *  espacio de campeonatos (prefijo 'pp_champ_') esté o no el módulo
   *  cargado. v2.69: el resetRecords() de cada módulo borra también sus
   *  claves propias (p.ej. pp_arcade_* de La Locura) y su estado VIVO
   *  (rank, ronda, trofeo, mapa…) — borrar registros = primera arranque. */
  resetRecords() {
    for (const id of Object.keys(this.modules || {})) {
      const m = this.modules[id];
      try { if (m && typeof m.resetRecords === 'function') m.resetRecords(); }
      catch (e) { console.warn('[champs.resetRecords] ' + id, e); }
    }
    try {
      const dead = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && String(k).indexOf('pp_champ_') === 0) dead.push(k);
      }
      for (const k of dead) { try { localStorage.removeItem(k); } catch (e2) { /* */ } }
    } catch (e) { /* sin localStorage: nada que borrar */ }
  }

  /* ================== v2.96 · REJUGAR ETAPAS SUPERADAS ====================
   *  El módulo activo puede exponer replayMap(): { plane, nodesPx, imgW,
   *  imgH, maxIdx } — el póster del camino y sus nodos EN PÍXELES DEL ARTE
   *  (mismo convenio que las tapas). Cada frame el núcleo lanza el rayo de
   *  la PALA contra el plano, convierte el impacto a píxeles y busca el
   *  nodo apuntado (radio ×1,22; el más cercano gana). El módulo pinta el
   *  resaltado (replayHover) y lanza la etapa (replayLaunch); el gatillo
   *  consume el nodo apuntado (replayConsume). Un módulo sin replayMap
   *  simplemente nunca participa. */
  _updateReplayPick() {
    const g = this.game;
    const m = this.mod;
    let idx = -1;
    this._rbWant = false;   // v2.98: ¿la pala está apuntando al mapa?
    // v3.6.31 · durante la INTRO del campeonato el haz lo gobierna la
    // propia intro (botón JUGAR); el mapa no raycastea ni lo apaga.
    if (m && typeof m.replayMap === 'function' &&
        g.renderer.xr.isPresenting && !g.menuOpen && !g.champIntro) {
      let rm = null;
      try { rm = m.replayMap(); } catch (e) { rm = null; }
      if (rm && rm.plane && Array.isArray(rm.nodesPx) && rm.nodesPx.length) {
        // el raycaster de three.js IGNORA .visible: filtrar a mano toda la
        // cadena de padres (el mapa se oculta dejando la sala / en pruebas)
        let vis = true;
        for (let o = rm.plane; o; o = o.parent) {
          if (o.visible === false) { vis = false; break; }
        }
        const hand = g.paddleHand | 0;
        const ray = g.rays && g.rays[hand];
        if (vis && ray && g.connected && g.connected[hand]) {
          ray.getWorldPosition(rpOrigin);
          ray.getWorldQuaternion(rpQuat);
          rpDir.set(0, 0, -1).applyQuaternion(rpQuat);
          rpRaycaster.set(rpOrigin, rpDir);
          let hit = null;
          try { hit = rpRaycaster.intersectObject(rm.plane, false)[0]; }
          catch (eR) { hit = null; }   // v2.120: nunca tumba el frame
          if (hit && hit.point) {
            // v2.120: temporales de módulo (antes 2 Vector3 por FRAME aquí
            // dentro) + guard de geometría: un replayMap con plano no-Plane
            // (GLTF) ya no tumba el resto del frame.
            let pw = 0, ph = 0;
            const geo = rm.plane.geometry;
            if (geo && geo.parameters && geo.parameters.width) {
              pw = geo.parameters.width; ph = geo.parameters.height;
            } else {
              const bb = new THREE.Box3().setFromObject(rm.plane);
              const sz = bb.getSize(_rpSize);
              pw = sz.x || 1; ph = sz.y || 1;
            }
            const lp = rm.plane.worldToLocal(_rpV1.copy(hit.point));
            const px = (lp.x / pw + 0.5) * rm.imgW;
            const py = (0.5 - lp.y / ph) * rm.imgH;
            const maxI = Math.min((rm.maxIdx | 0), rm.nodesPx.length - 1);
            let best = -1, bestD = 1e9;
            for (let i = 0; i <= maxI; i++) {
              const n = rm.nodesPx[i];
              if (!n) continue;
              const dx = px - n.x, dy = py - n.y;
              const d = Math.sqrt(dx * dx + dy * dy);
              if (d <= n.r * 1.22 && d < bestD) { best = i; bestD = d; }
            }
            idx = best;
          }
          // v2.98 · HAZ DE LUZ puntero: la pala proyecta un rayo sobre
          // el mapa del camino (azul; DORADO al resaltar una etapa
          // superada) — así se sabe SIEMPRE a qué se apunta.
          // v2.100 · el haz SÓLO vive cuando el rayo TOCA el mapa
          // (enfocándolo): apuntar a la pared/techo/suelo NO muestra
          // puntero — el mapa es, de momento, el único sitio con
          // puntero de pala.
          if (hit && hit.point) {
            this._rbWant = true;
            this._replayBeamShow(rpOrigin, rpDir,
              Math.max(0.25, rpOrigin.distanceTo(hit.point)), idx >= 0);
          }
        }
      }
    }
    // v2.98: el haz sólo vive mientras la pala apunta al mapa del camino
    if (!this._rbWant) this._replayBeamHide();
    if (idx !== (this.replayHover | 0)) {
      this.replayHover = idx;
      if (m && typeof m.replayHover === 'function') {
        try { m.replayHover(idx); } catch (e2) { /* nunca tumba el frame */ }
      }
    }
  }

  /* ================== v2.98 · HAZ DE LUZ DEL SELECTOR ====================
   *  Al apuntar con la pala al mapa del camino sale un HAZ DE LUZ (hilo
   *  + halo + punta) que termina DONDE APUNTA la pala: azul celeste por
   *  defecto y DORADO cuando el nodo apuntado es una etapa superada (la
   *  misma que resalta el anillo del módulo). Hijos del RIG: el rayo
   *  llega en espacio MUNDO y se convierte a RIG como hace _gunRay.  */
  _replayBeamShow(oW, dW, len, hot) {
    const g = this.game;
    if (!this._rb) {
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, 0.004, 1),
        new THREE.MeshBasicMaterial({ color: 0x9adfff, transparent: true,
          opacity: 0.92, depthWrite: false }));
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(0.017, 0.017, 1),
        new THREE.MeshBasicMaterial({ color: 0x4fa8ff, transparent: true,
          opacity: 0.3, blending: THREE.AdditiveBlending,
          depthWrite: false }));
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.013, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xaee6ff, transparent: true,
          opacity: 0.95, blending: THREE.AdditiveBlending,
          depthWrite: false }));
      core.renderOrder = 15; glow.renderOrder = 15; tip.renderOrder = 16;
      core.frustumCulled = glow.frustumCulled = tip.frustumCulled = false;
      core.visible = glow.visible = tip.visible = false;
      g.rig.add(core); g.rig.add(glow); g.rig.add(tip);
      this._rb = { core, glow, tip };
    }
    const B = this._rb;
    _rbV1.copy(oW); g.rig.worldToLocal(_rbV1);
    g.rig.getWorldQuaternion(_rbQ); _rbQ.invert();
    _rbV2.copy(dW).applyQuaternion(_rbQ).normalize();
    const mid = _rbV3.copy(_rbV1).addScaledVector(_rbV2, len / 2);
    B.core.position.copy(mid); B.glow.position.copy(mid);
    B.core.scale.set(1, 1, len); B.glow.scale.set(1, 1, len);
    B.core.quaternion.setFromUnitVectors(_rbV4.set(0, 0, 1), _rbV2);
    B.glow.quaternion.copy(B.core.quaternion);
    B.tip.position.copy(_rbV1).addScaledVector(_rbV2, len);
    B.core.material.color.setHex(hot ? 0xffd875 : 0x9adfff);
    B.glow.material.color.setHex(hot ? 0xffb45f : 0x4fa8ff);
    B.tip.material.color.setHex(hot ? 0xffe6a0 : 0xaee6ff);
    B.core.visible = B.glow.visible = B.tip.visible = true;
  }
  _replayBeamHide() {
    if (!this._rb) return;
    this._rb.core.visible = this._rb.glow.visible =
      this._rb.tip.visible = false;
  }

  /** v3.6.31 · haz-puntero de la INTRO (el MISMO haz del mapa del camino,
   *  v2.98): al apuntar con la pala al panel de la intro sale el rayo y
   *  se ve DÓNDE se apunta; DORADO sobre el botón JUGAR. El resto del
   *  tiempo permanece apagado (no molesta). */
  introBeamShow(oW, dW, len, hot) { this._replayBeamShow(oW, dW, len, hot); }
  introBeamHide() { this._replayBeamHide(); }

  /** v2.96: el gatillo cae con un nodo del camino apuntado → REJUGA esa
   *  etapa (el módulo la relanza). true = gatillo consumido. */
  replayConsume() {
    const idx = this.replayHover | 0;
    if (idx < 0) return false;
    const m = this.mod;
    if (!m || typeof m.replayLaunch !== 'function') return false;
    this.replayHover = -1;
    try { m.replayLaunch(idx); } catch (e) { console.warn('[champs.replay]', e); }
    return true;
  }

  /* ================== v2.108 · RÓTULO «MODO DEPURACIÓN» ==================
   *  Dentro del visor, un rótulo pequeñito anclado a la VISTA (esquina
   *  inferior-derecha del campo de visión) identifica la sesión de
   *  revisión. Es un plano con CanvasTexture hijo del RIG que se coloca
   *  CADA FRAME relativo a la pose de la cabeza — la cámara no es un
   *  anclaje fiable en WebXR y así el rótulo acompaña la mirada sin
   *  marear ni estorbar la vista de la mesa. Sólo existe si el nombre
   *  del jugador es foro3d (window.__PP_DEBUG) y hay sesión XR activa. */
  _updateDebugBadge() {
    const g = this.game;
    if (!g || !g.renderer || !g.renderer.xr || !g.rig) return;
    const show = (typeof window !== 'undefined' && !!window.__PP_DEBUG) &&
                 g.renderer.xr.isPresenting;
    if (!this._dbadge) {
      if (!show) return;                     // perezoso: sólo si hace falta
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 96;
      const cx = cv.getContext('2d');
      if (cx.roundRect) {
        cx.beginPath(); cx.roundRect(4, 4, 504, 88, 22);
        cx.fillStyle = 'rgba(16,11,2,0.78)'; cx.fill();
        cx.strokeStyle = 'rgba(255,211,76,0.85)'; cx.lineWidth = 5; cx.stroke();
      } else {
        cx.fillStyle = 'rgba(16,11,2,0.78)'; cx.fillRect(4, 4, 504, 88);
        cx.strokeStyle = 'rgba(255,211,76,0.85)'; cx.lineWidth = 5;
        cx.strokeRect(4, 4, 504, 88);
      }
      cx.fillStyle = '#ffd34c';
      cx.font = '700 52px Outfit, system-ui, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText('MODO DEPURACIÓN', 256, 52);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.30, 0.30 * 96 / 512),
        new THREE.MeshBasicMaterial({
          map: tex, transparent: true, depthWrite: false, depthTest: false,
        }),
      );
      mesh.renderOrder = 9999;
      mesh.frustumCulled = false;
      mesh.visible = false;
      g.rig.add(mesh);
      this._dbadge = mesh;
    }
    const b = this._dbadge;
    b.visible = show;
    if (!show) return;
    // pose de la cabeza en espacio del RIG (la del render anterior:
    // para un HUD el retardo de 1 frame es imperceptible)
    _dbV1.setFromMatrixPosition(g.camera.matrixWorld);
    g.rig.worldToLocal(_dbV1);
    _dbQ1.setFromRotationMatrix(g.camera.matrixWorld);
    g.rig.getWorldQuaternion(_dbQ2); _dbQ2.invert();
    _dbQ1.premultiply(_dbQ2);
    b.position.copy(_dbV1);
    b.quaternion.copy(_dbQ1);
    b.translateX(0.235);   // a la derecha de la vista
    b.translateY(-0.185);  // abajo, sin tapar la mesa ni el marcador
    b.translateZ(-0.62);   // delante de la cara (HUD a ~62 cm)
  }

  /* --- delegación con guard: un módulo roto NUNCA tumba el frame --- */
  update(dt) {
    this._updateReplayPick();   // v2.96: ¿la pala apunta a un nodo del camino?
    this._updateDebugBadge();   // v2.108: rótulo «MODO DEPURACIÓN» en el visor
    const m = this.mod;
    if (m && m.update) { try { m.update(dt); } catch (e) { console.warn('[champs.update]', e); } }
  }
  onPoint(it) {
    const m = this.mod;
    if (m && m.onPoint) { try { m.onPoint(it); } catch (e) { console.warn('[champs.onPoint]', e); } }
  }
  /** v3.6.49 (r57) · NORMA DE EMOCIONES DEL RIVAL: el núcleo reparte la
   *  emoción (idle/crazy/angry/laughing/focused/picando/surprised/panic/
   *  loosing/victory/defeated) y el módulo ACTIVO la viste con SU arte
   *  (convención <estado>.webp) y SUS sonidos. Hook opcional: los módulos
   *  sin rivalEmocion ignoran la norma en silencio. */
  rivalEmocion(st, info) {
    const m = this.mod;
    if (m && m.rivalEmocion) { try { m.rivalEmocion(st, info); } catch (e) { console.warn('[champs.rivalEmocion]', e); } }
  }
  onMatchOver(w) {
    const m = this.mod;
    if (m && m.onMatchOver) { try { m.onMatchOver(w); } catch (e) { console.warn('[champs.onMatchOver]', e); } }
  }
  aiMul() {
    const m = this.mod;
    try { return (m && m.aiMul) ? (m.aiMul() || 1) : 1; } catch { return 1; }
  }
  serveTrigger(i) {
    const m = this.mod;
    // v2.98: i = mando que aprieta el gatillo (revólver POR MANO)
    if (m && m.serveTrigger) { try { m.serveTrigger(i); } catch (e) { console.warn('[champs.serve]', e); } }
  }
  reenter() {
    const m = this.mod;
    if (m && m.reenter) { try { m.reenter(); } catch (e) { console.warn('[champs.reenter]', e); } }
  }
  testStep(dt) {
    const m = this.mod;
    if (m && m.testStep) { try { m.testStep(dt); } catch (e) { console.warn('[champs.testStep]', e); } }
  }
}
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { T, __ppLang, ppDebugMode } from './c00_pre_three.js';
import { CONFIG_TORNEOS } from './c02_cfg_escena.js';
import { CHAMPS_STATE, _dbQ1, _dbQ2, _dbV1, _rbQ, _rbV1, _rbV2, _rbV3, _rbV4, _rpSize, _rpV1, rpDir, rpOrigin, rpQuat, rpRaycaster } from './c10_menu_saque.js';
import * as THREE from 'three';
/* DEPS-FASE2-FIN */
/* M7e (r124) · FUSIÓN PURA DEL HISTORIAL DE TORNEOS (testeable headless,
 * sin localStorage ni DOM). filas = estado ACTUAL de cada campeonato
 * [{ id, esCampeon, wins, leyenda }]. Reglas:
 *  · Un torneo ENTRA el primer día que se ve campeón (fecha de sellado) y
 *    JAMÁS sale — el historial es append-only.
 *  · wins y leyenda se REFRESCAN en cada pasada (viven en sus registros).
 *  · Devuelve [nuevo, dirty] — dirty=sé si hay que persistir.
 *  · Cap 50 filas (orden estable: fecha de sellado, luego id).
 *  · Al FINAL del módulo: el ensamblador exige el token de identidad
 *    ('class ChampLoader') en la 1.ª línea de la pieza. */
export function historialFusionar(hist, filas) {
  const h0 = Array.isArray(hist) ? hist.filter((x) => x && x.id) : [];
  let hoy = '';
  try { hoy = new Date().toISOString().slice(0, 10); } catch { hoy = ''; }
  let dirty = false;
  const out = h0.slice();
  for (const f of filas || []) {
    if (!f || !f.id || f.esCampeon !== true) continue;
    let r = out.find((x) => x.id === f.id);
    if (!r) {
      r = { id: f.id, fecha: hoy, wins: 0, leyenda: false };
      out.push(r);
      dirty = true;
    }
    const w = f.wins | 0;
    if (w !== r.wins) { r.wins = w; dirty = true; }
    const ley = f.leyenda === true;
    if (ley !== r.leyenda) { r.leyenda = ley; dirty = true; }
  }
  out.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1
    : (a.id < b.id ? -1 : 1)));
  return [out.slice(-50), dirty];
}


// temporales del anti-clipping de palas (mesa / red / suelo)
export const pcA = new THREE.Vector3();
export const pcN = new THREE.Vector3();
export const pcC = new THREE.Vector3();
export const pcT = new THREE.Vector3();

// temporales del MENÚ DE MUÑECA (v2.15, espacio mundo; no compartir)
export const muGrip = new THREE.Vector3();
export const muHead = new THREE.Vector3();
export const muDir = new THREE.Vector3();
const muPos = new THREE.Vector3();
export const muQ = new THREE.Quaternion();
export const muRaycaster = new THREE.Raycaster();
export const netTmpP = new THREE.Vector3();   // v2.19: poses del rival por red
export const netTmpQ = new THREE.Quaternion();
export const netTmpQ2 = new THREE.Quaternion(); // r79: deriva del centro de hoja
export const netTmpV = new THREE.Vector3();     // r79: centro de hoja derivado
muRaycaster.far = 2.5;

/* v2.135 · PIELES DE CARTEL del artista para las NORMAS de las etapas:
 *  clown (La Locura), wizard (Magia) y forajido (Salvaje Oeste). El cartel
 *  de instrucciones se pinta sobre el ARTE real (marco + personaje) y TODO
 *  el texto vive DENTRO del hueco interior del cartel: título + cuerpo en
 *  crema/oro con sombra sobre un velo oscuro suave para que se lea perfecto
 *  («que entren en el espacio interior de los carteles y se lean
 *  perfectamente»). rect = hueco interior medido sobre el arte 1024×512 con
 *  margen de seguridad (el personaje asoma por el borde superior central y
 *  las manos agarran el marco). Las 3 imágenes precargan al arrancar; si
 *  alguna no llegó, showInstrucciones cae a la piel dibujada de siempre. */
export const NORMAS_SKIN = {
  defs: {
    locura: {
      url: 'championships/locura/assets/normas_clown.png',
      rect: [140, 152, 872, 438],
      fFam: '"Trebuchet MS", Verdana, sans-serif',
      colTitle: '#ffdf8e', colBody: '#f6ecd8', colBull: '#ffb347',
      colBand: '#c0272d', colBand2: '#8a1016',
    },
    magia: {
      url: 'championships/magia/assets/normas_wizard.png',
      rect: [166, 158, 858, 444],
      fFam: 'Georgia, "Times New Roman", serif',
      colTitle: '#ffe08a', colBody: '#f0e8ff', colBull: '#ffd76e',
      colBand: '#5b2f96', colBand2: '#3c1f6e',
    },
    oeste: {
      url: 'championships/oeste/assets/normas_forajido.png',
      rect: [142, 140, 876, 440],
      fFam: 'Georgia, "Times New Roman", serif',
      colTitle: '#f8d98c', colBody: '#f3e9d2', colBull: '#ffcc66',
      colBand: '#7c3f14', colBand2: '#5a2c0e',
    },
    estacion: {
      // v2.135 · piel del ARTISTA para Estación Orbital (plantilla del
      // dueño con el ASTRO asomándose; hueco interior medido 152..872 ×
      // 152..432 sobre el lienzo 1024×512)
      url: 'championships/estacion_orbital/assets/normas_astro.png',
      rect: [152, 152, 872, 432],
      fFam: '"Trebuchet MS", Verdana, sans-serif',
      colTitle: '#7fe8ff', colBody: '#dcecff', colBull: '#ffb347',
      colBand: '#12324a', colBand2: '#0b2033',
    },
    halloween: {
      // r85 · CARTEL DEL ARTISTA para el Campeonato de Halloween
      // (zombi_normas.png 1024×512: marco de tierra con el zombi asomando
      // por arriba y las manos agarrando el borde). Hueco interior medido
      // 156..916 × 112..464 con margen de seguridad sobre el arte del dueño.
      // Colores: título calabaza, cuerpo verde pálido, viñetas ácido.
      url: 'championships/halloween/assets/normas_halloween.png',
      rect: [166, 122, 906, 454],
      fFam: '"Trebuchet MS", Verdana, sans-serif',
      colTitle: '#ffb347', colBody: '#e8f5d0', colBull: '#9dff57',
      colBand: '#3f5d2a', colBand2: '#2a3f1c',
    },
  },
  imgs: {},
};
for (const nk of Object.keys(NORMAS_SKIN.defs)) {
  const nim = new Image();
  nim.src = NORMAS_SKIN.defs[nk].url;
  NORMAS_SKIN.imgs[nk] = nim;
}
window.__PP_NORMAS = NORMAS_SKIN;   // v2.135 · gancho QA (el módulo no expone consts)


/* v3.6.17 · ronda 21 · TU CAMINO TE ESPERA — total de etapas del camino de
 * cada campeonato. r61 · FASE 155: la TABLA manda en c02
 * (CONFIG_TORNEOS.caminos + etapasPorDefecto); este alias conserva el
 * nombre histórico por si algún lector/QA lo cita. Va AL FINAL de la pieza
 * porque build_game.py exige el token de identidad en la 1.ª línea (class
 * ChampLoader) y _stageHint sólo lo lee en runtime.
 * HISTORIA: el parche de la ronda 19 se escribió en el ARTEFACTO
 * (public/game.html) y bump_version lo regeneró desde aquí — la ronda 21
 * lo rehace en la fuente. */
const CHAMP_STAGE_TOTAL = CONFIG_TORNEOS.caminos;   // r61: alias del dato

/* r-CH1 (fase 313) · VENTANA DE ACTIVACIÓN — campeonatos de temporada.
 * man.ventana = { desde, hasta } con 'MM-DD' (recurrente cada año, para
 * temporadas: halloween 10-01→11-03) o 'YYYY-MM-DD' (absoluta, evento
 * puntual). Extremos INCLUSIVOS; se permite el giro de año (10-01→01-06
 * = de octubre a enero). Sin ventana o vacía → SIEMPRE activo
 * (compatibilidad: los 7 manifests actuales no la declaran y su
 * comportamiento no cambia un byte). Una ventana MALFORMADA también deja
 * pasar el campeonato — filosofía del módulo: visible, no mudo (lo roto
 * lo avisa qa_plantilla, el menú no esconde campeonatos por accidente).
 * Puras: sin reloj ni DOM (hoy llega como 'YYYY-MM-DD'); exportadas para
 * el arnés headless — el ensamblador exige el token de identidad en la
 * 1.ª línea de la pieza, así que viven al final, como CHAMP_STAGE_TOTAL. */
export function ventanaActiva(v, hoy) {
  if (!v || !v.desde || !v.hasta) return true;
  const extrae = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$|^(\d{2})-(\d{2})$/.exec(String(s).trim());
    if (!m) return null;
    if (m[1]) return { ano: +m[1], mes: +m[2], dia: +m[3], anual: false };
    return { ano: null, mes: +m[4], dia: +m[5], anual: true };
  };
  const d = extrae(v.desde), h = extrae(v.hasta), t = extrae(hoy);
  if (!d || !h || !t) return true;
  if (d.anual || h.anual) {                    // recurrente: comparar mes-día
    const a = d.mes * 100 + d.dia, b = h.mes * 100 + h.dia, c = t.mes * 100 + t.dia;
    if (a <= b) return c >= a && c <= b;
    return c >= a || c <= b;                   // giro de año
  }
  if (!t.ano) return true;                     // absoluta + hoy sin año: fail-open
  const A = d.ano * 10000 + d.mes * 100 + d.dia,
        B = h.ano * 10000 + h.mes * 100 + h.dia,
        T = t.ano * 10000 + t.mes * 100 + t.dia;
  if (A <= B) return T >= A && T <= B;
  return T >= A || T <= B;                     // giro de año también en absolutas
}

export function fechaHoyStr() {
  try {
    const f = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return f.getFullYear() + '-' + p(f.getMonth() + 1) + '-' + p(f.getDate());
  } catch (e) { return ''; }
}

