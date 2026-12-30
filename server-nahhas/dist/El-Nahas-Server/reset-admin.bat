@echo off
chcp 65001 >nul
title El-Nahas - Reset admin account
cd /d "%~dp0"
echo.
echo ================================================================
echo   Reset the admin account
echo ----------------------------------------------------------------
echo ================================================================
echo.
call "%~dp0_stop-srv.bat"
if errorlevel 1 (pause & exit /b 1)

if exist "%~dp0node.exe" (
  echo   Engine: node.exe in this folder
  "%~dp0node.exe" "%~dp0server.js" --reset-admin %*
  goto :done
)
if exist "%~dp0El-Nahas-Server.exe" (
  echo   Engine: El-Nahas-Server.exe
  "%~dp0El-Nahas-Server.exe" --reset-admin %*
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
node "%~dp0server.js" --reset-admin %*
:done
set "RC=%errorlevel%"
echo.
if not "%RC%"=="0" (
  echo   [!] The account was NOT changed - exit code %RC%.
  echo       If the message above says the server holds the database:
  echo       run stop.bat first, then run this file again.
  echo.
  pause
  exit /b %RC%
)
echo.
call "%~dp0_start-srv.bat"
pause
exit /b 0
