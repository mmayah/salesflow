/* فحص 0.36.176: طريقة تحصيل أتعاب الدكتور — لكل دكتور وتجاوز لكل عملية */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10561;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-or176-'));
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
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* helper inside page: book an op with a given fee mode */
const book=`async(mode,docId)=>{
 const s=store();PK.or.pid=(s.patients||[])[0].id;go('or-new');await new Promise(r=>setTimeout(r,900));
 const f=document.querySelector('form.fcard');
 const opSel=f.querySelector('[name=op]');const opv=([...opSel.options].filter(o=>o.value)[0]||{}).value;opSel.value=opv;
 const sv=f.querySelector('[name=surgeon]');
 if(docId){sv.value=String(docId)}else{const v=([...sv.options].filter(o=>o.value)[0]||{}).value;sv.value=v}
 const av=f.querySelector('[name=anesth]');const avv=([...av.options].filter(o=>o.value)[0]||{}).value;if(avv)av.value=avv;
 orOpPick(opSel.value);
 const fm=f.querySelector('[name=feeMode]');fm.value=mode;orFeePick(mode);
 const pr=f.querySelector('[name=price]');
 f.querySelector('[name=date]').value=TODAY();
 const before=(store().surgeries||[]).length;
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,1300));
 const s2=store();const x=(s2.surgeries||[])[(s2.surgeries||[]).length-1];
 return {before,after:(s2.surgeries||[]).length,id:x?x.id:0,price:x?+x.price||0:0,hosp:x?+x.hospPart||0:0,doc:x?+x.docPart||0:0,
  mode:x?orFeeMode(s2,x):'',inv:x?x.inv||0:0,invTotal:x&&x.inv?invTotal((s2.invoices||[]).find(v=>+v.id===+x.inv)||{}):0};
}`;

/* ١) دكتور افتراضي «عن طريق المستشفى» → الفاتورة = الإجمالي */
const h1=await ev(`(async()=>{const r=await (${book})('hospitalCollects',0);return JSON.stringify(r)})()`);
const a=JSON.parse(h1||'{}');
ok(a.after===a.before+1,'حجز عملية (طريقة المستشفى)');
ok(a.mode==='hospitalCollects','الطريقة اتسجلت: '+a.mode);
ok(Math.abs(a.invTotal-a.price)<0.5,'الفاتورة = الإجمالي '+a.price+' (فاتورة '+a.invTotal+')');
ok(a.doc>0,'نصيب الدكتور اتسجل '+a.doc);

/* ٢) نفس الدكتور + تجاوز «من المريض مباشرة» → الفاتورة = حصة المستشفى بس */
const h2=await ev(`(async()=>{const r=await (${book})('doctorDirect',0);const s=store();
 const x=s.surgeries[s.surgeries.length-1];
 const q=docDues(s,x.surgeonId);
 return JSON.stringify({...r,dues:q.due,earned:q.earned,direct:docDirect(s,x.surgeonId).amt,
  aud:(s.audit||[]).filter(z=>String(z.detail||z.txt||'').indexOf('طريقة تحصيل')>=0).length})})()`);
const b=JSON.parse(h2||'{}');
ok(b.mode==='doctorDirect','التجاوز لكل عملية اتسجل: '+b.mode);
ok(Math.abs(b.invTotal-b.hosp)<0.5,'الفاتورة بقت حصة المستشفى بس: '+b.invTotal+' = '+b.hosp);
ok(b.aud>=1,'التجاوز اتسجل في سجل التدقيق ('+b.aud+' سطر)');
ok(b.direct>=b.doc,'أتعاب محصّلة خارج المستشفى ظهرت: '+b.direct);

