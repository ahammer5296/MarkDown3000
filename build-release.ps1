#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$SkipTests,
    [switch]$KeepOldRelease
)

$ErrorActionPreference = 'Stop'

# This script lives in the app repository; the release folder is its sibling.
$App       = $PSScriptRoot
$Root      = Split-Path -Parent $App
$Release   = Join-Path $Root 'release'
$Portable  = Join-Path $Release 'portable'
$Package   = Join-Path $App 'package.json'
$CargoToml = Join-Path $App 'src-tauri\Cargo.toml'
$CargoLock = Join-Path $App 'src-tauri\Cargo.lock'
$Version   = (Get-Content $Package -Raw | ConvertFrom-Json).version

$SetupName  = "MarkDown3000_${Version}_x64-setup.exe"
$ZipName    = "MarkDown3000-${Version}-portable-x64.zip"
$BuiltExe   = Join-Path $App 'src-tauri\target\release\MarkDown3000.exe'
$BuiltSetup = Join-Path $App "src-tauri\target\release\bundle\nsis\$SetupName"

Write-Host "MarkDown3000 $Version" -ForegroundColor Cyan

# Tauri takes the version from package.json, while the app itself reads
# Cargo.toml/Cargo.lock. A mismatch ships an installer whose About box lies.
$cargoVersion = [regex]::Match(
    (Get-Content $CargoToml -Raw),
    '(?m)^version = "([^"]+)"'
).Groups[1].Value
$lockVersion = [regex]::Match(
    (Get-Content $CargoLock -Raw),
    'name = "Markpad"\r?\nversion = "([^"]+)"'
).Groups[1].Value

if ($cargoVersion -ne $Version) {
    throw "Cargo.toml has $cargoVersion, package.json has $Version"
}
if ($lockVersion -ne $Version) {
    throw "Cargo.lock has $lockVersion, package.json has $Version"
}

# The debug Markpad.exe lives in target\debug and does not lock the release
# artefacts. Only a released MarkDown3000 instance blocks the portable copy.
$running = Get-Process -Name 'MarkDown3000' -ErrorAction SilentlyContinue
if ($running) {
    throw 'Close the running MarkDown3000 first'
}

Push-Location $App
try {
    if (-not (Test-Path (Join-Path $App 'node_modules'))) {
        Write-Host 'npm ci' -ForegroundColor DarkGray
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
    }

    if (-not $SkipTests) {
        foreach ($script in 'test', 'test:vitest', 'check', 'lint') {
            Write-Host "npm run $script" -ForegroundColor DarkGray
            & npm.cmd run $script
            if ($LASTEXITCODE -ne 0) { throw "npm run $script failed" }
        }
    }

    Write-Host 'npm run tauri build' -ForegroundColor DarkGray
    & npm.cmd run tauri build
    if ($LASTEXITCODE -ne 0) { throw 'tauri build failed' }
}
finally {
    Pop-Location
}

if (-not (Test-Path $BuiltExe))   { throw "Missing $BuiltExe" }
if (-not (Test-Path $BuiltSetup)) { throw "Missing $BuiltSetup" }

New-Item -ItemType Directory -Force $Release, $Portable | Out-Null

# A new version keeps the previous release under release\archive\<version>.
if (-not $KeepOldRelease) {
    $oldSetup = Get-ChildItem $Release -File -Filter 'MarkDown3000_*_x64-setup.exe' |
        Where-Object { $_.Name -ne $SetupName } |
        Select-Object -First 1

    if ($oldSetup) {
        $oldVersion = $oldSetup.BaseName -replace '^MarkDown3000_', '' -replace '_x64-setup$', ''
        $archive = Join-Path $Release "archive\$oldVersion"
        New-Item -ItemType Directory -Force $archive | Out-Null

        Move-Item $oldSetup.FullName $archive -Force

        $oldZip = Join-Path $Release "MarkDown3000-$oldVersion-portable-x64.zip"
        if (Test-Path $oldZip) { Move-Item $oldZip $archive -Force }

        $oldSums = Join-Path $Release 'SHA256SUMS.txt'
        if (Test-Path $oldSums) { Move-Item $oldSums $archive -Force }

        Write-Host "Archived $oldVersion" -ForegroundColor DarkGray
    }
}

Copy-Item $BuiltSetup (Join-Path $Release $SetupName) -Force
Copy-Item $BuiltExe (Join-Path $Portable 'MarkDown3000.exe') -Force

# Generate the portable documentation from the version-controlled template.
$readme = Join-Path $Portable 'README.txt'
$readmeTemplate = Join-Path $App 'packaging\portable\README.txt'
$text = [IO.File]::ReadAllText($readmeTemplate)
$text = $text -replace 'MarkDown3000 [0-9]+\.[0-9]+\.[0-9]+', "MarkDown3000 $Version"
[IO.File]::WriteAllText($readme, $text, [Text.UTF8Encoding]::new($false))
Copy-Item (Join-Path $App 'LICENSE') (Join-Path $Portable 'LICENSE.txt') -Force
Copy-Item (Join-Path $App 'CREDITS.md') (Join-Path $Portable 'CREDITS.md') -Force

$zip = Join-Path $Release $ZipName
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $Portable '*') `
    -DestinationPath $zip -CompressionLevel Optimal

$files = @(
    (Join-Path $Release $SetupName),
    $zip,
    (Join-Path $Portable 'MarkDown3000.exe')
)

$lines = foreach ($file in $files) {
    $hash = (Get-FileHash $file -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $(Split-Path $file -Leaf)"
}
[IO.File]::WriteAllLines(
    (Join-Path $Release 'SHA256SUMS.txt'),
    $lines,
    [Text.UTF8Encoding]::new($false)
)

Write-Host ''
Write-Host 'Done:' -ForegroundColor Green
$files | ForEach-Object { Write-Host "  $_" }
