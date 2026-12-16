"""ga_dashboard.py — genera download/ga_dashboard.html (autocontenido, sin CDN).

Dashboard de telemetría GameAnalytics de CrazyPP (Meta Quest 3 · web).

Modo REAL (sólo si existe la clave de organización de Pipeline IQ):
    GA_API_KEY=<clave> python3 scripts/ga_dashboard.py
    · GET  https://metrics.gameanalytics.com/metrics/v1/games   (X-API-Key)
    · POST https://metrics.gameanalytics.com/metrics/v1/metrics/{metric}
      body: {interval:'<inicio>/P30D', granularity:'day', query:{type}, games:[…]}
      (esquema según docs.gameanalytics.com → Pipeline IQ · Metrics API)

Modo DEMO (sin clave): series sintéticas DETERMINISTAS, marcadas como MUESTRA
en el banner y en cada tarjeta. Sirven para validar el visual, no para leer
datos — y el propio HTML lo dice en todas partes.

Las credenciales del SDK (PP_GA en src/game/04_boot.html) NO se usan aquí ni
se imprimen: la Metrics API exige clave de organización, no de juego.
"""
import datetime as dt
import json
import os
import random
import sys
import urllib.request
import urllib.error

BASE = 'https://metrics.gameanalytics.com'
RAZO = 30                      # ventana: últimos 30 días
OUT = '/home/z/my-project/download/ga_dashboard.html'
ECHARTS = '/home/z/my-project/scripts/tmp_ga/echarts.min.js'

# Métricas del panel (nombres de /metrics/v1/metrics/{metric} según la doc)
METRICAS_TS = [                # timeseries por día
    'user_unique',             # DAU
    'new_users',
    'returning_users',
    'session_unique',          # nº de sesiones
    'session_length_per_user', # segundos de juego por usuario activo
    'sessions_per_user',
    'event_count',             # eventos totales (con group by category aparte)
]
CATS_EVENTO = ['design', 'error', 'resource', 'progression', 'monetization']
ERRORES_JUEGO = ['js_error', 'js_rejection', 'freeze_report', 'boot_timeout',
                 'gl_lost', 'storage_lleno', 'xr_error', 'voz_fallo']


# ─────────────────────────── modos de datos ───────────────────────────

def _api_get(path, key):
    req = urllib.request.Request(
        BASE + path, headers={'Accept': 'application/json', 'X-API-Key': key})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def _api_post(path, body, key):
    req = urllib.request.Request(
        BASE + path, data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', 'X-API-Key': key},
        method='POST')
    try:
        with urllib.request.urlopen(req, timeout=40) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'HTTP {e.code}: '
                           f'{e.read().decode("utf-8", "replace")[:200]}')


def _extrae_numero(campo_result, nombres):
    """Extrae el primer campo numérico conocido de result{} de una métrica."""
    for n in nombres:
        v = campo_result.get(n)
        if isinstance(v, (int, float)):
            return float(v)
    return None


