<#
.SYNOPSIS
  DSH Desktop — DeepSeek Harness 桌面客户端启动器 (PowerShell)
.DESCRIPTION
  提供彩色控制台 UI、自动检测/启动 DSH Web 服务、管理 Electron 桌面客户端
#>

$Host.UI.RawUI.WindowTitle = 'DSH Desktop — DeepSeek Harness'
$Host.UI.RawUI.BackgroundColor = 'Black'
$Host.UI.RawUI.ForegroundColor = 'White'

# ─── ANSI colours ────────────────────────────────────────────────
$R = "`e[91m"; $G = "`e[92m"; $Y = "`e[93m"
$B = "`e[94m"; $M = "`e[95m"; $C = "`e[96m"; $W = "`e[97m"
$GY = "`e[90m"; $RS = "`e[0m"

# ─── Paths ───────────────────────────────────────────────────────
$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$MainJs = Join-Path $AppDir "main.js"
$ElectronExe = Join-Path $AppDir "node_modules\electron\dist\electron.exe"
$NpxCmd = if (Get-Command npx.cmd -ErrorAction SilentlyContinue) { "npx.cmd" } else { "npx" }

Clear-Host

# ═════════════════════════════════════════════════════════════════
#  ASCII 艺术 Logo
# ═════════════════════════════════════════════════════════════════
$logo = @"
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
Write-Host $logo
Write-Host ""

# ─── 分割线 ──────────────────────────────────────────────────────
function Line { Write-Host "${GY}──────────────────────────────────────────────────${RS}" }
Line
Write-Host " ${W}●${RS} 版本:  ${G}v1.0.0${RS}"
Write-Host " ${W}●${RS} 目标:  ${C}http://127.0.0.1:3080${RS}"
Write-Host " ${W}●${RS} 引擎:  ${Y}Electron 33 + Node.js 24${RS}"
Write-Host " ${W}●${RS} 平台:  ${Y}Windows x64${RS}"
Line
Write-Host ""

# ═════════════════════════════════════════════════════════════════
#  环境检查
# ═════════════════════════════════════════════════════════════════
$Pass = $true

# Node.js
try {
    $nodeVer = & node --version
    Write-Host " ${W}[${G}✓${W}] Node.js      ${G}$nodeVer${RS}"
} catch {
    Write-Host " ${W}[${R}✗${W}] Node.js      ${R}未安装 — 请先安装 Node.js${RS}"
    $Pass = $false
}

# Electron
if (Test-Path $ElectronExe) {
    Write-Host " ${W}[${G}✓${W}] Electron     ${G}就绪${RS}"
} else {
    Write-Host " ${W}[${Y}…${W}] Electron     ${Y}安装中...${RS}"
    Push-Location $AppDir
    $installResult = & npm install --ignore-scripts 2>&1 | Out-String
    Pop-Location
    if ($LASTEXITCODE -eq 0 -and (Test-Path $ElectronExe)) {
        Write-Host " ${W}[${G}✓${W}] Electron     ${G}安装完成${RS}"
    } else {
        Write-Host " ${W}[${R}✗${W}] Electron     ${R}安装失败${RS}"
        $Pass = $false
    }
}

# DSH Web 服务
Write-Host ""
Line
Write-Host " ${W}●${RS} ${W}DSH Web 服务${RS}"
Line

$checkPort = { netstat -ano | Select-String ":3080" | Select-String "LISTENING" }
$serverOk = & $checkPort

if ($serverOk) {
    Write-Host " ${W}[${G}✓${W}] DSH Web      ${G}运行中 ${C}http://127.0.0.1:3080${RS}"
} else {
    Write-Host " ${W}[${Y}…${W}] DSH Web      ${Y}自动启动中...${RS}"
    try {
        $dshJob = Start-Job -ScriptBlock { param($n, $d) & $n @deepseek-ai/dsh web } -ArgumentList $NpxCmd, $AppDir
        $waited = 0
        while ($waited -lt 20) {
            Start-Sleep -Seconds 1
            $waited++
            $serverOk = & $checkPort
            if ($serverOk) {
                Write-Host " ${W}[${G}✓${W}] DSH Web      ${G}已连接 (${waited}s)${RS}"
                break
            }
            Write-Host "`r ${W}[${Y}…${W}] 等待 DSH 启动... ${waited}s${RS}" -NoNewline
        }
        if (-not $serverOk) {
            Write-Host ""
            Write-Host " ${W}[${R}✗${W}] DSH Web      ${R}未响应${RS}"
            $choice = Read-Host " ${W}是否仍启动桌面窗口? [Y/n]${RS}"
            if ($choice -eq 'n' -or $choice -eq 'N') { exit 0 }
        }
    } catch {
        $serverOk = $false
        Write-Host " ${W}[${R}✗${W}] DSH Web      ${R}$($_.Exception.Message)${RS}"
    }
}

# ═════════════════════════════════════════════════════════════════
#  启动
# ═════════════════════════════════════════════════════════════════
Write-Host ""
if (-not $Pass) {
    Write-Host "${R}╔══════════════════════════════════════════════════╗${RS}"
    Write-Host "${R}║        ✗  启动失败 — 请修复上述问题后重试        ║${RS}"
    Write-Host "${R}╚══════════════════════════════════════════════════╝${RS}"
    Read-Host "按 Enter 退出"
    exit 1
}

Write-Host "${G}╔══════════════════════════════════════════════════╗${RS}"
Write-Host "${G}║           启动 DSH Desktop... 请稍候             ║${RS}"
Write-Host "${G}╚══════════════════════════════════════════════════╝${RS}"
Write-Host ""

# Start Electron
try {
    $electronArgs = @($MainJs)
    $electronProcess = Start-Process -FilePath $ElectronExe -ArgumentList $electronArgs -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Write-Host " ${G}●  DSH Desktop 已启动 (PID: $($electronProcess.Id))${RS}"
} catch {
    # Fallback: try npm start
    Write-Host " ${Y}!  Electron 直接启动失败，尝试 npm start...${RS}"
    Push-Location $AppDir
    $npmProcess = Start-Process -FilePath "npm.cmd" -ArgumentList "start" -WorkingDirectory $AppDir -WindowStyle Normal -PassThru
    Pop-Location
    Write-Host " ${Y}!  通过 npm start 启动 (PID: $($npmProcess.Id))${RS}"
}

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "${GY}────────────────────────────────────────────────────────────────${RS}"
Write-Host " ${W}关闭窗口 → 最小化到托盘  |  双击托盘图标 → 显示${RS}"
Write-Host " ${W}托盘右键 → 退出  |  F5 刷新  F12 开发者工具${RS}"
Write-Host " ${W}提示: 可在任务管理器中结束 Electron 进程来完全退出${RS}"
Write-Host "${GY}────────────────────────────────────────────────────────────────${RS}"
Write-Host ""

# ═════════════════════════════════════════════════════════════════
#  等待退出
# ═════════════════════════════════════════════════════════════════
$dshJob | Wait-Job -Timeout 1 | Out-Null
Write-Host "${GY}控制台将在 10 秒后自动关闭...${RS}"
Start-Sleep -Seconds 10
