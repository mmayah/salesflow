/* فحص 0.36.183: نوافذ الإدخال .p2wrap ما بتتراكمش + Esc وضغط برّه بيقفلوها + حفظ «مورد جديد» بيكمّل */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=11000+Math.floor(Math.random()*400);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-p2183-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=390,844','--host-resolver-rules=MAP demo.github.io 127.0.0.1:8099','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 const d=r.result||{};if(d.exceptionDetails){console.log('EXC '+String((d.exceptionDetails.exception||{}).description||'').slice(0,220));return null}
 return d.result?d.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4500);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

/* ١) ٨ نداءات ورا بعض (دبل كليك/أزرار سريعة) = نافذة واحدة بس */
const a=await ev(`(async()=>{
 const ps=[];for(let i=0;i<8;i++)ps.push(prompt2('نافذة '+(i+1),''));
 await new Promise(r=>setTimeout(r,120));
 const open=document.querySelectorAll('.p2wrap').length;
 const bodies=document.body.children.length;
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 await new Promise(r=>setTimeout(r,120));
 const afterEsc=document.querySelectorAll('.p2wrap').length;
 const vals=await Promise.all(ps);
 return JSON.stringify({open,bodies,afterEsc,vals,allNull:vals.every(v=>v===null)})})()`);
const A=JSON.parse(a||'{}');
ok(A.open===1,'٨ نداءات ورا بعض = نافذة واحدة مفتوحة (طلع '+A.open+')');
ok(A.afterEsc===0,'Esc قفل النافذة (باقي '+A.afterEsc+')');
ok(A.allNull===true,'كل النداءات المتراكمة اترجعت إلغاء (مش معلّقة)');

/* ٢) ضغط برّه يقفل، وضغط جوه الصندوق ما يقفلش */
const b=await ev(`(async()=>{
 const p=prompt2('اختبار','');
 await new Promise(r=>setTimeout(r,120));
 const w=document.querySelector('.p2wrap'),box=document.querySelector('.p2box');
 box.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));
 await new Promise(r=>setTimeout(r,80));
 const insideOpen=document.querySelectorAll('.p2wrap').length;
 w.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));
 await new Promise(r=>setTimeout(r,120));
 const afterOut=document.querySelectorAll('.p2wrap').length;
 const v=await p;
 return JSON.stringify({insideOpen,afterOut,v})})()`);
const B=JSON.parse(b||'{}');
ok(B.insideOpen===1,'الضغط جوه الصندوق مش بيقفل النافذة');
ok(B.afterOut===0&&B.v===null,'الضغط برّه النافذة بيقفلها ويرجع إلغاء');

/* ٣) مختلف أنواع النوافذ ما بتتراكمش فوق بعض (نص/قائمة/كلمة سر/تاريخ) */
const c=await ev(`(async()=>{
 const p1=prompt2('نص','');await new Promise(r=>setTimeout(r,60));
 const p2=promptSel('قائمة',['أ','ب'],'أ');await new Promise(r=>setTimeout(r,60));
 const c1=document.querySelectorAll('.p2wrap').length;
 const p3=promptPass('كلمة سر');await new Promise(r=>setTimeout(r,60));
 const c2=document.querySelectorAll('.p2wrap').length;
 const p4=promptDateTime('تاريخ','','');await new Promise(r=>setTimeout(r,60));
 const c3=document.querySelectorAll('.p2wrap').length;
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 await new Promise(r=>setTimeout(r,120));
 const c4=document.querySelectorAll('.p2wrap').length;
 const vs=await Promise.all([p1,p2,p3,p4]);
 return JSON.stringify({c1,c2,c3,c4,vs,allNull:vs.every(v=>v===null)})})()`);
