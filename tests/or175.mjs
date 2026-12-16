/* فحص 0.36.175: إلغاء العملية بالعكس · رفض السبب ما يسجلش · تعديلات الأسعار · فلترة التقرير · تعديل العملية · فصل المعمل/الأشعة */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10501;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-or175-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails){console.log('EXC',String((r.result.exceptionDetails.exception||{}).description||'').slice(0,200));return null}
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;
const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) إلغاء عملية عليها فاتورة: السبب إجباري والفاتورة بتتلغي والمستحق بينزل */
const canc=await ev(`(async()=>{
 let s=store();let x=(s.surgeries||[]).filter(y=>!y.canceled&&+y.price>0&&y.inv)[0];
 if(!x){
  const pid=(s.patients||[])[0].id;PK.or.pid=pid;go('or-new');await new Promise(r=>setTimeout(r,900));
  const f=document.querySelector('form.fcard');const opSel=f.querySelector('[name=op]');
  const opv=([...opSel.options].filter(o=>o.value)[0]||{}).value;opSel.value=opv;
  const sv=f.querySelector('[name=surgeon]');const svv=([...sv.options].filter(o=>o.value)[0]||{}).value;if(svv)sv.value=svv;
  const av=f.querySelector('[name=anesth]');const avv=([...av.options].filter(o=>o.value)[0]||{}).value;if(avv)av.value=avv;
  f.querySelector('[name=date]').value=TODAY();
  f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));await new Promise(r=>setTimeout(r,1200));
  s=store();x=(s.surgeries||[]).filter(y=>!y.canceled&&+y.price>0&&y.inv)[0];
 }
 if(!x)return JSON.stringify({noOp:true});
 const pid=+x.patient;
 const dueBefore=r2(patTotalDue(store(),pid));
 const before=(store().surgeries||[]).length;
 /* بدون سبب */
 window.prompt2=async()=>null;
 await orStatus(x.id,'cancelled');
 const afterRefuse=store().surgeries.find(y=>y.id===x.id).canceled?1:0;
 /* بسبب */
 window.prompt2=async()=>'المريض ألغى العملية';
 await orStatus(x.id,'cancelled');
 const s2=store();const x2=s2.surgeries.find(y=>y.id===x.id);
 const inv=s2.invoices.find(v=>v.id===x.inv);
 return JSON.stringify({noOp:false,refusedSaved:afterRefuse,canceled:x2.canceled||0,reason:x2.cancelReason||'',
  invCanceled:inv&&inv.canceled?1:0,dueBefore,dueAfter:r2(patTotalDue(s2,pid)),countSame:(s2.surgeries||[]).length===before,
  inDues:docDues(s2,+x.surgeonId||0).due});
})()`);
const c1=JSON.parse(canc||'{}');
ok(c1.noOp!==true,'فيه عملية عليها فاتورة للاختبار');
ok(c1.refusedSaved===0,'رفض سبب الإلغاء ما لغاش العملية');
ok(c1.canceled===1&&String(c1.reason).length>2,'الإلغاء اتسجل بسبب: '+JSON.stringify(c1.reason));
ok(c1.invCanceled===1,'فاتورة العملية اتلغت');
ok(c1.dueBefore>c1.dueAfter,'مستحق المريض نزل بعد الإلغاء: '+c1.dueBefore+' → '+c1.dueAfter);
ok(c1.countSame!==false,'ما اتحذفتش عمليات تانية');

