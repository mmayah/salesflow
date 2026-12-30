@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
echo.
echo.
call "%~dp0stop.bat" <nul >nul 2>&1
schtasks /Run /TN "ElNahasServer" >nul 2>&1
if errorlevel 1 (echo   [X] No task installed. Run setup-autostart.bat first. & pause & exit /b 1)
timeout /t 20 >nul
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/ping' -UseBasicParsing -TimeoutSec 5; if($r.StatusCode -eq 200){Write-Host '   OK - the server started by itself from the task' -ForegroundColor Green}else{Write-Host '   Warning - unexpected reply' -ForegroundColor Yellow}}catch{Write-Host '   FAILED - the server did not start. See logs\server.log' -ForegroundColor Red}"
echo.
pause
