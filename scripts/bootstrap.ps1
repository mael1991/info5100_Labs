param(
    [switch]$RunSmoke,
    [int]$GatewayTimeoutSeconds = 180,
    [string]$GatewayUrl = ''
)

$ErrorActionPreference = 'Stop'

function Test-DockerReady {
    try {
        docker info | Out-Null
        return $true
    } catch {
        return $false
    }
}

function Try-LaunchDockerDesktop {
    $paths = @(
        'C:\Program Files\Docker\Docker\Docker Desktop.exe',
        'C:\Program Files\Docker\Docker\Docker Desktop Installer.exe'
    )

    foreach ($path in $paths) {
        if (Test-Path $path) {
            Start-Process -FilePath $path | Out-Null
            return $true
        }
    }

    return $false
}

function Test-PortInUse {
    param([int]$Port)

    $listener = $null
    try {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
        $listener.Start()
        $listener.Stop()
        return $false
    } catch {
        if ($listener) {
            $listener.Stop()
        }
        return $true
    }
}

if (-not (Test-DockerReady)) {
    Write-Host 'Docker daemon is not reachable.' -ForegroundColor Yellow
    if (Try-LaunchDockerDesktop) {
        throw 'Docker Desktop launch was attempted. Wait until Docker finishes starting, then rerun this command.'
    }

    throw 'Docker Desktop is not running and could not be auto-launched. Start Docker Desktop manually and rerun.'
}

if (-not $env:MONGO_HOST_PORT) {
    $env:MONGO_HOST_PORT = '27018'
    Write-Host 'Using host port 27018 for MongoDB. Set MONGO_HOST_PORT to override.' -ForegroundColor Yellow
}

if (-not $env:GATEWAY_HOST_PORT) {
    $env:GATEWAY_HOST_PORT = '4100'
    Write-Host 'Using host port 4100 for API Gateway. Set GATEWAY_HOST_PORT to override.' -ForegroundColor Yellow
}

$effectiveGatewayUrl = $GatewayUrl
if ([string]::IsNullOrWhiteSpace($effectiveGatewayUrl)) {
    $gatewayHostPort = $env:GATEWAY_HOST_PORT
    if ([string]::IsNullOrWhiteSpace($gatewayHostPort)) {
        $gatewayHostPort = '4000'
    }

    $effectiveGatewayUrl = "http://localhost:$gatewayHostPort"
}

Write-Host 'Starting container stack...' -ForegroundColor Cyan
docker compose up -d --build

Write-Host 'Checking service status...' -ForegroundColor Cyan
docker compose ps

$deadline = (Get-Date).AddSeconds($GatewayTimeoutSeconds)
$healthy = $false

while ((Get-Date) -lt $deadline) {
    try {
        $health = Invoke-RestMethod -Method Get -Uri "$effectiveGatewayUrl/health" -TimeoutSec 3
        if ($health -and (
            $health.status -eq 'ok' -or
            $health.status -eq 'API Gateway is running'
        )) {
            $healthy = $true
            break
        }
    } catch {
        # ignore while services are still initializing
    }

    Start-Sleep -Seconds 2
}

if (-not $healthy) {
    throw "Gateway did not become healthy at $effectiveGatewayUrl within $GatewayTimeoutSeconds seconds."
}

Write-Host "Gateway is healthy at $effectiveGatewayUrl" -ForegroundColor Green

if ($RunSmoke) {
    Write-Host 'Running smoke e2e test...' -ForegroundColor Cyan
    $env:GATEWAY_URL = $effectiveGatewayUrl
    npm run smoke:e2e
}
