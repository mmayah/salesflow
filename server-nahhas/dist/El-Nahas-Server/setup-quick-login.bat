@echo off
chcp 65001 >nul
title El-Nahas - Quick login m / m
cd /d "%~dp0"
echo.
echo ================================================================
echo ----------------------------------------------------------------
echo ================================================================
echo.
if exist "%~dp0data\data\nahhas.db" (
  echo   Database found in the wrong place (data\data) - fixing it...
)
if exist "%~dp0data\*.zip" (
  echo   Warning: an archive file is inside the data folder.
  echo   Extract the package into the folder that contains server.js, not into data.
)
call "%~dp0_stop-srv.bat"
if errorlevel 1 (pause & exit /b 1)

if exist "%~dp0node.exe" (
  "%~dp0node.exe" "%~dp0server.js" --quick-login
  goto :done
)
if exist "%~dp0El-Nahas-Server.exe" (
  "%~dp0El-Nahas-Server.exe" --quick-login
  goto :done
)
where node >nul 2>nul
if errorlevel 1 (
  echo   [X] No node.exe in this folder and Node is not installed.
  echo       Use the full release folder - it contains node.exe -
  echo       then run this file again.
  echo.
  pause
  exit /b 1
)
node "%~dp0server.js" --quick-login
:done
set "RC=%errorlevel%"
echo.
if not "%RC%"=="0" (
  echo   [!] Failed - exit code %RC%. See the message above.
  echo.
  pause
  exit /b %RC%
)
if exist "%~dp0data\nahhas.db" echo   Database is in the right place: data\nahhas.db
echo.
echo.
call "%~dp0_start-srv.bat"
pause
exit /b 0
