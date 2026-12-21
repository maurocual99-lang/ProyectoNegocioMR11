param(
    [string]$Notas = "Mejoras de productos, stock, deudas y ventas con pago parcial."
)

$ErrorActionPreference = "Stop"

$RepoDir = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $RepoDir "frontend"
$ConfigPath = Join-Path $FrontendDir "src-tauri\tauri.conf.json"
# La clave se busca en la carpeta del usuario de cada PC (C:\Users\<usuario>\.tauri\mr11.key).
# Para usar otra ubicacion, definir la variable de entorno MR11_KEY_PATH.
$KeyPath = if ($env:MR11_KEY_PATH) { $env:MR11_KEY_PATH } else { Join-Path $env:USERPROFILE ".tauri\mr11.key" }
$Config = Get-Content -Raw $ConfigPath | ConvertFrom-Json
$InstallerPath = Join-Path $FrontendDir "src-tauri\target\release\bundle\nsis\MR11_$($Config.version)_x64-setup.exe"

if (-not (Test-Path -LiteralPath $KeyPath)) {
    throw "No se encontro la clave privada en $KeyPath"
}

if (-not (Test-Path -LiteralPath $InstallerPath)) {
    throw "No se encontro el instalador $InstallerPath"
}

$SecurePassword = Read-Host "Contrasena de la clave de actualizaciones" -AsSecureString
$PasswordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecurePassword)

try {
    $PlainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($PasswordPointer)
    $env:TAURI_SIGNING_PRIVATE_KEY_PATH = $KeyPath
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $PlainPassword

    Push-Location $FrontendDir
    try {
        if ([string]::IsNullOrEmpty($PlainPassword)) {
            # Clave sin contrasena. PowerShell 5.1 descarta los argumentos vacios y
            # al asignar "" a una variable de entorno la borra: sin -p, Tauri se queda
            # esperando la contrasena. Por eso se pasa -p "" a traves de cmd.
            Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
            & cmd.exe /c "npx tauri signer sign -f `"$KeyPath`" -p `"`" `"$InstallerPath`""
        }
        else {
            & npm.cmd run tauri -- signer sign -f $KeyPath $InstallerPath
        }
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo firmar el instalador. Revisa la contrasena."
        }
    }
    finally {
        Pop-Location
    }

    Push-Location $RepoDir
    try {
        & node scripts/generar-latest.mjs $Notas
        if ($LASTEXITCODE -ne 0) {
            throw "No se pudo generar latest.json."
        }
    }
    finally {
        Pop-Location
    }
}
finally {
    Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PATH -ErrorAction SilentlyContinue
    Remove-Item Env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD -ErrorAction SilentlyContinue
    if ($PasswordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($PasswordPointer)
    }
    $PlainPassword = $null
}

Write-Host "Actualizacion firmada y latest.json generado."