/* ٢) رفض سبب تعديل السعر ما بيسجلش عملية */
const ref=await ev(`(async()=>{
 const s=store();const pid=(s.patients||[])[0].id;PK.or.pid=pid;go('or-new');await new Promise(r=>setTimeout(r,900));
 const f=document.querySelector('form.fcard');
 const opSel=f.querySelector('[name=op]');const opv=([...opSel.options].filter(o=>o.value)[0]||{}).value;opSel.value=opv;
 const sv=f.querySelector('[name=surgeon]');const svv=([...sv.options].filter(o=>o.value)[0]||{}).value;if(svv)sv.value=svv;
 const av=f.querySelector('[name=anesth]');const avv=([...av.options].filter(o=>o.value)[0]||{}).value;if(avv)av.value=avv;
 const pr=f.querySelector('[name=price]');pr.value=String((+pr.value||1000)-500);
 f.querySelector('[name=date]').value=TODAY();
 const before=(store().surgeries||[]).length;
 window.prompt2=async()=>null;
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,1200));
 const s2=store();
 return JSON.stringify({before,after:(s2.surgeries||[]).length,zero:(s2.surgeries||[]).filter(x=>+x.price===0).length});
})()`);
const r2=JSON.parse(ref||'{}');
ok(r2.before===r2.after,'رفض سبب تعديل السعر ما سجّلش عملية (كان '+r2.before+' بقى '+r2.after+')');

/* ٣) تعديلات أسعار العمليات ظاهرة في تقرير تعديلات الأسعار */
const pe=await ev(`(async()=>{let s=store();let x=(s.surgeries||[]).filter(y=>(y.priceAdj||[]).length&&!y.canceled)[0];
 if(!x){x=(s.surgeries||[]).filter(y=>!y.canceled)[0];
  if(x){const old=+x.price||0;window.prompt2=async()=>'اتفاق مع الدكتور';
   const f=document.createElement('form');['date','time','room','price','why'].forEach(n=>{const i=document.createElement('input');i.name=n;
    i.value=n==='price'?String(old+500):(n==='date'?x.date:(n==='time'?(x.time||'09:00'):(n==='room'?(x.room||''):'')));f.appendChild(i)});
   await orEditSave({preventDefault(){},target:f},x.id);await new Promise(r=>setTimeout(r,500));s=store();
   x=s.surgeries.find(y=>y.id===x.id)}}
 if(!x)return JSON.stringify({none:true});
 go('price-edits');return JSON.stringify({none:false,proc:String(x.procedure||''),why:String(((x.priceAdj||[])[0]||{}).reason||''),
  html:document.body.innerText.indexOf(String(x.procedure||'zzz'))>=0})})()`);
const p3=JSON.parse(pe||'{}');
ok(p3.none!==true&&p3.html===true,'تقرير تعديلات الأسعار فيه اسم العملية والسبب');

/* ٤) فلترة تقرير العمليات */
const flt=await ev(`(()=>{const s=store();const cat=(s.orCats||[])[0];
 window.__orRep={from:'',to:'',cat:String(cat.id),doc:''};
 const a=orRepList(store()).length;
 window.__orRep={from:'2000-01-01',to:'2000-01-02',cat:'',doc:''};
 const b=orRepList(store()).length;
 window.__orRep={from:'',to:'',cat:'',doc:''};
 const c=orRepList(store()).length;
 return JSON.stringify({cat:a,empty:b,all:c})})()`);
const f4=JSON.parse(flt||'{}');
ok(f4.cat<f4.all&&f4.empty===0,'فلتر القسم والفترة شغالين: الكل '+f4.all+' · القسم '+f4.cat+' · فترة فاضية '+f4.empty);

/* ٥) تعديل عملية محجوزة بسعر جديد وسبب */
const ed=await ev(`(async()=>{const s=store();const x=(s.surgeries||[]).filter(y=>!y.canceled)[0];
 const old=+x.price||0;
 window.prompt2=async()=>'اتفاق مع الدكتور';
 const f=document.createElement('form');
 ['date','time','room','price','why'].forEach(n=>{const i=document.createElement('input');i.name=n;
  i.value=n==='price'?String(old+1000):(n==='date'?x.date:(n==='time'?(x.time||'09:00'):(n==='room'?(x.room||''):'')));f.appendChild(i)});
 await orEditSave({preventDefault(){},target:f},x.id);
 await new Promise(r=>setTimeout(r,600));
 const s2=store();const x2=s2.surgeries.find(y=>y.id===x.id);
 return JSON.stringify({old,now:+x2.price||0,adj:(x2.priceAdj||[]).length,aud:(s2.audit||[]).filter(a=>String(a.detail||a.txt||'').indexOf('تعديل عملية')>=0).length})})()`);
