/**
 * CRAZY PING PONG · WORKER DE TELEMETRÍA DE PRODUCCIÓN · ronda 8
 * Reemplaza al worker anterior (que aceptaba lotes pero no exponía lectura):
 * ahora los eventos caen en una base D1 (SQLite serverless) y se PUEDEN LEER.
 *
 * Contrato (hermano del receptor local /api/telemetria, ronda 6):
 *   POST   /api/tele            → lote → D1 · responde 204 SIN cuerpo
 *                                 (acepta ARRAY DIRECTO, el contrato del juego
 *                                 desde 3.6.5-SDK6, y el wrapper {app,events}
 *                                 antiguo por tolerancia)
 *   GET    /api/tele            → latido {ok, total, ts} (público, sin detalle)
 *   GET    /api/tele?resumen=1  → agregados completos (REQUIERE clave)
 *   GET    /api/tele?eventos=N  → últimos N crudos (REQUIERE clave)
 *   DELETE /api/tele?sid=…      → purga (REQUIERE clave; sin sid → total)
 *   OPTIONS                    → preflight CORS
 *
 *   GET    /api/ice             → {ok, ts, turn, iceServers, ttl?} (público)
 *                                 TURN efímero de Cloudflare para la partida
 *                                 real (ronda 19 · P4) — ver su sección abajo
 *
 * CLAVE (variable del worker, nombre exacto: CLAVE): protege resumen/eventos/
 * DELETE. Se pasa por ?clave=… o cabecera X-Clave. El POST NO lleva clave
 * (el juego no puede guardar secretos: es código público).
 *
 * PRIVACIDAD (misma política que el juego y el receptor local): se guarda
 * EXACTAMENTE el JSON del evento — NUNCA la IP, ni el user-agent, ni ninguna
 * cabecera. Tabla eventos con columnas extraídas (e, t, v, sid) para las
 * agregaciones SQL; el JSON completo vive en la columna `json`.
 *
 * Límites: cuerpo ≤ 256 KB (413) · evento ≤ 2000 B (descartado del lote sin
 * romperlo) · lote ≤ 500 eventos · evento sin `e` válida (1..40 chars) →
 * descartado. Esquema auto-inicializado (CREATE TABLE IF NOT EXISTS).
 *
 * Ronda 9 (visor analítico): el resumen añade sin romper nada —
 *   duraciones  {media,max,n} de page_close.dur (permanencia por sesión)
 *   vrDuracion  {media,max,n} de vr_end.dur (permanencia en VR real)
 *   porDia      [{dia,eventos,boots,sesiones}] últimos 30 días (DAU)
 *   versiones   [{v,eventos,sesiones}] (adopción por versión)
 *
 * Ronda M5b (roadmap MEJORAS.md M5 · alertas de telemetría): el bloque
 * `alarmas` gana el item `sin_sonido` (golpes sin sonido: errores con
 * marcador de audio o eventos golpe_sin_sonido) y nace el reporte del
 * dueño scripts/alerta_telemetria.py (lectura ?resumen=1 + salida clara).
 *
 * Ronda 18 (roadmap MEJORAS.md M2b): el resumen añade el bloque `alarmas`
 *   — interpreta los agregados y avisa de los tres síntomas que matan la
 *   retención en el casco. Tolerante: sin datos suficientes → «verde».
 *   fps_bajo    media de vr_end.fps < 72 con ≥3 muestras (amarillo; < 60 rojo)
 *   errores_js  eventos `error` por sesión ≥1 (amarillo; ≥3 rojo, top incluido)
 *   vr_cortas   sesiones VR cerradas de <60 s ≥25% con ≥3 (amarillo; ≥50% rojo)
 *   Estructura: {nivel:"verde"|"amarillo"|"rojo", items:[{id,nivel,msg,datos}]}
 *
 * Ronda 19 (P4 · primera partida real con 2 Quest): nace /api/ice —
 *   TURN de Cloudflare Realtime con credenciales efímeras (TTL 6 h)
 *   para que el enlace abra aunque haya NAT simétrico de por medio.
 *   El worker se auto-provisiona la TURN key (tabla cfg de D1) y sanea
 *   las urls (fuera el puerto 53, bloqueado por los navegadores).
 *   Sin TURN_API_TOKEN → STUN honesto y turn:false (degradación limpia).
 *
 * ronda 42 · TELEMETRÍA PROFESIONAL (control absoluto desde el repo):
 *   GET  /api/tele?salud=1        → PÚBLICO {ok, total, ultimoRec, haceSeg}
 *                                   (LED de salud del panel: ¿llegan lotes?)
 *   GET  /api/tele?csv=1          → CSV crudo (CLAVE; tope 20.000 filas;
 *                                   ?tope=N; filtros ?sid= y ?dias=N)
 *   ?dias=N                       → filtra por LLEGADA (columna rec) en
 *                                   resumen, eventos, csv y DELETE —
 *                                   combinable con ?sid= en todos
 *   DELETE /api/tele?dias=N       → retención: purga sólo lo ANTERIOR a N
 *                                   días (con ?sid= acota a esa sesión)
 *   El POST, el latido, el resumen y /api/ice quedan INTACTOS (contrato
 *   del juego 3.6.5-SDK6 sin cambios; el cliente no se toca).
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-clave",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS, DELETE",
};

const MAX_BODY = 256 * 1024;
const MAX_EVENTO = 2000;
const MAX_LOTE = 500;

// r128 · F2 (auditoría r120): estado del throttle del POST (en memoria del
// isolate, sin persistencia y SIN cabeceras cf-*: la política PII del
// worker prohíbe tocar IP/geo — lo audita el QA). Dos capas: global y por sid.
let _rlGlob = null;
let _rlSid = null;
let _rlSoc = null;    // r141 · throttle global de las rutas sociales
let _rlSocP = null;   // r142 · throttle social POR PID (mapa acotado)
let _rlInv = null;    // r141 · throttle de invitaciones (por minuto global)
let _rlInvDe = null;  // r142 · invitaciones POR REMITENTE (10/h)
let _rlInvPara = null; // r143 · invitaciones POR DESTINATARIO (8/h — rotar
                       // remitentes burlaba el por-remitente)
let _rlTeleIp = null; // r143 · telemetría POR IP (la cuota D1 se quemaba)
let _rlC403 = null;   // r143 · contención de fuerza bruta de la clave

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS eventos (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     e TEXT NOT NULL,
     t INTEGER,
     v TEXT,
     sid TEXT,
     json TEXT NOT NULL,
     rec INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ev_t ON eventos(t)`,
  `CREATE INDEX IF NOT EXISTS idx_ev_e ON eventos(e)`,
  `CREATE INDEX IF NOT EXISTS idx_ev_sid ON eventos(sid)`,
];

/** Inicialización perezosa del esquema (una vez por isolate).
 *  r250 · LA PROMESA, NO EL FLAG: el flag `listo` dejaba pasar DOS (o más)
 *  init() CONCURRENTES en un isolate frío — las dos corrían env.DB.batch a
 *  la vez y D1 rechazaba la segunda («cannot start a transaction within a
 *  transaction») → el worker moría SIN CATCH → «error code: 1101» HTML
 *  INTERMITENTE (el panel de telemetría disparaba latido+salud+resumen+rank
 *  EN PARALELO: la primera ola de cada isolate frío moría y el dueño veía
 *  el panel sin datos). Ahora la promesa se MEMOIZA: todos los llamantes
 *  esperan EL MISMO batch; si el batch falla, la promesa se suelta para que
 *  la siguiente petición reintente. */
let pCfg = null;
function cfgInit(env) {
  // r250 · la tabla cfg la creaba SOLO socialInit (el resumen nunca la
  // tocaba) — ahora la caché del resumen vive AQUÍ: arranque perezoso propio.
  if (!pCfg) {
    pCfg = env.DB
      .prepare("CREATE TABLE IF NOT EXISTS cfg (k TEXT PRIMARY KEY, v TEXT)")
      .run()
      .catch((e) => { pCfg = null; throw e; });
  }
  return pCfg;
}

let pInit = null;
function init(env) {
  if (!pInit) {
    pInit = env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)))
      .catch((e) => { pInit = null; throw e; });
  }
  return pInit;
}

/* r111-b · CUPO D1 (7500→1101): el free tier de D1 limita las LECTURAS por
 * día y el panel refresca el LED cada pocos segundos — cada refresco
 * quemaba un COUNT(*) completo de «eventos» y cada latido de presencia
 * barría «presencia» e «invitas» con dos DELETE. Ahora:
 *   · el total del latido/salud va en CACHÉ perezosa por isolate (60 s):
 *     sigue siendo público y honesto, pero deja de escanear la tabla
 *     entera en cada petición;
 *   · la purga de presencia/invitas corre 1 de cada 20 peticiones y el
 *     recuento de presencia FILTRA POR TTL en SQL, así que sigue siendo
 *     exacto aunque queden filas viejas sin purgar.
 * El POST de eventos y el resumen con clave quedan INTACTOS (contrato
 * del juego sin cambios). */
let cacheTotal = { n: 0, ultimo: null, expira: 0 };
const TOTAL_TTL = 300_000;   // r250 · 60→300 s: 5 veces menos COUNT por día
async function totalEventos(env) {
  if (Date.now() < cacheTotal.expira) return cacheTotal;
  let fila = null;
  try {
    fila = await env.DB.prepare(
      "SELECT COUNT(*) n, MAX(rec) ultimo FROM eventos"
    ).first();
  } catch (eQ) {
    // r250 · CUOTA D1 AGOTADA: se sirve el ÚLTIMO valor conocido (aunque
    // sea rancio) — el LED del panel sigue vivo, el latido responde 200 y
    // la cuenta se reconcilia al reset diario (medianoche UTC).
    if (cacheTotal.expira) {
      cacheTotal.expira = Date.now() + TOTAL_TTL;
      return cacheTotal;
    }
    throw eQ;
  }
  cacheTotal = {
    n: fila ? fila.n : 0,
    ultimo: fila ? fila.ultimo : null,
    expira: Date.now() + TOTAL_TTL,
  };
  return cacheTotal;
}

// purga de presencia/invitas: 1 de cada PURGA_CADA peticiones (r111-b)
let purgaN = 0;
const PURGA_CADA = 20;
const tocaPurgar = () => purgaN++ % PURGA_CADA === 0;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS },
  });
}

