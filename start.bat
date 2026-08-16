@echo off
cd /d "%~dp0"
setlocal

:: ─── Launch via PowerShell for best experience ───
where powershell >nul 2>nul
if not errorlevel 1 (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
    goto :eof
)

:: ─── Fallback: direct Electron launch ────────────
echo ============================================
echo   DSH Desktop - DeepSeek Harness
echo ============================================
echo.
if exist "node_modules\electron\dist\electron.exe" (
    start "" /B "node_modules\electron\dist\electron.exe" "%~dp0main.js"
) else (
    call npm start
)
echo DSH Desktop launched.
pause
endlocal
