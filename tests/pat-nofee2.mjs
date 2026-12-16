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
const services=[{id:9651,name:'كشف باطنة',cat:'كشف',price:0,clinic:9601,cc:0,deleted:false},
 {id:9652,name:'استشارة باطنة',cat:'استشارة',price:150,clinic:9601,cc:0,deleted:false}];
await call('/api/save',AT,'POST',{saveId:'nf2',ops:{patients:ps,clinics,services},del:{},newIds:{},meta:{}});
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
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='rec1';ins[1].value='Test1234';"
 +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
 +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(3000);
const shot=async f=>{await clean();const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};
await ev("go('patient-940001');1");await sleep(1500);
console.log('who',JSON.stringify(await ev("(()=>{const u=curUser();return {u:u?u.u:'',canP:canEditPrices(),ov:canPriceOverride()}})()")));
await ev("patDraw('book',940001);1");await sleep(800);
await ev("(async()=>{const f=document.querySelector('.pdr-box form');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,1400));return 1})()");
await ev("(()=>{const s=store();apptDone((s.appts||[])[0].id);return 1})()");await sleep(1200);
console.log('alert',JSON.stringify(await ev("(()=>{const h=document.querySelector('.swal2-html-container');"
 +"return {html:h?h.textContent.split(String.fromCharCode(10)).join(' ').slice(0,140):'',"
 +"btns:[...document.querySelectorAll('.swal2-confirm,.swal2-deny,.swal2-cancel')].map(x=>x.textContent.trim())}})()")));
await shot('/tmp/nofee-rec.png');
/* زرار «حمّل الخدمة يدويًا» */
console.log('openChg',JSON.stringify(await ev("(async()=>{const b=[...document.querySelectorAll('.swal2-confirm')][0];if(b)b.click();await new Promise(r=>setTimeout(r,900));"
 +"const f=document.querySelector('.pdr-box form');const sel=f?f.querySelector('select[onchange*=chgPick]'):null;const pr=f?f.querySelector('[name=price]'):null;"
 +"return {drawer:!!document.querySelector('.pdr-box'),picker:!!sel,priceRO:pr?pr.readOnly:null}})()")));
console.log('save',JSON.stringify(await ev("(async()=>{const f=document.querySelector('.pdr-box form');"
 +"const sel=f.querySelector('select[onchange*=chgPick]');sel.value='9652';sel.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,400));"
 +"const pr=f.querySelector('[name=price]');const cat=pr.value;pr.value='120';"
 +"const why=f.querySelector('[name=why]');if(why)why.value='اتفاق مع المريض';"
 +"f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(r=>setTimeout(r,1400));const s=store();const c=(s.charges||[])[0];"
 +"return {cat:cat,price:c?c.price:null,net:c?c.net:null,edit:c&&c.priceEdit?{from:c.priceEdit.from,to:c.priceEdit.to,why:c.priceEdit.why,by:c.priceEdit.by}:null,"
 +"svcPrice:(s.services.find(x=>+x.id===9652)||{}).price}})()")));
console.log('edits',JSON.stringify(await ev("(()=>{const s=store();const rows=(s.charges||[]).filter(c=>c.priceEdit).length;"
 +"go('price-edits');const t=document.body.innerText;return {rows:rows,route:route,hasTable:/تعديلات الأسعار/.test(t),hasRow:/اتفاق/.test(t)}})()")));
await sleep(900);await shot('/tmp/price-edits.png');
console.log('lock',JSON.stringify(await ev("(()=>{const s=store();s.cfg.priceOverride=false;save(s);go('patient-940001');return 1})()")));
await sleep(1200);
await ev("patDraw('chg',940001);1");await sleep(700);
console.log('locked',JSON.stringify(await ev("(()=>{const f=document.querySelector('.pdr-box form');const pr=f?f.querySelector('[name=price]'):null;return {priceRO:pr?pr.readOnly:null}})()")));
console.log('errs',errs.slice(0,4));
console.log('end');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