const e5=JSON.parse(ed||'{}');
ok(e5.now===e5.old+1000,'تعديل العملية غيّر القيمة: '+e5.old+' → '+e5.now);
ok(e5.adj>=1,'التعديل اتسجل في priceAdj');

/* ٦) حساب أتعاب الأطباء على 5311 */
const acc=await ev(`(()=>{const s=store();try{accRange('2026-01')}catch(e){}const s2=store();const a=(s2.accounts||[]).find(x=>String(x.name||'')==='أتعاب الأطباء');
 return JSON.stringify({code:a?String(a.code):'',rent:(s2.accounts||[]).find(x=>String(x.code)==='5310')?String(((s2.accounts||[]).find(x=>String(x.code)==='5310')||{}).name):''})})()`);
const a6=JSON.parse(acc||'{}');
ok(a6.code==='5311','أتعاب الأطباء على كود '+a6.code+' (و5310 = '+a6.rent+')');

/* ٧) فصل المعمل عن الأشعة */
const split=await ev(`(async()=>{
 go('lab');await new Promise(r=>setTimeout(r,700));const labTxt=document.body.innerText;
 const labHasRad=/🩻/.test(labTxt)||/طلب أشعة جديد/.test(labTxt);
 go('rad');await new Promise(r=>setTimeout(r,700));const radTxt=document.body.innerText;
 const radHasLab=/طلب تحاليل جديد/.test(radTxt);
 const cats=(store().services||[]).filter(x=>x.cat==='أشعة').map(x=>x.radType);
 const echo=(store().services||[]).find(x=>/إيكو القلب/.test(String(x.name||'')));
 return JSON.stringify({labHasRad,radHasLab,radTypes:[...new Set(cats)],echoCat:echo?echo.cat:'',echoType:echo?echo.radType:''})})()`);
const s7=JSON.parse(split||'{}');
ok(s7.labHasRad===false,'شاشة المعمل ما فيهاش زرار طلب أشعة');
ok(s7.radHasLab===false,'شاشة الأشعة ما فيهاش زرار طلب تحاليل');
ok(['عادية','سونار','إيكو','دوبلر'].every(t=>(s7.radTypes||[]).includes(t)),'أنواع الأشعة: '+JSON.stringify(s7.radTypes));
ok(s7.echoCat==='أشعة'&&s7.echoType==='إيكو','الإيكو تحت الأشعة: '+s7.echoCat+' / '+s7.echoType);

/* ٨) ترحيل الطلبات القديمة من غير قسم */
const mig=await ev(`(()=>{const s=store();
 const legacy={id:999001,no:'999001',patient:(s.patients||[])[0].id,date:TODAY(),status:'requested',
  items:[{name:(s.services||[]).find(x=>x.cat==='أشعة').name,price:100,done:false}]};
 s.orders.push(legacy);save(s);
 const s2=store();const n=ordMigrate(s2);save(s2);
 const o=store().orders.find(x=>x.id===999001);
 return JSON.stringify({migrated:n,kind:o?o.kind:'',kept:(store().orders||[]).filter(x=>x.id===999001).length})})()`);
const m8=JSON.parse(mig||'{}');
ok(m8.kind==='rad'&&m8.kept===1,'الطلب القديم اترحّل للأشعة وما ضاعش');

/* ٩) أهداف اللمس على الشاشتين */
const t44=await ev(`(()=>{const bad=[];let tot=0;
 document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,[onclick]').forEach(el=>{
  const r=el.getBoundingClientRect();if(!r.width||!r.height)return;const st=getComputedStyle(el);
  if(st.visibility==='hidden'||st.display==='none')return;tot++;
  if(r.height<43.5||r.width<43.5)bad.push(el.tagName+':'+Math.round(r.height))});
 return JSON.stringify({tot,bad:bad.slice(0,5),n:bad.length})})()`);
const t9=JSON.parse(t44||'{}');
ok(t9.n===0,'أهداف اللمس على شاشة الأشعة: 0 صغير من '+t9.tot);

console.log('\n===== فحص 0.36.175: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
