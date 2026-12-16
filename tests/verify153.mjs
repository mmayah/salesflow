import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9807;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-v153-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,140))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,160);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
/* ١) شاشة التقارير */
await ev("go('reports');1");await sleep(1200);
console.log('reports',JSON.stringify(await ev("(()=>{const t=(document.getElementById('app')||{}).innerText||'';return {len:t.length,hasTitle:/التقارير/.test(t),route:route}})()")));
/* ٢) إلغاء حجز */
console.log('cancel',JSON.stringify(await ev("(async()=>{const s=store();const a=(s.appts||[]).filter(x=>x.status==='waiting')[0];if(!a)return 'no appt';"
 +"apptCancel(a.id);await new Promise(x=>setTimeout(x,600));const b=document.querySelector('.swal2-confirm');if(b)b.click();await new Promise(x=>setTimeout(x,900));"
 +"const a2=store().appts.find(x=>x.id===a.id);return {status:a2.status,at:!!a2.cancelledAt}})()")));
/* ٣) حجز من شاشة العيادات: الدكتور إجباري والشرائح ظاهرة */
console.log('queue',JSON.stringify(await ev("(async()=>{go('queue');await new Promise(x=>setTimeout(x,700));"
 +"bookPid=940001;qClinic=9601;bookDoc=0;render();await new Promise(x=>setTimeout(x,800));"
 +"const sel=document.querySelector('form.fcard select[name=doctor]');const slots0=document.querySelectorAll('.slots-g .slot').length;"
 +"const freeTime=document.querySelector('form.fcard input[type=time]');"
 +"bookDoc=9611;render();await new Promise(x=>setTimeout(x,800));const slots1=document.querySelectorAll('.slots-g .slot').length;"
 +"return {hasSelect:!!sel,required:sel?sel.required:null,firstOpt:sel?sel.options[0].textContent.trim():'',slotsBefore:slots0,slotsAfterPick:slots1,freeTime:!!freeTime}})()")));
/* ٤) الطباعة: أزرار ملف المريض مخفية */
await ev("go('patient-940001');1");await sleep(1200);
await send('Emulation.setEmulatedMedia',{media:'print'});
console.log('print',JSON.stringify(await ev("(()=>{const q=s=>{const e=document.querySelector(s);return e?getComputedStyle(e).display:'none-el'};"
 +"return {quick:q('.patquick'),btns:q('.quick.patab'),crumb:q('.crumb'),rowBtn:q('.ptl-row button'),demoBar:q('#nh-demo-bar')}})()")));
await send('Emulation.setEmulatedMedia',{media:''});
/* ٥) كل الشاشات بدون ReferenceError */
const pages=String(await ev("PAGE_DEF.map(p=>p[0]).join(',')")).split(',');
let bad=0;
for(const r of pages){const b=errs.length;await ev("go('"+r+"');1");await sleep(220);
 if(errs.length>b){bad++;console.log('ERR@'+r,errs[errs.length-1])}}
console.log('sweep',JSON.stringify({pages:pages.length,withErrors:bad,totalErrs:errs.length}));
try{ch.kill()}catch(e){}
process.exit(0);
