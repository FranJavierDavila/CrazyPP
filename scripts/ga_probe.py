"""Sonda de la API de datos de GameAnalytics para CrazyPP.

Extrae key/secret de src/game/04_boot.html (window.PP_GA) SIN imprimirlos y
prueba, en orden:
  1. Query API v2 clásica (query.gameanalytics.com) — access_token + query.
  2. Metrics API PipelineIQ (metrics.gameanalytics.com) con X-API-Key.

Imprime solo estados y cuerpos de RESPUESTA (datos, nunca credenciales).
"""
import base64
import json
import re
import sys
import urllib.request
import urllib.error

BOOT = '/home/z/my-project/src/game/04_boot.html'


def claves():
    html = open(BOOT, encoding='utf-8').read()
    key = re.search(r"key\s*:\s*['\"]([0-9a-f]{32})['\"]", html, re.I)
    secret = re.search(r"secret\s*:\s*['\"]([0-9a-f]{40})['\"]", html, re.I)
    if not key or not secret:
        # fallback: dos hex consecutivos en el objeto PP_GA
        m = re.search(r"window\.PP_GA\s*=\s*\{(.{0,600})\}", html, re.S)
        if m:
            hexes = re.findall(r"[0-9a-f]{32,40}", m.group(1), re.I)
            if len(hexes) >= 2:
                return hexes[0], hexes[1]
        sys.exit('✗ claves GA no encontradas en 04_boot.html')
    return key.group(1), secret.group(1)


def post(url, body, headers, etiqueta):
    req = urllib.request.Request(
        url, data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', **headers}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            texto = r.read().decode('utf-8', 'replace')
            print(f'[{etiqueta}] HTTP {r.status}: {texto[:700]}')
            return r.status, texto
    except urllib.error.HTTPError as e:
        texto = e.read().decode('utf-8', 'replace')
        print(f'[{etiqueta}] HTTP {e.code}: {texto[:700]}')
        return e.code, texto
    except Exception as e:
        print(f'[{etiqueta}] ERROR {type(e).__name__}: {e}')
        return 0, ''


def main():
    key, secret = claves()
    print(f'claves OK: key={key[:6]}… · secret=***40-hex*** ({len(key)}/{len(secret)})')

    # 1) Query API v2 clásica
    auth = base64.b64encode(f'{key}:{secret}'.encode()).decode()
    st, cuerpo = post(
        'https://query.gameanalytics.com/v2/access_token',
        {}, {'Authorization': f'Basic {auth}'}, 'v2.access_token')
    token = ''
    if st == 200:
        try:
            token = json.loads(cuerpo).get('authorization', '')
        except Exception:
            pass
    if token:
        cuerpo_q = {
            'meta': {
                'gamekeys': [key],
                'start': '2026-11-13',
                'end': '2026-12-13',
                'interval': 'day',
            },
            'metrics': [
                {'category': 'users', 'metric': 'dau'},
                {'category': 'design', 'metric': 'crazypp:vr:vr_start',
                 'expression': 'count'},
            ],
            'filters': [],
        }
        post('https://query.gameanalytics.com/v2/query', cuerpo_q,
             {'Authorization': f'Bearer {token}'}, 'v2.query')
    else:
        print('→ v2.access_token no dio token; la clásica está retirada o cambia el esquema')

    # 2) Metrics API PipelineIQ con las claves del juego (esperado 401/403)
    post('https://metrics.gameanalytics.com/metrics/v1/metrics/session_length',
         {'interval': '2026-12-06/P7D', 'granularity': 'day',
          'query': {'type': 'timeseries'}, 'games': []},
         {'Accept': 'application/json', 'X-API-Key': secret}, 'metrics_api')


if __name__ == '__main__':
    main()
