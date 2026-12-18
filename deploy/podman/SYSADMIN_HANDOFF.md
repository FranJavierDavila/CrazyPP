# Guía de Entrega para Sistemas (`SYSADMIN_HANDOFF.md`)

Este documento detalla todo lo que **no** puede automatizarse desde la carpeta del proyecto y requiere intervención del equipo de Sistemas en el servidor Linux de producción.

---

## 1. Reglas de Firewall

| Protocolo | Puerto(s) | Dirección | Origen | Motivo |
|---|---|---|---|---|
| TCP | `80`, `443` | Entrada | `0.0.0.0/0` | Terminación TLS (`HTTPS`/`WSS`) y renovación ACME |
| UDP | `40000-40100` | Entrada | `0.0.0.0/0` | Canales de datos **WebRTC (`fast`/`rel`)** de baja latencia |
| UDP/TCP | `3478` (opcional) | Entrada | `0.0.0.0/0` | Solo si se despliega servidor **TURN** (coturn) en el mismo host |
| TCP | `5349` (opcional) | Entrada | `0.0.0.0/0` | Solo si se habilita **TURNS** (TURN sobre TLS) |
| TCP | `2567`, `6379` | **Solo loopback (`127.0.0.1`)** | No exponer al exterior | Servidor de juego detrás del proxy y Redis interno |

> Si activas `RTC_UDP_MUX=true`, puedes reducir el rango UDP a un **único puerto** (`RTC_PORT_MIN=40000`).

### Ejemplos de configuración

**UFW:**
```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 40000:40100/udp
```

**firewalld:**
```bash
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --permanent --add-port=40000-40100/udp
sudo firewall-cmd --reload
```

---

## 2. Proxy Inverso con TLS y WebSocket Upgrade

El servidor escucha en `127.0.0.1:2567` en HTTP/WS plano; el proxy inverso aporta TLS (`WSS` y `HTTPS`).
- Ver plantillas listas para copiar:
  - Caddy: [Caddyfile.example](Caddyfile.example)
  - Nginx: [nginx.conf.example](nginx.conf.example) (`proxy_read_timeout 3600s` y `proxy_buffering off` obligatorios en `/ws`).

---

## 3. DNS Recomendado

- Crear registro **`A`** (y `AAAA` si hay IPv6) apuntando `game.<tudominio>` a la IP pública del servidor (TTL recomendado: `300` s).
- Si usas Cloudflare DNS, dejar el proxy naranja **desactivado (DNS-only)** o asegurar WebSocket sin *timeout* corto; WebRTC UDP siempre va directo a la IP pública del servidor.

---

## 4. Persistencia de Contenedores Rootless (`systemd --user`)

Podman rootless cierra los contenedores al terminar la sesión SSH si no se habilita *linger* para el usuario de servicio (ej. `crazypp`):

```bash
sudo loginctl enable-linger crazypp
```

Comprobar después:
```bash
loginctl show-user crazypp -p Linger
# Linger=yes
```

---

## 5. Ajuste de Kernel (Buffers UDP)

Para evitar descartes de paquetes en ráfagas WebRTC de múltiples salas simultáneas:

```bash
sudo tee /etc/sysctl.d/99-crazypp-udp.conf <<'EOF'
net.core.rmem_max=2500000
net.core.wmem_max=2500000
EOF
sudo sysctl --system
```

*(Los puertos `2567` y `40000-40100` son `> 1024`, por lo que no es necesario modificar `net.ipv4.ip_unprivileged_port_start`.)*

---

## 6. Backups y Monitorización

- **Redis:** respaldar periódicamente `~/crazypp/data/redis` (AOF habilitado).
- **Salud y métricas:**
  - Liveness: `GET http://127.0.0.1:2567/healthz`
  - Readiness (incluye Redis): `GET http://127.0.0.1:2567/readyz`
  - Métricas Prometheus: `GET http://127.0.0.1:2567/metrics?format=prom`
- **Configuración en el cliente WebXR:** una vez activo el dominio, configurar `window.PP_GAME_SERVER = 'wss://game.<tudominio>/ws'` en `src/game/04_boot.html` y reconstruir con `python3 scripts/build_game.py --escribir`.
