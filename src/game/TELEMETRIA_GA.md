# TELEMETRÍA PROFESIONAL · GAMEANALYTICS (r127 · GA1 · 3.11.51-GA1)

La telemetría analítica de CrazyPP ya NO viaja al worker de Cloudflare (la
cuenta gratuita se agotaba: 1.000 escrituras KV/día, 100.000 peticiones/día).
Desde r127 viaja al **SDK oficial de GameAnalytics v5.1.0** (vendado en
`public/vendor/gameanalytics/`, MIT, sin CDN) y se consulta en SU dashboard
profesional — sin límites de volumen en el plan gratuito de GA.

El puente vive en el módulo de telemetría histórico (`__PP_TELE` en
`src/game/core/c00_pre_three.js`): **la superficie pública no cambió** —
c12, c13, net_engine y el SDK de campeonatos siguen llamando `ev()`, y el
VIGILANTE de bloqueos (c12) suelta por la casa en vez de por sendBeacon.

---

## 1 · ACTIVACIÓN (5 minutos, una vez) — ✅ HECHA en r127 (deploy 3.11.52-GA2)

1. Crea la cuenta en **gameanalytics.com** (plan gratuito, sin límites de
   eventos). — ✅ cuenta y juego `CrazyPP` creados por el dueño.
2. En el panel: **Add Game → plataforma «Other / Web»** → nombre `CrazyPP`. — ✅
3. Copia las dos claves del juego (Settings → **Game Keys**):
   `Game Key` (32 hex) y `Secret Key` (40 hex). — ✅
4. Pégalas en `src/game/04_boot.html`. — ✅ HECHO: el `window.PP_GA` del
   juego lleva las claves del dueño desde r127 (build 3.11.52-GA2); el
   sello de verificación en vivo es que `__PP_TELE.st.ga === 'on'`.
5. Redespliega. — ✅ deploy_pages --push --release --backup (r127).
   El override de QA sigue disponible sin rebuild: en consola del juego,
   `localStorage.setItem('pp_ga_key','…'); localStorage.setItem('pp_ga_secret','…')`
   y recarga.

Sin claves (`PP_GA` vacío) el juego funciona EXACTAMENTE igual: la
telemetría se queda en local (`__PP_TELE.st.ring`, últimos 40 eventos) y
`__PP_TELE.st.ga` vale `'sin-claves'`. Estados posibles: `off` (opt-out
`pp_tele=0`) · `sin-sdk` (fichero del SDK ausente) · `sin-claves` · `on` ·
`error` (con causa en `st.gaErr`).

El primer evento (`crazypp:ciclo:boot:2d`) aparece en el feed de GA en
segundos; sesiones, retención y KPIs se pueblan con las primeras sesiones
reales.

## 2 · QUÉ VIAJA Y CÓMO SE LLAMA (taxonomía)

GA ordena los eventos por jerarquía `crazypp:<categoría>:<evento>[:<variante>]`
y guarda el resto del payload antiguo como **custom fields** de cada evento
(el SDK admite ≤50 campos, string ≤256). El valor numérico cuando tiene
sentido (GA muestra media/min/max/suma):

