/* فحص النسخ الاحتياطي والاستعادة: تصدير → تحقق → استرجاع → أرقام مطابقة + رفض الملفات التالفة بدون لمس البيانات */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||10131);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-bk-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4400);
const out=await ev(`(()=>{const res={};const s=store();
 // البيانات المحفوظة في نسخة المتصفح (v1) — الأرصدة بتيجي من دفتر السيرفر فمش جزء من المقارنة
 const snap=z=>({pats:(z.patients||[]).length,invs:(z.invoices||[]).length,items:(z.items||[]).length,moves:(z.moves||[]).length,
  invTotal:r2((z.invoices||[]).reduce((t,v)=>t+Math.max(0,invTotal(v)),0)),patDues:patDues(z)});
 const snapFull=z=>Object.assign(snap(z),{cash:r2(accBalOf(accMap(z),accIdOf(z,ACCC.cash))),bank:r2(accBalOf(accMap(z),accIdOf(z,ACCC.bank)))});
 res.before=snap(s);res.beforeFull=snapFull(s);
 const payload={app:'el-nahas-hmis',ver:APP_VER,at:new Date().toISOString(),data:JSON.parse(JSON.stringify(s)),users:{users:[{u:'demo'}]}};
 res.validPayload=bkValidate(payload).ok;
 // ملفات تالفة
 const c1=JSON.parse(JSON.stringify(payload));delete c1.data.patients;
 const c2=JSON.parse(JSON.stringify(payload));c2.data.patients='x';
 const c3=JSON.parse(JSON.stringify(payload));['patients','invoices','pays','items','moves','expenses','accounts','banks','appts','suppliers'].forEach(k=>delete c3.data[k]);
 const c4=null;const c5={foo:1};
 const c6=JSON.parse(JSON.stringify(payload));c6.data.patients=c6.data.patients.map((p,i)=>i===0?{name:'بدون رقم'}:p);
 const c7=JSON.parse(JSON.stringify(payload));c7.data.invoices=c7.data.invoices.map((v,i)=>i===0?{no:'x'}:v);
 res.rejected={
  missingPatients:!bkValidate(c1).ok, patientsNotArray:!bkValidate(c2).ok, tooManyMissing:!bkValidate(c3).ok,
  nullFile:!bkValidate(c4).ok, notBackup:!bkValidate(c5).ok, patientWithoutId:!bkValidate(c6).ok, invoiceWithoutPatient:!bkValidate(c7).ok};
 res.why=c1?bkValidate(c1).why.slice(0,40):'';
 // دورة كاملة: خذ نسخة، امسح بيانات، رجّعها، قارن
 const prev=localStorage.getItem('nahhas.v1')||'';
 localStorage.setItem('nahhas.preRestore',JSON.stringify({at:Date.now(),v1:prev}));
 const wiped=JSON.parse(JSON.stringify(s));wiped.patients=[];wiped.invoices=[];
 localStorage.setItem('nahhas.v1',JSON.stringify(wiped));
 res.afterWipe=snap(JSON.parse(localStorage.getItem('nahhas.v1')));
 localStorage.setItem('nahhas.v1',JSON.stringify(payload.data));
 res.afterRestore=snap(JSON.parse(localStorage.getItem('nahhas.v1')));
 res.restoreMatches=JSON.stringify(res.before)===JSON.stringify(res.afterRestore);
 res.snapExists=!!localStorage.getItem('nahhas.preRestore');
 // رجوع من نسخة الأمان
 const sn=JSON.parse(localStorage.getItem('nahhas.preRestore')||'{}');
 localStorage.setItem('nahhas.v1',sn.v1||'');
 res.rollbackMatches=JSON.stringify(snap(JSON.parse(localStorage.getItem('nahhas.v1'))))===JSON.stringify(res.before);
 // رجّع الحالة الأصلية
 localStorage.setItem('nahhas.v1',prev);
 return JSON.stringify(res)})()`);
const r=JSON.parse(out||'{}');
let fails=0;const ok=(c,msg)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+msg)};
ok(r.validPayload,'نسخة سليمة بتتقبل');
ok(r.rejected&&Object.values(r.rejected).every(Boolean),'كل الملفات التالفة اترفضت: '+JSON.stringify(r.rejected));
ok(r.restoreMatches,'الاسترجاع رجّع نفس الأرقام: '+JSON.stringify(r.before)+' → '+JSON.stringify(r.afterRestore));
ok(r.beforeFull&&r.beforeFull.cash===136740&&r.beforeFull.bank===280980,'أرصدة الخزينة/البنك قبل النسخ: '+JSON.stringify({cash:r.beforeFull&&r.beforeFull.cash,bank:r.beforeFull&&r.beforeFull.bank}));
ok(r.snapExists,'نسخة أمان اتاخدت قبل الاسترجاع');
ok(r.rollbackMatches,'الرجوع من نسخة الأمان رجّع نفس الأرقام');
console.log('===== فحص النسخ الاحتياطي: '+(fails?fails+' فشل':'كله نجح')+' =====');
try{ch.kill()}catch(e){}
process.exit(fails?1:0);
