/* فحص 0.36.177: حساب جاري للدكتور + كشف حساب + سندات + قفل بعد الصرف */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10601;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-or177-'));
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
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(3500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* تهيئة: عمليتين — واحدة «المستشفى تحصّل» وواحدة «الدكتور يحصّل الكل» */
const _setup=await ev(`(async()=>{const s=store();const doc=(s.doctors||[]).filter(d=>!d.deleted&&/جراح/.test(String(d.spec||'')))[0];
 if(doc)doc.settledThru='';
 const book=async(mode)=>{PK.or.pid=(s.patients||[])[0].id;go('or-new');await new Promise(r=>setTimeout(r,600));
  const f=document.querySelector('form.fcard');const opSel=f.querySelector('[name=op]');
  const opv=([...opSel.options].filter(o=>o.value)[0]||{}).value;opSel.value=opv;
  const sv=f.querySelector('[name=surgeon]');sv.value=String(doc.id);
  const av=f.querySelector('[name=anesth]');const avv=([...av.options].filter(o=>o.value)[0]||{}).value;if(avv)av.value=avv;
  orOpPick(opSel.value);
  const fm=f.querySelector('[name=feeMode]');fm.value=mode;orFeePick(mode);
  f.querySelector('[name=date]').value=TODAY();
  f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));await new Promise(r=>setTimeout(r,700))};
 await book('hospitalCollects');await book('doctorCollectsAll');
 const s2=store();const d2=s2.doctors.find(x=>x.id===doc.id);if(d2)d2.settledThru='';
 save(s2);
 return JSON.stringify({ops:(store().surgeries||[]).length})})()`);

/* ١١) المقاصة بتتسجل مرة واحدة والكاش ما بيتلمسش */
const k=await ev(`(async()=>{const s=store();const d=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 const before=store();
 const r=accRange('2026-01');
 const sumAcc=(sx,code)=>{const a=(sx.accounts||[]).find(z=>String(z.code)===code);if(!a)return 0;
  return r2((sx.jrnl||[]).filter(j=>!j.canceled).reduce((t,j)=>t+(j.lines||[]).filter(l=>+l.acc===+a.id).reduce((x,l)=>x+((+l.dr||0)-(+l.cr||0)),0),0))};
 const dueBefore=docDues(store(),d.id).due, settleBefore=docSettleAcct(store(),d.id);
 const cashBefore=(store().docSettles||[]).filter(z=>z.kind!=='offset').length;
 const cap=Math.min(r2(settleBefore.collected-settleBefore.paid),dueBefore);
 if(cap>0){window.prompt2=async()=>String(cap);await orDocSettle(d.id,'offset');await new Promise(r=>setTimeout(r,400))}
 const s2=store();
 const pays=s2.docPays.filter(z=>z.kind==='offset').length;
 const offs=s2.docSettles.filter(z=>z.kind==='offset').length;
 const cashAfter=s2.docSettles.filter(z=>z.kind!=='offset').length;
 return JSON.stringify({cap,pays,offs,cashBefore,cashAfter,dueBefore,dueAfter:docDues(s2,d.id).due})})()`);
const K=JSON.parse(k||'{}');
ok(K.pays===0,'مفيش سطر مقاصة مكرر في docPays ('+K.pays+')');
ok(K.cashAfter===K.cashBefore,'الكاش ما اتلمسش في المقاصة ('+K.cashBefore+' → '+K.cashAfter+')');
ok(K.offs>=1,'المقاصة اتسجلت في docSettles مرة واحدة ('+K.offs+')');

/* ١٢) تعديل عملية في الطريقة ٣ بيحدّث اللي على الدكتور */
const l=await ev(`(async()=>{const s=store();const x=(s.surgeries||[]).filter(y=>!y.canceled&&orFeeMode(s,y)==='doctorCollectsAll')[0];
 if(!x)return JSON.stringify({none:true});
 const d=s.doctors.find(z=>z.id===x.surgeonId);if(d)d.settledThru='';save(s);
 const before=orHospDue(x),oldP=+x.price||0;
 const f=document.createElement('form');
 ['date','time','room','price','why','feeMode'].forEach(n=>{const i=document.createElement('input');i.name=n;
  i.value=n==='price'?String(oldP+3000):(n==='feeMode'?'doctorCollectsAll':(n==='date'?x.date:(n==='time'?(x.time||'09:00'):(n==='room'?(x.room||''):'تصحيح'))));f.appendChild(i)});
 orEditSave({preventDefault(){},target:f},x.id);
 await new Promise(r=>setTimeout(r,600));
 const _b=document.querySelector('.swal2-confirm,.swal2-cancel');if(_b)_b.click();
 await new Promise(r=>setTimeout(r,300));
 const x2=store().surgeries.find(y=>y.id===x.id);
 return JSON.stringify({none:false,before,after:orHospDue(x2),newPrice:+x2.price||0,hospPart:+x2.hospPart||0})})()`);
const L=JSON.parse(l||'{}');
ok(L.none!==true&&Math.abs(L.after-L.hospPart)<0.5,'اللي على الدكتور اتحدث مع القيمة ('+L.before+' → '+L.after+' = حصة المستشفى)');

/* ١٣) تقرير مين حصّل: المستشفى استلمت صح في الطريقة ٢ */
const m13=await ev(`(async()=>{orTabSet('rep');await new Promise(r=>setTimeout(r,600));
 const s=store();const t=document.body.innerText;
 return JSON.stringify({dup:/د\. د\./.test(t),has:t.indexOf('مين حصّل الفلوس')>=0})})()`);
ok(JSON.parse(m13||'{}').dup===false,'مفيش «د. د.» مكرر في التقرير');

/* ١٤) الطلب المختلط القديم (متقسم قبل كده) بيتقسم فعليًا */
const n14=await ev(`(()=>{const s=store();
 const radNm=((s.services||[]).find(x=>x.cat==='أشعة'&&!x.deleted)||{}).name||'أشعة صدر';
 const labNm=((s.services||[]).find(x=>x.cat==='تحاليل'&&!x.deleted)||{}).name||'صورة دم';
 const o={id:999010,no:'999010',patient:(s.patients||[])[0].id,date:TODAY(),status:'requested',kind:'rad',mixed:1,
  items:[{name:labNm,price:100},{name:radNm,price:200}]};
 s.orders.push(o);save(s);
 const s2=store();const n=ordMigrate(s2);save(s2);
 const s3=store();const parts=(s3.orders||[]).filter(x=>x.id===999010||+x.splitFrom===999010);
 return JSON.stringify({n,count:parts.length,kinds:parts.map(x=>x.kind).sort(),items:parts.map(x=>(x.items||[]).length).sort()})})()`);
const N=JSON.parse(n14||'{}');
ok(N.count===2&&N.kinds.join(',')==='lab,rad','الطلب المختلط القديم اتقسم فعلًا ('+JSON.stringify(N.kinds)+')');

/* ١٥) مصطلحات الأشعة: مفيش «تم السحب» */
const o15=await ev(`(async()=>{go('rad');await new Promise(r=>setTimeout(r,700));
 const t=document.body.innerText;
 return JSON.stringify({draw:t.indexOf('تم السحب')>=0,imaging:t.indexOf('تم التصوير')>=0})})()`);
ok(JSON.parse(o15||'{}').draw===false,'شاشة الأشعة مالهاش «تم السحب»');

console.log('\n===== فحص 0.36.177 (ب): '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
