/* اختبار ١٤ جهاز على السيرفر الحقيقي + انقطاع الشبكة — 0.36.171
   بيشغّل سيرفر حقيقي (server.js) على قاعدة فاضية، بيعمل ١٤ عميل بيحفظوا بنفس بروتوكول البرنامج،
   وبيتحقق من الأرقام في قاعدة السيرفر نفسها.
   أي تعارض أو فرق في الأرقام = فشل (exit 1). */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {spawn} from 'node:child_process';import {DatabaseSync} from 'node:sqlite';

const SRC='/tmp/repo/server-nahhas';
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'lan14-'));
const PORT=Number(process.env.LANPORT||8099);
const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const r2=n=>Math.round((+n||0)*100)/100;
let fails=0;const ok=(c,msg)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+msg)};

/* ---------- تجهيز فولدر السيرفر ---------- */
for(const f of fs.readdirSync(SRC)){
  if(!/\.(js|json|txt|cmd)$/.test(f)&&!['public','client'].includes(f))continue;
  if(f==='build.mjs')continue;
  const s=path.join(SRC,f),d=path.join(DIR,f);
  fs.cpSync(s,d,{recursive:true});
}
fs.mkdirSync(path.join(DIR,'data'),{recursive:true});

let srv=null;
function start(){ srv=spawn(process.execPath,['server.js','--port='+PORT,'--no-open'],{cwd:DIR,stdio:'ignore'}); }
async function waitUp(){ for(let i=0;i<80;i++){ try{const r=await fetch(BASE+'/api/hello');if(r.ok)return await r.json()}catch(e){} await sleep(250)} throw new Error('السيرفر مافتحش') }
function stop(){ try{srv.kill('SIGKILL')}catch(e){} }
async function waitDown(){ for(let i=0;i<40;i++){ try{await fetch(BASE+'/api/hello');await sleep(150)}catch(e){return true} } return false }

const pbk=(p,salt)=>crypto.pbkdf2Sync(String(p),String(salt),150000,32,'sha256').toString('hex');
const uid=()=>crypto.randomBytes(8).toString('hex');
async function api(p,body,tok){ const h={};if(tok)h['Authorization']='Bearer '+tok;if(body)h['Content-Type']='application/json';
  const r=await fetch(BASE+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});
  let j=null;try{j=await r.json()}catch(e){} return {status:r.status,body:j||{}} }
function payload(ops,extra){ const b={saveId:uid(),ops:ops||{},del:{},newIds:{},meta:{},baseVersion:0};
  for(const c in b.ops) if(!(extra&&extra._update)) b.newIds[c]=b.ops[c].map(x=>x.id);
  const ex=Object.assign({},extra||{}); delete ex._update; Object.assign(b,ex);
  /* أرقام المستندات من السيرفر — نفس اللي net.js بيعمله */
  const want=[]; for(const c in b.ops) b.ops[c].forEach(r=>{ if(r&&r._wn&&!r.no) want.push({coll:c,id:+r.id,code:String(r._wn),date:String(r.date||'')}) });
  if(want.length) b.wantNos=want;
  return b }

const TODAY=new Date().toISOString().slice(0,10);
const out={};

try{
start();await waitUp();
/* ---------- حساب المدير ---------- */
const salt=uid(),hash=pbk('Test1234',salt);
let r=await api('/api/users',{users:[{u:'admin',name:'مدير الاختبار',role:'admin',salt,hash,perm:{pages:[],acts:[]},created:new Date().toISOString()}]});
ok(r.status===200,'إنشاء حساب المدير: '+r.status);
r=await api('/api/login',{u:'admin',p:'Test1234'});
ok(r.status===200&&r.body.token,'الدخول: '+(r.body.token?'توكن اتاخد':'فشل'));
const TOK=r.body.token;

/* ---------- بذر بيانات ---------- */
r=await api('/api/save',payload({
  clinics:[{id:1,name:'باطنة',rev:1}],
  doctors:[{id:1,name:'د. كريم فؤاد',rev:1}],
  patients:[{id:1,name:'مريض أ',no:'1',rev:1},{id:2,name:'مريض ب',no:'2',rev:1}],
  items:[{id:1,name:'أمبول محلول',sell:10,buy:5,rev:1}],
  moves:[{id:1,item:1,type:'in',qty:10,date:TODAY,why:'رصيد افتتاحي',rev:1}]
}),TOK);
ok(r.status===200,'بذر البيانات: '+r.status);

const DB=path.join(DIR,'data','nahhas.db');
const dbq=(sql,args=[])=>{ const d=new DatabaseSync(DB,{readOnly:true}); try{ return d.prepare(sql).all(...args) } finally{ d.close() } };
const rows=coll=>dbq("SELECT json FROM rec WHERE coll=?",[coll]).map(x=>JSON.parse(x.json));
const stock=()=>r2(rows('moves').filter(m=>+m.item===1).reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0));

