# CRAZYPP · Registro y Control de Ramas Git

> **Última auditoría unificada:** 2026-12-22  
> **Responsable de control:** Arquitecto Jefe (Antigravity)  
> **Arquitectura oficial:** **`main`** (integración única) → **`production`** (despliegue automático GHCR `:prod`) + **`pages`** (CDN estático VR).

---

## 1. Ramas principales activas

| Rama | Estado | Propósito |
| --- | --- | --- |
| **`main`** | **ACTIVA · RAMA BASE ÚNICA** | Integra el juego VR (`3.19.4-FIS4` + workflow FTP `/public_html/play/`), el Servidor Autoritativo v2, el CrazyPP Hub completo (correo, contacto, Live 3D, `/admin/telemetry`), despliegue Debian 12 y CI GHCR. Toda rama nueva (`w/*`, `fix/*`, `feat/*`) parte de aquí. |
| **`production`** | **ACTIVA · PROTEGIDA (CI/CD GHCR)** | Dispara `.github/workflows/publish-prod.yml` → publica `ghcr.io/franjavierdavila/crazypp-server:prod` y `ghcr.io/franjavierdavila/crazypp-hub:prod` para `podman auto-update`. Solo se actualiza desde `main` tras validación. |
| **`pages`** | **AUTOMÁTICA (CDN VR)** | Despliegue estático automático del juego VR (`origin/pages` en `3.19.5-COM1`). No editar manualmente. |
| **`proyecto`** | **ESPEJO AUTOMÁTICO** | Respaldo espejo de `main` usado por los scripts de `Z User`. |
| **`backup/avt2-faseB-ready`** | **BACKUP LOCAL** | Snapshot de seguridad local (no subir ni modificar). |

---

## 2. Ramas de trabajo de agentes colaboradores (`z.ai` / `Z User`)

### Pendientes de revisión / merge hacia `main`
| Rama | Commit | Autor | Contenido | Estado |
| --- | --- | --- | --- | --- |
| `origin/w/estela-cometa` | `4c69d005` | `Z User` | `3.19.5-COM1` (estela cometa, ya verificada en `origin/pages`) | **PR abierto hacia `main`** |

### Ramas `w/*` YA fusionadas en `main` (candidatas a borrado en GitHub)
Las siguientes 11 ramas ya están 100 % integradas en `origin/main` y pueden eliminarse en remoto sin perder historial:
- `w/arbitraje-audit`, `w/avatares-3d`, `w/contacto-rival`, `w/fluidez-plan`, `w/ftp-dir-play`, `w/pizarra-supcad-cierre`, `w/rayos-cartela`, `w/regolden-3191`, `w/superpoderes-caducidad`, `w/webxr-tune`, `w/xr1-sello`
- *(También puede retirarse `feat/v2-authoritative-server-podman` una vez subido `main` y `production`.)*

---

## 3. Comandos rápidos para el propietario (PowerShell en `Y:\TRABAJOS\IA\CRAZYPP\CrazyPP`)

### A. Publicar `main` unificada y promocionar a `production` (dispara GHCR `:prod`)
```powershell
git push origin main
git push origin production
```

### B. (Opcional) Limpiar en GitHub las 11 ramas `w/*` ya fusionadas
```powershell
git push origin --delete w/arbitraje-audit w/avatares-3d w/contacto-rival w/fluidez-plan w/ftp-dir-play w/pizarra-supcad-cierre w/rayos-cartela w/regolden-3191 w/superpoderes-caducidad w/webxr-tune w/xr1-sello
```
