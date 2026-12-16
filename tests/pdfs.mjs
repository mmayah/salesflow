import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9809;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pdf-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
const inv=await ev("(store().invoices||[]).filter(v=>!v.canceled)[0].id");
const pid=await ev("(store().patients||[])[0].id");
const adm=await ev("(store().admissions||[]).filter(a=>a.status==='active')[0].id");
const jobs=[['invoice','inv-'+inv],['ledger','patacc-'+pid],['reports','reports'],['wristband','band-'+pid],['discharge','admout-'+adm],['patient-file','patient-'+pid]];
for(const [name,route] of jobs){
 await ev("go('"+route+"');1");await sleep(1400);
 const r=await send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,media:'print'});
 if(r.result&&r.result.data){fs.writeFileSync('/tmp/pdf-'+name+'.pdf',Buffer.from(r.result.data,'base64'));console.log(name,'ok',Math.round(Buffer.from(r.result.data,'base64').length/1024)+'KB')}
 else console.log(name,'FAIL');
}
try{ch.kill()}catch(e){}
process.exit(0);
