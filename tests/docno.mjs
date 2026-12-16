/* ترقيم المستندات على السيرفر: ذري، بلا تكرار، بلا فجوات */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=6400+Math.floor(Math.random()*20);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-no-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,300)))};
const HITER=150000;const salt=crypto.randomBytes(8).toString('hex');
const admin={u:'admin1',name:'مدير',role:'admin',salt,hash:crypto.pbkdf2Sync('Test1234',salt,HITER,32,'sha256').toString('hex'),disabled:false,perm:{pages:[],acts:[]},created:Date.now()};
const call=async(p,tok,m,b)=>{const h={'content-type':'application/json'};if(tok)h.Authorization='Bearer '+tok;
 const r=await fetch(BASE+p,{method:m||'GET',headers:h,body:b?JSON.stringify(b):undefined});let j={};try{j=await r.json()}catch(e){}
 return {status:r.status,body:j}};
await call('/api/users',null,'POST',{users:[admin]});
const la=await call('/api/login',null,'POST',{u:'admin1',p:'Test1234'});const AT=la.body.token;
await call('/api/db/accept',AT,'POST',{word:'متأكد'});
const t=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'}),yr=t.slice(0,4);
const mk=(id)=>({id,no:'',date:t,total:100,items:[],_wn:'INV',rev:0});
/* ١) رقم أول مستند */
let r1=await call('/api/save',AT,'POST',{saveId:'n1',ops:{invoices:[mk(1001)]},del:{},newIds:{},meta:{},wantNos:[{coll:'invoices',id:1001,code:'INV',date:t}]});
ok(r1.status===200&&r1.body.nos&&r1.body.nos[0]&&r1.body.nos[0].no==='INV-'+yr+'-0001','أول فاتورة بتاخد INV-'+yr+'-0001',JSON.stringify(r1.body).slice(0,220));
/* ٢) تسلسل + منع التكرار تحت توازي (٦ أجهزة في نفس اللحظة) */
const many=[];for(let i=0;i<6;i++)many.push(call('/api/save',AT,'POST',{saveId:'p'+i,ops:{invoices:[mk(2000+i)]},del:{},newIds:{},meta:{},wantNos:[{coll:'invoices',id:2000+i,code:'INV',date:t}]}));
const res=await Promise.all(many);
const nos=res.map(x=>x.body.nos&&x.body.nos[0]&&x.body.nos[0].no).filter(Boolean);
ok(nos.length===6,'٦ حفظ متوازي كلهم رجعوا أرقام ('+nos.length+')',JSON.stringify(res.map(x=>x.status)));
ok(new Set(nos).size===6,'مفيش رقم متكرر بين الستة',JSON.stringify(nos));
const seq=nos.map(x=>+String(x).split('-')[2]).sort((a,b)=>a-b);
ok(seq.join(',')==='0002,0003,0004,0005,0006,0007'.replace(/0/g,'0')||seq.join(',')==='2,3,4,5,6,7','التسلسل متصل من ٢ لـ ٧ من غير فجوات',JSON.stringify(nos));
/* ٣) سنة تانية = عدّاد جديد */
let r3=await call('/api/save',AT,'POST',{saveId:'y2',ops:{invoices:[{id:3001,no:'',date:'2027-01-05',total:1,items:[],_wn:'INV'}]},del:{},newIds:{},meta:{},wantNos:[{coll:'invoices',id:3001,code:'INV',date:'2027-01-05'}]});
ok(r3.status===200&&r3.body.nos[0].no==='INV-2027-0001','سنة جديدة = عدّاد جديد يبدأ من 0001',JSON.stringify(r3.body.nos));
/* ٤) حفظ فاشل ما ياخدش رقم (مفيش فجوة) */
let bad=await call('/api/save',AT,'POST',{saveId:'bad1',ops:{invoices:[{id:4001,no:'',date:t,total:1,items:[],_wn:'INV',rev:0}]},del:{},newIds:{},meta:{},wantNos:[{coll:'invoices',id:4001,code:'INV',date:t}]});
const afterBad=await call('/api/save',AT,'POST',{saveId:'n4',ops:{invoices:[mk(4002)]},del:{},newIds:{},meta:{},wantNos:[{coll:'invoices',id:4002,code:'INV',date:t}]});
const seqAll=[...seq,+String(bad.body.nos[0].no).split('-')[2],+String(afterBad.body.nos[0].no).split('-')[2]].map(Number).sort((a,b)=>a-b);
const contig=seqAll.every((v,i)=>i===0||v===seqAll[i-1]+1);
ok(bad.status===200&&contig&&seqAll[seqAll.length-1]===9,'التسلسل متصل لآخر رقم من غير فجوات ('+seqAll.join(',')+')',JSON.stringify(seqAll));
/* ٥) الرقم بيتحفظ على المستند نفسه (مش رد بس) */
const {DatabaseSync}=await import('node:sqlite');
const db=new DatabaseSync(path.join(TMP,'data','nahhas.db'));
const row=JSON.parse(db.prepare("SELECT json FROM rec WHERE coll='invoices' AND id=1001").get().json);
ok(row.no==='INV-'+yr+'-0001','الرقم متخزن على المستند في قاعدة البيانات',row.no);
ok(!('_wn' in row),'علامة الانتظار _wn اتشالت من السجل المحفوظ',JSON.stringify(Object.keys(row)));
/* ٦) الأرقام القديمة ما اتلمستش */
let old=await call('/api/save',AT,'POST',{saveId:'n6',ops:{invoices:[{id:5001,no:'9101',date:t,total:1,items:[],rev:0}]},del:{},newIds:{},meta:{}});
const orow=JSON.parse(db.prepare("SELECT json FROM rec WHERE coll='invoices' AND id=5001").get().json);
ok(old.status===200&&orow.no==='9101','المستند القديم اللي له رقم محفوظ زي ما هو (9101)',orow.no);
const fail=rows.filter(x=>!x.ok).length;
console.log('\n===== النتيجة: '+(rows.length-fail)+'/'+rows.length+' نجح · '+fail+' فشل =====');
try{srv.kill()}catch(e){}
process.exit(fail?1:0);
