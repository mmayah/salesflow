/* لقطات لوجو GAMA — صفحة إعدادات المطور + كارت GAMA في الإعدادات (فاتح/غامق) */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=11900+Math.floor(Math.random()*400);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-gama-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1100,1000','--force-device-scale-factor=2','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,240));return null}
 return d.result?d.result.value:null};
const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(f,Buffer.from(r.result.data,'base64'));console.log('shot',f)};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1100,height:1000,deviceScaleFactor:2,mobile:false});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
/* جلسة مطوّر */
await ev(`(async()=>{const uk='nahhas.users',sk='nahhas.session';
 const us=JSON.parse(localStorage.getItem(uk));us.users=us.users.filter(x=>x.u!=='gama');
 us.users.push({u:'gama',name:'GAMA SOLUTIONS',role:'dev',salt:'x',hash:'x',perm:{pages:[],acts:[]},created:new Date().toISOString()});
 localStorage.setItem(uk,JSON.stringify(us));localStorage.setItem(sk,JSON.stringify({u:'gama',t:Date.now()}));return 1})()`);
await send('Page.reload');await sleep(5000);
const info=await ev(`(async()=>{
 go('devset');await new Promise(r=>setTimeout(r,1200));
 const head=document.querySelector('.gama-head');
 const img=head?head.querySelector('img.scr-only'):null;
 const r1=img?img.getBoundingClientRect():null;
 const vis1=img?getComputedStyle(img).display:null;
 const prt=head?head.querySelector('img.prt-only'):null;
 const vis2=prt?getComputedStyle(prt).display:null;
 return JSON.stringify({route:location.hash,src:img?img.getAttribute('src'):'',w:r1?Math.round(r1.width):0,h:r1?Math.round(r1.height):0,vis1,vis2,natural:img?img.naturalWidth:0})})()`);
console.log('DEVSET',info);
await shot('/downloads/gama-1-devset.png');
/* كارت GAMA في الإعدادات — فاتح */
const l=await ev(`(async()=>{
 const raw0=JSON.parse(localStorage.getItem('nahhas.v1'));raw0.cfg.ui=raw0.cfg.ui||{};raw0.cfg.ui.dark=false;localStorage.setItem('nahhas.v1',JSON.stringify(raw0));applyUI();
 go('settings');await new Promise(r=>setTimeout(r,1200));
 const p=[...document.querySelectorAll('.panel')].find(x=>x.textContent.indexOf('GAMA SOLUTIONS')>=0);
 const img=p?p.querySelector('img.gama-logo'):null;
 const r=img?img.getBoundingClientRect():null;
 return JSON.stringify({route:location.hash,src:img?img.getAttribute('src'):'',w:r?Math.round(r.width):0,h:r?Math.round(r.height):0})})()`);
console.log('SETTINGS_LIGHT',l);
await shot('/downloads/gama-2-settings-light.png');
/* كارت GAMA — غامق */
const d=await ev(`(async()=>{
 const raw=JSON.parse(localStorage.getItem('nahhas.v1'));raw.cfg.ui=raw.cfg.ui||{};raw.cfg.ui.dark=true;localStorage.setItem('nahhas.v1',JSON.stringify(raw));applyUI();
 go('settings');await new Promise(r=>setTimeout(r,1200));
 const p=[...document.querySelectorAll('.panel')].find(x=>x.textContent.indexOf('GAMA SOLUTIONS')>=0);
 const img=p?p.querySelector('img.gama-logo'):null;
 return JSON.stringify({src:img?img.getAttribute('src'):'',dark:document.documentElement.getAttribute('data-dark')||document.body.className})})()`);
console.log('SETTINGS_DARK',d);
await shot('/downloads/gama-3-settings-dark.png');
try{ch.kill()}catch(e){}
process.exit(0);
