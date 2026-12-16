/* مسار إضافة العضوية: بانتظار السداد → فاتورة بدون خصم → سداد → تفعيل → خصم */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6171+Math.floor(Math.random()*25);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mf-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,220)))};
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
await call('/api/users',AT,'POST',{users:[admin,mkUser('u1','أحمد','reception',['today','patients','queue','invoices','ct'],['patientEdit','collect','invNew','expense','chatUse'])]});
const ops={patients:[{id:990001,no:'6001',name:'مريض العضوية',phone:'01055556666',docs:[]}],
 ctTypes:[{id:1,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:10,disLab:20,disAsh:15,disRoom:15,disMeal:10,disPharm:5,items:[],caps:{},active:1}]};
await call('/api/save',AT,'POST',{saveId:'mf1',ops,del:{},newIds:{},meta:{}});
const DBG=9511;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mf-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,240);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(1600);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='u1';ins[1].value='Test1234';ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(2600);
ok((await ev("(()=>{try{return (curUser()||{}).name||''}catch(e){return 'ERR'}})()"))==='أحمد','دخول الاستقبال');
/* إضافة عضوية بدون دفع */
const r1=await ev("(async()=>{window.__w=[];window.warn=(t)=>{window.__w.push(String(t));return false};"
 +"window.ask=async()=>true;window.promptSel=async(a,o)=>o[0];window.prompt2=async(q,d)=>String(q).indexOf('المبلغ المدفوع الآن')>=0?'0':d;"
 +"await ctAddForPatient(990001);await new Promise(r=>setTimeout(r,600));"
 +"const s=store();const m=(s.subs||[]).find(x=>+x.patient===990001);"
 +"return {status:m?m.status:null,cardNo:m?m.cardNo||'':null,id:m?m.id:0,due:m?ctDue(s,m).due:null,w:window.__w}})()");
ok(r1&&r1.status==='pending','العضوية اتسجلت بانتظار السداد',JSON.stringify(r1));
ok(r1&&!r1.cardNo,'مفيش رقم عضوية قبل التفعيل',JSON.stringify(r1));
ok(r1&&r1.due===6000,'المتبقي 6000 ج',JSON.stringify(r1));
/* فاتورة قبل التفعيل — بدون خصم */
const r2=await ev("(()=>{const s=store();const v={id:1,patient:990001,items:[{name:'كشف',price:500,qty:1}],date:TODAY()};"
 +"const d=ctDiscCalc(s,v);return {disc:d?d.amt:'none',sub:!!ctFor(s,990001)}})()");
ok(r2&&r2.disc==='none'&&r2.sub===false,'مفيش خصم قبل التفعيل',JSON.stringify(r2));
/* سداد كامل */
const r3=await ev("(async()=>{window.prompt2=async(q,d)=>d;await ctPayFor("+ (r1&&r1.id) +");await new Promise(r=>setTimeout(r,700));"
 +"const s=store();const m=(s.subs||[]).find(x=>+x.patient===990001);"
 +"return {status:m.status,cardNo:m.cardNo||'',signed:!!m.signedAt,snap:!!(m.snapshot&&m.snapshot.termsText),due:ctDue(s,m).due}})()");
ok(r3&&r3.status==='active','بعد السداد الكامل العضوية سارية',JSON.stringify(r3));
ok(r3&&/^MB-\d{4}-\d{4}$/.test(String(r3.cardNo)),'رقم العضوية اتولد عند التفعيل',JSON.stringify(r3));
ok(r3&&r3.signed===true&&r3.snap===true,'العقد اتولّد (توقيع + نسخة شروط)',JSON.stringify(r3));
/* فاتورة بعد التفعيل — بخصم */
const r4=await ev("(()=>{const s=store();const v={id:2,patient:990001,items:[{name:'كشف',price:500,qty:1}],date:TODAY()};"
 +"const d=ctDiscCalc(s,v);return {amt:d?d.amt:0}})()");
ok(r4&&Math.round(r4.amt)===125,'الخصم ٢٥٪ بيتطبق بعد التفعيل (125 من 500)',JSON.stringify(r4));
/* محاولة إضافة تانية */
const r5=await ev("(async()=>{window.__w=[];window.warn=(t)=>{window.__w.push(String(t));return false};await ctAddForPatient(990001);await new Promise(r=>setTimeout(r,400));"
 +"return {n:(store().subs||[]).filter(x=>+x.patient===990001&&!x.deleted).length,w:window.__w}})()");
ok(r5&&r5.n===1&&/عضوية سارية/.test(String(r5.w)),'ممنوع عضوية تانية سارية لنفس المريض',JSON.stringify(r5));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
