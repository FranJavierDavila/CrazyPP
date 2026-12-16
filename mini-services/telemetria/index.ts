/**
 * CRAZY PING PONG · TELÉMETRO — colector de métricas propio (open source, MIT)
 * ---------------------------------------------------------------------------
 * Sustituto autohospedado del canal analítico de GameAnalytics:
 *   · El juego (c00_pre_three.js) encola cada evento del embudo gaSend/gaEco
 *     y lo envía en lotes cada 10 s (+ sendBeacon al cerrar la página).
 *   · Este colector guarda en SQLite (WAL, un único fichero auditable) y
 *     sirve las series que consume el dashboard (dashboard_telemetria.html).
 *
 * Diseño: cero dependencias externas (solo bun:sqlite), un proceso, un
 * fichero de datos. Corre igual que live-service/peer-server (bun start) y
 * detrás de Caddy con el mismo patrón de proxy por puerto local.
 *
 * Endpoints:
 *   POST /eventos                      → {clave, pid?, nombre?, pais?, lote:[…≤100]}
 *   GET  /api/health                   → estado del servicio y de la BD
 *   GET  /api/consulta?tipo=X&dias=N   → series para el dashboard (clave lectura)
 *      tipo = dau · nuevos · sesiones · duracion(ev=) · eventos(ev=/cat=)
 *             eventos_cat · errores · plataformas · retencion · top_eventos
 *   GET  /api/en_linea?seg=120         → sesiones activas ahora (clave lectura)
 *   GET  /api/jugadores?dias=&orden=   → perfiles agregados (clave lectura)
 *   GET  /api/jugador?pid=X            → perfil completo: sesiones, monedas,
 *                                        champ_rank, últimos eventos
 *   GET  /api/sesiones?dias=N          → registro de sesiones (clave lectura)
 *   GET  /api/sql?q=SELECT…            → consola de SOLO lectura (clave lectura)
 *
 * Identidad (fase 285 · perfiles): el puente manda en el ENCABEZADO del
 * lote el pid anónimo persistente (pp_pid), el nombre elegido por el
 * jugador (pp_player_name, ≤12) y el país del locale del SO — NADA más.
 * El colector añade por su cuenta la red TRUNCADA (/24 v4 · /48 v6); la
 * IP completa nunca se almacena (queda solo en los logs de Caddy).
 *
 * Claves: TEL_CLAVE_ESCRITURA (juego → colector) y TEL_CLAVE_LECTURA
 * (dashboard → colector). Si no están definidas en el entorno, el servicio
 * funciona EN ABIERTO para pruebas locales y lo avisa en /api/health.
 */
import { Database } from 'bun:sqlite';

const PORT = Number(process.env.TEL_PUERTO || 3007);
const DB_PATH = process.env.TEL_DB || 'telemetria.db';
const K_ESCRITURA = process.env.TEL_CLAVE_ESCRITURA || '';
const K_LECTURA = process.env.TEL_CLAVE_LECTURA || '';
const DIA = 86400000;

if (!K_ESCRITURA || !K_LECTURA) {
  console.warn('⚠ sin claves en el entorno: modo abierto (solo para pruebas)');
}

const db = new Database(DB_PATH, { create: true });
db.run('PRAGMA journal_mode = WAL');
db.run(`CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL, ts_cli INTEGER, sid TEXT NOT NULL,
  plat TEXT, ver TEXT, cat TEXT NOT NULL, ev TEXT NOT NULL,
  parte TEXT, val REAL, props TEXT)`);
db.run('CREATE INDEX IF NOT EXISTS idx_ev_ts ON eventos(ev, ts)');
db.run('CREATE INDEX IF NOT EXISTS idx_ts ON eventos(ts)');
db.run('CREATE INDEX IF NOT EXISTS idx_sid_ts ON eventos(sid, ts)');
const insEvento = db.prepare(
  'INSERT INTO eventos (ts, ts_cli, sid, plat, ver, cat, ev, parte, val, props) ' +
  'VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)');

