#requires -version 5.1
<#
.SYNOPSIS
  DSH Desktop -- DeepSeek Harness Desktop Client Launcher
.DESCRIPTION
  Colored terminal UI, auto-detects/starts DSH Web service, launches Electron.
#>

$Host.UI.RawUI.WindowTitle = 'DSH Desktop -- DeepSeek Harness'
$Host.UI.RawUI.BackgroundColor = 'Black'
$Host.UI.RawUI.ForegroundColor = 'Gray'

if ($Host.Name -eq 'Windows PowerShell ISE Host') {
    Write-Warning 'Run in Console, not ISE.'
    Read-Host 'Press Enter'
    exit 1
}

# Color helper: Write-ColoredLine <text> <color> <noNewline?>
function Write-ColoredLine {
    param([string]$t, [ConsoleColor]$c = 'Gray', [switch]$n)
    if ($n) { Write-Host $t -ForegroundColor $c -NoNewline }
    else     { Write-Host $t -ForegroundColor $c }
}
function Write-Line {
    param([string]$t, [switch]$n)
    if ($n) { Write-Host $t -NoNewline }
    else     { Write-Host $t }
}

# Paths
$AppDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $AppDir
$MainJs   = Join-Path $AppDir "main.js"
$Electron = Join-Path $AppDir "node_modules\electron\dist\electron.exe"
$NpxCmd   = if (Get-Command npx.cmd -ErrorAction SilentlyContinue) { 'npx.cmd' } else { 'npx' }

Clear-Host

# Logo (no ANSI, pure Write-Host with colors)
Write-Host "+------------------------------------------------------------------------------+" -ForegroundColor Blue
Write-Host "|                                                                              |" -ForegroundColor Blue
Write-Host "|  " -NoNewline; Write-Host "   ____  _     ____    " -ForegroundColor Red -NoNewline; Write-Host "_____            _            _       " -ForegroundColor White -NoNewline; Write-Host "  |" -ForegroundColor Blue
Write-Host "|  " -NoNewline; Write-Host "  / ___|| |__ / ___|   " -ForegroundColor Red -NoNewline; Write-Host "|  ___|__  _ __ | |_ ___  ___| |_     " -ForegroundColor White -NoNewline; Write-Host "  |" -ForegroundColor Blue
Write-Host "|  " -NoNewline; Write-Host "  \___ \| '_ \\___ \   " -ForegroundColor Red -NoNewline; Write-Host "| |_ / _ \| '_ \| __/ _ \/ __| __|    " -ForegroundColor White -NoNewline; Write-Host "  |" -ForegroundColor Blue
Write-Host "|  " -NoNewline; Write-Host "   ___) | | | |___) |  " -ForegroundColor Red -NoNewline; Write-Host "|  _| (_) | | | | ||  __/ (__| |_     " -ForegroundColor White -NoNewline; Write-Host "  |" -ForegroundColor Blue
Write-Host "|  " -NoNewline; Write-Host "  |____/|_| |_|____/   " -ForegroundColor Red -NoNewline; Write-Host "|_|  \___/|_| |_|\__\___|\___|\__|    " -ForegroundColor White -NoNewline; Write-Host "  |" -ForegroundColor Blue
Write-Host "|                                                                              |" -ForegroundColor Blue
Write-Host "|         " -NoNewline; Write-Host "o" -ForegroundColor Green -NoNewline; Write-Host "  " -NoNewline; Write-Host "DeepSeek Harness" -ForegroundColor Cyan -NoNewline; Write-Host "  " -NoNewline; Write-Host "o" -ForegroundColor Green -NoNewline; Write-Host "  " -NoNewline; Write-Host "DeskTop Client" -ForegroundColor Magenta -NoNewline; Write-Host "  " -NoNewline; Write-Host "o" -ForegroundColor Green -NoNewline; Write-Host "         |" -ForegroundColor Blue
Write-Host "|                                                                              |" -ForegroundColor Blue
Write-Host "+------------------------------------------------------------------------------+" -ForegroundColor Blue
Write-Host ""

# Info block
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host " * Version: " -NoNewline; Write-Host "v1.0.0" -ForegroundColor Green
Write-Host " * URL:     " -NoNewline; Write-Host "http://127.0.0.1:3080" -ForegroundColor Cyan
Write-Host " * Engine:  " -NoNewline; Write-Host "Electron 33 / Node.js 24" -ForegroundColor Yellow
Write-Host " * OS:      " -NoNewline; Write-Host "Windows x64" -ForegroundColor Yellow
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# Environment checks
$Pass = $true

