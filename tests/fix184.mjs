/* فحص 0.36.184: الاسم العربي في الطباعة = اسم البرنامج · فهرس كل الشاشات وبحث جزئي · عنوان فوري بعد الحفظ */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=11500+Math.floor(Math.random()*400);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-f184-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1280,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,220));return null}
 return d.result?d.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) الاسم العربي في الترويسة = اسم البرنامج، والإنجليزي = الاسم الإنجليزي */
const a=await ev(`(async()=>{
 const s=store();
 const oldName=s.cfg.name,oldApp=s.cfg.appName,oldEn=s.cfg.appNameEn;
 s.cfg.name='اسم المستشفى الرسمي';s.cfg.appName='برنامج إدارة مستشفى النحاس';s.cfg.appNameEn='NAHHAS HOSPITAL SYSTEM';
 save(s);
 const h=PRINT.head();
 const ar=/<b>([^<]*)<\\/b>/.exec(h)?.[1]||'';
 const en=/class=inv-en>([^<]*)</.exec(h)?.[1]||'';
 const title=document.title;
 s.cfg.name=oldName;s.cfg.appName=oldApp;s.cfg.appNameEn=oldEn;save(s);
 return JSON.stringify({ar,en,title,hasHospital:h.indexOf('اسم المستشفى الرسمي')>=0})})()`);
const A=JSON.parse(a||'{}');
ok(A.ar==='برنامج إدارة مستشفى النحاس','السطر العربي في الطباعة = اسم البرنامج ('+A.ar+')');
ok(A.en==='NAHHAS HOSPITAL SYSTEM','السطر الإنجليزي = الاسم الإنجليزي ('+A.en+')');
ok(A.hasHospital===false,'اسم المستشفى مش بيظهر في الترويسة لما الاسمين مختلفين');

/* ٢) عنوان النافذة بيتحدث فورًا بعد الحفظ (من غير reload) */
const b=await ev(`(async()=>{
 const s=store();const old=s.cfg.appName;
 s.cfg.appName='اسم تجريبي ١٨٤';save(s);
 const t1=document.title;
 s.cfg.appName=old;save(s);
 const t2=document.title;
 return JSON.stringify({t1,t2})})()`);
const B=JSON.parse(b||'{}');
ok(B.t1.indexOf('اسم تجريبي ١٨٤')===0,'العنوان اتغير فورًا مع الحفظ ('+B.t1+')');
ok(B.t2.indexOf('اسم تجريبي ١٨٤')<0,'العنوان رجع مع الإرجاع ('+B.t2+')');

/* ٣) فهرس الشاشات: كل الشاشات + الوحدات ظاهرة + بحث بأي جزء */
const c=await ev(`(async()=>{
 qkOpen();await new Promise(r=>setTimeout(r,200));
 qkRun('');await new Promise(r=>setTimeout(r,150));
 const all=document.querySelectorAll('#qk-r .qk-row').length;
 const txt=document.getElementById('qk-r').innerText;
 const hasMods=txt.indexOf('الوحدات الاختيارية')>=0;
 qkRun('وحدات');await new Promise(r=>setTimeout(r,150));
 const wTxt=document.getElementById('qk-r').innerText;
 const wHit=wTxt.indexOf('الوحدات الاختيارية')>=0;
 qkRun('مطالبات');await new Promise(r=>setTimeout(r,150));
 const mHit=document.getElementById('qk-r').innerText.indexOf('المطالبات')>=0;
 qkRun('خزينة');await new Promise(r=>setTimeout(r,150));
 const kHit=document.getElementById('qk-r').innerText.indexOf('الخزينة')>=0;
 qkRun('ززززز');await new Promise(r=>setTimeout(r,150));
 const none=document.getElementById('qk-r').innerText.indexOf('مفيش نتيجة')>=0;
 qkClose();
 return JSON.stringify({all,hasMods,wHit,mHit,kHit,none,total:Object.keys(TABS).filter(k=>canPage(k)).length})})()`);
const C=JSON.parse(c||'{}');
ok(C.all>=C.total,'الفهرس بيعرض كل الشاشات ('+C.all+' صف مقابل '+C.total+' شاشة مسموحة)');
ok(C.hasMods===true,'شاشة «الوحدات الاختيارية» ظاهرة في الفهرس');
ok(C.wHit===true,'البحث بكلمة «وحدات» بيلاقيها');
ok(C.mHit===true,'البحث بكلمة «مطالبات» بيلاقي المطالبات');
ok(C.kHit===true,'البحث بكلمة «خزينة» بيلاقي الخزينة');
ok(C.none===true,'البحث بكلمة مش موجودة بيرجّع «مفيش نتيجة»');

