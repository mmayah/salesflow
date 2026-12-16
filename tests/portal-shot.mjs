import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=5985+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-pshot-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
for(const f of fs.readdirSync('/tmp/g22/data')){const s=path.join('/tmp/g22/data',f);if(fs.statSync(s).isFile()&&/users|nahhas/.test(f))fs.copyFileSync(s,path.join(TMP,'data',f))}
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const lg=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin1',p:'Test1234'})})).json();
const PID=880001;
const pat={id:PID,no:'7001',name:'سعاد محمود',phone:'01112223344',nid:'28501011234567',docs:[]};
const inv=[{id:880011,no:'9001',patient:PID,date:'2026-12-01',total:500,items:[],rev:0},{id:880012,no:'9002',patient:PID,date:'2026-12-05',total:300,items:[],rev:0}];
const pay=[{id:880021,invoice:880011,amt:500,date:'2026-12-01',rev:0}];
const appt=[{id:880031,patient:PID,date:'2027-01-10',at:'10:30',doctor:'د. أحمد',clinic:'باطنة',status:'مؤكد'}];
const sub=[{id:880041,patient:PID,type:1,name:'سعاد محمود',cardNo:'MB-2027-0009',start:'2027-01-01',end:'2027-12-31',status:'active',snapshot:{typeName:'عضوية ذهبية'}}];
await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+lg.token},
 body:JSON.stringify({saveId:'s1',ops:{patients:[pat],invoices:inv,pays:pay,appts:appt,subs:sub},del:{},newIds:{},meta:{}})});
const DBG=9451;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-p2-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=430,900','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,200);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:430,height:900,deviceScaleFactor:2,mobile:true});
await send('Page.navigate',{url:BASE+'/portal.html?no=7001'});await sleep(2200);
await ev("document.getElementById('id').value='28501011234567';document.getElementById('go').click();1");
await sleep(2500);
const m=await send('Page.getLayoutMetrics');
const h=Math.min(Math.ceil(m.result.cssContentSize.height),3000);
await send('Emulation.setDeviceMetricsOverride',{width:430,height:h,deviceScaleFactor:2,mobile:true});
await sleep(600);
const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
fs.writeFileSync('/downloads/shot-portal.png',Buffer.from(r.result.data,'base64'));
console.log('saved',fs.statSync('/downloads/shot-portal.png').size, await ev("document.body.innerText.slice(0,120)"));
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}process.exit(0);
