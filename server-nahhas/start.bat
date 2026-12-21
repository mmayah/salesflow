@echo off
chcp 65001 >nul
title النحاس — تشغيل السيرفر
cd /d "%~dp0"
if exist "%~dp0paused.flag" del "%~dp0paused.flag" >nul 2>&1
call "%~dp0start.cmd"
