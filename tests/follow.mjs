/* قائمة متابعة الاستقبال — فحص في المتصفح + لقطة */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=5995+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-follow-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
for(const f of fs.readdirSync('/tmp/g22/data')){const s=path.join('/tmp/g22/data',f);if(fs.statSync(s).isFile()&&/users|nahhas/.test(f))fs.copyFileSync(s,path.join(TMP,'data',f))}
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const lg=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin1',p:'Test1234'})})).json();
const TOK=lg.token;const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,200)))};
const t=new Date();const d2=n=>{const x=new Date(Date.now()+n*864e5);return x.toISOString().slice(0,10)};
const ops={patients:[{id:770001,no:'5501',name:'فاطمة علي',phone:'01099887766',docs:[]},{id:770002,no:'5502',name:'حسن إبراهيم',phone:'01122334455',docs:[]}],
 invoices:[{id:770011,no:'7001',patient:770001,date:d2(-3),total:800,items:[],rev:0},
           {id:770012,no:'7002',patient:770002,date:d2(-2),total:400,items:[],rev:0}],
 pays:[{id:770021,invoice:770012,amt:400,date:d2(-2),rev:0}],
 appts:[{id:770031,patient:770001,date:d2(2),at:'11:00',doctor:'د. منى',clinic:'أطفال',status:'booked'}]};
await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+TOK},body:JSON.stringify({saveId:'f1',ops,del:{},newIds:{},meta:{}})});
const DBG=9461;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-f-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1300,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,200);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(2500);
await ev("localStorage.setItem('nh.tk','"+TOK+"');localStorage.setItem('nahhas.session',JSON.stringify({u:'admin1',t:Date.now()}));1");
await send('Page.navigate',{url:BASE+'/'});await sleep(2000);
const lf=await ev("(()=>{const ins=[...document.querySelectorAll('input')].map(i=>i.id||i.name||i.type);return ins.join(',')})()");
console.log('  inputs:',lf);
await ev("(()=>{const ins=[...document.querySelectorAll('input')];const u=ins[0],p=ins[1];if(!u||!p)return 'no';u.value='admin1';p.value='Test1234';u.dispatchEvent(new Event('input',{bubbles:true}));p.dispatchEvent(new Event('input',{bubbles:true}));const b=[...document.querySelectorAll('button')].find(x=>/دخول/.test(x.textContent));if(b)b.click();return 'ok'})()");
await sleep(3500);
await ev("location.hash='#follow';1");await sleep(3000);
const txt=await ev("document.body.innerText");
ok(String(txt).includes('قائمة المتابعة'),'الشاشة بتفتح',String(txt).slice(0,150));
ok(String(txt).includes('فاطمة علي'),'المريض اللي عليه مستحق ظاهر',String(txt).slice(0,200));
const tbl=await ev("(()=>{const t=document.querySelector('.ptbl');return t?t.innerText:''})()");
ok(String(tbl).includes('فاطمة علي')&&!String(tbl).includes('حسن إبراهيم'),'القائمة فيها المستحق بس (المسدد مش موجود)',String(tbl).slice(0,200));
ok(String(txt).includes('800'),'المبلغ المستحق ظاهر',String(txt).slice(0,200));
ok(String(txt).includes('ملف المريض'),'فيه إجراء سريع لكل سطر',String(txt).slice(0,200));
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const m=await send('Page.getLayoutMetrics');
const h=Math.min(Math.ceil((m.result&&m.result.cssContentSize?m.result.cssContentSize.height:1000)),2600);
await sleep(400);
const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
if(r.result&&r.result.data)fs.writeFileSync('/downloads/shot-follow.png',Buffer.from(r.result.data,'base64'));
else console.log('  shot failed',JSON.stringify(r).slice(0,200));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