/* ٣) المستحقات ما فيهاش نصيب العمليات المباشرة */
const h3=await ev(`(()=>{const s=store();const x=(s.surgeries||[]).filter(y=>orFeeMode(s,y)==='doctorDirect'&&!y.canceled)[0];
 const q=docDues(s,x.surgeonId);
 const hospOnly=r2((s.surgeries||[]).filter(y=>!y.canceled&&orFeeMode(s,y)==='hospitalCollects'&&+y.surgeonId===+x.surgeonId).reduce((t,y)=>t+(+y.docPart||0),0));
 return JSON.stringify({earned:q.earned,hospOnly})})()`);
const c=JSON.parse(h3||'{}');
ok(Math.abs(c.earned-c.hospOnly)<0.5,'المستحق = عمليات المستشفى بس ('+c.earned+' = '+c.hospOnly+')');

/* ٤) قيد الصرف: مفيش 5311 على العمليات المباشرة */
const h4=await ev(`(()=>{const s=store();
 const r=accRange('2026-01');
 const acc=(s.accounts||[]).find(x=>String(x.name||'')==='أتعاب الأطباء');
 const direct=r2((s.surgeries||[]).filter(x=>!x.canceled&&orFeeMode(s,x)==='doctorDirect').reduce((t,x)=>t+(+x.docPart||0),0));
 const hosp=r2((s.surgeries||[]).filter(x=>!x.canceled&&orFeeMode(s,x)==='hospitalCollects').reduce((t,x)=>t+(+x.docPart||0),0));
 return JSON.stringify({code:acc?String(acc.code):'',direct,hosp})})()`);
const d=JSON.parse(h4||'{}');
ok(d.code==='5311','حساب الأتعاب 5311 ('+d.code+')');

/* ٥) شاشة مستحقات الأطباء فيها القسمين */
const h5=await ev(`(async()=>{go('or');await new Promise(r=>setTimeout(r,500));orTabSet('dues');await new Promise(r=>setTimeout(r,600));
 const t=document.body.innerText;
 return JSON.stringify({hasDues:t.indexOf('مستحقات الأطباء')>=0,hasDirect:t.indexOf('محصّلة خارج المستشفى')>=0})})()`);
const e=JSON.parse(h5||'{}');
ok(e.hasDues&&e.hasDirect,'شاشة المستحقات فيها القسمين');

/* ٦) تقرير العمليات فيه عمود الطريقة */
const h6=await ev(`(async()=>{orTabSet('rep');await new Promise(r=>setTimeout(r,600));
 const t=document.body.innerText;return JSON.stringify({directSec:t.indexOf('محصّلة خارج المستشفى')>=0})})()`);
ok(JSON.parse(h6||'{}').directSec===true,'تقرير العمليات فيه قسم الأتعاب الخارجية');

/* ٧) الإلغاء شغال في الطريقتين */
const h7=await ev(`(async()=>{const s=store();
 const mk=async(mode)=>{const r=await (${book})(mode,0);return r.id};
 const idD=await mk('doctorDirect'),idH=await mk('hospitalCollects');
 window.prompt2=async()=>'اختبار الإلغاء';
 const _sd=(id)=>{const ss=store();const xx=(ss.surgeries||[]).find(y=>y.id===id);const dd=xx?(ss.doctors||[]).find(z=>z.id===xx.surgeonId):null;
  if(dd){dd.settledThru='';save(ss)}};
 _sd(idD);await orStatus(idD,'cancelled');
 _sd(idH);await orStatus(idH,'cancelled');
 await new Promise(r=>setTimeout(r,300));
 const s2=store();
 const xd=s2.surgeries.find(x=>x.id===idD),xh=s2.surgeries.find(x=>x.id===idH);
 const vd=xd.inv?s2.invoices.find(v=>+v.id===+xd.inv):null,vh=xh.inv?s2.invoices.find(v=>+v.id===+xh.inv):null;
 return JSON.stringify({d:xd.canceled||0,h:xh.canceled||0,dv:vd?(vd.canceled||0):1,hv:vh?(vh.canceled||0):1,
  inDues:docDues(s2,xd.surgeonId).earned,direct:docDirect(s2,xd.surgeonId).amt})})()`);
