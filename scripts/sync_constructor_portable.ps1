param(
  [string]$OutDir = ''
)

$ErrorActionPreference = 'Stop'
$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$pubRoot  = Join-Path $repoRoot 'CrazyPP\public'
if ([string]::IsNullOrWhiteSpace($OutDir)) {
  $OutDir = [System.IO.Path]::GetFullPath((Join-Path $repoRoot '..\Constructor_Avatares_Offline'))
}

$appDir = Join-Path $OutDir 'app'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Item -ItemType Directory -Force -Path $appDir | Out-Null

# Copiar servidor y lanzador autonomo (0 dependencias externas)
Copy-Item (Join-Path $PSScriptRoot 'serve_constructor.ps1') (Join-Path $OutDir 'servidor_offline.ps1') -Force

$bat = @'
@echo off
chcp 65001 >nul
setlocal
title CrazyPP - Constructor Autonomo de Avatares 3D

set "PS_EXE=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS_EXE%" set "PS_EXE=powershell.exe"

"%PS_EXE%" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor_offline.ps1" -Port 8095 -Root "%~dp0app"
if errorlevel 1 (
  echo.
  echo [ERROR] No se pudo iniciar el Constructor Autonomo. Codigo %errorlevel%.
  pause
)
endlocal
'@
[System.IO.File]::WriteAllText((Join-Path $OutDir 'Abrir_Constructor_Avatares.bat'), ($bat -replace "`r?`n", "`r`n"), (New-Object System.Text.UTF8Encoding $false))

# Copiar HTML, modulo AVT2, vendor Three.js completo y assets de avatares/pala/mocap
Copy-Item (Join-Path $pubRoot 'constructor_avatares.html') (Join-Path $appDir 'constructor_avatares.html') -Force

New-Item -ItemType Directory -Force -Path (Join-Path $appDir 'modules') | Out-Null
Copy-Item (Join-Path $pubRoot 'modules\avatar_ik.js') (Join-Path $appDir 'modules\avatar_ik.js') -Force

$vendorDst = Join-Path $appDir 'vendor\three'
if (Test-Path -LiteralPath $vendorDst) { Remove-Item -LiteralPath $vendorDst -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $appDir 'vendor') | Out-Null
Copy-Item (Join-Path $pubRoot 'vendor\three') $vendorDst -Recurse -Force

$palaDst = Join-Path $appDir 'assets\pala'
New-Item -ItemType Directory -Force -Path $palaDst | Out-Null
Copy-Item (Join-Path $pubRoot 'assets\pala\pala.glb') (Join-Path $palaDst 'pala.glb') -Force

$avDst = Join-Path $appDir 'assets\avatares'
if (Test-Path -LiteralPath $avDst) { Remove-Item -LiteralPath $avDst -Recurse -Force }
Copy-Item (Join-Path $pubRoot 'assets\avatares') $avDst -Recurse -Force

Write-Host "PORTABLE_BUNDLE_READY=$OutDir"
Get-ChildItem $OutDir -Recurse -File | Measure-Object -Property Length -Sum | ForEach-Object {
  Write-Host ("FILES=" + $_.Count + " TOTAL_MB=" + [Math]::Round($_.Sum / 1MB, 2))
}
