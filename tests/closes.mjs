/* إقفال الوردية لكل موظف — فحص في المتصفح */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6011+Math.floor(Math.random()*25);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-closes-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,220)))};
const HITER=150000;const mkUser=(u,name,role,pages,acts)=>{const salt=crypto.randomBytes(8).toString('hex');
 return {u,name,role,salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages,acts},created:Date.now()}};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
const admin=mkUser('admin1','مدير المستشفى','admin',[],[]);
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
const PAGES=['today','patients','queue','invoices','accounts','reports','follow'];
const ACTS=['collect','invNew','closeDay','expense','patientEdit','chatUse'];
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const ops={pays:[{id:660001,invoice:0,amt:100,date:t,by:'أحمد',rev:0},{id:660002,invoice:0,amt:50,date:t,by:'منى',rev:0}],
 invoices:[{id:660011,no:'8001',patient:0,date:t,total:200,paid:200,by:'أحمد',items:[],rev:0}],
 expenses:[{id:660021,date:t,t:'مستلزمات',amt:30,cat:1,by:'أحمد',rev:0}]};
const AT2=AT;
const sv=await call('/api/save',AT2,'POST',{saveId:'c1',ops,del:{},newIds:{},meta:{}});
ok(sv.status===200,'تجهيز الحركة',sv.status);
const ur=await call('/api/users',AT,'POST',{users:[admin,mkUser('u1','أحمد','cashier',PAGES,ACTS),mkUser('u2','منى','cashier',PAGES,ACTS)]});
const DBG=9471;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-c-'));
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
async function uiLogin(u,p){
 await send('Page.navigate',{url:BASE+'/'});await sleep(1600);
 await ev(`(()=>{const ins=[...document.querySelectorAll('input')];if(ins.length<2)return 'no';
  ins[0].value='${u}';ins[1].value='${p}';ins[0].dispatchEvent(new Event('input',{bubbles:true}));ins[1].dispatchEvent(new Event('input',{bubbles:true}));
  const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'ok'})()`);
 await sleep(2400);
}
await uiLogin('u1','Test1234');
const who=await ev("(()=>{try{return (curUser()||{}).name||''}catch(e){return 'ERR '+e.message}})()");
ok(who==='أحمد','الدخول باسم أحمد',who);
await ev("(async()=>{window.__w=[];window.warn=(t)=>{window.__w.push(String(t));return false};window.ask=async()=>true;window.toast=(t)=>{window.__w.push('T:'+String(t))};try{closeDay()}catch(e){window.__w.push('ERR '+e.message)}return 1})()");
await sleep(6000);
console.log('  client closings:',await ev("(()=>{try{return (store().closings||[]).length}catch(e){return 'ERR'}})()"));
console.log("  warn:",JSON.stringify(await ev("window.__w||[]")));
const r1=await ev("(()=>{const c=(store().closings||[]).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)));return c.length?c[c.length-1]:null})()");
const r1lock=(await ev("(()=>{try{return !!dayLocked(store(),TODAY())}catch(e){return 'ERR'}})()"));
ok(r1&&r1.scope==='own','إقفال أحمد = وردية شخصية',JSON.stringify(r1));
ok(r1&&Math.round(r1.coll)===300,'تحصيل أحمد بس (300)',JSON.stringify(r1));
ok(r1&&Math.round(r1.exp)===30&&Math.round(r1.net)===270,'صافي وردية أحمد (270)',JSON.stringify(r1));
ok(r1lock===false,'إقفال وردية موظف مش بيقفل اليوم لباقي الفريق',String(r1lock));
await ev("localStorage.clear();1");
await uiLogin('admin1','Test1234');
await ev("(async()=>{window.ask=async()=>true;window.toast=()=>{};closeDay();return 1})()");
await sleep(3000);
const r2=await ev("(()=>{const c=(store().closings||[]).slice().sort((a,b)=>String(a.at).localeCompare(String(b.at)));return c.length?c[c.length-1]:null})()");
const r2lock=(await ev("(()=>{try{return !!dayLocked(store(),TODAY())}catch(e){return 'ERR'}})()"));
ok(r2&&r2.scope==='day','إقفال المدير = اليوم كله',JSON.stringify(r2));
ok(r2&&Math.round(r2.coll)===350,'تحصيل اليوم كله (350)',JSON.stringify(r2));
ok(r2lock===true,'بعد إقفال اليوم بيتقفل فعلاً',String(r2lock));
ok(r2&&r2.byUser&&Object.keys(r2.byUser).length>=2,'الإقفال اليومي فيه تفصيل كل موظف',JSON.stringify(r2&&r2.byUser));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
