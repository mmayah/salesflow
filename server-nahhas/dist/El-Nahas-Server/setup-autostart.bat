@echo off
chcp 65001 >nul
title El-Nahas Hospital - Automatic start setup
cd /d "%~dp0"
setlocal EnableExtensions

echo ============================================================
echo   El-Nahas Hospital server - start automatically with Windows
echo   Account: %USERNAME%
echo   No password is needed. Nothing is typed here.
echo ============================================================
echo.

rem ---------- install drive check (must be a fixed internal drive) ----------
set "DRV=%~d0"
set "DT="
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "try{(Get-Volume -DriveLetter %DRV:~0,1% -ErrorAction Stop).DriveType}catch{'Unknown'}"`) do set "DT=%%D"
if /i "%DT%"=="Fixed" goto driveok
echo.
echo   ============================================================
echo   [!] This folder is on drive %DRV%  (type: %DT%)
echo   [!] The server must be installed on a FIXED internal drive,
echo       for example C:\El-Nahas-Server
echo   [!] On a removable or network drive the automatic start will
echo       break after a power cut or when the drive letter changes.
echo   [!] Copy the folder to C:\ and run this file again.
echo   ============================================================
echo.
pause
exit /b 1
:driveok

if not exist "server.js"      goto nofiles
if not exist "run-hidden.vbs" goto nofiles

echo [1/4] Registering the start-with-Windows task (SYSTEM, no password)...
schtasks /Create /TN "ElNahasServer" /SC ONSTART /RU "SYSTEM" /RL HIGHEST /TR "wscript.exe \"%~dp0run-hidden.vbs\"" /F >nul
if errorlevel 1 goto fail

echo [2/4] Registering the logon backup task (SYSTEM, no password)...
schtasks /Create /TN "ElNahasServer-Logon" /SC ONLOGON /RU "SYSTEM" /RL HIGHEST /TR "wscript.exe \"%~dp0run-hidden.vbs\"" /F >nul

echo [3/4] Registering the watchdog (every minute, restarts the server if it stops)...
schtasks /Create /TN "ElNahasWatchdog" /SC MINUTE /MO 1 /RU "SYSTEM" /RL HIGHEST /TR "\"%~dp0watchdog.bat\"" /F >nul

echo [4/4] Retry on failure (every minute)...
schtasks /Change /TN "ElNahasServer" /RI 1 /DU 9999:59 /F >nul 2>&1

echo.
echo   Done. The server will start by itself when Windows starts.
echo   To verify: run  TEST-AUTOSTART.bat
echo   To undo:   run  remove-autostart.bat
echo   Arabic details: see README-AR.txt
echo.
pause
exit /b 0

:nofiles
echo   ERROR: server.js and run-hidden.vbs must be in this folder.
pause
exit /b 1

:fail
echo   ERROR: could not register the task.
echo   Right-click this file and choose "Run as administrator", then try again.
pause
exit /b 1
