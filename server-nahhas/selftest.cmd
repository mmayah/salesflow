@echo off
chcp 65001 >nul
title El-Nahas Hospital - Self Test
cd /d "%~dp0"
setlocal EnableExtensions
set "APP=%~dp0"
set "OUT=%APP%selftest-report.txt"
set "PROB="

call :run > "%OUT%" 2>&1
type "%OUT%"
echo.
echo Saved: %OUT%
if defined PROB goto endbad
exit /b 0
:endbad
exit /b 1

:run
echo ===== El-Nahas server self test =====
echo Folder: %APP%
echo Date: %DATE% %TIME%
echo.

echo --- 1) Windows ---
ver
powershell -NoProfile -Command "(Get-CimInstance Win32_OperatingSystem).Caption + ' build ' + (Get-CimInstance Win32_OperatingSystem).BuildNumber" 2>nul
echo.

echo --- 2) Administrator ---
net session >nul 2>&1
if errorlevel 1 (echo   NOT admin - some checks may be limited & set "PROB=not admin") else (echo   admin OK)
echo.

echo --- 3) Antivirus ---
powershell -NoProfile -Command "try{$a=Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction Stop; if($a){$a|ForEach-Object{ $_.displayName + ' | state=0x' + ('{0:X}' -f $_.productState) + ' | exe=' + $_.pathToSignedProductExe }} else {'no antivirus reported'}}catch{'SecurityCenter2 not available: ' + $_.Exception.Message}" 2>nul
echo.

echo --- 4) Service / Task ---
sc query ElNahasServer 2>nul | findstr /i "STATE SERVICE_NAME" || echo   service not registered
schtasks /Query /TN ElNahasServer 2>nul | findstr /i "ElNahasServer" || echo   scheduled task not found
if exist "%APP%data\install-diagnosis.txt" (echo   diagnosis: & type "%APP%data\install-diagnosis.txt")
echo.

echo --- 5) Port ---
set "PORT="
if exist "%APP%port.txt" set /p PORT=<"%APP%port.txt"
if not defined PORT set "PORT=8080"
echo   server port: %PORT%
netstat -ano -p tcp | findstr ":%PORT% " | findstr LISTENING
echo   who holds port 8080:
netstat -ano -p tcp | findstr ":8080 " | findstr LISTENING > "%TEMP%\nh_p.txt"
if exist "%TEMP%\nh_p.txt" (for /f "tokens=5" %%P in ('findstr LISTENING "%TEMP%\nh_p.txt"') do (echo     PID %%P & tasklist /FI "PID eq %%P" /NH)) else echo     nobody (8080 free)
echo.

echo --- 6) Files ---
for %%F in (server.js package.json node.exe public\app.js public\index.html port.txt) do (
  if exist "%APP%%%F" (for %%A in ("%APP%%%F") do echo   OK      %%F  %%~zA bytes) else (echo   MISSING %%F & set "PROB=missing file %%F")
)
echo.

echo --- 7) /api/hello ---
powershell -NoProfile -Command "try{$r=Invoke-RestMethod -Uri ('http://127.0.0.1:%PORT%/api/hello') -TimeoutSec 5; 'app=' + $r.app + ' ver=' + $r.ver + ' ok' }catch{ 'FAILED: ' + $_.Exception.Message }" 2>nul
echo.

echo --- 8) Last 50 log lines ---
if exist "%APP%data\log.txt" (powershell -NoProfile -Command "Get-Content -LiteralPath '%APP%data\log.txt' -Tail 50") else echo   no log file
echo.

echo --- 9) Last error ---
if exist "%APP%data\last-error.txt" (type "%APP%data\last-error.txt") else echo   no last-error file
echo.

echo ===== RESULT =====
if defined PROB (echo فيه مشكلة: %PROB%) else (echo سليم)