/** Valida y normaliza un evento del lote. Devuelve null si es basura. */
function sanea(e) {
  if (!e || typeof e !== "object" || Array.isArray(e)) return null;
  if (typeof e.e !== "string" || !e.e.length || e.e.length > 40) return null;
  if (e.t !== undefined && typeof e.t !== "number") return null;
  // r141 · v/sid/t acotados: un objeto o array en v/sid llegaba a .bind()
  // y el LOTE ENTERO moría con 500 HTML (error 1101, sin JSON ni CORS);
  // un t=1e300 reventaba después la exportación CSV con RangeError.
  if (e.v !== undefined && e.v !== null && typeof e.v !== "string") return null;
  if (e.sid !== undefined && e.sid !== null && typeof e.sid !== "string") return null;
  if (typeof e.t === "number" && !(e.t >= 0 && e.t <= 8.64e15)) return null;
  let s;
  try {
    s = JSON.stringify(e);
  } catch {
    return null;
  }
  if (!s || s.length > MAX_EVENTO) return null;
  return {
    e: e.e,
    t: e.t ?? null,
    v: typeof e.v === "string" ? e.v.slice(0, 64) : null,
    sid: typeof e.sid === "string" ? e.sid.slice(0, 48) : null,
    json: s,
    rec: Date.now(),
  };
}

/** La clave llega por ?clave= o cabecera X-Clave y casa con env.CLAVE. */
function claveOk(url, request, env) {
  if (!env.CLAVE) return false; // sin CLAVE configurada no hay lectura
  // r143 · contención de fuerza bruta: 30 fallos/min por isolate → null
  // (el llamador responde 429). Con la clave real (28 chars mixtos) la
  // bruta es impracticable, pero si se FILTRA el ?csv=1 escanea 50k filas
  // sin contención alguna
  if (!_rlC403 || Date.now() - _rlC403.t0 > 60000) _rlC403 = { t0: Date.now(), n: 0 };
  const dada = url.searchParams.get("clave") ?? request.headers.get("x-clave");
  const okC = typeof dada === "string" && dada === env.CLAVE;
  if (!okC && ++_rlC403.n > 30) return null;
  return okC;
}

/* ======================================================================
 * ronda 19 · P4 — /api/ice · ICE servers para la PRIMERA PARTIDA REAL
 * --------------------------------------------------------------------
 * El TURN público OpenRelay/metered.ca que traía el juego está MUERTO:
 * sin TURN vivo, un casco tras NAT simétrico (hotspot, algunas fibras)
 * no llega a abrir el enlace P2P. Cloudflare Realtime ofrece TURN con
 * CREDENCIALES EFÍMERAS — este endpoint las acuña y las reparte:
 *
 *   GET  /api/ice → {ok, ts, turn: bool, iceServers: [...], ttl?}
 *                    público, sin clave: las credenciales son efímeras
 *                    y el juego es código público (nunca guarda secretos)
 *   POST /api/ice → 405
 *
 * Variables del worker (por dashboard, LEEME-P4-PRIMERA-PARTIDA.md):
 *   TURN_API_TOKEN  secret · API token del dueño con permiso
 *                   Realtime (Calls) → Edit. Si falta: STUN y turn:false.
 *   TURN_KEY_ID     opcional · si falta, el worker SE AUTO-PROVISIONA
 *                   la TURN key (POST /accounts/{id}/calls/turn_keys →
 *                   result {uid, secret}; también acepta key_id antiguo)
 *   TURN_KEY_SECRET opcional · secreto de la key para ACUÑAR; si falta,
 *                   se guarda al crear la key (cfg «turn_key_secret»):
 *                   y la recuerda en la tabla `cfg` de D1.
 *   CF_ACCOUNT_ID   opcional · si falta, se deriva del token (GET /accounts).
 *   ICE_TTL_MS      opcional · caché por isolate (QA; defecto 4 min).
 *
 * Credenciales: POST rtc.live.cloudflare.com/v1/turn/keys/{key_id}/
 * credentials/generate-ice-servers {"ttl":21600} → 201 {iceServers}
 * (documentación oficial de Cloudflare Realtime, «Generate Credentials»).
 * Saneo local: sólo urls stun/turn/turns y FUERA el puerto 53 — nota
 * oficial de CF: los navegadores lo bloquean y el ICE esperaría el timeout.
 *
 * ronda 20 · P4-F4 — RUTA METERED SIN COSTE (juego entre casas distintas)
 * ---------------------------------------------------------------------
 * VERIFICADO EN SANDBOX (2026-11-07): el TURN público Open Relay está
 * RETIRADO — openrelay.metered.ca resuelve a 192.0.2.1 (IP-documentación,
 * RFC 5737) y staticauth.openrelay.metered.ca no responde ni por UDP ni
 * TCP con el esquema coturn. NADA de credenciales muertas al cliente.
 *
 * Alternativa sin tarjeta: cuenta gratuita de Metered (Open Relay, 20
 * GB/mes). El dueño crea la cuenta, y el worker acude a su API REST a
 * por credenciales dinámicas con SOLO dos variables nuevas (sin redeploy
 * de este código):
 *   METERED_APP      texto  · subdominio de la app (x.metered.live)
 *   METERED_API_KEY  secret · apiKey del panel de Metered
 * → GET https://{METERED_APP}.metered.live/api/v1/turn/credentials
 *   ?apiKey=… → 200 [ {urls:[…], username, credential}, … ]
 * (mismo formato que generate-ice-servers: pasa por el mismo saneo).
 *
 * PRIORIDAD: TURN_API_TOKEN (Cloudflare, gratis hasta 1 TB/mes) >
 * METERED_* (20 GB/mes) > STUN honesto con turn:false. El campo `fuente`
 * de la respuesta indica quién dio el relé (cloudflare|metered).
 * ==================================================================== */
const ICE_TTL_DEFECTO = 21600;        // 6 h de vida de la credencial TURN
const ICE_CACHE_MS = 4 * 60 * 1000;   // caché por isolate (≤15 llamadas/h)
const ICE_STUN_BASE = [
  { urls: ["stun:stun.cloudflare.com:3478", "stun:stun1.l.google.com:19302"] },
];
let iceCache = null;                  // { t0, resp } — por isolate

function iceTtlMs(env) {
  const n = Number(env && env.ICE_TTL_MS);
  return Number.isFinite(n) && n >= 0 ? n : ICE_CACHE_MS;
}

/** Sanea la respuesta de rtc.live: urls válidas, sin :53, TURN sin
 *  credencial fuera. Defensa en profundidad (el upstream ya es de CF). */
function saneaIceServers(lista) {
  if (!Array.isArray(lista)) return [];
  const fuera = [];
  for (const s of lista) {
    if (!s || !Array.isArray(s.urls)) continue;
    const urls = s.urls.filter((u) =>
      typeof u === "string" &&
      /^(stun|turn|turns):/.test(u) && !/:53(\?|$)/.test(u)
    );
    if (!urls.length) continue;
    if (/^turn/.test(urls[0]) &&
        (typeof s.username !== "string" || !s.username ||
         typeof s.credential !== "string" || !s.credential)) continue;
    const limpio = { urls };
    if (typeof s.username === "string" && s.username) limpio.username = s.username;
    if (typeof s.credential === "string" && s.credential) limpio.credential = s.credential;
    fuera.push(limpio);
  }
  return fuera;
}

/** Fusiona la base STUN con los servidores de un upstream, sin duplicar
 *  urls (las entradas con el mismo bloque urls se quedan en su 1ª vez). */
function fusionaIce(base, extra) {
  const vista = new Set(base.map((s) => s.urls.join(" ")));
  return base.concat((extra || []).filter((s) => s && Array.isArray(s.urls) &&
    !vista.has(s.urls.join(" "))));
}

/** Id de la cuenta: variable explícita o derivada del token (una vez). */
let iceAccId = "";
async function cuentaId(env, token, fetchImpl) {
  const a = env && env.CF_ACCOUNT_ID;
  if (typeof a === "string" && /^[0-9a-f]{32}$/.test(a)) return a;
  if (iceAccId) return iceAccId;
  const r = await fetchImpl("https://api.cloudflare.com/client/v4/accounts?per_page=1", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const j = await r.json();
  const id = j && j.success && Array.isArray(j.result) && j.result[0] && j.result[0].id;
  if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) {
    throw new Error("sin acceso a cuentas (token sin permiso?)");
  }
  iceAccId = id;
  return id;
}

/** Acuña credenciales y devuelve la respuesta /api/ice (con caché). */
async function iceRespuesta(env, fetchImpl) {
  const ahora = Date.now();
  if (iceCache && ahora - iceCache.t0 < iceTtlMs(env)) return iceCache.resp;

  let resp = null;
  const token = env && env.TURN_API_TOKEN;
  if (token) {
    try {
      await socialInit(env);                        // tabla cfg
      let keyId = env.TURN_KEY_ID;
      if (!keyId) {
        const fila = await env.DB.prepare("SELECT v FROM cfg WHERE k = 'turn_key_id'").first();
        keyId = fila && fila.v;
      }
      let keySec = env.TURN_KEY_SECRET;
      if (!keySec) {
        const filaS = await env.DB.prepare("SELECT v FROM cfg WHERE k = 'turn_key_secret'").first();
        keySec = filaS && filaS.v;
      }
      if (!keyId || !keySec) {
        const acc = await cuentaId(env, token, fetchImpl);
        const r = await fetchImpl(
          `https://api.cloudflare.com/client/v4/accounts/${acc}/calls/turn_keys`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ name: "crazypp-worker", buckets: 1, bucket_duration_seconds: 86400 }),
          }
        );
        const j = await r.json();
        // API Realtime actual (2026): result {uid, secret} — antiguos {key_id}
        const nuevoId = j && j.success && j.result && (j.result.key_id || j.result.uid);
        const nuevoSec = j && j.result && j.result.secret;
        if (nuevoId && nuevoSec) {
          keyId = nuevoId;
          keySec = nuevoSec;
          await env.DB.prepare(
            "INSERT INTO cfg (k, v) VALUES ('turn_key_id', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v"
          ).bind(keyId).run();
          await env.DB.prepare(
            "INSERT INTO cfg (k, v) VALUES ('turn_key_secret', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v"
          ).bind(keySec).run();
        }
      }
      if (keyId && keySec) {
        const r = await fetchImpl(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`,
          {
            // la acuñación pide el SECRETO de la TURN key, no el token de cuenta
            method: "POST",
            headers: { Authorization: `Bearer ${keySec}`, "Content-Type": "application/json" },
            body: JSON.stringify({ ttl: ICE_TTL_DEFECTO }),
          }
        );
        if (r.status === 201) {
          const j = await r.json();
          const servs = saneaIceServers(j && j.iceServers);
          if (servs.length) {
            resp = { ok: true, ts: ahora, turn: true, iceServers: servs, ttl: ICE_TTL_DEFECTO, fuente: "cloudflare" };
          }
        }
      }
    } catch { /* cae abajo → STUN honesto */ }
    if (!resp) resp = { ok: true, ts: ahora, turn: false, iceServers: ICE_STUN_BASE, error: "turn_upstream" };
  } else {
    // ronda 20 · P4-F4 — ruta Metered (cuenta gratuita del dueño, sin
    // tarjeta): si están las dos variables, pedimos credenciales dinámicas
    // a su API REST y las saneamos igual que las de Cloudflare.
    const mApp = env && env.METERED_APP;
    const mKey = env && env.METERED_API_KEY;
    if (typeof mApp === "string" && mApp && typeof mKey === "string" && mKey) {
      try {
        const r = await fetchImpl(
          `https://${mApp}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(mKey)}`
        );
        if (r.status === 200) {
          const j = await r.json();
          const servs = saneaIceServers(j);
          const hayTurn = servs.some((s) => s.urls.some((u) => /^turn/.test(u)));
          if (hayTurn) {
            resp = { ok: true, ts: ahora, turn: true,
                     iceServers: fusionaIce(ICE_STUN_BASE, servs),
                     ttl: ICE_TTL_DEFECTO, fuente: "metered" };
          }
        }
      } catch { /* cae abajo → STUN honesto */ }
      if (!resp) {
        resp = { ok: true, ts: ahora, turn: false, iceServers: ICE_STUN_BASE, error: "metered_upstream" };
      }
    } else {
      resp = { ok: true, ts: ahora, turn: false, iceServers: ICE_STUN_BASE };
    }
  }
  iceCache = { t0: ahora, resp };
  return resp;
}

