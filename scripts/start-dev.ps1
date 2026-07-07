$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot "backend"
$frontendDir = Join-Path $repoRoot "frontend"

function Resolve-NpmCommand {
    $toolsDir = Join-Path $repoRoot ".tools"
    if (Test-Path $toolsDir) {
        $portableNode = Get-ChildItem -Path $toolsDir -Directory -Filter "node-*-win-x64" |
            Sort-Object Name -Descending |
            Select-Object -First 1
        if ($portableNode) {
            $portableNpm = Join-Path $portableNode.FullName "npm.cmd"
            if (Test-Path $portableNpm) {
                $env:PATH = "$($portableNode.FullName);$env:PATH"
                return $portableNpm
            }
        }
    }

    return "npm"
}

$npmCommand = Resolve-NpmCommand
$backendCommand = "Set-Location '$backendDir'; python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
$frontendCommand = "Set-Location '$frontendDir'; & '$npmCommand' run dev -- --host 0.0.0.0"

Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCommand -WorkingDirectory $backendDir
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendCommand -WorkingDirectory $frontendDir
