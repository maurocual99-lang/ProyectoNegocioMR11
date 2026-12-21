# Actualiza el MR11 instalado en ESTA PC con el codigo de esta carpeta.
# No necesita la clave de firma y no publica nada en GitHub.
# Solo reemplaza las pantallas (frontend.exe): no toca el backend ni la base.
param(
    # Carpeta de MR11. Si se omite, se busca donde esta instalado.
    [string]$Destino
)

$ErrorActionPreference = "Stop"

trap {
    Write-Host ""
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

$RepoDir = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $RepoDir "frontend"
$TauriDir = Join-Path $FrontendDir "src-tauri"
$BackendRepo = Join-Path $TauriDir "binaries\mr11-backend-x86_64-pc-windows-msvc.exe"
$ExeNuevo = Join-Path $TauriDir "target\release\frontend.exe"
$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"

function Obtener-Hash([string]$Ruta) {
    return (Get-FileHash -LiteralPath $Ruta -Algorithm SHA256).Hash
}

function Mostrar-Paso([string]$Texto) {
    Write-Host ""
    Write-Host "=== $Texto ===" -ForegroundColor Cyan
}

# ---------- 1. Comprobaciones ----------
Mostrar-Paso "Comprobando"

if (-not $Destino) {
    $Registro = Get-ItemProperty "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MR11" -ErrorAction SilentlyContinue
    if (-not $Registro) {
        throw "MR11 no esta instalado en esta PC. Instalalo primero con el instalador."
    }
    $Destino = $Registro.InstallLocation.Trim('"')
}

$ExeInstalado = Join-Path $Destino "frontend.exe"
$BackendInstalado = Join-Path $Destino "mr11-backend.exe"
foreach ($Ruta in @($ExeInstalado, $BackendInstalado, $BackendRepo)) {
    if (-not (Test-Path -LiteralPath $Ruta)) {
        throw "Falta $Ruta"
    }
}

# Un cambio de backend puede modificar la base: eso va con el instalador,
# que hace un respaldo antes.
$AvisoBackend = "Hay cambios en el backend. Este boton solo actualiza las pantallas: usa el instalador, que respalda la base antes."
if ((Obtener-Hash $BackendRepo) -ne (Obtener-Hash $BackendInstalado)) {
    throw $AvisoBackend
}

$CommitBackend = & git -C $RepoDir log -1 --format=%H -- $BackendRepo
if ($LASTEXITCODE -ne 0 -or -not $CommitBackend) {
    throw "No se pudo consultar el historial de git."
}
& git -C $RepoDir diff --quiet $CommitBackend -- backend/src backend/database backend/package.json
if ($LASTEXITCODE -ne 0) {
    throw $AvisoBackend
}

Write-Host "MR11 instalado en: $Destino"

# ---------- 2. Compilar ----------
$ConfigLocal = Join-Path $env:TEMP "mr11-actualizacion-local.json"
[System.IO.File]::WriteAllText(
    $ConfigLocal,
    '{"bundle":{"createUpdaterArtifacts":false,"resources":["resources/configurar-postgres.ps1"]}}'
)

# Tauri reescribe los fines de linea de Cargo.toml y git lo marca como
# modificado, lo que puede trabar un git pull. Se restaura al terminar.
$CargoToml = Join-Path $TauriDir "Cargo.toml"
$CargoOriginal = [System.IO.File]::ReadAllBytes($CargoToml)
$CargoFecha = (Get-Item -LiteralPath $CargoToml).LastWriteTimeUtc

Push-Location $FrontendDir
try {
    $Lock = Get-Item "package-lock.json"
    $LockInstalado = Get-Item "node_modules\.package-lock.json" -Force -ErrorAction SilentlyContinue
    if (-not $LockInstalado -or $Lock.LastWriteTime -gt $LockInstalado.LastWriteTime) {
        Mostrar-Paso "Instalando dependencias"
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw "No se pudieron instalar las dependencias." }
    }

    Mostrar-Paso "Compilando (la primera vez puede tardar varios minutos)"
    & npm.cmd run tauri -- build --no-bundle --config $ConfigLocal
    if ($LASTEXITCODE -ne 0) { throw "Fallo la compilacion. MR11 no se modifico." }
}
finally {
    Pop-Location
    [System.IO.File]::WriteAllBytes($CargoToml, $CargoOriginal)
    (Get-Item -LiteralPath $CargoToml).LastWriteTimeUtc = $CargoFecha
    Remove-Item -LiteralPath $ConfigLocal -ErrorAction SilentlyContinue
}

$HashNuevo = Obtener-Hash $ExeNuevo
if ($HashNuevo -eq (Obtener-Hash $ExeInstalado)) {
    Write-Host ""
    Write-Host "MR11 ya estaba actualizado. No habia nada para cambiar." -ForegroundColor Green
    return
}

# ---------- 3. Reemplazar ----------
Mostrar-Paso "Actualizando MR11"

# No se cierra la app por la fuerza: podria haber una venta abierta.
while (Get-Process | Where-Object { $_.Path -in @($ExeInstalado, $BackendInstalado) }) {
    Write-Host "MR11 esta abierto. Termina la venta y cerralo." -ForegroundColor Yellow
    Read-Host "Cuando este cerrado, apreta Enter" | Out-Null
    Start-Sleep -Seconds 2
}

$CarpetaAnterior = Join-Path $Destino "version-anterior"
$ExeAnterior = Join-Path $CarpetaAnterior ("frontend-{0}.exe" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
New-Item -ItemType Directory -Path $CarpetaAnterior -Force | Out-Null
Copy-Item -LiteralPath $ExeInstalado -Destination $ExeAnterior -Force

try {
    Copy-Item -LiteralPath $ExeNuevo -Destination $ExeInstalado -Force
    if ((Obtener-Hash $ExeInstalado) -ne $HashNuevo) { throw "La copia quedo incompleta." }
}
catch {
    Copy-Item -LiteralPath $ExeAnterior -Destination $ExeInstalado -Force
    throw "No se pudo actualizar y se restauro la version anterior. $($_.Exception.Message)"
}

Write-Host ""
Write-Host "Listo: MR11 quedo actualizado. Ya podes abrirlo." -ForegroundColor Green
Write-Host "Copia de la version anterior: $ExeAnterior"
