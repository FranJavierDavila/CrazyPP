# CrazyPP Hub · Guía de Despliegue Independiente (Podman + Caddy)

CrazyPP Hub se despliega **de forma totalmente independiente** del motor VR (`public/game.html`, servido en `/play`) y del servidor autoritativo v2 (`CrazyPP/server/`, `:2567`). Actualizar noticias, clubes, torneos o la interfaz del Hub **no requiere desplegar una nueva versión del juego VR**.

---

## 1. Topología de producción (`crazypp.kendra.es`)

| Ruta | Servicio destino | Puerto interno |
| --- | --- | --- |
| `/` (y todas las rutas web/API del Hub) | `crazypp-hub` (Next.js standalone) | `127.0.0.1:3001` |
| `/play` y assets del motor VR | Estáticos de `CrazyPP/public/` | Caddy file_server |
| `/ws` y `/api/v2/*` | Servidor Autoritativo v2 | `127.0.0.1:2567` |

Referencia de enrutado: [`CrazyPP/deploy/podman/Caddyfile.hub.example`](../../deploy/podman/Caddyfile.hub.example).

---

## 2. Variables de entorno (`~/.config/crazypp-hub/hub.env`)

```dotenv
NODE_ENV=production
PORT=3001
HOSTNAME=0.0.0.0

# Secretos obligatorios en producción (generar con openssl rand -hex 32)
HUB_ADMIN_TOKEN=REEMPLAZAR_POR_TOKEN_ADMIN_LARGO
GAME_SERVER_SECRET=REEMPLAZAR_POR_SECRETO_COMPARTIDO_CON_V2

# URLs públicas del ecosistema
NEXT_PUBLIC_HUB_URL=https://crazypp.kendra.es
NEXT_PUBLIC_VR_GAME_URL=https://crazypp.kendra.es/play
NEXT_PUBLIC_GAME_API_URL=https://crazypp.kendra.es/api/v2
```

---

## 3. Construcción y despliegue con Podman Rootless (Quadlet)

Archivos preparados en [`CrazyPP/deploy/podman/hub/`](../../deploy/podman/hub/):
- `Containerfile.hub`: build multi-stage sobre `node:22-alpine`, usuario sin privilegios (`hub`), salida `standalone` optimizada y `HEALTHCHECK` contra `/api/competitions/overview`.
- `crazypp-hub.container`: unidad systemd Quadlet rootless con volumen persistente (`~/crazypp-hub-data:/app/data:Z`), `NoNewPrivileges=true` y `DropCapability=ALL`.

```bash
# 1. Construir imagen desde CrazyPP/hub
cd CrazyPP/hub
podman build -f ../deploy/podman/hub/Containerfile.hub -t localhost/crazypp-hub:latest .

# 2. Instalar Quadlet y arrancar servicio
mkdir -p ~/.config/containers/systemd ~/.config/crazypp-hub ~/crazypp-hub-data/replays
cp ../deploy/podman/hub/crazypp-hub.container ~/.config/containers/systemd/
systemctl --user daemon-reload
systemctl --user enable --now crazypp-hub.service

# 3. Verificar salud
curl -sf http://127.0.0.1:3001/api/competitions/overview | head -c 200
```

---

## 4. Copias de seguridad y recuperación

Todos los repositorios JSON atómicos y blobs gzip de repeticiones residen en el volumen montado `/app/data`:
- `beta-applications.json`
- `hub-auth.json`
- `hub-clubs.json`
- `hub-replays.json` + `replays/*.json.gz`
- `hub-competitions.json`

Backup diario recomendado (sin detener el servicio gracias a las escrituras atómicas por `renameSync`):

```bash
tar -czf ~/backups/crazypp-hub-data-$(date +%F).tar.gz -C ~/crazypp-hub-data .
```

## 5. Ejecución local en Windows / SMB (`Y:\`)

Para evitar errores de `Watchpack` sobre unidades de red SMB:

```powershell
Set-Location Y:\TRABAJOS\IA\CRAZYPP\CrazyPP\hub
node node_modules\next\dist\bin\next build
node scripts\start-hub.mjs
```
