<#
.SYNOPSIS
    Launches the Project Sanjeevani demo (plan.md §13/§14, E10-T1): starts the
    API and dashboard, opens the three operator-facing browser windows, and
    prints the two per-scenario engine commands.
.PARAMETER Scenario
    Optional. 1 (city/junction_cam) or 2 (highway/highway_cam). If given, also
    starts the detection engine for that scenario's camera immediately.
.EXAMPLE
    scripts\run_demo.ps1
    scripts\run_demo.ps1 -Scenario 1
#>
param(
    [ValidateSet(1, 2)]
    [int]$Scenario
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$python = "venv\Scripts\python.exe"
$apiBaseUrl = "http://127.0.0.1:8000"

Write-Host "Starting API on port 8000..."
Start-Process -FilePath $python -ArgumentList "-m", "uvicorn", "services.api.main:app", "--port", "8000"

Write-Host "Starting dashboard (vite) on port 5173..."
Start-Process -FilePath "npx" -ArgumentList "vite", "--port", "5173" -WorkingDirectory "apps\dashboard"

Write-Host "Waiting for the API and dashboard to come up..."
Start-Sleep -Seconds 5

$dashboardBase = "http://localhost:5173"
Start-Process "$dashboardBase/control"   # operator console
Start-Process "$dashboardBase/dispatch"  # dispatch map
Start-Process "$dashboardBase/hospital"  # hospital console

Write-Host ""
Write-Host "Engine commands (run each in its own terminal when ready to start a scenario):"
Write-Host "  Scenario 1 (city):    $python -m services.detection.engine --camera configs/cameras/junction_cam.yaml --api-base-url $apiBaseUrl"
Write-Host "  Scenario 2 (highway): $python -m services.detection.engine --camera configs/cameras/highway_cam.yaml --api-base-url $apiBaseUrl"

if ($Scenario) {
    $cameraYaml = if ($Scenario -eq 1) { "configs/cameras/junction_cam.yaml" } else { "configs/cameras/highway_cam.yaml" }
    Write-Host ""
    Write-Host "Launching engine for scenario $Scenario ($cameraYaml)..."
    Start-Process -FilePath $python -ArgumentList "-m", "services.detection.engine", "--camera", $cameraYaml, "--api-base-url", $apiBaseUrl
}
