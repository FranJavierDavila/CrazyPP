# Guía Rápida para Sistemas — Despliegue Unificado CrazyPP (`crazypp.kendra.es`)

Todo está empaquetado para que el despliegue lleve **menos de 5 minutos** en 4 pasos.
Los archivos estáticos del juego VR los sube el propietario directamente a `html_public/play/`.

---

## Paso 1 · Firewall y persistencia (solo la primera vez)

- Abrir al exterior: **`80/tcp`**, **`443/tcp`** y **`40000-40100/udp`** (WebRTC).
- Mantener internos (`127.0.0.1`): `2567` (Servidor VR v2), `3001` (CrazyPP Hub), `6379` (Redis).

```bash
sudo loginctl enable-linger <USUARIO_SERVICIO>
sudo tee /etc/sysctl.d/99-crazypp-udp.conf <<'EOF'
net.core.rmem_max=2500000
net.core.wmem_max=2500000
EOF
sudo sysctl --system
```

---

## Paso 2 · Traer código y ejecutar el script único (`deploy-all.sh`)

```bash
# Clonar (primera vez) o actualizar rama feat/v2-authoritative-server-podman
cd /srv/crazypp && git fetch origin && git checkout feat/v2-authoritative-server-podman && git pull

# Construye imágenes, genera .env con secretos, instala Quadlets, arranca los 3 servicios y pasa healthcheck
bash /srv/crazypp/deploy/podman/scripts/deploy-all.sh
```

> El script genera automáticamente `~/.config/crazypp-hub/hub.env` y muestra por pantalla el **`HUB_ADMIN_TOKEN`** (pásaselo al dueño por canal privado para acceder a `/admin/*`).  
> En `~/crazypp/.env`, verifica `PUBLIC_IP` (IP pública del servidor) y `CORS_ORIGIN=https://crazypp.kendra.es`.

---

## Paso 3 · Aplicar el Proxy Inverso para `crazypp.kendra.es`

Copia la plantilla según el proxy que uses (cambiando solo `/ruta/a/html_public/play` por la ruta real de `html_public/play`):

- **Caddy:** [`deploy/podman/Caddyfile.hub.example`](Caddyfile.hub.example)
- **Nginx:** [`deploy/podman/nginx.hub.example`](nginx.hub.example)

> **Punto clave del enrutado:**  
> - Solo `/ws`, `/healthz`, `/readyz`, `/metrics`, `/api/ice`, `/api/rooms`, `/api/presencia`, `/api/invita` y `/api/tournaments*` van a **`127.0.0.1:2567`**.  
> - `/play/` sirve estáticos desde **`html_public/play/`** (`index game.html`).  
> - **Todo lo demás** (`/`, `/live/broadcast`, `/clubs/*`, `/replays/*`, `/admin/*`, `/api/*` del Hub) va a **`127.0.0.1:3001`** (con `proxy_buffering off` en las rutas SSE `/stream`).

---

## Paso 4 · Comprobación final (30 segundos)

```bash
curl -sf https://crazypp.kendra.es/readyz
curl -I https://crazypp.kendra.es/
curl -I https://crazypp.kendra.es/play/
curl -I https://crazypp.kendra.es/live/broadcast
```

### Backups periódicos recomendados
- Redis: `~/crazypp/data/redis`
- Datos del Hub: `~/crazypp-hub-data`
