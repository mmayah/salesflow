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

/* ١) الحساب بيجمع الطرق التلاتة */
const a=await ev(`(async()=>{
 const s=store();const doc=(s.doctors||[]).filter(d=>!d.deleted&&/جراح/.test(String(d.spec||'')))[0];
 const book=async(mode)=>{PK.or.pid=(s.patients||[])[0].id;go('or-new');await new Promise(r=>setTimeout(r,500));
  const f=document.querySelector('form.fcard');const opSel=f.querySelector('[name=op]');
  const opv=([...opSel.options].filter(o=>o.value)[0]||{}).value;opSel.value=opv;
  const sv=f.querySelector('[name=surgeon]');sv.value=String(doc.id);
  const av=f.querySelector('[name=anesth]');const avv=([...av.options].filter(o=>o.value)[0]||{}).value;if(avv)av.value=avv;
  orOpPick(opSel.value);
  const fm=f.querySelector('[name=feeMode]');fm.value=mode;orFeePick(mode);
  f.querySelector('[name=date]').value=TODAY();
  f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
  await new Promise(r=>setTimeout(r,700));
  const s2=store();return s2.surgeries[s2.surgeries.length-1];
 };
 const x1=await book('hospitalCollects');
 const x2=await book('doctorCollectsAll');
 const x3=await book('doctorDirect');
 const acc=docAccRows(store(),doc.id,'','');
 const kinds=[...new Set(acc.rows.map(r=>r.kind))];
 return JSON.stringify({doc:doc.id,name:doc.name,rows:acc.rows.length,kinds,
  bal:acc.balance,credits:r2(acc.rows.reduce((t,r)=>t+(+r.credit||0),0)),debits:r2(acc.rows.reduce((t,r)=>t+(+r.debit||0),0)),
  share1:+x1.docPart||0,hosp2:orHospDue(x2),balCalc:r2(acc.rows.reduce((t,r)=>t+(+r.credit||0),0)-acc.rows.reduce((t,r)=>t+(+r.debit||0),0))})})()`);
const A=JSON.parse(a||'{}');
ok(A.rows>=3,'الكشف فيه حركة للعمليات التلاتة ('+A.rows+')');
ok((A.kinds||[]).includes('أتعاب مستحقة')&&(A.kinds||[]).includes('حصّل لحساب المستشفى'),'الأنواع: '+JSON.stringify(A.kinds));
ok(Math.abs(A.bal-A.balCalc)<0.5,'الرصيد = الدائن − المدين ('+A.bal+' = '+A.balCalc+')');

/* ٢) شاشة كشف الحساب */
const b2=await ev(`(async()=>{const s=store();const doc=(s.doctors||[]).filter(d=>!d.deleted&&/جراح/.test(String(d.spec||'')))[0];
 go('doc-acc-'+doc.id);await new Promise(r=>setTimeout(r,500));
 const t=document.body.innerText;
 return JSON.stringify({hasAcc:t.indexOf('حساب الدكتور')>=0,hasBal:(t.indexOf('إحنا له')>=0||t.indexOf('هو لنا')>=0),
  hasPay:t.indexOf('صرف له')>=0,hasRecv:t.indexOf('استلام منه')>=0,docId:doc.id})})()`);
const B=JSON.parse(b2||'{}');
ok(B.hasAcc&&B.hasBal,'شاشة كشف الحساب فيها الرصيد الختامي');
ok(B.hasPay&&B.hasRecv,'فيها زرار صرف له واستلام منه');

/* ٣) صرف له → الرصيد بيتحرك + سند + قفل العملية */
const c=await ev(`(async()=>{const s=store();const doc=(s.doctors||[]).filter(d=>!d.deleted&&/جراح/.test(String(d.spec||'')))[0];
 const before=docAccRows(store(),doc.id,'','');
 window.prompt2=async()=>'1000';
 await orDocPay(doc.id);
 await new Promise(r=>setTimeout(r,400));
 const after=docAccRows(store(),doc.id,'','');
 const s2=store();const d2=s2.doctors.find(x=>x.id===doc.id);
 const locked=(s2.surgeries||[]).filter(x=>+x.surgeonId===+doc.id&&!x.canceled&&String(x.date||'')<=String(d2.settledThru||''))
  .some(x=>orLocked(s2,x));
 return JSON.stringify({before:before.balance,after:after.balance,settledThru:d2.settledThru||'',locked,
  pays:(s2.docPays||[]).length})})()`);
