/* فحص 0.36.188: مسار التحديث الحقيقي عبر /api/update/check على سيرفر شغّال
   (١) المدير ممنوع (٢) المطور مسموح (٣) ريلز ثابت latest (٤) الطريقة القديمة بالتاج (٥) مفيش إصدارات (٦) الريبو الحقيقي */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'updapi-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('✔ '+m)}else{fail++;console.log('✖ '+m)}};

/* ---------- نسخة السيرفر في فولدر مؤقت ---------- */
for(const f of fs.readdirSync(SRC)){
  if(!/\.(js|json|txt|cmd)$/.test(f)&&!['public','client'].includes(f))continue;
  if(f==='build.mjs')continue;
  const s=path.join(SRC,f),d=path.join(DIR,f);
  try{fs.cpSync(s,d,{recursive:true})}catch(e){}
}
fs.mkdirSync(path.join(DIR,'data'),{recursive:true});
const APP_VER=JSON.parse(fs.readFileSync(path.join(DIR,'package.json'),'utf8')).version;

/* ---------- سيرفر fixture للريلز ---------- */
let FIX={list:[],stable:''};
const fx=http.createServer((q,a)=>{
  if(String(q.url).indexOf('stable')>=0){a.writeHead(200,{'Content-Type':'text/plain'});return a.end(FIX.stable)}
  a.writeHead(200,{'Content-Type':'application/json'});a.end(JSON.stringify(FIX.list));
});
await new Promise(r=>fx.listen(0,'127.0.0.1',r));
const FXBASE='http://127.0.0.1:'+fx.address().port;

/* ---------- تشغيل السيرفر ---------- */
let srv=null,PORT=0,BASE='';
async function startServer(env){
  PORT=19000+Math.floor(Math.random()*800);BASE='http://127.0.0.1:'+PORT;
  srv=spawn(process.execPath,['server.js','--port='+PORT,'--no-open'],{cwd:DIR,stdio:'ignore',env:Object.assign({},process.env,env||{})});
  for(let i=0;i<80;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)return await r.json()}catch(e){}await sleep(250)}
  throw new Error('السيرفر مافتحش');
}
function stopServer(){try{srv.kill('SIGKILL')}catch(e){}}
const pbk=(p,salt)=>crypto.pbkdf2Sync(String(p),String(salt),150000,32,'sha256').toString('hex');
async function api(p,body,tok){const h={};if(tok)h['Authorization']='Bearer '+tok;if(body)h['Content-Type']='application/json';
  const r=await fetch(BASE+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});
  let j=null;try{j=await r.json()}catch(e){}return {status:r.status,body:j||{}}}

