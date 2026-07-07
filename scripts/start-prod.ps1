$ErrorActionPreference = "Stop"

# Avoid broken system/PAC proxy settings that can make pip fail with SSL/ProxyError on local startup.
$env:NO_PROXY = "*"
$env:no_proxy = "*"

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot "backend"
$frontendDir = Join-Path $repoRoot "frontend"

function Ensure-SecretKey {
    $envFile = Join-Path $backendDir ".env"
    $utf8NoBom = New-Object System.Text.UTF8Encoding -ArgumentList $false

    if (Test-Path $envFile) {
        $content = [System.IO.File]::ReadAllText($envFile)
        [System.IO.File]::WriteAllText($envFile, $content, $utf8NoBom)
    }

    if ((Test-Path $envFile) -and (Select-String -LiteralPath $envFile -Pattern "^YUNQUE_SECRET_KEY=" -Quiet)) {
        return
    }

    $secretBytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($secretBytes)
    } finally {
        $rng.Dispose()
    }
    $secret = [Convert]::ToBase64String($secretBytes)
    $prefix = ""
    if ((Test-Path $envFile) -and ((Get-Item -LiteralPath $envFile).Length -gt 0)) {
        $prefix = [Environment]::NewLine
    }
    [System.IO.File]::AppendAllText($envFile, "${prefix}YUNQUE_SECRET_KEY=$secret$([Environment]::NewLine)", $utf8NoBom)
    Write-Host "Generated backend/.env with YUNQUE_SECRET_KEY. Keep this file private and back it up."
}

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

    $systemNpm = Get-Command npm -ErrorAction SilentlyContinue
    if ($systemNpm) {
        return "npm"
    }

    return $null
}

python -m pip install -r (Join-Path $backendDir "requirements.txt")

Ensure-SecretKey

$npmCommand = Resolve-NpmCommand

if ($npmCommand) {
    Push-Location $frontendDir
    try {
        if (-not (Test-Path (Join-Path $frontendDir "node_modules"))) {
            & $npmCommand install
        }
        & $npmCommand run build
    } finally {
        Pop-Location
    }
} else {
    Write-Host "Node.js/npm not found. Skipping frontend build and serving the existing frontend/dist if present."
}

python (Join-Path $backendDir "run.py")