const C=JSON.parse(c||'{}');
ok(Math.abs(C.after-(C.before-1000))<0.5,'الصرف نقّل الرصيد '+C.before+' → '+C.after);
ok(C.pays>=1,'سند الصرف اتسجل');
ok(C.locked===true,'العملية بقت مقفولة بعد الصرف (قاعدة «بعد الصرف ممنوع تعديل»)');

/* ٤) محاولة إلغاء عملية مقفولة بترفض */
const d=await ev(`(async()=>{const s=store();const doc=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 const x=(s.surgeries||[]).filter(y=>+y.surgeonId===+doc.id&&!y.canceled)[0];
 window.prompt2=async()=>'محاولة إلغاء';
 orStatus(x.id,'cancelled');
 await new Promise(r=>setTimeout(r,400));
 const btn=document.querySelector('.swal2-confirm,.swal2-cancel');if(btn)btn.click();
 await new Promise(r=>setTimeout(r,300));
 const x2=store().surgeries.find(y=>y.id===x.id);
 return JSON.stringify({canceled:x2.canceled||0})})()`);
ok(JSON.parse(d||'{}').canceled===0,'الإلغاء اترفض للعملية المقفولة');

/* ٥) استلام منه + المقاصة */
const e=await ev(`(async()=>{const s=store();const doc=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 const before=docAccRows(store(),doc.id,'','').balance;
 window.prompt2=async()=>'500';
 await orDocSettle(doc.id);
 await new Promise(r=>setTimeout(r,350));
 const after=docAccRows(store(),doc.id,'','').balance;
 return JSON.stringify({before,after,settles:(store().docSettles||[]).length})})()`);
const E=JSON.parse(e||'{}');
ok(E.after>E.before,'الاستلام منه زوّد رصيده '+E.before+' → '+E.after);
ok(E.settles>=1,'سند الاستلام اتسجل');

/* ٦) كشف بفترة + طباعة */
const f=await ev(`(()=>{const s=store();const doc=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 window.__docAccF={from:'2000-01-01',to:'2000-01-02'};
 const empty=docAccRows(store(),doc.id,'2000-01-01','2000-01-02');
 window.__docAccF={from:'',to:''};
 const all=docAccRows(store(),doc.id,'','');
 let printed=false;const _p=window.accPrint;window.accPrint=()=>{printed=true};
 try{printDocAccount(doc.id)}catch(e){}
 window.accPrint=_p;
 return JSON.stringify({empty:empty.rows.length,all:all.rows.length,printed})})()`);
const F=JSON.parse(f||'{}');
ok(F.empty===0&&F.all>0,'فلترة الفترة شغالة (فترة فاضية ٠ · الكل '+F.all+')');
ok(F.printed===true,'طباعة الكشف اشتغلت');

/* ٧) كشوف العيادات بتتحسب تلقائي بنسبة الدكتور */
const g=await ev(`(()=>{const s=store();const d=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 const before=docAccRows(store(),d.id,'','').rows.filter(r=>/نصيب كشف/.test(r.kind)).length;
 /* كشف مدفوع ٣٠٠ ج */
 const a={id:nid(s,'appts'),no:'T1',patient:(s.patients||[])[0].id,clinic:(s.clinics||[{}])[0].id||0,
  doctor:d.id,date:TODAY(),time:'10:00',status:'done',fee:300,doneAt:NOWT()};
 s.appts.push(a);
 /* كشف مجاني */
 const a2={id:nid(s,'appts'),no:'T2',patient:(s.patients||[])[0].id,clinic:(s.clinics||[{}])[0].id||0,
  doctor:d.id,date:TODAY(),time:'10:30',status:'done',fee:0,doneAt:NOWT()};
 s.appts.push(a2);save(s);
 const acc=docAccRows(store(),d.id,'','');
 const rows=acc.rows.filter(r=>/نصيب كشف/.test(r.kind));
 const last=rows[rows.length-1]||{};
 return JSON.stringify({before,after:rows.length,share:last.credit||0,pct:docPctAt(store(),d.id,a.clinic,TODAY()),feeRows:rows.filter(r=>+r.value===0).length})})()`);
