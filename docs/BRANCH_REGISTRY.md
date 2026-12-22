# CRAZYPP · Registro y Control de Ramas Git

> **Última auditoría:** 2026-12-22  
> **Responsable de control:** Arquitecto Jefe (Antigravity)  
> **Regla de oro:** Toda tarea nueva (propia o de agentes externos como z.ai) nace desde **`feat/v2-authoritative-server-podman`**.

---

## 1. Estado actual de todas las ramas (Local y `origin`)

| Rama | Commit | Fecha | Estado | Contenido real y regla de uso |
| --- | --- | --- | --- | --- |
| **`production`** | *(alineada con `feat/v2`)* | 2026-12-22 | **PRODUCCIÓN CI/CD (GHCR `:prod`)** | Rama protegida que dispara `.github/workflows/publish-prod.yml` → publica `ghcr.io/franjavierdavila/crazypp-server:prod` y `ghcr.io/franjavierdavila/crazypp-hub:prod` (modelo Pull `podman auto-update`). Solo promociona el propietario / Arquitecto Jefe. |
| **`feat/v2-authoritative-server-podman`** | `4681e14f` *(+ workflow CI)* | 2026-12-22 | **ACTIVA · INTEGRACIÓN (pendiente `push`)** | Rama base de desarrollo e integración: juego `v3.16.0-AUD18` (`PAL1`+`FLU1`+`AI_STYLE`+`SON18`) + Servidor Autoritativo v2 + CrazyPP Hub completo + Telemetría unificada + GitHub Actions GHCR. |
| **`main`** *(local)* | `a50929c8` | 2026-12-14 | **LEGADA · NO FUSIONAR A CIEGAS** | 1 commit delante de `origin/main`. Linaje antiguo `v3.11.76-AV3` (Avatares `AV3` + Telémetro `TEL1/TEL2`). Diverge `29/201` respecto a `feat/v2` porque `game.html` siguió el linaje `AUD18`. |
| **`origin/main`** | `4f2755df` | 2026-12-14 | **DESACTUALIZADA EN GITHUB** | Congelada en `v3.11.75-TEL2`. |
| **`fase-c-av3-main`** | `a50929c8` | 2026-12-14 | **REDUNDANTE** | Apunta al mismo commit que `main` local (`v3.11.76-AV3`). Candidata a borrar tras archivar `main`. |
| **`pages`** / **`origin/pages`** | `06af2302` / `7a970386` | 2026-12-14 | **LEGADA (GitHub Pages)** | Despliegue estático antiguo (divergida 1/1). Ya sustituido por `crazypp.kendra.es`. |
| **`avt2-fase201`** / **`origin/avt2-fase201`** | `e65f05bc` / `7ec9667d` | 2026-12-09 / 15 | **HISTÓRICA** | Pruebas mocap/SON16 (local 2 commits atrás de `origin`). No usar como base. |
| **`backup/avt2-faseB-ready`** | `600f477d` | 2026-12-14 | **BACKUP LOCAL** | Snapshot de seguridad Fase A+B. Conservar solo como respaldo. |

---

## 2. Acciones recomendadas para el propietario (GitHub)

Ejecutar desde PowerShell en `Y:\TRABAJOS\IA\CRAZYPP\CrazyPP` con tu usuario autenticado en GitHub:

### A. Publicar integración + primera compilación GHCR (`production`)
```powershell
git push -u origin feat/v2-authoritative-server-podman
git push -u origin production
```

> Al hacer `push` a `production`, GitHub Actions compila y publica automáticamente:
> - `ghcr.io/franjavierdavila/crazypp-server:prod`
> - `ghcr.io/franjavierdavila/crazypp-hub:prod`

### B. (Opcional, cuando quieras que `main` sea la rama única oficial)
Archiva la `main` antigua como etiqueta inmutable antes de mover `main` al linaje actual:
```powershell
git tag -a archive/v3.11.76-av3-tel2 a50929c8 -m "Archivo histórico del linaje v3.11.76-AV3 antes de promocionar v2+Hub"
git push origin archive/v3.11.76-av3-tel2
```

---

## 3. Registro de ramas de agentes colaboradores (z.ai / tareas paralelas)

Cada vez que un agente de z.ai abra una rama para un arreglo o mejora, se registra aquí hasta que el Arquitecto Jefe la revisa e integra:

| Rama | Agente | Base | Objetivo | Tests / `tsc` | Estado |
| --- | --- | --- | --- | --- | --- |
| *(sin ramas activas aún)* | — | `feat/v2-authoritative-server-podman` | — | — | — |

---

## 4. Nota sobre archivos locales pendientes de limpieza
- Existen 21 ficheros PNG antiguos (`public/captura-v234-*.png` .. `public/captura-v249-*.png`) eliminados en el working tree desde antes de la integración del Hub. Ningún agente debe incluirlos en commits no relacionados hasta que el propietario decida restaurarlos o confirmar su borrado en un commit dedicado (`chore: limpiar capturas antiguas`).
