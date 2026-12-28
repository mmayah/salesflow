import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http';
const APP=process.env.NH_APP||'/tmp/srvtest/app', PORT=+(process.env.NH_PORT||8097);
const D=APP+'/data', KEEP='/tmp/nh-rd-keep';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const req=(p,o={})=>new Promise((res,rej)=>{const q=http.request({host:'127.0.0.1',port:PORT,path:p,method:o.method||'GET',headers:o.headers||{}},x=>{let b='';x.on('data',d=>b+=d);x.on('end',()=>{let j=null;try{j=JSON.parse(b)}catch(e){}res({code:x.statusCode,body:j})})});q.on('error',rej);if(o.body)q.write(JSON.stringify(o.body));q.end()});
if(fs.existsSync(D))fs.renameSync(D,KEEP); fs.mkdirSync(D,{recursive:true});
const srv=spawn(process.execPath,['server.js'],{cwd:APP,env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
let ch=null; const out={};
try{
 for(let i=0;i<50;i++){await sleep(400);try{if((await req('/api/ping')).code===200)break}catch(e){}}
 const dbg=9850+Math.floor(Math.random()*80);
 ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+dbg,'--user-data-dir=/tmp/nhrd-'+Date.now(),'--no-sandbox','--disable-gpu','--window-size=1400,1000','about:blank'],{stdio:'ignore'});
 let ws=''; for(let i=0;i<120;i++){try{const r=await fetch('http://127.0.0.1:'+dbg+'/json/version');if(r.ok){ws=(await r.json()).webSocketDebuggerUrl;break}}catch(e){}await sleep(200)}
 const sock=new WebSocket(ws); await new Promise((r,j)=>{sock.addEventListener('open',r);sock.addEventListener('error',j)});
 let seq=0; const raw=(m,p,sid)=>new Promise((res,rej)=>{const id=++seq;const h=e=>{const x=JSON.parse(e.data);if(x.id===id){sock.removeEventListener('message',h);x.error?rej(new Error(JSON.stringify(x.error))):res(x.result)}};sock.addEventListener('message',h);sock.send(JSON.stringify({id,method:m,params:p,sessionId:sid}))});
 const t=await raw('Target.createTarget',{url:'about:blank'}); const at=await raw('Target.attachToTarget',{targetId:t.targetId,flatten:true}); const sid=at.sessionId;
 await raw('Page.enable',{},sid); await raw('Runtime.enable',{},sid);
 const ev=async e=>{const r=await raw('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true},sid);if(r.exceptionDetails)return 'EXC '+JSON.stringify(r.exceptionDetails).slice(0,150);return r.result&&r.result.value};
 const nav=async h=>{await raw('Page.navigate',{url:'http://127.0.0.1:'+PORT+'/'+(h?'#'+h:'')},sid);for(let i=0;i<40;i++){await sleep(300);if(await ev('(typeof NH!=="undefined")?1:0').catch(()=>0)===1)break}await sleep(600)};
 const snap=async()=>({hash:await ev('location.hash'),route:await ev('typeof route!=="undefined"?route:"?"'),txt:await ev('(document.body.innerText||"").replace(/\\s+/g," ").slice(-240)')});
 await nav('');
 out.login=await ev(`NH.login('m','m').then(r=>JSON.stringify(r))`);
 await ev(`(function(){setSession('m');return 1})()`);
 out.routes={};
 for(const h of ['inv-new','adm-new','patient-new','er-new','or-new','po-new','rxnew','stocktake','bk']){
  await nav(h); out.routes[h]=await snap();
 }
 /* معاينة الدور: اختر مستخدم بدور محدود */
 const T=(await req('/api/login',{method:'POST',body:{u:'m',p:'m'}})).body.token;
 const st=await req('/api/state',{headers:{Authorization:'Bearer '+T}});
 const us=((st.body&&st.body.state&&st.body.state.users)||[]).filter(u=>u&&u.u&&u.role&&u.role!=='dev'&&u.role!=='admin').slice(0,2).map(u=>({u:u.u,role:u.role,pages:(u.perm&&u.perm.pages)||null}));
 out.users=us;
 if(us.length){
  out.imp=await ev(`NH.impStart(${JSON.stringify(us[0].u)}).then(r=>JSON.stringify(r))`);
  await sleep(800);
  out.impRoutes={};
  for(const h of ['settings','settings-users','perms','bk']){ await nav(h); out.impRoutes[h]=await snap(); }
 }
 console.log(JSON.stringify(out,null,1));
}catch(e){console.log('ERR '+e.message)}finally{try{ch&&ch.kill('SIGKILL')}catch(e){};try{srv.kill('SIGKILL')}catch(e){};await sleep(500);try{fs.rmSync(D,{recursive:true,force:true})}catch(e){};if(fs.existsSync(KEEP))fs.renameSync(KEEP,D)}
