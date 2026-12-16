/* شروط العقد: بنود مرقّمة + إصدارات + معاينة + أشكال الكارنيه */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6180+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-tm-'));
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
const PAGES=['ct','settings','patients','invoices','accounts'];
await call('/api/users',AT,'POST',{users:[admin,
 mkUser('mgr1','أ. سامي','manager',PAGES,[]),
 mkUser('rec1','استقبال','reception',['patients','ct'],['patientEdit','collect'])]});
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
const types=[
 {id:9101,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:15,disLab:20,disRoom:10,items:[],active:1},
 {id:9102,name:'عضوية فضية',kind:'فردي',price:3500,months:12,disExam:15,disSurg:10,disLab:10,disRoom:5,items:[],active:1},
 {id:9103,name:'عضوية بلاتينية',kind:'عائلي',price:9000,months:12,disExam:35,disSurg:20,disLab:25,disRoom:15,items:[],active:1},
 {id:9104,name:'عضوية شركات — مصنع النور',kind:'شركات',price:25000,months:12,disExam:30,disSurg:20,disLab:20,disRoom:15,items:[],active:1}];
const subs=types.map((x,i)=>({id:9201+i,name:['محمد أحمد','سلمى إبراهيم','عبد الرحمن فتحي','مصنع النور'][i],type:x.id,no:'MB-2026-000'+(i+1),
 cardNo:'MB-2026-000'+(i+1),start:t,end:'2027-06-30',status:'active',price:x.price,payWay:'نقدي',count:1,patient:0}));
await call('/api/save',AT,'POST',{saveId:'tm1',ops:{ctTypes:types,subs:subs},del:{},newIds:{},meta:{}});
const DBG=9560;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-tm-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1200','about:blank'],{stdio:'ignore'});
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
await ev("go('ct-terms');1");await sleep(1500);
let r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/shot-terms.png',Buffer.from(r.result.data,'base64'));
await ev("go('ct');1");await sleep(1000);
await ev("(()=>{const s=store();const box=document.createElement('div');box.id='cardshot';"
 +"box.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999;padding:6mm;display:flex;flex-wrap:wrap;gap:4mm;align-content:flex-start';"
 +"box.innerHTML=(s.subs||[]).map(m=>ctCardHTML(s,m,'front')).join('');document.body.appendChild(box);return 1})()");
await sleep(500);
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/shot-cards.png',Buffer.from(r.result.data,'base64'));
await ev("document.getElementById('cardshot').style.filter='grayscale(1)';1");await sleep(300);
r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/shot-cards-bw.png',Buffer.from(r.result.data,'base64'));
console.log('shots ok');
try{srv.kill();ch.kill()}catch(e){}
process.exit(0);