const G=JSON.parse(g||'{}');
ok(G.after===G.before+1,'الكشف المدفوع ولّد سطر نصيب واحد بس ('+G.before+' → '+G.after+')');
ok(Math.abs(G.share-300*G.pct/100)<0.5,'نصيب الدكتور = '+G.pct+'% من ٣٠٠ = '+G.share);
ok(G.feeRows===0,'الكشف المجاني مالوش سطور فاضية');

/* ٨) تغيير النسبة ما يأثرش على الكشوف القديمة */
const h=await ev(`(()=>{const s=store();const d=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 const accBefore=docAccRows(store(),d.id,'','').rows.filter(r=>/نصيب كشف/.test(r.kind)).reduce((t,r)=>t+r.credit,0);
 const a={id:nid(s,'appts'),no:'T3',patient:(s.patients||[])[0].id,clinic:(s.clinics||[{}])[0].id||0,
  doctor:d.id,date:'2026-01-05',time:'09:00',status:'done',fee:200,doneAt:'2026-01-05 09:30'};
 s.appts.push(a);save(s);
 const oldShare=docAccRows(store(),d.id,'','').rows.filter(r=>r.ref&&r.ref.indexOf('T3')>=0)[0];
 docPctSet(d.id,20);
 const s2=store();const newShare=docAccRows(s2,d.id,'','').rows.filter(r=>r.ref&&r.ref.indexOf('T3')>=0)[0];
 const todayShare=docPctAt(s2,d.id,a.clinic,TODAY());
 return JSON.stringify({oldVal:oldShare?oldShare.credit:0,newVal:newShare?newShare.credit:0,todayPct:todayShare})})()`);
const H=JSON.parse(h||'{}');
ok(Math.abs(H.oldVal-H.newVal)<0.5,'تغيير النسبة ما غيّرش الكشف القديم ('+H.oldVal+' = '+H.newVal+')');
ok(H.todayPct===20,'النسبة الجديدة سارية من النهاردة ('+H.todayPct+'%)');

/* ٩) المرتب + النسبة مع بعض */
const i9=await ev(`(()=>{const s=store();const d=(s.doctors||[]).filter(x=>!x.deleted&&/جراح/.test(String(x.spec||'')))[0];
 docPayModelSet(d.id,'both');docSalarySet(d.id,5000);
 const s2=store();const acc=docAccRows(s2,d.id,'','');
 const sal=acc.rows.filter(r=>/مرتب شهري/.test(r.kind)).reduce((t,r)=>t+r.credit,0);
 const vis=acc.rows.filter(r=>/نصيب كشف/.test(r.kind)).reduce((t,r)=>t+r.credit,0);
 return JSON.stringify({sal,vis,model:(s2.doctors.find(x=>x.id===d.id)||{}).payModel})})()`);
const I=JSON.parse(i9||'{}');
ok(I.model==='both'&&I.sal>0&&I.vis>0,'المرتب والنسبة بيتجمعوا ('+I.sal+' + '+I.vis+')');

/* ١٠) تقرير الإنتاجية */
const j10=await ev(`(async()=>{go('or-prod');await new Promise(r=>setTimeout(r,500));
 const t=document.body.innerText;const rows=docProdRows(store(),'','');
 let printed=false;const _p=window.accPrint;window.accPrint=()=>{printed=true};
 try{printDocProd()}catch(e){}
 window.accPrint=_p;
 return JSON.stringify({has:t.indexOf('إنتاجية الدكاترة')>=0,rows:rows.length,printed,
  sum:rows.reduce((x,r)=>x+r.count,0)})})()`);
const J=JSON.parse(j10||'{}');
ok(J.has&&J.rows>0,'تقرير الإنتاجية ظاهر وفيه دكاترة ('+J.rows+')');
ok(J.printed===true,'طباعة تقرير الإنتاجية شغالة');

console.log('\n===== فحص 0.36.177 (أ): '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
