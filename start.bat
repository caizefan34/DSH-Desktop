@echo off
cd /d "%~dp0"
setlocal

:: ─── 检测 PowerShell 版本 ─────────────────────
where pwsh >nul 2>nul
if not errorlevel 1 (
    pwsh -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
    goto :eof
)

where powershell >nul 2>nul
if not errorlevel 1 (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
    goto :eof
)

:: ─── 降级：无 PowerShell 时直接启动 ────────────
echo =======================================================
echo   DSH Desktop - DeepSeek Harness
echo =======================================================
echo.
echo 用于更好的显示体验, 请安装 PowerShell 7+
echo https://github.com/PowerShell/PowerShell
echo.
echo 正在直接启动...
echo.

if exist "node_modules\electron\dist\electron.exe" (
    start "" /B "node_modules\electron\dist\electron.exe" "%~dp0main.js"
) else (
    call npm start
)
echo DSH Desktop 已启动.
pause
endlocal
