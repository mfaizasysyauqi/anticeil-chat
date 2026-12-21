param(
  [switch]$SkipPostgres,
  [switch]$BuildRust
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$envFile = Join-Path $root '.env.local'
if (Test-Path $envFile) {
  Write-Host 'Memuat .env.local...' -ForegroundColor Cyan
  Get-Content $envFile | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq '' -or $line.StartsWith('#')) { return }
    $pair = $line -split '=', 2
    if ($pair.Count -eq 2) {
      [Environment]::SetEnvironmentVariable($pair[0].Trim(), $pair[1].Trim(), 'Process')
    }
  }
}

if (-not $SkipPostgres) {
  Write-Host 'Menyalakan Postgres (docker compose)...' -ForegroundColor Cyan
  docker compose -f docker-compose.dev.yml up -d postgres | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Gagal menyalakan Postgres via docker compose.' }
}

$rustBinary = Join-Path $root 'server_rust\target\debug\anticeil-compute.exe'
if ($BuildRust -or -not (Test-Path $rustBinary)) {
  Write-Host 'Building Rust compute worker...' -ForegroundColor Cyan
  cargo build --manifest-path (Join-Path $root 'server_rust\Cargo.toml')
  if ($LASTEXITCODE -ne 0) { throw 'Build Rust gagal.' }
}

$elixirDir = Join-Path $root 'server_elixir'
if (-not (Test-Path (Join-Path $elixirDir 'deps'))) {
  Write-Host 'Mengambil dependency Elixir...' -ForegroundColor Cyan
  Push-Location $elixirDir
  mix deps.get
  Pop-Location
}

$apiCommand = @(
  "`$env:AP_POSTGRES_HOST='localhost'",
  "`$env:AP_POSTGRES_PORT='5433'",
  "`$env:AP_POSTGRES_USERNAME='postgres'",
  "`$env:AP_POSTGRES_PASSWORD='postgres'",
  "`$env:AP_POSTGRES_DATABASE='activepieces'",
  "`$env:PORT='3000'",
  "Set-Location '$elixirDir'",
  "mix phx.server"
) -join '; '

Start-Process powershell -ArgumentList @('-NoExit', '-Command', $apiCommand)
Start-Process powershell -ArgumentList @('-NoExit', '-Command', "Set-Location '$root'; npm run dev")

Write-Host ''
Write-Host 'API : http://localhost:3000' -ForegroundColor Green
Write-Host 'Web : http://localhost:5173' -ForegroundColor Green
Write-Host 'Postgres : localhost:5433 (postgres/postgres, db activepieces)' -ForegroundColor Green
