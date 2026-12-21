# Despliegue de CrazyPP v2 con Podman (Rootless)

## Desarrollo local
```bash
./deploy/podman/scripts/up-local.sh
# o en Windows PowerShell:
.\deploy\podman\scripts\up-local.ps1
```

## Producción con Quadlets (`systemd --user`)
1. Construye la imagen desde la raíz del repo:
   ```bash
   podman build -t crazypp-server:latest -f deploy/podman/Containerfile .
   ```
2. Instala los Quadlets y arranca los servicios:
   ```bash
   ./deploy/podman/scripts/install-quadlets.sh
   ```
3. Completa los pasos de red, firewall y TLS descritos en [SYSADMIN_HANDOFF.md](SYSADMIN_HANDOFF.md).
