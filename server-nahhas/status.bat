@echo off
chcp 65001 >nul
title النحاس — حالة السيرفر
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"
for /f "tokens=2 delims=:" %%A in ('type server-url.txt 2^>nul ^| findstr /r ":[0-9][0-9]*"') do set "PORT=%%A"
set "PORT=%PORT: =%"
echo.
echo   فحص السيرفر على البورت %PORT% ...
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri ('http://127.0.0.1:%PORT%/api/ping') -UseBasicParsing -TimeoutSec 4; if($r.StatusCode -eq 200){Write-Host '   ✅ السيرفر شغال' -ForegroundColor Green}else{Write-Host '   ⚠ في رد غير متوقع: '$r.StatusCode -ForegroundColor Yellow}}catch{Write-Host '   ✖ السيرفر واقف' -ForegroundColor Red}"
echo.
schtasks /Query /TN "ElNahasServer" /FO LIST 2>nul | findstr /i "Status Next TaskName"
echo.
if exist "logs\server.log" (echo   آخر سطر في اللوج: & powershell -NoProfile -Command "Get-Content 'logs\server.log' -Tail 1")
pause
