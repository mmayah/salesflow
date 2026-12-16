/* المطابقة الثلاثية: أمر شراء × استلام × فاتورة مورد — على الشاشة وعلى السيرفر */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6260+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mt-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,300)))};
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير النظام','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
await call('/api/users',AT,'POST',{users:[admin,
 mkUser('mgr1','أ. سامي','manager',['materials','stock','accounts','settings'],['expense','poNew','poRecv','stockEdit','supplierEdit']),
 mkUser('st1','أمين المخزن','storekeeper',['materials','stock'],['stockEdit','supplierEdit'])]});
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const item={id:9701,name:'أمبولات محلول ملح',unit:'علبة',buy:100,sell:150,qty:0,min:1};
const sup={id:9751,name:'شركة الدواء المصرية',phone:'0223334444',code:'SUP-01',termsDays:30,termsType:'days',creditLimit:5000,open:0};
const po={id:9761,no:'PO-1',supplier:9751,date:t,dateRecv:t,status:'received',items:[{item:9701,name:item.name,qty:10,price:100}]};
const recv={id:9771,po:9761,date:t,lines:[{item:9701,qty:10,price:100}],amount:1000};
const invOver={id:9781,no:'9781',supplier:9751,poId:9761,invNo:'A-1',date:t,total:1200,canceled:false,
 lines:[{item:9701,name:item.name,qty:12,buy:100,sell:150,sellDisc:0,sellNet:150,net:1200}],match:{ok:false,qty:[{name:item.name,recv:10,inv:12}],price:[]}};
await call('/api/save',AT,'POST',{saveId:'m1',ops:{items:[item],suppliers:[sup],purchases:[po],poRecvs:[recv],purInv:[invOver]},del:{},newIds:{},meta:{}});
/* ١) السيرفر بيرفض سداد أمر شراء فيه فرق مطابقة */
const pay1={id:9791,no:'PV-1',supplier:9751,date:t,amt:1200,alloc:[{po:9761,amt:1200}],method:'cash',by:'مدير'};
let r1=await call('/api/save',AT,'POST',{saveId:'m2',ops:{supPays:[pay1]},del:{},newIds:{},meta:{}});
ok(r1.status===403&&/ممنوع السداد/.test(String(r1.body.error||'')),'السيرفر بيرفض السداد قبل اعتماد الفرق',r1.status+' '+JSON.stringify(r1.body).slice(0,200));
/* ٣) الشاشة: الفرق ظاهر + زرار الاعتماد لغير المدير ممنوع */
const DBG=9640;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mt-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1100','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,200))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,260);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
async function login(u){
 await send('Page.navigate',{url:BASE+'/'});await sleep(900);
 await ev("(()=>{try{localStorage.clear();sessionStorage.clear()}catch(e){}return 1})()");
 await send('Page.navigate',{url:BASE+'/'});await sleep(1500);
 await ev(`(()=>{const ins=[...document.querySelectorAll('input')];if(ins.length<2)return 'no';ins[0].value='${u}';ins[1].value='Test1234';
  ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));
  const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'ok'})()`);
 await sleep(2800);
}
await login('mgr1');
/* فاتورة فيها فرق سعر كمان */
let mm=await ev("(()=>{const s=store();const v={poId:9761,lines:[{item:9701,name:'أمبولات محلول ملح',qty:10,buy:120}]};const m=purMatch(s,v);"
 +"const v2={poId:0,lines:[]};const m2=purMatch(s,v2);"
 +"return {ok:m.ok,qty:m.qty.length,price:m.price.length,txt:purMatchTxt(m),nopo:purMatchTxt(m2)}})()");
ok(mm&&mm.ok===false&&mm.price===1&&mm.qty===0,'فرق السعر بيتم كشفه (١٢٠ مقابل ١٠٠ في الأمر)',JSON.stringify(mm));
ok(mm&&/فرق سعر/.test(String(mm.txt))&&/بدون أمر/.test(String(mm.nopo)),'نص حالة المطابقة صح',JSON.stringify(mm));
await ev("go('purinv-9781');1");await sleep(1000);
let scr=await ev("(()=>{const txt=document.body.innerText||'';return {match:/المطابقة الثلاثية/.test(txt),diff:/فرق كمية/.test(txt),"
 +"variance:/سبب الاعتماد/.test(txt),btn:!!document.querySelector('button[onclick*=purVarApprove]')}})()");
ok(scr&&scr.match===true&&scr.diff===true,'شاشة الفاتورة بتعرض المطابقة والفرق',JSON.stringify(scr));
ok(scr&&scr.btn===true&&scr.variance===false,'قبل الاعتماد فيه زرار «اعتماد فرق المطابقة» ومفيش سبب',JSON.stringify(scr));
/* المدير بيعتمد الفرق بسبب → السيرفر بيسمح بالسداد بعدها */
await ev("(()=>{window.prompt2=async(t)=>{window.__pt=t;return 'زيادة كمية وصلت فعلًا واتسجلت في الاستلام'};return 1})()");
await ev("purVarApprove(9781);1");await sleep(1500);
let va=await ev("(()=>{const s=store();const v=(s.purInv||[]).find(x=>x.id===9781);return {by:(v.variance||{}).by,reason:(v.variance||{}).reason,"
 +"txt:(document.body.innerText||'').indexOf('سبب الاعتماد')>=0,btn:!!document.querySelector('button[onclick*=purVarApprove]')}})()");
ok(va&&va.by&&/زيادة كمية/.test(String(va.reason))&&va.txt===true&&va.btn===false,'المدير اعتمد الفرق بسبب — السبب مكتوب على الفاتورة والزرار اختفى',JSON.stringify(va));
let r2=await call('/api/save',AT,'POST',{saveId:'m4',ops:{supPays:[pay1]},del:{},newIds:{},meta:{}});
ok(r2.status===200,'بعد اعتماد الفرق السداد بيتم',r2.status+' '+JSON.stringify(r2.body).slice(0,200));
/* غير المدير ما يقدرش يعتمد */
await login('st1');
let nb=await ev("(()=>{window.warn=t=>{window.__w=t;return false};return {can:canVarApprove()}})()");
ok(nb&&nb.can===false,'أمين المخزن مش من صلاحياته اعتماد الفرق',JSON.stringify(nb));
await ev("(()=>{const s=store();const v=(s.purInv||[]).find(x=>x.id===9781);v.variance=null;save(s);return 1})()");
await sleep(400);
let nb2=await ev("(()=>{return purVarApprove(9781).then(()=>({w:window.__w||''}))})()");
ok(nb2&&/صلاحية المدير/.test(String(nb2.w)),'محاولة اعتماد من غير صلاحية بترفض برسالة',JSON.stringify(nb2));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const fail=rows.filter(x=>!x.ok).length;
console.log('\n===== النتيجة: '+(rows.length-fail)+'/'+rows.length+' نجح · '+fail+' فشل =====');
try{srv.kill();ch.kill()}catch(e){}
process.exit(fail?1:0);