const C=JSON.parse(c||'{}');
ok(C.c1===1&&C.c2===1&&C.c3===1,'نص/قائمة/كلمة سر/تاريخ: نافذة واحدة في كل مرة ('+[C.c1,C.c2,C.c3].join(',')+')');
ok(C.c4===0,'Esc قفل آخر نافذة من الأنواع المختلفة');
ok(C.allNull===true,'الأنواع المختلفة كلها رجعت إلغاء');

/* ٤) «مورد جديد»: الحفظ بيكمّل فعلًا (اسم + نوع + تليفون) */
const d=await ev(`(async()=>{
 const before=(store().suppliers||[]).filter(x=>!x.deleted).length;
 go('sup-new');await new Promise(r=>setTimeout(r,700));
 const f=document.querySelector('form.fcard');
 const nm='مورد فحص ١٨٣-'+String(Date.now()).slice(-6);
 f.querySelector('[name=name]').value=nm;
 const kd=f.querySelector('[name=kind]');kd.value=kd.options[1].value;
 f.querySelector('[name=phone]').value='01000000183';
 f.querySelector('[name=openBal]').value='1250';
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 let route='';for(let i=0;i<25;i++){await new Promise(r=>setTimeout(r,120));route=location.hash;if(route.indexOf('sup-new')<0)break}
 const s=store();const all=(s.suppliers||[]).filter(x=>!x.deleted);
 const nw=all.find(x=>x.name===nm)||null;
 return JSON.stringify({before,after:all.length,found:!!nw,
  kind:nw?nw.kind:'',phone:nw?nw.phone:'',open:nw?nw.open:null,active:nw?nw.active:null,
  route:route,same:!!nw&&nw.kind===kd.options[1].value&&nw.phone==='01000000183'})})()`);
const D=JSON.parse(d||'{}');
ok(D.after===D.before+1,'«مورد جديد» الحفظ كمّل وضاف مورد واحد ('+D.before+' → '+D.after+')');
ok(D.found===true,'المورد ظهر في المخزن بالاسم المكتوب');
ok(D.same===true,'النوع والتليفون اتحفظوا زي ما اتكتبوا ('+D.kind+' · '+D.phone+')');
ok(Math.abs((D.open||0)-1250)<0.01,'رصيد بداية التشغيل اتحفظ (1250)');
ok(D.active===1,'المورد اتفتح نشط (active=1)');
ok(D.route.replace(/^#/,'').indexOf('sup-')===0&&D.route.indexOf('sup-new')<0,'بعد الحفظ فتح كارتة المورد ('+D.route+')');

/* ٥) اسم مكرر ما بيتضافش + فورم فاضي ما بيضيفش */
const e2=await ev(`(async()=>{
 const s0=store();const nm=(s0.suppliers||[]).filter(x=>!x.deleted)[0].name;
 const before=(s0.suppliers||[]).filter(x=>!x.deleted).length;
 go('sup-new');await new Promise(r=>setTimeout(r,600));
 let f=document.querySelector('form.fcard');
 f.querySelector('[name=name]').value=nm;
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,600));
 const dup=(store().suppliers||[]).filter(x=>!x.deleted).length;
 const swal=document.querySelectorAll('.swal2-container').length;
 if(swal){const b=document.querySelector('.swal2-confirm');if(b)b.click()}
 await new Promise(r=>setTimeout(r,300));
 go('sup-new');await new Promise(r=>setTimeout(r,600));
 f=document.querySelector('form.fcard');
 f.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));
 await new Promise(r=>setTimeout(r,500));
 const empty=(store().suppliers||[]).filter(x=>!x.deleted).length;
 return JSON.stringify({before,dup,empty,warned:swal>0})})()`);
const E=JSON.parse(e2||'{}');
ok(E.dup===E.before,'الاسم المكرر ما اتضافش ('+E.before+' → '+E.dup+')');
ok(E.warned===true,'الاسم المكرر طلّع تنبيه واضح');
ok(E.empty===E.before,'الفورم الفاضي ما ضافش مورد');

console.log('\n===== فحص نوافذ الإدخال 0.36.183: '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
