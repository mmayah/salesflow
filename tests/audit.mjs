import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9790;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-aud-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1440,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,140))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
const pages=await ev("PAGE_DEF.map(p=>p[0]).join(',')");
const routes=String(pages).split(',');
const out=[];
for(const r of routes){
 const before=errs.length;
 await ev("go('"+r+"');1");await sleep(700);
 const o=await ev("(()=>{const t=(document.getElementById('app')||document.body).innerText||'';"
  +"const dead=[...document.querySelectorAll('[onclick]')].map(b=>String(b.getAttribute('onclick')))"
  +".filter(x=>{const m=x.match(/^\\s*([A-Za-z_$][\\w$]*)\\s*\\(/);return m&&typeof window[m[1]]!=='function'}).slice(0,4);"
  +"return {len:t.length,soon:/قريبا|قريبًا|تحت الإنشاء|قيد الإنشاء/.test(t),dead:dead,route:route}})()");
 out.push({r,route:o.route,len:o.len,soon:o.soon,dead:o.dead,errs:errs.length-before});
}
const bad=out.filter(x=>x.len<120||x.soon||x.dead.length||x.errs);
console.log('pages',out.length,'suspicious',bad.length);
bad.slice(0,25).forEach(b=>console.log(JSON.stringify(b)));
console.log('errsTotal',errs.length,JSON.stringify(errs.slice(0,5)));
try{ch.kill()}catch(e){}
process.exit(0);
