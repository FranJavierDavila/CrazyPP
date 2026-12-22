#!/usr/bin/env bash
# Despliegue nativo para Debian 12 (Podman 4.3 — SIN Quadlets) + MyVestaCP
# Soporta ejecución tanto como root (systemd del sistema) como usuario sin privilegios (systemd --user).
# Uso:
#   bash /srv/crazypp/deploy/podman/scripts/deploy-debian12-podman.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PODMAN_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PODMAN_DIR/../.." && pwd)"

if [ "$(id -u)" -eq 0 ]; then
  IS_ROOT=1
  BASE_DIR="/srv/crazypp-data"
  UNIT_DIR="/etc/systemd/system"
  SYSTEMCTL_CMD="systemctl"
else
  IS_ROOT=0
  BASE_DIR="$HOME/crazypp-data"
  UNIT_DIR="$HOME/.config/systemd/user"
  SYSTEMCTL_CMD="systemctl --user"
fi

ENV_DIR="$BASE_DIR/env"
SRV_ENV="$ENV_DIR/server.env"
HUB_ENV="$ENV_DIR/hub.env"

echo "=== 1/6 Preparando directorios persistentes y ficheros .env ($BASE_DIR) ==="
mkdir -p \
  "$UNIT_DIR" \
  "$ENV_DIR" \
  "$BASE_DIR/redis" \
  "$BASE_DIR/hub/replays" \
  "$BASE_DIR/hub/announcement-media" \
  "$BASE_DIR/hub/telemetry"

# Permisos compatibles con el usuario no-root (uid 100/hub) dentro del contenedor Hub
chmod 777 "$BASE_DIR/hub" "$BASE_DIR/hub/replays" "$BASE_DIR/hub/announcement-media" "$BASE_DIR/hub/telemetry"

if [ ! -f "$SRV_ENV" ]; then
  cp "$PODMAN_DIR/.env.example" "$SRV_ENV"
  chmod 600 "$SRV_ENV"
  echo "[NUEVO] Creado $SRV_ENV desde .env.example (revisa PUBLIC_IP y CORS_ORIGIN)."
else
  echo "[OK] Conservando $SRV_ENV existente."
fi

GENERATED_HUB_TOKEN=""
if [ ! -f "$HUB_ENV" ]; then
  ADMIN_TOK="$(openssl rand -hex 32)"
  GAME_SEC="$(openssl rand -hex 32)"
  GENERATED_HUB_TOKEN="$ADMIN_TOK"
  cat > "$HUB_ENV" <<EOF
NODE_ENV=production
PORT=3001
HOSTNAME=0.0.0.0
HUB_ADMIN_TOKEN=${ADMIN_TOK}
GAME_SERVER_SECRET=${GAME_SEC}
NEXT_PUBLIC_HUB_URL=https://crazypp.kendra.es
NEXT_PUBLIC_VR_GAME_URL=https://crazypp.kendra.es/play
NEXT_PUBLIC_GAME_API_URL=https://crazypp.kendra.es/api
GAME_SERVER_METRICS_URL=http://crazypp-server:2567/metrics
HUB_CONTACT_EMAIL=crazypp2026@gmail.com
HUB_NOTIFY_EMAIL=crazypp2026@gmail.com
# Opcional: activar reenvío automático de correos (Beta, Contacto, Moderación) vía Gmail App Password:
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=465
# SMTP_USER=crazypp2026@gmail.com
# SMTP_PASS=xxxx-xxxx-xxxx-xxxx
# SMTP_FROM=CrazyPP Hub <crazypp2026@gmail.com>
EOF
  chmod 600 "$HUB_ENV"
  echo "[NUEVO] Generado $HUB_ENV con secretos aleatorios seguros."
else
  echo "[OK] Conservando $HUB_ENV existente."
fi

echo "=== 2/6 Creando red Podman 'crazypp' (si no existe) ==="
podman network exists crazypp || podman network create crazypp