def datos_reales(hoy):
    """Consulta la Metrics API. Devuelve (data, avisos). Nunca lanza: si una
    consulta falla, el panel correspondiente queda en estado 'error' con
    motivo corto y el dashboard muestra el resto."""
    key = os.environ.get('GA_API_KEY', '').strip()
    if not key:
        return None, []
    avisos, data = [], {}
    inicio = (hoy - dt.timedelta(days=RAZO - 1)).isoformat()
    intervalo = f'{inicio}/P{RAZO}D'

    # juegos accesibles con esta clave
    try:
        games = _api_get('/metrics/v1/games', key)
        ids = []
        for g in (games if isinstance(games, list) else games.get('games', [])):
            for k in ('id', 'game_id', 'gameId'):
                if isinstance(g, dict) and k in g:
                    ids.append(str(g[k]))
                    break
        if not ids:
            raise RuntimeError('respuesta sin IDs: ' + json.dumps(games)[:200])
        data['games'] = ids
    except Exception as e:
        avisos.append(f'/games: {e}')
        ids = []

    def query_ts(metrica):
        return {'interval': intervalo, 'granularity': 'day',
                'query': {'type': 'timeseries'}, 'games': ids}

    # series por día (timeseries): result[] → {result:{…}, timestamp}
    series = {}
    for m in METRICAS_TS:
        try:
            resp = _api_post(f'/metrics/v1/metrics/{m}', query_ts(m), key)
            puntos = []
            for fila in resp.get('result', []):
                campo = fila.get('result', {})
                nombres = {'user_unique': ['users', 'user_unique', 'value', 'count'],
                           'new_users': ['users', 'new_users', 'value', 'count'],
                           'returning_users': ['users', 'returning_users', 'value', 'count'],
                           'session_unique': ['sessions', 'session_unique', 'value', 'count'],
                           'session_length_per_user': ['mean', 'sum', 'value'],
                           'sessions_per_user': ['mean', 'value'],
                           'event_count': ['event_count', 'count', 'value']}.get(m, [])
                v = _extrae_numero(campo, nombres)
                ts = fila.get('timestamp', '')[:10]
                puntos.append((ts, v))
            series[m] = puntos
        except Exception as e:
            avisos.append(f'{m}: {e}')
            series[m] = []
    data['series'] = series

    # eventos por categoría (group by dimension=category)
    try:
        resp = _api_post('/metrics/v1/metrics/event_count',
                         {'interval': intervalo, 'granularity': 'day',
                          'query': {'type': 'group', 'dimension': 'category',
                                    'limit': 10}, 'games': ids}, key)
        grupos = {}
        for fila in resp.get('result', []):
            ts = fila.get('timestamp', '')[:10]
            for celda in fila.get('result', []):
                cat = str(celda.get('category', 'otro'))
                v = celda.get('event_count', celda.get('count', celda.get('value')))
                if isinstance(v, (int, float)):
                    grupos.setdefault(cat, {})[ts] = float(v)
        data['eventos_categoria'] = grupos
    except Exception as e:
        avisos.append(f'event_count(group): {e}')

    # errores del juego (dimension severity vía group; si la API no la
    # soporta para event_count, el panel queda vacío con motivo)
    try:
        resp = _api_post('/metrics/v1/metrics/event_count',
                         {'interval': intervalo, 'granularity': 'day',
                          'query': {'type': 'group', 'dimension': 'severity',
                                    'limit': 10}, 'games': ids}, key)
        grav = {}
        for fila in resp.get('result', []):
            ts = fila.get('timestamp', '')[:10]
            for celda in fila.get('result', []):
                sev = str(celda.get('severity', 'otro'))
                v = celda.get('event_count', celda.get('count', celda.get('value')))
                if isinstance(v, (int, float)):
                    grav.setdefault(sev, {})[ts] = float(v)
        data['errores_severidad'] = grav
    except Exception as e:
        avisos.append(f'event_count(severity): {e}')

    # plataforma de juego (custom_01 = '2d'|'xr' en el SDK)
    try:
        resp = _api_post('/metrics/v1/metrics/session_unique',
                         {'interval': intervalo, 'granularity': 'all',
                          'query': {'type': 'group', 'dimension': 'custom_01',
                                    'limit': 10}, 'games': ids}, key)
        plat = {}
        filas = resp.get('result', [])
        if filas and isinstance(filas[0].get('result'), list):
            for celda in filas[0]['result']:
                v = celda.get('sessions', celda.get('value'))
                if isinstance(v, (int, float)):
                    plat[str(celda.get('custom_01', '?'))] = float(v)
        data['plataforma'] = plat
    except Exception as e:
        avisos.append(f'session_unique(custom_01): {e}')

    return data, avisos