| Categoría | Evento (id en GA) | Valor | Campos | Notas |
|---|---|---|---|---|
| ciclo | `crazypp:ciclo:boot:2d/xr` | — | — | arranque |
| ciclo | `crazypp:ciclo:boot_xr` | — | — | dispositivo confirma XR inmersivo (r127: evento propio, antes mutación de cola) |
| ciclo | `crazypp:ciclo:page_close` | dur (s) | — | cierre de pestaña |
| ciclo | `crazypp:ciclo:salir_web` | — | — | salida al hall/web |
| vr | `crazypp:vr:vr_start:<mode>` | — | multi | entrada VR (dimensión 01 → `xr`) |
| vr | `crazypp:vr:vr_end` | dur (s) | fps, fpsMin, fpsMax | dimensión 01 → `2d` |
| vr | `crazypp:vr:vr_ping` | fps | dur + perf_tgt, perf_srate, perf_tier, perf_sc, perf_fv, perf_onl | latido cada 5 min en VR |
| vr | `crazypp:vr:gl_lost` | — | n | **ERROR GA (Warning)** |
| vr | `crazypp:vr:gl_rafaga` | n | — | ráfaga de pérdidas |
| vr | `crazypp:vr:gl_autorecarga:<via>` | — | n, i | ctx/watchdog/sessionend |
| vr | `crazypp:vr:gl_restored` | ms | n | restauración del contexto |
| vr | `crazypp:vr:xr_end_tras_gl_lost` | si | n | |
| vr | `crazypp:vr:vr_latido:<estado>` | huecoMedio | — | latido 30 s en XR |
| vr | `crazypp:vr:anim_shield` | — | msg, estado, xr | escudo del bucle |
| match | `crazypp:match:resultado:<ia/p2p/carrera>` | w (0/1) | a, b, bo | **media del valor = % de victorias por modo** |
| match | `crazypp:match:perfil` | el (elo) | w, bs, st, pt, ach | foto de perfil |
| match | `crazypp:match:ai_style:<est>` | — | dif | estilo de la IA |
| match | `crazypp:match:desafio:<go/win/win2/lose>` | — | f, s, r, d | + PROGRESIÓN Start/Complete/Fail |
| match | `crazypp:match:carrera:<reto/win/loss>` | — | div, r, est, promo | + PROGRESIÓN |
| match | `crazypp:match:dobles:start` | — | — | |
| match | `crazypp:match:logro:<k>` / `bola_guard:<k>` | — | — | logros |
| match | `crazypp:match:primer_rally` | lat (s) | dif | latencia del primer rally |
| match | `crazypp:match:tut_end:<done/skip/aJugar>` | — | paso | + PROGRESIÓN `academia` Complete en done |
| pwa | `crazypp:pwa:pwa_standalone/_installed/_prompt:<o>/_manual_hint` | — | — | ciclo PWA |
| net | `crazypp:net:net_match/net_ice/net_qos/ver_mismatch/ver_selfcheck` | — | payload | diagnóstico de red |
| champ | `crazypp:champ:stage:<id>:<n>` | — | — | + PROGRESIÓN Start(id, etapa_n) |
| champ | `crazypp:champ:champion:<id>` | — | — | + PROGRESIÓN Complete(id) |
| champ | `crazypp:champ:champ_rank:<id>` | — | champ, acc… | **ESPEJO** — el envío real va por el worker |

### ERRORES GA (sección Errors del dashboard)

`error`, `js_error`, `js_rejection` y `freeze_report` → severidad **Error**;
`boot_timeout`, `gl_lost`, `storage_lleno` → **Warning**. El mensaje (≤256)
resume; **todo el contexto va en campos**: `msg, ln, src, st (stack ≤256)`,
`gapo, estado, xr, enHall, menu, net, huecos (JSON ≤256)`… Cada bloqueo del
casco llega como error consultable por versión y dispositivo — es el reemplazo
directo del canal sendBeacon del VIGILANTE (los espejos `ppxr_*` en
localStorage se conservan para el visor de recuperación).

### PROGRESIÓN GA (dashboards de completado/embudo)

`stage → Start` · `champion → Complete` · `desafio` y `carrera`
Start/Complete/Fail · `academia` Complete al terminar el tutorial. GA dibuja
solo la tasa de completado por campeonato y por etapa.

### ECONOMÍA GA (resource events)

`cobra()` (c06, el único punto de cobro) emite **Source** de `monedas` y
`xp` con `itemType=accion`, `itemId=<ia/p2p/reto/logro/…>` y el importe
REAL pagado. Configurado en el puente (`configureAvailableResourceCurrencies(['monedas','xp'])`).
El Sink de las compras de la tienda es la ronda posterior.

### Dimensiones y extra

- **Dimensión 01 = plataforma viva** (`2d` / `xr`): los dashboards separan
  escritorio de casco con un clic (`configureAvailableCustomDimensions01(['2d','xr'])`).
- **`configureBuild(VERSION)`**: cada evento lleva el sello del juego
  (filtra por versión en GA sin campos extra).
- **Health event ON** (`enableHealthEvent(true)`): el SDK anota hardware
  (GPU/CPU/resolución/memoria) en los eventos de init/salud — útil para
  relacionar freezes con dispositivos.
