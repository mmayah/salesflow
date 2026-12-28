@echo off
chcp 65001 >nul
title El Nahas Hospital - Server
cd /d "%~dp0"
setlocal EnableExtensions

rem ============================================================
rem ============================================================

set "APP=%~dp0"
set "ENTRY=%APP%server.js"
if not exist "%ENTRY%" if exist "%APP%El-Nahas-Server.exe" goto runexe

if not exist "%ENTRY%" goto noentry

if exist "%APP%node.exe" goto havenode

if exist "%APP%node.7z" if exist "%APP%\7zr.exe" (
  echo.
  echo   First run only: unpacking the engine.
  echo   About half a minute. No internet needed.
  echo   Please leave this window open until it finishes.
  echo.
  "%APP%\7zr.exe" x "%APP%node.7z" -y >nul
)
if exist "%APP%node.exe" goto havenode

where node >nul 2>nul
if errorlevel 1 goto noengine
set "NODE=node"
goto mklog

:havenode
set "NODE=%APP%node.exe"

rem ---------- install drive check (warning only: the server can still run) ----------
set "DRV=%~d0"
set "DT="
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "try{(Get-Volume -DriveLetter %DRV:~0,1% -ErrorAction Stop).DriveType}catch{'Unknown'}"`) do set "DT=%%D"
if /i "%DT%"=="Fixed" goto driveok
echo.
echo   ============================================================
echo   [!] WARNING: this folder is on drive %DRV%  (type: %DT%)
echo   [!] The server should run from a FIXED internal drive (C:).
echo   [!] On a removable drive the server stops when the drive is
echo   [!] unplugged and the automatic start will fail.
echo   ============================================================
echo.
timeout /t 6 >nul 2>&1
:driveok

:mklog
if not exist "%APP%logs" mkdir "%APP%logs" 2>nul
set "LOG=%APP%logs\server-%DATE:~-4%%DATE:~3,2%%DATE:~0,2%.log"
set "LOG=%LOG: =_%"

echo.
echo   El Nahas server starting...
echo   Folder : %APP%
echo   Log    : %LOG%
echo.

"%NODE%" "%ENTRY%" %* > "%LOG%" 2>&1
set "RC=%ERRORLEVEL%"

if exist "%LOG%" powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-Content -LiteralPath '%LOG%' -Tail 20"

echo.
echo ================================================================
echo  El Nahas server stopped.  Exit code: %RC%
echo  Folder : %APP%
echo  Log    : %LOG%
echo  If that was not on purpose, send this log file (not a photo).
echo ================================================================
echo.
pause
exit /b %RC%

:noentry
echo.
echo ================================================================
echo   [!] server.js is missing from this folder:
echo       %ENTRY%
echo       %ENTRY%
echo.
echo   1) Unzip the server package again into this same folder
echo      (Extract All ... choose C:\hospital\t\El-Nahas-Server)
echo   2) Make sure you see these files here: server.js, package.json,
echo      node.exe, public\  (a folder), start.cmd
echo   ================================================================
echo.
pause
exit /b 1

:noengine
echo.
echo ================================================================
echo   [!] The engine (node.exe) is missing and node is not installed.
echo   1) Make sure node.7z and 7zr.exe are in this folder, run start.cmd again.
echo   2) Or install Node.js v22 from nodejs.org and run start.cmd again.
echo   ================================================================
echo.
pause
exit /b 1

:runexe
echo.
echo  ================================================================
echo   El Nahas Hospital - server
echo   Folder: %APP%
echo  ================================================================
echo.
"%APP%El-Nahas-Server.exe" %*
set "RC=%ERRORLEVEL%"
echo.
echo  El Nahas server stopped.  Exit code: %RC%
if exist "%APP%data\log.txt" (
  echo.
  echo  ---- last 20 lines of the server log ----
  powershell -NoProfile -Command "Get-Content -Path '%APP%data\log.txt' -Tail 20 -ErrorAction SilentlyContinue"
)
echo.
pause
exit /b %RC%
