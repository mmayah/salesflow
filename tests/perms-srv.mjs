/* فحص الصلاحيات من السيرفر (مش من الشاشة) — 0.36.172
   بيعمل ٥ أدوار، وبيتأكد إن السيرفر بيرفض القراءة والكتابة والأفعال اللي بره صلاحية كل دور. */
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
const SRC='/tmp/repo/server-nahhas', DIR=fs.mkdtempSync(path.join(os.tmpdir(),'perms-')), PORT=Number(process.env.PERMPORT||8095), BASE='http://127.0.0.1:'+PORT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log((c?'✔ ':'✖ ')+m)};
for(const f of fs.readdirSync(SRC)){ if(!/\.(js|json)$/.test(f)&&!['public','client'].includes(f))continue; if(f==='build.mjs')continue; fs.cpSync(path.join(SRC,f),path.join(DIR,f),{recursive:true}) }
fs.mkdirSync(path.join(DIR,'data'),{recursive:true});
const srv=spawn(process.execPath,['server.js','--port='+PORT,'--no-open'],{cwd:DIR,stdio:'ignore'});
for(let i=0;i<80;i++){try{const r=await fetch(BASE+'/api/hello');if(r.ok)break}catch(e){}await sleep(200)}
const pbk=(p,s)=>crypto.pbkdf2Sync(String(p),String(s),150000,32,'sha256').toString('hex');
const mk=(u,name,role,pages,acts)=>({u,name,role,salt:u+'s',hash:pbk('Pass1234',u+'s'),perm:{pages,acts},created:new Date().toISOString()});
const users=[
 mk('admin','مدير','admin',[],[]),
 /* نفس تعريفات الأدوار الحقيقية في البرنامج */
 mk('recep','استقبال','reception',['today','chat','patients','queue','follow','board','er','orders','invoices'],['chatUse','patientEdit','invNew','collect','erIntake','orderAdd','chargeAdd','admit']),
 mk('doc','دكتور','doctor',['today','chat','patients','queue','inpatient','er','or','orders','pharmacy'],['chatUse','patientEdit','admit','erIntake','orBook','orderAdd','labVerify','noteAdd','orManage','rxNew','medEdit','chargeAdd','incEdit','reqNew']),
 mk('nurse','تمريض','nurse',['today','chat','patients','queue','inpatient','er','orders','stock'],['chatUse','patientEdit','orderAdd','issueDept','labDraw','vitalAdd','medGive','noteAdd','handover','custodyEdit','incEdit','reqNew']),
 mk('pharm','صيدلي','pharmacist',['today','chat','patients','stock','pharmacy','invoices'],['chatUse','stockEdit','rxNew','rxDispense','pharmReturn','countDo','custodyEdit','refund']),
];
await fetch(BASE+'/api/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({users:[users[0]]})});
const adminTok=(await (await fetch(BASE+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({u:'admin',p:'Pass1234'})})).json()).token;
const addU=await fetch(BASE+'/api/users',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminTok},body:JSON.stringify({users})});
if(addU.status!==200)console.log('!! إضافة المستخدمين: '+addU.status);
const api=async(p,body,tok)=>{const h={};if(tok)h.Authorization='Bearer '+tok;if(body)h['Content-Type']='application/json';
 const rr=await fetch(BASE+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});
 let j=null;try{j=await rr.json()}catch(e){} return {status:rr.status,body:j||{}}};
const uid=()=>crypto.randomBytes(8).toString('hex');
const save=(tok,ops,extra)=>api('/api/save',Object.assign({saveId:uid(),ops,del:{},newIds:{},meta:{},baseVersion:0},extra||{}),tok);

/* بذر بيانات أساسية */
await save(adminTok,{patients:[{id:1,name:'مريض',no:'1',rev:1}],items:[{id:1,name:'صنف',sell:10,buy:5,rev:1}],
 moves:[{id:1,item:1,type:'in',qty:50,date:'2026-12-17',why:'افتتاحي',rev:1}],
 invoices:[{id:1,no:'INV-2026-0001',patient:1,date:'2026-12-17',items:[{name:'كشف',price:100,qty:1}],paid:0,rev:1}]});

const toks={};for(const u of users){const rr=await api('/api/login',{u:u.u,p:'Pass1234'});toks[u.u]=rr.body.token}
ok(Object.values(toks).every(Boolean),'كل الأدوار سجلت دخول');