/* ٤-ب) 0.36.188k: السطر المتكرر أعلى كل صفحة (doc-runhead) بياخد اسم البرنامج كمان */
const rh=await ev(`(async()=>{
 const s=store();const oldName=s.cfg.name,oldApp=s.cfg.appName;
 s.cfg.name='اسم المستشفى الرسمي';s.cfg.appName='برنامج إدارة مستشفى النحاس';save(s);
 const d=PRINT.doc({title:'كشف تجريبي',body:''});
 const d3=(typeof PRINT.wrapDoc==='function')?PRINT.wrapDoc('<div>x</div>','عنوان'):'';
 s.cfg.name=oldName;s.cfg.appName=oldApp;save(s);
 const m=/class=doc-runhead>([\\s\\S]*?)<\\/div>/.exec(d);
 const runhead=m?m[1]:'';
 const m3=/class=doc-runhead>([\\s\\S]*?)<\\/div>/.exec(d3);
 return JSON.stringify({runhead:runhead,runhead3:m3?m3[1]:'',app:'برنامج إدارة مستشفى النحاس',hosp:'اسم المستشفى الرسمي'});
})()`);
{
 const r=JSON.parse(rh||'{}');
 ok((r.runhead||'').indexOf(r.app)>=0,'(٤-ب) السطر المتكرر بياخد اسم البرنامج: '+JSON.stringify(r.runhead));
 ok((r.runhead||'').indexOf(r.hosp)<0,'(٤-ب) السطر المتكرر مفيهوش اسم المستشفى');
 if(r.runhead3!==undefined&&r.runhead3!=='') ok(r.runhead3.indexOf(r.app)>=0,'(٤-ب) wrapDoc كمان بياخد اسم البرنامج');
}

/* ٤-ج) 0.36.188k: نصوص صلاحية التحديث كلها «للمطور فقط» — مفيش «للمدير فقط» */
{
 const body=await ev('document.body.innerHTML');
 const mgr=(String(body||'').match(/للمدير فقط/g)||[]).length;
 ok(mgr===0,'(٤-ج) مفيش «للمدير فقط» في أي شاشة ('+mgr+')');
 const src=await ev('(typeof canUpd==="function")?String(canUpd):""');
 ok(/isDevU/.test(String(src||'')),'(٤-ج) canUpd لسه بيرجع صلاحية المطور');
}

/* ٤) 0.36.188: السطر الفرعي في الطباعة بياخد اسم البرنامج مش اسم المستشفى */
const g=await ev(`(async()=>{
 const s=store();const oldName=s.cfg.name,oldApp=s.cfg.appName;
 s.cfg.name='اسم المستشفى الرسمي';s.cfg.appName='برنامج إدارة مستشفى النحاس';save(s);
 const d=PRINT.doc({title:'كشف تجريبي',sub:s.cfg.name,body:''});
 const d2=PRINT.doc({title:'كشف تجريبي ٢',sub:'اسم المستشفى الرسمي — كشف حساب',body:''});
 s.cfg.name=oldName;s.cfg.appName=oldApp;save(s);
 const sub=/class=doc-sub>([^<]*)</.exec(d)?.[1]||'';
 const sub2=/class=doc-sub>([^<]*)</.exec(d2)?.[1]||'';
 return JSON.stringify({sub,sub2})})()`);
const G=JSON.parse(g||'{}');
ok(G.sub==='برنامج إدارة مستشفى النحاس','السطر الفرعي = اسم البرنامج ('+G.sub+')');
ok(G.sub2==='برنامج إدارة مستشفى النحاس — كشف حساب','اسم المستشفى جوه السطر الفرعي بيتحول لاسم البرنامج ('+G.sub2+')');

/* ٥) 0.36.188: نص زر التحديث مطابق للصلاحية الحقيقية (المطور) */
const h=await ev(`(async()=>{
 const s=store();const raw=JSON.parse(localStorage.getItem('nahhas.v1'));
 const before=document.documentElement.innerHTML;
 const txt=String(document.body.innerText||'');
 return JSON.stringify({hasDevText:(typeof canUpd==='function'),src:typeof canUpd==='function'?String(canUpd.toString()).indexOf('isDevU')>=0:false})})()`);
const H=JSON.parse(h||'{}');
ok(H.src===true,'صلاحية التحديث في الكود = isDevU (المطور)');
const h2=await ev(`(async()=>{
 let out='';
 const _c=canUpd;window.canUpd=()=>false;
 try{go('settings-dev');await new Promise(r=>setTimeout(r,600));out=String(document.body.innerText||'')}catch(e){}
 window.canUpd=_c;
 const m=/التحديث للمطور فقط/.test(out), m2=/التحديث للمدير فقط/.test(out);
 return JSON.stringify({dev:m,admin:m2})})()`);
const H2=JSON.parse(h2||'{}');
ok(H2.admin===false,'مفيش أي نص بيقول «التحديث للمدير فقط»');

console.log('\n===== فحص 0.36.184: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
