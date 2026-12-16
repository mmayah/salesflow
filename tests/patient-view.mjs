/* ملف المريض يفتح للعرض افتراضيًا — من كل المداخل */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6111+Math.floor(Math.random()*25);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pv-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,200)))};
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
const PAGES=['today','patients','queue','follow','invoices','board'];
const ACTS=['patientEdit','chatUse','collect','invNew','admit','orBook','chargeAdd'];
await call('/api/users',AT,'POST',{users:[admin,mkUser('u1','أحمد','reception',PAGES,ACTS),mkUser('u2','سامي','pharmacist',PAGES,['chatUse'])]});
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const PID=880001;
const ops={patients:[{id:PID,no:'3001',name:'مريض للاختبار',phone:'01011112222',nid:'29001011234567',sex:'ذكر',gov:'المنوفية',markaz:'الشهداء',addr:'شارع الاختبار',docs:[]}],
 invoices:[{id:880011,no:'9101',patient:PID,date:t,total:500,items:[{name:'كشف',price:500,qty:1}],rev:0}],
 appts:[{id:880021,patient:PID,clinic:1,doctor:0,date:t,time:'10:00',status:'waiting',no:'1',rev:0}],
 charges:[{id:880031,patient:PID,date:t,kind:'تحليل',desc:'صورة دم',net:150,rev:0}]};
await call('/api/save',AT,'POST',{saveId:'pv1',ops,del:{},newIds:{},meta:{}});
const DBG=9491;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pv-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,1100','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,220);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
async function login(u){
 await send('Page.navigate',{url:BASE+'/'});await sleep(1500);
 await ev(`(()=>{const ins=[...document.querySelectorAll('input')];if(ins.length<2)return 'no';ins[0].value='${u}';ins[1].value='Test1234';
  ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));
  const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'ok'})()`);
 await sleep(2600);
}
const state=async()=>await ev("(()=>{const ins=document.querySelectorAll('form.fcard input, form.fcard select, form.fcard textarea').length;"
 +"const btn=[...document.querySelectorAll('button')].map(b=>b.textContent.trim());"
 +"return {formFields:ins,hasEdit:btn.some(t=>/تعديل البيانات/.test(t)),hash:location.hash,text:(document.body.innerText||'').slice(0,0)+''}})()");
await login('u1');
ok((await ev("(()=>{try{return (curUser()||{}).name||''}catch(e){return 'ERR'}})()"))==='أحمد','دخول الاستقبال');
/* ١) من قائمة المرضى */
await ev("go('patients');1");await sleep(1200);
await ev("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/الملف/.test(x.textContent));if(b){b.click();return 'ok'}return 'none'})()");await sleep(1500);
let st=await state();
ok(st.formFields===0&&new RegExp('#patient-'+PID+'$').test(st.hash),'من قائمة المرضى: بيفتح عرض (مفيش فورم)',JSON.stringify(st));
ok(st.hasEdit===true,'من قائمة المرضى: زر تعديل البيانات موجود',JSON.stringify(st));
/* ٢) من قائمة الانتظار */
await ev("go('queue');1");await sleep(1200);
await ev("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/ملف المريض|📁 الملف|الملف/.test(x.textContent));if(b){b.click();return 'ok'}return 'none'})()");await sleep(1400);
st=await state();ok(st.formFields===0&&new RegExp('#patient-'+PID+'$').test(st.hash),'من قائمة الانتظار: عرض',JSON.stringify(st));
/* ٣) من قائمة المتابعة */
await ev("go('follow');1");await sleep(1200);
await ev("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/ملف المريض/.test(x.textContent));if(b){b.click();return 'ok'}return 'none'})()");await sleep(1400);
st=await state();ok(st.formFields===0&&new RegExp('#patient-'+PID+'$').test(st.hash),'من قائمة المتابعة: عرض',JSON.stringify(st));
/* ٤) رابط مباشر */
await ev("go('patient-"+PID+"');1");await sleep(1300);
st=await state();ok(st.formFields===0&&new RegExp('#patient-'+PID+'$').test(st.hash),'رابط مباشر: عرض',JSON.stringify(st));
try{const m=await send('Page.getLayoutMetrics');const hh=Math.min(Math.ceil((m.result&&m.result.cssContentSize?m.result.cssContentSize.height:1000)),2600);
 await send('Emulation.setDeviceMetricsOverride',{width:1300,height:hh,deviceScaleFactor:1.5,mobile:false});await sleep(500);
 const sh=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 if(sh.result&&sh.result.data)fs.writeFileSync('/downloads/shot-patient-view.png',Buffer.from(sh.result.data,'base64'));
 await send('Emulation.clearDeviceMetricsOverride');await sleep(300);}catch(e){console.log('  shot err',e.message)}
const body=await ev("document.body.innerText");
ok(/الزيارات والمواعيد|الفواتير/.test(body),'العرض فيه الزيارات والفواتير',String(body).slice(0,120));
ok(/الخدمات الأخيرة/.test(body),'العرض فيه الخدمات الأخيرة',String(body).slice(0,120));
ok(/آخر نشاط/.test(body),'العرض فيه آخر نشاط',String(body).slice(0,120));
/* ٥) زر التعديل */
await ev("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/تعديل البيانات/.test(x.textContent));if(b){b.click();return 'ok'}return 'none'})()");await sleep(1400);
st=await state();ok(st.formFields>3,'زر التعديل بيفتح فورم التعديل',JSON.stringify(st));
ok(/#patient-edit-/.test(st.hash),'المسار بقى patient-edit',st.hash);
/* رجوع من الفورم */
await ev("(()=>{const b=[...document.querySelectorAll('button')].find(x=>/رجوع/.test(x.textContent));if(b){b.click();return 'ok'}return 'none'})()");await sleep(1300);
st=await state();ok(st.formFields===0,'الرجوع بيرجع لوضع العرض',JSON.stringify(st));
/* مستخدم بدون صلاحية تعديل */
await ev("localStorage.clear();1");await login('u2');
await ev("go('patient-"+PID+"');1");await sleep(1400);
st=await state();
ok(st.formFields===0&&new RegExp('#patient-'+PID+'$').test(st.hash),'مستخدم بدون صلاحية: عرض بس',JSON.stringify(st));
ok(st.hasEdit===false,'مستخدم بدون صلاحية: مفيش زر تعديل',JSON.stringify(st));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
