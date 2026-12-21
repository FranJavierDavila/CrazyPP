#!/usr/bin/env bash
# Despliegue integral en 1 solo comando para CrazyPP (Redis + Servidor VR v2 :2567 + CrazyPP Hub :3001)
# Ejecutar como usuario de servicio (Podman rootless) desde cualquier directorio:
#   bash /srv/crazypp/deploy/podman/scripts/deploy-all.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PODMAN_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PODMAN_DIR/../.." && pwd)"
QUADLET_DST="${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd"
HUB_CFG_DIR="$HOME/.config/crazypp-hub"
HUB_ENV="$HUB_CFG_DIR/hub.env"
SRV_ENV="$HOME/crazypp/.env"

echo "=== 1/5 Preparando directorios persistentes y ficheros .env ==="
mkdir -p \
  "$QUADLET_DST" \
  "$HOME/crazypp/data/redis" \
  "$HOME/crazypp-hub-data/replays" \
  "$HOME/crazypp-hub-data/announcement-media" \
  "$HUB_CFG_DIR"

if [ ! -f "$SRV_ENV" ]; then
  cp "$PODMAN_DIR/.env.example" "$SRV_ENV"
  chmod 600 "$SRV_ENV"
  echo "[NUEVO] Creado $SRV_ENV desde .env.example (revisa PUBLIC_IP y CORS_ORIGIN si procede)."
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
EOF
  chmod 600 "$HUB_ENV"
  echo "[NUEVO] Generado $HUB_ENV con secretos aleatorios seguros."
else
  echo "[OK] Conservando $HUB_ENV existente."
fi

echo "=== 2/5 Construyendo imagen del Servidor Autoritativo VR v2 (:2567) ==="
podman build -f "$PODMAN_DIR/Containerfile" -t localhost/crazypp-server:latest "$REPO_ROOT"

echo "=== 3/5 Construyendo imagen de CrazyPP Hub (:3001) ==="
podman build -f "$PODMAN_DIR/hub/Containerfile.hub" -t localhost/crazypp-hub:latest "$REPO_ROOT/hub"

echo "=== 4/5 Instalando Quadlets y arrancando servicios systemd --user ==="
cp "$PODMAN_DIR/quadlet/crazypp.network" "$QUADLET_DST/"
cp "$PODMAN_DIR/quadlet/crazypp-redis.container" "$QUADLET_DST/"
cp "$PODMAN_DIR/quadlet/crazypp-server.container" "$QUADLET_DST/"
cp "$PODMAN_DIR/hub/crazypp-hub.container" "$QUADLET_DST/"

systemctl --user daemon-reload
systemctl --user restart crazypp-redis.service crazypp-server.service crazypp-hub.service

echo "=== 5/5 Verificando salud local de los servicios ==="
sleep 4
systemctl --user is-active crazypp-redis.service crazypp-server.service crazypp-hub.service
curl -sf http://127.0.0.1:2567/readyz && echo " -> Servidor VR v2 (:2567) OK"
curl -sf http://127.0.0.1:3001/api/competitions/overview >/dev/null && echo " -> CrazyPP Hub (:3001) OK"

echo ""
echo "=================================================================="
echo " DESPLIEGUE COMPLETADO"
echo "=================================================================="
if [ -n "$GENERATED_HUB_TOKEN" ]; then
  echo " Pasar este HUB_ADMIN_TOKEN por canal privado al dueño del proyecto:"
  echo "   HUB_ADMIN_TOKEN=$GENERATED_HUB_TOKEN"
fi
echo " Si es la primera vez, asegúrate de tener linger activo:"
echo "   sudo loginctl enable-linger $USER"
echo " Plantillas de proxy inverso listas en:"
echo "   - Caddy: $PODMAN_DIR/Caddyfile.hub.example"
echo "   - Nginx: $PODMAN_DIR/nginx.hub.example"
