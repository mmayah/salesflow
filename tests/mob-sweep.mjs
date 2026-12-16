import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9770;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-sweep-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1440,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR';
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
const routes=['today','patients','queue','invoices','accounts','inpatient','pharmacy','stock','reports','settings','settings-price','patient-940001','hr','materials'];
for(const r of routes){
 await ev("go('"+r+"');1");await sleep(900);
 if(['patients','invoices','accounts','settings-price','patient-940001','today','pharmacy'].includes(r)){
  const rr=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/m390-'+r.replace(/[^a-z0-9]/gi,'')+'.png',Buffer.from(rr.result.data,'base64'));}
 const o=await ev("(()=>{const w=innerWidth;const sw=document.documentElement.scrollWidth;const bad=[];"
  +"document.querySelectorAll('body *').forEach(el=>{const rc=el.getBoundingClientRect();if(rc.width>0&&rc.right>w+2){const t=(el.className||'')+'|'+el.tagName;if(bad.indexOf(t)<0)bad.push(t)}});"
  +"const tbl=document.querySelectorAll('table.ptbl,table.utbl').length;const cards=document.querySelectorAll('.mcard,.tbl-card').length;"
  +"return {w:w,sw:sw,over:sw-w,bad:bad.slice(0,4),tbl:tbl}})()");
 console.log(r, JSON.stringify(o));
}
try{ch.kill()}catch(e){}
process.exit(0);
