/* لقطات: تاب العضويات في صفحة المرضى + ملصق الباركود + لوحة الأصناف قرب الانتهاء */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6320+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-vs-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير النظام','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
await call('/api/users',AT,'POST',{users:[admin,
 mkUser('mgr1','أ. سامي','manager',['patients','ct','settings','materials','stock','accounts','reports'],
  ['expense','supplierEdit','stockEdit','poNew','patientEdit','collect','chargeAdd','rxNew','invNew'])]});
function addDays(iso,n){const d=new Date(String(iso)+'T00:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const ps=[{id:940001,no:'5001',name:'محمد أحمد',phone:'01000000001',docs:[]}];
const clinics=[{id:9601,name:'عيادة الباطنة'},{id:9602,name:'عيادة الأطفال'}];
const doctors=[{id:9611,name:'د. أحمد سامي',clinic:9601}];
const services=[{id:9651,name:'كشف باطنة',cat:'كشف',price:0,clinic:9601,cc:0,deleted:false},
 {id:9652,name:'كشف أطفال',cat:'كشف',price:150,clinic:9602,cc:0,deleted:false}];
await call('/api/save',AT,'POST',{saveId:'z1',ops:{patients:ps,clinics,doctors,services},del:{},newIds:{},meta:{}});
const DBG=9700;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pw-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,200))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,300);
 return r.result&&r.result.result?r.result.result.value:null};
const clean=async()=>{await ev("(()=>{try{sessionStorage.clear()}catch(e){};window.__nhLoop=false;['nh-stale','nh-dbwarn','nh-loopbar'].forEach(i=>{const s=document.getElementById(i);if(s)s.remove()});return 1})()");await sleep(150)};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(1500);
await ev("(()=>{try{localStorage.clear()}catch(e){}return 1})()");
await send('Page.navigate',{url:BASE+'/'});await sleep(1800);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='mgr1';ins[1].value='Test1234';"
 +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
 +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(3000);
const shot=async f=>{await clean();const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};
await ev("go('patient-940001');1");await sleep(1500);
await ev("patDraw('book',940001);1");await sleep(900);
console.log('hint',JSON.stringify(await ev("(()=>{const h=document.querySelector('.pdr-hint');return {cls:h?h.className:'',txt:h?h.textContent.trim().slice(0,90):''}})()")));
await shot('/tmp/zero-book.png');
/* احجز على العيادة اللي سعرها صفر */
console.log('book',JSON.stringify(await ev("(async()=>{const f=document.querySelector('.pdr-box form');"
 +"f.querySelector('[name=time]').value='10:15';"
 +"f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(r=>setTimeout(r,1500));const s=store();const a=(s.appts||[])[0];"
 +"return {appts:(s.appts||[]).length,id:a?a.id:0,fee:a?a.fee:null,route:route}})()")));
console.log('done',JSON.stringify(await ev("(async()=>{const s=store(),a=(s.appts||[])[0];const inv0=(s.invoices||[]).length,chg0=(s.charges||[]).length;"
 +"apptDone(a.id);await new Promise(r=>setTimeout(r,1200));const s2=store();const a2=(s2.appts||[])[0];"
 +"const sw=document.querySelector('.swal2-html-container');"
 +"return {invBefore:inv0,invAfter:(s2.invoices||[]).length,chgAfter:(s2.charges||[]).length,"
 +"status:a2.status,noFee:!!a2.noFee,invId:a2.invId||0,swal:sw?sw.textContent.trim().slice(0,80):'',"
 +"btn:[...document.querySelectorAll('.swal2-confirm')].map(x=>x.textContent.trim())}})()")));
await sleep(300);
await shot('/tmp/zero-alert.png');
await ev("try{Swal.close()}catch(e){};1");await sleep(600);
console.log('tl',JSON.stringify(await ev("(()=>{const rows=[...document.querySelectorAll('.ptl-row')].map(x=>x.textContent.replace(/\s+/g,' ').trim());"
 +"return {n:rows.length,noCharge:rows.filter(t=>t.indexOf('بدون تحميل')>=0).length,first:rows.slice(0,2)}})()")));
await shot('/tmp/zero-timeline.png');
console.log('srv',JSON.stringify(await ev("(async()=>{const s=store();const sv=s.services.find(x=>+x.id===9652);"
 +"srvPrice(9652,0);await new Promise(r=>setTimeout(r,600));const s2=store();const sv2=s2.services.find(x=>+x.id===9652);"
 +"const sw=document.querySelector('.swal2-html-container');"
 +"return {before:sv.price,after:sv2.price,title:(document.querySelector('.swal2-title')||{}).textContent||'',msg:sw?sw.textContent.slice(0,60):''}})()")));
await sleep(300);await shot('/tmp/zero-srv.png');
console.log('errs',errs.slice(0,4));
console.log('end');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