/* ١) القراءة: الحسابات والبنوك والمرتبات مش من حق الاستقبال */
const st=await api('/api/state',null,toks.recep);
const keys=Object.keys(st.body.state||{});
ok(st.status===200&&!keys.includes('payrolls')&&!keys.includes('banks'),'الاستقبال ما بيشوفش المرتبات/البنوك في /api/state (مفاتيح: '+keys.length+')');
const stAdm=await api('/api/state',null,adminTok);
ok(Object.keys(stAdm.body.state||{}).length>=keys.length,'المدير بيشوف كل حاجة ('+Object.keys(stAdm.body.state||{}).length+' مجموعة)');

/* ٢) الكتابة: الاستقبال يحاول يكتب في الحسابات */
let w=await save(toks.recep,{accounts:[{id:9001,code:'9999',name:'حساب مخترع',nature:'مدين',rev:1}]});
const accAfter=(await api('/api/state',null,adminTok)).body.state.accounts||[];
ok(w.status===403||w.status===200,'الاستقبال يكتب في الحسابات → الحالة '+w.status+(w.status===200?' (اتخطت)':''));
ok(!accAfter.some(a=>String(a.code)==='9999'),'الحساب المخترع ما اتسجلش في القاعدة');

/* ٣) فعل حساس: الاستقبال يعمل خصم على فاتورة (مش من صلاحياته) */
w=await save(toks.recep,{invoices:[{id:1,no:'INV-2026-0001',patient:1,date:'2026-12-17',items:[{name:'كشف',price:100,qty:1}],paid:0,disc:50,rev:2}]},{_update:true});
ok(w.status===403,'الاستقبال يعمل خصم → مرفوض من السيرفر ('+w.status+' — '+String(w.body.error||'').slice(0,50)+')');

/* ٤) التمريض يصرف مخزون (مش من صلاحياته) */
w=await save(toks.nurse,{moves:[{id:501,item:1,type:'out',qty:5,date:'2026-12-17',why:'تعديل مخزون يدوي',rev:1}]});
ok(w.status===403,'التمريض يعدّل مخزون يدوي (مش صرف قسم) → مرفوض ('+w.status+')');

/* ٥) الصيدلي يصرف روشتة/مرتجع — من صلاحياته */
w=await save(toks.pharm,{moves:[{id:502,item:1,type:'out',qty:2,date:'2026-12-17',why:'صرف روشتة',refKind:'dispense',rev:1}]});
ok(w.status===200,'الصيدلي يصرف مخزون → مسموح ('+w.status+')');

/* ٦) النسخة الاحتياطية للمدير بس */
const bk=await fetch(BASE+'/api/backup',{headers:{Authorization:'Bearer '+toks.recep}});
ok(bk.status===403,'الاستقبال يطلب نسخة احتياطية → مرفوض ('+bk.status+')');
const bkAdm=await fetch(BASE+'/api/backup',{headers:{Authorization:'Bearer '+adminTok}});
ok(bkAdm.status===200,'المدير يطلب نسخة احتياطية → مسموح ('+bkAdm.status+')');

/* ٧) سجل التدقيق: بيرفض للاستقبال وبيسمح للمدير، وفيه سطور الرفض */
const au=await api('/api/audit',null,toks.recep);
ok(au.status===403,'سجل تدقيق السيرفر للاستقبال → مرفوض ('+au.status+')');
const auAdm=await api('/api/audit',null,adminTok);
const kinds=(auAdm.body.rows||[]).map(x=>x.kind);
ok(auAdm.status===200&&kinds.includes('denyAct'),'سجل التدقيق فيه سطور الرفض (denyAct) — إجمالي '+(auAdm.body.rows||[]).length+' سطر');
ok(kinds.includes('login')&&kinds.includes('save'),'السجل فيه الدخول والحفظ كمان');

/* ٨) محاولة فتح شاشة مش من حقه بالرابط: الصفحة بتتحمّل لكن البيانات نفسها ممنوعة من السيرفر */
const stPh=await api('/api/state',null,toks.pharm);
ok(stPh.status===200&&!(Object.keys(stPh.body.state||{}).includes('payrolls')),'الصيدلي ما بيشوفش المرتبات في البيانات');

console.log('===== فحص الصلاحيات من السيرفر: '+(fails?fails+' فشل':'كله نجح')+' =====');
try{srv.kill('SIGKILL')}catch(e){}
process.exit(fails?1:0);
