/* فحص 0.36.180: الوحدات الاختيارية — شاشة · صلاحية · سجل تدقيق · إخفاء الشاشات والقوايم · المساهمين مقفولة افتراضيًا */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10693;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mods180-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,200));return null}
 return d.result?d.result.value:null};
const clickSwal=async()=>{await sleep(600);await ev(`(()=>{const b=document.querySelector('.swal2-confirm');if(b)b.click();return 1})()`);await sleep(500)};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) المساهمون مقفولة افتراضيًا ومالهاش أثر */
const a=await ev(`(async()=>{const g=GROUPS.filter(x=>x.k==='money')[0];
 const vis=groupsOn().filter(x=>x.g.k==='money')[0];
 go('accounts');await new Promise(r=>setTimeout(r,900));
 const t=document.body.innerText;
 return JSON.stringify({mods:Object.keys(MODS).length,share:modOn('shareholders'),
  can:canPage('shareholders'),inGroup:g.items.indexOf('shareholders')>=0,
  visItems:vis?vis.items:[],tabInPage:t.indexOf('المساهمون والأسهم')>=0,canMods:canMods()})})()`);
const A=JSON.parse(a||'{}');
ok(A.share===false,'وحدة المساهمين مقفولة افتراضيًا');
ok(A.can===false,'صفحة المساهمين مش متاحة وهي مقفولة');
ok(A.inGroup===true&&A.visItems.indexOf('shareholders')<0,'التبويب متعرّف عليه ومخفي من القايمة');
ok(A.tabInPage===false,'مفيش أي أثر للتبويب على شاشة الحسابات');
ok(A.canMods===true,'المدير/المطور يقدر يفتح الوحدات');

/* ٢) شاشة الوحدات الاختيارية */
const b=await ev(`(async()=>{go('mods');await new Promise(r=>setTimeout(r,900));
 const t=document.body.innerText;
 const rowsTxt=[...document.querySelectorAll('.vmod')].map(x=>String(x.innerText||'').replace(/\\n/g,' '));
 const sh=rowsTxt.filter(x=>x.indexOf('المساهمين')>=0)[0]||'';
 const btns=[...document.querySelectorAll('.vmod button')].length;
 const descs=[...document.querySelectorAll('.vmod .hint')].filter(x=>x.textContent.trim().length>5).length;
 return JSON.stringify({has:t.indexOf('الوحدات الاختيارية')>=0,share:!!sh,
  soon:sh.indexOf('قيد الإنشاء')>=0,btns,descs,rows:rowsTxt.length})})()`);
const B=JSON.parse(b||'{}');
ok(B.has===true,'شاشة الوحدات الاختيارية موجودة');
ok(B.share===true&&B.soon===true,'وحدة المساهمين ظاهرة ومعلّمة «قيد الإنشاء»');
ok(B.btns>=12&&B.btns===B.rows,'كل وحدة ليها مفتاح ('+B.btns+')');
ok(B.descs===B.rows,'كل وحدة ليها وصف سطر ('+B.descs+')');

/* ٣) فتح المساهمين → الشاشة والقايمة ترجع + سجل التدقيق */
await ev(`(async()=>{go('mods');await new Promise(r=>setTimeout(r,700));modSet('shareholders');return 1})()`);
await clickSwal();
const c=await ev(`(async()=>{const s=store();
 const au=(s.audit||[]).filter(x=>String(x.entity||'')==='وحدة اختيارية').slice(-1)[0]||{};
 go('accounts');await new Promise(r=>setTimeout(r,900));
 const t=document.body.innerText;
 const vis=groupsOn().filter(x=>x.g.k==='money')[0];
 return JSON.stringify({on:modOn('shareholders'),can:canPage('shareholders'),
  inVis:vis.items.indexOf('shareholders')>=0,tab:t.indexOf('المساهمون والأسهم')>=0,
  aud:au.detail||'',audWho:au.name||au.u||'',audT:au.t||''})})()`);
const C=JSON.parse(c||'{}');
ok(C.on===true&&C.can===true,'الوحدة اتفتحت والصفحة بقت متاحة');
ok(C.inVis===true&&C.tab===true,'التبويب ظهر في القايمة على الحسابات');
ok(String(C.aud).indexOf('فتح')>=0,'سجل التدقيق فيه «فتح وحدة» ('+C.aud+')');
ok(!!C.audWho&&!!C.audT,'السجل فيه مين وامتى ('+C.audWho+' · '+C.audT+')');
const d=await ev(`(async()=>{go('shareholders');await new Promise(r=>setTimeout(r,800));
 return JSON.stringify({txt:document.body.innerText.indexOf('الوحدة مفتوحة')>=0})})()`);
ok(JSON.parse(d||'{}').txt===true,'شاشة المساهمين بتفتح لما الوحدة مفتوحة');

/* ٤) قفل وحدة حقيقية (الصيدلية) يخفي شاشتها ويقفلها، والفتح يرجّعها */
await ev(`(async()=>{go('mods');await new Promise(r=>setTimeout(r,600));modSet('pharmacy');return 1})()`);
await clickSwal();
const e=await ev(`(async()=>{const off={can:canPage('pharmacy'),on:modOn('pharmacy')};
 go('pharmacy');await new Promise(r=>setTimeout(r,700));
 const blocked=document.body.innerText.indexOf('الصيدلية')<0||document.body.innerText.indexOf('مقفول')>=0||document.body.innerText.indexOf('صلاحية')>=0;
 return JSON.stringify({off,blocked})})()`);
