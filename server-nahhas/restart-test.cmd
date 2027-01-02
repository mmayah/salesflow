@echo off
chcp 65001 >nul
title El-Nahas Hospital - Restart Test
cd /d "%~dp0"
setlocal EnableExtensions
set "APP=%~dp0"
set "OUT=%APP%restart-test-report.txt"
call :run > "%OUT%" 2>&1
type "%OUT%"
echo Saved: %OUT%
exit /b 0

:run
echo ===== El-Nahas restart test =====
echo Date: %DATE% %TIME%
set "PORT=8080"
if exist "%APP%port.txt" set /p PORT=<"%APP%port.txt"
echo Port: %PORT%
echo Stopping service/task...
sc stop ElNahasServer >nul 2>&1
schtasks /End /TN ElNahasServer >nul 2>&1
taskkill /IM node.exe /F >nul 2>&1
echo Waiting 3 seconds then starting...
powershell -NoProfile -Command "Start-Sleep -Seconds 3" >nul
sc start ElNahasServer >nul 2>&1
schtasks /Run /TN ElNahasServer >nul 2>&1
powershell -NoProfile -Command "$ok=$false; for($i=1;$i -le 30;$i++){ try{ $r=Invoke-RestMethod -Uri ('http://127.0.0.1:%PORT%/api/hello') -TimeoutSec 2; if($r.app -eq 'nahhas-server'){ 'BACK UP after ' + $i + ' s - ver ' + $r.ver; $ok=$true; break } }catch{}; Start-Sleep -Seconds 1 }; if(-not $ok){ 'NOT BACK within 30 seconds' }"