/* ---------- سيناريو ١: ٤ أجهزة تحجز نفس الدكتور في نفس الثانية ---------- */
const slot={doctor:1,date:'2026-12-17',time:'10:00',status:'waiting',patient:1,clinic:1};
const res1=await Promise.all([0,1,2,3].map(i=>api('/api/save',payload({appts:[Object.assign({},slot,{id:101+i,no:String(i+1),rev:1})]}),TOK)));
const apptRows=rows('appts').filter(a=>+a.doctor===1&&a.date==='2026-12-17'&&String(a.time).slice(0,5)==='10:00');
out.s1={saved:res1.filter(x=>x.status===200).length,rejected:res1.filter(x=>x.status===409&&x.body.guard==='appt').length,slotRows:apptRows.length};
ok(out.s1.slotRows===1,'سيناريو ١ — ٤ حجوزات في نفس الثانية: اتسجل '+out.s1.slotRows+' (المطلوب ١) · نجح '+out.s1.saved+' · اترفض '+out.s1.rejected);
ok(out.s1.rejected===3,'سيناريو ١ — ٣ رفضوا برسالة «الدكتور محجوز»');

/* ---------- سيناريو ٢: فاتورتين لنفس المريض في نفس الثانية ---------- */
const inv=p=>({patient:1,date:TODAY,items:[{name:'كشف باطنة',price:250,qty:1}],disc:0,paid:0,vat:0,_wn:'INV',rev:1});
const res2=await Promise.all([0,1].map(i=>api('/api/save',payload({invoices:[Object.assign(inv(),{id:201+i})]}),TOK)));
const invRows=rows('invoices');
out.s2={saved:res2.filter(x=>x.status===200).length,nos:invRows.map(v=>v.no).sort(),total:r2(invRows.reduce((t,v)=>t+250,0))};
ok(out.s2.saved===2,'سيناريو ٢ — فاتورتين في نفس الثانية: اتسجلوا '+out.s2.saved);
ok(new Set(out.s2.nos).size===out.s2.nos.length&&out.s2.nos.every(n=>/^INV-\d{4}-\d{4}$/.test(n)),'سيناريو ٢ — رقمين مختلفين من السيرفر: '+out.s2.nos.join(' · '));

/* ---------- سيناريو ٣: صرف مخزون من جهازين (رصيد ١٠) ---------- */
const res3=await Promise.all([0,1].map(i=>api('/api/save',payload({moves:[{id:301+i,item:1,type:'out',qty:6,date:TODAY,why:'صرف اختبار',rev:1}]}),TOK)));
out.s3={saved:res3.filter(x=>x.status===200).length,rejected:res3.filter(x=>x.status===409&&x.body.guard==='stock').length,stock:stock(),msg:(res3.find(x=>x.status===409)||{}).body&&res3.find(x=>x.status===409).body.error};
ok(out.s3.saved===1&&out.s3.rejected===1,'سيناريو ٣ — صرف ٦+٦ من رصيد ١٠: نجح '+out.s3.saved+' واترفض '+out.s3.rejected);
ok(out.s3.stock===4,'سيناريو ٣ — الرصيد النهائي '+out.s3.stock+' (المطلوب ٤ مش سالب)');
ok(/الرصيد ما يكفيش/.test(String(out.s3.msg||'')),'سيناريو ٣ — رسالة الرفض: '+String(out.s3.msg||'').slice(0,60));

