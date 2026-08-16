#requires -version 5.1
<#
.SYNOPSIS
  DSH Desktop -- DeepSeek Harness Desktop Client Launcher
.DESCRIPTION
  Colored terminal UI, auto-detects/starts DSH Web service, launches Electron.
#>

$Host.UI.RawUI.WindowTitle = 'DSH Desktop -- DeepSeek Harness'
$Host.UI.RawUI.BackgroundColor = 'Black'
$Host.UI.RawUI.ForegroundColor = 'White'

if ($Host.Name -eq 'Windows PowerShell ISE Host') {
    Write-Warning 'Run in PowerShell Console, not ISE.'
    Read-Host 'Press Enter'
    exit 1
}

# ─── ANSI colors ────────────────────────────────────────────────────
$R = "`e[91m"; $G = "`e[92m"; $Y = "`e[93m"
$B = "`e[94m"; $M = "`e[95m"; $C = "`e[96m"; $W = "`e[97m"
$GY = "`e[90m"; $RS = "`e[0m"

# ─── Paths ───────────────────────────────────────────────────────────
$AppDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $AppDir
$MainJs   = Join-Path $AppDir "main.js"
$Electron = Join-Path $AppDir "node_modules\electron\dist\electron.exe"
$NpxCmd   = if (Get-Command npx.cmd -ErrorAction SilentlyContinue) { 'npx.cmd' } else { 'npx' }

Clear-Host

