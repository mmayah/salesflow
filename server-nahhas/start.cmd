@echo off
chcp 65001 >nul
title El Nahas Hospital - Server
cd /d "%~dp0"

if exist "%~dp0node.exe" goto run

rem ---------- أول تشغيل: نفك المحرك من node.7z (من غير إنترنت) ----------
if not exist "%~dp0node.7z" goto trysystem
if not exist "%~dp0\7zr.exe" goto trysystem

echo.
echo   First run only: unpacking the engine.
echo   About half a minute. No internet needed.
echo   Please leave this window open until it finishes.
echo.
"%~dp0\7zr.exe" x "%~dp0node.7z" -y >nul
if exist "%~dp0node.exe" goto unpacked
echo.
echo   Unpacking did not work. Trying the internet instead.
echo.
goto trysystem

:unpacked
echo   Done.
echo.

:trysystem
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
echo    The engine could not be prepared.
echo    1) Check that node.7z and 7zr.exe are in this folder, then
echo       run start.cmd again.
echo    2) Or check the internet on this PC and run start.cmd again.
echo    3) Or ask Mohamed for the file node.exe and put it here.
echo   ------------------------------------------------------------
pause
exit /b 1

:runsystem
node server.js
node server.js --close-run
goto after

:run
"%~dp0node.exe" server.js
rem بعد ما السيرفر يقفل: نسخة + فلاشة + إيميل (لو مفعّلين) قبل ما النافذة تتقفل
"%~dp0node.exe" server.js --close-run

:after
echo.
echo ================================================================
echo  El Nahas server stopped.
echo  If that was not on purpose, take a photo of the text above
echo  and send it.
echo ================================================================
pause
