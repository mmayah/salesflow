@echo off
chcp 65001 >nul
title El-Nahas Hospital
cd /d "%~dp0"
set "NODE=%~dp0node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" find-server.js 10 > "%TEMP%\nh_found.json" 2>nul
"%NODE%" -e "const fs=require('fs');let a=[];try{a=JSON.parse(fs.readFileSync(process.env.TEMP+'\\nh_found.json','utf8'))}catch(e){};if(!a.length){process.exit(2)};if(a.length>1){let h='<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><title>اختر الخادم</title><body style=\'font-family:Tahoma;padding:30px\'><h2>أكثر من خادم ظهر على الشبكة</h2>'+a.map(x=>'<p><a style=\'font-size:18px\' href=\'http://'+x.ip+':'+x.port+'\'>http://'+x.ip+':'+x.port+' — نسخة '+x.ver+'</a></p>').join('')+'</body></html>';fs.writeFileSync(process.env.TEMP+'\\nh_choose.html',h);require('child_process').spawn('cmd',['/c','start','',process.env.TEMP+'\\nh_choose.html'],{detached:true,stdio:'ignore'}).unref();process.exit(0)};const u='http://'+a[0].ip+':'+a[0].port;try{fs.writeFileSync(require('path').join(__dirname,'server-url.txt'),u,'utf8')}catch(e){};require('child_process').spawn('cmd',['/c','start','chrome','--new-window',u],{detached:true,stdio:'ignore'}).unref();setTimeout(()=>{require('child_process').spawn('cmd',['/c','start','',u],{detached:true,stdio:'ignore'}).unref()},1500);process.exit(0)"
if errorlevel 2 start "" "%~dp0notfound.html"
exit /b 0
