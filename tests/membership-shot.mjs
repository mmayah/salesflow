/* لقطات للعقد والكارنيه للمعاينة البصرية */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=5918;const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-shot-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});
fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
for(const f of fs.readdirSync('/tmp/g22/data')){const s=path.join('/tmp/g22/data',f);if(fs.statSync(s).isFile()&&/users|nahhas/.test(f))fs.copyFileSync(s,path.join(TMP,'data',f))}
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const lg=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin1',p:'Test1234'})})).json();
const TOK=lg.token;
const ctType={id:1,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:10,disLab:20,disAsh:15,disRoom:15,disMeal:10,disPharm:5,items:[],caps:{Lab:4},active:1};
const sub={id:1,no:'CT-0001',name:'محمد أحمد محمود',type:1,phone:'01000000000',count:1,start:'2027-01-01',end:'2027-12-31',status:'active',paid:6000,discUsed:0,used:[],company:0,patient:0,by:'مدير',created:'2027-01-01',cardNo:'MB-2027-0001'};
await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+TOK},body:JSON.stringify({saveId:'s1',ops:{ctTypes:[ctType],subs:[sub]},del:{},newIds:{},meta:{}})});
const DBG=9441;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-shot-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1200,1600','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+JSON.stringify(r.result.exceptionDetails).slice(0,200);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');await send('Emulation.setEmulatedMedia',{media:'print'});
await send('Page.navigate',{url:BASE+'/'});await sleep(2500);
await ev("localStorage.setItem('nh.tk','"+TOK+"');localStorage.setItem('nahhas.session',JSON.stringify({u:'admin1',t:Date.now()}));1");
await send('Page.navigate',{url:BASE+'/'});await sleep(3500);
async function shot(expr,file){
 await send('Emulation.setDeviceMetricsOverride',{width:794,height:1200,deviceScaleFactor:2,mobile:false});
 await sleep(300);
 await ev(expr);await sleep(900);
 const m=await send('Page.getLayoutMetrics');
 const h=Math.min(Math.ceil(m.result.cssContentSize.height),4000);
 await send('Emulation.setDeviceMetricsOverride',{width:794,height:h,deviceScaleFactor:2,mobile:false});
 await sleep(700);
 const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
 fs.writeFileSync(file,Buffer.from(r.result.data,'base64'));
 console.log('saved',file,fs.statSync(file).size);
}
await shot("(()=>{const s=store(),m=s.subs.find(x=>+x.id===1);if(!m.snapshot)m.snapshot=ctSnap(s,m);"
 +"document.body.innerHTML='<div style=\"padding:8mm;background:#fff\">'+PRINT.doc({title:'عقد عضوية',sub:'رقم العضوية: '+m.cardNo,body:ctContractBody(s,m)})+'</div>';1})()",'/downloads/shot-contract.png');
await shot("(()=>{const s=store(),m=s.subs.find(x=>+x.id===1);"
 +"document.body.innerHTML='<div style=\"padding:6mm;background:#fff\"><div class=msheet>'+ctCardHTML(s,m,'front')+ctCardHTML(s,m,'back')+'</div></div>';1})()",'/downloads/shot-card.png');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}
process.exit(0);