# ═════════════════════════════════════════════════════════════════════
#  Logo
# ═════════════════════════════════════════════════════════════════════
Write-Host @"
${B}╔══════════════════════════════════════════════════════════════════════╗${RS}
${B}║${RS}                                                                      ${B}║${RS}
${B}║${RS}  ${R}   ____  _     ____    ${W}_____            _            _       ${RS}  ${B}║${RS}
${B}║${RS}  ${R}  / ___|| |__ / ___|   ${W}|  ___|__  _ __ | |_ ___  ___| |_     ${RS}  ${B}║${RS}
${B}║${RS}  ${R}  \___ \| '_ \\___ \   ${W}| |_ / _ \| '_ \| __/ _ \/ __| __|    ${RS}  ${B}║${RS}
${B}║${RS}  ${R}   ___) | | | |___) |  ${W}|  _| (_) | | | | ||  __/ (__| |_     ${RS}  ${B}║${RS}
${B}║${RS}  ${R}  |____/|_| |_|____/   ${W}|_|  \___/|_| |_|\__\___|\___|\__|    ${RS}  ${B}║${RS}
${B}║${RS}                                                                      ${B}║${RS}
${B}║${RS}         ${G}◆${RS}  ${C}DeepSeek Harness${RS}  ${G}◆${RS}  ${M}DeskTop Client${RS}  ${G}◆${RS}         ${B}║${RS}
${B}║${RS}                                                                      ${B}║${RS}
${B}╚══════════════════════════════════════════════════════════════════════╝${RS}
"@
Write-Host ""

# ─── Divider ─────────────────────────────────────────────────────────
Write-Host "${GY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RS}"
Write-Host " ${W}*${RS} Version: ${G}v1.0.0${RS}"
Write-Host " ${W}*${RS} URL:     ${C}http://127.0.0.1:3080${RS}"
Write-Host " ${W}*${RS} Engine:  ${Y}Electron 33 / Node.js 24${RS}"
Write-Host " ${W}*${RS} OS:      ${Y}Windows x64${RS}"
Write-Host "${GY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RS}"
Write-Host ""

# ═════════════════════════════════════════════════════════════════════
#  Environment checks
# ═════════════════════════════════════════════════════════════════════
$Pass = $true

# Node.js
try {
    $nodeVer = & node --version
    Write-Host " ${W}[${G}V${W}] Node.js      ${G}$nodeVer${RS}"
} catch {
    Write-Host " ${W}[${R}X${W}] Node.js      ${R}Not found - install Node.js 18+${RS}"
    $Pass = $false
}

# Electron
if (Test-Path $Electron) {
    Write-Host " ${W}[${G}V${W}] Electron     ${G}Ready${RS}"
} else {
    Write-Host " ${W}[${Y}~${W}] Electron     ${Y}Installing...${RS}"
    Push-Location $AppDir
    $null = & npm install --ignore-scripts 2>&1
    Pop-Location
    if ($LASTEXITCODE -eq 0 -and (Test-Path $Electron)) {
        Write-Host " ${W}[${G}V${W}] Electron     ${G}Installed${RS}"
    } else {
        Write-Host " ${W}[${R}X${W}] Electron     ${R}Install failed${RS}"
        $Pass = $false
    }
}

# DSH service
Write-Host ""
Write-Host "${GY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RS}"
Write-Host " ${W}*${RS} DSH Web Service${RS}"
Write-Host "${GY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RS}"

$checkPort = { netstat -ano | Select-String ":3080" | Select-String "LISTENING" }
$serverOk = & $checkPort

if ($serverOk) {
    Write-Host " ${W}[${G}V${W}] DSH Web      ${G}Running ${C}http://127.0.0.1:3080${RS}"
} else {
    Write-Host " ${W}[${Y}~${W}] DSH Web      ${Y}Auto-starting...${RS}"
    try {
        $dshJob = Start-Job -ScriptBlock { param($n) & $n @deepseek-ai/dsh web } -ArgumentList $NpxCmd
        $waited = 0; $started = $false
        while ($waited -lt 20) {
            Start-Sleep -Seconds 1; $waited++
            $serverOk = & $checkPort
            if ($serverOk) {
                Write-Host " ${W}[${G}V${W}] DSH Web      ${G}Connected (${waited}s)${RS}"
                $started = $true; break
            }
            Write-Host "`r ${W}[${Y}~${W}] Waiting for DSH... ${waited}s${RS}" -NoNewline
        }
        if (-not $started) {
            Write-Host ""; Write-Host " ${W}[${R}X${W}] DSH Web      ${R}Timed out${RS}"
            $choice = Read-Host " ${W}Launch anyway? [Y/n]${RS}"
            if ($choice -eq 'n' -or $choice -eq 'N') { exit 0 }
        }
    } catch {
        Write-Host " ${W}[${R}X${W}] DSH Web      ${R}$($_.Exception.Message)${RS}"
    }
}

# ═════════════════════════════════════════════════════════════════════
#  Launch
# ═════════════════════════════════════════════════════════════════════
Write-Host ""
if (-not $Pass) {
    Write-Host "${R}============================================${RS}"
    Write-Host "${R}  X  Fix errors above and retry${RS}"
    Write-Host "${R}============================================${RS}"
    Read-Host "Press Enter"
    exit 1
}

Write-Host "${G}============================================${RS}"
Write-Host "${G}  Launching DSH Desktop...${RS}"
Write-Host "${G}============================================${RS}"
Write-Host ""

try {
    $p = Start-Process -FilePath $Electron -ArgumentList $MainJs -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Write-Host " ${G}*  DSH Desktop launched (PID: $($p.Id))${RS}"
} catch {
    Write-Host " ${Y}!  npm start fallback...${RS}"
    Push-Location $AppDir
    $p = Start-Process -FilePath "npm.cmd" -ArgumentList "start" -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Pop-Location
    Write-Host " ${Y}!  npm start launched (PID: $($p.Id))${RS}"
}

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "${GY}────────────────────────────────────────────────────────────────${RS}"
Write-Host " ${W}Close -> tray | Double-click tray -> show${RS}"
Write-Host " ${W}F5 reload | F12 devtools${RS}"
Write-Host "${GY}────────────────────────────────────────────────────────────────${RS}"
Write-Host ""

$dshJob | Wait-Job -Timeout 2 | Out-Null
Write-Host "${GY}Closing in 10 seconds...${RS}"
Start-Sleep -Seconds 10
