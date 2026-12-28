@echo off
chcp 65001 >nul
title El Nahas Hospital - Network setup
cd /d "%~dp0"
setlocal EnableExtensions
set "PORT=8080"

echo ================================================================
echo  El Nahas Hospital - network / firewall setup
echo  (No internet needed)
echo ================================================================
echo.

echo --- 1) This PC addresses on the network ---
ipconfig | findstr /i "IPv4 IPv6 Gateway"
echo.
echo   Other devices open:  http://[the IPv4 address above]:%PORT%
echo.

echo --- 2) Opening port %PORT% in the firewall ---
netsh advfirewall firewall show rule name="El-Nahas-Server" >nul 2>&1
if not errorlevel 1 (
  echo   Rule already exists.
  goto verify
)

echo   Adding the rule...
netsh advfirewall firewall add rule name="El-Nahas-Server" dir=in action=allow protocol=TCP localport=%PORT% profile=any >nul 2>&1
netsh advfirewall firewall show rule name="El-Nahas-Server" >nul 2>&1
if not errorlevel 1 (
  echo   Added with netsh.
  goto verify
)

echo   netsh did not work - trying PowerShell...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try{ New-NetFirewallRule -DisplayName 'El-Nahas-Server' -Direction Inbound -Action Allow -Protocol TCP -LocalPort %PORT% -Profile Any -ErrorAction Stop | Out-Null; 'ok' } catch { 'fail: ' + $_.Exception.Message }"

:verify
netsh advfirewall firewall show rule name="El-Nahas-Server" >nul 2>&1
if errorlevel 1 (
  echo.
  echo   ============================================================
  echo   [!] The firewall rule could not be added automatically.
  echo   [!] Setup can continue, but other devices will not see the
  echo       server until you run this once as Administrator:
  echo.
  echo   netsh advfirewall firewall add rule name="El-Nahas-Server" dir=in action=allow protocol=TCP localport=%PORT%
  echo.
  echo   (Start menu - type cmd - right click - Run as administrator)
  echo   ============================================================
) else (
  echo   OK - port %PORT% is open in the firewall.
)

echo.
echo --- 3) Quick test ---
echo   On this PC:            http://127.0.0.1:%PORT%
echo   From another device:   http://[the IPv4 above]:%PORT%
echo   If the first works and the second does not: firewall, or a different network.
echo.
echo   Note: everything runs on the local network without internet.
echo   Arabic details: see README-AR.txt
echo.
pause
exit /b 0
