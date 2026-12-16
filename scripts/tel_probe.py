"""Sonda end-to-end del Telémetro: arranca asumiendo el servicio en :3007
(con claves de prueba tel_w / tel_r), siembra ~30 días de eventos sintéticos
y verifica TODOS los tipos de consulta. Sale 0 si todo pasa.
"""
import json
import random
import sys
import urllib.request
import urllib.error

BASE = 'http://localhost:3007'
W, R = 'tel_w', 'tel_r'
errores = []


def llama(metodo, ruta, cuerpo=None, clave=W):
    req = urllib.request.Request(
        BASE + ruta, method=metodo,
        headers={'Content-Type': 'application/json',
                 'X-TEL-Clave': clave})
    data = json.dumps(cuerpo).encode() if cuerpo is not None else None
    try:
        with urllib.request.urlopen(req, data=data, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or '{}')


def check(nombre, cond, detalle=''):
    print(('  ✓ ' if cond else '  ✗ ') + nombre + (f' · {detalle}' if detalle else ''))
    if not cond:
        errores.append(nombre)


import datetime as dt
hoy = dt.date(2026, 12, 13)
rng = random.Random(42)
lote = []
sids_primero = {}
for d in range(30):
    dia = hoy - dt.timedelta(days=29 - d)
    n_ses = max(3, round(8 + d * 0.15 + rng.uniform(-2, 2)))
    for s in range(n_ses):
        # 30% de sesiones reutilizan un sid de un día anterior (retorno)
        if d > 2 and rng.random() < 0.30:
            d0 = rng.randint(0, d - 1)
            sid = f's{d0}-{s % max(3, round(8 + d0 * 0.15))}'
        else:
            sid = f's{d}-{s}'
        base_ts = int(dt.datetime(dia.year, dia.month, dia.day,
                                  rng.randint(9, 22)).timestamp() * 1000)
        plat = 'xr' if rng.random() < 0.4 else '2d'
        if sid not in sids_primero:
            sids_primero[sid] = dia
        lote.append({'ts': base_ts, 'sid': sid, 'plat': plat,
                     'ver': '3.11.73-FX9', 'cat': 'ciclo', 'ev': 'boot'})
        lote.append({'ts': base_ts + 4000, 'sid': sid, 'plat': plat,
                     'ver': '3.11.73-FX9', 'cat': 'vr', 'ev': 'vr_start'})
        lote.append({'ts': base_ts + rng.randint(600000, 2400000),
                     'sid': sid, 'plat': plat, 'ver': '3.11.73-FX9',
                     'cat': 'vr', 'ev': 'vr_end',
                     'val': round(rng.uniform(14, 38), 1)})
        if rng.random() < 0.7:
            lote.append({'ts': base_ts + 90000, 'sid': sid, 'plat': plat,
                         'ver': '3.11.73-FX9', 'cat': 'match',
                         'ev': 'resultado'})
        if rng.random() < 0.12:
            lote.append({'ts': base_ts + 60000, 'sid': sid, 'plat': plat,
                         'ver': '3.11.73-FX9', 'cat': 'error',
                         'ev': rng.choice(['js_error', 'freeze_report',
                                           'xr_error', 'voz_fallo']),
                         'props': {'motivo': 'prueba'}})

print('== auth ==')
st, r = llama('POST', '/eventos', {'clave': 'mala', 'lote': lote[:1]}, clave='mala')
check('clave de escritura inválida → 401', st == 401, f'HTTP {st}')
st, r = llama('GET', '/api/consulta?tipo=dau', None, clave='mala')
check('clave de lectura inválida → 401', st == 401, f'HTTP {st}')

print('== ingesta ==')
st, r = llama('POST', '/eventos', {'clave': W, 'lote': []})
check('lote vacío → 400', st == 400, f'HTTP {st}')
aceptados = 0
for i in range(0, len(lote), 100):
    st, r = llama('POST', '/eventos', {'clave': W, 'lote': lote[i:i + 100]})
    if st == 200 and r.get('ok'):
        aceptados += r.get('aceptados', 0)
check(f'lote {len(lote)} eventos aceptado', aceptados == len(lote),
      f'aceptados={aceptados}')

print('== consultas ==')
st, r = llama('GET', '/api/health', None, clave=R)
check('health', st == 200 and r.get('eventos', 0) >= len(lote),
      f'eventos={r.get("eventos")} ultimo={r.get("ultimo")}')
esperados = {'dau': 30, 'nuevos': 30, 'sesiones': 30, 'duracion': 30,
             'eventos': 30}
for tipo, min_dias in esperados.items():
    st, r = llama('GET', f'/api/consulta?tipo={tipo}&dias=30'
                  + ('&ev=vr_end' if tipo == 'duracion' else ''), None, clave=R)
    serie = r.get('resultado', []) if isinstance(r.get('resultado'), list) else []
    check(tipo, st == 200 and len(serie) >= min_dias - 2,
          f'{len(serie)} días · último={serie[-1] if serie else None}')
