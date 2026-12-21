@echo off
chcp 65001 >nul
rem 0.36.216: بيرجّع السيرفر بعد الكتابة في قاعدة البيانات
cd /d "%~dp0"
if not exist "%~dp0_was_running.flag" (
  echo   شغّل start.bat عشان السيرفر يقرأ الحسابات الجديدة.
  exit /b 0
)
del "%~dp0_was_running.flag" >nul 2>&1
if exist "%~dp0paused.flag" del "%~dp0paused.flag" >nul 2>&1
echo   بشغّل السيرفر تاني...
start "" /min "%~dp0start.bat"
timeout /t 4 >nul
echo   ✅ اتعمل الحساب وشغّلت السيرفر من جديد.
exit /b 0
