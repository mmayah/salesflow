@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"
for /f "tokens=2 delims=:" %%A in ('type server-url.txt 2^>nul ^| findstr /r ":[0-9][0-9]*"') do set "PORT=%%A"
set "PORT=%PORT: =%"
if exist "%~dp0_was_running.flag" del "%~dp0_was_running.flag" >nul 2>&1
set "PID="
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do set "PID=%%P"
if "%PID%"=="" (
  echo   Server is not running - writing accounts directly.
  exit /b 0
)
>"%~dp0_was_running.flag" echo was running
>"%~dp0paused.flag" echo paused %DATE% %TIME%
taskkill /PID %PID% >nul 2>&1
for /l %%i in (1,1,10) do (
  timeout /t 1 >nul
  netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul || goto :gone
)
taskkill /PID %PID% /F >nul 2>&1
timeout /t 2 >nul
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul && (
  echo   [X] Could not stop the server. Run stop.bat first, then run this file again.
  del "%~dp0_was_running.flag" >nul 2>&1
  exit /b 1
)
:gone
exit /b 0