- Globales en cada evento: `v` (versión), `sid` (sesión), `plat`.
- **Privacidad**: a GA jamás salen `pid` ni el nombre del jugador (identidad
  sólo para el ranking del worker, donde ya vivían). GA usa su propio id
  anónimo por dispositivo.

## 3 · EL DASHBOARD (lo que el dueño ve)

En **tool.gameanalytics.com**, con el juego seleccionado:

- **Overview / KPIs**: usuarios activos, sesiones, duración, retención D1/D7
  (cohortes automáticas), por día y por versión.
- **Real Time**: el feed vivo — ideal para validar un despliegue (abre el
  juego y mira `boot`/`vr_start` caer en segundos).
- **Errors**: los crashes y, sobre todo, `freeze_report` — segmenta por
  versión (`configureBuild`) y por dimensión 01 (`xr`) para comparar «antes
  y después» de cada fix de la saga del bloqueo; abre un evento y mira los
  campos (`gapo`, `huecos`, `estado`, `net`).
- **Progression**: tasa de completado por campeonato (oeste/magia/locura/
  estacion_orbital/halloween), por etapa y del tutorial.
- **Economy**: flujo de monedas/XP por acción (fuente), balance diario.
- **Explore / widgets personalizados**: crea tarjetas propias — recetas
  recomendadas: ① «fps medio en VR por versión» (`vr_ping` valor medio),
  ② «% victorias por modo» (`resultado:<modo>` media del valor), ③
  «freezes por versión» (Errors filtrado por `freeze_report`), ④
  «conversión del tutorial» (progresión academia), ⑤ «retención de la
  instalación» (cohortes). Cada tarjeta se queda fija en tu dashboard.

## 4 · QA Y VERIFICACIÓN

- **Sonda**: `python3 scripts/probe_ga_r127.py` (25 afirmaciones: SDK
  cargado, puente `on`, mapeo de la taxonomía, champ_rank por el canal
  legado, opt-out, 0 pageerrors con la red de GA bloqueada — hermética).
- **qa_version**: 31/0 tras el bump 3.11.51-GA1 (golden 360506bc…,
  3.097.710 B).
- En vivo: `verify_pages_live.py` sigue limpio — inyecta `pp_tele=0`, y con
  el opt-out el puente no llama a GA (0 peticiones a gameanalytics.com).
- Diagnóstico en consola: `__PP_TELE.st` (estado `ga`, cola legado, anillo
  `ring`, gobernador), `__PP_TELE._ga` (mapeador unitario).

## 5 · QUÉ QUEDA EN CLOUDFLARE (y por qué)

El worker sigue vivo **sólo para las funciones de JUEGO que necesitan
backend de lectura**: rankings mundiales (`champ_rank` → D1), capa social
(presencia/invitas) y **ICE/TURN del multijugador** (net_engine deriva la
base de `PP_TELEMETRY_ENDPOINT` — NO vaciar esa variable). La telemetría
analítica ya no lo toca: el consumo de cuota del plan gratuito cae al
tráfico de rankings (raro) — la causa del agotamiento (lotes cada 30 s por
sesión) desapareció con GA. El panel antiguo `public/telemetria.html` y el
panel dev `src/app/telemetria` quedan como LEGADO (verán cada vez menos
telemetría; el dashboard bueno ahora es GA).

## 6 · MANTENIMIENTO

- Actualizar el SDK: `npm pack gameanalytics` → sustituir
  `public/vendor/gameanalytics/GameAnalytics.min.js` (LEEME.txt en la
  carpeta con la versión vendada).
- Nuevos eventos: basta `__PP_TELE.ev('nombre', {...})` desde cualquier
  módulo — sin registro previo van como `crazypp:game:<nombre>` con todos
  sus campos; añádelos a `GA_CAT`/`gaParte`/`gaValor` en c00 cuando quieras
  una categoría/valor fino.
- Límites del SDK a recordar: campos ≤50/evento, string ≤256, mensaje de
  error ≤256, caché offline 2000 eventos/6 MB (se envía sola en la sesión
  siguiente), lote cada 10 s (`setEventProcessInterval(10)`).
