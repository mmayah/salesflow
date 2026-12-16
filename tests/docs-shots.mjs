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
  ['expense','supplierEdit','stockEdit','poNew','patientEdit','collect'])]});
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
const DBG=9680;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-vs-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1100','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,200))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,260);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(1200);
await ev("(()=>{try{localStorage.clear()}catch(e){}return 1})()");
await send('Page.navigate',{url:BASE+'/'});await sleep(1500);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='mgr1';ins[1].value='Test1234';"
 +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
 +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(2800);
console.log('probe',JSON.stringify(await ev("(()=>({pg:pageOf('docs'),can:canPage('reports'),u:(curUser()||{}).perm}))()")));
await ev("go('docs');1");await sleep(1200);
console.log('route',await ev("(()=>route)()"));
const d1=await ev("(()=>{const t=document.querySelector('table.ptbl');return {rows:t?t.rows.length-1:0,txt:t?t.innerText.replace(/\\n/g,' | ').slice(0,140):''}})()");
console.log('docs',JSON.stringify(d1));
/* شيل شريط الرِج (قاعدة بيانات فاضية/نسخة قديمة) — مش موجود على جهازه */
await ev("(()=>{try{sessionStorage.clear()}catch(e){};window.__nhLoop=false;['nh-stale','nh-dbwarn','nh-loopbar'].forEach(i=>{const s=document.getElementById(i);if(s)s.remove()});return 1})()");await sleep(200);
let r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/docs-list.png',Buffer.from(r.result.data,'base64'));
await ev("go('doc-launch');1");await sleep(2500);
const d2=await ev("(()=>{const f=document.getElementById('docframe');return {frame:!!f,src:f?f.getAttribute('src'):'',h:f?Math.round(f.getBoundingClientRect().height):0}})()");
console.log('viewer',JSON.stringify(d2));
await ev("(()=>{['nh-stale','nh-dbwarn','nh-loopbar'].forEach(i=>{const s=document.getElementById(i);if(s)s.remove()});return 1})()");await sleep(200);
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/docs-viewer.png',Buffer.from(r.result.data,'base64'));
await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'});
await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:BASE+'/'});await sleep(2200);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];if(ins.length>=2){ins[0].value='mgr1';ins[1].value='Test1234';ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'login'}return 'already'})()");
await sleep(3000);
await ev("go('doc-launch');1");await sleep(2200);
const d3=await ev("(()=>{const im=document.querySelector('.docprev');const f=document.getElementById('docframe');"
 +"return {img:!!im,w:im?im.naturalWidth:0,h:im?Math.round(im.getBoundingClientRect().height):0,"
 +"frameVisible:!!(f&&f.offsetParent),btn:[...document.querySelectorAll('.fbtns a,.fbtns button')].map(x=>x.textContent.trim()),"
 +"note:(document.querySelector('.docnote')||{}).innerText||''}})()");
console.log('mobile',JSON.stringify(d3));
const lm=await send('Page.getLayoutMetrics');
const chh=Math.min(Math.round(lm.result.cssContentSize.height),2400);
r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:375,height:chh,scale:1}});
fs.writeFileSync('/tmp/docs-mobile.png',Buffer.from(r.result.data,'base64'));
console.log('mobile shot h=',chh);
console.log('done');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
