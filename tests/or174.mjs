/* فحص موديول العمليات 0.36.174 على الموبايل: قوايم الأقسام/العمليات · الفلترة · ٣ طبقات أسعار ·
   سعر خاص لكل دكتور · تعديل الريسبشن مسجّل · فاتورة · مستحقات الأطباء · تقارير · طباعة */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=Number(process.env.DBG||10271);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-or-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:(r.result&&r.result.exceptionDetails?'EXC':null)};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+m)};
const out={};

/* ١) الكتالوج اتزرع */
out.seed=await ev("(()=>{const s=store();return {cats:(s.orCats||[]).length,ops:(s.orOps||[]).length,maternity:(s.orCats||[]).filter(c=>c.maternity).map(c=>c.name)}})()");
ok(out.seed.cats>=8&&out.seed.ops>=25,'الكتالوج: '+out.seed.cats+' قسم · '+out.seed.ops+' عملية · توليد: '+JSON.stringify(out.seed.maternity));

/* ٢) الفلترة: قسم → عملية */
await ev("PK.or.pid=(store().patients||[])[0].id;go('or-new');1");await sleep(1200);
out.filter=await ev(`(()=>{const sel=document.querySelector('select[name=cat]');
 const catOpts=[...sel.options].map(o=>o.textContent);
 const opsFirst=[...document.querySelectorAll('select[name=op] option')].map(o=>o.textContent);
 orCatPick([...sel.options].find(o=>/عظام/.test(o.textContent)).value);
 const opsBone=[...document.querySelectorAll('select[name=op] option')].map(o=>o.textContent);
 return {cats:catOpts.length,opsFirst:opsFirst.length,opsBone:opsBone.length,firstBone:opsBone[0]||''}})()`);
ok(out.filter.cats>=8&&out.filter.opsFirst>0,'القسم بيرشح العمليات: '+JSON.stringify(out.filter));

/* ٣) السعر بيتحسب تلقائي + التقسيم */
out.price=await ev(`(()=>{const pr=document.querySelector('input[name=price]');
 const before=+pr.value||0;orPriceSet(before);
 const box=document.getElementById('orsplit').textContent;
 return {price:before,box:box.slice(0,90)}})()`);
ok(out.price.price>0&&/نصيب المستشفى/.test(out.price.box),'السعر والتقسيم ظاهرين: '+JSON.stringify(out.price));

/* ٤) حجز بسعر القائمة → فاتورة + مستحقات */
out.book=await ev(`(async()=>{
 const sv=document.querySelector('select[name=surgeon]');const an=document.querySelector('select[name=anesth]');
 if(!sv||!sv.options.length)return JSON.stringify({noSurgeon:true});
 sv.value=[...sv.options].filter(o=>o.value)[0].value;
 an.value=[...an.options].filter(o=>o.value)[0].value;
 const pr=document.querySelector('input[name=price]');
 const listPrice=r2(+pr.value||0);  /* سعر القائمة اللي اتحط تلقائي — مفيش تعديل يعني مفيش حوار */
 const invBefore=(store().invoices||[]).length;
 document.querySelector('form.fcard').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,1200));
 const s=store();const x=(s.surgeries||[]).slice().sort((a,b)=>+b.id-+a.id)[0]||{};
 return JSON.stringify({no:x.no,cat:x.catName,proc:x.procedure,surgeon:x.surgeon,anesth:x.anesth,price:x.price,
  hosp:x.hospPart,doc:x.docPart,inv:x.inv,invoices:s.invoices.length-invBefore});
})()`);
const bk=JSON.parse(out.book||'{}');
ok(bk.price>0&&(bk.hosp+bk.doc)===bk.price,'الحجز: '+bk.proc+' · مستشفى '+bk.hosp+' + دكتور '+bk.doc+' = '+bk.price);
ok(bk.inv>0&&bk.invoices===1,'اتولدت فاتورة للعملية: #'+bk.inv);

