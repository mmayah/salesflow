@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"
for /f "tokens=2 delims=:" %%A in ('type server-url.txt 2^>nul ^| findstr /r ":[0-9][0-9]*"') do set "PORT=%%A"
set "PORT=%PORT: =%"
>"%~dp0paused.flag" echo stopped %DATE% %TIME%

set "PID="
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do set "PID=%%P"
if "%PID%"=="" (
  echo   Nothing is running on port %PORT%.
  pause
  exit /b 0
)

taskkill /PID %PID% >nul 2>&1
for /l %%i in (1,1,10) do (
  timeout /t 1 >nul
  netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul || goto closed
)
taskkill /PID %PID% /F >nul 2>&1
timeout /t 2 >nul
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul && (echo   [X] Port still in use. Run this file as administrator. & pause & exit /b 1)

:closed
pause
