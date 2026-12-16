/* تاب العضويات جوه صفحة المرضى + كارت المورد والاستحقاق */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6220+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pb-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,300)))};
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
 mkUser('mgr1','أ. سامي','manager',['patients','ct','settings','materials','stock','accounts'],
  ['expense','supplierEdit','stockEdit','poNew','poApprove','patientEdit','collect','discount','closeDay']),
 mkUser('rec1','استقبال','reception',['patients'],['patientEdit','collect']),
 mkUser('st1','أمين المخزن','storekeeper',['patients','materials','stock'],['stockEdit','supplierEdit'])]});
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const types=[{id:9301,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:15,disLab:20,disRoom:10,items:[],active:1},
 {id:9302,name:'عضوية فضية',kind:'فردي',price:3500,months:12,disExam:15,disSurg:10,disLab:10,disRoom:5,items:[],active:1}];
const P1=940001,P2=940002;
const ops={ctTypes:types,
 patients:[{id:P1,no:'5001',name:'محمد أحمد',phone:'01000000001',docs:[]},{id:P2,no:'5002',name:'سلمى إبراهيم',phone:'01000000002',docs:[]}],
 subs:[{id:9411,name:'محمد أحمد',type:9301,patient:P1,no:'MB-2026-0011',cardNo:'MB-2026-0011',start:'2026-01-01',end:addDays(t,20),status:'active',price:6000,payWay:'نقدي',count:1,created:t+'T09:00:00Z'},
  {id:9412,name:'سلمى إبراهيم',type:9302,patient:P2,no:'MB-2026-0012',cardNo:'MB-2026-0012',start:t,end:addDays(t,365),status:'pending',price:3500,payWay:'نقدي',count:1,created:t+'T10:00:00Z'}],
 suppliers:[{id:9501,name:'شركة الدواء المصرية',phone:'0223334444',code:'SUP-01',termsDays:45,termsType:'days',creditLimit:50000,open:0},
  {id:9502,name:'مورد الأجهزة',phone:'0225556666',code:'SUP-02',termsDays:30,termsType:'eom',creditLimit:10000,open:0}],
 purInv:[{id:9601,no:'9601',supplier:9501,invNo:'A-77',date:t,total:12000,lines:[],canceled:false},
  {id:9602,no:'9602',supplier:9502,invNo:'B-12',date:t,total:15000,lines:[],canceled:false}]};