/* ٥) تعديل الريسبشن للسعر بسبب مسجّل */
out.adj=await ev(`(async()=>{
 PK.or.pid=(store().patients||[])[0].id;go('or-new');await new Promise(r=>setTimeout(r,900));
 const sv=document.querySelector('select[name=surgeon]'),an=document.querySelector('select[name=anesth]');
 sv.value=[...sv.options].filter(o=>o.value)[0].value;an.value=[...an.options].filter(o=>o.value)[0].value;
 const pr=document.querySelector('input[name=price]');
 const base=r2(+pr.value||0);pr.value=String(base+3000);orPriceSet(base+3000);
 document.querySelector('form.fcard').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,700));
 const inp=document.querySelector('#p2in');
 if(!inp)return JSON.stringify({noReason:true});
 inp.value='اتفاق مع الدكتور على 12000';document.querySelector('#p2ok').click();
 await new Promise(r=>setTimeout(r,1000));
 const x=(store().surgeries||[]).slice().sort((a,b)=>+b.id-+a.id)[0]||{};
 return JSON.stringify({price:x.price,list:x.listPrice,adj:(x.priceAdj||[])[0]||null});
})()`);
const aj=JSON.parse(out.adj||'{}');
ok(aj.price>0&&aj.adj&&aj.adj.reason&&aj.adj.to===aj.price,'تعديل السعر مسجّل: '+JSON.stringify(aj.adj));

/* ٦) مستحقات الأطباء */
out.dues=await ev(`(()=>{const s=store();const d=(s.doctors||[]).find(x=>/جراح/.test(String(x.spec||''))&&s.surgeries.some(y=>+y.surgeonId===+x.id));
 return JSON.stringify(d?docDues(s,d.id):{})})()`);
const du=JSON.parse(out.dues||'{}');
ok(du.earned>0&&du.due===du.earned,'مستحقات الدكتور: '+JSON.stringify(du));

/* ٧) سعر خاص لكل دكتور */
out.rate=await ev(`(()=>{const s=store();const d=(s.doctors||[]).find(x=>/جراح/.test(String(x.spec||'')));
 const op=(s.orOps||[])[0];const before=orRate(s,d.id,op.id).price;
 orDocRateSet(d.id,op.id,'15000');
 const after=orRate(store(),d.id,op.id);
 return JSON.stringify({before:before,after:after.price,custom:after.custom})})()`);
const rt=JSON.parse(out.rate||'{}');
ok(rt.custom===true&&rt.after===15000,'سعر خاص للدكتور: '+rt.before+' → '+rt.after);

/* ٨) التقارير والقايمة */
out.tabs=await ev(`(()=>{const r={};go('or');
 try{orTabSet('rep');r.rep=/تعديلات الأسعار/.test(document.getElementById('app').innerText)}catch(e){r.repErr=String(e.message)}
 try{orTabSet('dues');r.dues=/مستحقات الأطباء/.test(document.getElementById('app').innerText)}catch(e){r.duesErr=String(e.message)}
 try{orTabSet('cat');r.cat=/العمليات والأسعار/.test(document.getElementById('app').innerText)}catch(e){r.catErr=String(e.message)}
 orTabSet('list');return r})()`);
ok(out.tabs.rep&&out.tabs.dues&&out.tabs.cat,'التابات: '+JSON.stringify(out.tabs));

/* ٩) الطباعة */
out.print=await ev(`(()=>{let n=0;const old=window.accPrint;window.accPrint=(h)=>{n++;window.__lastDoc=String(h||'')};
 const x=(store().surgeries||[]).slice(-1)[0];
 printOrBooking(x.id);const a=window.__lastDoc.length;
 printOrConsent(x.id);const b=window.__lastDoc.length;
 printOrReport();const c=window.__lastDoc.length;
 window.accPrint=old;return {booking:a,consent:b,report:c}})()`);
ok(out.print.booking>300&&out.print.consent>300&&out.print.report>300,'الطباعة: '+JSON.stringify(out.print));

/* ١٠) أهداف اللمس في شاشات العمليات */
const t44=await ev(`(()=>{let small=0,total=0;const bad=[];const q='button,a[href],input:not([type=hidden]),select,textarea,[onclick]';
 document.querySelectorAll(q).forEach(el=>{const r=el.getBoundingClientRect();if(!r.width||!r.height)return;const st=getComputedStyle(el);
  if(st.visibility==='hidden'||st.display==='none')return;total++;const isLink=el.tagName==='A';if(r.height<43.5||(!isLink&&r.width<43.5)){small++;bad.push(el.tagName+'.'+String(el.className||'').slice(0,20)+':'+Math.round(r.width)+'x'+Math.round(r.height))}});return {small,total,bad:bad.slice(0,5)}})()`);
ok(t44.small===0,'أهداف اللمس في شاشة العمليات: '+t44.small+' من '+t44.total+' '+JSON.stringify(t44.bad||[]));

console.log(JSON.stringify(out,null,1));
try{ch.kill()}catch(e){}
console.log('===== فحص موديول العمليات: '+(fails?fails+' فشل':'كله نجح')+' =====');
process.exit(fails?1:0);
