import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE='http://demo.github.io:8099/nahhas/';
const DBG=9760;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-demo-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,200);
 return r.result&&r.result.result?r.result.result.value:null};
const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE});await sleep(4500);
console.log('seed',JSON.stringify(await ev("(()=>{const s=JSON.parse(localStorage.getItem('nahhas.v1')||'{}');const u=JSON.parse(localStorage.getItem('nahhas.users')||'{}');"
 +"return {pat:(s.patients||[]).length,inv:(s.invoices||[]).length,appts:(s.appts||[]).length,users:(u.users||[]).length,"
 +"banner:!!document.getElementById('nh-demo-bar'),who:(curUser()||{}).u||'',route:route}})()")));
await shot('/tmp/demo-home.png');
console.log('dash',JSON.stringify(await ev("(()=>{const t=document.body.innerText;return {cards:document.querySelectorAll('.card').length,txt:t.slice(0,160).replace(/\\s+/g,' ')}})()")));
await ev("go('patients');1");await sleep(1200);await shot('/tmp/demo-patients.png');
await ev("go('invoices');1");await sleep(1200);await shot('/tmp/demo-invoices.png');
console.log('errs',errs.slice(0,4));
console.log('end');
try{ch.kill()}catch(e){}
process.exit(0);
