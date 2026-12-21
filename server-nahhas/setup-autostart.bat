@echo off
chcp 65001 >nul
title النحاس — تثبيت التشغيل التلقائي
cd /d "%~dp0"
setlocal EnableExtensions

echo ============================================================
echo   تثبيت تشغيل سيرفر مستشفى النحاس تلقائياً مع بدء الجهاز
echo   الحساب: %USERNAME%   -  الصلاحية: أعلى صلاحية متاحة
echo ============================================================
echo.

rem ---------- 1) الملفات المطلوبة ----------
if not exist "server.js"      goto nofiles
if not exist "run-hidden.vbs" goto nofiles

rem ---------- 2) باسورد الحساب (شرط ويندوز للمهمة اللي بتشتغل بدون تسجيل دخول) ----------
set "PASS="
set /p PASS=اكتب باسورد حساب الويندوز بتاع %USERNAME% (هيظهر على الشاشة، وبس للتعريف):
if "%PASS%"=="" (
  echo.
  echo   لازم باسورد. حساب من غير باسورد ما ينفعش تشتغل بيه مهمة "بدون تسجيل دخول".
  echo   حط باسورد للحساب من إعدادات ويندوز وبعدين شغّل الملف ده تاني.
  echo.
  pause
  exit /b 1
)

echo.
echo [1/3] بيعرّف مهمة التشغيل مع بدء الجهاز...
schtasks /Create /TN "ElNahasServer" /SC ONSTART /RU "%USERNAME%" /RP "%PASS%" /RL HIGHEST ^
  /TR "wscript.exe \"%~dp0run-hidden.vbs\"" /F >nul
if errorlevel 1 goto fail

echo [2/3] بيعرّف مهمة احتياطية مع تسجيل الدخول (لو الجهاز اشتغل والمهمة ما اشتغلتش)...
schtasks /Create /TN "ElNahasServer-Logon" /SC ONLOGON /RU "%USERNAME%" /RP "%PASS%" /RL HIGHEST ^
  /TR "wscript.exe \"%~dp0run-hidden.vbs\"" /F >nul

echo [3/4] بيعرّف حارس كل دقيقة (يرجّع السيرفر لو وقع، إلا لو متوقف بقصد)...
schtasks /Create /TN "ElNahasWatchdog" /SC MINUTE /MO 1 /RU "%USERNAME%" /RP "%PASS%" /RL HIGHEST /TR "\"%~dp0watchdog.bat\"" /F >nul

echo [4/4] بيعرّف إعادة المحاولة عند الفشل (3 مرات كل دقيقة)...
schtasks /Change /TN "ElNahasServer" /RI 1 /DU 9999:59 /F >nul 2>&1
set "PASS="

echo.
echo   ✅ تم. السيرفر هيقوم لوحده مع بدء الجهاز من غير أي تسجيل دخول.
echo   للتأكد: شغّل "اختبر-التشغيل-التلقائي.bat"
echo   للإلغاء: شغّل "remove-autostart.bat"
echo.
pause
exit /b 0

:nofiles
echo   ✖ ملفات ناقصة: لازم server.js و run-hidden.vbs يكونوا في نفس الفولدر.
pause
exit /b 1

:fail
echo   ✖ فشل تعريف المهمة. شغّل الملف ده كـ«تشغيل كمسؤول».
pause
exit /b 1