/* fase 285 · PERFILES: una fila por jugador (pid) y por sesión (sid) */
db.run(`CREATE TABLE IF NOT EXISTS jugadores (
  pid TEXT PRIMARY KEY, nombre TEXT, pais TEXT,
  primera_vista INTEGER, ultima_vista INTEGER,
  sesiones INTEGER DEFAULT 0, eventos INTEGER DEFAULT 0,
  plat TEXT, ver TEXT)`);
db.run(`CREATE TABLE IF NOT EXISTS sesiones (
  sid TEXT PRIMARY KEY, pid TEXT, nombre TEXT, pais TEXT, ip_red TEXT,
  plat TEXT, ver TEXT, t_ini INTEGER, t_fin INTEGER, n_ev INTEGER DEFAULT 0)`);
db.run('CREATE INDEX IF NOT EXISTS idx_ses_pid ON sesiones(pid, t_fin)');

const upSesion = db.prepare(
  'INSERT INTO sesiones (sid, pid, nombre, pais, ip_red, plat, ver, t_ini, t_fin, n_ev) ' +
  'VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) ' +
  'ON CONFLICT(sid) DO UPDATE SET ' +
  't_ini = MIN(sesiones.t_ini, excluded.t_ini), ' +
  't_fin = MAX(sesiones.t_fin, excluded.t_fin), ' +
  'n_ev = sesiones.n_ev + excluded.n_ev, ' +
  "pid = COALESCE(NULLIF(excluded.pid, ''), sesiones.pid), " +
  "nombre = COALESCE(NULLIF(excluded.nombre, ''), sesiones.nombre), " +
  "pais = COALESCE(NULLIF(excluded.pais, ''), sesiones.pais), " +
  "ip_red = COALESCE(NULLIF(excluded.ip_red, ''), sesiones.ip_red), " +
  "plat = COALESCE(NULLIF(excluded.plat, ''), sesiones.plat), " +
  "ver = COALESCE(NULLIF(excluded.ver, ''), sesiones.ver)");
const upJugador = db.prepare(
  'INSERT INTO jugadores (pid, nombre, pais, primera_vista, ultima_vista, sesiones, eventos, plat, ver) ' +
  // el conteo de sesiones se calcula TAMBIÉN en el primer INSERT (no solo
  // en el UPDATE): la sesión del propio lote ya está en la tabla
  'VALUES (?1, ?2, ?3, ?4, ?5, ' +
  '(SELECT COUNT(*) FROM sesiones WHERE pid = ?1), ?6, ?7, ?8) ' +
  'ON CONFLICT(pid) DO UPDATE SET ' +
  "nombre = COALESCE(NULLIF(excluded.nombre, ''), jugadores.nombre), " +
  "pais = COALESCE(NULLIF(excluded.pais, ''), jugadores.pais), " +
  'primera_vista = MIN(jugadores.primera_vista, excluded.primera_vista), ' +
  'ultima_vista = MAX(jugadores.ultima_vista, excluded.ultima_vista), ' +
  'eventos = jugadores.eventos + excluded.eventos, ' +
  'sesiones = (SELECT COUNT(*) FROM sesiones WHERE pid = jugadores.pid), ' +
  "plat = COALESCE(NULLIF(excluded.plat, ''), jugadores.plat), " +
  "ver = COALESCE(NULLIF(excluded.ver, ''), jugadores.ver)");

/** red truncada: /24 para IPv4, /48 para IPv6 — control de procedencia
 *  sin almacenar la IP completa */
const ipRed = (ip) => {
  if (!ip || ip === 'local') return 'local';
  const p = ip.trim();
  if (p.includes('.') && !p.includes(':')) {
    return p.split('.').slice(0, 3).join('.') + '.0';
  }
  return p.split(':').slice(0, 4).join(':') + '::';
};

