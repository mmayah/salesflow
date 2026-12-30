@echo off
chcp 65001 >nul
title El-Nahas Hospital - remove automatic start
schtasks /Delete /TN "ElNahasServer" /F >nul 2>&1
schtasks /Delete /TN "ElNahasServer-Logon" /F >nul 2>&1
schtasks /Delete /TN "ElNahasWatchdog" /F >nul 2>&1
pause
