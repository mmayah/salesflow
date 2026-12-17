/* فحص 0.36.179: نوع الأصل والكمية + حصر الأصول + صفحة رأس المال */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10691;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-cap179-'));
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

/* ١) الأصل بالكمية: ١٠ سراير سطر واحد */
const a=await ev(`(()=>{const s=store();
 const one={id:90001,code:'T-1',name:'سرير تجريبي',type:'سراير',qty:10,cost:5000,date:TODAY(),life:10,dept:'الداخلي'};
 s.assets.push(one);save(s);
 const a2=store().assets.find(x=>x.id===90001);
 return JSON.stringify({total:assetTotal(a2),annual:depAnnual(a2),qty:assetQty(a2),type:a2.type})})()`);
const A=JSON.parse(a||'{}');
ok(A.total===50000,'١٠ وحدات × ٥٠٠٠ = ٥٠٬٠٠٠ ('+A.total+')');
ok(A.annual===5000,'الإهلاك السنوي على الإجمالي ('+A.annual+')');
ok(A.type==='سراير','نوع الأصل اتسجل: '+A.type);

/* ٢) شاشة الأصول بتعرض النوع والكمية */
const b=await ev(`(async()=>{go('assets');await new Promise(r=>setTimeout(r,800));
 const t=document.body.innerText;
 return JSON.stringify({hasType:t.indexOf('سراير')>=0,hasQty:t.indexOf('عدد الوحدات')>=0,hasTotal:t.indexOf('الإجمالي')>=0})})()`);
const B=JSON.parse(b||'{}');
ok(B.hasType&&B.hasQty,'شاشة الأصول فيها النوع وعدد الوحدات');

/* ٣) حصر الأصول: فروق بتتحفظ */
const c=await ev(`(async()=>{const s=store();go('assets-count');await new Promise(r=>setTimeout(r,800));
 const before=(store().assetCounts||[]).length;
 const f=document.querySelector('form.fcard');
 const inp=f?f.querySelector('input[name^=f]'):null;
 if(inp){inp.value=String(Math.max(0,(+inp.value||1)-1))}
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,600));
 const s2=store();const last=(s2.assetCounts||[]).slice(-1)[0]||{};
 return JSON.stringify({before,after:(s2.assetCounts||[]).length,diffs:(last.rows||[]).filter(r=>r.diff!==0).length,
  hasPrint:typeof printAssetCount==='function'})})()`);
const C=JSON.parse(c||'{}');
ok(C.after===C.before+1,'الحصر اتحفظ ('+C.before+' → '+C.after+')');
ok(C.diffs>=1,'فروق الحصر اتسجلت ('+C.diffs+')');
ok(C.hasPrint===true,'محضر الحصر بيتطبع');

/* ٤) صفحة رأس المال */
const d=await ev(`(async()=>{go('capital');await new Promise(r=>setTimeout(r,900));
 const s=store();const k=capitalSnap(s);
 const t=document.body.innerText;
 let printed=false;const _p=window.accPrint;window.accPrint=()=>{printed=true};
 try{printCapital()}catch(e){}
 window.accPrint=_p;
 const calc=r2(k.totalAssets+k.totalRecv-k.totalLiab);
 return JSON.stringify({has:t.indexOf('رأس مال المستشفى')>=0,types:Object.keys(k.byType).length,
  net:k.net,calc,assetsBook:k.assetsBook,inv:k.inv,cash:k.cash,liab:k.totalLiab,printed})})()`);
const D=JSON.parse(d||'{}');
ok(D.has===true,'صفحة رأس المال موجودة');
ok(D.types>=4,'الأصول مجمّعة بالنوع ('+D.types+' أنواع)');
ok(Math.abs(D.net-D.calc)<0.5,'صافي رأس المال = الأصول + المدينون − الالتزامات ('+D.net+')');
ok(D.printed===true,'طباعة صفحة رأس المال شغالة');

/* ٥) ربط رأس المال بالأرقام الحقيقية */
const e=await ev(`(()=>{const s=store();const k=capitalSnap(s);
 const inv2=r2((s.items||[]).filter(x=>!x.deleted).reduce((t,i)=>t+r2(stockQty(s,i.id)*stockUnitCost(s,i.id)),0));
 const sup=r2((s.suppliers||[]).filter(x=>!x.deleted).reduce((t,x)=>t+Math.max(0,supBal(s,x.id).due),0));
 return JSON.stringify({inv:k.inv,inv2,sup:k.supAp,sup2:sup})})()`);
const E=JSON.parse(e||'{}');
ok(Math.abs(E.inv-E.inv2)<0.5,'المخزون في رأس المال = تقييم المخزن ('+E.inv+')');
ok(Math.abs(E.sup-E.sup2)<0.5,'التزام الموردين = أرصدة الموردين ('+E.sup+')');

/* ٦) قيد الإهلاك الشهري: مقفول افتراضيًا ومش بيكسر الشاشة، وبيشتغل لما يتفتح */
const f=await ev(`(async()=>{const s0=store();
 const off0=depCfg(s0).on;
 const dep0=ledger(s0).filter(e=>String(e.src).indexOf('dep:')===0).length;
 go('assets');await new Promise(r=>setTimeout(r,700));
 const hint=(document.body.innerText.indexOf('قيد الإهلاك الشهري في اليومية')>=0);
 const pn=depPanel(s0);
 const hasForm=(pn.indexOf('depSave')>=0&&pn.indexOf('name=on')>=0);
 const s1=store();s1.cfg.dep={on:true};save(s1);
 const dep1=ledger(store()).filter(e=>String(e.src).indexOf('dep:')===0).length;
 const s2=store();s2.cfg.dep={on:false};save(s2);
 const dep2=ledger(store()).filter(e=>String(e.src).indexOf('dep:')===0).length;
 return JSON.stringify({off0,dep0,hint,hasForm,dep1,dep2})})()`);
const F=JSON.parse(f||'{}');
ok(F.off0===false,'قيد الإهلاك مقفول افتراضيًا');
ok(F.dep0===0,'مفيش أي قيد إهلاك في اليومية وهو مقفول ('+F.dep0+')');
ok(F.hint===true,'شاشة الأصول بتقول حالة القيد');
ok(F.hasForm===true,'إعداد القيد موجود في الإعدادات (مفتاح + حفظ)');
ok(F.dep1>0,'لما يتفتح القيد يظهر في اليومية ('+F.dep1+' قيد)');
ok(F.dep2===0,'ولما يتقفل يرجع صفر ('+F.dep2+')');

console.log('\n===== فحص 0.36.179: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