async function iceEndpoint(request, env, url, metodo) {
  if (metodo !== "GET") {
    return json({ ok: false, error: "método no soportado en /api/ice" }, 405);
  }
  try {
    return json(await iceRespuesta(env, fetch));
  } catch (e) {
    return json({ ok: true, ts: Date.now(), turn: false, iceServers: ICE_STUN_BASE, error: "ice_interno" });
  }
}

/* ======================================================================
 * r87 · RED SOCIAL DEL PULSO (presencia + invitaciones sobre D1)
 * ==================================================================== */
const SOCIAL_SCHEMA = [
  // r87-QA (lección): el DROP de las tablas antiguas NO puede vivir aquí —
  // cada isolate nuevo lo re-ejecutaría y BORRARÍA los latidos vivos de los
  // demás isolates. La migración del esquema legacy se hace UNA VEZ por la
  // API de D1 (scripts/deploy_worker.py / consola). Aquí sólo CREATE IF NOT
  // EXISTS, idempotente y seguro.
  `CREATE TABLE IF NOT EXISTS presencia (
     pid TEXT PRIMARY KEY,
     n TEXT, v TEXT, st TEXT, code TEXT,
     t INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_pres_t ON presencia(t)`,
  `CREATE TABLE IF NOT EXISTS invitas (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     de TEXT NOT NULL, deN TEXT, para TEXT NOT NULL, code TEXT,
     t INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_inv_para ON invitas(para)`,
  `CREATE INDEX IF NOT EXISTS idx_inv_t ON invitas(t)`,
  // r250 · CUOTA D1: con índice, la purga y el recuento con TTL dejan de
  // barrer la tabla de presencia entera (1 de cada 20 peticiones lo hacía)
  `CREATE INDEX IF NOT EXISTS idx_pres_t ON presencia(t)`,
  // ronda 19: pequeño almacén de configuración (turn_key_id)
  `CREATE TABLE IF NOT EXISTS cfg (
     k TEXT PRIMARY KEY,
     v TEXT)`,
];
let pSocial = null;
async function socialInit(env) {
  if (!pSocial) {
    // r250 · la misma promesa-memoización que init(): un isolate frío con
    // varias peticiones sociales concurrentes ya no corre dos batch+ALTER
    // en paralelo (la 2.ª moría → 1101).
    pSocial = (async () => {
      await env.DB.batch(SOCIAL_SCHEMA.map((s) => env.DB.prepare(s)));
      // r74 · FASE 169 · MODALIDAD + VISIBILIDAD de las salas (listado público
      // del Multijugador) y MODALIDAD de las invitaciones. ALTER idempotente:
      // si la columna ya existe el error se ignora — nunca se borra nada.
      for (const ALTER of [
    "ALTER TABLE presencia ADD COLUMN mj TEXT",
    "ALTER TABLE presencia ADD COLUMN vis TEXT",
    "ALTER TABLE invitas ADD COLUMN mj TEXT",
    // r141 · TOKEN DE LATIDO (anti-suplantación de pid): ver POST presencia
    "ALTER TABLE presencia ADD COLUMN token TEXT",
    // r185 · CARTELA MULTIJUGADOR: ficha pública mínima de cada conectado
    // (país ISO-2 del MI PERFIL, ELO, experiencia y avatar) — todo OPCIONAL:
    // los latidos viejos sin estos campos muestran defaults en el listado.
    "ALTER TABLE presencia ADD COLUMN pais TEXT",
    "ALTER TABLE presencia ADD COLUMN elo INTEGER",
    "ALTER TABLE presencia ADD COLUMN xp INTEGER",
    "ALTER TABLE presencia ADD COLUMN av TEXT",
    // v3.11.1-AVT4 · fase 225 · T2 (dueño: «ni su avatar, ni su marco»):
    // el MARCO del MI PERFIL viaja en la presencia — el listado del pulso
    // pinta a cada conectado con SU marco (los latidos viejos sin el
    // campo siguen mostrando el default bronce, todo OPCIONAL).
    "ALTER TABLE presencia ADD COLUMN mc TEXT",
      ]) {
        try { await env.DB.prepare(ALTER).run(); } catch (e) { /* ya existe */ }
      }
    })().catch((e) => { pSocial = null; throw e; });   // r250 · reintenta la siguiente
  }
  return pSocial;
}

const PRESENCIA_TTL = 90 * 1000;      // latidos vivos: 90 s
const INVITA_TTL = 6 * 3600 * 1000;   // las invitaciones viven 6 h
const INVITA_TOPE = 5;                // buzón máx. por destinatario

/** saneo suave: el juego es público — nada de HTML, nada de longitud. */
function texto(v, tope) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, tope);   // fuera caracteres de control
}
function pidOk(v) {
  return typeof v === "string" && /^[a-zA-Z0-9-]{4,32}$/.test(v);
}