const ingesta = db.transaction((lote, meta) => {
  for (const e of lote) insEvento.run(
    e.ts, e.ts_cli || null, String(e.sid || 'sin_sid').slice(0, 64),
    String(e.plat || '').slice(0, 8), String(e.ver || '').slice(0, 24),
    String(e.cat || 'game').slice(0, 24), String(e.ev || '').slice(0, 96),
    e.parte == null ? null : String(e.parte).slice(0, 64),
    e.val == null ? null : Number(e.val) || 0,
    e.props == null ? null : JSON.stringify(e.props).slice(0, 2048));
  // sesiones: agregado por sid dentro del lote (una fila por sid)
  const porSid = new Map();
  for (const e of lote) {
    const sid = String(e.sid || 'sin_sid').slice(0, 64);
    const s = porSid.get(sid) ||
      { n: 0, t0: e.ts, t1: e.ts,
        plat: String(e.plat || '').slice(0, 8),
        ver: String(e.ver || '').slice(0, 24) };
    s.n += 1;
    s.t0 = Math.min(s.t0, e.ts);
    s.t1 = Math.max(s.t1, e.ts);
    porSid.set(sid, s);
  }
  for (const [sid, s] of porSid) {
    upSesion.run(sid, meta.pid || '', meta.nombre || '', meta.pais || '',
      meta.ipRed || '', s.plat, s.ver, s.t0, s.t1, s.n);
  }
  // jugador: sólo si el lote trae pid (el latido sin identidad no lo crea)
  if (meta.pid) {
    upJugador.run(meta.pid, meta.nombre || '', meta.pais || '',
      Math.min(...lote.map((e) => e.ts)),
      Math.max(...lote.map((e) => e.ts)), lote.length,
      String(lote[0].plat || '').slice(0, 8),
      String(lote[0].ver || '').slice(0, 24));
  }
});

/* límite simple por IP: 240 peticiones/minuto */
const cubo = new Map();
const limiteOK = (ip) => {
  const ahora = Date.now();
  const c = cubo.get(ip);
  if (!c || ahora - c.t0 > 60000) { cubo.set(ip, { t0: ahora, n: 1 }); return true; }
  c.n += 1;
  return c.n <= 240;
};

const r = (obj, codigo = 200, extra = {}) => new Response(
  JSON.stringify(obj), {
    status: codigo,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      ...extra,
    },
  });

const claveOK = (url, req, esperada) => {
  if (!esperada) return true;
  const q = url.searchParams.get('clave');
  const h = req.headers.get('x-tel-clave') || '';
  return q === esperada || h === esperada;
};

/* ── consultas del dashboard ─────────────────────────────────────────── */
const diaISO = (ts) => new Date(ts).toISOString().slice(0, 10);

