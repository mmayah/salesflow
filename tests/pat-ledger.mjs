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
const clinics=[{id:9601,name:'عيادة الباطنة'}];
const services=[{id:9651,name:'كشف باطنة',cat:'كشف',price:200,clinic:9601,cc:0,deleted:false}];
const invoices=[{id:97001,no:'1',patient:940001,date:t,clinic:9601,items:[{name:'كشف باطنة',price:200,qty:1,charge:0}],disc:0,paid:0,payer:'cash',notes:'',by:'اختبار',created:Date.now()}];
const pays=[{id:97101,invoice:97001,amt:50,date:t,way:'cash'}];
const prepays=[{id:97201,no:'PP-97201',patient:940001,amt:300,date:t,method:'cash',note:'مقدم',by:'اختبار',at:'10:00',uses:[]}];
const _sv=await call('/api/save',AT,'POST',{saveId:'lg1',ops:{patients:ps,clinics,services,invoices,pays,prepays},del:{},newIds:{},meta:{}});
console.log('save',_sv.status,JSON.stringify(_sv.body).slice(0,200));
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
await ev("patDraw('ledger',940001);1");await sleep(900);
console.log('store',JSON.stringify(await ev("(()=>{const s=store();return {pat:(s.patients||[]).length,inv:(s.invoices||[]).length,pays:(s.pays||[]).length,pp:(s.prepays||[]).length,route:route}})()")));
console.log('drawer',JSON.stringify(await ev("(()=>{const b=document.querySelector('.pdr-box');return {open:!!b,txt:b?b.innerText.split(String.fromCharCode(10)).join(' | ').slice(0,220):''}})()")));
console.log('ledger',JSON.stringify(await ev("(()=>{const L=patLedger(store(),940001);return {n:L.rows.length,totD:L.totD,totC:L.totC,bal:L.bal,prepay:L.prepay,rows:L.rows.map(r=>r.doc+' D'+r.debit+' C'+r.credit+' B'+r.bal)}})()")));
await shot('/tmp/ledger-before.png');
console.log('alloc',JSON.stringify(await ev("(async()=>{patLedgerAlloc(940001);await new Promise(r=>setTimeout(r,900));"
 +"const s=store();const v=(s.invoices||[]).find(x=>+x.id===97001);const L=patLedger(s,940001);"
 +"return {ppUse:+(v.ppUse||0),due:invDue(s,v),prepay:L.prepay,bal:L.bal,memo:L.rows.filter(r=>r.memo>0).length}})()")));
await sleep(400);await shot('/tmp/ledger-after.png');
await ev("go('accounts');1");await sleep(1500);await clean();
console.log('acc',JSON.stringify(await ev("(()=>{const cs=[...document.querySelectorAll('.card')].map(c=>c.textContent.replace(/\s+/g,' ').trim());return {n:cs.length,top:cs.slice(0,6)}})()")));
await shot('/tmp/acc-dash.png');
console.log('errs',errs.slice(0,4));
console.log('end');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
