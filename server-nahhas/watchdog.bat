@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem حارس السيرفر: لو مش بيرد ومفيش إيقاف مقصود (paused.flag) → يشغّله تاني
if exist "paused.flag" exit /b 0
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/ping' -UseBasicParsing -TimeoutSec 5;if($r.StatusCode -eq 200){exit 0}else{exit 1}}catch{exit 1}"
if %errorlevel%==0 exit /b 0
if not exist "run-hidden.vbs" exit /b 0
>>"logs\watchdog.log" echo %DATE% %TIME% - السيرفر مش بيرد، إعادة تشغيل
start "" wscript.exe "%~dp0run-hidden.vbs"
exit /b 0