async function social(request, env, url, metodo) {
  let crudo;
  try {
    crudo = await request.text();
  } catch {
    crudo = "";
  }
  if (crudo.length > 4096) return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
  let cuerpo = {};
  if (crudo.length) {
    try { cuerpo = JSON.parse(crudo); } catch { return json({ ok: false, error: "json inválido" }, 400); }
    if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
      return json({ ok: false, error: "json inválido" }, 400);
    }
  }
  await socialInit(env);
  const ahora = Date.now();

  /* ------------------------------- PRESENCIA ------------------------- */
  if (url.pathname === "/api/presencia") {
    // purga perezosa: fuera los latidos muertos y las invitaciones viejas
    // (r111-b · 1 de cada 20 peticiones: cada DELETE barría la tabla;
    // el recuento de abajo FILTRA POR TTL en SQL, así que el «n» sigue
    // siendo exacto aunque queden filas viejas sin purgar)
    if (tocaPurgar()) {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM presencia WHERE t < ?").bind(ahora - PRESENCIA_TTL),
        env.DB.prepare("DELETE FROM invitas WHERE t < ?").bind(ahora - INVITA_TTL),
      ]);
    }

    if (metodo === "POST") {
      const pid = cuerpo.pid;
      // r141 · THROTTLE SOCIAL · r142 · POR PID (mapa LRU acotado) +
      // global holgado: el contador SÓLO global castigaba a todos los
      // jugadores del isolate (50 jugadores con el landing multi abierto
      // ≈ 600/min LEGÍTIMOS → 429 esporádicos)
      if (!_rlSocP) _rlSocP = new Map();
      if (_rlSocP.size > 5000) _rlSocP.clear();
      const rlP = _rlSocP.get(pid);
      if (!rlP || Date.now() - rlP.t0 > 60000) {
        _rlSocP.set(pid, { t0: Date.now(), n: 1 });
      } else if (++rlP.n > 60) return json({ ok: false, error: "rate" }, 429);
      if (!_rlSoc || Date.now() - _rlSoc.t0 > 60000) {
        _rlSoc = { t0: Date.now(), n: 0 };
      }
      if (++_rlSoc.n > 2000) return json({ ok: false, error: "rate" }, 429);
      if (cuerpo.bye) {
        // r141 · el bye exige el token si la fila lo tiene: el pid va en el
        // listado público y cualquiera lo borraba con {pid, bye:1}
        const tokB = typeof cuerpo.tok === "string" ? cuerpo.tok.slice(0, 64) : "";
        if (pidOk(pid)) {
          await env.DB.prepare(
            "DELETE FROM presencia WHERE pid = ? AND (token IS NULL OR token = ?)"
          ).bind(pid, tokB).run();
        }
        return json({ ok: true, bye: true, ts: ahora });
      }
      if (!pidOk(pid)) return json({ ok: false, error: "pid inválido" }, 400);
      // r141 · TOKEN DE LATIDO: el pid es PÚBLICO (viaja en el listado), así
      // que sin credencial cualquiera lo suplantaba (upsert de nombre/sala/
      // visibilidad ajena) y secuestraba su buzón. El primer latido genera
      // un token que el cliente guarda y reenvía (latidos, bye, buzón).
      // Filas pre-token se admiten una vez: el upsert les estampa token.
      const filaPrev = await env.DB.prepare(
        "SELECT token FROM presencia WHERE pid = ?"
      ).bind(pid).first();
      let tok = typeof cuerpo.tok === "string" ? cuerpo.tok.slice(0, 64) : "";
      if (filaPrev && filaPrev.token && filaPrev.token !== tok) {
        return json({ ok: false, error: "token de latido inválido" }, 403);
      }
      if (filaPrev && filaPrev.token) tok = filaPrev.token;
      // r142 · SIN fila (o pre-token) el token SIEMPRE nace en el SERVIDOR:
      // adoptar el del cuerpo permitía el SQUAT del pid público (latear
      // ANTES que la víctima = estampar mi token = víctima en 403 hasta la
      // purga). El cliente sobrescribe desde r.tok — self-heal intacto.
      else tok = crypto.randomUUID().replace(/-/g, "");
      const n = texto(cuerpo.n, 20) || "Jugador";
      const v = texto(cuerpo.v, 24);
      const st = ["libre", "sala", "juego"].includes(cuerpo.st) ? cuerpo.st : "libre";
      const code = texto(cuerpo.code, 12).toUpperCase();
      // r74 · FASE 169 · modalidad ('normal'|'duelos') y visibilidad de la
      // sala ('pub'|'pri'): PRIVADA por defecto — el listado público sólo
      // muestra salas anunciadas expresamente como PÚBLICAS.
      const mj = cuerpo.mj === "duelos" ? "duelos" : "normal";
      const vis = cuerpo.vis === "pub" ? "pub" : "pri";
      // r185 · ficha pública del conectado (cartela multijugador): país
      // ISO-2 (MI PERFIL), ELO y experiencia (ppxr_stats_v1) e id de
      // avatar (catálogo AVATARES). Todo opcional y acotado: los latidos
      // antiguos llegan sin los campos y el listado pinta defaults.
      const pais = texto(cuerpo.pais, 2).toUpperCase();
      const elo = Math.max(0, Math.min(10000, parseInt(cuerpo.elo, 10) || 0));
      const xp = Math.max(0, Math.min(1e7, parseInt(cuerpo.xp, 10) || 0));
      const av = texto(cuerpo.av, 16);
      // v3.11.1-AVT4 · fase 225 · T2: el marco acompaña a av (fase 225)
      const mc = texto(cuerpo.mc, 16);
      await env.DB.prepare(
        `INSERT INTO presencia (pid, n, v, st, code, mj, vis, pais, elo, xp, av, mc, token, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(pid) DO UPDATE SET n=excluded.n, v=excluded.v,
           st=excluded.st, code=excluded.code, mj=excluded.mj, vis=excluded.vis,
           pais=excluded.pais, elo=excluded.elo, xp=excluded.xp, av=excluded.av,
           mc=excluded.mc, token=excluded.token, t=excluded.t`
      ).bind(pid, n, v, st, st === "sala" ? code : "",
        st === "sala" ? mj : "normal", st === "sala" ? vis : "pri",
        pais, elo, xp, av, mc, tok, ahora).run();
      const { n: total } = await env.DB
        .prepare("SELECT COUNT(*) n FROM presencia WHERE t >= ?")
        .bind(ahora - PRESENCIA_TTL)
        .first();
      // r141 · el cliente aprende su token en la respuesta (lo guarda y
      // lo reenvía: latidos, bye, buzón de invitaciones)
      return json({ ok: true, n: total, ts: ahora, tok });
    }

    if (metodo === "GET") {
      const { n: total } = await env.DB
        .prepare("SELECT COUNT(*) n FROM presencia WHERE t >= ?")
        .bind(ahora - PRESENCIA_TTL)
        .first();
      if (url.searchParams.get("lista") == null) {
        return json({ ok: true, n: total, ts: ahora });
      }
      // r130·5 · FIX #10: el listado FILTRA POR TTL igual que el conteo —
      // antes un latido muerto (salida sin bye: crash, kill del navegador)
      // seguía en «Partidas disponibles» hasta que la purga muestreada
      // (1 de cada 20) pasara por allí: sala fantasma hasta ~3-4 min.
      // r141 · CRÍTICO: el servidor SEGUÍA filtrando los códigos PRIVADOS
      // (el parche r140 fue sólo cliente) — ?lista=1 entregaba a cualquiera
      // el código de cada sala privada viva. El patrón correcto ya existía
      // en ?salas=1 (vis='pub'): aquí el CASE deja el código SOLO a las
      // públicas — el anfitrión conoce el suyo y las invitaciones salen de
      // la tabla, no del listado.
      const { results } = await env.DB.prepare(
        "SELECT pid, n, st, CASE WHEN vis='pub' THEN code ELSE '' END code, mj, vis, pais, elo, xp, av, mc, t FROM presencia WHERE t >= ? ORDER BY t DESC LIMIT 30"
      ).bind(ahora - PRESENCIA_TTL).all();
      const jugadores = (results || []).map((r) => ({
        pid: r.pid, n: r.n, st: r.st, code: r.code || "",
        mj: r.mj || "normal", vis: r.vis || "pri",   // r74 · FASE 169
        // r185 · ficha del conectado (cartela multijugador) — defaults
        // seguros si el latido llegó de una build anterior a r185
        pais: (r.pais || "").slice(0, 2),
        elo: r.elo | 0, xp: r.xp | 0, av: r.av || "",
        mc: r.mc || "",   // fase 225 · el marco viaja con la ficha
        hace: Math.max(0, Math.round((ahora - (r.t || ahora)) / 1000)),
      }));
      return json({ ok: true, n: total, jugadores, ts: ahora });
    }
    return json({ ok: false, error: "método no soportado en /api/presencia" }, 405);
  }

  /* ------------------------------- INVITAS --------------------------- */
  if (url.pathname === "/api/invita") {
    // r111-b · purga 1 de cada 20 (igual que /api/presencia)
    if (tocaPurgar()) {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM presencia WHERE t < ?").bind(ahora - PRESENCIA_TTL),
        env.DB.prepare("DELETE FROM invitas WHERE t < ?").bind(ahora - INVITA_TTL),
      ]);
    }

    if (metodo === "POST") {
      const de = cuerpo.de, para = cuerpo.para, code = texto(cuerpo.code, 12).toUpperCase();
      if (!pidOk(de) || !pidOk(para)) return json({ ok: false, error: "pid inválido" }, 400);
      if (de === para) return json({ ok: false, error: "invitar a uno mismo" }, 400);
      if (!code) return json({ ok: false, error: "sin código de sala" }, 400);
      // el REMITENTE debe tener su sala VIVA con ESE código (anti-spam):
      // latido st='sala' fresco. Si no, la invitación se rechaza.
      const remitente = await env.DB.prepare(
        "SELECT st, code FROM presencia WHERE pid = ? AND t > ?"
      ).bind(de, ahora - PRESENCIA_TTL).first();
      if (!remitente || remitente.st !== "sala" || remitente.code !== code) {
        return json({ ok: false, error: "sala no activa" }, 409);
      }
      // r141 · anti-spam POR REMITENTE (la guardia contaba por DESTINATARIO:
      // un flood llenaba 5/5 el buzón de cada pid cosechado del listado y
      // las invitaciones legítimas rebotaban durante 6 h) + el destinatario
      // debe tener latido vivo (adiós filas huérfanas para pids inventados).
      // r142 · el envío masivo también es POR `de` (10/h): el global de
      // 120/min no protegía el buzón de CADA pid frente a un flood decidido
      if (!_rlInv || Date.now() - _rlInv.t0 > 60000) {
        _rlInv = { t0: Date.now(), n: 0 };
      }
      if (++_rlInv.n > 120) return json({ ok: false, error: "rate" }, 429);
      if (!_rlInvDe) _rlInvDe = new Map();
      if (_rlInvDe.size > 5000) _rlInvDe.clear();
      const rlD = _rlInvDe.get(de);
      if (!rlD || Date.now() - rlD.t0 > 3600000) {
        _rlInvDe.set(de, { t0: Date.now(), n: 1 });
      } else if (++rlD.n > 10) return json({ ok: false, error: "rate" }, 429);
      // r143 · techo POR DESTINATARIO (8/h): rotar N remitentes burlaba el
      // por-remitente y llenaba 5/5 el buzón de cada pid cosechado del
      // listado (las invitaciones legítimas rebotaban 6 h)
      if (!_rlInvPara) _rlInvPara = new Map();
      if (_rlInvPara.size > 5000) _rlInvPara.clear();
      const rlV = _rlInvPara.get(para);
      if (!rlV || Date.now() - rlV.t0 > 3600000) {
        _rlInvPara.set(para, { t0: Date.now(), n: 1 });
      } else if (++rlV.n > 8) return json({ ok: false, error: "rate" }, 429);
      const destino = await env.DB.prepare(
        "SELECT t FROM presencia WHERE pid = ?"
      ).bind(para).first();
      if (!destino || !(destino.t >= ahora - PRESENCIA_TTL)) {
        return json({ ok: false, error: "destinatario sin latido vivo" }, 409);
      }
      const { n: ya } = await env.DB.prepare(
        "SELECT COUNT(*) n FROM invitas WHERE para = ?"
      ).bind(para).first();
      if (ya >= INVITA_TOPE) return json({ ok: false, error: "buzón lleno" }, 429);
      const mjI = cuerpo.mj === "duelos" ? "duelos" : "normal";   // r74
      const r = await env.DB.prepare(
        "INSERT INTO invitas (de, deN, para, code, mj, t) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(de, texto(cuerpo.deN, 20) || "Jugador", para, code, mjI, ahora).run();
      return json({ ok: true, id: r.meta && r.meta.last_row_id, ts: ahora });
    }

    if (metodo === "GET") {
      const pid = url.searchParams.get("pid");
      // r142 · el token TAMBIÉN por cabecera X-Tok (en la URL quedaba en
      // los logs de acceso del worker y de intermediarios)
      const tokQ = url.searchParams.get("tok") || request.headers.get("x-tok") || "";
      if (!pidOk(pid)) return json({ ok: false, error: "pid inválido" }, 400);
      // r141 · el buzón exige el TOKEN del latido: el pid era público y el
      // buzarón de cualquiera se leía y vaciaba con dos peticiones
      const filaTok = await env.DB.prepare(
        "SELECT token FROM presencia WHERE pid = ?"
      ).bind(pid).first();
      if (!filaTok || !filaTok.token || filaTok.token !== tokQ) {
        return json({ ok: false, error: "token de latido requerido" }, 403);
      }
      const { results } = await env.DB.prepare(
        "SELECT id, de, deN, code, mj, t FROM invitas WHERE para = ? ORDER BY t DESC LIMIT 8"
      ).bind(pid).all();
      const invitas = (results || []).map((r) => ({
        id: r.id, de: r.de, deN: r.deN, code: r.code || "",
        mj: r.mj || "normal",                          // r74 · FASE 169
        hace: Math.max(0, Math.round((ahora - (r.t || ahora)) / 1000)),
      }));
      return json({ ok: true, invitas, ts: ahora });
    }

    if (metodo === "DELETE") {
      const pid = url.searchParams.get("pid");
      const tokD = url.searchParams.get("tok") || request.headers.get("x-tok") || "";
      const id = parseInt(url.searchParams.get("id") || "0", 10) || 0;
      // r141 · mismo token que el GET (borrar el buzón ajeno bloqueaba la
      // entrega de invitaciones reales durante 6 h)
      const filaTokD = pidOk(pid) ? await env.DB.prepare(
        "SELECT token FROM presencia WHERE pid = ?"
      ).bind(pid).first() : null;
      if (!filaTokD || !filaTokD.token || filaTokD.token !== tokD) {
        return json({ ok: false, error: "token de latido requerido" }, 403);
      }
      if (id > 0) {
        const r = await env.DB.prepare("DELETE FROM invitas WHERE id = ? AND para = ?").bind(id, pid).run();
        return json({ ok: true, borrados: r.meta ? r.meta.changes : 0 });
      }
      const r = await env.DB.prepare("DELETE FROM invitas WHERE para = ?").bind(pid).run();
      return json({ ok: true, borrados: r.meta ? r.meta.changes : 0 });
    }
    return json({ ok: false, error: "método no soportado en /api/invita" }, 405);
  }

  return json({ ok: false, error: "ruta social desconocida" }, 404);
}