def datos_demo(hoy):
    """Series sintéticas deterministas (random.seed fijo) para validar el
    visual. Etiquetadas DEMO en el HTML; no representan jugadores reales."""
    rng = random.Random(1337)
    dias = [(hoy - dt.timedelta(days=RAZO - 1 - i)).isoformat()
            for i in range(RAZO)]
    au, nu, ses, dur = [], [], [], []
    ev_cat = {c: {} for c in CATS_EVENTO}
    err = {k: {} for k in ERRORES_JUEGO}
    for i, d in enumerate(dias):
        wk = dt.date.fromisoformat(d).weekday()
        base = 9 + i * 0.18 - (2.6 if wk in (5, 6) else 0) + rng.uniform(-1.6, 1.6)
        dau = max(3, round(base))
        nuevos = max(1, round(dau * rng.uniform(0.14, 0.30)))
        au.append(dau); nu.append(nuevos)
        ses.append(round(dau * rng.uniform(1.35, 1.9)))
        dur.append(round(rng.uniform(17, 34), 1))
        ev_cat['design'][d] = round(ses[-1] * rng.uniform(22, 38))
        ev_cat['resource'][d] = round(ses[-1] * rng.uniform(6, 12))
        ev_cat['progression'][d] = round(ses[-1] * rng.uniform(2.5, 5))
        ev_cat['error'][d] = rng.randint(0, 4)
        ev_cat['monetization'][d] = 0
        for k, pmax in [('js_error', 3), ('js_rejection', 1),
                        ('freeze_report', 1), ('boot_timeout', 1),
                        ('gl_lost', 1), ('storage_lleno', 0),
                        ('xr_error', 2), ('voz_fallo', 1)]:
            err[k][d] = rng.randint(0, pmax) if rng.random() < 0.42 else 0
    return {
        'games': ['<game_id_demo>'],
        'series': {
            'user_unique': list(zip(dias, au)),
            'new_users': list(zip(dias, nu)),
            'returning_users': list(zip(dias,
                                        [a - n for a, n in zip(au, nu)])),
            'session_unique': list(zip(dias, ses)),
            'session_length_per_user': list(zip(dias, dur)),
            'sessions_per_user': list(zip(
                dias, [round(s / a, 2) for s, a in zip(ses, au)])),
            'event_count': list(zip(dias,
                [sum(ev_cat[c].get(d, 0) for c in CATS_EVENTO) for d in dias])),
        },
        'eventos_categoria': ev_cat,
        'errores_severidad': {'Error': {}, 'Warning': {
            k: sum(v.values()) for k, v in err.items()}},
        'errores_detalle': err,
        'plataforma': {'2d': round(sum(ses) * 0.61), 'xr': round(sum(ses) * 0.39)},
        'retencion': {'D1': 41, 'D7': 16, 'D30': 7},
    }, [
        'MODO DEMO: series sintéticas (semilla 1337). Genera la clave de '
        'organización en GameAnalytics → Settings → Organization settings → '
        'API keys y ejecuta: GA_API_KEY=<clave> python3 scripts/ga_dashboard.py'
    ]


# ─────────────────────────── shaping → JSON para el HTML ───────────────

def forma(data, avisos, modo, hoy):
    """Convierte la respuesta (real o demo) en la estructura uniforme que
    dibuja el JS. Todo lo que no exista en modo real queda como panel
    'sin datos' con su motivo — nunca se inventa."""
    dias = [d for d, _ in (data['series'].get('user_unique') or [])][:RAZO]

    def serie(metrica):
        return [v for _, v in (data['series'].get(metrica) or [])][:RAZO]

    dau, nuevos = serie('user_unique'), serie('new_users')
    ret = serie('returning_users')
    sesiones, dur = serie('session_unique'), serie('session_length_per_user')
    spu = serie('sessions_per_user')
    evc = data.get('eventos_categoria') or {}
    eventos_cat = {c: [evc.get(c, {}).get(d) for d in dias] for c in CATS_EVENTO}
    eventos_total = serie('event_count') or [
        sum(x or 0 for x in fila) for fila in zip(*[v for v in eventos_cat.values()])]

    # errores: demo → detalle por evento; real → severidad
    err_nom, err_series = [], {}
    if modo == 'demo':
        for k, serie_d in (data.get('errores_detalle') or {}).items():
            err_nom.append(k)
            err_series[k] = [serie_d.get(d) for d in dias]
    else:
        for sev, serie_d in (data.get('errores_severidad') or {}).items():
            err_nom.append(sev)
            err_series[sev] = [serie_d.get(d) for d in dias]

    plat = [{'name': k, 'value': v}
            for k, v in (data.get('plataforma') or {}).items()]
    retencion = data.get('retencion') if modo == 'demo' else None

    # KPIs
    def media(vals, n=7):
        v = [x for x in vals[-n:] if x is not None]
        return round(sum(v) / len(v), 1) if v else None

    kpis = [
        {'t': 'DAU · media 7 días', 'v': media(dau), 'u': 'usuarios'},
        {'t': 'Nuevos usuarios', 'v': sum(x or 0 for x in nuevos), 'u': f'{RAZO} días'},
        {'t': 'Sesiones', 'v': sum(x or 0 for x in sesiones), 'u': f'{RAZO} días'},
        {'t': 'Juego por usuario', 'v': media(dur), 'u': 'min/día'},
        {'t': 'Sesiones por usuario', 'v': media(spu), 'u': 's/usuario'},
        {'t': 'Eventos GA', 'v': sum(x or 0 for x in eventos_total), 'u': f'{RAZO} días'},
    ]

    # estado por panel
    est = {}

    def chip(idp, hay_datos, motivo=''):
        est[idp] = {'chip': ('REAL' if modo == 'real' else 'DEMO') if hay_datos
                    else 'SIN DATOS', 'motivo': motivo if not hay_datos else ''}
    chip('c_usuarios', bool(dau), 'user_unique sin respuesta de la API')
    chip('c_sesiones', bool(sesiones), 'session_unique sin respuesta')
    chip('c_duracion', bool(dur), 'session_length_per_user sin respuesta')
    chip('c_eventos', bool(eventos_total), 'event_count sin respuesta')
    chip('c_errores', bool(err_nom), 'la API no expone conteo por evento '
         'design (sin dimensión event_id); pendiente con la clave real')
    chip('c_plataforma', bool(plat), 'group custom_01 sin respuesta')
    chip('c_retencion', bool(retencion), 'retención: query de cohortes '
         'pendiente de validar con la clave (days_since_install)')

    return {
        'meta': {'modo': modo, 'rango': f'{dias[0] if dias else ""} → '
                 f'{dias[-1] if dias else ""} · {RAZO} días',
                 'generado': hoy.isoformat() + ' (Europe/Madrid)',
                 'games': data.get('games') or [], 'avisos': avisos},
        'dias': dias, 'dau': dau, 'nuevos': nuevos, 'recurrentes': ret,
        'sesiones': sesiones, 'dur_media': dur,
        'eventos_cat': eventos_cat, 'eventos_total': eventos_total,
        'errores': {'nombres': err_nom, 'series': err_series},
        'plataforma': plat, 'retencion': retencion,
        'kpis': kpis, 'estados': est,
    }


