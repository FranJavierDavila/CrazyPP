# CrazyPP · Telémetro — métricas propias, open source (MIT)

Sistema de telemetría **100% tuyo** para Crazy Ping Pong: sustituye (y
convive con) el canal de GameAnalytics. Sin planes, sin claves de
organización, sin límites de eventos: un colector Bun + SQLite de ~300
líneas auditables que corre en tu máquina igual que `live-service`.

## Piezas

| Pieza | Fichero | Qué es |
|---|---|---|
| Colector | `mini-services/telemetria/index.ts` | HTTP + SQLite (WAL). Recibe lotes del juego y sirve las series del dashboard |
| Puente en el juego | `src/game/core/c00_pre_three.js` (`telArranca`/`telEncola`) | Espejo del embudo `gaSend`/`gaEco`: cada evento va TAMBIÉN a tu colector. Dormido salvo configuración |
| Config del juego | `src/game/04_boot.html` (`window.PP_TEL`) | endpoint + clave (vacío = cero peticiones) |
| Dashboard | `scripts/dashboard_telemetria.py` → `download/dashboard_telemetria.html` | Pinta las series reales del colector (ECharts, responsive, offline) |
| Sonda del colector | `scripts/tel_probe.py` | 14 comprobaciones: auth, ingesta, las 9 consultas |
| Sonda del puente | `scripts/probe_tel_puente.py` | E2E: juego construido → embudo → colector (Δ eventos + 0 pageerrors) |

## Arranque local (2 comandos)

```bash
cd mini-services/telemetria
TEL_CLAVE_ESCRITURA=<clave-w> TEL_CLAVE_LECTURA=<clave-r> bun index.ts   # :3007
python3 scripts/dashboard_telemetria.py   # TEL_URL + TEL_CLAVE para el dashboard
```

## Esquema de datos (tabla `eventos`)

`ts · ts_cli · sid (anónimo por sesión) · plat (2d|xer→xr) · ver · cat · ev · parte · val · props`

Categorías espejo de la taxonomía c00: `ciclo · vr · match · pwa · net ·
champ · game · error · eco`. Sin nombres ni identificadores personales
(misma política de privacidad que GA: el pid y el nombre solo viajan al
ranking social).

## API del colector

| Ruta | Qué |
|---|---|
| `POST /eventos` | `{clave, lote:[≤100 eventos]}` — clave en cuerpo, cabecera `X-TEL-Clave` o query |
| `GET /api/health` | nº de eventos guardados y último día con datos |
| `GET /api/consulta?tipo=…&dias=N` | `dau · nuevos · sesiones · duracion(ev=vr_end) · eventos(cat=/ev=) · eventos_cat · errores · plataformas · retencion · top_eventos` |

Rate limit por IP (240/min) y topes de tamaño ya incluidos.

## Activación en el juego (sin rebuild)

```js
localStorage.setItem('pp_tel_endpoint', 'http://TU-HOST:3007');
localStorage.setItem('pp_tel_clave', '<clave-escritura>');
```

o editando `window.PP_TEL` en `src/game/04_boot.html` antes de construir.
El puente encola en memoria (techo 200), vacía cada 10 s y cierra con
`sendBeacon` al ocultar la página; si el endpoint no responde, el lote se
descarta **sin ruido y sin coste** para el juego.

## API del colector

| Ruta | Qué |
|---|---|
| `POST /eventos` | `{clave, pid?, nombre?, pais?, lote:[≤100]}` — clave en cuerpo, cabecera `X-TEL-Clave` o query |
| `GET /api/health` | eventos/jugadores/sesiones guardados y último día con datos |
| `GET /api/consulta?tipo=…&dias=N` | `dau · nuevos · sesiones · duracion(ev=vr_end) · eventos(cat=/ev=) · eventos_cat · errores · plataformas · retencion · top_eventos` |
| `GET /api/en_linea?seg=120` | sesiones activas ahora (ventana configurable 30-3600 s) |
| `GET /api/jugadores?dias=&orden=` | perfiles agregados (nombre, país, sesiones, eventos, primera/última conexión) |
| `GET /api/jugador?pid=X` | perfil completo: sesiones, monedas (eco agregado por moneda+acción), champ_rank, últimos eventos |
| `GET /api/sesiones?dias=N` | registro de sesiones con duración y red |
| `GET /api/sql?q=SELECT…` | consola de SOLO lectura para el dueño (guard: rechaza todo lo que no sea SELECT, LIMIT automático) |

Rate limit por IP (240/min) y topes de tamaño ya incluidos.

## Perfiles e identidad (fase 285 · TEL2)

Cada lote lleva en el encabezado la identidad MÍNIMA que ya es pública en
el ranking: el **pid anónimo persistente** (`pp_pid`, 16 hex) y el
**nombre elegido por el jugador** (`pp_player_name`, ≤12), más el país del
locale del SO. El colector completa la fila de sesión con la **red
truncada** (/24 v4 · /48 v6 — la IP completa NUNCA se almacena; los logs
de Caddy son otra cosa y los controlas tú). Con cada lote se alimentan:

- `jugadores` — una fila por jugador: primera/última conexión, sesiones,
  eventos, plataforma.
- `sesiones` — una fila por sesión: quién, cuándo, cuánto duró, desde qué
  red.
- **Latido** cada 60 s (solo Telémetro, nunca GA): mantiene el contador
  «en línea ahora» y trae los fps vivos del jugador. Coste: 1 evento/min.

La consola del dueño es **metrics.html** (se despliega junto al juego en
Pages): wizard de conexión, sesiones por día, en línea ahora, jugadores
con perfil completo al clic y consola SQL. La clave de lectura se pega una
vez y vive solo en tu localStorage; `telemetry-config.js` solo guarda el
endpoint.

## Producción (tu máquina, junto a live-service)

1. Servicio permanente: `systemd` o tu supervisor habitual
   (`bun index.ts`, puerto 3007, variables `TEL_*`).
2. Caddy (mismo patrón que peer-server):

```
handle /telemetria/* {
    uri strip_prefix /telemetria
    reverse_proxy localhost:3007
}
```

3. Dashboard: genera el HTML y ábrelo donde quieras; para datos remotos:
   `TEL_URL=https://tu-host/telemetria TEL_CLAVE=<lectura> python3 scripts/dashboard_telemetria.py`
4. Copia de seguridad: el estado entero es `telemetria.db` (un fichero).

## Por qué esta pila y no un SaaS self-host grande

Se evaluaron Aptabase/Countly/PostHog self-host: piden Docker + Postgres o
ClickHouse y un host siempre encendido para un volumen que hoy es trivial.
El Telémetro corre en el mismo Bun que ya usas, se audita entero en una
lectura y no te encierra: si mañana el volumen crece, la tabla `eventos`
se importa a cualquier herramienta seria sin conversión.