function addDays(iso,n){const d=new Date(String(iso)+'T00:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
await call('/api/save',AT,'POST',{saveId:'pb1',ops,del:{},newIds:{},meta:{}});
const DBG=9600;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pb-prof-'));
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
async function login(u){
 await send('Page.navigate',{url:BASE+'/'});await sleep(900);
 await ev("(()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){}return 1})()");
 await send('Page.navigate',{url:BASE+'/'});await sleep(1500);
 await ev(`(()=>{const ins=[...document.querySelectorAll('input')];if(ins.length<2)return 'no';ins[0].value='${u}';ins[1].value='Test1234';
  ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));
  const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'ok'})()`);
 await sleep(2800);
}
/* ===== أ) تاب العضويات جوه صفحة المرضى ===== */
await login('mgr1');
await ev("go('patients');1");await sleep(1200);
let tab=await ev("(()=>{const b=[...document.querySelectorAll('button')].filter(x=>/patTabGo/.test(x.getAttribute('onclick')||''))"
 +".find(x=>/^العضويات/.test(x.textContent.trim()));const cs=[...document.querySelectorAll('.ctsum .cs')].map(x=>x.innerText.replace(/\\s+/g,' ').trim());"
 +"return {found:!!b,txt:b?b.textContent.trim():'',sum:cs.join(' | ')}})()");
ok(tab&&tab.found,'فيه تاب «العضويات» جوه صفحة المرضى',JSON.stringify(tab));
ok(tab&&/سارية/.test(tab.sum)&&/بانتظار السداد/.test(tab.sum)&&/عليها متبقي/.test(tab.sum)&&/منتهية/.test(tab.sum)&&String(tab.sum).split('|').length===4,'شريط الملخص بيغطي كل الحالات (سارية · بانتظار · عليها متبقي · منتهية)',JSON.stringify(tab));
await ev("patTabGo('ct');1");await sleep(1000);
let tb=await ev("(()=>{const t=document.querySelector('table.ptbl');if(!t)return {rows:0};"
 +"const head=[...t.rows[0].cells].map(c=>c.innerText.trim());"
 +"const r1=[...t.rows[1].cells].map(c=>c.innerText.trim());"
 +"return {rows:t.rows.length-1,head:head,r1:r1,hash:location.hash,newBtn:!!document.querySelector('button[onclick*=ctNewPick]'),"
 +"filters:[...document.querySelectorAll('.filters button')].map(b=>b.textContent.trim())}})()");
ok(tb&&tb.rows===2,'التاب بيعرض العضويات (٢)',JSON.stringify(tb));
ok(tb&&tb.head.join('|').indexOf('رقم العضوية')>=0&&tb.head.join('|').indexOf('المتبقي')>=0,'الأعمدة: الاسم · رقم العضوية · النوع · الحالة · ينتهي · المتبقي',JSON.stringify(tb.head));
ok(tb&&tb.newBtn===true,'فيه زر «➕ عضوية جديدة»',JSON.stringify(tb));
ok(tb&&tb.filters.length===7&&tb.filters.join(' ').indexOf('منتهية وعليها متبقي')>=0,'فيه ٧ فلاتر منها «⚠ منتهية وعليها متبقي»',JSON.stringify(tb.filters));
let pay=await ev("(()=>{const t=document.querySelector('table.ptbl');const btns=[...t.querySelectorAll('button')].map(b=>b.textContent.trim());"
 +"return {pay:btns.some(x=>/سداد/.test(x)),ct:btns.filter(x=>/عقد/.test(x)).length,card:btns.filter(x=>/كارنيه/.test(x)).length,file:btns.filter(x=>/ملف العضو/.test(x)).length}})()");
ok(pay&&pay.pay===true&&pay.ct===2&&pay.card===2,'كل صف فيه عقد + كارنيه، والمعلّق فيه «سداد المتبقي»',JSON.stringify(pay));
await ev("patCtF('pending');1");await sleep(700);
let fl=await ev("(()=>{const t=document.querySelector('table.ptbl');return {rows:t?t.rows.length-1:0,txt:t?t.innerText:''}})()");
ok(fl&&fl.rows===1&&/سلمى/.test(fl.txt)&&/غير مفعّلة/.test(fl.txt),'فلتر «بانتظار السداد» بيفلتر صح والحالة «غير مفعّلة — بانتظار سداد الاشتراك»',JSON.stringify(fl));
await ev("patCtF('expdue');1");await sleep(600);
let edf=await ev("(()=>{const t=document.querySelector('table.ptbl');return {rows:t?t.rows.length-1:0,txt:t?t.innerText:''}})()");
ok(edf&&edf.rows===0,'فلتر «منتهية وعليها متبقي» شغال (مفيش في البيانات)',JSON.stringify(edf));
await ev("patCtF('all');1");await sleep(500);
let hint=await ev("(()=>{const t=document.querySelector('table.ptbl');return {tip:t?t.querySelectorAll('td span[title]').length:0,txt:t?t.innerText:''}})()");
ok(hint&&hint.tip>=2,'جنب الحالة تلميح ⓘ يشرح الفرق بين الحالتين',JSON.stringify(hint));
await ev("patCtF('soon');1");await sleep(700);
let fl2=await ev("(()=>{const t=document.querySelector('table.ptbl');return {rows:t?t.rows.length-1:0,txt:t?t.innerText:''}})()");
ok(fl2&&fl2.rows===1&&/محمد/.test(fl2.txt),'فلتر «تنتهي خلال ٣٠ يوم» بيفلتر صح',JSON.stringify(fl2));
/* الاستقبال بدون صلاحية العضويات: مفيش زر إضافة ولا سداد */
await login('rec1');
await ev("go('patients');1");await sleep(1000);
await ev("patTabGo('ct');1");await sleep(900);
let rc=await ev("(()=>{const btns=[...document.querySelectorAll('button')].map(b=>b.textContent.trim());"
 +"return {newBtn:btns.some(x=>/عضوية جديدة/.test(x)),pay:btns.some(x=>/سداد المتبقي/.test(x)),tab:[...document.querySelectorAll('button')].some(x=>/patTabGo/.test(x.getAttribute('onclick')||'')&&/^العضويات/.test(x.textContent.trim()))}})()");
ok(rc&&rc.tab===true&&rc.newBtn===false&&rc.pay===false,'الاستقبال بيشوف التاب بس مفيش إضافة/سداد (نفس صلاحية العضويات)',JSON.stringify(rc));
/* ===== ب) كارت المورد + الاستحقاق ===== */
await login('mgr1');
await ev("go('materials');1");await sleep(900);
let due=await ev("(()=>{const s=store();return {d1:supDueDate(s,9501,'2026-12-01'),e1:supDueDate(s,9502,'2026-12-01'),e2:supDueDate(s,9502,'2026-12-20'),"
 +"v1:(s.purInv||[]).find(v=>v.id===9601)||{},card:!!(s.suppliers||[]).find(x=>x.code==='SUP-01')}})()");
ok(due&&due.d1==='2027-01-15','شروط السداد بالأيام: فاتورة ١ ديسمبر + ٤٥ يوم = ١٥ يناير',JSON.stringify(due));
ok(due&&due.e1==='2026-12-31'&&due.e2==='2026-12-31','شروط «نهاية الشهر»: آخر الشهر نفسه',JSON.stringify(due));
ok(due&&due.card===true,'كارت المورد فيه الكود',JSON.stringify(due));
/* كارت المورد: عرض + تعديل */
await ev("go('sup-9501');1");await sleep(900);
let sc=await ev("(()=>{const txt=document.body.innerText||'';return {edit:!!document.querySelector('button[onclick*=supEdit]'),"
 +"name:/شركة الدواء المصرية/.test(txt),stmt:/كشف حساب/.test(txt)}})()");
ok(sc&&sc.edit===true&&sc.name===true,'صفحة المورد فيها زر «تعديل كارت المورد»',JSON.stringify(sc));
let ed=await ev("(()=>{const s=store();const x=(s.suppliers||[]).find(y=>y.id===9501);"
 +"return {days:x.termsDays,type:x.termsType,lim:x.creditLimit,code:x.code,email:x.email===undefined?'none':x.email}})()");
ok(ed&&ed.days===45&&ed.type==='days'&&ed.lim===50000&&ed.code==='SUP-01','كارت المورد فيه شروط السداد والحد الائتماني والكود',JSON.stringify(ed));
/* تحذير الحد الائتماني على شاشة الفاتورة */
let cl=await ev("(()=>{const s=store();const b=supBal(s,9502);const x=(s.suppliers||[]).find(y=>y.id===9502);"
 +"return {due:b.due,lim:x.creditLimit,over:b.due>x.creditLimit}})()");
ok(cl&&cl.over===true,'المورد اللي فوق الحد بيتم كشفه (مستحق '+cl.due+' > حد '+cl.lim+')',JSON.stringify(cl));
/* استحقاق ظاهر في شاشة الفاتورة */
await ev("(()=>{const s=store();const v=(s.purInv||[]).find(x=>x.id===9601);v.dueDate=supDueDate(s,v.supplier,v.date);save(s);return 1})()");
await sleep(500);
await ev("go('purinv-9601');1");await sleep(900);
let iv=await ev("(()=>{const txt=document.body.innerText||'';return {due:/الاستحقاق/.test(txt),late:/متأخرة عن الاستحقاق/.test(txt)}})()");
ok(iv&&iv.due===true,'فاتورة الشراء بتعرض تاريخ الاستحقاق',JSON.stringify(iv));
/* ج) ربط مريض موجود: البيانات تتحمّل من السجل */
await login('mgr1');
let lk=await ev("(async()=>{const s=store();const p=(s.patients||[])[0];window.__calls=[];"
 +"window.promptSel=async(t,o,d)=>{window.__calls.push(t);if(/نوع الاشتراك/.test(t))return o[0];"
 +"if(/اربط المشترك/.test(t))return o.find(x=>x.indexOf(p.name)>=0)||d;return d};"
 +"window.prompt2=async(t,d)=>{window.__calls.push(t);return d};window.ask=async()=>true;window.warn=()=>false;"
 +"try{await ctSubAdd()}catch(e){return 'ERR '+e.message}"
 +"const sub=(store().subs||[]).slice(-1)[0];"
 +"return {phone:sub&&sub.phone,patPhone:p.phone,asked:(window.__calls||[]).filter(x=>/تليفون/.test(x)).length,name:sub&&sub.name,pid:sub&&sub.patient}})()");
ok(lk&&lk.phone===lk.patPhone&&lk.asked===0,'ربط مريض موجود: التليفون اتاخد من السجل ومفيش سؤال للموظف',JSON.stringify(lk));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const fail=rows.filter(x=>!x.ok).length;
console.log('\n===== النتيجة: '+(rows.length-fail)+'/'+rows.length+' نجح · '+fail+' فشل =====');
try{srv.kill();ch.kill()}catch(e){}
process.exit(fail?1:0);
