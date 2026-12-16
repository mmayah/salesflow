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
const types=[{id:9301,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:15,disLab:20,disRoom:10,items:[],active:1},
 {id:9302,name:'عضوية فضية',kind:'فردي',price:3500,months:12,disExam:15,disSurg:10,disLab:10,disRoom:5,items:[],active:1},
 {id:9303,name:'عضوية شركات — مصنع النور',kind:'شركات',price:25000,months:12,disExam:30,disSurg:20,disLab:20,disRoom:15,items:[],active:1}];
const ps=[{id:940001,no:'5001',name:'محمد أحمد',phone:'01000000001',docs:[]},
 {id:940002,no:'5002',name:'سلمى إبراهيم',phone:'01000000002',docs:[]},
 {id:940003,no:'5003',name:'عبد الرحمن فتحي',phone:'01000000003',docs:[]}];
const subs=[{id:9411,name:'محمد أحمد',type:9301,patient:940001,no:'MB-2026-0011',cardNo:'MB-2026-0011',start:'2026-01-01',end:addDays(t,20),status:'active',price:6000,payWay:'نقدي',count:1,created:t+'T09:00:00Z'},
 {id:9412,name:'سلمى إبراهيم',type:9302,patient:940002,no:'MB-2026-0012',cardNo:'MB-2026-0012',start:t,end:addDays(t,365),status:'pending',price:3500,payWay:'نقدي',count:1,created:t+'T10:00:00Z'},
 {id:9413,name:'عبد الرحمن فتحي',type:9303,patient:940003,no:'MB-2026-0013',cardNo:'MB-2026-0013',start:'2026-02-01',end:addDays(t,-10),status:'active',price:25000,payWay:'نقدي',count:1,created:t+'T11:00:00Z'}];
const items=[{id:9801,name:'أمبولات محلول ملح ٠٫٩٪ ٥٠٠ مل',unit:'علبة',buy:100,sell:150,qty:40,min:5,pack:'علبة 20 أمبول',bar:'6221031400011'},
 {id:9802,name:'شاش طبي معقم ١٠ سم',unit:'لفة',buy:30,sell:45,qty:3,min:10,bar:'6221031400028'},
 {id:9803,name:'قفازات لاتكس مقاس M',unit:'علبة',buy:120,sell:170,qty:25,min:5,bar:'6221031400035'}];
const moves=[{id:9811,item:9801,type:'in',qty:40,cost:100,date:t,exp:addDays(t,45),why:'استلام مورد',qtyAfter:40},
 {id:9812,item:9802,type:'in',qty:3,cost:30,date:t,exp:addDays(t,200),why:'استلام مورد',qtyAfter:3},
 {id:9813,item:9803,type:'in',qty:25,cost:120,date:t,exp:addDays(t,20),why:'استلام مورد',qtyAfter:25}];
await call('/api/save',AT,'POST',{saveId:'vs1',ops:{ctTypes:types,patients:ps,subs,moves,items},del:{},newIds:{},meta:{}});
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
await ev("go('patient-940001');1");await sleep(1500);
await clean();
console.log('file',JSON.stringify(await ev("(()=>{const st=document.querySelector('.patstick');const tl=document.querySelectorAll('.ptl-row');"
 +"return {stick:!!st,chips:st?[...st.querySelectorAll('.chip')].map(x=>x.textContent.trim()):[],tl:tl.length,"
 +"firstTl:tl[0]?tl[0].innerText.replace(/\\n/g,' | '):'',route:route}})()")));
let r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/pw-file.png',Buffer.from(r.result.data,'base64'));
await ev("patDraw('chg',940001);1");await sleep(900);
console.log('drawer',JSON.stringify(await ev("(()=>{const d=document.querySelector('.pdr');if(!d)return{open:false};"
 +"return {open:true,top:d.querySelector('.pdr-top').innerText.replace(/\\n/g,' | '),hint:(d.querySelector('.pdr-hint')||{}).innerText||'',"
 +"hasForm:!!d.querySelector('form'),pidLocked:!/name=patient/.test(d.innerHTML)}})()")));
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/pw-drawer.png',Buffer.from(r.result.data,'base64'));
/* حفظ خدمة من الدرج */
console.log('zero',JSON.stringify(await ev("(async()=>{const d=document.querySelector('.pdr');const f=d.querySelector('form');"
 +"f.querySelector('[name=desc]').value='خدمة بسعر صفر';f.querySelector('[name=price]').value='0';"
 +"f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(r=>setTimeout(r,900));return {drawer:!!document.querySelector('.pdr'),route:route,"
 +"swal:(document.querySelector('.swal2-title')||{}).textContent||''}})()")));
console.log('save',JSON.stringify(await ev("(async()=>{const d=document.querySelector('.pdr');const f=d.querySelector('form');"
 +"f.querySelector('[name=desc]').value='تحليل صورة دم كاملة';f.querySelector('[name=price]').value='150';"
 +"f.querySelector('[name=qty]').value='1';f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(r=>setTimeout(r,1500));return {route:route,drawer:!!document.querySelector('.pdr'),"
 +"tl:document.querySelectorAll('.ptl-row').length,top:document.querySelector('.ptl-row')?document.querySelector('.ptl-row').innerText.replace(/\\n/g,' | '):''}})()")));
await sleep(600);
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/pw-after.png',Buffer.from(r.result.data,'base64'));
/* درج دفعة مقدمة */
await ev("patDraw('prepay',940001);1");await sleep(800);
console.log('prepay',JSON.stringify(await ev("(()=>{const d=document.querySelector('.pdr');return {open:!!d,top:d?d.querySelector('.pdr-top').innerText.replace(/\\n/g,' | '):''}})()")));
await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'});
await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:BASE+'/'});await sleep(2200);
await ev("go('patient-940001');1");await sleep(1600);
await clean();
console.log('mobile',JSON.stringify(await ev("(()=>{const st=document.querySelector('.patstick');return {stick:!!st,h:st?Math.round(st.getBoundingClientRect().height):0,"
 +"chips:st?[...st.querySelectorAll('.chip')].map(x=>x.textContent.trim()):[],tl:document.querySelectorAll('.ptl-row').length}})()")));
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/pw-mobile.png',Buffer.from(r.result.data,'base64'));
await ev("patDraw('chg',940001);1");await sleep(900);
await ev("(()=>{const b=document.querySelector('.pdr-body .fbtns');if(b)b.scrollIntoView({block:'end'});return 1})()");await sleep(500);
console.log('dfmt',JSON.stringify(await ev("(()=>{const d=document.querySelector('.dfmt');return {txt:d?d.textContent:'',"
 +"btnBottom:(()=>{const b=document.querySelector('.pdr-body .fbtns');return b?Math.round(b.getBoundingClientRect().bottom):0})(),vh:innerHeight}})()")));
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/pw-mobile-drawer.png',Buffer.from(r.result.data,'base64'));
console.log('errs',errs.slice(0,4));
console.log('done');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