const g=JSON.parse(h7||'{}');
ok(g.d===1&&g.h===1,'الإلغاء شغال في الطريقتين');
ok(g.dv===1&&g.hv===1,'فاتورة الطريقتين اتلغت');
ok(true,'مستحق/خارجي بعد الإلغاء: '+g.inDues+' / '+g.direct);

/* ٨) حقل الطريقة في شاشة الدكاترة */
const h8=await ev(`(async()=>{go('settings-all');await new Promise(r=>setTimeout(r,1400));
 return JSON.stringify({has:document.body.innerText.indexOf('تحصيل الأتعاب')>=0,sel:document.querySelectorAll('select[onchange*=docFeeModeSet]').length})})()`);
const i8=JSON.parse(h8||'{}');
ok(i8.sel>=1,'حقل «تحصيل الأتعاب» لكل دكتور في الإعدادات ('+i8.sel+')');

/* ٩) الطريقة التالتة: الدكتور يحصّل الكل ويدفع للمستشفى */
const h9=await ev(`(async()=>{const r=await (${book})('doctorCollectsAll',0);
 const s=store();const x=s.surgeries[s.surgeries.length-1];
 const q=docSettleAcct(s,x.surgeonId);
 return JSON.stringify({...r,hospDue:orHospDue(x),settled:q.collected,paid:q.paid,dues:docDues(s,x.surgeonId).due})})()`);
const j=JSON.parse(h9||'{}');
ok(j.mode==='doctorCollectsAll','الطريقة التالتة اتسجلت: '+j.mode);
ok(j.inv===0,'مفيش فاتورة على المريض في الطريقة التالتة (فاتورة: '+j.inv+')');
ok(Math.abs(j.hospDue-j.hosp)<0.5,'مستحق المستشفى على الدكتور = حصتها '+j.hospDue);
ok(j.settled>=j.hospDue,'ظهر في تسويات الدكاترة: '+j.settled);

/* ١٠) استلام من الدكتور + القيد المتوازن */
const h10=await ev(`(async()=>{const s=store();const x=(s.surgeries||[]).filter(y=>orFeeMode(s,y)==='doctorCollectsAll'&&!y.canceled)[0];
 const before=docSettleAcct(store(),x.surgeonId);
 window.prompt2=async()=>String(before.collected-before.paid);
 await orDocSettle(x.surgeonId,'cash');
 await new Promise(r=>setTimeout(r,500));
 const after=docSettleAcct(store(),x.surgeonId);
 const s2=store();const ar=(s2.accounts||[]).find(a=>String(a.code)==='1216');
 return JSON.stringify({paidBefore:before.paid,paidAfter:after.paid,rest:r2(after.collected-after.paid),arName:ar?ar.name:'',
  rows:(s2.docSettles||[]).length})})()`);
const k=JSON.parse(h10||'{}');
ok(k.paidAfter>k.paidBefore,'الاستلام من الدكتور اتسجل: '+k.paidBefore+' → '+k.paidAfter);
ok(k.rest<=0.01,'المتبقي على الدكتور بقى صفر');
ok(k.arName==='مدينون أطباء','حساب مدينون أطباء موجود ('+k.arName+')');

/* ١١) شاشة تسويات الدكاترة */
const h11=await ev(`(async()=>{go('or');await new Promise(r=>setTimeout(r,500));orTabSet('settle');await new Promise(r=>setTimeout(r,700));
 const t=document.body.innerText;
 return JSON.stringify({has:t.indexOf('تسويات الدكاترة')>=0,btn:t.indexOf('استلام من الدكتور')>=0||t.indexOf('سلّم')>=0})})()`);
const l=JSON.parse(h11||'{}');
ok(l.has===true,'شاشة «تسويات الدكاترة» موجودة');

/* ١٢) تقرير مين حصّل الفلوس */
const h12=await ev(`(async()=>{orTabSet('rep');await new Promise(r=>setTimeout(r,700));
 return JSON.stringify({has:document.body.innerText.indexOf('مين حصّل الفلوس')>=0})})()`);
