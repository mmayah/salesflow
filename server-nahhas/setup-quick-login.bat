@echo off
chcp 65001 >nul
title El-Nahas - Quick login m / m
cd /d "%~dp0"
echo.
echo ================================================================
echo   دخول سريع للاختبار - El-Nahas Server
echo ----------------------------------------------------------------
echo   الملف ده بيعمل مستخدم باسم:  m
echo   وكلمة سر:                     m     (+ حساب المطور mm / mm)
echo   ده حساب مدير المستشفى - كل الصلاحيات. وحساب المطور mm/mm بيتظبط كمان.
echo   لو المستخدم موجود، بيحدّث كلمة السر ويرجّعه مدير شغال.
echo ================================================================
echo.
if exist "%~dp0data\data\nahhas.db" (
  echo   لقيت قاعدة البيانات في مكان غلط - data\data - بصلّحها لوحدي...
)
if exist "%~dp0data\*.zip" (
  echo   تنبيه: فيه ملف مضغوط جوه مجلد data.
  echo   الحزمة بتتفك في فولدر النسخة نفسه - اللي فيه server.js - مش جوه data.
)
rem 0.36.216: الحسابات بتتكتب والسيرفر واقف — وإلا الدخول مش بيشوفها غير بعد إعادة تشغيل
call "%~dp0_stop-srv.bat"
if errorlevel 1 (pause & exit /b 1)

if exist "%~dp0node.exe" (
  "%~dp0node.exe" "%~dp0server.js" --quick-login
  goto :done
)
if exist "%~dp0El-Nahas-Server.exe" (
  "%~dp0El-Nahas-Server.exe" --quick-login
  goto :done
)
where node >nul 2>nul
if errorlevel 1 (
  echo   [X] مفيش node.exe في الفولدر، ومفيش Node على الجهاز.
  echo       انسخ مجلد البرنامج كامل من ملف الإصدار - فيه node.exe -
  echo       وبعدها شغّل الملف ده تاني.
  echo.
  pause
  exit /b 1
)
node "%~dp0server.js" --quick-login
:done
set "RC=%errorlevel%"
echo.
if not "%RC%"=="0" (
  echo   [!] ماحصلش - كود %RC%. شوف الرسالة اللي فوق.
  echo.
  pause
  exit /b %RC%
)
if exist "%~dp0data\nahhas.db" echo   قاعدة البيانات في مكانها الصح: data\nahhas.db
echo   تمام - ادخل بـ  m / m  (مدير المستشفى)  أو  mm / mm  (حساب المطور)
echo.
echo   !!! الحساب ده للاختبار على اللاب بس. قبل تشغيل المستشفى
echo       غيّر كلمة السر لباسورد قوي - السيرفر فيه بيانات مرضى.
echo.
call "%~dp0_start-srv.bat"
pause
exit /b 0
