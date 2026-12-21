#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
QUADLET_SRC="$SCRIPT_DIR/../quadlet"
QUADLET_DST="${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd"

mkdir -p "$QUADLET_DST" "$HOME/crazypp/data/redis"

if [ ! -f "$HOME/crazypp/.env" ]; then
  cp "$SCRIPT_DIR/../.env.example" "$HOME/crazypp/.env"
  echo "Copiado $HOME/crazypp/.env (edítalo antes de pasar a producción)"
fi

cp "$QUADLET_SRC"/crazypp.network "$QUADLET_DST"/
cp "$QUADLET_SRC"/crazypp-redis.container "$QUADLET_DST"/
cp "$QUADLET_SRC"/crazypp-server.container "$QUADLET_DST"/

systemctl --user daemon-reload
systemctl --user start crazypp-redis.service crazypp-server.service
systemctl --user status crazypp-server.service --no-pager

echo ""
echo "IMPORTANTE: para persistencia tras cerrar sesión o reiniciar el servidor:"
echo "  sudo loginctl enable-linger $USER"