echo "=== 3/6 Construyendo imágenes (crazypp-server + crazypp-hub) ==="
podman build -f "$PODMAN_DIR/Containerfile" -t localhost/crazypp-server:latest "$REPO_ROOT"
podman build -f "$PODMAN_DIR/hub/Containerfile.hub" -t localhost/crazypp-hub:latest "$REPO_ROOT/hub"

echo "=== 4/6 Levantando contenedores (Podman 4.3 nativo, sin Quadlets) ==="
# Detener unidades previas si ya existían
$SYSTEMCTL_CMD stop container-crazypp-hub.service container-crazypp-server.service container-crazypp-redis.service 2>/dev/null || true

podman run -d --replace \
  --name crazypp-redis \
  --network crazypp \
  -v "$BASE_DIR/redis:/data" \
  docker.io/library/redis:7-alpine \
  redis-server --appendonly yes

podman run -d --replace \
  --name crazypp-server \
  --network crazypp \
  --env-file "$SRV_ENV" \
  -e REDIS_URL=redis://crazypp-redis:6379 \
  -p 127.0.0.1:2567:2567/tcp \
  -p 40000-40100:40000-40100/udp \
  --init \
  --read-only \
  --tmpfs /tmp \
  --security-opt no-new-privileges:true \
  --cap-drop ALL \
  localhost/crazypp-server:latest

podman run -d --replace \
  --name crazypp-hub \
  --network crazypp \
  -e GAME_SERVER_METRICS_URL=http://crazypp-server:2567/metrics \
  --env-file "$HUB_ENV" \
  -p 127.0.0.1:3001:3001/tcp \
  -v "$BASE_DIR/hub:/app/data" \
  --security-opt no-new-privileges:true \
  --cap-drop ALL \
  localhost/crazypp-hub:latest

echo "=== 5/6 Generando unidades systemd clásicas (podman generate systemd) ==="
TMP_UNITS="$(mktemp -d)"
(
  cd "$TMP_UNITS"
  podman generate systemd --new --files --name crazypp-redis
  podman generate systemd --new --files --name crazypp-server
  podman generate systemd --new --files --name crazypp-hub
)
cp "$TMP_UNITS"/container-crazypp-*.service "$UNIT_DIR/"
rm -rf "$TMP_UNITS"

$SYSTEMCTL_CMD daemon-reload
$SYSTEMCTL_CMD enable container-crazypp-redis.service container-crazypp-server.service container-crazypp-hub.service
$SYSTEMCTL_CMD restart container-crazypp-redis.service container-crazypp-server.service container-crazypp-hub.service

echo "=== 6/6 Verificando salud local de ambos servicios ==="
sleep 4
$SYSTEMCTL_CMD is-active container-crazypp-redis.service container-crazypp-server.service container-crazypp-hub.service
curl -sf http://127.0.0.1:2567/readyz && echo " -> Servidor VR v2 (:2567) OK"
curl -sf http://127.0.0.1:3001/api/competitions/overview >/dev/null && echo " -> CrazyPP Hub (:3001) OK"

echo ""
echo "=================================================================="
echo " DESPLIEGUE DEBIAN 12 + PODMAN 4.3 COMPLETADO"
echo "=================================================================="
if [ -n "$GENERATED_HUB_TOKEN" ]; then
  echo " Pasar este HUB_ADMIN_TOKEN por canal privado al propietario:"
  echo "   HUB_ADMIN_TOKEN=$GENERATED_HUB_TOKEN"
fi
if [ "$IS_ROOT" -eq 0 ]; then
  echo " En modo rootless, habilitar persistencia al cerrar SSH:"
  echo "   sudo loginctl enable-linger $USER"
fi
echo " Plantillas Nginx para MyVestaCP en:"
echo "   $PODMAN_DIR/myvestacp/crazypp.tpl"
echo "   $PODMAN_DIR/myvestacp/crazypp.stpl"
