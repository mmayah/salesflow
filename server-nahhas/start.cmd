@echo off
chcp 65001 >nul
title El Nahas Hospital - Server
cd /d "%~dp0"

if exist "%~dp0node.exe" goto run
where node >nul 2>nul
if not errorlevel 1 goto runsystem

echo.
echo   First run only: downloading the engine (about 35 MB).
echo   This needs internet once. After that it works offline.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; try { Invoke-WebRequest -UseBasicParsing -Uri 'https://nodejs.org/dist/v22.23.5/node-v22.23.5-win-x64.zip' -OutFile 'node-dl.zip'; Expand-Archive -Path 'node-dl.zip' -DestinationPath 'node-tmp' -Force; Copy-Item 'node-tmp\node-v22.23.5-win-x64\node.exe' -Destination 'node.exe' -Force; Remove-Item -Recurse -Force 'node-tmp','node-dl.zip' } catch { Write-Host $_.Exception.Message }"
if exist "%~dp0node.exe" goto run
echo.
echo   ------------------------------------------------------------
echo    The download did not work.
echo    1) Check the internet on this PC and run start.cmd again.
echo    2) If this PC has no internet at all, tell Mohamed and he
echo       will send the full version with the engine included.
echo   ------------------------------------------------------------
pause
exit /b 1

:runsystem
node server.js
goto after

:run
"%~dp0node.exe" server.js

:after
echo.
echo ================================================================
echo  El Nahas server stopped.
echo  If that was not on purpose, take a photo of the text above
echo  and send it.
echo ================================================================
pause
