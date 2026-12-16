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
  ['expense','supplierEdit','stockEdit','poNew','patientEdit','collect','chargeAdd','rxNew','invNew']),
 mkUser('rec1','أ. هدى — استقبال','manager',['patients','invoices'],
  ['patientEdit','collect','chargeAdd','invNew'])]});
function addDays(iso,n){const d=new Date(String(iso)+'T00:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const ps=[{id:940001,no:'5001',name:'محمد أحمد',phone:'01000000001',docs:[]}];
const clinics=[{id:9601,name:'عيادة الباطنة'}];
const services=[{id:9651,name:'كشف باطنة',cat:'كشف',price:0,clinic:9601,cc:0,deleted:false}];
await call('/api/save',AT,'POST',{saveId:'nf1',ops:{patients:ps,clinics,services},del:{},newIds:{},meta:{}});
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
await ev("patDraw('book',940001);1");await sleep(800);
await ev("(async()=>{const f=document.querySelector('.pdr-box form');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,1400));return 1})()");
await ev("(()=>{const s=store();const a=(s.appts||[])[0];apptDone(a.id);return 1})()");await sleep(1200);
console.log('who',JSON.stringify(await ev("(()=>{const u=curUser();return {u:u?u.u:'',role:u?u.role:'',pages:u?u.perm.pages:[],canP:canEditPrices(),isAdm:isAdmin()}})()")));
console.log('alert',JSON.stringify(await ev("(()=>{const t=document.querySelector('.swal2-title'),h=document.querySelector('.swal2-html-container');"
 +"return {title:t?t.textContent.trim():'',html:h?h.textContent.split(String.fromCharCode(10)).join(' ').slice(0,120):'',"
 +"btns:[...document.querySelectorAll('.swal2-confirm,.swal2-deny,.swal2-cancel')].map(x=>x.textContent.trim())}})()")));
await shot('/tmp/nofee-rec.png');
console.log('deny',JSON.stringify(await ev("(async()=>{const b=[...document.querySelectorAll('.swal2-deny')][0];if(b)b.click();await new Promise(r=>setTimeout(r,800));"
 +"const s=store();return {reqs:(s.apprReq||[]).filter(r=>r.kind==='price'&&r.status==='pending').length}})()")));
await ev("(()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){};return 1})()");
await send('Page.navigate',{url:BASE+'/'});await sleep(2200);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='mgr1';ins[1].value='Test1234';"
 +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
 +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(3000);
await ev("go('settings');1");await sleep(1800);
console.log('who2',JSON.stringify(await ev("(()=>{const u=curUser();return {u:u?u.u:'',role:u?u.role:'',pages:u?u.perm.pages:[],txt:document.body.innerText.slice(0,120)}})()")));
console.log('inbox',JSON.stringify(await ev("(()=>{const t=document.body.innerText;return {hasBox:/طلبات سعر ناقص/.test(t),hasSetting:/سعر البند على الفاتورة/.test(t)}})()")));
await shot('/tmp/nofee-mgr.png');
console.log('resolve',JSON.stringify(await ev("(async()=>{srvPrice(9651,200);await new Promise(r=>setTimeout(r,900));const s=store();"
 +"return {price:(s.services.find(x=>+x.id===9651)||{}).price,pending:(s.apprReq||[]).filter(r=>r.kind==='price'&&r.status==='pending').length,done:(s.apprReq||[]).filter(r=>r.kind==='price'&&r.status==='done').length}})()")));
console.log('errs',errs.slice(0,4));
console.log('end');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
