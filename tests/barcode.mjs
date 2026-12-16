/* الباركود في الصنف وفاتورة الشراء — فحص في المتصفح */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6141+Math.floor(Math.random()*25);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-bar-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,200)))};
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
await call('/api/users',AT,'POST',{users:[admin,mkUser('u1','أحمد','purch',['today','materials','stock','reports'],['stockEdit','supplierEdit','poNew','poRecv','chatUse'])]});
const ops={items:[{id:770001,name:'باراسيتامول 500 مجم',unit:'شريط',cat:'أدوية',buy:5,sell:8,min:20,bar:'6221001234567',code:'SKU-1',mfr:'شركة النيل',pack:'علبة',packQty:20,rev:0},
 {id:770002,name:'أموكسيسيلين 250',unit:'كبسولة',cat:'أدوية',buy:3,sell:6,min:10,bar:'6221009999999',code:'SKU-2',rev:0}],
 suppliers:[{id:770011,name:'شركة النيل للأدوية',phone:'01000000000',rev:0}]};
await call('/api/save',AT,'POST',{saveId:'b1',ops,del:{},newIds:{},meta:{}});
const DBG=9501;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-bar-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,220);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(1600);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];ins[0].value='u1';ins[1].value='Test1234';ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 1})()");
await sleep(2600);
ok((await ev("(()=>{try{return (curUser()||{}).name||''}catch(e){return 'ERR'}})()"))==='أحمد','دخول مستخدم المشتريات');
/* فاتورة شراء + مسح باركود */
const dbg0=await ev("(()=>{const s=store();return {items:(s.items||[]).length,bars:(s.items||[]).map(i=>i.bar).slice(0,3)}})()");console.log("  state:",JSON.stringify(dbg0));
const h0=await ev("(()=>{go('purinv-new');return location.hash})()");await sleep(900);
console.log('  hash:',h0,'scanInput:',await ev("!!document.getElementById('purscan')"),'pageOf:',await ev("pageOf('purinv-new')"));
const r1=await ev("(async()=>{go('purinv-new');await new Promise(r=>setTimeout(r,700));purScan('6221001234567');await new Promise(r=>setTimeout(r,250));"
 +"const L=(purDraft&&purDraft.lines||[]).filter(l=>+l.item===770001);return {n:L.length,qty:L.length?+L[0].qty:0,buy:L.length?+L[0].buy:0}})()");
ok(r1&&r1.n===1&&r1.buy===5,'مسح الباركود بيضيف سطر للصنف الصح بسعر الشراء',JSON.stringify(r1));
const r2=await ev("(async()=>{const a=(purDraft.lines||[]).filter(l=>+l.item===770001)[0];const q0=+a.qty;purScan('6221001234567');await new Promise(r=>setTimeout(r,250));const q1=+(purDraft.lines||[]).filter(l=>+l.item===770001)[0].qty;return {q0,q1,n:(purDraft.lines||[]).filter(l=>+l.item===770001).length}})()");
ok(r2&&r2.q1===r2.q0+1&&r2.n===1,'مسح نفس الباركود تاني بيزوّد الكمية على نفس السطر',JSON.stringify(r2));
const r3=await ev("(async()=>{const n0=(purDraft.lines||[]).length;purScan('0000000000000');await new Promise(r=>setTimeout(r,300));return {n0,n1:(purDraft.lines||[]).length}})()");
ok(r3&&r3.n1===r3.n0,'باركود غير معروف مش بيضيف سطر',JSON.stringify(r3));
/* بحث المخزون بالباركود */
const r4=await ev("(async()=>{go('stock');await new Promise(r=>setTimeout(r,500));stkSearch('6221001234567');await new Promise(r=>setTimeout(r,400));"
 +"return (document.body.innerText||'').split('\\n').filter(t=>/باراسيتامول|أموكسيسيلين/.test(t)).join(' | ')})()");
ok(/باراسيتامول/.test(String(r4))&&!/أموكسيسيلين/.test(String(r4)),'بحث المخزون بالباركود بيرجع الصنف الصح بس',String(r4).slice(0,160));
/* منع تكرار الباركود */
const r5=await ev("(async()=>{const n0=(store().items||[]).length;go('item-new');await new Promise(r=>setTimeout(r,600));"
 +"const f=document.querySelector('form.fcard');if(!f)return 'no form';"
 +"const set=(n,v)=>{const el=f.querySelector('[name='+n+']');if(el)el.value=v};"
 +"set('name','صنف مكرر');set('sell','10');set('min','1');set('buy','5');set('bar','6221001234567');"
 +"f.requestSubmit();await new Promise(r=>setTimeout(r,800));"
 +"return {n0,n1:(store().items||[]).length}})()");
ok(r5&&r5.n1===r5.n0,'باركود مكرر بيترفض (مفيش صنف جديد)',JSON.stringify(r5));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
