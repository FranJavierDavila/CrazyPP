$ErrorActionPreference = 'Stop'
$RootDir = Resolve-Path (Join-Path $PSScriptRoot '..\..\..')
Set-Location $RootDir

if (-not (Test-Path 'deploy/podman/.env')) {
  Copy-Item 'deploy/podman/.env.example' 'deploy/podman/.env'
  Write-Host 'Creado deploy/podman/.env desde .env.example'
}

New-Item -ItemType Directory -Force -Path 'deploy/podman/data/redis' | Out-Null

podman build -t crazypp-server:latest -f deploy/podman/Containerfile .
podman-compose -f deploy/podman/podman-compose.yml up -d

Write-Host 'Servidor levantado. Verifica con: curl.exe -fsS http://127.0.0.1:2567/healthz'