for tipo in ['eventos_cat', 'plataformas']:
    st, r = llama('GET', f'/api/consulta?tipo={tipo}&dias=30', None, clave=R)
    check(tipo, st == 200 and len(r.get('resultado', [])) >= 2,
          str(r.get('resultado'))[:120])
st, r = llama('GET', '/api/consulta?tipo=errores&dias=30', None, clave=R)
res = r.get('resultado', [])
evs_err = sorted({f['ev'] for f in res})
check('errores', st == 200 and len(evs_err) >= 3, f'evs={evs_err}')
st, r = llama('GET', '/api/consulta?tipo=retencion&dias=30', None, clave=R)
check('retención', st == 200 and 'D1' in r.get('resultado', {}),
      str(r.get('resultado')))
st, r = llama('GET', '/api/consulta?tipo=top_eventos&dias=30', None, clave=R)
check('top_eventos', st == 200 and len(r.get('resultado', [])) >= 5,
      f'{len(r.get("resultado", []))} filas')
st, r = llama('GET', '/api/consulta?tipo=inventado', None, clave=R)
check('tipo desconocido → 400', st == 400, f'HTTP {st}')

print('== perfiles (fase 285) ==')
import time
ahora = int(time.time() * 1000)
pid = 'probe-jugador-1'
sid_id = 'probe-ses-' + str(ahora % 100000)
lote_id = [
    {'ts': ahora, 'sid': sid_id, 'plat': 'xr', 'ver': 'X',
     'cat': 'ciclo', 'ev': 'boot'},
    {'ts': ahora + 1000, 'sid': sid_id, 'plat': 'xr', 'ver': 'X',
     'cat': 'eco', 'ev': 'eco', 'parte': 'fin', 'val': 120,
     'props': {'moneda': 'ficha', 'accion': 'fin'}},
    {'ts': ahora + 2000, 'sid': sid_id, 'plat': 'xr', 'ver': 'X',
     'cat': 'eco', 'ev': 'eco', 'parte': 'compra', 'val': 50,
     'props': {'moneda': 'ficha', 'accion': 'compra'}},
    {'ts': ahora + 3000, 'sid': sid_id, 'plat': 'xr', 'ver': 'X',
     'cat': 'champ', 'ev': 'champ_rank', 'parte': 'campeonato-orbital',
     'val': 3, 'props': {'pos': 3}},
    {'ts': ahora + 4000, 'sid': sid_id, 'plat': 'xr', 'ver': 'X',
     'cat': 'ciclo', 'ev': 'latido', 'props': {'fps': 90}},
]
st, r = llama('POST', '/eventos', {'clave': W, 'pid': pid,
             'nombre': 'Probe1', 'pais': 'ES', 'lote': lote_id})
check('lote con identidad aceptado', st == 200 and r.get('ok'), f'HTTP {st}')
st, r = llama('GET', f'/api/jugador?pid={pid}', None, clave=R)
res = r.get('resultado') or {}
check('perfil /api/jugador', st == 200 and
      (res.get('jugador') or {}).get('pid') == pid, f'HTTP {st}')
eco = res.get('eco') or []
check('eco agregado por moneda+acción',
      any(e['moneda'] == 'ficha' and e['accion'] == 'fin' for e in eco),
      str(eco)[:110])
check('champ_rank en el perfil', len(res.get('champ') or []) >= 1)
check('sesiones del perfil', len(res.get('sesiones') or []) >= 1)
st, r = llama('GET', '/api/jugadores', None, clave=R)
fila = next((f for f in r.get('resultado', []) if f['pid'] == pid), None)
check('/api/jugadores lista al probe',
      fila is not None and fila['nombre'] == 'Probe1' and
      fila['pais'] == 'ES' and fila['sesiones'] >= 1, str(fila)[:140])
st, r = llama('GET', '/api/sesiones', None, clave=R)
sfila = next((f for f in r.get('resultado', []) if f['sid'] == sid_id), None)
check('/api/sesiones con identidad+ip_red',
      sfila is not None and sfila['pid'] == pid and
      sfila['pais'] == 'ES' and bool(sfila['ip_red']), str(sfila)[:170])
st, r = llama('GET', '/api/en_linea?seg=300', None, clave=R)
check('/api/en_linea ve la sesión probe',
      any(f['sid'] == sid_id for f in r.get('resultado', [])),
      f"total={r.get('total')}")
st, r = llama('GET',
              '/api/sql?q=SELECT%20COUNT(*)%20AS%20n%20FROM%20jugadores',
              None, clave=R)
check('/api/sql SELECT', st == 200 and r.get('filas') and
      r['filas'][0]['n'] >= 1, str(r.get('filas'))[:70])
st, r = llama('GET', '/api/sql?q=DELETE%20FROM%20jugadores', None, clave=R)
check('/api/sql rechaza no-SELECT', st == 400, f'HTTP {st}')
st, r = llama('GET', '/api/jugador?pid=desconocido', None, clave=R)
check('pid desconocido → 404', st == 404, f'HTTP {st}')

print()
if errores:
    print(f'✗ FALLA: {len(errores)} — {errores}')
    sys.exit(1)
print('✓ Telémetro: sonda completa en verde')
