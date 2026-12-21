@echo off
chcp 65001 >nul
title النحاس — إيقاف السيرفر
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"
for /f "tokens=2 delims=:" %%A in ('type server-url.txt 2^>nul ^| findstr /r ":[0-9][0-9]*"') do set "PORT=%%A"
set "PORT=%PORT: =%"
rem 0.36.209: علامة إيقاف مقصود — الحارس ما يرجّعوش
>"%~dp0paused.flag" echo stopped %DATE% %TIME%

echo   بيدوّر على السيرفر على البورت %PORT% ...
set "PID="
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do set "PID=%%P"
if "%PID%"=="" (
  echo   ℹ مفيش حاجة شغالة على البورت %PORT%.
  pause
  exit /b 0
)

echo   إغلاق نضيف (من غير قتل فجائي) للعملية %PID% ...
taskkill /PID %PID% >nul 2>&1
for /l %%i in (1,1,10) do (
  timeout /t 1 >nul
  netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul || goto closed
)
echo   ⚠ ما قفلش لوحده — إغلاق إجباري.
taskkill /PID %PID% /F >nul 2>&1
timeout /t 2 >nul
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul && (echo   ✖ البورت لسه مشغول. شغّل الملف كمسؤول. & pause & exit /b 1)

:closed
echo   ✅ اتوقف والبورت %PORT% اتفضى.
pause
