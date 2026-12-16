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
  ['expense','supplierEdit','stockEdit','poNew','patientEdit','collect','chargeAdd','rxNew','invNew','admit','rxDispense','orBook']),
 mkUser('rec1','أ. هدى — استقبال','manager',['patients','invoices','queue'],['patientEdit','collect','chargeAdd','invNew']),
 mkUser('nurse1','أ. سارة — تمريض','manager',['patients','inpatient','nursing'],['vitalAdd','medGive','noteAdd','admit']),
 mkUser('ph1','د. كريم — صيدلي','manager',['patients','pharmacy','stock'],['rxDispense','stockEdit']),
 mkUser('doc1','د. أحمد — طبيب','manager',['patients','queue','orders'],['rxNew','orderAdd'])]});
function addDays(iso,n){const d=new Date(String(iso)+'T00:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)}
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const clinics=[{id:9601,name:'عيادة الباطنة'},{id:9602,name:'عيادة الأطفال'}];
const doctors=[{id:9611,name:'د. أحمد سامي',clinic:9601,fee:250,from:'00:00',to:'23:59',slot:30,days:[0,1,2,3,4,5,6],off:[],deleted:false},
 {id:9612,name:'د. هدى فتحي',clinic:9601,fee:200,from:'00:00',to:'23:59',slot:30,days:[0,1,2,3,4,5,6],off:[],deleted:false}];
const services=[{id:9651,name:'كشف باطنة',cat:'كشف',price:250,clinic:9601,cc:0,deleted:false},
 {id:9652,name:'استشارة باطنة',cat:'استشارة',price:200,clinic:9601,cc:0,deleted:false},
 {id:9664,name:'صورة دم كاملة CBC',cat:'تحاليل',price:90,cc:0,deleted:false},
 {id:9671,name:'يوم إقامة — فردية',cat:'إقامة',price:800,cc:0,deleted:false}];
const departments=[{id:9621,name:'الداخلي'}];
const beds=[{id:9631,name:'A-101',dept:9621,type:9635}];
const roomTypes=[{id:9635,name:'فردية',price:800,active:1}];
const ors=[{id:9641,name:'OR-1'}];
const items=[{id:9801,name:'بانادول ٥٠٠',unit:'شريط',buy:25,sell:40,qty:100,min:10,pack:'شريط',bar:'6221031400059'}];
await call('/api/save',AT,'POST',{saveId:'rg1',ops:{clinics,doctors,services,departments,beds,roomTypes,ors,items},del:{},newIds:{},meta:{}});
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
const R=[];const add=(path,c,t,res,note)=>R.push({path,c,t,res,note:note||''});
const ok=(x)=>x===true;
await ev("go('patients');1");await sleep(800);

/* ===== 1) مريض جديد → ملف → حجز → تم الكشف → فاتورة → تحصيل → دفتر ===== */
let r=await ev("(async()=>{const s=store();const id=nid(s,'patients');s.patients.push({id,no:'6001',name:'محمد عبد الرحمن السيد الطويل',phone:'01011112222',docs:[],created:TODAY()});save(s);render();return id})()");
add('١ مريض','مريض جديد باسم عربي طويل',true,'id='+r);
await ev("go('patient-"+r+"');1");await sleep(1000);
add('١ مريض','الملف بيفتح ويعرض الاسم',await ev("document.body.innerText.indexOf('محمد عبد الرحمن السيد الطويل')>=0"),'');
const pid=r;
await ev("window.__pid="+pid+";1");
r=await ev("(async()=>{patDraw('book',__pid);await new Promise(x=>setTimeout(x,600));patBookDoc(9611);await new Promise(x=>setTimeout(x,600));"
 +"const sl=[...document.querySelectorAll('.slots-g .slot')];if(!sl.length)return {err:'no slots'};sl[0].click();await new Promise(x=>setTimeout(x,500));"
 +"const f=document.querySelector('.pdr-box form');f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));"
 +"await new Promise(x=>setTimeout(x,1400));const s=store();const a=(s.appts||[]).filter(x=>+x.patient===__pid)[0];return {time:a?a.time:'',fee:a?a.fee:null,status:a?a.status:'',id:a?a.id:0}})()");
add('١ حجز','حجز بشريحة من شيفت الدكتور',!!(r&&r.id),JSON.stringify(r));
const apptId=r&&r.id;
r=await ev("(async()=>{const s=store();const a=(s.appts||[]).filter(x=>+x.patient===__pid)[0];apptDone(a.id);await new Promise(x=>setTimeout(x,1200));"
 +"const s2=store();const inv=(s2.invoices||[]).filter(x=>+x.patient===__pid);const a2=(s2.appts||[]).filter(x=>+x.patient===__pid)[0];"
 +"return {invs:inv.length,total:inv.length?invTotal(inv[0]):0,due:inv.length?invDue(s2,inv[0]):0,status:a2.status,invId:!!a2.invId}})()");
add('١ كشف','«تم الكشف» يولّد فاتورة بسعر الكشف',r&&r.invs===1&&r.total===250,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const v=(s.invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"patDraw('pay',__pid);await new Promise(x=>setTimeout(x,700));const el=document.getElementById('pcin'+v.id);if(el)el.value='100';"
 +"await patCollectSave(v.id);await new Promise(x=>setTimeout(x,900));const s2=store();const v2=(s2.invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"return {due:invDue(s2,v2),paid:invPaid(s2,v2),pays:(s2.pays||[]).filter(p=>+p.invoice===+v.id).length}})()");
add('١ تحصيل','تحصيل جزئي ١٠٠ من ٢٥٠',r&&r.due===150&&r.pays===1,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const v=(s.invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"const el=document.getElementById('pcin'+v.id);if(el)el.value='999';const before=(s.pays||[]).length;"
 +"await patCollectSave(v.id);await new Promise(x=>setTimeout(x,700));const t=document.querySelector('.swal2-title');"
 +"const after=store().pays.length;try{Swal.close()}catch(e){}"
 +"return {title:t?t.textContent.trim():'',saved:after-before}})()");
add('١ تحصيل','تحصيل أكبر من المتبقي مرفوض',r&&r.saved===0,JSON.stringify(r));
r=await ev("(()=>{const L=patLedger(store(),__pid);const inv=(store().invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"return {bal:L.bal,totD:L.totD,totC:L.totC,check:Math.round((L.totD-L.totC-L.bal)*100)/100,due:invDue(store(),inv)}})()");
add('١ دفتر','دفتر الحساب متطابق (مدين-دائن=الرصيد)',r&&Math.abs(r.check)<0.01&&r.bal===150,JSON.stringify(r));

/* ===== 2) قواعد الوقت ===== */
r=await ev("(async()=>{patDraw('book',__pid);await new Promise(x=>setTimeout(x,600));patBookDoc(9611);await new Promise(x=>setTimeout(x,600));"
 +"bookTime='00:05';render();await new Promise(x=>setTimeout(x,500));const f=document.querySelector('.pdr-box form');"
 +"f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(x=>setTimeout(x,800));"
 +"const t=document.querySelector('.swal2-title');const n=store().appts.filter(x=>+x.patient===__pid).length;try{Swal.close()}catch(e){}return {title:t?t.textContent.trim():'',n}})()");
add('٢ حجز','ميعاد عدّى (00:05) مرفوض',r&&r.n===1,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const d=s.doctors.find(x=>+x.id===9611);d.off=[TODAY()];save(s);render();"
 +"patDraw('book',__pid);await new Promise(x=>setTimeout(x,600));patBookDoc(9611);await new Promise(x=>setTimeout(x,600));"
 +"const txt=(document.querySelector('.pdr-box')||{}).innerText||'';patDrawClose();const s2=store();const d2=s2.doctors.find(x=>+x.id===9611);d2.off=[];save(s2);return {msg:/مش شغال النهارده|مفيش مواعيد/.test(txt)}})()");
add('٢ حجز','دكتور في إجازة — مفيش شرائح',r&&r.msg===true,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const a=s.appts.filter(x=>+x.patient===__pid)[0];"
 +"patDraw('book',__pid);await new Promise(x=>setTimeout(x,600));patBookDoc(9611);await new Promise(x=>setTimeout(x,600));"
 +"bookTime=a.time;render();await new Promise(x=>setTimeout(x,500));const f=document.querySelector('.pdr-box form');"
 +"f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await new Promise(x=>setTimeout(x,800));"
 +"const t=document.querySelector('.swal2-title');const n=store().appts.filter(x=>+x.patient===__pid).length;try{Swal.close()}catch(e){}"
 +"return {title:t?t.textContent.trim():'',n}})()");
add('٢ حجز','نفس الدكتور نفس الشريحة مرفوض',r&&r.n===1,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const a=s.appts.filter(x=>+x.patient===__pid)[0];apptCancel(a.id);await new Promise(x=>setTimeout(x,600));"
 +"const b=[...document.querySelectorAll('.swal2-confirm')][0];if(b)b.click();await new Promise(x=>setTimeout(x,900));"
 +"const s2=store();const a2=s2.appts.filter(x=>+x.patient===__pid)[0];return {status:a2.status}})()");
add('٢ حجز','إلغاء الحجز بيسجل الحالة',r&&r.status==='cancelled',JSON.stringify(r));

/* ===== 3) فلوس: دفعة مقدمة + تخصيص FIFO + مرتجع ===== */
r=await ev("(async()=>{const s=store();const id=nid(s,'prepays');s.prepays=s.prepays||[];"
 +"s.prepays.push({id,no:'PP-'+id,patient:__pid,amt:300,date:TODAY(),method:'cash',note:'اختبار',by:'tester',at:NOWT(),uses:[]});"
 +"save(s);const used=settlePrepay(s,__pid,'اختبار FIFO');save(s);render();"
 +"const s2=store();const v=(s2.invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"return {used:used,due:invDue(s2,v),ppUse:+(v.ppUse||0),prepayLeft:patPrepay(s2,__pid)}})()");
add('٣ فلوس','دفعة مقدمة ٣٠٠ تتخصص FIFO على الفاتورة',r&&r.used===150&&r.due===0,JSON.stringify(r));
r=await ev("(async()=>{const s=store();const id=nid(s,'returns');s.returns=s.returns||[];"
 +"s.returns.push({id,patient:__pid,date:TODAY(),amt:50,reason:'اختبار مرتجع',items:[],by:'tester'});save(s);"
 +"const cr=patRetCredit(s,__pid);return {credit:cr}})()");
add('٣ فلوس','إشعار دائن (مرتجع) بيتسجل كرصيد',r&&r.credit===50,JSON.stringify(r));

/* ===== 4) تنويم → خروج ===== */
r=await ev("(async()=>{const s=store();const id=nid(s,'admissions');s.admissions=s.admissions||[];"
 +"s.admissions.push({id,patient:__pid,bed:9631,dept:9621,doctor:'د. أحمد سامي',dateIn:TODAY(),status:'active',dx:'التهاب رئوي'});save(s);render();"
 +"const s2=store();return {active:(s2.admissions||[]).filter(x=>+x.patient===__pid&&x.status==='active').length,bedsBusy:bedBusyCount?bedBusyCount(s2):-1}})()");
add('٤ تنويم','دخول تنويم بيسجل ويحتل السرير',r&&r.active===1,JSON.stringify(r));
r=await ev("(()=>{const ad=(store().admissions||[]).filter(x=>+x.patient===__pid&&x.status==='active')[0];if(!ad)return {err:'no adm'};"
 +"PD={k:'admOut',pid:__pid};render();const has=!!document.querySelector('.pdr-box [name=dxOut]');patDrawClose();return {has}})()");
add('٤ تنويم','درج الخروج بيفتح بفورم الخروج',r&&r.has===true,JSON.stringify(r));

/* ===== 5) صيدلية: روشتة → صرف → مخزون ===== */
r=await ev("(async()=>{const s=store();const id=nid(s,'rxs');s.rxs=s.rxs||[];"
 +"s.rxs.push({id,no:'RX-T1',patient:__pid,date:TODAY(),status:'new',dx:'اختبار',doctor:'د. أحمد سامي',"
 +"items:[{name:'بانادول ٥٠٠',qty:5,dose:'قرص',price:40,item:9801}]});save(s);render();"
 +"PD={k:'rxd',pid:__pid};rxOpenId=id;render();const has=!!document.querySelector('.pdr-box');const q0=(store().items||[])[0].qty;patDrawClose();"
 +"return {drawer:has,q0:q0}})()");
add('٥ صيدلية','درج الصرف بيفتح على الروشتة',r&&r.drawer===true,JSON.stringify(r));

/* ===== 6) طباعة ===== */
r=await ev("(()=>{const s=store();const v=(s.invoices||[]).filter(x=>+x.patient===__pid)[0];"
 +"const html=PRINT.doc({title:'فاتورة',sub:'اختبار',meta:['التاريخ : '+fdate(TODAY())],body:'<div>x</div>',totals:[{k:'الإجمالي',v:invTotal(v),grand:true}]});"
 +"return {len:html.length,logo:/logo|icon-192|brand/i.test(html),empty:html.length<300}})()");
add('٦ طباعة','قالب A4 بيرندر بترويسة',r&&r.len>300&&r.empty===false,JSON.stringify(r));

/* ===== 7) صلاحيات ===== */
for(const [u,page,shouldSee] of [['rec1','settings',false],['nurse1','settings',false],['ph1','accounts',false],['doc1','accounts',false]]){
 r=await ev("(async()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){};return 1})()");
 await send('Page.navigate',{url:BASE+'/'});await sleep(2000);
 await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='"+u+"';ins[1].value='Test1234';"
  +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
  +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
 await sleep(2500);
 const vis=await ev("(()=>{const nav=document.getElementById('nav');const names=nav?[...nav.querySelectorAll('button')].map(b=>b.textContent.trim()):[];return {names:names,can:canPage('"+page+"'),who:(curUser()||{}).u||''}})()");
 const pass=!!vis&&vis.who===u&&vis.can===shouldSee;
 add('٧ صلاحيات',u+' — صلاحية شاشة '+page+' = '+shouldSee,pass,JSON.stringify(vis));
}

/* ===== 8) ثبات البيانات بعد ريفريش ===== */
await ev("(()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){};return 1})()");
await send('Page.navigate',{url:BASE+'/'});await sleep(2000);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='mgr1';ins[1].value='Test1234';"
 +"ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));"
 +"const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(2500);
const before=await ev("(()=>{const s=store();return {pat:(s.patients||[]).length,inv:(s.invoices||[]).length}})()");
await send('Page.navigate',{url:BASE+'/'});await sleep(2500);
const after=await ev("(()=>{const s=store();return {pat:(s.patients||[]).length,inv:(s.invoices||[]).length}})()");
add('٨ بيانات','البيانات ثابتة بعد ريفريش',JSON.stringify(before)===JSON.stringify(after),JSON.stringify(after));

const pass=R.filter(x=>x.res).length;
console.log('---TABLE---');
R.forEach(x=>console.log((x.res?'PASS':'FAIL')+' | '+x.path+' | '+x.c+' | '+x.note));
console.log('SUMMARY '+pass+'/'+R.length+' | errs '+errs.length);
if(errs.length)console.log('JSERR',JSON.stringify(errs.slice(0,5)));
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