export default {
  /** r250 · CINTURÓN GLOBAL: NINGÚN camino del worker puede volver a
   *  soltar una excepción sin catch — Cloudflare respondería «error code:
   *  1101» HTML SIN CORS y el panel del dueño moría en el json(). Todo el
   *  cuerpo vive en _fetch(); aquí se captura TODO y se degrada a JSON
   *  {ok:false} 503 (el cliente reintenta; el LED del panel se enciende). */
  async fetch(request, env, ctx) {
    try {
      return await this._fetch(request, env, ctx);
    } catch (eTop) {
      try {
        // r250 · diagnóstico honesto: la clase del error (sin stack, sin PII)
        return json({ ok: false, error: "degradado", ts: Date.now(),
          msg: String((eTop && eTop.message) || eTop).slice(0, 220) }, 503);
      } catch (eJ) {
        return new Response(JSON.stringify({ ok: false, error: "degradado" }),
          { status: 503, headers: { "content-type": "application/json; charset=utf-8" } });
      }
    }
  },
  async _fetch(request, env) {
    const url = new URL(request.url);
    const metodo = request.method;

    if (metodo === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    /* ================================================================
     * r87 · RED SOCIAL DEL PULSO — /api/presencia + /api/invita
     * ----------------------------------------------------------------
     * El medallón de jugadores en línea y el buzón de invitaciones del
     * menú Multijugador (c09c_red_social.js) viven AQUÍ, en el mismo
     * worker que la telemetría — ANTES mentía: el cliente existía pero
     * el worker no tenía rutas y el juego respondía 404 en silencio.
     *
     *   POST /api/presencia        {pid,n,v,st,code} → upsert (TTL 90 s)
     *                              {pid,bye:1}       → baja inmediata
     *   GET  /api/presencia        → {ok, n, ts} (número fresco)
     *   GET  /api/presencia?lista=1→ {ok, n, jugadores[]} (tope 30)
     *   POST /api/invita           {de,deN,para,code} → {ok, id}
     *                              (sólo si «de» tiene sala abierta VIVA)
     *   GET  /api/invita?pid=…     → {ok, invitas[]} (tope 8, TTL 6 h)
     *   DELETE /api/invita?pid=…   → consume todo el buzón del pid
     *
     * PRIVACIDAD (misma política que la telemetría): pid anónimo del
     * dispositivo, nombre de jugador elegido por el usuario, estado y
     * código de sala. SIN IP, SIN user-agent, SIN cabeceras.
     * No requiere clave (el juego es público: nunca guarda secretos).
     * ================================================================ */
    if (url.pathname === "/api/ice") {
      return iceEndpoint(request, env, url, metodo);
    }

    if (url.pathname === "/api/presencia" || url.pathname === "/api/invita") {
      // r143 · el canal social DEGRADA EN JSON (no en 1101 HTML): un flood
      // de telemetría que queme la cuota de escritura D1 dejaba la
      // presencia entera en excepción sin catch — el cliente al menos ve
      // {ok:false} y reintenta en el siguiente latido
      try {
        return await social(request, env, url, metodo);
      } catch (eSoc) {
        return json({ ok: false, error: "social degradado" }, 503);
      }
    }

    // ------------------------------------------------------------- POST
    if (metodo === "POST") {
      // r128 · F2 (auditoría r120): THROTTLE GLOBAL en la memoria del
      // isolate (best-effort). El juego real emite ~1 lote/min por sesión;
      // 2000/min corta ráfagas de envenenamiento a escala sin tocar a una
      // base legítima. El límite POR SID (300/min, tras el parse) acota el
      // abuso por sesión; el sid viaja en los propios eventos, así que no
      // hace falta leer NINGUNA cabecera (política PII sin excepciones).
      if (!_rlGlob || Date.now() - _rlGlob.t0 > 60000) {
        _rlGlob = { t0: Date.now(), n: 0 };
      }
      _rlGlob.n++;
      if (_rlGlob.n > 2000) return json({ ok: false, error: "rate" }, 429);
      let crudo;
      try {
        crudo = await request.text();
      } catch {
        return json({ ok: false, error: "sin cuerpo" }, 400);
      }
      if (!crudo.length) return json({ ok: false, error: "cuerpo vacío" }, 400);
      if (crudo.length > MAX_BODY) {
        return json({ ok: false, error: "cuerpo demasiado grande" }, 413);
      }
      let lote;
      try {
        lote = JSON.parse(crudo); // sendBeacon llega como text/plain: se parsea igual
      } catch {
        return json({ ok: false, error: "json inválido" }, 400);
      }
      const evs = Array.isArray(lote)
        ? lote
        : lote && typeof lote === "object" && Array.isArray(lote.events)
          ? lote.events
          : null;
      if (!evs) {
        return json(
          { ok: false, error: "se espera un array de eventos o {app,events}" },
          400
        );
      }
      // r128 · F2: límite POR SID (300/min) — el sid llega en los eventos
      // mismos, así que no se lee ninguna cabecera. Map acotado a 5000.
      if (!_rlSid) _rlSid = new Map();
      if (_rlSid.size > 5000) _rlSid.clear();
      let sidRl = "anon";
      for (const e of evs) {
        if (e && typeof e === "object" && typeof e.sid === "string" && e.sid) {
          sidRl = e.sid.slice(0, 40);
          break;
        }
      }
      const rlS = _rlSid.get(sidRl);
      if (!rlS || Date.now() - rlS.t0 > 60000) {
        _rlSid.set(sidRl, { t0: Date.now(), n: 1 });
      } else {
        rlS.n++;
        if (rlS.n > 300) return json({ ok: false, error: "rate" }, 429);
      }
      const filas = [];
      for (const e of evs.slice(0, MAX_LOTE)) {
        const r = sanea(e);
        if (r) filas.push(r);
      }
      if (filas.length) {
        // r141 · el throttle cuenta FILAS, no peticiones: 2000 peticiones ×
        // 500 eventos = 1M filas/min burlaban el r128 y agotaban la cuota
        // D1 del free tier (el worker ENTERO en 500/1101 para todos).
        if (!_rlGlob.f || Date.now() - _rlGlob.t0 > 60000) _rlGlob.f = 0;
        _rlGlob.f += filas.length;
        if (_rlGlob.f > 20000) return json({ ok: false, error: "rate" }, 429);
        // r143 · techo POR CLIENTE (2000 eventos/min): el cap global por
        // isolate no frena N isolates — la cuota de escritura D1 del free
        // tier se quemaba en minutos y el canal SOCIAL entero caía para
        // todos. r152 · REVISIÓN INTEGRAL: la clave era cf-connecting-ip y
        // violaba la política PII propia del worker (r11/r152: NO se leen
        // cabeceras cf-* — sin IP/geo). Ahora el techo se apoya en el sid
        // DEL PROPIO lote (identidad que el cliente ya envía en cada fila).
        // Un flood con sids rotados sigue frenado por el cap global de
        // arriba: el muro duro es la cuota D1; este techo frena al cliente
        // legítimo desbocado (bucle de reintentos, pestaña loca).
        // AUDITORÍA 9 · filas SIN sid (qa/manual) NO entran en el mapa:
        // antes caían todas en un cubo compartido «x» — un flood anónimo
        // habría 429eado al resto de anónimos inocentes. Sin sid el techo
        // por cliente NO aplica (sólo el cap global las frena).
        const sidT = (filas[0] && typeof filas[0].sid === "string" && filas[0].sid) || null;
        if (sidT) {
          if (!_rlTeleIp) _rlTeleIp = new Map();
          if (_rlTeleIp.size > 5000) _rlTeleIp.clear();
          const rlI = _rlTeleIp.get(sidT);
          if (!rlI || Date.now() - rlI.t0 > 60000) {
            _rlTeleIp.set(sidT, { t0: Date.now(), n: filas.length });
          } else if ((rlI.n += filas.length) > 2000) {
            return json({ ok: false, error: "rate" }, 429);
          }
        }
        await init(env);
        const st = env.DB.prepare(
          "INSERT INTO eventos (e, t, v, sid, json, rec) VALUES (?, ?, ?, ?, ?, ?)"
        );
        try {
          await env.DB.batch(
            filas.map((f) => st.bind(f.e, f.t, f.v, f.sid, f.json, f.rec))
          );
        } catch (errDB) {
          // r141 · un fallo de DB responde 400 JSON, no 500 HTML sin CORS
          // r250 · el MENSAJE del error viaja (sin PII: es un error de D1)
          return json({ ok: false, error: "db",
            msg: String((errDB && errDB.message) || errDB).slice(0, 220) }, 400);
        }
      }
      // Contrato de producción vigente: 204 sin cuerpo (el juego no lee la respuesta)
      return new Response(null, { status: 204, headers: CORS });
    }

    // -------------------------------------------------------------- GET
    if (metodo === "GET") {
      await init(env);

      // ronda 42 · SALUD pública (sin detalle): LED del panel. total y la
      // frescura del último lote recibido (MAX(rec)) — nada sensible.
      if (url.searchParams.get("salud") !== null) {
        const t = await totalEventos(env); // r111-b · caché 60 s
        return json({
          ok: true,
          ts: Date.now(),
          total: t.n,
          ultimoRec: t.ultimo,
          haceSeg: t.ultimo
            ? Math.round((Date.now() - t.ultimo) / 1000)
            : null,
        });
      }

      // A2 (r129 · ola 3) · REGISTRO VIVO DE SALAS: el código de sala ya
      // viaja en el latido de presencia — aquí se agrega (TTL del latido,
      // 90 s) para el panel y como descubrimiento de emergencia si el
      // broker de señalización cae: la sala sigue visible mientras el
      // anfitrión respire. Público (el code ya es público en presencia).
      if (url.searchParams.get("salas") !== null) {
        await socialInit(env);
        const vivas = await env.DB.prepare(
          "SELECT code, pid, n, v, MAX(t) t FROM presencia " +
          "WHERE code IS NOT NULL AND code <> '' AND vis = 'pub' AND t > ? " +
          "GROUP BY code ORDER BY t DESC LIMIT 30"
        ).bind(Date.now() - PRESENCIA_TTL).all();
        const ahora = Date.now();
        return json({
          ok: true,
          ts: ahora,
          total: (vivas.results || []).length,
          salas: (vivas.results || []).map((s) => ({
            code: s.code,
            pid: s.pid,
            n: s.n,
            v: s.v,
            haceSeg: Math.max(0, Math.round((ahora - s.t) / 1000)),
          })),
        });
      }

      // latido público (sin detalle): {ok, total, ts} — filtro sid opcional
      if (
        url.searchParams.get("resumen") === null &&
        url.searchParams.get("eventos") === null &&
        url.searchParams.get("csv") === null &&
        url.searchParams.get("rank") === null   // r45 · el rank va detrás
      ) {
        const sid = url.searchParams.get("sid");
        // r111-b · sin filtro sid → caché 60 s (el LED del panel).
        // r141 · con sid → EXACTO y CON CLAVE: el ?sid= público con instr()
        // sondeaba el tamaño de cualquier sesión y enumeraba por subcadena.
        if (sid) {
          const okC = claveOk(url, request, env);
          if (okC === null) return json({ ok: false, error: "rate" }, 429);
          if (!okC) {
            return json({ ok: false, error: "clave requerida para ?sid" }, 403);
          }
          const total = (await env.DB
            .prepare("SELECT COUNT(*) n FROM eventos WHERE sid = ?")
            .bind(sid.slice(0, 40))
            .first()).n;
          return json({ ok: true, total, ts: Date.now() });
        }
        const total = (await totalEventos(env)).n;
        return json({ ok: true, total, ts: Date.now() });
      }

      // resumen y eventos son PRIVADOS: requieren la clave
      const okR = claveOk(url, request, env);
      if (okR === null) return json({ ok: false, error: "rate" }, 429);
      if (!okR) {
        if (!env.CLAVE) {
          return json(
            { ok: false, error: "worker sin CLAVE configurada: crea la variable CLAVE en el worker" },
            503
          );
        }
        return json(
          { ok: false, error: "clave requerida (?clave=… o cabecera X-Clave)" },
          403
        );
      }

      const sid = url.searchParams.get("sid");
      // ronda 42 · FILTRO ?dias=N — lo llegado en los últimos N días
      // (columna rec, llegada al SERVIDOR: robusta ante relojes de cliente).
      // Combina con ?sid= en resumen, eventos, csv y DELETE.
      const diasQ = parseInt(url.searchParams.get("dias"), 10);
      const diasMs = Number.isFinite(diasQ) && diasQ > 0
        ? Date.now() - diasQ * 86400000
        : null;
      const conds = [];
      const arg = [];
      if (sid) { conds.push("instr(sid, ?) > 0"); arg.push(sid); }
      if (diasMs !== null) { conds.push("rec >= ?"); arg.push(diasMs); }
      const fil = conds.length ? " WHERE " + conds.join(" AND ") : "";
      // sufijo para consultas que YA llevan WHERE base (p.ej. e='error')
      const suf =
        (sid ? " AND instr(sid, ?) > 0" : "") +
        (diasMs !== null ? " AND rec >= ?" : "");

      // GET ?eventos=N → últimos N crudos (ascendente, igual que el local)
      if (url.searchParams.get("eventos") !== null) {
        const n = Math.max(
          0,
          Math.min(500, parseInt(url.searchParams.get("eventos"), 10) || 0)
        );
        const filas = (
          await env.DB
            .prepare("SELECT json FROM eventos" + fil + " ORDER BY id DESC LIMIT ?")
            .bind(...arg, n)
            .all()
        ).results;
        return json({
          ok: true,
          eventos: filas.map((r) => JSON.parse(r.json)).reverse(),
          ts: Date.now(),
        });
      }

      // ================================================================
      // r45/r46 · RANKINGS MUNDIALES (?rank=1 · CLAVE) — agrega por JUGADOR
      // ----------------------------------------------------------------
      // Fuente: los eventos con identidad mínima (pid anónimo + nombre
      // elegido) desde la build 3.6.139:
      //   perfil    {el,w,bs,st,pt,ach} → foto de progreso (último manda)
      //   resultado {m,a,b,w,bo}        → partidas, victorias, online
      //   logro     {k}                 → desbloqueos (c12·celebrate)
      // Ventana ?dias (defecto 90) por LLEGADA al servidor (rec): el
      // ranking es de temporada viva. Fold en JS sobre UNA consulta.
      // Devuelve {ok, rank:{jugadores, elo[], vics[], pts[], logros[]}} —
      // el panel (telemetria.html · pintaRank) pinta las 4 tablas.
      // ================================================================
      if (url.searchParams.get("rank") !== null) {
        const diasRankQ = parseInt(url.searchParams.get("dias"), 10);
        const diasRank = Number.isFinite(diasRankQ) && diasRankQ > 0
          ? diasRankQ : 90;
        const filasR = (
          await env.DB
            .prepare(
              "SELECT json FROM eventos WHERE rec >= ? AND " +
              "(e = 'perfil' OR e = 'resultado' OR e = 'logro') " +
              "ORDER BY id ASC LIMIT 8000"
            )
            .bind(Date.now() - diasRank * 86400000)
            .all()
        ).results.map((r) => JSON.parse(r.json));
        const porPid = new Map();
        for (const e of filasR) {
          const pid = String(e.pid || "").slice(0, 40);
          if (!pid) continue;   // sin pid (builds viejos) no hay ranking
          let j = porPid.get(pid);
          if (!j) {
            j = { n: "", el: 1000, w: 0, bs: 0, st: 0, pt: 0, ach: 0,
              part: 0, p2p: 0, ultimo: 0 };
            porPid.set(pid, j);
          }
          if (e.n) j.n = String(e.n).slice(0, 16);
          if ((e.t || 0) > j.ultimo) j.ultimo = e.t || 0;
          if (e.e === "perfil") {
            // ÚLTIMO perfil manda (la foto fresca del progreso)
            for (const k of ["el", "w", "bs", "st", "pt", "ach"]) {
              if (typeof e[k] === "number") j[k] = e[k];
            }
          } else if (e.e === "resultado") {
            // el w del PERFIL (victorias de por vida) manda: el resultado
            // sólo añade contadores de partidos firmados (part/p2p)
            j.part++;
            if (e.m === "p2p") j.p2p++;
          }
        }
        const ahora = Date.now();
        const todos = [...porPid.entries()].map(([pid, j]) => ({
          pid,
          n: j.n || ("jugador-" + pid.slice(0, 4)),
          el: j.el, w: j.w, part: j.part, p2p: j.p2p,
          pt: j.pt, st: j.st, bs: j.bs, ach: j.ach,
          hace: j.ultimo ? Math.max(0, Math.round((ahora - j.ultimo) / 1000)) : null,
        }));
        const top = (cmp) => todos.slice().sort(cmp).slice(0, 20);
        return json({
          ok: true,
          ts: ahora,
          rank: {
            jugadores: todos.length,
            elo: top((a, b) => b.el - a.el),
            vics: top((a, b) => b.w - a.w),
            pts: top((a, b) => b.pt - a.pt),
            logros: top((a, b) => b.ach - a.ach),
          },
        });
      }

      // ronda 42 · GET ?csv=1 → exportación cruda (CLAVE). Columnas: e,
      // fecha_iso, t_ms, version, sid, json (el JSON completo, citado y
      // escapado). ?tope=N (defecto 20.000, máx 50.000) · ?sid= · ?dias=.
      if (url.searchParams.get("csv") !== null) {
        const topeQ = parseInt(url.searchParams.get("tope"), 10);
        const tope = Math.min(
          50000,
          Math.max(1, Number.isFinite(topeQ) ? topeQ : 20000)
        );
        const filas = (
          await env.DB
            .prepare(
              "SELECT e, t, v, sid, json FROM eventos" + fil +
                " ORDER BY id DESC LIMIT ?"
            )
            .bind(...arg, tope)
            .all()
        ).results.reverse();
        const esc = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
        const lineas = ["e,fecha_iso,t_ms,version,sid,json"];
        for (const r of filas) {
          lineas.push(
            [
              esc(r.e),
              r.t ? new Date(r.t).toISOString() : "",
              r.t == null ? "" : String(r.t),
              esc(r.v),
              esc(r.sid),
              esc(r.json),
            ].join(",")
          );
        }
        // BOM para que Excel respete el UTF-8
        return new Response("\uFEFF" + lineas.join("\r\n"), {
          status: 200,
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="telemetria-crazypp.csv"',
            ...CORS,
          },
        });
      }

      // GET ?resumen=1 → agregados (misma forma que el receptor local)
      // r250 · CACHÉ DEL RESUMEN EN D1 (fila cfg, TTL 120 s): el resumen
      // lanza ~15 consultas que BARREN la tabla y el panel la refresca cada
      // 60 s — la cuota de lecturas del free tier (5M filas/día) moría en
      // horas y TODO el receptor caía hasta la medianoche UTC (el dueño:
      // «hace días que no veo ninguna información»). Sin filtros ?dias/?sid
      // el resumen se sirve de la caché: 1 lectura por refresco.
      // ?nocache=1 (QA/dueño): salta la caché por lectura y por escritura.
      const sinCache = url.searchParams.get("nocache") !== null;
      if (!fil && !arg.length && !sinCache) {
        try {
          await cfgInit(env);
          const filaC = await env.DB
            .prepare("SELECT v FROM cfg WHERE k='res_cache'")
            .first();
          if (filaC && filaC.v) {
            const cR = JSON.parse(filaC.v);
            if (cR && cR._ct && cR._r && cR._r.ok &&
                Date.now() - cR._ct < 120000) {
              return json(cR._r);
            }
          }
        } catch (eC) { /* sin caché: se recalcula (nunca rompe) */ }
      }
      const total = (
        await env.DB.prepare("SELECT COUNT(*) n FROM eventos" + fil).bind(...arg).first()
      ).n;
      const sesUnicas = (
        await env.DB
          .prepare("SELECT COUNT(DISTINCT COALESCE(sid,'-')) n FROM eventos" + fil)
          .bind(...arg)
          .first()
      ).n;
      const arranques = (
        await env.DB
          .prepare(
            "SELECT COUNT(*) n FROM eventos WHERE e='boot' AND t >= ?" +
              suf
          )
          .bind(Date.now() - 86400000, ...arg)
          .first()
      ).n;
      const porEvento = {};
      for (const r of (
        await env.DB
          .prepare("SELECT e, COUNT(*) n FROM eventos" + fil + " GROUP BY e")
          .bind(...arg)
          .all()
      ).results) {
        porEvento[r.e] = r.n;
      }
      const sesiones = (
        await env.DB
          .prepare(
            "SELECT COALESCE(sid,'-') sid, MIN(t) primero, MAX(t) ultimo, " +
              "COUNT(*) n FROM eventos" + fil +
              " GROUP BY sid ORDER BY ultimo DESC LIMIT 50"
          )
          .bind(...arg)
          .all()
      ).results;
      const fpsRow = (
        await env.DB
          .prepare(
            "SELECT AVG(CAST(json_extract(json,'$.fps') AS REAL)) m, COUNT(*) n " +
              "FROM eventos WHERE e='vr_end' AND json_extract(json,'$.fps') IS NOT NULL" +
              suf
          )
          .bind(...arg)
          .first()
      );
      const erroresTop = (
        await env.DB
          .prepare(
            "SELECT json_extract(json,'$.m') m, COUNT(*) n FROM eventos " +
              "WHERE e='error' AND json_extract(json,'$.m') IS NOT NULL" +
              suf +
              " GROUP BY m ORDER BY n DESC LIMIT 8"
          )
          .bind(...arg)
          .all()
      ).results.map((r) => [r.m, r.n]);
      // ── sin_sonido (M5b): señales de audio roto. Cuenta errores cuyo
      //    mensaje lleva marcador de audio (decode/AudioContext/sfx/sonido)
      //    más eventos golpe_sin_sonido (el juego aún no los envía: la
      //    alarma queda preparada para el día que lleguen — cero deploy).
      const sonidoRow = (
        await env.DB
          .prepare(
            "SELECT COUNT(*) n FROM eventos WHERE (" +
              "(e='golpe_sin_sonido' OR (e='error' AND (" +
              "instr(lower(COALESCE(json_extract(json,'$.m'),'')),'audio') > 0 OR " +
              "instr(lower(COALESCE(json_extract(json,'$.m'),'')),'sonido') > 0 OR " +
              "instr(lower(COALESCE(json_extract(json,'$.m'),'')),'decode') > 0 OR " +
              "instr(lower(COALESCE(json_extract(json,'$.m'),'')),'sfx') > 0)))" +
              suf +
              ")"
          )
          .bind(...arg)
          .first()
      );
      const champRank = {};
      for (const r of (
        await env.DB
          .prepare(
            "SELECT json_extract(json,'$.champ') champ, COUNT(*) partidas, " +
              "COALESCE(SUM(json_extract(json,'$.win') = 1), 0) victorias, " +
              "COALESCE(MAX(json_extract(json,'$.score')), 0) mejor, " +
              "COALESCE(SUM(json_extract(json,'$.stars')), 0) estrellas " +
              "FROM eventos WHERE e='champ_rank' AND json_extract(json,'$.champ') IS NOT NULL" +
              suf + " GROUP BY champ"
          )
          .bind(...arg)
          .all()
      ).results) {
        champRank[r.champ] = {
          partidas: r.partidas,
          victorias: r.victorias,
          mejor: r.mejor,
          estrellas: r.estrellas,
        };
      }
      const ultimos = (
        await env.DB
          .prepare("SELECT json FROM eventos" + fil + " ORDER BY id DESC LIMIT 20")
          .bind(...arg)
          .all()
      ).results.map((r) => JSON.parse(r.json)).reverse();

      // ── ANÁLISIS DE VENTA (ronda 9): duraciones, VR, por día, versiones
      //    (campos NUEVOS en el resumen: compatibilidad intacta con lo previo)
      const durRow = (
        await env.DB
          .prepare(
            "SELECT AVG(CAST(json_extract(json,'$.dur') AS REAL)) m, " +
              "MAX(CAST(json_extract(json,'$.dur') AS REAL)) mx, COUNT(*) n " +
              "FROM eventos WHERE e='page_close' AND json_extract(json,'$.dur') IS NOT NULL" +
              suf
          )
          .bind(...arg)
          .first()
      );
      const vrDurRow = (
        await env.DB
          .prepare(
            "SELECT AVG(CAST(json_extract(json,'$.dur') AS REAL)) m, " +
              "MAX(CAST(json_extract(json,'$.dur') AS REAL)) mx, COUNT(*) n " +
              "FROM eventos WHERE e='vr_end' AND json_extract(json,'$.dur') IS NOT NULL" +
              suf
          )
          .bind(...arg)
          .first()
      );
      const whereDia = fil ? fil + " AND t IS NOT NULL" : " WHERE t IS NOT NULL";
      const porDia = (
        await env.DB
          .prepare(
            "SELECT date(t/1000,'unixepoch') dia, COUNT(*) eventos, " +
              "SUM(CASE WHEN e='boot' THEN 1 ELSE 0 END) boots, " +
              "COUNT(DISTINCT CASE WHEN e='boot' THEN sid END) sesiones " +
              "FROM eventos" + whereDia +
              " GROUP BY dia ORDER BY dia DESC LIMIT 30"
          )
          .bind(...arg)
          .all()
      ).results;
      const versiones = (
        await env.DB
          .prepare(
            "SELECT COALESCE(v,'-') v, COUNT(*) eventos, " +
              "COUNT(DISTINCT COALESCE(sid,'-')) sesiones " +
              "FROM eventos" + fil +
              " GROUP BY v ORDER BY eventos DESC LIMIT 12"
          )
          .bind(...arg)
          .all()
      ).results;

      // ── EMBUDO POR CAMPEONATO (ronda 11): stage/champion llevan $.id desde
      //    3.6.8-SDK6 — el panel separa Magia de La Locura. Tolerante con
      //    datos viejos (eventos sin id quedan fuera; el embudo global ya
      //    los cubre desde porEvento). OJO: el alias es «champ», NO «id» —
      //    la tabla TIENE columna id (AUTOINCREMENT) y GROUP BY id agruparía
      //    por el id numérico de fila (cazado por el harness ronda 11).
      const porCampeonato = {};
      for (const r of (
        await env.DB
          .prepare(
            "SELECT json_extract(json,'$.id') champ, e, COUNT(*) n FROM eventos " +
              "WHERE e IN ('stage','champion') AND json_extract(json,'$.id') IS NOT NULL" +
              suf +
              " GROUP BY champ, e"
          )
          .bind(...arg)
          .all()
      ).results) {
        if (!porCampeonato[r.champ]) porCampeonato[r.champ] = {};
        porCampeonato[r.champ][r.e] = (porCampeonato[r.champ][r.e] || 0) + r.n;
      }

      // ── SESIONES VR (ronda 14): permanencia REAL en el casco. El vr_end
      //    cierra el ciclo (dur real); desde la ronda 12 el vr_ping cada
      //    5 min lo FECHA cuando el casco se apaga sin vr_end (caso
      //    k5ui6abo). Fold en JS sobre UNA consulta en orden de inserción:
      //    cada vr_start abre ciclo, el último ping manda en la dur
      //    estimada. Alias SQL tipo «id» prohibidos (lección ronda 11).
      const vrEv = (
        await env.DB
          .prepare(
            "SELECT json FROM eventos WHERE e IN ('vr_start','vr_end','vr_ping')" +
              suf +
              " ORDER BY id ASC LIMIT 2000"
          )
          .bind(...arg)
          .all()
      ).results.map((r) => JSON.parse(r.json));
      const ciclosVR = [];
      let vrAct = null;
      for (const e of vrEv) {
        if (e.e === "vr_start") {
          vrAct = {
            sid: e.sid || "-",
            v: e.v || "-",
            inicio: e.t || 0,
            dur: null,
            durReal: false,
            estado: "abierta",
            fps: null,
            fpsMin: null,
            fpsMax: null,
            pings: 0,
            curva: [],
          };
          ciclosVR.push(vrAct);
        } else if (!vrAct) {
          continue; // vr_end/vr_ping huérfanos (sin vr_start): fuera
        } else if (e.e === "vr_end") {
          vrAct.estado = "cerrada";
          vrAct.durReal = true;
          if (typeof e.dur === "number") vrAct.dur = e.dur;
          if (typeof e.fps === "number") vrAct.fps = e.fps;
          if (typeof e.fpsMin === "number") vrAct.fpsMin = e.fpsMin;
          if (typeof e.fpsMax === "number") vrAct.fpsMax = e.fpsMax;
        } else if (e.e === "vr_ping") {
          vrAct.pings++;
          if (vrAct.estado !== "cerrada") vrAct.estado = "interrumpida";
          if (typeof e.dur === "number") vrAct.dur = e.dur;
          if (typeof e.fps === "number" && vrAct.curva.length < 24)
            vrAct.curva.push({
              m: e.t > vrAct.inicio ? Math.round((e.t - vrAct.inicio) / 60000) : 0,
              fps: e.fps,
            });
        }
      }
      const sesionesVR = ciclosVR.slice(-12).reverse();

      // ── ALARMAS DE TELEMETRÍA (ronda 18 · roadmap MEJORAS.md M2b) ──
      // Interpreta los agregados de arriba y avisa de los tres síntomas
      // que matan la retención en el casco. Campo NUEVO y tolerante: si
      // no hay datos suficientes el nivel es «verde» y no se emite item.
      // Umbral fps: 72 = confort del Quest (regla del panel desde r14);
      // 60 = mínimo jugable. dur de vr_end/vr_ping en SEGUNDOS (c00).
      const alarmas = (() => {
        const items = [];
        // 1 · fps_bajo — media de vr_end.fps (≥3 muestras para no chirriar)
        if (fpsRow && fpsRow.m != null && fpsRow.n >= 3) {
          const medio = Math.round(fpsRow.m * 10) / 10;
          const nv = medio < 60 ? "rojo" : medio < 72 ? "amarillo" : null;
          if (nv) {
            items.push({
              id: "fps_bajo",
              nivel: nv,
              msg: "FPS medio en VR " + medio + " (" +
                (nv === "rojo" ? "bajo el mínimo jugable 60" : "bajo el confort 72") + ")",
              datos: { medio, muestras: fpsRow.n },
            });
          }
        }
        // 2 · errores_js — media de eventos `error` por sesión (top incluido)
        const errores = porEvento["error"] || 0;
        if (errores > 0 && sesUnicas > 0) {
          const media = Math.round((errores / sesUnicas) * 10) / 10;
          const nv = media >= 3 ? "rojo" : media >= 1 ? "amarillo" : null;
          if (nv) {
            items.push({
              id: "errores_js",
              nivel: nv,
              msg: "Errores JS " + media + " por sesión (" + errores + " en " +
                sesUnicas + " sesiones)" +
                (erroresTop[0] ? " · top: " + String(erroresTop[0][0]).slice(0, 80) : ""),
              datos: {
                errores,
                sesiones: sesUnicas,
                media,
                top: erroresTop[0] ? erroresTop[0][0] : null,
              },
            });
          }
        }
        // 3 · vr_cortas — sesiones VR de <60 s = posible crash al entrar
        //     (cerradas por vr_end o fechadas por ping; las abiertas sin dur
        //     no cuentan porque aún no se sabe cuánto durarán)
        const vrFin = ciclosVR.filter(
          (c) => c.estado !== "abierta" && typeof c.dur === "number"
        );
        const vrCortas = vrFin.filter((c) => c.dur < 60);
        if (vrFin.length >= 3) {
          const pct = Math.round((vrCortas.length / vrFin.length) * 100);
          const nv = pct >= 50 ? "rojo" : pct >= 25 ? "amarillo" : null;
          if (nv) {
            items.push({
              id: "vr_cortas",
              nivel: nv,
              msg: pct + "% de las sesiones VR duran <60 s (posible crash al entrar)",
              datos: { cortas: vrCortas.length, cerradas: vrFin.length, pct },
            });
          }
        }
        // 4 · sin_sonido (M5b) — señales de audio roto por sesión:
        //     ≥1 amarillo · ≥3 rojo (misma regla que errores_js)
        if (sonidoRow && sonidoRow.n > 0 && sesUnicas > 0) {
          const mediaS = Math.round((sonidoRow.n / sesUnicas) * 10) / 10;
          const nvS = mediaS >= 3 ? "rojo" : mediaS >= 1 ? "amarillo" : null;
          if (nvS) {
            items.push({
              id: "sin_sonido",
              nivel: nvS,
              msg: "Golpes sin sonido: " + sonidoRow.n +
                " señal(es) de audio roto en " + sesUnicas + " sesiones (" +
                mediaS + " por sesión)",
              datos: { senales: sonidoRow.n, sesiones: sesUnicas, media: mediaS },
            });
          }
        }
        const peso = { rojo: 2, amarillo: 1 };
        const nivel = items.reduce(
          (a, i) => (peso[i.nivel] > (peso[a] || 0) ? i.nivel : a),
          "verde"
        );
        return { nivel, items };
      })();

      // ── RETENCIÓN (r46 · D1/D7/D30) y DESBLOQUEOS (r46) — campos nuevos
      //    y tolerantes del resumen: sin datos de pid el panel muestra
      //    «sin datos» y nada se rompe.
      //    Retención por pid: primer día visto, días activos, y retorno el
      //    día +1 / dentro de la semana / dentro del mes. Con la identidad
      //    de la 3.6.139 la muestra crece sola al jugar.
      const retFilas = (
        await env.DB
          .prepare(
            "SELECT json_extract(json,'$.pid') pid, date(t/1000,'unixepoch') d " +
              "FROM eventos WHERE json_extract(json,'$.pid') IS NOT NULL AND " +
              "json_extract(json,'$.pid') != '' AND t IS NOT NULL " +
              "GROUP BY pid, d LIMIT 5000"
          )
          .all()
      ).results;
      const diasPorPid = new Map();
      for (const r of retFilas) {
        if (!diasPorPid.has(r.pid)) diasPorPid.set(r.pid, []);
        diasPorPid.get(r.pid).push(r.d);
      }
      const retencion = (() => {
        const hoy = new Date().toISOString().slice(0, 10);
        const msDia = 86400000;
        let eleg1 = 0, vol1 = 0, eleg7 = 0, vol7 = 0, eleg30 = 0, vol30 = 0;
        let recurrentes = 0;
        for (const [, dias] of diasPorPid) {
          if (dias.length > 1) recurrentes++;
          const ds = dias.slice().sort();
          const d0 = new Date(ds[0] + "T00:00:00Z").getTime();
          const set = new Set(dias);
          const diasVivos = Math.floor((Date.now() - d0) / msDia);
          if (diasVivos >= 1) {
            eleg1++;
            if (set.has(new Date(d0 + msDia).toISOString().slice(0, 10))) vol1++;
          }
          if (diasVivos >= 7) {
            eleg7++;
            for (let k = 2; k <= 7; k++) {
              if (set.has(new Date(d0 + k * msDia).toISOString().slice(0, 10))) { vol7++; break; }
            }
          }
          if (diasVivos >= 30) {
            eleg30++;
            for (let k = 8; k <= 30; k++) {
              if (set.has(new Date(d0 + k * msDia).toISOString().slice(0, 10))) { vol30++; break; }
            }
          }
        }
        void hoy;
        const pct = (v, e) => (e > 0 ? Math.round((v / e) * 100) : null);
        return {
          jugadores: diasPorPid.size,
          recurrentes: diasPorPid.size ? Math.round((recurrentes / diasPorPid.size) * 100) : null,
          d1: pct(vol1, eleg1), muestra1: eleg1,
          d7: pct(vol7, eleg7), muestra7: eleg7,
          d30: pct(vol30, eleg30), muestra30: eleg30,
        };
      })();
      const logrosTop = (
        await env.DB
          .prepare(
            "SELECT json_extract(json,'$.k') logro, COUNT(*) n FROM eventos " +
              "WHERE e='logro' AND json_extract(json,'$.k') IS NOT NULL" +
              suf + " GROUP BY logro ORDER BY n DESC LIMIT 24"
          )
          .bind(...arg)
          .all()
      ).results.map((r) => [r.logro, r.n]);

      const RES = {
        ok: true,
        ts: Date.now(),
        total,
        sesionesUnicas: sesUnicas,
        arranques24h: arranques,
        porEvento,
        sesiones,
        fps: {
          medio: fpsRow && fpsRow.m !== null ? Math.round(fpsRow.m * 10) / 10 : null,
          muestras: fpsRow ? fpsRow.n : 0,
        },
        erroresTop,
        champRank,
        ultimos,
        duraciones: {
          media: durRow && durRow.m != null ? Math.round(durRow.m) : null,
          max: durRow && durRow.mx != null ? Math.round(durRow.mx) : null,
          n: durRow ? durRow.n : 0,
        },
        vrDuracion: {
          media: vrDurRow && vrDurRow.m != null ? Math.round(vrDurRow.m) : null,
          max: vrDurRow && vrDurRow.mx != null ? Math.round(vrDurRow.mx) : null,
          n: vrDurRow ? vrDurRow.n : 0,
        },
        porDia,
        versiones,
        porCampeonato,
        sesionesVR,
        retencion,
        logrosTop,
        alarmas,
        almacen: "d1:crazypp-tele",
      };
      // r250 · guarda el resumen en la caché cfg (best-effort: sin caché el
      // resumen se recalcula siempre, como hasta hoy; ?nocache=1 tampoco escribe)
      if (!sinCache) {
        try {
          await cfgInit(env);
          await env.DB
            .prepare(
              "INSERT INTO cfg (k, v) VALUES ('res_cache', ?) " +
                "ON CONFLICT(k) DO UPDATE SET v=excluded.v"
            )
            .bind(JSON.stringify({ _ct: Date.now(), _r: RES }))
            .run();
        } catch (eC2) { /* best-effort */ }
      }
      return json(RES);
    }

    // ----------------------------------------------------------- DELETE
    if (metodo === "DELETE") {
      const okD = claveOk(url, request, env);
      if (okD === null) return json({ ok: false, error: "rate" }, 429);
      if (!okD) {
        return json({ ok: false, error: "clave requerida" }, 403);
      }
      await init(env);
      const sid = url.searchParams.get("sid");
      // ronda 42 · ?dias=N → retención: purga SÓLO lo anterior a N días
      // (rec < llegada). Con ?sid= acota a esa sesión. Sin filtros → total.
      const diasD = parseInt(url.searchParams.get("dias"), 10);
      const r = sid
        ? await env.DB.prepare("DELETE FROM eventos WHERE instr(sid, ?) > 0").bind(sid).run()
        : Number.isFinite(diasD) && diasD > 0
          ? await env.DB
              .prepare("DELETE FROM eventos WHERE rec < ?")
              .bind(Date.now() - diasD * 86400000)
              .run()
          : await env.DB.prepare("DELETE FROM eventos").run();
      return json({ ok: true, borrados: r.meta ? r.meta.changes : 0, ts: Date.now() });
    }

    return json({ ok: false, error: "ruta o método desconocido — usa /api/tele" }, 404);
  },

  // r128 · F2 (auditoría r120): RETENCIÓN AUTOMÁTICA — Cron Trigger diario
  // (wrangler.toml [triggers]) que purga lo ANTERIOR a 30 días. El borrado
  // manual ?dias=N ya existía; esto evita que la cuota D1 se agote sola
  // (el incidente «HTTP 500 error code 1101» documentado en el worklog).
  // Requiere `wrangler deploy` del dueño para activarse en producción.
  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      try {
        await init(env);
        const r = await env.DB
          .prepare("DELETE FROM eventos WHERE rec < ?")
          .bind(Date.now() - 30 * 86400000)
          .run();
        console.log("[tele] cron retención: borrados", r.meta ? r.meta.changes : 0);
      } catch (e) {
        console.log("[tele] cron retención falló:", String(e).slice(0, 200));
      }
    })());
  },
};