const CONSULTAS = {
  /** DAU: sesiones (sid) distintas por día */
  dau: (d) => db.prepare(
    'SELECT (ts/86400000)*86400000 AS dia_ts, COUNT(DISTINCT sid) AS v ' +
    'FROM eventos WHERE ts > ? AND ts < ? GROUP BY dia_ts ORDER BY dia_ts')
    .all(Date.now() - d * DIA, Date.now() + DIA)
    .map((f) => ({ dia: diaISO(f.dia_ts), valor: f.v })),
  /** primeros sid del día = usuarios nuevos (cohortes) */
  nuevos: (d) => db.prepare(
    'WITH primero AS (SELECT sid, MIN(ts) AS p0 FROM eventos GROUP BY sid) ' +
    'SELECT (p0/86400000)*86400000 AS dia_ts, COUNT(*) AS v FROM primero ' +
    'WHERE p0 > ? AND p0 < ? GROUP BY dia_ts ORDER BY dia_ts')
    .all(Date.now() - d * DIA, Date.now() + DIA)
    .map((f) => ({ dia: diaISO(f.dia_ts), valor: f.v })),
  sesiones: (d) => CONSULTAS.dau(d),
  /** duración media por día de un evento con val (vr_end, page_close…) */
  duracion: (d, ev) => db.prepare(
    'SELECT (ts/86400000)*86400000 AS dia_ts, AVG(val) AS v FROM eventos ' +
    'WHERE ts > ? AND ts < ? AND ev = ? AND val IS NOT NULL ' +
    'GROUP BY dia_ts ORDER BY dia_ts')
    .all(Date.now() - d * DIA, Date.now() + DIA, ev || 'vr_end')
    .map((f) => ({ dia: diaISO(f.dia_ts), valor: Math.round(f.v * 10) / 10 })),
  /** eventos por día (total o filtrado por cat/ev) */
  eventos: (d, ev, cat) => db.prepare(
    'SELECT (ts/86400000)*86400000 AS dia_ts, COUNT(*) AS v FROM eventos ' +
    'WHERE ts > ? AND ts < ? ' + (cat ? 'AND cat = ? ' : '') +
    (ev ? 'AND ev = ? ' : '') + 'GROUP BY dia_ts ORDER BY dia_ts')
    .all(...[Date.now() - d * DIA, Date.now() + DIA,
             ...(cat ? [cat] : []), ...(ev ? [ev] : [])])
    .map((f) => ({ dia: diaISO(f.dia_ts), valor: f.v })),
  /** suma total por categoría (para el apilado del dashboard) */
  eventos_cat: (d) => db.prepare(
    'SELECT cat, COUNT(*) AS v FROM eventos WHERE ts > ? GROUP BY cat')
    .all(Date.now() - d * DIA),
  /** errores: serie por ev dentro de cat='error' */
  errores: (d) => db.prepare(
    'SELECT ev, (ts/86400000)*86400000 AS dia_ts, COUNT(*) AS v FROM eventos ' +
    "WHERE ts > ? AND ts < ? AND cat = 'error' GROUP BY ev, dia_ts " +
    'ORDER BY dia_ts')
    .all(Date.now() - d * DIA, Date.now() + DIA)
    .map((f) => ({ ev: f.ev, dia: diaISO(f.dia_ts), v: f.v })),
  /** sesiones por plataforma */
  plataformas: (d) => db.prepare(
    'SELECT plat, COUNT(DISTINCT sid) AS v FROM eventos WHERE ts > ? ' +
    "AND plat IN ('2d','xr') GROUP BY plat").all(Date.now() - d * DIA),
  /** retención clásica sobre cohortes de los últimos N días */
  retencion: (d) => {
    const desde = Date.now() - d * DIA;
    const primero = db.prepare(
      'SELECT sid, MIN(ts) AS p0 FROM eventos GROUP BY sid').all()
      .filter((f) => f.p0 > desde);
    const coho = new Map(primero.map((f) => [f.sid, f.p0]));
    const vista = db.prepare(
      'SELECT sid, ts FROM eventos WHERE ts > ?').all(desde);
    const reten = { 1: [0, 0], 7: [0, 0], 30: [0, 0] };
    for (const { sid, ts } of vista) {
      const p0 = coho.get(sid);
      if (p0 === undefined || ts <= p0) continue;
      const dd = Math.floor((ts - p0) / DIA);
      for (const k of [1, 7, 30]) if (dd === k) reten[k][0] += 1;
    }
    for (const k of [1, 7, 30]) reten[k][1] = coho.size;
    return Object.fromEntries(Object.entries(reten).map(([k, [v, tot]]) =>
      ['D' + k, tot ? Math.round((v / tot) * 1000) / 10 : 0]));
  },
  top_eventos: (d) => db.prepare(
    'SELECT cat, ev, COUNT(*) AS v FROM eventos WHERE ts > ? ' +
    'GROUP BY cat, ev ORDER BY v DESC LIMIT 25').all(Date.now() - d * DIA),
};

