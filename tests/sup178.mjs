/* فحص 0.36.178: صفحة الموردين + بيورد إيه + مقارنة الأسعار + كشف بفترة + ديمو */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10661;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-sup178-'));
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
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4000);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) صفحة الموردين المستقلة */
const a=await ev(`(async()=>{go('suppliers');await new Promise(r=>setTimeout(r,800));
 const t=document.body.innerText;const s=store();
 return JSON.stringify({has:t.indexOf('الموردين')>=0,count:(s.suppliers||[]).filter(x=>!x.deleted).length,
  hasBuyBtn:t.indexOf('فاتورة شراء')>=0,hasDue:t.indexOf('مستحق')>=0})})()`);
const A=JSON.parse(a||'{}');
ok(A.has===true&&A.count>=5,'صفحة الموردين موجودة وفيها '+A.count+' مورد');
ok(A.hasBuyBtn===true,'فيها زرار «فاتورة شراء» من الصفحة');
ok(A.hasDue===true,'فيها المستحق');

/* ٢) الديمو: مستحق غير صفري ومتسق */
const b=await ev(`(()=>{const s=store();
 const rows=(s.suppliers||[]).filter(x=>!x.deleted).map(x=>({id:x.id,name:x.name,b:supBal(s,x.id),kind:x.kind||'',inv:(s.purInv||[]).filter(v=>!v.canceled&&+v.supplier===+x.id).length}));
 const withDue=rows.filter(r=>r.b.due>0).length;
 const bad=rows.filter(r=>Math.abs(r.b.due-(r.b.recv-r.b.paid))>0.5).length;
 return JSON.stringify({rows:rows.map(r=>[r.name,r.kind,r.inv,r.b.recv,r.b.paid,r.b.due]),withDue,bad,
  invCount:(s.purInv||[]).length})})()`);
const B=JSON.parse(b||'{}');
ok(B.invCount>=8,'ديمو فواتير الشراء: '+B.invCount+' فاتورة');
ok(B.withDue>=5,'موردين عليهم مستحق: '+B.withDue);
ok(B.bad===0,'المستحق = المشتريات − المدفوع في كل مورد (فروق: '+B.bad+')');

/* ٣) بيورد إيه + مقارنة الأسعار */
const c=await ev(`(()=>{const s=store();
 const sup=(s.suppliers||[]).filter(x=>!x.deleted).find(x=>(s.purInv||[]).some(v=>+v.supplier===+x.id));
 const rows=supItemsOf(s,sup.id);
 const same=rows.filter(r=>r.best!=null);
 return JSON.stringify({sup:sup.name,items:rows.length,comparable:same.length,
  sample:same.slice(0,3).map(r=>[r.name,r.last,r.best,r.diff])})})()`);
const C=JSON.parse(c||'{}');
ok(C.items>=3,'بيورد إيه: '+C.items+' صنف للمورد '+C.sup);
ok(C.comparable>=1,'فيه مقارنة أسعار مع موردين تانيين ('+C.comparable+' صنف)');

/* ٤) كشف حساب بفترة */
const d=await ev(`(async()=>{const s=store();const sup=(s.suppliers||[]).filter(x=>!x.deleted)[0];
 go('supstmt-'+sup.id);await new Promise(r=>setTimeout(r,700));
 const t=document.body.innerText;
 window.supStmtSet('from','2000-01-01');window.supStmtSet('to','2000-01-02');await new Promise(r=>setTimeout(r,400));
 const t2=document.body.innerText;
 window.supStmtSet('from','');window.supStmtSet('to','');
 return JSON.stringify({hasPeriod:t.indexOf('الفترة')>=0,hasEmp:t.indexOf('الموظف')>=0,
  emptyFiltered:/مشتريات مستلمة \(في الفترة\)\s*0|لا توجد مشتريات/.test(t2)})})()`);
const D=JSON.parse(d||'{}');
ok(D.hasPeriod===true,'كشف المورد فيه فترة');
ok(D.hasEmp===true,'كشف المورد فيه اسم الموظف');
ok(D.emptyFiltered===true,'فلترة فترة فاضية بترجع صفر');

/* ٥) تنبيه فرق السعر */
const e=await ev(`(()=>{const s=store();
 purDraft={supplier:(s.suppliers||[])[0].id,invNo:'',date:TODAY(),recvDate:TODAY(),poId:0,discPct:0,notes:'',
  lines:[{item:9871,qty:5,buy:999,sell:120,sellDisc:0,exp:'',batch:''}]};
 const w=purPriceWarn();
 return JSON.stringify({n:w.length,first:w[0]?[w[0].name,w[0].last,w[0].now]:null})})()`);
const E=JSON.parse(e||'{}');
ok(E.n>=1,'تنبيه فرق السعر شغال: '+JSON.stringify(E.first));

console.log('\n===== فحص 0.36.178: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