# Node.js
try {
    $nodeVer = & node --version
    Write-Host " [" -NoNewline; Write-Host "V" -ForegroundColor Green -NoNewline; Write-Host "] Node.js      " -NoNewline; Write-Host "$nodeVer" -ForegroundColor Green
} catch {
    Write-Host " [" -NoNewline; Write-Host "X" -ForegroundColor Red -NoNewline; Write-Host "] Node.js      " -NoNewline; Write-Host "Not found - install Node.js 18+" -ForegroundColor Red
    $Pass = $false
}

# Electron
if (Test-Path $Electron) {
    Write-Host " [" -NoNewline; Write-Host "V" -ForegroundColor Green -NoNewline; Write-Host "] Electron     " -NoNewline; Write-Host "Ready" -ForegroundColor Green
} else {
    Write-Host " [" -NoNewline; Write-Host "~" -ForegroundColor Yellow -NoNewline; Write-Host "] Electron     " -NoNewline; Write-Host "Installing..." -ForegroundColor Yellow
    Push-Location $AppDir
    $null = & npm install --ignore-scripts 2>&1
    Pop-Location
    if ($LASTEXITCODE -eq 0 -and (Test-Path $Electron)) {
        Write-Host " [" -NoNewline; Write-Host "V" -ForegroundColor Green -NoNewline; Write-Host "] Electron     " -NoNewline; Write-Host "Installed" -ForegroundColor Green
    } else {
        Write-Host " [" -NoNewline; Write-Host "X" -ForegroundColor Red -NoNewline; Write-Host "] Electron     " -NoNewline; Write-Host "Install failed" -ForegroundColor Red
        $Pass = $false
    }
}

# DSH service
Write-Host ""
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host " * DSH Web Service"
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray

$checkPort = { netstat -ano | Select-String ":3080" | Select-String "LISTENING" }
$serverOk = & $checkPort

if ($serverOk) {
    Write-Host " [" -NoNewline; Write-Host "V" -ForegroundColor Green -NoNewline; Write-Host "] DSH Web      " -NoNewline; Write-Host "Running " -ForegroundColor Green -NoNewline; Write-Host "http://127.0.0.1:3080" -ForegroundColor Cyan
} else {
    Write-Host " [" -NoNewline; Write-Host "~" -ForegroundColor Yellow -NoNewline; Write-Host "] DSH Web      " -NoNewline; Write-Host "Auto-starting..." -ForegroundColor Yellow
    try {
        $dshJob = Start-Job -ScriptBlock { param($n) & $n @deepseek-ai/dsh web } -ArgumentList $NpxCmd
        $waited = 0; $started = $false
        while ($waited -lt 20) {
            Start-Sleep -Seconds 1; $waited++
            $serverOk = & $checkPort
            if ($serverOk) {
                Write-Host " [" -NoNewline; Write-Host "V" -ForegroundColor Green -NoNewline; Write-Host "] DSH Web      " -NoNewline; Write-Host "Connected " -ForegroundColor Green -NoNewline; Write-Host "($waited s)" -ForegroundColor Gray
                $started = $true; break
            }
            Write-Host " [~] Waiting for DSH... $waited s" -NoNewline
        }
        if (-not $started) {
            Write-Host ""; Write-Host " [" -NoNewline; Write-Host "X" -ForegroundColor Red -NoNewline; Write-Host "] DSH Web      " -NoNewline; Write-Host "Timed out" -ForegroundColor Red
            $choice = Read-Host " Launch anyway? [Y/n]"
            if ($choice -eq 'n' -or $choice -eq 'N') { exit 0 }
        }
    } catch {
        Write-Host " [" -NoNewline; Write-Host "X" -ForegroundColor Red -NoNewline; Write-Host "] DSH Web      " -NoNewline; Write-Host "$($_.Exception.Message)" -ForegroundColor Red
    }
}

# Launch
Write-Host ""
if (-not $Pass) {
    Write-Host "============================================" -ForegroundColor Red
    Write-Host "  X  Fix errors above and retry" -ForegroundColor Red
    Write-Host "============================================" -ForegroundColor Red
    Read-Host "Press Enter"
    exit 1
}

Write-Host "============================================" -ForegroundColor Green
Write-Host "  Launching DSH Desktop..." -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""

try {
    $p = Start-Process -FilePath $Electron -ArgumentList $MainJs -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Write-Host " *  DSH Desktop launched (PID: $($p.Id))" -ForegroundColor Green
} catch {
    Write-Host " !  npm start fallback..." -ForegroundColor Yellow
    Push-Location $AppDir
    $p = Start-Process -FilePath "npm.cmd" -ArgumentList "start" -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Pop-Location
    Write-Host " !  npm start launched (PID: $($p.Id))" -ForegroundColor Yellow
}

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host " Close -> tray | Double-click tray -> show"
Write-Host " F5 reload | F12 devtools"
Write-Host "----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

$dshJob | Wait-Job -Timeout 2 | Out-Null
Write-Host "Closing in 10 seconds..." -ForegroundColor DarkGray
Start-Sleep -Seconds 10