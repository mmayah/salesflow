@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "%~dp0_was_running.flag" (
  echo   Run start.bat so the server reads the new accounts.
  exit /b 0
)
del "%~dp0_was_running.flag" >nul 2>&1
if exist "%~dp0paused.flag" del "%~dp0paused.flag" >nul 2>&1
start "" /min "%~dp0start.bat"
timeout /t 4 >nul
exit /b 0
