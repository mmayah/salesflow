@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "%~dp0paused.flag" del "%~dp0paused.flag" >nul 2>&1
if not exist "%~dp0data\boot-ok.flag" (
  start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0splash.ps1"
)
if exist "%~dp0run-hidden.vbs" (
  start "" /b wscript.exe //nologo "%~dp0run-hidden.vbs"
) else (
  call "%~dp0start.cmd"
)
exit /b 0
