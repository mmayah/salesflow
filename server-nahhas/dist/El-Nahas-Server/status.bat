@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"
for /f "tokens=2 delims=:" %%A in ('type server-url.txt 2^>nul ^| findstr /r ":[0-9][0-9]*"') do set "PORT=%%A"
set "PORT=%PORT: =%"
echo.
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri ('http://127.0.0.1:%PORT%/api/whoami') -UseBasicParsing -TimeoutSec 4; $j=$r.Content ^| ConvertFrom-Json; Write-Host ('   Server is running - version ' + $j.ver) -ForegroundColor Green; Write-Host ('   Port: ' + $j.port)}catch{try{$p=Invoke-WebRequest -Uri ('http://127.0.0.1:%PORT%/api/ping') -UseBasicParsing -TimeoutSec 4; Write-Host '   Server is running (older build - no path info)' -ForegroundColor Green}catch{Write-Host '   Server is NOT running' -ForegroundColor Red}}"
echo.
schtasks /Query /TN "ElNahasServer" /FO LIST 2>nul | findstr /i "Status Next TaskName"
echo.
if exist "logs\server.log" (echo   Last log line: & powershell -NoProfile -Command "Get-Content 'logs\server.log' -Tail 1")
echo.
if exist "%~dp0node.exe" (
  "%~dp0node.exe" "%~dp0server.js" --accounts
) else (
  node "%~dp0server.js" --accounts
)
pause
