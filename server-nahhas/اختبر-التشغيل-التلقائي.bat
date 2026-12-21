@echo off
chcp 65001 >nul
title النحاس — اختبار التشغيل التلقائي
cd /d "%~dp0"
setlocal EnableExtensions
echo.
echo   الاختبار: هيوقف السيرفر، يشغّل المهمة، يستنى 20 ثانية، ويتأكد إنه رد.
echo.
call "%~dp0stop.bat" <nul >nul 2>&1
schtasks /Run /TN "ElNahasServer" >nul 2>&1
if errorlevel 1 (echo   ✖ مفيش مهمة متثبتة. شغّل setup-autostart.bat الأول. & pause & exit /b 1)
echo   مستني 20 ثانية...
timeout /t 20 >nul
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/ping' -UseBasicParsing -TimeoutSec 5; if($r.StatusCode -eq 200){Write-Host '   ✅ نجح — السيرفر قام من المهمة لوحده' -ForegroundColor Green}else{Write-Host '   ⚠ رد غير متوقع' -ForegroundColor Yellow}}catch{Write-Host '   ✖ فشل — السيرفر ما قامش. راجع logs\server.log' -ForegroundColor Red}"
echo.
echo   ملاحظة: ده بيختبر إن المهمة تشغّل السيرفر. الاختبار النهائي هو إعادة تشغيل الجهاز نفسه.
pause
