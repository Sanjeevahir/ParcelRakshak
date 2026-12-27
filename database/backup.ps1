param(
    [string]$DbHost = "localhost",
    [string]$DbPort = "5432",
    [string]$DbUser = "postgres",
    [switch]$NonInteractive
)

$ErrorActionPreference = "Stop"

$database = "parcelrakshak"

$pgBin = "C:\Program Files\PostgreSQL\18\bin"

$pgDump = Join-Path $pgBin "pg_dump.exe"
$pgRestore = Join-Path $pgBin "pg_restore.exe"

$backupDir = Join-Path `
    $env:LOCALAPPDATA "ParcelRakshak\Backups"

if (!(Test-Path $pgDump)) {
    throw "pg_dump.exe not found."
}

if (!(Test-Path $pgRestore)) {
    throw "pg_restore.exe not found."
}

New-Item `
    -ItemType Directory `
    -Force `
    -Path $backupDir | Out-Null

$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss-fff"

$uniqueId = [guid]::NewGuid().ToString("N").Substring(0, 8)

$backupFile = Join-Path `
    $backupDir `
    "parcelrakshak_$timestamp-$uniqueId.backup"

$partialFile = "$backupFile.partial"

$passwordOption = "--password"

if ($NonInteractive) {
    $passwordOption = "--no-password"
}

Write-Host ""
Write-Host "ParcelRakshak Database Backup" -ForegroundColor Cyan
Write-Host "Database: $database"
Write-Host "Starting backup..."

try {
    & $pgDump `
        --host $DbHost `
        --port $DbPort `
        --username $DbUser `
        --dbname $database `
        $passwordOption `
        --format custom `
        --file $partialFile

    if ($LASTEXITCODE -ne 0) {
        throw "Database backup failed."
    }

    if (
        !(Test-Path $partialFile) -or
        (Get-Item $partialFile).Length -eq 0
    ) {
        throw "Backup file is missing or empty."
    }

    Write-Host "Checking backup archive..."

    & $pgRestore --list $partialFile | Out-Null

    if ($LASTEXITCODE -ne 0) {
        throw "Backup archive verification failed."
    }

    Move-Item `
        -LiteralPath $partialFile `
        -Destination $backupFile

    $hash = Get-FileHash `
        -Path $backupFile `
        -Algorithm SHA256

    $hash.Hash | Set-Content `
        -Path "$backupFile.sha256" `
        -Encoding ASCII

    $fileSize = [math]::Round(
        (Get-Item $backupFile).Length / 1MB,
        2
    )

    Write-Host ""
    Write-Host "Backup completed successfully!" `
        -ForegroundColor Green

    Write-Host "Backup archive list check passed."
    Write-Host "Backup file: $backupFile"
    Write-Host "Backup size: $fileSize MB"
    Write-Host "SHA256: $($hash.Hash)"
}
finally {
    if (Test-Path $partialFile) {
        Remove-Item -LiteralPath $partialFile
    }
}