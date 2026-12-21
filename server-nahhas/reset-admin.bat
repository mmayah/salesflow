@echo off
chcp 65001 >nul
title El-Nahas - Reset admin account
cd /d "%~dp0"
echo.
echo ================================================================
echo   إعادة ضبط حساب المدير - El-Nahas Server
echo   Reset the admin account
echo ----------------------------------------------------------------
echo   الملف ده بيعمل حساب مدير مؤقت باسم admin.
echo   لو الحساب موجود بالفعل، بيغيّر كلمة السر بتاعته ويرجّعه مدير شغال.
echo   الحساب ده هو اللي بيدخل بيه على البرنامج من المتصفح.
echo ================================================================
echo.
rem 0.36.216: الحسابات بتتكتب والسيرفر واقف — وإلا الدخول مش بيشوفها غير بعد إعادة تشغيل
call "%~dp0_stop-srv.bat"
if errorlevel 1 (pause & exit /b 1)

if exist "%~dp0node.exe" (
  echo   المحرك: node.exe الموجود في الفولدر
  "%~dp0node.exe" "%~dp0server.js" --reset-admin %*
  goto :done
)
if exist "%~dp0El-Nahas-Server.exe" (
  echo   المحرك: El-Nahas-Server.exe
  "%~dp0El-Nahas-Server.exe" --reset-admin %*
  goto :done
)
where node >nul 2>nul
if errorlevel 1 (
  echo   [X] مفيش node.exe في الفولدر، ومفيش Node متسطّب على الجهاز.
  echo       انسخ مجلد البرنامج كامل من ملف الإصدار - فيه node.exe -
  echo       وبعدها شغّل الملف ده تاني.
  echo.
  pause
  exit /b 1
)
echo   المحرك: node الموجود على الجهاز
node "%~dp0server.js" --reset-admin %*
:done
set "RC=%errorlevel%"
echo.
if not "%RC%"=="0" (
  echo   [!] الحساب ماتعدّلش - كود %RC%.
  echo       لو الرسالة فوق بتقول إن السيرفر شايل قاعدة البيانات:
  echo       شغّل stop.bat الأول وبعدها شغّل الملف ده تاني.
  echo.
  pause
  exit /b %RC%
)
echo   خلاص - تقدر تشغّل start.bat وتدخل بالحساب اللي فوق.
echo.
call "%~dp0_start-srv.bat"
pause
exit /b 0
