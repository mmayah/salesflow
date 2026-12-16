/* انقطاع الشبكة من المتصفح الحقيقي على السيرفر الحقيقي — 0.36.171
   بنعمل حفظة، بنطفي السيرفر، بنعمل حفظة تانية، بنتأكد إن الشريط بيقول «مفيش اتصال»،
   بنرجّع السيرفر، وبنشوف الحفظة اتسجلت مرة واحدة بس. */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {spawn} from 'node:child_process';import {DatabaseSync} from 'node:sqlite';
const SRC='/tmp/repo/server-nahhas', DIR=fs.mkdtempSync(path.join(os.tmpdir(),'drop-')), PORT=8098, BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+m)};
for(const f of fs.readdirSync(SRC)){ if(!/\.(js|json)$/.test(f)&&!['public','client'].includes(f))continue; if(f==='build.mjs')continue; fs.cpSync(path.join(SRC,f),path.join(DIR,f),{recursive:true}) }
fs.mkdirSync(path.join(DIR,'data'),{recursive:true});
let srv=null;const start=()=>{srv=spawn(process.execPath,['server.js','--port='+PORT,'--no-open'],{cwd:DIR,stdio:'ignore'})};
const stop=()=>{try{srv.kill('SIGKILL')}catch(e){}};
const up=async()=>{for(let i=0;i<80;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)return}catch(e){}await sleep(200)}throw new Error('server not up')};
const down=async()=>{for(let i=0;i<40;i++){try{await fetch(BASE+'/api/hello');await sleep(150)}catch(e){return true}}return false};
const pbk=(p,s)=>crypto.pbkdf2Sync(String(p),String(s),150000,32,'sha256').toString('hex');
const rows=coll=>{const d=new DatabaseSync(path.join(DIR,'data','nahhas.db'),{readOnly:true});try{return d.prepare('SELECT json FROM rec WHERE coll=?').all(coll).map(x=>JSON.parse(x.json))}finally{d.close()}};

start();await up();
const salt='s1';
await fetch(BASE+'/api/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({users:[{u:'admin',name:'مدير',role:'admin',salt,hash:pbk('Test1234',salt),perm:{pages:[],acts:[]}}]})});
const lr=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({u:'admin',p:'Test1234'})})).json();
const TOK=lr.token;
/* بذر صف واحد عشان مجموعة المرضى تبقى موجودة في حالة السيرفر (زي أي مستشفى شغال) */
await fetch(BASE+'/api/save',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOK},
 body:JSON.stringify({saveId:crypto.randomBytes(8).toString('hex'),ops:{patients:[{id:1,name:'مريض أساسي',no:'1',rev:1}]},del:{},newIds:{patients:[1]},meta:{},baseVersion:0})});

const DBG=Number(process.env.DBG||10171);const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'drop-chrome-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(3500);
await ev("localStorage.setItem('nh.tk',"+JSON.stringify(TOK)+");localStorage.setItem('nahhas.session',JSON.stringify({u:'admin',t:Date.now()}));1");
await ev("location.reload();1");await sleep(5000);
const who=await ev("(typeof NH!=='undefined'&&NH.session&&NH.session())?String((NH.session()||{}).u||''):''");
ok(String(who)==='admin','دخول المتصفح على السيرفر الحقيقي (المستخدم: '+who+')');
const boot=await ev("(typeof store==='function'&&!!store())");
ok(boot===true,'البرنامج فتح بعد الدخول');

/* حفظة والسيرفر شغال */
await ev("(()=>{const s=store();s.patients=s.patients||[];s.patients.push({id:7777,name:'مريض قبل الانقطاع',no:'7777'});save(s);return 1})()");
await sleep(2500);
ok(rows('patients').some(p=>+p.id===7777),'حفظة والسيرفر شغال — اتسجلت على السيرفر');

/* نصف العملية: السيرفر بيقع قبل ما الحفظة توصل */
stop();await down();
await ev("(()=>{const s=store();s.patients.push({id:7778,name:'مريض وقت الانقطاع',no:'7778'});save(s);return 1})()");
await sleep(2500);
const bar=await ev("(()=>{const b=document.getElementById('nh-bar');return b?b.textContent.trim():''})()");
ok(/مفيش اتصال/.test(String(bar)),'شريط الجهاز وقت الانقطاع: '+String(bar).slice(0,70));
ok(!rows('patients').some(p=>+p.id===7778),'الحفظة وقت الانقطاع ما اتسجلتش نص-نص');

/* رجوع السيرفر — الجهاز بيعيد المحاولة لوحده */
start();await up();
let landed=false;
for(let i=0;i<40;i++){ if(rows('patients').some(p=>+p.id===7778)){landed=true;break} await sleep(1000) }
ok(landed,'بعد رجوع السيرفر — الحفظة اتسجلت لوحدها');
await sleep(3000);
const n=rows('patients').filter(p=>+p.id===7778).length;
ok(n===1,'الحفظة اتسجلت مرة واحدة بس (صفوف '+n+')');
const bar2=await ev("(()=>{const b=document.getElementById('nh-bar');return b?b.textContent.trim():''})()");
ok(/اتحفظ|تم الحفظ|متزامن|ok/i.test(String(bar2))||!/مفيش اتصال/.test(String(bar2)),'الشريط رجع طبيعي: '+String(bar2).slice(0,70));

try{ch.kill()}catch(e){}stop();
console.log('===== انقطاع الشبكة من المتصفح: '+(fails?fails+' فشل':'كله نجح')+' =====');
process.exit(fails?1:0);
