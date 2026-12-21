#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f deploy/podman/.env ]; then
  cp deploy/podman/.env.example deploy/podman/.env
  echo "Creado deploy/podman/.env desde .env.example"
fi

mkdir -p deploy/podman/data/redis

podman build -t crazypp-server:latest -f deploy/podman/Containerfile .
podman-compose -f deploy/podman/podman-compose.yml up -d

echo "Servidor levantado. Verifica con: curl -fsS http://127.0.0.1:2567/healthz"
