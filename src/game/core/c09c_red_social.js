export class RedSocial {   /* r87 · RED SOCIAL DEL PULSO — presencia + buzón de invitaciones (c09c)
   * PETICIÓN DEL DUEÑO: «medallón sobre el botón Multijugador con el número
   * de jugadores online con el juego funcionando» y «al pulsar, indicar
   * visualmente si hemos recibido una invitación y su código».
   *
   * CÓMO LO HACEN LOS DEMÁS (estudio previo):
   *  · Fortnite/Steam — badge numerado sobre la pestaña social + tarjeta de
   *    invitación con Aceptar/Rechazar. → NUESTRO MEDALLÓN numerado + tarjeta.
   *  · VRChat/Rec Room — lista de amigos en el reloj/menú, invitación a la
   *    instancia desde la lista. → NUESTRA LISTA de jugadores online.
   *  · PokerStars VR/Demeo — código de sala + unirse tecleándolo.
   *    → NUESTRO código existente (intacto) como respaldo del bucle manual.
   *
   * PIEZAS:
   *  · PID anónimo PERSISTENTE (localStorage pp_pid): la identidad mínima
   *    para recibir invitaciones — sin cuenta, sin PII, sin IP.
   *  · LATIDO cada 20 s al worker (/api/presencia): estado 'libre'|'sala'
   *    (con código)|'juego'. El worker purga a los 90 s — el medallón cuenta
   *    latidos frescos, nunca sesiones muertas.
   *  · BUZÓN: el anfitrión con sala abierta INVITA a un pid de la lista
   *    (POST /api/invita); el destinatario consulta /api/invita cada 20 s
   *    y el menú muestra la TARJETA de invitación con UNIRSE directo.
   *  · ADIÓS por sendBeacon en pagehide (baja inmediata, no espera la purga).
   *
   * ROBUSTEZ (regla de la casa): TODO tolerante a fallos — sin endpoint
   * (desarrollo sin mock) la capa queda OFF y el medallón no se pinta;
   * con red caída, cada latido reintenta solo; JAMÁS toca el netcode ni
   * el bucle de render (solo fetch espaciados + lectura de estado).
   * r87-QA: el worker REAL (crazypp-tele) sirve /api/presencia y /api/invita
   * desde esta ronda — verificado E2E contra producción (D1). */

/* =====================================================================
 *  v3.6.78 · r86 · RED SOCIAL DEL PULSO — PRESENCIA + BUZÓN DE INVITACIONES
 *  (petición del dueño: «medallón sobre el botón Multijugador con el número
 *  de jugadores online con el juego funcionando» y «al pulsar, indicar
 *  visualmente si hemos recibido una invitación y su código»).
 *
 *  CÓMO LO HACEN LOS DEMÁS (estudio previo):
 *   · Fortnite/Steam — badge numerado sobre la pestaña social + tarjeta de
 *     invitación con Aceptar/Rechazar. → NUESTRO MEDALLÓN numerado + tarjeta.
 *   · VRChat/Rec Room — lista de amigos en el reloj/menú, invitación a la
 *     instancia desde la lista. → NUESTRA LISTA de jugadores online.
 *   · PokerStars VR/Demeo — código de sala + unirse tecleándolo.
 *     → NUESTRO código existente (intacto) como respaldo del bucle manual.
 *
 *  PIEZAS:
 *   · PID anónimo PERSISTENTE (localStorage pp_pid): la identidad mínima
 *     para recibir invitaciones — sin cuenta, sin PII, sin IP.
 *   · LATIDO cada 20 s al worker (/api/presencia): estado 'libre'|'sala'
 *     (con código)|'juego'. El worker purga a los 90 s — el medallón cuenta
 *     latidos frescos, nunca sesiones muertas.
 *   · BUZÓN: el anfitrión con sala abierta INVITA a un pid de la lista
 *     (POST /api/invita); el destinatario consulta /api/invita cada 20 s
 *     y el menú muestra la TARJETA de invitación con UNIRSE directo.
 *   · ADIÓS por sendBeacon en pagehide (baja inmediata, no espera la purga).
 *
 *  ROBUSTEZ (regla de la casa): TODO tolerante a fallos — sin endpoint
 *  (desarrollo sin mock) la capa queda OFF y el medallón no se pinta;
 *  con red caída, cada latido reintenta solo; JAMÁS toca el netcode ni
 *  el bucle de render (solo fetch espaciados + lectura de estado).
 *  ===================================================================== */

  constructor(game) {
    this.game = game;
    this.pid = this._loadPid();
    this.on = false;            // endpoint vivo → latido/poll activos
    this.nOnline = 0;           // jugadores detectados (sin contar a YO)
    this.onlineOk = null;       // último poll del número con éxito
    this.lista = [];            // jugadores online [{pid, n, st, code}]
    this.invitas = [];          // buzón [{id, de, deN, code, hace}]
    this.invitaLeida = -1;      // mayor id ya visto (badge «nuevo»)
    this.lastErr = '';
    this._beatAcc = 1.5;        // primer latido casi inmediato
    this._pollNAcc = 4;         // primer poll del número a los 4 s
    this._pollIAcc = 6;         // primer poll del buzón a los 6 s
    this._pendBeat = null;      // en vuelo (anti-solape)
    this._pendN = null;
    this._pendI = null;
    this._pendPost = null;
    this._byeHecho = false;
    // r141/r142 · token de latido (anti-suplantación de pid) PERSISTENTE:
    // en memoria moría con la recarga y DOS PESTAÑAS del mismo Quest (pid
    // compartido en pp_pid) se 403-eaban en bucle — la 2ª latía sin token
    // contra una fila ya tokenizada, para siempre mientras la 1ª latiera
    try { this._tok = localStorage.getItem('pp_tok') || ''; } catch { /* */ }
    this._lastSt = '';          // último estado anunciado (latido inmediato al cambiar)
    this._lastCode = '';        // FX7 · mitad code del estado, comparada por campos
    this._onHide = () => { this._bye(true); };
    try {
      window.addEventListener('pagehide', this._onHide, { passive: true });
      window.addEventListener('beforeunload', this._onHide, { passive: true });
    } catch { /* */ }
  }

  /** pid anónimo persistente (16 hex). NUNCA sale del dispositivo salvo
   *  como clave de buzón — sin valor identificativo por sí solo. */
  _loadPid() {
    try {
      let p = localStorage.getItem('pp_pid');
      if (!p || !/^[a-f0-9]{16}$/.test(p)) {
        p = '';
        const h = '0123456789abcdef';
        for (let i = 0; i < 16; i++) p += h[(Math.random() * 16) | 0];
        localStorage.setItem('pp_pid', p);
      }
      return p;
    } catch { return 'anon-' + Date.now().toString(36); }
  }

  /** URL base de la API social: PP_SOCIAL_ENDPOINT manda (QA/banco); si
   *  no, se deriva del endpoint de telemetría (mismo worker): /api/tele
   *  → /api. Vacío = capa OFF silenciosa. */
  base() {
    // FX7 · endpoint CONSTANTE por sesión (PP_SOCIAL_ENDPOINT no tiene
    // escritores en runtime; PP_TELEMETRY_ENDPOINT se asigna una vez en
    // boot): la regex + concat corrían POR FRAME desde tick()
    if (this._baseCache !== undefined) return this._baseCache;
    try {
      if (typeof window !== 'undefined' && window.PP_SOCIAL_ENDPOINT) {
        this._baseCache = String(window.PP_SOCIAL_ENDPOINT).replace(/\/+$/, '');
        return this._baseCache;
      }
      const ep = (typeof window !== 'undefined' && window.PP_TELEMETRY_ENDPOINT) || '';
      if (!ep) { this._baseCache = ''; return ''; }
      const m = ep.match(/^(.*\/)api\/tele\/?$/);
      this._baseCache = m ? m[1] + 'api' : '';
      return this._baseCache;
    } catch { this._baseCache = ''; return ''; }
  }

  nombre() {
    try { return ppPlayerName() || 'Jugador'; } catch { return 'Jugador'; }
  }

  /** estado que viaja en el latido: libre | sala (code) | juego.
   *  FX7 · buffer reutilizado — NO retener la referencia (los 3
   *  consumidores la leen en el mismo tick): el literal por frame era
   *  churn de GC en el 100% del runtime, portada incluida. */
  estado() {
    const e = this._eBuf ||
      (this._eBuf = { st: 'libre', code: '', mj: 'normal', vis: 'pri' });
    const net = this.game && this.game.net;
    if (!net) { e.st = 'libre'; e.code = ''; return e; }
    if (net.online || net.status === 'online') { e.st = 'juego'; e.code = ''; return e; }
    if (net.status === 'waiting' && net.code) {
      // r74 · FASE 169 · la sala anuncia SU modalidad y visibilidad
      // FASE 251 · DOBLES · las modalidades 2v2 viajan en el mismo campo
      e.st = 'sala'; e.code = net.code;
      e.mj = (net.modoSala === 'duelos' || net.modoSala === 'doblesIA' ||
        net.modoSala === 'dobles4') ? net.modoSala : 'normal';
      e.vis = net.visSala === 'pub' ? 'pub' : 'pri';
      return e;
    }
    e.st = 'libre'; e.code = '';
    return e;
  }

  async _fetch(path, opts, pendKey, ms) {
    const base = this.base();
    if (!base) return null;
    const ctrl = new AbortController();
    const to = setTimeout(() => { try { ctrl.abort(); } catch { /* */ } }, ms || 8000);
    this[pendKey] = ctrl;
    try {
      const r = await fetch(base + path, Object.assign({ signal: ctrl.signal }, opts));
      if (!r.ok) { this.lastErr = 'HTTP ' + r.status; return null; }
      const txt = await r.text();
      this.lastErr = '';
      try { return txt ? JSON.parse(txt) : {}; } catch { return {}; }
    } catch (e) {
      this.lastErr = (e && e.name === 'AbortError') ? 'timeout' : 'red';
      return null;
    } finally {
      clearTimeout(to);
      this[pendKey] = null;
    }
  }

  /* ------------------------- LATIDO DE PRESENCIA ---------------------- */
  async latido() {
    if (this._pendBeat) return;
    const e = this.estado();
    const body = JSON.stringify({
      pid: this.pid, n: this.nombre(), v: (typeof VERSION !== 'undefined') ? VERSION : '',
      st: e.st, code: e.code || '',
      mj: e.mj || 'normal', vis: e.vis || 'pri',   // r74 · FASE 169
      tok: this._tok || '',                        // r141 · anti-suplantación
      // r185 · ficha pública del conectado (cartela multijugador):
      // país + avatar del MI PERFIL y ELO/XP de ppxr_stats_v1. El worker
      // los trata como opcionales (builds viejas siguen funcionando).
      pais: this._pais(), av: this._avatar(), mc: this._marco(),
      elo: this._elo(), xp: this._xp(),
    });
    this._pendBeat = true;
    try {
      const r = await this._fetch('/presencia', {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body,
      }, '_pendBeatCtl', 8000);
      // r141 · el worker devuelve el token del pid (lo genera en el primer
      // latido): se guarda y se reenvía en latidos, bye y buzón de invitaciones
      if (r && r.ok && typeof r.tok === 'string' && r.tok) {
        this._tok = r.tok;
        try { localStorage.setItem('pp_tok', this._tok); } catch { /* */ }
      }
      this.on = this.lastErr === '';
    } finally {
      this._pendBeat = false;
    }
  }

  /** baja inmediata (pagehide): sendBeacon si existe, fetch keepalive si no */
  _bye(forzado) {
    if (this._byeHecho || !this.pid) return;
    if (!forzado) return;                     // sólo en el cierre real
    this._byeHecho = true;
    const base = this.base();
    if (!base) return;
    const body = JSON.stringify({ pid: this.pid, bye: 1, tok: this._tok || '' });   // r141
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(base + '/presencia',
          new Blob([body], { type: 'text/plain;charset=UTF-8' }));
        return;
      }
    } catch { /* */ }
    try {
      fetch(base + '/presencia', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body,
      }).catch(() => { /* */ });
    } catch { /* */ }
  }

  /* -------------------- POLLS (número + lista + buzón) ---------------- */
  async pollNumero() {
    if (this._pendN) return;
    this._pendN = true;
    try {
      const r = await this._fetch('/presencia', null, '_pendNCtl', 6000);
      if (r && r.ok && typeof r.n === 'number') {
        // el worker cuenta TODOS los latidos (yo incluido): el medallón y el
        // pie muestran LOS OTROS — resta 1 (mi latido está vivo si hay dato).
        const nuevo = Math.max(0, (r.n | 0) - 1);
        if (nuevo !== this.nOnline) { this.nOnline = nuevo; this._avisaUi(); }
        else this.nOnline = nuevo;
        this.onlineOk = true;
      }
    } finally {
      this._pendN = false;
    }
  }

  async pollLista() {
    if (this._pendN) return;
    this._pendN = true;
    try {
      const r = await this._fetch('/presencia?lista=1', null, '_pendNCtl', 7000);
      if (r && r.ok && Array.isArray(r.jugadores)) {
        // r140 · PRIVACIDAD: el código de una sala PRIVADA no viaja en el
        // listado público — el diseño r74 dice «PRIVADA vive sólo para
        // quien tenga el código» y el latido lo publicaba a cualquiera con
        // sala abierta (basta la pantalla del pulso para copiarlo).
        this.lista = r.jugadores
          .filter((j) => j && j.pid && j.pid !== this.pid)
          .map((j) => (j.st === 'sala' && j.vis !== 'pub')
            ? { ...j, code: '' } : j);
        const nuevo = Math.max(0, (r.n | 0) - 1);
        if (nuevo !== this.nOnline) { this.nOnline = nuevo; this._avisaUi(); }
        else this.nOnline = nuevo;
        this.onlineOk = true;
      }
    } finally {
      this._pendN = false;
    }
  }

  async pollInvitas() {
    if (this._pendI) return;
    this._pendI = true;
    try {
      const r = await this._fetch('/invita?pid=' + encodeURIComponent(this.pid) +
        '&tok=' + encodeURIComponent(this._tok || ''),
        { headers: { 'X-Tok': this._tok || '' } },   // r142 · el token TAMBIÉN
        '_pendICtl', 7000);   // r141 · el buzón exige el token (ya no viaja
                              // sólo en la URL: los logs de acceso no lo ven)
      if (r && r.ok && Array.isArray(r.invitas)) {
        const antes = this.invitas.length;
        this.invitas = r.invitas.slice(0, 8);
        if (this.invitas.length !== antes) this._avisaUi();
      } else if (r && r.ok) {
        if (this.invitas.length) this._avisaUi();
        this.invitas = [];
      }
    } finally {
      this._pendI = false;
    }
  }

  /** INVITAR: manda mi sala (code) al pid elegido. Requiere sala abierta. */
  async invitar(pidRival) {
    const net = this.game && this.game.net;
    if (!net || net.status !== 'waiting' || !net.code) return false;
    if (this._pendPost) return false;
    this._pendPost = true;
    try {
      const r = await this._fetch('/invita', {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          de: this.pid, deN: this.nombre(), para: pidRival, code: net.code,
          k: 'inv',                                        // r74 · FASE 169
          mj: (net.modoSala === 'duelos' || net.modoSala === 'doblesIA' ||
            net.modoSala === 'dobles4') ? net.modoSala : 'normal',
        }),
      }, '_pendPostCtl', 8000);
      return !!(r && r.ok);
    } finally {
      this._pendPost = false;
    }
  }

  /** UNIRSE desde la invitación: consume el buzón y entra en la sala. */
  async aceptar() {
    const inv = this.invitas[0];
    if (!inv || !inv.code) return false;
    const g = this.game;
    if (!g || !g.net) return false;
    // r140 · el buzón se consume SÓLO si el join es viable: antes se
    // borraba ANTES de intentar y el guard de joinRoom (joining/online)
    // hacía return silencioso — invitación perdida sin feedback (pulsar
    // UNIRSE estando ya en partida la destrucción para siempre).
    if (g.net.online || ['joining', 'online', 'waiting', 'creating']
        .includes(g.net.status)) return false;
    // r141 · completan el guard (auditoría lobby): peer disponible y código
    // con formato válido ANTES de destruir el buzón (un join inviable por
    // otra causa tampoco debe perder la invitación)
    if (typeof g.net.available === 'function' && !g.net.available()) return false;
    if (!/^[A-Z0-9]{5}$/.test(String(inv.code).toUpperCase())) return false;
    // r142 · la tarjeta local muere AUNQUE el DELETE falle (red caída en
    // pleno aceptar): sin esto, la invitación consumida se re-pintaba al
    // salir de la partida y permitía re-entrar a una sala ya ocupada
    this.invitas = [];
    this._borrarBuzon();
    try {
      // r74 · FASE 169 · la invitación viaja con SU modalidad
      // FASE 251 · DOBLES 4 · el invitado de una sala de 4 entra salaSolo
      g._mjMode = (inv.mj === 'duelos' || inv.mj === 'doblesIA' ||
        inv.mj === 'dobles4') ? inv.mj : 'normal';
      g.net.joinRoom(inv.code, { salaSolo: inv.mj === 'dobles4' });
      return true;
    } catch { return false; }
  }

  /** DESCARTAR: vacía el buzón (el worker borra TODAS las del pid). */
  async descartar() {
    this.invitas = [];
    this._borrarBuzon();
  }

  _borrarBuzon() {
    try {
      const base = this.base();
      if (!base) return;
      // r141 · el DELETE exige el token del latido (como el GET) · r142 ·
      // también por cabecera X-Tok (los logs de acceso no lo ven)
      fetch(base + '/invita?pid=' + encodeURIComponent(this.pid) +
        '&tok=' + encodeURIComponent(this._tok || ''),
        { method: 'DELETE', mode: 'cors', headers: { 'X-Tok': this._tok || '' } })
        .catch(() => { /* */ });
    } catch { /* */ }
  }

  hayInvitas() { return this.invitas.length > 0; }

  /** r74 · FASE 169 · partidas PÚBLICAS disponibles ahora mismo: salas
   *  vivas del pulso anunciadas con vis='pub' — las PRIVADAS jamás se
   *  listan (y si el worker viejo no manda vis, tampoco: seguro). */
  publicas() {
    return (this.lista || []).filter((j) =>
      j && j.st === 'sala' && j.code && j.vis === 'pub');
  }

  /** r74 · FASE 169 · el landing MULTIJUGADOR quiere la lista fresca:
   *  fuerza pollLista (el tick también la sondea con la página abierta). */
  pideLista() {
    if (!this.on) return;
    this.pollLista().catch(() => { /* */ });
  }

  /* --------------------- FICHA PÚBLICA (r185) -------------------------
   * La cartela multijugador muestra de cada conectado su país, avatar,
   * ELO y experiencia. Los cuatro viajan en el latido y se exponen aquí
   * para MI fila («(tú)») sin segunda fuente de verdad. Todo con guard:
   * sin perfil/stats la fila sale con defaults y sin país. */
  _pais() {
    try {
      const p = this.game && this.game._perfil;
      return (p && typeof p.pais === 'string') ? p.pais.slice(0, 2) : '';
    } catch { return ''; }
  }
  _avatar() {
    try {
      const p = this.game && this.game._perfil;
      return (p && typeof p.avatar === 'string') ? p.avatar.slice(0, 16) : '';
    } catch { return ''; }
  }
  _marco() {
    // v3.11.1-AVT4 · fase 225 · T2 (dueño: «en multijugador no está
    // representando la configuración correcta del jugador… ni su avatar,
    // ni su marco») — el MARCO ya viaja en el duelo (hp.mc) pero NO en la
    // presencia: el listado pintaba a todos en bronce. Mismo patrón r185.
    try {
      const p = this.game && this.game._perfil;
      return (p && typeof p.marco === 'string') ? p.marco.slice(0, 16) : '';
    } catch { return ''; }
  }
  _elo() {
    try {
      const s = this.game && this.game.stats && this.game.stats.data;
      return Math.max(0, ((s && s.elo) | 0) || 0);
    } catch { return 0; }
  }
  _xp() {
    try {
      const s = this.game && this.game.stats && this.game.stats.data;
      return Math.max(0, ((s && s.xp) | 0) || 0);
    } catch { return 0; }
  }

  /** MI fila para la lista de conectados (reusa el estado() del latido). */
  yoFicha() {
    const e = this.estado();
    return {
      pid: this.pid, n: this.nombre(), st: e.st,
      code: e.code || '', mj: e.mj || 'normal', vis: e.vis || 'pri',
      pais: this._pais(), av: this._avatar(), mc: this._marco(),
      elo: this._elo(), xp: this._xp(), hace: 0,
    };
  }

  /* ------------------------ AMIGOS (pp_amigos_v1) ---------------------
   * r185 · lista LOCAL persistente: pid + nombre + avatar + país tomados
   * de la ficha pública al añadir. Sin grafo en el servidor — «online»
   * significa que el pid aparece AHORA en el listado de presencia. Tope
   * 30 por prudencia; tolerante a JSON roto (patrón de la casa). */
  amigos() {
    try {
      const a = JSON.parse(localStorage.getItem('pp_amigos_v1') || '[]');
      return Array.isArray(a) ? a.filter((f) => f && f.pid).slice(0, 30) : [];
    } catch { return []; }
  }

  /** Añade desde una fila del listado (o de la búsqueda). Devuelve
   *  'ok' | 'ya' | 'llena' | 'yo' | '' (almacén roto). */
  amigoAdd(ficha) {
    if (!ficha || !ficha.pid) return '';
    if (ficha.pid === this.pid) return 'yo';
    const lista = this.amigos();
    if (lista.some((f) => f.pid === ficha.pid)) return 'ya';
    if (lista.length >= 30) return 'llena';
    lista.push({
      pid: ficha.pid, n: String(ficha.n || 'Jugador').slice(0, 12),
      av: String(ficha.av || '').slice(0, 16),
      pais: String(ficha.pais || '').slice(0, 2),
      // r185 · foto del ELO/XP al añadir: la ficha de amigos muestra
      // estos valores (y los vivos si el amigo está conectado ahora)
      elo: Math.max(0, (ficha.elo | 0) || 0),
      xp: Math.max(0, (ficha.xp | 0) || 0),
      desde: Date.now(),
    });
    try {
      localStorage.setItem('pp_amigos_v1', JSON.stringify(lista));
      return 'ok';
    } catch { return ''; }
  }

  amigoDel(pid) {
    try {
      const lista = this.amigos().filter((f) => f.pid !== pid);
      localStorage.setItem('pp_amigos_v1', JSON.stringify(lista));
    } catch { /* */ }
  }

  /** ¿está online ese pid? (en la lista de presencia actual) */
  amigoOnline(pid) {
    return (this.lista || []).some((j) => j && j.pid === pid);
  }

  /* ¿hay medallón vivo? (presencia detectada o buzón con algo) */
  medallonVivo() {
    return this.on && (this.nOnline > 0 || this.invitas.length > 0);
  }

  /* r87 · AVISO DE UI: el menú repinta cuando el medallón cambia de valor
   * (entró/salió gente, invitación nueva) — drawMenu es caro: sólo en
   * cambio real y con el menú abierto. Si está cerrado, el mensaje del
   * árbitro (rules.message) avisa una vez por invitación nueva. */
  _avisaUi() {
    const g = this.game;
    if (!g) return;
    try {
      if (g.menuOpen) { if (g.drawMenu) g.drawMenu(); }
      else if (this.invitas.length && this.invitas[0].id !== this._avisadaId) {
        this._avisadaId = this.invitas[0].id;
        if (g.rules) g.rules.message = (typeof T === 'function') ? T('rs_aviso') : '¡Invitación recibida! Menú ▸ Multijugador';
      }
    } catch (e) { /* nunca rompe */ }
  }

  /* ------------------------------ TICK ------------------------------- */
  tick(dt) {
    const base = this.base();
    if (!base || !this.pid) { this.on = false; return; }
    this._beatAcc += dt;
    this._pollNAcc += dt;
    this._pollIAcc += dt;
    // r86 · cambio de estado (sala creada/cerrada, entra en partida) →
    // LATIDO INMEDIATO: la sala se anuncia en el worker en el mismo frame
    // que nace (si no, «invitar» chocaría con el anuncio atrasado hasta
    // 20 s y el worker la rechazaría como sala no activa).
    const e = this.estado();
    // FX7 · comparación por CAMPOS: el concat de stKey fabricaba un
    // string por frame (los literales 'libre'/'juego' son internados y
    // net.code mantiene identidad frame a frame — comparación por puntero)
    const _code = e.code || '';
    if (e.st !== this._lastSt || _code !== this._lastCode) {
      this._lastSt = e.st;
      this._lastCode = _code;
      this._beatAcc = 20;                    // fuerza el latido de abajo
    }
    if (this._beatAcc >= 20) {
      this._beatAcc = 0;
      this.latido().catch(() => { /* */ });
    }
    // r74 · FASE 169 · con el landing MULTI abierto la lista se sondea
    // cada 6 s («partidas disponibles en ese momento»); el resto, igual.
    // r185 · las páginas nuevas de la cartela (BUSCAR RIVAL, AMIGOS)
    // también viven del listado: mismo intervalo de 6 s.
    const pagSocial = this.game && ['multi', 'mjbusca', 'mjamigos']
      .indexOf(this.game.menuPage) >= 0;
    if (this._pollNAcc >= (pagSocial ? 6 : (this.nOnline > 0 ? 30 : 10))) {
      this._pollNAcc = 0;
      // intervalo ADAPTATIVO: sin gente detectada se sondea cada 10 s (el
      // medallón aparece pronto); con gente, 30 s basta (el dato no baila).
      // la lista sólo interesa con el submenú multi abierto (sala waiting):
      // el resto del tiempo, número barato.
      const quieroLista = pagSocial ||
        (this.game && this.game.net &&
        this.game.net.status === 'waiting');
      (quieroLista ? this.pollLista() : this.pollNumero()).catch(() => { /* */ });
    }
    if (this._pollIAcc >= 20) {
      this._pollIAcc = 0;
      // el buzón se consulta SIEMPRE (el aviso vive en el HUB, no sólo con
      // el menú abierto) — consulta ligera, respuesta pequeña.
      this.pollInvitas().catch(() => { /* */ });
    }
  }
}
/* DEPS-FASE2-INICIO (generado por scripts/mod_fase2_generar.mjs — no editar a mano) */
import { T, ppPlayerName } from './c00_pre_three.js';
/* DEPS-FASE2-FIN */

