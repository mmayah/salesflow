@echo off
chcp 65001 >nul
title سيرفر العيادة - GAMA SOLUTIONS
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js مش متثبت على الجهاز ده.
  echo نزّله من https://nodejs.org  ثم شغل الملف ده تاني.
  pause
  exit /b
)
node "%~dp0server.js"
pause
