@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
echo.
echo ================================================================
echo ================================================================
echo.
call "%~dp0_stop-srv.bat"
if errorlevel 1 (pause & exit /b 1)
if exist "%~dp0node.exe" (
  "%~dp0node.exe" "%~dp0server.js" --reset-devices
) else (
  node "%~dp0server.js" --reset-devices
)
echo.
call "%~dp0_start-srv.bat"
pause