try{
await startServer({NH_UPDATE_API:FXBASE+'/rel'});
/* أول حساب = المدير، وبعده حساب المطور من اللوب-باك */
const salt=crypto.randomBytes(8).toString('hex');
let r=await api('/api/users',{users:[{u:'admin',name:'مدير الفحص',role:'admin',salt,hash:pbk('Test1234',salt),perm:{pages:[],acts:[]},created:new Date().toISOString()}]});
ok(r.status===200,'إنشاء حساب المدير');
r=await api('/api/dev/init',{p:'Test1234'});
ok(r.status===200&&r.body.ok===true,'إنشاء حساب المطور من السيرفر نفسه (لوب-باك)');
const adminTok=(await api('/api/login',{u:'admin',p:'Test1234'})).body.token||'';
const devTok=(await api('/api/login',{u:'gama',p:'Test1234'})).body.token||'';
ok(!!adminTok&&!!devTok,'دخول المدير ودخول المطور');

/* ١) المدير ممنوع من مسار التحديث (الصلاحية الحقيقية = المطور بس) */
const A=await api('/api/update/check',{},adminTok);
ok(A.status===403,'(١) المدير بياخد 403 على /api/update/check');
ok(String(A.body.error||'').indexOf('مطور')>=0&&String(A.body.error||'').indexOf('مدير')<0,'(١) رسالة الرفض بتقول «مطور» مش «مدير» ('+A.body.error+')');

/* ٢) مفيش إصدارات → ok:false برسالة واضحة */
FIX={list:[],stable:''};
const B=await api('/api/update/check',{},devTok);
ok(B.status===200&&B.body.ok===false&&String(B.body.error||'').indexOf('مفيش إصدارات')>=0,'(٢) قايمة فاضية → ok:false ورسالة واضحة');

/* ٣) الطريقة القديمة بالتاج + stable.txt */
FIX={list:[{tag_name:'v'+APP_VER,draft:false,published_at:new Date().toISOString(),body:'إصدار فحص',
  assets:[{name:'stable.txt',browser_download_url:FXBASE+'/stable.txt'},
    {name:'El-Nahas-Server-'+APP_VER+'-app.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+APP_VER+'-app.zip',size:123},
    {name:'El-Nahas-Server-'+APP_VER+'-full.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+APP_VER+'-full.zip',size:456}]}],stable:APP_VER};
const C=await api('/api/update/check',{},devTok);
ok(C.body.ok===true&&C.body.latest===APP_VER,'(٣) ريلز بالتاج v — السيرفر شافه ('+C.body.latest+')');
ok(C.body.newer===false,'(٣) نفس النسخة → newer=false');

/* ٤) ريلز ثابت latest بنسخة أحدث */
const NEWV='9.9.9';
FIX={list:[{tag_name:'latest',draft:false,published_at:new Date().toISOString(),body:'ريلز ثابت',
  assets:[{name:'stable.txt',browser_download_url:FXBASE+'/stable.txt'},
    {name:'El-Nahas-Server-'+NEWV+'-app.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+NEWV+'-app.zip',size:123},
    {name:'El-Nahas-Server-'+NEWV+'-full.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+NEWV+'-full.zip',size:456}]}],stable:NEWV};
const D=await api('/api/update/check',{},devTok);
ok(D.body.ok===true&&D.body.latest===NEWV&&D.body.newer===true,'(٤) ريلز ثابت latest — نسخة أحدث اتقرت من stable.txt');
ok(D.body.source==='fixed','(٤) المسار المستخدم = الريلز الثابت');
ok(/-app\.zip$/.test(String(D.body.url||''))||/-full\.zip$/.test(String(D.body.url||'')),'(٤) فيه لينك ملف تحديث');

/* ٥) الريلز الثابت مش متسق → يرجع للطريقة القديمة */
FIX={list:[{tag_name:'latest',draft:false,published_at:new Date().toISOString(),
  assets:[{name:'stable.txt',browser_download_url:FXBASE+'/stable.txt'},
    {name:'El-Nahas-Server-'+NEWV+'-app.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+NEWV+'-app.zip',size:123}]},
  {tag_name:'v'+APP_VER,draft:false,published_at:new Date(Date.now()-60000).toISOString(),
   assets:[{name:'stable.txt',browser_download_url:FXBASE+'/stable.txt'},
    {name:'El-Nahas-Server-'+APP_VER+'-app.zip',browser_download_url:'https://example.invalid/El-Nahas-Server-'+APP_VER+'-app.zip',size:123}]}],stable:APP_VER};
const E=await api('/api/update/check',{},devTok);
ok(E.body.ok===true&&E.body.latest===APP_VER&&E.body.source!=='fixed','(٥) ريلز ثابت مش متسق → رجع للطريقة القديمة');
stopServer();

/* ٦) الريبو الحقيقي — من غير fixture */
await startServer({NH_UPDATE_API:''});
r=await api('/api/dev/init',{p:'Test1234'});
const devTok2=(await api('/api/login',{u:'gama',p:'Test1234'})).body.token||'';
const F=await api('/api/update/check',{},devTok2);
const seen=/^\d+\.\d+\.\d+$/.test(String(F.body.latest||''));
ok(F.body.ok===true&&seen,'(٦) الريبو الحقيقي: السيرفر شاف نسخة ('+(F.body.latest||F.body.error)+')');
ok(String(F.body.latest||'')===APP_VER||String(F.body.latest||'')>='0.36.187','(٦) النسخة اللي شافها من خط 0.36 الحالي');

console.log('\n===== فحص مسار التحديث /api/update 0.36.188: '+pass+' نجح · '+fail+' فشل =====');
}catch(e){console.log('✖ خطأ في التشغيل: '+e.message);fail++}
try{stopServer()}catch(e){}
try{fx.close()}catch(e){}
process.exit(fail?1:0);
