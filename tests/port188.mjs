/* فحص 0.36.188: البورت الحقيقي — السيرفر بيعيد استخدام نسخة شغالة، المثبّت بيلاقي البورت، والعميل بيدوّر
   (١) السيرفر بيكتب server-url.txt بالبورت الفعلي
   (٢) نسخة تانية على نفس البورت بتكتشف إنه نفس البرنامج وتخرج بدل ما تاخد بورت تاني
   (٣) waitServer في setup.js بيلاقي البورت الصح من المدى
   (٤) بورت مشغول ببرنامج تاني → السيرفر بياخد اللي بعده ويكتبه في الملف */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import {spawn, execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const SRC='/tmp/repo/server-nahhas';
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'port188-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('✔ '+m)}else{fail++;console.log('✖ '+m)}};
for(const f of fs.readdirSync(SRC)){
  if(!/\.(js|json|txt|cmd)$/.test(f)&&!['public','client'].includes(f))continue;
  if(f==='build.mjs')continue;
  try{fs.cpSync(path.join(SRC,f),path.join(DIR,f),{recursive:true})}catch(e){}
}
fs.mkdirSync(path.join(DIR,'data'),{recursive:true});
const P0=19500+Math.floor(Math.random()*300);
const url=p=>'http://127.0.0.1:'+p;
function startServer(port){
  const ch=spawn(process.execPath,['server.js','--port='+port,'--no-open'],{cwd:DIR,stdio:['ignore','pipe','pipe']});
  let out='',code=null;
  ch.stdout.on('data',d=>out+=d);ch.stderr.on('data',d=>out+=d);
  const done=new Promise(r=>ch.on('close',c=>{code=c;r(out)}));
  return {ch,out:()=>out,done:()=>done,code:()=>code};
}
async function up(port){for(let i=0;i<80;i++){try{const r=await fetch(url(port)+'/api/hello');if(r.ok)return await r.json()}catch(e){}await sleep(200)}return null}

const A=startServer(P0);
const hello=await up(P0);
ok(!!hello&&hello.app==='nahhas-server','(١) السيرفر اشتغل على '+P0);
await sleep(300);
const ufile=path.join(DIR,'server-url.txt');
const ujson=path.join(DIR,'data','server-url.json');
ok(fs.existsSync(ufile)&&fs.readFileSync(ufile,'utf8').indexOf(':'+P0)>=0,'(١) server-url.txt اتكتب بالبورت الفعلي ('+P0+')');
ok(fs.existsSync(ujson)&&JSON.parse(fs.readFileSync(ujson,'utf8')).port===P0,'(١) data/server-url.json فيه البورت الفعلي');

/* (٢) نسخة تانية على نفس البورت */
const B=startServer(P0);
let codeB=null;await new Promise(r=>{B.ch.on('exit',c=>{codeB=c;r()});setTimeout(r,8000)});
const bOut=B.out();
ok(codeB===0,'(٢) النسخة التانية خرجت بنجاح (code='+codeB+') بدل ما تاخد بورت تاني');
ok(/شغال بالفعل|هستخدمه/.test(bOut),'(٢) وقالت إن البرنامج شغال بالفعل');
const stillA=await fetch(url(P0)+'/api/hello').then(r=>r.ok).catch(()=>false);
ok(stillA===true,'(٢) النسخة الأصلية لسه شغالة على نفس البورت');
try{B.ch.kill('SIGKILL')}catch(e){}

/* (٣) waitServer بيلاقي البورت من المدى */
const setup=require(path.join(DIR,'setup.js'));
const found=await setup.waitServer(P0-2,P0+10,6000);
ok(!!found&&found.port===P0,'(٣) waitServer لاقى السيرفر على '+P0+' من المدى');
const none=await setup.waitServer(P0+40,P0+42,2000);
ok(none===null,'(٣) waitServer بيرجع null لما مفيش سيرفر في المدى');
try{A.ch.kill('SIGKILL')}catch(e){}
await sleep(600);

/* (٤) 0.36.188q: بورت مشغول ببرنامج تاني → مفيش زحلقة، خروج بكود 3 ورسالة واضحة */
const blocker=net.createServer(()=>{});await new Promise(r=>blocker.listen(P0,'0.0.0.0',r));
const C=startServer(P0);
const cOut=await C.done();
ok(C.code()===3,'(٤) السيرفر خرج بكود 3 بدل ما ياخد بورت تاني ('+C.code()+')');
ok(/مشغول ببرنامج تاني|بورت غيره/.test(cOut),'(٤) وقال إن البورت مشغول ببرنامج تاني');
let slid=false;
for(let i=1;i<=3;i++){try{const r=await fetch(url(P0+i)+'/api/hello');if(r.ok)slid=true}catch(e){}}
ok(slid===false,'(٤) مفيش أي نسخة على البورتات اللي بعدها');
let errTxt='';
try{errTxt=fs.readFileSync(path.join(DIR,'data','last-error.txt'),'utf8')}catch(e){}
ok(/مشغول ببرنامج تاني/.test(errTxt),'(٤) الخطأ متسجل في data/last-error.txt');
try{blocker.close()}catch(e){}

console.log('\n===== فحص البورت 0.36.188: '+pass+' نجح · '+fail+' فشل =====');
process.exit(fail?1:0);
