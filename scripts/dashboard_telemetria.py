"""dashboard_telemetria.py — genera download/dashboard_telemetria.html.

Lee las series del Telémetro (mini-services/telemetria, REST propio) y pinta
el mismo dashboard oscuro responsive que el de GA, pero sobre DATOS REALES
del servidor propio. Sin servidor no genera nada (nada de datos inventados).

Uso:
    python3 scripts/dashboard_telemetria.py
    TEL_URL=http://mi-servidor:3007 TEL_CLAVE=<clave_lectura> python3 ...
"""
import datetime as dt
import json
import os
import sys
import urllib.request
import urllib.error

BASE = os.environ.get('TEL_URL', 'http://localhost:3007').rstrip('/')
CLAVE = os.environ.get('TEL_CLAVE', 'tel_r')
RAZO = 30
OUT = '/home/z/my-project/download/dashboard_telemetria.html'
ECHARTS = '/home/z/my-project/scripts/tmp_ga/echarts.min.js'


def consulta(tipo, dias=RAZO, extra=''):
    url = f'{BASE}/api/consulta?tipo={tipo}&dias={dias}{extra}'
    req = urllib.request.Request(url, headers={'X-TEL-Clave': CLAVE})
    with urllib.request.urlopen(req, timeout=20) as resp:
        r = json.loads(resp.read().decode())
    if not r.get('ok'):
        raise RuntimeError(f'{tipo}: {r}')
    return r['resultado']


def health():
    req = urllib.request.Request(f'{BASE}/api/health',
                                 headers={'X-TEL-Clave': CLAVE})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode())


def main():
    try:
        sal = health()
    except Exception as e:
        sys.exit(f'✗ Telémetro no accesible en {BASE}: {e}\n'
                 '  arráncalo con: cd mini-services/telemetria && bun start')

    # rejilla de los últimos RAZO días
    hoy = dt.date.today()
    dias = [(hoy - dt.timedelta(days=RAZO - 1 - i)).isoformat()
            for i in range(RAZO)]
    idx = {d: i for i, d in enumerate(dias)}

    def a_serie(filas, campo='valor'):
        s = [None] * RAZO
        for f in filas:
            i = idx.get(f['dia'])
            if i is not None:
                s[i] = f[campo]
        return s

    dau = a_serie(consulta('dau'))
    nuevos = a_serie(consulta('nuevos'))
    dur = a_serie(consulta('duracion', extra='&ev=vr_end'))

    # eventos por categoría/día (categorías con algún dato)
    por_cat = {}
    for c in [x['cat'] for x in consulta('eventos_cat')]:
        por_cat[c] = a_serie(consulta('eventos', extra=f'&cat={c}'))
    eventos_total = [sum(x or 0 for x in fila)
                     for fila in zip(*por_cat.values())] if por_cat else []

    # errores por ev/día (cat='error')
    err_series = {}
    for f in consulta('errores'):
        err_series.setdefault(f['ev'], [None] * RAZO)
        i = idx.get(f['dia'])
        if i is not None:
            err_series[f['ev']][i] = f['v']

    plat = consulta('plataformas')
    reten = consulta('retencion')
    top = consulta('top_eventos')

    def media(vals):
        v = [x for x in vals if x is not None]
        return round(sum(v) / len(v), 1) if v else None

    ses_tot = sum(x or 0 for x in dau)
    xr = sum(p['v'] for p in plat if p['plat'] == 'xr')
    plat_tot = sum(p['v'] for p in plat) or 1
    kpis = [
        {'t': 'Sesiones · media 7 días', 'v': media(dau[-7:]), 'u': 'por día'},
        {'t': 'Primeras visitas', 'v': sum(x or 0 for x in nuevos),
         'u': f'{RAZO} días'},
        {'t': 'Sesiones totales', 'v': ses_tot, 'u': f'{RAZO} días'},
        {'t': 'Juego por sesión', 'v': media(dur), 'u': 'min'},
        {'t': 'Eventos guardados', 'v': sal.get('eventos', 0), 'u': 'en la BD'},
        {'t': 'Sesiones XR', 'v': round(xr * 100 / plat_tot, 1), 'u': '% Quest'},
    ]

    data = {
        'meta': {'url': BASE, 'dias': RAZO,
                 'generado': dt.datetime.now().strftime('%Y-%m-%d %H:%M'),
                 'ultimo': sal.get('ultimo'),
                 'abierto': sal.get('abierto', False)},
        'dias': dias, 'dau': dau, 'nuevos': nuevos, 'dur': dur,
        'eventos_cat': por_cat, 'eventos_total': eventos_total,
        'errores': {'nombres': list(err_series), 'series': err_series},
        'plataforma': [{'name': p['plat'], 'value': p['v']} for p in plat],
        'retencion': reten,
        'top': [{'name': f"{t['cat']}:{t['ev']}", 'value': t['v']}
                for t in top[:12]],
        'kpis': kpis,
    }
    template = TEMPLATE.replace('@@ECHARTS@@',
                                open(ECHARTS, encoding='utf-8').read())
    template = template.replace('@@DATA@@', json.dumps(data, ensure_ascii=False))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(template)
    print(f'✓ {OUT} ({os.path.getsize(OUT) // 1024} KB · '
          f'{sal.get("eventos", 0)} eventos en {BASE})')


