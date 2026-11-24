# Run in an Administrator PowerShell to install FrameCastTransmit.prm into Premiere Pro
$ErrorActionPreference = "Stop"

$source = Join-Path $PSScriptRoot "transmit-plugin\build\FrameCastTransmit.prm"
$destDir = "C:\Program Files\Adobe\Common\Plug-ins\7.0\MediaCore"

if (-not (Test-Path $source)) {
  Write-Error "FrameCastTransmit.prm not found at $source. Build transmit-plugin first."
}

New-Item -ItemType Directory -Path $destDir -Force | Out-Null
Copy-Item -Path $source -Destination (Join-Path $destDir "FrameCastTransmit.prm") -Force

Write-Host "Installed FrameCastTransmit.prm to $destDir" -ForegroundColor Green
Write-Host "Restart Adobe Premiere Pro 2025, then enable 'FrameCast' under Edit -> Preferences -> Playback -> Video Device." -ForegroundColor Cyan
