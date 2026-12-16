import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9821;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-rl-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();let errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,120))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4000);
for(const u of ['demo','reception','nurse','pharmacy','cashier','doctor']){
 await ev("(()=>{try{localStorage.setItem('nahhas.session',JSON.stringify({u:'"+u+"',t:Date.now()}))}catch(e){};return 1})()");
 await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/?u='+u+Date.now()});await sleep(2600);
 const who=await ev("(curUser()||{}).u||''");
 const pages=String(await ev("PAGE_DEF.filter(p=>canPage(p[0])).map(p=>p[0]).join(',')")).split(',');
 const out={user:who,allowed:pages.length,pages:pages.slice(0,10)};
 // كل شاشة مسموحة تفتح بدون خطأ
 let bad=[];
 for(const p of pages){const b=errs.length;await ev("go('"+p+"');1");await sleep(120);
  const len=await ev("(document.getElementById('app')||{}).innerText.length||0");
  if(errs.length>b||len<40)bad.push(p+':'+(errs.length>b?'ERR':'empty'))}
 out.bad=bad.slice(0,6);
 console.log(JSON.stringify(out));
 errs=[];
}
try{ch.kill()}catch(e){}
process.exit(0);