/* ---------- سيناريو ٤: جهازين يعدّلوا نفس الفاتورة (تعارض مالي) ---------- */
const invId=invRows[0].id;
const base=rows('invoices').find(v=>+v.id===+invId);
const a4=await api('/api/save',payload({invoices:[Object.assign({},base,{paid:100,rev:(+base.rev||1)+1})]},{_update:true}),TOK);
const b4=await api('/api/save',payload({invoices:[Object.assign({},base,{paid:50,rev:(+base.rev||1)+1})]},{_update:true}),TOK);
out.s4={first:a4.status,second:b4.status,hard:(b4.body||{}).hard,firstErr:(a4.body||{}).error,secondErr:(b4.body||{}).error,paidNow:rows('invoices').find(v=>+v.id===+invId).paid};
ok(out.s4.first===200&&out.s4.second===409&&out.s4.hard===true,'سيناريو ٤ — تعديل نفس الفاتورة من جهازين: الأول '+out.s4.first+' والتاني '+out.s4.second+' (تعارض مالي مرفوض بالكامل)');
ok(out.s4.paidNow===100,'سيناريو ٤ — القيمة اللي اتسجلت '+out.s4.paidNow+' (المطلوب ١٠٠ — مفيش دمج)');

/* ---------- سيناريو ٥: ١٤ جهاز × ١٠ حركات في وقت واحد ---------- */
const burst=[];for(let d=0;d<14;d++){ for(let k=0;k<10;k++){ burst.push(api('/api/save',payload({patients:[{id:1000+d*10+k,name:'مريض '+(d+1)+'-'+(k+1),no:String(1000+d*10+k),rev:1}]}),TOK)) } }
const res5=await Promise.all(burst);
const saved5=res5.filter(x=>x.status===200).length;
out.s5={requests:burst.length,saved:saved5,failed:res5.filter(x=>x.status!==200).length,patients:rows('patients').length,uniqueIds:new Set(rows('patients').map(p=>+p.id)).size};
ok(out.s5.saved===140,'سيناريو ٥ — ١٤ جهاز × ١٠ حركات: اتسجل '+out.s5.saved+'/'+out.s5.requests);
ok(out.s5.patients===142,'سيناريو ٥ — عدد المرضى في القاعدة '+out.s5.patients+' (٢ أساسي + ١٤٠)');

/* ---------- انقطاع الشبكة: إيقاف السيرفر ثم إعادة المحاولة بنفس الحفظة ---------- */
const p1=payload({patients:[{id:5001,name:'مريض انقطاع',no:'5001',rev:1}]});
stop();await waitDown();
let failedWhileDown=false;try{const rr=await fetch(BASE+'/api/save',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+TOK},body:JSON.stringify(p1)});failedWhileDown=!rr.ok}catch(e){failedWhileDown=true}
ok(failedWhileDown,'انقطاع — الحفظة فشلت والسيرفر واقف (زي ما الجهاز بيعمل)');
start();await waitUp();
const retry1=await api('/api/save',p1,TOK);
const retry2=await api('/api/save',p1,TOK);
const dupCount=rows('patients').filter(p=>+p.id===5001).length;
out.net={retry1:retry1.status,retry2:retry2.status,dup:!!(retry2.body&&retry2.body.dup),rows:dupCount};
ok(retry1.status===200&&dupCount===1,'انقطاع — بعد رجوع السيرفر الحفظة اتقبلت مرة واحدة (صفوف '+dupCount+')');
ok(retry2.status===200&&out.net.dup===true,'انقطاع — نفس الحفظة تاني بترجع «محفوظة» مش بتتكرر (dup='+out.net.dup+')');

/* ---------- حالة نهائية ---------- */
out.final={patients:rows('patients').length,invoices:rows('invoices').length,appts:rows('appts').length,moves:rows('moves').length,stock:stock(),version:(await api('/api/hello')).body.ver};
console.log('\n--- الأرقام ---');
console.log(JSON.stringify(out,null,1));
}catch(e){ console.log('✖ خطأ في التشغيل: '+(e&&e.stack||e)); fails++ }
finally{ stop() }

console.log('\n===== اختبار ١٤ جهاز وانقطاع الشبكة: '+(fails?fails+' فشل':'كله نجح')+' =====');
process.exit(fails?1:0);
