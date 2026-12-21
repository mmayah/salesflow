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
rem 0.36.211: بيعرض مسار السيرفر وإصدار البرنامج وإصدار قاعدة البيانات (whoami)
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri ('http://127.0.0.1:%PORT%/api/whoami') -UseBasicParsing -TimeoutSec 4; $j=$r.Content ^| ConvertFrom-Json; Write-Host ('   السيرفر شغال — إصدار ' + $j.ver) -ForegroundColor Green; Write-Host ('   المسار: ' + $j.path); Write-Host ('   قاعدة البيانات: ' + $j.data + '  — إصدار ' + $j.dbVer); Write-Host ('   البورت: ' + $j.port)}catch{try{$p=Invoke-WebRequest -Uri ('http://127.0.0.1:%PORT%/api/ping') -UseBasicParsing -TimeoutSec 4; Write-Host '   السيرفر شغال (نسخة قديمة — من غير مسار)' -ForegroundColor Green}catch{Write-Host '   السيرفر واقف' -ForegroundColor Red}}"
echo.
schtasks /Query /TN "ElNahasServer" /FO LIST 2>nul | findstr /i "Status Next TaskName"
echo.
if exist "logs\server.log" (echo   آخر سطر في اللوج: & powershell -NoProfile -Command "Get-Content 'logs\server.log' -Tail 1")
echo.
echo   --- المستخدمين على قاعدة البيانات (0.36.216) ---
if exist "%~dp0node.exe" (
  "%~dp0node.exe" "%~dp0server.js" --accounts
) else (
  node "%~dp0server.js" --accounts
)
pause