/* ── servidor ────────────────────────────────────────────────────────── */
const servidor = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0];

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-TEL-Clave',
      } });
    }
    if (!limiteOK(ip)) return r({ ok: false, error: 'rate_limit' }, 429);

    if (url.pathname === '/api/health') {
      const n = db.prepare('SELECT COUNT(*) AS n FROM eventos').get().n;
      const nj = db.prepare('SELECT COUNT(*) AS n FROM jugadores').get().n;
      const ns = db.prepare('SELECT COUNT(*) AS n FROM sesiones').get().n;
      const ultimo = db.prepare('SELECT MAX(ts) AS t FROM eventos').get().t;
      return r({ ok: true, service: 'telemetro', eventos: n,
        jugadores: nj, sesiones: ns,
        ultimo: ultimo ? diaISO(ultimo) : null,
        abierto: !K_ESCRITURA || !K_LECTURA, ts: Date.now() });
    }

    if (req.method === 'POST' && url.pathname === '/eventos') {
      let cuerpo: {
        clave?: string; pid?: string; nombre?: string; pais?: string;
        lote?: unknown[];
      } = {};
      try { cuerpo = await req.json(); } catch { /* cuerpo roto → clave 401 */ }
      // la clave llega en el cuerpo (puente del juego), en cabecera o query
      const claveCuerpo = String(cuerpo.clave || '');
      if (!(claveCuerpo && claveCuerpo === K_ESCRITURA) &&
          !claveOK(url, req, K_ESCRITURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      try {
        const lote = Array.isArray(cuerpo.lote) ? cuerpo.lote.slice(0, 100) : [];
        if (!lote.length) return r({ ok: false, error: 'lote_vacio' }, 400);
        ingesta(lote, {
          pid: String(cuerpo.pid || '').slice(0, 32),
          nombre: String(cuerpo.nombre || '').slice(0, 12),
          pais: String(cuerpo.pais || '').slice(0, 2).toUpperCase(),
          ipRed: ipRed(ip),
        });
        return r({ ok: true, aceptados: lote.length });
      } catch (e) {
        return r({ ok: false, error: String(e).slice(0, 120) }, 400);
      }
    }

    if (req.method === 'GET' && url.pathname === '/api/consulta') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const tipo = url.searchParams.get('tipo') || 'dau';
      const dias = Math.min(365, Math.max(1,
        Number(url.searchParams.get('dias')) || 30));
      const fn = CONSULTAS[tipo];
      if (!fn) return r({ ok: false, error: 'tipo_desconocido' }, 400);
      try {
        const resultado = fn(dias, url.searchParams.get('ev') || undefined,
          url.searchParams.get('cat') || undefined);
        return r({ ok: true, tipo, dias, resultado });
      } catch (e) {
        return r({ ok: false, error: String(e).slice(0, 200) }, 500);
      }
    }

    /* ── fase 285 · perfiles, en vivo y consola SQL ──────────────────── */
    if (req.method === 'GET' && url.pathname === '/api/en_linea') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const seg = Math.min(3600, Math.max(30,
        Number(url.searchParams.get('seg')) || 120));
      const filas = db.prepare(
        'SELECT sid, pid, nombre, pais, plat, ver, t_ini, t_fin FROM sesiones ' +
        'WHERE t_fin > ? ORDER BY t_fin DESC LIMIT 200')
        .all(Date.now() - seg * 1000);
      return r({ ok: true, seg, total: filas.length, resultado: filas });
    }

    if (req.method === 'GET' && url.pathname === '/api/jugadores') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const dias = Math.min(3650, Math.max(1,
        Number(url.searchParams.get('dias')) || 365));
      const ordenSel = url.searchParams.get('orden') || 'ultima_vista';
      const orden = ['ultima_vista', 'sesiones', 'eventos', 'primera_vista']
        .includes(ordenSel) ? ordenSel : 'ultima_vista';
      const filas = db.prepare(
        `SELECT pid, nombre, pais, primera_vista, ultima_vista, sesiones,
                eventos, plat, ver FROM jugadores
         WHERE ultima_vista > ? ORDER BY ${orden} DESC LIMIT 500`)
        .all(Date.now() - dias * DIA);
      return r({ ok: true, dias, total: filas.length, resultado: filas });
    }

    if (req.method === 'GET' && url.pathname === '/api/sesiones') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const dias = Math.min(365, Math.max(1,
        Number(url.searchParams.get('dias')) || 30));
      const filas = db.prepare(
        'SELECT sid, pid, nombre, pais, ip_red, plat, ver, t_ini, t_fin, n_ev ' +
        'FROM sesiones WHERE t_fin > ? ORDER BY t_fin DESC LIMIT 300')
        .all(Date.now() - dias * DIA);
      for (const f of filas) f.dur_s = Math.max(0, (f.t_fin || 0) - (f.t_ini || 0));
      return r({ ok: true, dias, total: filas.length, resultado: filas });
    }

    if (req.method === 'GET' && url.pathname === '/api/jugador') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const pid = String(url.searchParams.get('pid') || '').slice(0, 32);
      if (!pid) return r({ ok: false, error: 'pid_requerido' }, 400);
      const jugador = db.prepare('SELECT * FROM jugadores WHERE pid = ?').get(pid);
      if (!jugador) return r({ ok: false, error: 'jugador_desconocido' }, 404);
      const sesiones = db.prepare(
        'SELECT sid, plat, ver, t_ini, t_fin, n_ev FROM sesiones WHERE pid = ? ' +
        'ORDER BY t_fin DESC LIMIT 50').all(pid);
      // economía: últimos 200 movimientos eco del jugador → agregado por
      // moneda+acción en JS (props es JSON; sin dependencia de JSON1)
      const ecoRaw = db.prepare(
        `SELECT e.ts, e.parte, e.val, e.props FROM eventos e
         JOIN sesiones s ON e.sid = s.sid
         WHERE s.pid = ? AND e.cat = 'eco' ORDER BY e.ts DESC LIMIT 200`).all(pid);
      const eco = new Map();
      const ecoReciente = [];
      for (const f of ecoRaw) {
        let props = {};
        try { props = JSON.parse(f.props || '{}'); } catch { /* props roto */ }
        const moneda = String(props.moneda || '?');
        const clave = moneda + ':' + (f.parte || '?');
        const prev = eco.get(clave) ||
          { moneda, accion: f.parte || '?', total: 0, n: 0 };
        prev.total += Number(f.val) || 0;
        prev.n += 1;
        eco.set(clave, prev);
        if (ecoReciente.length < 30) {
          ecoReciente.push({ ts: f.ts, moneda, accion: f.parte,
            cantidad: f.val });
        }
      }
      const champ = db.prepare(
        `SELECT e.ts, e.parte, e.ev, e.props FROM eventos e
         JOIN sesiones s ON e.sid = s.sid
         WHERE s.pid = ? AND e.cat = 'champ' ORDER BY e.ts DESC LIMIT 20`).all(pid);
      const ultimos = db.prepare(
        `SELECT e.ts, e.cat, e.ev, e.parte, e.val FROM eventos e
         JOIN sesiones s ON e.sid = s.sid
         WHERE s.pid = ? ORDER BY e.ts DESC LIMIT 40`).all(pid);
      return r({ ok: true, resultado: {
        jugador, sesiones,
        eco: [...eco.values()].sort((a, b) => b.total - a.total),
        eco_reciente: ecoReciente, champ, ultimos } });
    }

    if (req.method === 'GET' && url.pathname === '/api/sql') {
      if (!claveOK(url, req, K_LECTURA)) {
        return r({ ok: false, error: 'clave_invalida' }, 401);
      }
      const q = String(url.searchParams.get('q') || '').trim();
      if (!q) return r({ ok: false, error: 'q_requerida' }, 400);
      const qq = q.replace(/;\s*$/, '');
      if (!/^select\s/i.test(qq) || qq.includes(';') ||
          /\b(insert|update|delete|drop|alter|create|attach|pragma|vacuum|reindex|replace)\b/i.test(qq)) {
        return r({ ok: false, error: 'solo_select' }, 400);
      }
      try {
        const sql = /\blimit\b/i.test(qq) ? qq : qq + ' LIMIT 500';
        const filas = db.prepare(sql).all();
        return r({ ok: true, filas });
      } catch (e) {
        return r({ ok: false, error: String(e).slice(0, 200) }, 400);
      }
    }

    return r({ ok: false, error: 'ruta' }, 404);
  },
});

console.log(`✓ telemétro en :${PORT} · DB ${DB_PATH}`);
