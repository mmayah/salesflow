/* عقد العضوية والكارنيه — فحص حقيقي في المتصفح */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const SRC=path.join(ROOT,'server-nahhas');const PORT=5961+Math.floor(Math.random()*40);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mem-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});
/* نبدأ من قاعدة اختبار فيها مستخدمين (نفس ترتيب g22) */
fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const G22='/tmp/g22/data';
if(fs.existsSync(G22)){for(const f of fs.readdirSync(G22)){const s=path.join(G22,f);if(fs.statSync(s).isFile()&&/users|nahhas/.test(f))fs.copyFileSync(s,path.join(TMP,'data',f))}}
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const HITER=150000;const salt=crypto.randomBytes(8).toString('hex');
if(!fs.existsSync(path.join(TMP,'data','users.json')))
 fs.writeFileSync(path.join(TMP,'data','users.json'),JSON.stringify([{u:'admin1',name:'مدير',role:'admin',salt,
 hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages:[],acts:[]},created:Date.now()}]));
await sleep(1200);
const lg=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin1',p:'Test1234'})})).json();
const TOK=lg.token;
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,220)))};
const ctType={id:1,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,disExam:25,disSurg:10,disLab:20,disAsh:15,disRoom:15,disMeal:10,disPharm:5,items:[],caps:{Lab:4},active:1};
const sub={id:99000001,no:'CT-0001',name:'محمد أحمد',type:1,phone:'01000000000',count:1,start:'2027-01-01',end:'2027-12-31',status:'active',paid:6000,discUsed:0,used:[],company:0,patient:99000007,by:'مدير',created:'2027-01-01'};
const pat1={id:99000007,no:'1001',name:'محمد أحمد',phone:'01000000000',nid:'29001011234567',addr:'الشهداء — المنوفية',docs:[]};
const sv=await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+TOK},
 body:JSON.stringify({saveId:'m1',ops:{ctTypes:[ctType],subs:[sub],patients:[pat1]},del:{},newIds:{},meta:{}})});
console.log('  save:',sv.status,JSON.stringify(sv.body).slice(0,400));
ok(sv.status===200,'حفظ بيانات العضوية',sv.status);
const DBG=9433;const PROF=fs.mkdtempSync(path.join(os.tmpdir(),'nh-mem-prof-'));
const ch=spawn('google-chrome',['--headless=new','--remote-debugging-port='+DBG,'--user-data-dir='+PROF,'--no-first-run','--disable-gpu','--window-size=1400,1000','about:blank'],{stdio:'ignore'});
let list=null;for(let i=0;i<40;i++){try{list=await (await fetch('http://127.0.0.1:'+DBG+'/json/list')).json();if(list.find(x=>x.type==='page'))break}catch(e){}await sleep(300)}
const ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r));let id=0;const pend=new Map();const errs=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
 if(m.method==='Runtime.exceptionThrown'){const d=((m.params.exceptionDetails.exception||{}).description||'');if(!/ServiceWorker|sw\.js|storage/i.test(d))errs.push(d.slice(0,160))}});
const send=(mm,p={})=>new Promise(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:mm,params:p}))});
const ev=async ex=>{const r=await send('Runtime.evaluate',{expression:ex,returnByValue:true,awaitPromise:true});
 if(r.result&&r.result.exceptionDetails)return 'ERR '+((r.result.exceptionDetails.exception||{}).description||'').slice(0,200);
 return r.result&&r.result.result?r.result.result.value:null};
await send('Page.enable');await send('Runtime.enable');
await send('Page.navigate',{url:BASE+'/'});await sleep(2500);
await ev("localStorage.setItem('nh.tk','"+TOK+"');localStorage.setItem('nahhas.session',JSON.stringify({u:'admin1',t:Date.now()}));1");
await send('Page.navigate',{url:BASE+'/'});await sleep(3200);
const srvState=await ev("fetch('/api/state',{headers:{Authorization:'Bearer '+localStorage.getItem('nh_token')}}).then(r=>r.json()).then(j=>({subs:((j.state||j).subs||[]).length,types:((j.state||j).ctTypes||[]).length}))");
console.log('  api state:',JSON.stringify(srvState));
const st=await ev("(()=>{try{const s=store();return {subs:(s.subs||[]).length,types:(s.ctTypes||[]).length,qr:typeof qrcode}}catch(e){return 'ERR '+e.message}})()");
console.log('  state:',JSON.stringify(st));
ok(st&&st.subs>=1&&st.types>=1,'الحالة وصلت للمتصفح (مشترك + نوع)',JSON.stringify(st));
ok(st&&st.qr==='function','مولّد الـQR محمّل',JSON.stringify(st));
const no=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);return ctCardNoFor(s,m)})()");
ok(no==='MB-2027-0001','رقم العضوية = '+no,no);
const no2=await ev("(()=>{const s=store();const m={id:99,start:'2027-03-01',type:1,name:'تاني'};s.subs.push(m);const r=ctCardNoFor(s,m);s.subs.pop();return r})()");
ok(no2==='MB-2027-0002','التسلسل السنوي = '+no2,no2);
const body=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);m.snapshot=ctSnap(s,m);return ctContractBody(s,m)})()");
for(const [k,l] of [['بيانات العضو','قسم بيانات العضو'],['جدول الخصومات','جدول الخصومات'],['حد الاستخدام الشهري','حد الاستخدام'],
 ['الحالات المستثناة','الحالات المستثناة'],['إصدار الشروط رقم','إصدار الشروط'],['توقيع العضو','توقيع العضو'],['ختم المستشفى','ختم المستشفى'],['MB-2027-0001','رقم العضوية']])
 ok(String(body).includes(k),'العقد يحتوي: '+l,String(body).slice(0,200));
const card=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);return ctCardHTML(s,m,'front')})()");
ok(String(card).includes('<svg'),'الكارنيه فيه QR',String(card).slice(0,160));
ok(String(card).includes('MB-2027-0001'),'الكارنيه فيه رقم العضوية',String(card).slice(0,160));
const back=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);return ctCardHTML(s,m,'back')})()");
ok(String(back).includes('غير قابل للتحويل'),'ظهر الكارنيه فيه التنبيه',String(back).slice(0,160));
const snap=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);const before=ctSnapOf(s,m).disc.Exam;s.ctTypes[0].disExam=50;const after=ctSnapOf(s,m).disc.Exam;s.ctTypes[0].disExam=25;return {before,after}})()");
ok(snap&&snap.before===25&&snap.after===25,'العقد الموقّع محفوظ بنسبه وقت التوقيع',JSON.stringify(snap));
const nid=await ev("(()=>{const s=store(),m=s.subs.find(x=>+x.id===99000001);const b=ctContractBody(s,m);const i=b.indexOf('الرقم القومي');return b.slice(i,i+220)})()");
ok(String(nid).includes('29001011234567'),'خانة الرقم القومي بتاخد الرقم القومي من ملف المريض',String(nid).slice(0,200));
ok(!/الرقم القومي<\/td><td>010/.test(String(nid)),'خانة الرقم القومي مش بتاخد التليفون',String(nid).slice(0,200));
const css=fs.readFileSync(path.join(TMP,'public','style.css'),'utf8');
ok(/\.mcard\{[^}]*width:85\.6mm;height:54mm/.test(css),'مقاس الكارنيه 85.6×54 مم');
ok(errs.length===0,'مفيش أخطاء جافاسكريبت',errs.join(' | '));
const bad=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{ch.kill('SIGKILL')}catch(e){}
try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad.length?1:0);
