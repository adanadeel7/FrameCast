@echo off
title FrameCast
echo ============================================
echo   FrameCast - Premiere Pro Live Casting
echo ============================================
echo.

:: Stop any stale process on port 3000 so EADDRINUSE never happens
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)

cd /d "%~dp0server"
npm run dev
pause
