# Renders the lobby map pictures (assets/maps/<id>.png) with headless Microsoft Edge.
# Needs the game server running (Start Server.bat) on http://localhost:8080.
# Usage:  powershell -ExecutionPolicy Bypass -File tools\make-map-thumbs.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root 'assets\maps'
New-Item -ItemType Directory -Force $out | Out-Null
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found' }
$profileDir = Join-Path $env:TEMP 'nr-thumb-profile'
foreach ($id in 'stadium', 'canyon', 'harbor') {
  $file = Join-Path $out "$id.png"
  & $edge --headless=new --disable-gpu-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars `
    --user-data-dir="$profileDir" --window-size=640,360 --force-device-scale-factor=1 --virtual-time-budget=6000 `
    --screenshot="$file" "http://localhost:8080/tools/map-thumb.html?map=$id" | Out-Null
  Start-Sleep -Milliseconds 300
  Write-Output "$id -> $file ($((Get-Item $file).Length) bytes)"
}