const E=JSON.parse(e||'{}');
ok(E.off.can===false&&E.off.on===false,'الصيدلية مقفولة ومش متاحة');
await ev(`(async()=>{go('mods');await new Promise(r=>setTimeout(r,600));modSet('pharmacy');return 1})()`);
await clickSwal();
const f=await ev(`JSON.stringify({can:canPage('pharmacy'),on:modOn('pharmacy'),
 aud:(store().audit||[]).filter(x=>String(x.entity||'')==='وحدة اختيارية').map(x=>String(x.detail||'')).join(' | ')})`);
const F=JSON.parse(f||'{}');
ok(F.can===true&&F.on===true,'الصيدلية رجعت بالفتح');
ok(F.aud.indexOf('قفل وحدة')>=0&&F.aud.indexOf('فتح وحدة')>=0,'السجل فيه الفتح والقفل');

/* ٥) الصلاحية: مش أي مستخدم يفتح/يقفل */
const g=await ev(`(async()=>{const uk=JSON.parse(localStorage.getItem('nahhas.users')||'{}');
 const doc=(uk.users||[]).filter(u=>u.role==='doctor')[0];
 const sk=JSON.parse(localStorage.getItem('nahhas.session')||'{}');
 localStorage.setItem('nahhas.session',JSON.stringify({u:doc.u,t:Date.now()}));
 location.reload();return 1})()`);
await sleep(4200);
const G=await ev(`(async()=>{go('mods');await new Promise(r=>setTimeout(r,800));
 const t=document.body.innerText;
 return JSON.stringify({role:(curUser()||{}).role,canMods:canMods(),
  denied:t.indexOf('للمدير')>=0||t.indexOf('GAMA')>=0||t.indexOf('صلاحية')>=0,
  hasToggle:document.querySelectorAll('.vmod button').length})})()`);
const H=JSON.parse(G||'{}');
ok(H.canMods===false,'الدكتور مش من حقّه الوحدات');
ok(H.denied===true&&H.hasToggle===0,'الشاشة بترفضه ومفيش مفاتيح');
await ev(`(()=>{const uk=JSON.parse(localStorage.getItem('nahhas.users')||'{}');
 const dev=(uk.users||[]).filter(u=>u.role==='dev'||u.role==='admin')[0];
 localStorage.setItem('nahhas.session',JSON.stringify({u:dev.u,t:Date.now()}));location.reload();return 1})()`);
await sleep(4200);

/* ٦) مفتاح قيد الإهلاك: فتح/قفل/فتح + ثبات بعد إعادة التحميل */
const i=await ev(`(async()=>{const s1=store();s1.cfg.dep={on:true};save(s1);
 const dep1=ledger(store()).filter(x=>String(x.src).indexOf('dep:')===0).length;
 return JSON.stringify({dep1})})()`);
ok(JSON.parse(i||'{}').dep1>0,'قيد الإهلاك اتفعّل');
await send('Page.reload');await sleep(4200);
const j=await ev(`(()=>{const dep=ledger(store()).filter(x=>String(x.src).indexOf('dep:')===0).length;
 return JSON.stringify({on:depCfg(store()).on,dep})})()`);
const J=JSON.parse(j||'{}');
ok(J.on===true&&J.dep>0,'بعد إعادة التحميل: القيد لسه مفعّل والقيود موجودة ('+J.dep+')');
const k=await ev(`(async()=>{const s=store();s.cfg.dep={on:false};save(s);
 const dep=ledger(store()).filter(x=>String(x.src).indexOf('dep:')===0).length;return JSON.stringify({on:depCfg(store()).on,dep})})()`);
await send('Page.reload');await sleep(4200);
const l=await ev(`(()=>JSON.stringify({on:depCfg(store()).on,dep:ledger(store()).filter(x=>String(x.src).indexOf('dep:')===0).length}))()`);
const L=JSON.parse(l||'{}');
ok(L.on===false&&L.dep===0,'بعد القفل وإعادة التحميل: مقفول و٠ قيد');

/* ٧) كارت القسم المقفول يختفي من الرئيسية (0.36.181) */
await ev(`(async()=>{const s=store();s.cfg.mods=s.cfg.mods||{};s.cfg.mods.store=0;save(s);
 go('today');await new Promise(r=>setTimeout(r,900));return 1})()`);
const m=await ev(`(async()=>{const t=document.body.innerText;
 const cards=[...document.querySelectorAll('.seccard')].map(b=>b.innerText.replace(/\\n/g,' '));
 return JSON.stringify({hasStore:t.indexOf('المخازن والمشتريات')>=0,
  cardStore:cards.filter(c=>c.indexOf('المخازن')>=0).length,cards:cards.length,
  stockOn:canPage('stock'),pharmOn:canPage('pharmacy')})})()`);
const M=JSON.parse(m||'{}');
ok(M.stockOn===false,'موديول المخازن مقفول');
ok(M.cardStore===0,'كارت «المخازن والمشتريات» اختفى من الرئيسية');
await ev(`(async()=>{const s=store();s.cfg.mods.store=1;save(s);go('today');await new Promise(r=>setTimeout(r,900));return 1})()`);
const n2=await ev(`(()=>{const cards=[...document.querySelectorAll('.seccard')].map(b=>b.innerText.replace(/\\n/g,' '));
 return JSON.stringify({cardStore:cards.filter(c=>c.indexOf('المخازن')>=0).length})})()`);
ok(JSON.parse(n2||'{}').cardStore===1,'الكارت رجع بعد فتح الموديول');

console.log('\n===== فحص الوحدات الاختيارية 0.36.181: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
