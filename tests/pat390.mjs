import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9797;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-p390-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,120))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
await ev("go('patient-940001');1");await sleep(1600);
console.log('quick',JSON.stringify(await ev("(()=>{const q=document.querySelector('.patquick');if(!q)return 'none';const bs=[...q.querySelectorAll('.pq')];return {n:bs.length,txt:bs.map(b=>b.textContent.trim()),h:Math.round(bs[0].getBoundingClientRect().height),tel:(bs[0].getAttribute('href')||'')}})()")));
await shot('/tmp/p390-patient.png');
console.log('small',JSON.stringify(await ev("(()=>{const s=[];document.querySelectorAll('button,.add').forEach(b=>{const r=b.getBoundingClientRect();if(r.width>0&&r.height>0&&r.height<40)s.push(Math.round(r.height)+':'+(b.textContent||'').trim().slice(0,10))});return {n:s.length,ex:s.slice(0,6)}})()")));
console.log('errs',errs.slice(0,3));
try{ch.kill()}catch(e){}
process.exit(0);
