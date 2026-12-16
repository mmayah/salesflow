import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||10151);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-shot-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4400);
// دخول مدير + نسخة أمان موجودة
await ev(`(()=>{const us=usersStore();const adm=(us.users||[]).find(u=>u.role==='dev')||(us.users||[]).find(u=>u.role==='admin');
 localStorage.setItem('nahhas.session',JSON.stringify({u:adm.u,t:Date.now()}));bkPreSnapshot();
 localStorage.setItem('nahhas.v1',localStorage.getItem('nahhas.v1')||'');return 1})()`);
await ev("go('settings-backup');1");await sleep(1400);
const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
fs.writeFileSync('/downloads/shot-169-backup.png',Buffer.from(shot.result.data,'base64'));
console.log('backup shot',Math.round(Buffer.from(shot.result.data,'base64').length/1024)+'KB');
// تقرير الصيدلية اليومي: نطبع الورقة نفسها
const html=await ev(`(()=>{let out='';window.accPrint=h=>{out=String(h||'')};printPharmDay(TODAY());return out})()`);
console.log('pharmday html length',html?html.length:0);
await ev(`(()=>{const d=document.createElement('div');d.id='pp';d.style.background='#fff';d.innerHTML=${JSON.stringify(html||'')};document.body.appendChild(d);return 1})()`);
await sleep(400);
const pdf=await send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,media:'print'});
fs.writeFileSync('/downloads/shot-169-pharmday.pdf',Buffer.from(pdf.result.data,'base64'));
console.log('pharmday pdf',Math.round(Buffer.from(pdf.result.data,'base64').length/1024)+'KB');
try{ch.kill()}catch(e){}
process.exit(0);