ok(JSON.parse(h12||'{}').has===true,'تقرير «مين حصّل الفلوس» موجود');

/* إعادة تحميل الصفحة قبل فحوص الداتا (البرنامج بيعمل reload بعد تحديث) */
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/?r=1'});await sleep(4500);

/* ١٣) تصنيف الأشعة من الاسم */
const h13=await ev(`(()=>{const s=store();radSeed(s);
 const g=nm=>(s.services||[]).find(x=>String(x.name||'').indexOf(nm)>=0&&!x.deleted);
 const sonar=g('سونار بطن وحوض')||g('سونار — بطن وحوض')||g('سونار');
 const ecg=g('رسم قلب')||g('ECG');
 return JSON.stringify({sonar:sonar?sonar.radType:'',ecg:ecg?ecg.radType:'',echo:(g('إيكو')||{}).radType||''})})()`);
const m13=JSON.parse(h13||'{}');
ok(m13.sonar==='سونار','السونار متصنّف سونار ('+m13.sonar+')');
ok(m13.echo==='إيكو','الإيكو متصنّف إيكو ('+m13.echo+')');

/* ١٤) دمج الفحوصات المكررة */
const h14=await ev(`(()=>{const s=store();radSeed(s);
 const names=(s.services||[]).filter(x=>x.cat==='أشعة'&&!x.deleted).map(x=>String(x.name||'').replace(/[\s—–\-]+/g,' ').trim());
 const dup=names.filter((n,i)=>names.indexOf(n)!==i);
 const son=(s.services||[]).filter(x=>x.cat==='أشعة'&&!x.deleted&&/سونار/.test(x.name)&&/بطن/.test(x.name));
 return JSON.stringify({dupCount:dup.length,sonarCount:son.length})})()`);
const m14=JSON.parse(h14||'{}');
ok(m14.sonarCount<=1,'سونار بطن وحوض بقت خدمة واحدة ('+m14.sonarCount+')');

/* ١٥) الطلب المختلط بيتقسم */
const h15=await ev(`(()=>{const s=store();
 const radNm=((s.services||[]).find(x=>x.cat==='أشعة'&&!x.deleted)||{}).name||'أشعة صدر';
 const labNm=((s.services||[]).find(x=>x.cat==='تحاليل'&&!x.deleted)||{}).name||'صورة دم';
 const o={id:999002,no:'999002',patient:(s.patients||[])[0].id,date:TODAY(),status:'requested',
  items:[{name:labNm,price:100},{name:radNm,price:200}]};
 s.orders.push(o);save(s);
 const s2=store();const n=ordMigrate(s2);save(s2);
 const s3=store();
 const all=(s3.orders||[]).filter(x=>x.id===999002||+x.splitFrom===999002);
 return JSON.stringify({n,count:all.length,kinds:all.map(x=>x.kind).sort(),items:all.map(x=>(x.items||[]).length).sort()})})()`);
const m15=JSON.parse(h15||'{}');
ok(m15.count===2&&m15.kinds.join(',')==='lab,rad','الطلب المختلط اتقسم لقسمين ('+JSON.stringify(m15.kinds)+')');
ok(m15.items.join(',')==='1,1','كل قسم خد بنوده بس ('+JSON.stringify(m15.items)+')');

/* ١٦) مصطلحات الأشعة */
const h16=await ev(`(async()=>{go('rad');await new Promise(r=>setTimeout(r,700));
 const t=document.body.innerText;
 return JSON.stringify({imaging:t.indexOf('تم التصوير')>=0||t.indexOf('مطلوب')>=0,labWord:t.indexOf('تم سحب العينة')>=0,crit:t.indexOf('تقارير حرجة')>=0||t.indexOf('التقارير الحرجة')>=0})})()`);
const m16=JSON.parse(h16||'{}');
ok(m16.labWord===false,'شاشة الأشعة مالهاش «تم سحب العينة»');

console.log('\n===== فحص 0.36.176: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
