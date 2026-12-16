"""ga_probe2.py — prueba TODAS las combinaciones de autenticación posibles
con las claves del SDK (leídas de src/game/04_boot.html, jamás impresas)
contra la Metrics API de Pipeline IQ y los hosts legados de consulta.

Objetivo: determinar de forma definitiva si las game key/secret pueden
CONSULTAR datos, o si hace falta la API key de organización.
"""
import base64
import json
import socket
import sys
import urllib.request
import urllib.error

sys.path.insert(0, '/home/z/my-project/scripts')
from ga_probe import claves

KEY, SECRET = claves()
B64 = base64.b64encode(f'{KEY}:{SECRET}'.encode()).decode()
B64S = base64.b64encode(SECRET.encode()).decode()


def intenta(nombre, url, headers, cuerpo=None):
    data = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(url, data=data, headers=headers,
                                 method='POST' if data else 'GET')
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            texto = r.read().decode('utf-8', 'replace')
            print(f'[{nombre}] HTTP {r.status}: {texto[:400]}')
            return True
    except urllib.error.HTTPError as e:
        print(f'[{nombre}] HTTP {e.code}: '
              f'{e.read().decode("utf-8", "replace")[:200]}')
    except Exception as e:
        print(f'[{nombre}] {type(e).__name__}: {e}')
    return False


def dns(host):
    try:
        socket.gethostbyname(host)
        return True
    except OSError:
        return False


def main():
    print('== DNS de hosts candidatos ==')
    hosts = ['metrics.gameanalytics.com', 'query.gameanalytics.com',
             'api.gameanalytics.com', 'data.gameanalytics.com',
             'query-eu.gameanalytics.com']
    vivos = [h for h in hosts if dns(h)]
    for h in hosts:
        print(f'  {h}: {"resuelve" if h in vivos else "NO resuelve"}')

    print('== Metrics API · /metrics/v1/games con claves del SDK ==')
    base = 'https://metrics.gameanalytics.com/metrics/v1/games'
    intenta('X-API-Key: secret', base, {'Accept': 'application/json',
                                        'X-API-Key': SECRET})
    intenta('X-API-Key: gamekey', base, {'Accept': 'application/json',
                                         'X-API-Key': KEY})
    intenta('X-API-Key: b64(key:secret)', base,
            {'Accept': 'application/json', 'X-API-Key': B64})
    intenta('Authorization: Basic b64', base,
            {'Accept': 'application/json', 'Authorization': f'Basic {B64}'})
    intenta('Authorization: Bearer secret', base,
            {'Accept': 'application/json', 'Authorization': f'Bearer {SECRET}'})
    intenta('Authorization: Bearer b64', base,
            {'Accept': 'application/json', 'Authorization': f'Bearer {B64}'})

    print('== Flujo antiguo access_token en hosts que sigan vivos ==')
    for host in vivos:
        if host == 'metrics.gameanalytics.com':
            continue
        url = f'https://{host}/v2/access_token'
        intenta(f'POST {url}', url, {'Authorization': f'Basic {B64}'}, {})

    print('== Conclusión ==')
    print('Si todo lo anterior es 401/403/404, las claves del SDK sólo sirven '
          'para ENVIAR eventos (Collection API) y la consulta exige la API '
          'key de organización (Pipeline IQ).')


if __name__ == '__main__':
    main()
