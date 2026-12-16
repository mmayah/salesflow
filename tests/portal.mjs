/* بوابة المريض — فحص حقيقي على السيرفر */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas';const PORT=5981+Math.floor(Math.random()*30);const BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nh-portal-'));
for(const f of fs.readdirSync(SRC)){if(['data','dist','node_modules','public'].includes(f))continue;
 const s=path.join(SRC,f),d=path.join(TMP,f);if(fs.statSync(s).isDirectory())fs.cpSync(s,d,{recursive:true});else fs.copyFileSync(s,d)}
fs.cpSync(path.join(SRC,'public'),path.join(TMP,'public'),{recursive:true});fs.mkdirSync(path.join(TMP,'data'),{recursive:true});
for(const f of fs.readdirSync('/tmp/g22/data')){const s=path.join('/tmp/g22/data',f);if(fs.statSync(s).isFile()&&/users|nahhas/.test(f))fs.copyFileSync(s,path.join(TMP,'data',f))}
const srv=spawn('node',['server.js','--port='+PORT,'--no-open'],{cwd:TMP,stdio:'ignore'});
for(let i=0;i<60;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(400)}
const lg=await (await fetch(BASE+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({u:'admin1',p:'Test1234'})})).json();
const TOK=lg.token;const rows=[];const ok=(c,l,x)=>{rows.push({l,ok:c});console.log((c?'✔':'✖')+' '+l+(c?'':'  ← '+String(x||'').slice(0,200)))};
const PID=880001, PNO='7001', NID='28501011234567', PH='01112223344';
const pat={id:PID,no:PNO,name:'سعاد محمود',phone:PH,nid:NID,docs:[]};
const inv1={id:880011,no:'9001',patient:PID,date:'2026-12-01',total:500,items:[{name:'كشف',price:500,qty:1}],rev:0};
const inv2={id:880012,no:'9002',patient:PID,date:'2026-12-05',total:300,items:[{name:'تحاليل',price:300,qty:1}],rev:0};
const pay1={id:880021,invoice:880011,amt:500,date:'2026-12-01',rev:0};
const invOther={id:880013,no:'9003',patient:990099,date:'2026-12-06',total:999,items:[],rev:0};
const appt={id:880031,patient:PID,date:'2027-01-10',at:'10:30',doctor:'د. أحمد',clinic:'باطنة',status:'مؤكد'};
const sub={id:880041,patient:PID,type:1,name:'سعاد محمود',cardNo:'MB-2027-0009',start:'2027-01-01',end:'2027-12-31',status:'active'};
const sv=await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+TOK},
 body:JSON.stringify({saveId:'p1',ops:{patients:[pat],invoices:[inv1,inv2,invOther],pays:[pay1],appts:[appt],subs:[sub],ctTypes:[{id:1,name:'عضوية ذهبية',kind:'فردي',price:6000,months:12,items:[],active:1}]},del:{},newIds:{},meta:{}})});
ok(sv.status===200,'تجهيز بيانات المريض',sv.status);
const pl=(body)=>fetch(BASE+'/api/portal/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(async r=>({s:r.status,b:await r.json()}));
const wrong=await pl({id:NID,code:'9999'});
ok(wrong.s===401,'رقم ملف غلط → 401',wrong.s);
const wrong2=await pl({id:'01000000000',code:PNO});
ok(wrong2.s===401,'رقم غير موجود → 401',wrong2.s);
const good=await pl({id:NID,code:PNO});
ok(good.s===200&&good.b.ok,'دخول بالرقم القومي + رقم الملف',good.s+' '+JSON.stringify(good.b).slice(0,120));
const good2=await pl({id:PH,code:PNO});
ok(good2.s===200,'دخول بالتليفون + رقم الملف',good2.s);
const T=good.b.token;
const d=await (await fetch(BASE+'/api/portal/data?t='+T)).json();
ok(d.ok===true,'قراءة بيانات البوابة',JSON.stringify(d).slice(0,120));
ok(d.patient&&d.patient.name==='سعاد محمود','اسم المريض صح',JSON.stringify(d.patient));
ok(d.invoices.length===2,'فواتير المريض بس (2)',JSON.stringify(d.invoices.map(x=>x.no)));
ok(!d.invoices.some(v=>v.no==='9003'),'فاتورة مريض تاني مش ظاهرة',JSON.stringify(d.invoices));
ok(d.due===300,'المستحق = 300',d.due);
ok(d.invoices.find(v=>v.no==='9001').status==='مدفوعة','الفاتورة المدفوعة حالتها مدفوعة',JSON.stringify(d.invoices[0]));
ok(d.appts.length===1&&d.appts[0].doctor==='د. أحمد','المواعيد ظاهرة',JSON.stringify(d.appts));
ok(d.subs.length===1&&d.subs[0].cardNo==='MB-2027-0009','العضوية ظاهرة برقمها',JSON.stringify(d.subs));
/* تلاعب: رقم قومي لمريض ورقم ملف لمريض تاني */
const pat2={id:880002,no:'7002',name:'مريض تاني',phone:'01000000099',nid:'28501019999999',docs:[]};
await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+TOK},body:JSON.stringify({saveId:'p2',ops:{patients:[pat2]},del:{},newIds:{},meta:{}})});
const mix=await pl({id:NID,code:'7002'});
ok(mix.s===401,'رقم قومي لمريض + رقم ملف مريض تاني → 401',mix.s);
const mix2=await pl({id:'28501019999999',code:PNO});
ok(mix2.s===401,'رقم ملف لمريض + رقم قومي لمريض تاني → 401',mix2.s);
/* محاولات متكررة */
let codes=[];for(let i=0;i<20;i++){const r=await pl({id:'9999999999',code:'1'});codes.push(r.s)}
ok(codes.indexOf(429)>=0,'بعد محاولات كتير → 429',codes.join(','));
const bad=await fetch(BASE+'/api/portal/data?t=xxxx');
ok(bad.status===401,'توكن غلط → 401',bad.status);
/* مفيش أي مسار كتابة في البوابة */
const w=await fetch(BASE+'/api/save',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+T},body:JSON.stringify({saveId:'x',ops:{},del:{},newIds:{},meta:{}})});
ok(w.status!==200,'توكن البوابة مش بيسمح بالحفظ',w.status);
/* من عنوان الشبكة المحلية مش localhost */
let lanIp='';for(const [n,addrs] of Object.entries(os.networkInterfaces()))for(const a of addrs||[]){if(a.family==='IPv4'&&!a.internal)lanIp=a.address}
if(lanIp){const lr=await fetch('http://'+lanIp+':'+PORT+'/portal.html');const lt=await lr.text();
 ok(lr.status===200&&lt.indexOf('بوابة المريض')>0,'البوابة بتفتح من عنوان الشبكة '+lanIp,lr.status);
 const lj=await fetch('http://'+lanIp+':'+PORT+'/api/portal/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:NID,code:PNO})});
 ok(lj.status===200,'الدخول شغال من الشبكة المحلية',lj.status)}else{ok(false,'مفيش عنوان شبكة محلية للاختبار','')}
const html=await (await fetch(BASE+'/portal.html')).text();
ok(html.indexOf('بوابة المريض')>0,'صفحة البوابة متاحة على السيرفر');
const bad2=rows.filter(x=>!x.ok);
console.log('\n===== '+(rows.length-bad2.length)+'/'+rows.length+' مطابق =====');
try{srv.kill('SIGKILL')}catch(e){}try{fs.rmSync(TMP,{recursive:true,force:true})}catch(e){}
process.exit(bad2.length?1:0);