# ─────────────────────────── plantilla HTML ───────────────────────────

TEMPLATE = r'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CrazyPP · GameAnalytics</title>
<style>
  :root { --bg:#0F172A; --card:#16203A; --card2:#1B2747; --txt:#F1F5F9;
          --sub:#94A3B8; --mut:#64748B; --axis:#334155; --grid:#1E293B;
          --acc:#3B82F6; --ok:#10B981; --warn:#F59E0B; --err:#EF4444; }
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:var(--bg); color:var(--txt);
         font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
         line-height:1.625; padding:clamp(12px,3vw,28px); }
  .wrap { max-width:1280px; margin:0 auto; }
  header { display:flex; flex-wrap:wrap; align-items:baseline; gap:10px 18px;
           margin-bottom:clamp(10px,2vw,18px); }
  h1 { font-size:clamp(1.15rem,3.4vw,1.6rem); letter-spacing:.3px; }
  h1 small { color:var(--sub); font-weight:400; font-size:.72em; }
  .meta { color:var(--sub); font-size:clamp(.72rem,2vw,.85rem); }
  .banner { border-radius:10px; padding:10px 14px; font-size:.86rem;
            margin-bottom:clamp(10px,2vw,16px); }
  .banner.demo { background:rgba(245,158,11,.12); border:1px solid rgba(245,158,11,.4);
                 color:#FCD34D; }
  .banner.real { background:rgba(16,185,129,.10); border:1px solid rgba(16,185,129,.4);
                 color:#6EE7B7; }
  .kpis { display:grid; gap:10px; grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
          margin-bottom:clamp(12px,2vw,18px); }
  .kpi { background:var(--card); border-radius:12px; padding:12px 14px; }
  .kpi .t { color:var(--sub); font-size:.72rem; text-transform:uppercase;
            letter-spacing:.6px; }
  .kpi .v { font-size:clamp(1.25rem,4vw,1.7rem); font-weight:700;
            font-variant-numeric:tabular-nums; margin-top:2px; }
  .kpi .u { color:var(--mut); font-size:.72rem; }
  .panel-grid { display:grid; gap:12px;
                grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr)); }
  .card { background:var(--card); border-radius:12px; padding:12px 14px 6px;
          min-width:0; }
  .card .head { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
  .card h2 { font-size:.92rem; font-weight:600; }
  .chip { font-size:.62rem; font-weight:700; letter-spacing:.5px; padding:2px 8px;
          border-radius:999px; text-transform:uppercase; }
  .chip.real { background:rgba(16,185,129,.15); color:#6EE7B7; }
  .chip.demo { background:rgba(245,158,11,.15); color:#FCD34D; }
  .chip.vacio { background:rgba(100,116,139,.2); color:var(--mut); }
  .motivo { color:var(--mut); font-size:.78rem; padding:8px 4px 14px; }
  .chart { width:100%; height:300px; }
  footer { color:var(--mut); font-size:.78rem; margin-top:clamp(14px,3vw,22px);
           padding-top:12px; border-top:1px solid var(--grid); }
  footer code { background:var(--card2); border-radius:5px; padding:1px 6px;
                font-size:.92em; color:#CBD5E1; word-break:break-all; }
  @media (max-width:640px){ .chart{height:250px;} .kpi{padding:10px 12px;} }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>CrazyPP · Telemetría <small>GameAnalytics</small></h1>
    <span class="meta" id="m_rango"></span>
    <span class="meta" id="m_gen"></span>
  </header>
  <div id="banner" class="banner"></div>
  <div class="kpis" id="kpis"></div>
  <div class="panel-grid">
    <div class="card" id="card_c_usuarios"><div class="head"><h2>Usuarios por día</h2><span class="chip" data-chip="c_usuarios"></span></div><div class="motivo" data-motivo="c_usuarios" hidden></div><div class="chart" id="c_usuarios"></div></div>
    <div class="card" id="card_c_sesiones"><div class="head"><h2>Sesiones por día</h2><span class="chip" data-chip="c_sesiones"></span></div><div class="motivo" data-motivo="c_sesiones" hidden></div><div class="chart" id="c_sesiones"></div></div>
    <div class="card" id="card_c_duracion"><div class="head"><h2>Juego por usuario activo (min/día)</h2><span class="chip" data-chip="c_duracion"></span></div><div class="motivo" data-motivo="c_duracion" hidden></div><div class="chart" id="c_duracion"></div></div>
    <div class="card" id="card_c_eventos"><div class="head"><h2>Eventos GA por categoría</h2><span class="chip" data-chip="c_eventos"></span></div><div class="motivo" data-motivo="c_eventos" hidden></div><div class="chart" id="c_eventos"></div></div>
    <div class="card" id="card_c_errores"><div class="head"><h2>Errores por día</h2><span class="chip" data-chip="c_errores"></span></div><div class="motivo" data-motivo="c_errores" hidden></div><div class="chart" id="c_errores"></div></div>
    <div class="card" id="card_c_plataforma"><div class="head"><h2>Sesiones por plataforma (custom 01)</h2><span class="chip" data-chip="c_plataforma"></span></div><div class="motivo" data-motivo="c_plataforma" hidden></div><div class="chart" id="c_plataforma"></div></div>
    <div class="card" id="card_c_retencion"><div class="head"><h2>Retención clásica</h2><span class="chip" data-chip="c_retencion"></span></div><div class="motivo" data-motivo="c_retencion" hidden></div><div class="chart" id="c_retencion"></div></div>
  </div>
  <footer id="pie"></footer>
</div>
<script>@@ECHARTS@@</script>
<script>
const D = @@DATA@@;
const T = { bg:'transparent', text:'#F1F5F9', sub:'#94A3B8', mut:'#64748B',
            axis:'#334155', grid:'#1E293B',
            colors:['#3B82F6','#06B6D4','#8B5CF6','#F59E0B','#EF4444','#10B981'] };
const fmtFecha = s => (typeof s === 'string' && s)
  ? s.slice(5).replace('-','/') : s;
const diaTxt = D.dias.map(fmtFecha);

function chipRender(){
  document.getElementById('m_rango').textContent = '· ' + D.meta.rango + ' ·';
  document.getElementById('m_gen').textContent = 'generado ' + D.meta.generado;
  const b = document.getElementById('banner');
  b.className = 'banner ' + (D.meta.modo==='real'?'real':'demo');
  b.innerHTML = D.meta.modo==='real'
    ? '<b>Datos reales</b> de GameAnalytics (Metrics API) · games: ' + D.meta.games.join(', ')
    : '<b>MUESTRA (DEMO)</b> — series sintéticas de validación, no jugadores reales. Para datos reales: genera la clave en GameAnalytics → Settings → Organization settings → API keys y ejecuta el generador con GA_API_KEY.';
  document.querySelectorAll('[data-chip]').forEach(el => {
    const e = (D.estados||{})[el.dataset.chip] || {};
    el.textContent = e.chip || 'SIN DATOS';
    el.classList.add(e.chip==='REAL'?'real':e.chip==='DEMO'?'demo':'vacio');
  });
  document.querySelectorAll('[data-motivo]').forEach(el => {
    const e = (D.estados||{})[el.dataset.motivo] || {};
    if (e.motivo){ el.hidden=false; el.textContent='ⓘ ' + e.motivo; }
  });
  const kpis = document.getElementById('kpis');
  kpis.innerHTML = D.kpis.map(k =>
    '<div class="kpi"><div class="t">'+k.t+'</div><div class="v">'+
    (k.v===null||k.v===undefined?'—':k.v.toLocaleString('es-ES'))+'</div><div class="u">'+k.u+'</div></div>').join('');
  const avisos = (D.meta.avisos||[]).filter(a=>D.meta.modo==='real');
  document.getElementById('pie').innerHTML =
    'Fuente: ' + (D.meta.modo==='real' ? 'Metrics API de GameAnalytics (Pipeline IQ), host metrics.gameanalytics.com'
                                       : 'generador local <code>scripts/ga_dashboard.py</code> en modo DEMO') +
    ' · Ventana: ' + D.meta.rango +
    ' · Actualizar: <code>GA_API_KEY=&lt;clave&gt; python3 scripts/ga_dashboard.py</code>' +
    (avisos.length ? '<br>Consultas rechazadas por la API: ' + avisos.join(' · ') : '') +
    '<br>Privacidad: GA recibe v/sid/plat y campos de evento; el identificador anónimo y el nombre nunca salen del juego (c00_pre_three.js).';
}

function mk(id, opt){
  const el = document.getElementById(id);
  if (!el) return null;
  const c = echarts.init(el, null, {renderer:'canvas'});
  c.setOption(opt);
  return c;
}
const eje = () => ({ axisLine:{lineStyle:{color:T.axis,width:.8}}, axisTick:{show:false},
  splitLine:{lineStyle:{color:T.grid,width:.5}},
  axisLabel:{color:T.sub,fontSize:10,formatter:v=>fmtFecha(v)} });
const tt = { trigger:'axis', backgroundColor:'#1E293B', borderColor:'#475569',
             borderWidth:1, textStyle:{color:'#F1F5F9',fontSize:12} };
const ley = extra => Object.assign({ right:8, top:0, textStyle:{color:T.sub,fontSize:10},
  itemWidth:14, itemHeight:8, icon:'roundRect' }, extra||{});

function dibujar(){
  const charts = [];
  // usuarios
  if ((D.dau||[]).some(v=>v!=null)) charts.push(mk('c_usuarios', {
    color:T.colors, tooltip:tt, legend:ley(),
    grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,boundaryGap:false,...eje()},
    yAxis:{type:'value',...eje(),splitLine:{lineStyle:{color:T.grid,width:.5}}},
    series:[
      {name:'DAU',type:'line',data:D.dau,smooth:true,symbol:'none',
       lineStyle:{width:2.5},areaStyle:{color:'rgba(59,130,246,.10)'}},
      {name:'Nuevos',type:'line',data:D.nuevos,smooth:true,symbol:'none',
       lineStyle:{width:1.8}},
      {name:'Recurrentes',type:'line',data:D.recurrentes,smooth:true,symbol:'none',
       lineStyle:{width:1.8,type:'dashed'}}]}));
  // sesiones
  if ((D.sesiones||[]).some(v=>v!=null)) charts.push(mk('c_sesiones', {
    color:T.colors, tooltip:tt,
    grid:{left:8,right:16,top:18,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,...eje()},
    yAxis:{type:'value',...eje()},
    series:[{name:'Sesiones',type:'bar',data:D.sesiones,itemStyle:{
      color:'#3B82F6',borderRadius:[4,4,0,0]},barMaxWidth:18}]}));
  // duración
  if ((D.dur_media||[]).some(v=>v!=null)) charts.push(mk('c_duracion', {
    color:T.colors, tooltip:tt,
    grid:{left:8,right:16,top:18,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,boundaryGap:false,...eje()},
    yAxis:{type:'value',...eje()},
    series:[{name:'min/día',type:'line',data:D.dur_media,smooth:true,symbol:'none',
      lineStyle:{width:2.5,color:'#06B6D4'},
      areaStyle:{color:'rgba(6,182,212,.10)'}}]}));
  // eventos por categoría (apilado)
  const cats = Object.entries(D.eventos_cat||{}).filter(([,v])=>(v||[]).some(x=>x>0));
  if (cats.length) charts.push(mk('c_eventos', {
    color:T.colors, tooltip:Object.assign({trigger:'axis'},tt),
    legend:ley(), grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,...eje()},
    yAxis:{type:'value',...eje()},
    series:cats.map(([c,v])=>({name:c,type:'bar',stack:'ev',data:v,
      barMaxWidth:18,itemStyle:{borderRadius:c==='monetization'?[4,4,0,0]:0}}))}));
  // errores
  const errn = (D.errores&&D.errores.nombres)||[];
  if (errn.length) charts.push(mk('c_errores', {
    color:T.colors, tooltip:tt, legend:ley(),
    grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,...eje()},
    yAxis:{type:'value',minInterval:1,...eje()},
    series:errn.map(n=>({name:n,type:'line',data:(D.errores.series||{})[n],
      smooth:true,symbol:'circle',symbolSize:5,lineStyle:{width:1.8}}))}));
  // plataforma (pastel)
  if ((D.plataforma||[]).length) charts.push(mk('c_plataforma', {
    color:T.colors, tooltip:{trigger:'item',backgroundColor:'#1E293B',
      borderColor:'#475569',textStyle:{color:'#F1F5F9',fontSize:12}},
    legend:ley({bottom:0,left:'center',right:null,top:null}),
    series:[{type:'pie',center:['50%','44%'],radius:['32%','55%'],
      data:D.plataforma,label:{color:T.sub,fontSize:11,formatter:'{b}\n{d}%'},
      itemStyle:{borderColor:'#16203A',borderWidth:2}}]}));
  // retención
  if (D.retencion) charts.push(mk('c_retencion', {
    color:T.colors, tooltip:{trigger:'item',backgroundColor:'#1E293B',
      borderColor:'#475569',textStyle:{color:'#F1F5F9',fontSize:12}},
    grid:{left:8,right:16,top:18,bottom:0,containLabel:true},
    xAxis:{type:'category',data:Object.keys(D.retencion),...eje()},
    yAxis:{type:'value',max:100,...eje(),axisLabel:{...eje().axisLabel,formatter:'{value}%'}},
    series:[{name:'Retención',type:'bar',data:Object.values(D.retencion),
      barMaxWidth:44,itemStyle:{color:'#3B82F6',borderRadius:[4,4,0,0]},
      label:{show:true,position:'top',color:T.sub,fontSize:11,
             formatter:'{c}%'}}]}));
  window.addEventListener('resize', () => charts.forEach(c=>c&&c.resize()));
}

chipRender();
if (window.echarts) dibujar();
else document.getElementById('pie').innerHTML =
  'No se pudo cargar ECharts: el fichero está incompleto. Regenera con scripts/ga_dashboard.py.';
</script>
</body>
</html>
'''


# ─────────────────────────── montaje y escritura ───────────────────────

def main():
    hoy = dt.date.today()
    modo = 'real' if os.environ.get('GA_API_KEY', '').strip() else 'demo'
    if modo == 'real':
        data, avisos = datos_reales(hoy)
        if data is None:
            modo, avisos = 'demo', []
    if modo == 'demo':
        data, avisos = datos_demo(hoy)
    payload = forma(data, avisos, modo, hoy)

    plantilla = TEMPLATE
    plantilla = plantilla.replace('@@ECHARTS@@', open(ECHARTS, encoding='utf-8').read())
    plantilla = plantilla.replace('@@DATA@@', json.dumps(payload, ensure_ascii=False))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(plantilla)
    kb = os.path.getsize(OUT) // 1024
    print(f'✓ {OUT} ({kb} KB · modo {modo.upper()})')
    if avisos:
        print('  avisos:')
        for a in avisos:
            print(f'  · {a}')
    if modo == 'demo':
        print('  PARA DATOS REALES: crea la clave de organización en '
              'GameAnalytics → Settings → Organization settings → API keys y '
              'ejecuta: GA_API_KEY=<clave> python3 scripts/ga_dashboard.py')


if __name__ == '__main__':
    main()
