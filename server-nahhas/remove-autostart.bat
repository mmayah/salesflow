@echo off
chcp 65001 >nul
title النحاس — إلغاء التشغيل التلقائي
echo بيلغي مهام التشغيل التلقائي...
schtasks /Delete /TN "ElNahasServer" /F >nul 2>&1
schtasks /Delete /TN "ElNahasServer-Logon" /F >nul 2>&1
schtasks /Delete /TN "ElNahasWatchdog" /F >nul 2>&1
echo   ✅ اتلغى. السيرفر مش هيقوم لوحده تاني (شغّله بـ start.bat).
pause
