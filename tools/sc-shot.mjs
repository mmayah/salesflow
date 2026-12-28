/* صورة من شاشة الفحص الذاتي على النسخة المنشورة — بند ١٨ (فحص السيرفر: بصمة التحديث · المسارات) */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http';
const APP=process.env.NH_APP||'/tmp/srvtest/app', PORT=+(process.env.NH_PORT||8096);
const D=APP+'/data', KEEP='/tmp/nh-shot-keep';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const req=(p,o={})=>new Promise((res,rej)=>{const q=http.request({host:'127.0.0.1',port:PORT,path:p,method:o.method||'GET',headers:o.headers||{}},x=>{let b='';x.on('data',d=>b+=d);x.on('end',()=>{let j=null;try{j=JSON.parse(b)}catch(e){}res({code:x.statusCode,body:j})})});q.on('error',rej);if(o.body)q.write(JSON.stringify(o.body));q.end()});
if(fs.existsSync(D))fs.renameSync(D,KEEP); fs.mkdirSync(D,{recursive:true});
const srv=spawn(process.execPath,['server.js'],{cwd:APP,env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
let ch=null; const out={};
try{
 for(let i=0;i<50;i++){await sleep(400);try{if((await req('/api/ping')).code===200)break}catch(e){}}
 const dbg=9800+Math.floor(Math.random()*100);
 ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+dbg,'--user-data-dir=/tmp/nhshot-'+Date.now(),'--no-sandbox','--disable-gpu','--window-size=1500,1400','about:blank'],{stdio:'ignore'});
 let ws=''; for(let i=0;i<120;i++){try{const r=await fetch('http://127.0.0.1:'+dbg+'/json/version');if(r.ok){ws=(await r.json()).webSocketDebuggerUrl;break}}catch(e){}await sleep(200)}
 const sock=new WebSocket(ws); await new Promise((r,j)=>{sock.addEventListener('open',r);sock.addEventListener('error',j)});
 let seq=0; const raw=(m,p,sid)=>new Promise((res,rej)=>{const id=++seq;const h=e=>{const x=JSON.parse(e.data);if(x.id===id){sock.removeEventListener('message',h);x.error?rej(new Error(JSON.stringify(x.error))):res(x.result)}};sock.addEventListener('message',h);sock.send(JSON.stringify({id,method:m,params:p,sessionId:sid}))});
 const t=await raw('Target.createTarget',{url:'about:blank'}); const at=await raw('Target.attachToTarget',{targetId:t.targetId,flatten:true}); const sid=at.sessionId;
 await raw('Page.enable',{},sid); await raw('Runtime.enable',{},sid);
 const ev=async e=>{const r=await raw('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sid);if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails).slice(0,200));return r.result&&r.result.value};
 await raw('Page.navigate',{url:'http://127.0.0.1:'+PORT+'/'},sid);
 for(let i=0;i<60;i++){await sleep(400);if(await ev('(typeof NH!=="undefined")?1:0').catch(()=>0)===1)break}
 await ev(`NH.login('m','m').then(r=>JSON.stringify(r))`);
 await ev(`(function(){setSession('m');location.hash='#selfcheck';return 1})()`);
 await sleep(1200);
 await ev(`(function(){try{go('selfcheck')}catch(e){}})(),1`);
 await sleep(1500);
 const _where=await ev(`(function(){try{go('selfcheck')}catch(e){return 'GOERR '+e.message}return JSON.stringify({hash:location.hash,route:typeof route!=='undefined'?route:'?',allowed:(function(){try{return routeAllowed('selfcheck')}catch(e){return 'ERR'}})()})})()`);
 out.where=_where;
 /* تشغيل الفحص الذاتي */
 await ev(`(function(){const b=[...document.querySelectorAll('button')].find(x=>/تشغيل|افحص|ابدأ/.test(x.textContent||''));if(b){b.click();return 1}try{runSelfCheck&&runSelfCheck();return 2}catch(e){return 3}})()`);
 await sleep(9000);
 const txt=await ev(`(document.body.innerText||'').slice(0,60)`);
 const sec=await ev(`(function(){const els=[...document.querySelectorAll('.sec,section,div')].filter(e=>/فحص السيرفر/.test((e.innerText||'').slice(0,80)));const e=els[els.length-1];if(!e)return JSON.stringify({none:1,txt:(document.body.innerText||'').slice(0,300)});const r=e.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),t:(e.innerText||'').slice(0,300)})})()`);
 const sh=await raw('Page.captureScreenshot',{format:'png'},sid);
 fs.writeFileSync('/downloads/sc390_full.png',Buffer.from(sh.data,'base64'));
 console.log(JSON.stringify({where:out.where,txt,sec}));
}catch(e){console.log('ERR '+e.message)}finally{try{ch&&ch.kill('SIGKILL')}catch(e){};try{srv.kill('SIGKILL')}catch(e){};await sleep(500);try{fs.rmSync(D,{recursive:true,force:true})}catch(e){};if(fs.existsSync(KEEP))fs.renameSync(KEEP,D)}