TEMPLATE = r'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CrazyPP · Telémetro</title>
<style>
  :root { --bg:#0F172A; --card:#16203A; --card2:#1B2747; --txt:#F1F5F9;
          --sub:#94A3B8; --mut:#64748B; --axis:#334155; --grid:#1E293B; }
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
            margin-bottom:clamp(10px,2vw,16px);
            background:rgba(16,185,129,.10); border:1px solid rgba(16,185,129,.4);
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
  .card h2 { font-size:.92rem; font-weight:600; }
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
    <h1>CrazyPP · Telémetro <small>servidor propio</small></h1>
    <span class="meta" id="m_rango"></span>
    <span class="meta" id="m_gen"></span>
  </header>
  <div class="banner" id="banner"></div>
  <div class="kpis" id="kpis"></div>
  <div class="panel-grid">
    <div class="card"><h2>Sesiones y primeras visitas por día</h2><div class="chart" id="c_usuarios"></div></div>
    <div class="card"><h2>Juego por sesión (min · vr_end)</h2><div class="chart" id="c_duracion"></div></div>
    <div class="card"><h2>Eventos por categoría</h2><div class="chart" id="c_eventos"></div></div>
    <div class="card"><h2>Errores por día</h2><div class="chart" id="c_errores"></div></div>
    <div class="card"><h2>Sesiones por plataforma</h2><div class="chart" id="c_plataforma"></div></div>
    <div class="card"><h2>Top eventos (30 días)</h2><div class="chart" id="c_top"></div></div>
    <div class="card"><h2>Retención clásica</h2><div class="chart" id="c_retencion"></div></div>
  </div>
  <footer id="pie"></footer>
</div>
<script>@@ECHARTS@@</script>
<script>
const D = @@DATA@@;
const T = { text:'#F1F5F9', sub:'#94A3B8', mut:'#64748B', axis:'#334155',
            grid:'#1E293B',
            colors:['#3B82F6','#06B6D4','#8B5CF6','#F59E0B','#EF4444','#10B981','#94A3B8','#EC4899'] };
const fmtFecha = s => (typeof s === 'string' && s) ? s.slice(5).replace('-','/') : s;
const eje = () => ({ axisLine:{lineStyle:{color:T.axis,width:.8}}, axisTick:{show:false},
  splitLine:{lineStyle:{color:T.grid,width:.5}},
  axisLabel:{color:T.sub,fontSize:10,formatter:v=>fmtFecha(v)} });
const tt = { trigger:'axis', backgroundColor:'#1E293B', borderColor:'#475569',
             borderWidth:1, textStyle:{color:'#F1F5F9',fontSize:12} };
const ley = extra => Object.assign({ right:8, top:0, textStyle:{color:T.sub,fontSize:10},
  itemWidth:14, itemHeight:8, icon:'roundRect' }, extra||{});
function mk(id, opt){ const el = document.getElementById(id);
  const c = echarts.init(el, null, {renderer:'canvas'}); c.setOption(opt); return c; }

function chipRender(){
  document.getElementById('m_rango').textContent =
    '· últimos ' + D.meta.dias + ' días · último evento ' + (D.meta.ultimo||'—') + ' ·';
  document.getElementById('m_gen').textContent = 'generado ' + D.meta.generado;
  document.getElementById('banner').innerHTML =
    '<b>Datos reales</b> del Telémetro propio (' + D.meta.url + ') · ' +
    (D.meta.abierto ? '⚠ colector en modo ABIERTO (sin claves en el entorno)'
                    : 'colector con claves') + ' · software MIT bajo tu control';
  const kpis = document.getElementById('kpis');
  kpis.innerHTML = D.kpis.map(k =>
    '<div class="kpi"><div class="t">'+k.t+'</div><div class="v">'+
    (k.v===null||k.v===undefined?'—':k.v.toLocaleString('es-ES'))+'</div><div class="u">'+k.u+'</div></div>').join('');
  document.getElementById('pie').innerHTML =
    'Fuente: colector propio <code>mini-services/telemetria</code> (SQLite, MIT) vía REST · ' +
    'Regenerar: <code>TEL_URL=&lt;host&gt;:3007 TEL_CLAVE=&lt;lectura&gt; python3 scripts/dashboard_telemetria.py</code>' +
    '<br>Privacidad: el colector guarda sid anónimo por sesión, plataforma, versión y campos de evento; sin nombres ni identificadores personales.';
}

function dibujar(){
  const charts = [];
  if ((D.dau||[]).some(v=>v!=null)) charts.push(mk('c_usuarios', {
    color:T.colors, tooltip:tt, legend:ley(),
    grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,boundaryGap:false,...eje()},
    yAxis:{type:'value',...eje()},
    series:[
      {name:'Sesiones',type:'line',data:D.dau,smooth:true,symbol:'none',
       lineStyle:{width:2.5},areaStyle:{color:'rgba(59,130,246,.10)'}},
      {name:'Primeras visitas',type:'line',data:D.nuevos,smooth:true,
       symbol:'none',lineStyle:{width:1.8}}]}));
  if ((D.dur||[]).some(v=>v!=null)) charts.push(mk('c_duracion', {
    color:T.colors, tooltip:tt,
    grid:{left:8,right:16,top:18,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,boundaryGap:false,...eje()},
    yAxis:{type:'value',...eje()},
    series:[{name:'min',type:'line',data:D.dur,smooth:true,symbol:'none',
      lineStyle:{width:2.5,color:'#06B6D4'},
      areaStyle:{color:'rgba(6,182,212,.10)'}}]}));
  const cats = Object.entries(D.eventos_cat||{}).filter(([,v])=>(v||[]).some(x=>x>0));
  if (cats.length) charts.push(mk('c_eventos', {
    color:T.colors, tooltip:tt, legend:ley(),
    grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,...eje()},
    yAxis:{type:'value',...eje()},
    series:cats.map(([c,v])=>({name:c,type:'bar',stack:'ev',data:v,barMaxWidth:18}))}));
  const errn = (D.errores&&D.errores.nombres)||[];
  if (errn.length) charts.push(mk('c_errores', {
    color:T.colors, tooltip:tt, legend:ley(),
    grid:{left:8,right:16,top:30,bottom:0,containLabel:true},
    xAxis:{type:'category',data:D.dias,...eje()},
    yAxis:{type:'value',minInterval:1,...eje()},
    series:errn.map(n=>({name:n,type:'line',data:(D.errores.series||{})[n],
      smooth:true,symbol:'circle',symbolSize:5,lineStyle:{width:1.8}}))}));
  if ((D.plataforma||[]).length) charts.push(mk('c_plataforma', {
    color:['#3B82F6','#06B6D4'], tooltip:{trigger:'item',
      backgroundColor:'#1E293B',borderColor:'#475569',
      textStyle:{color:'#F1F5F9',fontSize:12}},
    legend:ley({bottom:0,left:'center',right:null,top:null}),
    series:[{type:'pie',center:['50%','44%'],radius:['32%','55%'],
      data:D.plataforma,label:{color:T.sub,fontSize:11,formatter:'{b}\n{d}%'},
      itemStyle:{borderColor:'#16203A',borderWidth:2}}]}));
  if ((D.top||[]).length) charts.push(mk('c_top', {
    color:T.colors, tooltip:{trigger:'item',backgroundColor:'#1E293B',
      borderColor:'#475569',textStyle:{color:'#F1F5F9',fontSize:12}},
    grid:{left:8,right:60,top:8,bottom:0,containLabel:true},
    xAxis:{type:'value',...eje()},
    yAxis:{type:'category',data:D.top.map(t=>t.name).reverse(),
      axisLine:{lineStyle:{color:T.axis}},axisTick:{show:false},
      axisLabel:{color:T.sub,fontSize:10}},
    series:[{type:'bar',data:D.top.map(t=>t.value).reverse(),
      itemStyle:{color:'#3B82F6',borderRadius:[0,4,4,0]},barMaxWidth:14,
      label:{show:true,position:'right',color:T.sub,fontSize:10}}]}));
  if (D.retencion && Object.keys(D.retencion).length) charts.push(mk('c_retencion', {
    tooltip:{trigger:'item',backgroundColor:'#1E293B',borderColor:'#475569',
      textStyle:{color:'#F1F5F9',fontSize:12}},
    grid:{left:8,right:16,top:18,bottom:0,containLabel:true},
    xAxis:{type:'category',data:Object.keys(D.retencion),...eje()},
    yAxis:{type:'value',max:100,...eje(),
      axisLabel:{...eje().axisLabel,formatter:'{value}%'}},
    series:[{name:'Retención',type:'bar',data:Object.values(D.retencion),
      barMaxWidth:44,itemStyle:{color:'#3B82F6',borderRadius:[4,4,0,0]},
      label:{show:true,position:'top',color:T.sub,fontSize:11,
             formatter:'{c}%'}}]}));
  window.addEventListener('resize', () => charts.forEach(c=>c&&c.resize()));
}

chipRender();
if (window.echarts) dibujar();
</script>
</body>
</html>
'''


if __name__ == '__main__':
    main()
