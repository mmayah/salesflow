/* فحص 0.36.182: اسم البرنامج والشعار من الإعدادات */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10740;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-brand-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1440,900','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,180));return null}return d.result?d.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

const a=await ev(`(()=>{const s=store();
 const before={brand:brandOf(s),title:document.title,logo:logoOf(s)};
 s.cfg.appName='برنامج مستشفى النحاس';s.cfg.logo='data:image/png;base64,iVBORw0KGgo=';save(s);
 applyBrand();const s2=store();
 const head=PRINT.head();
 return JSON.stringify({before,after:{brand:brandOf(s2),title:document.title,logo:logoOf(s2)},
  headHasLogo:head.indexOf('data:image/png;base64,iVBORw0KGgo=')>=0,
  bk:bkPrefix(),headOld:head.indexOf('img/icon-192.png')>=0})})()`);
const A=JSON.parse(a||'{}');
ok(A.after.brand==='برنامج مستشفى النحاس','الاسم الجديد اتقرأ من الإعدادات');
ok(A.after.title.indexOf('برنامج مستشفى النحاس')>=0,'عنوان النافذة اتغير ('+A.after.title+')');
ok(A.after.logo.indexOf('data:image')===0,'الشعار المرفوع بقى هو المستخدم');
ok(A.headHasLogo===true&&A.headOld===false,'رأس الطباعة بيستخدم الشعار الجديد');
ok(A.bk.indexOf('برنامج-مستشفى-النحاس-backup-')===0,'اسم ملف النسخة الاحتياطية فيه اسم البرنامج ('+A.bk+')');

const b=await ev(`(async()=>{go('settings-org');await new Promise(r=>setTimeout(r,1000));
 const t=document.body.innerText;
 const hasApp=!!document.querySelector('input[name=appName]');
 const hasLogo=!!document.getElementById('logoFile')||t.indexOf('شعار المستشفى')>=0;
 return JSON.stringify({hasApp,hasLogo,form:(document.querySelectorAll('form').length)})})()`);
const B=JSON.parse(b||'{}');
ok(B.hasApp===true,'حقل «اسم البرنامج» موجود في شاشة المنشأة والهوية');
ok(B.hasLogo===true,'قسم رفع الشعار موجود');

const c=await ev(`(()=>{const s=store();delete s.cfg.appName;delete s.cfg.logo;save(s);applyBrand();
 return JSON.stringify({brand:brandOf(store()),logo:logoOf(store()),title:document.title})})()`);
const C=JSON.parse(c||'{}');
ok(C.brand==='مستشفى النحاس التخصصي'&&C.logo==='img/nh-shield.png','لو مفيش اسم/شعار بيرجع للافتراضي (درع NH)');

/* بعد إعادة تحميل كاملة: الاسم لازم يفضل في العنوان والهيدر (عيب جولة ٢٦) */
await ev(`(()=>{const s=store();s.cfg.appName='برنامج مستشفى النحاس';s.cfg.appNameEn='NAHHAS HOSPITAL APP';save(s);return 1})()`);
await send('Page.reload');await sleep(4500);
const d2=await ev(`(()=>{const hdr=(document.getElementById('brand')||{}).textContent||'';
 const sm=(document.querySelector('.btxt small')||{}).textContent||'';
 const head=PRINT.head();
 return JSON.stringify({title:document.title,hdr,sm,headEn:head.indexOf('NAHHAS HOSPITAL APP')>=0,headOld:head.indexOf('EL NAHAS SPECIALIZED HOSPITAL')>=0})})()`);
const D2=JSON.parse(d2||'{}');
ok(D2.title.indexOf('برنامج مستشفى النحاس')>=0,'بعد reload: عنوان النافذة بالاسم الجديد ('+D2.title+')');
ok(D2.hdr.indexOf('برنامج مستشفى النحاس')>=0,'بعد reload: الهيدر بالاسم الجديد ('+D2.hdr+')');
ok(D2.sm==='NAHHAS HOSPITAL APP','بعد reload: السطر الإنجليزي من الإعدادات ('+D2.sm+')');
ok(D2.headEn===true&&D2.headOld===false,'الطباعة بتستخدم الاسم الإنجليزي الجديد');

console.log('\n===== فحص الاسم والشعار 0.36.182: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
