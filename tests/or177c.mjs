/* فحص 0.36.177 (ج): اسم الموظف والتوقيعات على السندات المالية */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DBG=10631;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-or177c-'));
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
await send('Page.navigate',{url:'http://demo.github.io:8099/nahhas/'});await sleep(4000);
let pass=0,fail=0;const ok=(c,t)=>{if(c){pass++;console.log('✔ '+t)}else{fail++;console.log('✖ '+t)}};

const r=await ev(`(()=>{
 let html='';const _p=window.accPrint;window.accPrint=h=>{html=h};
 const s=store();
 /* سند تحصيل */
 const pay=(s.pays||[])[0];
 const src=String(window.payReceipt||'')+String(window.VRcp||'');
 const rcp=src.indexOf('moneySigns')>=0&&src.indexOf('الموظف المحصّل')>=0;
 html='';
 /* سند صرف دكتور */
 let vp=false;try{printDocVoucher({id:1,doc:(s.doctors||[])[0].id,amt:500,date:TODAY(),by:curName(),kind:'pay'})}catch(e){}
 vp=html.indexOf('الموظف الصارف')>=0&&html.indexOf('(توقيع)')>=0&&html.indexOf(curName())>=0;
 html='';
 /* سند استلام من دكتور */
 let vr=false;try{printDocVoucher({id:2,doc:(s.doctors||[])[0].id,amt:500,date:TODAY(),by:curName(),kind:'cash'})}catch(e){}
 vr=html.indexOf('الموظف المستلم')>=0&&html.indexOf('(توقيع)')>=0;
 window.accPrint=_p;
 return JSON.stringify({name:curName(),rcp,vp,vr})})()`);
const R=JSON.parse(r||'{}');
ok(!!R.name,'فيه اسم موظف مسجل: '+JSON.stringify(R.name));
ok(R.rcp===true,'سند التحصيل فيه اسم الموظف وخانة توقيعه');
ok(R.vp===true,'سند صرف مستحقات الدكتور فيه الاسم والتوقيعات');
ok(R.vr===true,'سند الاستلام من الدكتور فيه الاسم والتوقيعات');

/* اسم فاضي → رفض الحركة المالية */
const g=await ev(`(async()=>{const _u=curUser();const _n=curName;
 window.curUser=()=>({..._u,name:'',u:''});
 const before=(store().docSettles||[]).length;
 window.prompt2=async()=>'500';
 const d=(store().doctors||[])[0];
 try{await orDocSettle(d.id,'cash')}catch(e){}
 const b=document.querySelector('.swal2-confirm,.swal2-cancel');if(b)b.click();
 await new Promise(r=>setTimeout(r,300));
 const after=(store().docSettles||[]).length;
 return JSON.stringify({before,after,msg:(document.body.innerText.indexOf('اسم الموظف')>=0)})})()`);
const G=JSON.parse(g||'{}');
ok(G.after===G.before,'مستخدم من غير اسم اترفضت حركته المالية ('+G.before+' → '+G.after+')');

/* كل السندات المالية على نفس القاعدة */
const all=await ev(`(()=>{const out={};
 const names=['payReceipt','VRcp','printDocVoucher','printExpVoucher','printRefundVoucher','printBankLog','printBankLog'];
 out.receipt=/moneySigns/.test(String(window.payReceipt||''))+''+''; 
 out.vrcp=/moneySigns/.test(String(window.VRcp||''));
 out.docv=/moneySigns/.test(String(window.printDocVoucher||''));
 out.exp=/moneySigns/.test(String(window.printExpVoucher||''));
 out.ref=/moneySigns/.test(String(window.printRefundVoucher||''));
 out.bank=/moneySigns/.test(String(window.printBankLog||''));
 const s=store();
 out.cashBy=typeof cashByOf==='function';
 const L=cashLog(s,'cash');
 out.cashRowsHaveBy=L.rows.every(r=>('by' in r));
 return JSON.stringify(out)})()`);
const A=JSON.parse(all||'{}');
ok(A.receipt==='true','سند التحصيل على القاعدة');
ok(A.vrcp===true,'سند التحصيل (صفحة rcp) على القاعدة');
ok(A.docv===true,'سندات الدكتور على القاعدة');
ok(A.exp===true,'سند المصروف فيه الاسم والتوقيع');
ok(A.ref===true,'سند الرد النقدي فيه الاسم والتوقيع');
ok(A.bank===true,'سجل حركة الخزينة المطبوع فيه التوقيعات');
ok(A.cashBy===true&&A.cashRowsHaveBy===true,'سجل الخزينة بيجيب اسم الموظف لكل حركة');

console.log('\n===== فحص 0.36.177 (ج): '+pass+' نجح · '+fail+' فشل =====');
try{ch.kill()}catch(e){}
process.exit(fail?1:0);
