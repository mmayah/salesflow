import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=9801;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-sl-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.split('\n')[0].slice(0,120))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,160);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
/* دكتور بشيفت بيغطي الوقت الحالي */
await ev("(()=>{const s=store();s.doctors.push({id:9699,name:'د. شيفت مسائي',clinic:9601,fee:250,from:'00:00',to:'23:59',slot:30,days:[0,1,2,3,4,5,6],off:[],deleted:false});save(s);return 1})()");
await ev("go('patient-940001');1");await sleep(1200);
await ev("patDraw('book',940001);1");await sleep(700);
await ev("patBookDoc(9699);1");await sleep(900);
console.log('slots',JSON.stringify(await ev("(()=>{const g=document.querySelectorAll('.slots-g .slot');return {n:g.length,first:[...g].slice(0,4).map(x=>x.textContent.trim()),last:[...g].slice(-2).map(x=>x.textContent.trim()),now:NOWT()}})()")));
/* حجز أول شريحة */
console.log('book1',JSON.stringify(await ev("(async()=>{const b=document.querySelectorAll('.slots-g .slot')[0];const t=b.textContent.trim();b.click();await new Promise(r=>setTimeout(r,600));"
 +"const f=document.querySelector('.pdr-box form');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,1400));"
 +"const s=store();const a=(s.appts||[]).filter(x=>+x.doctor===9699);return {slot:t,booked:a.length,times:a.map(x=>x.time)}})()")));
/* نفس الشريحة تاني → لازم يترفض */
console.log('dup',JSON.stringify(await ev("(async()=>{patDraw('book',940001);await new Promise(r=>setTimeout(r,600));patBookDoc(9699);await new Promise(r=>setTimeout(r,600));"
 +"bookTime=String(store().appts.filter(x=>+x.doctor===9699)[0].time).slice(0,5);render();await new Promise(r=>setTimeout(r,500));"
 +"const f=document.querySelector('.pdr-box form');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,900));"
 +"const t=document.querySelector('.swal2-title'),h=document.querySelector('.swal2-html-container');"
 +"return {title:t?t.textContent.trim():'',msg:h?h.textContent.trim().slice(0,60):'',booked:store().appts.filter(x=>+x.doctor===9699).length}})()")));
await ev("try{Swal.close()}catch(e){};1");await sleep(400);
/* وقت عدّى */
console.log('past',JSON.stringify(await ev("(async()=>{bookTime='09:00';render();await new Promise(r=>setTimeout(r,500));"
 +"const f=document.querySelector('.pdr-box form');if(!f)return 'noform';f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,900));"
 +"const t=document.querySelector('.swal2-title');return {title:t?t.textContent.trim():''}})()")));
console.log('errs',errs.slice(0,3));
try{ch.kill()}catch(e){}
process.exit(0);
