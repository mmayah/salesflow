@echo off
chcp 65001 >nul
title El-Nahas Hospital - Install Service
cd /d "%~dp0"
setlocal EnableExtensions
echo Installing El-Nahas server as a Windows service (needs Administrator)...
if exist "node.exe" ("%~dp0node.exe" winsvc.js install) else (node winsvc.js install)
if errorlevel 1 (
  echo FAILED - see data\install-diagnosis.txt
  pause
  exit /b 1
)
echo Done. Check with: sc query ElNahasServer  or  schtasks /Query /TN ElNahasServer
pause
