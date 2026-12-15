/* مستشفى النحاس التخصصي — نظام إدارة (المرحلة الأولى: المرضى + العيادات + الفواتير والخزنة + المخزون + التقارير)
   نفس أسلوب برامج المستخدم التانية: يشتغل أوفلاين، بيانات على الجهاز، ومستخدمين وصلاحيات محلية. */
const KEY='nahhas.v1';
const APP_VER='0.36.119';
const APP_BUILD='2026-12-14';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>{x=Math.round((+x||0)*100)/100;return x.toLocaleString('en-US',{maximumFractionDigits:2})};
const r2=x=>Math.round((+x||0)*100)/100;
const pad2=x=>String(x).padStart(2,'0');
const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};
const NOWT=()=>{const d=new Date();return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const localDayISO=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
/* 0.36.91: تاريخ ناقص/غلط ما يعملش شهر «undefined» في التقارير */
const mkey=d=>{const v=String(d==null?'':d);return /^\d{4}-\d{2}/.test(v)?v.slice(0,7):''};
const MONARR=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const mname=k=>MONTHS[+String(k).slice(5,7)-1]+' '+String(k).slice(0,4);
const age=bd=>{if(!bd)return '';const b=new Date(bd);if(isNaN(b))return '';const n=new Date();
 let a=n.getFullYear()-b.getFullYear();const m=n.getMonth()-b.getMonth();if(m<0||(m===0&&n.getDate()<b.getDate()))a--;return a>=0?a:''};

/* ===== 0.26.0: قوائم منسدلة قابلة للبحث (datalist) ===== */
function emptyAdd(txt,label,route,act){const ok=!act||canAct(act);
 return '<p class=hint>'+esc(txt)+(ok?' <button class="add sm" onclick="go(\''+route+'\')">➕ '+esc(label)+'</button>':'')+'</p>'}
function dlOpts(vals){return (vals||[]).filter((v,i,a)=>v&&a.indexOf(v)===i).map(v=>'<option value="'+esc(v)+'">').join('')}
const UNITS=['علبة','شريط','أمبول','زجاجة','كيس','أنبوبة','كرتونة','عبوة','قرص','مل','لتر','حقنة'];
const ITEMCATS=['مضاد حيوي','مسكن','خافض حرارة','فيتامين','محلول','مستلزم طبي','تحاليل','أشعة','ضمادات','تطعيمات'];
/* ===== تفقيط المبلغ بالحروف ===== */
const ONES=['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة','عشرة','أحد عشر','اثنا عشر','ثلاثة عشر','أربعة عشر','خمسة عشر','ستة عشر','سبعة عشر','ثمانية عشر','تسعة عشر'];
const TENS=['','','عشرون','ثلاثون','أربعون','خمسون','ستون','سبعون','ثمانون','تسعون'];
const HUND=['','مائة','مائتان','ثلاثمائة','أربعمائة','خمسمائة','ستمائة','سبعمائة','ثمانمائة','تسعمائة'];
function w999(n){const p=[];const h=Math.floor(n/100),r=n%100;if(h)p.push(HUND[h]);
 if(r){if(r<20)p.push(ONES[r]);else{const u=r%10,t=Math.floor(r/10);p.push(u?ONES[u]+' و'+TENS[t]:TENS[t])}}
 return p.join(' و')}
function grp(k,one,two,pl){if(k===1)return one;if(k===2)return two;if(k<=10)return w999(k)+' '+pl;return w999(k).replace(/مائتان$/,'مائتا')+' '+one}
function wordsInt(n){if(n===0)return 'صفر';const p=[];
 const m=Math.floor(n/1e6),th=Math.floor((n%1e6)/1000),r=n%1000;
 if(m)p.push(grp(m,'مليون','مليونان','ملايين'));
 if(th)p.push(grp(th,'ألف','ألفان','آلاف'));
 if(r)p.push(w999(r));return p.join(' و')}
/* 0.36.83: صياغة عربية صح — جنيه واحد · جنيهان · جنيهات · جنيهاً · قرش/قرشان/قروش/قرشاً */
function tafMoney(n,one,two,pl,acc){
 if(n===1)return one+' واحد';
 if(n===2)return two;
 const w=wordsInt(n),last=String(w).split(' و').pop();
 /* المضاف للمئات والآلاف: مائتا جنيه · ألف جنيه · ألفا جنيه */
 if(/(مائة|مائتان|ألف|ألفان|مليون|مليونان)$/.test(last)){
  const c=w.replace(/مائتان$/,'مائتا').replace(/ألفان$/,'ألفا').replace(/مليونان$/,'مليونا');
  return c+' '+one}
 if(n>=3&&n<=10)return w+' '+pl;
 return w+' '+acc}
function tafqeet(v){v=r2(v);const i=Math.floor(v),f=Math.round((v-i)*100);
 let t='';
 if(i>0)t=tafMoney(i,'جنيه','جنيهان','جنيهات','جنيهاً');
 if(f>0)t+=(t?' و':'')+tafMoney(f,'قرش','قرشان','قروش','قرشاً');
 if(!t)t='صفر جنيه';
 return 'فقط '+t+' لا غير'}

/* ===== المحافظات والمراكز ===== */
const GOVS=[['المنوفية',['الشهداء','شبين الكوم','تلا','قويسنا','بركة السبع','منوف','أشمون','الباجور','السادات','سرس الليان']],
 ['الغربية',['طنطا','المحلة الكبرى','كفر الزيات','زفتى','السنطة','قطور','بسيون','سمنود']],
 ['القليوبية',['بنها','قليوب','القناطر الخيرية','الخانكة','كفر شكر','طوخ','شبين القناطر','شبرا الخيمة']],
 ['الجيزة',['الجيزة','أوسيم','كرداسة','أبو النمرس','البدرشين','العياط','الصف','أطفيح','الواحات البحرية']],
 ['القاهرة',['مدينة نصر','المعادي','حلوان','مصر الجديدة','شبرا','الزيتون','عين شمس','المطرية']],
 ['الإسكندرية',['المنتزه','شرق','وسط','غرب','العجمي','برج العرب','العامرية']]];
function govsInit(){return GOVS.map(g=>({name:g[0],centers:g[1].slice()}))}
const NZ=t=>String(t||'').trim().replace(/[أإآ]/g,'ا').replace(/[يى]/g,'ي').replace(/[ةه]/g,'ه');

/* ===== الحالة والبيانات ===== */
function emptyState(){return{
 _id:{},
 cfg:{name:'مستشفى النحاس التخصصي',address:'الشهداء، المنوفية — شارع المركز الصحي، بجوار الإدارة الصحية',
  phone:'01023909945',landline:'',cr:'',tax:'',footer:'شكراً لثقتكم في مستشفى النحاس التخصصي',invno:1,fileno:1,
  ui:{font:'cairo',size:100,theme:'nahhas',dark:false,density:'comfort'}},
 govs:govsInit(),
 clinics:[{id:1,name:'عيادة الباطنة'},{id:2,name:'عيادة الأطفال'},{id:3,name:'عيادة الجراحة'},{id:4,name:'عيادة النساء والتوليد'},{id:5,name:'عيادة الأسنان'}],
 doctors:[],
 services:[{id:1,name:'كشف عيادة',price:0,cat:'عيادات'},{id:2,name:'استشارة',price:0,cat:'عيادات'},{id:3,name:'حقن',price:0,cat:'خدمات'},{id:4,name:'غيار جروح',price:0,cat:'خدمات'},{id:5,name:'أشعة عادية',price:0,cat:'أشعة'},{id:6,name:'تحليل دم',price:0,cat:'تحاليل'}],
 departments:[{id:1,name:'القسم الداخلي'},{id:2,name:'العناية المركزة'}],
 costCenters:[{id:1,name:'العيادات',kind:'إيراد'},{id:2,name:'القسم الداخلي',kind:'إيراد'},{id:3,name:'العناية المركزة',kind:'إيراد'},
  {id:4,name:'غرفة العمليات',kind:'إيراد'},{id:5,name:'الطوارئ',kind:'إيراد'},{id:6,name:'المعمل',kind:'إيراد'},
  {id:7,name:'الأشعة',kind:'إيراد'},{id:8,name:'الصيدلية',kind:'إيراد'},{id:9,name:'الإدارة',kind:'إدارة'},
  {id:10,name:'المشتريات والمخازن',kind:'خدمات'},{id:11,name:'الصيانة والنظافة',kind:'خدمات'}],
 expCats:[{id:1,name:'مرتبات وأجور',fixed:true},{id:2,name:'مستلزمات طبية',fixed:false},{id:3,name:'أدوية',fixed:false},
  {id:4,name:'كهرباء ومياه',fixed:true},{id:5,name:'إيجار',fixed:true},{id:6,name:'صيانة',fixed:false},
  {id:7,name:'نقل وانتقالات',fixed:false},{id:8,name:'مصاريف إدارية',fixed:true},{id:9,name:'أخرى',fixed:false}],
 ors:[{id:1,name:'غرفة عمليات 1'}],
 beds:[{id:1,dept:1,name:'101-أ'},{id:2,dept:1,name:'101-ب'},{id:3,dept:1,name:'102-أ'},{id:4,dept:1,name:'102-ب'},
  {id:5,dept:2,name:'ICU-1'},{id:6,dept:2,name:'ICU-2'}],
 patients:[],appts:[],invoices:[],pays:[],items:[],moves:[],expenses:[],closings:[],admissions:[],er:[],surgeries:[],orders:[],suppliers:[],purchases:[],poRecvs:[],rfqs:[],rfqQuotes:[],preqs:[],supPays:[],employees:[],att:[],payrolls:[],payers:[],compPays:[],advances:[],accounts:ACC_SEED(),banks:[{id:1,name:'الخزينة الرئيسية',kind:'cash',opening:0,active:1}],jrnl:[],labTests:[],claims:[],counts:[],custody:[],refunds:[],prepays:[],charges:[],allergies:[],medHist:[],dxs:[],plans:[],consents:[],incidents:[],_del:{}}}
const ARR=['patients','appts','invoices','pays','items','moves','expenses','closings','clinics','doctors','services','govs','departments','ors','beds','admissions','er','surgeries','orders','suppliers','purchases','poRecvs','rfqs','rfqQuotes','preqs','supPays','employees','att','payrolls','payers','compPays','advances','accounts','banks','jrnl','labTests','claims','rxs','returns','leaves','ot','pen','units','empDocs','audit','costCenters','expCats','counts','custody','refunds','insPays','apprReq','prepays','assets','disposals','locations','honor','petty','pettyTx','quality','shiftAssign','shiftSwap','attPunch','auths','charges','allergies','medHist','dxs','plans','consents','incidents','chatGroups','msgs','instrs','mktItems','mktTasks','ctTypes','subs','mealTpl','meals','soap'];
/* 0.7.5: updated_at + حذف منطقي. الصفوف المحذوفة بتتشال من الذاكرة وبتتحفظ في s._del
   لأجل تتزامن مع السيرفر وترجع بالاستعادة، بدون ما تظهر في أي شاشة. */
const SNAP={};
function _rowJ(r){const o={};for(const k in r)if(k!=='updated_at')o[k]=r[k];return JSON.stringify(o)}
function _splitDel(s){
 if(!s._del||typeof s._del!=='object')s._del={};
 const prev=s._del,nd={};
 for(const t of ARR){
  const arr=Array.isArray(s[t])?s[t]:[],live=[],dead=[];
  for(const r of arr){if(r&&r.deleted)dead.push(r);else live.push(r)}
  const seen=new Set();for(const r of dead)seen.add(+r.id);
  for(const r of (Array.isArray(prev[t])?prev[t]:[])){if(r&&r.deleted&&!seen.has(+r.id)){dead.push(r);seen.add(+r.id)}}
  s[t]=live;nd[t]=dead;
 }
 s._del=nd;return s}
function _dead(s,t){
 if(!s._del||typeof s._del!=='object')s._del={};
 if(!Array.isArray(s._del[t]))s._del[t]=[];
 return s._del[t]}
function softDel(s,t,id){
 const arr=Array.isArray(s[t])?s[t]:[],i=arr.findIndex(x=>+x.id===+id);
 if(i<0)return false;
 const r=arr.splice(i,1)[0];r.deleted=true;r.updated_at=Date.now();
 _dead(s,t).push(r);return true}
function softDelWhere(s,t,pred){
 const arr=Array.isArray(s[t])?s[t]:[],keep=[],dead=_dead(s,t);
 for(const r of arr){if(pred(r)){r.deleted=true;r.updated_at=Date.now();dead.push(r)}else keep.push(r)}
 s[t]=keep}
function nid(s,k){let v=+(s._id&&s._id[k])||0;for(const it of (s[k]||[])){const x=+it.id;if(x>v)v=x}
 v++;if(!s._id)s._id={};s._id[k]=v;return v}
function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s||typeof s!=='object'){s=emptyState();localStorage.setItem(KEY,JSON.stringify(s))}
 const d=emptyState();
 if(!s._id||typeof s._id!=='object')s._id={};
 for(const t of ARR)if(!Array.isArray(s[t]))s[t]=[];
 if(!s.cfg||typeof s.cfg!=='object')s.cfg=d.cfg;
 for(const k of['name','address','phone','landline','cr','tax','footer'])if(s.cfg[k]==null)s.cfg[k]=d.cfg[k];
 if(!s.cfg.ui)s.cfg.ui=Object.assign({},d.cfg.ui);
 if(!(s.govs||[]).length)s.govs=govsInit();
 if(!(s.clinics||[]).length)s.clinics=d.clinics;
 if(!(s.departments||[]).length)s.departments=d.departments;
 if(!(s.costCenters||[]).length)s.costCenters=d.costCenters;
 if(!(s.expCats||[]).length)s.expCats=d.expCats;
 if(!(s.accounts||[]).length)s.accounts=d.accounts;
 if(!(s.banks||[]).length)s.banks=d.banks;
 /* 0.36.41: التأمين الصحي الشامل — جهة جاهزة ومقفولة لحد ما يتم التعاقد */
 try{ s.supPays=s.supPays||[];s.poRecvs=s.poRecvs||[];s.rfqs=s.rfqs||[];s.rfqQuotes=s.rfqQuotes||[];s.preqs=s.preqs||[]; }catch(e){}
 try{ (s.purchases||[]).forEach(p=>{if(p&&p.status==='ordered')p.status='approved'}) }catch(e){}
 try{ s.payers=s.payers||[];
  if(!s.payers.some(x=>x.code==='UHIA')){
   s.payers.push({id:(s.payers.reduce((m,x)=>Math.max(m,+x.id||0),0))+1,code:'UHIA',
    name:'التأمين الصحي الشامل — الهيئة العامة للتأمين الصحي الشامل (UHIA)',
    kind:'uhia',cover:0,active:0,phone:'',tariff:[],note:'جهة جاهزة — تُفعّل بعد التعاقد'})}
  s.accounts=s.accounts||[];
  if(!s.accounts.some(a=>String(a.code)==='1215')){
   s.accounts.push({id:(s.accounts.reduce((m,a)=>Math.max(m,+a.id||0),0))+1,code:'1215',
    name:'مدينون — التأمين الصحي الشامل',type:'asset',nature:'مدين'})}
 }catch(e){}
 if(!(s.beds||[]).length)s.beds=d.beds;
 if(!(s.ors||[]).length)s.ors=d.ors;
 // تصليح الأرقام: أي عنصر بدون id أو مكرر بياخد رقم جديد (لا توجد بيانات بتتمسح)
 for(const t of ARR){let mx=+(s._id[t]||0);const seen=new Set();
  for(const it of s[t]){const x=+it.id;if(x>mx)mx=x}
  for(const it of s[t]){let id=+it.id;if(!id||seen.has(id))id=++mx;it.id=id;seen.add(id)}
  s._id[t]=mx}
 _splitDel(s);
 /* 0.36.5: تجميد تكلفة كل حركة مخزون وقت تسجيلها */
 (s.moves||[]).forEach(m=>{if(m.cost==null){const it=(s.items||[]).find(i=>+i.id===+m.item);m.cost=it?(+it.buy||0):0}});
 _ensureCountSetup(s);
 /* 0.36.5: تأكيد وجود حساب ضريبة القيمة المضافة المستحقة */
 if(!(s.accounts||[]).some(a=>String(a.code)==='2210')){s.accounts=s.accounts||[];
  s.accounts.push({id:(s.accounts.reduce((m,a)=>Math.max(m,+a.id||0),0))+1,code:'2210',name:'ضريبة القيمة المضافة مستحقة',type:'liability',nature:'دائن'})}
 [['5345','مصروفات نثرية','expense','مدين'],['5350','خصومات شركات وتأمين','expense','مدين'],['1500','مجمع إهلاك الأصول','asset','دائن'],['5400','مصروف الإهلاك','expense','مدين'],['4170','إيراد عضويات وعقود','revenue','دائن']].forEach(([c,n,t,nat])=>{
  if(!(s.accounts||[]).some(a=>String(a.code)===c)){s.accounts=s.accounts||[];
   s.accounts.push({id:(s.accounts.reduce((m,a)=>Math.max(m,+a.id||0),0))+1,code:c,name:n,type:t,nature:nat})}})
 _ensureChatSetup(s);
 for(const t of ARR){SNAP[t]={};for(const it of s[t])SNAP[t][it.id]=_rowJ(it)}
 s.patients.forEach(p=>{if(!Array.isArray(p.docs))p.docs=[]});
 return s}
function _prepSave(s){
 try{NH_DIRTY=false}catch(e){}
 const now=Date.now();
 for(const t of ARR){
  if(!SNAP[t])SNAP[t]={};
  for(const r of (Array.isArray(s[t])?s[t]:[])){
   const j=_rowJ(r);
   if(!r.updated_at||SNAP[t][r.id]!==j)r.updated_at=now;
   SNAP[t][r.id]=_rowJ(r);
  }
 }
 const out={};for(const k in s)out[k]=s[k];
 for(const t of ARR){const dead=(s._del&&Array.isArray(s._del[t]))?s._del[t]:[];if(dead.length)out[t]=(Array.isArray(s[t])?s[t]:[]).concat(dead)}
 return out}
const save0=s=>{const out=_prepSave(s);localStorage.setItem(KEY,JSON.stringify(out));localStorage.setItem(KEY+'.mt',String(Date.now()));localStorage.setItem(KEY+'.dirty','1');if(window.cloudPush)cloudPush()};
/* 0.36.118: تنبيه الإغلاق/التحديث يظهر بس لو فيه تعديل حقيقي مش متحفظ */
let NH_DIRTY=false, NH_LEAVE=false;
const nhDirty=()=>NH_DIRTY||(typeof nhPending==='function'&&nhPending());
function nhMarkDirty(t){
 try{
  if(!t||!t.tagName)return;const tag=String(t.tagName).toUpperCase();
  if(tag!=='INPUT'&&tag!=='SELECT'&&tag!=='TEXTAREA')return;
  if(t.type==='search'||t.type==='button'||t.type==='submit')return;
  if(t.disabled||t.readOnly)return;
  if(t.closest&&t.closest('.noprint')&&tag==='INPUT'&&t.type==='search')return;
  if(!t.closest||!t.closest('form'))return;
  NH_DIRTY=true;
 }catch(e){}
}
document.addEventListener('input',e=>nhMarkDirty(e.target),true);
document.addEventListener('change',e=>nhMarkDirty(e.target),true);
window.nhDirty=nhDirty;
window.addEventListener('beforeunload',e=>{
 if(NH_LEAVE)return;
 if(!nhDirty())return;
 e.preventDefault();e.returnValue='';return '';
});
window.addEventListener('keydown',e=>{
 const k=e.key||'';
 const reload=(k==='F5')||((e.ctrlKey||e.metaKey)&&(k==='r'||k==='R'));
 if(!reload||NH_LEAVE)return;
 if(!nhDirty())return;
 e.preventDefault();e.stopPropagation();
 const saving=(typeof window.nhSaving==='function')&&window.nhSaving();
 if(window.Swal)Swal.fire({title:'تحديث الصفحة؟',icon:'warning',showCancelButton:true,
  confirmButtonText:'حدّث الصفحة',cancelButtonText:'أكمل شغلي',
  html:'<div dir=rtl>'+(saving?'فيه حفظ لسه بيتم على السيرفر — لو حدّثت دلوقتي ممكن الشغل ده يتوه.':'فيه تعديلات في الشاشة لسه ما اتحفظتش — لو حدّثت هتضيع.')+'</div>'})
  .then(r=>{if(r.isConfirmed){NH_LEAVE=true;location.reload()}});
},true);
/* 0.36.31: الذرّية — أي حفظ بيدخّل قيد مرفوض بيترفض كله، فمفيش نص حركة بيتم */
let TXBASE=null;
const txSig=()=>{try{ledger(store());return (NHLEDGER_BAD||[]).map(b=>b.src+'|'+b.why).sort().join('~')}catch(e){return ''}};
const save=s=>{
 /* 0.36.93: حساب المطور للقراءة بس — مش بيكتب أي بيانات مستشفى */
 try{const _cu=curUser();if(_cu&&_cu.role==='dev')return true}catch(e){}
 try{
  try{ledger(s)}catch(e){}
  const after=(NHLEDGER_BAD||[]).map(b=>b.src+'|'+b.why).sort().join('~');
  if(TXBASE===null)TXBASE=after;
  else if(after&&after!==TXBASE){
   try{window.__txfail=(NHLEDGER_BAD||[]).slice(0,3)}catch(e){}
   try{Swal.fire({icon:'error',title:'العملية اترفضت — مفيش حاجة اتسجلت',text:'الحركة كانت هتنتج قيد غير مقبول في الدفتر، فاتلغت كلها. راجع «فحص الدفاتر».'})}catch(e){}
   return false}
 }catch(e){}
 if(AUD_PEND.length){if(!Array.isArray(s.audit))s.audit=[];
  const last=s.audit.length?(+s.audit[s.audit.length-1].id||0):0;
  AUD_PEND.splice(0).forEach((e,i)=>{e.id=last+i+1;s.audit.push(e)});
  if(s.audit.length>3000)s.audit=s.audit.slice(-3000)}
 save0(s);
 try{TXBASE=txSig()}catch(e){}
 return true};

/* ===== مساعدات البيانات ===== */
const pat=(s,id)=>s.patients.find(p=>p.id===+id);
const clinicName=(s,id)=>{const c=(s.clinics||[]).find(x=>x.id===+id);return c?c.name:''};
const docName=(s,id)=>{const d=(s.doctors||[]).find(x=>x.id===+id);return d?d.name:''};
const invSub=o=>r2((o.items||[]).reduce((t,i)=>t+(+i.price||0)*(+i.qty||0),0));
/* 0.36.28: تحقق مركزي من أي مبلغ/كمية — أرقام عادية بس، وأكبر من صفر */
function moneyNum(v,label,opt){
 const o=opt||{};const raw=String(v==null?'':v).trim().replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
 if(!raw)return {ok:false,msg:'أدخل '+(label||'المبلغ')};
 if(!/^-?\d+(\.\d{1,2})?$/.test(raw))return {ok:false,msg:(label||'المبلغ')+' لازم يكون رقم عادي (ممنوع صيغة علمية أو حروف)'};
 const n=r2(parseFloat(raw));
 if(!isFinite(n))return {ok:false,msg:(label||'المبلغ')+' غير صحيح'};
 if(o.allowZero?n<0:n<=0)return {ok:false,msg:(label||'المبلغ')+' لازم يكون أكبر من صفر'};
 if(o.max!=null&&n>o.max+0.001)return {ok:false,msg:(label||'المبلغ')+' أكبر من المسموح ('+num(o.max)+' ج)'};
 return {ok:true,val:n}}
/* 0.36.28: أي يوم اتقفل ممنوع يتعدل أو يتحذف فيه — التصحيح بتسوية عكسية في يوم جديد */
function dayLocked(s,date){const d=String(date||'').slice(0,10);if(!d)return null;
 return (s.closings||[]).find(c=>String(c.date||'').slice(0,10)===d&&!c.canceled)||null}
function lockedMsg(d){return 'اليوم '+fdate(d)+' اتقفل — ممنوع التعديل أو الحذف فيه. التصحيح بيتعمل بتسوية عكسية في يوم جديد.'}
/* 0.36.83: قفل اليوم بيتفرض على كل حركة فلوس من مكان واحد */
const LOCKED_POST_LBL='السماح بترحيل حركة بتاريخ يوم مقفول';
function nextOpenDay(s){const ds=(s.closings||[]).filter(c=>!c.canceled).map(c=>String(c.date||'').slice(0,10)).sort();
 let d=ds.length?ds[ds.length-1]:TODAY();
 for(let i=0;i<400;i++){const x=new Date(d+'T00:00:00');x.setDate(x.getDate()+1);d=localDayISO(x);
  if(!dayLocked(s,d))return d}
 return TODAY()}
function assertDayOpen(s,date,what){
 const d=String(date||TODAY()).slice(0,10);
 if(!dayLocked(s,d))return {ok:true,date:d};
 const u=curUser()||{};
 if(apprCfg(s).lockedPost&&u.role==='admin'){
  const nd=nextOpenDay(s);
  AUD('cfg','ترحيل حركة',0,(what||'حركة')+' — التاريخ الأصلي '+d+' اترحّل إلى '+nd+' — السبب: اليوم '+fdate(d)+' مقفول');
  return {ok:true,date:nd,moved:true,from:d};
 }
 warn('اليوم '+fdate(d)+' اتقفل — ممنوع تسجيل '+(what||'حركة')+' عليه. سجّلها في يوم مفتوح، أو خلّي المدير يفتح «'+LOCKED_POST_LBL+'».','اليوم مقفول');
 return {ok:false,date:d}}
const invTotal=o=>Math.max(0,r2(invSub(o)-(+o.disc||0)-(o.ctOff?0:(+o.ctDisc||0))+(+o.vat||0)));
const vatCfg=s=>({on:!!(s.cfg&&s.cfg.vat&&s.cfg.vat.on),rate:Math.max(0,Math.min(100,+((s.cfg&&s.cfg.vat&&s.cfg.vat.rate)||0)))});
const vatRateFor=(s,name)=>{const vc=vatCfg(s);if(!vc.on)return 0;
 const sv=(s.services||[]).find(x=>x.name===name),it=(s.items||[]).find(x=>x.name===name);
 const raw=(sv&&sv.vat!=null&&sv.vat!=='')?+sv.vat:((it&&it.vat!=null&&it.vat!=='')?+it.vat:vc.rate);
 return Math.max(0,Math.min(100,+raw||0))};
const invVatCalc=(s,items)=>{let t=0;for(const i of (items||[])){const r=vatRateFor(s,i.name);if(!r)continue;
 t=r2(t+r2((+i.price||0)*(+i.qty||0))*r/100)}return r2(t)};

/* 0.36.5: الضريبة تُحسب على الصافي بعد الخصومات لا على الإجمالي */
function recalcVat(s,v){const sub=invSub(v),full=invVatCalc(s,v.items);
 const net=r2(sub-(+v.disc||0)-(+v.ctDisc||0));
 if(full>0&&sub>0)v.vat=r2(net*(full/sub));return +v.vat||0}
const invPaid=(s,o)=>{const base=+o.paid||0;const p=(s.pays||[]).filter(x=>x.invoice===o.id).reduce((t,x)=>t+(+x.amt||0),0);return r2(base+p)};
const retSumOf=(s,invId)=>r2((s.returns||[]).filter(r=>+r.inv===+invId).reduce((t,r)=>t+(+r.amt||0),0));
const retUseOf=v=>r2(+((v&&v.retUse)||0));
const patRetCredit=(s,pid)=>{const rs=r2((s.returns||[]).filter(r=>+r.patient===+pid).reduce((t,r)=>t+(+r.amt||0),0));
 const used=r2((s.invoices||[]).filter(v=>v.patient===+pid).reduce((t,v)=>t+retUseOf(v),0));
 /* 0.36.85: استرداد الدفعة المقدمة متسجل في استخدامات الدفعة — ميتخصمش تاني من رصيد المريض */
 const cash=r2((s.refunds||[]).filter(r=>!r.prepay&&+r.patient===+pid).reduce((t,r)=>t+(+r.amt||0),0));
 return r2(rs-used-cash)};
const ppUseOf=v=>r2(+((v&&v.ppUse)||0));
const invDue=(s,o)=>r2(invTotal(o)-(+o.compShare||0)-invPaid(s,o)-retUseOf(o)-ppUseOf(o));
/* 0.36.32: مصدر واحد لأرقام المدير — كل الشاشات بتنادي على الدالتين دول */
const patDues=s=>r2((s.invoices||[]).filter(v=>!v.canceled&&!v.deleted).reduce((t,v)=>t+Math.max(0,invDue(s,v)),0));
function cashIn(s,date,monthFilter){
 const inD=date?((d)=>String(d||'').slice(0,10)===date):(monthFilter?((d)=>String(d||'').slice(0,7)===monthFilter):(()=>true));
 const pays=r2((s.pays||[]).filter(p=>inD(p.date)).reduce((x,p)=>x+(+p.amt||0),0));
 const withInv=r2((s.invoices||[]).filter(v=>inD(v.date)&&isCash(v)).reduce((x,v)=>x+(+v.paid||0),0));
 const comp=r2((s.compPays||[]).filter(c=>inD(c.date)).reduce((x,c)=>x+(+c.amt||0),0));
 const refs=r2((s.refunds||[]).filter(r=>inD(r.date)).reduce((x,r)=>x+(+r.amt||0),0));
 /* 0.36.90: الدفعات المقدمة النقدية فلوس داخلة الدرج — كانت بتتسجل في الخزينة والدفتر وبس */
 const ppIn=r2((s.prepays||[]).filter(p=>inD(p.date)&&!p.canceled&&String(p.method||'cash')!=='bank').reduce((x,p)=>x+(+p.amt||0),0));
 return {gross:r2(pays+withInv+comp+ppIn),prepay:ppIn,refunds:refs,net:r2(pays+withInv+comp+ppIn-refs)}}
function applyRetCredit(s,pid){
 let cred=patRetCredit(s,pid);if(!(cred>0))return 0;
 const invs=(s.invoices||[]).filter(v=>v.patient===+pid).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 let used=0;
 for(const v of invs){if(cred<=0)break;
  const d=r2(invTotal(v)-(+v.compShare||0)-invPaid(s,v)-retUseOf(v));
  if(!(d>0))continue;
  const u=r2(Math.min(cred,d));v.retUse=r2(retUseOf(v)+u);cred=r2(cred-u);used=r2(used+u)}
 return used}
const isCash=v=>!v.payer||v.payer==='cash';
/* 0.36.83: استلام المخزون مش مصروف نقدي — شراء بالأجل لحد السداد. الإهلاك كمان مش نقدي. */
const NONCASH_SRC=['po','dep'];
const isCashExp=e=>NONCASH_SRC.indexOf(String((e&&e.src)||''))<0;
function expSplit(s,pred){let cash=0,credit=0;
 (s.expenses||[]).forEach(e=>{if(pred&&!pred(e))return;const a=+e.amt||0;
  if(isCashExp(e))cash=r2(cash+a);else credit=r2(credit+a)});
 return {cash:cash,credit:credit,total:r2(cash+credit)}}
const PAYERS={cash:'نقدي',company:'شركة',insurance:'تأمين'};
const payerTxt=v=>v&&v.payer&&v.payer!=='cash'?(PAYERS[v.payer]||'')+(v.payerName?' — '+v.payerName:''):'نقدي';
const invStatus=(s,o)=>{const t=invTotal(o),p=invPaid(s,o);if(p>=t&&t>0)return 'paid';if(p>0)return 'part';return 'unpaid'};
/* 0.36.84: دفعات مقدمة للمرضى — التزام على المستشفى، بتتخصم من المستحق */
const prepayOpen=pp=>r2((+pp.amt||0)-(pp.uses||[]).reduce((t,u)=>t+(+u.amt||0),0));
const patPrepay=(s,pid)=>r2((s.prepays||[]).filter(p=>+p.patient===+pid&&!p.canceled).reduce((t,p)=>t+prepayOpen(p),0));
function applyPrepay(s,pid,amt,ref){
 let left=r2(+amt||0),used=0;
 (s.prepays||[]).filter(p=>+p.patient===+pid&&!p.canceled).sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id)
  .forEach(p=>{if(left<=0.001)return;const op=prepayOpen(p);if(!(op>0.001))return;
   const take=r2(Math.min(left,op));p.uses=(p.uses||[]).concat([{date:TODAY(),amt:take,ref:ref||''}]);
   left=r2(left-take);used=r2(used+take)});
 return used}
const patGrossDue=(s,pid)=>r2((s.invoices||[]).filter(v=>+v.patient===+pid&&!v.canceled&&!v.deleted)
 .reduce((t,v)=>t+Math.max(0,invDue(s,v)),0)-patRetCredit(s,pid));
function settlePrepay(s,pid,ref){let cr=patPrepay(s,pid);if(!(cr>0.001))return 0;
 const invs=(s.invoices||[]).filter(v=>+v.patient===+pid&&!v.canceled&&!v.deleted)
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 let used=0;
 for(const v of invs){if(cr<=0.001)break;
  const d=r2(invTotal(v)-(+v.compShare||0)-invPaid(s,v)-retUseOf(v)-ppUseOf(v));
  if(!(d>0.001))continue;
  const take=applyPrepay(s,pid,Math.min(cr,d),ref||('فاتورة '+v.no));
  if(!(take>0.001))break;
  v.ppUse=r2(ppUseOf(v)+take);cr=r2(cr-take);used=r2(used+take)}
 return used}
const patBalance=(s,pid)=>{const invs=(s.invoices||[]).filter(v=>v.patient===+pid);
 return r2(invs.reduce((t,v)=>t+invDue(s,v),0)-patRetCredit(s,pid)-patPrepay(s,pid))};
const patInvs=(s,pid)=>(s.invoices||[]).filter(v=>v.patient===+pid).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
const patAppts=(s,pid)=>(s.appts||[]).filter(a=>a.patient===+pid).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
const todayAppts=(s,cl)=>s.appts.filter(a=>a.date===TODAY()&&(cl?(+a.clinic===+cl):true));
const waitingList=(s,cl)=>todayAppts(s,cl).filter(a=>a.status==='waiting').sort((a,b)=>String(a.time||'').localeCompare(String(b.time||''))||a.id-b.id);
const calledList=(s,cl)=>todayAppts(s,cl).filter(a=>a.status==='called');
const item=(s,id)=>s.items.find(i=>i.id===+id);
const stockQty=(s,id)=>r2((s.moves||[]).filter(m=>m.item===+id).reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0));
const locTxt=p=>p?[p.markaz,p.gov].filter(Boolean).join(' - '):'';

/* ===== الشكل: خطوط وألوان ===== */
const UI_DEF={font:'cairo',size:100,theme:'nahhas',dark:false,density:'comfort'};
const FONTS={
 cairo:{label:'كايرو (Cairo)',stack:"'Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 tajawal:{label:'تجوال (Tajawal)',stack:"'Tajawal','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 almarai:{label:'المراعي (Almarai)',stack:"'Almarai','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 plex:{label:'IBM Plex عربي',stack:"'IBM Plex Sans Arabic','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 system:{label:'خط الجهاز',stack:"system-ui,'Segoe UI',Tahoma,Arial,sans-serif"}};
const THEMES={
 nahhas:{label:'النحاس (أزرق وأخضر)',brand:'#2C58B7',brand2:'#3F6ED0',accent:'#2E9E48',ink:'#ffffff',bg:'#eef2f9',surface2:'#f5f8fd',text:'#1c2333',muted:'#5a6478',line:'#d3dbe9',darkBg:'#0f1830',darkSurface:'#16223d',darkSurface2:'#1d2c4c'},
 emerald:{label:'أخضر طبي',brand:'#0e3b34',brand2:'#17594e',accent:'#7fd1ae',ink:'#0e3b34',bg:'#edf6f1',surface2:'#f5fbf8',text:'#16281f',muted:'#55705f',line:'#cfe3d8',darkBg:'#0b1a16',darkSurface:'#12261f',darkSurface2:'#183328'},
 navy:{label:'كحلي',brand:'#14213d',brand2:'#27407a',accent:'#fca311',ink:'#14213d',bg:'#eef1f7',surface2:'#f6f8fc',text:'#1c2333',muted:'#5a6478',line:'#d5dbe8',darkBg:'#0f1729',darkSurface:'#17233a',darkSurface2:'#1e2c47'},
 teal:{label:'تركواز',brand:'#0b3c49',brand2:'#12617a',accent:'#5fd0c4',ink:'#0b3c49',bg:'#ecf6f8',surface2:'#f4fbfc',text:'#12262d',muted:'#4f6b74',line:'#cbe2e8',darkBg:'#08191f',darkSurface:'#0f2630',darkSurface2:'#14323e'},
 coffee:{label:'قهوة',brand:'#4a2c1d',brand2:'#6b4226',accent:'#d9a05b',ink:'#2b1a10',bg:'#f7f1e8',surface2:'#fbf6ef',text:'#2b2118',muted:'#6f6257',line:'#e2d6c5',darkBg:'#1a1310',darkSurface:'#241a15',darkSurface2:'#2e211a'},
 plum:{label:'بنفسجي',brand:'#2f1b46',brand2:'#4a2b6b',accent:'#e0b64a',ink:'#2f1b46',bg:'#f4eff9',surface2:'#faf7fd',text:'#241a33',muted:'#6b5c80',line:'#ded3ec',darkBg:'#150f1f',darkSurface:'#1f1729',darkSurface2:'#2a2036'}};
function uiGet(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 const u=(s&&s.cfg&&s.cfg.ui)||{};return Object.assign({},UI_DEF,u)}
/* 0.36.93: صفحة المطور بهوية GAMA SOLUTIONS — اسم المستشفى مش بيظهر فيها */
function brandMode(on){try{
 const b=document.getElementById('brand'),lg=document.querySelector('.blogo'),sm=document.querySelector('.btxt small'),fi=document.querySelector('link[rel="icon"]'),who=document.querySelector('.who');
 if(on){if(b)b.textContent='إعدادات النظام';if(sm){sm.textContent='';sm.style.display='none'}if(lg){lg.src='img/gama-logo.svg';lg.classList.add('blogo-wide')}if(who)who.style.display='none';if(fi)fi.href='img/gama-icon-32.png';document.title='GAMA SOLUTIONS — إعدادات النظام'}
 else{if(b)b.textContent='مستشفى النحاس التخصصي';if(sm){sm.textContent='EL NAHAS SPECIALIZED HOSPITAL';sm.style.display=''}if(lg){lg.src='img/icon-192.png';lg.classList.remove('blogo-wide')}if(who)who.style.display='';if(fi)fi.href='img/favicon.png';document.title='مستشفى النحاس التخصصي — إدارة'}
}catch(e){}}
function applyUI(u){u=u||uiGet();
 const t=THEMES[u.theme]||THEMES.nahhas,r=document.documentElement.style,dark=!!u.dark;
 r.setProperty('--brand',t.brand);r.setProperty('--brand-2',t.brand2);r.setProperty('--accent',t.accent);
 r.setProperty('--accent-ink',t.ink);r.setProperty('--ok',dark?'#3fbfa6':'#2a9d8f');
 if(dark){r.setProperty('--bg',t.darkBg);r.setProperty('--surface',t.darkSurface);r.setProperty('--surface-2',t.darkSurface2);
  r.setProperty('--text','#e8ecf5');r.setProperty('--muted','#9aa7bd');r.setProperty('--line','#2c3a52')}
 else{r.setProperty('--bg',t.bg);r.setProperty('--surface','#ffffff');r.setProperty('--surface-2',t.surface2);
  r.setProperty('--text',t.text);r.setProperty('--muted',t.muted);r.setProperty('--line',t.line)}
 const sz=Math.max(85,Math.min(130,+u.size||100));
 r.setProperty('--fs',String(sz/100*15));
 r.setProperty('--font',(FONTS[u.font]||FONTS.cairo).stack);
 document.documentElement.classList.toggle('dense',u.density==='dense');
 document.documentElement.setAttribute('data-dark',dark?'1':'0')}

/* ===== رسائل ===== */
const hasSwal=()=>typeof window.Swal!=='undefined';
function SA(){const cs=getComputedStyle(document.documentElement);
 return window.Swal.mixin({confirmButtonText:'تم',cancelButtonText:'إلغاء',reverseButtons:true,buttonsStyling:true,
  confirmButtonColor:(cs.getPropertyValue('--brand')||'#0e3b34').trim(),
  cancelButtonColor:(cs.getPropertyValue('--btn2')||'#5b6472').trim()})}
function toast(msg){if(!hasSwal())return alert(msg);
 SA().fire({toast:true,position:'top',timer:2000,timerProgressBar:true,showConfirmButton:false,text:msg})}
function warn(msg,title){if(!hasSwal())return alert(msg);
 return SA().fire({icon:'warning',title:title||'لاحظ',text:msg})}
async function ask(text,title,okText){if(!hasSwal())return confirm(text);
 const r=await SA().fire({icon:'question',title:title||'تأكيد',text,showCancelButton:true,
  confirmButtonText:okText||'أيوه',cancelButtonText:'إلغاء'});
 return !!r.isConfirmed}

/* ===== المستخدمين والصلاحيات (محلي، بكلمة سر مشفّرة) ===== */
const UKEY='nahhas.users', SKEY='nahhas.session', HITER=150000;
const PAGE_DEF=[['today','الرئيسية'],['devset','GAMA SOLUTIONS'],['patients','المرضى'],['queue','العيادات'],['inpatient','الداخلي'],['nursing','التمريض'],['er','الطوارئ'],['or','العمليات'],['orders','الطلبات'],['lab','المعمل والأشعة'],['materials','المشتريات'],['insurance','الشركات'],['claims','المطالبات'],['hr','الموظفين'],['board','لوحة الغرف'],['empdocs','مستندات الموظفين'],['ins','التأمينات الاجتماعية'],['leaves','الإجازات'],['ot','الوقت الإضافي'],['pen','الجزاءات والمكافآت'],['custody','العهد'],['units','الهيكل التنظيمي'],['attdev','جهاز البصمة'],['attset','إعداد الحضور'],['shiftgrid','توزيع الورديات'],['shiftswap','تبديل الورديات'],['honor','لوحة الشرف'],['payroll','المرتبات'],['invoices','الفواتير'],['stock','المخزون'],['stkloc','أماكن التخزين'],['pharmacy','الصيدلية'],['accounts','الحسابات'],['reports','التقارير'],['kpi','مؤشرات التشغيل'],['activity','مركز النشاط'],['incidents','الحوادث'],['assets','الأصول والإهلاك'],['maintenance','الصيانة والأجهزة'],['quality','الجودة'],['calibration','معايرة الأجهزة'],['infection','ترصد العدوى'],['incubators','الحضانات'],['morgue','المشرحة'],['ambulance','الإسعاف'],['banks','الخزينة والبنوك'],['petty','العهد النثرية'],['att','الحضور والانصراف'],['shifts','الورديات'],['attimp','استيراد بصمات'],['attmobile','بصمة موبايل'],['attunmatched','بصمات غير مطابقة'],['ct','العضويات والعقود'],['mkt','التسويق والافتتاح'],['meals','المطبخ والوجبات'],['chat','الشات'],['settings','الإعدادات']];
const ACT_DEF=[['patientEdit','إضافة / تعديل مريض'],['chargeAdd','تحميل خدمة على حساب المريض'],['medEdit','الملف الطبي (تشخيص/حساسية/خطة/موافقة)'],['incEdit','سجل الحوادث والأمراض المعدية'],['invNew','إنشاء فاتورة'],['discount','عمل خصم'],['delInv','حذف فاتورة'],['collect','تحصيل مبلغ'],['stockEdit','تعديل المخزون'],['expense','تسجيل مصروف'],['closeDay','تقفيلة اليوم'],['admit','تنويم / إخلاء مريض'],['erIntake','استقبال طوارئ'],['orBook','حجز عملية'],['orderAdd','طلبات معمل وأشعة'],['supplierEdit','الموردين'],['poNew','أمر شراء'],['poApprove','اعتماد أمر شراء'],['poSend','تسجيل إرسال أمر للمورد'],['poRecv','استلام مشتريات'],['poRecvCancel','إلغاء استلام'],['poCancelOrder','إلغاء أمر شراء'],['reqNew','طلب شراء داخلي'],['reqApprove','اعتماد طلب شراء داخلي'],['rfqNew','طلب عرض سعر'],['rfqQuote','تسجيل عرض مورد'],['rfqPick','اختيار عرض'],['issueDept','صرف للمخزن بالأقسام'],['empEdit','ملفات الموظفين'],['attMark','تسجيل حضور'],['payrollRun','كشف الرواتب'],['payerEdit','الشركات والتأمين'],['jrnlNew','تسوية يدوية'],['jrnlDel','حذف تسوية يدوية'],['labDraw','سحب عينة'],['labResult','إدخال نتيجة'],['labVerify','اعتماد نتيجة'],['labTest','كتالوج الفحوصات'],['claimNew','إنشاء مطالبة'],['claimSubmit','تقديم مطالبة'],['claimApprove','اعتماد مطالبة'],['claimPay','تحصيل مطالبة'],['vitalAdd','تسجيل علامات حيوية'],['medGive','إعطاء دواء'],['noteAdd','ملاحظة تمريض'],['handover','تسليم وردية'],['orManage','إدارة العمليات'],['rxNew','كتابة روشتة'],['rxDispense','صرف روشتة'],['pharmReturn','مرتجع صيدلية'],['leaveApprove','اعتماد إجازة'],['otApprove','اعتماد إضافي'],['penApprove','اعتماد جزاء/مكافأة'],['unitEdit','الهيكل التنظيمي'],['empDocEdit','مستندات الموظفين'],['insEdit','التأمينات الاجتماعية'],['countDo','جرد المخزون (عدّ)'],['countApprove','اعتماد فروق الجرد'],['custodyEdit','تسجيل وإرجاع العهد'],['chatUse','الشات'],['instrSend','إرسال تعليمات'],['chatAdmin','إدارة مجموعات الشات'],['deptEdit','سجلات الأقسام (أصول/صيانة/جودة/حضانات/مشرحة/إسعاف)'],['cashEdit','الخزينة والبنوك'],['roomRate','إدارة أسعار الغرف'],['updateSys','تحديث البرنامج'],['refund','رد نقدي لمرتجع']];
const ROLES={
 reception:{label:'استقبال',pages:['today','chat','patients','queue','er','orders','invoices'],acts:['chatUse','patientEdit','invNew','collect','erIntake','orderAdd','chargeAdd']},
 doctor:{label:'دكتور',pages:['today','chat','patients','queue','inpatient','er','or','orders','pharmacy'],acts:['chatUse','patientEdit','admit','erIntake','orBook','orderAdd','labVerify','noteAdd','orManage','rxNew','medEdit','chargeAdd','incEdit','reqNew']},
 nurse:{label:'تمريض',pages:['today','chat','patients','queue','inpatient','er','orders','stock','materials'],acts:['chatUse','patientEdit','orderAdd','issueDept','labDraw','vitalAdd','medGive','noteAdd','handover','custodyEdit','medEdit','incEdit','reqNew']},
 accountant:{label:'حسابات',pages:['today','chat','patients','materials','insurance','stock','hr','payroll','invoices','accounts','reports','ct','mkt'],acts:['chatUse','supplierEdit','poNew','poRecv','issueDept','stockEdit','empEdit','attMark','payrollRun','payerEdit','expense','closeDay','invNew','collect','claimNew','claimSubmit','claimPay','leaveApprove','otApprove','penApprove','unitEdit','empDocEdit','insEdit','countDo','custodyEdit','refund']},
 pharmacist:{label:'صيدلي',pages:['today','chat','patients','stock','pharmacy','invoices'],acts:['chatUse','stockEdit','rxNew','rxDispense','pharmReturn','countDo','custodyEdit','refund']},
 lab:{label:'فني معمل/أشعة',pages:['today','chat','patients','orders','lab'],acts:['chatUse','labDraw','labResult','orderAdd']},
 claims:{label:'مسؤول مطالبات',pages:['today','chat','patients','insurance','claims','reports'],acts:['chatUse','claimNew','claimSubmit','claimApprove','claimPay']},
 purch:{label:'مسؤول المشتريات',pages:['today','chat','materials','stock','reports'],acts:['chatUse','supplierEdit','poNew','poSend','poRecv','poRecvCancel','reqNew','rfqNew','rfqQuote','issueDept','countDo']},
 fin:{label:'مدير مالي',pages:['today','chat','materials','stock','accounts','reports','invoices'],acts:['chatUse','supplierEdit','poNew','expense','closeDay','collect','jrnlNew','cashEdit']},
 user:{label:'مخصص',pages:['today'],acts:[]}};
const hex=b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a)};
async function pbk(pass,salt){const enc=new TextEncoder();
 const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:HITER,hash:'SHA-256'},k,256);
 return hex(b)}
/* 0.36.52: الشاشات الفرعية بقت صلاحيات مستقلة — والصفحة الأم بتفضل تمنحها للمستخدمين القدامى مرة واحدة */
const PAGE_PARENT={board:'inpatient',empdocs:'hr',ins:'hr',leaves:'hr',ot:'hr',pen:'hr',custody:'stock',units:'hr',attdev:'att',attset:'att',shiftgrid:'shifts',shiftswap:'shifts'};
/* أي دور كان بيشوف الشاشة من صفحتها الأم، بتتضاف له صلاحية مستقلة عليها */
try{Object.keys(ROLES).forEach(k=>{const r=ROLES[k];if(!r||!Array.isArray(r.pages))return;
 Object.keys(PAGE_PARENT).forEach(c=>{if(r.pages.indexOf(PAGE_PARENT[c])>=0&&r.pages.indexOf(c)<0)r.pages.push(c)})})}catch(e){}
const usersStore=()=>{let x;try{x=JSON.parse(localStorage.getItem(UKEY))}catch(e){}
 if(!x||!Array.isArray(x.users))x={ver:1,users:[]};
 for(const u of x.users){if(!u.perm||typeof u.perm!=='object')u.perm={pages:[],acts:[]};
  if(!Array.isArray(u.perm.pages))u.perm.pages=[];if(!Array.isArray(u.perm.acts))u.perm.acts=[]}
 /* 0.36.52: ترقية مرة واحدة — أي مستخدم كان شايف الشاشة من صفحتها الأم بقت له صلاحية مستقلة عليها */
 if(!x.mig52){for(const u of x.users){for(const c in PAGE_PARENT){const par=PAGE_PARENT[c];
   if(u.perm.pages.indexOf(par)>=0&&u.perm.pages.indexOf(c)<0)u.perm.pages.push(c)}}
  x.mig52=1;try{localStorage.setItem(UKEY,JSON.stringify(x))}catch(e){}}
 return x};
const saveUsers=x=>localStorage.setItem(UKEY,JSON.stringify(x));

/* ============================================================
   الأساس ١: مكوّن الطباعة A4 الموحد — أي شاشة تطبع من هنا
   ============================================================ */
const PRINT={
 head(){
  const c=(store().cfg)||{};
  const ln=[c.address].filter(Boolean).join(' — ');
  const ph=[c.phone,c.landline].filter(Boolean).join(' — ');
  const reg=[c.cr?'س.ت '+c.cr:'',c.tax?'ب.ض '+c.tax:''].filter(Boolean).join(' — ');
  return '<div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b>'
   +'<div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
   +(ln?'<div>'+esc(ln)+'</div>':'')
   +(ph?'<div dir=ltr>'+esc(ph)+'</div>':'')
   +(reg?'<div>'+esc(reg)+'</div>':'')
   +'</div></div>'},
 doc(o){
  o=o||{};
  const u=(curUser()||{});
  const when=new Date().toLocaleString('ar-EG');
  let h='<div class="inv doc">';
  /* 0.36.36: رأس متكرر في كل صفحة عند الطباعة */

  /* 0.36.83: الرأس واللوجو بقوا في thead المتكرر — مش هنا */
  if(o.title)h+='<div class=doc-ttl>'+esc(o.title)+'</div>';
  if(o.sub)h+='<div class=doc-sub>'+esc(o.sub)+'</div>';
  if(o.meta&&o.meta.length)h+='<div class=inv-line>'+o.meta.map(m=>'<div>'+m+'</div>').join('')+'</div>';
  h+=o.body||'';
  if(o.totals&&o.totals.length)h+='<div class=inv-tot>'+o.totals.map(t=>'<div class="'+(t.grand?'grand':'')+'"><span>'+esc(t.k)+'</span><b>'+num(t.v)+'</b></div>').join('')+'</div>';
  if(o.after)h+=o.after;
  if(o.note)h+='<div class=inv-note>'+esc(o.note)+'</div>';
  if(o.signs&&o.signs.length)h+='<div class=inv-sign>'+o.signs.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>';
  h+='<div class=doc-foot><span>'+esc(o.foot||('اطبع بواسطة '+(u.name||u.u||'')+' — '+when))+'</span></div>';
  /* 0.36.83: الرأس واللوجو يتكرروا في أول كل صفحة (thead بيتكرر في الطباعة) */
  try{const _head=PRINT.head()+'<div class=doc-runhead>'+esc((store().cfg||{}).name||'')+(o.title?' — '+esc(o.title):'')+'</div>';
   h='<table class="doc-wrap"><thead><tr><td>'+_head+'</td></tr></thead><tbody><tr><td>'+h+'</td></tr></tbody></table>'}catch(e){}
  h+='</div>';
  return h},
 wrapDoc(h,title){try{const _head=PRINT.head()+'<div class=doc-runhead>'+esc((store().cfg||{}).name||'')+(title?' — '+esc(title):'')+'</div>';
  return '<div class="inv doc"><table class="doc-wrap"><thead><tr><td>'+_head+'</td></tr></thead><tbody><tr><td>'+h+'</td></tr></tbody></table></div>'}catch(e){return h}},
 bar(back){return '<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
  +(back?'<button class="add sm grey" onclick="go(\''+back+'\')">رجوع</button>':'')+'</div>'},
 tbl(heads,rows,opts){
  opts=opts||{};
  return '<table class="inv-tbl '+(opts.cls||'')+'"><thead><tr>'+heads.map(x=>'<th'+(x.w?' style="width:'+x.w+'"':'')+'>'+esc(x.t||x)+'</th>').join('')+'</tr></thead>'
   +'<tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td'+(c&&c.cls?' class="'+c.cls+'"':'')+'>'+(c&&c.html!=null?c.html:esc(c==null?'':c))+'</td>').join('')+'</tr>').join('')+'</tbody>'
   +'</table>'}
};

/* ============================================================
   الأساس ٢: سجل التدقيق — كل عملية كتابة تتسجل
   ============================================================ */
const AUD_PEND=[];
/* 0.36.18: مركز النشاط — كل سطر فيه المستخدم والجهاز والقسم وبالثانية */
function audDev(){try{
 const ua=String(navigator.userAgent||'');
 const os=(ua.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/)||[''])[0];
 const br=(ua.match(/(Chrome|Firefox|Safari|Edg)\/[0-9.]+/)||[''])[0];
 return (os||'جهاز')+(br?' · '+br.split('/')[0]:'')+(location.hostname?' · '+location.hostname:'');
}catch(e){return ''}}
function audRoute(){try{let h=String(location.hash||'').replace(/^#/,'');try{h=decodeURIComponent(h)}catch(e2){}h=String(h).replace(/-\d+$/,'');return h||'today'}catch(e){return ''}}
function AUD(action,entity,ref,detail){
 try{
  const u=curUser()||{},d=new Date();
  const pad=n=>String(n).padStart(2,'0');
  AUD_PEND.push({at:d.toISOString(),d:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),
   t:pad(d.getHours())+':'+pad(d.getMinutes()),
   sec:pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds()),
   dev:audDev(),section:audRoute(),
   u:u.u||'',name:u.name||u.u||'',action:String(action||''),entity:String(entity||''),ref:+ref||0,
   detail:String(detail||'').slice(0,300)});
  if(AUD_PEND.length>200)AUD_PEND.splice(0,AUD_PEND.length-200);
 }catch(e){}
}
/* 0.36.18: تسجيل التغيير على مستوى الحقل (قبل/بعد) */
const AUD_FLD={name:'الاسم',phone:'التليفون',nid:'الرقم القومي',sex:'النوع',birth:'تاريخ الميلاد',gov:'المحافظة',markaz:'المركز',addr:'العنوان',notes:'ملاحظات',nation:'الجنسية',marital:'الحالة الاجتماعية',blood:'فصيلة الدم',updated_at:'تاريخ التعديل',salary:'المرتب',allow:'البدلات',job:'الوظيفة',dept:'القسم',hired:'تاريخ التعيين',code:'الكود',attPin:'الرقم السري',photo:'الصورة',ing:'المادة الفعالة',alt:'البدائل',buy:'سعر الشراء',sell:'سعر البيع',min:'الحد الأدنى',qty:'الكمية',amt:'المبلغ',price:'السعر',status:'الحالة',date:'التاريخ',time:'الوقت',disc:'الخصم',paid:'المدفوع',vat:'الضريبة',payer:'الجهة',cover:'نسبة التحمل',type:'النوع',kind:'النوع',result:'النتيجة',action:'الإجراء',ownerName:'المسؤول',target:'تاريخ الاستهداف',issue:'الملاحظة',place:'المكان',reportOk:'التقرير مظبوط؟'};
const audFld=k=>AUD_FLD[k]||k;
function AUDD(action,entity,ref,before,after,extra,only){
 try{
  const chg={};const a=before||{},b=after||{};
  const keys=Array.isArray(only)?only:[...new Set(Object.keys(a).concat(Object.keys(b)))];
  let n=0;
  for(const k of keys){
   if(n>=15)break;
   const va=a[k],vb=b[k];
   if(typeof va==='object'||typeof vb==='object')continue;
   if(String(va===undefined?'':va)===String(vb===undefined?'':vb))continue;
   chg[k]={from:String(va===undefined?'':va).slice(0,80),to:String(vb===undefined?'':vb).slice(0,80)};n++}
  const names=Object.keys(chg).slice(0,6).map(k=>audFld(k)).join(' · ');
  AUD(action,entity,ref,(extra?extra+' — ':'')+'تغيّر: '+(names||'بدون تفاصيل'));
  const last=AUD_PEND[AUD_PEND.length-1];
  if(last)last.chg=chg;
 }catch(e){AUD(action,entity,ref,extra||'')}}
const AUD_AR={view:'فتح',add:'إضافة',edit:'تعديل',del:'حذف',pay:'تحصيل',exp:'مصروف',run:'تشغيل',lock:'اعتماد',unlock:'فتح',login:'دخول',print:'طباعة',cfg:'إعدادات',
 jrnl:'تسوية يدوية',jrnlDel:'حذف تسوية',transfer:'تحويل',recv:'استلام',cancel:'إلغاء',adjust:'تسوية',approve:'اعتماد',import:'استيراد',close:'إغلاق',feed:'تغذية عهدة',
 orReport:'تقرير عملية',orStatus:'حالة عملية',labTest:'تحليل معمل',labDraw:'سحب عينة',labResult:'نتيجة تحليل',labVerify:'مراجعة تحليل',labDeliver:'تسليم نتيجة',
 claimNew:'مطالبة جديدة',claimSubmit:'تقديم مطالبة',claimApprove:'اعتماد مطالبة',claimReject:'رفض مطالبة',claimPay:'تحصيل مطالبة',claimDel:'حذف مطالبة',
 vitalAdd:'علامات حيوية',medAdd:'إضافة دواء',medGive:'إعطاء دواء',noteAdd:'ملاحظة',writeOff:'شطب مخزون',rxDispense:'صرف روشتة',pharmReturn:'مرتجع صيدلية',
 refund:'مرتجع',instrSend:'إرسال تعليمات',instrNudge:'تنبيه',instrEscalate:'تصعيد',instrAck:'إقرار تعليمات',handover:'تسليم وردية',
 custodyNew:'عهدة جديدة',custodyClose:'إغلاق عهدة',countNew:'جرد جديد',countCancel:'إلغاء جرد',countApprove:'اعتماد جرد',
 chatSend:'رسالة شات',chatGroupNew:'مجموعة شات',attImport:'استيراد بصمات',admTransfer:'نقل مريض',admDischarge:'خروج مريض',accCfg:'إعدادات الحسابات',dispAllergy:'صرف برغم حساسية',dispExpired:'صرف منتهي الصلاحية',critLab:'نتيجة حرجة',critAck:'إقرار نتيجة حرجة',chargeAdd:'خدمة على حساب مريض',medEdit:'ملف طبي',incEdit:'سجل حوادث'};
const NH_UNKACT={};
const audAct=a=>{const k=String(a||'');
 if(!k)return '—';
 if(AUD_AR[k])return AUD_AR[k];
 NH_UNKACT[k]=1;return 'إجراء آخر';};
/* 0.36.106: أحداث السيرفر (تحديث البرنامج، الرجوع للنسخة السابقة، فتح قاعدة بيانات) — تظهر للمدير والمطور */
const SRV_AUD_AR={update:'تحديث البرنامج',updateFile:'تحديث من ملف',updateCheck:'فحص تحديث',rollback:'رجوع للنسخة السابقة',
 dbRollback:'رجوع للنسخة السابقة (صفحة الإنقاذ)',dbRollbackFail:'محاولة رجوع فاشلة',dbSwitch:'فتح قاعدة بيانات تانية',
 dbWarnAccept:'تأكيد البدء بقاعدة جديدة',backupVerify:'فحص نسخة احتياطية',restore:'رجوع من نسخة احتياطية',
 autoRestoreData:'استرجاع تلقائي للبيانات بعد تحديث',login:'دخول',password:'تغيير كلمة سر المطور',devInit:'إنشاء حساب المطور',
 devBoot:'تجهيز حساب المطور',users:'تعديل المستخدمين',save:'حفظ',cfg:'إعدادات',closeCfg:'إغلاق إعدادات',
 denyWrite:'رفض كتابة',denyAdminDevice:'رفض دخول جهاز مدير',devBlock:'حجب جهاز',devUnblock:'فك حجب جهاز',devKick:'طرد جهاز',
 serviceOn:'تشغيل تلقائي مع ويندوز',serviceOff:'إيقاف التشغيل التلقائي',bkEnc:'إعداد التشفير',preDeleteSnapshot:'نسخة أمان قبل حذف',
 conflict:'تعارض حفظ',rollbackFile:'رجوع من ملف'};
let _srvAud=null;
function srvAuditPanel(){
 if(!(window.NH&&NH.srvAudit))return '';
 return '<div class=sec id=srvaud><h4>\u{1F5A5} أحداث السيرفر (تحديث البرنامج · الرجوع للنسخة السابقة · فتح قاعدة بيانات)</h4>'
  +'<div id=srvaudbox><p class=hint>بيحمّل…</p></div></div>';
}
window.loadSrvAudit=async()=>{
 const box=document.getElementById('srvaudbox');if(!box)return;
 if(!(window.NH&&NH.srvAudit)){box.innerHTML='<p class=hint>أحداث السيرفر تظهر في نسخة السيرفر بس.</p>';return}
 if(_srvAud===null){_srvAud=await NH.srvAudit()}
 if(_srvAud===null){box.innerHTML='<p class=hint>مش عارف أقرأ أحداث السيرفر دلوقتي — جرّب تحديث الصفحة.</p>';return}
 if(!_srvAud.length){box.innerHTML='<p class=hint>مفيش أحداث على السيرفر لسه.</p>';return}
 const det=(x,kind)=>{try{const o=JSON.parse(x||'{}');const p=[];
   if(kind==='save'&&o.n)p.push('حفظ '+o.n+' سجل — نسخة '+o.version+(o.fixed?' · '+o.fixed+' تصحيح':''));
   if(kind==='users'&&o.n)p.push('قايمة المستخدمين: '+o.n+' مستخدم');
   if(o.file)p.push('القاعدة: '+o.file);if(o.from&&o.to)p.push(o.from+' → '+o.to);
   if(o.from&&!o.to)p.push('من: '+o.from);if(o.ip)p.push('الجهاز: '+o.ip);if(o.err)p.push('خطأ: '+o.err);
   return p.length?p.join(' · '):(typeof x==='string'?x:String(x||''))}catch(e){return String(x||'')}};
 box.innerHTML='<table class=ptbl><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>التفاصيل</th></tr>'
  +_srvAud.slice(0,80).map(r=>'<tr><td><small>'+esc(String(r.at||'').slice(0,16).replace('T',' '))+'</small></td><td>'+esc(r.u||'')+'</td><td>'
   +esc(SRV_AUD_AR[r.kind]||r.kind)+'</td><td><small>'+esc(det(r.detail,r.kind))+'</small></td></tr>').join('')+'</table>';
};
function VAudit(){const s=store();
 setTimeout(()=>{try{loadSrvAudit()}catch(e){}},30);
 const rows=(s.audit||[]).slice().reverse();
 const uf=audFilter.u||'',af=audFilter.a||'',df=audFilter.d||'';
 let list=rows.filter(r=>(!uf||r.u===uf)&&(!af||r.action===af)&&(!df||(r.d||String(r.at).slice(0,10))===df)).slice(0,400);
 const us=[...new Set(rows.map(r=>r.u).filter(Boolean))];
 let h='<div class=mtop><h3>🕵 سجل التدقيق ('+rows.length+')</h3></div>';
 h+='<div class=filters><select onchange="audSet(\'u\',this.value)"><option value="">كل المستخدمين</option>'+us.map(u=>'<option value="'+esc(u)+'"'+(u===uf?' selected':'')+'>'+esc(u)+'</option>').join('')+'</select>'
  +'<select onchange="audSet(\'a\',this.value)"><option value="">كل العمليات</option>'+Object.keys(AUD_AR).map(k=>'<option value="'+k+'"'+(k===af?' selected':'')+'>'+AUD_AR[k]+'</option>').join('')+'</select>'
  +'<input type=date value="'+esc(df)+'" onchange="audSet(\'d\',this.value)"></div>';
 h+='<div class=sec><table class=ptbl><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>على إيه</th><th>تفاصيل</th></tr>'
  +list.map(r=>'<tr><td><small>'+esc((r.d||String(r.at).slice(0,10))+(r.t?' '+r.t:' '+String(r.at).slice(11,16)))+'</small></td><td>'+esc(r.name||r.u)+'</td><td>'+esc(audAct(r.action))+'</td><td>'+esc((r.action==='view'&&r.detail)?r.detail:(r.entity||'')+(r.ref?' #'+r.ref:''))+'</td><td><small>'+esc(r.action==='view'?'—':(r.detail||''))+'</small></td></tr>').join('')+'</table></div>';
 h+=srvAuditPanel();
 h+='<div class="panel noprint"><button class="add sm" onclick="printAudit()">'+ICO.printer+' طباعة A4</button></div>';
 return h}
window.audSet=(k,v)=>{audFilter[k]=v||'';render()};
window.printAudit=()=>{const s=store(),rows=(s.audit||[]).slice().reverse().slice(0,400);
 const _srvRows=(_srvAud||[]).slice(0,80).map(r=>[String(r.at||'').slice(0,16).replace('T',' '),r.u||'',SRV_AUD_AR[r.kind]||r.kind,String(r.detail||'').slice(0,120)]);
 const bodySrv=_srvRows.length?('<div class=sec><h4>أحداث السيرفر</h4>'+PRINT.tbl(['الوقت','المستخدم','العملية','التفاصيل'],_srvRows)+'</div>'):'';
 const body=PRINT.tbl(['الوقت','المستخدم','العملية','على إيه','تفاصيل'],rows.map(r=>[(r.d||String(r.at).slice(0,10))+(r.t?' '+r.t:' '+String(r.at).slice(11,16)),r.name||r.u,audAct(r.action),((r.action==='view'&&r.detail)?r.detail:(r.entity||'')+(r.ref?' #'+r.ref:'')),{html:'<small>'+esc(r.action==='view'?'—':(r.detail||''))+'</small>'}]));
 const w=window.open('','_blank');if(!w)return toast('المتصفح منع فتح نافذة الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>سجل التدقيق</title><link rel=stylesheet href="style.css"></head><body>'+PRINT.doc({title:'سجل التدقيق',body:body+bodySrv})+'\n<script>window.onload=function(){window.print()}</script></body></html>');
 w.document.close()};


const session=()=>{try{return JSON.parse(localStorage.getItem(SKEY))}catch(e){return null}};
const setSession=u=>localStorage.setItem(SKEY,JSON.stringify({u,t:Date.now()}));
const clearSession=()=>localStorage.removeItem(SKEY);
function curUser(){const s=session();if(!s)return null;const us=usersStore();
 const u=us.users.find(x=>x.u===s.u);if(!u||u.disabled)return null;return u}
const isAdmin=()=>{const u=curUser();return !!(u&&(u.role==='admin'||u.role==='dev'))};   /* 0.36.100: المطور أعلى صلاحية */
function canPage(p){const u=curUser();if(!u)return false;
 /* 0.36.93: صفحة إعدادات المطور (GAMA SOLUTIONS) لحساب المطور بس — مش للمدير ولا أي دور تاني */
 if(p==='devset')return u.role==='dev';   /* 0.36.100: صفحة المطور للمطور بس — المدير مش بيشوفها */
 if(!modPageOn(p))return false;
 const par=PAGE_PARENT[p];if(par&&!modPageOn(par))return false;
 if(u.role==='admin'||u.role==='dev')return true;
 return u.perm.pages.includes(p)}
function canAct(a){const u=curUser();if(!u)return false;if(u.role==='admin'||u.role==='dev')return true;return u.perm.acts.includes(a)}
/* 0.36.94: المطور بيشوف أدوات التحديث/السيرفر في صفحته */
const isDevU=()=>{try{const u=curUser();return !!(u&&u.role==='dev')}catch(e){return false}};
const canUpd=()=>{try{return isDevU()}catch(e){return false}};   /* 0.36.102: التحديث للمطور بس */
function need(a){if(canAct(a))return true;toast('غير مسموح لك بالإجراء ده');return false}
async function verifyPass(pass,acc){try{return (await pbk(pass,acc.salt))===acc.hash}catch(e){return false}}

/* ===== الدخول ===== */
window.logout=async()=>{if(!(await ask('هترجع لشاشة الدخول.','تسجيل خروج؟','اخرج')))return;
 try{localStorage.setItem('nh.quick','0')}catch(e){}
 try{const u=curUser();AUD('login',u?'خروج مستخدم':'خروج',0,(u&&(u.name||u.u))||'');save(store())}catch(e){}
 clearSession();renderLogin()};
window.switchUser=()=>logout();

/* 0.36.93: زرار «نسخة احتياطية» لأي مستخدم — الملف بينزل على جهازه هو، مش على السيرفر */
window.quickBackup=async()=>{
 try{
  /* 0.36.111: فورمات واحد — .nhbak مشفر ومضغوط في نسخة السيرفر وفي نسخة الويب */
  if(window.NH&&typeof NH.backupDownload==='function'){
   toast('بنجهّز النسخة…');
   const n=await NH.backupDownload();
   if(n)toast('اتنزلت نسخة احتياطية على جهازك: '+n);
   return}
  if(typeof backupNow==='function'){return await backupNow()}
  const s=store(),us=usersStore();
  const payload={app:'el-nahas-hmis',ver:APP_VER,at:new Date().toISOString(),data:s,
   users:{ver:1,users:us.users.map(u=>{const c=Object.assign({},u);delete c.hash;delete c.salt;return c})}};
  const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
  const d=new Date(),p2=n=>String(n).padStart(2,'0');
  const name='nahhas-backup-'+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+'-'+p2(d.getHours())+p2(d.getMinutes())+'.json';
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{try{URL.revokeObjectURL(a.href);a.remove()}catch(e){}},2500);
  toast('اتنزلت نسخة احتياطية على جهازك: '+name);
 }catch(e){warn('مش عارف أعمل النسخة: '+((e&&e.message)||e),'النسخة الاحتياطية')}
};
/* 0.36.96: خانة إنشاء حساب المطور — بتظهر بس لو السيرفر قال إن ده جهاز السيرفر نفسه ومفيش حساب مطور */
function devInitBox(){
 let on=false;try{on=!!(window.NH&&typeof NH.devSetup==='function'&&NH.devSetup())}catch(e){on=false}
 if(!on)return '';
 return '<div class=devbox><b>🛠 إنشاء حساب المطور (GAMA SOLUTIONS)</b>'
  +'<p class=hint>مرة واحدة بس، ومن جهاز السيرفر نفسه. الباسورد 8 حروف/أرقام على الأقل — وده باسورد محمد شخصيًا، ما يتشاركش.</p>'
  +'<form id=dev-form><input name=p type=password placeholder="باسورد المطور" autocomplete=new-password required dir=ltr>'
  +'<input name=p2 type=password placeholder="اكتبه تاني" autocomplete=new-password required dir=ltr>'
  +'<button class=add>إنشاء حساب المطور</button></form></div>'}
function renderLogin(msg,ok){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 const hb=document.querySelector('.hbtns');if(hb)hb.innerHTML='<span class=who>v'+APP_VER+'</span>';
 document.getElementById('app').innerHTML='<div class=gate><img src="img/logo.png" alt="" class=gate-logo>'
  +'<h2>مستشفى النحاس التخصصي <small>دخول</small></h2><p class=gate-en>EL NAHAS SPECIALIZED HOSPITAL</p>'
  +(msg?'<p class="'+(ok?'lg-ok':'lg-err')+'">'+esc(msg)+'</p>':'')
  +'<form id=lg-form><input name=u placeholder="اسم المستخدم" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=current-password required dir=ltr>'
  +'<button class=add>دخول</button></form>'
  +devInitBox()
  +'<p class=hint>أول مرة على الجهاز ده؟ <a href="#" onclick="renderSetup();return false"><b>اعمل حساب المدير</b></a></p>'
  +quickBtn()
  +(updIsServer()
     ?'<p class=hint>الحساب والبيانات على سيرفر المستشفى — نفس الحساب بيشتغل من أي جهاز على الشبكة.</p>'
     :'<p class=hint>الحساب والبيانات تُحفظ في هذا المتصفح فقط — وليست نفس حساب نسخة السيرفر على الكمبيوتر.</p>')
  +'<p class=hint>الإصدار '+APP_VER+'</p></div>';
 const _df=document.getElementById('dev-form');
 if(_df)_df.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(_df);
  const p1=String(d.get('p')||''),p2=String(d.get('p2')||'');
  if(p1.length<8)return renderLogin('الباسورد 8 حروف/أرقام على الأقل');
  if(p1!==p2)return renderLogin('الباسوردين مش زي بعض');
  const r=await NH.devInit(p1);
  if(!r||!r.ok)return renderLogin((r&&r.msg)||'مش عارف أعمل الحساب');
  return renderLogin('تم — اتعمل حساب المطور. سجّل دخول باسم gama',true)};
 const f=document.getElementById('lg-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const un=String(d.get('u')||'').trim(),pw=String(d.get('p')||'');
  const us=usersStore(),acc=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase());
  if(!acc)return renderLogin('لا توجد مستخدم بالاسم ده');
  if(acc.disabled)return renderLogin('المستخدم متوقف — كلم مدير المستشفى');
  if(!(await verifyPass(pw,acc)))return renderLogin('كلمة السر غلط');
  setSession(acc.u);route='today';render()}}

const isTrialWeb=()=>{try{return !updIsServer()}catch(e){return true}};
/* 0.36.27: الدخول السريع كمدير اتقفل نهائيًا — ممنوع أي حد يبقى مدير من غير كلمة سر */
window.quickAdmin=()=>{toast('الدخول السريع اتقفل — سجّل الدخول بكلمة السر')};
const quickBtn=()=>isTrialWeb()?'<div class=trialbox><b>نسخة تجربة على المتصفح</b><br>النظام الحقيقي هو برنامج السيرفر (El-Nahas-Server.exe) على كمبيوتر المستشفى. البيانات هنا على هذا المتصفح فقط.<br><b>الدخول بكلمة السر بس</b> — الدخول السريع اتقفل.</div>':'';
function renderSetup(msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 document.getElementById('app').innerHTML='<div class=gate><img src="img/logo.png" alt="" class=gate-logo>'
  +'<h2>أول مرة</h2><p class=gate-en>EL NAHAS SPECIALIZED HOSPITAL</p><p class=hint>اعمل حساب المدير (صاحب المستشفى). منه هتضيف الموظفين وتحدد كل واحد يشوف إيه.</p>'
  +(msg?'<p class="'+(ok?'lg-ok':'lg-err')+'">'+esc(msg)+'</p>':'')
  +'<form id=st-form><input name=name placeholder="اسمك (بيظهر فوق)" required>'
  +'<input name=u placeholder="اسم المستخدم للدخول" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=new-password required dir=ltr>'
  +'<input name=p2 type=password placeholder="كلمة السر تاني" autocomplete=new-password required dir=ltr>'
  +'<button class=add>إنشاء الحساب</button></form>'
  +devInitBox()
  +'<p class=hint>عندك حساب بالفعل على الجهاز ده؟ <a href="#" onclick="renderLogin();return false"><b>دخول</b></a></p>'
  +quickBtn()
  +'<p class=hint>الإصدار '+APP_VER+' — بياناتك بتتحفظ على الجهاز.</p></div>';
 const f=document.getElementById('st-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const name=String(d.get('name')||'').trim(),un=String(d.get('u')||'').trim(),p1=String(d.get('p')||''),p2=String(d.get('p2')||'');
  if(un.length<3)return renderSetup('اسم المستخدم 3 حروف على الأقل');
  if(p1.length<4)return renderSetup('كلمة السر 4 حروف/أرقام على الأقل');
  if(p1!==p2)return renderSetup('كلمتا السر غير متطابقتين');
  const us=usersStore();if(us.users.some(x=>x.u.toLowerCase()===un.toLowerCase()))return renderSetup('الاسم هذا مستخدم');
  const salt=rnd(16);
  us.users.push({u:un,name:name||un,role:'admin',salt,hash:await pbk(p1,salt),disabled:false,
   perm:{pages:PAGE_DEF.map(x=>x[0]),acts:ACT_DEF.map(x=>x[0])},created:Date.now()});
  saveUsers(us);setSession(un);route='today';render();toast('تم حساب المدير')}}

function bootAuth(){const us=usersStore();if(!us.users.length)return renderSetup();
 const u=curUser();if(!u){
  if(isTrialWeb()){try{if(localStorage.getItem('nh.quick')==='1'){
    const a=us.users.find(x=>x.role==='admin'&&!x.disabled);
    if(a){setSession(a.u);route=homePage();return render()}}}catch(e){}}
  clearSession();return renderLogin()}
 const h=decodeURIComponent(String(location.hash||'').replace(/^#/,''));
 const _sv=(()=>{try{return localStorage.getItem('nahhas.route')||''}catch(e){return ''}})();
 route=(h&&canPage(pageOf(h)))?h:((_sv&&canPage(pageOf(_sv)))?_sv:homePage());render()}

/* ===== إدارة المستخدمين ===== */
/* مصفوفة الصلاحيات: كل الشاشات × كل المستخدمين */
function permCell(u,k,kind){
 const on=u.role==='admin'||(kind==='page'?(u.perm.pages||[]).includes(k):(u.perm.acts||[]).includes(k));
 return on?'<span class=ok>✓</span>':'<span class=hint>—</span>'}
function VPerms(){const us=usersStore().users.slice().sort((a,b)=>String(a.u).localeCompare(String(b.u)));
 const heads=[{t:'الشاشة',w:'22%'}].concat(us.map(u=>({t:u.name||u.u})));
 const rows=PAGE_DEF.map(([k,l])=>[{html:'<b>'+esc(l)+'</b>'}].concat(us.map(u=>({html:permCell(u,k,'page')}))));
 const rowsA=ACT_DEF.map(([k,l])=>[{html:esc(l)}].concat(us.map(u=>({html:permCell(u,k,'act')}))));
 return '<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
 +'<div class=panel><h3>🔐 مصفوفة الصلاحيات</h3>'
 +'<p class=hint>الصفوف = الشاشات والأزرار. الأعمدة = المستخدمين. ✓ تعني مسموح، — تعني ممنوع. المدير لديه كل الصلاحيات دائمًا.</p>'
 +'<div class=fbtns><button class="add sm" onclick="go(\'perms-print\')">'+ICO.printer+' طباعة المصفوفة</button>'
 +'<button class="add sm grey" onclick="go(\'settings\')">رجوع</button></div></div>'
 +'<div class=sec><h3>الشاشات</h3>'+PRINT.tbl(heads,rows)+'</div>'
 +'<div class=sec><h3>الأزرار الحساسة</h3>'+PRINT.tbl(heads,rowsA)+'</div>'}
function VPermsPrint(){const us=usersStore().users.slice().sort((a,b)=>String(a.u).localeCompare(String(b.u)));
 const heads=[{t:'الشاشة / الصلاحية',w:'26%'}].concat(us.map(u=>({t:u.name||u.u})));
 const rows=PAGE_DEF.map(([k,l])=>[l].concat(us.map(u=>({html:permCell(u,k,'page')}))))
  .concat([[{html:'<b>الأزرار الحساسة</b>'}].concat(us.map(()=>({html:''})))])
  .concat(ACT_DEF.map(([k,l])=>[l].concat(us.map(u=>({html:permCell(u,k,'act')})))));
 return '<div class=crumb><a href="#" onclick="go(\'perms\');return false">← مصفوفة الصلاحيات</a></div>'
 +PRINT.doc({title:'مصفوفة الصلاحيات',sub:'من يرى ماذا ويعمل ماذا',
   meta:['عدد المستخدمين : '+us.length,'التاريخ : '+fdate(TODAY())],
   body:PRINT.tbl(heads,rows),
   note:'المستخدمون: '+us.map(u=>u.u+' ('+(u.role==='admin'?'مدير':(ROLES[u.role]?ROLES[u.role].label:'موظف'))+')').join(' — '),
   signs:['مدير المستشفى','مسؤول النظام']})
 +PRINT.bar('perms')}
function VUsers(){const us=usersStore();
 /* 0.36.105: حساب المطور مش ظاهر في قايمة المستخدمين غير للمطور */
 const _vu=isDevU()?us.users:us.users.filter(x=>x.role!=='dev');
 let h='<h3>المستخدمين</h3><div class=panel><p class=hint>كل مستخدم يرى الصفحات والأزرار التي تحددها له. المدير يرى كل شيء.</p>';
 h+=_vu.map(u=>'<div class=invrow><span class=no>'+esc(u.u)+'</span><span class=m><b>'+esc(u.name||u.u)+'</b><br><small>'
  +(u.role==='admin'?'مدير':(ROLES[u.role]?ROLES[u.role].label:'موظف'))+(u.disabled?' · متوقف':'')+' · '
  +(u.role==='admin'?'كل الصلاحيات':(u.perm.pages.length+' صفحة'))+'</small></span>'
  +'<button class="add sm" onclick="go(\'user-'+encodeURIComponent(u.u)+'\')">تعديل</button></div>').join('');
 h+='<div class=fbtns><button class="add sm" onclick="go(\'user-new\')">➕ مستخدم جديد</button>'
  +'<button class="add sm grey" onclick="go(\'perms\')">🔐 مصفوفة الصلاحيات</button></div></div>';
 h+='<h3>الأدوار وصلاحياتها</h3><div class=panel><p class=hint>دي الأدوار الجاهزة — تختار الدور للمستخدم فيتعين له الصلاحيات دي، وتقدر تعدّلها بعدين من مصفوفة الصلاحيات.</p>'
  +Object.entries(ROLES).map(([k,v])=>{
    if(k==='admin'||k==='user')return '';
    const acts=(v.acts||[]).map(a=>{const d=ACT_DEF.find(x=>x[0]===a);return d?d[1]:a});
    return '<div class=invrow><span class=no><b>'+esc(v.label)+'</b></span><span class=m><small>'
      +(v.pages||[]).length+' صفحة · '+(v.acts||[]).length+' صلاحية'
      +(acts.length?'<br>'+esc(acts.slice(0,10).join(' · '))+(acts.length>10?' …':''):'')+'</small></span></div>'}).join('')
  +'<div class=invrow><span class=no><b>مدير النظام</b></span><span class=m><small>كل الصفحات وكل الصلاحيات — ومش بيتقفل</small></span></div>'
  +'<div class=invrow><span class=no><b>مخصص</b></span><span class=m><small>تبدأ فاضية وتحدد الصلاحيات بنفسك</small></span></div>'
  +'</div>';
 return h}

function VUser(key){const us=usersStore();const isNew=key==='new';
 const u=isNew?{u:'',name:'',role:'reception',perm:{pages:ROLES.reception.pages.slice(),acts:ROLES.reception.acts.slice()},disabled:false}:us.users.find(x=>x.u===key);
 if(!u)return '<p class=hint>المستخدم غير موجود.</p>';
 if(u.role==='dev'&&!isDevU())return '<p class=hint>المستخدم غير موجود.</p>';   /* 0.36.105 */
 const dis=isNew?'':' readonly';
 let h='<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
 +'<form class=fcard onsubmit="userSave(event,\''+encodeURIComponent(isNew?'':u.u)+'\')"><h3>'+(isNew?'مستخدم جديد':'تعديل '+esc(u.name||u.u))+'</h3>'
 +'<label>الاسم<input name=name value="'+esc(u.name||'')+'" placeholder="اسم الموظف" required></label>'
 +'<label>اسم المستخدم<input name=u value="'+esc(u.u)+'" dir=ltr required'+dis+'></label>'
 +'<label>'+(isNew?'كلمة السر':'كلمة سر جديدة (اتركها فارغة إن لم ترغب في تغييرها)')+'<input name=p type=password dir=ltr autocomplete=new-password'+(isNew?' required':'')+'></label>';
 if(!isNew&&u.role==='admin')h+='<p class=hint>هذا حساب المدير — يرى كل شيء ويضيف المستخدمين.</p>';
 else{
  h+='<label>الوظيفة<select name=role onchange="rolePre(this.value)">'+Object.entries(ROLES).map(([k,v])=>'<option value="'+k+'" '+(u.role===k?'selected':'')+'>'+v.label+'</option>').join('')+'</select></label>';
  h+='<h4>الصفحات المسموحة</h4><div class=permgrid>'+PAGE_DEF.filter(([k])=>k!=='devset').map(([k,l])=>'<label class=chk><input type=checkbox name=pg value="'+k+'"'+(u.perm.pages.includes(k)?' checked':'')+'> '+l+'</label>').join('')+'</div>';
  h+='<h4>أزرار حساسة</h4><div class=permgrid>'+ACT_DEF.map(([k,l])=>'<label class=chk><input type=checkbox name=ac value="'+k+'"'+(u.perm.acts.includes(k)?' checked':'')+'> '+l+'</label>').join('')+'</div>';
  h+='<label class=chk><input type=checkbox name=dis'+(u.disabled?' checked':'')+'> حساب متوقف (مايقدرش يدخل)</label>';
 }
 h+='<div class=fbtns><button class=add>حفظ</button>';
 if(!isNew)h+='<button type=button class="add sm grey" onclick="userReset(\''+encodeURIComponent(u.u)+'\')">إعادة تعيين كلمة السر</button>';
 if(!isNew&&u.role!=='admin')h+='<button type=button class=delbtn onclick="userDel(\''+encodeURIComponent(u.u)+'\')">حذف المستخدم</button>';
 h+='</div></form>';
 return h}
window.rolePre=k=>{const r=ROLES[k];if(!r)return;
 document.querySelectorAll('input[name=pg]').forEach(x=>x.checked=r.pages.includes(x.value));
 document.querySelectorAll('input[name=ac]').forEach(x=>x.checked=r.acts.includes(x.value))};
window.userSave=async(ev,key)=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target));const us=usersStore();
 const un=String(f.u||'').trim(),name=String(f.name||'').trim(),pw=String(f.p||'');
 if(!un)return warn('أدخل اسم المستخدم','الاسم');
 const dup=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase()&&x.u!==key);
 if(dup)return warn('الاسم هذا مستخدم بالفعل','اسم المستخدم');
 if(!isDevU()&&un.toLowerCase()==='gama')return warn('اسم المستخدم ده محجوز للمطور','اسم المستخدم');   /* 0.36.105 */
 let u=key?us.users.find(x=>x.u===key):null;
 if(u&&u.role==='dev'&&!isDevU())return warn('حساب المطور مايتعدلش من هنا','غير مسموح');   /* 0.36.105 */
 if(!u){const salt=rnd(16);u={u:un,name:name||un,role:'user',salt,hash:await pbk(pw,salt),disabled:false,perm:{pages:[],acts:[]},created:Date.now()};us.users.push(u)}
 u.name=name||u.u;
 if(pw){if(pw.length<4)return warn('كلمة السر 4 حروف/أرقام على الأقل','كلمة السر');u.salt=rnd(16);u.hash=await pbk(pw,u.salt)}
 if(u.role!=='admin'){
  u.role=String(f.role||'user');
  const pg=[...ev.target.querySelectorAll('input[name=pg]:checked')].map(x=>x.value);
  const ac=[...ev.target.querySelectorAll('input[name=ac]:checked')].map(x=>x.value);
  u.perm={pages:pg,acts:ac};u.disabled=!!(ev.target.querySelector('input[name=dis]')||{}).checked;
 }
 saveUsers(us);toast('اتحفظ ✅');go('settings')};
window.userReset=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 if(u.role==='dev'&&!isDevU())return warn('حساب المطور مايتعدلش من هنا','غير مسموح');   /* 0.36.105 */
 const np=await prompt2('أدخل كلمة السر الجديدة للمستخدم '+u.u);
 if(!np)return;if(String(np).length<4)return warn('كلمة السر 4 حروف/أرقام على الأقل','كلمة السر');
 u.salt=rnd(16);u.hash=await pbk(String(np),u.salt);saveUsers(us);toast('اتغيرت كلمة السر')};
/* 0.36.39: ممنوع حذف مستخدم نهائيًا — تعطيل مع سبب، والحساب يفضل في السجل */
window.userDel=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 if(u.role==='dev'&&!isDevU())return warn('حساب المطور مايتعدلش من هنا','غير مسموح');   /* 0.36.105 */
 if(!(await ask('المستخدم '+u.u+' هيتعطّل ومش هيقدر يدخل. الحساب وسجله هيفضلوا محفوظين.','تعطيل المستخدم؟','كمّل')))return;
 const why=await prompt2('سبب التعطيل (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب التعطيل','السبب');
 u.disabled=true;u.disabledReason=String(why).trim();u.disabledBy=(curUser()||{}).name||'';u.disabledAt=new Date().toISOString();
 AUD('lock','مستخدم',0,'تعطيل المستخدم '+u.u+' — السبب: '+u.disabledReason);
 saveUsers(us);toast('اتعطّل المستخدم');go('settings')};
window.userEnable=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 if(u.role==='dev'&&!isDevU())return warn('حساب المطور مايتعدلش من هنا','غير مسموح');   /* 0.36.105 */
 if(!isAdmin())return toast('غير مسموح');
 u.disabled=false;u.disabledReason='';AUD('unlock','مستخدم',0,'إعادة تشغيل المستخدم '+u.u);
 saveUsers(us);toast('اتشغّل');go('settings')};

/* prompt2: إدخال نص جوه الصفحة (prompt() مش شغال في برنامج الكمبيوتر) */
function prompt2(title,val){return new Promise(res=>{const d=document.createElement('div');d.className='p2wrap';
  d.innerHTML='<div class=p2box><h4>'+esc(title)+'</h4><input id=p2in type=text value="'+esc(val||'')+'" dir=ltr><div class=fbtns><button class=add id=p2ok>موافق</button><button class="add sm grey" id=p2no>إلغاء</button></div></div>';
  document.body.appendChild(d);
  const inp=d.querySelector('#p2in');inp.focus();
  d.querySelector('#p2ok').onclick=()=>{const x=inp.value;d.remove();res(x)};
  d.querySelector('#p2no').onclick=()=>{d.remove();res(null)};
  inp.onkeydown=e=>{if(e.key==='Enter'){const x=inp.value;d.remove();res(x)}}})}

/* 0.36.5: اختيار من قائمة منسدلة (بدل الكتابة اليدوية) */
function promptSel(title,opts,def){return new Promise(res=>{
 const list=(opts||[]).filter((v,i,a)=>v&&a.indexOf(v)===i);
 const d=document.createElement('div');d.className='p2wrap';
 d.innerHTML='<div class=p2box><h4>'+esc(title)+'</h4><select id=p2sel>'+
  list.map(o=>'<option'+(o===def?' selected':'')+'>'+esc(o)+'</option>').join('')+
  '</select><div class=fbtns><button class=add id=p2ok>موافق</button><button class="add sm grey" id=p2no>إلغاء</button></div></div>';
 document.body.appendChild(d);
 d.querySelector('#p2ok').onclick=()=>{const x=d.querySelector('#p2sel').value;d.remove();res(x)};
 d.querySelector('#p2no').onclick=()=>{d.remove();res(null)}})}
window.promptSel=promptSel;
window.deptAdd=e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.departments.push({id:nid(s,'departments'),name});save(s);render();toast('تمت الإضافة القسم')};
window.deptDel=async id=>{const s=store(),d=(s.departments||[]).find(x=>x.id===id);if(!d)return;
 if((s.beds||[]).some(b=>+b.dept===id))return warn('القسم يحتوي على أسرّة — احذف الأسرّة أولًا','غير ممكن');
 if((s.moves||[]).some(m=>+m.dept===id))return warn('هذا القسم به حركات صرف من المخزن — لا يمكن حذفه','غير ممكن');
 if(!(await ask('القسم "'+d.name+'" سيُحذف.','حذف القسم؟','احذف')))return;
 softDel(s,'departments',id);save(s);render()};
const canRoomRate=()=>{try{return isAdmin()||canAct('roomRate')}catch(e){return false}};
window.roomTypeAdd=async e=>{e.preventDefault();if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();const chk=moneyNum(f.price,'سعر الليلة');
 if(!name)return warn('اكتب اسم النوع','اسم النوع');
 if(!chk.ok)return warn(chk.msg,'سعر الليلة');
 const rt=roomTypes(s);if(rt.some(t=>String(t.name).trim()===name))return warn('فيه نوع بنفس الاسم','نوع مكرر');
 rt.push({id:(rt.reduce((m,t)=>Math.max(m,+t.id||0),0))+1,name:name,price:chk.val});
 AUD('cfg','سعر غرفة',0,'إضافة نوع غرفة «'+name+'» بسعر '+num(chk.val)+' ج لليلة');
 save(s);render();toast('اتضاف نوع الغرفة')};
/* 0.36.119: تعديل سعر نوع الغرفة من صفحة الأسعار والخدمات على طول (نفس التعريف اللي في الإعدادات) */
window.rtPrice=(id,v)=>{if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 const s=store(),t=roomTypeOf(s,id);if(!t)return;
 const chk=moneyNum(v,'سعر الليلة');if(!chk.ok)return warn(chk.msg,'سعر الليلة');
 const old=r2(t.price);if(old===chk.val)return;
 t.price=chk.val;
 AUD('cfg','سعر غرفة',t.id,'سعر الليلة لنوع «'+t.name+'» من '+num(old)+' إلى '+num(t.price)+' ج');
 save(s);render();toast('اتحفظ سعر «'+t.name+'» — '+num(t.price)+' ج لليلة')};
window.roomTypeEdit=async id=>{if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 const s=store(),t=roomTypeOf(s,id);if(!t)return;
 const nm=await prompt2('اسم النوع',t.name);if(nm===null)return;if(!String(nm).trim())return warn('اكتب اسم النوع','اسم النوع');
 const pr=await prompt2('سعر الليلة (ج)',String(t.price));if(pr===null)return;
 const chk=moneyNum(pr,'سعر الليلة');if(!chk.ok)return warn(chk.msg,'سعر الليلة');
 const _oldN=t.name,_oldP=r2(t.price);
 t.name=String(nm).trim();t.price=chk.val;
 AUD('cfg','سعر غرفة',t.id,'تعديل نوع «'+_oldN+'»: الاسم «'+t.name+'» — السعر من '+num(_oldP)+' إلى '+num(t.price)+' ج لليلة');
 save(s);render();toast('اتعدل النوع — الإقامات المفتوحة محفوظة بسعرها')};
window.roomTypeDel=async id=>{if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 const s=store(),t=roomTypeOf(s,id);if(!t)return;
 if((s.beds||[]).some(b=>+b.rtype===+id))return warn('النوع مستخدم في غرف — غيّر نوع الغرف الأول','غير ممكن');
 if(!(await ask('النوع «'+t.name+'» هيتشال من القايمة.','حذف النوع؟','احذف')))return;
 s.cfg.roomTypes=roomTypes(s).filter(x=>+x.id!==+id);
 AUD('cfg','سعر غرفة',id,'حذف نوع غرفة «'+t.name+'» (كان '+num(t.price)+' ج)');save(s);render()};
window.bedsBulkType=async()=>{if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 const s=store(),names=roomTypes(s).map(t=>t.name);
 if(!names.length)return warn('أضف نوع غرفة الأول','مفيش أنواع');
 const pick=await promptSel('نوع الغرفة لكل الأسرّة اللي بدون نوع',names,names[0]);if(pick===null)return;
 const t=roomTypes(s).find(x=>x.name===pick);if(!t)return;
 const miss=(s.beds||[]).filter(b=>!b.rtype||!roomTypeOf(s,b.rtype));
 if(!miss.length)return toast('كل الأسرّة ليها نوع بالفعل');
 if(!(await ask('هيتحدد نوع «'+t.name+'» ('+num(t.price)+' ج/ليلة) لـ'+miss.length+' سرير بدون نوع.','ضبط أنواع الأسرّة؟','اضبط')))return;
 miss.forEach(b=>{b.rtype=t.id});
 AUD('cfg','سعر غرفة',0,'ضبط نوع «'+t.name+'» لـ'+miss.length+' سرير');
 save(s);render();toast('اتظبط نوع '+miss.length+' سرير')};
window.bedTypeEdit=async id=>{if(!canRoomRate())return warn('تعديل نوع الغرفة وسعرها صلاحية مدير','غير مسموح');
 const s=store(),b=bedObj(s,id);if(!b)return;
 const _before=bedRate(s,id);
 const names=roomTypes(s).map(t=>t.name);if(!names.length)return warn('أضف نوع غرفة الأول','مفيش أنواع');
 const cur=(roomTypeOf(s,b.rtype)||{}).name||names[0];
 const pick=await promptSel('نوع الغرفة',names,cur);if(pick===null)return;
 const t=roomTypes(s).find(x=>x.name===pick);b.rtype=t?t.id:0;
 const pr=await prompt2('سعر الليلة لهذه الغرفة (سيبه فاضي لاستخدام سعر النوع: '+num(t?t.price:0)+' ج)',''+(b.price!=null?b.price:''));
 if(pr===null)return;
 if(String(pr).trim()==='')b.price=null;else{const chk=moneyNum(pr,'سعر الليلة');if(!chk.ok)return warn(chk.msg,'سعر الليلة');b.price=chk.val}
 const _after=bedRate(s,id);
 AUD('cfg','سعر غرفة',id,'غرفة '+bedName(s,id)+': النوع من «'+(_before.type||'—')+'» إلى «'+(_after.type||'—')+'» — السعر من '+num(_before.price)+' إلى '+num(_after.price)+' ج');
 save(s);render();toast('اتظبطت الغرفة')};
window.bedAdd=(e,dept)=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.beds.push({id:nid(s,'beds'),dept:+dept,name});save(s);render();toast('تمت الإضافة السرير')};
window.bedDel=async id=>{const s=store();if(admAtBed(s,id))return warn('السرير مشغول','غير ممكن');
 if(!(await ask('سيُحذف السرير من القسم.','حذف السرير؟','احذف')))return;
 softDel(s,'beds',id);save(s);render()};
window.orRoomAdd=e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.ors.push({id:nid(s,'ors'),name});save(s);render();toast('اتضافت الغرفة')};
window.orRoomDel=async id=>{const s=store();
 if(!(await ask('ستُحذف الغرفة من القائمة.','حذف الغرفة؟','احذف')))return;
 softDel(s,'ors',id);save(s);render()};

/* ===== المرحلة التانية: الأقسام الداخلية، الطوارئ، العمليات، طلبات المعمل والأشعة ===== */
const deptName=(s,id)=>{const d=(s.departments||[]).find(x=>x.id===+id);return d?d.name:''};
const ccName=(s,id)=>{const c=(s.costCenters||[]).find(x=>x.id===+id);return c?c.name:''};
const expCatName=(s,id)=>{const c=(s.expCats||[]).find(x=>x.id===+id);return c?c.name:''};
const expCat=(s,id)=>(s.expCats||[]).find(x=>x.id===+id);
const bedName=(s,id)=>{const b=(s.beds||[]).find(x=>x.id===+id);return b?b.name:''};
/* 0.36.34: أنواع الغرف وأسعارها — سعر النوع افتراضي، وسعر الغرفة يتعدله لو حب */
const roomTypes=s=>{if(!Array.isArray(s.cfg.roomTypes)||!s.cfg.roomTypes.length)
 s.cfg.roomTypes=[{id:1,name:'عادية',price:600},{id:2,name:'فندقية',price:900}];
 return s.cfg.roomTypes};
const roomTypeOf=(s,id)=>(roomTypes(s)).find(t=>+t.id===+id)||null;
const bedObj=(s,id)=>(s.beds||[]).find(b=>+b.id===+id)||null;
/* سعر الليلة الفعلي للسرير: سعر الغرفة لو محدد، وإلا سعر نوعها */
function bedRate(s,bedId){const b=bedObj(s,bedId);if(!b)return {price:0,type:'',typeId:0,override:false};
 const t=roomTypeOf(s,b.rtype);
 const ov=(b.price!=null&&b.price!=='')?+b.price:null;
 return {price:ov!=null?ov:(t?+t.price||0:0),type:t?t.name:'',typeId:t?+t.id:0,override:ov!=null}}
/* عدد الليالي والأيام بين وقتين */
/* 0.36.34: الحساب بالليلة — عدد الليالي = فرق التواريخ (يوم الخروج مش محسوب)، وأقل حاجة ليلة واحدة */
function stayCount(fromISO,toISO){
 const a=fromISO?new Date(fromISO):null,b=toISO?new Date(toISO):new Date();
 if(!a||isNaN(a)||isNaN(b))return {nights:0,days:0};
 const dayA=new Date(a.getFullYear(),a.getMonth(),a.getDate()),dayB=new Date(b.getFullYear(),b.getMonth(),b.getDate());
 const days=Math.max(0,Math.round((dayB-dayA)/86400000));
 return {nights:Math.max(1,days),days:days}}
/* 0.36.83: نص الليالي بالعربي السليم + تطبيق الخروج في مكان واحد */
const nightsTxt=n=>{n=+n||0;return n===1?'ليلة واحدة':n===2?'ليلتان':num(n)+' ليالي'};
function admNightsNow(a){return stayCount(a.atInISO||a.dateIn,a.atOutISO||new Date().toISOString()).nights}
const _finTxt=(s,a)=>{const v=a.finalInv?(s.invoices||[]).find(x=>+x.id===+a.finalInv):null;
 return v?' — فاتورة نهائية '+v.no+' بـ '+num(invTotal(v))+' ج':''};
/* 0.36.84: إجمالي الإقامة المفوتر لمريض — بند «إقامة» يدوي أو تلقائي، مرة واحدة لكل ليلة */
function stayBilledInfo(s,a){
 const from=String(a.dateIn||'').slice(0,10),to=String(TODAY()).slice(0,10);
 const rows=(s.charges||[]).filter(c=>+c.patient===+a.patient&&String(c.kind||'')==='إقامة'&&!c.canceled
  &&((+c.adm&&+c.adm===+a.id)||(!+c.adm&&String(c.date||'').slice(0,10)>=from&&String(c.date||'').slice(0,10)<=to)));
 const byDay={};
 rows.forEach(c=>{const d=String(c.date||'').slice(0,10),n=r2(+c.net||0),q=Math.max(1,+c.qty||1);
  const cur=byDay[d];if(!cur||n>cur.net)byDay[d]={net:n,q:q}});
 let net=0,nights=0;Object.keys(byDay).forEach(d=>{net=r2(net+byDay[d].net);nights+=byDay[d].q});
 return {net:net,nights:nights,n:rows.length}}
async function admApplyDischarge(s,a,iso){
 if(a.status==='discharged'||a._dischBusy)return null;
 a._dischBusy=1;
 try{
 /* 0.36.84: الفوترة الأول وبعدها البوابة على الرصيد الفعلي */
 const _snapChg=JSON.stringify(s.charges||[]),_snapInv=JSON.stringify(s.invoices||[]);
 const st=stayCount(a.atInISO||a.dateIn,iso);
 a.status='discharged';a.dateOut=TODAY();a.atOut=NOWT();a.atOutISO=iso;
 a.nights=st.nights;a.days=st.days;
 /* 0.36.84: لو الإقامة اتفوترت قبل الخروج متتحسبش تاني */
 const _bi0=stayBilledInfo(s,a);
 try{const per=stayPeriods(s,a,iso);
  const _totN=per.reduce((t,x)=>t+(+x.nights||0),0);
  let _need=Math.max(0,_totN-(+_bi0.nights||0));
  if(_need>0){const _gen=[];
   for(let i=per.length-1;i>=0&&_need>0;i--){const px=per[i];
    if(!(px.nights>0)||!(px.price>0))continue;
    const take=Math.min(_need,px.nights);_gen.push({px:px,take:take});_need-=take}
   _gen.forEach(g=>{s.charges=s.charges||[];
    s.charges.push({id:nid(s,'charges'),patient:+a.patient,date:TODAY(),kind:'إقامة',
     desc:(g.px.type?'غرفة '+g.px.type:'غرفة')+' — '+nightsTxt(g.take)+' × '+num(g.px.price),
     qty:g.take,price:g.px.price,net:r2(g.take*g.px.price),adm:a.id,bed:g.px.bed,
     by:(curUser()||{}).name||(curUser()||{}).u||''})})}
  a.stayAmt=r2(stayBilledInfo(s,a).net)}catch(e){}
 if(Array.isArray(a.periods)&&a.periods.length){const lp=a.periods[a.periods.length-1];if(lp&&!lp.to)lp.to=iso}
 /* 0.36.83: الخروج بيعمل فاتورة نهائية بكل خدمة لسه ما اتحسبتش على فاتورة — مفيش خدمة تتنسى */
 let _newInv=null;
 try{_newInv=billUnbilled(s,a.patient,'فاتورة خروج — تنويم '+a.no,a.dateIn);if(_newInv)a.finalInv=_newInv.id}catch(e){}
 /* الرصيد الفعلي بعد فوترة الإقامة والخدمات */
 const due=r2(patBalance(s,a.patient));
 let overBy='';
 if(due>0.01){
  const _undo=()=>{try{s.charges=JSON.parse(_snapChg)}catch(e){};try{s.invoices=JSON.parse(_snapInv)}catch(e){}
   delete a.finalInv;a.status='active';a.dateOut='';a.atOut='';a.atOutISO='';a.nights=0;a.days=0;};
  if(!isAdmin()){_undo();warn('المريض عليه مستحقات '+num(due)+' ج بعد فوترة الإقامة والخدمات. لازم تصفية الحساب أو اعتماد المدير.','مستحقات غير مسددة');return null}
  const why=await prompt2('المريض عليه '+num(due)+' ج. سبب الخروج على مسؤولية المدير (إجباري)','');
  if(why===null){_undo();return null}
  if(!String(why).trim()){_undo();warn('لازم تكتب سبب الخروج','سبب الخروج');return null}
  overBy=String(why).trim()}
 if(overBy){a.dischargeOverride={reason:overBy,by:(curUser()||{}).name||(curUser()||{}).u||'',at:NOWT(),due:due};
  AUD('edit','تنويم',a.id,'خروج على مسؤولية المدير — مستحقات '+num(due)+' ج — السبب: '+overBy)}
 return st;
 }finally{delete a._dischBusy}}
/* إجمالي الإقامة: كل فترة (غرفة) بسعرها وعدد لياليها */
function stayPeriods(s,a,toISO){
 const end=toISO||new Date().toISOString();
 let ps=(a.periods||[]).slice();
 if(!ps.length)ps=[{bed:a.bed,rtype:a.roomType,rtypeName:a.roomTypeName,price:a.nightRate,from:a.atInISO||a.dateIn,to:end}];
 return ps.map((x,i)=>{
  const from=x.from||a.atInISO||a.dateIn;
  const to=x.to||(i===ps.length-1?end:(ps[i+1]&&ps[i+1].from)||end);
  const n=stayCount(from,to).nights;
  return {bed:x.bed,rtype:x.rtype,type:x.rtypeName||(roomTypeOf(s,x.rtype)||{}).name||'',
   price:+x.price||0,nights:n,amt:r2(n*(+x.price||0)),from:from,to:to}})}
const admAtBed=(s,bed)=>(s.admissions||[]).find(a=>+a.bed===+bed&&a.status==='active');
const activeAdm=s=>(s.admissions||[]).filter(a=>a.status==='active');
const patAdm=(s,pid)=>(s.admissions||[]).find(a=>+a.patient===+pid&&a.status==='active');
const patAdms=(s,pid)=>(s.admissions||[]).filter(a=>+a.patient===+pid).sort((a,b)=>String(b.dateIn).localeCompare(String(a.dateIn)));
const openEr=s=>(s.er||[]).filter(c=>c.status==='waiting'||c.status==='to_clinic');
const patEr=(s,pid)=>(s.er||[]).filter(c=>+c.patient===+pid).sort((a,b)=>String(b.arrived).localeCompare(String(a.arrived)));
const patOr=(s,pid)=>(s.surgeries||[]).filter(x=>+x.patient===+pid).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const patOrders=(s,pid)=>(s.orders||[]).filter(x=>+x.patient===+pid).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const ordItems=o=>(o.items||[]).map(i=>i.name).join(' + ');
const ordKindTxt=k=>k==='rad'?'أشعة':'معمل';
const TRIAGE={'red':'أحمر — حالة حرجة','yellow':'أصفر — متوسط','green':'أخضر — بسيط'};
const triageCls=t=>t==='red'?'over':(t==='yellow'?'warn':'ok');

/* منتقي المريض المشترك */
const PK={adm:{pid:0,q:''},or:{pid:0,q:''},ord:{pid:0,q:''},soap:{pid:0,q:''}};
window.pkSet=(k,v)=>{PK[k].q=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.pkPick=(k,id)=>{PK[k].pid=+id;PK[k].q='';if(k==='soap'){go('soap-'+id);return}render()};
window.pkClear=k=>{PK[k].pid=0;PK[k].q='';render()};
function picker(k,title){
 const s=store(),q=PK[k].q.trim().toLowerCase();
 const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
 let h='<div class=wlcm>'+esc(title)+'</div><div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون أو رقم الملف" value="'+esc(PK[k].q)+'" oninput="pkSet(\''+k+'\',this.value)"><button class="add sm" type=button onclick="qpStart(\'pk:'+k+'\')">➕ مريض جديد</button></div>';
 h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="pkPick(\''+k+'\','+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختر</button></div>').join('')
   :'<p class=hint>لا توجد مريض بالاسم ده.</p>'):'<p class=hint>أدخل اسم المريض.</p>';
 if(qpOn==='pk:'+k)h+=qpForm();
 return h}
function selPat(k){const s=store(),p=pat(s,PK[k].pid);
 return '<p class=selp>'+ICO.users+' <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class=x onclick="pkClear(\''+k+'\')">✕</button></p>'}

/* ===== الأقسام الداخلية ===== */
let admDept=0;let admBed=0;
function VInpatient(){const s=store(),act=activeAdm(s),beds=s.beds||[],free=beds.filter(b=>!admAtBed(s,b.id));
 let h='<div class=mtop><h3>🛏 الأقسام الداخلية</h3>'+(canAct('admit')?'<button class=add onclick="PK.adm.pid=0;go(\'adm-new\')">➕ تنويم جديد</button>':'')+'</div>';
 const oc=admOcc(s);
 h+='<div class=cards><div class=card><small>منومين الآن</small><b>'+act.length+'</b></div>'
  +'<div class=card><small>أسرّة فاضية</small><b>'+oc.free+'</b></div>'
  +'<div class=card><small>إجمالي الأسرّة</small><b>'+oc.total+'</b></div>'
  +'<div class=card><small>نسبة الإشغال</small><b>'+oc.pct+'%</b></div></div>';
 h+=admMapHTML(s);
 h+='<div class=sec><h3>المنومين حالياً ('+act.length+')</h3>';
 h+=act.length?'<table class=ptbl><tr><th>رقم</th><th>المريض</th><th>القسم</th><th>السرير</th><th>الدكتور</th><th>تاريخ الدخول</th><th></th></tr>'
  +act.map(a=>{const p=pat(s,a.patient);return '<tr><td>'+esc(a.no)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td><td>'+esc(deptName(s,a.dept))+'</td><td>'+esc(bedName(s,a.bed))+'</td><td>'+esc(a.doctor||'—')+'</td><td>'+fdate(a.dateIn)+'</td><td><button class="add sm" onclick="go(\'adm-'+a.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد حالات تنويم الآن.</p>';
 h+='</div>';
 return h}

function VAdmForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'inpatient\');return false">← الداخلي</a></div>';
 if(!PK.adm.pid)return h+picker('adm','تنويم مريض جديد');
 const deps=s.departments||[];if(!admDept&&deps.length)admDept=deps[0].id;
 const db=(s.beds||[]).filter(b=>+b.dept===+admDept);
 h+=selPat('adm');
 h+='<form class=fcard onsubmit="admSave(event)"><h3>بيانات التنويم</h3>'
  +'<label>القسم<select name=dept onchange="admSetDept(this.value)">'+deps.map(d=>'<option value="'+d.id+'" '+(+admDept===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
  +'<button class="add sm" type=button onclick="snStart(\'dept\',\'admdept\')">➕ قسم جديد</button></label>'
  +(snOn==='dept'?snForm():'')
  +'<label>السرير<select name=bed>'+db.map(b=>{const a=admAtBed(s,b.id);return '<option value="'+b.id+'"'+((!a&&+admBed===+b.id)?' selected':'')+(a?' disabled':'')+'>'+esc(b.name)+(a?' — مشغول':'')+'</option>'}).join('')+'</select></label>'
  +'<label>الدكتور المسؤول<input name=doctor list=docsdl placeholder="اسم الدكتور"><datalist id=docsdl>'+(s.doctors||[]).map(d=>'<option>'+esc(d.name)+'</option>').join('')+'</datalist></label>'
  +'<label>التشخيص المبدئي<input name=dx placeholder="مثال: التهاب رئوي"></label>'
  +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>تنويم المريض</button><button class="add grey" type=button onclick="go(\'inpatient\')">رجوع</button></div></form>';
 return h}
window.admSetDept=v=>{admDept=+v;render()};
window.admSave=e=>{e.preventDefault();if(!canAct('admit'))return toast('غير مسموح');
 if(dayLocked(store(),TODAY()))return warn(lockedMsg(TODAY()),'اليوم مقفول');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.adm.pid)return warn('اختر المريض','المريض');
 const bed=+f.bed;if(!bed)return warn('اختر السرير','السرير');
 if(admAtBed(s,bed))return warn('السرير هذا مشغول','السرير');
 if((s.admissions||[]).some(x=>+x.patient===+PK.adm.pid&&x.status==='active'))return warn('المريض عنده تنويم مفتوح بالفعل — مينفعش يتنوم مرتين.','تنويم مكرر');
 const _rt=bedRate(s,bed);
 _rt.price=priceFor(s,PK.adm.pid,'إقامة — '+(_rt.type||'غرفة'),_rt.price);
 if(!(_rt.price>0))return warn('نوع الغرفة «'+(_rt.type||'غير محدد')+'» مالهوش سعر — حدده في الإعدادات قبل التنويم.','سعر الغرفة غير محدد');
 const a={id:nid(s,'admissions'),no:'',patient:+PK.adm.pid,dept:+f.dept||0,bed,
  doctor:String(f.doctor||'').trim(),dx:String(f.dx||'').trim(),notes:String(f.notes||'').trim(),
  dateIn:TODAY(),atIn:NOWT(),atInISO:new Date().toISOString(),
  /* السعر بيتثبت لحظة التنويم — تغيير الإعدادات بعد كده مايغيّرش الإقامات القديمة */
  roomType:_rt.typeId,roomTypeName:_rt.type,nightRate:_rt.price,
  periods:[{bed:bed,rtype:_rt.typeId,rtypeName:_rt.type,price:_rt.price,from:new Date().toISOString(),to:null}],
  dateOut:'',atOut:'',atOutISO:'',nights:0,days:0,
  status:'active',by:(curUser()||{}).name||(curUser()||{}).u||''};
 a.no=String(a.id);
 s.admissions.push(a);save(s);PK.adm.pid=0;admBed=0;go('adm-'+a.id);toast('اتنوم المريض')};

/* 0.36.83: خروج على مسؤولية المدير لازم يبان في وش اللي بيفتح الملف */
function dischOverrideCard(s,a){
 const o=a&&a.dischargeOverride;if(!o)return '';
 return '<div class=panel style="border-color:#B42318;background:rgba(180,35,24,.07)">'
  +'<b style="color:#B42318">⚠ خرج على مسؤولية المدير</b>'
  +'<p class=hint style="color:#B42318">السبب: '+esc(o.reason||'—')+' · المستحق وقتها: '+num(o.due||0)+' ج'
  +(o.by?' · اعتمده: '+esc(o.by):'')+(o.at?' · '+esc(o.at):'')
  +(a.no?' · تنويم #'+esc(a.no):'')+(a.dateOut?' · خروج '+fdate(a.dateOut):'')+'</p></div>'}
function VAdm(id){const s=store(),a=(s.admissions||[]).find(x=>x.id===id);
 if(!a)return '<p class=hint>حالة التنويم غير موجودة. <a href="#" onclick="go(\'inpatient\');return false">رجوع</a></p>';
 const p=pat(s,a.patient),c=s.cfg;
 const meta=['ورقة تنويم رقم : <b>'+esc(a.no)+'</b>','تاريخ الدخول : '+fdate(a.dateIn)
  +(a.status==='discharged'?' — تاريخ الخروج : '+fdate(a.dateOut)+' '+esc(a.atOut||''):''),
  'وقت الدخول : '+esc(a.atIn||'—')+(a.nightRate?' — نوع الغرفة : '+esc(a.roomTypeName||'—')+' — سعر الليلة : '+num(a.nightRate)+' ج':''),
  (a.nights||a.days?'<b>مدة الإقامة : '+nightsTxt(a.nights)+' / '+num(a.days)+' يوم</b>':'')];
 const pt='<div class=inv-pt><div>المريض : <b>'+esc(p?p.name:'—')+'</b></div>'+(p?'<div>ملف : <b>'+esc(p.no)+'</b></div>':'')
  +'<div>القسم : <b>'+esc(deptName(s,a.dept))+'</b></div><div>السرير : <b>'+esc(bedName(s,a.bed))+'</b></div>'
  +(a.doctor?'<div>الدكتور : <b>'+esc(a.doctor)+'</b></div>':'')+'</div>';
 const body=pt+PRINT.tbl(['التشخيص','ملاحظات'],[[esc(a.dx||'—'),esc(a.notes||'—')]])
  +((a.moves||[]).length?'<div class=sec><h4>سجل النقل بين الأقسام</h4>'
   +PRINT.tbl(['التاريخ','الوقت','من','إلى','بواسطة'],a.moves.map(mv=>[fdate(mv.date),esc(mv.at||''),
     esc(deptName(s,mv.fromDept))+' / '+esc(bedName(s,mv.fromBed)),esc(deptName(s,mv.toDept))+' / '+esc(bedName(s,mv.toBed)),esc(mv.by||'—')]))+'</div>':'');
 return '<div class=crumb><a href="#" onclick="go(\'inpatient\');return false">← الداخلي</a></div>'
 +PRINT.doc({title:'ورقة تنويم',sub:esc(c.name||''),meta:meta,body:body,signs:['التمريض','الدكتور']})
 +dischOverrideCard(s,a)
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(p?'<button class="add sm grey" onclick="go(\'patient-'+p.id+'\')">ملف المريض</button> ':'')
 +(a.status==='active'&&canAct('admit')?'<button class="add sm" onclick="admTransfer('+a.id+')">↔ نقل مريض</button> <button class="add sm" onclick="admDischarge('+a.id+')">🏠 إخلاء</button> ':'')
 +(a.status==='discharged'?'<span class=hint>✅ تم الخروج '+fdate(a.dateOut)+'</span> ':'')
 +'<button class="add sm grey" onclick="go(\'inpatient\')">رجوع</button></div>'}
window.admDischarge=async id=>{const s=store(),a=(s.admissions||[]).find(x=>x.id===id);if(!a)return;
 if(!canAct('admit'))return toast('غير مسموح');
 if(a.status==='discharged')return warn('المريض خرج بالفعل — ممنوع إخلاء مرتين.','خرج بالفعل');
 if(!(await ask('المريض هيخرج والسرير هيفضل فاضي.','إخلاء المريض؟','إخلاء')))return;
 /* 0.36.83: الخروج في دالة واحدة — نفس الحساب ونفس شرط المستحقات من أي زر */
 const st=await admApplyDischarge(s,a,new Date().toISOString());
 if(!st)return;
 AUD('edit','تنويم',a.id,'خروج المريض — '+nightsTxt(st.nights)+' / '+st.days+' يوم');
 save(s);render();toast('تم الإخلاء — '+nightsTxt(st.nights)+' / '+st.days+' يوم'+_finTxt(s,a))};

/* ===== الطوارئ ===== */
function VER(){const s=store(),list=(s.er||[]).slice().sort((a,b)=>String(b.arrived).localeCompare(String(a.arrived)));
 const open=openEr(s);
 let h='<div class=mtop><h3>🚑 الطوارئ</h3>'+(canAct('erIntake')?'<button class=add onclick="go(\'er-new\')">➕ حالة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>حالات مفتوحة</small><b>'+open.length+'</b></div>'
  +'<div class=card><small>حالات اليوم</small><b>'+list.filter(x=>x.date===TODAY()).length+'</b></div></div>';
 h+='<div class=sec><h3>الحالات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>رقم</th><th>الاسم</th><th>الشكوى</th><th>التصنيف</th><th>الوقت</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,60).map(c=>'<tr><td>'+esc(c.no)+'</td><td><b>'+esc(c.name)+'</b>'+(c.patient?' <small class=hint>ملف</small>':'')+'</td>'
   +'<td><small>'+esc(c.complaint||'—')+'</small></td><td class='+triageCls(c.triage)+'>'+esc((TRIAGE[c.triage]||'').split(' ')[0])+'</td>'
   +'<td>'+esc(c.arrived||'')+'</td><td>'+(c.status==='waiting'?'منتظر':(c.status==='to_clinic'?'اتحول لعيادة':(c.status==='admitted'?'اتنوم':'خلص')))+'</td>'
   +'<td><button class="add sm" onclick="go(\'er-'+c.id+'\')">عرض</button></td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد حالات طوارئ مسجلة.</p>';
 h+='</div>';return h}

function VErForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'er\');return false">← الطوارئ</a></div>'
 +'<form class=fcard onsubmit="erSave(event)"><h3>🚑 استقبال حالة طوارئ</h3>'
 +'<label>اسم الحالة<input name=name required placeholder="الاسم بالكامل"></label>'
 +'<label>السن<input name=age type=number min=0 max=120 placeholder="السن"></label>'
 +'<label>النوع<select name=sex><option>ذكر</option><option>أنثى</option></select></label>'
 +'<label>التليفون<input name=phone dir=ltr inputmode=tel placeholder="اختياري"></label>'
 +'<label>الشكوى<input name=complaint placeholder="مثال: ألم في الصدر"></label>'
 +'<label>تصنيف الحالة<select name=triage>'+Object.entries(TRIAGE).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'
 +'<div class=fbtns><button class=add>تسجيل الحالة</button><button class="add grey" type=button onclick="go(\'er\')">رجوع</button></div></form>';
 return h}
window.erSave=e=>{e.preventDefault();if(!canAct('erIntake'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم الحالة','الاسم');
 const c={id:nid(s,'er'),no:'',name,age:+f.age||0,sex:String(f.sex||'ذكر'),phone:String(f.phone||'').trim(),
  complaint:String(f.complaint||'').trim(),triage:String(f.triage||'yellow'),date:TODAY(),arrived:NOWT(),
  status:'waiting',patient:0,outcome:'',by:(curUser()||{}).name||(curUser()||{}).u||''};
 c.no=String(c.id);s.er.push(c);save(s);go('er-'+c.id);toast('تم تسجيل الحالة')};

function VErCase(id){const s=store(),c=(s.er||[]).find(x=>x.id===id);
 if(!c)return '<p class=hint>الحالة غير موجودة. <a href="#" onclick="go(\'er\');return false">رجوع</a></p>';
 const p=c.patient?pat(s,c.patient):null;
 let h='<div class=crumb><a href="#" onclick="go(\'er\');return false">← الطوارئ</a></div>'
 +'<div class="panel"><h3>🚑 حالة رقم '+esc(c.no)+'</h3>'
 +'<div class=invrow><span class=no>'+esc(c.arrived||'')+'</span><span class=m><b>'+esc(c.name)+'</b><br><small>'
 +esc([c.age?c.age+' سنة':'',c.sex,c.phone].filter(Boolean).join(' · '))+'</small></span><b class='+triageCls(c.triage)+'>'+esc((TRIAGE[c.triage]||'').split(' — ')[0])+'</b></div>'
 +'<p class=hint>الشكوى: '+esc(c.complaint||'—')+'</p>'
 +'<p class=hint>الحالة: <b>'+(c.status==='waiting'?'منتظر':(c.status==='to_clinic'?'اتحول لعيادة':(c.status==='admitted'?'اتنوم في قسم':'خلص')))+'</b>'
 +(c.outcome?' — '+esc(c.outcome):'')+(p?' · ملف المريض: <a href="#" onclick="go(\'patient-'+p.id+'\');return false">'+esc(p.no)+'</a>':'')+'</p>'
 +'<div class=fbtns>'
 +(c.status!=='closed'&&canAct('erIntake')?'<button class="add sm" onclick="erToClinic('+c.id+')">🩺 تحويل لعيادة</button>':'')
 +(c.status!=='closed'&&canAct('admit')?'<button class="add sm" onclick="erAdmit('+c.id+')">🛏 تنويم</button>':'')
 +(c.status!=='closed'&&canAct('erIntake')?'<button class="add sm grey" onclick="erClose('+c.id+')">✔ إنهاء الحالة</button>':'')
 +'<button class="add sm grey" onclick="go(\'er\')">رجوع</button></div></div>';
 return h}
async function erEnsurePatient(s,c){
 if(c.patient&&pat(s,c.patient))return pat(s,c.patient);
 const p={id:nid(s,'patients'),no:String(+s.cfg.fileno||1),name:c.name,phone:c.phone||'',nid:'',sex:c.sex||'ذكر',
  birth:'',gov:'',markaz:'',addr:'',notes:'من الطوارئ — '+(c.complaint||''),created:TODAY(),docs:[]};
 s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p);c.patient=p.id;return p}
window.erToClinic=async id=>{const s=store(),c=(s.er||[]).find(x=>x.id===id);if(!c)return;
 const p=await erEnsurePatient(s,c);
 const cl=(s.clinics||[])[0];
 s.appts.push({id:nid(s,'appts'),no:String((s.appts||[]).length+1),patient:p.id,clinic:cl?cl.id:0,date:TODAY(),
  time:NOWT(),status:'waiting',notes:'من الطوارئ: '+(c.complaint||''),by:(curUser()||{}).name||''});
 c.status='to_clinic';save(s);go('queue');toast('اتحول للعيادة واتضاف في الطابور')};
window.erAdmit=async id=>{const s=store(),c=(s.er||[]).find(x=>x.id===id);if(!c)return;
 const p=await erEnsurePatient(s,c);
 c.status='admitted';save(s);PK.adm.pid=p.id;admDept=(s.departments||[{}])[0].id||0;go('adm-new')};
window.erClose=async id=>{const s=store(),c=(s.er||[]).find(x=>x.id===id);if(!c)return;
 const v=await prompt2('النتيجة / ملاحظات الخروج','اتعالج وخرج');
 if(v===null)return;
 /* 0.36.38: كل زيارة طوارئ لازم تتحسب — بند على حساب المريض قبل قفل الحالة */
 const p=await erEnsurePatient(s,c);
 const feeTxt=await prompt2('قيمة زيارة الطوارئ (ج)',String((+((s.cfg||{}).erFee)||0)||''));
 if(feeTxt===null)return;
 const chk=moneyNum(feeTxt,'قيمة زيارة الطوارئ');
 if(!chk.ok)return warn(chk.msg+' — زيارة الطوارئ لازم تتحسب','قيمة الزيارة');
 chk.val=priceFor(s,p.id,'زيارة طوارئ',chk.val);
 s.charges=s.charges||[];
 s.charges.push({id:nid(s,'charges'),patient:+p.id,date:TODAY(),kind:'طوارئ',
  desc:'زيارة طوارئ — '+(c.complaint||'').slice(0,60),qty:1,price:chk.val,net:chk.val,er:c.id,
  by:(curUser()||{}).name||(curUser()||{}).u||''});
 if(!(s.cfg||{}).erFee)s.cfg.erFee=chk.val;
 c.status='closed';c.outcome=v;c.fee=chk.val;
 AUD('edit','طوارئ',c.id,'قفل حالة طوارئ '+c.no+' — زيارة '+num(chk.val)+' ج على حساب '+p.name);
 save(s);render();toast('اتقفلت الحالة واتحسبت زيارة '+num(chk.val)+' ج')};

/* ===== غرفة العمليات ===== */
function VOR(){const s=store(),list=(s.surgeries||[]).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 let h='<div class=mtop><h3>🔪 غرفة العمليات</h3>'+(canAct('orBook')?'<button class=add onclick="PK.or.pid=0;go(\'or-new\')">➕ حجز عملية</button>':'')+'</div>';
 const t=list.filter(x=>x.date===TODAY()&&x.status==='scheduled');
 const soon=list.filter(x=>x.status==='scheduled'&&x.date>=TODAY());
 h+='<div class=cards><div class=card><small>عمليات اليوم</small><b>'+t.length+'</b></div>'
  +'<div class=card><small>محجوز جاي</small><b>'+soon.length+'</b></div>'
  +'<div class=card><small>غرف العمليات</small><b>'+((s.ors||[]).length)+'</b></div></div>';
 h+='<div class=sec><h3>جدول العمليات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>الوقت</th><th>المريض</th><th>العملية</th><th>الجراح</th><th>الغرفة</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,80).map(x=>{const p=pat(s,x.patient);return '<tr><td>'+esc(x.no)+'</td><td>'+fdate(x.date)+'</td><td>'+esc(x.time||'')+'</td>'
   +'<td><b>'+esc(p?p.name:'—')+'</b></td><td><small>'+esc(x.procedure||'')+'</small></td><td>'+esc(x.surgeon||'—')+'</td>'
   +'<td>'+esc(x.room||'—')+'</td><td>'+(x.status==='scheduled'?'محجوز':(x.status==='done'?'تم':'ملغي'))+'</td>'
   +'<td><button class="add sm" onclick="go(\'or-'+x.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد عمليات محجوزة.</p>';
 h+='</div>';return h}

function VOrForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'or\');return false">← العمليات</a></div>';
 if(!PK.or.pid)return h+picker('or','حجز عملية لمريض');
 h+=selPat('or');
 h+='<form class=fcard onsubmit="orSave(event)"><h3>بيانات العملية</h3>'
 +'<div class=inl><label class=fl>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
 +'<label class=fl>الوقت<input name=time type=time value="09:00"></label></div>'
 +'<label>نوع العملية<input name=procedure placeholder="مثال: استئصال الزائدة"></label>'
 +'<label>الجراح<input name=surgeon list=docsdl2 placeholder="اسم الجراح"><datalist id=docsdl2>'+(s.doctors||[]).map(d=>'<option>'+esc(d.name)+'</option>').join('')+'</datalist></label>'
 +'<label>طبيب التخدير<input name=anesth list=docsdl2 placeholder="أدخل أو اختر"></label>'
 +'<label>غرفة العمليات<select name=room>'+(s.ors||[]).map(r=>'<option value="'+esc(r.name)+'">'+esc(r.name)+'</option>').join('')+'</select></label>'
 +'<label>قيمة العملية (تتحمل على فاتورة المريض)<input name=price type=number min=0 step=0.01 placeholder="اختياري — سيبها فاضية لو هتتحمل من الفاتورة"></label>'
 +'<label>فريق العمليات<input name=team placeholder="تمريض / مساعدين"></label>'
 +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
 +'<div class=fbtns><button class=add>حجز العملية</button><button class="add grey" type=button onclick="go(\'or\')">رجوع</button></div></form>';
 return h}
window.orSave=e=>{e.preventDefault();if(!canAct('orBook'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.or.pid)return warn('اختر المريض','المريض');
 const x={id:nid(s,'surgeries'),no:'',patient:+PK.or.pid,date:String(f.date||TODAY()),time:String(f.time||''),
  procedure:String(f.procedure||'').trim(),surgeon:String(f.surgeon||'').trim(),anesth:String(f.anesth||'').trim(),
  room:String(f.room||''),team:String(f.team||'').trim(),notes:String(f.notes||'').trim(),status:'scheduled',
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 x.no=String(x.id);x.price=r2(+f.price||0);s.surgeries.push(x);
 const _pr=+x.price||0;
 if(_pr>0){
  const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+x.patient,date:TODAY(),clinic:0,
   items:[{name:'عملية: '+(x.procedure||'—'),price:_pr,qty:1,or:x.id}],disc:0,paid:0,vat:invVatCalc(s,[{name:'عملية: '+(x.procedure||'—'),price:_pr,qty:1}]),
   notes:'عملية رقم '+x.no,payer:'cash',payerName:'',by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
  s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);try{applyPayer(s,v)}catch(e){}
  x.inv=v.id;AUD('add','فاتورة',v.id,'عملية '+x.no+' — '+num(_pr)+' ج');
 }
 save(s);PK.or.pid=0;go('or-'+x.id);toast(_pr>0?'اتحجزت العملية واتحملت على فاتورة':'اتحجزت العملية')};

/* ===== طلبات المعمل والأشعة ===== */
const ordCats=['تحاليل','أشعة'];
window.ordFilter=k=>{window.__ordFilter=k;render()};
function VOrders(){const s=store(),list=(s.orders||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 let h='<div class=mtop><h3>🧪 طلبات المعمل والأشعة</h3>'+(canAct('orderAdd')?'<button class=add onclick="PK.ord.pid=0;go(\'order-new\')">➕ طلب جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>طلبات اليوم</small><b>'+list.filter(x=>x.date===TODAY()).length+'</b></div>'
  +'<div class=card><small>مطلوب (غير منفَّذ)</small><b>'+list.filter(x=>x.status==='requested').length+'</b></div>'
  +'<div class=card><small>تم تنفيذها</small><b>'+list.filter(x=>x.status==='done').length+'</b></div>'
  +'<div class=card><small>نتيجة جاهزة</small><b>'+list.filter(x=>x.status==='ready').length+'</b></div></div>';
 h+='<div class=sec><h3>الطلبات</h3>';
 /* 0.36.6: فلتر بالحالة + إجراءات سريعة من القايمة نفسها */
 const fl=window.__ordFilter||'all';
 const F=[['all','الكل'],['requested','مطلوب'],['done','تم التنفيذ'],['ready','جاهزة'],['closed','مغلقة'],['canceled','ملغية']];
 h+='<div class="quick ordfbar">' + F.map(([k,t])=>'<button class="add sm ordf '+(fl===k?'':'grey')+'" onclick="ordFilter(\''+k+'\')">'+t+'</button>').join(' ')+'</div>';
 const shown=fl==='all'?list:list.filter(o=>o.status===fl);
 h+=shown.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>النوع</th><th>الفحوصات</th><th>الحالة</th><th></th></tr>'
  +shown.slice(0,80).map(o=>{const p=pat(s,o.patient);
   const quick=(o.status==='requested'?'<button class="add sm" onclick="orderDone('+o.id+')">تم</button> ':'')
    +(o.status==='ready'?'<button class="add sm" onclick="orderClose('+o.id+')">إغلاق</button> ':'')
    +((o.status!=='closed'&&o.status!=='canceled')?'<button class="add sm grey" onclick="orderCancel('+o.id+')">إلغاء</button> ':'');
   return '<tr><td>'+esc(o.no)+(o.prio==='urgent'?' <b style="color:#B42318">عاجل</b>':'')+'</td><td>'+fdate(o.date)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td>'
   +'<td>'+ordKindTxt(o.kind)+'</td><td><small>'+esc(ordItems(o))+'</small></td><td>'+ordStatusTxt(o)+(o.invoiced?' · فاتورة':'')+'</td>'
   +'<td>'+quick+'<button class="add sm grey" onclick="go(\'order-'+o.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد طلبات في هذا الفلتر.</p>';
 h+='</div>';return h}

function VOrderForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'orders\');return false">← الطلبات</a></div>';
 if(!PK.ord.pid)return h+picker('ord','طلب تحاليل أو أشعة');
 const svs=(s.services||[]).filter(x=>ordCats.includes(x.cat));
 h+=selPat('ord');
 h+='<form class=fcard onsubmit="orderSave(event)"><h3>الفحوصات المطلوبة</h3>';
 ordCats.forEach(cat=>{const g=svs.filter(x=>x.cat===cat);if(!g.length)return;
  h+='<h4 class=ogroup>'+cat+'</h4><div class=permgrid>'+g.map(x=>'<label class=chk><input type=checkbox name=sv value="'+x.id+'"> '+esc(x.name)+(x.price?' · '+num(x.price):'')+'</label>').join('')+'</div>'});
 h+=''
 +'<label>الأولوية<select name=prio><option value=normal>عادي</option><option value=urgent>عاجل</option></select></label>'
 +'<label>فحص إضافي (اختياري)<input name=extra placeholder="اسم الفحص — إن لم يكن في القائمة"></label>'
 +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
 +'<div class=fbtns><button class=add>حفظ الطلب</button><button class="add grey" type=button onclick="go(\'orders\')">رجوع</button></div></form>';
 return h}
window.orderSave=e=>{e.preventDefault();if(!canAct('orderAdd'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.ord.pid)return warn('اختر المريض','المريض');
 const ids=Array.from(e.target.querySelectorAll('input[name=sv]:checked')).map(x=>+x.value);
 const items=ids.map(id=>{const sv=(s.services||[]).find(x=>x.id===id);return{name:sv?sv.name:'فحص',price:+(sv&&sv.price)||0,done:false}});
 const extra=String(f.extra||'').trim();
 if(extra)items.push({name:extra,price:0,done:false});
 if(!items.length)return warn('اختر فحص واحد على الأقل','الفحوصات');
 const radSel=ids.some(id=>{const sv=(s.services||[]).find(x=>x.id===id);return sv&&sv.cat==='أشعة'});
 const labSel=ids.some(id=>{const sv=(s.services||[]).find(x=>x.id===id);return sv&&sv.cat==='تحاليل'});
 const kind=(radSel&&!labSel)?'rad':'lab';
 const o={id:nid(s,'orders'),no:'',patient:+PK.ord.pid,kind,items,date:TODAY(),
  status:'requested',prio:(f.prio==='urgent'?'urgent':'normal'),invoiced:0,notes:String(f.notes||'').trim(),
  at:NOWT(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 o.no=String(o.id);s.orders.push(o);
 const _v=orderBill(s,o);if(_v)o.invoiced=_v.id;
 save(s);PK.ord.pid=0;go('order-'+o.id);
 toast(_v?('اتحفظ الطلب واتضاف على فاتورة '+_v.no):'اتحفظ الطلب')};

function VOrder(id){const s=store(),o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب غير موجود. <a href="#" onclick="go(\'orders\');return false">رجوع</a></p>';
 const p=pat(s,o.patient),tot=(o.items||[]).reduce((t,i)=>t+(+i.price||0),0);
 const can=canAct('orderAdd');
 let h='<div class=crumb><a href="#" onclick="go(\'orders\');return false">← الطلبات</a></div>'
 +'<div class="panel"><h3>🧪 طلب '+ordKindTxt(o)+' رقم '+esc(o.no)+'</h3>'
 +'<div class=invrow><span class=no>'+fdate(o.date)+'</span><span class=m><b>'+esc(p?p.name:'—')+'</b><br><small>'+esc(p?('ملف '+p.no):'')+'</small></span><b>'+ordStatusTxt(o)+'</b></div>'
 +'<table class=ptbl><tr><th>الفحص</th><th>السعر</th><th>النتيجة</th></tr>'
 +(o.items||[]).map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+num(i.price)+'</td><td>'+(String(i.result||'').trim()?'<span class=ok>مكتوبة</span>':(i.done?'تم':'لم يُنفَّذ'))+'</td></tr>').join('')+'</table>';
 if(can)h+='<div class=sec><h3>✍ نتائج الفحوصات</h3>'
  +(o.items||[]).map((i,ix)=>'<label>'+esc(i.name)+'<textarea data-ri="'+ix+'" rows=2 placeholder="أدخل النتيجة">'+esc(i.result||'')+'</textarea></label>').join('')
  +'<label>ملاحظات على النتيجة<textarea id=ordresnote rows=2>'+esc(o.resultNote||'')+'</textarea></label>'
  +'<div class=fbtns><button class="add sm" onclick="orderResultSave('+o.id+')">💾 حفظ النتائج</button></div></div>';
 h+=(tot?'<p class=hint>الإجمالي: <b>'+num(tot)+' ج</b></p>':'')
 +(o.notes?'<p class=hint>ملاحظات: '+esc(o.notes)+'</p>':'')
 +(o.doneAt?'<p class=hint>تم التنفيذ '+esc(o.doneAt)+' — '+esc(o.doneBy||'')+'</p>':'')
 +(o.status==='canceled'?'<p class=hint>ملغي: '+esc(o.cancelReason||'')+' — '+esc(o.cancelAt||'')+'</p>':'')
 +(o.status==='closed'?'<p class=hint>مغلق '+esc(o.closedAt||'')+' — '+esc(o.closedBy||'')+'</p>':'')
 +'<div class=fbtns>'
 +(o.status==='requested'&&can?'<button class="add sm" onclick="orderDone('+o.id+')">✔ تم التنفيذ</button> ':'')
 +(o.status==='ready'&&can?'<button class="add sm" onclick="orderClose('+o.id+')">🔒 إغلاق الطلب</button> ':'')
 +((o.status!=='closed'&&o.status!=='canceled')&&can?'<button class="add sm grey" onclick="orderCancel('+o.id+')">✕ إلغاء الطلب</button> ':'')
 +(can?'<button class="add sm grey" onclick="orderPrio('+o.id+')">⚡ الأولوية</button> ':'')
 +(o.status!=='ready'&&can?'<button class="add sm" onclick="orderReady('+o.id+')">📋 النتيجة جاهزة</button> ':'')
 +(tot>0&&!o.invoiced&&canAct('invNew')?'<button class="add sm" onclick="orderInvoice('+o.id+')">🧾 اعمل فاتورة</button> ':'')
 +(o.invoiced?'<button class="add sm grey" onclick="go(\'inv-'+o.invoiced+'\')">الفاتورة</button> ':'')
 +(o.invoiced&&(()=>{const _v=s.invoices.find(x=>x.id===+o.invoiced);return _v&&invPaid(s,_v)===0})()?'<button class="add sm grey" onclick="orderUnbill('+o.id+')">إلغاء ربط الطلب بالفاتورة</button> ':'')
 +'<button class="add sm grey" onclick="go(\'res-'+o.id+'\')">'+ICO.printer+' نتيجة للطباعة</button> '
 +'<button class="add sm grey" onclick="go(\'orders\')">رجوع</button></div></div>';
 return h}
window.orderDone=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 o.status='done';o.items.forEach(i=>i.done=true);
 o.doneAt=NOWT();o.doneBy=(curUser()||{}).name||'';
 AUD('edit','طلب',o.id,'تم تنفيذ طلب '+o.no);save(s);render();toast('تم تسجيل التنفيذ')};
window.orderCancel=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(o.status==='closed')return toast('الطلب مغلق');
 const r=await prompt2('سبب الإلغاء','');if(r===null)return;
 if(!String(r).trim())return warn('اكتب سبب الإلغاء','السبب');
 /* 0.36.33: إلغاء الطلب لازم يعكس الفاتورة — ممنوع يفضل البند محمّل على المريض */
 if(o.invoiced){
  const v=(s.invoices||[]).find(x=>+x.id===+o.invoiced);
  if(v&&invPaid(s,v)>0)return warn('الطلب محمّل على فاتورة '+v.no+' وعليها مدفوع '+num(invPaid(s,v))+' ج. اعمل مرتجع أو تسوية على الفاتورة الأول، وبعدها الغِ الطلب.','الفاتورة عليها مدفوع');
  if(v){v.items=(v.items||[]).filter(i=>+i.order!==+o.id);
   try{applyPayer(s,v);recalcVat(s,v)}catch(e){}
   AUD('edit','فاتورة',v.id,'إلغاء طلب '+o.no+' — اتشال من فاتورة '+v.no);}
  o.invoiced=0}
 o.status='canceled';o.cancelReason=String(r).trim();o.cancelAt=NOWT();o.cancelBy=(curUser()||{}).name||'';
 AUD('edit','طلب',o.id,'إلغاء طلب '+o.no+' — '+o.cancelReason);save(s);render();toast('تم إلغاء الطلب واتشال من الفاتورة')};
window.orderClose=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(!(await ask('إغلاق الطلب رقم '+o.no+' بعد اكتمال النتيجة؟','إغلاق طلب','أغلق')))return;
 o.status='closed';o.closedAt=NOWT();o.closedBy=(curUser()||{}).name||'';
 AUD('edit','طلب',o.id,'إغلاق طلب '+o.no);save(s);render();toast('تم إغلاق الطلب')};
window.orderPrio=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 const v=await promptSel('أولوية الطلب',['عادي','عاجل'],o.prio==='urgent'?'عاجل':'عادي');if(v===null)return;
 o.prio=(v==='عاجل')?'urgent':'normal';AUD('edit','طلب',o.id,'أولوية '+o.no+' — '+v);save(s);render()};
function orderBill(s,o){
 const items=(o.items||[]).filter(i=>+i.price>0)
  .map(i=>Object.assign({},i,{price:priceFor(s,o.patient,i.name,i.price)}));
 if(!items.length)return null;
 let v=s.invoices.find(x=>+x.patient===+o.patient&&x.date===TODAY()&&invPaid(s,x)===0);
 if(!v){v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+o.patient,date:TODAY(),clinic:0,items:[],disc:0,paid:0,
   notes:'',payer:'cash',payerId:0,payerName:'',by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
  s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v)}
 v.items=v.items||[];
 items.forEach(i=>v.items.push({name:i.name,price:+i.price||0,qty:1,order:o.id}));
 try{applyPayer(s,v)}catch(e){}
 AUD('add','فاتورة',v.id,'تحميل طلب '+ordKindTxt(o)+' رقم '+o.no+' على فاتورة '+v.no);
 return v}
window.orderUnbill=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o||!o.invoiced)return;
 const v=s.invoices.find(x=>x.id===+o.invoiced);if(!v)return toast('الفاتورة غير موجودة');
 if(invPaid(s,v)>0)return warn('الفاتورة عليها مدفوع — يجب إلغاؤها من شاشة الفاتورة','غير ممكن');
 if(!(await ask('ستُحذف بنود الطلب من فاتورة '+v.no+'.','إلغاء ربط الطلب بالفاتورة؟','احذف')))return;
 v.items=(v.items||[]).filter(i=>+i.order!==+o.id);
 try{applyPayer(s,v)}catch(e){}
 o.invoiced=0;save(s);toast('اتشالت من الفاتورة');render()};
window.orderInvoice=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o||o.invoiced)return;
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+o.patient,date:TODAY(),clinic:0,
  items:(o.items||[]).map(i=>({name:i.name,price:+i.price||0,qty:1})),disc:0,paid:0,vat:invVatCalc(s,(o.items||[]).map(i=>({name:i.name,price:+i.price||0,qty:1}))),
  notes:'طلب '+ordKindTxt(o)+' رقم '+o.no,payer:'cash',payerName:'',
  by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
 applyPayer(s,v);
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);o.invoiced=v.id;save(s);go('inv-'+v.id);toast('اتعملت الفاتورة')};



/* أقسام ملف المريض: تنويم / طوارئ / عمليات / طلبات */
function patAdmSections(s,p){
 let h='';
 const ad=patAdms(s,p.id),er=patEr(s,p.id),ors=patOr(s,p.id),ords=patOrders(s,p.id);
 h+='<div class=sec><h3>🛏 التنويم ('+ad.length+')</h3>';
 h+=ad.length?ad.map(a=>'<div class=invrow><span class=no>'+fdate(a.dateIn)+'</span><span class=m><b>'+esc(deptName(s,a.dept))+' · سرير '+esc(bedName(s,a.bed))+'</b><br><small>'
  +esc([a.doctor,a.dx].filter(Boolean).join(' — ')||'—')+'</small></span><b>'+(a.status==='active'?'منوم':'خرج '+fdate(a.dateOut))+'</b>'
  +'<button class="add sm" onclick="go(\'adm-'+a.id+'\')">عرض</button></div>').join(''):'<p class=hint>لا توجد تنويم.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🚑 الطوارئ ('+er.length+')</h3>';
 h+=er.length?er.map(c=>'<div class=invrow><span class=no>'+esc(c.arrived||'')+'</span><span class=m><b>'+esc(c.complaint||'طوارئ')+'</b><br><small>'+fdate(c.date)+'</small></span>'
  +'<button class="add sm" onclick="go(\'er-'+c.id+'\')">عرض</button></div>').join(''):'<p class=hint>لا توجد زيارات طوارئ.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🔪 العمليات ('+ors.length+')</h3>';
 h+=ors.length?ors.map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>'+esc(x.procedure||'عملية')+'</b><br><small>'+esc(x.surgeon||'')+'</small></span>'
  +'<b>'+(x.status==='scheduled'?'محجوز':(x.status==='done'?'تم':'ملغي'))+'</b><button class="add sm" onclick="go(\'or-'+x.id+'\')">عرض</button></div>').join(''):'<p class=hint>لا توجد عمليات.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🧪 طلبات المعمل والأشعة ('+ords.length+')</h3>';
 h+=ords.length?ords.map(o=>'<div class=invrow><span class=no>'+fdate(o.date)+'</span><span class=m><b>'+ordKindTxt(o)+'</b><br><small>'+esc(ordItems(o))+'</small></span>'
  +'<b>'+(o.status==='done'?'تم':'مطلوب')+'</b><button class="add sm" onclick="go(\'order-'+o.id+'\')">عرض</button></div>').join(''):'<p class=hint>لا توجد طلبات.</p>';
 h+='</div>';
 return h}

/* إعدادات الأقسام والأسرّة وغرف العمليات */
function VDeptBeds(s){
 let h='<h3>🛏 الأقسام والأسرّة</h3><div class=panel>'
 +'<p class=hint>أضف الأقسام والأسرّة التي لديك. لا تُحذف الأسرّة المشغولة إلا بعد خروج المريض.</p>';
 (s.departments||[]).forEach(d=>{
  const db=(s.beds||[]).filter(b=>+b.dept===d.id);
  h+='<div class=invrow><span class=no>'+esc(d.name)+'</span><span class=m><small>'+db.length+' سرير · '
   +db.filter(b=>admAtBed(s,b.id)).length+' مشغول</small></span>'
   +'<button class="x" onclick="deptDel('+d.id+')">✕</button></div>';
  h+='<div class=bedrow>'+db.map(b=>{const a=admAtBed(s,b.id);
   return '<span class="bedchip'+(a?' on':'')+'">'+esc(b.name)
   +' <small>'+esc((roomTypeOf(s,b.rtype)||{}).name||'بدون نوع')+' · '+num(bedRate(s,b.id).price)+' ج</small>'
   +(canRoomRate()?' <button class=x title="نوع الغرفة والسعر" onclick="bedTypeEdit('+b.id+')">⚙</button>':'')
   +(a?' · '+esc((pat(s,a.patient)||{}).name||''):'')
   +(a?'':' <button class=x onclick="bedDel('+b.id+')">✕</button>')+'</span>'}).join('')
   +'<form class=inl style="margin-top:8px" onsubmit="bedAdd(event,'+d.id+')"><input name=name placeholder="اسم/رقم السرير" required style="max-width:150px"><button class="add sm">＋ سرير</button></form></div>';
 });
 h+='<form class=inl onsubmit="deptAdd(event)"><input name=name placeholder="اسم القسم الجديد" required><button class=add>＋ أضف قسم</button></form></div>';
 /* 0.36.119: أنواع الغرف وأسعارها بقت في قسم «الأسعار والخدمات» — تعريف واحد بس، وهنا بنوجّه له */
 h+='<h3>🏨 أنواع الغرف</h3><div class=panel>'
  +'<p class=hint>أنواع الغرف وأسعارها بتتعرف في مكان واحد: <b>الإعدادات ← الأسعار والخدمات ← أنواع الغرف وأسعارها</b>. من هنا بتحدد نوع كل سرير بس.</p>'
  +roomTypes(s).map(t=>'<div class=invrow><span class=no>'+esc(t.name)+'</span><span class=m><small>'+num(t.price)+' ج / ليلة · '+((s.beds||[]).filter(b=>+b.rtype===+t.id).length)+' سرير</small></span></div>').join('')
  +(canRoomRate()?'<div class=fbtns style="margin-top:8px"><button class="add sm" onclick="go(\'settings-price\')">💵 افتح صفحة الأسعار</button>'
    +'<button class="add sm grey" onclick="bedsBulkType()">ضبط نوع لكل الأسرّة اللي بدون نوع</button></div>':'')
  +'</div>';
 h+='<h3>🔪 غرف العمليات</h3><div class=panel>'
 +((s.ors||[]).length?(s.ors||[]).map(r=>'<div class=invrow><span class=no>'+esc(r.name)+'</span><span class=m></span><button class="x" onclick="orRoomDel('+r.id+')">✕</button></div>').join(''):'<p class=hint>لا توجد غرف مسجلة.</p>')
 +'<form class=inl onsubmit="orRoomAdd(event)"><input name=name placeholder="اسم الغرفة" required><button class=add>＋ أضف غرفة</button></form></div>';
 return h}

/* الرئيسية: نظرة على الداخلي والطوارئ */
function VTodayInpatient(s){
 const adm=activeAdm(s).length, er=openEr(s).length, ops=(s.surgeries||[]).filter(x=>x.date===TODAY()&&x.status==='scheduled').length;
 const req=(s.orders||[]).filter(x=>x.status==='requested').length;
 if(!adm&&!er&&!ops&&!req)return '';
 let h='<div class=cards style="margin-top:6px">';
 h+='<div class=card><small>منومين</small><b>'+adm+'</b></div>';
 h+='<div class=card><small>طوارئ منتظرة</small><b class="'+(er?'over':'')+'">'+er+'</b></div>';
 h+='<div class=card><small>عمليات اليوم</small><b>'+ops+'</b></div>';
 h+='<div class=card><small>طلبات معلّقة</small><b>'+req+'</b></div></div>';
 h+='<div class=quick>'
  +(canPage('inpatient')?'<button class="add qbtn2 grey" onclick="go(\'inpatient\')">🛏 الداخلي</button>':'')
  +(canPage('er')?'<button class="add qbtn2 grey" onclick="go(\'er\')">🚑 الطوارئ</button>':'')
  +(canPage('or')?'<button class="add qbtn2 grey" onclick="go(\'or\')">🔪 العمليات</button>':'')
  +(canPage('orders')?'<button class="add qbtn2 grey" onclick="go(\'orders\')">🧪 الطلبات</button>':'')+'</div>';
 return h}

/* ===== المرحلة التالتة: المخازن والمشتريات + الموارد البشرية والمرتبات ===== */
const supName=(s,id)=>{const x=(s.suppliers||[]).find(y=>y.id===+id);return x?x.name:''};
const empName=(s,id)=>{const x=(s.employees||[]).find(y=>y.id===+id);return x?x.name:''};
const empObj=(s,id)=>(s.employees||[]).find(y=>y.id===+id);
const poTotal=o=>r2((o.items||[]).reduce((t,i)=>t+(+i.qty||0)*(+i.price||0),0));
const poOpen=s=>(s.purchases||[]).filter(p=>p.status==='ordered');
const attOf=(s,emp,date)=>(s.att||[]).find(a=>+a.emp===+emp&&a.date===date);
const attInMonth=(s,emp,m)=>(s.att||[]).filter(a=>+a.emp===+emp&&String(a.date).slice(0,7)===m&&a.status==='present').length;
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const monName=m=>{const p=String(m||'').split('-');return (MONARR[+p[1]-1]||'')+' '+(p[0]||'')};
const MONTH=()=>TODAY().slice(0,7);
let payMonth=MONTH();
const audFilter={u:'',a:'',d:''};

/* ---------- المشتريات والمخازن ---------- */
function VMaterials(){const s=store();
 const pos=(s.purchases||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const open=(s.purchases||[]).filter(p=>['draft','approved','sent','partial','ordered'].includes(p.status)),low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=mtop><h3>🧾 المشتريات والمخازن</h3>'
  +(canAct('poNew')?'<button class=add onclick="go(\'po-new\')">➕ أمر شراء</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>موردين</small><b>'+(s.suppliers||[]).length+'</b></div>'
  +'<div class=card><small>أوامر شراء معلّقة</small><b class="'+(open.length?'over':'')+'">'+open.length+'</b></div>'
  +'<div class=card><small>أصناف تحت الحد الأدنى</small><b class="'+(low.length?'over':'')+'">'+low.length+'</b></div></div>';
 h+='<div class=quick>'
  +(canAct('reqNew')?'<button class="add qbtn2" onclick="go(\'preq-new\')">📋 طلب شراء داخلي</button>':'')
  +(canAct('rfqNew')?'<button class="add qbtn2" onclick="go(\'rfq-new\')">📨 طلب عرض سعر</button>':'')
  +'<button class="add qbtn2 grey" onclick="go(\'preqs\')">📋 طلبات الشراء الداخلية</button>'
  +(canAct('issueDept')?'<button class="add qbtn2" onclick="go(\'issue-new\')">📤 صرف للمخزن بالأقسام</button>':'')
  +'<button class="add qbtn2 grey" onclick="go(\'stock\')">💊 المخزون</button></div>';
 if(low.length)h+='<div class=sec><h3>⚠ أصناف قربت تخلص</h3><div class=panel>'
  +low.slice(0,12).map(i=>'<div class=invrow><span class=no>'+num(stockQty(s,i.id))+'</span><span class=m><b>'+esc(i.name)+'</b><br><small>الحد الأدنى '+num(i.min)+' '+(i.unit||'')+'</small></span>'
   +(canAct('poNew')?'<button class="add sm" onclick="go(\'po-new\')">اطلب</button>':'')+'</div>').join('')+'</div></div>';
 h+='<div class=sec><h3>أوامر الشراء ('+pos.length+')</h3>';
 h+=pos.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المورد</th><th>القيمة</th><th>الحالة</th><th></th></tr>'
  +pos.slice(0,60).map(o=>{const _rm=poRemain(s,o),_pd=poPaidAmt(s,o.id);
   return '<tr><td>'+esc(o.no)+'</td><td>'+fdate(o.date)+'</td><td>'+esc(supName(s,o.supplier)||'—')+'</td>'
   +'<td>'+num(poTotal(o))+(o.status==='cancelled'?'<div class=hint>ملغي — مفيش باقي</div>':'<div class=hint>مدفوع '+num(_pd)+' · باقي '+num(_rm)+'</div>')+'</td>'
   +'<td><span class="'+poStCls(o)+'">'+esc(poStTxt(o))+'</span>'+(o.status==='received'&&_rm<=0.009?'<div class=ok>مسدد بالكامل ✓</div>':'')+'</td>'
   +'<td><button class="add sm" onclick="go(\'po-'+o.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد أوامر شراء.</p>';
 h+='</div>';
 h+='<div class=sec><h3>الموردين ('+(s.suppliers||[]).length+')</h3><div class=panel>';
 h+=(s.suppliers||[]).length?(s.suppliers||[]).map(x=>{const b=supBal(s,x.id);
   return '<div class=invrow><span class=no><a href="#" onclick="go(\'sup-'+x.id+'\');return false">'+esc(x.name)+'</a></span>'
   +'<span class=m><small dir=ltr>'+esc(x.phone||'')+'</small>'+(b.due>0?'<br><small class=over>علينا '+num(b.due)+' ج</small>':'')+'</span>'
   +'<button class="add sm grey" onclick="go(\'sup-'+x.id+'\')">كشف</button></div>'}).join(''):'<p class=hint>لا توجد موردين — أضف مورد من تحت.</p>';
 if(canAct('supplierEdit'))h+='<form class=inl onsubmit="supAdd(event)"><input name=name placeholder="اسم المورد" required><input name=phone placeholder="التليفون" dir=ltr style="max-width:150px"><button class=add>＋ أضف مورد</button></form>';
 h+='</div></div>';
 return h}
window.supAdd=e=>{e.preventDefault();if(!canAct('supplierEdit'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target)),name=String(f.name||'').trim();if(!name)return;
 const sp={id:nid(s,'suppliers'),name,phone:String(f.phone||'').trim()};
 s.suppliers.push(sp);AUD('add','مورد',sp.id,name+(sp.phone?' — '+sp.phone:''));
 save(s);render();toast('تمت الإضافة المورد')};
window.supDel=async id=>{const s=store(),x=(s.suppliers||[]).find(y=>y.id===id);if(!x)return;
 if(!(await ask('المورد "'+x.name+'" هيتوقف ومش هيظهر في القوائم. فواتيره وأوامره هتفضل محفوظة.','إيقاف المورد؟','كمّل')))return;
 const why=await prompt2('سبب الإيقاف (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإيقاف','السبب');
 x.active=0;x.stopReason=String(why).trim();x.stopBy=(curUser()||{}).name||'';x.stopAt=NOWT();
 AUD('cancel','مورد',id,'إيقاف المورد '+x.name+' — السبب: '+x.stopReason);
 save(s);render();toast('اتوقف المورد')};

function VPoForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>';
 const sups=s.suppliers||[];
 if(!sups.length)return h+'<div class=panel><p class=hint>لازم تضيف مورد الأول.</p><button class=add type=button onclick="snStart(\'supplier\',\'posup\')">➕ مورد جديد</button> <button class="add grey" onclick="go(\'materials\')">رجوع للموردين</button>'+(snOn==='supplier'?snForm():'')+'</div>';
 const items=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 h+='<form class=fcard onsubmit="poSave(event)"><h3>أمر شراء جديد</h3>'
  +'<label>المورد<select name=supplier>'+sups.map(x=>'<option value="'+x.id+'"'+(+poSup===x.id?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select>'
  +'<button class="add sm" type=button onclick="snStart(\'supplier\',\'posup\')">➕ مورد جديد</button></label>'
  +(snOn==='supplier'?snForm():'')
  +'<div class=inl><label class=fl>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
  +'<label class=fl>تاريخ التوريد المتوقع<input name=expDate type=date></label></div>'
  +'<div class=inl><label class=fl>رقم فاتورة المورد (اختياري)<input name=invNo placeholder="زي 12345" dir=ltr></label>'
  +'<label class=fl>تاريخ فاتورة المورد<input name=invDate type=date></label></div>'
  +'<h4 class=ogroup>الأصناف — أدخل الكمية المطلوبة</h4>';
 h+=items.length?'<div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+' <small class=hint>رصيد '+num(stockQty(s,i.id))+'</small></span>'
   +'<input type=number name=q_'+i.id+' min=0 step=1 value=0 inputmode=numeric>'
   +'<input type=number name=p_'+i.id+' min=0 step=0.01 value="'+(+i.buy||0)+'" inputmode=decimal title="سعر الشراء"></label>').join('')+'</div>'
  :'<p class=hint>لا توجد أصناف في المخزن — أضف أصناف الأول من شاشة المخزون.</p>';
 h+='<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>حفظ أمر الشراء</button><button class="add grey" type=button onclick="go(\'materials\')">رجوع</button></div></form>';
 return h}
window.poSave=e=>{e.preventDefault();if(!canAct('poNew'))return toast('غير مسموح');
 const s=store(),f=new FormData(e.target),items=[];
 s.items.forEach(i=>{const q=+(f.get('q_'+i.id)||0),p=+(f.get('p_'+i.id)||0);
  if(q>0)items.push({item:i.id,name:i.name,qty:q,price:p})});
 if(!items.length)return warn('أدخل كمية لصنف واحد على الأقل','الأصناف');
 const o={id:nid(s,'purchases'),no:'',supplier:+f.get('supplier')||0,date:String(f.get('date')||TODAY()),
  expDate:String(f.get('expDate')||''),items,status:'draft',dateRecv:'',notes:String(f.get('notes')||'').trim(),
  invNo:String(f.get('invNo')||'').trim(),invDate:String(f.get('invDate')||''),
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 o.no=String(o.id);s.purchases.push(o);save(s);go('po-'+o.id);toast('اتحفظ أمر الشراء')};
const PO_ST={draft:'مسودة',approved:'معتمد',sent:'مرسل للمورد',partial:'مستلم جزئي',received:'مستلم',cancelled:'ملغي',ordered:'معتمد'};
const poStTxt=o=>PO_ST[(o&&o.status)||'draft']||'مسودة';
const poStCls=o=>{const t=(o&&o.status)||'draft';
 return t==='received'?'ok':t==='cancelled'?'over':t==='partial'?'warn':t==='draft'?'hint':''};
function VPo(id){const s=store(),o=(s.purchases||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>أمر الشراء غير موجود. <a href="#" onclick="go(\'materials\');return false">رجوع</a></p>';
 const stTxt=poStTxt(o);
 const rows=(o.items||[]).map(i=>[i.name,num(i.qty),num(poRecvQty(s,o.id,i.item)),num(poRemainQty(s,o,i)),num(i.price),{html:num(poRecvQty(s,o.id,i.item)*(+i.price||0))}]);
 return '<div class="crumb noprint"><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>'
 +PRINT.doc({title:'أمر شراء',sub:'رقم '+o.no,
   meta:['التاريخ : '+fdate(o.date),'المورد : <b>'+esc(supName(s,o.supplier)||'—')+'</b>','الحالة : <b>'+stTxt+'</b>']
     .concat(o.expDate?['التوريد المتوقع : '+fdate(o.expDate)]:[])
     .concat(o.sentAt?['اترسل للمورد : '+fdate(o.sentAt)+(o.sentBy?' — '+esc(o.sentBy):'')]:[])
     .concat(o.status==='received'?['تاريخ الاستلام : '+fdate(o.dateRecv)]:[])
     .concat(o.invNo?['فاتورة المورد : <b>'+esc(o.invNo)+'</b>'+(o.invDate?' — '+fdate(o.invDate):'')]:[])
     .concat(o.status==='cancelled'?['سبب الإلغاء : '+esc(o.cancelReason||'')+' ('+fdate(o.cancelAt)+')']:[]),
   body:PRINT.tbl([{t:'الصنف',w:'30%'},{t:'المطلوب',w:'12%'},{t:'المستلم',w:'12%'},{t:'الباقي',w:'12%'},{t:'السعر',w:'14%'},{t:'قيمة المستلم'}],rows),
   totals:[{k:'إجمالي أمر الشراء',v:poTotal(o)},{k:'المستلم فعليًا',v:poRecvVal(s,o)},{k:'الباقي (لسه)',v:poOpenVal(s,o),grand:true}],
   note:o.notes||'',
   signs:['المشتريات','المخزن']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +((o.status==='draft'||o.status==='ordered')&&canApprovePO()?'<button class="add sm" onclick="poApprove('+o.id+')">✔ اعتماد الأمر</button> ':'')
 +(['approved','ordered'].includes(o.status)&&canAct('poSend')?'<button class="add sm" onclick="poSentMark('+o.id+')">📤 سجّل إرساله للمورد</button> ':'')
 +(['approved','ordered','sent','partial'].includes(o.status)&&canAct('poRecv')?'<button class="add sm" onclick="go(\'po-recv-'+o.id+'\')">📥 استلام</button> ':'')
 +(['draft','approved','ordered','sent'].includes(o.status)&&canAct('poCancelOrder')?'<button class="add sm grey" onclick="poCancelAsk('+o.id+')">✕ إلغاء الأمر</button> ':'')
 +(o.status==='received'?'<span class=hint>✅ اتستلم واتضاف للمخزن واتسجل مصروف '+num(poTotal(o))+' ج</span> '
 +(canAct('poRecvCancel')?'<button class="add sm grey" onclick="poCancel('+o.id+')">↩ إلغاء الاستلام</button> ':''):'')
 +(o.status==='cancelled'?'<span class=hint>↩ اتلغى الاستلام واتعكس المصروف</span> ':'')
 +'<button class="add sm grey" onclick="go(\'materials\')">رجوع</button></div>'}
function apprCfg(s){s=s||store();const c=(s.cfg&&s.cfg.appr)||{};
 return {purchApprove:!!c.purchApprove,purchPick:!!c.purchPick,finApprove:!!c.finApprove,selfApprove:!!c.selfApprove,
  refundNoApprove:!!c.refundNoApprove,refundLimit:(c.refundLimit==null?500:+c.refundLimit||0),lockedPost:!!c.lockedPost}}
/* 0.36.83: فصل مهام على الرد النقدي — الافتراضي اعتماد مدير، وفيه حد مبلغ لا يتجاوزه أحد */
function cashOnHand(s){const id=accIdOf(s,ACCC.cash);if(!id)return 0;let b=0;
 (ledger(s)||[]).forEach(e=>(e.lines||[]).forEach(l=>{if(+l.acc===id)b+=(+l.dr||0)-(+l.cr||0)}));return r2(b)}
function refundGate(s,amt){
 const u=curUser()||{},c=apprCfg(s);
 if(u.role==='admin')return {ok:true,by:u.name||u.u||'المدير',why:''};
 if(amt>c.refundLimit)return {ok:false,by:'',why:'المبلغ أكبر من حد الرد بدون اعتماد ('+num(c.refundLimit)+' ج)'};
 if(c.refundNoApprove&&u.role!=='admin')return {ok:true,by:'',why:''};
 return {ok:false,by:'',why:'رد نقدي محتاج اعتماد المدير'}}
function canApprovePO(){const u=curUser();if(!u)return false;if(u.role==='admin')return true;
 const c=apprCfg(store());
 if(u.role==='purch')return c.purchApprove;
 if(u.role==='fin')return c.finApprove;
 return false}
function canPickQuote(){const u=curUser();if(!u)return false;if(u.role==='admin')return true;
 const c=apprCfg(store());return u.role==='purch'&&c.purchPick}
window.apprSetLimit=v=>{const s=store();if(!isAdmin())return toast('غير مسموح');
 if(!s.cfg.appr)s.cfg.appr={};
 const _old=apprCfg(s).refundLimit,_new=Math.max(0,+v||0);
 s.cfg.appr.refundLimit=_new;
 AUD('cfg','صلاحيات الاعتماد',0,'حد الرد النقدي بدون اعتماد — من '+num(_old)+' إلى '+num(_new)+' ج');
 save(s);render();toast('حد الرد النقدي بقى '+num(_new)+' ج')};
window.apprSet=(k,v)=>{const s=store();if(!isAdmin())return toast('غير مسموح');
 if(!s.cfg.appr)s.cfg.appr={};
 const lbl={purchApprove:'المسؤول عن المشتريات يعتمد أوامر الشراء',purchPick:'المسؤول عن المشتريات يختار العرض الفائز',finApprove:'المدير المالي يعتمد أوامر الشراء',selfApprove:'السماح للمسؤول بالاعتماد حتى لأوامره هو'};
 const _was=s.cfg.appr[k]?'مفتوح':'مقفول';
 s.cfg.appr[k]=!!v;
 AUD('cfg','صلاحيات الاعتماد',0,(lbl[k]||k)+' — من '+_was+' إلى '+(v?'مفتوح':'مقفول'));
 save(s);render();toast((v?'اتفتح: ':'اتقفل: ')+(lbl[k]||k))};
window.poApprove=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canApprovePO())return warn('الأمر محتاج اعتماد المدير — مفيش صلاحية اعتماد أوامر شراء لدورك.','فصل المهام');
 if(!['draft','ordered'].includes(o.status))return toast('الأمر في حالة '+poStTxt(o));
 const _me=(curUser()||{}).name||(curUser()||{}).u||'';
 if(o.by&&String(o.by)===String(_me)){
  if(!isAdmin()&&!apprCfg(s).selfApprove)return warn('الأمر محتاج اعتماد المدير — مينفعش اللي عمل الأمر هو اللي يعتمده.','فصل المهام');
  AUD('lock','مشتريات',o.id,'تجاوز فصل المهام — '+_me+' اعتمد أمر عمله بنفسه');
 }
 o.status='approved';o.approvedAt=TODAY();o.approvedTime=NOWT();o.approvedBy=(curUser()||{}).name||'';
 AUD('lock','مشتريات',o.id,'اعتماد أمر شراء '+o.no+' — '+(supName(s,o.supplier)||'')+' — '+num(poTotal(o))+' ج');
 save(s);render();toast('اتعمد أمر الشراء')};
window.poSentMark=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poSend'))return toast('غير مسموح');
 if(!['approved','ordered'].includes(o.status))return toast('الأمر لازم يكون معتمد الأول');
 if(!(await ask('هنسجل إن الأمر اترسل للمورد بتاريخ النهاردة، والطريقة: طباعة/PDF. مفيش إرسال أوتوماتيك من البرنامج.','تسجيل الإرسال؟','سجّل الإرسال')))return;
 o.status='sent';o.sentAt=TODAY();o.sentBy=(curUser()||{}).name||'';o.sentMethod='print';
 AUD('send','مشتريات',o.id,'إرسال أمر شراء '+o.no+' للمورد '+(supName(s,o.supplier)||'')+' — طباعة/PDF');
 save(s);render();toast('اتسجل إرسال الأمر للمورد')};
window.poCancelAsk=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poCancelOrder'))return toast('غير مسموح');
 if(!['draft','approved','ordered','sent'].includes(o.status))return warn('الأمر في حالة '+poStTxt(o)+' — استخدم «إلغاء الاستلام» لو البضاعة وصلت.','غير ممكن');
 const why=await prompt2('سبب إلغاء أمر الشراء','');if(why===null)return;
 o.status='cancelled';o.cancelReason=String(why||'').trim();o.cancelAt=NOWT();
 AUD('cancel','مشتريات',o.id,'إلغاء أمر شراء '+o.no+' — السبب: '+o.cancelReason);
 save(s);render();toast('اتلغى الأمر')};
function VPoRecv(id){const s=store(),o=(s.purchases||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>أمر الشراء غير موجود.</p>';
 const open=(o.items||[]).filter(it=>poRemainQty(s,o,it)>0);
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'po-'+o.id+'\');return false">← أمر '+esc(o.no)+'</a></div>'
  +'<div class=panel><h3>📥 استلام أمر شراء '+esc(o.no)+' — '+esc(supName(s,o.supplier)||'—')+'</h3>'
  +'<p class=hint>اكتب الكمية المستلمة في كل سطر. اللي مش وصل سيبها فاضية ويفضل الأمر مفتوح للاستلام الجاي.</p>'
  +'<form onsubmit="poRecvSave(event,'+o.id+')">';
 h+='<table class=ptbl><tr><th>الصنف</th><th>المطلوب</th><th>اتستلم قبل كده</th><th>الباقي</th><th>السعر</th><th>الكمية المستلمة الآن</th></tr>'
  +open.map(it=>'<tr><td><b>'+esc(it.name)+'</b></td><td>'+num(it.qty)+'</td><td>'+num(poRecvQty(s,o.id,it.item))+'</td>'
   +'<td><b>'+num(poRemainQty(s,o,it))+'</b></td><td>'+num(it.price)+'</td>'
   +'<td><input name="r_'+it.item+'" type=number min=0 step=0.01 max="'+poRemainQty(s,o,it)+'" placeholder="0" style="max-width:110px"></td></tr>').join('')
  +'</table>';
 h+='<div class=inl><label class=fl>رقم فاتورة المورد<input name=invNo value="'+esc(o.invNo||'')+'" placeholder="زي 12345" dir=ltr></label>'
  +'<label class=fl>تاريخ فاتورة المورد<input name=invDate type=date value="'+esc(o.invDate||'')+'"></label>'
  +'<label class=fl>تاريخ الاستلام<input name=date type=date value="'+TODAY()+'"></label></div>'
  +'<label class=fl>ملاحظات الاستلام<input name=note placeholder="—"></label>'
  +'<div class=fbtns"><button class=add>💾 سجّل الاستلام</button> <button type=button class="add sm grey" onclick="go(\'po-'+o.id+'\')">رجوع</button></div></form>';
 const R=poRecvsOf(s,o.id);
 if(R.length){
  h+='<div class=sec><h3>دفعات الاستلام ('+R.length+')</h3><table class=ptbl><tr><th>التاريخ</th><th>فاتورة المورد</th><th>القيمة</th><th>بواسطة</th><th></th></tr>'
   +R.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id).map(r=>'<tr><td>'+fdate(r.date)+'</td><td>'+esc(r.invNo||'—')+'</td>'
    +'<td><b>'+num(r.amount)+'</b></td><td>'+esc(r.by||'—')+'</td>'
    +'<td>'+(canAct('poRecvCancel')?'<button class="add sm grey" onclick="poRecvCancelAsk('+r.id+')">↩ إلغاء الدفعة</button>':'')+'</td></tr>').join('')+'</table></div>';
 }
 h+='</div>';
 return h}
window.poRecvSave=async(e,id)=>{e.preventDefault();
 const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poRecv'))return toast('غير مسموح');
 if(!Array.isArray(s.poRecvs))s.poRecvs=[];
 if(o.status==='draft')return warn('الأمر لسه مسودة — لازم يتعمد الأول قبل الاستلام.','غير ممكن');
 if(o.status==='cancelled')return warn('الأمر ملغي — مينفعش يتستلم.','غير ممكن');
 const f=Object.fromEntries(new FormData(e.target));
 const over=(o.items||[]).find(it=>r2(+f['r_'+it.item]||0)>poRemainQty(s,o,it)+0.001);
 if(over)return warn('الكمية المستلمة في «'+over.name+'» أكبر من الباقي ('+num(poRemainQty(s,o,over))+').','الاستلام');
 const lines=[];let amount=0;
 (o.items||[]).forEach(it=>{const q=r2(+f['r_'+it.item]||0);if(q<=0)return;
  lines.push({item:+it.item,name:it.name,qty:q,price:+it.price||0});amount=r2(amount+q*(+it.price||0))});
 if(!lines.length)return warn('مفيش كميات مستلمة — اكتب كمية في سطر واحد على الأقل.','الاستلام');
 const _lk=countLockFor(s,lines.map(l=>+l.item));if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 const rec={id:nid(s,'poRecvs'),po:o.id,date:String(f.date||TODAY()),invNo:String(f.invNo||'').trim(),
  invDate:String(f.invDate||''),lines:lines,amount:amount,note:String(f.note||'').trim(),
  by:(curUser()||{}).name||'',at:NOWT()};
 s.poRecvs.push(rec);
 lines.forEach(l=>{s.moves.push({id:nid(s,'moves'),item:+l.item,type:'in',qty:+l.qty||0,date:rec.date,at:NOWT(),
  note:'استلام أمر شراء '+o.no+(rec.invNo?' — فاتورة '+rec.invNo:''),batch:'',exp:'',by:rec.by});
  const it=item(s,l.item);if(it&&+l.price>0)it.buy=+l.price});
 if(rec.invNo){o.invNo=rec.invNo;o.invDate=rec.invDate}
 const done=(o.items||[]).every(it=>poRemainQty(s,o,it)<=0.001);
 o.status=done?'received':'partial';
 if(done)o.dateRecv=rec.date;
 expSet(s,'po',o.id,poRecvVal(s,o),'مشتريات — أمر شراء '+o.no+(supName(s,o.supplier)?' — '+supName(s,o.supplier):''));
 AUD('recv','مشتريات',o.id,'استلام '+(done?'كامل':'جزئي')+' أمر '+o.no+' — '+num(amount)+' ج'+(rec.invNo?' — فاتورة '+rec.invNo:''));
 save(s);render();toast(done?'اتستلم الأمر بالكامل ✅':'اتسجل استلام جزئي — الأمر لسه مفتوح')};
window.poRecvCancelAsk=async rid=>{const s=store(),r=(s.poRecvs||[]).find(x=>x.id===+rid);if(!r)return;
 if(!canAct('poRecvCancel'))return toast('غير مسموح');
 const o=(s.purchases||[]).find(x=>x.id===+r.po);if(!o)return;
 const short=(r.lines||[]).filter(l=>stockQty(s,l.item)<(+l.qty||0));
 if(short.length)return warn('مش ممكن تلغي الدفعة: الرصيد مش كافي في '+short.map(l=>l.name+' (المتاح '+num(stockQty(s,l.item))+')').join('، ')+' — غالبًا اتصرف بعد الاستلام.','غير ممكن');
 const v=await prompt2('سبب إلغاء دفعة الاستلام (مطلوب)','');if(v===null)return;
 const reason=String(v||'').trim();if(!reason)return warn('لازم تكتب السبب','السبب');
 (r.lines||[]).forEach(l=>{s.moves.push({id:nid(s,'moves'),item:+l.item,type:'out',qty:+l.qty||0,date:TODAY(),at:NOWT(),
  note:'إلغاء دفعة استلام أمر '+o.no+' — '+reason,rev:1,by:(curUser()||{}).name||''})});
 softDel(s,'poRecvs',r.id);
 const rest=poRecvsOf(s,o.id);
 const done=(o.items||[]).every(it=>poRemainQty(s,o,it)<=0.001);
 o.status=done?'received':(rest.length?'partial':(o.sentAt?'sent':'approved'));
 if(!done)o.dateRecv='';
 const val=poRecvVal(s,o);
 if(val>0)expSet(s,'po',o.id,val,'مشتريات — أمر شراء '+o.no); else {const ex=expAuto(s,'po',o.id);if(ex)softDel(s,'expenses',ex.id)}
 AUD('cancel','مشتريات',o.id,'إلغاء دفعة استلام '+fdate(r.date)+' — '+reason);
 save(s);render();toast('اتلغت الدفعة ورجع المخزون والمصروف اتعكس')};

function VIssueForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>';
 const deps=s.departments||[];
 if(!deps.length)return h+'<div class=panel><p class=hint>لازم تضيف قسم الأول من الإعدادات.</p></div>';
 const items=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 h+='<form class=fcard onsubmit="issueSave(event)"><h3>صرف من المخزن لقسم</h3>'
  +'<label>القسم<select name=dept>'+deps.map(d=>'<option value="'+d.id+'">'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<h4 class=ogroup>الأصناف — أدخل الكمية المصروفة</h4>';
 h+=items.length?'<div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+' <small class=hint>رصيد '+num(stockQty(s,i.id))+'</small></span>'
   +'<input type=number name=q_'+i.id+' min=0 step=1 value=0 inputmode=numeric></label>').join('')+'</div>'
  :'<p class=hint>لا توجد أصناف في المخزن.</p>';
 h+='<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>صرف</button><button class="add grey" type=button onclick="go(\'materials\')">رجوع</button></div></form>';
 return h}
window.issueSave=async e=>{e.preventDefault();if(!canAct('issueDept'))return toast('غير مسموح');
 const s=store(),f=new FormData(e.target),dept=+f.get('dept')||0,lines=[];
 s.items.forEach(i=>{const q=+(f.get('q_'+i.id)||0);if(q>0)lines.push({item:i.id,qty:q})});
 if(!lines.length)return warn('أدخل كمية لصنف واحد على الأقل','الأصناف');
 /* 0.36.51: ممنوع الصرف بأكثر من الرصيد — إلا مدير بسباب مسجّل (الرصيد السالب بيكسر تكلفة المخزون والميزانية) */
 const short=lines.filter(l=>stockQty(s,l.item)<l.qty);
 if(short.length){const names=short.map(l=>(item(s,l.item)||{}).name+' (المتاح '+num(stockQty(s,l.item))+')').join('، ');
  if(!isAdmin())return warn('الرصيد مش كفاية في: '+names+' — سجّل استلام المشتريات الأول أو اعمل جرد معتمد يصحّح الرصيد، وبعدها اصرف.','رصيد غير كافٍ');
  const why=await prompt2('صرف بأكثر من الرصيد في: '+names+' — اكتب سبب الاستثناء (هيتسجل في سجل النشاط)','');
  if(why===null)return;
  if(!String(why).trim())return warn('لازم سبب للاستثناء','السبب');
  AUD('edit','صرف مخزون',dept,'صرف بأكثر من الرصيد — '+names+' — السبب: '+String(why).trim().slice(0,140))}
 const dep=(s.departments||[]).find(d=>d.id===dept);
 const _lk=countLockFor(s,lines.map(l=>+l.item));if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 lines.forEach(l=>{s.moves.push({id:nid(s,'moves'),item:l.item,type:'out',qty:l.qty,date:TODAY(),at:NOWT(),
  dept,note:'صرف مخزن — '+(dep?dep.name:''),by:(curUser()||{}).name||''})});
 save(s);go('materials');toast('اتصرف للمخزن')};

/* ---------- الموارد البشرية ---------- */
function VHr(){const s=store(),t=TODAY();
 const emps=(s.employees||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 const here=(s.att||[]).filter(a=>a.date===t&&a.status==='present').length;
 let h='<div class=mtop><h3>👥 الموظفين والحضور</h3>'
  +(canAct('empEdit')?'<button class=add onclick="go(\'emp-new\')">➕ موظف جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>موظفين</small><b>'+emps.length+'</b></div>'
  +'<div class=card><small>حاضر اليوم</small><b>'+here+'</b></div>'
  +'<div class=card><small>غياب اليوم</small><b class="'+((emps.length-here)?'over':'')+'">'+Math.max(0,emps.length-here)+'</b></div></div>';
 h+='<div class=quick>'
  +'<button class="add qbtn2" onclick="go(\'leaves\')">🌴 الإجازات</button>'
  +'<button class="add qbtn2" onclick="go(\'ot\')">⏱ الإضافي</button>'
  +'<button class="add qbtn2" onclick="go(\'pen\')">⚖️ الجزاءات</button>'
  +'<button class="add qbtn2" onclick="go(\'units\')">🏛 الهيكل</button>'
  +'<button class="add qbtn2" onclick="go(\'empdocs\')">📄 المستندات</button>'
  +'<button class="add qbtn2" onclick="go(\'ins\')">🏦 التأمينات</button></div>';
 h+='<div class=sec><h3>حضور اليوم ('+fdate(t)+')</h3>';
 h+=emps.length?'<table class=ptbl><tr><th>الموظف</th><th>الوظيفة</th><th>الحضور</th><th>الانصراف</th><th></th></tr>'
  +emps.map(x=>{const a=attOf(s,x.id,t);
   return '<tr><td><b>'+esc(x.name)+'</b></td><td><small>'+esc(x.job||'—')+'</small></td><td>'+esc(a?(a.in||'—'):'—')+'</td><td>'+esc(a?(a.out||'—'):'—')+'</td>'
   +'<td>'+(canAct('attMark')?(a?'<button class="add sm grey" onclick="attOut('+x.id+')">انصراف</button>':'<button class="add sm" onclick="attIn('+x.id+')">حاضر</button>'):'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد موظفين — أضف موظف.</p>';
 h+='</div>';
 h+='<div class=sec><h3>كل الموظفين ('+emps.length+')</h3>';
 h+=emps.length?emps.map(x=>'<div class=invrow><span class=no>'+esc(x.name)+'</span><span class=m><b>'+esc(x.job||'')+'</b><br><small>'+esc(x.dept?deptName(s,x.dept):'')+' · مرتب '+num(x.salary)+'</small></span>'
   +'<button class="add sm" onclick="go(\'emp-'+x.id+'\')">بيانات</button> '
   +'<button class="add sm grey" onclick="go(\'empfile-'+x.id+'\')">📁 ملف الموظف</button></div>').join(''):emptyAdd('لا توجد موظفين بعد.','موظف جديد','emp-new','empEdit');
 h+='</div>';
 return h}
window.attIn=id=>{const s=store(),t=TODAY();if(attPunches(s,id,t).length)return toast('توجد بصمة مسجلة بالفعل');
 attPunchAdd(s,id,t,NOWT(),'manual','in');attApply(s,id,t);save(s);render();toast('تم تسجيل الحضور')};
window.attOut=id=>{const s=store(),t=TODAY();if(!attPunches(s,id,t).length)return toast('سجّل الحضور الأول');
 attPunchAdd(s,id,t,NOWT(),'manual','out',true);attApply(s,id,t);save(s);render();toast('تم تسجيل الانصراف')};

function VEmpForm(id){const s=store(),x=id?empObj(s,id):null,isNew=!x;
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>';
 h+='<form class=fcard onsubmit="empSave(event,'+(isNew?0:+id)+')"><h3>'+(isNew?'موظف جديد':'تعديل بيانات '+esc(x.name))+'</h3>'
  +'<label>الاسم<input name=name required value="'+(isNew?'':esc(x.name||''))+'"></label>'
  +'<label>الوظيفة<input name=job placeholder="مثال: ممرض / محاسب" value="'+(isNew?'':esc(x.job||''))+'"></label>'
  +'<label>القسم<select name=dept><option value=0>—</option>'+(s.departments||[]).map(d=>'<option value="'+d.id+'"'+((!isNew&&+x.dept===+d.id)?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<label>التليفون<input name=phone dir=ltr inputmode=tel value="'+(isNew?'':esc(x.phone||''))+'"></label>'
  +'<div class=inl><label class=fl>المرتب الأساسي<input name=salary type=number min=0 step=1 inputmode=numeric value="'+(isNew?'':(+x.salary||0))+'"></label>'
  +'<label class=fl>بدلات<input name=allow type=number min=0 step=1 inputmode=numeric value="'+(isNew?0:(+x.allow||0))+'"></label></div>'
  +'<div class=inl><label class=fl>الوحدة التنظيمية<select name=unit><option value=0>—</option>'+(s.units||[]).map(u=>'<option value="'+u.id+'"'+((!isNew&&+x.unit===+u.id)?' selected':'')+'>'+esc(u.name)+'</option>').join('')+'</select></label>'
  +'<label class=fl>المدير المباشر<select name=mgr><option value=0>—</option>'+(s.employees||[]).filter(e=>e.active!==false&&(!id||+e.id!==+id)).map(e=>'<option value="'+e.id+'"'+((!isNew&&+x.mgr===+e.id)?' selected':'')+'>'+esc(e.name)+'</option>').join('')+'</select></label></div>'
  +'<div class=inl><label class=fl>كود الموظف (للبصمة)<input name=code value="'+(isNew?'':esc(x.code||''))+'" placeholder="101"></label>'
  +'<label class=fl>الرقم السري للحضور (٤ أرقام)<input name=attPin inputmode=numeric maxlength=8 value="'+(isNew?'':esc(x.attPin||''))+'" placeholder="اختياري"></label></div>'
  +'<label class=fl>رصيد الإجازات السنوي (يوم)<input name=leaveBal type=number min=0 step=1 value="'+(isNew?21:(+x.leaveBal||0))+'" style="max-width:140px"></label>'
  +'<label>تاريخ التعيين<input name=hired type=date value="'+(isNew?TODAY():esc(x.hired||TODAY()))+'"></label>'
  +'<label>ملاحظات<textarea name=notes rows=2>'+(isNew?'':esc(x.notes||''))+'</textarea></label>'
  +'<div class=fbtns><button class=add>حفظ</button><button class="add grey" type=button onclick="go(\'hr\')">رجوع</button></div></form>';
 return h}
window.empSave=(e,id)=>{e.preventDefault();if(!canAct('empEdit'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target)),name=String(f.name||'').trim();if(!name)return warn('أدخل اسم الموظف','الاسم');
 let x=id?empObj(s,id):null;
 if(!x){x={id:nid(s,'employees'),active:true,by:(curUser()||{}).name||''};s.employees.push(x)}
 x.name=name;x.job=String(f.job||'').trim();x.dept=+f.dept||0;x.phone=String(f.phone||'').trim();
 x.salary=+f.salary||0;x.allow=+f.allow||0;x.unit=+f.unit||0;x.mgr=+f.mgr||0;x.leaveBal=+f.leaveBal||0;x.hired=String(f.hired||TODAY());x.notes=String(f.notes||'').trim();
 x.code=String(f.code||'').trim();x.attPin=String(f.attPin||'').trim();
 x.updated=TODAY();
 AUD(id?'edit':'add','موظف',x.id,(id?'تعديل ':'إضافة ')+x.name+(x.salary?' — مرتب '+num(x.salary):''));
 save(s);go(id?('emp-'+id):'hr');toast(id?'اتعدلت البيانات':'تمت الإضافة الموظف')};
window.empToggle=async id=>{if(!canAct('empEdit'))return toast('غير مسموح');
 const s=store(),x=empObj(s,id);if(!x)return;
 const on=x.active!==false;
 if(!(await ask(on?'الموظف هيتوقف عن الظهور في الكشف الجديد. بياناته وتاريخه بتفضل كما هي.':'الموظف هيرجع نشط ويظهر في الكشف الجديد.',on?'إيقاف موظف':'تشغيل موظف',on?'أوقف':'شغّل')))return;
 x.active=!on;x.updated=TODAY();
 AUD('edit','موظف',x.id,(on?'إيقاف ':'تشغيل ')+x.name);save(s);render();toast(on?'اتوقف':'اتشغّل')};

function VEmp(id){const s=store(),x=empObj(s,id);
 if(!x)return '<p class=hint>الموظف غير موجود. <a href="#" onclick="go(\'hr\');return false">رجوع</a></p>';
 const t=TODAY(),m=MONTH(),days=attInMonth(s,x.id,m);
 const hist=(s.att||[]).filter(a=>+a.emp===+x.id).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,30);
 const advs=empAdvances(s,x.id),advOpen=r2(advs.reduce((tt,a)=>tt+advDue(s,a),0));
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=panel><h3>'+ICO.users+' '+esc(x.name)+(x.active===false?' <span class=tag>موقوف</span>':'')+'</h3>'
  +'<p class=hint>'+esc([x.job,x.dept?deptName(s,x.dept):'',x.phone].filter(Boolean).join(' · '))+'</p>'
  +'<div class=cards><div class=card><small>المرتب الأساسي</small><b>'+num(x.salary)+'</b></div>'
  +'<div class=card><small>بدلات</small><b>'+num(x.allow)+'</b></div>'
  +'<div class=card><small>حضور '+monName(m)+'</small><b>'+days+' يوم</b></div>'
  +'<div class="card"><small>رصيد السلف</small><b'+(advOpen>0?' class=over':'')+'>'+num(advOpen)+'</b></div></div>'
  +'<p class=hint>اتعين في '+fdate(x.hired)+(x.notes?' · '+esc(x.notes):'')+'</p>'
  +'<div class=fbtns>'+(canAct('empEdit')?'<button class="add sm" onclick="go(\'emp-edit-'+x.id+'\')">✏ تعديل البيانات</button>':'')
  +(canAct('empEdit')?'<button class="add sm grey" onclick="empToggle('+x.id+')">'+(x.active===false?'▶ تشغيل':'⏸ إيقاف')+'</button>':'')
  +'<button class="add sm grey" onclick="go(\'payroll\')">كشف الرواتب</button>'
  +'<button class="add sm grey" onclick="go(\'hr\')">رجوع</button></div></div>';
 h+='<div class=sec><h3>💵 السلف ('+advs.length+')</h3>';
 h+=advs.length?'<table class=ptbl><tr><th>التاريخ</th><th>المبلغ</th><th>القسط الشهري</th><th>المسدد</th><th>الباقي</th></tr>'
  +advs.map(a=>{const paid=advPaid(s,a),due=advDue(s,a);return '<tr><td>'+fdate(a.date)+'</td><td>'+num(a.amt)+'</td><td>'+num(a.monthly)+'</td><td>'+num(paid)+'</td><td'+(due>0?' class=over':'')+'>'+num(due)+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد سلف.</p>';
 if(canAct('payrollRun'))h+='<form class=inl onsubmit="advAdd(event,'+x.id+')"><input name=amt type=number min=1 step=1 placeholder="مبلغ السلفة" required><input name=monthly type=number min=0 step=1 placeholder="القسط الشهري" required><input name=date type=date value="'+TODAY()+'"><input name=note placeholder="ملاحظة"><button class=add>＋ سلفة</button></form>';
 h+='</div>';
 h+='<div class=sec><h3>الحضور والانصراف ('+hist.length+')</h3>';
 h+=hist.length?'<table class=ptbl><tr><th>التاريخ</th><th>حضور</th><th>انصراف</th></tr>'
  +hist.map(a=>'<tr><td>'+fdate(a.date)+'</td><td>'+esc(a.in||'—')+'</td><td>'+esc(a.out||'—')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد حضور مسجل.</p>';
 h+='</div>';
 return h}
window.advAdd=(e,emp)=>{e.preventDefault();if(!canAct('payrollRun'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target)),amt=r2(f.amt),monthly=r2(f.monthly);
 if(!(amt>0))return warn('أدخل مبلغ السلفة','السلفة');
 if(monthly>amt)return warn('القسط أكبر من السلفة','القسط');
 if(!(s.advances))s.advances=[];
 const ad={id:nid(s,'advances'),emp:+emp,date:String(f.date||TODAY()),amt,monthly,note:String(f.note||'').trim(),by:(curUser()||{}).name||''};
 s.advances.push(ad);
 AUD('add','سلفة',ad.id,'سلفة '+num(amt)+' ج لـ '+((empObj(s,+emp)||{}).name||'')+' — قسط '+num(monthly));
 save(s);render();toast('تم تسجيل السلفة')};

/* ---------- المرتبات ---------- */
/* السلف: المسدد بيتحسب من كشوف الرواتب نفسها (كل صف فيه advUse) — مصدر واحد للحقيقة */
function empAdvances(s,id){return (s.advances||[]).filter(a=>+a.emp===+id).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||(a.id-b.id))}
function advPaidIn(s,id,exclPid){const t={};
 (s.payrolls||[]).forEach(p=>{if(+p.id===+exclPid)return;(p.rows||[]).forEach(r=>{if(+r.emp!==+id)return;
  (r.advUse||[]).forEach(u=>{t[u.id]=r2((t[u.id]||0)+(+u.amt||0))})})});
 return t}
function advPaid(s,a){const t=advPaidIn(s,a.emp,0);return r2(t[a.id]||0)}
function advDue(s,a){return Math.max(0,r2((+a.amt||0)-advPaid(s,a)))}
function advOpen(s,id,exclPid){const paid=advPaidIn(s,id,exclPid);
 return empAdvances(s,id).map(a=>({a,remaining:Math.max(0,r2((+a.amt||0)-(paid[a.id]||0)))})).filter(x=>x.remaining>0)}
function advPlan(s,id,amount,exclPid){const out=[];let left=r2(+amount||0);
 for(const o of advOpen(s,id,exclPid)){if(left<=0)break;
  const per=(+o.a.monthly>0)?r2(o.a.monthly):o.remaining;
  const take=r2(Math.min(left,per,o.remaining));
  if(take>0){out.push({id:o.a.id,amt:take});left=r2(left-take)}}
 return out}
function advSuggest(s,id){return r2(advPlan(s,id,1e9,0).reduce((t,u)=>t+u.amt,0))}
const payDed=r=>r2((+r.ded||0)+(+r.advDed||0)+(+r.other||0)+(+r.absDed||0)+(+r.lateDed||0));
const payNet=r=>r2((+r.base||0)+(+r.allow||0)+(+r.extra||0)-payDed(r));
const payTot=p=>r2((p.rows||[]).reduce((t,r)=>t+payNet(r),0));
const payAdvTot=p=>r2((p.rows||[]).reduce((t,r)=>t+(+r.advDed||0),0));

function VPayroll(){const s=store(),m=payMonth;
 const pay=(s.payrolls||[]).slice().sort((a,b)=>String(b.month).localeCompare(String(a.month)));
 const cur=pay.find(p=>p.month===m),ed=cur&&!cur.lock&&canAct('payrollRun');
 let h='<div class=mtop><h3>💰 المرتبات</h3>'
  +(canAct('payrollRun')?'<button class=add onclick="payrollMake()">➕ كشف الشهر</button>':'')
  +((cur&&!cur.lock&&canAct('payrollRun'))?'<button class="add grey" onclick="payRefresh('+cur.id+')">🔄 تحديث من الإضافي/الجزاءات</button>':'')
  +'<button class="add grey" onclick="go(\'rep-pay\')">📊 تقرير المرتبات</button></div>';
 h+='<div class=filters><label style="display:flex;gap:8px;align-items:center">الشهر <input type=month value="'+esc(m)+'" onchange="paySetMonth(this.value)" style="max-width:170px"></label>'
  +(canAct('payrollRun')?'<label style="display:flex;gap:6px;align-items:center;margin-inline-start:12px"><input type=checkbox '+(+payCfg(s).absentOn===1?'checked':'')+' onchange="paySetAbsent(this.checked)"> احتساب الغياب للموظف الذي ليس له خطة ورديات</label>':'')+'</div>';
 if(cur){
  const tot=payTot(cur);
  h+='<div class=cards><div class=card><small>عدد الموظفين</small><b>'+cur.rows.length+'</b></div>'
   +'<div class=card><small>إجمالي الصافي</small><b>'+num(tot)+'</b></div>'
   +'<div class=card><small>سلف مخصومة</small><b>'+num(payAdvTot(cur))+'</b></div>'
   +'<div class="card"><small>الحالة</small><b>'+(cur.lock?'🔒 معتمد':'✏ مفتوح')+'</b></div></div>';
  h+='<div class=sec><h3>كشف رواتب '+monName(m)+(cur.lock?' <span class=tag>معتمد — للقراءة فقط</span>':'')+'</h3>'
   +'<table class=ptbl><tr><th>الموظف</th><th>أساسي</th><th>بدلات</th><th>الحضور</th><th>إضافي</th><th>غياب</th><th>تأخير</th><th>سلفة</th><th>خصم</th><th>الصافي</th><th>قسيمة</th></tr>'
   +cur.rows.map(r=>{const am=attMonth(s,r.emp,m);
    return '<tr><td><b>'+esc(r.name)+'</b></td><td>'+num(r.base)+'</td><td>'+num(r.allow)+'</td>'
    +'<td><small>'+(r.noPlan?'بدون خطة ورديات — لا يُحتسب غياب':am.days+' يوم'+(r.attAbs?' · غياب '+r.attAbs:'')+(am.late?' · تأخير '+am.late+' د':'')+(am.ot?' · إضافي '+am.ot+' د':''))+'</small></td>'
    +'<td>'+(ed?'<input type=number value="'+(+r.extra||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'extra\',this.value)">':num(r.extra))+'</td>'
    +'<td>'+(ed?'<input type=number value="'+(+r.absDed||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'absDed\',this.value)">':num(r.absDed))+(+r.attAbs?'<br><small class=hint>'+r.attAbs+' يوم</small>':'')+'</td>'
    +'<td>'+(ed?'<input type=number value="'+(+r.lateDed||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'lateDed\',this.value)">':num(r.lateDed))+(+r.attLate?'<br><small class=hint>'+r.attLate+' د</small>':'')+'</td>'
    +'<td>'+(ed?'<input type=number value="'+(+r.advDed||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'advDed\',this.value)">':num(r.advDed))+'</td>'
    +'<td>'+(ed?'<input type=number value="'+(+r.other||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'other\',this.value)">'+(+r.ded?'<br><small class=hint>تأمينات/جزاءات: '+num(r.ded)+'</small>':''):'<b>'+num(payDed(r))+'</b>'+(+r.advDed?'<br><small class=hint>منها سلفة '+num(r.advDed)+'</small>':''))+'</td>'
    +'<td><b>'+num(payNet(r))+'</b></td>'
    +'<td><button class="add sm grey" onclick="go(\'slip-'+cur.id+'-'+r.emp+'\')">🧾</button></td></tr>'}).join('')
   +'<tr><td><b>الإجمالي</b></td><td colspan=8></td><td><b>'+num(tot)+' ج</b></td><td></td></tr></table>'
   +'<div class=fbtns><button class="add sm" onclick="go(\'pay-'+cur.id+'\')">'+ICO.printer+' كشف رواتب للطباعة</button>'
   +(cur.lock?(canAct('payrollRun')?'<button class="add sm grey" onclick="payLock('+cur.id+',1)">🔓 فتح الكشف</button>':'')
     :(canAct('payrollRun')?'<button class="add sm" onclick="payLock('+cur.id+',0)">🔒 اعتماد الكشف</button>':''))
   +(cur.lock&&!cur.paid&&canAct('payrollRun')?'<button class="add sm" style="background:#0f7b4f" onclick="payPay('+cur.id+')">💵 صرف المرتبات</button>':'')
   +'<span class=hint>'+(cur.paid?'✅ مصروف '+(cur.paidAt||''):(cur.lock?'معتمد — لسه ما اتصرفش':'مسودة — مش معتمد ومفيش فلوس هتخرج'))+'</span>'
   +'</div></div>';
 }else h+='<p class=hint>لا يوجد كشف رواتب لشهر '+monName(m)+' — اضغط «كشف الشهر».</p>';
 if(cur&&!cur.lock&&cur.attSig&&cur.attSig!==attSig(s,m))
  h+='<div class=warnbox>⚠ فيه بصمات اتغيرت بعد إنشاء الكشف — الأرقام المعروضة من البصمات الحالية، والخصومات المحفوظة على حالة إنشاء الكشف. اضغط «تحديث من الحضور» عشان يتطابقوا.</div>';
 h+='<div class=sec><h3>كشوف الرواتب السابقة ('+pay.length+')</h3>';
 h+=pay.length?pay.map(p=>'<div class=invrow><span class=no>'+esc(monName(p.month))+'</span><span class=m><b>'+num(payTot(p))+' ج</b><br><small>'+p.rows.length+' موظف'+(p.paid?' · مصروف':(p.lock?' · معتمد':' · مسودة'))+'</small></span>'
   +'<button class="add sm" onclick="go(\'pay-'+p.id+'\')">عرض</button></div>').join(''):'<p class=hint>لا توجد كشوف الرواتب.</p>';
 h+='</div>';
 return h}
window.paySetMonth=v=>{payMonth=v||MONTH();render()};
window.payrollMake=async()=>{if(!canAct('payrollRun'))return toast('غير مسموح');
 const s=store(),m=payMonth||MONTH();
 if((s.payrolls||[]).some(p=>p.month===m))return warn('يوجد كشف رواتب لهذا الشهر بالفعل','موجود');
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 if(!emps.length)return warn('لا توجد موظفين','الموظفين');
 const rows=emps.map(e=>{const plan=advPlan(s,e.id,1e9,0),advDed=r2(plan.reduce((t,u)=>t+u.amt,0));
  const ap=attPayCalc(s,e.id,m);
  return {emp:e.id,name:e.name,base:+e.salary||0,allow:+e.allow||0,
   extra:r2(hrExtraFor(s,e.id,m)+ap.otAmt),advDed,other:0,ded:hrDedFor(s,e.id,m),advUse:plan,
   attOt:ap.otAmt,absDed:ap.absentDed,lateDed:ap.lateDed,attAbs:ap.abs,attLate:ap.lateMin,attOtMin:ap.otMin,noPlan:ap.noPlan}});
 /* 0.36.40: صافي سالب أو صفر ممنوع — الكشف مسودة لحد الاعتماد ومفيش فلوس تخرج قبل الصرف */
 const bad=rows.filter(r=>payNet(r)<=0);
 if(bad.length)return warn('فيه '+bad.length+' موظف صافي مرتبهم صفر أو بالسالب ('+bad.slice(0,5).map(r=>r.name).join(' · ')+'). قلّل الخصومات أو سجّلها كسلفة، وبعدين اعمل الكشف.','صافي مرتب غير صحيح');
 const p={id:nid(s,'payrolls'),month:m,date:TODAY(),rows,lock:false,draft:true,by:(curUser()||{}).name||'',attSig:attSig(s,m)};
 if(!s.payrolls)s.payrolls=[];
 s.payrolls.push(p);
 AUD('run','كشف رواتب',p.id,'كشف رواتب '+monName(m)+' (مسودة) — '+rows.length+' موظف — صافي '+num(payTot(p)));
 save(s);render();toast('اتعمل كشف '+monName(m)+' كمسودة — اعتمده وبعدها اصرفه')};
window.paySetAbsent=v=>{const s=store();if(!canAct('payrollRun'))return toast('غير مسموح');
 const c=payCfg(s);c.absentOn=v?1:0;
 AUD('edit','كشف رواتب',0,(v?'تشغيل':'إيقاف')+' احتساب الغياب بدون خطة ورديات');
 save(s);render();toast(v?'الغياب هيُحتسب لأي موظف بدون خطة':'الغياب مش هيُحتسب غير بخطة ورديات')};
window.payRow=(pid,emp,k,v)=>{const s=store(),p=(s.payrolls||[]).find(x=>+x.id===+pid);if(!p||p.lock)return;
 const r=p.rows.find(x=>+x.emp===+emp);if(!r)return;
 const val=Math.max(0,+v||0);
 if(k==='advDed'){const cap=r2((+r.base||0)+(+r.allow||0)+(+r.extra||0));
  const amt=Math.min(r2(val),cap);r.advDed=amt;r.advUse=advPlan(s,r.emp,amt,p.id);
  if(r2(r.advUse.reduce((t,u)=>t+u.amt,0))<amt)toast('السلف المتاحة أقل من المبلغ — اتحسب المتاح')}
 else if(k==='other')r.other=r2(val);
 else if(k==='absDed')r.absDed=r2(val);
 else if(k==='lateDed')r.lateDed=r2(val);
 else if(k==='extra')r.extra=r2(val);
 else if(k==='ded')r.ded=r2(val);
 if(payNet(r)<=0){r.other=(+r.other||0);warn('صافي '+r.name+' بقى '+num(payNet(r))+' ج — لازم يبقى أكبر من صفر','صافي غير صحيح')}
 save(s);render()};
window.payLock=async(id,unlock)=>{if(!canAct('payrollRun'))return toast('غير مسموح');
 const s=store(),p=(s.payrolls||[]).find(x=>+x.id===+id);if(!p)return;
 if(!(await ask(unlock?'الكشف هيرجع قابل للتعديل. الخصومات المسجلة ستبقى كما هي.':'بعد الاعتماد الكشف بيتقفل ومش ممكن يتعدل. تقدر تفتحه تاني لو احتجت.',unlock?'فتح الكشف؟':'اعتماد الكشف؟',unlock?'افتح':'اعتمد')))return;
 p.lock=!unlock;p.lockAt=unlock?'':NOWT();p.lockBy=unlock?'':((curUser()||{}).name||'');
 if(!unlock)p.draft=false; else p.draft=!p.paid;
 AUD(unlock?'unlock':'lock','كشف رواتب',p.id,(unlock?'فتح ':'اعتماد ')+monName(p.month));
 save(s);render();toast(unlock?'الكشف تم الفتح':'الكشف اتاعتمد — الفلوس لسه ما خرجتش؛ اضغط «صرف المرتبات»')};
/* 0.36.40: صرف المرتبات — هنا بس بتخرج فلوس من الخزنة */
window.payPay=async id=>{if(!canAct('payrollRun'))return toast('غير مسموح');
 const s=store(),p=(s.payrolls||[]).find(x=>+x.id===+id);if(!p)return;
 if(p.draft||!p.lock)return warn('الكشف لسه مسودة — اعتمده الأول قبل الصرف','مش معتمد');
 if(p.paid)return warn('الكشف اتصرف قبل كده','مصروف بالفعل');
 const amt=r2(payTot(p));
 if(!(await ask('صرف '+num(amt)+' ج مرتبات '+monName(p.month)+' من الخزنة؟','صرف المرتبات','اصرف')))return;
 const _dg=assertDayOpen(s,TODAY(),'صرف مرتبات');if(!_dg.ok)return;
 if(!expSet(s,'payroll',p.id,amt,'مرتبات '+monName(p.month),_dg.date))return warn('اليوم مقفول — مينفعش صرف المرتبات','اليوم مقفول');
 p.paid=1;p.paidAt=NOWT();p.paidBy=(curUser()||{}).name||'';
 AUD('exp','كشف رواتب',p.id,'صرف مرتبات '+monName(p.month)+' — '+num(amt)+' ج');
 save(s);render();toast('اتصرفت المرتبات — '+num(amt)+' ج')};
function VPaySheet(id){const s=store(),p=(s.payrolls||[]).find(x=>+x.id===+id);
 if(!p)return '<p class=hint>الكشف غير موجود.</p>';
 const tot=payTot(p);
 const rows=p.rows.map(r=>[r.name,num(r.base),num(r.allow),num(r.extra),num(r.advDed),num(r2(payDed(r)-(+r.advDed||0))),{html:'<b>'+num(payNet(r))+'</b>'},'']);
 rows.push([{html:'<b>الإجمالي</b>'},'','','','','',{html:'<b>'+num(tot)+' ج</b>'},'']);
 return '<div class=crumb><a href="#" onclick="go(\'payroll\');return false">← المرتبات</a></div>'
 +PRINT.doc({title:'كشف رواتب',sub:'شهر '+monName(p.month),
   meta:['التاريخ : '+fdate(p.date),'عدد الموظفين : '+p.rows.length,(p.lock?'الحالة : معتمد':'الحالة : مفتوح')],
   body:PRINT.tbl([{t:'الموظف',w:'26%'},{t:'أساسي'},{t:'بدل'},{t:'إضافي'},{t:'سلفة'},{t:'خصم'},{t:'صافي'},{t:'توقيع',w:'13%'}],rows,{cls:'paysheet'}),
   totals:[{k:'إجمالي الصافي',v:tot,grand:true}],
   signs:['المحاسب','المدير']})
 +PRINT.bar('payroll')}
function VPaySlip(route){const parts=String(route).split('-'),pid=+parts[0],emp=+parts[1];
 const s=store(),p=(s.payrolls||[]).find(x=>+x.id===pid);
 if(!p)return '<p class=hint>الكشف غير موجود.</p>';
 const r=(p.rows||[]).find(x=>+x.emp===+emp);
 if(!r)return '<p class=hint>الموظف غير موجود في هذا الكشف.</p>';
 const e=empObj(s,emp)||{};
 const earn=[{k:'المرتب الأساسي',v:+r.base||0},{k:'بدلات',v:+r.allow||0},{k:'إضافي / أوفر تايم',v:+r.extra||0}].filter(x=>x.v>0);
 /* 0.36.83: كل بنود الخصم بسطرها — القسيمة لازم تقفل بالقرش */
 const deds=[{k:'خصم غياب',v:+r.absDed||0},{k:'خصم تأخير',v:+r.lateDed||0},{k:'تأمينات/جزاءات',v:+r.ded||0},
  {k:'سلفة (قسط شهري)',v:+r.advDed||0},{k:'خصم إضافي',v:+r.other||0}].filter(x=>x.v>0);
 const _g=r2(earn.reduce((t,x)=>t+x.v,0)),_d=r2(deds.reduce((t,x)=>t+x.v,0)),_n=payNet(r);
 if(Math.abs(r2(_g-_d-_n))>0.005)return '<div class=crumb><a href="#" onclick="go(\'payroll\');return false">← المرتبات</a></div>'
  +'<div class=panel style="border-color:#B42318"><b style="color:#B42318">⚠ القسيمة مش متوازنة — مش هتتطبع</b>'
  +'<p class=hint style="color:#B42318">المستحقات '+num(_g)+' − الخصومات '+num(_d)+' = '+num(r2(_g-_d))+' ج، لكن الصافي في الكشف '+num(_n)+' ج (فرق '+num(r2(_g-_d-_n))+' ج). راجع بنود الخصم قبل الطباعة.</p></div>';
 const rows=earn.map(x=>[x.k,{html:num(x.v)}]).concat(deds.map(x=>[{html:'<span class=over>'+esc(x.k)+'</span>'},{html:'<span class=over>'+num(x.v)+'</span>'}]));
 return '<div class=crumb><a href="#" onclick="go(\'payroll\');return false">← المرتبات</a></div>'
 +PRINT.doc({title:'قسيمة راتب',sub:'كشف رواتب شهر '+monName(p.month),
   meta:['الموظف : <b>'+esc(r.name)+'</b>','الوظيفة : '+esc(e.job||'—'),'القسم : '+esc(e.dept?deptName(s,e.dept):'—'),'التاريخ : '+fdate(p.date)],
   body:PRINT.tbl([{t:'البيان',w:'60%'},{t:'المبلغ (ج)'}],rows),
   totals:[{k:'إجمالي المستحقات',v:_g},
     {k:'إجمالي الخصومات',v:_d},
     {k:'الصافي المستحق',v:_n,grand:true}],
   signs:['توقيع الموظف','المحاسب','المدير']})
 +PRINT.bar('payroll')}
function VRepPay(){const s=store();
 const pays=(s.payrolls||[]).slice().sort((a,b)=>String(a.month).localeCompare(String(b.month)));
 const totAll=r2(pays.reduce((t,p)=>t+payTot(p),0));
 const advAll=r2(pays.reduce((t,p)=>t+payAdvTot(p),0));
 const dedAll=r2(pays.reduce((t,p)=>t+(p.rows||[]).reduce((x,r)=>x+payDed(r),0),0));
 const rows=pays.map(p=>[monName(p.month),(p.rows||[]).length,num(payAdvTot(p)),
   num(r2((p.rows||[]).reduce((t,r)=>t+payDed(r),0))),{html:'<b>'+num(payTot(p))+'</b>'},p.lock?'معتمد':'مفتوح']);
 const byEmp={};(pays.forEach(p=>(p.rows||[]).forEach(r=>{const k=+r.emp;
   if(!byEmp[k])byEmp[k]={name:r.name,n:0,net:0};byEmp[k].n++;byEmp[k].net=r2(byEmp[k].net+payNet(r))})));
 const empRows=Object.values(byEmp).sort((a,b)=>b.net-a.net)
   .map(x=>[x.name,x.n,{html:'<b>'+num(x.net)+'</b>'}]);
 return '<div class=crumb><a href="#" onclick="go(\'reports\');return false">← التقارير</a></div>'
 +PRINT.doc({title:'تقرير المرتبات',sub:'من '+monName(pays.length?pays[0].month:MONTH())+' إلى '+monName(pays.length?pays[pays.length-1].month:MONTH()),
   meta:['عدد كشوف الرواتب : '+pays.length,'الموظفين : '+Object.keys(byEmp).length],
   body:(pays.length?PRINT.tbl([{t:'الشهر'},{t:'موظفين',w:'12%'},{t:'سلف'},{t:'خصومات'},{t:'الصافي'},{t:'الحالة',w:'12%'}],rows)
     +'<div class=doc-sub style="margin-top:14px">إجمالي كل موظف</div>'
     +PRINT.tbl([{t:'الموظف',w:'60%'},{t:'كشوف الرواتب',w:'14%'},{t:'إجمالي الصافي'}],empRows):'<p class=hint>لا توجد كشوف الرواتب غير معتمدة.</p>'),
   totals:[{k:'إجمالي السلف المخصومة',v:advAll},{k:'إجمالي الخصومات',v:dedAll},{k:'إجمالي المرتبات',v:totAll,grand:true}]})
 +PRINT.bar('reports')}

/* ===== المرحلة الرابعة: مصاريف أوتوماتيك، نسخة احتياطية، تقارير المخزن والموردين ===== */
const BKAT='nahhas.backup.at';
const bkLast=()=>+(localStorage.getItem(BKAT)||0);
const expAuto=(s,kind,ref)=>(s.expenses||[]).find(e=>e.src===kind&&+e.ref===+ref);
const expCatByName=(s,n)=>{const c=(s.expCats||[]).find(x=>x.name===n);return c?c.id:0};
const ccByName=(s,n)=>{const c=(s.costCenters||[]).find(x=>x.name===n);return c?c.id:0};
function expAutoCat(s,kind){if(kind==='payroll')return {cat:expCatByName(s,'مرتبات وأجور'),cc:ccByName(s,'الإدارة')};
 if(kind==='po'||kind==='supplierPay')return {cat:expCatByName(s,'مستلزمات طبية'),cc:ccByName(s,'المشتريات والمخازن')};
 return {cat:0,cc:0}}
function expSet(s,kind,ref,amt,text,date){
 const _g=assertDayOpen(s,date,'مصروف');if(!_g.ok)return null;date=_g.date;
 const ex=expAuto(s,kind,ref);
 if(ex){ex.amt=r2(+amt||0);ex.t=text;if(date)ex.date=date;return ex}
 const ac=expAutoCat(s,kind);
 const e={id:nid(s,'expenses'),date:date||TODAY(),at:NOWT(),t:text,amt:r2(+amt||0),src:kind,ref:+ref,
  cat:ac.cat,cc:ac.cc,by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.expenses.push(e);return e}

/* ---------- نسخة احتياطية مشفّرة (0.36.83) ---------- */
const BKK='nahhas.bkkey', BKC='nahhas.bkcode', BKP='nahhas.bkpass', BKW='nahhas.bkwrap';
const BKMINPASS=8, BKITER=150000, BKABC='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const bkHasCrypto=()=>!!(window.crypto&&crypto.subtle&&crypto.getRandomValues);
const bkB64=buf=>{const b=new Uint8Array(buf);let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s)};
const bkUnb64=s=>{const bin=atob(s);const b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b};
function bkEnc(bytes){let bits=0,val=0,out='';const a=new Uint8Array(bytes);
 for(let i=0;i<a.length;i++){val=(val<<8)|a[i];bits+=8;while(bits>=5){out+=BKABC[(val>>>(bits-5))&31];bits-=5}}
 if(bits>0)out+=BKABC[(val<<(5-bits))&31];return out}
function bkDec(str){const s=String(str||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
 let bits=0,val=0;const out=[];
 for(const ch of s){const i=BKABC.indexOf(ch);if(i<0)return null;val=((val<<5)|i)>>>0;bits+=5;
  if(bits>=8){out.push((val>>>(bits-8))&255);bits-=8}}
 return out.length?new Uint8Array(out):null}
const bkFmt=c=>String(c||'').replace(/(.{5})(?=.)/g,'$1-');
const bkSetUp=()=>!!localStorage.getItem(BKK);
/* 0.36.107: مفتاح الجهاز بيتعمل لوحده أول مرة — مفيش باسورد على المستخدم، والاسترجاع بيمشي لوحده */
function bkAutoKey(){let k=bkKeyLocal();if(k)return k;
 k=crypto.getRandomValues(new Uint8Array(32));   /* AES-256 */
 localStorage.setItem(BKK,bkB64(k));
 try{if(!localStorage.getItem(BKC))localStorage.setItem(BKC,bkEnc(k))}catch(e){}
 return k}
const bkKeyLocal=()=>{const k=localStorage.getItem(BKK);if(!k)return null;try{const b=bkUnb64(k);return b&&b.length?b:null}catch(e){return null}};
async function bkPwBits(pass,salt,iter){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pass)),'PBKDF2',false,['deriveBits']);
 return crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:+iter||BKITER,hash:'SHA-256'},km,256)}
async function bkPwKey(pass,salt,iter,usage){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(pass)),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:+iter||BKITER,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,usage)}
async function bkSetPass(pass){const salt=crypto.getRandomValues(new Uint8Array(16));
 const bits=await bkPwBits(pass,salt,BKITER);
 localStorage.setItem(BKP,JSON.stringify({salt:bkB64(salt),iter:BKITER,h:bkB64(bits)}));
 const key=bkKeyLocal(); if(key){const w=await bkPwWrap(key,pass); localStorage.setItem(BKW,JSON.stringify(w))}}
async function bkPwWrap(key,pass){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const kek=await bkPwKey(pass,salt,BKITER,['encrypt']);
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},kek,key);
 return {salt:bkB64(salt),iter:BKITER,iv:bkB64(iv),ct:bkB64(ct)}}
async function bkPwUnwrap(w,pass){try{const kek=await bkPwKey(pass,bkUnb64(w.salt),+w.iter||BKITER,['decrypt']);
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bkUnb64(w.iv)},kek,bkUnb64(w.ct));
  const k=new Uint8Array(buf);return k.length?k:null}catch(e){return null}}
async function bkCheckPass(pass){let o=null;try{o=JSON.parse(localStorage.getItem(BKP)||'null')}catch(e){}
 if(!o)return true;
 const bits=await bkPwBits(pass,bkUnb64(o.salt),+o.iter||BKITER);
 return bkB64(bits)===o.h}
function promptPass(title){return new Promise(res=>{const d=document.createElement('div');d.className='p2wrap';
  d.innerHTML='<div class=p2box><h4>'+esc(title)+'</h4><input id=p2in type=password value="" dir=ltr autocomplete=new-password><div class=fbtns><button class=add id=p2ok>موافق</button><button class="add sm grey" id=p2no>إلغاء</button></div></div>';
  document.body.appendChild(d);
  const inp=d.querySelector('#p2in');inp.focus();
  d.querySelector('#p2ok').onclick=()=>{const x=inp.value;d.remove();res(x)};
  d.querySelector('#p2no').onclick=()=>{d.remove();res(null)};
  inp.onkeydown=e=>{if(e.key==='Enter'){const x=inp.value;d.remove();res(x)}}})}
window.promptPass=promptPass;
const bkStamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');
 return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())};
function bkSave(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();
 setTimeout(()=>{try{URL.revokeObjectURL(a.href);a.remove()}catch(e){}},2500)}
async function bkUnseal(p){
 if(!bkHasCrypto()){warn('فتح النسخة المشفّرة محتاج البرنامج يفتح من https أو localhost أو من نسخة الديسكتوب.','النسخة المشفّرة');return null}
 let raw=null;const lk=bkKeyLocal();if(lk)raw=await bkDecrypt(lk,p);
 if(!raw){
  const inp=await prompt2('النسخة دي مشفّرة. اكتب كود الاسترجاع أو كلمة سر البرنامج.','');
  if(inp===null)return null;
  const t=String(inp).trim(),asCode=bkDec(t);
  if(asCode&&asCode.length>=16)raw=await bkDecrypt(asCode.length>32?asCode.slice(0,32):asCode,p);
  if(!raw&&p.pw){const k2=await bkPwUnwrap(p.pw,t);if(k2)raw=await bkDecrypt(k2,p)}
  if(!raw&&asCode&&asCode.length)raw=await bkDecrypt(asCode,p);
 }
 if(!raw){warn('الكود أو الكلمة غلط، أو الملف تالف. مفيش أي حاجة اتغيرت في البيانات.','النسخة المشفّرة');return null}
 return raw}
window.bkUnseal=bkUnseal;
const bkImpKey=(bytes,usage)=>crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,usage);
/* 0.36.110: ضغط gzip قبل التشفير على الويب (لو المتصفح بيدعمه) وفك الضغط وقت الاسترجاع */
async function bkGzBytes(bytes){
 try{if(!window.CompressionStream)return null;
  const cs=new CompressionStream('gzip');
  const w=cs.writable.getWriter();w.write(bytes);w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer())}catch(e){return null}}
async function bkUnGzBytes(bytes){
 try{if(!window.DecompressionStream)return bytes;
  const ds=new DecompressionStream('gzip');
  const w=ds.writable.getWriter();w.write(bytes);w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer())}catch(e){return bytes}}
async function bkDecrypt(rawKey,p){try{
 const key=await bkImpKey(rawKey,['decrypt']);
 const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bkUnb64(p.iv)},key,bkUnb64(p.ct));
 let bytes=new Uint8Array(buf);
 if(p.gz)bytes=await bkUnGzBytes(bytes);
 return JSON.parse(new TextDecoder().decode(bytes))}catch(e){return null}}
/* إعداد مرة واحدة: كلمة سر البرنامج + مفتاح عشوائي + كود الاسترجاع */
window.bkSetup=async()=>{
 if(!bkHasCrypto())return warn('التشفير محتاج البرنامج يفتح من https أو localhost أو من نسخة الديسكتوب.','النسخة المشفّرة');
 const p1=await promptPass('كلمة سر البرنامج ('+BKMINPASS+' حروف على الأقل). هتتكتب مرة واحدة بس، والبرنامج يحفظ المشتق منها.');
 if(p1===null)return;
 if(String(p1).length<BKMINPASS)return warn('الكلمة قصيرة: لازم '+BKMINPASS+' حروف على الأقل.','النسخة المشفّرة');
 const p2=await promptPass('اكتب الكلمة تاني للتأكيد');
 if(p2===null)return;
 if(String(p2)!==String(p1))return warn('الكلمتين مش زي بعض — مفيش حاجة اتظبطت.','النسخة المشفّرة');
 const key=crypto.getRandomValues(new Uint8Array(16));
 localStorage.setItem(BKK,bkB64(key));
 const code=bkEnc(key);localStorage.setItem(BKC,code);
 await bkSetPass(p1);
 const w=await bkPwWrap(key,p1);localStorage.setItem(BKW,JSON.stringify(w));
 render();
 return warn('كود الاسترجاع بتاعك (اكتبه على ورق واحفظه بره الجهاز):\n\n'+bkFmt(code)+'\n\nالكود ده بديل كلمة السر في فتح أي نسخة احتياطية على أي جهاز. لو الجهاز باظ والكود ضاع، النسخ ما تتفتحش.','كود الاسترجاع')};
window.bkShowCode=async()=>{
 if(!bkSetUp())return warn('لسه مفيش إعداد للنسخة المشفّرة.','النسخة المشفّرة');
 const pw=await promptPass('كلمة سر البرنامج');
 if(pw===null)return;
 if(!(await bkCheckPass(pw)))return warn('كلمة السر غلط.','النسخة المشفّرة');
 const code=localStorage.getItem(BKC)||bkEnc(bkKeyLocal());
 return warn('كود الاسترجاع:\n\n'+bkFmt(code),'كود الاسترجاع')};
window.bkChangePass=async()=>{
 if(!bkSetUp())return warn('لسه مفيش إعداد للنسخة المشفّرة.','النسخة المشفّرة');
 const old=await promptPass('كلمة السر الحالية');
 if(old===null)return;
 if(!(await bkCheckPass(old)))return warn('كلمة السر الحالية غلط.','النسخة المشفّرة');
 const p1=await promptPass('كلمة السر الجديدة ('+BKMINPASS+' حروف على الأقل)');
 if(p1===null)return;
 if(String(p1).length<BKMINPASS)return warn('الكلمة قصيرة: لازم '+BKMINPASS+' حروف على الأقل.','النسخة المشفّرة');
 const p2=await promptPass('اكتب الكلمة الجديدة تاني');
 if(p2===null)return;
 if(String(p2)!==String(p1))return warn('الكلمتين مش زي بعض — مفيش حاجة اتغيرت.','النسخة المشفّرة');
 await bkSetPass(p1);render();toast('اتغيرت كلمة السر ✅')};
/* التصدير: تلقائي بمفتاح الجهاز، من غير أي سؤال */
window.backupNow=async()=>{
 if(!bkHasCrypto())return warn('التشفير محتاج البرنامج يفتح من https أو localhost أو من نسخة الديسكتوب. النسخة غير المشفّرة اتلغت لحماية بيانات المرضى.','النسخة المشفّرة');
 const rawKey=bkAutoKey();
 if(!rawKey)return warn('مفتاح التشفير مش موجود على الجهاز.','النسخة المشفّرة');
 const key=await bkImpKey(rawKey,['encrypt']);
 const s=store(),u=localStorage.getItem('nahhas.users')||'';
 let users=null;try{users=u?JSON.parse(u):null}catch(e){}
 const payload={app:'el-nahas-hmis',ver:APP_VER,at:new Date().toISOString(),data:s,users};
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const raw=new TextEncoder().encode(JSON.stringify(payload));
 const gz=await bkGzBytes(raw);
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,gz||raw);
 const head={app:'el-nahas-hmis',enc:'AES-GCM',iv:bkB64(iv),ver:APP_VER,at:payload.at,ct:bkB64(ct)};
 if(gz)head.gz=1;
 let w=null;try{w=JSON.parse(localStorage.getItem(BKW)||'null')}catch(e){}
 if(w)head.pw=w;
 const name='nahhas-backup-'+bkStamp()+'.nhbak';
 bkSave(new Blob([JSON.stringify(head)],{type:'application/octet-stream'}),name);
 localStorage.setItem(BKAT,String(Date.now()));
 toast('اتنزلت نسخة مشفّرة: '+name);render()};
/* الاسترجاع: مفتاح الجهاز تلقائي، أو كود الاسترجاع، أو كلمة السر */
window.backupRestore=async ev=>{
 const f=ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;
 const clear=()=>{try{ev.target.value=''}catch(e){}};
 /* 0.36.107: نسخة السيرفر — الملف بيترفع للسيرفر ويفكه بمفتاحه، من غير أي باسورد */
 if(window.NH&&NH.restoreUpload){
  let buf=null;try{buf=await f.arrayBuffer()}catch(e){}
  if(!buf){clear();return warn('مش عارف أقرأ الملف','النسخة')}
  const go2=async key=>{
   try{const r=await NH.restoreUpload(buf,key);clear();toast('تم الاسترجاع — نسخة البيانات '+(r.version||''));
     setTimeout(()=>{try{location.reload()}catch(e){}},1200);return true}
   catch(e){
    if(e.needKey&&!key){
      const ok=await ask('النسخة دي مشفرة ومفتاح السيرفر مش بيفتحها (يعني جاية من جهاز/تنصيب تاني).\n\nعندك مفتاح استرجاع؟','فتح النسخة','عندي مفتاح');
      if(!ok){clear();return true}
      const k=await prompt2('الصق مفتاح الاسترجاع (اللي اتحفظ في صفحة GAMA)','');
      if(k===null){clear();return true}
      return await go2(String(k).trim());
    }
    clear();warn((e&&e.message)||'الاسترجاع ماحصلش','النسخة');return true;
   }};
  return await go2('');
 }
 let p=null;try{p=JSON.parse(await f.text())}catch(e){}
 if(!p||typeof p!=='object'){clear();return warn('هذا الملف ليس نسخة من البرنامج','النسخة')}
 if(p.enc==='AES-GCM'){
  const u=await bkUnseal(p);if(!u){clear();return}
  p=u;
 }else{
  const okp=await ask('ملف النسخة الاحتياطية ده **مش مشفّر** — أي حد يلاقيه (فلاشة/إيميل) يقدر يقرا بيانات المرضى.\n\n(ده عن ملف النسخة بس. قاعدة البيانات على جهاز السيرفر nahhas.db مش مشفّرة في كل الإصدارات — التشفير بيتظبط على ملفات النسخ.)\n\nهرجعها زي ما هي، وبعد كده اعمل نسخة مشفّرة.','ملف النسخة غير مشفّر','كمّل');
  if(!okp){clear();return}
 }
 if(!p.data||!Array.isArray(p.data.patients)){clear();return warn('هذا الملف ليس نسخة من البرنامج','النسخة')}
 const d=p.data,cnt=(d.patients||[]).length+' مريض · '+(d.invoices||[]).length+' فاتورة · '+(d.items||[]).length+' صنف · '+(d.moves||[]).length+' حركة مخزن';
 const sz=(f.size>=1048576?Math.round(f.size/1048576*10)/10+' م.ب':Math.round(f.size/1024)+' ك.ب');
 const when=(p.at?new Date(p.at).toLocaleString('ar-EG'):'—');
 const ok=await ask('النسخة: '+String(p.ver||'؟')+'\nتاريخ النسخة: '+when+'\nحجم الملف: '+sz+'\nالمحتوى: '+cnt+'\n\nكل البيانات اللي على الجهاز دلوقتي هتتبدل بالنسخة دي. تأكد إنك متأكد.','استرجاع نسخة؟','أيوه، استرجع');
 clear();
 if(!ok)return;
 localStorage.setItem('nahhas.v1',JSON.stringify(d));
 if(p.users&&Array.isArray(p.users.users))localStorage.setItem('nahhas.users',JSON.stringify(p.users));
 localStorage.setItem(BKAT,String(Date.now()));
 save(store());toast('اترجعت النسخة ✅');render()};
function VBkup(){const at=bkLast();
 const _ld=at?new Date(at):null;
 const when=at?(fdate(_ld.getFullYear()+'-'+String(_ld.getMonth()+1).padStart(2,'0')+'-'+String(_ld.getDate()).padStart(2,'0'))+' · '+_ld.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})):'لا توجد نسخة احتياطية';
 const up=bkSetUp();
 return '<h3>💾 نسخة احتياطية مشفّرة</h3><div class=panel>'
 +'<p class=hint>كل نسخة بتطلع من البرنامج مشفّرة AES-GCM بمفتاح الجهاز، من غير ما تكتب أي حاجة. النسخة تضم كل شيء: المرضى والفواتير والمخزون والمشتريات والموظفين والمرتبات والمستخدمين.</p>'
 +'<p class=hint>حالة الإعداد: <b>'+(up?'مظبوط ✅ — كلمة سر البرنامج وكود الاسترجاع متسجلين':'لسه ما اتعملش ⚠ — اعمل الإعداد مرة واحدة الأول')+'</b></p>'
 +'<p class=hint>آخر نسخة: <b>'+when+'</b></p>'
 +'<div class=fbtns">'+(up?'<button class="add grey" onclick="bkSetup()">إعادة الإعداد</button>':'<button class="add" onclick="bkSetup()">⚙ إعداد النسخة المشفّرة</button>')
 +'<button class="add" onclick="backupNow()">⬇ نزّل نسخة</button>'
 +'<label class="add grey" style="cursor:pointer;display:inline-block">⬆ رجّع من نسخة<input type=file accept=".nhbak,.json,application/json,application/octet-stream" onchange="backupRestore(event)" style="display:none"></label></div>'
 +'<div class="fbtns" style="margin-top:6px">'+(up?'<button class="add sm grey" onclick="bkShowCode()">اعرض كود الاسترجاع</button><button class="add sm grey" onclick="bkChangePass()">غيّر كلمة السر</button>':'')+'</div>'
 +'<p class=hint>«رجّع من نسخة» بيبدّل كل البيانات الحالية — خذ نسخة أولًا إن لم تكن متأكدًا. لو الكود أو الكلمة ضاعوا، النسخة المشفّرة ما تتفتحش، وده مقصود.</p>'
 +'<p class=hint>التشفير بيحمي الملف نفسه (الفلاشة أو الإيميل) — مش بيحمي الجهاز من اللي قاعد عليه.</p>'
 +'<p class=hint><b>للدقة:</b> «قاعدة البيانات» اللي شغالة على جهاز السيرفر (ملف <span dir=ltr>data\\nahhas.db</span>) مش مشفّرة — حمايتها إن الجهاز نفسه مقفول ومحدش بيقعد عليه. اللي بيتشفّر هو «ملف النسخة الاحتياطية» اللي بتطلعه على فلاشة أو إيميل.</p></div>'}
function VTodayBackup(){const at=bkLast();
 if(at&&Date.now()-at<3*864e5)return '';
 const s=store();
 if(!(s.patients||[]).length&&!(s.invoices||[]).length)return '';
 return '<div class=panel style="border-color:#B7791F;background:rgba(183,121,31,.08)">'
 +'<b>⚠ لا توجد نسخة احتياطية حديثة</b>'
 +'<p class=hint>'+'آخر نسخة كانت يوم <b>'+(at?fdate(localDayISO(new Date(at))):'—')+'</b> — خد نسخة. لو الجهاز باظ من غير نسخة، مفيش طريقة ترجّع بيها البيانات.</p>'
 +'<div class=fbtns><button class="add sm" onclick="backupNow()">⬇ خد نسخة دلوقتي</button>'
 +'<button class="add sm grey" onclick="go(\'settings\')">افتح الإعدادات</button></div></div>'}

/* ---------- تقارير المخزن والموردين ---------- */
function repDeptUse(s,m){const rows={};
 (s.moves||[]).filter(x=>x.dept&&String(x.date).slice(0,7)===m).forEach(x=>{
  const k=+x.dept;rows[k]=rows[k]||{qty:0,val:0};
  rows[k].qty+=+x.qty||0;rows[k].val=r2(rows[k].val+(+x.qty||0)*(+(item(s,x.item)||{}).buy||0))});
 return rows}
function VRepStock(s,m){
 const rows=repDeptUse(s,m),keys=Object.keys(rows);
 let h='<div class=sec><h3>🏥 استهلاك الأقسام من المخزن — '+mname(m)+'</h3>';
 h+=keys.length?'<table class=ptbl><tr><th>القسم</th><th>الكمية</th><th>القيمة (بسعر الشراء)</th></tr>'
  +keys.map(k=>'<tr><td><b>'+esc(deptName(s,k)||'—')+'</b></td><td>'+num(rows[k].qty)+'</td><td>'+num(rows[k].val)+'</td></tr>').join('')
  +'<tr><td><b>الإجمالي</b></td><td><b>'+num(keys.reduce((t,k)=>t+rows[k].qty,0))+'</b></td><td><b>'+num(keys.reduce((t,k)=>t+rows[k].val,0))+' ج</b></td></tr></table>'
  :'<p class=hint>لا توجد صرف أقسام الشهر ده.</p>';
 h+='</div>';
 return h}
const poRecvsOf=(s,poId)=>(s.poRecvs||[]).filter(r=>+r.po===+poId);
const poRecvQty=(s,poId,itemId)=>r2(poRecvsOf(s,poId).reduce((t,r)=>t+((r.lines||[]).filter(l=>+l.item===+itemId).reduce((x,l)=>x+(+l.qty||0),0)),0));
function poRecvVal(s,o){const R=poRecvsOf(s,o.id);
 if(R.length)return r2(R.reduce((t,r)=>t+(+r.amount||0),0));
 return (o.status==='received')?poTotal(o):0}
const poRemainQty=(s,o,it)=>r2(Math.max(0,(+it.qty||0)-poRecvQty(s,o.id,it.item)));
function poOpenVal(s,o){return r2((o.items||[]).reduce((t,it)=>t+poRemainQty(s,o,it)*(+it.price||0),0))}
function supBal(s,id){
 const recv=(s.purchases||[]).filter(p=>+p.supplier===+id&&(p.status==='received'||p.status==='partial')).reduce((t,p)=>t+poRecvVal(s,p),0);
 const paid=(s.expenses||[]).filter(e=>e.src==='supplierPay'&&+e.ref===+id).reduce((t,e)=>t+(+e.amt||0),0);
 return {recv:r2(recv),paid:r2(paid),due:r2(Math.max(0,recv-paid)),adv:r2(Math.max(0,paid-recv))}}
function supObj(s,id){return (s.suppliers||[]).find(x=>x.id===+id)}
function supStmt(s,id){const x=supObj(s,id)||{};
 const open=r2(+x.open||0);
 const pos=(s.purchases||[]).filter(p=>+p.supplier===+id&&(p.status==='received'||p.status==='partial'))
   .sort((a,b)=>String(a.dateRecv||a.date).localeCompare(String(b.dateRecv||b.date))||a.id-b.id);
 const pays=(s.expenses||[]).filter(e=>e.src==='supplierPay'&&+e.ref===+id)
   .sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id);
 const recv=r2(pos.reduce((t,p)=>t+poRecvVal(s,p),0)),paid=r2(pays.reduce((t,e)=>t+(+e.amt||0),0));
 return {open,pos,pays,recv,paid,due:r2(open+recv-paid)}}
function VSup(id){const s=store(),x=supObj(s,id);
 if(!x)return '<p class=hint>المورد غير موجود. <a href="#" onclick="go(\'materials\');return false">رجوع</a></p>';
 const st=supStmt(s,id);
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>'
 +'<div class=panel><h3>🚚 '+esc(x.name)+'</h3>'
 +'<p class=hint>'+esc([x.contact,x.phone,x.address].filter(Boolean).join(' · ')||'لا توجد بيانات اتصال')+'</p>'
 +'<div class=cards><div class=card><small>مشتريات مستلمة</small><b>'+num(st.recv)+'</b></div>'
 +'<div class=card><small>المسدد</small><b>'+num(st.paid)+'</b></div>'
 +'<div class="card"><small>مستحق عليك</small><b'+(st.due>0?' class=over':'')+'>'+num(Math.max(0,st.due))+'</b>'
   +(st.paid>st.recv+0.009?'<div class=hint style="color:#0a7">دفعة مقدمة: '+num(r2(st.paid-st.recv))+' ج</div>':'')+'</div></div>'
 +'<div class=fbtns><button class="add sm" onclick="go(\'supstmt-'+x.id+'\')">'+ICO.printer+' كشف حساب</button>'
 +(st.due>0&&canAct('expense')?'<button class="add sm" onclick="supPayAsk('+x.id+')">💰 سداد</button>':'')
 +'<button class="add sm grey" onclick="go(\'sup-pays-'+x.id+'\')">🧾 سندات الصرف</button>'
 +'<button class="add sm grey" onclick="go(\'materials\')">رجوع</button></div></div>';
 if(canAct('supplierEdit')){
  h+='<div class=sec><h3>✏ بيانات المورد</h3><form class=fcard onsubmit="supSave(event,'+x.id+')">'
  +'<label>اسم المورد<input name=name value="'+esc(x.name||'')+'" required></label>'
  +'<label>مسؤول التواصل<input name=contact value="'+esc(x.contact||'')+'"></label>'
  +'<label>التليفون<input name=phone value="'+esc(x.phone||'')+'" dir=ltr></label>'
  +'<label>العنوان<input name=address value="'+esc(x.address||'')+'"></label>'
  +'<label>رصيد بداية التشغيل (علينا له) <input name=open type=number step=0.01 value="'+(+x.open||0)+'"></label>'
  +'<label>ملاحظات<textarea name=notes rows=2>'+esc(x.notes||'')+'</textarea></label>'
  +'<div class=fbtns><button class=add>حفظ البيانات</button>'
  +'<button class="add grey" type=button onclick="supDel('+x.id+')">حذف المورد</button></div></form></div>'}
 h+='<div class=sec><h3>📄 أوامر الشراء المستلمة ('+st.pos.length+')</h3>';
 h+=st.pos.length?'<table class=ptbl><tr><th>التاريخ</th><th>أمر شراء</th><th>فاتورة المورد</th><th>القيمة المستلمة</th></tr>'
  +st.pos.map(p=>'<tr><td>'+fdate(p.dateRecv||p.date)+'</td><td><a href="#" onclick="go(\'po-'+p.id+'\');return false">'+esc(p.no)+'</a></td>'
   +'<td>'+esc(p.invNo||'—')+'</td><td>'+num(poRecvVal(s,p))+'</td></tr>').join('')
  +'<tr><td colspan=3><b>الإجمالي</b></td><td><b>'+num(st.recv)+' ج</b></td></tr></table>'
  :'<p class=hint>لا توجد مشتريات مستلمة من المورد ده.</p>';
 h+='</div><div class=sec><h3>💵 المدفوعات ('+st.pays.length+')</h3>';
 h+=st.pays.length?'<table class=ptbl><tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th></tr>'
  +st.pays.map(e=>'<tr><td>'+fdate(e.date)+'</td><td>'+esc(e.t)+'</td><td>'+num(e.amt)+'</td></tr>').join('')
  +'<tr><td colspan=2><b>إجمالي المسدد</b></td><td><b>'+num(st.paid)+' ج</b></td></tr></table>'
  :'<p class=hint>لا توجد مدفوعات مسجلة.</p>';
 h+='</div>';
 return h}
function VSupStmt(id){const s=store(),x=supObj(s,id);
 if(!x)return '<p class=hint>المورد غير موجود.</p>';
 const st=supStmt(s,id);
 const pr=st.pos.map(p=>[fdate(p.dateRecv||p.date),p.no,p.invNo||'—',{html:num(poRecvVal(s,p))}]);
 const py=st.pays.map(e=>[fdate(e.date),e.t,{html:num(e.amt)}]);
 return '<div class=crumb><a href="#" onclick="go(\'sup-'+x.id+'\');return false">← المورد</a></div>'
 +PRINT.doc({title:'كشف حساب مورد',sub:x.name,
   meta:['التليفون : '+(x.phone||'—'),'العنوان : '+(x.address||'—'),'التاريخ : '+fdate(TODAY())],
   body:'<div class=doc-sub style="margin:8px 0 6px">المشتريات المستلمة</div>'
    +(pr.length?PRINT.tbl([{t:'التاريخ',w:'20%'},{t:'أمر الشراء',w:'22%'},{t:'فاتورة المورد',w:'24%'},{t:'القيمة (ج)'}],pr):'<p class=hint>لا توجد مشتريات.</p>')
    +'<div class=doc-sub style="margin:12px 0 6px">المدفوعات</div>'
    +(py.length?PRINT.tbl([{t:'التاريخ',w:'22%'},{t:'البيان',w:'56%'},{t:'المبلغ (ج)'}],py):'<p class=hint>لا توجد مدفوعات.</p>'),
   totals:[{k:'مشتريات مستلمة',v:st.recv},{k:'المسدد',v:st.paid}]
     .concat(st.open?[{k:'رصيد بداية التشغيل',v:st.open}]:[])
     .concat([{k:'الباقي علينا',v:st.due,grand:true}]),
   note:'الكشف بيشمل أوامر الشراء المستلمة والمدفوعات المسجلة فقط. أوامر الشراء المفتوحة أو الملغاة غير محسوبة.',
   signs:['المشتريات','الحسابات']})
 +PRINT.bar('sup-'+x.id)}
window.supSave=(e,id)=>{e.preventDefault();if(!canAct('supplierEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target)),s=store(),x=supObj(s,id);if(!x)return;
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم المورد','الاسم');
 x.name=name;x.contact=String(f.contact||'').trim();x.phone=String(f.phone||'').trim();
 x.address=String(f.address||'').trim();x.open=r2(f.open);x.notes=String(f.notes||'').trim();
 AUD('edit','مورد',x.id,'تعديل بيانات '+x.name);save(s);render();toast('اتحفظت بيانات المورد')};
/* ===== 0.36.83: سندات صرف الموردين · توزيع الدفعات · أعمار المديونيات ===== */
const METH={cash:'نقدي',transfer:'تحويل بنكي',cheque:'شيك'};
const methTxt=k=>METH[k]||'نقدي';
const pvNo=s=>{const n=(s.supPays||[]).reduce((m,v)=>Math.max(m,+(String(v.no||'').replace(/[^0-9]/g,''))||0),0)+1;return 'PV-'+String(n).padStart(4,'0')};
const poPaidAmt=(s,poId)=>r2((s.supPays||[]).reduce((t,v)=>t+((v.alloc||[]).filter(a=>+a.po===+poId).reduce((x,a)=>x+(+a.amt||0),0)),0));
const poRemain=(s,p)=>r2(Math.max(0,poRecvVal(s,p)-poPaidAmt(s,p.id)));
const supPayList=(s,id)=>(s.supPays||[]).filter(v=>id==null||+v.supplier===+id).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
const supPayObj=(s,id)=>(s.supPays||[]).find(v=>v.id===+id);
const openPOs=(s,id)=>(s.purchases||[]).filter(p=>+p.supplier===+id&&(p.status==='received'||p.status==='partial')&&poRemain(s,p)>0)
 .sort((a,b)=>String(a.dateRecv||a.date).localeCompare(String(b.dateRecv||b.date))||a.id-b.id);
function VPaySup(id){const s=store(),x=supObj(s,id);
 if(!x)return '<p class=hint>المورد غير موجود.</p>';
 const b=supBal(s,id),ops=openPOs(s,id);
 let h='<div class=crumb><a href="#" onclick="go(\'sup-'+x.id+'\');return false">← '+esc(x.name)+'</a></div>';
 h+='<div class=panel><h3>💸 سداد لمورد — '+esc(x.name)+'</h3>'
  +'<p class=hint>الباقي للمورد: <b>'+num(b.due)+' ج</b>'+(b.adv>0?' · دفعة مقدمة سابقة: '+num(b.adv)+' ج':'')+'</p>'
  +'<form onsubmit="supPaySave(event,'+x.id+')">'
  +'<div class=inl><label class=fl>المبلغ (ج)<input name=amt type=number min=0.01 step=0.01 required></label>'
  +'<label class=fl>طريقة الدفع<select name=method><option value=cash>نقدي</option><option value=transfer>تحويل بنكي</option><option value=cheque>شيك</option></select></label>'
  +'<label class=fl>رقم الشيك / مرجع التحويل<input name=chk placeholder="—"></label></div>'
  +'<label class=fl>البيان<input name=note placeholder="سداد دفعة من الحساب"></label>';
 if(ops.length){
  h+='<div class=sec><h3>توزيع الدفعة على أوامر الشراء</h3><table class=ptbl><tr><th>أمر الشراء</th><th>الاستلام</th><th>المستلم</th><th>مدفوع</th><th>الباقي</th><th>توزيع</th></tr>'
   +ops.map(p=>'<tr><td>'+esc(p.no||p.id)+'</td><td>'+fdate(p.dateRecv||p.date)+'</td><td>'+num(poRecvVal(s,p))+'</td>'
    +'<td>'+num(poPaidAmt(s,p.id))+'</td><td><b>'+num(poRemain(s,p))+'</b></td>'
    +'<td><input name="al_'+p.id+'" type=number min=0 step=0.01 placeholder="0" style="max-width:110px"></td></tr>').join('')+'</table>'
   +'<p class=hint>سيب الخانات فاضية لو الدفعة على الحساب. أي جزء مش موزّع بيتسجل «دفعة مقدمة للموردين».</p></div>';
 }else h+='<p class=hint>مفيش أوامر شراء مستلمة ومفتوحة للمورد — الدفعة هتتسجل على الحساب.</p>';
 h+='<div class=fbtns"><button class=add>💾 سجّل السداد واطبع السند</button> <button type=button class="add sm grey" onclick="go(\'sup-'+x.id+'\')">رجوع</button></div></form></div>';
 return h}
window.supPaySave=async(e,id)=>{e.preventDefault();
 const s=store(),x=supObj(s,id);if(!x)return;
 if(!Array.isArray(s.supPays))s.supPays=[];
 const f=Object.fromEntries(new FormData(e.target));
 const amt=r2(+f.amt||0);if(!(amt>0))return warn('أدخل مبلغ صح','السداد');
 const _dg=assertDayOpen(s,TODAY(),'سداد مورد');if(!_dg.ok)return;
 const alloc=[];let sum=0;
 openPOs(s,id).forEach(p=>{const v=r2(+f['al_'+p.id]||0);if(v>0){alloc.push({po:p.id,amt:v});sum=r2(sum+v)}});
 if(sum>amt+0.01)return warn('مجموع التوزيع ('+num(sum)+' ج) أكبر من المبلغ المدفوع ('+num(amt)+' ج)','التوزيع');
 for(const a of alloc){const p=(s.purchases||[]).find(y=>y.id===+a.po);
  if(p&&a.amt>poRemain(s,p)+0.01)return warn('التوزيع على أمر '+(p.no||p.id)+' أكبر من الباقي ('+num(poRemain(s,p))+' ج)','التوزيع')}
 const b=supBal(s,id),rest=r2(amt-sum),dueNow=r2(Math.max(0,b.due));
 if(rest>dueNow+0.01){
  if(!(await ask('الباقي للمورد '+num(dueNow)+' ج، والجزء غير الموزّع '+num(rest)+' ج. الزيادة هتتسجل «دفعة مقدمة للموردين» (أصل في الميزانية).','المبلغ أكبر من الباقي','سجّل الزيادة دفعة مقدمة')))return}
 const ac=expAutoCat(s,'supplierPay'),expId=nid(s,'expenses');
 const adv=r2(Math.max(0,amt-dueNow));
 const exp={id:expId,date:_dg.date,at:NOWT(),t:'سداد لمورد — '+x.name,amt:amt,src:'supplierPay',ref:id,
  adv:adv>0.01?adv:0,cat:ac.cat,cc:ac.cc,by:(curUser()||{}).name||''};
 s.expenses.push(exp);
 const v={id:nid(s,'supPays'),no:pvNo(s),date:_dg.date,at:NOWT(),supplier:id,amt:amt,alloc:alloc,
  adv:adv>0.01?adv:0,method:String(f.method||'cash'),chk:String(f.chk||'').trim(),note:String(f.note||'').trim(),
  expId:expId,by:(curUser()||{}).name||''};
 s.supPays.push(v);
 AUD('add','سند صرف',v.id,v.no+' — '+x.name+' — '+num(amt)+' ج'+(alloc.length?' · موزّع على '+alloc.length+' أمر':''));
 save(s);go('pv-'+v.id);toast('اتسجل السداد '+v.no)};
function pvBody(s,v){const al=(v.alloc||[]).map(a=>{const p=(s.purchases||[]).find(y=>y.id===+a.po)||{};
  return [esc(p.no||a.po),fdate(p.dateRecv||p.date),{html:num(a.amt)}]});
 return (al.length?PRINT.tbl(['أمر الشراء','تاريخ الاستلام','المبلغ الموزع (ج)'],al)
   :'<div class=inv-note>دفعة على الحساب — غير موزّعة على أوامر شراء.</div>')
  +'<div class="inv-line" style="margin-top:10px"><div><b>المبلغ كتابةً:</b> '+esc(tafqeet(v.amt))+'</div></div>'}
function VPv(id){const s=store(),v=supPayObj(s,id);
 if(!v)return '<p class=hint>السند غير موجود.</p>';
 const x=supObj(s,v.supplier)||{};
 const meta=['رقم السند : '+esc(v.no),'التاريخ : '+fdate(v.date),'طريقة الدفع : '+methTxt(v.method)];
 if(v.chk)meta.push('شيك / مرجع : '+esc(v.chk));
 if(v.note)meta.push('البيان : '+esc(v.note));
 return '<div class="crumb noprint"><a href="#" onclick="go(\'sup-'+v.supplier+'\');return false">← '+esc(x.name||'المورد')+'</a></div>'
  +PRINT.doc({title:'سند صرف — إيصال دفع مورد',sub:x.name||'',
   meta:meta,body:pvBody(s,v),
   totals:[{k:'المبلغ المدفوع',v:v.amt,grand:true}].concat(v.adv>0?[{k:'منها دفعة مقدمة',v:v.adv}]:[]),
   signs:['المستلم','أمين الخزينة','المدير'],
   note:'السند مستند صرف معتمد — أي تصحيح يكون بسند جديد.'})
  +PRINT.bar('sup-'+v.supplier)}
function VSupPays(id){const s=store(),L=supPayList(s,id==null?null:id);
 const x=id!=null?supObj(s,id):null;
 const tot=r2(L.reduce((t,v)=>t+(+v.amt||0),0));
 let h='<div class=crumb><a href="#" onclick="go(\''+(x?'sup-'+x.id:'materials')+'\');return false">← '+(x?esc(x.name):'المشتريات')+'</a></div>'
  +'<div class=mtop><h3>🧾 سجل سندات الصرف'+(x?' — '+esc(x.name):'')+' ('+L.length+')</h3>'
  +'<button class="add sm grey" onclick="printSupPays('+(id==null?'null':id)+')">'+ICO.printer+' طباعة السجل</button></div>';
 h+='<div class=cards><div class=card><small>عدد السندات</small><b>'+L.length+'</b></div>'
  +'<div class=card><small>إجمالي المدفوع</small><b>'+num(tot)+'</b></div></div>';
 h+=L.length?'<table class=ptbl><tr><th>السند</th><th>التاريخ</th><th>المورد</th><th>المبلغ</th><th>طريقة الدفع</th><th>موزّع</th><th></th></tr>'
  +L.map(v=>'<tr><td><b dir=ltr>'+esc(v.no)+'</b></td><td>'+fdate(v.date)+'</td><td>'+esc((supObj(s,v.supplier)||{}).name||'—')+'</td>'
   +'<td><b>'+num(v.amt)+'</b></td><td>'+methTxt(v.method)+(v.chk?' <small class=hint>'+esc(v.chk)+'</small>':'')+'</td>'
   +'<td>'+((v.alloc||[]).length?v.alloc.length+' أمر':'—')+'</td>'
   +'<td><button class="add sm grey" onclick="go(\'pv-'+v.id+'\')">عرض / طباعة</button></td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد سندات صرف بعد.</p>';
 return h}
function supAgeRows(s){const t=TODAY(),out=[];
 (s.suppliers||[]).forEach(x=>{
  const rows=(s.purchases||[]).filter(p=>+p.supplier===+x.id&&(p.status==='received'||p.status==='partial'));
  const b={d0:0,d30:0,d60:0,d90:0,d90p:0};
  rows.forEach(p=>{const rem=poRemain(s,p);if(rem<=0)return;
   const dd=dayDiff(t,p.dateRecv||p.date);
   if(!(dd>0))b.d0=r2(b.d0+rem);else if(dd<=30)b.d30=r2(b.d30+rem);else if(dd<=60)b.d60=r2(b.d60+rem);
   else if(dd<=90)b.d90=r2(b.d90+rem);else b.d90p=r2(b.d90p+rem)});
  const tot=r2(b.d0+b.d30+b.d60+b.d90+b.d90p);
  if(tot>0||supBal(s,x.id).adv>0)out.push({x:x,b:b,tot:tot,adv:supBal(s,x.id).adv})});
 return out}
function VRepSupAge(s){const rows=supAgeRows(s);
 const T=k=>r2(rows.reduce((t,r)=>t+r.b[k],0));
 let h='<div class=sec><h3>📊 أعمار مديونيات الموردين</h3>'
  +'<div class="fbtns noprint"><button class="add sm grey" onclick="printSupAge()">'+ICO.printer+' طباعة A4</button></div>';
 if(!rows.length)return h+'<p class=hint>لا توجد مديونيات مستحقة للموردين.</p></div>';
 h+='<table class=ptbl><tr><th>المورد</th><th>غير مستحق</th><th>١–٣٠</th><th>٣١–٦٠</th><th>٦١–٩٠</th><th>أكثر من ٩٠</th><th>الإجمالي</th></tr>'
  +rows.map(r=>'<tr><td><b>'+esc(r.x.name)+'</b>'+(r.adv>0?'<div class=hint style="color:#0a7">دفعة مقدمة '+num(r.adv)+'</div>':'')+'</td>'
   +'<td>'+num(r.b.d0)+'</td><td>'+num(r.b.d30)+'</td><td>'+num(r.b.d60)+'</td><td>'+num(r.b.d90)+'</td><td'+(r.b.d90p>0?' class=over':'')+'>'+num(r.b.d90p)+'</td><td><b>'+num(r.tot)+'</b></td></tr>').join('')
  +'<tr><td><b>الإجمالي</b></td><td><b>'+num(T('d0'))+'</b></td><td><b>'+num(T('d30'))+'</b></td><td><b>'+num(T('d60'))+'</b></td><td><b>'+num(T('d90'))+'</b></td><td><b>'+num(T('d90p'))+'</b></td><td><b>'+num(r2(T('d0')+T('d30')+T('d60')+T('d90')+T('d90p')))+'</b></td></tr></table>'
  +'<p class=hint>الأعمار محسوبة من تاريخ استلام أمر الشراء (أو تاريخ فاتورة المورد لو مسجل) على الباقي غير المدفوع لكل أمر.</p></div>';
 return h}
window.printSupAge=()=>{const s=store(),rows=supAgeRows(s);
 const T=k=>r2(rows.reduce((t,r)=>t+r.b[k],0));
 const rws=rows.map(r=>[esc(r.x.name),{html:num(r.b.d0)},{html:num(r.b.d30)},{html:num(r.b.d60)},{html:num(r.b.d90)},{html:num(r.b.d90p)},{html:'<b>'+num(r.tot)+'</b>'}])
   .concat([[{html:'<b>الإجمالي</b>'},{html:'<b>'+num(T('d0'))+'</b>'},{html:'<b>'+num(T('d30'))+'</b>'},{html:'<b>'+num(T('d60'))+'</b>'},{html:'<b>'+num(T('d90'))+'</b>'},{html:'<b>'+num(T('d90p'))+'</b>'},{html:'<b>'+num(r2(T('d0')+T('d30')+T('d60')+T('d90')+T('d90p')))+'</b>'}]])
 const body=PRINT.tbl([{t:'المورد',w:'26%'},{t:'غير مستحق',w:'11%'},{t:'١–٣٠',w:'11%'},{t:'٣١–٦٠',w:'11%'},{t:'٦١–٩٠',w:'11%'},{t:'أكثر من ٩٠',w:'13%'},{t:'الإجمالي',w:'17%'}],rws)
  +(rows.length?'':'<p class=hint>لا توجد مديونيات.</p>');
 accPrint(PRINT.doc({title:'أعمار مديونيات الموردين',
  meta:['التاريخ : '+fdate(TODAY())],body:body,
  note:'الأعمار من تاريخ الاستلام على الباقي غير المدفوع لكل أمر شراء.'}),'أعمار المديونيات')};
window.printSupBal=()=>{const s=store(),sups=(s.suppliers||[]);
 const rows=sups.map(x=>{const b=supBal(s,x.id);return {x:x,b:b}}).filter(r=>r.b.recv>0||r.b.paid>0||+r.x.open>0);
 const T=k=>r2(rows.reduce((t,r)=>t+(+r.b[k]||0),0));
 const rws=rows.map(r=>[esc(r.x.name),{html:num(r.b.recv)},{html:num(r.b.paid)},{html:num(r.b.adv)},{html:'<b>'+num(r.b.due)+'</b>'}])
   .concat([[{html:'<b>الإجمالي</b>'},{html:'<b>'+num(T('recv'))+'</b>'},{html:'<b>'+num(T('paid'))+'</b>'},{html:'<b>'+num(T('adv'))+'</b>'},{html:'<b>'+num(T('due'))+'</b>'}]])
 const body=PRINT.tbl([{t:'المورد',w:'34%'},{t:'مشتريات مستلمة',w:'18%'},{t:'مدفوع',w:'16%'},{t:'دفعة مقدمة',w:'15%'},{t:'الباقي',w:'17%'}],rws)
  +(rows.length?'':'<p class=hint>لا توجد أرصدة موردين.</p>');
 accPrint(PRINT.doc({title:'أرصدة الموردين',
  meta:['التاريخ : '+fdate(TODAY()),'عدد الموردين : '+rows.length],body:body,
  totals:[{k:'إجمالي المستحق للموردين',v:T('due'),grand:true}],
  note:'الباقي = أوامر الشراء المستلمة − المدفوعات − الدفعات المقدمة.'}),'أرصدة الموردين')};
window.printSupPays=id=>{const s=store(),L=supPayList(s,id==null?null:id);
 const rws=L.map(v=>[esc(v.no),fdate(v.date),esc((supObj(s,v.supplier)||{}).name||'—'),methTxt(v.method),{html:num(v.amt)}])
   .concat([[{html:'<b>الإجمالي</b>'},'','','',{html:'<b>'+num(r2(L.reduce((t,v)=>t+(+v.amt||0),0)))+'</b>'}]])
 const body=PRINT.tbl([{t:'السند',w:'14%'},{t:'التاريخ',w:'15%'},{t:'المورد',w:'27%'},{t:'طريقة الدفع',w:'15%'},{t:'المبلغ (ج)',w:'15%'}],rws)
  +(L.length?'':'<p class=hint>لا توجد سندات.</p>');
 accPrint(PRINT.doc({title:'سجل سندات صرف الموردين',
  meta:['التاريخ : '+fdate(TODAY()),'عدد السندات : '+L.length],body:body}),'سجل السندات')};
/* ===== 0.36.83: طلب عرض سعر (RFQ) ومقارنة العروض ===== */
const rfqNo=s=>{const n=(s.rfqs||[]).reduce((m,x)=>Math.max(m,+(String(x.no||'').replace(/[^0-9]/g,''))||0),0)+1;return 'RFQ-'+String(n).padStart(4,'0')};
const rfqObj=(s,id)=>(s.rfqs||[]).find(x=>x.id===+id);
const rfqQuotesOf=(s,id)=>(s.rfqQuotes||[]).filter(q=>+q.rfq===+id);
const quoteOf=(s,rfqId,supId)=>(s.rfqQuotes||[]).find(q=>+q.rfq===+rfqId&&+q.supplier===+supId);
const PAYT=['نقدي','٣٠ يوم','٦٠ يوم','٩٠ يوم'];
function rfqCheapest(s,id){const Q=rfqQuotesOf(s,id).filter(q=>q.status!=='cancelled');
 if(!Q.length)return null;return Q.slice().sort((a,b)=>(+a.total||0)-(+b.total||0))[0]}
function rfqFastest(s,id){const Q=rfqQuotesOf(s,id).filter(q=>q.status!=='cancelled'&&+q.leadDays>0);
 if(!Q.length)return null;return Q.slice().sort((a,b)=>(+a.leadDays||999)-(+b.leadDays||999))[0]}
function VRfqNew(){const s=store(),sups=(s.suppliers||[]).filter(x=>x.active!==0);
 const items=(s.items||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>'
  +'<div class=panel><h3>📨 طلب عرض سعر جديد</h3>'
  +'<form onsubmit="rfqSave(event)">'
  +'<div class=inl><label class=fl>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
  +'<label class=fl>مطلوب التوريد قبل<input name=needBy type=date></label>'
  +'<label class=fl>آخر موعد لاستلام العروض<input name=dueDate type=date></label></div>';
 h+='<h4 class=ogroup>الموردين المطلوب منهم عرض</h4>'
  +(sups.length?'<div class=pogrid>'+sups.map(x=>'<label class="porow"><span>'+esc(x.name)+'</span><input type=checkbox name="sup_'+x.id+'" style="width:auto"></label>').join('')+'</div>'
   :'<p class=hint>لازم تضيف موردين الأول.</p>');
 h+='<h4 class=ogroup>الأصناف والكميات</h4>';
 h+=items.length?'<div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+'</span><input type=number name="q_'+i.id+'" min=0 step=1 value=0 inputmode=numeric></label>').join('')+'</div>'
  :'<p class=hint>لا توجد أصناف.</p>';
 h+='<label class=fl>ملاحظات / مواصفات مطلوبة<input name=notes placeholder="مثال: منشأ أوروبي — صلاحية لا تقل عن سنة"></label>'
  +'<div class=fbtns"><button class=add>💾 إنشاء طلب عرض السعر</button> <button type=button class="add sm grey" onclick="go(\'materials\')">رجوع</button></div></form></div>';
 return h}
window.rfqSave=e=>{e.preventDefault();const s=store();
 if(!canAct('rfqNew'))return toast('غير مسموح');
 if(!Array.isArray(s.rfqs))s.rfqs=[];
 const f=Object.fromEntries(new FormData(e.target));
 const sups=(s.suppliers||[]).filter(x=>f['sup_'+x.id]).map(x=>+x.id);
 if(!sups.length)return warn('اختار مورد واحد على الأقل','الموردين');
 const items=[];(s.items||[]).forEach(i=>{const q=r2(+f['q_'+i.id]||0);if(q>0)items.push({item:+i.id,name:i.name,qty:q})});
 if(!items.length)return warn('أدخل كمية لصنف واحد على الأقل','الأصناف');
 const r={id:nid(s,'rfqs'),no:rfqNo(s),date:String(f.date||TODAY()),needBy:String(f.needBy||''),dueDate:String(f.dueDate||''),
  suppliers:sups,items:items,notes:String(f.notes||'').trim(),status:'open',by:(curUser()||{}).name||'',at:NOWT()};
 s.rfqs.push(r);
 AUD('add','طلب عرض سعر',r.id,r.no+' — '+sups.length+' مورد — '+items.length+' صنف');
 save(s);go('rfq-'+r.id);toast('اتعمل '+r.no)};
function VRfq(id){const s=store(),r=rfqObj(s,id);
 if(!r)return '<p class=hint>طلب عرض السعر غير موجود.</p>';
 const Q=rfqQuotesOf(s,id),ch=rfqCheapest(s,id),fa=rfqFastest(s,id);
 const stTxt=r.status==='awarded'?'تم الاختيار':(r.status==='cancelled'?'ملغي':'مفتوح');
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>'
  +'<div class=panel><h3>📨 '+esc(r.no)+' — طلب عرض سعر <span class="'+ (r.status==='awarded'?'ok':'warn') +'">'+stTxt+'</span></h3>'
  +'<p class=hint>التاريخ '+fdate(r.date)+(r.needBy?' · مطلوب قبل '+fdate(r.needBy):'')+(r.dueDate?' · آخر موعد للعروض '+fdate(r.dueDate):'')+'</p>'
  +(r.notes?'<p class=hint><b>ملاحظات:</b> '+esc(r.notes)+'</p>':'')
  +'<div class=fbtns noprint"><button class="add sm" onclick="printRfq('+r.id+')">'+ICO.printer+' طباعة طلب عرض السعر A4</button>'
  +'<button class="add sm grey" onclick="go(\'materials\')">رجوع</button></div></div>';
 h+='<div class=sec><h3>الأصناف المطلوبة</h3><table class=ptbl><tr><th>الصنف</th><th>الكمية</th></tr>'
  +r.items.map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+num(i.qty)+'</td></tr>').join('')+'</table></div>';
 h+='<div class=sec><h3>الموردين والعروض ('+Q.length+' من '+r.suppliers.length+')</h3>'
  +'<table class=ptbl><tr><th>المورد</th><th>العرض</th><th>الإجمالي</th><th>مدة التوريد</th><th>الدفع</th><th>الجودة</th><th>صلاحية العرض</th><th>الحالة</th><th></th></tr>'
  +r.suppliers.map(sid=>{const x=supObj(s,sid)||{},q=quoteOf(s,r.id,sid);
    if(!q)return '<tr><td>'+esc(x.name||('#'+sid))+'</td><td colspan=7 class=hint>لسه مفيش عرض</td>'
      +'<td>'+(canAct('rfqQuote')?'<button class="add sm" onclick="go(\'rfq-q-'+r.id+'-'+sid+'\')">➕ سجّل عرض</button>':'')+'</td></tr>';
    const isCh=ch&&+ch.id===+q.id,isFa=fa&&+fa.id===+q.id;
    const diff=ch&&+ch.total>0?Math.round(((+q.total||0)-(+ch.total||0))/(+ch.total||1)*1000)/10:0;
    return '<tr><td><b>'+esc(x.name||('#'+sid))+'</b></td><td>'+esc(q.no||('#'+q.id))+'</td>'
      +'<td><b>'+num(q.total)+'</b>'+(diff>0?'<div class=hint>+'+diff+'% عن الأرخص</div>':(diff===0?'<div class=ok>الأرخص</div>':''))+'</td>'
      +'<td>'+(+q.leadDays||0)+' يوم'+(isFa?' <span class=ok>الأسرع</span>':'')+'</td>'
      +'<td>'+esc(q.payTerms||'—')+'</td><td>'+esc(q.quality||'—')+'</td><td>'+(q.validUntil?fdate(q.validUntil):'—')+'</td>'
      +'<td>'+(q.status==='won'?'<b class=ok>فائز</b>':(q.status==='lost'?'<span class=hint>لم يُختر</span>':'<span class=warn>مفتوح</span>'))+'</td>'
      +'<td>'+(r.status!=='awarded'&&canAct('rfqQuote')?'<button class="add sm grey" onclick="go(\'rfq-q-'+r.id+'-'+sid+'\')">تعديل</button> ':'')
      +(r.status!=='awarded'&&canPickQuote()?'<button class="add sm" onclick="rfqPick('+r.id+','+q.id+')">✔ اختيار</button>':'')+'</td></tr>'}).join('')+'</table></div>';
 if(r.status==='awarded'){
  const wq=(s.rfqQuotes||[]).find(q=>+q.id===+r.awardedQuote);
  h+='<div class=panel style="border-color:#0f7b4f"><b class=ok>تم اختيار عرض '+esc((supObj(s,r.awardedTo)||{}).name||'')+'</b>'
   +'<p class=hint>اختاره '+esc(r.awardedBy||'—')+' في '+(r.awardedAt?fdate(r.awardedAt):'—')
   +(r.awardReason?' · السبب: '+esc(r.awardReason):'')
   +(wq?' · الإجمالي '+num(wq.total)+' ج':'')+'</p>'
   +(r.poId?'<p class=hint>اتحول لأمر شراء رقم '+esc((s.purchases||[]).find(p=>p.id===+r.poId)?((s.purchases||[]).find(p=>p.id===+r.poId).no):r.poId)+'</p>'
     :'<button class="add sm" onclick="rfqToPO('+r.id+')">➕ حوّله لأمر شراء</button>')+'</div>';
 }
 return h}
function VRfqQuote(id,sid){const s=store(),r=rfqObj(s,id);
 if(!r)return '<p class=hint>الطلب غير موجود.</p>';
 const x=supObj(s,sid)||{},q=quoteOf(s,r.id,sid)||{items:[]};
 const priceOf=it=>{const l=(q.items||[]).find(z=>+z.item===+it.item);return l?l.price:''};
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'rfq-'+r.id+'\');return false">← '+esc(r.no)+'</a></div>'
  +'<div class=panel><h3>📝 عرض سعر — '+esc(x.name||('#'+sid))+'</h3>'
  +'<form onsubmit="rfqQuoteSave(event,'+r.id+','+sid+')">';
 h+='<table class=ptbl><tr><th>الصنف</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr>'
  +r.items.map(it=>'<tr><td>'+esc(it.name)+'</td><td>'+num(it.qty)+'</td>'
   +'<td><input name="p_'+it.item+'" type=number min=0 step=0.01 value="'+esc(priceOf(it))+'" style="max-width:120px" oninput="rqCalc(this.form)"></td>'
   +'<td class=rqline data-q="'+it.qty+'" data-n="'+it.item+'">—</td></tr>').join('')+'</table>';
 h+='<div class=inl><label class=fl>مدة التوريد (أيام)<input name=leadDays type=number min=0 step=1 value="'+(q.leadDays||'')+'"></label>'
  +'<label class=fl>شروط الدفع<select name=payTerms>'+PAYT.map(t=>'<option'+(q.payTerms===t?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
  +'<label class=fl>صلاحية العرض<input name=validUntil type=date value="'+(q.validUntil||'')+'"></label></div>'
  +'<label class=fl>المواصفات / الجودة<input name=quality value="'+esc(q.quality||'')+'" placeholder="مثال: منشأ أوروبي — GMP"></label>'
  +'<label class=fl>ملاحظات<input name=notes value="'+esc(q.notes||'')+'"></label>'
  +'<p class=hint>إجمالي العرض: <b id=rqTotal>'+(q.total?num(q.total)+' ج':'—')+'</b></p>'
  +'<div class=fbtns"><button class=add>💾 حفظ العرض</button> <button type=button class="add sm grey" onclick="go(\'rfq-'+r.id+'\')">رجوع</button></div></form></div>';
 return h}
window.rqCalc=form=>{let tot=0;(form.querySelectorAll('.rqline')||[]).forEach(td=>{const n=+td.getAttribute('data-n'),q=+td.getAttribute('data-q');
 const inp=form.querySelector('input[name="p_'+n+'"]');const p=+((inp&&inp.value)||0);const v=r2(q*p);tot=r2(tot+v);td.textContent=p>0?num(v):'—'});
 const el=form.querySelector('#rqTotal');if(el)el.textContent=tot>0?num(tot)+' ج':'—';return tot};
window.rfqQuoteSave=(e,id,sid)=>{e.preventDefault();const s=store();
 if(!canAct('rfqQuote'))return toast('غير مسموح');
 if(!Array.isArray(s.rfqQuotes))s.rfqQuotes=[];
 const r=rfqObj(s,id);if(!r)return;
 if(r.status==='awarded')return warn('تم اختيار العرض خلاص — مينفعش تعدل عروض الطلب ده.','غير ممكن');
 const f=Object.fromEntries(new FormData(e.target));
 const items=[];let total=0;
 r.items.forEach(it=>{const p=+f['p_'+it.item]||0;items.push({item:+it.item,price:p});total=r2(total+(+it.qty||0)*p)});
 if(!(total>0))return warn('أدخل سعر لصنف واحد على الأقل','العرض');
 let q=quoteOf(s,r.id,sid);
 if(!q){q={id:nid(s,'rfqQuotes'),no:'Q-'+(s.rfqQuotes.length+1),rfq:r.id,supplier:+sid,status:'open',at:NOWT()};s.rfqQuotes.push(q)}
 q.items=items;q.total=total;q.leadDays=+f.leadDays||0;q.payTerms=String(f.payTerms||'نقدي');
 q.validUntil=String(f.validUntil||'');q.quality=String(f.quality||'').trim();q.notes=String(f.notes||'').trim();
 q.date=TODAY();q.by=(curUser()||{}).name||'';
 AUD('edit','عرض سعر',q.id,(supObj(s,sid)||{}).name+' — '+r.no+' — '+num(total)+' ج');
 save(s);go('rfq-'+r.id);toast('اتحفظ العرض')};
const RQ_WHY=[['fast','توريد أسرع'],['quality','جودة/مواصفات أعلى'],['terms','شروط دفع أفضل'],['approved','مورد معتمد أو شغال معانا'],['partial','الصنف مش متوفر بالكامل عند الأرخص'],['other','أخرى']];
function rfqReasonModal(diff){return new Promise(res=>{
 const d=document.createElement('div');d.className='p2wrap';
 d.innerHTML='<div class=p2box style="width:min(460px,94vw)"><h4>سبب اختيار عرض أغلى ('+diff+'%)</h4>'
  +'<p class=hint style="margin:0 0 8px">الفرق عن الأرخص '+diff+'% — اختار سبب واحد على الأقل.</p>'
  +RQ_WHY.map(([k,l])=>'<label class=chk style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type=checkbox value="'+k+'"> '+esc(l)+'</label>').join('')
  +'<label class=fl style="margin-top:8px">ملاحظة (اختياري)<input id=rqNote></label>'
  +'<div class=fbtns"><button class=add id=rqOk>موافق</button><button class="add sm grey" id=rqNo>إلغاء</button></div></div>';
 document.body.appendChild(d);
 d.querySelector('#rqOk').onclick=()=>{const codes=[...d.querySelectorAll('input[type=checkbox]')].filter(x=>x.checked).map(x=>x.value);
  const note=(d.querySelector('#rqNote')||{}).value||'';d.remove();res({codes:codes,note:String(note).trim()})};
 d.querySelector('#rqNo').onclick=()=>{d.remove();res(null)}})}
window.rfqPick=async(rfqId,qid)=>{const s=store(),r=rfqObj(s,rfqId),q=(s.rfqQuotes||[]).find(x=>x.id===+qid);
 if(!r||!q)return;
 if(!canPickQuote())return warn('اختيار العرض من صلاحية المدير (أو المسؤول لو السويتش مفتوح).','غير مسموح');
 if(r.status==='awarded')return warn('اتختار عرض للطلب ده خلاص.','غير ممكن');
 const ch=rfqCheapest(s,rfqId);
 const diff=ch&&+ch.total>0?Math.round(((+q.total||0)-(+ch.total||0))/(+ch.total||1)*1000)/10:0;
 let reason='';
 if(diff>=5){
  const rr=await rfqReasonModal(diff);
  if(!rr)return;
  if(!rr.codes.length)return warn('اختار سبب واحد على الأقل لاختيار عرض أغلى ٥٪ أو أكتر','السبب');
  reason=rr.codes.map(c=>{const o=RQ_WHY.find(z=>z[0]===c);return o?o[1]:c}).join(' · ')+(rr.note?' — '+rr.note:'');
 }else if(diff>0){
  const v=await prompt2('العرض أغلى بـ '+diff+'% (أقل من ٥٪) — ملاحظة اختيارية:','');
  if(v!==null)reason=String(v||'').trim();
 }
 const ok=await ask('هيتقفل الطلب على '+((supObj(s,q.supplier)||{}).name||'')+' بإجمالي '+num(q.total)+' ج، وباقي العروض تتقفل «لم يُختر».','تأكيد اختيار العرض؟','اختار');
 if(!ok)return;
 r.status='awarded';r.awardedTo=+q.supplier;r.awardedQuote=q.id;r.awardedAt=TODAY();
 r.awardedBy=(curUser()||{}).name||'';r.awardReason=reason;
 (s.rfqQuotes||[]).forEach(z=>{if(+z.rfq===+r.id)z.status=(+z.id===+q.id)?'won':'lost'});
 AUD('lock','طلب عرض سعر',r.id,'اختيار عرض '+((supObj(s,q.supplier)||{}).name||'')+' — '+num(q.total)+' ج'
  +(ch?' · الأرخص كان '+((supObj(s,ch.supplier)||{}).name||'')+' بـ '+num(ch.total):'')
  +(reason?' · سبب اختيار الأغلى ('+diff+'%): '+reason:''));
 save(s);render();toast('اتختار العرض')};
window.rfqToPO=async id=>{const s=store(),r=rfqObj(s,id);if(!r)return;
 if(!canAct('poNew'))return toast('غير مسموح');
 if(r.poId)return toast('متحول لأمر شراء بالفعل');
 const q=(s.rfqQuotes||[]).find(x=>+x.id===+r.awardedQuote);
 if(!q)return warn('مفيش عرض مختار','غير ممكن');
 const items=r.items.map(it=>{const l=(q.items||[]).find(z=>+z.item===+it.item)||{};
  return {item:+it.item,name:it.name,qty:+it.qty||0,price:+l.price||0}});
 const o={id:nid(s,'purchases'),no:'',supplier:+r.awardedTo,date:TODAY(),expDate:r.needBy||'',
  items:items,status:'draft',dateRecv:'',notes:'من طلب عرض سعر '+r.no,
  invNo:'',invDate:'',by:(curUser()||{}).name||'',rfq:r.id};
 o.no=String(o.id);s.purchases.push(o);r.poId=o.id;
 AUD('add','مشتريات',o.id,'أمر شراء من '+r.no+' — '+(supObj(s,r.awardedTo)||{}).name+' — '+num(poTotal(o))+' ج');
 save(s);go('po-'+o.id);toast('اتحول لأمر شراء مسودة')};
window.printRfq=id=>{const s=store(),r=rfqObj(s,id);if(!r)return;
 const rows=r.items.map(it=>[esc(it.name),{html:num(it.qty)}]);
 const body=PRINT.tbl([{t:'الصنف',w:'70%'},{t:'الكمية',w:'30%'}],rows)
  +'<div class=inv-note style="margin-top:10px">نرجو إرسال عرض السعر موضحًا: سعر الوحدة · مدة التوريد · شروط الدفع · المواصفات/الجودة · صلاحية العرض.</div>'
  +(r.notes?'<div class=inv-note>ملاحظات: '+esc(r.notes)+'</div>':'');
 accPrint(PRINT.doc({title:'طلب عرض سعر',sub:r.no,
  meta:['التاريخ : '+fdate(r.date)].concat(r.needBy?['مطلوب التوريد قبل : '+fdate(r.needBy)]:[])
    .concat(r.dueDate?['آخر موعد لاستلام العروض : '+fdate(r.dueDate)]:[]),
  body:body,signs:['المشتريات','المدير']}),'طلب عرض سعر '+r.no)};
/* ===== 0.36.83: طلب شراء داخلي من الأقسام ===== */
const PR_ST={pending:'مستني اعتماد',approved:'معتمد',rejected:'مرفوض',converted:'اتحول لأمر شراء',cancelled:'ملغي'};
const prNo=s=>{const n=(s.preqs||[]).reduce((m,x)=>Math.max(m,+(String(x.no||'').replace(/[^0-9]/g,''))||0),0)+1;return 'PR-'+String(n).padStart(4,'0')};
const prObj=(s,id)=>(s.preqs||[]).find(x=>x.id===+id);
function VPreqs(){const s=store(),L=(s.preqs||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>'
  +'<div class=mtop><h3>📋 طلبات الشراء الداخلية ('+L.length+')</h3>'
  +(canAct('reqNew')?'<button class=add onclick="go(\'preq-new\')">➕ طلب شراء داخلي</button>':'')+'</div>';
 h+=L.length?'<table class=ptbl><tr><th>الطلب</th><th>التاريخ</th><th>القسم</th><th>الأصناف</th><th>مقدم الطلب</th><th>الحالة</th><th></th></tr>'
  +L.map(r=>'<tr><td><b dir=ltr>'+esc(r.no)+'</b></td><td>'+fdate(r.date)+'</td><td>'+esc(r.dept||'—')+'</td>'
   +'<td>'+((r.items||[]).length)+' صنف</td><td>'+esc(r.by||'—')+'</td>'
   +'<td><span class="'+(r.status==='approved'||r.status==='converted'?'ok':(r.status==='rejected'?'over':'warn'))+'">'+esc(PR_ST[r.status]||r.status)+'</span></td>'
   +'<td><button class="add sm grey" onclick="go(\'preq-'+r.id+'\')">عرض</button></td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد طلبات شراء داخلية.</p>';
 return h}
function VPreqNew(){const s=store();
 const items=(s.items||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'preqs\');return false">← طلبات الشراء</a></div>'
  +'<div class=panel><h3>📋 طلب شراء داخلي جديد</h3>'
  +'<form onsubmit="preqSave(event)">'
  +'<div class=inl><label class=fl>القسم<input name=dept value="'+esc(((curUser()||{}).dept)||'')+'" placeholder="اسم القسم"></label>'
  +'<label class=fl>التاريخ<input name=date type=date value="'+TODAY()+'"></label></div>'
  +'<label class=fl>سبب الحاجة<input name=reason placeholder="مثال: نقص في قسم الطوارئ" required></label>';
 h+=items.length?'<h4 class=ogroup>الأصناف والكميات</h4><div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+' <small class=hint>رصيد '+num(stockQty(s,i.id))+'</small></span>'
   +'<input type=number name="q_'+i.id+'" min=0 step=1 value=0 inputmode=numeric></label>').join('')+'</div>'
  :'<p class=hint>لا توجد أصناف مسجلة.</p>';
 h+='<label class=fl>ملاحظات<input name=notes></label>'
  +'<div class=fbtns"><button class=add>📤 إرسال الطلب للمشتريات</button> <button type=button class="add sm grey" onclick="go(\'preqs\')">رجوع</button></div></form></div>';
 return h}
window.preqSave=e=>{e.preventDefault();const s=store();
 if(!canAct('reqNew'))return toast('غير مسموح');
 if(!Array.isArray(s.preqs))s.preqs=[];
 const f=Object.fromEntries(new FormData(e.target));
 const reason=String(f.reason||'').trim();if(!reason)return warn('اكتب سبب الحاجة','السبب');
 const items=[];(s.items||[]).forEach(i=>{const q=r2(+f['q_'+i.id]||0);if(q>0)items.push({item:+i.id,name:i.name,qty:q})});
 if(!items.length)return warn('أدخل كمية لصنف واحد على الأقل','الأصناف');
 const r={id:nid(s,'preqs'),no:prNo(s),date:String(f.date||TODAY()),dept:String(f.dept||'').trim(),
  reason:reason,items:items,notes:String(f.notes||'').trim(),status:'pending',
  by:(curUser()||{}).name||'',at:NOWT()};
 s.preqs.push(r);
 AUD('add','طلب شراء داخلي',r.id,r.no+' — '+(r.dept||'')+' — '+items.length+' صنف');
 save(s);go('preq-'+r.id);toast('اترسل الطلب للمشتريات')};
function VPreq(id){const s=store(),r=prObj(s,id);
 if(!r)return '<p class=hint>الطلب غير موجود.</p>';
 let h='<div class="crumb noprint"><a href="#" onclick="go(\'preqs\');return false">← طلبات الشراء</a></div>'
  +'<div class=panel><h3>📋 '+esc(r.no)+' — '+(PR_ST[r.status]||'')+'</h3>'
  +'<p class=hint>القسم: <b>'+esc(r.dept||'—')+'</b> · مقدم الطلب: '+esc(r.by||'—')+' · '+fdate(r.date)+'</p>'
  +'<p class=hint><b>سبب الحاجة:</b> '+esc(r.reason||'—')+(r.notes?' · <b>ملاحظات:</b> '+esc(r.notes):'')+'</p>';
 h+='<table class=ptbl><tr><th>الصنف</th><th>الكمية المطلوبة</th><th>الرصيد الحالي</th></tr>'
  +r.items.map(i=>'<tr><td>'+esc(i.name)+'</td><td><b>'+num(i.qty)+'</b></td><td>'+num(stockQty(s,i.item))+'</td></tr>').join('')+'</table>';
 if(r.status==='rejected')h+='<div class=warnbox>مرفوض: '+esc(r.rejectReason||'')+(r.decidedBy?' — '+esc(r.decidedBy):'')+'</div>';
 if(r.status==='approved'||r.status==='converted')h+='<div class=okbox>اعتمده '+esc(r.decidedBy||'')+(r.decidedAt?' في '+fdate(r.decidedAt):'')+'</div>';
 h+='<div class=fbtns noprint>';
 if(r.status==='pending'&&canApprovePO())h+='<button class="add sm" onclick="preqApprove('+r.id+')">✔ اعتماد الطلب</button> '
   +'<button class="add sm grey" onclick="preqReject('+r.id+')">✖ رفض بسبب</button> ';
 if(r.status==='approved'&&canAct('poNew'))h+='<button class="add sm" onclick="preqToPO('+r.id+')">➕ حوّله لأمر شراء</button> '
   +(canAct('rfqNew')?'<button class="add sm grey" onclick="preqToRfq('+r.id+')">📨 اعمل طلب عرض سعر</button> ':'');
 if(r.poId)h+='<span class=hint>أمر الشراء: '+esc(((s.purchases||[]).find(p=>p.id===+r.poId)||{}).no||r.poId)+'</span> ';
 h+='<button class="add sm grey" onclick="go(\'preqs\')">رجوع</button></div></div>';
 return h}
window.preqApprove=async id=>{const s=store(),r=prObj(s,id);if(!r)return;
 if(!canApprovePO())return warn('اعتماد طلبات الشراء من صلاحية المدير.','غير مسموح');
 if(r.status!=='pending')return toast('الطلب في حالة '+(PR_ST[r.status]||r.status));
 r.status='approved';r.decidedBy=(curUser()||{}).name||'';r.decidedAt=TODAY();
 AUD('lock','طلب شراء داخلي',r.id,'اعتماد '+r.no+' — '+(r.dept||''));
 save(s);render();toast('اتعمد الطلب')};
window.preqReject=async id=>{const s=store(),r=prObj(s,id);if(!r)return;
 if(!canApprovePO())return warn('رفض طلبات الشراء من صلاحية المدير.','غير مسموح');
 if(r.status!=='pending')return toast('الطلب في حالة '+(PR_ST[r.status]||r.status));
 const v=await prompt2('سبب رفض الطلب (مطلوب)','');if(v===null)return;
 const why=String(v||'').trim();if(!why)return warn('لازم تكتب السبب','السبب');
 r.status='rejected';r.rejectReason=why;r.decidedBy=(curUser()||{}).name||'';r.decidedAt=TODAY();
 AUD('cancel','طلب شراء داخلي',r.id,'رفض '+r.no+' — '+why);
 save(s);render();toast('اترفض الطلب')};
window.preqToPO=async id=>{const s=store(),r=prObj(s,id);if(!r)return;
 if(!canAct('poNew'))return toast('غير مسموح');
 if(r.status!=='approved')return warn('الطلب لازم يكون معتمد الأول.','غير ممكن');
 if(r.poId)return toast('متحول لأمر شراء بالفعل');
 const o={id:nid(s,'purchases'),no:'',supplier:0,date:TODAY(),expDate:'',
  items:(r.items||[]).map(i=>({item:+i.item,name:i.name,qty:+i.qty||0,price:+(item(s,i.item)||{}).buy||0})),
  status:'draft',dateRecv:'',notes:'من طلب شراء داخلي '+r.no+(r.dept?' — '+r.dept:''),
  invNo:'',invDate:'',by:(curUser()||{}).name||'',preq:r.id};
 o.no=String(o.id);s.purchases.push(o);r.status='converted';r.poId=o.id;
 AUD('add','مشتريات',o.id,'أمر شراء من '+r.no+' — '+(r.dept||''));
 save(s);go('po-'+o.id);toast('اتحول لأمر شراء مسودة — اختار المورد')};
window.preqToRfq=async id=>{const s=store(),r=prObj(s,id);if(!r)return;
 if(!canAct('rfqNew'))return toast('غير مسموح');
 if(!Array.isArray(s.rfqs))s.rfqs=[];
 const rf={id:nid(s,'rfqs'),no:rfqNo(s),date:TODAY(),needBy:'',dueDate:'',
  suppliers:(s.suppliers||[]).filter(x=>x.active!==0).map(x=>+x.id),
  items:(r.items||[]).map(i=>({item:+i.item,name:i.name,qty:+i.qty||0})),
  notes:'من طلب شراء داخلي '+r.no+(r.reason?' — '+r.reason:''),status:'open',
  by:(curUser()||{}).name||'',at:NOWT(),preq:r.id};
 s.rfqs.push(rf);r.rfqId=rf.id;
 AUD('add','طلب عرض سعر',rf.id,rf.no+' من '+r.no);
 save(s);go('rfq-'+rf.id);toast('اتعمل طلب عرض سعر من الطلب')};
function VApprPerm(s){const c=apprCfg(s);
 if(!isAdmin())return '';
 const sw=(k,l,d)=>'<div class="invrow"><span class=no>'+esc(l)+'<div class=hint>'+esc(d)+'</div></span>'
  +'<span class=m><label class=chk style="display:inline-flex;gap:8px;align-items:center"><input type=checkbox '+(c[k]?'checked':'')+' onchange="apprSet(\''+k+'\',this.checked)"> '+(c[k]?'مفتوح':'مقفول')+'</label></span></div>';
 return '<h3>🔐 صلاحيات الاعتماد</h3><div class=panel>'
  +'<p class=hint>دي صلاحيات فلوس — أي فتح أو قفل بيتسجل في سجل النشاط باسمك ووقته. الفحص بيتم لحظة التنفيذ مش وقت فتح الشاشة.</p>'
  +sw('purchApprove','المسؤول عن المشتريات يعتمد أوامر الشراء','لو مقفول: أوامر الشراء بتتعمد من المدير بس')
  +sw('purchPick','المسؤول عن المشتريات يختار العرض الفائز','لو مقفول: اختيار عرض المورد من المدير بس')
  +sw('finApprove','المدير المالي يعتمد أوامر الشراء','يفيد لو المدير غايب')
  +sw('selfApprove','السماح للمسؤول بالاعتماد حتى لأوامره هو','لو مفتوح بيسقط فصل المهام — وبيتسجل في السجل')
  +sw('refundNoApprove','السماح برد نقدي بدون اعتماد (محاسب/صيدلي)','مقفول افتراضيًا — أي رد نقدي بيتطلب اعتماد المدير ويتسجل باسمه')
  +sw('lockedPost','السماح بترحيل حركة بتاريخ يوم مقفول','مقفول افتراضيًا — لو مفتوح الحركة تترحّل على أول يوم مفتوح ويتسجل التاريخ الأصلي في السجل')
  +'<div class="invrow"><span class=no>حد الرد النقدي بدون اعتماد<div class=hint>أي رد أكبر من الرقم ده بيتطلب مدير دايمًا حتى لو المفتاح مفتوح</div></span>'
  +'<span class=m><input type=number min=0 step=50 value="'+(+c.refundLimit||0)+'" style="max-width:140px" onchange="apprSetLimit(this.value)"></span></div>'
  +'<div class="invrow"><span class=no>المدير<div class=hint>دور «مدير النظام»</div></span><span class=m><b style="color:#0f7b4f">دايمًا يقدر — مش بيتقفل</b></span></div>'
  +'</div>'}
function VRepSup(s){
 const sups=s.suppliers||[];
 let h='<div class=sec><h3>🚚 أرصدة الموردين</h3>'
  +'<div class="fbtns noprint"><button class="add sm grey" onclick="printSupBal()">'+ICO.printer+' طباعة الأرصدة A4</button>'
  +'<button class="add sm grey" onclick="go(\'sup-pays\')">🧾 سجل سندات الصرف</button></div>';
 if(!sups.length)return h+emptyAdd('لا توجد موردين بعد.','مورد جديد','materials','supplierEdit')+'</div>';
 h+='<table class=ptbl><tr><th>المورد</th><th>مشتريات مستلمة</th><th>مسدد</th><th>الباقي</th><th></th></tr>'
  +sups.map(x=>{const b=supBal(s,x.id);
   return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+num(b.recv)+'</td><td>'+num(b.paid)+'</td>'
   +'<td'+(b.due>0?' class=over':'')+'><b>'+num(b.due)+'</b>'+(b.adv>0?'<div class=hint style="color:#0a7">دفعة مقدمة '+num(b.adv)+' ج</div>':'')+'</td>'
   +'<td>'+(b.due>0&&canAct('expense')?'<button class="add sm" onclick="supPayAsk('+x.id+')">سداد</button>':'')+'</td></tr>'}).join('')
  +'</table>';
 h+='<p class=hint>الباقي = قيمة أوامر الشراء المستلمة ناقص الذي اتصرف للمورد من هنا. السداد بيتسجل مصروف في سجل حركة الخزينة وبسند صرف مطبوع. ممنوع تدفع أكتر من الباقي: أي زيادة تتسجل «دفعة مقدمة للموردين» (أصل) مش تتحسب سداد.</p></div>';
 h+=VRepSupAge(s);
 return h}
window.supPayAsk=id=>{const s=store(),x=supObj(s,id);if(!x)return;
 if(!canAct('expense'))return toast('غير مسموح');
 go('sup-pay-'+id)};

/* ===== المرحلة الخامسة (أ): إلغاء استلام، نتائج الفحوصات، تقارير، بحث سريع ===== */
const ORD_ST2={requested:'مطلوب',done:'تم التنفيذ',ready:'النتيجة جاهزة',closed:'مغلق',canceled:'ملغي'};
const ordStatusTxt=o=>(ORD_ST2[(o&&o.status)||'requested']||'مطلوب')+(o&&o.prio==='urgent'?' · عاجل':'');

/* 1) إلغاء استلام أمر شراء (قيد عكسي) */
window.poCancel=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poRecv'))return toast('غير مسموح');
 if(o.status!=='received')return warn('هذا الأمر غير مستلم أصلًا','غير ممكن');
 const short=(o.items||[]).filter(i=>stockQty(s,i.item)<(+i.qty||0));
 if(short.length)return warn('لا يمكن الإلغاء: الرصيد غير كافٍ في '+short.map(i=>i.name+' (المتاح '+num(stockQty(s,i.item))+')').join('، ')+' — غالبًا صُرف بعد الاستلام.','غير ممكن');
 const v=await prompt2('سبب إلغاء الاستلام (مطلوب)','');
 if(v===null)return;
 const reason=String(v).trim();
 if(!reason)return warn('لازم تكتب السبب','السبب');
 const _lk=countLockFor(s,(o.items||[]).map(i=>+i.item));if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 (o.items||[]).forEach(i=>{s.moves.push({id:nid(s,'moves'),item:+i.item,type:'out',qty:+i.qty||0,date:TODAY(),at:NOWT(),
  note:'إلغاء استلام أمر شراء '+o.no+' — '+reason,rev:1,by:(curUser()||{}).name||''})});
 const ex=expAuto(s,'po',o.id);
 if(ex)softDel(s,'expenses',ex.id);
 /* 0.36.83: إلغاء الاستلام لازم يشيل سجلات الاستلام كمان — الدفتر بيترحّل منها */
 (s.poRecvs||[]).filter(r=>+r.po===+o.id).forEach(r=>softDel(s,'poRecvs',r.id));
 o.dateRecv='';
 o.status='cancelled';o.cancelReason=reason;o.cancelAt=TODAY();
 save(s);render();toast('اتلغى الاستلام ورجع المخزون والمصروف اتعكس')};

/* 2) نتائج التحاليل والأشعة */
window.orderResultSave=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('orderAdd'))return toast('غير مسموح');
 const tas=[...document.querySelectorAll('textarea[data-ri]')];
 tas.forEach(t=>{const i=+t.getAttribute('data-ri');if(o.items[i])o.items[i].result=t.value.trim()});
 const notes=document.querySelector('#ordresnote');
 if(notes)o.resultNote=notes.value.trim();
 save(s);render();toast('اتحفظت النتائج')};
window.orderReady=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('orderAdd'))return toast('غير مسموح');
 const missing=(o.items||[]).filter(i=>!String(i.result||'').trim());
 if(missing.length)return warn('توجد فحوصات بدون نتيجة: '+missing.map(i=>i.name).join('، '),'النتائج');
 o.status='ready';o.items.forEach(i=>i.done=true);save(s);render();toast('النتيجة جاهزة')};
function VOrderResult(id){const s=store(),o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب غير موجود.</p>';
 const p=pat(s,o.patient);
 const rows=(o.items||[]).map(i=>[i.name,{html:(String(i.result||'').trim()?esc(i.result):'—')}]);
 return '<div class=crumb><a href="#" onclick="go(\'order-'+o.id+'\');return false">← الطلب</a></div>'
 +PRINT.doc({title:'نتيجة '+ordKindTxt(o),sub:'رقم '+o.no,
   meta:['التاريخ : '+fdate(o.date),(p?'المريض : <b>'+esc(p.name)+'</b>':''),(p&&p.no?'ملف : '+esc(p.no):''),(p&&p.phone?'<span dir=ltr>'+esc(p.phone)+'</span>':'')],
   body:PRINT.tbl([{t:'الفحص',w:'38%'},{t:'النتيجة'}],rows),
   note:o.resultNote||'',
   signs:['المعمل / الأشعة','الدكتور']})
 +PRINT.bar('order-'+o.id)}

/* 4) تقارير: إيراد العيادات والدكاتير */
function repClinicRev(s,m){
 const invs=s.invoices.filter(v=>String(v.date).slice(0,7)===m);
 const byC={},byD={};
 invs.forEach(v=>{
  const ck=v.clinic?clinicName(s,v.clinic):'بدون عيادة';
  byC[ck]=byC[ck]||{n:0,amt:0};byC[ck].n++;byC[ck].amt=r2(byC[ck].amt+invTotal(v));
  const ap=(s.appts||[]).find(a=>+a.patient===+v.patient&&a.date===v.date&&(+a.clinic===+v.clinic||!v.clinic));
  const dk=ap&&ap.doctor?docName(s,ap.doctor)||'—':'بدون دكتور';
  byD[dk]=byD[dk]||{n:0,amt:0};byD[dk].n++;byD[dk].amt=r2(byD[dk].amt+invTotal(v));
 });
 return {byC,byD}}
function VRepClinicDoc(s,m){
 const {byC,byD}=repClinicRev(s,m);
 const tbl=(obj,title)=>{
  const ks=Object.keys(obj);if(!ks.length)return '<p class=hint>لا توجد بيانات الشهر ده.</p>';
  return '<table class=ptbl><tr><th>'+title+'</th><th>فواتير</th><th>الإيراد</th></tr>'
   +ks.sort((a,b)=>obj[b].amt-obj[a].amt).map(k=>'<tr><td><b>'+esc(k)+'</b></td><td>'+obj[k].n+'</td><td>'+num(obj[k].amt)+'</td></tr>').join('')
   +'<tr><td><b>الإجمالي</b></td><td><b>'+ks.reduce((t,k)=>t+obj[k].n,0)+'</b></td><td><b>'+num(ks.reduce((t,k)=>t+obj[k].amt,0))+' ج</b></td></tr></table>'};
 let h='<div class=sec><h3>🏥 إيراد العيادات — '+mname(m)+'</h3>'+tbl(byC,'العيادة')+'</div>';
 h+='<div class=sec><h3>👨‍⚕️ إيراد الدكاترة — '+mname(m)+'</h3>'+tbl(byD,'الدكتور')+'</div>';
 return h}

/* 4) حركة مريض واحدة */
function patTimeline(s,pid){const p=+pid,out=[];
 (s.appts||[]).filter(a=>+a.patient===p).forEach(a=>out.push({d:a.date,t:a.time||'',k:'🩺 زيارة',x:(clinicName(s,a.clinic)||'عيادة')+(a.doctor?' — '+docName(s,a.doctor):'')+(a.notes?' · '+a.notes:''),go:'appt-'+a.id}));
 (s.invoices||[]).filter(v=>+v.patient===p).forEach(v=>out.push({d:v.date,t:'',k:'🧾 فاتورة',x:'فاتورة '+v.no+' — '+num(invTotal(v))+' ج',go:'inv-'+v.id}));
 (s.pays||[]).forEach(x=>{const v=(s.invoices||[]).find(y=>y.id===x.invoice);if(v&&+v.patient===p)out.push({d:x.date,t:x.at||'',k:'💰 تحصيل',x:num(x.amt)+' ج',go:'inv-'+v.id})});
 (s.admissions||[]).filter(a=>+a.patient===p).forEach(a=>out.push({d:a.dateIn,t:'',k:'🛏 تنويم',x:deptName(s,a.dept)+' · سرير '+bedName(s,a.bed)+(a.dx?' · '+a.dx:''),go:'adm-'+a.id}));
 (s.er||[]).filter(c=>+c.patient===p).forEach(c=>out.push({d:c.date,t:c.arrived||'',k:'🚑 طوارئ',x:c.complaint||'',go:'er-'+c.id}));
 (s.surgeries||[]).filter(x=>+x.patient===p).forEach(x=>out.push({d:x.date,t:x.time||'',k:'🔪 عملية',x:x.procedure||'',go:'or-'+x.id}));
 (s.orders||[]).filter(o=>+o.patient===p).forEach(o=>out.push({d:o.date,t:'',k:'🧪 طلب',x:ordKindTxt(o)+': '+ordItems(o),go:'order-'+o.id}));
 (s.moves||[]).filter(m=>+m.patient===p).forEach(m=>out.push({d:m.date,t:m.at||'',k:'💊 صرف دواء',x:((item(s,m.item)||{}).name||'')+' × '+num(m.qty),go:''}));
 out.sort((a,b)=>String(b.d+(b.t||'')).localeCompare(String(a.d+(a.t||''))));
 return out}
function VTimeline(id){const s=store(),p=pat(s,id);
 if(!p)return '<p class=hint>المريض غير موجود.</p>';
 const rows=patTimeline(s,id);
 let h='<div class=crumb><a href="#" onclick="go(\'patient-'+p.id+'\');return false">← ملف المريض</a></div>';
 h+='<div class=panel><h3>📋 حركة المريض — '+esc(p.name)+'</h3><p class=hint>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</p>';
 h+=rows.length?'<table class=ptbl><tr><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th></th></tr>'
  +rows.map(r=>'<tr><td>'+fdate(r.d)+'</td><td>'+esc(r.t||'—')+'</td><td>'+r.k+'</td><td><small>'+esc(r.x)+'</small></td>'
   +'<td>'+(r.go?'<button class="add sm" onclick="go(\''+r.go+'\')">عرض</button>':'')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد حركة مسجلة.</p>';
 h+='<div class=fbtns noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة</button>'
  +'<button class="add sm grey" onclick="go(\'patient-'+p.id+'\')">رجوع</button></div></div>';
 return h}

/* 5) بحث سريع عن مريض من الهيدر */
window.hqSet=v=>{const box=document.getElementById('hqr');if(!box)return;
 const q=String(v||'').trim().toLowerCase();
 if(q.length<2){box.innerHTML='';box.classList.remove('on');return}
 const s=store();
 const hits=(s.patients||[]).filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,7);
 box.innerHTML=hits.length?hits.map(x=>'<div class=hqrow onclick="hqPick('+x.id+')"><b>'+esc(x.name)+'</b> <small dir=ltr>'+esc(x.phone||'')+'</small> <small class=hint>ملف '+esc(x.no)+'</small></div>').join('')
  :'<div class=hqrow><small>لا توجد مريض بالاسم أو الرقم ده</small></div>';
 box.classList.add('on')};
window.hqPick=id=>{const i=document.getElementById('hq');if(i)i.value='';
 const b=document.getElementById('hqr');if(b){b.innerHTML='';b.classList.remove('on')}
 go('patient-'+id)};

/* ===== المرحلة الخامسة (ب): الشركات والتأمين ===== */
const payerObj=(s,id)=>(s.payers||[]).find(x=>x.id===+id);
/* 0.36.41: تعريفة الجهة — لو فيه سعر للخدمة في تعريفة الجهة، هو اللي بيتحسب للجهة */
const payerTariff=(s,payerId,svc)=>{
 const py=payerObj(s,payerId);if(!py||!Array.isArray(py.tariff))return null;
 const hit=py.tariff.find(t=>String(t.name||'').trim()===String(svc||'').trim());
 return hit?(+hit.price||0):null};
const payerActive=py=>py&&py.active!==0;
/* 0.36.42: مهل الموافقة المسبقة — ٤٨ ساعة عادية · ساعتين عاجل · الطوارئ بلا موافقة مسبقة */
const AUTH_TYPE={normal:{t:'عادية',hours:48},urgent:{t:'عاجلة',hours:2},emergency:{t:'طوارئ (بعدية)',hours:0}};
function authDue(a,py){const ty=AUTH_TYPE[a.type]||AUTH_TYPE.normal;
 if(!ty.hours)return null;
 const hrs=(payerAuthCfg(py||{auth:{}},a.type).hours)||ty.hours;
 const from=new Date(a.requestedAt||Date.now());
 return new Date(from.getTime()+hrs*3600000)}
function authRemain(a,py){
 if(a.status!=='pending')return null;
 const due=authDue(a,py);if(!due)return {txt:'مش محتاجة موافقة مسبقة',over:false,h:0};
 const ms=due-Date.now();const h=Math.round(Math.abs(ms)/3600000);
 return {txt:(ms>=0?'باقي ':'متأخرة ')+h+' ساعة',over:ms<0,h:h}}
const payerAuthCfg=(py,type)=>{const c=(py&&py.auth)||{};const ty=AUTH_TYPE[type]||AUTH_TYPE.normal;
 return {hours:(c[type]!=null?+c[type]:ty.hours)}};
/* سعر التعاقد سقف الإيراد — ممنوع فرق على مريض جهة تعاقد */
function payerPriceCap(s,payerId,svc,normalPrice){
 const t=payerTariff(s,payerId,svc);
 if(t==null)return normalPrice;
 return Math.min(normalPrice,t);}
/* 0.36.43: محرك التسعير الوحيد — كل سعر في النظام يمر من هنا */
function priceFor(s,patientId,svcName,listPrice){
 const p=patientId?pat(s,patientId):null;
 const pid=+(p&&p.payerId)||0;
 const base=+listPrice||0;
 if(!pid)return base;
 return payerPriceCap(s,pid,svcName,base)}
const payerKindTxt=k=>k==='ins'?'تأمين':(k==='uhia'?'تأمين صحي شامل':'شركة');
function applyPayer(s,v){
 const p=pat(s,v.patient),pid=+((v.payerId)||(p&&p.payerId)||0);
 if(!pid){v.payerId=0;v.payer='cash';v.payerName='';v.cover=0;v.compShare=0;return v}
 const py=payerObj(s,pid);if(!py){v.payerId=0;v.compShare=0;return v}
 v.payerId=pid;v.payer=py.kind||'company';v.payerName=py.name;
 const c=(p&&p.cover!=null&&p.cover!=='')?+p.cover:(+py.cover||0);
 v.cover=Math.max(0,Math.min(100,c));
 /* 0.36.33: الترتيب الصح — بنود ← خصم ← صافي ← ضريبة على الصافي ← تقسيم بين الشركة والمريض */
 try{recalcVat(s,v)}catch(e){}
 v.compShare=r2(invTotal(v)*v.cover/100);
 return v}
/* 0.36.83: مستحق الجهة = نفس منطق الدفتر بالظبط: حصة الفواتير − تحصيلات الجهة − خسارة الاعتماد (مرفوض + خصم) */
const compDue=(s,pid)=>{
 const inv=r2((s.invoices||[]).filter(v=>+v.payerId===+pid).reduce((t,v)=>t+(+v.compShare||0),0));
 const paid=r2((s.compPays||[]).filter(x=>+x.payer===+pid).reduce((t,x)=>t+(+x.amt||0),0));
 const cl=(s.claims||[]).filter(x=>+x.payer===+pid&&x.approvedAmt!=null);
 const ded=r2(cl.reduce((t,x)=>t+(+x.deducted||0),0));
 const rej=r2(cl.reduce((t,x)=>{const tt=claimTotals(x);return t+Math.max(0,r2(tt.total-tt.approved))},0));
 const loss=r2(ded+rej);
 return {inv:inv,paid:paid,ded:ded,rej:rej,loss:loss,due:r2(inv-paid-loss)}};
const compPaySum=(s,date,month)=>{
 return (s.compPays||[]).filter(x=>month?String(x.date).slice(0,7)===month:x.date===date).reduce((t,x)=>t+(+x.amt||0),0)};

function VAuths(){const s=store(),list=(s.auths||[]).slice().sort((a,b)=>String(b.requestedAt).localeCompare(String(a.requestedAt)));
 const pend=list.filter(a=>a.status==='pending');
 const late=pend.filter(a=>{const r=authRemain(a,payerObj(s,a.payer));return r&&r.over}).length;
 let h='<div class=mtop><h3>📄 الموافقات المسبقة</h3>'
  +(canAct('claimNew')?'<button class=add onclick="authNewAsk()">➕ موافقة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>معلّقة</small><b>'+pend.length+'</b></div>'
  +'<div class="card"><small>متأخرة عن الميعاد</small><b class="'+(late?'over':'')+'">'+late+'</b></div>'
  +'<div class=card><small>معتمدة</small><b>'+list.filter(a=>a.status==='approved').length+'</b></div>'
  +'<div class=card><small>مرفوضة</small><b>'+list.filter(a=>a.status==='rejected').length+'</b></div></div>';
 h+='<div class=sec><h3>الطلبات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>التاريخ</th><th>المريض</th><th>الجهة</th><th>النوع</th><th>الخدمة</th><th>المتبقي</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,80).map(a=>{const p=pat(s,a.patient)||{},py=payerObj(s,a.payer)||{},rem=authRemain(a,py);
   const st=a.status==='pending'?(rem&&rem.over?'<b class=over>متأخرة</b>':'منتظر'):(a.status==='approved'?'معتمدة':(a.status==='rejected'?'مرفوضة':'منتهية'));
   return '<tr><td>'+fdate(String(a.requestedAt||'').slice(0,10))+'</td><td><b>'+esc(p.name||'—')+'</b></td>'
    +'<td><small>'+esc((py.name||'').slice(0,22))+'</small></td><td>'+esc((AUTH_TYPE[a.type]||{}).t||'')+'</td>'
    +'<td><small>'+esc(a.service||'—')+'</small></td><td><small>'+(rem?esc(rem.txt):'—')+'</small></td>'
    +'<td>'+st+'</td>'
    +'<td>'+(a.status==='pending'&&canAct('claimApprove')?'<button class="add sm" onclick="authDecide('+a.id+',1)">اعتماد</button> <button class="add sm grey" onclick="authDecide('+a.id+',0)">رفض</button>':'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد موافقات مسبقة.</p>';
 h+='</div><p class=hint>مهل الهيئة: عادية ٤٨ ساعة عمل · عاجلة ساعتين · الطوارئ لا تحتاج موافقة مسبقة (تُسجل بعدية).</p>';
 return h}
window.authNewAsk=async()=>{const s=store();
 const pats=(s.patients||[]).map(p=>p.name+' — ملف '+p.no);
 if(!pats.length)return warn('مفيش مرضى','الموافقة');
 const who=await promptSel('المريض',pats,pats[0]);if(who===null)return;
 const p=(s.patients||[])[pats.indexOf(who)];if(!p)return;
 const pays=(s.payers||[]).filter(payerActive);
 if(!pays.length)return warn('مفيش جهة دفع مفعّلة — فعّل جهة الأول','الجهة');
 const pyName=await promptSel('الجهة',pays.map(x=>x.name),pays[0].name);if(pyName===null)return;
 const py=pays.find(x=>x.name===pyName)||pays[0];
 const ty=await promptSel('نوع الحالة',['عادية','عاجلة','طوارئ (بعدية)'],'عادية');if(ty===null)return;
 const type=ty==='عاجلة'?'urgent':(ty.indexOf('طوارئ')>=0?'emergency':'normal');
 const svc=await prompt2('الخدمة / الإجراء المطلوب','');if(svc===null)return;
 if(!String(svc).trim())return warn('اكتب الخدمة','الخدمة');
 const a={id:nid(s,'auths'),patient:p.id,payer:py.id,type:type,service:String(svc).trim(),
  requestedAt:new Date().toISOString(),status:'pending',by:(curUser()||{}).name||''};
 s.auths=s.auths||[];s.auths.push(a);
 AUD('add','موافقة مسبقة',a.id,(AUTH_TYPE[type]||{}).t+' — '+a.service+' — '+(pat(s,p.id)||{}).name);
 save(s);render();toast('اتسجلت الموافقة — الميعاد '+(AUTH_TYPE[type].hours?AUTH_TYPE[type].hours+' ساعة':'بعدية'))};
window.authDecide=async(id,ok)=>{if(!canAct('claimApprove'))return toast('غير مسموح');
 const s=store(),a=(s.auths||[]).find(x=>x.id===id);if(!a||a.status!=='pending')return;
 const why=await prompt2(ok?'رقم الموافقة من الهيئة':'سبب الرفض','');if(why===null)return;
 a.status=ok?'approved':'rejected';a.respondedAt=new Date().toISOString();a.decision=String(why||'').trim();
 a.decidedBy=(curUser()||{}).name||'';
 AUD(ok?'lock':'cancel','موافقة مسبقة',id,(ok?'اعتماد':'رفض')+' — '+a.service+' — '+a.decision);
 save(s);render();toast(ok?'اتعمدت الموافقة':'اترفضت')};
function VInsurance(){const s=store(),list=s.payers||[];
 let h='<div class=mtop><h3>🏢 الشركات والتأمين</h3>'
  +(canAct('payerEdit')?'<button class=add onclick="payerAddAsk()">➕ جهة جديدة</button>':'')+'</div>';
 h+='<div class=quick noprint"><button class="add sm" onclick="go(\'auths\')">📄 الموافقات المسبقة</button></div>';
 h+='<div class=cards><div class=card><small>جهات</small><b>'+list.length+'</b></div>'
  +'<div class=card><small>إجمالي مستحق عليهم</small><b>'+num(list.reduce((t,x)=>t+compDue(s,x.id).due,0))+'</b></div></div>';
 try{const soon=list.filter(x=>x.active!==0&&x.contractTo&&String(x.contractTo)>=TODAY()
   &&dayDiff(x.contractTo,TODAY())!=null&&dayDiff(x.contractTo,TODAY())<=60);
  if(soon.length)h+='<div class="panel" style="border-color:#c2410c"><b style="color:#c2410c">تنبيه: عقود قربت تنتهي</b><p class=hint>'
   +soon.map(x=>esc(x.name)+' — تنتهي '+fdate(x.contractTo)).join(' · ')+'</p></div>'}catch(e){}
 h+='<div class=sec><h3>الجهات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>الجهة</th><th>النوع</th><th>العقد</th><th>الحالة</th><th>نسبة التحمل</th><th>مستحق</th><th>محصل</th><th>متأخر</th><th></th></tr>'
  +list.map(x=>{const d=compDue(s,x.id);
   const tariffN=Array.isArray(x.tariff)?x.tariff.length:0;
   return '<tr><td><b>'+esc(x.name)+'</b>'+(tariffN?'<br><small class=hint>تعريفة خاصة: '+tariffN+' خدمة</small>'
     +'<div style="margin-top:4px">'+(x.tariff||[]).map(t=>'<span class=hint>'+esc(t.name)+' = '+num(t.price)+' ج'
      +(canAct('payerEdit')?' <button class="x" title="حذف من التعريفة" onclick="payerTariffDel('+x.id+',&quot;'+esc(t.name)+'&quot;)">✕</button>':'')+'</span>').join(' ')+'</div>':'')+'</td>'
   +'<td>'+payerKindTxt(x.kind)+'</td>'
   +'<td><small>'+(x.contractFrom?fdate(x.contractFrom):'—')+' → '+(x.contractTo?fdate(x.contractTo):'—')
     +(x.contractTo?('<br>'+(dayDiff(x.contractTo,TODAY())<0?'<b style="color:#b91c1c">منتهي</b>':('باقي '+dayDiff(x.contractTo,TODAY())+' يوم'))):'')+'</small></td>'
   +'<td>'+(x.active===0?'<span class=hint>غير مفعّلة</span>':'<b style="color:#0f7b4f">مفعّلة</b>')+'</td>'
   +'<td>'+num(x.cover)+'%</td>'
   +'<td'+(d.due>0?' class=over':'')+'><b>'+num(d.due)+'</b></td><td>'+num(d.paid)+'</td>'
   +'<td'+(d.due>0?' class=over':'')+'>'+num(d.due)+'</td>'
   +'<td><button class="add sm" onclick="go(\'stmt-'+x.id+'\')">كشف حساب</button>'
   +(canAct('payerEdit')?' <button class="add sm grey" onclick="payerTariffAdd('+x.id+')">➕ تعريفة</button>':'')
   +(canAct('payerEdit')?' <button class="add sm grey" onclick="payerToggle('+x.id+')">'+(x.active===0?'تفعيل':'تعطيل')+'</button>':'')
   +(canAct('payerEdit')?' <button class="add sm grey" onclick="payerCfg('+x.id+')">⚙ إعدادات</button>':'')
   +(canAct('payerEdit')?' <button class="add sm grey" onclick="payerCoverAsk('+x.id+')">نسبة التحمل</button>':'')
   +(canAct('payerEdit')?' <button class="add sm grey" onclick="payerDel('+x.id+')">✕</button>':'')
   +'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد جهات — أضف شركة أو تأمين.</p>';
 h+='</div>';
 h+='<div class=sec><h3>تحصيلات الشهر</h3>';
 const m=MONTH();
 const cps=(s.compPays||[]).filter(x=>String(x.date).slice(0,7)===m).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 h+='<p class=hint>إجمالي تحصيل الشركات والتأمين في '+mname(m)+': <b>'+num(compPaySum(s,null,m))+' ج</b></p>';
 h+=cps.length?'<table class=ptbl><tr><th>التاريخ</th><th>الجهة</th><th>المبلغ</th></tr>'
  +cps.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc((payerObj(s,x.payer)||{}).name||'—')+'</td><td>'+num(x.amt)+'</td></tr>').join('')+'</table>':'';
 h+='</div>';
 return h}
window.payerAddAsk=async()=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم الشركة أو جهة التأمين','');if(name===null)return;
 const nm=String(name).trim();if(!nm)return warn('أدخل الاسم','الاسم');
 const cover=await prompt2('نسبة تحمل الجهة من الفاتورة (مثال: 80)','80');
 if(cover===null)return;
 const cv=Math.max(0,Math.min(100,+String(cover).replace(/[^0-9.]/g,'')||0));
 const s=store();
 s.payers.push({id:nid(s,'payers'),name:nm,kind:/تأمين/.test(nm)?'ins':'company',cover:cv,phone:''});
 save(s);render();toast('اتضافت الجهة')};
window.payerDel=async id=>{const s=store();
 if((s.invoices||[]).some(v=>+v.payerId===id))return warn('توجد فواتير على هذه الجهة — لا يمكن حذفها','غير ممكن');
 if(!(await ask('ستُحذف الجهة من القائمة.','حذف الجهة؟','احذف')))return;
 softDel(s,'payers',id);save(s);render()};
window.payerCoverAsk=async id=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const s=store(),x=payerObj(s,id);if(!x)return;
 const v=await prompt2('نسبة تحمل الجهة من الفاتورة %',String(x.cover||0));if(v===null)return;
 const n=Math.max(0,Math.min(100,+String(v).replace(/[^0-9.]/g,'')||0));
 const old=r2(x.cover);x.cover=n;
 AUD('cfg','جهة دفع',id,'نسبة تحمل '+x.name+' من '+num(old)+'% إلى '+num(n)+'%');
 save(s);render();toast('اتحدثت النسبة')};
window.payerToggle=async id=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const s=store(),x=payerObj(s,id);if(!x)return;
 const on=x.active===0;
 if(on&&!(await ask('تفعيل «'+x.name+'» كجهة دفع في الفواتير؟ متأكد إن التعاقد خلص؟','تفعيل الجهة؟','فعّل')))return;
 x.active=on?1:0;x.activeAt=on?NOWT():'';
 AUD('cfg','جهة دفع',id,(on?'تفعيل':'تعطيل')+' جهة «'+x.name+'»');
 save(s);render();toast(on?'الجهة اتفعّلت':'الجهة اتعطّلت')};
window.payerTariffAdd=async id=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const s=store(),x=payerObj(s,id);if(!x)return;
 const nm=await prompt2('اسم الخدمة في تعريفة الجهة (نفس اسم الخدمة عندك)','');if(nm===null)return;
 if(!String(nm).trim())return warn('اكتب اسم الخدمة','الخدمة');
 const pr=await prompt2('سعر الجهة للخدمة (ج)','');if(pr===null)return;
 const chk=moneyNum(pr,'سعر التعريفة');if(!chk.ok)return warn(chk.msg,'سعر التعريفة');
 x.tariff=Array.isArray(x.tariff)?x.tariff:[];
 const hit=x.tariff.find(t=>t.name===String(nm).trim());
 if(hit)hit.price=chk.val;else x.tariff.push({name:String(nm).trim(),price:chk.val});
 AUD('cfg','تعريفة جهة',id,'سعر «'+String(nm).trim()+'» في تعريفة '+x.name+' = '+num(chk.val)+' ج');
 save(s);render();toast('اتضافت للتعريفة')};
window.payerTariffDel=async(id,nm)=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const s=store(),x=payerObj(s,id);if(!x||!Array.isArray(x.tariff))return;
 x.tariff=x.tariff.filter(t=>t.name!==nm);AUD('cfg','تعريفة جهة',id,'حذف «'+nm+'» من تعريفة '+x.name);
 save(s);render()};
window.payerCfg=async id=>{if(!canAct('payerEdit'))return toast('غير مسموح');
 const s=store(),x=payerObj(s,id);if(!x)return;
 const from=await prompt2('بداية العقد (YYYY-MM-DD) — سيبه فاضي لو لسه',x.contractFrom||'');if(from===null)return;
 const to=await prompt2('نهاية العقد (YYYY-MM-DD) — العقد أقصاه ٣ سنوات',x.contractTo||'');if(to===null)return;
 const hn=await prompt2('مهلة الموافقة للحالات العادية (ساعات)',String((x.auth&&x.auth.normal)||48));if(hn===null)return;
 const hu=await prompt2('مهلة الموافقة للحالات العاجلة (ساعات)',String((x.auth&&x.auth.urgent)||2));if(hu===null)return;
 const sh=await prompt2('نسبة تحمل المريض % (سيبه فاضي = حسب العقد، مفيش افتراضي في النظام)',''+(x.patientShare!=null?x.patientShare:''));if(sh===null)return;
 const df=String(from||'').trim(),dt=String(to||'').trim();
 if(df&&!/^\d{4}-\d{2}-\d{2}$/.test(df))return warn('تاريخ البداية لازم يكون بالشكل 2027-01-01','العقد');
 if(dt&&!/^\d{4}-\d{2}-\d{2}$/.test(dt))return warn('تاريخ النهاية لازم يكون بالشكل 2029-12-31','العقد');
 if(df&&dt){
  if(dt<df)return warn('نهاية العقد ('+dt+') قبل بدايته ('+df+')','العقد');
  const lim=new Date(df+'T00:00:00');lim.setFullYear(lim.getFullYear()+3);
  const limS=lim.toISOString().slice(0,10);
  if(dt>limS)return warn('مدة العقد أقصاها ٣ سنوات: من '+df+' لأقصى '+limS+'. عدّل تاريخ النهاية.','العقد');
 }
 x.contractFrom=df;x.contractTo=dt;
 x.auth={normal:Math.max(1,+hn||48),urgent:Math.max(1,+hu||2)};
 x.patientShare=(String(sh).trim()==='')?null:Math.max(0,Math.min(100,+String(sh).replace(/[^0-9.]/g,'')||0));
 AUD('cfg','جهة دفع',id,'إعدادات '+x.name+' — عقد '+(x.contractFrom||'—')+' إلى '+(x.contractTo||'—')
  +' — مهل '+x.auth.normal+'/'+x.auth.urgent+' ساعة'+(x.patientShare!=null?' — تحمل المريض '+x.patientShare+'%':''));
 save(s);render();toast('اتحفظت إعدادات الجهة')};
window.payerCover=async(id,val)=>{const s=store(),x=payerObj(s,id);if(!x)return;
 const v=Math.max(0,Math.min(100,+val||0));if(v===+x.cover)return;
 x.cover=v;save(s);render();toast('اتحدثت النسبة')};
window.payerPayAsk=async id=>{const s=store(),x=payerObj(s,id);if(!x)return;
 const d=compDue(s,id);
 const v=await prompt2('المبلغ المحصل من '+x.name+' (المستحق '+num(d.due)+' ج)','');
 if(v===null)return;
 const amt=+String(v).replace(/[^0-9.]/g,'');
 if(!(amt>0))return warn('أدخل مبلغ صح','التحصيل');
 s.compPays.push({id:nid(s,'compPays'),payer:id,amt:r2(amt),date:TODAY(),at:NOWT(),
  by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);render();toast('تم التسجيل التحصيل')};
function VStmt(id){const s=store(),x=payerObj(s,id);
 if(!x)return '<p class=hint>الجهة غير موجودة. <a href="#" onclick="go(\'insurance\');return false">رجوع</a></p>';
 const d=compDue(s,id);
 const invs=(s.invoices||[]).filter(v=>+v.payerId===id).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const pays=(s.compPays||[]).filter(p=>+p.payer===id).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const invRows=invs.map(v=>{const p=pat(s,v.patient);
   return [fdate(v.date),v.no,p?p.name:'—',{html:num(invTotal(v))},{html:num(v.compShare)}]});
 const payRows=pays.map(p=>[fdate(p.date),{html:num(p.amt)},p.note||'']);
 return '<div class=crumb><a href="#" onclick="go(\'insurance\');return false">← الشركات والتأمين</a></div>'
 +PRINT.doc({title:'كشف حساب جهة',sub:x.name,
   meta:['النوع : <b>'+payerKindTxt(x.kind)+'</b>','نسبة التحمل : <b>'+num(x.cover)+'%</b>','التاريخ : '+fdate(TODAY())],
   body:'<div class=doc-sub style="margin:8px 0 6px">الفواتير</div>'
    +(invs.length?PRINT.tbl([{t:'التاريخ',w:'18%'},{t:'فاتورة',w:'16%'},{t:'المريض',w:'34%'},{t:'الإجمالي'},{t:'تحمل الجهة'}],invRows):'<p class=hint>لا توجد فواتير.</p>')
    +'<div class=doc-sub style="margin:12px 0 6px">التحصيلات</div>'
    +(pays.length?PRINT.tbl([{t:'التاريخ',w:'22%'},{t:'المبلغ (ج)',w:'24%'},{t:'ملاحظات'}],payRows):'<p class=hint>لا توجد تحصيلات.</p>'),
   totals:[{k:'إجمالي المستحق',v:d.inv},{k:'المحصل',v:d.paid},{k:'الباقي',v:d.due,grand:true}],
   signs:['الحسابات','الجهة']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(d.due>0&&canAct('payerEdit')?'<button class="add sm" onclick="payerPayAsk('+x.id+')">💰 تسجيل تحصيل</button> ':'')
 +'<button class="add sm grey" onclick="go(\'insurance\')">رجوع</button></div>'}
function VPatientPayer(s,p){
 if(!(s.payers||[]).length)return '';
 const cur=+((p.payerId)||0),py=payerObj(s,cur);
 return '<div class=sec><h3>🏢 جهة الدفع</h3><div class=panel>'
 +'<label>الجهة<select onchange="patPayerSet('+p.id+',this.value)"><option value=0 '+(cur?'':'selected')+'>نقدي (المريض)</option>'
 +(s.payers||[]).filter(payerActive).map(x=>'<option value="'+x.id+'" '+(cur===x.id?'selected':'')+'>'+esc(x.name)+' — '+payerKindTxt(x.kind)+'</option>').join('')+'</select></label>'
 +(cur?'<label>نسبة تحمل الجهة % (المريض بيدفع الباقي)<input type=number min=0 max=100 value="'+(p.cover!=null&&p.cover!==''?p.cover:(py?py.cover:0))+'" onchange="patCoverSet('+p.id+',this.value)"></label>':'')
 +'<p class=hint>لو المريض على شركة أو تأمين، الفواتير الجديدة بتتحسب عليه بنسبة التحمل أوتوماتيك.</p></div></div>'}
window.patPayerSet=(pid,v)=>{const s=store(),p=pat(s,pid);if(!p)return;
 p.payerId=+v||0;
 if(!p.payerId){p.cover=''}else{const py=payerObj(s,p.payerId);if(py&&(p.cover==null||p.cover===''))p.cover=py.cover}
 save(s);render()};
window.patCoverSet=(pid,v)=>{const s=store(),p=pat(s,pid);if(!p)return;
 p.cover=Math.max(0,Math.min(100,+v||0));save(s);render()};

/* ===== التوجيه ===== */
const TABS={devset:'GAMA SOLUTIONS',today:'الرئيسية',patients:'المرضى',queue:'العيادات',inpatient:'الداخلي',board:'لوحة الغرف',nursing:'التمريض',er:'الطوارئ',or:'العمليات',orders:'الطلبات',lab:'المعمل والأشعة',materials:'المشتريات',insurance:'الشركات',claims:'المطالبات',hr:'الموظفين',honor:'لوحة الشرف',payroll:'المرتبات',invoices:'الفواتير',stock:'المخزون',stkloc:'أماكن التخزين',pharmacy:'الصيدلية',accounts:'الحسابات',reports:'التقارير',kpi:'مؤشرات التشغيل',activity:'مركز النشاط',incidents:'الحوادث',assets:'الأصول والإهلاك',maintenance:'الصيانة والأجهزة',quality:'الجودة',calibration:'معايرة الأجهزة',infection:'ترصد العدوى',incubators:'الحضانات',morgue:'المشرحة',ambulance:'الإسعاف',banks:'الخزينة والبنوك',petty:'العهد النثرية',att:'الحضور والانصراف',attimp:'استيراد بصمات',attmobile:'بصمة موبايل',attdev:'جهاز البصمة',attset:'إعداد الحضور',attunmatched:'بصمات غير مطابقة',shifts:'الورديات',shiftgrid:'توزيع الورديات',shiftswap:'تبديل الورديات',units:'الهيكل التنظيمي',empdocs:'مستندات الموظفين',ins:'التأمينات الاجتماعية',leaves:'الإجازات',ot:'الوقت الإضافي',pen:'الجزاءات والمكافآت',custody:'عهد الموظفين',chat:'الشات',settings:'الإعدادات',mkt:'التسويق والافتتاح',ct:'العضويات والعقود',meals:'المطبخ والوجبات'};

/* ===== 0.36.0: الأقسام الكبيرة — كل قسم تحته شاشاته ===== */
const GROUPS=[
 {k:'medical', t:'المرضى والعيادات', ic:'users', d:'المرضى · العيادات · الداخلي · التمريض · الطوارئ', items:['patients','queue','inpatient','board','nursing','er']},
 {k:'clinical',t:'الخدمات الطبية',  ic:'lab',   d:'العمليات · الطلبات · المعمل والأشعة · الحضانات · المشرحة', items:['or','orders','lab','incubators','morgue','meals']},
 {k:'hr',      t:'الموارد البشرية',  ic:'hr',    d:'الهيكل · الموظفين · الحضور · الإجازات · الإضافي · الجزاءات · المرتبات', items:['units','hr','honor','att','shifts','empdocs','ins','leaves','ot','pen','payroll']},
 {k:'money',   t:'الحسابات والمالية', ic:'cash',  d:'الفواتير · الشركات · المطالبات · الخزينة والبنوك · العهد · الحسابات', items:['invoices','insurance','claims','banks','petty','custody','accounts','ct','mkt']},
 {k:'store',   t:'المخازن والمشتريات', ic:'box',  d:'المخزون · الصيدلية · المشتريات', items:['stock','stkloc','pharmacy','materials']},
 {k:'assets',  t:'الأصول والصيانة',  ic:'gear',  d:'الأصول والإهلاك · الصيانة والأجهزة · الإسعاف', items:['assets','maintenance','calibration','ambulance']},
 {k:'quality', t:'الجودة',           ic:'shield',d:'مؤشرات · جولات تفتيش · شكاوى', items:['quality','infection']},
 {k:'more',    t:'التقارير والسجلات', ic:'rep',   d:'التقارير · الحوادث · الشات', items:['reports','kpi','activity','incidents','chat']}
];
function groupOf(pg){for(const g of GROUPS){if(g.items.indexOf(pg)>=0)return g}return null}
function groupsOn(){return GROUPS.map(g=>({g:g,items:g.items.filter(k=>canPage(k))})).filter(x=>x.items.length)}
/* ===== 0.36.0: سجلات الأقسام الجديدة (أصول · صيانة · جودة · حضانات · مشرحة · إسعاف) ===== */
const REGS={
 assets:{t:'الأصول والإهلاك',ico:'gear',d:'كل أصل بقيمته وإهلاكه السنوي وقيمته الدفترية',
  f:[['code','الكود','t'],['name','اسم الأصل','t'],['date','تاريخ الشراء','d'],['cost','القيمة (ج)','n'],['life','العمر بالسنين','n'],['dept','القسم','t']],
  cols:['الكود','الأصل','تاريخ الشراء','القيمة','إهلاك سنوي','القيمة الدفترية'],
  row:x=>[esc(x.code||'—'),esc(x.name||''),fdate(x.date),num(x.cost),num(depAnnual(x)),num(depBook(x))]},
 maintenance:{t:'الصيانة والأجهزة',ico:'gear',d:'أعمال الصيانة الوقائية والإصلاحات وتكلفتها',
  f:[['device','الجهاز / الأصل','t'],['code','الكود','t'],['date','التاريخ','d'],['kind','النوع (وقائية/إصلاح)','t'],['tech','الفني / الشركة','t'],['cost','التكلفة (ج)','n'],['status','الحالة','t']],
  cols:['الجهاز','الكود','التاريخ','النوع','الفني','التكلفة','الحالة'],
  row:x=>[esc(x.device||''),esc(x.code||'—'),fdate(x.date),esc(x.kind||''),esc(x.tech||'—'),num(x.cost),esc(x.status||'')]},
 quality:{t:'الجودة',ico:'shield',d:'جولات تفتيش · شكاوى · مؤشرات واجراءات تصحيحية',
  f:[['kind','النوع (جولة/شكوى/مؤشر)','t'],['date','التاريخ','d'],['unit','القسم','t'],['desc','الوصف','t'],['action','الإجراء التصحيحي','t'],['status','الحالة','t']],
  cols:['النوع','التاريخ','القسم','الوصف','الإجراء','الحالة'],
  row:x=>[esc(x.kind||''),fdate(x.date),esc(x.unit||'—'),esc(x.desc||''),esc(x.action||'—'),esc(x.status||'')]},
 incubators:{t:'الحضانات',ico:'bed',d:'حضانات الأطفال: رقم الحضانة والمريض والحالة',
  f:[['no','رقم الحضانة','t'],['patient','المريض','t'],['doctor','الدكتور','t'],['date','تاريخ الدخول','d'],['status','الحالة (مشغولة/فاضية)','t']],
  cols:['رقم الحضانة','المريض','الدكتور','تاريخ الدخول','الحالة'],
  row:x=>[esc(x.no||''),esc(x.patient||'—'),esc(x.doctor||'—'),fdate(x.date),esc(x.status||'')]},
 morgue:{t:'المشرحة',ico:'shield',d:'سجل المشرحة: الاستلام والحفظ والتسليم',
  f:[['no','رقم المشرحة','t'],['name','الاسم','t'],['date','التاريخ','d'],['cause','سبب الوفاة','t'],['status','الحالة (محفوظ/اتسلم)','t'],['note','ملاحظات','t']],
  cols:['رقم','الاسم','التاريخ','السبب','الحالة','ملاحظات'],
  row:x=>[esc(x.no||''),esc(x.name||''),fdate(x.date),esc(x.cause||'—'),esc(x.status||''),esc(x.note||'—')]},
 calibration:{t:'معايرة الأجهزة',ico:'gear',d:'معايرة الأجهزة الطبية وشهادات المعايرة وتواريخها',
  f:[['device','الجهاز','t'],['code','الكود/الرقم التسلسلي','t'],['date','تاريخ المعايرة','d'],['next','المعايرة القادمة','d'],['result','النتيجة (مطابق/غير مطابق)','t'],['tech','جهة المعايرة','t'],['note','ملاحظات','t']],
  cols:['الجهاز','الكود','تاريخ المعايرة','المعايرة القادمة','النتيجة','الجهة'],
  row:x=>[esc(x.device||''),esc(x.code||'—'),fdate(x.date),fdate(x.next||''),esc(x.result||'—'),esc(x.tech||'—')]},
 infection:{t:'ترصد العدوى والتبليغ',ico:'shield',d:'العدوى المكتسبة والتبليغ الإجباري عن الأحداث',
  f:[['kind','النوع (عدوى مكتسبة/تبليغ إجباري/وبائي)','t'],['date','التاريخ','d'],['dept','القسم','t'],['patient','المريض','t'],['organism','الميكروب/التشخيص','t'],['action','الإجراء المتخذ','t'],['status','الحالة','t']],
  cols:['النوع','التاريخ','القسم','المريض','الميكروب','الإجراء','الحالة'],
  row:x=>[esc(x.kind||''),fdate(x.date),esc(x.dept||'—'),esc(x.patient||'—'),esc(x.organism||'—'),esc(x.action||'—'),esc(x.status||'')]},
 ambulance:{t:'الإسعاف',ico:'er',d:'سيارات الإسعاف والرحلات والسواقين',
  f:[['car','السيارة','t'],['plate','اللوحة','t'],['date','التاريخ','d'],['from','من','t'],['to','إلى','t'],['patient','المريض','t'],['driver','السواق','t'],['status','الحالة','t']],
  cols:['السيارة','اللوحة','التاريخ','من','إلى','المريض','السواق','الحالة'],
  row:x=>[esc(x.car||''),esc(x.plate||'—'),fdate(x.date),esc(x.from||'—'),esc(x.to||'—'),esc(x.patient||'—'),esc(x.driver||'—'),esc(x.status||'')]}
};
function regList(k){const s=store();return (s[k]||[])}
function depAnnual(x){const c=+x.cost||0,l=+x.life||0;return l>0?Math.round(c/l):0}
function depBook(x){const c=+x.cost||0,l=+x.life||0;if(!l)return c;
 const d0=x.date?new Date(x.date):null;if(!d0||isNaN(d0))return c;
 const yrs=Math.max(0,(Date.now()-d0.getTime())/(365.25*24*3600*1000));
 return Math.max(0,Math.round(c-(c/l)*Math.min(yrs,l)))}
function regTable(k){const R=REGS[k],list=regList(k);
 if(!list.length)return '<p class=hint>لا توجد سجلات بعد — اضغط «إضافة».</p>';
 return '<table class=ptbl><tr>'+R.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'<th></th></tr>'
  +list.map(x=>'<tr'+(x.status==='ملغي'?' style="opacity:.55"':'')+'>'+R.row(x).map(c=>'<td>'+c+'</td>').join('')
   +'<td>'+(x.status==='ملغي'?'<small class=over>ملغي</small>':'<button class="add sm grey" onclick="regDel(\''+k+'\','+x.id+')">إلغاء</button>')+'</td></tr>').join('')+'</table>'}
function VReg(k){const R=REGS[k];if(!R)return '<div class=panel><p class=hint>الشاشة غير موجودة.</p></div>';
 let h='<div class=mtop><h3>'+ICO[R.ico]+' '+esc(R.t)+'</h3>'
  +(canAct('deptEdit')?'<button class=add onclick="regAdd(\''+k+'\')">➕ إضافة</button>':'')+'</div>';
 h+='<p class=hint>'+esc(R.d)+'</p>';
 if(regFormK===k)h+=regFormHTML(k);
 const list=regList(k);
 h+='<div class=cards><div class=card><small>عدد السجلات</small><b>'+list.length+'</b></div>'
  +(k==='assets'?'<div class=card><small>إجمالي القيمة</small><b>'+num(list.reduce((t,x)=>t+(+x.cost||0),0))+'</b></div>'
    +'<div class=card><small>القيمة الدفترية</small><b>'+num(list.reduce((t,x)=>t+depBook(x),0))+'</b></div>'
    +'<div class=card><small>إهلاك السنة</small><b>'+num(list.reduce((t,x)=>t+depAnnual(x),0))+'</b></div>'
   :k==='maintenance'?'<div class=card><small>إجمالي تكلفة الصيانة</small><b>'+num(list.reduce((t,x)=>t+(+x.cost||0),0))+'</b></div>'
   :k==='quality'?'<div class=card><small>مفتوحة</small><b>'+list.filter(x=>!/مغلق|تم/i.test(String(x.status||''))).length+'</b></div>'
   :'')+'</div>';
 h+='<div class=sec>'+regTable(k)+'</div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="regPrint(\''+k+'\')">'+ICO.printer+' طباعة A4</button></div>';
 return h}
/* 0.36.9: إضافة السجل في نموذج واحد بدل صناديق متتابعة */
let regFormK=null;
const regOptsFor=(k,key)=>{const st=store();
 if(key==='status')return ['مفتوح','شغال','مغلق','تم'];
 if(key==='kind')return k==='maintenance'?['وقائية','إصلاح']:['جولة','شكوى','مؤشر'];
 if(key==='unit')return (st.units||[]).map(u=>u.name).concat((st.departments||[]).map(d=>d.name)).filter(Boolean);
 if(key==='dept')return (st.departments||[]).map(d=>d.name).filter(Boolean);
 if(key==='doctor')return (st.doctors||[]).map(d=>d.name).concat((st.employees||[]).filter(e=>/دكتور|طبيب/.test(String(e.job||''))).map(e=>e.name));
 if(key==='tech')return (st.maintenance||[]).map(x=>x.tech).filter(Boolean);
 if(key==='device')return (st.assets||[]).map(a=>a.name).filter(Boolean).concat((st.maintenance||[]).map(x=>x.device).filter(Boolean));
 if(key==='patient')return (st.patients||[]).slice(-200).map(p=>p.name).filter(Boolean);
 if(key==='cause')return ['هبوط حاد في الدورة الدموية','فشل تنفسي','جلطة قلبية','نزيف دماغي','فشل كلوي','أخرى'];
 if(key==='driver')return (st.employees||[]).filter(e=>/سواق|سائق/.test(String(e.job||''))).map(e=>e.name);
 if(key==='car')return (st.ambulance||[]).map(x=>x.car).filter(Boolean);
 return null};
function regFormHTML(k){const R=REGS[k];if(!R)return '';
 let h='<form class=fcard onsubmit="regSave(event,\''+k+'\')"><h3>➕ إضافة — '+esc(R.t)+'</h3>';
 for(const [key,label,type] of R.f){
  const opts=regOptsFor(k,key);
  if(opts&&opts.length)h+='<label>'+esc(label)+'<select name="'+key+'">'+opts.map(o=>'<option>'+esc(o)+'</option>').join('')+'</select></label>';
  else if(type==='d')h+='<label>'+esc(label)+'<input type=date name="'+key+'" value="'+TODAY()+'"></label>';
  else if(type==='n')h+='<label>'+esc(label)+'<input type=number step=any min=0 name="'+key+'"></label>';
  else h+='<label>'+esc(label)+'<input name="'+key+'" autocomplete=off></label>'}
 h+='<div class=fbtns><button class=add>حفظ</button> <button type=button class="add sm grey" onclick="regCancel()">إلغاء</button></div></form>';
 return h}
window.regAdd=k=>{const R=REGS[k];if(!R)return;
 if(!canAct('deptEdit'))return toast('غير مسموح لك بالإضافة');
 regFormK=k;render();setTimeout(()=>{const el=document.querySelector('.fcard input,.fcard select');if(el)el.focus()},60)};
window.regCancel=()=>{regFormK=null;render()};
window.regSave=async(ev,k)=>{ev.preventDefault();const R=REGS[k];if(!R)return;
 if(!canAct('deptEdit'))return toast('غير مسموح لك بالإضافة');
 const f=Object.fromEntries(new FormData(ev.target)),o={};
 for(const [key,label,type] of R.f){
  const raw=f[key]===undefined?'':String(f[key]).trim();
  o[key]=type==='n'?(+raw.replace(/[^0-9.]/g,'')||0):raw}
 if(!Object.values(o).some(v=>v!==''&&v!==0))return warn('لا توجد بيانات','الإضافة');
 const s=store();if(!s[k])s[k]=[];
 s[k].push(Object.assign({id:nid(s,k),at:NOWT(),by:(curUser()||{}).name||''},o));
 save(s);regFormK=null;render();toast('تمت الإضافة السجل')};
window.regDel=async(k,id)=>{const s=store(),x=(s[k]||[]).find(y=>+y.id===id);if(!x)return;
 if(!canAct('deptEdit'))return toast('غير مسموح');
 /* 0.36.15: مفيش حذف — إلا تصحيح إدخال في نفس اليوم وبموافقة المدير */
 /* 0.36.39: مفيش حذف نهائي خالص — حتى تصحيح نفس اليوم بقى إلغاء بسبب */
 const sameDay=String(x.at||'').slice(0,10)===TODAY()||String(x.date||'')===TODAY();
 const why=await prompt2('سبب الإلغاء (السجل هيفضل ظاهر ومعلّم «ملغي»)','');if(why===null||!String(why).trim())return;
 x.status='ملغي';x.cancelReason=String(why).trim();x.canceledAt=new Date().toISOString();x.canceledBy=(curUser()||{}).name||'';
 AUD('edit',REGS[k]?REGS[k].t:k,x.id,'إلغاء سجل — '+x.cancelReason);
 save(s);render();toast('اتلغى السجل وفضل في القائمة')};
/* 0.36.20: تبليغ حدث جسيم (جهار) — خطاب جاهز + مهلة ٤٨ ساعة + تحليل سبب جذري ٤٥ يوم */
function jciDue(r){const d=new Date(String(r.date||TODAY())+'T00:00:00');
 const rep=new Date(d.getTime()+48*3600*1000),rca=new Date(d.getTime()+45*86400000);
 const f=x=>x.getFullYear()+'-'+pad2(x.getMonth()+1)+'-'+pad2(x.getDate());
 return {rep:f(rep),rca:f(rca)}}
window.jciReport=async id=>{const s=store(),r=(s.incidents||[]).find(x=>+x.id===+id);if(!r)return;
 if(!canAct('incEdit'))return toast('غير مسموح');
 const due=jciDue(r);
 if(!(await ask('هيتعمل خطاب تبليغ حدث جسيم لجهار بمهلة إبلاغ '+fdate(due.rep)+' وتحليل سبب جذري قبل '+fdate(due.rca)+'. تكمل؟','تبليغ جهار','اعمل الخطاب')))return;
 r.jci={at:new Date().toISOString(),by:(curUser()||{}).name||'',dueRep:due.rep,dueRca:due.rca,status:'مبلّغ'};
 AUD('edit','حادث',r.id,'تبليغ حدث جسيم لجهار — مهلة '+due.rep);
 save(s);jciPrint(id);toast('اتسجل التبليغ وطلع الخطاب')};
window.jciRca=async id=>{const s=store(),r=(s.incidents||[]).find(x=>+x.id===+id);if(!r||!r.jci)return;
 if(!canAct('incEdit'))return toast('غير مسموح');
 const root=await prompt2('السبب الجذري (Root cause)','');if(root===null||!String(root).trim())return;
 const act=await prompt2('الإجراءات التصحيحية المتفق عليها','');if(act===null)return;
 r.jci.root=String(root).trim();r.jci.rcaAct=String(act||'').trim();r.jci.rcaAt=new Date().toISOString();r.jci.status='تم التحليل';
 AUD('edit','حادث',r.id,'تحليل سبب جذري — '+r.jci.root.slice(0,80));save(s);render();toast('اتسجل التحليل')};
window.jciPrint=id=>{const s=store(),r=(s.incidents||[]).find(x=>+x.id===+id);if(!r)return;
 const c=s.cfg||{},p=r.patient?pat(s,r.patient):null,due=jciDue(r);
 const body='<p style="text-align:center;font-weight:700">خطاب تبليغ عن حدث جسيم — جهار</p>'
  +'<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:30%">اسم المستشفى</th><td>'+esc(c.name||'')+'</td></tr>'
  +'<tr><th>رقم السجل</th><td>'+esc(String(r.id))+'</td></tr>'
  +'<tr><th>تاريخ الحدث</th><td>'+fdate(r.date)+'</td></tr>'
  +'<tr><th>نوع الحدث</th><td>'+esc(r.kind||'')+' — '+esc(r.type||'')+'</td></tr>'
  +'<tr><th>درجة الجسامة</th><td>'+esc(r.severity||'')+'</td></tr>'
  +'<tr><th>المكان</th><td>'+esc(r.place||'')+'</td></tr>'
  +'<tr><th>المريض</th><td>'+(p?esc(p.name)+' — ملف '+esc(p.no||''):'—')+'</td></tr>'
  +'<tr><th>وصف الحدث</th><td>'+esc(r.desc||'')+'</td></tr>'
  +'<tr><th>الإجراءات الفورية</th><td>'+esc(r.actions||'')+'</td></tr>'
  +'<tr><th>مهلة الإبلاغ (٤٨ ساعة)</th><td><b>'+fdate(due.rep)+'</b></td></tr>'
  +'<tr><th>مهلة تحليل السبب الجذري (٤٥ يوم)</th><td><b>'+fdate(due.rca)+'</b></td></tr>'
  +(r.jci&&r.jci.root?'<tr><th>السبب الجذري</th><td>'+esc(r.jci.root)+'</td></tr>':'')
  +(r.jci&&r.jci.rcaAct?'<tr><th>الإجراءات التصحيحية</th><td>'+esc(r.jci.rcaAct)+'</td></tr>':'')
  +'<tr><th>مُبلِّغ</th><td>'+esc((r.jci&&r.jci.by)||r.by||'')+'</td></tr>'
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>تبليغ حدث جسيم</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'تبليغ حدث جسيم — جهار',sub:'إقرار الجودة وسلامة المرضى',body:body,signs:['مسؤول الجودة','مدير المستشفى']})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.regPrint=k=>{const R=REGS[k];if(!R)return;
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 const list=regList(k);
 const body='<table class="inv-tbl"><thead><tr>'+R.cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'
  +list.map(x=>'<tr>'+R.row(x).map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>'+esc(R.t)+'</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:R.t,sub:'عدد السجلات: '+list.length,body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};

/* ===== 0.36.1: الخزينة والبنوك + الحضور والانصراف ===== */
const CASH_SRC={inv:'فاتورة',pay:'تحصيل',exp:'مصروف',spay:'سداد مورد',ppay:'صرف مرتبات',pr:'كشف رواتب',adv:'سلفة',po:'أمر شراء',dep:'إهلاك',man:'تسوية يدوية',ref:'مرتجع',chg:'خدمة على حساب مريض',disp:'صرف دواء',ct:'عضوية',meal:'وجبة',tr:'تحويل'};
function cashSrcTxt(src){const k=String(src||'').split(':')[0];return CASH_SRC[k]||'الحركة التلقائية من النظام'}
/* 0.36.24: سجل حركة الخزينة — كل حركة داخلة أو خارجة من الخزائن والبنوك بالرصيد الجاري */
function cashLog(s){
 const ids=[accIdOf(s,ACCC.cash),accIdOf(s,ACCC.bank)].filter(x=>+x>0);
 const openTot=r2((s.banks||[]).filter(b=>b.active!==0).reduce((t,b)=>t+(+b.opening||0),0));
 const out=[];
 ledger(s).forEach(e=>{if(String(e.src||'').indexOf('bankopen:')===0)return; /* 0.36.25: الافتتاحي محسوب مرة واحدة */
  (e.lines||[]).forEach(l=>{if(ids.indexOf(+l.acc)<0)return;
  const dr=r2(+l.dr||0),cr=r2(+l.cr||0);if(!dr&&!cr)return;
  out.push({date:e.date,desc:e.desc,src:e.src,dr:dr,cr:cr})})});
 out.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 let run=openTot;out.forEach(x=>{run=r2(run+x.dr-x.cr);x.bal=run});
 let ledgerBal=null;
 try{const M=accMap(s);ledgerBal=r2(ids.reduce((t,id)=>t+accBalOf(M,id),0))}catch(e){}
 return {openTot:openTot,rows:out,close:r2(run),ledgerBal:ledgerBal,
  gap:(ledgerBal===null?null:r2(run-ledgerBal))}}
function VBankLog(){const s=store(),L=cashLog(s);
 const rows=L.rows.slice().reverse();
 const din=r2(L.rows.reduce((t,x)=>t+x.dr,0)),dout=r2(L.rows.reduce((t,x)=>t+x.cr,0));
 let h='<div class=mtop><h3>'+ICO.cash+' سجل حركة الخزينة</h3></div>';
 h+='<p class=hint>كل حركة داخلة أو خارجة من الخزائن والبنوك — من الفواتير والتحصيل والمصروفات والمرتبات، والتسويات اليدوية. الرصيد بيتحدّث مع كل حركة.</p>';
 if(L.gap!==null&&Math.abs(L.gap)>0.01)
  h+='<div class="panel" style="border-color:#c00"><b style="color:#c00">تنبيه: الرصيد الجاري مش مطابق لرصيد الخزينة في الدفتر.</b>'
   +'<p class=hint>الجاري '+num(L.close)+' ج · الدفتر '+num(L.ledgerBal)+' ج · الفرق '+num(L.gap)+' ج. بلّغ المحاسب قبل الاعتماد على الأرقام.</p></div>';
 h+='<div class=cards><div class=card><small>رصيد بداية التشغيل</small><b>'+num(L.openTot)+'</b></div>'
  +'<div class=card><small>الداخل</small><b>'+num(din)+'</b></div>'
  +'<div class=card><small>الخارج</small><b>'+num(dout)+'</b></div>'
  +'<div class=card><small>الرصيد الحالي</small><b>'+num(L.close)+'</b></div></div>';
 h+='<div class=quick noprint><button class="add" onclick="printBankLog()">'+ICO.printer+' طباعة A4</button>'
  +'<button class="add grey" onclick="go(\'banks\')">رجوع</button></div>';
 h+='<div class=sec><h3>الحركات ('+L.rows.length+')</h3>'
  +(rows.length?'<table class=ptbl><tr><th>التاريخ</th><th>البيان</th><th>المصدر</th><th>داخل</th><th>خارج</th><th>الرصيد</th></tr>'
   +rows.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc(x.desc)+'</td><td><small>'+esc(cashSrcTxt(x.src))+'</small></td>'
    +'<td>'+(x.dr?num(x.dr):'')+'</td><td>'+(x.cr?num(x.cr):'')+'</td><td><b>'+num(x.bal)+'</b></td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد حركات على الخزينة بعد.</p>')+'</div>';
 return h}
window.printBankLog=()=>{
 const s=store(),L=cashLog(s);
 const rows=L.rows.slice().reverse().map(x=>[esc(fdate(x.date)),esc(x.desc),esc(cashSrcTxt(x.src)),x.dr?num(x.dr):'',x.cr?num(x.cr):'',num(x.bal)]);
 const body=PRINT.tbl([{t:'التاريخ'},{t:'البيان'},{t:'المصدر'},{t:'داخل'},{t:'خارج'},{t:'الرصيد'}],rows);
 const html=PRINT.doc({title:'سجل حركة الخزينة',sub:s.cfg.name,meta:['كل الحركات بالرصيد الجاري'],
  body:body,totals:[{k:'رصيد بداية التشغيل',v:L.openTot},{k:'الرصيد الحالي',v:L.close,grand:true}],
  signs:['أمين الخزينة','المحاسب','المدير المالي']});
 accPrint(html,'سجل حركة الخزينة')};
function VBank(){const s=store(),list=(s.banks||[]).filter(b=>b.active!==0);
 const _pend=(s.apprReq||[]).filter(x=>x.status==='pending').length;
 let h='<div class=mtop><h3>'+ICO.cash+' الخزينة والبنوك</h3>'
  +(isAdmin()?'<button class=add onclick="go(\'apprq\')">🔔 طلبات اعتماد'+( _pend?' ('+_pend+')':'')+'</button> ':'')
  +(canAct('cashEdit')?'<button class=add onclick="bankAdd()">➕ خزنة / حساب بنك</button>':'')+'</div>';
 h+='<p class=hint>كل خزنة أو حساب بنك للمستشفى برصيده الافتتاحي. التحصيلات والمصروفات بتتسجل في «الحسابات».</p>';
 const cash=list.filter(b=>b.kind!=='bank'),bk=list.filter(b=>b.kind==='bank');
 h+='<div class=cards><div class=card><small>خزائن نقدية</small><b>'+cash.length+'</b></div>'
  +'<div class=card><small>حسابات بنكية</small><b>'+bk.length+'</b></div>'
  +'<div class=card><small>إجمالي الأرصدة الافتتاحية</small><b>'+num(list.reduce((t,b)=>t+(+b.opening||0),0))+'</b></div></div>';
 h+='<div class=sec><h3>القائمة</h3>';
 h+=list.length?'<table class=ptbl><tr><th>الاسم</th><th>النوع</th><th>رقم الحساب</th><th>رصيد بداية التشغيل</th><th></th></tr>'
  +list.map(b=>'<tr><td><b>'+esc(b.name||'')+'</b></td><td>'+(b.kind==='bank'?'بنك':'نقدية')+'</td><td dir=ltr>'+esc(b.acc||'—')+'</td>'
   +'<td>'+num(b.opening||0)+'</td><td>'+(canAct('cashEdit')?'<button class="add sm grey" onclick="bankDel('+b.id+')">حذف</button>':'')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد خزائن — أضف خزنة رئيسية.</p>';
 h+='</div>';
 const CL=cashLog(s),lastRows=CL.rows.slice(-8).reverse();
 h+='<div class=sec><h3>📜 سجل حركة الخزينة ('+CL.rows.length+')</h3>'
  +(lastRows.length?'<table class=ptbl><tr><th>التاريخ</th><th>البيان</th><th>المصدر</th><th>داخل</th><th>خارج</th><th>الرصيد</th></tr>'
   +lastRows.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc(x.desc)+'</td><td><small>'+esc(cashSrcTxt(x.src))+'</small></td>'
    +'<td>'+(x.dr?num(x.dr):'')+'</td><td>'+(x.cr?num(x.cr):'')+'</td><td><b>'+num(x.bal)+'</b></td></tr>').join('')+'</table>'
   +'<p class=hint>آخر ٨ حركات — الرصيد الحالي '+num(CL.close)+' ج'
    +(CL.gap!==null&&Math.abs(CL.gap)>0.01?' — <b style="color:#c00">تنبيه: مش مطابق لرصيد الدفتر ('+num(CL.ledgerBal)+' ج)</b>':'')+'.</p>'
   :'<p class=hint>لا توجد حركات على الخزينة بعد.</p>')
  +'<div class="panel noprint"><button class="add sm" onclick="go(\'bank-log\')">📜 كل الحركات</button> '
  +'<button class="add sm" onclick="printBankLog()">'+ICO.printer+' طباعة سجل الحركة</button></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="printBanks()">'+ICO.printer+' طباعة A4</button></div>';
 return h}
window.bankAdd=async()=>{if(!canAct('cashEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم الخزنة أو البنك','');if(name===null)return;if(!String(name).trim())return warn('أدخل الاسم','الاسم');
 const kind=await prompt2('النوع: أدخل «بنك» أو «نقدية»','نقدية');if(kind===null)return;
 const acc=await prompt2('رقم الحساب (لو بنك — سيبها فاضية لو نقدية)','');if(acc===null)return;
 const op=await prompt2('الرصيد الافتتاحي (ج)','0');if(op===null)return;
 const s=store();if(!s.banks)s.banks=[];
 s.banks.push({id:nid(s,'banks'),name:String(name).trim(),kind:/بنك/.test(String(kind))?'bank':'cash',
  acc:String(acc).trim(),opening:+String(op).replace(/[^0-9.-]/g,'')||0,active:1});
 save(s);render();toast('اتضافت')};
window.bankDel=async id=>{const s=store(),b=(s.banks||[]).find(x=>+x.id===id);if(!b)return;
 if(!canAct('cashEdit'))return toast('غير مسموح');
 if((s.banks||[]).filter(x=>x.active!==0).length<=1)return warn('يجب أن تبقى خزنة واحدة على الأقل','غير ممكن');
 if(!(await ask('«'+b.name+'» هتتقفل ومش هتظهر في القائمة — رصيدها وحركتها هتفضل في الدفتر.','إقفال الخزنة؟','كمّل')))return;
 /* 0.36.58: إقفال الخزنة بسبب مسجل */
 const why=await prompt2('سبب إقفال الخزنة (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإقفال','السبب');
 b.active=0;b.stopReason=String(why).trim();b.stopBy=(curUser()||{}).name||'';b.stopAt=NOWT();
 AUD('cancel','خزنة',b.id,'إقفال الخزنة '+b.name+' — السبب: '+b.stopReason);
 save(s);render();toast('اتقفلت الخزنة')};
window.printBanks=()=>{const s=store(),list=(s.banks||[]).filter(b=>b.active!==0);
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 const body='<table class="inv-tbl"><thead><tr><th>الاسم</th><th>النوع</th><th>رقم الحساب</th><th>رصيد بداية التشغيل</th></tr></thead><tbody>'
  +list.map(b=>'<tr><td>'+esc(b.name||'')+'</td><td>'+(b.kind==='bank'?'بنك':'نقدية')+'</td><td>'+esc(b.acc||'—')+'</td><td>'+num(b.opening||0)+'</td></tr>').join('')+'</tbody></table>'
  +'<p>إجمالي الأرصدة الافتتاحية: <b>'+num(list.reduce((t,b)=>t+(+b.opening||0),0))+' ج</b></p>';
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>الخزينة والبنوك</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'الخزينة والبنوك',body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};






/* ===== 0.36.6 (دفعة ١): ADT — نقل المريض + خريطة إشغال الأسرّة ===== */
function admFreeBeds(s,dept){return (s.beds||[]).filter(b=>(!dept||+b.dept===+dept)&&!admAtBed(s,b.id))}
function admOcc(s){
 const beds=(s.beds||[]).filter(b=>b.active!==0);
 const used=beds.filter(b=>admAtBed(s,b.id)).length;
 return {total:beds.length,used,free:beds.length-used,pct:beds.length?Math.round(used/beds.length*100):0}}
/* 0.36.9: مسار نقل واحد — الزرار بيفتح شاشة النقل نفسها */
window.admTransfer=id=>{go('admtra-'+id)};
function admTrBedOpts(s,a,dept){
 const beds=(s.beds||[]).filter(b=>b.active!==0&&+b.dept===+dept);
 if(!beds.length)return '<option value="">لا توجد أسرّة في القسم</option>';
 return beds.map(b=>{const occ=admAtBed(s,b.id),isCur=+b.id===+a.bed;
  const pp=occ?pat(s,occ.patient):null;
  const lbl=b.name+(isCur?' — السرير الحالي':occ?' — مشغول: '+((pp&&pp.name)||''):' — فاضي');
  return '<option value="'+b.id+'"'+(occ&&!isCur?' disabled':'')+(isCur?' selected':'')+'>'+esc(lbl)+'</option>'}).join('')}
window.admTrDept=(dept,id)=>{const s=store(),a=admById(s,id);if(!a)return;
 const el=document.getElementById('trBed');if(el)el.innerHTML=admTrBedOpts(s,a,dept)};
window.admStartAt=(dept,bed)=>{PK.adm.pid=0;admDept=+dept;admBed=+bed;go('adm-new')};

/* ===== 0.36.36: لوحة إشغال الأسرّة (Room Board) ===== */
const BED_ST={free:{t:'فاضي',c:'bst-free'},busy:{t:'مشغول',c:'bst-busy'},res:{t:'محجوزة',c:'bst-res'},clean:{t:'تنظيف',c:'bst-clean'},oos:{t:'خارج الخدمة',c:'bst-oos'}};
function bedStatus(s,b){const a=admAtBed(s,b.id);
 if(a)return {k:'busy',a:a};
 if(b.oos)return {k:'oos'};
 if(b.clean)return {k:'clean'};
 if(b.res)return {k:'res'};
 return {k:'free'}}
window.bedClean=async id=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canAct('admit'))return toast('غير مسموح');
 if(admAtBed(s,id))return warn('السرير مشغول — مينفعش يتعلّم للتنظيف','غير ممكن');
 if(!(await ask('تم تعقيم الغرفة؟ هتتحول من «تنظيف» إلى «فاضي».','تأكيد التعقيم','تم التعقيم')))return;
 b.clean=0;b.cleanBy=(curUser()||{}).name||'';b.cleanAt=NOWT();
 AUD('edit','غرفة',id,'تعقيم غرفة '+b.name+' — اتحولت لفاضي');
 save(s);render();toast('الغرفة بقت فاضية')};
window.bedFlag=async(id,k)=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canAct('admit'))return toast('غير مسموح');
 if(admAtBed(s,id))return warn('السرير مشغول','غير ممكن');
 const why=await prompt2(k==='clean'?'سبب تحويل الغرفة للتنظيف':'سبب إخراج الغرفة من الخدمة (صيانة…)','');
 if(why===null)return; if(!String(why).trim())return warn('اكتب السبب','السبب');
 if(k==='clean'){b.clean=1}else{b.oos=1}
 AUD('edit','غرفة',id,(k==='clean'?'تحويل غرفة ':'إخراج غرفة ')+b.name+(k==='clean'?' للتنظيف':' من الخدمة')+' — السبب: '+String(why).trim());
 save(s);render();toast('اتسجلت الحالة')};
/* 0.36.119: حجز الغرفة قبل التنويم وإلغاء الحجز */
window.bedReserve=async id=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canAct('admit'))return toast('غير مسموح');
 if(admAtBed(s,id))return warn('السرير مشغول','غير ممكن');
 const nm=await prompt2('اسم المريض المحجوز له (اختياري)','');
 if(nm===null)return;
 b.res={name:String(nm||'').trim(),at:NOWT()};
 AUD('edit','غرفة',id,'حجز غرفة '+b.name+(nm?' لـ '+String(nm).trim():''));
 save(s);render();toast('اتحجزت الغرفة')};
window.bedUnreserve=async id=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canAct('admit'))return toast('غير مسموح');
 b.res=null;AUD('edit','غرفة',id,'إلغاء حجز غرفة '+b.name);save(s);render();toast('اتلغى الحجز')};
/* تغيير نوع الغرفة من نفس كارت الغرفة (نفس تعريف صفحة الأسعار) */
window.bedSetType=(id,v)=>{if(!canRoomRate())return warn('تعديل نوع الغرفة صلاحية مدير','غير مسموح');
 const s=store(),b=bedObj(s,id);if(!b)return;
 const t=roomTypeOf(s,v);if(!t)return;
 const old=(roomTypeOf(s,b.rtype)||{}).name||'بدون نوع';
 b.rtype=t.id;AUD('edit','غرفة',id,'نوع غرفة '+b.name+' من «'+old+'» إلى «'+t.name+'»');
 save(s);render();toast('نوع الغرفة: '+t.name)};
/* 0.36.119: رجوع سعر الغرفة لسعر النوع (لو كان متحدد سعر خاص للغرفة) */
window.bedPriceClear=id=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canRoomRate())return warn('تعديل أسعار الغرف صلاحية مدير','غير مسموح');
 b.price=null;AUD('edit','غرفة',id,'إرجاع سعر غرفة '+b.name+' لسعر نوعها');
 save(s);render();toast('رجع سعر النوع')};
window.bedBack=async id=>{const s=store(),b=bedObj(s,id);if(!b)return;
 if(!canAct('admit'))return toast('غير مسموح');
 b.oos=0;b.clean=0;
 AUD('edit','غرفة',id,'رجوع غرفة '+b.name+' للخدمة');save(s);render();toast('الغرفة رجعت للخدمة')};
window.boardSet=(k,v)=>{window.__boardF=window.__boardF||{};if(v)window.__boardF[k]=v;else delete window.__boardF[k];render()};
function boardRows(s){
 const F=window.__boardF||{};
 const q=String(F.q||'').trim();
 const out=[];
 (s.departments||[]).forEach(d=>{
  if(F.dept&&+F.dept!==+d.id)return;
  (s.beds||[]).filter(b=>+b.dept===+d.id).forEach(b=>{
   const st=bedStatus(s,b),rt=bedRate(s,b.id);
   if(F.st&&st.k!==F.st)return;
   if(F.rt&&+F.rt!==+(b.rtype||0))return;
   const p=st.a?pat(s,st.a.patient):null;
   if(q&&!(String(b.name||'').indexOf(q)>=0||(p&&String(p.name||'').indexOf(q)>=0)))return;
   out.push({b,st,rt,p,d})})});
 return out}
function VBoard(){const s=store(),rows=boardRows(s),F=window.__boardF||{};
 const all=(s.beds||[]).filter(b=>!(b.deleted));
 const stAll=all.map(b=>bedStatus(s,b).k);
 const busy=stAll.filter(k=>k==='busy').length,free=stAll.filter(k=>k==='free').length,clean=stAll.filter(k=>k==='clean').length,oos=stAll.filter(k=>k==='oos').length,res=stAll.filter(k=>k==='res').length;
 const pct=all.length?Math.round(busy/all.length*100):0;
 let h='<div class=mtop><h3>🛏 لوحة إشغال الغرف</h3>'
  +'<button class="add sm" onclick="printBoard()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class="cards bdcards">'
  +'<div class="card bdc bdc-pct"><small>📊 نسبة الإشغال</small><b>'+pct+'%</b></div>'
  +'<div class="card bdc bdc-tot"><small>🛏 إجمالي الأسرّة</small><b>'+all.length+'</b></div>'
  +'<div class="card bdc bdc-busy"><small>🔴 مشغول</small><b>'+busy+'</b></div>'
  +'<div class="card bdc bdc-free"><small>🟢 فاضي</small><b>'+free+'</b></div>'
  +(res?'<div class="card bdc bdc-res"><small>🔵 محجوزة</small><b>'+res+'</b></div>':'')
  +'<div class="card bdc bdc-clean"><small>🟠 في انتظار تنظيف</small><b>'+clean+'</b></div>'
  +(oos?'<div class="card bdc bdc-oos"><small>⚪ خارج الخدمة</small><b>'+oos+'</b></div>':'')+'</div>';
 try{const _miss=all.filter(b=>!b.rtype||!roomTypeOf(s,b.rtype));
  if(_miss.length)h+='<div class="panel" style="border-color:#c2410c"><b style="color:#c2410c">'+_miss.length+' سرير من غير نوع غرفة — مش هينفع يتنوّم عليها.</b> '
   +(canRoomRate()?'<button class="add sm" onclick="bedsBulkType()">ضبط نوع لكل الأسرّة</button>':'<span class=hint>كلّم المدير يظبط الأنواع من الإعدادات.</span>')+'</div>'}catch(e){}
 h+='<div class=filters>'
  +'<input placeholder="🔍 رقم الغرفة أو اسم المريض" value="'+esc(F.q||'')+'" oninput="boardSet(\'q\',this.value)">'
  +'<select onchange="boardSet(\'dept\',this.value)"><option value="">كل الأقسام</option>'
   +(s.departments||[]).map(d=>'<option value="'+d.id+'"'+(+F.dept===+d.id?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
  +'<select onchange="boardSet(\'rt\',this.value)"><option value="">كل أنواع الغرف</option>'
   +roomTypes(s).map(t=>'<option value="'+t.id+'"'+(+F.rt===+t.id?' selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select>'
  +'<select onchange="boardSet(\'st\',this.value)"><option value="">كل الحالات</option>'
   +Object.keys(BED_ST).map(k=>'<option value="'+k+'"'+(F.st===k?' selected':'')+'>'+BED_ST[k].t+'</option>').join('')+'</select></div>';
 const groups={};rows.forEach(r=>{(groups[r.d.id]=groups[r.d.id]||{d:r.d,list:[]}).list.push(r)});
 const keys=Object.keys(groups);
 h+=keys.length?keys.map(k=>{const g=groups[k];
  return '<div class=bdgroup><h4>🏢 '+esc(g.d.name)+' <small>('+g.list.length+' سرير)</small></h4><div class=bdcards2>'
   +g.list.map(r=>{const st=BED_ST[r.st.k],a=r.st.a,p=r.p;
    const nights=a?stayCount(a.atInISO||a.dateIn,null).nights:0;
    return '<div class="bedcard '+st.c+'" '+(a?'onclick="go(\'adm-'+a.id+'\')"':'onclick="admStartAt('+r.d.id+','+r.b.id+')"')+'>'
     +'<div class=bc-top><b class=bc-no>'+esc(r.b.name)+'</b><span class="bc-st">'+st.t+'</span></div>'
     +'<div class=bc-type>'+esc(r.rt.type||'بدون نوع')+' · <b>'+num(r.rt.price)+' ج</b>/ليلة</div>'
     +(a?'<div class=bc-pt><b>'+esc(p?p.name:'—')+'</b><small>دخول '+fdate(a.dateIn)+' · '+nights+' ليالي</small>'
        +'<small>'+esc(a.doctor||'—')+' · '+esc(payerTxt({payer:(p&&p.payerId)?'company':'cash',payerName:(p&&p.payerId)?(payerObj(s,p.payerId)||{}).name:''})||'نقدي')+'</small></div>'
       :'<div class=bc-pt><small>'+(r.st.k==='clean'?'في انتظار التعقيم':(r.st.k==='oos'?'خارج الخدمة':(r.st.k==='res'?('محجوزة'+((r.b.res&&r.b.res.name)?' — '+esc(r.b.res.name):'')):'جاهزة للتنويم')))+'</small></div>')
     +'<div class=bc-edit noprint">'
     +(canRoomRate()?'<select onchange="event.stopPropagation();bedSetType('+r.b.id+',this.value)">'
        +'<option value="">النوع…</option>'+roomTypes(s).map(t=>'<option value="'+t.id+'"'+(+r.b.rtype===+t.id?' selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select>'
        +'<input type=number min=0 step=0.01 value="'+(+r.rt.price||0)+'" title="سعر الليلة لنوع '+esc(r.rt.type||'—')+'" onchange="event.stopPropagation();rtPrice('+r.rt.typeId+',this.value)" style="max-width:92px">'
        +(r.rt.override?'<button class="bc-mini" title="السعر ده خاص بالغرفة — رجّعه لسعر النوع" onclick="event.stopPropagation();bedPriceClear('+r.b.id+')">↩</button>':'')
        :'')
     +'</div>'
     +'<div class=bc-act>'
     +(a?'<button class="add sm grey" onclick="event.stopPropagation();go(\'adm-'+a.id+'\')">الملف</button>':'')
     +(a&&canAct('admit')?'<button class="bc-mini" title="نقل لغرفة تانية" onclick="event.stopPropagation();admTransfer('+a.id+')">🔀</button>':'')
     +(a&&canAct('admit')?'<button class="bc-mini" title="خروج المريض" onclick="event.stopPropagation();go(\'admout-'+a.id+'\')">🏠</button>':'')
     +(!a&&r.st.k==='free'?'<button class="bc-primary" onclick="event.stopPropagation();admStartAt('+r.d.id+','+r.b.id+')">＋ تنويم</button>':'')
     +(!a&&r.st.k==='clean'?'<button class="bc-primary" onclick="event.stopPropagation();bedClean('+r.b.id+')">✔ تم التعقيم</button>':'')
     +(!a&&r.st.k==='free'?'<button class="bc-mini" title="حجز الغرفة" onclick="event.stopPropagation();bedReserve('+r.b.id+')">📌</button>':'')
     +(!a&&r.st.k==='res'?'<button class="bc-primary" onclick="event.stopPropagation();admStartAt('+r.d.id+','+r.b.id+')">＋ تنويم</button>':'')
     +(!a&&r.st.k==='res'?'<button class="bc-mini" title="إلغاء الحجز" onclick="event.stopPropagation();bedUnreserve('+r.b.id+')">✕</button>':'')
     +(!a&&r.st.k==='free'?'<button class="bc-mini" title="تحويل للتنظيف" onclick="event.stopPropagation();bedFlag('+r.b.id+',\'clean\')">🧹</button>':'')
     +(!a&&r.st.k==='free'?'<button class="bc-mini" title="خارج الخدمة / صيانة" onclick="event.stopPropagation();bedFlag('+r.b.id+',\'oos\')">🔧</button>':'')
     +(!a&&r.st.k==='oos'?'<button class="bc-mini" title="رجوع للخدمة" onclick="event.stopPropagation();bedBack('+r.b.id+')">↩</button>':'')
     +'</div></div>'}).join('')
   +'</div></div>'}).join(''):'<p class=hint>مفيش أسرّة مطابقة للفلتر. ضيف الأقسام والأسرّة من الإعدادات.</p>';
 return h}
window.printBoard=()=>{const s=store(),rows=boardRows(s);
 const body=PRINT.tbl([{t:'القسم'},{t:'الغرفة'},{t:'النوع'},{t:'سعر الليلة'},{t:'الحالة'},{t:'المريض'},{t:'دخول'},{t:'ليالي'},{t:'الطبيب'}],
  rows.map(r=>{const a=r.st.a,p=r.p;return [esc(r.d.name),esc(r.b.name),esc(r.rt.type||'—'),num(r.rt.price),
   BED_ST[r.st.k].t,p?esc(p.name):'—',a?fdate(a.dateIn):'—',a?num(stayCount(a.atInISO||a.dateIn,null).nights):'—',a?esc(a.doctor||'—'):'—']}));
 const busy=rows.filter(r=>r.st.k==='busy').length;
 const html=PRINT.doc({title:'لوحة إشغال الغرف',sub:s.cfg.name,meta:['التاريخ : '+fdate(TODAY())+' — '+NOWT()],
  body:body,totals:[{k:'إجمالي الأسرّة',v:rows.length},{k:'مشغول',v:busy},{k:'فاضي',v:rows.filter(r=>r.st.k==='free').length},
   {k:'نسبة الإشغال %',v:rows.length?Math.round(busy/rows.length*100):0,grand:true}],
  signs:['مسؤول الوردية','مدير التمريض']});
 accPrint(html,'لوحة إشغال الغرف')};
function admMapHTML(s){
 const beds=(s.beds||[]).filter(b=>b.active!==0);
 if(!beds.length)return '<p class=hint>لا توجد أسرّة مسجلة. أضف أقسامًا وأسرّة من الإعدادات.</p>';
 return (s.departments||[]).map(d=>{
  const db=beds.filter(b=>+b.dept===+d.id);if(!db.length)return '';
  const used=db.filter(b=>admAtBed(s,b.id)).length,pct=Math.round(used/db.length*100);
  return '<div class=sec><h3>'+esc(d.name)+' <small style="font-weight:400;color:#667">'+used+'/'+db.length+' · إشغال '+pct+'%</small></h3>'
   +'<div class=beds>'+db.map(b=>{const a=admAtBed(s,b.id),p=a?pat(s,a.patient):null;
     return '<div class="bed'+(a?' on':' free')+'" '+(a?'onclick="go(\'adm-'+a.id+'\')" style="cursor:pointer"'
       :(canAct('admit')?'onclick="admStartAt('+d.id+','+b.id+')" style="cursor:pointer"':''))+'>'
      +'<b>'+esc(b.name)+'</b><small>'+(p?esc(p.name):'فاضي')+'</small></div>'}).join('')+'</div></div>'}).join('');
}
/* ===== 0.36.5: المطبخ والوجبات ===== */
const MEAL_KINDS=['فطار','غداء','عشاء','سناك'];
const MEAL_DIETS=['عادي','سكري','قليل الملح','سائل','ناعم','صائم'];
const MEAL_SRC=['مطبخ داخلي','مورد خارجي'];
const MEAL_BILL={'patient':'محمّل على المريض','stay':'ضمن الإقامة','free':'مجاني','package':'من الباكدج'};
function mealTpl(s,id){return (s.mealTpl||[]).find(x=>+x.id===+id)||null}
function VMeals(){const s=store(),t=TODAY(),m=MONTH();
 const tpl=(s.mealTpl||[]).filter(x=>!x.deleted),list=(s.meals||[]).filter(x=>!x.deleted);
 const today=list.filter(x=>x.date===t),mon=list.filter(x=>String(x.date).slice(0,7)===m);
 const rev=mon.filter(x=>x.bill==='patient').reduce((a,x)=>a+(+x.price||0)*(+x.qty||1),0);
 const cost=mon.reduce((a,x)=>a+(+x.cost||0)*(+x.qty||1),0);
 const adm=(s.admissions||[]).filter(a=>a.status!=='out');
 let h='<div class=mtop><h3>'+ICO.bed+' المطبخ والوجبات</h3>'
  +(canAct('deptEdit')?'<button class=add onclick="mealTplAdd()">➕ قالب وجبة</button>':'')+'</div>';
 h+='<p class=hint>وجبات المرضى الداخليين: اختر المريض والقالب والعدد — والباقي تلقائي. المصدر داخلي أو مورد خارجي، والتكلفة تُحسب في تقرير الهامش.</p>';
 h+='<div class=cards><div class=card><small>وجبات اليوم</small><b>'+today.length+'</b></div>'
  +'<div class=card><small>إيراد الشهر</small><b>'+num(rev)+'</b></div>'
  +'<div class=card><small>تكلفة الشهر</small><b>'+num(cost)+'</b></div>'
  +'<div class=card><small>هامش الشهر</small><b class="'+(rev-cost<0?'over':'')+'">'+num(rev-cost)+'</b></div></div>';
 if(canAct('deptEdit'))h+='<div class=sec><h3>طلب وجبة</h3><form class=inl onsubmit="mealAdd(event)">'
  +'<select name=patient required><option value=0>— المريض الداخلي —</option>'+adm.map(a=>{const p=pat(s,a.patient)||{};return '<option value="'+a.patient+'">'+esc(p.name||'—')+'</option>'}).join('')+'</select>'
  +'<select name=tpl required><option value=0>— الوجبة —</option>'+tpl.map(x=>'<option value="'+x.id+'">'+esc(x.name)+' ('+esc(x.kind)+' · '+esc(x.diet)+')</option>').join('')+'</select>'
  +'<input name=qty type=number min=1 value=1 style="max-width:80px">'
  +'<select name=bill>'+Object.keys(MEAL_BILL).map(k=>'<option value="'+k+'">'+MEAL_BILL[k]+'</option>').join('')+'</select>'
  +'<button class=add>＋ طلب</button></form></div>';
 h+='<div class=sec><h3>وجبات اليوم — '+fdate(t)+'</h3>';
 h+=today.length?'<table class=ptbl><tr><th>المريض</th><th>الوجبة</th><th>النظام</th><th>العدد</th><th>المصدر</th><th>على الفاتورة</th><th>الإيراد</th><th></th></tr>'
  +today.map(x=>{const p=pat(s,x.patient)||{},tp=mealTpl(s,x.tpl)||{};
   return '<tr><td><b>'+esc(p.name||'—')+'</b></td><td>'+esc(tp.name||'—')+'</td><td>'+esc(x.diet||'')+'</td><td>'+num(x.qty||1)+'</td>'
    +'<td>'+esc(x.source||'')+'</td><td>'+esc(MEAL_BILL[x.bill]||'')+'</td><td>'+num((+x.price||0)*(+x.qty||1))+'</td>'
    +'<td>'+(canAct('deptEdit')?'<button class="add sm grey" onclick="mealPrint('+x.id+')">أمر</button> <button class="x" onclick="mealDel('+x.id+')">✕</button>':'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد وجبات اليوم.</p>';
 h+='</div>';
 if(tpl.length)h+='<div class=sec><h3>قوالب الوجبات</h3><table class=ptbl><tr><th>الاسم</th><th>النوع</th><th>النظام</th><th>سعر البيع</th><th>التكلفة</th><th>المصدر</th><th></th></tr>'
  +tpl.map(x=>'<tr><td><b>'+esc(x.name)+'</b></td><td>'+esc(x.kind)+'</td><td>'+esc(x.diet)+'</td><td>'+num(x.price||0)+'</td><td>'+num(x.cost||0)+'</td><td>'+esc(x.source||'')+'</td>'
   +'<td>'+(canAct('deptEdit')?'<button class="x" onclick="mealTplDel('+x.id+')">✕</button>':'')+'</td></tr>').join('')+'</table></div>';
 else h+='<div class=panel><p class=hint>لا توجد قوالب بعد. أضف قوالب (فطار عادي، غداء سكري…) حتى يتم الطلب بثلاث نقرات.</p>'
  +(canAct('deptEdit')?'<button class=add onclick="mealTplSeed()">حمّل قوالب جاهزة</button>':'')+'</div>';
 h+='<div class=sec><h3>تقرير الشهر</h3><table class=ptbl><tr><th>النظام الغذائي</th><th>عدد الوجبات</th></tr>'
  +MEAL_DIETS.map(d=>'<tr><td>'+d+'</td><td>'+mon.filter(x=>x.diet===d).reduce((a,x)=>a+(+x.qty||1),0)+'</td></tr>').join('')+'</table>'
  +'<p class=hint>إيراد <b>'+num(rev)+'</b> · تكلفة <b>'+num(cost)+'</b> · هامش <b>'+num(rev-cost)+'</b></p></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="printMeals()">'+ICO.printer+' طباعة كشف الوجبات</button></div>';
 return h}
window.mealTplAdd=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم الوجبة (مثال: فطار عادي)','');if(name===null||!String(name).trim())return;
 const kind=await promptSel('نوع الوجبة',MEAL_KINDS,MEAL_KINDS[0]);if(kind===null)return;
 const diet=await promptSel('النظام الغذائي',MEAL_DIETS,MEAL_DIETS[0]);if(diet===null)return;
 const src=await promptSel('المصدر',MEAL_SRC,MEAL_SRC[0]);if(src===null)return;
 const price=await prompt2('سعر البيع (ج)','0');if(price===null)return;
 const cost=await prompt2('التكلفة (ج)','0');if(cost===null)return;
 s.mealTpl=s.mealTpl||[];s.mealTpl.push({id:nid(s,'mealTpl'),name:String(name).trim(),kind,diet,source:src,
  price:r2(+String(price).replace(/[^0-9.-]/g,'')||0),cost:r2(+String(cost).replace(/[^0-9.-]/g,'')||0)});
 AUD('add','قالب وجبة',0,String(name).trim());save(s);render();toast('تمت الإضافة')};
window.mealTplSeed=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const T=[['فطار عادي','فطار','عادي',25,15],['غداء عادي','غداء','عادي',45,28],['عشاء عادي','عشاء','عادي',30,18],
  ['فطار سكري','فطار','سكري',28,17],['غداء قليل الملح','غداء','قليل الملح',45,28],['شوربة سائلة','سناك','سائل',18,10],
  ['وجبة ناعمة','غداء','ناعم',40,25],['سناك فواكه','سناك','عادي',15,9]];
 s.mealTpl=s.mealTpl||[];
 T.forEach(([n,k,d,p,c])=>{if(s.mealTpl.some(x=>x.name===n))return;
  s.mealTpl.push({id:nid(s,'mealTpl'),name:n,kind:k,diet:d,source:'مطبخ داخلي',price:p,cost:c})});
 save(s);render();toast('تم تحميل القوالب')};
window.mealTplDel=async id=>{const s=store(),x=mealTpl(s,id);if(!x||!canAct('deptEdit'))return;
 if(!(await ask('«'+x.name+'» سيُحذف من القوالب.','حذف القالب؟','احذف')))return;
 softDel(s,'mealTpl',id);save(s);render();toast('تم الحذف')};
window.mealAdd=async e=>{e.preventDefault();const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target));
 const pid=+f.patient,tid=+f.tpl;if(!pid)return warn('اختر المريض','المريض');
 const tp=mealTpl(s,tid);if(!tp)return warn('اختر الوجبة','الوجبة');
 const qty=Math.max(1,+f.qty||1),bill=f.bill||'patient';
 const x={id:nid(s,'meals'),patient:pid,tpl:tid,kind:tp.kind,diet:tp.diet,date:TODAY(),qty,
  source:tp.source,price:r2(+tp.price||0),cost:r2(+tp.cost||0),bill,invoice:0,
  by:(curUser()||{}).name||''};
 s.meals=s.meals||[];s.meals.push(x);
 if(bill==='patient'&&+tp.price>0){
  const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:pid,date:TODAY(),clinic:0,
   items:[{name:'وجبات — '+tp.name,price:r2(+tp.price||0),qty,code:'4190'}],disc:0,paid:0,vat:0,payer:'cash',by:(curUser()||{}).name||''};
  v.vat=invVatCalc(s,v.items);
  /* 0.36.10: فاتورة الوجبة بتعدي على التأمين والخصومات زي أي فاتورة */
  applyPayer(s,v);ctApplyToInvoice(s,v);
 if(v.ctOver&&v.ctOver.length)return warn('الكمية أكبر من رصيد الباقة: '+v.ctOver.map(x=>x.name+' (المتاح '+num(x.left||0)+')').join(' · ')+' — قلّل الكمية أو اعملها فاتورة منفصلة بالسعر العادي.','تجاوز حد الباقة');recalcVat(s,v);
  s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);x.invoice=v.id;
  AUD('add','فاتورة وجبات',v.id,'وجبات '+tp.name+' × '+qty+' — '+(pat(s,pid)||{}).name);
 }else if(bill==='package'){const m=ctFor(s,pid);const t=m?ctType(s,m.type):null;
  if(m&&t&&t.kind==='باكدج'){
   const left=ctPkgLeft(m,t);
   const hit=left.find(r=>r.left>=qty&&/وجب|إقامة|Meal/i.test(String(r.name)))||left.find(r=>r.left>=qty);
   if(!hit)return warn('الباكدج مفيهوش بند وجبات متبقي — سجّل الوجبة «محمّل على المريض» أو جدّد الباكدج','من الباكدج');
   m.used=m.used||[];m.used.push({name:hit.name,sid:hit.sid||0,qty:qty,invoice:0,date:TODAY(),note:'وجبات — '+tp.name});
   x.price=0;x.pkgItem=hit.name}}
 AUD('add','وجبة',x.id,(pat(s,pid)||{}).name+' — '+tp.name+' × '+qty);
 save(s);render();toast(bill==='patient'?'تم الطلب وتحميله على فاتورة':'تم تسجيل الوجبة')};
window.mealDel=async id=>{const s=store(),x=(s.meals||[]).find(y=>+y.id===+id);if(!x||!canAct('deptEdit'))return;
 if(!(await ask('الوجبة ستُحذف من السجل. الفاتورة المرتبطة بها لا تُحذف.','حذف الوجبة؟','احذف')))return;
 softDel(s,'meals',id);save(s);render();toast('تم الحذف')};
window.mealPrint=id=>{const s=store(),x=(s.meals||[]).find(y=>+y.id===+id);if(!x)return;
 const p=pat(s,x.patient)||{},tp=mealTpl(s,x.tpl)||{};
 const body='<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:35%">المريض</th><td>'+esc(p.name||'')+(p.no?' — ملف '+esc(p.no):'')+'</td></tr>'
  +'<tr><th>الوجبة</th><td>'+esc(tp.name||'')+'</td></tr>'
  +'<tr><th>النوع</th><td>'+esc(x.kind||'')+'</td></tr>'
  +'<tr><th>النظام الغذائي</th><td>'+esc(x.diet||'')+'</td></tr>'
  +'<tr><th>العدد</th><td>'+num(x.qty||1)+'</td></tr>'
  +'<tr><th>المصدر</th><td>'+esc(x.source||'')+'</td></tr>'
  +'<tr><th>التاريخ</th><td>'+fdate(x.date)+'</td></tr></tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>أمر وجبة</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'أمر وجبة — المطبخ',body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.printMeals=()=>{const s=store(),t=TODAY(),list=(s.meals||[]).filter(x=>!x.deleted&&x.date===t);
 const body='<table class="inv-tbl"><thead><tr><th>المريض</th><th>الوجبة</th><th>النظام</th><th>العدد</th><th>المصدر</th><th>على الفاتورة</th></tr></thead><tbody>'
  +list.map(x=>{const p=pat(s,x.patient)||{},tp=mealTpl(s,x.tpl)||{};
   return '<tr><td>'+esc(p.name||'')+'</td><td>'+esc(tp.name||'')+'</td><td>'+esc(x.diet||'')+'</td><td>'+num(x.qty||1)+'</td><td>'+esc(x.source||'')+'</td><td>'+esc(MEAL_BILL[x.bill]||'')+'</td></tr>'}).join('')
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كشف الوجبات</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف وجبات اليوم — '+fdate(t),body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};

/* ===== 0.36.8 (دفعة ٤): ملاحظة الطبيب SOAP + الاعتماد ===== */
function soapOf(s,pid){return (s.soap||[]).filter(x=>!x.deleted&&(!pid||+x.patient===+pid)).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id)}
function VSoap(pid){const s=store(),p=pid?pat(s,+pid):null;
 let h='<div class=crumb><a href="#" onclick="go(\'patients\');return false">← المرضى</a></div>';
 if(!p)return h+picker('soap','ملاحظة طبية — اختر المريض');
 h+='<div class=mtop><h3>'+ICO.doc+' ملاحظات طبية — '+esc(p.name)+'</h3>'
  +(canAct('medEdit')?'<button class=add onclick="soapNew('+p.id+')">➕ ملاحظة جديدة</button>':'')+'</div>';
 if(snOn==='soapnew'||window.__soapDraft&&window.__soapDraft.patient===+p.id){}
 const d=window.__soapDraft&&window.__soapDraft.patient===+p.id?window.__soapDraft:null;
 if(d){
  h+='<div class=sec><h3>ملاحظة جديدة — '+fdate(TODAY())+'</h3>'
   +'<form class=fcard onsubmit="soapSave(event)">'
   +'<label>الشكوى والتاريخ المرضي (S)<textarea name=sub rows=3 placeholder="ما يشكو منه المريض وتاريخ الأعراض">'+esc(d.sub||'')+'</textarea></label>'
   +'<label>الفحص الإكليني (O)<textarea name=obj rows=3 placeholder="العلامات الحيوية والفحص">'+esc(d.obj||'')+'</textarea></label>'
   +'<label>التشخيص (A)<textarea name=ass rows=2 placeholder="التشخيص أو التشخيصات المحتملة">'+esc(d.ass||'')+'</textarea></label>'
   +'<label>الخطة (P)<textarea name=plan rows=3 placeholder="العلاج والطلبات والمتابعة">'+esc(d.plan||'')+'</textarea></label>'
   +'<label>مرفقات (تحاليل/أشعة PDF أو صورة)<input type=file id=soapfile multiple accept="image/*,application/pdf"></label>'
   +((d.files||[]).length?'<p class=hint>مرفقات: '+d.files.map(f=>esc(f.name)).join(' · ')+'</p>':'')
   +'<div class=fbtns><button class=add>حفظ كمسودة</button><button class="add grey" type=button onclick="__soapDraft=null;render()">إلغاء</button></div></form></div>';
 }
 const list=soapOf(s,p.id);
 h+='<div class=sec><h3>الملاحظات ('+list.length+')</h3>';
 h+=list.length?list.map(n=>'<div class=panel><div class=invrow><span class=no>'+fdate(n.date)+(n.at?' · '+esc(n.at):'')+'</span>'
   +'<span class=m><b>'+esc(n.by||'—')+'</b><br><small>'+(n.signed?'✅ معتمدة — '+esc(n.signedBy||'')+' · '+esc(n.signedAt||''):'📝 مسودة')+'</small></span>'
   +'<b>'+(n.signed?'':'قابلة للتعديل')+'</b></div>'
   +'<table class=ptbl><tr><th style="width:22%">S</th><td>'+esc(n.sub||'—')+'</td></tr>'
   +'<tr><th>O</th><td>'+esc(n.obj||'—')+'</td></tr>'
   +'<tr><th>A</th><td>'+esc(n.ass||'—')+'</td></tr>'
   +'<tr><th>P</th><td>'+esc(n.plan||'—')+'</td></tr>'
   +((n.files||[]).length?'<tr><th>مرفقات</th><td>'+n.files.map((f,ix)=>f.data?'<a href="'+f.data+'" download="'+esc(f.name)+'">'+esc(f.name)+'</a>':esc(f.name)).join(' · ')+'</td></tr>':'')
   +'</table>'
   +'<div class=fbtns>'+(n.signed?'':'<button class="add sm" onclick="soapSign('+n.id+')">✅ اعتماد الملاحظة</button> ')
   +'<button class="add sm grey" onclick="soapPrint('+n.id+')">'+ICO.printer+' طباعة</button>'
   +(!n.signed&&canAct('medEdit')?'<button class="x" onclick="soapDel('+n.id+')">حذف</button>':'')+'</div></div>').join('')
  :'<p class=hint>لا توجد ملاحظات بعد.</p>';
 h+='</div>';
 return h}
function soapFiles(){return new Promise(res=>{
 const inp=document.getElementById('soapfile');
 if(!inp||!inp.files||!inp.files.length)return res([]);
 const out=[];let left=inp.files.length;
 Array.from(inp.files).slice(0,5).forEach(f=>{
  if(f.size>2*1024*1024){out.push({name:f.name,err:'أكبر من 2 ميجا'});if(--left===0)res(out);return}
  const r=new FileReader();
  r.onload=()=>{out.push({name:f.name,type:f.type,data:String(r.result)||''});if(--left===0)res(out)};
  r.onerror=()=>{out.push({name:f.name,err:'تعذر القراءة'});if(--left===0)res(out)};
  r.readAsDataURL(f)});
 if(!left)res(out)})}
window.soapNew=pid=>{window.__soapDraft={patient:+pid,sub:'',obj:'',ass:'',plan:''};render()};
window.soapSave=async e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const d=window.__soapDraft;if(!d)return;
 const sub=String(f.sub||'').trim(),obj=String(f.obj||'').trim(),ass=String(f.ass||'').trim(),plan=String(f.plan||'').trim();
 if(!sub&&!obj&&!ass&&!plan)return warn('الملاحظة فاضية','الملاحظة');
 const files=await soapFiles();
 s.soap=s.soap||[];const n={id:nid(s,'soap'),patient:+d.patient,date:TODAY(),at:NOWT(),sub,obj,ass,plan,
  signed:0,by:(curUser()||{}).name||'',files};
 s.soap.push(n);AUD('add','ملاحظة طبية',n.id,'ملاحظة للمريض '+((pat(s,n.patient)||{}).name||''));
 window.__soapDraft=null;save(s);render();toast('تم حفظ الملاحظة كمسودة')};
window.soapSign=async id=>{const s=store(),n=(s.soap||[]).find(x=>+x.id===+id);if(!n||!canAct('medEdit'))return;
 if(!(await ask('بعد الاعتماد لا يمكن تعديل الملاحظة. تعتمدها؟','اعتماد الملاحظة','اعتمد')))return;
 n.signed=1;n.signedAt=NOWT();n.signedBy=(curUser()||{}).name||'';
 AUD('lock','ملاحظة طبية',n.id,'اعتماد ملاحظة للمريض '+((pat(s,n.patient)||{}).name||''));
 save(s);render();toast('تم اعتماد الملاحظة — بقت غير قابلة للتعديل')};
window.soapDel=async id=>{const s=store(),n=(s.soap||[]).find(x=>+x.id===+id);if(!n||n.signed||!canAct('medEdit'))return;
 if(!(await ask('المسودة ستُحذف.','حذف الملاحظة؟','احذف')))return;
 softDel(s,'soap',id);save(s);render();toast('تم الحذف')};
window.soapPrint=id=>{const s=store(),n=(s.soap||[]).find(x=>+x.id===+id);if(!n)return;
 const p=pat(s,n.patient)||{};
 const body='<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:22%">S — الشكوى والتاريخ</th><td>'+esc(n.sub||'—')+'</td></tr>'
  +'<tr><th>O — الفحص الإكليني</th><td>'+esc(n.obj||'—')+'</td></tr>'
  +'<tr><th>A — التشخيص</th><td>'+esc(n.ass||'—')+'</td></tr>'
  +'<tr><th>P — الخطة</th><td>'+esc(n.plan||'—')+'</td></tr></tbody></table>'
  +(n.signed?'<p>معتمدة بواسطة: <b>'+esc(n.signedBy||'')+'</b> — '+esc(n.signedAt||'')+'</p>':'<p>مسودة غير معتمدة</p>');
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>ملاحظة طبية</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'ملاحظة طبية',sub:(p.name||'')+(p.no?' — ملف '+p.no:'')+' · '+fdate(n.date),body:body})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
/* ===== 0.36.5: دليل الشاشة (؟) ===== */
const GUIDES={
 today:{t:'الرئيسية',s:['اختر القسم الذي تريد العمل عليه من البطاقات.','الأرقام أعلى كل بطاقة تعني عدد العناصر الموجودة داخله.','استخدم شريط البحث أعلى الصفحة للبحث عن مريض بالاسم أو رقم الملف.','شريط الإشعارات المتحرك يعرض آخر تسجيلات المرضى والفواتير والصرف.']},
 patients:{t:'المرضى',s:['اضغط «مريض جديد» لتسجيل مريض: الاسم والهاتف والرقم القومي.','اضغط على اسم المريض لعرض الملف الكامل والزيارات والفواتير.','من ملف المريض تستطيع الحجز في عيادة أو إنشاء فاتورة مباشرة.','استخدم البحث للوصول السريع إلى أي مريض.']},
 'inv-new':{t:'فاتورة جديدة',s:['اختر المريض أولًا.','أضف البنود: اسم الخدمة والسعر والعدد.','الخصم يحتاج صلاحية الخصم.','اضغط «حفظ الفاتورة وطباعتها» فتُحفظ وتُفتح نافذة الطباعة.']},
 invoices:{t:'الفواتير',s:['تعرض الفواتير بالتاريخ والحالة.','«تحصيل» لتسجيل مبلغ إضافي على فاتورة سابقة.','اضغط رقم الفاتورة لعرضها أو طباعتها.']},
 ct:{t:'العضويات والعقود',s:['أضف نوع عقد أولًا: عضوية فردي أو عائلي، أو عقد شركات، أو باكدج بنود.','أضف مشتركًا واختر نوعه، وتُسجَّل قيمة العقد «إيرادات مقدمة» في الخزينة وتتحول إيراد شهر بشهر.','الخصم يُحسب تلقائيًا في الفاتورة في سطر منفصل.','تنبيهات التجديد تظهر قبل الانتهاء بثلاثين يومًا.','«كارت» لطباعة كارت الاشتراك، و«كشف المشتركين» لطباعة القائمة.']},
 mkt:{t:'التسويق والافتتاح',s:['أضف بنود الصرف مع الميزانية المعتمدة.','سجّل المصروف من زر «مصروف» فيُخصم من الخزينة تلقائيًا.','مهام الافتتاح تُقسَّم إلى: قبل الافتتاح بأسبوع، يوم الافتتاح، بعد الافتتاح.','الطباعة تخرج بندًا بندًا مع الإجمالي والمتبقي.']},
 units:{t:'الهيكل التنظيمي',s:['اضغط «حمّل الهيكل المقترح» لتحميل الهيكل الكامل.','غيّر اسم أي وحدة أو أضف وحدة واختر تبعيتها.','اختر «المسؤول» من قائمة الموظفين ليظهر اسمه في المربع.','علّم الوحدة «مخطط له» إن لم تكن جاهزة، فلن تظهر في الطباعة.','«طباعة A3» تخرج بوسترًا كاملًا للحيطة.']},
 hr:{t:'الموظفون',s:['أضف الموظف ببياناته ومرتبه ووحدته.','من هنا تصل إلى الحضور، الإجازات، الوقت الإضافي، الجزاءات والمرتبات.','«إيقاف موظف» يمنع ظهوره في الكشف الجديد مع الاحتفاظ ببياناته.']},
 payroll:{t:'المرتبات',s:['اختر الشهر واضغط «كشف الشهر» لإنشاء الكشف.','عدّل الإضافي أو الخصم لكل موظف مباشرة.','«تحديث من الإضافي والجزاءات» يعيد الحساب من السجلات المعتمدة.','«اعتماد» يقفل الكشف ويمنع تعديله.']},
 banks:{t:'الخزينة والبنوك',s:['أضف خزنة نقدية أو حساب بنكي برصيده الافتتاحي.','رصيد بداية التشغيل بيتسجل تلقائي في الحسابات على رأس المال.','التحصيلات والمصروفات تُسجَّل من «سجل حركة الخزينة».']},
 accounts:{t:'الحسابات والأرباح',s:['«الحركة التلقائية من النظام»: كل حركة مولدة من فواتير أو تحصيل أو مصروف أو مرتبات بتظهر في دفتر اليومية بعلامة «تلقائي من النظام»، والتسويات اليدوية بعلامة «تسوية يدوية».','ميزان الأرصدة وقائمة الدخل من الأزرار أعلى الشاشة.','«صافي الشهر (استحقاق)» يعني بعد كل المستحقات حتى لو لسه ما اتحصّلتش، و«صافي التقارير (نقدي)» يعني اللي دخل الدرج فعلًا لأن الأول يشمل غير المحصَّل.']},
 reports:{t:'التقارير',s:['اختر الشهر من القائمة أعلى الشاشة.','«تقرير الشهر» يعرض تفصيل الأقسام والمصاريف.','«صافي الشهر (نقدي)» تعني التحصيل ناقص المصروف الفعلي.']},
 stock:{t:'المخزون',s:['أضف الأصناف بسعر الشراء والحد الأدنى.','«حركة» لتسجيل وارد أو منصرف، واختر «رصيد بداية التشغيل» للكمية الافتتاحية.','الحد الأدنى يُنبّه عند نقص الرصيد.']},
 meals:{t:'المطبخ والوجبات',s:['أضف قوالب الوجبات أولًا (فطار عادي، غداء سكري…) بسعر البيع والتكلفة.','من «طلب وجبة» اختر المريض والوجبة والعدد والتحميل.','«محمّل على المريض» تُنشأ فاتورة بند «وجبات» تلقائيًا.','«ضمن الإقامة» أو «مجاني» لا تُنشئ فاتورة، و«من الباكدج» يسجل استهلاكًا من باكدج المريض.','«أمر» لطباعة أمر المطبخ، و«طباعة كشف الوجبات» لقائمة اليوم.']},
 settings:{t:'الإعدادات',s:['بيانات المستشفى تظهر في كل الطبعات.','الصلاحيات: لكل مستخدم صفحات وأفعال محددة.','الضريبة مقفولة افتراضيًا، وعند تشغيلها تُحسب على الفواتير الجديدة فقط.']}
};
function guideFor(route){return GUIDES[route]||GUIDES[pageOf(route)]||null}
window.showGuide=()=>{
 const g=guideFor(route), pg=pageOf(route), title=(TABS[route]||TABS[pg]||'هذه الشاشة');
 const d=document.createElement('div');d.className='gdwrap';
 d.innerHTML='<div class=gdb><div class=gdhd><b>دليل '+esc(g?g.t:title)+'</b><button class="x" onclick="this.closest(\'.gdwrap\').remove()">✕</button></div>'
  +(g?'<ol class=gdol>'+g.s.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'
      :'<p class=hint>الدليل قيد الإعداد لهذه الشاشة.</p>')
  +'<div class=gdft><label class=fl><input type=checkbox id=gdno> لا تعرض الدليل تلقائيًا</label>'
  +'<button class=add id=gdok>تم</button></div></div>';
 document.body.appendChild(d);
 d.querySelector('#gdok').onclick=()=>{const s=store();const off=d.querySelector('#gdno').checked;
  if(off){s.cfg.ui=s.cfg.ui||{};s.cfg.ui.guideOff=1;save(s)}d.remove()};
 d.querySelector('.x').onclick=()=>d.remove()};
window.guideBtn=()=>{const s=store(),off=!!((s.cfg&&s.cfg.ui)||{}).guideOff;
 return '<button class="gbtn noprint" onclick="showGuide()" title="دليل الشاشة">؟</button>'};
/* ===== 0.36.5: العضويات والعقود (عضوية فردية/عائلية · عقود شركات · باكدجات) ===== */
const CT_KINDS=['فردي','عائلي','شركات','باكدج'];
const CT_RATES=[{k:'Exam',t:'كشف'},{k:'Surg',t:'عمليات'},{k:'Lab',t:'تحاليل'},{k:'Ash',t:'أشعة'},{k:'Room',t:'إقامة/غرفة'},{k:'Meal',t:'وجبات'},{k:'Pharm',t:'صيدلية'}];
function ctAddMonths(iso,n){const d=new Date(String(iso)+'T00:00:00');if(isNaN(d))return iso;
 d.setMonth(d.getMonth()+(+n||12));const p=x=>String(x).padStart(2,'0');
 return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function ctType(s,id){return (s.ctTypes||[]).find(x=>+x.id===+id)||null}
function ctTypeName(s,id){const t=ctType(s,id);return t?t.name:''}
function ctStatus(m){if(!m)return 'canceled';if(m.status==='canceled')return 'canceled';
 if(m.status==='upgraded')return 'upgraded';
 if(m.status==='suspended')return 'suspended';
 if(m.end&&String(m.end)<TODAY())return 'expired';return 'active'}
/* 0.36.13: هل الاشتراك متسدد ولا مستحق الدفع */
function ctDue(s,m){const t=ctType(s,m.type)||{};
 const price=r2(+t.price||0);
 const paid=r2((s.pays||[]).filter(p=>p.kind==='contract'&&+p.ct===+m.id&&!p.transfer).reduce((x,p)=>x+(+p.amt||0),0));
 return {price:price,paid:paid,due:r2(Math.max(0,price-paid)),ok:paid>=price-0.01}}
function ctStateTxt(s,m){const st=ctStatus(m),d=ctDue(s,m);
 if(st==='upgraded')return {k:'upgraded',t:'اترقّى',cls:'ok'};
 if(st==='canceled')return {k:'canceled',t:'ملغي',cls:'over'};
 if(st==='expired')return {k:'expired',t:'منتهي',cls:'over'};
 if(!d.ok)return {k:'due',t:'مستحق الدفع',cls:'over'};
 return {k:'active',t:'ساري',cls:'ok'}}
function ctLineKind(s,name,pharm){const sv=(s.services||[]).find(x=>x.name===name)||{},cat=String(sv.cat||''),n=String(name||'');
 if(pharm&&!cat)return 'Pharm';
 if(/عملي|جراح/.test(n))return 'Surg';
 if(/وجب|وجبة|فطار|غداء|عشاء|سناك/.test(n)||cat==='وجبات')return 'Meal';
 if(cat==='أشعة'||/أشعة|أشعه|سونار|رسم/.test(n))return 'Ash';
 if(cat==='تحاليل'||/تحليل/.test(n))return 'Lab';
 if(/إقامة|غرفة|سرير/.test(n))return 'Room';
 if(/كشف|استشار|زيارة|متابعة/.test(n)||cat==='عيادات'||cat==='خدمات')return 'Exam';
 return ''}
function ctPkgLeft(m,t){const items=(t&&t.items)||[],used=(m&&m.used)||[];
 return items.map(i=>{
  /* 0.36.10: المطابقة بالكود/الخدمة الأول، وبالاسم كخطة بديلة */
  const u=used.filter(x=>((i.sid&&x.sid&&+x.sid===+i.sid)||(!i.sid||!x.sid)&&x.name===i.name))
   .reduce((a,x)=>a+(+x.qty||1),0);
  return {name:i.name,sid:+i.sid||0,qty:+i.qty||1,used:u,left:Math.max(0,(+i.qty||1)-u),price:+i.price||0}})}
function ctPkgValueLeft(m,t){return r2(ctPkgLeft(m,t).reduce((a,x)=>a+x.left*x.price,0))}
function ctFor(s,pid){if(!pid)return null;
 const list=(s.subs||[]).filter(m=>!m.deleted&&+m.patient===+pid&&ctStatus(m)==='active')
  .sort((a,b)=>String(b.start||'').localeCompare(String(a.start||''))||(+b.id-+a.id));
 return list[0]||null}
function ctDiscCalc(s,v){const m=ctFor(s,v.patient);if(!m)return null;
 const t=ctType(s,m.type);if(!t||t.kind==='باكدج')return null;
 /* 0.36.55: خصم الصيدلية (سابع نسبة) + سقف استخدام شهري لكل بند */
 const _ph=!!v.rx||/صرف من الصيدلية/.test(String(v.notes||''));
 const month=String(v.date||TODAY()).slice(0,7);
 m.usage=(m.usage||[]).filter(u=>(+u.invoice||0)!==(+v.id||0));
 const usedQty=k=>r2((m.usage||[]).filter(u=>u.month===month&&u.k===k).reduce((x,u)=>x+(+u.qty||0),0));
 const added={};
 let amt=0;const detail=[],over=[];
 for(const it of (v.items||[])){
  if(it.ctSkip)continue;
  const k=ctLineKind(s,it.name,_ph);if(!k)continue;
  const r=+t['dis'+k]||0;if(!r)continue;
  const q=Math.max(1,+it.qty||1),cap=+(((t.caps||{})[k])||0);
  if(cap>0&&usedQty(k)+(added[k]||0)+q>cap){over.push({name:it.name,k:k,cap:cap,used:r2(usedQty(k)+(added[k]||0))});continue}
  added[k]=r2((added[k]||0)+q);
  const base=r2((+it.price||0)*q),d=r2(base*r/100);
  if(d>0){amt=r2(amt+d);detail.push({name:it.name,rate:r,d})}}
 /* 0.36.55: تسجيل الاستخدام مرة واحدة بعد ما نخلص بنود الفاتورة */
 for(const k in added){if(added[k]>0)m.usage.push({month:month,k:k,qty:added[k],invoice:+v.id||0,date:v.date||TODAY()})}
 if(over.length)v.ctCapWarn=over;
 if(amt<=0)return null;return {sub:m,type:t,amt,detail,over:over}}
function invCtDisc(s,v){if(!v||v.ctOff)return 0;return +v.ctDisc||0}
function VContracts(){const s=store();
 const types=(s.ctTypes||[]).filter(x=>!x.deleted),subs=(s.subs||[]).filter(x=>!x.deleted);
 const act=subs.filter(m=>ctStatus(m)==='active');
 const rev=(s.pays||[]).filter(p=>p.kind==='contract').reduce((t,p)=>t+(+p.amt||0),0);
 /* 0.36.45: الإيراد المقدّم (التزام) والمكتسب فعليًا + تنبيه الانتهاء */
 const _unearnedAcc=accIdOf(s,'2106');
 let _unearned=0,_earned=0;
 try{const _M=accMap(s);_unearned=r2(-accBalOf(_M,_unearnedAcc));
  _earned=r2(rev-_unearned)}catch(e){}
 const _soon=subs.filter(m=>ctStatus(m)==='active'&&m.end&&String(m.end)>=TODAY()
  &&dayDiff(m.end,TODAY())!=null&&dayDiff(m.end,TODAY())<=30);
 const _renewed=subs.filter(m=>+m.renewCount>0).length;
 const _renewRate=subs.length?Math.round(_renewed/subs.length*100):0;
 const _discT=r2(subs.reduce((t,m)=>t+(+m.discUsed||0),0));
 const disc=(s.invoices||[]).filter(v=>!v.deleted).reduce((t,v)=>t+invCtDisc(s,v),0);
 const soon=act.filter(m=>m.end&&String(m.end)<=addDays(TODAY(),30));
 const _hasTypes=types.length>0;
 let h='<div class=mtop><h3>'+ICO.users+' العضويات والعقود</h3>'
  +(canAct('expense')?'<button class=add onclick="ctTypeAdd()">١) نوع اشتراك جديد</button> <button class="add sm '+(types.length?'':'grey')+'" onclick="ctSubAdd()">٢) إضافة مشترك</button>':'')+'</div>';
 h+='<div class=panel style="background:#f8fafc;border-color:#cbd5e1"><b>الخطوات بالترتيب:</b>'
  +'<ol class=hint style="margin:6px 18px 0 0;padding:0">'
  +'<li><b>اعمل نوع اشتراك</b> الأول (زرار «١) نوع اشتراك جديد»): الاسم · السعر السنوي · المدة · نسب الخصم أو بنود الباكدج.</li>'
  +'<li><b>أضف المشترك</b> (زرار «٢) إضافة مشترك»): اختار النوع، واربطه بملف مريض — الربط هو اللي بيخلي الخصم يتطبق في الفاتورة.</li>'
  +'<li><b>سجّل الدفع</b> من شاشة المشترك (كارت) أو من الخزينة، وبعدها أي فاتورة للمريض ده الخصم بينزل لوحده في سطر «خصم اشتراك».</li></ol>'
  +(_hasTypes?'':'<p class=hint style="color:#b42318"><b>مفيش أنواع اشتراك لسه — ابدأ بالخطوة ١.</b></p>')
  +'</div>';
 h+='<p class=hint>ثلاثة أنواع: عضوية فردية/عائلية · عقد شركة لموظفيها · باكدج بنود مدفوعة مقدمًا. الخصم يُحسب تلقائيًا في الفاتورة في سطر منفصل، ولا يُطبق خصمان على البند نفسه.</p>';
 h+='<p class=hint><b>محاسبيًا:</b> قيمة الاشتراك تُسجل «إيرادات مقدمة» يوم الدفع، وتتحول إيراد شهر بشهر تلقائيًا — مش إيراد مرة واحدة.</p>';
 h+='<div class=cards><div class=card><small>مشتركون نشطون</small><b>'+act.length+'</b></div>'
  +'<div class=card><small>محصّل العقود (إيراد مقدّم)</small><b>'+num(rev)+'</b></div>'
  +'<div class=card><small>خصومات تحملها المستشفى</small><b>'+num(disc)+'</b></div>'
  +'<div class=card><small>تجديد خلال ٣٠ يومًا</small><b>'+soon.length+'</b></div></div>';
 if(!types.length)h+='<div class=panel><p class=hint>لا توجد أنواع عقود بعد. أضف نوعًا (عضوية أو عقد شركة أو باكدج) ثم أضف المشتركين.</p></div>';
 else h+='<div class=sec><h3>أنواع العقود</h3><table class=ptbl><tr><th>النوع</th><th>الفئة</th><th>القيمة</th><th>المدة</th><th>كشف</th><th>عمليات</th><th>صيدلية</th><th>تحاليل</th><th>إقامة</th><th>بنود الباكدج</th><th>سقف شهري</th><th></th></tr>'
  +types.map(t=>'<tr><td><b>'+esc(t.name)+'</b></td><td>'+esc(t.kind||'—')+'</td><td>'+num(t.price||0)+'</td><td>'+(+t.months||12)+' شهر</td>'
   +'<td>'+(t.kind==='باكدج'?'—':num(t.disExam||0)+'%')+'</td><td>'+(t.kind==='باكدج'?'—':num(t.disSurg||0)+'%')+'</td><td>'+(t.kind==='باكدج'?'—':num(t.disPharm||0)+'%')+'</td>'
   +'<td>'+(t.kind==='باكدج'?'—':num(t.disLab||0)+'%')+'</td><td>'+(t.kind==='باكدج'?'—':num(t.disAsh||0)+'%')+'</td>'
   +'<td>'+(t.kind==='باكدج'?'—':num(t.disRoom||0)+'%')+'</td><td>'+(t.kind==='باكدج'?'—':num(t.disMeal||0)+'%')+'</td>'
   +'<td>'+(t.kind==='باكدج'?((t.items||[]).length+' بند'):'—')+'</td>'
   +'<td>'+(t.kind==='باكدج'?'—':(()=>{const cp=t.caps||{};const n=CT_RATES.filter(r=>+cp[r.k]>0).length;return n?(n+' بند'):'—'})())+'</td>'
   +'<td>'+(canAct('expense')&&t.kind!=='باكدج'?'<button class="add sm grey" onclick="ctCapsEdit('+t.id+')">سقوف</button>':'')+'</td>'
   +'<td>'+(canAct('expense')?'<button class="add sm grey" onclick="ctTypeEdit('+t.id+')">تعديل</button> <button class="x" onclick="ctTypeDel('+t.id+')">✕</button>':'')+'</td></tr>').join('')+'</table></div>';
 h+='<div class=sec><h3>المشتركون ('+subs.length+')</h3>';
 h+=subs.length?'<table class=ptbl><tr><th>الرقم</th><th>الاسم</th><th>النوع</th><th>الجهة</th><th>من</th><th>إلى</th><th>الحالة</th><th>المتبقي</th><th></th></tr>'
  +subs.slice().sort((a,b)=>String(b.start||'').localeCompare(String(a.start||''))).map(m=>{const st=ctStatus(m),t=ctType(s,m.type)||{};
   const comp=m.company?((s.subs||[]).find(x=>+x.id===+m.company)||{}).name:'';
   const left=t.kind==='باكدج'?ctPkgValueLeft(m,t):null;
   const _pat=m.patient?(pat(s,m.patient)||{}):null;
   return '<tr><td dir=ltr>'+esc(m.no||'—')+'</td><td><b>'+esc(m.name)+'</b>'+(+m.count>1?' <small>('+m.count+' أفراد)</small>':'')
    +(_pat?'<br><small class=ok>🔗 ملف المريض: '+esc(_pat.name||'')+'</small>':(canAct('expense')?'<br><button class="add sm grey" onclick="ctLink('+m.id+')">🔗 ربط بمريض</button>':''))+'</td>'
    +'<td>'+esc(t.name||'—')+'</td><td><small>'+esc(comp||'—')+'</small></td><td dir=ltr>'+esc(m.start||'—')+'</td><td dir=ltr>'+esc(m.end||'—')+'</td>'
    +'<td class="'+(ctStateTxt(s,m).cls)+'">'+esc(ctStateTxt(s,m).t)+(ctDue(s,m).due>0?'<br><small>مستحق '+num(ctDue(s,m).due)+' ج</small>':'')+'</td>'
    +'<td>'+(left==null?'—':num(left))+'</td><td>'
    +(canAct('expense')?'<button class="add sm" onclick="ctRenew('+m.id+')">تجديد</button> '
      +(t.kind==='باكدج'?'<button class="add sm grey" onclick="ctPkgView('+m.id+')">الاستهلاك</button> ':'')
      +'<button class="add sm grey" onclick="ctCard('+m.id+')">كارت</button> '
      +(st==='canceled'?'':'<button class="x" onclick="ctCancel('+m.id+')">✕</button>'):'')
    +'</td></tr>'}).join('')+'</table>':'<p class=hint>لا يوجد مشتركون بعد.</p>';
 h+='</div>';
 if(soon.length)h+='<div class=sec><h3>تنبيهات التجديد</h3><table class=ptbl><tr><th>المشترك</th><th>ينتهي</th><th>النوع</th><th></th></tr>'
  +soon.map(m=>'<tr><td><b>'+esc(m.name)+'</b></td><td dir=ltr>'+esc(m.end)+'</td><td>'+esc(ctTypeName(s,m.type)||'—')+'</td>'
   +'<td>'+(canAct('expense')?'<button class="add sm" onclick="ctRenew('+m.id+')">تجديد</button>'+(ctStatus(m)==='active'?' <button class="add sm grey" onclick="ctUpgrade('+m.id+')">⬆ ترقية</button>':''):'')+'</td></tr>').join('')+'</table></div>';
 if(types.length)h+='<div class=sec><h3>تقرير لكل نوع</h3><table class=ptbl><tr><th>النوع</th><th>مشتركون</th><th>إيراد</th><th>خصومات</th><th>الصافي</th><th>نسبة الاستخدام</th></tr>'
  +types.map(t=>{const ms=subs.filter(m=>+m.type===+t.id);
   const rv=ms.reduce((x,m)=>x+(s.pays||[]).filter(p=>p.kind==='contract'&&+p.ct===+m.id).reduce((a,p)=>a+(+p.amt||0),0),0),dc=ms.reduce((x,m)=>x+(+m.discUsed||0),0);
   const use=t.kind==='باكدج'&&ms.length?Math.round(ms.reduce((x,m)=>x+(1-(ctPkgValueLeft(m,t)/Math.max(1,+t.price||1))),0)/ms.length*100):null;
   return '<tr><td><b>'+esc(t.name)+'</b></td><td>'+ms.length+'</td><td>'+num(rv)+'</td><td>'+num(dc)+'</td><td><b>'+num(rv-dc)+'</b></td><td>'+(use==null?'—':use+'%')+'</td></tr>'}).join('')+'</table></div>';
 /* 0.36.13: تقرير المشتركين — الحالات والمستحق عليهم */
 const _st={active:0,expired:0,due:0,canceled:0};let _dueT=0;
 subs.forEach(m=>{const k=ctStateTxt(s,m).k;_st[k]=(_st[k]||0)+1;const d=ctDue(s,m).due;if(k!=='canceled')_dueT=r2(_dueT+d)});
 h+='<div class=sec><h3>تقرير المشتركين</h3><div class=cards>'
  +'<div class=card><small>ساري</small><b>'+(_st.active||0)+'</b></div>'
  +'<div class=card><small>مستحق الدفع</small><b class=over>'+(_st.due||0)+'</b></div>'
  +'<div class=card><small>منتهي</small><b>'+(_st.expired||0)+'</b></div>'
  +'<div class=card><small>إجمالي المستحق</small><b>'+num(_dueT)+'</b></div></div>';
 const _dueList=subs.map(m=>({m:m,d:ctDue(s,m),st:ctStateTxt(s,m)})).filter(x=>x.d.due>0&&x.st.k!=='canceled');
 h+=_dueList.length?'<table class=ptbl><tr><th>المشترك</th><th>رقم العضوية</th><th>المريض</th><th>القيمة</th><th>المدفوع</th><th>المستحق</th><th>ينتهي</th></tr>'
  +_dueList.map(x=>'<tr><td><b>'+esc(x.m.name)+'</b></td><td dir=ltr>'+esc(x.m.no||'')+'</td>'
   +'<td>'+(x.m.patient?esc((pat(s,x.m.patient)||{}).name||'—'):'—')+'</td><td>'+num(x.d.price)+'</td><td>'+num(x.d.paid)+'</td>'
   +'<td class=over><b>'+num(x.d.due)+'</b></td><td dir=ltr>'+esc(x.m.end||'')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا يوجد مستحق على المشتركين.</p></div>';
 h+='<div class=cards>'
  +'<div class="card"><small>إيراد الاشتراكات المحصّل</small><b>'+num(rev)+'</b></div>'
  +'<div class="card"><small>إيراد مكتسب</small><b>'+num(_earned)+'</b></div>'
  +'<div class="card"><small>إيرادات مقدمة (غير مكتسبة)</small><b class="over">'+num(_unearned)+'</b><small class=hint>التزام في الميزانية</small></div>'
  +'<div class="card"><small>معدل التجديد</small><b>'+_renewRate+'%</b></div>'
  +'<div class="card"><small>خصومات المشتركين</small><b>'+num(_discT)+'</b></div></div>';
 if(_soon.length)h+='<div class="panel" style="border-color:#c2410c"><b style="color:#c2410c">تنبيه: '+_soon.length+' اشتراك ينتهي خلال ٣٠ يوم</b><p class=hint>'
  +_soon.map(m=>esc(m.name)+' — '+fdate(m.end)).join(' · ')+'</p></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="printContracts()">'+ICO.printer+' طباعة كشف المشتركين</button></div>';
 return h}
window.ctTypeAdd=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 const kind=await prompt2('الفئة: فردي / عائلي / شركات / باكدج','فردي');if(kind===null)return;
 const K=CT_KINDS.find(x=>String(kind).trim()===x)||'فردي';
 const name=await prompt2('اسم النوع (مثال: عضوية ذهبية / عقد مصنع النور / باكدج فحص شامل)','');if(name===null||!String(name).trim())return;
 const price=await prompt2('القيمة (ج)',K==='شركات'?'حسب العقد':'0');if(price===null)return;
 const months=await prompt2('المدة بالشهور','12');if(months===null)return;
 const t={id:0,name:String(name).trim(),kind:K,price:r2(+String(price).replace(/[^0-9.-]/g,'')||0),months:+months||12,
  disExam:0,disSurg:0,disLab:0,disRoom:0,items:[],active:1};
 if(K==='باكدج'){
  const n=await prompt2('عدد بنود الباكدج','3');if(n===null)return;
  for(let i=0;i<Math.max(1,Math.min(20,+n||1));i++){
   const nm=await prompt2('اسم البند رقم '+(i+1)+' (مثال: صورة دم كاملة)',(s.services[i]||{}).name||'');if(nm===null)return;
   if(!String(nm).trim())continue;
   const q=await prompt2('عدد المرات المشمولة','1');if(q===null)return;
   const pr=await prompt2('قيمة البند (ج)','0');if(pr===null)return;
   const _sv=(s.services||[]).find(x=>x.name===String(nm).trim());
   t.items.push({name:String(nm).trim(),qty:+q||1,price:r2(+String(pr).replace(/[^0-9.-]/g,'')||0),sid:_sv?+_sv.id:0})}
 }else{
  for(const r of CT_RATES){const key='dis'+r.k;
   const v=await prompt2('نسبة خصم '+r.t+' (٪)',r.k==='Exam'?'25':'0');if(v===null)return;
   t[key]=Math.max(0,Math.min(100,+v||0))}
 }
 s.ctTypes=s.ctTypes||[];t.id=nid(s,'ctTypes');s.ctTypes.push(t);
 AUD('add','نوع عقد',t.id,t.name);save(s);render();toast('تمت إضافة النوع')};
window.ctCapsEdit=async id=>{const s=store(),t=ctType(s,id);if(!t||!canAct('expense'))return;
 t.caps=t.caps||{};
 for(const r of CT_RATES){const v=await prompt2('سقف استخدام «'+r.t+'» في الشهر (0 = بلا سقف)',String(+t.caps[r.k]||0));
  if(v===null)return;t.caps[r.k]=Math.max(0,Math.round(+String(v).replace(/[^0-9]/g,'')||0))}
 AUD('edit','نوع عقد',t.id,'سقوف شهرية — '+CT_RATES.map(r=>r.t+' '+(+t.caps[r.k]||0)).join(' · '));
 save(s);render();toast('اتحفظت السقوف الشهرية')};
window.ctTypeEdit=async id=>{const s=store(),t=ctType(s,id);if(!t||!canAct('expense'))return;
 const name=await prompt2('اسم النوع',t.name);if(name===null)return;t.name=String(name).trim()||t.name;
 const price=await prompt2('القيمة (ج)',String(+t.price||0));if(price===null)return;t.price=r2(+String(price).replace(/[^0-9.-]/g,'')||0);
 const months=await prompt2('المدة بالشهور',String(+t.months||12));if(months===null)return;t.months=+months||12;
 if(t.kind==='باكدج'){
  const add=await prompt2('إضافة بند جديد للباكدج؟ أدخل الاسم أو اتركه فارغًا',(t.items||[]).length?'':'');
  if(add===null)return;
  if(String(add).trim()){const q=await prompt2('عدد المرات','1');if(q===null)return;
   const pr=await prompt2('قيمة البند (ج)','0');if(pr===null)return;
   t.items=t.items||[];t.items.push({name:String(add).trim(),qty:+q||1,price:r2(+String(pr).replace(/[^0-9.-]/g,'')||0)})}
 }else{
  for(const r of CT_RATES){const key='dis'+r.k;
   const v=await prompt2('نسبة خصم '+r.t+' (٪)',String(+t[key]||0));if(v===null)return;t[key]=Math.max(0,Math.min(100,+v||0))}
 }
 AUD('edit','نوع عقد',t.id,t.name);save(s);render();toast('تم التعديل')};
window.ctTypeDel=async id=>{const s=store(),t=ctType(s,id);if(!t||!canAct('expense'))return;
 if(!(await ask('«'+t.name+'» سيُحذف من القائمة. المشتركون المسجلون عليه لن يتأثروا.','حذف النوع؟','احذف')))return;
 AUD('del','نوع عقد',t.id,t.name);softDel(s,'ctTypes',id);save(s);render();toast('تم الحذف')};
function ctNextNo(s){let mx=0;for(const m of (s.subs||[])){const n=+String(m.no||'').replace(/[^0-9]/g,'');if(n>mx)mx=n}
 return 'CT-'+String(mx+1).padStart(4,'0')}
window.ctSubAdd=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 const types=(s.ctTypes||[]).filter(x=>!x.deleted);
 if(!types.length)return warn('أضف نوع عقد أولًا','لا توجد أنواع');
 const _pick=await promptSel('١) نوع الاشتراك',types.map(t=>t.name),types[0].name);if(_pick===null)return;
 const t=types.find(x=>x.name===_pick);if(!t)return warn('اختر نوع من القائمة','النوع');
 /* 0.36.10: ربط المشترك بملف مريض من أول لحظة */
 const _ps=(s.patients||[]).filter(p=>!p.deleted).slice(-400);
 let _pid=0;
 if(_ps.length){const _opts=['بدون ربط'].concat(_ps.map(p=>p.name+(p.no?' — '+p.no:'')));
  const _pk=await promptSel('٢) اربط المشترك بملف مريض (الربط هو اللي بيخلي الخصم ينزل في الفاتورة)',_opts,'بدون ربط');
  if(_pk===null)return;
  if(_pk!=='بدون ربط'){const _p=_ps.find(x=>(x.name+(x.no?' — '+x.no:''))===_pk);if(_p)_pid=+_p.id}}
 const _pn=_pid?(pat(s,_pid)||{}).name:'';
 const name=await prompt2('٣) '+(t.kind==='شركات'?'اسم الشركة/المصنع/المدرسة':'اسم المشترك'),_pn||'');if(name===null||!String(name).trim())return;
 const phone=await prompt2('الهاتف','');if(phone===null)return;
 const count=await prompt2('عدد المشمولين (موظفين/أفراد)','1');if(count===null)return;
 const start=await prompt2('تاريخ البداية (سنة-شهر-يوم)',TODAY());if(start===null)return;
 const end=await prompt2('تاريخ النهاية',ctAddMonths(start,t.months));if(end===null)return;
 const m={id:nid(s,'subs'),no:ctNextNo(s),name:String(name).trim(),type:+t.id,phone:String(phone||'').trim(),
  count:+count||1,start:String(start),end:String(end),status:'active',paid:0,discUsed:0,used:[],company:0,patient:_pid,
  by:(curUser()||{}).name||(curUser()||{}).u||'',created:TODAY()};
 /* 0.36.13: المشترك لازم يكون مريض في سجل المرضى */
 if(!m.patient){
  let _p=(s.patients||[]).find(x=>!x.deleted&&String(x.name||'').trim()===m.name&&String(x.phone||'').trim()===String(m.phone||'').trim());
  if(!_p){
   const _no=String(+((s.cfg||{}).fileno||1));
   _p={id:nid(s,'patients'),no:_no,name:m.name,phone:m.phone||'',nid:'',sex:'ذكر',gov:'المنوفية',markaz:'الشهداء',
    addr:'',notes:'مشترك — '+(t.name||''),created:TODAY(),docs:[]};
   s.patients=s.patients||[];s.patients.push(_p);
   s.cfg=s.cfg||{};s.cfg.fileno=(+s.cfg.fileno||1)+1;
   AUD('add','مريض',_p.id,'ملف مريض تلقائي للمشترك '+m.name)}
  m.patient=+_p.id}
 s.subs=s.subs||[];s.subs.push(m);
 const payIt=await ask('تحصيل قيمة العقد ('+num(t.price||0)+' ج) الآن؟ المبلغ يتسجل «إيرادات مقدمة» (التزام) ويتحول إيراد شهر بشهر — مش إيراد مرة واحدة.','تحصيل قيمة العقد؟','تحصيل');
 if(payIt&&+t.price>0){m.paid=r2(+t.price||0);
  s.pays=s.pays||[];s.pays.push({id:nid(s,'pays'),invoice:0,ct:+m.id,kind:'contract',amt:m.paid,date:TODAY(),at:NOWT(),
   by:(curUser()||{}).name||(curUser()||{}).u||''})}
 AUD('add','مشترك',m.id,m.name+' — '+t.name);save(s);render();toast('تمت الإضافة '+(m.no||''))};
window.ctLink=async id=>{const s=store(),m=(s.subs||[]).find(x=>+x.id===+id);if(!m)return;
 if(!canAct('expense'))return toast('غير مسموح');
 const ps=(s.patients||[]).filter(p=>!p.deleted).slice(-400);
 if(!ps.length)return warn('لا يوجد مرضى مسجلون','ربط بعضوية');
 const opts=ps.map(p=>p.name+(p.no?' — '+p.no:''));
 const pick=await promptSel('اربط «'+m.name+'» بملف مريض',opts,'');
 if(pick===null)return;
 const p=ps.find(x=>(x.name+(x.no?' — '+x.no:''))===pick);if(!p)return;
 m.patient=+p.id;AUD('edit','مشترك',m.id,'ربط '+m.name+' بملف المريض '+p.name);
 save(s);render();toast('اتربط بملف '+p.name)};
window.ctLinkFromPatient=async pid=>{const s=store(),p=pat(s,pid);if(!p)return;
 if(!canAct('expense'))return toast('غير مسموح');
 const subs=(s.subs||[]).filter(x=>!x.deleted&&ctStatus(x)==='active');
 if(!subs.length)return warn('لا توجد عضويات سارية','ربط بعضوية');
 const opts=subs.map(m=>(m.no||'')+' — '+m.name+' ('+ctTypeName(s,m.type)+')');
 const pick=await promptSel('اربط «'+p.name+'» بعضوية',opts,'');
 if(pick===null)return;
 const m=subs.find(x=>((x.no||'')+' — '+x.name+' ('+ctTypeName(s,x.type)+')')===pick);if(!m)return;
 m.patient=+pid;AUD('edit','مشترك',m.id,'ربط '+m.name+' بملف المريض '+p.name);
 save(s);render();toast('اتربطت العضوية بملف '+p.name)};
/* 0.36.56: ترقية شريحة — الفرق نقدية، وغير المكتسب يتحول داخليًا للاشتراك الجديد */
function ctRecognizedTo(s,py,until){
 const sub=(s.subs||[]).find(x=>+x.id===+py.ct)||null;
 const ty=sub?ctType(s,sub.type):null;
 const months=Math.max(1,+((ty&&ty.months)||0)||12);
 const amt=r2(+py.amt||0);if(!(amt>0))return 0;
 const start=String((sub&&sub.start)||py.date||TODAY()).slice(0,10);
 const sd=new Date(start+'T00:00:00');if(isNaN(sd))return 0;
 const per=r2(amt/months),stop=new Date(String(until)+'T00:00:00');
 let done=0;
 for(let i=0;i<months;i++){
  const d=new Date(sd.getFullYear(),sd.getMonth()+i+1,0);
  if(d>stop)break;
  const isLast=(i===months-1),val=isLast?r2(amt-done):per;done=r2(done+val)}
 return done}
window.ctUpgrade=async id=>{const s=store(),m=(s.subs||[]).find(x=>!x.deleted&&+x.id===+id);
 if(!m||!canAct('expense'))return toast('غير مسموح');
 if(ctStatus(m)!=='active')return warn('الاشتراك ده مش ساري — الترقية للساري بس','ترقية');
 const cur=ctType(s,m.type)||{};
 const types=(s.ctTypes||[]).filter(t=>!t.deleted&&+t.id!==+m.type&&String(t.kind||'')===String(cur.kind||'')&&+t.price>+cur.price);
 if(!types.length)return warn('مفيش شريحة أعلى من نفس الفئة — أضف نوع بسعر أعلى الأول','ترقية');
 const pick=await promptSel('ارقّي «'+m.name+'» لأي شريحة؟',types.map(t=>t.name+' — '+num(t.price)+' ج'),types[0].name+' — '+num(types[0].price));
 if(pick===null)return;
 const t2=types.find(t=>pick.indexOf(t.name+' — ')===0)||types[0];
 const diff=r2((+t2.price||0)-(+cur.price||0));
 if(!(diff>0))return warn('الشريحة الجديدة لازم تكون أغلى','ترقية');
 const upDate=TODAY();
 const pays=(s.pays||[]).filter(p=>p.kind==='contract'&&+p.ct===+m.id&&!(+p.transfer));
 const paidAll=r2(pays.reduce((t,p)=>t+(+p.amt||0),0));
 const recognized=r2(pays.reduce((t,p)=>t+ctRecognizedTo(s,p,upDate),0));
 const unearned=r2(Math.max(0,paidAll-recognized));
 if(!(await ask('ترقية من «'+(cur.name||'')+'» لـ «'+(t2.name||'')+'» — الفرق <b>'+num(diff)+' ج</b> يتدفع الآن.<br>القديم يتقفل '+fdate(upDate)+': اتعرف إيراد <b>'+num(recognized)+' ج</b>، وغير المكتسب <b>'+num(unearned)+' ج</b> يتحول للاشتراك الجديد بدون حركة نقدية.<br>الجديد '+(+t2.months||12)+' شهر من '+fdate(upDate)+'. تكمل؟','ترقية شريحة','رقّي')))return;
 /* ١) القديم: يتقفل بتاريخ الترقية ووقف الاعتراف عليه */
 m.status='upgraded';m.upgradedAt=upDate;m.upgradedTo=+t2.id;m.prevEnd=m.end;m.end=upDate;
 pays.forEach(p=>{p.cutAt=upDate});
 /* ٢) الجديد */
 const nm={id:nid(s,'subs'),no:ctNextNo(s),name:m.name,type:+t2.id,phone:m.phone||'',count:+m.count||1,
  start:upDate,end:ctAddMonths(upDate,+t2.months||12),status:'active',paid:0,discUsed:0,used:[],usage:[],
  company:+m.company||0,patient:+m.patient||0,by:(curUser()||{}).name||(curUser()||{}).u||'',created:upDate,fromSub:+m.id};
 s.subs=s.subs||[];s.subs.push(nm);
 /* ٣) الفرق نقدية + غير المكتسب تحويل داخلي (بدون نقدية) */
 s.pays=s.pays||[];
 s.pays.push({id:nid(s,'pays'),invoice:0,ct:+nm.id,kind:'contract',amt:diff,date:upDate,at:NOWT(),
  note:'فرق ترقية شريحة — '+(cur.name||'')+' ← '+(t2.name||''),by:(curUser()||{}).name||''});
 if(unearned>0)s.pays.push({id:nid(s,'pays'),invoice:0,ct:+nm.id,kind:'contract',amt:unearned,transfer:1,date:upDate,at:NOWT(),
  note:'تحويل إيراد مقدّم من '+(m.no||''),by:(curUser()||{}).name||''});
 AUD('edit','مشترك',m.id,'ترقية شريحة '+m.name+': '+(cur.name||'')+' ← '+(t2.name||'')+' — فرق '+num(diff)+' ج · اتعرف '+num(recognized)+' ج · اتحول غير مكتسب '+num(unearned)+' ج · اشتراك جديد '+(nm.no||''));
 save(s);render();toast('اترقّى — اشتراك جديد '+nm.no+' والفرق '+num(diff)+' ج')};
window.ctRenew=async id=>{const s=store(),m=(s.subs||[]).find(x=>+x.id===+id);if(!m||!canAct('expense'))return;
 const t=ctType(s,m.type)||{};
 const start=await prompt2('تاريخ بداية التجديد',TODAY());if(start===null)return;
 const end=await prompt2('تاريخ النهاية',ctAddMonths(start,t.months||12));if(end===null)return;
 const price=await prompt2('قيمة التجديد (ج)',String(+t.price||0));if(price===null)return;
 m.start=String(start);m.end=String(end);m.status='active';
 const amt=r2(+String(price).replace(/[^0-9.-]/g,'')||0);
 if(amt>0){m.paid=r2((+m.paid||0)+amt);
  s.pays=s.pays||[];s.pays.push({id:nid(s,'pays'),invoice:0,ct:+m.id,kind:'contract',amt,date:TODAY(),at:NOWT(),
   by:(curUser()||{}).name||(curUser()||{}).u||''})}
 AUD('edit','مشترك',m.id,'تجديد '+m.name+' حتى '+m.end);save(s);render();toast('تم التجديد')};
window.ctCancel=async id=>{const s=store(),m=(s.subs||[]).find(x=>+x.id===+id);if(!m||!canAct('expense'))return;
 if(!(await ask('«'+m.name+'» ستُلغى ولن تعطي خصمًا.','إلغاء الاشتراك؟','إلغاء')))return;
 m.status='canceled';AUD('edit','مشترك',m.id,'إلغاء '+m.name);save(s);render();toast('تم الإلغاء')};
window.ctPkgView=id=>{const s=store(),m=(s.subs||[]).find(x=>+x.id===+id);if(!m)return;
 const t=ctType(s,m.type)||{},rows=ctPkgLeft(m,t);
 const body='<table class="inv-tbl"><thead><tr><th>البند</th><th>المشمول</th><th>المستخدم</th><th>المتبقي</th><th>قيمة المتبقي</th></tr></thead><tbody>'
  +rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+r.qty+'</td><td>'+r.used+'</td><td><b>'+r.left+'</b></td><td>'+num(r.left*r.price)+'</td></tr>').join('')
  +'</tbody></table><p>إجمالي المتبقي من قيمة الباكدج: <b>'+num(ctPkgValueLeft(m,t))+' ج</b></p>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>استهلاك باكدج</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف استهلاك باكدج — '+esc(m.name),sub:'رقم: '+esc(m.no||'')+' · من '+esc(m.start||'')+' إلى '+esc(m.end||''),body:body})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.ctCard=id=>{const s=store(),m=(s.subs||[]).find(x=>+x.id===+id);if(!m)return;
 const t=ctType(s,m.type)||{};
 const body='<div style="border:2px solid #2C58B7;border-radius:12px;padding:14px;margin-top:8px">'
  +'<div style="font-size:1.1rem;font-weight:800">'+esc(m.name)+'</div>'
  +'<div>رقم الاشتراك: <b dir=ltr>'+esc(m.no||'')+'</b></div>'
  +'<div>النوع: <b>'+esc(t.name||'')+'</b>'+(t.kind?' ('+esc(t.kind)+')':'')+'</div>'
  +'<div>سارٍ من '+esc(m.start||'')+' إلى '+esc(m.end||'')+'</div>'
  +(t.kind==='باكدج'?'<div>المتبقي من الباكدج: <b>'+num(ctPkgValueLeft(m,t))+' ج</b></div>'
   :'<div>الخصومات: كشف '+num(t.disExam||0)+'% · عمليات '+num(t.disSurg||0)+'% · تحاليل '+num(t.disLab||0)+'% · إقامة '+num(t.disRoom||0)+'%</div>')
  +'<div style="margin-top:8px;font-size:.85rem">هذه البطاقة شخصية — تُقدَّم عند الكشف.</div></div>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كارت اشتراك</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كارت اشتراك',body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.printContracts=()=>{const s=store(),subs=(s.subs||[]).filter(x=>!x.deleted);
 const body='<table class="inv-tbl"><thead><tr><th>الرقم</th><th>الاسم</th><th>النوع</th><th>من</th><th>إلى</th><th>الحالة</th><th>الهاتف</th></tr></thead><tbody>'
  +subs.map(m=>{const st=ctStatus(m);return '<tr><td>'+esc(m.no||'')+'</td><td>'+esc(m.name)+'</td><td>'+esc(ctTypeName(s,m.type))+'</td><td>'+esc(m.start||'')+'</td><td>'+esc(m.end||'')+'</td><td>'+(st==='active'?'سارية':(st==='expired'?'منتهية':'ملغاة'))+'</td><td>'+esc(m.phone||'')+'</td></tr>'}).join('')+'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كشف المشتركين</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف المشتركين والعقود',sub:'العدد: '+subs.length,body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
/* ربط الفاتورة: خصم العقد + استهلاك الباكدج */
function ctApplyToInvoice(s,v){
 if(v.id){for(const mm of (s.subs||[])){if((mm.usage||[]).some(x=>+x.invoice===+v.id))mm.usage=mm.usage.filter(x=>+x.invoice!==+v.id);
  if((mm.used||[]).some(x=>+x.invoice===+v.id))mm.used=mm.used.filter(x=>+x.invoice!==+v.id);
  if(+v.ctDisc)mm.discUsed=Math.max(0,r2((+mm.discUsed||0)-(+v.ctDisc||0)))}}
 const m=ctFor(s,v.patient);if(!m){v.ctDisc=0;v.ctSub=0;return}
 const t=ctType(s,m.type)||{};
 v.ctSub=+m.id;
 if(t.kind==='باكدج'){
  v.ctDisc=0;const used=[];
  const extraLines=[];
  for(const it of (v.items||[])){
   const rowAll=ctPkgLeft(m,t).find(r=>(r.sid&&it.sid&&+r.sid===+it.sid)||r.name===it.name);
   if(rowAll&&rowAll.left<=0){ /* الباقة خلصت — الكمية الزيادة مرفوضة */
    v.ctOver=(v.ctOver||[]);v.ctOver.push({name:it.name,over:+it.qty||1,left:0});continue}
   const left=ctPkgLeft(m,t).find(r=>r.left>0&&((r.sid&&it.sid&&+r.sid===+it.sid)||(!r.sid||!it.sid)&&r.name===it.name));
   if(!left)continue;
   const want=+it.qty||1,q=Math.min(want,left.left),over=r2(want-q);
   const unitPrice=+it.price||0;
   if(q>0){
    m.used=m.used||[];m.used.push({name:left.name,sid:left.sid||it.sid||0,qty:q,invoice:v.id,date:TODAY()});
    used.push({name:left.name,qty:q})}
   /* 0.36.17: الزيادة عن رصيد الباكدج تتحاسب بالسعر العادي */
   /* 0.36.45: تجاوز حد الباقة بيترفض — مش بيتحاسب بالسعر العادي من غير ما حد يعرف */
   if(over>0){v.ctOver=(v.ctOver||[]);v.ctOver.push({name:it.name,over:over,left:left.left})}
   it.qty=q||want;it.price=q>0?0:unitPrice;if(q>0)it.pkg=1}
  if(used.length)v.pkgUse=used;
 }else{
  /* 0.36.45: الخدمات المشمولة/غير المشمولة صريحة */
  const _inc=(t.inc||[]).map(x=>String(x).trim()).filter(Boolean);
  const _exc=(t.exc||[]).map(x=>String(x).trim()).filter(Boolean);
  if(_inc.length||_exc.length){
   v.items=(v.items||[]).map(it=>{
    const nm=String(it.name||'').trim();
    const excluded=_exc.indexOf(nm)>=0;
    const notIncluded=_inc.length>0&&_inc.indexOf(nm)<0;
    if(excluded||notIncluded)return Object.assign({},it,{ctSkip:1});
    return it})}
  const c=ctDiscCalc(s,v);
  v.ctDisc=c?c.amt:0;
  if(c){m.discUsed=r2((+m.discUsed||0)+c.amt)}
 }
}
/* ===== 0.36.3: التسويق والافتتاح ===== */
const MKT_PHASES=[{k:'w1',t:'قبل الافتتاح بأسبوع'},{k:'day',t:'يوم الافتتاح'},{k:'after',t:'بعد الافتتاح'}];
const MKT_TPL=[
 {name:'لافتة واجهة المستشفى',budget:0},{name:'بوسترات وبروشورات',budget:0},
 {name:'إعلانات ممولة (فيسبوك/إنستجرام)',budget:0},{name:'حفل الافتتاح وضيافة',budget:0},
 {name:'هدايا وتوزيعات',budget:0},{name:'مطبوعات ولوحات إرشادية',budget:0},
 {name:'تصوير ودعاية طبية',budget:0},{name:'تسويق أونلاين وشهر أول',budget:0}];
const MKT_TASKS=[
 {name:'تحديد موعد الافتتاح وتأكيده',phase:'w1'},{name:'دعوة الأطباء والشركاء',phase:'w1'},
 {name:'تجهيز اللافتة والبوسترات',phase:'w1'},{name:'حملة الإعلانات الممولة تبدأ',phase:'w1'},
 {name:'تجهيز بروتوكول الافتتاح والضيافة',phase:'w1'},{name:'تأكيد حضور الضيوف',phase:'w1'},
 {name:'استقبال الضيوف وجولة الأقسام',phase:'day'},{name:'تصوير الافتتاح ونشر البوستات',phase:'day'},
 {name:'تشغيل العيادات الخارجية بأسبوع تجربة',phase:'day'},
 {name:'متابعة أول 50 مريض وتقييم الخدمة',phase:'after'},{name:'تقرير مصروفات الافتتاح مقابل الميزانية',phase:'after'},
 {name:'حملة تسويق أول شهر (أونلاين + ميداني)',phase:'after'}];
const mktSpent=(s,id)=>(s.expenses||[]).filter(e=>!e.deleted&&+e.mk===+id).reduce((t,e)=>t+(+e.amt||0),0);
const mktPhaseTxt=k=>((MKT_PHASES.find(x=>x.k===k)||{}).t||'');
function VMarketing(){const s=store();
 const items=(s.mktItems||[]).filter(x=>!x.deleted),tasks=(s.mktTasks||[]).filter(x=>!x.deleted);
 const bud=items.reduce((t,x)=>t+(+x.budget||0),0),spent=items.reduce((t,x)=>t+mktSpent(s,x.id),0);
 const done=tasks.filter(t=>t.done).length;
 let h='<div class=mtop><h3>'+ICO.rep+' التسويق والافتتاح</h3>'
  +(canAct('expense')?'<button class=add onclick="mktItemAdd()">➕ بند صرف</button>':'')+'</div>';
 h+='<p class=hint>كل بند له ميزانية معتمدة، وأي مصروف بيتسجل هنا بينزل حركة في سجل حركة الخزينة تلقائي. مهام الافتتاح بمراحل: قبل الافتتاح بأسبوع · يوم الافتتاح · بعد الافتتاح.</p>';
 h+='<div class=cards><div class=card><small>الميزانية المعتمدة</small><b>'+num(bud)+'</b></div>'
  +'<div class=card><small>المصروف الفعلي</small><b>'+num(spent)+'</b></div>'
  +'<div class=card><small>المتبقي</small><b class="'+(bud-spent<0?'over':'')+'">'+num(bud-spent)+'</b></div>'
  +'<div class=card><small>مهام الافتتاح</small><b>'+done+' / '+tasks.length+'</b></div></div>';
 if(!items.length){
  h+='<div class=panel><p class=hint>لا توجد بنود بعد. اضغط «حمّل بنود جاهزة» هتلاقي بنود صرف الافتتاح المعتادة + قايمة مهام الافتتاح، وتعدّل الميزانية كما تريد.</p>'
   +(canAct('expense')?'<button class=add onclick="mktSeed()">'+ICO.rep+' حمّل بنود ومهام جاهزة</button>':'')+'</div>';
 }else{
  h+='<div class=sec><h3>بنود الصرف</h3><table class=ptbl><tr><th>البند</th><th>الميزانية</th><th>المصروف</th><th>الفرق</th><th>الحالة</th><th></th></tr>'
   +items.map(x=>{const sp=mktSpent(s,x.id),df=(+x.budget||0)-sp;
    const st=sp<=0?'لم يبدأ':(sp>(+x.budget||0)?'تجاوز الميزانية':'جاري');
    return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+num(x.budget||0)+'</td><td>'+num(sp)+'</td>'
     +'<td class="'+(df<0?'over':'')+'">'+num(df)+'</td><td>'+st+'</td><td>'
     +(canAct('expense')?'<button class="add sm" onclick="mktSpend('+x.id+')">مصروف</button> <button class="add sm grey" onclick="mktBudget('+x.id+')">الميزانية</button> <button class="x" onclick="mktItemDel('+x.id+')">✕</button>':'')
     +'</td></tr>'}).join('')+'</table>'
   +'<p class=hint>الإجمالي: ميزانية <b>'+num(bud)+'</b> ج · مصروف <b>'+num(spent)+'</b> ج · متبقي <b>'+num(bud-spent)+'</b> ج</p></div>';
 }
 h+='<div class=sec><h3>مهام الافتتاح</h3>';
 if(canAct('expense'))h+='<form class=inl onsubmit="mktTaskAdd(event)">'
  +'<input name=name placeholder="المهمة" style="flex:2" required>'
  +'<select name=phase>'+MKT_PHASES.map(p=>'<option value="'+p.k+'">'+p.t+'</option>').join('')+'</select>'
  +'<select name=owner><option value=0>— المسؤول —</option>'+(s.employees||[]).filter(e=>e.active!==false).map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
  +'<input type=date name=date value="'+TODAY()+'"><button class=add>＋</button></form>';
 if(tasks.length){
  MKT_PHASES.forEach(ph=>{const list=tasks.filter(t=>t.phase===ph.k);if(!list.length)return;
   h+='<h4>'+ph.t+'</h4><table class=ptbl><tr><th>المهمة</th><th>المسؤول</th><th>التاريخ</th><th>الحالة</th><th></th></tr>'
    +list.map(t=>{const e=(s.employees||[]).find(x=>+x.id===+t.owner)||{};
     return '<tr><td'+(t.done?' style="text-decoration:line-through;opacity:.6"':'')+'><b>'+esc(t.name)+'</b></td>'
      +'<td>'+esc(e.name||'—')+'</td><td dir=ltr>'+esc(t.date||'—')+'</td><td>'+(t.done?'خلصت':'مفتوحة')+'</td><td>'
      +(canAct('expense')?(t.done?'<button class="add sm grey" onclick="mktTaskDone('+t.id+')">رجّع</button>':'<button class="add sm" onclick="mktTaskDone('+t.id+')">خلصت</button>')
        +' <button class="x" onclick="mktTaskDel('+t.id+')">✕</button>':'')+'</td></tr>'}).join('')+'</table>'});
 } else h+='<p class=hint>لا توجد مهام بعد — أضف مهمة من الفورم فوق.</p>';
 h+='</div><div class="panel noprint"><button class="add sm" onclick="printMkt()">'+ICO.printer+' طباعة A4</button></div>';
 return h}
window.mktSeed=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 if(!(await ask('هنضيف '+MKT_TPL.length+' بنود صرف و'+MKT_TASKS.length+' مهمة افتتاح. الميزانيات هتكون صفر لحد ما تكتبها.','بنود ومهام جاهزة؟','أضف')))return;
 s.mktItems=s.mktItems||[];s.mktTasks=s.mktTasks||[];
 MKT_TPL.forEach(x=>{if(s.mktItems.some(y=>!y.deleted&&y.name===x.name))return;s.mktItems.push({id:nid(s,'mktItems'),name:x.name,budget:+x.budget||0,created:TODAY()})});
 MKT_TASKS.forEach(x=>{if(s.mktTasks.some(y=>!y.deleted&&y.name===x.name))return;s.mktTasks.push({id:nid(s,'mktTasks'),name:x.name,phase:x.phase,owner:0,date:'',done:0})});
 AUD('add','تسويق',0,'بنود ومهام افتتاح جاهزة');save(s);render();toast('اتضافت — أدخل الميزانيات')};
window.mktItemAdd=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 const name=await prompt2('اسم بند الصرف (لافتة / بوسترات / إعلان ممول...)','');if(name===null)return;if(!String(name).trim())return warn('أدخل اسم البند','البند');
 const b=await prompt2('الميزانية المعتمدة (ج)','0');if(b===null)return;
 s.mktItems=s.mktItems||[];s.mktItems.push({id:nid(s,'mktItems'),name:String(name).trim(),budget:+String(b).replace(/[^0-9.-]/g,'')||0,created:TODAY()});
 AUD('add','بند تسويق',0,String(name).trim());save(s);render();toast('تمت الإضافة البند')};
window.mktBudget=async id=>{const s=store(),x=(s.mktItems||[]).find(y=>+y.id===+id);if(!x||!canAct('expense'))return;
 const b=await prompt2('الميزانية المعتمدة لـ «'+x.name+'» (ج)',String(+x.budget||0));if(b===null)return;
 x.budget=+String(b).replace(/[^0-9.-]/g,'')||0;AUD('edit','بند تسويق',x.id,'ميزانية '+x.name+' = '+num(x.budget));save(s);render();toast('اتعدلت الميزانية')};
window.mktItemDel=async id=>{const s=store(),x=(s.mktItems||[]).find(y=>+y.id===+id);if(!x||!canAct('expense'))return;
 const sp=mktSpent(s,x.id);
 if(!(await ask('«'+x.name+'» سيُحذف من القائمة.'+(sp?' المصروفات المسجلة عليه ('+num(sp)+' ج) ستبقى في سجل حركة الخزينة.':''),'حذف البند؟','احذف')))return;
 AUD('del','بند تسويق',x.id,x.name);softDel(s,'mktItems',x.id);save(s);render();toast('تم الحذف')};
window.mktSpend=async id=>{const s=store(),x=(s.mktItems||[]).find(y=>+y.id===+id);if(!x||!canAct('expense'))return;
 const amt=await prompt2('المبلغ المصروف على «'+x.name+'» (ج)','');if(amt===null)return;
 const a=r2(+String(amt).replace(/[^0-9.-]/g,'')||0);if(!(a>0))return warn('أدخل مبلغ صحيح','المبلغ');
 const note=await prompt2('بيان المصروف (مثال: دفعة لشركة الدعاية)','تسويق — '+x.name);if(note===null)return;
 const ex={id:nid(s,'expenses'),date:TODAY(),at:NOWT(),t:String(note||'').trim()||('تسويق — '+x.name),amt:a,cat:0,cc:0,mk:+x.id,
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.expenses.push(ex);AUD('add','مصروف تسويق',ex.id,ex.t+' — '+num(a)+' ج');save(s);render();toast('تم التسجيل ونزل في سجل حركة الخزينة')};
window.mktTaskAdd=e=>{e.preventDefault();const s=store();if(!canAct('expense'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target)),name=String(f.name||'').trim();if(!name)return warn('أدخل المهمة','المهمة');
 s.mktTasks=s.mktTasks||[];s.mktTasks.push({id:nid(s,'mktTasks'),name,phase:f.phase||'w1',owner:+f.owner||0,date:String(f.date||''),done:0});
 AUD('add','مهمة افتتاح',0,name);save(s);render();toast('اتضافت')};
window.mktTaskDone=id=>{const s=store(),t=(s.mktTasks||[]).find(x=>+x.id===+id);if(!t||!canAct('expense'))return;
 t.done=t.done?0:1;AUD('edit','مهمة افتتاح',t.id,(t.done?'خلصت ':'مفتوحة ')+t.name);save(s);render()};
window.mktTaskDel=async id=>{const s=store(),t=(s.mktTasks||[]).find(x=>+x.id===+id);if(!t||!canAct('expense'))return;
 if(!(await ask('«'+t.name+'» ستُحذف من قائمة المهام.','حذف المهمة؟','احذف')))return;
 AUD('del','مهمة افتتاح',t.id,t.name);softDel(s,'mktTasks',t.id);save(s);render();toast('اتشالت')};
window.printMkt=()=>{const s=store(),items=(s.mktItems||[]).filter(x=>!x.deleted),tasks=(s.mktTasks||[]).filter(x=>!x.deleted);
 const bud=items.reduce((t,x)=>t+(+x.budget||0),0),spent=items.reduce((t,x)=>t+mktSpent(s,x.id),0);
 let body='<table class="inv-tbl"><thead><tr><th>البند</th><th>الميزانية</th><th>المصروف</th><th>الفرق</th><th>الحالة</th></tr></thead><tbody>'
  +items.map(x=>{const sp=mktSpent(s,x.id),df=(+x.budget||0)-sp;
   return '<tr><td>'+esc(x.name)+'</td><td>'+num(x.budget||0)+'</td><td>'+num(sp)+'</td><td>'+num(df)+'</td><td>'+(sp<=0?'لم يبدأ':(sp>(+x.budget||0)?'تجاوز':'جاري'))+'</td></tr>'}).join('')
  +'<tr><td><b>الإجمالي</b></td><td><b>'+num(bud)+'</b></td><td><b>'+num(spent)+'</b></td><td><b>'+num(bud-spent)+'</b></td><td></td></tr></tbody></table>';
 body+='<h4 style="margin:14px 0 6px">مهام الافتتاح</h4>';
 MKT_PHASES.forEach(ph=>{const list=tasks.filter(t=>t.phase===ph.k);if(!list.length)return;
  body+='<p style="margin:8px 0 4px"><b>'+ph.t+'</b></p><table class="inv-tbl"><thead><tr><th>المهمة</th><th>المسؤول</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>'
   +list.map(t=>{const e=(s.employees||[]).find(x=>+x.id===+t.owner)||{};
    return '<tr><td>'+esc(t.name)+'</td><td>'+esc(e.name||'—')+'</td><td>'+esc(t.date||'—')+'</td><td>'+(t.done?'خلصت':'مفتوحة')+'</td></tr>'}).join('')+'</tbody></table>'});
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>التسويق والافتتاح</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'التسويق والافتتاح — خطة الصرف والمهام',sub:'الميزانية '+num(bud)+' ج · المصروف '+num(spent)+' ج · المتبقي '+num(bud-spent)+' ج',body:body})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.9: جدول الورديات (تعريفات + توزيع شهري + قواعد راحة + تبديل + طباعة) ===== */
const SH_DEF=[{id:1,name:'صباحي',from:'08:00',to:'16:00'},{id:2,name:'مسائي',from:'16:00',to:'00:00'},{id:3,name:'ليلي',from:'00:00',to:'08:00'}];
const SH_DAYS=['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const SH_MAX_WEEK=48;
function shDefs(s){if(!Array.isArray(s.shifts)||!s.shifts.length)s.shifts=SH_DEF.map(x=>Object.assign({},x,{depts:[]}));return s.shifts}
const shMin=t=>{const p=String(t||'0:0').split(':');return (+p[0]||0)*60+(+p[1]||0)};
function shHours(from,to){let d=shMin(to)-shMin(from);if(d<=0)d+=1440;return Math.round(d/6)/10}
function shAddDays(d,n){const dt=new Date(d+'T00:00:00');dt.setDate(dt.getDate()+n);return dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate())}
function shWeekStart(d){const dt=new Date(d+'T00:00:00');const back=(dt.getDay()+1)%7;dt.setDate(dt.getDate()-back);return dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate())}
function shFor(s,emp,date){return (s.shiftAssign||[]).find(a=>+a.emp===+emp&&a.date===date)||null}
function shSet(s,emp,date,shift,dept){if(!Array.isArray(s.shiftAssign))s.shiftAssign=[];
 const ex=shFor(s,emp,date);
 if(!shift){if(ex)s.shiftAssign=s.shiftAssign.filter(a=>a!==ex);return}
 if(ex){ex.shift=+shift;ex.dept=+dept||ex.dept;ex.by=(curUser()||{}).name||'';ex.at=NOWT();return}
 s.shiftAssign.push({id:nid(s,'shiftAssign'),emp:+emp,date:date,shift:+shift,dept:+dept||0,by:(curUser()||{}).name||'',at:NOWT()})}
function shRuleWarn(s,emp,date,shift){
 const w=[],defs=shDefs(s),def=defs.find(x=>+x.id===+shift)||{};
 const same=(s.shiftAssign||[]).filter(a=>+a.emp===+emp&&a.date===date&&+a.shift!==+shift);
 if(same.length)w.push('الموظف عليه وردية أخرى في نفس اليوم');
 const prev=shFor(s,emp,shAddDays(date,-1)),pd=prev?defs.find(x=>+x.id===+prev.shift):null;
 if(pd&&pd.to&&def.from){
  /* 0.36.11: الوردية اللي بتنتهي 00:00 نهايتها 1440 دقيقة، مش صفر */
  let pe=shMin(pd.to);if(pe<=shMin(pd.from))pe+=1440;
  let cs=shMin(def.from);if(cs<pe)cs+=1440;
  const gap=cs-pe;
  if(gap<8*60)w.push('راحة '+Math.round(gap/6)/10+' ساعة فقط بعد وردية أمس (المطلوب ٨)')}
 let hrs=0;const ws=shWeekStart(date);
 for(let i=0;i<7;i++){const _d=shAddDays(ws,i);if(_d===date)continue;
  const a=shFor(s,emp,_d);if(!a)continue;
  const dd=defs.find(x=>+x.id===+a.shift);if(dd)hrs+=shHours(dd.from,dd.to)}
 hrs+=shHours(def.from,def.to);
 if(hrs>SH_MAX_WEEK)w.push('ساعات الأسبوع '+hrs+' ساعة (الحد '+SH_MAX_WEEK+')');
 return w}
const SHG={dept:0,week:''};
function shEmps(s,dept){const all=(s.employees||[]).filter(e=>!e.left&&e.active!==false);
 if(!dept)return all;return all.filter(e=>+e.dept===+dept)}
function VShifts(){const s=store(),defs=shDefs(s),deps=s.departments||[];
 let h='<div class=mtop><h3>'+ICO.clock+' جدول الورديات</h3>'
  +(canAct('deptEdit')?'<button class=add onclick="shDefAdd()">➕ وردية جديدة</button>':'')+'</div>';
 h+='<p class=hint>الورديات بتتعرّف مرة واحدة، وبعدها توزّع الموظفين على الأيام. القواعد تُتحقق تلقائيًا: منع ورديتين في نفس اليوم، راحة ٨ ساعات على الأقل بين الورديات، والحد الأسبوعي '+SH_MAX_WEEK+' ساعة.</p>';
 h+='<div class=cards><div class=card><small>الورديات</small><b>'+defs.length+'</b></div>'
  +'<div class=card><small>أسابيع موزّعة</small><b>'+[...new Set((s.shiftAssign||[]).map(a=>shWeekStart(a.date)))].length+'</b></div>'
  +'<div class=card><small>طلبات تبديل معلقة</small><b>'+(s.shiftSwap||[]).filter(x=>x.status==='pending').length+'</b></div></div>';
 h+='<div class=sec><h3>تعريف الورديات</h3><table class=ptbl><tr><th>الوردية</th><th>من</th><th>إلى</th><th>الساعات</th><th>الأقسام</th><th></th></tr>'
  +defs.map(d=>'<tr><td><b>'+esc(d.name)+'</b></td><td dir=ltr>'+esc(d.from)+'</td><td dir=ltr>'+esc(d.to)+'</td><td>'+shHours(d.from,d.to)+'</td>'
   +'<td>'+(d.depts&&d.depts.length?esc(d.depts.map(x=>deptName(s,x)||'').filter(Boolean).join(' · ')):'كل الأقسام')+'</td>'
   +'<td>'+(canAct('deptEdit')?'<button class="add sm grey" onclick="shDefEdit('+d.id+')">تعديل</button>':'')+'</td></tr>').join('')+'</table></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="go(\'shiftgrid\')">📅 توزيع الورديات وطباعة الجدول</button> <button class="add sm grey" onclick="go(\'shiftswap\')">🔄 طلبات التبديل</button></div>';
 return h}
window.shDefAdd=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم الوردية (مثال: صباحي)','');if(name===null)return;if(!String(name).trim())return warn('أدخل الاسم','الوردية');
 const from=await prompt2('بداية الوردية (ساعة:دقيقة)','08:00');if(from===null)return;
 const to=await prompt2('نهاية الوردية (ساعة:دقيقة)','16:00');if(to===null)return;
 if(!/^\d{1,2}:\d{2}$/.test(String(from))||!/^\d{1,2}:\d{2}$/.test(String(to)))return warn('اكتب الوقت بصيغة 08:00','الوقت');
 const st=store();shDefs(st);st.shifts.push({id:nid(st,'shifts'),name:String(name).trim(),from:String(from),to:String(to),depts:[]});
 save(st);render();toast('تمت إضافة الوردية')};
window.shDefEdit=async id=>{const s=store(),d=shDefs(s).find(x=>+x.id===+id);if(!d)return;
 if(!canAct('deptEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم الوردية',d.name);if(name===null)return;
 const from=await prompt2('البداية',d.from);if(from===null)return;
 const to=await prompt2('النهاية',d.to);if(to===null)return;
 d.name=String(name).trim()||d.name;d.from=String(from);d.to=String(to);save(s);render();toast('تم التعديل')};
function VShiftGrid(){const s=store(),defs=shDefs(s),deps=s.departments||[];
 if(!SHG.week)SHG.week=shWeekStart(TODAY());
 if(!SHG.dept)SHG.dept=(deps[0]||{}).id||0;
 const ws=SHG.week,emps=shEmps(s,SHG.dept),days=[];
 for(let i=0;i<7;i++)days.push(shAddDays(ws,i));
 let h='<div class=mtop><h3>'+ICO.clock+' توزيع الورديات — أسبوع '+fdate(ws)+'</h3></div>';
 h+='<div class=sec><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">'
  +'<label style="margin:0">القسم<select onchange="shGridDept(this.value)"><option value=0>كل الأقسام</option>'
  +deps.map(d=>'<option value="'+d.id+'"'+(+SHG.dept===+d.id?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<button class="add sm grey" onclick="shGridMove(-7)">◀ الأسبوع السابق</button>'
  +'<button class="add sm grey" onclick="shGridMove(7)">الأسبوع التالي ▶</button>'
  +'<button class="add sm grey" onclick="shGridToday()">هذا الأسبوع</button>'
  +(canAct('deptEdit')?'<button class="add sm" onclick="shCopyPrev()">📋 نسخ الأسبوع السابق</button>':'')
  +'<button class="add sm" onclick="shPrintWeek()">'+ICO.printer+' طباعة الأسبوع A4</button></div></div>';
 h+='<div class=sec><table class=ptbl style="font-size:12px"><tr><th style="min-width:120px">الموظف</th>'
  +days.map((d,i)=>'<th>'+SH_DAYS[i]+'<br><small>'+fdate(d).slice(0,5)+'</small></th>').join('')+'</tr>';
 h+=emps.length?emps.map(e=>'<tr><td><b>'+esc(e.name)+'</b></td>'+days.map(d=>{
   const a=shFor(s,e.id,d),df=a?defs.find(x=>+x.id===+a.shift):null;
   const warnTxt=df?shRuleWarn(s,e.id,d,df.id).length:'';
   return '<td style="cursor:pointer'+(df?'':'')+'" onclick="shCell('+e.id+',\''+d+'\')">'
    +(df?'<b>'+esc(df.name)+'</b>'+(warnTxt?' <span style="color:#b45309">⚠</span>':'')+'<br><small dir=ltr>'+esc(df.from)+'-'+esc(df.to)+'</small>':'<span style="color:#94a3b8">—</span>')+'</td>'}).join('')+'</tr>').join('')
  :'<tr><td colspan=8 class=hint>لا يوجد موظفين في هذا القسم.</td></tr>';
 h+='</table><p class=hint>اضغط على أي خانة لاختيار الوردية أو «راحة».</p></div>';
 h+='<div class=sec><h3>تغطية الأيام</h3><table class=ptbl><tr><th>الوردية</th>'+days.map((d,i)=>'<th>'+SH_DAYS[i]+'</th>').join('')+'</tr>'
  +defs.map(df=>'<tr><td><b>'+esc(df.name)+'</b></td>'+days.map(d=>{const n=(s.shiftAssign||[]).filter(a=>a.date===d&&+a.shift===+df.id&&emps.some(e=>+e.id===+a.emp)).length;
    return '<td'+(n?'':' style="color:#b91c1c"')+'>'+n+'</td>'}).join('')+'</tr>').join('')+'</table></div>';
 return h}
window.shGridDept=v=>{SHG.dept=+v||0;render()};
window.shGridMove=n=>{SHG.week=shAddDays(SHG.week,+n);render()};
window.shGridToday=()=>{SHG.week=shWeekStart(TODAY());render()};
window.shCell=async(emp,date)=>{const s=store();
 if(!canAct('deptEdit'))return toast('غير مسموح');
 const defs=shDefs(s),cur=shFor(s,emp,date);
 const opts=defs.map(d=>d.name).concat(['راحة']).concat(cur?'إلغاء التوزيع':'');
 const pick=await promptSel('الوردية — '+((s.employees||[]).find(e=>+e.id===+emp)||{}).name+' · '+fdate(date),opts,cur?(defs.find(d=>+d.id===+cur.shift)||{}).name||'راحة':'راحة');
 if(pick===null)return;
 if(pick==='إلغاء التوزيع'){shSet(s,emp,date,0,SHG.dept);save(s);render();return toast('اتشال التوزيع')}
 if(pick==='راحة'){shSet(s,emp,date,0,SHG.dept);save(s);render();return toast('يوم راحة')}
 const df=defs.find(d=>d.name===pick);if(!df)return;
 const w=shRuleWarn(s,emp,date,df.id);
 if(w.length){const ok=await ask('تحذير:<br>'+w.join('<br>')+'<br><br>تحفظ برضه؟','قواعد الراحة','احفظ');if(!ok)return}
 shSet(s,emp,date,df.id,SHG.dept);save(s);render();toast('تم التوزيع')};
window.shCopyPrev=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const prev=shAddDays(SHG.week,-7),emps=shEmps(s,SHG.dept);
 const src=(s.shiftAssign||[]).filter(a=>a.date>=prev&&a.date<=shAddDays(prev,6)&&emps.some(e=>+e.id===+a.emp));
 if(!src.length)return warn('الأسبوع السابق فارغ — لا يوجد ما يُنقل','نسخ الأسبوع');
 if(!(await ask('سيتم نسخ '+src.length+' توزيع من أسبوع '+fdate(prev)+' لهذا الأسبوع. الموجود هيتغيّر.','نسخ الأسبوع السابق؟','انسخ')))return;
 let n=0;src.forEach(a=>{const nd=shAddDays(a.date,7);shSet(s,a.emp,nd,a.shift,a.dept||SHG.dept);n++});
 save(s);render();toast('اتنسخ '+n+' توزيع')};
window.shPrintWeek=()=>{const s=store(),defs=shDefs(s),emps=shEmps(s,SHG.dept),ws=SHG.week,days=[];
 for(let i=0;i<7;i++)days.push(shAddDays(ws,i));
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 const head=['الموظف'].concat(days.map((d,i)=>SH_DAYS[i]+' '+fdate(d).slice(0,5)));
 const rows=emps.map(e=>[esc(e.name)].concat(days.map(d=>{const a=shFor(s,e.id,d),df=a?defs.find(x=>+x.id===+a.shift):null;
   return df?esc(df.name)+'<br><small dir=ltr>'+esc(df.from)+'-'+esc(df.to)+'</small>':'راحة'})));
 const body='<table class="inv-tbl"><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'
  +rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>جدول الورديات</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'جدول الورديات — '+deptName(s,SHG.dept),sub:'أسبوع '+fdate(ws)+' إلى '+fdate(days[6]),body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
function VShiftSwap(){const s=store(),defs=shDefs(s);
 if(!Array.isArray(s.shiftSwap))s.shiftSwap=[];
 const emps=(s.employees||[]).filter(e=>!e.left),list=s.shiftSwap.slice().reverse();
 let h='<div class=mtop><h3>🔄 طلبات تبديل الورديات</h3>'
  +(canAct('deptEdit')?'<button class=add onclick="shSwapNew()">➕ طلب تبديل</button>':'')+'</div>';
 h+='<p class=hint>الطلب بيفضل «معلّق» لحد ما المدير يوافق، والموافقة بتطبّق التبديل فعليًا على الجدول وبتتسجل في سجل التدقيق.</p>';
 h+=list.length?'<table class=ptbl><tr><th>الموظف</th><th>يومه</th><th>مع</th><th>يوم الطرف التاني</th><th>الحالة</th><th></th></tr>'
  +list.map(x=>{const e1=emps.find(e=>+e.id===+x.emp)||{},e2=emps.find(e=>+e.id===+x.withEmp)||{};
   return '<tr><td>'+esc(e1.name||'—')+'</td><td>'+fdate(x.date)+'</td><td>'+esc(e2.name||'—')+'</td><td>'+fdate(x.withDate)+'</td>'
   +'<td>'+(x.status==='pending'?'<b style="color:#b45309">معلّق</b>':x.status==='approved'?'<b style="color:#15803d">تمت الموافقة</b>':'<span style="color:#b91c1c">مرفوض</span>')+'</td>'
   +'<td>'+(x.status==='pending'&&canAct('deptEdit')?'<button class="add sm" onclick="shSwapDecide('+x.id+',1)">موافقة</button> <button class="add sm grey" onclick="shSwapDecide('+x.id+',0)">رفض</button>':'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد طلبات تبديل.</p>';
 return h}
window.shSwapNew=async()=>{const s=store(),emps=(s.employees||[]).filter(e=>!e.left);
 if(!canAct('deptEdit'))return toast('غير مسموح');
 if(emps.length<2)return warn('محتاج موظفين اتنين على الأقل','تبديل');
 const n1=await promptSel('الموظف الأول',emps.map(e=>e.name),emps[0].name);if(n1===null)return;
 const e1=emps.find(e=>e.name===n1);if(!e1)return;
 const d1=await prompt2('يومه (سنة-شهر-يوم)',TODAY());if(d1===null)return;
 const n2=await promptSel('يتبدل مع',emps.filter(e=>+e.id!==+e1.id).map(e=>e.name),'');
 if(n2===null)return;const e2=emps.find(e=>e.name===n2);if(!e2)return;
 const d2=await prompt2('يوم الطرف التاني',String(d1));if(d2===null)return;
 const st=store();if(!Array.isArray(st.shiftSwap))st.shiftSwap=[];
 st.shiftSwap.push({id:nid(st,'shiftSwap'),emp:+e1.id,date:String(d1).slice(0,10),withEmp:+e2.id,withDate:String(d2).slice(0,10),
  status:'pending',by:(curUser()||{}).name||'',at:NOWT()});
 save(st);render();toast('اتسجل الطلب — مستني موافقة المدير')};
window.shSwapDecide=async(id,ok)=>{const s=store(),x=(s.shiftSwap||[]).find(y=>+y.id===+id);if(!x)return;
 if(!canAct('deptEdit'))return toast('غير مسموح');
 if(ok){
  const a1=shFor(s,x.emp,x.date),a2=shFor(s,x.withEmp,x.withDate);
  if(!a1&&!a2)return warn('لا توجد ورديات مسجلة في هذين اليومين','تبديل');
  const s1=a1?a1.shift:0,s2=a2?a2.shift:0,d1=a1?a1.dept:0,d2=a2?a2.dept:0;
  shSet(s,x.emp,x.date,s2,d2||d1);shSet(s,x.withEmp,x.withDate,s1,d1||d2);
  x.status='approved';x.decidedBy=(curUser()||{}).name||'';x.decidedAt=NOWT();
  AUD('edit','تبديل وردية',x.id,'موافقة على تبديل بين الموظف '+x.emp+' والموظف '+x.withEmp);
 } else {x.status='rejected';x.decidedBy=(curUser()||{}).name||'';x.decidedAt=NOWT();
  AUD('edit','تبديل وردية',x.id,'رفض طلب تبديل')}
 save(s);render();toast(ok?'تمت الموافقة والتطبيق':'اترفض')};

/* ===== 0.36.9: الحضور والانصراف — ٣ قنوات (جهاز / ملف / موبايل أو QR) ===== */
const ATT_SRC={device:'جهاز البصمة',file:'ملف مستورد',manual:'يدوي',mobile:'موبايل',qr:'QR'};
function attCfg(s){if(!s.cfg||typeof s.cfg!=='object')s.cfg={};
 if(!s.cfg.att||typeof s.cfg.att!=='object')s.cfg.att={};
 const c=s.cfg.att;
 if(c.device===undefined)c.device=0;if(c.file===undefined)c.file=1;
 if(c.mobile===undefined)c.mobile=1;if(c.qr===undefined)c.qr=0;
 if(c.grace===undefined)c.grace=15;if(c.otGrace===undefined)c.otGrace=15;
 if(!c.devicePort)c.devicePort=4370;if(c.deviceIp===undefined)c.deviceIp='';if(c.devModel===undefined)c.devModel='';
 return c}
function attPunchAdd(s,emp,date,time,src,raw,force){if(!Array.isArray(s.attPunch))s.attPunch=[];
 const t=String(time).slice(0,5);
 if(!force&&(s.attPunch||[]).some(p=>+p.emp===+emp&&p.date===date&&String(p.time).slice(0,5)===t))return false;
 s.attPunch.push({id:nid(s,'attPunch'),emp:+emp,date:date,time:t,src:src||'manual',raw:raw||'',by:(curUser()||{}).name||'',at:NOWT()});
 return true}
function attPunches(s,emp,date){return (s.attPunch||[]).filter(p=>+p.emp===+emp&&p.date===date).sort((a,b)=>shMin(a.time)-shMin(b.time))}
function attDay(s,emp,date){const ps=attPunches(s,emp,date);if(!ps.length)return null;
 const c=attCfg(s),plan=shFor(s,emp,date),def=plan?shDefs(s).find(d=>+d.id===+plan.shift):null;
 const inT=ps[0].time,outT=ps.length>1?ps[ps.length-1].time:'';
 let late=0,ot=0,early=0,outMin=0;
 if(outT){outMin=shMin(outT);if(outMin<shMin(inT))outMin+=1440}
 if(def){const st0=shMin(def.from);late=Math.max(0,shMin(inT)-st0-(+c.grace||0));
  if(outT){let e2=shMin(def.to);if(e2<=st0)e2+=1440;ot=Math.max(0,outMin-e2-(+c.otGrace||0));early=Math.max(0,e2-outMin)}}
 return {in:inT,out:outT,mid:Math.max(0,ps.length-2),late:late,ot:ot,early:early,
  src:(ps[0].src||''),punches:ps.length,plan:def?def.name:'',planFrom:def?def.from:'',planTo:def?def.to:''}}
function attApply(s,emp,date){const d=attDay(s,emp,date);if(!d)return null;
 if(!Array.isArray(s.att))s.att=[];
 let r=attOf(s,emp,date);
 if(!r){r={id:nid(s,'att'),emp:+emp,date:date};s.att.push(r)}
 Object.assign(r,{in:d.in,out:d.out,mid:d.mid,late:d.late,ot:d.ot,early:d.early,punches:d.punches,
  status:'present',src:d.src,plan:d.plan,by:(curUser()||{}).name||''});
 return r}
function attMonth(s,emp,m){const rows=(s.att||[]).filter(a=>+a.emp===+emp&&String(a.date).slice(0,7)===m);
 const late=rows.reduce((t,a)=>t+(+a.late||0),0),ot=rows.reduce((t,a)=>t+(+a.ot||0),0);
 return {days:rows.length,late:late,ot:ot,lateH:Math.round(late/6)/10,otH:Math.round(ot/6)/10,open:rows.filter(a=>!a.out).length}}
function attUnmatched(s){const emps=s.employees||[];
 const bad=(s.attPunch||[]).filter(p=>!emps.some(e=>+e.id===+p.emp));
 const noPlan=(s.attPunch||[]).filter(p=>emps.some(e=>+e.id===+p.emp)&&!shFor(s,p.emp,p.date));
 const open=(s.att||[]).filter(a=>a.status==='present'&&!a.out);
 return {bad:bad,noPlan:noPlan,open:open}}
function attNormDate(v){const x=String(v||'').trim();
 let m=x.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})$/);if(m)return m[1]+'-'+pad2(m[2])+'-'+pad2(m[3]);
 m=x.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);if(m)return m[3]+'-'+pad2(m[2])+'-'+pad2(m[1]);
 m=x.match(/^(\d{4})(\d{2})(\d{2})$/);if(m)return m[1]+'-'+m[2]+'-'+m[3];
 return ''}
function attNormTime(v){const x=String(v||'').trim();
 let m=x.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);if(m)return pad2(m[1])+':'+m[2];
 m=x.match(/^(\d{3,4})$/);if(m){const t=('000'+m[1]).slice(-4);return t.slice(0,2)+':'+t.slice(2)}
 return ''}
function attEmpMatch(s,code){const c=String(code||'').trim();if(!c)return null;
 const emps=(s.employees||[]).filter(e=>!e.left);
 return emps.find(e=>String(e.code||'')===c)||emps.find(e=>String(e.no||'')===c)||
  emps.find(e=>String(e.id)===c)||emps.find(e=>String(e.name||'').trim()===c)||null}
let ATTDAY=null;
function csvSplit(line,delim){const out=[];let cur='',q=false;
 for(let i=0;i<line.length;i++){const ch=line[i];
  if(q){if(ch==='"'){if(line[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else{if(ch==='"')q=true;else if(ch===delim){out.push(cur);cur=''}else cur+=ch}}
 out.push(cur);return out.map(x=>String(x).trim())}
function attDayParse(s,text){
 const raw=String(text||'').replace(/^\uFEFF/,'').replace(/\r/g,'');
 const lines=raw.split('\n').filter(l=>l.trim());
 const zero={total:0,valid:0,dup:0,unknown:0,bad:0};
 if(!lines.length)return {rows:[],errs:['الملف فاضي'],stats:zero};
 const cand=[',',';','\t','|'];let delim=',',best=1;
 for(const d of cand){const n=csvSplit(lines[0],d).length;if(n>best){best=n;delim=d}}
 const hdr=csvSplit(lines[0],delim),H=hdr.map(h=>String(h).toLowerCase());
 const find=(...keys)=>H.findIndex(h=>keys.some(k=>h.indexOf(k)>=0));
 const iD=find('تاريخ','date'),iC=find('كود','رقم الموظف','code','id','no','موظف','employee'),
       iI=find('حضور','دخول','check in','checkin','in'),iO=find('انصراف','خروج','check out','checkout','out');
 let idx={date:0,code:1,in:2,out:3},start=0;
 if(iD>=0&&iC>=0&&iI>=0&&iO>=0){idx={date:iD,code:iC,in:iI,out:iO};start=1}
 else if(best<4)return {rows:[],errs:['الملف مش مفهوم — لازم ٤ أعمدة بالترتيب: التاريخ · كود الموظف · وقت الحضور · وقت الانصراف (أو عناوين أعمدة فيها تاريخ/كود/حضور/انصراف).'],stats:zero};
 const rows=[],seen={},stats={total:0,valid:0,dup:0,unknown:0,bad:0};
 for(let i=start;i<lines.length;i++){
  const c=csvSplit(lines[i],delim);
  if(!c.length||!c.some(x=>x))continue;
  stats.total++;
  const date=attNormDate(c[idx.date]),code=String(c[idx.code]||'').trim(),
        inT=attNormTime(c[idx.in]),outT=attNormTime(c[idx.out]);
  const emp=code?attEmpMatch(s,code):null;
  let st='ok';
  if(!date||(!inT&&!outT)||!code)st='bad';
  else if(!emp)st='unknown';
  else if((s.att||[]).some(a=>+a.emp===+emp.id&&a.date===date))st='dup';
  else{const k=emp.id+'|'+date;if(seen[k])st='dup';else seen[k]=1}
  if(st==='ok')stats.valid++;else if(st==='dup')stats.dup++;else if(st==='unknown')stats.unknown++;else stats.bad++;
  rows.push({line:i+1,date:date,code:code,emp:emp?+emp.id:0,name:emp?emp.name:'',inT:inT,outT:outT,st:st});
 }
 return {rows:rows,errs:[],stats:stats,delim:delim};
}
window.attCsvTemplate=()=>{const csv='\uFEFFالتاريخ,كود الموظف,وقت الحضور,وقت الانصراف\n2026-12-14,101,08:05,16:10\n2026-12-15,102,08:30,16:00\n';
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='attendance-template.csv';
 document.body.appendChild(a);a.click();
 setTimeout(()=>{try{URL.revokeObjectURL(a.href);a.remove()}catch(e){}},2500);
 toast('اتنزل قالب CSV فاضي')};
window.attDaySave=async()=>{const s=store();if(!ATTDAY||!ATTDAY.rows.length)return warn('مفيش صفوف','الاستيراد');
 const ok=ATTDAY.rows.filter(r=>r.st==='ok');
 if(!ok.length)return warn('مفيش صف صالح جديد — كله مكرر أو غير معروف أو غير صالح.','الاستيراد');
 if(!(await ask('هيتحفظ حضور '+ok.length+' يوم/موظف، والمكرر ('+ATTDAY.stats.dup+') هيتخطى.','حفظ الحضور؟','احفظ')))return;
 let added=0;
 ok.forEach(r=>{if(r.inT)attPunchAdd(s,r.emp,r.date,r.inT,'file','imp:'+r.line);
  if(r.outT)attPunchAdd(s,r.emp,r.date,r.outT,'file','imp:'+r.line);
  attApply(s,r.emp,r.date);added++});
 AUD('attImport','حضور',0,'استيراد '+added+' يوم حضور من '+ATTDAY.name+' (مكرر '+ATTDAY.stats.dup+' · كود غير معروف '+ATTDAY.stats.unknown+')');
 save(s);ATTDAY=null;render();toast('اتحفظ حضور '+added+' يوم')};
window.attDayClear=()=>{ATTDAY=null;render()};
window.attDayFile=async ev=>{const f=(ev.target.files||[])[0];if(!f)return;
 if(/\.xlsx?$/i.test(f.name))return warn('ملف Excel: اعمل «حفظ باسم → CSV» وبعدها ارفعه.','صيغة الملف');
 const txt=await f.text();const s=store();ATTDAY=attDayParse(s,txt);ATTDAY.name=f.name;render()};
window.attDayText=()=>{const el=document.getElementById('attTxt2');if(!el)return;
 const s=store();ATTDAY=attDayParse(s,el.value);ATTDAY.name="لصق يدوي";render()};
function attDoorCode(s){const c=attCfg(s);
 const seed=String((s.cfg&&(s.cfg.cr||s.cfg.name))||'nahhas')+TODAY();
 let h=0;for(let i=0;i<seed.length;i++)h=(h*31+seed.charCodeAt(i))%1000000;
 return ('00000'+h).slice(-6)}

/* ===== 0.36.14: قسم الجودة — تسلسل كامل بدون حذف ===== */
const Q_KINDS=['جولة تفتيش','شكوى','مؤشر جودة','حادث وشيك'];
const Q_STATES={open:{t:'مفتوح',cls:'over'},progress:{t:'قيد المعالجة',cls:''},escalated:{t:'مرفوع للمدير',cls:'over'},closed:{t:'مغلق',cls:'ok'},canceled:{t:'ملغي',cls:''}};
const qState=k=>Q_STATES[k]||Q_STATES.open;
function qList(s){return (s.quality||[]).filter(x=>!x.deleted)}
function qOfficers(s){const c=(s.cfg&&s.cfg.quality)||{};return (c.officers||[]).map(id=>(s.employees||[]).find(e=>+e.id===+id)).filter(Boolean)}
function qOfficerNames(s){const o=qOfficers(s);return o.length?o.map(e=>e.name).join(' · '):'لم يُحدَّد مسؤول جودة'}
function qAdd(s,o){if(!Array.isArray(s.quality))s.quality=[];
 const r=Object.assign({id:nid(s,'quality'),date:TODAY(),at:NOWT(),status:'open',seen:[],log:[],
  createdBy:(curUser()||{}).name||'',createdAt:new Date().toISOString()},o);
 r.seen=[{who:r.createdBy,at:r.createdAt}];
 r.log.push({at:r.createdAt,who:r.createdBy,what:'إنشاء السجل'});
 s.quality.push(r);return r}
function qTouch(s,r){const who=(curUser()||{}).name||'';if(!who)return;
 if(!Array.isArray(r.seen))r.seen=[];
 if(!r.seen.some(x=>x.who===who)){r.seen.push({who:who,at:new Date().toISOString()});r.log.push({at:new Date().toISOString(),who:who,what:'اطّلع على السجل'})}}
function qDays(a,b){const d1=new Date(a),d2=new Date(b);if(isNaN(d1)||isNaN(d2))return 0;return Math.max(0,Math.round((d2-d1)/86400000))}
function VQuality(){const s=store(),list=qList(s),off=qOfficers(s);
 const cnt={open:0,progress:0,escalated:0,closed:0,canceled:0};list.forEach(x=>cnt[x.status||'open']=(cnt[x.status||'open']||0)+1);
 const openN=cnt.open+cnt.progress+cnt.escalated;
 let h='<div class=mtop><h3>'+ICO.shield+' الجودة</h3>'
  +(canAct('deptEdit')?'<button class=add onclick="qNew()">➕ ملاحظة جديدة</button>':'')
  +(canAct('deptEdit')?'<button class="add sm grey" onclick="qSetOfficers()">👤 مسؤول الجودة</button>':'')+'</div>';
 h+='<p class=hint>مسؤول الجودة: <b>'+esc(qOfficerNames(s))+'</b></p>';
 h+='<div class=cards><div class=card><small>مفتوح</small><b class=over>'+cnt.open+'</b></div>'
  +'<div class=card><small>قيد المعالجة</small><b>'+cnt.progress+'</b></div>'
  +'<div class=card><small>مرفوع للمدير</small><b class=over>'+cnt.escalated+'</b></div>'
  +'<div class=card><small>مغلق</small><b class=ok>'+cnt.closed+'</b></div></div>';
 const rows=list.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 h+='<div class=sec><h3>الملاحظات ('+rows.length+')</h3>';
 h+=rows.length?'<table class=ptbl><tr><th>التاريخ</th><th>النوع</th><th>القسم/المكان</th><th>الملاحظة</th><th>المسؤول</th><th>الحالة</th><th></th></tr>'
  +rows.slice(0,200).map(x=>{const st=qState(x.status);
   return '<tr><td>'+fdate(x.date)+'</td><td><small>'+esc(x.kind||'')+'</small></td><td>'+esc(x.place||x.unit||'—')+'</td>'
   +'<td>'+esc(String(x.issue||x.desc||'').slice(0,60))+'</td><td>'+esc(x.ownerName||'—')+'</td>'
   +'<td class="'+st.cls+'"><b>'+esc(st.t)+'</b></td>'
   +'<td><button class="add sm" onclick="go(\'q-'+x.id+'\')">فتح</button></td></tr>'}).join('')+'</table>'
  :emptyBox('🛡','مفيش ملاحظات جودة مسجلة','أول ما تتسجل ملاحظة هتظهر هنا مع حالتها والمسؤول عنها.');
 h+='</div>';
 /* تقرير */
 const closed=list.filter(x=>x.status==='closed'&&x.closedAt);
 const avg=closed.length?Math.round(closed.reduce((t,x)=>t+qDays(x.createdAt,x.closedAt),0)/closed.length*10)/10:0;
 const byDept={};list.forEach(x=>{const k=x.place||x.unit||'غير محدد';byDept[k]=(byDept[k]||0)+1});
 const rep=Object.entries(byDept).filter(([k,v])=>v>1).sort((a,b)=>b[1]-a[1]);
 h+='<div class=sec><h3>تقرير الجودة</h3><div class=cards>'
  +'<div class=card><small>مفتوح</small><b>'+cnt.open+'</b></div>'
  +'<div class=card><small>قيد المعالجة</small><b>'+cnt.progress+'</b></div>'
  +'<div class=card><small>مرفوع للمدير</small><b>'+cnt.escalated+'</b></div>'
  +'<div class=card><small>مغلق</small><b>'+cnt.closed+'</b></div>'
  +'<div class=card><small>ملغي</small><b>'+cnt.canceled+'</b></div>'
  +'<div class=card><small>متوسط زمن الإغلاق</small><b>'+avg+' يوم</b></div></div>';
 h+=rep.length?'<p class=hint>ملاحظات متكررة: '+rep.map(([k,v])=>esc(k)+' ('+v+')').join(' · ')+'</p>':'';
 h+='<div class="panel noprint"><button class="add sm" onclick="qPrintReport()">'+ICO.printer+' طباعة تقرير الجودة A4</button></div></div>';
 return h}
window.qSetOfficers=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const emps=(s.employees||[]).filter(e=>!e.left);
 if(!emps.length)return warn('أضف موظفين أولًا','مسؤول الجودة');
 const cur=qOfficers(s).map(e=>e.name);
 const pick=await promptSel('مسؤول الجودة (الحالي: '+(cur.join(' · ')||'لا أحد')+')',emps.map(e=>e.name).concat(['إلغاء التعيين']),cur[0]||emps[0].name);
 if(pick===null)return;
 s.cfg=s.cfg||{};s.cfg.quality=s.cfg.quality||{};
 if(pick==='إلغاء التعيين'){s.cfg.quality.officers=[]}
 else{const e=emps.find(x=>x.name===pick);if(!e)return;s.cfg.quality.officers=[+e.id]}
 AUD('edit','جودة',0,'مسؤول الجودة: '+((s.cfg.quality.officers||[]).map(id=>((s.employees||[]).find(e=>+e.id===+id)||{}).name).filter(Boolean).join(' · ')||'لا أحد'));
 save(s);render();toast('تم التحديث')};
window.qNew=async()=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const kind=await promptSel('نوع الملاحظة',Q_KINDS,Q_KINDS[0]);if(kind===null)return;
 const deps=(s.departments||[]).map(d=>d.name);
 const place=await promptSel('المكان / القسم',deps.length?deps:['المستشفى'],(deps[0]||'المستشفى'));if(place===null)return;
 const issue=await prompt2('الملاحظة — شاف إيه بالظبط؟','');if(issue===null||!String(issue).trim())return;
 const okRep=await promptSel('التقرير مظبوط ولا مش مظبوط؟',['مظبوط','مش مظبوط','محتاج توضيح'],'مظبوط');if(okRep===null)return;
 const action=await prompt2('الإجراء التصحيحي المقترح','');if(action===null)return;
 const emps=(s.employees||[]).filter(e=>!e.left);
 const owner=emps.length?await promptSel('المسؤول عن التنفيذ',emps.map(e=>e.name),emps[0].name):'';if(owner===null)return;
 const target=await prompt2('تاريخ الاستهداف (سنة-شهر-يوم)',TODAY());if(target===null)return;
 const r=qAdd(s,{kind:kind,place:place,issue:String(issue).trim(),reportOk:okRep,action:String(action||'').trim(),
  owner:emps.find(e=>e.name===owner)?+emps.find(e=>e.name===owner).id:0,ownerName:String(owner||''),target:String(target).slice(0,10)});
 AUD('add','جودة',r.id,kind+' — '+place+' — '+String(issue).slice(0,60));
 save(s);go('q-'+r.id);toast('اتسجلت الملاحظة')};
function VQualityRec(id){const s=store(),r=qList(s).find(x=>+x.id===+id);
 if(!r)return '<p class=hint>السجل غير موجود.</p>';
 qTouch(s,r);save(s);
 const st=qState(r.status);
 let h='<div class=crumb><a href="#" onclick="go(\'quality\');return false">← الجودة</a></div>';
 h+='<div class=phead><div class=pav>'+ICO.shield+'</div><div class=pinfo><h2>'+esc(r.kind||'ملاحظة جودة')+'</h2>'
  +'<div class=pmata><span>'+fdate(r.date)+' '+esc(r.at||'')+'</span><span>'+esc(r.place||r.unit||'')+'</span>'
  +'<span class="'+st.cls+'">'+esc(st.t)+'</span></div></div></div>';
 h+='<div class=sec><h3>التسلسل</h3><table class=ptbl>'
  +'<tr><th>المكان / القسم</th><td>'+esc(r.place||r.unit||'—')+'</td></tr>'
  +'<tr><th>المشكلة / الملاحظة</th><td>'+esc(r.issue||r.desc||'')+'</td></tr>'
  +'<tr><th>التقرير مظبوط؟</th><td>'+esc(r.reportOk||'—')+'</td></tr>'
  +'<tr><th>الإجراء التصحيحي</th><td>'+esc(r.action||'—')+'</td></tr>'
  +'<tr><th>المسؤول عن التنفيذ</th><td>'+esc(r.ownerName||'—')+'</td></tr>'
  +'<tr><th>تاريخ الاستهداف</th><td>'+fdate(r.target||'')+'</td></tr>'
  +'<tr><th>النتيجة</th><td>'+esc(r.result||'—')+'</td></tr>'
  +'<tr><th>سجّلها</th><td>'+esc(r.createdBy||'—')+' — '+esc((r.createdAt||'').slice(0,16).replace('T',' '))+'</td></tr>'
  +'</table></div>';
 h+='<div class=sec><h3>مين شاف</h3><p class=hint>'+(r.seen||[]).map(x=>esc(x.who)+' ('+esc((x.at||'').slice(0,16).replace('T',' '))+')').join(' · ')+'</p></div>';
 h+='<div class=sec><h3>السجل الزمني</h3>'+(r.log||[]).slice().reverse().map(x=>'<div class=invrow><span class=no>'+esc((x.at||'').slice(0,16).replace('T',' '))+'</span><span class=m>'+esc(x.what)+' — <b>'+esc(x.who||'')+'</b></span></div>').join('')+'</div>';
 h+='<div class=panel noprint>';
 if(canAct('deptEdit')&&r.status!=='closed'&&r.status!=='canceled'){
  h+='<button class="add sm" onclick="qClose('+r.id+')">✅ إنهاء الموضوع</button> '
   +'<button class="add sm grey" onclick="qEscalate('+r.id+')">⬆ رفع للمدير</button> '
   +'<button class="add sm grey" onclick="qCancel('+r.id+')">✕ إلغاء السجل (بسبب)</button> '}
 if(canAct('deptEdit')&&r.status==='escalated')h+='<button class="add sm" onclick="qClose('+r.id+')">✅ إنهاء الموضوع</button> ';
 h+='<button class="add sm grey" onclick="qPrintRec('+r.id+')">'+ICO.printer+' طباعة A4</button></div>';
 return h}
window.qClose=async id=>{const s=store(),r=qList(s).find(x=>+x.id===+id);if(!r||!canAct('deptEdit'))return;
 const res=await prompt2('النتيجة النهائية','');if(res===null)return;
 const note=await prompt2('ملاحظة الإغلاق','');if(note===null)return;
 r.status='closed';r.result=String(res||'').trim();r.closeNote=String(note||'').trim();
 r.closedAt=new Date().toISOString();r.closedBy=(curUser()||{}).name||'';
 r.log.push({at:r.closedAt,who:r.closedBy,what:'إنهاء الموضوع — '+(r.result||'')+(r.closeNote?' / '+r.closeNote:'')});
 AUD('edit','جودة',r.id,'إنهاء الموضوع — '+(r.result||''));save(s);render();toast('اتقفل الموضوع')};
window.qEscalate=async id=>{const s=store(),r=qList(s).find(x=>+x.id===+id);if(!r||!canAct('deptEdit'))return;
 const why=await prompt2('سبب الرفع للمدير','');if(why===null||!String(why).trim())return;
 r.status='escalated';r.escalatedAt=new Date().toISOString();r.escalatedBy=(curUser()||{}).name||'';
 r.escalateReason=String(why).trim();
 r.log.push({at:r.escalatedAt,who:r.escalatedBy,what:'رفع للمدير — '+r.escalateReason});
 AUD('edit','جودة',r.id,'رفع للمدير — '+r.escalateReason);save(s);render();toast('اترفع للمدير')};
window.qCancel=async id=>{const s=store(),r=qList(s).find(x=>+x.id===+id);if(!r||!canAct('deptEdit'))return;
 const why=await prompt2('سبب الإلغاء (مسجّل بالخطأ؟)','');if(why===null||!String(why).trim())return;
 r.status='canceled';r.cancelReason=String(why).trim();r.canceledAt=new Date().toISOString();r.canceledBy=(curUser()||{}).name||'';
 r.log.push({at:r.canceledAt,who:r.canceledBy,what:'إلغاء السجل — '+r.cancelReason});
 AUD('edit','جودة',r.id,'إلغاء سجل جودة — '+r.cancelReason);save(s);render();toast('اتلغى السجل وفضل في الأرشيف')};
window.qPrintRec=id=>{const s=store(),r=qList(s).find(x=>+x.id===+id);if(!r)return;
 const st=qState(r.status);
 const body='<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:32%">النوع</th><td>'+esc(r.kind||'')+'</td></tr>'
  +'<tr><th>المكان / القسم</th><td>'+esc(r.place||r.unit||'')+'</td></tr>'
  +'<tr><th>المشكلة</th><td>'+esc(r.issue||r.desc||'')+'</td></tr>'
  +'<tr><th>التقرير مظبوط؟</th><td>'+esc(r.reportOk||'—')+'</td></tr>'
  +'<tr><th>الإجراء التصحيحي</th><td>'+esc(r.action||'—')+'</td></tr>'
  +'<tr><th>المسؤول</th><td>'+esc(r.ownerName||'—')+'</td></tr>'
  +'<tr><th>تاريخ الاستهداف</th><td>'+fdate(r.target||'')+'</td></tr>'
  +'<tr><th>النتيجة</th><td>'+esc(r.result||'—')+'</td></tr>'
  +'<tr><th>الحالة</th><td>'+esc(st.t)+'</td></tr>'
  +'<tr><th>سجّلها</th><td>'+esc(r.createdBy||'')+'</td></tr></tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>سجل جودة</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'سجل جودة — '+esc(r.kind||''),sub:'رقم '+r.id+' · '+fdate(r.date),body:body,signs:['مسؤول الجودة','مدير الجودة']})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.qPrintReport=()=>{const s=store(),list=qList(s);
 const cnt={open:0,progress:0,escalated:0,closed:0,canceled:0};list.forEach(x=>cnt[x.status||'open']=(cnt[x.status||'open']||0)+1);
 const body='<p>مسؤول الجودة: <b>'+esc(qOfficerNames(s))+'</b></p>'
  +'<table class="inv-tbl"><thead><tr><th>مفتوح</th><th>قيد المعالجة</th><th>مرفوع للمدير</th><th>مغلق</th><th>ملغي</th></tr></thead><tbody><tr>'
  +'<td>'+cnt.open+'</td><td>'+cnt.progress+'</td><td>'+cnt.escalated+'</td><td>'+cnt.closed+'</td><td>'+cnt.canceled+'</td></tr></tbody></table>'
  +'<table class="inv-tbl" style="margin-top:10px"><thead><tr><th>التاريخ</th><th>النوع</th><th>المكان</th><th>الملاحظة</th><th>المسؤول</th><th>الحالة</th></tr></thead><tbody>'
  +list.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc(x.kind||'')+'</td><td>'+esc(x.place||x.unit||'')+'</td>'
   +'<td>'+esc(String(x.issue||x.desc||'').slice(0,80))+'</td><td>'+esc(x.ownerName||'')+'</td><td>'+esc(qState(x.status).t)+'</td></tr>').join('')
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>تقرير الجودة</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'تقرير الجودة',sub:'عدد السجلات: '+list.length,body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.15: مؤشرات التشغيل ===== */
function VKpi(){const s=store(),m=MONTH();
 const occ=admOcc(s);
 const adm=(s.admissions||[]);
 const outM=adm.filter(a=>a.dateOut&&String(a.dateOut).slice(0,7)===m);
 const avgStay=outM.length?Math.round(outM.reduce((t,a)=>t+admDays(a),0)/outM.length*10)/10:0;
 const apptsM=(s.appts||[]).filter(a=>String(a.date).slice(0,7)===m);
 const byDoc={};apptsM.forEach(a=>{const d=docName(s,a.doctor)||'غير محدد';byDoc[d]=(byDoc[d]||0)+1});
 const invM=(s.invoices||[]).filter(v=>String(v.date).slice(0,7)===m&&!v.cancelled);
 const revByDoc={};invM.forEach(v=>{const a=(s.appts||[]).find(x=>+x.patient===+v.patient&&x.doctor);
  if(!a)return;const d=docName(s,a.doctor)||'غير محدد';revByDoc[d]=r2((revByDoc[d]||0)+(+v.paid||0))});
 const dxM={};(s.dxs||[]).forEach(x=>{if(String(x.date||x.at||'').slice(0,7)!==m)return;
  const k=String(x.dx||x.diag||x.text||'').trim();if(k)dxM[k]=(dxM[k]||0)+1});
 adm.filter(a=>String(a.dateIn||'').slice(0,7)===m&&a.dx).forEach(a=>{const k=String(a.dx).trim();if(k)dxM[k]=(dxM[k]||0)+1});
 const topDx=Object.entries(dxM).sort((a,b)=>b[1]-a[1]).slice(0,10);
 const docRows=Object.entries(byDoc).sort((a,b)=>b[1]-a[1]).slice(0,15);
 let h='<div class=mtop><h3>'+ICO.rep+' مؤشرات التشغيل — '+mname(m)+'</h3>'
  +'<button class="add sm grey" onclick="kpiPrint()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>إشغال الأسرّة الآن</small><b>'+occ.pct+'%</b></div>'
  +'<div class=card><small>أسرّة مشغولة / الكل</small><b>'+occ.used+' / '+occ.total+'</b></div>'
  +'<div class=card><small>متوسط الإقامة (خروج الشهر)</small><b>'+avgStay+' يوم</b></div>'
  +'<div class=card><small>زيارات الشهر</small><b>'+apptsM.length+'</b></div>'
  +'<div class=card><small>خروج الشهر</small><b>'+outM.length+'</b></div></div>';
 h+='<div class=sec><h3>إنتاجية الأطباء (زيارات + تحصيل)</h3>'
  +(docRows.length?'<table class=ptbl><tr><th>الطبيب</th><th>زيارات</th><th>تحصيل</th></tr>'
   +docRows.map(([d,n])=>'<tr><td><b>'+esc(d)+'</b></td><td>'+n+'</td><td>'+num(revByDoc[d]||0)+'</td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد زيارات مسجلة هذا الشهر.</p>')+'</div>';
 h+='<div class=sec><h3>أكثر التشخيصات</h3>'
  +(topDx.length?'<table class=ptbl><tr><th>التشخيص</th><th>عدد</th></tr>'
   +topDx.map(([d,n])=>'<tr><td>'+esc(d)+'</td><td><b>'+n+'</b></td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد تشخيصات مسجلة هذا الشهر.</p>')+'</div>';
 h+='<div class=sec><h3>إشغال الأقسام</h3><table class=ptbl><tr><th>القسم</th><th>أسرّة</th><th>مشغول</th><th>إشغال</th></tr>'
  +(s.departments||[]).map(d=>{const beds=(s.beds||[]).filter(b=>b.active!==0&&+b.dept===+d.id);
   const used=beds.filter(b=>admAtBed(s,b.id)).length;const pct=beds.length?Math.round(used/beds.length*100):0;
   return '<tr><td>'+esc(d.name)+'</td><td>'+beds.length+'</td><td>'+used+'</td><td>'+pct+'%</td></tr>'}).join('')+'</table></div>';
 return h}
window.kpiPrint=()=>{const s=store(),m=MONTH();
 const occ=admOcc(s),adm=(s.admissions||[]),outM=adm.filter(a=>a.dateOut&&String(a.dateOut).slice(0,7)===m);
 const avgStay=outM.length?Math.round(outM.reduce((t,a)=>t+admDays(a),0)/outM.length*10)/10:0;
 const apptsM=(s.appts||[]).filter(a=>String(a.date).slice(0,7)===m);
 const byDoc={};apptsM.forEach(a=>{const d=docName(s,a.doctor)||'غير محدد';byDoc[d]=(byDoc[d]||0)+1});
 const body='<p>إشغال الأسرّة: <b>'+occ.pct+'%</b> ('+occ.used+' / '+occ.total+') · متوسط الإقامة: <b>'+avgStay+' يوم</b> · زيارات الشهر: <b>'+apptsM.length+'</b></p>'
  +'<table class="inv-tbl"><thead><tr><th>الطبيب</th><th>زيارات</th></tr></thead><tbody>'
  +Object.entries(byDoc).sort((a,b)=>b[1]-a[1]).map(([d,n])=>'<tr><td>'+esc(d)+'</td><td>'+n+'</td></tr>').join('')+'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>مؤشرات التشغيل</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'مؤشرات التشغيل',sub:mname(m),body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.17: العهد النثرية (Petty Cash) ===== */
const PTY_CATS=['شاي وسكر وضيافة','نظافة ومستلزمات','صيانة بسيطة','مواصلات','أدوات مكتبية','مستلزمات طبية سريعة','أخرى'];
const ptyAcc=()=> '1150', ptyExpAcc=()=> '5310';
function ptyPots(s){if(!Array.isArray(s.petty))s.petty=[];return s.petty}
function ptyBal(s,pot){return r2((s.pettyTx||[]).filter(x=>+x.pot===+pot&&!x.canceled)
 .reduce((t,x)=>t+(x.kind==='expense'?-(+x.amt||0):(x.kind==='feed'?(+x.amt||0):(+x.amt||0))),0))}
function ptySpent(s,pot,m){return r2((s.pettyTx||[]).filter(x=>+x.pot===+pot&&!x.canceled&&x.kind==='expense'&&String(x.date).slice(0,7)===m)
 .reduce((t,x)=>t+(+x.amt||0),0))}
function ptyState(s,p){const b=ptyBal(s,p.id),cap=+p.cap||0;
 return {bal:b,low:cap>0&&b<=cap*0.2,used:cap>0?Math.min(100,Math.round((1-b/cap)*100)):0}}
function VPetty(){const s=store(),pots=ptyPots(s),m=MONTH();
 const emps=(s.employees||[]).filter(e=>!e.left);
 let h='<div class=mtop><h3>'+ICO.cash+' العهد النثرية</h3>'
  +(canAct('expense')?'<button class=add onclick="ptyAddPot()">➕ عهدة جديدة</button>':'')+'</div>';
 h+='<p class=hint>كل قسم له عهدة نثرية وأمين عهدة وسقف مصروف. المصروف النثري بيتسجل من هنا وبينزل على حساب «مصروفات نثرية» — مش مصروفات طبية.</p>';
 if(!pots.length){h+='<div class=panel><p class=hint>لا توجد عهد بعد. اضغط «عهدة جديدة».</p></div>';return h}
 h+='<div class=cards>'+pots.map(p=>{const st=ptyState(s,p);
  return '<div class=card onclick="go(\'pty-'+p.id+'\')" style="cursor:pointer"><small>'+esc(p.name)+'</small><b class="'+(st.low?'over':'')+'">'+num(st.bal)+' ج</b>'
   +'<small>'+(st.low?'⚠ محتاجة تغذية':'أمين: '+esc(p.keeperName||'—'))+'</small></div>'}).join('')+'</div>';
 h+='<div class=sec><h3>العهد</h3><table class=ptbl><tr><th>العهدة</th><th>القسم</th><th>أمين العهدة</th><th>السقف</th><th>الرصيد</th><th>استهلاك</th><th>مصروف الشهر</th><th></th></tr>'
  +pots.map(p=>{const st=ptyState(s,p);
   return '<tr><td><b>'+esc(p.name)+'</b></td><td>'+esc(p.dept||'—')+'</td><td>'+esc(p.keeperName||'—')+'</td><td>'+num(p.cap||0)+'</td>'
   +'<td class="'+(st.low?'over':'')+'"><b>'+num(st.bal)+'</b></td><td>'+st.used+'%</td><td>'+num(ptySpent(s,p.id,m))+'</td>'
   +'<td><button class="add sm" onclick="go(\'pty-'+p.id+'\')">فتح</button></td></tr>'}).join('')+'</table></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="ptyPrintAll()">'+ICO.printer+' طباعة كشف العهد A4</button></div>';
 return h}
window.ptyAddPot=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 /* 0.36.92: نموذج واحد بأربع خانات بدل أربع نوافذ ورا بعض */
 const deps=(s.departments||[]).map(d=>d.name);
 const emps=(s.employees||[]).filter(e=>!e.left&&e.active!==false);
 const st='width:100%;padding:8px;border:1px solid #cfd8e3;border-radius:8px;font:inherit';
 const html='<div dir=rtl style="text-align:right;display:grid;gap:10px">'
  +'<label style="display:block">اسم العهدة<input id=pty-n style="'+st+'" placeholder="مثال: عهدة الاستقبال"></label>'
  +'<label style="display:block">القسم<select id=pty-d style="'+st+'">'+(deps.length?deps.map(d=>'<option>'+esc(d)+'</option>').join(''):'<option value="">—</option>')+'</select></label>'
  +'<label style="display:block">أمين العهدة<select id=pty-k style="'+st+'">'+(emps.length?emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join(''):'<option value="0">—</option>')+'</select></label>'
  +'<label style="display:block">سقف العهدة (ج)<input id=pty-c type=number min=0 step=0.01 value="5000" style="'+st+'"></label></div>';
 const r=await Swal.fire({title:'عهدة نثرية جديدة',html:html,width:520,showCancelButton:true,confirmButtonText:'حفظ العهدة',cancelButtonText:'إلغاء',focusConfirm:false,
  preConfirm:()=>{const n=(document.getElementById('pty-n')||{}).value||'';
   if(!String(n).trim()){Swal.showValidationMessage('اكتب اسم العهدة');return false}
   return {name:String(n).trim(),dept:(document.getElementById('pty-d')||{}).value||'',
    keeper:+((document.getElementById('pty-k')||{}).value)||0,cap:+((document.getElementById('pty-c')||{}).value)||0}}});
 if(!r.isConfirmed||!r.value)return;
 const v=r.value,k=emps.find(e=>+e.id===+v.keeper);
 ptyPots(s).push({id:nid(s,'petty'),name:v.name,dept:String(v.dept||''),keeper:k?+k.id:0,keeperName:k?String(k.name):'',
  cap:r2(+v.cap||0),active:1,by:(curUser()||{}).name||''});
 AUD('add','عهدة نثرية',0,v.name);save(s);render();toast('تمت إضافة العهدة')};
window.ptyFeed=async id=>{const s=store(),p=ptyPots(s).find(x=>+x.id===+id);if(!p||!canAct('expense'))return;
 const v=await prompt2('مبلغ تغذية العهدة (من الخزينة)','');if(v===null)return;
 const amt=r2(+String(v).replace(/[^0-9.]/g,'')||0);if(!(amt>0))return warn('أدخل مبلغ صحيح','التغذية');
 if(!(await ask('هيتحول '+num(amt)+' ج من الخزينة إلى «'+p.name+'».','تغذية العهدة؟','حوّل')))return;
 s.pettyTx=s.pettyTx||[];
 s.pettyTx.push({id:nid(s,'pettyTx'),pot:+p.id,date:TODAY(),at:NOWT(),kind:'feed',amt:amt,desc:'تغذية عهدة',
  by:(curUser()||{}).name||''});
 AUD('exp','عهدة نثرية',p.id,'تغذية '+p.name+' — '+num(amt)+' ج');save(s);render();toast('اتغذت العهدة')};
window.ptySpend=async id=>{const s=store(),p=ptyPots(s).find(x=>+x.id===+id);if(!p||!canAct('expense'))return;
 const bal=ptyBal(s,p.id);
 const cat=await promptSel('بند الصرف',PTY_CATS,PTY_CATS[0]);if(cat===null)return;
 const v=await prompt2('المبلغ (ج) (الرصيد المتاح '+num(bal)+')','');if(v===null)return;
 const amt=r2(+String(v).replace(/[^0-9.]/g,'')||0);if(!(amt>0))return warn('أدخل مبلغ صحيح','المصروف');
 if(amt>bal)return warn('الرصيد في العهدة '+num(bal)+' ج — مش كفاية. غذّي العهدة الأول.','رصيد غير كافٍ');
 const desc=await prompt2('الوصف (إيه اللي اتصرف)','');if(desc===null||!String(desc).trim())return;
 const st=ptyState(s,p);
 if(st.used>=80&&!(await ask('تحذير: العهدة استهلكت '+st.used+'% من السقف. تكمل؟','العهدة قربت تخلص','كمّل')))return;
 s.pettyTx=s.pettyTx||[];
 const tx={id:nid(s,'pettyTx'),pot:+p.id,date:TODAY(),at:NOWT(),kind:'expense',cat:cat,amt:amt,desc:String(desc).trim(),
  by:(curUser()||{}).name||'',receipt:''};
 s.pettyTx.push(tx);
 AUD('exp','عهدة نثرية',p.id,'مصروف '+cat+' — '+num(amt)+' ج — '+tx.desc);
 save(s);render();toast('اتسجل المصروف')};
window.ptyReceipt=async id=>{const s=store(),tx=(s.pettyTx||[]).find(x=>+x.id===+id);if(!tx)return;
 const inp=document.createElement('input');inp.type='file';inp.accept='image/*';
 inp.onchange=()=>{const f=(inp.files||[])[0];if(!f)return;
  if(f.size>400000)return warn('الصورة كبيرة — خدها بأقل جودة (أقل من ٤٠٠ ك.ب)','الإيصال');
  const rd=new FileReader();rd.onload=()=>{const s2=store();const t2=(s2.pettyTx||[]).find(x=>+x.id===+id);if(!t2)return;
   t2.receipt=String(rd.result||'');save(s2);render();toast('اتربط الإيصال')};rd.readAsDataURL(f)};
 inp.click()};
window.ptyCancelTx=async id=>{const s=store(),tx=(s.pettyTx||[]).find(x=>+x.id===+id);if(!tx||!canAct('expense'))return;
 if(tx.canceled)return;
 const why=await prompt2('سبب الإلغاء','');if(why===null||!String(why).trim())return;
 tx.canceled=1;tx.cancelReason=String(why).trim();tx.canceledBy=(curUser()||{}).name||'';tx.canceledAt=new Date().toISOString();
 AUD('edit','عهدة نثرية',tx.pot,'إلغاء حركة — '+tx.cancelReason);save(s);render();toast('اتلغت الحركة وفضلت في السجل')};
window.ptyReconcile=async id=>{const s=store(),p=ptyPots(s).find(x=>+x.id===+id);if(!p||!canAct('expense'))return;
 const bal=ptyBal(s,p.id);
 const cash=await prompt2('النقدية الموجودة فعليًا (ج)','');if(cash===null)return;
 const recs=await prompt2('قيمة الإيصالات غير المسجلة (ج)','0');if(recs===null)return;
 const c=r2(+String(cash).replace(/[^0-9.]/g,'')||0),rc=r2(+String(recs).replace(/[^0-9.]/g,'')||0);
 const diff=r2(c+rc-bal);
 if(!(await ask('الرصيد الدفتري '+num(bal)+' ج · النقدية '+num(c)+' + إيصالات '+num(rc)+' = '+num(r2(c+rc))+' ج<br>الفرق: <b>'+num(diff)+'</b> ج. تحفظ التسوية؟','تسوية العهدة','احفظ')))return;
 s.pettyTx=s.pettyTx||[];
 s.pettyTx.push({id:nid(s,'pettyTx'),pot:+p.id,date:TODAY(),at:NOWT(),kind:'adjust',amt:diff,
  desc:'تسوية جرد — نقدية '+num(c)+' + إيصالات '+num(rc),by:(curUser()||{}).name||''});
 AUD('edit','عهدة نثرية',p.id,'تسوية جرد — فرق '+num(diff)+' ج');save(s);render();toast('اتسجلت التسوية')};
function VPettyOne(id){const s=store(),p=ptyPots(s).find(x=>+x.id===+id);
 if(!p)return '<p class=hint>العهدة غير موجودة.</p>';
 const st=ptyState(s,p),m=MONTH();
 const tx=(s.pettyTx||[]).filter(x=>+x.pot===+p.id).slice().sort((a,b)=>String(b.date+b.at).localeCompare(String(a.date+a.at)));
 let h='<div class=crumb><a href="#" onclick="go(\'petty\');return false">← العهد النثرية</a></div>';
 h+='<div class=phead><div class=pav>'+ICO.cash+'</div><div class=pinfo><h2>'+esc(p.name)+'</h2>'
  +'<div class=pmata><span>'+esc(p.dept||'')+'</span><span>أمين: '+esc(p.keeperName||'—')+'</span>'
  +'<span>السقف: '+num(p.cap||0)+' ج</span><span class="'+(st.low?'over':'ok')+'">الرصيد: '+num(st.bal)+' ج</span>'
  +(st.low?'<span class=over>⚠ محتاجة تغذية</span>':'')+'</div></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="ptyFeed('+p.id+')">💰 تغذية العهدة</button> '
  +'<button class="add sm" onclick="ptySpend('+p.id+')">🧾 مصروف نثري</button> '
  +'<button class="add sm grey" onclick="ptyReconcile('+p.id+')">⚖️ تسوية جرد</button> '
  +'<button class="add sm grey" onclick="ptyPrintOne('+p.id+')">'+ICO.printer+' طباعة الكشف</button></div>';
 h+='<div class=sec><h3>الحركات ('+tx.length+')</h3>'
  +(tx.length?'<table class=ptbl><tr><th>التاريخ</th><th>النوع</th><th>البند</th><th>الوصف</th><th>المبلغ</th><th>بواسطة</th><th>إيصال</th><th></th></tr>'
   +tx.slice(0,200).map(x=>'<tr'+(x.canceled?' style="opacity:.55"':'')+'><td>'+fdate(x.date)+'</td>'
    +'<td>'+(x.kind==='feed'?'تغذية':x.kind==='adjust'?'تسوية':'مصروف')+'</td><td>'+esc(x.cat||'—')+'</td><td>'+esc(x.desc||'')+'</td>'
    +'<td>'+(x.kind==='expense'?'<b class=over>−'+num(x.amt)+'</b>':'<b class=ok>+'+num(x.amt)+'</b>')+'</td>'
    +'<td><small>'+esc(x.by||'')+'</small></td>'
    +'<td>'+(x.receipt?'<span class=ok>✓</span>':(x.kind==='expense'?'<button class="add sm grey" onclick="ptyReceipt('+x.id+')">📎</button>':'—'))+'</td>'
    +'<td>'+(x.canceled?'<small class=over>ملغاة</small>':(canAct('expense')?'<button class="add sm grey" onclick="ptyCancelTx('+x.id+')">إلغاء</button>':''))+'</td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد حركات.</p>')+'</div>';
 /* تقرير البنود */
 const byCat={};tx.filter(x=>!x.canceled&&x.kind==='expense'&&String(x.date).slice(0,7)===m).forEach(x=>byCat[x.cat||'أخرى']=r2((byCat[x.cat||'أخرى']||0)+(+x.amt||0)));
 const tot=Object.values(byCat).reduce((t,v)=>t+v,0);
 h+='<div class=sec><h3>مصروف الشهر — '+mname(m)+'</h3>'
  +(tot?'<table class=ptbl><tr><th>البند</th><th>المبلغ</th><th>النسبة</th></tr>'
   +Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+num(v)+'</td><td>'+Math.round(v/tot*100)+'%</td></tr>').join('')
   +'<tr><td><b>الإجمالي</b></td><td><b>'+num(tot)+'</b></td><td></td></tr></table>'
   :'<p class=hint>لا يوجد مصروف هذا الشهر.</p>')+'</div>';
 return h}
window.ptyPrintOne=id=>{const s=store(),p=ptyPots(s).find(x=>+x.id===+id);if(!p)return;
 const st=ptyState(s,p),tx=(s.pettyTx||[]).filter(x=>+x.pot===+p.id&&!x.canceled);
 const body='<p>العهدة: <b>'+esc(p.name)+'</b> · القسم: '+esc(p.dept||'')+' · أمين العهدة: '+esc(p.keeperName||'')+' · السقف: '+num(p.cap||0)+' ج · الرصيد: <b>'+num(st.bal)+' ج</b></p>'
  +'<table class="inv-tbl"><thead><tr><th>التاريخ</th><th>النوع</th><th>البند</th><th>الوصف</th><th>المبلغ</th></tr></thead><tbody>'
  +tx.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+(x.kind==='feed'?'تغذية':x.kind==='adjust'?'تسوية':'مصروف')+'</td><td>'+esc(x.cat||'')+'</td><td>'+esc(x.desc||'')+'</td><td>'+num(x.amt)+'</td></tr>').join('')
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كشف عهدة نثرية</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف عهدة نثرية — '+esc(p.name),body:body,signs:['أمين العهدة','المدير المالي']})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.ptyPrintAll=()=>{const s=store(),pots=ptyPots(s),m=MONTH();
 const body='<table class="inv-tbl"><thead><tr><th>العهدة</th><th>القسم</th><th>أمين العهدة</th><th>السقف</th><th>الرصيد</th><th>مصروف الشهر</th></tr></thead><tbody>'
  +pots.map(p=>{const st=ptyState(s,p);return '<tr><td>'+esc(p.name)+'</td><td>'+esc(p.dept||'')+'</td><td>'+esc(p.keeperName||'')+'</td><td>'+num(p.cap||0)+'</td><td>'+num(st.bal)+'</td><td>'+num(ptySpent(s,p.id,m))+'</td></tr>'}).join('')
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كشف العهد النثرية</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف العهد النثرية',sub:mname(m),body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.18: مركز النشاط والسجل ===== */
const AUD_SEC={'acc-sheet':'الميزانية العمومية','acc-journal':'دفتر اليومية','acc-entry':'التسويات المحاسبية','acc-trial':'ميزان الأرصدة','acc-income':'قائمة الدخل','acc-aging':'أعمار الديون','bank-log':'سجل حركة الخزينة','audit':'سجل التدقيق','perms':'الصلاحيات','empfile':'ملف الموظف','adm-new':'تنويم جديد','admout':'خروج مريض','admtra':'حركة مريض','labres':'نتيجة معمل','lab-tests':'قائمة التحاليل','stkloc':'أماكن التخزين','count-new':'جرد','custody':'العهد','custody-new':'عهد جديدة','item-new':'صنف جديد','issue-new':'صرف مخزون','empdocs':'مستندات الموظفين',patient:'المرضى',emp:'الموظفين',empfile:'ملف الموظف',inv:'الفواتير',incident:'الحوادث',adm:'الداخلي',care:'ملف الرعاية',rx:'الصيدلية',lab:'المعمل والأشعة',ord:'الطلبات',po:'المشتريات',q:'الجودة',ct:'العضويات',pay:'كشف الرواتب',slip:'قسيمة راتب',med:'الملف الطبي',band:'السوار',tl:'حركة المريض',patacc:'حساب المريض',settings:'الإعدادات',hr:'الموظفين',stock:'المخزون',stkloc:'أماكن التخزين',accounts:'الحسابات',reports:'التقارير',today:'الرئيسية',activity:'مركز النشاط',petty:'العهد النثرية',kpi:'مؤشرات التشغيل',honor:'لوحة الشرف',shifts:'الورديات',shiftgrid:'توزيع الورديات',shiftswap:'تبديل الورديات',att:'الحضور',attimp:'استيراد بصمات',attmobile:'بصمة موبايل',attdev:'جهاز البصمة',attset:'إعداد الحضور',attunmatched:'بصمات غير مطابقة',quality:'الجودة',infection:'ترصد العدوى',calibration:'المعايرة',assets:'الأصول',maintenance:'الصيانة',empdocs:'مستندات الموظفين',units:'الهيكل',leaves:'الإجازات',ot:'الإضافي',pen:'الجزاءات',custody:'العهد',banks:'الخزينة',meals:'المطبخ',mkt:'التسويق',chat:'الشات',queue:'العيادات',inpatient:'الداخلي',nursing:'التمريض',er:'الطوارئ',or:'العمليات',orders:'الطلبات',materials:'المشتريات',insurance:'الشركات',claims:'المطالبات',invoices:'الفواتير',pharmacy:'الصيدلية',incidents:'الحوادث',ambulance:'الإسعاف',morgue:'المشرحة',incubators:'الحضانات'};
const NH_UNKSEC={};
const audSec=k=>{const key=String(k||'');
 if(!key)return '—';
 if(AUD_SEC[key])return AUD_SEC[key];
 try{const pg=pageOf(key),f=PAGE_DEF.find(x=>x[0]===pg);if(f)return f[1]}catch(e){}
 NH_UNKSEC[key]=1;return 'قسم آخر';};
const audUnkList=()=>Object.keys(NH_UNKSEC);
const ACT_SENS=['del','cancel','unlock','dispAllergy','dispExpired','discount','refund','ptyCancel'];
let ACTF={u:'',sec:'',a:'',from:'',to:'',q:''},ACT_TMR=null;
function actRows(s){return (s.audit||[]).slice().reverse()}
function actFiltered(s){const f=ACTF;
 return actRows(s).filter(r=>{
  if(f.u&&r.u!==f.u)return false;
  if(f.sec&&String(r.section||'')!==f.sec)return false;
  if(f.a&&r.action!==f.a)return false;
  const d=r.d||String(r.at||'').slice(0,10);
  if(f.from&&d<f.from)return false;
  if(f.to&&d>f.to)return false;
  if(f.q){const t=(r.detail||'')+' '+(r.entity||'')+' '+(r.name||'')+' '+(r.u||'')+' '+(r.ref||'');
   if(t.toLowerCase().indexOf(f.q.toLowerCase())<0)return false}
  return true})}
function VActivity(){const s=store();
 const all=actRows(s),list=actFiltered(s).slice(0,300);
 const us=[...new Set(all.map(r=>r.u).filter(Boolean))];
 const secs=[...new Set(all.map(r=>r.section).filter(Boolean))];
 const today=TODAY();
 const todayN=all.filter(r=>(r.d||String(r.at||'').slice(0,10))===today).length;
 const sensN=all.filter(r=>ACT_SENS.indexOf(r.action)>=0&&(r.d||String(r.at||'').slice(0,10))===today).length;
 let h='<div class=mtop><h3>🕵 مركز النشاط ('+all.length+')</h3>'
  +'<button class="add sm grey" onclick="actExport()">⬇ تصدير CSV</button>'
  +'<button class="add sm" onclick="actPrint()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>نشاط اليوم</small><b>'+todayN+'</b></div>'
  +'<div class=card><small>إجراءات حساسة اليوم</small><b class="'+(sensN?'over':'')+'">'+sensN+'</b></div>'
  +'<div class=card><small>مستخدمين نشطين</small><b>'+us.length+'</b></div>'
  +'<div class=card><small>آخر تحديث</small><b id=actlast>'+NOWT()+'</b></div></div>';
 h+='<div class=filters><input placeholder="🔍 بحث في التفاصيل أو السجل" value="'+esc(ACTF.q)+'" oninput="actSet(\'q\',this.value)">'
  +'<select onchange="actSet(\'u\',this.value)"><option value="">كل المستخدمين</option>'+us.map(u=>'<option value="'+esc(u)+'"'+(u===ACTF.u?' selected':'')+'>'+esc(u)+'</option>').join('')+'</select>'
  +'<select onchange="actSet(\'sec\',this.value)"><option value="">كل الأقسام</option>'+secs.map(x=>'<option value="'+esc(x)+'"'+(x===ACTF.sec?' selected':'')+'>'+esc(audSec(x))+'</option>').join('')+'</select>'
  +'<select onchange="actSet(\'a\',this.value)"><option value="">كل العمليات</option>'+Object.keys(AUD_AR).map(k=>'<option value="'+k+'"'+(k===ACTF.a?' selected':'')+'>'+AUD_AR[k]+'</option>').join('')+'</select>'
  +'<input type=date value="'+esc(ACTF.from)+'" onchange="actSet(\'from\',this.value)">'
  +'<input type=date value="'+esc(ACTF.to)+'" onchange="actSet(\'to\',this.value)"></div>';
 h+='<div class=sec><table class=ptbl><tr><th>الوقت</th><th>المستخدم</th><th>القسم</th><th>العملية</th><th>على إيه</th><th>التفاصيل</th><th>الجهاز</th></tr>'
  +list.map(r=>{const sens=ACT_SENS.indexOf(r.action)>=0;
   return '<tr'+(sens?' style="background:#fff5f5"':'')+'><td><small dir=ltr>'+esc((r.d||'')+' '+(r.sec||r.t||''))+'</small></td>'
   +'<td>'+esc(r.name||r.u||'')+'</td><td><small>'+esc(audSec(r.section))+'</small></td>'
   +(r.action==='view'&&r.detail
     ?'<td>'+esc(audAct(r.action))+'</td><td>'+esc(r.detail)+'</td><td><small>—</small></td>'
     :'<td>'+esc(audAct(r.action))+'</td><td>'+esc(r.entity||'')+(r.ref?' #'+r.ref:'')+'</td>'
      +'<td><small>'+esc(r.detail||'')+'</small></td>')
   +'<td><small>'+esc(r.dev||'—')+'</small></td></tr>'}).join('')+'</table>'
  +'<p class=hint>السجل غير قابل للتعديل أو الحذف — بيتحفظ تلقائي مع كل إجراء في البرنامج.</p>'
  +(audUnkList().length?'<p class=hint>أقسام محتاجة تسمية: '+esc(audUnkList().slice(0,10).join(' · '))+'</p>':'')
  +(Object.keys(NH_UNKACT).length?'<p class=hint>إجراءات محتاجة تسمية: '+esc(Object.keys(NH_UNKACT).slice(0,10).join(' · '))+'</p>':'')+'</div>';
 if(!ACT_TMR)ACT_TMR=setInterval(()=>{try{if(route==='activity')render()}catch(e){}},15000);
 return h}
window.actSet=(k,v)=>{ACTF[k]=v||'';render()};
window.actExport=()=>{const s=store(),rows=actFiltered(s).slice(0,5000);
 const head=['التاريخ','الوقت','المستخدم','القسم','العملية','السجل','الرقم','التفاصيل','الجهاز'];
 const csv=[head.join(',')].concat(rows.map(r=>[(r.d||''),(r.sec||r.t||''),(r.name||r.u||''),(r.section||''),
  audAct(r.action),(r.entity||''),(r.ref||''),(r.detail||''),(r.dev||'')]
  .map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(','))).join('\n');
 try{const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='activity-'+TODAY()+'.csv';document.body.appendChild(a);a.click();a.remove();
  AUD('print','مركز النشاط',0,'تصدير '+rows.length+' سطر');save(store());toast('اتصدّر '+rows.length+' سطر')}
 catch(e){warn('المتصفح منع التصدير','التصدير')}};
window.actPrint=()=>{const s=store(),rows=actFiltered(s).slice(0,600);
 const body=PRINT.tbl(['الوقت','المستخدم','القسم','العملية','السجل','التفاصيل'],
  rows.map(r=>[(r.d||'')+' '+(r.sec||r.t||''),r.name||r.u||'',r.section||'',audAct(r.action),
   (r.entity||'')+(r.ref?' #'+r.ref:''),{html:'<small>'+esc(String(r.detail||'').slice(0,90))+'</small>'}]));
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>مركز النشاط</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'مركز النشاط والسجل',sub:'عدد السطور: '+rows.length,body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.20: أماكن التخزين المتعددة والتحويل بينها ===== */
function stkLocs(s){if(!Array.isArray(s.locations)||!s.locations.length)
 s.locations=[{id:1,name:'المخزن الرئيسي',main:1},{id:2,name:'صيدلية'}];
 return s.locations}
const stkMain=s=>{const l=stkLocs(s).find(x=>x.main)||stkLocs(s)[0];return l.id};
const locName=(s,id)=>{const l=stkLocs(s).find(x=>+x.id===+id);return l?l.name:''};
function stkAt(s,itemId,loc){return r2((s.moves||[]).filter(m=>+m.item===+itemId&&(+m.loc||stkMain(s))===+loc)
 .reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0))}
function stkLocTotals(s,loc){const items=(s.items||[]).filter(i=>i.active!==0);
 let q=0,v=0;(items).forEach(i=>{const qy=stkAt(s,i.id,loc);if(!qy)return;q=r2(q+qy);v=r2(v+qy*stockUnitCost(s,i.id))});
 return {qty:q,val:v,items:items.filter(i=>stkAt(s,i.id,loc)!==0).length}}
function VStockLoc(){const s=store(),locs=stkLocs(s);
 const transfers=(s.moves||[]).filter(m=>m.transfer).slice().sort((a,b)=>String(b.date+(b.at||'')).localeCompare(String(a.date+(a.at||'')))).slice(0,60);
 let h='<div class=mtop><h3>'+ICO.stock+' أماكن التخزين</h3>'
  +(canAct('stockEdit')?'<button class=add onclick="locAdd()">➕ مكان جديد</button>':'')+'</div>';
 h+='<p class=hint>كل صنف له رصيد في كل مكان على حدة. التحويل بين الأماكن بينقل الكمية بدون ما يغيّر إجمالي المخزون ولا التكلفة.</p>';
 h+='<div class=cards>'+locs.map(l=>{const t=stkLocTotals(s,l.id);
  return '<div class=card><small>'+esc(l.name)+(l.main?' (رئيسي)':'')+'</small><b>'+num(t.val)+' ج</b><small>'+t.items+' صنف · '+num(t.qty)+' وحدة</small></div>'}).join('')+'</div>';
 h+='<div class=sec><h3>رصيد الأصناف في الأماكن</h3><table class=ptbl><tr><th>الصنف</th>'+locs.map(l=>'<th>'+esc(l.name)+'</th>').join('')+'<th>الإجمالي</th></tr>'
  +((s.items||[]).filter(i=>i.active!==0).slice(0,80).map(i=>'<tr><td>'+esc(i.name)+'</td>'
   +locs.map(l=>'<td'+(stkAt(s,i.id,l.id)?'':' style="color:#94a3b8"')+'>'+num(stkAt(s,i.id,l.id))+'</td>').join('')
   +'<td><b>'+num(stockQty(s,i.id))+'</b></td></tr>').join(''))+'</table></div>';
 h+='<div class=sec><h3>تحويل بين الأماكن</h3>'
  +(canAct('stockEdit')?'<form class=fcard onsubmit="locTransfer(event)">'
   +'<label>الصنف<select name=item>'+((s.items||[]).filter(i=>i.active!==0).map(i=>'<option value="'+i.id+'">'+esc(i.name)+'</option>').join(''))+'</select></label>'
   +'<div class=inl><label class=fl>من<select name=from>'+locs.map(l=>'<option value="'+l.id+'">'+esc(l.name)+'</option>').join('')+'</select></label>'
   +'<label class=fl>إلى<select name=to>'+locs.map(l=>'<option value="'+l.id+'">'+esc(l.name)+'</option>').join('')+'</select></label></div>'
   +'<label>الكمية<input name=qty type=number min=0 step=any required></label>'
   +'<div class=fbtns><button class=add>حوّل</button></div></form>':'')
  +'</div>';
 h+='<div class=sec><h3>آخر التحويلات</h3>'
  +(transfers.length?'<table class=ptbl><tr><th>التاريخ</th><th>الصنف</th><th>من</th><th>إلى</th><th>الكمية</th><th>بواسطة</th></tr>'
   +transfers.map(m=>{const it=(s.items||[]).find(i=>+i.id===+m.item)||{};
    return '<tr><td>'+fdate(m.date)+(m.at?' '+esc(m.at):'')+'</td><td>'+esc(it.name||'')+'</td>'
    +'<td>'+esc(locName(s,m.loc)||'—')+'</td><td>'+esc(locName(s,m.locTo)||'—')+'</td>'
    +'<td>'+num(m.qty)+'</td><td><small>'+esc(m.by||'')+'</small></td></tr>'}).join('')+'</table>'
   :'<p class=hint>لا توجد تحويلات.</p>')+'</div>';
 return h}
window.locAdd=async()=>{const s=store();if(!canAct('stockEdit'))return toast('غير مسموح');
 const name=await prompt2('اسم المكان (مثال: مخزن الصيدلية / مخزن الأقسام)','');if(name===null||!String(name).trim())return;
 stkLocs(s).push({id:nid(s,'locations'),name:String(name).trim()});
 AUD('add','مكان تخزين',0,String(name).trim());save(s);render();toast('اتضاف المكان')};
window.locTransfer=async ev=>{ev.preventDefault();const s=store();if(!canAct('stockEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 const item=+f.item,from=+f.from,to=+f.to,q=r2(+f.qty||0);
 if(!item||!from||!to)return warn('اختر الصنف والمكانين','التحويل');
 if(from===to)return warn('المكانين لازم يختلفوا','التحويل');
 if(!(q>0))return warn('أدخل كمية صحيحة','التحويل');
 const avail=stkAt(s,item,from);
 if(q>avail)return warn('الرصيد في «'+locName(s,from)+'» '+num(avail)+' فقط','رصيد غير كافٍ');
 const it=(s.items||[]).find(i=>+i.id===item)||{};
 s.moves.push({id:nid(s,'moves'),item:item,type:'out',qty:q,date:TODAY(),at:NOWT(),loc:from,locTo:to,transfer:1,
  note:'تحويل مخزون إلى '+locName(s,to),by:(curUser()||{}).name||''});
 s.moves.push({id:nid(s,'moves'),item:item,type:'in',qty:q,date:TODAY(),at:NOWT(),loc:to,locFrom:from,transfer:1,
  note:'تحويل مخزون من '+locName(s,from),by:(curUser()||{}).name||''});
 AUD('edit','تحويل مخزون',item,it.name+': '+num(q)+' من '+locName(s,from)+' إلى '+locName(s,to));
 save(s);render();toast('اتحولت '+num(q)+' إلى '+locName(s,to))};


/* ===== 0.36.20: ملف الموظف الكامل + قائمة المستندات المطلوبة ===== */
const REQ_DOCS_DEF=[
 {k:'idCard',n:'صورة البطاقة (الوجهين)',req:1,exp:1},
 {k:'birth',n:'شهادة الميلاد',req:1,exp:0},
 {k:'qual',n:'المؤهل الدراسي',req:1,exp:0},
 {k:'criminal',n:'فيش جنائي',req:1,exp:1},
 {k:'military',n:'موقف التجنيد (للذكور)',req:1,exp:0},
 {k:'exp',n:'شهادة خبرة',req:0,exp:0},
 {k:'license',n:'رخصة مهنية',req:0,exp:1},
 {k:'photo',n:'صورة شخصية',req:1,exp:0},
 {k:'health',n:'شهادة صحية',req:0,exp:1}];
function reqDocs(s){if(!s.cfg||typeof s.cfg!=='object')s.cfg={};
 if(!Array.isArray(s.cfg.reqDocs)||!s.cfg.reqDocs.length)s.cfg.reqDocs=REQ_DOCS_DEF.map(x=>Object.assign({},x));
 return s.cfg.reqDocs}
function empDocStatus(s,emp){const list=reqDocs(s),docs=(s.empDocs||[]).filter(d=>+d.emp===+emp&&!d.deleted);
 return list.map(r=>{
  const hit=docs.filter(d=>String(d.req||'')===r.k||(!d.req&&String(d.title||'').trim()===r.n)).sort((a,b)=>String(b.to||'').localeCompare(String(a.to||'')))[0];
  const expired=hit&&hit.to&&String(hit.to)<TODAY();
  const soon=hit&&hit.to&&!expired&&dayDiff(hit.to,TODAY())!==null&&dayDiff(hit.to,TODAY())<=30;
  return {req:r,doc:hit||null,state:!hit?'missing':expired?'expired':soon?'soon':'ok'}})}
function empDocScore(s,emp){const st=empDocStatus(s,emp).filter(x=>x.req.req);
 const ok=st.filter(x=>x.state==='ok').length;
 return {ok:ok,total:st.length,pct:st.length?Math.round(ok/st.length*100):100}}
function VEmpFile(id){const s=store(),e=empOf(s,id);if(!e)return '<p class=hint>الموظف غير موجود.</p>';
 if(!canAct('empDocEdit')&&!isAdmin())return '<p class=hint>ملف الموظف متاح لشؤون العاملين فقط.</p>';
 const st=empDocStatus(s,e.id),sc=empDocScore(s,e.id);
 const miss=st.filter(x=>x.state==='missing'&&x.req.req),exp=st.filter(x=>x.state==='expired'),soon=st.filter(x=>x.state==='soon');
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>';
 h+='<div class=phead><div class=pav>'+esc(String(e.name||'?').trim().charAt(0))+'</div><div class=pinfo><h2>'+esc(e.name)+'</h2>'
  +'<div class=pmata><span>'+esc(e.job||'')+'</span><span>'+esc(e.dept?deptName(s,e.dept):'')+'</span>'
  +'<span>تعيين: '+fdate(e.hired||'')+'</span><span class="'+(sc.pct>=100?'ok':'over')+'">اكتمال الملف: '+sc.pct+'% ('+sc.ok+'/'+sc.total+')</span></div></div></div>';
 h+='<div class="panel noprint">'+(canAct('empEdit')?'<button class="add sm" onclick="empPhotoUp('+e.id+')">📷 '+(empPhoto(e)?'تغيير الصورة':'رفع صورة')+'</button> ':'')
  +'<button class="add sm" onclick="empReqPrint('+e.id+')">'+ICO.printer+' ورقة «المطلوب منك»</button> '
  +'<button class="add sm grey" onclick="empDocPrint('+e.id+')">'+ICO.printer+' كشف مستندات الموظف</button></div>';
 if(miss.length||exp.length||soon.length){
  h+='<div class=warnbox>'
   +(miss.length?'<div>ناقص إلزامي: <b>'+miss.map(x=>esc(x.req.n)).join(' · ')+'</b></div>':'')
   +(exp.length?'<div>منتهي: <b>'+exp.map(x=>esc(x.req.n)).join(' · ')+'</b></div>':'')
   +(soon.length?'<div>قرب ينتهي (٣٠ يوم): <b>'+soon.map(x=>esc(x.req.n)).join(' · ')+'</b></div>':'')
   +'</div>'}
 h+='<div class=sec><h3>البيانات الشخصية والتعاقد</h3><table class=ptbl>'
  +'<tr><th>الوظيفة</th><td>'+esc(e.job||'—')+'</td></tr>'
  +'<tr><th>القسم</th><td>'+esc(e.dept?deptName(s,e.dept):'—')+'</td></tr>'
  +'<tr><th>نوع العقد</th><td>'+esc(e.contractType||'—')+'</td></tr>'
  +'<tr><th>تاريخ التعيين</th><td>'+fdate(e.hired||'')+'</td></tr>'
  +'<tr><th>الراتب الأساسي</th><td>'+num(e.salary||0)+' ج</td></tr>'
  +'<tr><th>التليفون</th><td dir=ltr>'+esc(e.phone||'—')+'</td></tr>'
  +'<tr><th>الرقم القومي</th><td dir=ltr>'+esc(e.nid||'—')+'</td></tr>'
  +'<tr><th>المؤهل</th><td>'+esc(e.qual||'—')+'</td></tr>'
  +'<tr><th>رخصة مهنية</th><td>'+esc(e.license||'—')+(e.licenseTo?' — تنتهي '+fdate(e.licenseTo):'')+'</td></tr>'
  +'<tr><th>رقم التأميني</th><td dir=ltr>'+esc(e.insNo||'—')+'</td></tr>'
  +'<tr><th>جهة اتصال للطوارئ</th><td>'+esc(e.emgName||'—')+(e.emgPhone?' — <span dir=ltr>'+esc(e.emgPhone)+'</span>':'')+'</td></tr>'
  +'</table></div>';
 h+='<div class=sec><h3>حالة المستندات</h3><table class=ptbl><tr><th>المستند</th><th>إلزامي</th><th>الحالة</th><th>رقم</th><th>ينتهي</th><th></th></tr>'
  +st.map(x=>{const cls=x.state==='ok'?'ok':x.state==='missing'?'over':'over';
   const txt=x.state==='ok'?'موجود':x.state==='missing'?'ناقص':x.state==='expired'?'منتهي':'قرب ينتهي';
   return '<tr><td>'+esc(x.req.n)+'</td><td>'+(x.req.req?'<b>إلزامي</b>':'اختياري')+'</td>'
   +'<td class="'+cls+'"><b>'+txt+'</b></td><td><small>'+esc(x.doc?(x.doc.no||'—'):'—')+'</small></td>'
   +'<td>'+(x.doc&&x.doc.to?fdate(x.doc.to):'—')+'</td>'
   +'<td>'+(canAct('empDocEdit')?'<button class="add sm grey" onclick="empDocUp(\''+x.req.k+'\','+e.id+')">'+(x.doc?'تحديث':'رفع')+'</button>':'')+'</td></tr>'}).join('')+'</table></div>';
 return h}
window.empDocUp=async(reqKey,emp)=>{const s=store();if(!canAct('empDocEdit'))return toast('غير مسموح');
 const r=reqDocs(s).find(x=>x.k===reqKey);if(!r)return;
 const no=await prompt2('رقم المستند — '+r.n,'');if(no===null)return;
 const from=await prompt2('تاريخ الإصدار',TODAY());if(from===null)return;
 let to='';
 if(r.exp){to=await prompt2('تاريخ الانتهاء (اختياري)','');if(to===null)return}
 s.empDocs=s.empDocs||[];
 s.empDocs.push({id:nid(s,'empDocs'),emp:+emp,kind:'other',req:r.k,title:r.n,no:String(no||'').trim(),
  from:String(from||TODAY()).slice(0,10),to:String(to||'').slice(0,10),by:(curUser()||{}).name||'',at:NOWT()});
 AUD('add','مستند موظف',emp,'رفع '+r.n);save(s);render();toast('اتسجل المستند')};
window.empReqPrint=id=>{const s=store(),e=empOf(s,id);if(!e)return;
 const list=reqDocs(s),c=s.cfg||{};
 const body='<p>السيد/ة: <b>'+esc(e.name)+'</b> — الوظيفة: '+esc(e.job||'')+'</p>'
  +'<p>برجاء تقديم المستندات التالية لاستكمال ملف التوظيف:</p>'
  +'<table class="inv-tbl"><thead><tr><th style="width:8%">✔</th><th>المستند</th><th style="width:22%">إلزامي</th><th style="width:22%">ملاحظات</th></tr></thead><tbody>'
  +list.map(r=>'<tr><td style="height:26px">☐</td><td>'+esc(r.n)+'</td><td>'+(r.req?'إلزامي':'اختياري')+'</td><td></td></tr>').join('')
  +'</tbody></table><p style="margin-top:12px">ملاحظة: المستندات التي لها تاريخ انتهاء (البطاقة · الرخصة · الشهادة الصحية) يُرجى تقديمها سارية.</p>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>المطلوب منك</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'المطلوب منك — استكمال ملف التوظيف',sub:(c.name||''),body:body,signs:['شؤون العاملين','توقيع الموظف']})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.empDocPrint=id=>{const s=store(),e=empOf(s,id);if(!e)return;
 const st=empDocStatus(s,id),sc=empDocScore(s,id);
 const body='<p>الموظف: <b>'+esc(e.name)+'</b> — الوظيفة: '+esc(e.job||'')+' — اكتمال الملف: <b>'+sc.pct+'%</b></p>'
  +'<table class="inv-tbl"><thead><tr><th>المستند</th><th>إلزامي</th><th>الحالة</th><th>الرقم</th><th>من</th><th>إلى</th></tr></thead><tbody>'
  +st.map(x=>'<tr><td>'+esc(x.req.n)+'</td><td>'+(x.req.req?'إلزامي':'اختياري')+'</td>'
   +'<td>'+(x.state==='ok'?'موجود':x.state==='missing'?'ناقص':x.state==='expired'?'منتهي':'قرب ينتهي')+'</td>'
   +'<td>'+esc(x.doc?(x.doc.no||''):'')+'</td><td>'+fdate(x.doc?(x.doc.from||''):'')+'</td><td>'+fdate(x.doc?(x.doc.to||''):'')+'</td></tr>').join('')
  +'</tbody></table>';
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كشف مستندات الموظف</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كشف مستندات الموظف',body:body,signs:['شؤون العاملين']})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};


/* ===== 0.36.21: لوحة الشرف + صور الموظفين ===== */
function honorOf(s,m){return (s.honor||[]).filter(x=>!x.deleted&&(!m||x.month===m))}
function empPhoto(e){return (e&&e.photo)||''}
window.empPhotoUp=id=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*';
 inp.onchange=()=>{const f=(inp.files||[])[0];if(!f)return;
  if(f.size>600000)return warn('الصورة كبيرة — اختار صورة أصغر من ٦٠٠ ك.ب','الصورة');
  const rd=new FileReader();rd.onload=()=>{const s=store(),e=empOf(s,id);if(!e)return;
   e.photo=String(rd.result||'');AUD('edit','موظف',e.id,'تحديث الصورة الشخصية');
   save(s);render();toast('اتحدثت الصورة')};rd.readAsDataURL(f)};
 inp.click()};
function VHonor(){const s=store();
 const months=[...new Set((s.honor||[]).map(x=>x.month))].sort().reverse();
 const m=honorMonth||months[0]||MONTH();
 const list=honorOf(s,m);
 const emps=(s.employees||[]).filter(e=>!e.left&&e.active!==false);
 let h='<div class=mtop><h3>🏅 لوحة الشرف</h3>'
  +(canAct('empEdit')?'<button class=add onclick="honorAdd()">➕ إضافة مكرَّم</button>':'')
  +'<button class="add sm grey" onclick="honorPrint(\'A4\')">'+ICO.printer+' بوستر A4</button>'
  +'<button class="add sm grey" onclick="honorPrint(\'A3\')">🖼 بوستر A3</button>'
  +'<button class="add sm grey" onclick="honorShow()">📺 وضع العرض</button></div>';
 h+='<div class=filters><label style="display:flex;gap:8px;align-items:center">الشهر <input type=month value="'+esc(m)+'" onchange="honorSetMonth(this.value)"></label></div>';
 h+='<div class=cards><div class=card><small>مكرَّمين الشهر</small><b>'+list.length+'</b></div>'
  +'<div class=card><small>موظفين لهم صور</small><b>'+emps.filter(e=>empPhoto(e)).length+' / '+emps.length+'</b></div></div>';
 if(!list.length)h+='<p class=hint>لا يوجد مكرَّمون لهذا الشهر. اضغط «إضافة مكرَّم».</p>';
 else h+='<div class=cards>'+list.map(x=>{const e=empOf(s,x.emp)||{};
  return '<div class="card" style="text-align:center;cursor:pointer" onclick="go(\'empfile-'+x.emp+'\')">'
   +(empPhoto(e)?'<img src="'+empPhoto(e)+'" style="width:84px;height:84px;border-radius:50%;object-fit:cover;margin:0 auto 6px" alt="">'
     :'<div style="width:84px;height:84px;border-radius:50%;background:#e2e8f0;margin:0 auto 6px;display:flex;align-items:center;justify-content:center;font-size:28px">'+esc(String(e.name||'?').charAt(0))+'</div>')
   +'<b>'+esc(e.name||'')+'</b><small>'+esc(e.job||'')+'</small><small>'+esc(x.reason||'')+'</small>'
   +(canAct('empEdit')?'<div style="margin-top:4px"><button class="x" onclick="event.stopPropagation();honorDel('+x.id+')">✕</button></div>':'')+'</div>'}).join('')+'</div>';
 h+='<div class=sec><h3>سجل التكريم</h3>'
  +(months.length?'<table class=ptbl><tr><th>الشهر</th><th>عدد المكرَّمين</th><th></th></tr>'
   +months.map(mm=>'<tr><td>'+esc(mm)+'</td><td>'+honorOf(s,mm).length+'</td>'
    +'<td><button class="add sm grey" onclick="honorSetMonth(\''+mm+'\')">عرض</button></td></tr>').join('')+'</table>'
   :'<p class=hint>لا يوجد سجل بعد.</p>')+'</div>';
 return h}
let honorMonth='';
window.honorSetMonth=v=>{honorMonth=v;render()};
window.honorAdd=async()=>{const s=store();if(!canAct('empEdit'))return toast('غير مسموح');
 const emps=(s.employees||[]).filter(e=>!e.left&&e.active!==false);
 if(!emps.length)return warn('أضف موظفين أولًا','لوحة الشرف');
 const m=await prompt2('الشهر (سنة-شهر)',MONTH());if(m===null)return;
 const who=await promptSel('الموظف المكرَّم',emps.map(e=>e.name),emps[0].name);if(who===null)return;
 const e=emps.find(x=>x.name===who);if(!e)return;
 const why=await prompt2('سبب التكريم','');if(why===null)return;
 s.honor=s.honor||[];
 if(s.honor.some(x=>!x.deleted&&x.month===String(m)&&+x.emp===+e.id))return warn('الموظف ده مكرَّم في الشهر ده بالفعل','لوحة الشرف');
 s.honor.push({id:nid(s,'honor'),month:String(m).slice(0,7),emp:+e.id,reason:String(why||'').trim(),
  by:(curUser()||{}).name||'',at:NOWT()});
 AUD('add','لوحة الشرف',e.id,'تكريم '+e.name+' — '+String(m).slice(0,7));save(s);render();toast('اتضاف للتكريم')};
window.honorDel=async id=>{const s=store(),x=(s.honor||[]).find(y=>+y.id===+id);if(!x||!canAct('empEdit'))return;
 if(!(await ask('هيتشال من لوحة الشرف (مش بيتحذف من السجل الزمني).','إلغاء التكريم؟','شيله')))return;
 x.deleted=1;x.deletedBy=(curUser()||{}).name||'';
 AUD('del','لوحة الشرف',x.emp,'إلغاء تكريم');save(s);render();toast('اتشال')};
window.honorPrint=(size)=>{const s=store(),m=honorMonth||MONTH(),list=honorOf(s,m);
 if(!list.length)return warn('لا يوجد مكرَّمون في الشهر ده','الطباعة');
 const c=s.cfg||{};
 const cards=list.map(x=>{const e=empOf(s,x.emp)||{};
  return '<div style="border:3px solid #C9A227;border-radius:18px;padding:18px;margin:14px;text-align:center;page-break-inside:avoid">'
   +(empPhoto(e)?'<img src="'+empPhoto(e)+'" style="width:'+(size==='A3'?190:150)+'px;height:'+(size==='A3'?190:150)+'px;border-radius:50%;object-fit:cover;border:4px solid #C9A227" alt="">'
    :'<div style="width:'+(size==='A3'?190:150)+'px;height:'+(size==='A3'?190:150)+'px;border-radius:50%;background:#e2e8f0;margin:0 auto;display:flex;align-items:center;justify-content:center;font-size:60px">'+esc(String(e.name||'?').charAt(0))+'</div>')
   +'<div style="font-size:'+(size==='A3'?30:24)+'px;font-weight:800;margin-top:10px">'+esc(e.name||'')+'</div>'
   +'<div style="font-size:16px;color:#555">'+esc(e.job||'')+'</div>'
   +'<div style="margin-top:8px;font-size:15px">'+esc(x.reason||'')+'</div>'
   +'<div style="margin-top:8px;font-size:14px;color:#8a6d00">🏅 موظف الشهر — '+esc(m)+'</div></div>'}).join('');
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>لوحة الشرف</title><link rel=stylesheet href="style.css">'
  +(size==='A3'?'<style>@page{size:A3;margin:10mm}</style>':'')
  +'</head><body>'+PRINT.doc({title:'لوحة الشرف — '+m,sub:(c.name||''),body:cards})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
window.honorShow=()=>{const s=store(),m=honorMonth||MONTH(),list=honorOf(s,m);
 if(!list.length)return warn('لا يوجد مكرَّمون','وضع العرض');
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح النافذة','وضع العرض');
 const slides=list.map(x=>{const e=empOf(s,x.emp)||{};
  return '<div class="hs"><div style="display:none">'
   +(empPhoto(e)?'<img src="'+empPhoto(e)+'" style="width:320px;height:320px;border-radius:50%;object-fit:cover;border:6px solid #C9A227">':'')
   +'<div style="font-size:46px;font-weight:800;margin-top:18px">'+esc(e.name||'')+'</div>'
   +'<div style="font-size:24px;color:#666">'+esc(e.job||'')+'</div>'
   +'<div style="font-size:22px;margin-top:14px">'+esc(x.reason||'')+'</div>'
   +'<div style="font-size:20px;color:#8a6d00;margin-top:10px">🏅 موظف الشهر '+esc(m)+'</div></div></div>'}).join('');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>تكريم</title><style>'
  +'body{margin:0;background:#0b1220;color:#fff;font-family:Cairo,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh}'
  +'.hs{display:none;text-align:center}.hs.on{display:block}'
  +'</style></head><body>'+slides
  +'<scr'+'ipt>var i=0,els=document.querySelectorAll(".hs");function show(){els.forEach(function(e){e.classList.remove("on")});if(els[i])els[i].classList.add("on");i=(i+1)%Math.max(1,els.length)}show();setInterval(show,6000)</scr'+'ipt>'
  +'</body></html>');
 w.document.close()};

function VAtt(){const s=store(),t=TODAY(),m=MONTH(),c=attCfg(s);
 const emps=(s.employees||[]).filter(e=>!e.left);
 const rows=emps.map(e=>({e:e,d:attDay(s,e.id,t)}));
 const present=rows.filter(r=>r.d).length;
 const lateN=rows.filter(r=>r.d&&r.d.late>0).length;
 const un=attUnmatched(s);
 let h='<div class=mtop><h3>'+ICO.hr+' الحضور والانصراف</h3>'
  +(canAct('deptEdit')?'<button class="add sm grey" onclick="go(\'attset\')">⚙️ إعداد القنوات</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>حاضر اليوم</small><b>'+present+' / '+emps.length+'</b></div>'
  +'<div class=card><small>متأخر</small><b>'+lateN+'</b></div>'
  +'<div class=card><small>بصمات غير مطابقة</small><b>'+(un.bad.length+un.noPlan.length+un.open.length)+'</b></div>'
  +'<div class=card><small>الشهر</small><b>'+mname(m)+'</b></div></div>';
 h+='<div class=sec><h3>قنوات التسجيل</h3><div class=quick>'
  +'<button class="add qbtn2" onclick="go(\'attimp\')">📄 استيراد ملف'+(c.file?'':' (مقفول)')+'</button>'
  +'<button class="add qbtn2" onclick="go(\'attmobile\')">📱 بصمة موبايل'+(c.mobile||c.qr?'':' (مقفول)')+'</button>'
  +'<button class="add qbtn2" onclick="go(\'attdev\')">🖐 جهاز البصمة'+(c.device?'':' (غير مفعّل)')+'</button>'
  +'<button class="add qbtn2" onclick="go(\'attunmatched\')">⚠️ بصمات غير مطابقة</button></div></div>';
 h+='<div class=sec><h3>حضور اليوم — '+fdate(t)+'</h3>';
 h+=rows.length?'<table class=ptbl><tr><th>الموظف</th><th>الوردية</th><th>حضور</th><th>انصراف</th><th>بصمات</th><th>تأخير</th><th>إضافي</th><th>المصدر</th><th></th></tr>'
  +rows.map(r=>{const d=r.d;const lateM=d&&d.late>0?'<b style="color:#b45309">'+d.late+' د</b>':'—';
   const otM=d&&d.ot>0?'<b style="color:#15803d">'+d.ot+' د</b>':'—';
   return '<tr><td><b>'+esc(r.e.name)+'</b></td>'
   +'<td>'+(d&&d.plan?esc(d.plan)+'<br><small dir=ltr>'+esc(d.planFrom)+'-'+esc(d.planTo)+'</small>':'<small style="color:#94a3b8">بدون وردية</small>')+'</td>'
   +'<td dir=ltr>'+(d?esc(d.in):'—')+'</td><td dir=ltr>'+(d&&d.out?esc(d.out):'—')+'</td>'
   +'<td>'+(d?d.punches:'0')+'</td><td>'+lateM+'</td><td>'+otM+'</td>'
   +'<td><small>'+esc(d?ATT_SRC[d.src]||d.src:'—')+'</small></td>'
   +'<td>'+(canAct('attMark')?(d&&d.out?'':'<button class="add sm'+(d?' grey':'')+'" onclick="attPunchNow('+r.e.id+')">بصمة</button>'):'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا يوجد موظفين — أضف موظف.</p>';
 h+='</div><div class=sec><h3>ملخص الشهر — '+mname(m)+'</h3>';
 h+=emps.length?'<table class=ptbl><tr><th>الموظف</th><th>أيام حضور</th><th>إجمالي التأخير</th><th>إجمالي الإضافي</th><th>أيام بدون انصراف</th></tr>'
  +emps.map(e=>{const a=attMonth(s,e.id,m);
   return '<tr><td>'+esc(e.name)+'</td><td><b>'+a.days+'</b></td><td>'+a.lateH+' س ('+a.late+' د)</td>'
   +'<td>'+a.otH+' س ('+a.ot+' د)</td><td'+(a.open?' style="color:#b91c1c"':'')+'>'+a.open+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا يوجد موظفين.</p></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="printAtt()">'+ICO.printer+' طباعة A4</button></div>';
 return h}
window.attPunchNow=async id=>{const s=store(),t=TODAY();if(!canAct('attMark'))return toast('غير مسموح');
 const ps=attPunches(s,id,t);
 attPunchAdd(s,id,t,NOWT(),'manual',ps.length?'out':'in',true);
 attApply(s,id,t);save(s);render();toast(ps.length?'تم تسجيل الانصراف':'تم تسجيل الحضور')};
window.attSetToggle=async(k)=>{const s=store();if(!canAct('deptEdit'))return toast('غير مسموح');
 const c=attCfg(s);c[k]=c[k]?0:1;save(s);render();toast((c[k]?'اتفعّلت ':'اتقفلت ')+(ATT_SRC[k]||k))};
function VAttSet(){const s=store(),c=attCfg(s);
 const sw=(k,label,note)=>'<div class=invrow><span class=no>'+label+'</span><span class=m><small>'+note+'</small></span>'
  +'<button class="add sm'+(c[k]?'':' grey')+'" onclick="attSetToggle(\''+k+'\')">'+(c[k]?'مفعّل':'مقفول')+'</button></div>';
 let h='<div class=crumb><a href="#" onclick="go(\'att\');return false">← الحضور والانصراف</a></div>';
 h+='<div class=sec><h3>⚙️ قنوات تسجيل الحضور</h3>';
 h+=sw('device','جهاز بصمة على نفس الشبكة','سحب تلقائي — يفضل جاهز لحد ما نعرف موديل الجهاز');
 h+=sw('file','استيراد ملف Excel / CSV','معاينة قبل الحفظ + مطابقة برقم الموظف');
 h+=sw('mobile','حضور من الموبايل','الموظف يختار اسمه ويكتب رقمه السري');
 h+=sw('qr','كود الباب (QR)','كود يومي على باب القسم — الموظف يكتبه في الموبايل');
 h+='</div><form class=fcard onsubmit="attSetSave(event)"><h3>ضبط الحساب</h3>'
  +'<div class=inl><label class=fl>سماحية التأخير (دقيقة)<input name=grace type=number min=0 value="'+(+c.grace||0)+'"></label>'
  +'<label class=fl>أقل مدة إضافي (دقيقة)<input name=otGrace type=number min=0 value="'+(+c.otGrace||0)+'"></label></div>'
  +'<label>IP جهاز البصمة<input name=deviceIp dir=ltr value="'+esc(c.deviceIp||'')+'" placeholder="192.168.1.201"></label>'
  +'<label>بورت الجهاز<input name=devicePort type=number value="'+(+c.devicePort||4370)+'"></label>'
  +'<label>موديل الجهاز (لو معروف)<input name=devModel value="'+esc(c.devModel||'')+'" placeholder="ZKTeco K40 / 4370 ..."></label>'
  +'<div class=fbtns><button class=add>حفظ الإعدادات</button></div></form>';
 h+='<div class=sec><h3>كود الباب اليوم</h3><p style="font-size:28px;font-weight:800;letter-spacing:6px;direction:ltr">'+attDoorCode(s)+'</p>'
  +'<p class=hint>الكود بيتغير كل يوم تلقائيًا. اطبعه وعلّقه على باب القسم.</p>'
  +'<button class="add sm" onclick="attDoorPrint()">'+ICO.printer+' طباعة ورقة الباب A4</button></div>';
 return h}
window.attSetSave=ev=>{ev.preventDefault();if(!canAct('deptEdit'))return toast('غير مسموح');
 const s=store(),c=attCfg(s),f=Object.fromEntries(new FormData(ev.target));
 c.grace=Math.max(0,+f.grace||0);c.otGrace=Math.max(0,+f.otGrace||0);
 c.deviceIp=String(f.deviceIp||'').trim();c.devicePort=+f.devicePort||4370;c.devModel=String(f.devModel||'').trim();
 save(s);go('att');toast('اتحفظت الإعدادات')};
window.attDoorPrint=()=>{const s=store(),w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 const body='<div style="text-align:center;padding:40px 0"><div style="font-size:22px;margin-bottom:10px">كود حضور اليوم</div>'
  +'<div style="font-size:64px;font-weight:800;letter-spacing:12px;direction:ltr">'+attDoorCode(s)+'</div>'
  +'<div style="margin-top:16px">'+fdate(TODAY())+'</div>'
  +'<div style="margin-top:28px;font-size:16px">افتح البرنامج من الموبايل ← الحضور والانصراف ← بصمة موبايل ← اكتب الكود</div></div>';
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>كود الباب</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'كود حضور اليوم',sub:'باب القسم',body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};
function VAttImp(){const s=store(),c=attCfg(s);
 let h='<div class=crumb><a href="#" onclick="go(\'att\');return false">← الحضور والانصراف</a></div>';
 h+='<div class=sec><h3>📄 استيراد حضور من ملف (أي جهاز بصمة)</h3>';
 if(!c.file)h+='<div class=warnbox>قناة الملف مقفولة من الإعدادات.</div>';
 h+='<p class=hint>الملف CSV أو نص بسيط، سطر لكل موظف في اليوم، وفيه ٤ أعمدة: <b>التاريخ · كود الموظف · وقت الحضور · وقت الانصراف</b>. أي أعمدة زيادة بتتجاهل. التاريخ: 2026-12-14 أو 14/12/2026. الوقت: 08:30 أو 0830.</p>';
 h+='<div class=fcard><label>اختيار ملف<input type=file accept=".csv,.txt,.tsv" onchange="attDayFile(event)"></label>'
  +'<label>أو الصق البيانات هنا<textarea id=attTxt2 rows=5 placeholder="2026-12-14,101,08:12,16:05&#10;2026-12-15,102,08:30,16:00"></textarea></label>'
  +'<div class=fbtns"><button class="add sm" onclick="attDayText()">معاينة</button>'
  +'<button class="add sm grey" onclick="attCsvTemplate()">⬇ قالب CSV فاضي</button></div></div>';
 if(ATTDAY){const st=ATTDAY.stats;
  h+='<div class=sec><h3>معاينة — '+esc(ATTDAY.name||'')+'</h3>'
   +'<div class=cards><div class=card><small>سطور الملف</small><b>'+st.total+'</b></div>'
   +'<div class=card><small>صالح</small><b style="color:#0f7b4f">'+st.valid+'</b></div>'
   +'<div class=card><small>مكرر (هيتخطى)</small><b>'+st.dup+'</b></div>'
   +'<div class=card><small>كود مش موجود</small><b class="'+(st.unknown?'over':'')+'">'+st.unknown+'</b></div>'
   +'<div class=card><small>غير صالح</small><b class="'+(st.bad?'over':'')+'">'+st.bad+'</b></div></div>';
  if(ATTDAY.errs&&ATTDAY.errs.length)h+='<div class=warnbox>'+ATTDAY.errs.map(esc).join('<br>')+'</div>';
  h+='<table class=ptbl><tr><th>سطر</th><th>التاريخ</th><th>الكود</th><th>الموظف</th><th>حضور</th><th>انصراف</th><th>الحالة</th></tr>'
   +ATTDAY.rows.slice(0,300).map(r=>'<tr><td>'+r.line+'</td><td dir=ltr>'+esc(r.date||'—')+'</td><td dir=ltr>'+esc(r.code)+'</td>'
    +'<td>'+(r.name?esc(r.name):'<span style="color:#b91c1c">كود مش موجود</span>')+'</td>'
    +'<td dir=ltr>'+esc(r.inT||'—')+'</td><td dir=ltr>'+esc(r.outT||'—')+'</td>'
    +'<td>'+(r.st==='ok'?'<span style="color:#15803d">جاهز</span>':r.st==='dup'?'<span class=hint>مكرر</span>':'<span style="color:#b91c1c">هيتجاهل</span>')+'</td></tr>').join('')+'</table>'
   +'<div class=fbtns"><button class=add onclick="attDaySave()">حفظ الحضور</button> <button class="add grey" onclick="attDayClear()">إلغاء</button></div></div>'}
 return h}
function VAttMobile(){const s=store(),c=attCfg(s),emps=(s.employees||[]).filter(e=>!e.left);
 let h='<div class=crumb><a href="#" onclick="go(\'att\');return false">← الحضور والانصراف</a></div>';
 h+='<div class=sec><h3>📱 بصمة من الموبايل</h3>';
 if(!c.mobile&&!c.qr)return h+'<div class=warnbox>قناة الموبايل مقفولة من الإعدادات.</div></div>';
 h+='<p class=hint>اختر اسمك، واكتب رقمك السري'+(c.qr?'، واكتب كود الباب الذي على باب القسم':'')+'، واضغط «بصمة». أول بصمة في اليوم = حضور، وآخر بصمة = انصراف.</p>';
 h+='<form class=fcard onsubmit="attMobilePunch(event)">'
  +'<label>الموظف<select name=emp required><option value="">— اختار —</option>'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select></label>'
  +'<label>الرقم السري (٤ أرقام)<input name=pin type=password inputmode=numeric maxlength=8 autocomplete=off></label>'
  +(c.qr?'<label>كود الباب<input name=door inputmode=numeric maxlength=6 placeholder="'+attDoorCode(s)+'"></label>':'')
  +'<div class=fbtns><button class=add>بصمة</button></div></form>';
 const t=TODAY();
 h+='<div class=sec><h3>بصمات النهاردة</h3>';
 const rows=emps.map(e=>({e:e,ps:attPunches(s,e.id,t)})).filter(r=>r.ps.length);
 h+=rows.length?'<table class=ptbl><tr><th>الموظف</th><th>البصمات</th></tr>'
  +rows.map(r=>'<tr><td>'+esc(r.e.name)+'</td><td dir=ltr>'+r.ps.map(p=>esc(p.time)).join(' · ')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد بصمات اليوم.</p>';
 return h+'</div>'}
window.attMobilePunch=async ev=>{ev.preventDefault();const s=store(),c=attCfg(s),f=Object.fromEntries(new FormData(ev.target));
 const emp=+f.emp;if(!emp)return toast('اختار الموظف');
 const e=(s.employees||[]).find(x=>+x.id===emp);if(!e)return toast('الموظف غير موجود');
 if(e.attPin&&String(f.pin||'')!==String(e.attPin))return toast('الرقم السري غلط');
 if(c.qr&&String(f.door||'').trim()!==attDoorCode(s))return toast('كود الباب غلط');
 const t=TODAY(),ps=attPunches(s,emp,t);
 attPunchAdd(s,emp,t,NOWT(),c.qr?'qr':'mobile',ps.length?'out':'in',true);
 attApply(s,emp,t);save(s);render();toast(ps.length?'تم تسجيل الانصراف '+NOWT():'تم تسجيل الحضور '+NOWT())};
function VAttDev(){const s=store(),c=attCfg(s);
 let h='<div class=crumb><a href="#" onclick="go(\'att\');return false">← الحضور والانصراف</a></div>';
 h+='<div class=sec><h3>🖐 جهاز البصمة على الشبكة</h3>';
 h+='<div class=warnbox><b>السحب المباشر من جهاز البصمة غير مفعّل.</b><br>'
  +'البصمات بتتسحب حاليًا من <b>ملف مستورد</b> أو من <b>الموبايل</b> — وده اللي شغال فعليًا. الاتصال المباشر بالجهاز محتاج موديل الجهاز وبروتوكوله، ولسه مش متفعّل.</div>';
 h+=c.device?'<p class=hint>خيار الجهاز مسجّل كـ«مفعّل» في الإعدادات، بس السحب التلقائي نفسه لسه مش مبني.</p>':'<p class=hint>خيار الجهاز في الإعدادات مقفول.</p>';
 h+='<p class=hint>السحب التلقائي يحتاج معرفة موديل الجهاز (ZKTeco 4370 أو غيره) لضبط بروتوكول الاتصال. الجاهز الآن: مكان الإعدادات، واختبار الاتصال بالشبكة، وقواعد التحويل والربط بالورديات — وكلها تعمل على البصمات الواردة من الملف أو الموبايل حتى يُحدد الجهاز.</p>';
 h+='<div class=cards><div class=card><small>IP</small><b dir=ltr>'+(c.deviceIp?esc(c.deviceIp):'—')+'</b></div>'
  +'<div class=card><small>البورت</small><b dir=ltr>'+(+c.devicePort||4370)+'</b></div>'
  +'<div class=card><small>الموديل</small><b>'+(c.devModel?esc(c.devModel):'غير محدد')+'</b></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="attDevTest()">اختبار الاتصال</button> <button class="add sm grey" onclick="go(\'attset\')">تعديل الإعدادات</button></div>';
 h+='<div id=attDevOut></div></div>';
 return h}
window.attDevTest=async()=>{const s=store(),c=attCfg(s),box=document.getElementById('attDevOut');
 if(!c.deviceIp)return warn('اكتب IP الجهاز في الإعدادات الأول','جهاز البصمة');
 if(box)box.innerHTML='<p class=hint>بيحاول يوصل…</p>';
 const url='http://'+c.deviceIp+':'+(+c.devicePort||4370)+'/iclock/cdata?SN=test&options=all';
 let msg='';
 try{const ctl=new AbortController();const tm=setTimeout(()=>ctl.abort(),6000);
  await fetch(url,{mode:'no-cors',signal:ctl.signal});clearTimeout(tm);
  msg='<div class=warnbox style="background:#ecfdf5">وصلنا للشبكة على '+esc(c.deviceIp)+':'+(+c.devicePort||4370)+'. السحب التلقائي هيتظبط لما نحدد الموديل.</div>'}
 catch(err){msg='<div class=warnbox>تعذّر الاتصال بـ '+esc(c.deviceIp)+': '+(+c.devicePort||4370)+' — راجع إن الجهاز على نفس الشبكة والكابل.</div>'}
 if(box)box.innerHTML=msg};
function VAttUnmatched(){const s=store(),un=attUnmatched(s);
 let h='<div class=crumb><a href="#" onclick="go(\'att\');return false">← الحضور والانصراف</a></div>';
 h+='<div class=sec><h3>⚠️ بصمات غير مطابقة</h3>';
 h+='<p class=hint>بصمات لا يمكن ربطها بموظف، أو موظف بصم وليس له وردية مخططة، أو موظف سجل حضورًا بدون انصراف.</p>';
 h+='<div class=cards><div class=card><small>رقم غير معروف</small><b>'+un.bad.length+'</b></div>'
  +'<div class=card><small>بدون وردية</small><b>'+un.noPlan.length+'</b></div>'
  +'<div class=card><small>بدون انصراف</small><b>'+un.open.length+'</b></div></div>';
 const tbl=(title,rows,fmt)=>'<div class=sec><h3>'+title+'</h3>'+(rows.length?'<table class=ptbl><tr><th>الموظف / الكود</th><th>التاريخ</th><th>الوقت</th><th>المصدر</th></tr>'
  +rows.slice(0,100).map(fmt).join('')+'</table>':'<p class=hint>لا يوجد.</p>')+'</div>';
 h+=tbl('أرقام غير معروفة في الموظفين',un.bad,p=>'<tr><td dir=ltr>'+esc(p.emp)+'</td><td>'+fdate(p.date)+'</td><td dir=ltr>'+esc(p.time)+'</td><td>'+esc(ATT_SRC[p.src]||p.src||'')+'</td></tr>');
 h+=tbl('بصمات بدون وردية مخططة',un.noPlan,p=>{const e=(s.employees||[]).find(x=>+x.id===+p.emp)||{};
  return '<tr><td>'+esc(e.name||'—')+'</td><td>'+fdate(p.date)+'</td><td dir=ltr>'+esc(p.time)+'</td><td>'+esc(ATT_SRC[p.src]||p.src||'')+'</td></tr>'});
 h+=tbl('دخلوا ومخرجوش',un.open,a=>{const e=(s.employees||[]).find(x=>+x.id===+a.emp)||{};
  return '<tr><td>'+esc(e.name||'—')+'</td><td>'+fdate(a.date)+'</td><td dir=ltr>'+esc(a.in||'')+'</td><td>'+esc(ATT_SRC[a.src]||'')+'</td></tr>'});
 return h+'</div>'}
window.printAtt=()=>{const s=store(),t=TODAY(),today=(s.att||[]).filter(a=>a.date===t);
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 const body='<table class="inv-tbl"><thead><tr><th>الموظف</th><th>حضور</th><th>انصراف</th><th>الحالة</th></tr></thead><tbody>'
  +today.map(a=>{const e=(s.employees||[]).find(x=>+x.id===+a.emp)||{};
   return '<tr><td>'+esc(e.name||'—')+'</td><td>'+esc(a.in||'—')+'</td><td>'+esc(a.out||'—')+'</td><td>'+(a.status==='present'?'حاضر':esc(a.status||''))+'</td></tr>'}).join('')+'</tbody></table>';
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>الحضور والانصراف</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'الحضور والانصراف — '+fdate(t),body:body})+'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};

/* 0.36.103: وصف قصير لكل شاشة يظهر في كروت القسم */
const SCREEN_DESC={patients:'ملفات المرضى والبحث والتحميل',queue:'طابور العيادات والمواعيد',inpatient:'التنويم والأسرّة والإخلاء',board:'خريطة الغرف وحالتها',nursing:'التمريض والعلامات الحيوية',er:'استقبال الطوارئ',or:'جدول العمليات',orders:'طلبات المعمل والأشعة',lab:'الفحوصات والنتائج',incubators:'الحضانات',morgue:'المشرحة',meals:'المطبخ والوجبات',units:'الهيكل التنظيمي',hr:'ملفات الموظفين',honor:'لوحة الشرف',att:'الحضور والانصراف',shifts:'الورديات',empdocs:'مستندات الموظفين',ins:'التأمينات الاجتماعية',leaves:'الإجازات',ot:'الوقت الإضافي',pen:'الجزاءات والمكافآت',payroll:'كشف المرتبات',invoices:'الفواتير والتحصيل',insurance:'الشركات والتأمين',claims:'المطالبات',banks:'الخزينة والبنوك',petty:'العهد النثرية',custody:'عهد الموظفين',accounts:'شجرة الحسابات والدفتر',ct:'العضويات والعقود',mkt:'التسويق والافتتاح',stock:'المخزون والأصناف',stkloc:'أماكن التخزين',pharmacy:'الصيدلية والروشتات',materials:'المشتريات وأوامر الشراء',assets:'الأصول والإهلاك',maintenance:'الصيانة والأجهزة',calibration:'معايرة الأجهزة',ambulance:'الإسعاف',quality:'مؤشرات الجودة والملاحظات',infection:'ترصد العدوى',reports:'التقارير',kpi:'مؤشرات التشغيل',settings:'إعدادات البرنامج',devset:'GAMA SOLUTIONS'};
function emptyBox(icon,title,hint){return '<div class=empty><div class=eic>'+icon+'</div><b>'+esc(title)+'</b>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</div>'}
function VGroup(k){
 const g=GROUPS.find(x=>x.k===k); if(!g)return '<div class=panel><p class=hint>القسم غير موجود.</p></div>';
 const items=g.items.filter(x=>canPage(x));
 let h='<div class=setbar><button class="add sm grey" onclick="go(\'today\')">‹ الرئيسية</button><span class=setcrumb>'+esc(g.t)+'</span></div>';
 h+='<div class=seccards>'+items.map(x=>'<button class=seccard onclick="go(\''+x+'\')"><span class=sci>'+icOf(x)+'</span>'
  +'<span class=sct><span class=scl>'+esc(TABS[x]||x)+'</span>'+(SCREEN_DESC[x]?'<span class=scd>'+esc(SCREEN_DESC[x])+'</span>':'')+'</span></button>').join('')+'</div>';
 if(!items.length)h+=emptyBox('🔒','مفيش شاشات متاحة لك في القسم ده','كلم مدير المستشفى لو محتاج صلاحية.');
 else h+='<div class=panel style="margin-top:16px"><b>'+esc(g.t)+'</b><p class=hint style="margin:6px 0 0">'+esc(g.d||'')+' — الشاشات اللي فوق بتفتح حسب صلاحيتك. أي شاشة ناقصة عندك، مدير المستشفى هو اللي يفتحها.</p></div>';
 return h;
}
let route='today',lastRoute=null;
function pageOf(r){if(!r)return 'today';
 if(r.indexOf('g-')===0)return 'today';
 if(r==='user-new'||r.startsWith('user-'))return 'settings';
 if(r==='today')return 'today';
 if(r==='incidents'||r.startsWith('incident-'))return 'incidents';
 if(r==='patients'||r==='patient-new'||r.startsWith('patient-')||r.startsWith('patacc-')||r.startsWith('chg-new-')||r.startsWith('med-')||r.startsWith('band-'))return 'patients';
 if(r==='queue'||r.startsWith('appt-'))return 'queue';
 if(r==='inpatient'||r==='adm-new'||r.startsWith('adm-'))return 'inpatient';
 if(r==='nursing'||r==='rep-ward'||r.startsWith('care-'))return 'nursing';
 if(r==='pharmacy'||r==='rep-pharm'||r==='pharmret'||r.startsWith('pharmret-')||r.startsWith('rxnew-')||r.startsWith('rx-'))return 'pharmacy';
 if(r==='leaves'||r==='ot'||r==='pen'||r==='units'||r==='empdocs'||r==='ins')return r;
 if(r==='attdev'||r==='attset')return r;
 if(r==='shiftgrid'||r==='shiftswap')return r;
 if(r==='er'||r==='er-new'||r.startsWith('er-'))return 'er';
 if(r==='or'||r==='or-new'||r.startsWith('or-'))return 'or';
 if(r==='orders'||r==='order-new'||r.startsWith('order-'))return 'orders';
 if(r==='materials'||r==='po-new'||r.startsWith('po-')||r==='issue-new'||r.startsWith('sup-')||r.startsWith('supstmt-')||r.startsWith('pv-')||r==='sup-pays'||r.startsWith('sup-pays-')||r==='rfq-new'||r.startsWith('rfq-')||r==='preqs'||r==='preq-new'||r.startsWith('preq-'))return 'materials';
 if(r==='insurance'||r.startsWith('stmt-'))return 'insurance';
 if(r==='claims'||r==='claim-new'||r==='rep-claims'||r.startsWith('claim-'))return 'claims';
 if(r.startsWith('res-'))return 'orders';
 if(r.startsWith('tl-'))return 'patients';
 if(r==='hr'||r==='emp-new'||r.startsWith('emp-'))return 'hr';
 if(r==='payroll'||r.startsWith('pay-')||r.startsWith('slip-'))return 'payroll';
 if(r==='board')return 'board';
 if(r==='auths')return 'insurance';
 if(r==='bank-log')return 'banks';
 if(r==='books-check')return 'accounts';
 if(r==='accounts'||r.startsWith('acc-'))return 'accounts';
 if(r==='lab-tests')return 'settings';
 if(r==='lab'||r.startsWith('lab-')||r.startsWith('labres-')||r==='labcrit'||r==='rep-lab')return 'lab';
 if(r==='invoices'||r==='inv-new'||r.startsWith('inv-'))return 'invoices';
 if(r==='stock'||r==='item-new'||r.startsWith('item-')||r==='dispense'||r==='stocktake'||r==='count-new'||r.startsWith('count-')||r==='custody'||r==='custody-new'||r.startsWith('custody-'))return 'stock';
 if(r==='chat'||r.startsWith('chat')||r==='instrs'||r.startsWith('instr'))return 'chat';
 if(r==='reports'||r.startsWith('rep-')||r.startsWith('close-'))return 'reports';
 if(r==='svc-print'||r==='perms'||r==='perms-print')return 'settings';
 /* 0.36.86: أي شاشة معروفة باسمها تتعلّم على مجموعتها الصح مش على «الإعدادات» */
 if(r.startsWith('prepay-'))return 'patients';
 if(r==='inspay')return 'ins';
 if(r==='apprq')return 'banks';
 if(r.startsWith('q-'))return 'quality';
 if(typeof TABS!=='undefined'&&TABS[r])return r;
 if(typeof REGS!=='undefined'&&REGS[r])return r;
 return 'settings'}
function homePage(){const p=PAGE_DEF.find(([k])=>canPage(k));return p?p[0]:'today'}
let nhPop=0;
function nhHash(){try{return decodeURIComponent(String(location.hash||'').replace(/^#/,''))}catch(e){return ''}}
function nhPush(r){try{const hh='#'+encodeURIComponent(r);if(location.hash!==hh)history.pushState({nh:r},'',hh)}catch(e){}}
function nhOvOpen(){try{if(document.querySelector('.swal2-container'))return 'swal'}catch(e){}
 return document.body.classList.contains('drawer-open')?'drawer':''}
function nhCloseOv(){try{if(document.querySelector('.swal2-container')&&window.Swal&&Swal.close){Swal.close();return}}catch(e){}
 try{if(window.drClose)drClose()}catch(e){}}
function go(r){if(!canPage(pageOf(r))){toast('غير مسموح لك بالصفحة دي');r=homePage()}route=r;
 try{if(r==='today'||r.indexOf('g-')===0||TABS[r])localStorage.setItem('nahhas.route',r)}catch(e){}
 if(!nhPop)nhPush(r);render();window.scrollTo(0,0)}
window.addEventListener('popstate',function(ev){
 if(!curUser())return;
 if(nhOvOpen()){nhCloseOv();nhPush(route);return}
 let r=(ev.state&&ev.state.nh)||nhHash()||homePage();
 if(!canPage(pageOf(r)))r=homePage();
 nhPop=1;try{go(r)}catch(e){try{route=r;render()}catch(e2){}}finally{nhPop=0}});
let AUD_LASTVIEW='';
function audLogView(){
 try{
  if(AUD_LASTVIEW===route)return;AUD_LASTVIEW=route;
  const m=route.match(/^(patient|inv|empfile|emp|care|adm|rx|lab|ord|po|q|ct|slip|pay|incident|med|band|tl|patacc)-(.+)$/);
  if(!m)return;
  const kind={patient:'ملف مريض',inv:'فاتورة',empfile:'ملف موظف',emp:'ملف موظف',care:'ملف رعاية',adm:'تنويم',rx:'روشتة',lab:'طلب معمل',ord:'طلب',po:'أمر شراء',q:'سجل جودة',ct:'عضوية',slip:'قسيمة راتب',pay:'كشف رواتب',incident:'حادث',med:'ملف طبي',band:'سوار',tl:'حركة مريض',patacc:'حساب مريض'}[m[1]]||'سجل';
  let nm='';
  try{const _s=store();
   if(m[1]==='patient')nm=(pat(_s,m[2])||{}).name||'';
   else if(m[1]==='inv'){const v=(_s.invoices||[]).find(x=>+x.id===+m[2]);nm=v?((pat(_s,v.patient)||{}).name||''):''}
   else if(m[1]==='emp'||m[1]==='empfile')nm=(empOf(_s,m[2])||{}).name||'';
  }catch(e){}
  const _isId=/^\d+$/.test(String(m[2]));
  AUD('view',kind,_isId?m[2]:0,'فتح '+kind+(_isId?' #'+m[2]:'')+(nm?' — '+nm:''));
  save(store());
 }catch(e){}}
function render(){applyUI();
 try{sessionStorage.removeItem('nh.rl')}catch(e){}
 try{const hh='#'+encodeURIComponent(route);if(!nhPop&&location.hash!==hh)history.replaceState({nh:route},'',hh)}catch(e){}
 const u=curUser();if(!u)return;
 brandMode(u.role==='dev');
 if(ACT_TMR&&route!=='activity'){try{clearInterval(ACT_TMR)}catch(e){}ACT_TMR=null}
 audLogView();
 /* 0.36.29: شريط أحمر ظاهر لو فيه أي قيد مرفوض */
 try{const _lnow=Date.now();
  const _sig=(function(){try{const z=store();return [ (z.jrnl||[]).length,(z.invoices||[]).length,(z.pays||[]).length,(z.expenses||[]).length,(z.moves||[]).length,(z.counts||[]).length,(z.pettyTx||[]).length ].join(':')}catch(e){return 'x'}})();
  if(!window.__ledchk||window.__ledsig!==_sig||_lnow-window.__ledchk>30000){window.__ledchk=_lnow;window.__ledsig=_sig;try{ledger(store())}catch(e){}}
  let lb=document.getElementById('nh-ledbad');
  if(!lb){lb=document.createElement('div');lb.id='nh-ledbad';document.body.appendChild(lb)}
  if((NHLEDGER_BAD||[]).length){lb.innerHTML='<div class="panel" style="border-color:#c00;background:#fff5f5;margin:6px"><b style="color:#c00">تنبيه محاسبي: '
   +NHLEDGER_BAD.length+' قيد مرفوض ومش داخل الدفتر.</b> <a href="#" onclick="go(\'books-check\');return false">اعرض التفاصيل في فحص الدفاتر</a></div>'}
  else lb.innerHTML=''}catch(e){}
 /* 0.36.5: زر دليل الشاشة */
 try{let gb=document.getElementById('gdbtn');if(!gb){gb=document.createElement('div');gb.id='gdbtn';document.body.appendChild(gb)}
  gb.innerHTML=guideBtn()}catch(e){}
 const nav=document.getElementById('nav'),hb=document.querySelector('.hbtns');
 if(hb)hb.innerHTML='<span class=hsearch><input id=hq placeholder="🔍 بحث مريض" autocomplete=off oninput="hqSet(this.value)"><div id=hqr class=hqres></div></span>'
  +'<span class=who title="'+esc(u.name||u.u)+'">'
  +'<span class=whoic>'+ICO.users+'</span>'
  +'<span class=whon>'+esc(u.name||u.u)+'</span>'
  +'<b class=whorole>'+esc(u.role==='dev'?GAMA_NAME:(u.role==='admin'?'مدير النظام':((ROLES[u.role]&&ROLES[u.role].label)||u.role||'')))+'</b></span>'
  +'<button class="bell" onclick="quickBackup()" title="نسخة احتياطية على جهازك">💾</button>'
  +'<button class="bell hblog" onclick="logout()" title="خروج / تبديل مستخدم">'+ICO.out+'</button>';
 if(u.role==='dev'&&hb){const _w=hb.querySelector('.who');if(_w)_w.style.display='none'}   /* 0.36.94: صفحة المطور من غير كارت المستخدم */
 if(!canPage(pageOf(route)))route=homePage();
 {const _isG=String(route).indexOf('g-')===0;const _pg=pageOf(route);
 const _grp=_isG?GROUPS.find(g=>g.k===String(route).slice(2)):groupOf(_pg);
 nav.innerHTML=(canPage('devset')?'<button class="'+((!_isG&&_pg==='devset')?'on':'')+'" onclick="go(\'devset\')">GAMA</button>':'')+(canPage('today')?'<button class="'+((!_isG&&_pg==='today')?'on':'')+'" onclick="go(\'today\')">الرئيسية</button>':'')
  +groupsOn().map(x=>'<button class="'+((x.g===_grp||(!_isG&&x.items.indexOf(_pg)>=0))?'on':'')+'" onclick="go(\'g-'+x.g.k+'\')">'+esc(x.g.t)+'</button>').join('')
  +(canPage('settings')?'<button class="'+(_pg==='settings'?'on':'')+'" onclick="go(\'settings\')">الإعدادات</button>':'');}
 /* 0.12.0: دراور + شريط سفلي للموبايل */
 const _mn=document.querySelector('.mnu');if(_mn)_mn.innerHTML=ICO.menu;
 const _dr=document.getElementById('drawer');
 if(_dr){const _rl=(u.role==='dev'?GAMA_NAME:(u.role==='admin'?'مدير النظام':((ROLES[u.role]&&ROLES[u.role].label)||u.role||'')));
  _dr.innerHTML='<div class=dr-top><img src="'+(u.role==='dev'?'img/gama-icon.svg':'img/icon-192.png')+'" alt="" class=dr-logo><div class=dr-id><b>'+(u.role==='dev'?GAMA_NAME:'مستشفى النحاس التخصصي')+'</b><div class=dr-sub>'+esc(u.role==='dev'?'إعدادات النظام':_rl)+' · v'+APP_VER+'</div></div>'
  +'<button class="dr-x" onclick="drClose()">'+ICO.close+'</button></div>'
  +'<div class=dr-me>'+esc(u.name||u.u)+'</div>'
  +'<div class=dr-list>'+(canPage('devset')?'<button class="dr-item '+(pageOf(route)==='devset'?'on':'')+'" onclick="drGo(\'devset\')"><span>GAMA SOLUTIONS</span></button>':'')+(canPage('today')?'<button class="dr-item '+(pageOf(route)==='today'?'on':'')+'" onclick="drGo(\'today\')">'+ICO.home+'<span>الرئيسية</span></button>':'')
  +groupsOn().map(x=>'<button class="dr-item '+(x.items.indexOf(pageOf(route))>=0?'on':'')+'" onclick="drGo(\'g-'+x.g.k+'\')">'+ICO[x.g.ic]+'<span>'+esc(x.g.t)+'</span></button>'
    +'<div class=dr-subitems>'+x.items.map(k=>'<button class="dr-sub '+(pageOf(route)===k?'on':'')+'" onclick="drGo(\''+k+'\')"><span>'+esc(TABS[k]||k)+'</span></button>').join('')+'</div>').join('')
  +(canPage('settings')?'<button class="dr-item '+(pageOf(route)==='settings'?'on':'')+'" onclick="drGo(\'settings\')">'+ICO.gear+'<span>الإعدادات</span></button>':'')+'</div>'
  +'<button class="dr-item" onclick="drClose();quickBackup()"><span>💾 نسخة احتياطية على جهازي</span></button>'
  +'<button class="dr-item dr-out" onclick="logout()">'+ICO.out+'<span>خروج / تبديل مستخدم</span></button>';}
 try{renderTick()}catch(e){}
 const _bn=document.getElementById('bnav');
 if(_bn){const items=[['today','الرئيسية'],['patients','المرضى'],['queue','العيادات'],['invoices','الفواتير']].filter(([k])=>canPage(k)).concat([['more','المزيد']]);
  const _bt=['today','patients','queue','invoices'];
 const _rt=String(route||'today');
 const _bpg=_rt.indexOf('g-')===0?'__grp':pageOf(_rt);
 _bn.innerHTML=items.map(([k,l])=>{
   const on=(k==='more')?(_bt.indexOf(_bpg)<0):(_bpg===k);
   const act=k==='more'?'drOpen()':('go(\''+k+'\')');
   return '<button class="'+(on?'on':'')+'" onclick="'+act+'">'+icOf(k)+'<span>'+l+'</span></button>'}).join('')}
 const onb=nav.querySelector('button.on');if(onb&&nav.scrollWidth>nav.clientWidth+4){
  try{const nr=nav.getBoundingClientRect(),br=onb.getBoundingClientRect();
   if(br.left<nr.left||br.right>nr.right){const d=(br.left-nr.left)-(nr.width-br.width)/2;const mx=Math.max(0,nav.scrollWidth-nav.clientWidth);nav.scrollLeft=Math.max(-mx,Math.min(0,(nav.scrollLeft||0)+d))}
  }catch(e){}try{if(document.documentElement.scrollLeft||document.body.scrollLeft||window.scrollX)window.scrollTo(0,window.scrollY)}catch(e){}}
 const V={today:VToday,patients:VPatients,queue:VQueue,inpatient:VInpatient,er:VER,or:VOR,orders:VOrders,materials:VMaterials,insurance:VInsurance,hr:VHr,payroll:VPayroll,invoices:VInvoices,stock:VStock,reports:VReports,settings:VSettings};
 let h;
 if(REGS[route]&&route!=='quality')h=VReg(route);
 else if(route==='quality')h=VQuality();
 else if(route==='kpi')h=VKpi();
 else if(route==='petty')h=VPetty();
 else if(route.startsWith('pty-'))h=VPettyOne(+route.slice(4));

 else if(route.startsWith('q-'))h=VQualityRec(+route.slice(2));
 else if(route==='board')h=VBoard();
 else if(route==='banks')h=VBank();
 else if(route==='bank-log')h=VBankLog();
 else if(route==='att')h=VAtt();
 else if(route==='attimp')h=VAttImp();
 else if(route==='attmobile')h=VAttMobile();
 else if(route==='attdev')h=VAttDev();
 else if(route==='attset')h=VAttSet();
 else if(route==='attunmatched')h=VAttUnmatched();
 else if(route==='shifts')h=VShifts();
 else if(route==='shiftgrid')h=VShiftGrid();
 else if(route==='shiftswap')h=VShiftSwap();
 else if(route.indexOf('g-')===0)h=VGroup(route.slice(2));
 else if(route==='user-new')h=VUser('new');
 else if(route.startsWith('user-'))h=VUser(decodeURIComponent(route.slice(5)));
 else if(route.startsWith('settings-'))h=VSettingsSection(decodeURIComponent(route.slice(9)));
 else if(route==='incidents')h=VIncidents();
 else if(route.startsWith('incident-'))h=VIncident(+route.slice(9));
 else if(route.startsWith('band-'))h=VBand(+route.slice(5));
 else if(route.startsWith('med-'))h=VMedFile(+route.slice(4));
 else if(route.startsWith('chg-new-'))h=VChgForm(+route.slice(8));
 else if(route.startsWith('patacc-'))h=VPatAcc(+route.slice(7));
 else if(route.startsWith('prepay-new-'))h=VPrepayForm(+route.slice(11));
 else if(route.startsWith('prepay-'))h=VPrepay(+route.slice(7));
 else if(route==='patient-new')h=VPatient(0);
 else if(route.startsWith('patient-'))h=VPatient(+route.slice(8));
 else if(route==='inv-new')h=VInvNew();
 else if(route.startsWith('inv-'))h=VInv(+route.slice(4));
 else if(route==='item-new')h=VItem(0);
 else if(route.startsWith('item-'))h=VItem(+route.slice(5));
 else if(route==='dispense')h=VDispense();
 else if(route==='expiring')h=VExpiring();
 else if(route==='writeoff')h=VWriteOff();
 else if(route==='stocktake')h=VCounts();
 else if(route==='count-new')h=VCountNew();
 else if(route.startsWith('count-'))h=VCount(+route.slice(6));
 else if(route==='custody')h=VCustody();
 else if(route==='custody-new')h=VCustodyNew();
 else if(route.startsWith('custody-'))h=VCustodyOne(+route.slice(8));
 else if(route==='chat')h=VChats();
 else if(route==='chat-me')h=VChatPickMe(store());
 else if(route==='chat-new')h=VChatNew();
 else if(route==='chatg-new')h=VChatGroupForm();
 else if(route.startsWith('chat-'))h=VChat(decodeURIComponent(route.slice(5)));
 else if(route==='instrs')h=VInstrs();
 else if(route==='instr-new')h=VInstrForm();
 else if(route.startsWith('instr-'))h=VInstr(+route.slice(6));
 else if(route==='pharmacy')h=VPharmacy();
 else if(route==='rep-pharm')h=VRepPharm();
 else if(route==='pharmret')h=VPharmRet();
 else if(route.startsWith('pharmret-'))h=VPharmRetForm(+route.slice(9));
 else if(route.startsWith('rxnew-'))h=VRxForm(+route.slice(6));
 else if(route.startsWith('rx-'))h=VRx(+route.slice(3));
 else if(route==='leaves')h=VLeaves();
 else if(route==='ot')h=VOt();
 else if(route==='pen')h=VPen();
 else if(route==='units')h=VUnits();
 else if(route==='mkt')h=VMarketing();
 else if(route==='ct')h=VContracts();
 else if(route==='meals')h=VMeals();
 else if(route.indexOf('soap-')===0)h=VSoap(+route.slice(5));
 else if(route==='empdocs')h=VEmpDocs();
 else if(route==='ins')h=VIns();
 else if(route==='inspay')h=VInsPay();
 else if(route==='devset')h=VDevSet();
 else if(route==='apprq')h=VApprQ();
 else if(route.startsWith('close-'))h=VClose(+route.slice(6));
 else if(route==='rep-month')h=VRepMonth();
 else if(route==='rep-pay')h=VRepPay();
 else if(route==='rep-exp')h=VRepExp();
 else if(route==='svc-print')h=VPriceList();
 else if(route.startsWith('supstmt-'))h=VSupStmt(+route.slice(8));
 else if(route.startsWith('po-recv-'))h=VPoRecv(+route.slice(8));
 else if(route==='rfq-new')h=VRfqNew();
 else if(route==='preqs')h=VPreqs();
 else if(route==='preq-new')h=VPreqNew();
 else if(route.startsWith('preq-'))h=VPreq(+route.slice(5));
 else if(route.indexOf('rfq-q-')===0){const _p=route.slice(6).split('-');h=VRfqQuote(+_p[0],+_p[1])}
 else if(route.startsWith('rfq-'))h=VRfq(+route.slice(4));
 else if(route==='sup-pays')h=VSupPays(null);
 else if(route.startsWith('sup-pays-'))h=VSupPays(+route.slice(9));
 else if(route.startsWith('sup-pay-'))h=VPaySup(+route.slice(8));
 else if(route.startsWith('pv-'))h=VPv(+route.slice(3));
 else if(route==='perms')h=VPerms();
 else if(route==='perms-print')h=VPermsPrint();
 else if(route.startsWith('sup-'))h=VSup(+route.slice(4));
 else if(route.startsWith('slip-'))h=VPaySlip(route.slice(5));
 else if(route==='adm-new')h=VAdmForm();
 else if(route==='nursing')h=VNursing();
 else if(route==='rep-ward')h=VRepWard();
 else if(route.startsWith('care-'))h=VAdmCare(+route.slice(5));
 else if(route.startsWith('admtra-'))h=VAdmTransfer(+route.slice(7));
 else if(route.startsWith('admout-'))h=VAdmOut(+route.slice(7));
 else if(route.startsWith('adm-'))h=VAdm(+route.slice(4));
 else if(route==='er-new')h=VErForm();
 else if(route.startsWith('er-'))h=VErCase(+route.slice(3));
 else if(route==='or-new')h=VOrForm();
 else if(route.startsWith('or-'))h=VOrFull(+route.slice(3));
 else if(route==='order-new')h=VOrderForm();
 else if(route.startsWith('order-'))h=VOrder(+route.slice(6));
 else if(route==='po-new')h=VPoForm();
 else if(route.startsWith('po-'))h=VPo(+route.slice(3));
 else if(route==='issue-new')h=VIssueForm();
 else if(route.startsWith('stmt-'))h=VStmt(+route.slice(5));
 else if(route==='audit')h=VAudit();
 else if(route==='activity')h=VActivity();
 else if(route==='stkloc')h=VStockLoc();
 else if(route.startsWith('empfile-'))h=VEmpFile(+route.slice(8));
 else if(route==='honor')h=VHonor();

 else if(route==='emp-edit-')h=VEmpForm();
 else if(route.startsWith('emp-edit-'))h=VEmpForm(+route.slice(9));
 else if(route==='emp-new')h=VEmpForm();
 else if(route.startsWith('emp-'))h=VEmp(+route.slice(4));
 else if(route.startsWith('pay-'))h=VPaySheet(+route.slice(4));
 else if(route.startsWith('res-'))h=VOrderResult(+route.slice(4));
 else if(route.startsWith('tl-'))h=VTimeline(+route.slice(3));
 else if(route==='insurance')h=VInsurance();
 else if(route==='auths')h=VAuths();
 else if(route==='claims')h=VClaims();
 else if(route==='claim-new')h=VClaimNew();
 else if(route==='rep-claims')h=VRepClaims();
 else if(route.startsWith('claim-add-'))h=VClaimAdd(+route.slice(10));
 else if(route.startsWith('claimapr-'))h=VClaimApprove(+route.slice(9));
 else if(route.startsWith('claim-'))h=VClaim(+route.slice(6));
 else if(route==='lab-tests')h=VLabTests();
 else if(route==='lab')h=VLab();
 else if(route==='lab-tests')h=VLabTests();
 else if(route==='rep-lab')h=VRepLab();
 else if(route==='labcrit')h=VLabCrit();
 else if(route.startsWith('labres-'))h=VLabResult(+route.slice(7));
 else if(route.startsWith('lab-'))h=VLabOrder(+route.slice(4));
 else if(route==='accounts')h=VAcc();
 else if(route==='acc-journal')h=VAccJournal();
 else if(route==='acc-trial')h=VAccTrial();
 else if(route==='acc-income')h=VAccIncome();
 else if(route==='acc-sheet')h=VAccSheet();
 else if(route==='acc-aging')h=VAccAging();
 else if(route==='acc-entry')h=VAccEntry();
 else if(route==='books-check')h=VBooksCheck();
 else h=(V[route]||VToday)();
 const app=document.getElementById('app');app.innerHTML=h;wrapTables(app);
 if(route!==lastRoute){app.classList.remove('enter');void app.offsetWidth;app.classList.add('enter');lastRoute=route}
 try{history.replaceState(null,'','#'+route)}catch(e){}}


/* ===== جداول الموبايل: سحب أفقي + كارت لكل صف على الشاشات الضيقة ===== */
function wrapTables(root){
 (root||document).querySelectorAll('table.ptbl').forEach(t=>{
  if(t.parentElement&&t.parentElement.classList&&t.parentElement.classList.contains('tscroll'))return;
  const rows=[...t.querySelectorAll('tr')];
  const hrow=rows.find(r=>r.querySelector('th'));
  const heads=hrow?[...hrow.children].map(c=>(c.textContent||'').trim()):[];
  if(hrow)hrow.classList.add('hrow');
  rows.forEach(r=>{if(r===hrow)return;const cells=[...r.children];
   cells.forEach((c,i)=>{if(heads[i]&&!c.getAttribute('data-l'))c.setAttribute('data-l',heads[i])})});
  t.classList.add('cards');
  const w=document.createElement('div');w.className='tscroll';
  t.parentNode.insertBefore(w,t);w.appendChild(t);
 });
}

/* ===== الرئيسية ===== */
function VToday(){const s=store(),t=TODAY(),u=curUser();
 const todays=s.appts.filter(a=>a.date===t);
 const waiting=s.appts.filter(a=>a.date===t&&a.status==='waiting');
 const invToday=s.invoices.filter(v=>v.date===t);
 const sales=invToday.reduce((x,v)=>x+invTotal(v),0);
 const coll=cashIn(s,t).net;
 const credit=insDue(s);
 const _ex=expSplit(s,e=>e.date===t),exp=_ex.cash,expCredit=_ex.credit;
 const dues=patDues(s);
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=wlcm>🏥 أهلاً '+esc(u.name||u.u)+' <small>· '+fdate(t)+'</small></div>';
 h+=homeSections(u);
 h+=VTodayBackup();
 h+='<div class=cards>'
  +'<div class=card><small>مرضى اليوم</small><b>'+todays.length+'</b></div>'
  +'<div class=card><small>في الانتظار</small><b>'+waiting.length+'</b></div>'
  +'<div class=card><small>فواتير اليوم</small><b>'+num(sales)+'</b><small class=hint>'+invToday.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل صافي اليوم</small><b>'+num(coll)+'</b><small class=hint>بعد الرد النقدي</small></div>'
  +'<div class=card><small>مصاريف نقدية اليوم</small><b class="'+(exp?'over':'')+'">'+num(exp)+'</b>'
   +(expCredit?'<small class=hint>+ مشتريات آجلة '+num(expCredit)+'</small>':'')+'</div>'
  +'<div class=card><small>صافي الدرج</small><b>'+num(coll-exp)+'</b></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(dues)+'</b></div>'
  +'<div class=card><small>مستحق على الشركات/التأمين</small><b>'+num(credit)+'</b></div></div>';
 h+=VTodayInpatient(s);
 h+='<div class=quick>'
  +(canAct('patientEdit')?'<button class="add qbtn2" onclick="go(\'patient-new\')">'+ICO.users+' مريض جديد</button>':'')
  +'<button class="add qbtn2" onclick="go(\'queue\')">📋 حجز في عيادة</button>'
  +(canAct('invNew')?'<button class="add qbtn2" onclick="go(\'inv-new\')">🧾 فاتورة جديدة</button>':'')
  +(canAct('stockEdit')?'<button class="add qbtn2 grey" onclick="go(\'dispense\')">💊 صرف دواء</button>':'')+'</div>';
 /* طابور العيادات اليوم */
 const clinics=(s.clinics||[]).filter(c=>todays.some(a=>+a.clinic===c.id));
 h+='<div class=sec><h3>📋 طابور العيادات اليوم</h3>';
 h+=clinics.length?clinics.map(c=>{const w=waitingList(s,c.id),cl=calledList(s,c.id);
  return '<div class=qclinic><div class=qch><b>'+esc(c.name)+'</b><span class=hint>'+w.length+' منتظر · '+cl.length+' بينادي</span></div>'
   +(cl.length?'<div class=qcalled>🔔 بينادي: <b>'+esc(pat(s,cl[0].patient)?pat(s,cl[0].patient).name:'')+'</b> <small>#'+esc(cl[0].no)+'</small></div>':'')
   +(w.length?'<div class=qwait>'+w.slice(0,6).map(a=>'<span class=qpill>#'+esc(a.no)+' '+esc(pat(s,a.patient)?pat(s,a.patient).name:'')+'</span>').join('')+(w.length>6?'<span class=qpill>+'+(w.length-6)+'</span>':'')+'</div>':'<p class=hint>لا توجد حد مستني</p>')
   +'<button class="add sm" onclick="go(\'queue\')">افتح الطابور</button></div>'}).join('')
  :'<p class=hint>لا توجد حجوزات اليوم. اضغط «حجز في عيادة».</p>';
 h+='</div>';
 if(low.length)h+='<div class=sec><h3>⚠ أصناف قربت تخلص</h3>'+low.slice(0,8).map(i=>'<div class=invrow><span class=no>'+esc(i.name)+'</span><span class=m><small>الحد الأدنى '+num(i.min)+' '+esc(i.unit||'')+'</small></span><b class=over>'+num(stockQty(s,i.id))+'</b><button class="add sm" onclick="go(\'item-'+i.id+'\')">عرض</button></div>').join('')+'</div>';
 return h}

/* ===== المرضى ===== */
let patQ='',patGov='',patMarkaz='',patSubsOnly=0;
function VPatients(){const s=store();
 const q=patQ.trim().toLowerCase();
 let list=s.patients.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 if(patGov)list=list.filter(p=>p.gov===patGov);
 if(patMarkaz)list=list.filter(p=>p.markaz===patMarkaz);
 const _subOf=pid=>(store().subs||[]).find(m=>!m.deleted&&+m.patient===+pid&&ctStatus(m)!=='canceled')||null;
 if(patSubsOnly)list=list.filter(p=>!!_subOf(p.id));
 if(q)list=list.filter(p=>{const _m=_subOf(p.id);
  return [p.name,p.phone,p.nid,p.no,(_m?_m.no:'')].some(x=>String(x||'').toLowerCase().includes(q))});
 const centers=patGov?((s.govs.find(g=>g.name===patGov)||{}).centers||[]):[];
 let h='<div class=mtop><h3>👥 المرضى ('+s.patients.length+')</h3>'
  +(canAct('patientEdit')?'<button class=add onclick="go(\'patient-new\')">➕ مريض جديد</button>':'')+'</div>';
 h+='<div class=filters><input placeholder="🔍 بحث بالاسم أو التليفون أو رقم الملف أو رقم العضوية" value="'+esc(patQ)+'" oninput="patSearch(this.value)">'
  +'<button class="add sm'+(patSubsOnly?'':' grey')+'" onclick="patToggleSubs()">🎫 '+(patSubsOnly?'عرض كل المرضى':'المشتركين فقط')+'</button>'
  +'<select onchange="patSetGov(this.value)"><option value="">كل المحافظات</option>'+s.govs.map(g=>'<option value="'+esc(g.name)+'" '+(patGov===g.name?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select>'
  +(patGov?'<select onchange="patSetMarkaz(this.value)"><option value="">كل المراكز</option>'+centers.map(c=>'<option value="'+esc(c)+'" '+(patMarkaz===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select>':'')+'</div>';
 if(!list.length)h+=s.patients.length?emptyBox('🔍','مفيش نتايج للبحث ده','جرّب اسم أو رقم تليفون تاني، أو اضغط «عرض كل المرضى».'):emptyBox('👥','مفيش مرضى مسجلين','اضغط «مريض جديد» لإضافة أول مريض.');
 else h+='<table class=ptbl><tr><th>رقم الملف</th><th>الاسم</th><th>التليفون</th><th>السن</th><th>المنطقة</th><th>عليه</th><th></th></tr>'
  +list.slice(0,300).map(p=>{const bal=patBalance(s,p.id);
   const _m=_subOf(p.id),_st=_m?ctStateTxt(s,_m):null;
   return '<tr><td>'+esc(p.no)+'</td><td><b>'+esc(p.name)+'</b>'+(p.sex==='أنثى'?' <small class=hint>أنثى</small>':'')
   +(_m?' <span class="'+( _st.cls)+'" style="font-size:11px">🎫 '+esc(_st.t)+' · '+esc(_m.no||'')+'</span>':'')+'</td>'
   +'<td dir=ltr>'+esc(p.phone||'')+'</td><td>'+(age(p.birth)||'')+'</td><td><small>'+esc(locTxt(p))+'</small></td>'
   +'<td'+(bal>0?' class=over':'')+'>'+(bal?num(bal):'—')+'</td>'
   +'<td><button class="add sm" onclick="go(\'patient-'+p.id+'\')">الملف</button></td></tr>'}).join('')+'</table>'
  +(list.length>300?'<p class=hint>بيظهر أول 300 — استخدم البحث.</p>':'');
 return h}
window.patToggleSubs=()=>{patSubsOnly=patSubsOnly?0:1;render()};
window.patSearch=v=>{patQ=v;const s=store();render();
 const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.patSetGov=v=>{patGov=v;patMarkaz='';render()};
window.patSetMarkaz=v=>{patMarkaz=v;render()};

/* مريض جديد / ملف المريض */
let pDraft=null;
function VPatient(id){const s=store();const isNew=!id;
 const p=isNew?null:pat(s,id);
 if(!isNew&&!p)return '<p class=hint>المريض غير موجود. <a href="#" onclick="go(\'patients\');return false">رجوع</a></p>';
 if(isNew&&(!pDraft||pDraft.id!==0))pDraft={id:0,name:'',phone:'',nid:'',sex:'ذكر',birth:'',gov:'المنوفية',markaz:'الشهداء',addr:'',notes:''};
 const d=isNew?pDraft:Object.assign({},p);
 const centers=((s.govs.find(g=>g.name===d.gov)||{}).centers||[]);
 let h='<div class=crumb><a href="#" onclick="go(\'patients\');return false">← المرضى</a></div>';
 if(!isNew){
  const bal=patBalance(s,p.id),invs=patInvs(s,p.id),appts=patAppts(s,p.id),moves=(s.moves||[]).filter(m=>m.patient===p.id);
  const _ovAdm=(s.admissions||[]).filter(x=>+x.patient===+p.id&&x.dischargeOverride)
   .sort((a,b)=>String(b.dateOut||'').localeCompare(String(a.dateOut||''))||(+b.id-+a.id))[0];
  h+='<div class=phead><div class=pav>'+esc(String(p.name||'?').trim().charAt(0))+'</div><div class=pinfo>'
   +'<h2>'+esc(p.name)+'</h2>'
   +'<div class=pmata><span>📁 ملف <b>'+esc(p.no)+'</b></span>'+(p.phone?'<span dir=ltr>📞 '+esc(p.phone)+'</span>':'')
   +(p.sex?'<span>'+esc(p.sex)+'</span>':'')+(age(p.birth)?'<span>'+age(p.birth)+' سنة</span>':'')
   +(locTxt(p)?'<span>📍 '+esc(locTxt(p))+'</span>':'')+(ctFor(s,p.id)?(()=>{const _m=ctFor(s,p.id),_st=ctStateTxt(s,_m),_d=ctDue(s,_m);
   return '<span class="'+(_st.cls==='ok'?'ok':'over')+'">🎫 '+esc(ctTypeName(s,_m.type)||'عضوية')+' · '+esc(_st.t)+' · '+esc(_m.no||'')+(_d.due>0?' · مستحق '+num(_d.due)+' ج':'')+'</span>'})():'')+(bal>0?'<span class=over>عليه <b>'+num(bal)+'</b> ج</span>':(bal<0?'<span class=ok>له رصيد <b>'+num(-bal)+'</b> ج</span>':''))+'</div></div></div>';
  h+=dischOverrideCard(s,_ovAdm);
  /* 0.36.116: كارت تأكيد الحجز بعد الحجز مباشرة */
  try{
   const _bd=window.bookDone;
   if(_bd&&+_bd.pid===+p.id){
    h+='<div class=panel style="border:2px solid var(--ok);background:color-mix(in srgb,var(--ok) 8%,var(--surface))">'
     +'<b style="color:var(--ok)">✅ تم الحجز</b>'
     +'<div class=hint style="margin:6px 0 0">العيادة: <b>'+esc(clinicName(s,_bd.clinic))+'</b> · الطبيب: <b>'+esc(_bd.doctor?docName(s,_bd.doctor):'غير محدد')+'</b> · الميعاد: <b dir=ltr>'+esc(_bd.time||'—')+'</b> · رقم الدور: <b>'+esc(_bd.no)+'</b> · '+fdate(_bd.date)+'</div>'
     +'<div class=hint style="margin-top:4px">سعر الكشف: <b>'+num(_bd.fee||0)+' ج</b></div>'
   +'<div class=fbtns style="margin-top:8px">'
     +'<button class="add sm" onclick="go(\'patient-'+p.id+'\');bookDoneClose()">📁 افتح ملف المريض</button>'
     +'<button class="add sm grey" onclick="go(\'queue\');bookDoneClose()">📋 الطابور</button>'
     +'<button class="add sm grey" onclick="bookDoneClose()">إخفاء</button></div></div>';
   }
  }catch(e){}
  h+='<div class=quick>'
   +'<button class="add" onclick="bookFor('+p.id+')">📋 حجز في عيادة</button>'
   +(canAct('invNew')?'<button class="add" onclick="newInvFor('+p.id+')">🧾 فاتورة جديدة</button>':'')
   +(canAct('stockEdit')?'<button class="add grey" onclick="go(\'dispense\')">💊 صرف دواء</button>':'')
   +(canAct('collect')?'<button class="add" onclick="go(\'prepay-new-'+p.id+'\')">💳 دفعة مقدمة</button>':'')
   +'<button class="add" onclick="go(\'band-'+p.id+'\')">'+ICO.printer+' سوار وملصقات</button>'
   +'<button class="add" onclick="go(\'med-'+p.id+'\')">🩺 الملف الطبي</button>'
   +'<button class="add grey" onclick="go(\'patacc-'+p.id+'\')">🧾 حساب المريض</button>'
   +(canAct('expense')?(ctFor(s,p.id)?'':'<button class="add grey" onclick="ctLinkFromPatient('+p.id+')">🎫 ربط بعضوية</button>'):'')
   +'<button class="add grey" onclick="go(\'tl-'+p.id+'\')">📋 حركة المريض</button>'
   +'<button class="add sm grey" onclick="window.print()">'+ICO.printer+' طباعة الملف</button></div>';
  h+='<div class=sec><h3>🩺 الزيارات والمواعيد ('+appts.length+')</h3>'
   +(appts.length?appts.slice(0,20).map(a=>'<div class=invrow><span class=no>'+fdate(a.date)+'</span><span class=m><b>'+esc(clinicName(s,a.clinic))+'</b>'
     +(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'<br><small>'+esc(a.time||'')+' · '+esc(stName(a.status))+'</small></span>'
     +'<button class="add sm grey" onclick="go(\'queue\')">الطابور</button></div>').join(''):'<p class=hint>لا توجد زيارات.</p>')+'</div>';
  h+='<div class=sec><h3>🧾 الفواتير ('+invs.length+')</h3>'
   +(invs.length?invs.slice(0,20).map(v=>{const due=invDue(s,v);
     return '<div class=invrow><span class=no>'+esc(v.no)+'</span><span class=m><b>'+num(invTotal(v))+' ج</b><br><small>'+fdate(v.date)+' · '+esc(v.by||'')+'</small></span>'
     +'<span class="tag '+(due<=0?'':'off')+'">'+(due<=0?'مدفوعة':'عليه '+num(due))+'</span>'
     +'<button class="add sm" onclick="go(\'inv-'+v.id+'\')">عرض</button></div>'}).join(''):emptyAdd('لا توجد فواتير بعد.','فاتورة جديدة','inv-new','invNew'))+'</div>';
  {const rets=(s.returns||[]).filter(r=>+r.patient===+p.id);
   if(rets.length)h+='<div class=sec><h3>↩ مرتجعات (إشعارات دائن) ('+rets.length+')</h3>'
    +rets.map(r=>'<div class=invrow><span class=no>'+fdate(r.date)+'</span><span class=m><b>'+num(r.amt)+' ج</b><br><small>'
      +(r.items||[]).map(x=>esc(x.name)+' × '+num(x.qty)).join(' · ')+(r.reason?' — '+esc(r.reason):'')+'</small></span></div>').join('')
    +'<p class=hint>رصيد المرتجعات المتاح للخصم: <b>'+num(patRetCredit(s,p.id))+' ج</b></p></div>';}
  if(moves.length)h+='<div class=sec><h3>💊 صرف دواء ('+moves.length+')</h3>'
   +moves.slice(-15).reverse().map(m=>'<div class=invrow><span class=no>'+fdate(m.date)+'</span><span class=m><b>'+esc((item(s,m.item)||{}).name||'')+'</b><br><small>'+esc(m.note||'')+'</small></span><b>'+num(m.qty)+'</b></div>').join('')+'</div>';
  h+=VPatientPayer(s,p);
 h+=patAdmSections(s,p);
 h+='<div class=sec><h3>✏ تعديل البيانات</h3>';
 }
 h+='<form class=fcard onsubmit="patSave(event,'+(isNew?0:p.id)+')"><h3>'+(isNew?''+ICO.users+' مريض جديد':'تعديل بيانات '+esc(p.name))+'</h3>'
  +'<label>الاسم بالكامل<input name=name value="'+esc(d.name||'')+'" required autofocus></label>'
  +'<label>التليفون<input name=phone value="'+esc(d.phone||'')+'" inputmode=tel dir=ltr></label>'
  +'<label>الرقم القومي (اختياري)<input name=nid value="'+esc(d.nid||'')+'" inputmode=numeric dir=ltr maxlength=14></label>'
  +'<label>النوع<select name=sex><option '+(d.sex!=='أنثى'?'selected':'')+'>ذكر</option><option '+(d.sex==='أنثى'?'selected':'')+'>أنثى</option></select></label>'
  +'<label>تاريخ الميلاد<input name=birth type=date value="'+esc(d.birth||'')+'"></label>'
 +'<label>الحالة الاجتماعية<select name=marital>'+['','أعزب','متزوج','مطلق','أرمل'].map(v=>'<option value="'+v+'"'+((d.marital||'')===v?' selected':'')+'>'+(v||'—')+'</option>').join('')+'</select></label>'
 +'<label>فصيلة الدم<select name=blood>'+['','A+','A-','B+','B-','AB+','AB-','O+','O-'].map(v=>'<option value="'+v+'"'+((d.blood||'')===v?' selected':'')+'>'+(v||'—')+'</option>').join('')+'</select></label>'
 +'<label>الجنسية<select name=nation>'+['مصري','سوداني','سوري','فلسطيني','يمني','ليبي','أخرى'].map(v=>'<option'+((d.nation||'مصري')===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'
  +'<label>المحافظة<select name=gov onchange="pGov(this.value)">'+s.govs.map(g=>'<option value="'+esc(g.name)+'" '+(d.gov===g.name?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'
  +'<label>المركز / المدينة<select name=markaz id=pmark onchange="pMark(this.value)">'+centers.map(c=>'<option value="'+esc(c)+'" '+(d.markaz===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'<option value="__new">➕ مركز جديد…</option></select></label>'
  +'<label id=newmarkw style="display:none">اسم المركز الجديد<input name=newmark placeholder="مثال: سرس الليان"></label>'
  +'<label>العنوان بالتفصيل<input name=addr value="'+esc(d.addr||'')+'" placeholder="الشارع / علامة مميزة"></label>'
  +'<label>ملاحظات (حساسية، أمراض مزمنة…)<textarea name=notes rows=2>'+esc(d.notes||'')+'</textarea></label>'
  +'<div class=fbtns><button class=add type=submit>حفظ</button>'
  +'<button class="add grey" type=button onclick="go(\''+(isNew?'patients':'patient-'+p.id)+'\')">رجوع</button></div></form>';
 return h}
function stName(st){return {waiting:'منتظر',called:'بينادي',done:'تم الكشف',cancelled:'ملغي'}[st]||st||''}
window.pGov=v=>{const w=document.getElementById('pmark');if(!w)return;const s=store();
 const centers=((s.govs.find(g=>g.name===v)||{}).centers||[]);
 w.innerHTML=centers.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'<option value="__new">➕ مركز جديد…</option>';
 const nw=document.getElementById('newmarkw');if(nw)nw.style.display='none'};
window.pMark=v=>{const w=document.getElementById('newmarkw');if(!w)return;
 const isNew=v==='__new';w.style.display=isNew?'':'none';if(isNew){const i=w.querySelector('input');if(i)i.focus()}};
window.patSave=async(ev,id)=>{ev.preventDefault();if(!canAct('patientEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم المريض','الاسم');
 const _before=id?Object.assign({},pat(s,id)||{}):{};
 let markaz=String(f.markaz||'').trim();
 if(markaz==='__new')markaz=String(f.newmark||'').trim();
 if(markaz){const g=s.govs.find(x=>x.name===f.gov);if(g&&!g.centers.includes(markaz))g.centers.push(markaz)}
 const nidv=String(f.nid||'').replace(/\D/g,'');
 /* 0.36.57: منع التسجيل المكرر — الرقم القومي يمنع، والاسم/التليفون بيسأل ويعرض الملفات الموجودة */
 if(!id){
  const _nz=x=>String(x||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
  if(nidv){const dup=(s.patients||[]).find(x=>!x.deleted&&String(x.nid||'').replace(/\D/g,'')===nidv);
   if(dup)return warn('الرقم القومي ده مسجل بالفعل للمريض «'+dup.name+'» — ملف رقم '+dup.no+'. افتح ملفه بدل ما تسجل مريض جديد.','مريض مكرر')}
  const phv=String(f.phone||'').replace(/\D/g,'');
  const nz=_nz(name);
  const cands=(s.patients||[]).filter(x=>!x.deleted&&((nz&&_nz(x.name)===nz)||(phv&&String(x.phone||'').replace(/\D/g,'')===phv)));
  if(cands.length){
   const list=cands.slice(0,4).map(x=>esc(x.name)+' — ملف '+esc(x.no||'')+(x.phone?' — <span dir=ltr>'+esc(x.phone)+'</span>':'')).join(' · ');
   if(!(await ask('فيه مريض مسجل بنفس الاسم أو التليفون:<br><b>'+list+'</b><br><br>لو ده نفس الشخص، افتح ملفه بدل ما تسجل جديد. تسجّل مريض جديد برضه؟','مريض مكرر','سجّل جديد')))return;
   AUD('edit','مريض',0,'تسجيل مريض جديد رغم التشابه مع: '+cands.slice(0,4).map(x=>x.name+' #'+x.no).join(' · '))}
 }
 let p=id?pat(s,id):null;
 if(!p){p={id:nid(s,'patients'),no:'',created:TODAY(),createdAt:Date.now(),by:(curUser()||{}).u||''};
  p.no=String(+s.cfg.fileno||1);s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p)}
 p.name=name;p.phone=String(f.phone||'').trim();p.nid=nidv;p.sex=f.sex||'ذكر';p.birth=f.birth||'';
 p.gov=f.gov||'';p.markaz=markaz;p.addr=String(f.addr||'').trim();p.notes=String(f.notes||'').trim();
 p.marital=String(f.marital||'').trim();p.blood=String(f.blood||'').trim();p.nation=String(f.nation||'').trim()||'مصري';p.updated_at=Date.now();
 AUDD(id?'edit':'add','مريض',p.id,_before,p,(id?'تعديل ':'تسجيل ')+name+' — ملف '+p.no+(p.phone?' — '+p.phone:''),
  ['name','phone','nid','sex','birth','gov','markaz','addr','notes','marital','blood']);
 save(s);toast(id?'اتحفظت البيانات ✅':'تم التسجيل المريض — ملف '+p.no);pDraft=null;go('patient-'+p.id)};
window.bookFor=pid=>{bookPid=+pid;bookMode=true;qClinic=null;bookClinicChosen=false;go('queue')};
/* 0.36.116: اختيار العيادة صريح — مفيش عيادة افتراضية. الاقتراح بس لو عنده تاريخ زيارة فعلي */
function bookSuggest(s,p){
 try{
  if(!p)return null;
  const mine=(s.appts||[]).filter(a=>+a.patient===+p.id).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  if(!mine.length)return null;
  const last=mine[0],cl=(s.clinics||[]).find(c=>+c.id===+last.clinic);
  if(!cl)return null;
  return {clinic:+cl.id,why:'آخر زيارة له كانت في '+cl.name+' ('+fdate(last.date)+')'};
 }catch(e){return null}
}
/* 0.36.119: سعر الكشف من صفحة الأسعار — بند تصنيفه كشف/استشارة، مربوط بعيادة أو دكتور */
function examFeeFor(s,clinicId,doctorId){
 const sv=(s.services||[]).filter(x=>!x.deleted&&/كشف|استشار/.test(String(x.cat||'')+' '+String(x.name||'')));
 const doc=(s.doctors||[]).find(d=>+d.id===+doctorId);
 const byDoc=doc?sv.filter(x=>+x.doc===+doc.id)[0]:null;
 const byClinic=sv.filter(x=>+x.clinic===+clinicId)[0];
 const general=sv.filter(x=>!+x.clinic&&!+x.doc)[0];
 const pick=byDoc||byClinic||general||sv[0]||null;
 let price=pick?(+pick.price||0):0;
 if(doc&&doc.fee!=null&&String(doc.fee)!==''&&+doc.fee>0)price=+doc.fee;
 return {price:price,name:pick?pick.name:'كشف',svc:pick?+pick.id:0,has:!!pick||!!(doc&&+doc.fee>0)};
}
window.examFeeFor=examFeeFor;
window.newInvFor=pid=>{invDraft=null;invPid=+pid;invBack=0;go('inv-new')};
/* 0.36.117: من كارت «تم الكشف» — فاتورة جاهزة ببنود الكشف + الخدمات غير المفوترة، والرجوع لملف المريض بعد الحفظ */
window.invFromVisit=apptId=>{
 const s=store(),a=(s.appts||[]).find(x=>+x.id===+apptId);
 if(!a)return warn('الحجز مش موجود','فاتورة');
 const p=pat(s,a.patient);if(!p)return warn('المريض مش موجود','فاتورة');
 const cl=(s.clinics||[]).find(c=>+c.id===+a.clinic)||{};
 /* سعر الكشف: سعر العيادة لو متسجّل، وإلا أول خدمة تصنيفها «كشف/استشارة» — ونفضّل اللي اسمها فيه تخصص العيادة */
 const svc=(s.services||[]);
 const isExam=x=>/كشف|استشار/.test(String(x.cat||'')+' '+String(x.name||''));
 const exam=svc.filter(isExam);
 const words=String(cl.name||'').replace(/عيادة|مركز|ال/g,' ').split(/\s+/).filter(w=>w.length>2);
 const pick=exam.find(x=>words.some(w=>String(x.name||'').indexOf(w)>=0))||exam[0];
 const _af=(a.fee!=null&&String(a.fee)!==''&&+a.fee>0)?+a.fee:null;
 const fee=_af!=null?_af:(+cl.fee||+cl.price||(pick?+pick.price||0:0));
 const items=[];
 items.push({name:(pick&&pick.name)||('كشف '+((cl.name)||'عيادة')),price:fee,qty:1,charge:0,appt:+a.id});
 const chg=(s.charges||[]).filter(c=>+c.patient===+p.id&&!c.canceled&&!c.invId);
 chg.forEach(c=>items.push({name:(c.desc||c.kind||'خدمة'),price:+c.price||0,qty:+c.qty||1,charge:+c.id}));
 invDraft={patient:+p.id,date:TODAY(),clinic:+a.clinic||'',payer:'cash',payerName:'',items:items,disc:0,paid:'',notes:'',appt:+a.id};
 invPid=+p.id;invBack=+p.id;
 go('inv-new');
 toast(chg.length?('فاتورة جاهزة: كشف + '+chg.length+' خدمة'):'فاتورة جاهزة بسعر الكشف');
};

/* ===== العيادات والطابور ===== */
let qClinic=null, bookPid=null, bookMode=false, bookQ='', bookTime='', bookDoc='', bookNote='';
function VQueue(){const s=store();
 /* 0.36.116: في وضع الحجز مفيش عيادة افتراضية — لازم يختار بنفسه */
 if(bookMode||bookPid!==null){ if(qClinic&&!s.clinics.some(c=>c.id===+qClinic))qClinic=null; }
 else if(!qClinic||!s.clinics.some(c=>c.id===+qClinic))qClinic=(s.clinics[0]||{}).id||0;
 const cl=+qClinic, todays=todayAppts(s,cl);
 const called=calledList(s,cl), waiting=waitingList(s,cl);
 const done=todays.filter(a=>a.status==='done'), canc=todays.filter(a=>a.status==='cancelled');
 let h='<div class=mtop><h3>🩺 العيادات — '+fdate(TODAY())+'</h3>'
  +'<button class=add onclick="bookNew()">➕ حجز جديد</button></div>';
 h+='<div class=clinicbar>'+(s.clinics||[]).map(c=>{const w=waitingList(s,c.id).length;
  return '<button class="cbtn '+(c.id===cl?'on':'')+'" onclick="qSet('+c.id+')">'+esc(c.name)+(w?' <b class=wcount>'+w+'</b>':'')+'</button>'}).join('')+'</div>';
 /* الحجز */
 const p=bookPid?pat(s,bookPid):null;
 if(bookMode||bookPid!==null){
 const _sug=bookSuggest(s,p);
 h+='<div class=sec><h3>📋 حجز عيادة'+(p?(' — '+esc(p.name)):'')+'</h3>';
 /* 0.36.116: اختيار العيادة الأول — صريح ومفيش افتراضي */
 h+='<div class=panel style="margin-bottom:10px"><b>١) اختر العيادة</b>'
  +'<div class=clinicbar style="margin-top:8px">'+(s.clinics||[]).map(c=>{
     const on=(+qClinic===+c.id);
     const sug=_sug&&+_sug.clinic===+c.id;
     return '<button type=button class="cbtn '+(on?'on':'')+'" onclick="qSet('+c.id+')">'+esc(c.name)+(sug?' <span style="font-size:.72rem;opacity:.85">· مقترحة</span>':'')+'</button>'}).join('')+'</div>'
  +(_sug?'<p class=hint style="margin:6px 0 0">المقترحة: <b>'+esc(clinicName(s,_sug.clinic))+'</b> — '+esc(_sug.why)+'. تقدر تختار غيرها.</p>':'<p class=hint style="margin:6px 0 0">مفيش اقتراح — مفيش زيارات سابقة للمريض. اختر العيادة المناسبة.</p>')
  +'</div>';
 if(p&&!qClinic){
  h+='<p class=hint>اختر العيادة الأول فوق، وبعدها هيظهر فورم الحجز.</p>';
 }
 if(p&&qClinic){
  h+='<p class=hint>٢) بيانات الحجز في <b>'+esc(clinicName(s,cl))+'</b></p>';
  h+='<form class=fcard onsubmit="bookSave(event)"><p class=selp>'+ICO.users+' <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class="x" onclick="bookPid=null;render()">✕</button></p>'
   +'<label>الميعاد<input name=time type=time value="'+esc(bookTime||NOWT())+'"></label>'
   +'<label>الدكتور<select name=doctor><option value="">— اختياري —</option>'+s.doctors.filter(d=>!d.clinic||+d.clinic===cl).map(d=>'<option value="'+d.id+'" '+(+bookDoc===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>'
   +'<button class="add sm" type=button onclick="snStart(\'doctor\',\'bookdoc\','+cl+')">➕ دكتور جديد</button></label>'
   +(snOn==='doctor'?snForm():'')
   +'<label>ملاحظة<input name=notes value="'+esc(bookNote)+'" placeholder="شكوى / سبب الزيارة"></label>'
   +(()=>{const fx=examFeeFor(s,cl,+bookDoc);return '<div class=panel style="border-color:var(--line);background:var(--surface2);margin:6px 0">'
     +'<b>💵 سعر الكشف: '+num(fx.price)+' ج</b> <small class=hint>'+esc(fx.name)+(fx.has?' — من قائمة الأسعار':' — مفيش بند كشف متسجل، حدده من الإعدادات')+'</small>'
     +'<div class=hint style="margin-top:4px">السعر بيتحفظ مع الحجز، ولو اتغير بعدين الحجز ده بيفضل بسعره.</div></div>'})()
   +'<div class=fbtns><button class=add>حجز في الطابور</button><button class="add grey" type=button onclick="bookPid=null;render()">إلغاء</button></div></form>';
 }else if(!p){
  const q=bookQ.trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no,x.nid].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون" value="'+esc(bookQ)+'" oninput="bookSearch(this.value)"><button class="add sm" type=button onclick="qpStart(\'book\')">➕ مريض جديد</button></div>';
  if(q)h+=hits.length?hits.map(x=>'<div class=invrow onclick="pickBook('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختر</button></div>').join('')
   :'<p class=hint>لا توجد مريض بالاسم ده. <button class="add sm" onclick="quickPatient()">➕ سجّله كمريض جديد</button></p>';
  else h+='<p class=hint>أدخل اسم المريض للبحث.</p>';
  if(qpOn==='book')h+=qpForm();
 }
 h+='<div class=fbtns><button class="add grey" type=button onclick="bookClose()">إلغاء</button></div></div>';
 }
 /* الطابور */
 h+='<div class=sec><h3>🔔 بياناته ('+called.length+')</h3>'
  +(called.length?called.map(a=>{const pp=pat(s,a.patient);
   return '<div class="qrow called"><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b><br><small>'+esc(a.time||'')+(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'</small></span>'
   +'<button class="add sm" onclick="apptDone('+a.id+')">✅ تم الكشف</button><button class="x" onclick="apptCancel('+a.id+')">✕</button></div>'}).join('')
  :'<p class=hint>لا توجد حد بياناته الآن.</p>')+'</div>';
 h+='<div class=sec><h3>⏳ مستنيين ('+waiting.length+')</h3>'
  +(waiting.length?'<button class="add qnext" onclick="callNext()">🔔 استدعاء الذي بعده</button>'
   +waiting.map((a,i)=>{const pp=pat(s,a.patient);
    return '<div class=qrow><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b>'
    +(a.notes?'<br><small>'+esc(a.notes)+'</small>':'')+'<br><small>'+esc(a.time||'')+(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'</small></span>'
    +'<button class="add sm" onclick="apptCall('+a.id+')">استدعاء</button>'
    +'<button class="add sm grey" onclick="go(\'patient-'+a.patient+'\')">الملف</button>'
    +'<button class="x" onclick="apptCancel('+a.id+')">✕</button></div>'}).join('')
   :'<p class=hint>لا توجد حد مستني.</p>')+'</div>';
 if(done.length)h+='<div class=sec><h3>✅ تم الكشف ('+done.length+')</h3>'
  +done.map(a=>{const pp=pat(s,a.patient);return '<div class="qrow done"><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b><br><small>'+esc(a.time||'')+'</small></span>'
   +(canAct('invNew')?'<button class="add sm" onclick="invFromVisit('+a.id+')">🧾 فاتورة</button>':'')+'</div>'}).join('')+'</div>';
 if(canc.length)h+='<p class=hint>ملغي اليوم: '+canc.length+'</p>';
 return h}
window.qSet=id=>{
 /* 0.36.116: في وضع الحجز اختيار العيادة يكمّل الحجز في نفس الشاشة — مش يخرج من سياق المريض */
 if(bookMode||bookPid!==null){qClinic=+id;bookClinicChosen=true;render();return}
 qClinic=+id;bookPid=null;bookQ='';render()};
window.bookNew=()=>{bookMode=true;bookPid=null;bookQ='';render()};
window.bookClose=()=>{bookMode=false;bookPid=null;bookQ='';render()};
window.bookSearch=v=>{bookQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.pickBook=id=>{bookMode=true;bookPid=+id;bookQ='';render()};
window.quickPatient=async()=>{const nm=await prompt2('اسم المريض الجديد');if(!nm)return;
 const ph=await prompt2('تليفون المريض (اختياري)');
 const s=store();const p={id:nid(s,'patients'),no:String(+s.cfg.fileno||1),name:String(nm).trim(),phone:String(ph||'').trim(),
  nid:'',sex:'ذكر',birth:'',gov:'المنوفية',markaz:'الشهداء',addr:'',notes:'',created:TODAY(),createdAt:Date.now(),by:(curUser()||{}).u||''};
 s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p);save(s);bookPid=p.id;bookMode=true;toast('تم التسجيل المريض — ملف '+p.no);render()};
/* ===== 0.23.0: تسجيل مريض جديد من نفس شاشة الحجز/الاختيار ===== */
let qpOn='',qpD=null,qpDup=null;
function qpBlank(){return {name:'',phone:'',nid:'',sex:'ذكر',birth:'',gov:'المنوفية',markaz:'الشهداء'}}
window.qpStart=w=>{qpOn=w;qpD=qpBlank();qpDup=null;render()};
window.qpCancel=()=>{qpOn='';qpD=null;qpDup=null;render()};
function qpForm(){const s=store();const d=qpD||qpBlank();
 let h='<div class="sec qpf"><h3>'+ICO.users+' مريض جديد</h3>';
 if(qpDup){const dp=pat(s,qpDup);
  h+='<div class=qpd><b>⚠ المريض موجود بالفعل:</b> '+esc(dp.name)+' — ملف '+esc(dp.no)+(dp.phone?' · '+esc(dp.phone):'')
   +' <a href="#" onclick="qpUseExisting('+dp.id+');return false">افتح ملفه واستخدمه</a>'
   +' <button class="add sm grey" type=button onclick="qpDup=null;render()">متابعة كمريض جديد</button></div>'}
 h+='<div class=snb>'
  +'<label>الاسم بالكامل<input name=name value="'+esc(d.name)+'" required></label>'
  +'<label>التليفون<input name=phone dir=ltr value="'+esc(d.phone)+'" placeholder="01xxxxxxxxx"></label>'
  +'<label>الرقم القومي (اختياري)<input name=nid dir=ltr value="'+esc(d.nid)+'" maxlength=14></label>'
  +'<label>النوع<select name=sex><option>ذكر</option><option'+(d.sex==='أنثى'?' selected':'')+'>أنثى</option></select></label>'
  +'<label>تاريخ الميلاد<input name=birth type=date value="'+esc(d.birth)+'"></label>'
  +'<label>المحافظة<input name=gov value="'+esc(d.gov)+'"></label>'
  +'<label>المركز<input name=markaz value="'+esc(d.markaz)+'"></label>'
  +'<div class=fbtns><button class=add type=button onclick="qpSaveEl(this)">حفظ</button><button class="add grey" type=button onclick="qpCancel()">إلغاء</button></div></div></div>';
 return h}
function qpApply(w,id){if(w==='book'){bookPid=+id;bookMode=true;bookQ=''}
 else if(w==='disp'){disPid=+id;disQ='';disLines=[]}
 else if(String(w).indexOf('pk:')===0){const k=String(w).slice(3);if(PK[k]){PK[k].pid=+id;PK[k].q=''}}}
window.qpUseExisting=id=>{const w=qpOn;qpOn='';qpD=null;qpDup=null;qpApply(w,id);toast('اتحدد المريض الموجود');render()};
window.qpSave=ev=>{ev.preventDefault();qpDo(Object.fromEntries(new FormData(ev.target)))};
window.qpSaveEl=el=>qpDo(snReadVals(el));
function qpDo(f){
 const nm=String(f.name||'').trim();if(!nm)return toast('أدخل اسم المريض');
 const ph=String(f.phone||'').trim(),nd=String(f.nid||'').trim();
 const s=store();
 const dup=s.patients.find(x=>(nd&&String(x.nid||'').trim()===nd)||(ph&&String(x.phone||'').trim()===ph));
 if(dup&&qpDup!==dup.id){qpDup=dup.id;qpD=Object.assign({},f);return render()}
 const p={id:nid(s,'patients'),no:String(+s.cfg.fileno||1),name:nm,phone:ph,nid:nd,sex:f.sex||'ذكر',birth:f.birth||'',
  gov:String(f.gov||'').trim(),markaz:String(f.markaz||'').trim(),addr:'',notes:'',created:TODAY(),createdAt:Date.now(),
  by:(curUser()||{}).u||'',updated_at:Date.now(),deleted:false};
 s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p);save(s);
 const w=qpOn;qpOn='';qpD=null;qpDup=null;qpApply(w,p.id);
 toast('تم التسجيل المريض — ملف '+p.no);render()};

/* ===== 0.24.0: أيقونات SVG محلية بدل الإيموجي (الإيموجي مش بيتعرض على موبايل بعض الأجهزة) ===== */
const SVGI={
 plus:'<path d="M12 5v14M5 12h14"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',
 check:'<path d="M4 12l5 5L20 6"/>',
 warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
 left:'<path d="M15 5l-7 7 7 7"/>',
 right:'<path d="M9 5l7 7-7 7"/>',
 up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
 down:'<path d="M12 5v14M5 12l7 7 7-7"/>',
 search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
 print:'<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="8" rx="1"/><path d="M7 16h10v4H7z"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6"/>',
 users:'<circle cx="9" cy="8" r="3.4"/><path d="M2 20c0-3.6 3-5.4 7-5.4s7 1.8 7 5.4"/><path d="M16 5.2a3.4 3.4 0 010 6.6M18 14.6c2.4.6 4 2.3 4 5.4"/>',
 pill:'<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/>',
 doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
 med:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>',
 flask:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/><path d="M7.5 15h9"/>',
 hour:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 bed:'<path d="M3 19v-8h13a4 4 0 014 4v4M3 11V6"/><path d="M6 8.5h4"/>',
 car:'<path d="M3 16v-4l2-5h14l2 5v4z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
 back:'<path d="M9 14l-4-4 4-4"/><path d="M5 10h9a4 4 0 010 8h-3"/>',
 cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>',
 save:'<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h7M8 14h8v7H8z"/>',
 refresh:'<path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v5h-5"/>',
 bell:'<path d="M12 3a5 5 0 015 5v4l2 3H5l2-3V8a5 5 0 015-5z"/><path d="M10 18a2 2 0 004 0"/>',
 pin:'<path d="M12 3v10M8 13h8l-4 8z"/>',
 pen:'<path d="M4 20l4-1 9-9-3-3-9 9z"/><path d="M14 7l3 3"/>',
 scale:'<path d="M12 3v18M4 8h16"/><path d="M4 8l-2 5h4zM20 8l-2 5h4z"/>',
 bank:'<path d="M3 10l9-6 9 6"/><path d="M5 10v9h14v-9M9 19v-6M15 19v-6"/>',
 box:'<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
 note:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 home:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
 folder:'<path d="M3 7h6l2 2h10v10H3z"/>',
 calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h.01M8 15h2M12 15h2M16 15h.01M8 18h6"/>',
 chat:'<path d="M4 5h16v10H9l-5 4z"/>',
 mail:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 7l9 6 9-6"/>',
 lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
 play:'<path d="M8 5l11 7-11 7z"/>',
 pause:'<path d="M9 5v14M15 5v14"/>',
 phone:'<path d="M6 3h3l2 5-2 1a12 12 0 006 6l1-2 5 2v3a2 2 0 01-2 2A18 18 0 014 5a2 2 0 012-2z"/>',
 exit:'<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
 dot:'<circle cx="12" cy="12" r="3"/>'
};
const EMO={'➕':'plus','✕':'x','❌':'x','✖':'x','✗':'x','✅':'check','✔':'check','✓':'check','☑':'check','⚠':'warn','‼':'warn','←':'left','→':'right','⬅':'left','➡':'right','⬆':'up','⬇':'down','▲':'up','▼':'down','🔍':'search','🔎':'search','🖨':'print','📋':'list','📄':'doc','📑':'doc','📒':'doc','🧾':'doc','👤':'user','👥':'users','👨':'user','🧑':'user','💊':'pill','💉':'pill','🩺':'med','⚕':'med','🔪':'med','🩻':'flask','🧪':'flask','📊':'chart','📈':'chart','💹':'chart','⏳':'hour','⏱':'hour','⌛':'hour','🌴':'hour','🛏':'bed','🚑':'car','🚚':'car','🚗':'car','↩':'back','💵':'cash','💰':'cash','💸':'cash','💳':'cash','💾':'save','🔄':'refresh','🔀':'refresh','🔔':'bell','🔕':'bell','📌':'pin','📍':'pin','✍':'pen','✏':'pen','🖊':'pen','📤':'up','📥':'down','⬆':'up','⬇':'down','⚖':'scale','🏦':'bank','🏛':'bank','🏢':'bank','🏥':'med','🏨':'bed','📦':'box','📝':'note','🗒':'note','🤝':'users','🏠':'home','🏡':'home','📁':'folder','📂':'folder','🧮':'calc','💬':'chat','🗨':'chat','✉':'mail','📧':'mail','📨':'mail','🕵':'search','🔐':'lock','🔒':'lock','🔓':'lock','🔑':'lock','▶':'play','⏸':'pause','⏏':'exit','📞':'phone','☎':'phone','📱':'phone','🆕':'plus','⭐':'dot','🔵':'dot','🔴':'dot','🟢':'dot','⚪':'dot','●':'dot','•':'dot','🖥':'doc','💡':'dot','🎯':'dot','📅':'note','🗓':'note','⏰':'hour','🕐':'hour','✂':'x','🧹':'refresh','🗑':'x','🏷':'pin','📎':'pin','🔗':'pin','➗':'calc','✖':'x','🟡':'dot','🔶':'dot','◀':'left'};
const EMO_RE=/[\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF\u2600-\u26FF\uFE0F]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/g;
function icSvg(n){return '<svg class=ic viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(SVGI[n]||SVGI.dot)+'</svg>'}
function snReadVals(el){const box=(el&&el.closest)?(el.closest('.qpf')||el.closest('.sec')||document):document;const o={};
 box.querySelectorAll('input,select,textarea').forEach(i=>{if(i.name)o[i.name]=i.value});return o}
function emoFix(root){
 if(!root)return;
 if(root.nodeType===3){if(EMO_RE.test(root.nodeValue))emoFix(root.parentNode);return}
 if(root.nodeType!==1)return;
 const pn=root.nodeName;
 if(pn==='SCRIPT'||pn==='STYLE'||pn==='TEXTAREA')return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[];
 while(w.nextNode()){const t=w.currentNode;EMO_RE.lastIndex=0;if(t.nodeValue&&EMO_RE.test(t.nodeValue))list.push(t)}
 for(const t of list){
  const par=t.parentNode;if(!par)continue;
  const tag=par.nodeName;
  let txt=t.nodeValue.replace(/[\uFE0F\u200D]/g,'');
  if(tag==='OPTION'){EMO_RE.lastIndex=0;t.nodeValue=txt.replace(EMO_RE,'').replace(/\s+/g,' ').trim();continue}
  const frag=document.createDocumentFragment();let last=0,m;EMO_RE.lastIndex=0;
  while((m=EMO_RE.exec(txt))){
   if(m.index>last)frag.appendChild(document.createTextNode(txt.slice(last,m.index)));
   const sp=document.createElement('span');sp.className='emo';sp.innerHTML=icSvg(EMO[m[0]]||'dot');
   frag.appendChild(sp);last=m.index+m[0].length}
  if(last<txt.length)frag.appendChild(document.createTextNode(txt.slice(last)));
  if(frag.childNodes.length)par.replaceChild(frag,t)}
}
window.emoFix=emoFix;
try{const _mo=new MutationObserver(function(muts){for(const mu of muts){
 if(mu.type==='childList'){for(const n of mu.addedNodes){if(n.nodeType===1)emoFix(n)}}
 else if(mu.type==='characterData'&&mu.target.parentNode)emoFix(mu.target.parentNode)}});
 _mo.observe(document.body,{childList:true,subtree:true,characterData:true});}catch(e){}

/* ===== 0.24.0: مكوّن «+ جديد» الموحد لكل قائمة اختيار ===== */
const SN={
 service:{t:'خدمة/بند جديد',fields:[['name','الاسم',1],['price','السعر','num'],['cat','التصنيف']],
  find:(s,d)=>s.services.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'services'),name:String(d.name||'').trim(),price:r2(+d.price||0),cat:String(d.cat||'').trim(),cc:0,updated_at:Date.now(),deleted:false};s.services.push(x);return x}},
 item:{t:'صنف/دواء جديد',fields:[['name','الاسم',1],['unit','الوحدة'],['cat','التصنيف'],['buy','سعر الشراء','num'],['sell','سعر البيع','num'],['min','الحد الأدنى','num']],
  find:(s,d)=>s.items.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'items'),name:String(d.name||'').trim(),unit:String(d.unit||'').trim(),cat:String(d.cat||'').trim(),buy:+d.buy||0,sell:+d.sell||0,min:+d.min||0,sup:0,created:TODAY(),updated_at:Date.now(),deleted:false};s.items.push(x);return x}},
 clinic:{t:'عيادة جديدة',fields:[['name','الاسم',1]],
  find:(s,d)=>s.clinics.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'clinics'),name:String(d.name||'').trim(),updated_at:Date.now(),deleted:false};s.clinics.push(x);return x}},
 dept:{t:'قسم جديد',fields:[['name','الاسم',1]],
  find:(s,d)=>s.departments.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'departments'),name:String(d.name||'').trim(),updated_at:Date.now(),deleted:false};s.departments.push(x);return x}},
 payer:{t:'جهة/شركة جديدة',fields:[['name','الاسم',1],['cover','نسبة التغطية %','num'],['phone','تليفون']],
  find:(s,d)=>s.payers.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'payers'),name:String(d.name||'').trim(),kind:(+d.cover||0)>0?'ins':'company',cover:+d.cover||0,phone:String(d.phone||'').trim(),updated_at:Date.now(),deleted:false};s.payers.push(x);return x}},
 supplier:{t:'مورد جديد',fields:[['name','الاسم',1],['contact','مسؤول التواصل'],['phone','تليفون'],['address','العنوان']],
  find:(s,d)=>s.suppliers.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'suppliers'),name:String(d.name||'').trim(),contact:String(d.contact||'').trim(),phone:String(d.phone||'').trim(),address:String(d.address||'').trim(),open:0,notes:'',updated_at:Date.now(),deleted:false};s.suppliers.push(x);return x}},
 doctor:{t:'دكتور جديد',fields:[['name','الاسم',1],['spec','التخصص']],
  find:(s,d)=>s.doctors.find(x=>String(x.name||'').trim()===String(d.name||'').trim()),
  add:(s,d)=>{const x={id:nid(s,'doctors'),name:String(d.name||'').trim(),clinic:+(snClinic||0),spec:String(d.spec||'').trim(),updated_at:Date.now(),deleted:false};s.doctors.push(x);return x}}
};
let snOn='',snTag='',snD=null,snDup=null,snClinic=0,poSup=0,claimPayerId=0;
window.snStart=(k,tag,cl)=>{snOn=k;snTag=tag||'';snD={};snDup=null;snClinic=+cl||0;render()};
window.snCancel=()=>{snOn='';snD=null;snDup=null;render()};
function snForm(){const def=SN[snOn];if(!def)return '';const d=snD||{};
 let h='<div class="sec qpf"><h3>➕ '+esc(def.t)+'</h3>';
 if(snDup){const s=store();const x=def.find(s,{name:d.name})||{};
  h+='<div class=qpd><b>⚠ موجود بالفعل:</b> '+esc(x.name||'')+' <a href="#" onclick="snUseExisting('+x.id+');return false">افتحه واستخدمه</a> <button class="add sm grey" type=button onclick="snDup=null;render()">متابعة كعنصر جديد</button></div>'}
 h+='<div class=snb>'+def.fields.map(f=>'<label>'+esc(f[1])+(f[2]===1?'':' (اختياري)')+'<input name="'+f[0]+'" '+(f[2]==='num'?'type=number step=0.01 ':'')+'value="'+esc(d[f[0]]||'')+'"'+(f[2]===1?' required':'')+'></label>').join('')
  +'<div class=fbtns><button class=add type=button onclick="snSaveEl(this)">حفظ</button><button class="add grey" type=button onclick="snCancel()">إلغاء</button></div></div></div>';
 return h}
window.snUseExisting=id=>{const fn=window['snPick_'+snTag];snOn='';snD=null;snDup=null;if(fn)fn(+id);else render()};
window.snSave=ev=>{ev.preventDefault();snDo(Object.fromEntries(new FormData(ev.target)))};
window.snSaveEl=el=>snDo(snReadVals(el));
function snDo(f){const def=SN[snOn];if(!def)return;
 f.name=String(f.name||'').trim();
 if(!f.name)return toast('أدخل الاسم');
 const s=store();const dup=def.find(s,f);
 if(dup&&snDup!==dup.id){snDup=dup.id;snD=Object.assign({},f);return render()}
 const x=def.add(s,f);save(s);
 const tag=snTag;snOn='';snD=null;snDup=null;
 const fn=window['snPick_'+tag];
 if(fn)fn(x.id);else render();
 toast('اتحفظ — '+x.name)};
window.snPick_bookdoc=id=>{bookDoc=+id;render()};
window.snPick_admdept=id=>{if(window.admSetDept)admSetDept(+id);else{admDept=+id;render()}};
window.snPick_invclinic=id=>{if(window.invSet)invSet('clinic',+id);else render()};
window.snPick_claimpay=id=>{claimPayerId=+id;render()};
window.snPick_posup=id=>{poSup=+id;render()};
window.snPick_invsvc=id=>{if(window.invAddService)invAddService(+id)};
window.snPick_disitem=id=>{const s=store(),it=item(s,+id);if(!it)return render();
 const pr=+it.sell||0,ex=disLines.find(l=>l.item===it.id&&l.price===pr);
 if(ex)ex.qty++;else disLines.push({item:it.id,qty:1,price:pr});
 render()};

window.bookSave=ev=>{ev.preventDefault();if(!bookPid)return;
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const cl=+qClinic,date=TODAY();
 const no=todayAppts(s,cl).reduce((mx,a)=>Math.max(mx,+a.no||0),0)+1;
 const _fx=examFeeFor(s,cl,+f.doctor||0);
 const a={id:nid(s,'appts'),no:String(no),patient:+bookPid,clinic:cl,doctor:+f.doctor||0,date,time:f.time||NOWT(),
  status:'waiting',notes:String(f.notes||'').trim(),by:(curUser()||{}).u||'',created:Date.now(),
  fee:+_fx.price||0,feeName:_fx.name||'كشف',feeSvc:+_fx.svc||0};
 s.appts.push(a);save(s);
 /* 0.36.116: بعد الحجز — تأكيد واضح والرجوع لملف المريض بنفس السياق */
 window.bookDone={pid:+a.patient,clinic:+a.clinic,doctor:+a.doctor||0,time:a.time||'',no:a.no,date:a.date,id:a.id,fee:+a.fee||0};
 bookPid=null;bookMode=false;qClinic=null;bookClinicChosen=false;bookTime='';bookNote='';bookDoc='';
 go('patient-'+a.patient);toast('اتحجز — رقم الدور '+a.no)};
window.bookDoneClose=()=>{window.bookDone=null;render()};
window.apptCall=id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;
 s.appts.forEach(x=>{if(x.date===a.date&&+x.clinic===+a.clinic&&x.status==='called'&&x.id!==a.id)x.status='done'});
 a.status='called';a.calledAt=NOWT();save(s);render()};
window.callNext=()=>{const s=store(),cl=+qClinic,w=waitingList(s,cl);if(!w.length)return toast('لا توجد حد مستني');
 apptCall(w[0].id)};
window.apptDone=id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;a.status='done';a.doneAt=NOWT();save(s);render()};
window.apptCancel=async id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;
 if(!(await ask('سيُلغى الحجز.','إلغاء الحجز؟','الغي')))return;
 a.status='cancelled';a.cancelledAt=NOWT();save(s);render()};

/* ===== الفواتير ===== */
let invMonth=TODAY().slice(0,7), invQ='', invSt='', invDraft=null, invPid=null, invBack=0;
function VInvoices(){const s=store();
 const q=invQ.trim().toLowerCase();
 let list=s.invoices.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 if(invMonth)list=list.filter(v=>mkey(v.date)===invMonth);
 if(q)list=list.filter(v=>{const p=pat(s,v.patient);
  const _m=(s.subs||[]).find(m=>!m.deleted&&+m.patient===+v.patient)||null;
  return String(v.no||'').includes(q)||(p&&String(p.name||'').toLowerCase().includes(q))||(_m&&String(_m.no||'').toLowerCase().includes(q))});
 if(invSt==='due')list=list.filter(v=>invDue(s,v)>0);
 if(invSt==='paid')list=list.filter(v=>invDue(s,v)<=0);
 const tot=list.reduce((t,v)=>t+invTotal(v),0),due=list.reduce((t,v)=>t+invDue(s,v),0);
 let h='<div class=mtop><h3>🧾 الفواتير</h3>'+(canAct('invNew')?'<button class=add onclick="invDraft=null;invPid=null;go(\'inv-new\')">➕ فاتورة جديدة</button>':'')+'</div>';
 h+='<div class=filters><input placeholder="🔍 رقم الفاتورة أو اسم المريض أو رقم العضوية" value="'+esc(invQ)+'" oninput="invSearch(this.value)">'
  +'<select onchange="invSetMonth(this.value)">'+monthOpts(s,invMonth)+'</select>'
  +'<select onchange="invSetSt(this.value)"><option value="">الكل</option><option value="due" '+(invSt==='due'?'selected':'')+'>عليها باقي</option><option value="paid" '+(invSt==='paid'?'selected':'')+'>مدفوعة</option></select></div>';
 h+='<div class=cards><div class=card><small>عدد الفواتير</small><b>'+list.length+'</b></div>'
  +'<div class=card><small>الإجمالي</small><b>'+num(tot)+'</b></div>'
  +'<div class=card><small>الباقي على المرضى</small><b class="'+(due?'over':'')+'">'+num(due)+'</b></div></div>';
 if(!list.length)h+=emptyBox('🧾','مفيش فواتير في الفترة دي','جرّب توسّع الفترة، أو اعمل فاتورة جديدة من شاشة الفواتير.');
 else h+='<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>الإجمالي</th><th>المدفوع</th><th>الباقي</th><th></th></tr>'
  +list.slice(0,300).map(v=>{const p=pat(s,v.patient),due=invDue(s,v),paid=invPaid(s,v);
   return '<tr><td>'+esc(v.no)+'</td><td>'+fdate(v.date)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td>'
   +'<td>'+num(invTotal(v))+'</td><td>'+num(paid)+'</td><td'+(due>0?' class=over':'')+'>'+(due>0?num(due):'—')+'</td>'
   +'<td><button class="add sm" onclick="go(\'inv-'+v.id+'\')">عرض</button></td></tr>'}).join('')+'</table>';
 return h}
function monthOpts(s,cur){const set=new Set(s.invoices.map(v=>mkey(v.date)).filter(Boolean));set.add(TODAY().slice(0,7));
 return [...set].sort().reverse().map(m=>'<option value="'+m+'" '+(m===cur?'selected':'')+'>'+mname(m)+'</option>').join('')+'<option value="" '+(cur===''?'selected':'')+'>كل الشهور</option>'}
window.invSearch=v=>{invQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.invSetMonth=v=>{invMonth=v;render()};
window.invSetSt=v=>{invSt=v;render()};

/* فاتورة جديدة */
function newLine(sv){return {name:'',price:0,qty:1}}
function VInvNew(){const s=store(),c=s.cfg;
 if(!invDraft)invDraft={patient:invPid?+invPid:'',date:TODAY(),clinic:'',payer:'cash',payerName:'',items:[newLine(s)],disc:0,paid:'',notes:''};
 const d=invDraft;
 if(invPid&&!d.patient)d.patient=+invPid;
 const p=d.patient?pat(s,+d.patient):null;
 const sub=invSub(d),net=Math.max(0,r2(sub-(+d.disc||0)));
 /* 0.36.47: معاينة خصم الاشتراك قبل الحفظ عشان الموظف يشوفه */
 let _ctPrev=null;
 if(p){try{const _c=ctDiscCalc(s,{patient:+d.patient,items:d.items||[]});if(_c)_ctPrev=_c}catch(e){}}
 let h='<div class=crumb><a href="#" onclick="invDraft=null;invPid=null;go(\'invoices\');return false">← الفواتير</a></div>'
  +'<div class=wlcm>🧾 فاتورة جديدة <small>· رقم '+esc(+c.invno||1)+'</small></div>';
 if(_ctPrev)h+='<div class="panel" style="border-color:#0f7b4f;background:#f0fdf4"><b style="color:#0f7b4f">مريض مشترك — «'+esc(_ctPrev.type.name||'باقة')+'»</b>'
  +((_ctPrev.over&&_ctPrev.over.length)?'<p style="color:#b42318"><b>تحذير سقف الاستخدام الشهري:</b> '+_ctPrev.over.map(x=>esc(x.name)+' (المسموح '+x.cap+' في الشهر — استُخدم '+x.used+') بالسعر الكامل').join(' · ')+'</p>':'')
  +'<p class=hint>خصم الاشتراك: <b>'+num(_ctPrev.amt)+' ج</b> ('+_ctPrev.detail.map(x=>esc(x.name)+' '+x.rate+'%').join(' · ')+') — بينزل تلقائي في سطر «خصم اشتراك» عند الحفظ.</p></div>';
 /* اختيار المريض */
 if(!p){
  const q=(d.q||'').trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=sec><h3>'+ICO.users+' المريض</h3><div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون" value="'+esc(d.q||'')+'" oninput="invPatSearch(this.value)"></div>';
  h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="invPick('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختر</button></div>').join('')
    :'<p class=hint>لا توجد مريض بالاسم ده. <button class="add sm" onclick="qpStart(\'inv\')">➕ سجّله كمريض جديد</button></p>')
   :'<p class=hint>أدخل اسم المريض للبحث.</p>';
  h+='</div>';
 }else{
  h+='<div class=sec><p class=selp>'+ICO.users+' <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class="x" onclick="invDraft.patient=\'\';invDraft.q=\'\';render()">✕</button></p>'
   +'<div class=inl><label class=fl>التاريخ<input type=date value="'+esc(d.date)+'" onchange="invSet(\'date\',this.value)"></label>'
   +'<label class=fl>العيادة<select onchange="invSet(\'clinic\',this.value)"><option value="">—</option>'+s.clinics.map(cl=>'<option value="'+cl.id+'" '+(+d.clinic===cl.id?'selected':'')+'>'+esc(cl.name)+'</option>').join('')+'</select></label>'
   +'<button class="add sm" type=button onclick="snStart(\'clinic\',\'invclinic\')">➕ عيادة جديدة</button>'
   +(snOn==='clinic'?snForm():'')
   +'<label class=fl>جهة الدفع<select onchange="invSet(\'payer\',this.value)">'
   +Object.entries(PAYERS).map(([k,v])=>'<option value="'+k+'" '+(d.payer===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'
   +((d.payer&&d.payer!=='cash')?'<label class=fl>الجهة<select onchange="invSet(\'payerId\',this.value,1)"><option value="">— اختر جهة مسجلة —</option>'+(s.payers||[]).filter(payerActive).map(py=>'<option value="'+py.id+'" '+(+d.payerId===py.id?'selected':'')+'>'+esc(py.name)+(py.cover?' · '+py.cover+'%':'')+'</option>').join('')+'</select>'
     +'<button class="add sm" type=button onclick="snStart(\'payer\',\'invpay\')">➕ جهة جديدة</button></label>'
     +(snOn==='payer'?snForm():''):'')
   +'</div>';
  /* البنود */
  h+='<div class=sec><h3>💵 الخدمات</h3>';
  h+='<div class=srvbar>'+(s.services||[]).slice(0,12).map(sv=>'<button class=srv onclick="invAddService('+sv.id+')">'+esc(sv.name)+(sv.price?' · '+num(sv.price):'')+'</button>').join('')
   +'<button class="add sm" type=button onclick="snStart(\'service\',\'invsvc\')">➕ خدمة جديدة</button></div>';
  if(snOn==='service')h+=snForm();
  h+='<div id=lines>'+d.items.map((l,i)=>lineHtml(l,i)).join('')+'</div>'
   +'<button class="add grey sm" onclick="invAddLine()">＋ بند جديد</button></div>';
  h+='<div class=sec><label class=fl>خصم (جنيه)'+(canAct('discount')?'':' (غير مسموح)')+'<input type=number min=0 step=0.01 value="'+(+d.disc||0)+'" onchange="invSet(\'disc\',this.value,1)"'+(canAct('discount')?'':' disabled')+'></label>'
   +'<label class=fl>مدفوع حالاً<input type=number min=0 step=0.01 value="'+esc(d.paid)+'" oninput="invSet(\'paid\',this.value,1)" placeholder="'+(net||0)+'"></label>'
   +'<label class=fl>ملاحظة<input value="'+esc(d.notes||'')+'" oninput="invSet(\'notes\',this.value,1)" placeholder="اختياري"></label></div>';
  h+='<div class=invsum><div><span>الإجمالي قبل الخصم</span><b>'+num(sub)+'</b></div>'
   +'<div><span>الخصم</span><b>'+(+d.disc?num(d.disc):'—')+'</b></div>'
   +'<div class=grand><span>المطلوب</span><b>'+num(net)+' جنيه</b></div>'
   +'<div><span>المدفوع</span><b>'+num(+d.paid||0)+'</b></div>'
   +'<div><span>الباقي</span><b class="'+((net-(+d.paid||0))>0?'over':'')+'">'+num(Math.max(0,net-(+d.paid||0)))+'</b></div></div>';
  h+='<button class="add t13big" onclick="invSave()" '+(d.items.some(l=>l.name&&+l.price>=0)?'':'disabled')+'>💾 حفظ الفاتورة وطباعتها</button>';
 }
 return h}
function lineHtml(l,i){const s=store();
 return '<div class=line><input class=ln placeholder="الخدمة" value="'+esc(l.name)+'" oninput="invLine('+i+',\'name\',this.value)" list=srvlist>'
  +'<input class=lq type=number min=0 step=1 value="'+esc(l.qty)+'" oninput="invLine('+i+',\'qty\',this.value,1)" title="العدد">'
  +'<input class=lp type=number min=0 step=0.01 value="'+esc(l.price)+'" oninput="invLine('+i+',\'price\',this.value,1)" title="السعر">'
  +'<b class=lt>'+num((+l.qty||0)*(+l.price||0))+'</b>'
  +'<button class=x onclick="invDelLine('+i+')">✕</button></div>'}
window.invPatSearch=v=>{if(!invDraft)return;invDraft.q=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.invPick=id=>{invDraft.patient=+id;invDraft.q='';invPid=null;render()};
window.snPick_invpat=id=>{if(window.invPick)invPick(+id)};
window.snPick_invpay=id=>{const s=store(),py=(s.payers||[]).find(x=>x.id===+id);if(!py)return render();
 if(invDraft){invDraft.payerId=py.id;invDraft.payerName=py.name;invDraft.payer=(py.kind==='ins')?'ins':'company'}
 render()};
window.invSet=(k,v,n,txt)=>{if(!invDraft)return;invDraft[k]=(n&&!txt)?+v:v;render()};
window.invLine=(i,k,v,n)=>{if(!invDraft)return;invDraft.items[i][k]=n?+v:v;
 if(k==='name'){const sv=store().services.find(x=>x.name===v);if(sv&&!+invDraft.items[i].price)invDraft.items[i].price=sv.price}
 render()};
window.invDelLine=i=>{invDraft.items.splice(i,1);if(!invDraft.items.length)invDraft.items.push(newLine());render()};
window.invAddLine=()=>{invDraft.items.push(newLine());render()};
window.invAddService=id=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv||!invDraft)return;
 const _pr=priceFor(s,invDraft.patient,sv.name,sv.price);
 const ex=invDraft.items.find(l=>l.name===sv.name&&+l.price===+_pr);
 if(ex)ex.qty=(+ex.qty||0)+1;
 else{const empty=invDraft.items.find(l=>!l.name);if(empty){empty.name=sv.name;empty.price=_pr;empty.qty=1;empty.sid=sv.id}else invDraft.items.push({name:sv.name,price:_pr,qty:1,sid:sv.id})}
 render()};
window.invSave=async()=>{const s=store(),d=invDraft;if(!d||!d.patient)return warn('اختر المريض الأول','المريض');
 if(!d.editing&&dayLocked(s,d.date||TODAY()))return warn(lockedMsg(d.date||TODAY()),'اليوم مقفول');
 if(d.payer&&d.payer!=='cash'&&!(+d.payerId))return warn('اختر الجهة من القائمة (أو أضف جهة جديدة) — الفاتورة لن تُحسب تأمينًا بدون جهة مسجلة','الجهة');
 const items=d.items.filter(l=>l.name&&+l.qty>0).map(l=>{const nm=String(l.name).trim();
  const sv=(s.services||[]).find(x=>x.name===nm);
  return {name:nm,price:+l.price||0,qty:+l.qty||1,code:svcRevCode(s,sv),sid:sv?+sv.id:0}});
 if(!items.length)return warn('أضف خدمة واحدة على الأقل','الفاتورة');
 {const _ov=(invDraft.items||[]).filter(l=>l&&l.ctOver);
  if(_ov.length)return warn('الكمية أكبر من رصيد الباقة: '+_ov.map(l=>l.name+' (المتاح '+num(l.left||0)+')').join(' · ')+' — قلّل الكمية أو اعملها فاتورة منفصلة بالسعر العادي.','تجاوز حد الباقة')}
 if(d.editing){const ex=s.invoices.find(x=>x.id===+d.editing);
  if(ex){
   const _paidNow=r2((s.pays||[]).filter(p=>+p.invoice===+ex.id).reduce((t,p)=>t+(+p.amt||0),0));
   const _prev=Object.assign({},ex,{items:items,vat:invVatCalc(s,items),disc:canAct('discount')?(+d.disc||0):ex.disc});
   applyPayer(s,_prev);recalcVat(s,_prev);
   if(_paidNow>0&&r2(invTotal(_prev))+0.01<_paidNow)
    return warn('الفاتورة الجديدة إجماليها '+num(invTotal(_prev))+' ج والمدفوع عليها '+num(_paidNow)+' ج. مينفعش تخفض الفاتورة تحت المدفوع — اعمل مرتجع أو تسوية فرق.','تعديل مرفوض');
   ex.patient=+d.patient;ex.date=d.date||ex.date;ex.clinic=+d.clinic||0;ex.items=items;ex.vat=invVatCalc(s,items);
   ex.disc=canAct('discount')?(+d.disc||0):ex.disc;ex.notes=String(d.notes||'').trim();
   ex.payer=d.payer||'cash';ex.payerId=+d.payerId||0;ex.payerName=String(d.payerName||'').trim();
   applyPayer(s,ex);ctApplyToInvoice(s,ex);
   if(ex.ctOver&&ex.ctOver.length)return warn('الكمية أكبر من رصيد الباقة: '+ex.ctOver.map(x=>x.name+' (المتاح '+num(x.left||0)+')').join(' · ')+' — قلّل الكمية أو اعملها فاتورة منفصلة بالسعر العادي.','تجاوز حد الباقة');
   recalcVat(s,ex);try{settlePrepay(s,ex.patient,'فاتورة '+ex.no)}catch(e){}
   if(d.paid!=='')ex.paid=Math.max(0,+d.paid||0);
   AUD('edit','فاتورة',ex.id,'تعديل فاتورة '+ex.no+' — '+(pat(s,ex.patient)||{}).name+' — '+num(invTotal(ex))+' ج');
   save(s);invDraft=null;invPid=null;go('inv-'+ex.id);toast('اتعدلت الفاتورة رقم '+ex.no);return}}
 const _zero=items.every(it=>!((+it.price||0)>0));
 if(_zero&&!(await ask('كل بنود الفاتورة بسعر صفر — الإجمالي صفر جنيه. تُحفظ بهذه الصورة؟','فاتورة بقيمة صفر','احفظ')))return;
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+d.patient,date:d.date||TODAY(),clinic:+d.clinic||0,
  items,disc:canAct('discount')?(+d.disc||0):0,paid:Math.max(0,+d.paid||0),notes:String(d.notes||'').trim(),
  payer:d.payer||'cash',payerId:+d.payerId||0,payerName:String(d.payerName||'').trim(),
  by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
 v.vat=invVatCalc(s,items);
 if(canAct('discount')&&(+d.paid||0)>0&&r2((+d.paid||0))>invTotal(Object.assign({},v,{vat:v.vat}))+0.01){
  if(!(await ask('المدفوع ('+num(+d.paid)+' ج) أكبر من إجمالي الفاتورة. تسجّل كما هو؟','المدفوع أكبر من الإجمالي','سجّل')))return}
 applyPayer(s,v);ctApplyToInvoice(s,v);
 if(v.ctOver&&v.ctOver.length)return warn('الكمية أكبر من رصيد الباقة: '+v.ctOver.map(x=>x.name+' (المتاح '+num(x.left||0)+')').join(' · ')+' — قلّل الكمية أو اعملها فاتورة منفصلة بالسعر العادي.','تجاوز حد الباقة');
 recalcVat(s,v);
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);applyRetCredit(s,v.patient);settlePrepay(s,v.patient,'فاتورة '+v.no)
 AUD('add','فاتورة',v.id,'فاتورة '+v.no+' — '+(pat(s,v.patient)||{}).name+' — '+num(invTotal(v))+' ج'+(isCash(v)?' نقدي':' — '+payerTxt(v)));
 /* 0.36.117: ربط الخدمات اللي جوه الفاتورة بحساب المريض عشان ما تتطلبش مرتين */
 try{
  const _ids=(d.items||[]).map(x=>+x.charge||0).filter(Boolean);
  if(_ids.length){s.charges=(s.charges||[]).map(c=>_ids.indexOf(+c.id)>=0?Object.assign({},c,{invId:v.id}):c)}
 }catch(e){}
 const _back=+invBack||0;
 save(s);invDraft=null;invPid=null;invBack=0;
 if(_back){go('patient-'+_back);toast('اتحفظت الفاتورة رقم '+v.no)}
 else{go('inv-'+v.id);toast('اتحفظت الفاتورة رقم '+v.no);setTimeout(()=>{try{window.print()}catch(e){}},500)}};

/* عرض/طباعة الفاتورة */
function VInv(id){const h=VInvCore(id);
 /* 0.36.90: VInvCore بيرجّع مستند كامل بترويسته — ممنوع نلفّه تاني (كانت الترويسة تطلع مرتين) */
 if(h.indexOf('doc-wrap')>=0)return h;
 return (h.indexOf('class=inv')>=0)?PRINT.wrapDoc(h,'فاتورة'):h}
function VInvCore(id){const s=store(),c=s.cfg,v=s.invoices.find(x=>x.id===id);
 if(!v)return '<p class=hint>الفاتورة غير موجودة. <a href="#" onclick="go(\'invoices\');return false">رجوع</a></p>';
 const p=pat(s,v.patient),due=invDue(s,v),paid=invPaid(s,v),sub=invSub(v);
 const pays=(s.pays||[]).filter(x=>x.invoice===v.id);
 const meta=['فاتورة رقم : <b>'+esc(v.no)+'</b>','التاريخ : '+fdate(v.date)]
  .concat(v.clinic?[esc(clinicName(s,v.clinic))]:[]);
 const adm=(s.admissions||[]).filter(a=>+a.patient===+v.patient).sort((a,b)=>String(b.dateIn).localeCompare(String(a.dateIn)))[0];
 const admLine=adm?('<div class=inv-pt style="margin-top:6px">'
   +'<div>القسم : <b>'+esc(deptName(s,adm.dept))+'</b></div>'
   +'<div>السرير : <b>'+esc(bedName(s,adm.bed))+'</b>'+(adm.roomTypeName?' — '+esc(adm.roomTypeName):'')+'</div>'
   +(adm.doctor?'<div>الطبيب المعالج : <b>'+esc(adm.doctor)+'</b></div>':'')
   +'<div>دخول : '+fdate(adm.dateIn)+' '+esc(adm.atIn||'')+' — خروج : '+(adm.dateOut?fdate(adm.dateOut)+' '+esc(adm.atOut||''):'لم يخرج')+'</div>'
   +((adm.nights||adm.days)?'<div>مدة الإقامة : <b>'+num(adm.nights)+' ليلة / '+num(adm.days)+' يوم</b></div>':'')
   +'</div>'):'';
 const pt=admLine+'<div class=inv-pt><div>المريض : <b>'+esc(p?p.name:'—')+'</b></div>'
  +(p&&p.no?'<div>ملف : <b>'+esc(p.no)+'</b></div>':'')
  +(p&&p.phone?'<div dir=ltr>'+esc(p.phone)+'</div>':'')
  +'<div>جهة الدفع : <b>'+esc(payerTxt(v))+'</b></div>'
  +(+v.compShare>0?'<div>تحمل الجهة : <b>'+num(v.compShare)+' ج</b> — على المريض : <b>'+num(invTotal(v)-v.compShare)+' ج</b></div>':'')+'</div>';
 const items=PRINT.tbl([{t:'م',w:'6%'},{t:'البيان',w:'44%'},{t:'العدد',w:'12%'},{t:'السعر',w:'19%'},{t:'الإجمالي'}],
  v.items.map((it,i)=>[String(i+1),it.name,num(it.qty),num(it.price),{html:'<b>'+num((+it.price||0)*(+it.qty||0))+'</b>'}]));
 const totals=[]
  .concat((+v.disc||0)?[{k:'الإجمالي',v:sub},{k:'الخصم',v:v.disc}]:[])
  .concat((+v.vat||0)?[{k:'ضريبة القيمة المضافة',v:v.vat}]:[])
  .concat((+v.ctDisc||0)?[{k:'خصم اشتراك — '+((ctType(s,((ctFor(s,v.patient)||{}).type))||{}).name||'باقة'),v:v.ctDisc}]:[])
  .concat([{k:'الإجمالي المستحق',v:invTotal(v),grand:true}])
  .concat((+v.retUse>0)?[{k:'خصم من رصيد مرتجع',v:v.retUse}]:[])
  .concat([{k:'المدفوع',v:paid}])
  .concat(retSumOf(s,v.id)>0?[{k:'مرتجعات (إشعار دائن)',v:retSumOf(s,v.id)}]:[])
  .concat(due>0?[{k:'الباقي',v:due}]:[]);
 return PRINT.doc({meta,
  body:pt+items,
  totals,
  after:'<div class=inv-words><b>المبلغ بالحروف :</b> '+esc(tafqeet(invTotal(v)))+'</div>',
  note:[v.notes,c.footer].filter(Boolean).join(' — '),
  signs:['الخزنة','المريض']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(due>0&&canAct('collect')?'<button class="add sm" onclick="collect('+v.id+')">💵 تحصيل '+num(due)+'</button> ':'')
 +(canAct('invNew')?'<button class="add sm grey" onclick="invEdit('+v.id+')">✏ تعديل</button> ':'')
 +(canAct('delInv')?'<button class=x onclick="invDel('+v.id+')">حذف</button> ':'')
 +'<button class="add sm grey" onclick="go(\'invoices\')">رجوع</button> <span class=hint>'+(due<=0?'✅ مدفوعة':'⏳ باقي '+num(due))+'</span></div>'
 +(pays.length?'<div class="panel noprint"><h4>التحصيلات</h4>'+pays.map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><small>'+esc(x.by||'')+'</small></span><b>'+num(x.amt)+'</b></div>').join('')+'</div>':'')}
window.invEdit=id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 invDraft={patient:v.patient,date:v.date,clinic:v.clinic||'',items:v.items.map(i=>({name:i.name,price:i.price,qty:i.qty})),disc:v.disc||0,paid:'',notes:v.notes||'',editing:id};
 go('inv-new')};
window.collect=async id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 const _dg=assertDayOpen(s,TODAY(),'تحصيل');if(!_dg.ok)return;
 const due=invDue(s,v);
 const val=await prompt2('المبلغ المحصّل (الباقي '+num(due)+')',String(due));
 if(val===null)return;
 const chk=moneyNum(val,'المبلغ المحصّل');
 if(!chk.ok)return warn(chk.msg,'التحصيل');
 const amt=chk.val;
 if(amt>due+0.001)return warn('المبلغ '+num(amt)+' ج أكبر من الباقي على الفاتورة ('+num(due)+' ج). سجّل الباقي بس — وأي زيادة تتحول لرصيد للمريض بتسوية منفصلة.','تحصيل أكبر من الباقي');
 const py={id:nid(s,'pays'),invoice:+id,amt:r2(amt),date:_dg.date,at:NOWT(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.pays.push(py);
 AUD('pay','تحصيل',v.id,'تحصيل '+num(r2(amt))+' ج على فاتورة '+v.no+' — '+(pat(s,v.patient)||{}).name);
 save(s);toast('تم التسجيل التحصيل');render()};
window.invDel=async id=>{if(!canAct('delInv'))return toast('غير مسموح');
 const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 if(dayLocked(s,v.date))return warn(lockedMsg(v.date),'اليوم مقفول');
 if(!(await ask('الفاتورة رقم '+v.no+' ستُحذف، ومعها التحصيلات المرتبطة بها.','حذف الفاتورة؟','احذف')))return;
 AUD('del','فاتورة',v.id,'حذف فاتورة '+v.no+' — '+(pat(s,v.patient)||{}).name+' — '+num(invTotal(v))+' ج');
 softDel(s,'invoices',id);softDelWhere(s,'pays',p=>+p.invoice===+id);save(s);go('invoices');toast('اتحذفت')};

/* ===== المخزون والصيدلية ===== */
let stkQ='';
function VStock(){const s=store();
 const q=stkQ.trim().toLowerCase();
 let list=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 if(q)list=list.filter(i=>String(i.name||'').toLowerCase().includes(q)||String(i.cat||'').toLowerCase().includes(q));
 /* 0.36.5: تقييم المخزون بتكلفة الحركة المسجلة وقتها (مش بسعر الشراء الحالي) */
 const val=s.items.reduce((t,i)=>t+r2(stockQty(s,i.id)*stockUnitCost(s,i.id)),0);
 const valM=stockValMethod(s)==='avg'?'متوسط مرجّح':'آخر سعر شراء';
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=mtop><h3>💊 المخزون والصيدلية ('+s.items.length+')</h3>'
  +(canAct('stockEdit')?'<button class=add onclick="go(\'item-new\')">➕ صنف جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>قيمة المخزون (بسعر الشراء)</small><b>'+num(val)+'</b></div>'
  +'<div class=card><small>أصناف</small><b>'+s.items.length+'</b></div>'
  +'<div class=card><small>قربت تخلص</small><b class="'+(low.length?'over':'')+'">'+low.length+'</b></div>'
  +'<div class=card onclick="go(\'expiring\')" style="cursor:pointer"><small>قربت تنتهي / منتهية</small><b class="'+(expSoon(s).length?'over':'')+'">'+expSoon(s).length+'</b></div></div>';
 h+='<div class=quick>'+(canAct('stockEdit')?'<button class="add qbtn2" onclick="go(\'dispense\')">💊 صرف دواء لمريض</button>':'')+VStockButtons(s)+'</div>';
 h+='<div class=filters><input placeholder="🔍 بحث بالصنف" value="'+esc(stkQ)+'" oninput="stkSearch(this.value)"></div>';
 if(!list.length)h+='<p class=hint>'+(s.items.length?'لا توجد نتايج.':'لا توجد أصناف — اضغط «صنف جديد».')+'</p>';
 else h+='<table class=ptbl><tr><th>الصنف</th><th>الرصيد</th><th>متاح (غير منتهي)</th><th>منتهي</th><th>الوحدة</th><th>سعر البيع</th><th></th></tr>'
  +list.slice(0,300).map(i=>{const qy=stockQty(s,i.id),av=stockAvail(s,i.id),ex=stockExpired(s,i.id),lo=av<=(+i.min||0);
   return '<tr><td><b>'+esc(i.name)+'</b>'+(i.cat?' <small class=hint>'+esc(i.cat)+'</small>':'')+'</td>'
   +'<td><b>'+num(qy)+'</b></td>'
   +'<td'+(lo?' class=over':'')+'><b>'+num(av)+'</b></td>'
   +'<td'+(ex>0?' class=over':'')+'>'+(ex>0?num(ex):'—')+'</td>'
   +'<td>'+esc(i.unit||'')+'</td><td>'+num(i.sell)+'</td>'
   +'<td><button class="add sm" onclick="go(\'item-'+i.id+'\')">عرض</button></td></tr>'}).join('')+'</table>';
 /* 0.36.7: تقرير الصلاحية — دفعات منتهية أو قاربت */
 const soon=[];(s.items||[]).forEach(it=>lotsOf(s,it.id).forEach(l=>{
  if(!l.exp)return;const d=dayDiff(l.exp,TODAY());
  if(d!==null&&d<=90)soon.push({it:it.name,id:it.id,batch:l.batch,exp:l.exp,qty:l.qty,d})}));
 if(soon.length){
  soon.sort((a,b)=>a.d-b.d);
  h+='<div class=sec><h3>تقرير الصلاحية (٩٠ يوم)</h3><table class=ptbl><tr><th>الصنف</th><th>التشغيلة</th><th>الانتهاء</th><th>الكمية</th><th>الحالة</th></tr>'
   +soon.slice(0,50).map(x=>'<tr><td>'+esc(x.it)+'</td><td dir=ltr>'+esc(x.batch||'—')+'</td><td dir=ltr>'+esc(x.exp)+'</td><td>'+num(x.qty)+'</td>'
    +'<td'+(x.d<0?' class=over':'')+'>'+(x.d<0?'منتهي':'باقي '+x.d+' يوم')+'</td></tr>').join('')+'</table>'
   +'<p class=hint>الصرف بياخد من الدفعات غير المنتهية فقط (الأقرب انتهاءً أولًا)، والصنف الذي كل رصيده منتهٍ لا يُصرف.</p>';
  if(canAct('stockEdit')){
   h+='<table class=ptbl><tr><th>الصنف</th><th>التشغيلة</th><th>الكمية</th><th>الإتلاف</th></tr>'
    +soon.filter(x=>x.d<0).slice(0,50).map(x=>'<tr><td>'+esc(x.it)+'</td><td dir=ltr>'+esc(x.batch||'—')+'</td><td>'+num(x.qty)+'</td>'
     +'<td><button class="add sm grey" onclick="stkDispose('+x.id+',\''+esc(String(x.batch||''))+'\','+x.qty+')">🗑 إتلاف بموافقة</button></td></tr>').join('')+'</table>';}
  h+='</div>';
 }
 return h}
/* 0.36.15: إتلاف دفعة منتهية — بموافقة مدير مسجّلة، وحركة مخزون + قيد تكلفة */
window.stkDispose=async(itemId,batch,qty)=>{const s=store();
 if(!canAct('stockEdit'))return toast('غير مسموح');
 const it=item(s,itemId);if(!it)return;
 const q=await prompt2('الكمية المطلوب إتلافها (المتاح في التشغيلة: '+qty+')',String(qty));if(q===null)return;
 const n=r2(+String(q).replace(/[^0-9.]/g,'')||0);
 if(!(n>0))return warn('أدخل كمية صحيحة','الإتلاف');
 if(n>qty)return warn('الكمية أكبر من المتاح في التشغيلة ('+qty+')','الإتلاف');
 const why=await prompt2('سبب الإتلاف (منتهي الصلاحية / تلف / سحب من السوق)','منتهي الصلاحية');if(why===null||!String(why).trim())return;
 if(!(await ask('هيتسجل إتلاف '+n+' من «'+it.name+'» تشغيلة '+(batch||'بدون')+'. الموافقة تُسجَّل باسمك في سجل التدقيق.','تأكيد الإتلاف','اتلف')))return;
 const mv={id:nid(s,'moves'),item:+itemId,type:'out',qty:n,date:TODAY(),at:NOWT(),batch:String(batch||''),
  note:'إتلاف صلاحية — '+String(why).trim(),disposal:true,by:(curUser()||{}).name||''};
 s.moves.push(mv);
 s.disposals=s.disposals||[];
 s.disposals.push({id:nid(s,'disposals'),date:TODAY(),item:+itemId,itemName:it.name,batch:String(batch||''),
  qty:n,reason:String(why).trim(),by:(curUser()||{}).name||'',at:NOWT()});
 AUD('del','إتلاف مخزون',mv.id,'إتلاف '+n+' من '+it.name+' (تشغيلة '+(batch||'—')+') — '+String(why).trim());
 save(s);render();toast('اتسجل الإتلاف '+n)};
window.stkSearch=v=>{stkQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};

function VItem(id){const s=store();const isNew=!id;const it=isNew?null:item(s,id);
 if(!isNew&&!it)return '<p class=hint>الصنف غير موجود. <a href="#" onclick="go(\'stock\');return false">رجوع</a></p>';
 const qy=isNew?0:stockQty(s,it.id);
 const mv=isNew?[]:(s.moves||[]).filter(m=>m.item===it.id).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 let h='<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
 +'<form class=fcard onsubmit="itemSave(event,'+(isNew?0:it.id)+')"><h3>'+(isNew?'➕ صنف جديد':'💊 '+esc(it.name))+'</h3>'
 +'<label>اسم الصنف<input name=name value="'+esc(isNew?'':it.name)+'" required autofocus></label>'
 +'<label>الوحدة<input name=unit list=dlunit value="'+esc(isNew?'علبة':(it.unit||''))+'" placeholder="أدخل أو اختر"><datalist id=dlunit>'+dlOpts(UNITS.concat((s.items||[]).map(x=>x.unit)))+'</datalist></label>'
 +'<label>التصنيف<input name=cat list=dlcat value="'+esc(isNew?'':(it.cat||''))+'" placeholder="أدخل أو اختر"><datalist id=dlcat>'+dlOpts(ITEMCATS.concat((s.items||[]).map(x=>x.cat)))+'</datalist></label>'
 +'<label>سعر الشراء<input name=buy type=number min=0 step=0.01 value="'+(isNew?'':(+it.buy||0))+'"></label>'
 +'<div class=inl><label class=fl>المادة الفعالة (لتحذير التكرار)<input name=ing value="'+(isNew?'':esc(it.ing||''))+'" placeholder="paracetamol"></label>'
 +'<label class=fl>البدائل (أسماء مفصولة بفاصلة)<input name=alt value="'+(isNew?'':esc(it.alt||''))+'"></label></div>'
 +'<label>سعر البيع<input name=sell type=number min=0 step=0.01 value="'+(isNew?'':(+it.sell||0))+'"></label>'
 +'<label>نسبة الضريبة % (اختياري — لو فاضية بتاخد نسبة الإعدادات)<input name=vat type=number min=0 max=100 step=0.01 value="'+((!isNew&&it.vat!=null&&it.vat!=='')?(+it.vat):'')+'" placeholder="—"></label>'
 +'<label>الحد الأدنى (ينبهك لما يقل)<input name=min type=number min=0 step=1 value="'+(isNew?0:(+it.min||0))+'"></label>'
 +'<label>المورد الأساسي (اختياري)<select name=sup><option value=0>—</option>'+(s.suppliers||[]).map(x=>'<option value="'+x.id+'"'+((!isNew&&+it.sup===x.id)?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>'
 +'<div class=fbtns><button class=add>حفظ الصنف</button><button class="add grey" type=button onclick="go(\'stock\')">رجوع</button></div></form>';
 if(!isNew){
  h+='<div class=sec><h3>📦 حركة المخزون — الرصيد الحالي <b>'+num(qy)+'</b> '+esc(it.unit||'')+'</h3>';
  if(canAct('stockEdit'))h+='<form class=inl onsubmit="moveSave(event,'+it.id+')">'
   +'<select name=type><option value=in>تسوية وارد (رصيد بداية التشغيل / تصحيح)</option><option value=out>تسوية منصرف (تلف / تصحيح)</option></select>'
   +'<label class=fl style="max-width:150px"><input type=checkbox name=open value=1> رصيد بداية التشغيل</label>'
   +'<input name=qty type=number min=0 step=1 placeholder="الكمية" required>'
   +'<input name=batch placeholder="رقم التشغيلة (اختياري)" style="max-width:170px">'
   +'<input name=exp type=date title="تاريخ الانتهاء" style="max-width:160px">'
   +'<input name=note placeholder="البيان (مورد، فاتورة شراء، تلف…)">'
   +'<button class=add>تسجيل الحركة</button></form>'
   +'<p class=hint>الشراء من مورد بيتسجل من شاشة «المشتريات» — هنا للتسويات والرصيد الافتتاحي فقط.</p>';
  h+=mv.length?'<table class=ptbl><tr><th>التاريخ</th><th>النوع</th><th>الكمية</th><th>البيان</th><th>بواسطة</th></tr>'
   +mv.slice(0,60).map(m=>'<tr><td>'+fdate(m.date)+'</td><td>'+(m.type==='in'?'وارد':(m.patient?'صرف لمريض':'منصرف'))+'</td>'
   +'<td'+(m.type==='out'?' class=over':'')+'>'+(m.type==='out'?'-':'+')+num(m.qty)+'</td><td><small>'+esc(m.note||'')+'</small></td><td><small>'+esc(m.by||'')+'</small></td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد حركات بعد.</p>';
  h+='</div>';
 }
 return h}
window.itemSave=(ev,id)=>{ev.preventDefault();if(!canAct('stockEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم الصنف','الاسم');
 let it=id?item(s,id):null;
 if(!it){it={id:nid(s,'items'),name,unit:'',cat:'',buy:0,sell:0,min:0,created:TODAY()};s.items.push(it)}
 it.name=name;it.unit=String(f.unit||'').trim();it.cat=String(f.cat||'').trim();
 it.buy=+f.buy||0;it.sell=+f.sell||0;it.min=+f.min||0;it.sup=+f.sup||0;
 it.ing=String(f.ing||'').trim();it.alt=String(f.alt||'').trim();
 if(f.vat!=null&&String(f.vat)!=='')it.vat=Math.max(0,Math.min(100,+f.vat||0));
 AUD(id?'edit':'add','صنف',it.id,(id?'تعديل ':'إضافة ')+it.name);save(s);toast('اتحفظ ✅');go('item-'+it.id)};
window.moveSave=(ev,id)=>{ev.preventDefault();if(!canAct('stockEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const qty=+f.qty||0;if(!(qty>0))return warn('أدخل كمية صح','الكمية');
 const _lk=countLockFor(s,[+id]);if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 const _m={id:nid(s,'moves'),item:+id,type:f.type==='out'?'out':'in',qty,date:TODAY(),at:NOWT(),
  note:String(f.note||'').trim(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 if(f.open&&_m.type==='in')_m.note='رصيد بداية التشغيل'+(_m.note?' — '+_m.note:''); /* 0.36.5: الرصيد الافتتاحي يقفل على رأس المال */
 _m.cost=(()=>{const it=(s.items||[]).find(x=>+x.id===+id);return it?(+it.buy||0):0})();
 if(_m.type==='in'){
  _m.batch=String(f.batch||'').trim();
  _m.exp=String(f.exp||'').trim();
  if(_m.exp&&!/^\d{4}-\d{2}-\d{2}$/.test(_m.exp))return warn('تاريخ الانتهاء غير صحيح','تاريخ الانتهاء');
  if(_m.exp&&_m.exp<addDays(TODAY(),-1))return warn('التاريخ هذا في الماضي — راجع تاريخ الانتهاء','تاريخ الانتهاء');
 }
 s.moves.push(_m);
 save(s);toast('تم تسجيل الحركة');render()};

/* صرف دواء لمريض + فاتورة */
let disPid=null,disQ='',disLines=[],disPaid='';
function VDispense(){const s=store();
 let h='<div class=crumb><a href="#" onclick="disPid=null;disLines=[];go(\'stock\');return false">← المخزون</a></div>'
  +'<div class=wlcm>💊 صرف دواء لمريض</div>';
 if(!disPid){
  const q=disQ.trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=filters><input placeholder="🔍 ابحث باسم المريض" value="'+esc(disQ)+'" oninput="disSearch(this.value)"><button class="add sm" type=button onclick="qpStart(\'disp\')">➕ مريض جديد</button></div>';
  h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="disPick('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختر</button></div>').join('')
   :'<p class=hint>لا توجد مريض بالاسم ده.</p>'):'<p class=hint>أدخل اسم المريض.</p>';
  if(qpOn==='disp')h+=qpForm();
  return h;
 }
 const p=pat(s,disPid);
 h+='<p class=selp>'+ICO.users+' <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+'</small> <button type=button class="x" onclick="disPid=null;render()">✕</button></p>';
 h+='<div class=sec><h3>➕ أضف صنف</h3><form class=inl onsubmit="disAdd(event)">'
  +'<select name=item style="flex:3">'+s.items.map(i=>'<option value="'+i.id+'">'+esc(i.name)+' — رصيد '+num(stockQty(s,i.id))+'</option>').join('')+'</select>'
  +'<input name=qty type=number min=1 step=1 value=1 style="max-width:90px">'
  +'<input name=price type=number min=0 step=0.01 placeholder="السعر" style="max-width:110px">'
  +'<button class=add>＋</button></form></div>';
 const tot=disLines.reduce((t,l)=>t+l.qty*l.price,0);
 h+='<div class=sec><h3>🛒 الذي هيتصرف</h3>'
  +(disLines.length?'<p class=hint>'+disLines.map(l=>{const ls=lotsOf(s,l.item);const nx=ls[0];
    if(!nx)return esc(l.name)+': لا توجد تشغيلة مسجلة';
    const st=lotStatus(nx.exp);
    return esc(l.name)+': يُصرف من '+(nx.batch?'تشغيلة '+esc(nx.batch):'أقدم رصيد')+(nx.exp?' — ينتهي '+fdate(nx.exp)+' ('+st.txt+')':'')}).join(' • ')+'</p>':'')
  +(disLines.length?'<table class=ptbl><tr><th>الصنف</th><th>العدد</th><th>السعر</th><th>الإجمالي</th><th></th></tr>'
   +disLines.map((l,i)=>'<tr><td>'+esc(l.name)+'</td><td>'+l.qty+'</td><td>'+num(l.price)+'</td><td>'+num(l.qty*l.price)+'</td><td><button class=x onclick="disDel('+i+')">✕</button></td></tr>').join('')+'</table>'
   +'<div class=invsum><div class=grand><span>الإجمالي</span><b>'+num(tot)+' جنيه</b></div></div>'
   +'<label class=fl>مدفوع حالاً<input type=number min=0 step=0.01 value="'+esc(disPaid)+'" oninput="disSetPaid(this.value)"></label>'
   +'<button class="add t13big" onclick="disSave()">💾 صرف + فاتورة</button>'
   :'<p class=hint>أضف أصناف من فوق.</p>')+'</div>';
 return h}
window.disSearch=v=>{disQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.disPick=id=>{disPid=+id;disQ='';disLines=[];disPaid='';render()};
window.disAdd=ev=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const it=item(s,+f.item);if(!it)return;
 const qty=+f.qty||1,price=f.price!==''?(+f.price||0):(+it.sell||0);
 const ex=disLines.find(l=>l.item===it.id&&l.price===price);
 if(ex)ex.qty+=qty;else disLines.push({item:it.id,name:it.name,qty,price});
 render()};
window.disDel=i=>{disLines.splice(i,1);render()};
window.disSetPaid=v=>{disPaid=v};
window.disSave=async()=>{const s=store();if(!disPid||!disLines.length)return;
 /* 0.11.0: تنبيه تعارض مع الحساسية المسجلة في الملف الطبي */
 const _al=(s.allergies||[]).filter(a=>+a.patient===+disPid);
 const _hit=[];
 for(const l of disLines){const hs=allergyHit(_al,l.name);
  for(const a of hs)_hit.push('«'+l.name+'» ↔ حساسية '+a.substance+' ('+(a.severity||'')+')')}
 if(_hit.length){
  const ok=await ask('⚠️ المريض عنده حساسية مسجلة:\n'+_hit.join('\n')+'\n\nمتأكد إنك مطلوب تصرف الأصناف دي؟','تحذير حساسية','صرف برغم التحذير');
  if(!ok)return;
  AUD('dispAllergy','صرف',disPid,'صرف برغم حساسية — '+_hit.join(' | '));
 }
 const short=disLines.filter(l=>stockQty(s,l.item)<l.qty);
 if(short.length){const names=short.map(l=>l.name+' (المتاح '+num(stockQty(s,l.item))+')').join('، ');
  if(!(await ask('الرصيد غير كافٍ في: '+names+'. تحب تصرف أيضًا؟','الرصيد قليل','صرف أيضًا')))return}
 const _lk=countLockFor(s,disLines.map(l=>+l.item));if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 /* 0.11.0: صرف الأقدم انتهاءً أولاً (FEFO) — وتحذير لو الذي هيطلع منتهي الصلاحية */
 const _exp=[];
 for(const l of disLines){const ls=lotsOf(s,l.item);
  const pick=[];let need=l.qty;
  for(const lot of ls){if(need<=0)break;const take=Math.min(need,lot.qty);pick.push({lot,take});need-=take}
  l.fefo=pick;
  for(const x of pick){const st=lotStatus(x.lot.exp);
   if(st.k==='exp')_exp.push(l.name+(x.lot.batch?' (تشغيلة '+x.lot.batch+')':'')+' — انتهاء '+fdate(x.lot.exp));}
 }
 if(_exp.length){
  const ok=await ask('⚠️ الأصناف هذه هتتصرف من تشغيلات منتهية الصلاحية:\n'+_exp.join('\n')+'\n\nمتأكد؟','صلاحية منتهية','صرف برغم الانتهاء');
  if(!ok)return;
  AUD('dispExpired','صرف',disPid,'صرف من تشغيلة منتهية — '+_exp.join(' | '));
 }
 const tot=disLines.reduce((t,l)=>t+l.qty*l.price,0);
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+disPid,date:TODAY(),clinic:0,
  items:disLines.map(l=>({name:l.name,price:l.price,qty:l.qty})),disc:0,
  paid:Math.max(0,+disPaid||0),notes:'صرف من الصيدلية',by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);
 for(const l of disLines){
  const parts=(l.fefo||[]).map(x=>'تشغيلة '+(x.lot.batch||'—')+(x.lot.exp?' / انتهاء '+fdate(x.lot.exp):'')+' × '+num(x.take));
  s.moves.push({id:nid(s,'moves'),item:l.item,type:'out',qty:l.qty,date:TODAY(),at:NOWT(),
   note:'صرف لمريض: '+(pat(s,disPid)||{}).name+(parts.length?' — '+parts.join(' + '):''),
   lots:(l.fefo||[]).map(x=>({batch:x.lot.batch,exp:x.lot.exp,qty:x.take})),
   patient:+disPid,invoice:v.id,by:(curUser()||{}).name||(curUser()||{}).u||''})}
 save(s);disPid=null;disLines=[];disPaid='';go('inv-'+v.id);toast('اتصرف — فاتورة '+v.no)};

/* ============================================================
   المرحلة 0.7.3: الصيدلية — روشتات وصرف ومرتجع وتقرير يومي
   ============================================================ */
const RX_ST={new:'جديدة',partial:'مصروفة جزئيًا',dispensed:'مصروفة',cancelled:'ملغية'};
const rxStTxt=k=>RX_ST[k]||'جديدة';
const invById=(s,id)=>(s.invoices||[]).find(x=>+x.id===+id);
const rxObj=(s,id)=>(s.rxs||[]).find(x=>+x.id===+id);
const rxOfPat=(s,pid)=>(s.rxs||[]).filter(x=>+x.patient===+pid).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
const rxPat=(s,rx)=>pat(s,rx.patient)||{};
const rxNoNext=s=>{if(!+s.cfg.rxno)s.cfg.rxno=1;const n=String(s.cfg.rxno);s.cfg.rxno=+s.cfg.rxno+1;return n};
const isPharmInv=v=>!!v&&(String(v.notes||'').indexOf('صرف من الصيدلية')>=0||!!v.rx);
const retOfInv=(s,invId)=>(s.returns||[]).filter(r=>+r.inv===+invId);
const retQtyOf=(s,invId,name)=>(s.returns||[]).filter(r=>+r.inv===+invId).reduce((t,r)=>t+((r.items||[]).filter(x=>x.name===name).reduce((a,x)=>a+(+x.qty||0),0)),0);

let rxQ='',rxPickQ='',rxPid=0,rxLines=[],rxDx='',rxEditId=0,pharmDay=TODAY(),retLines=[];

function VPharmacy(){const s=store(),t=TODAY();
 const news=(s.rxs||[]).filter(r=>r.status==='new');
 const dispToday=(s.rxs||[]).filter(r=>r.status!=='new'&&String(r.dispAt||'').slice(0,10)===t);
 const retToday=(s.returns||[]).filter(r=>r.date===t);
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 const q=rxQ.trim().toLowerCase();
 let list=(s.rxs||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 if(q)list=list.filter(r=>{const p=rxPat(s,r);return [p.name,p.no,String(r.no)].some(x=>String(x||'').toLowerCase().includes(q))});
 let h='<div class=mtop><h3>💊 الصيدلية</h3>'
  +(canAct('rxNew')?'<button class=add onclick="go(\'rxnew-0\')">➕ روشتة جديدة</button>':'')
  +(canAct('rxDispense')?'<button class="add grey" onclick="go(\'dispense\')">صرف حر</button>':'')
  +(canAct('pharmReturn')?'<button class="add grey" onclick="go(\'pharmret\')">↩ مرتجع</button>':'')
  +'<button class="add grey" onclick="go(\'rep-pharm\')">📊 تقرير اليوم</button></div>';
 h+='<div class=cards><div class=card><small>روشتات جديدة</small><b class="'+(news.length?'over':'')+'">'+news.length+'</b></div>'
  +'<div class=card><small>اتصرفت اليوم</small><b>'+dispToday.length+'</b></div>'
  +'<div class=card><small>مرتجعات اليوم</small><b>'+retToday.length+'</b></div>'
  +'<div class=card><small>أصناف قربت تخلص</small><b class="'+(low.length?'over':'')+'">'+low.length+'</b></div></div>';
 h+='<div class=filters><input placeholder="🔍 بحث برقم الروشتة أو اسم المريض" value="'+esc(rxQ)+'" oninput="rxSearch(this.value)"></div>';
 if(!list.length)h+='<p class=hint>لا توجد روشتات بعد — اضغط «روشتة جديدة».</p>';
 else h+='<table class=ptbl><tr><th>الروشتة</th><th>التاريخ</th><th>المريض</th><th>الدكتور</th><th>أدوية</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,200).map(r=>{const p=rxPat(s,r);
   return '<tr><td><b>'+esc(r.no||r.id)+'</b></td><td>'+fdate(r.date)+'</td>'
   +'<td>'+esc(p.name||'—')+' <small class=hint>'+esc(p.no||'')+'</small></td><td><small>'+esc(r.doctor||'—')+'</small></td>'
   +'<td>'+((r.lines||[]).length)+'</td>'
   +'<td'+(r.status==='new'?' class=over':'')+'>'+esc(rxStTxt(r.status))+'</td>'
   +'<td><button class="add sm" onclick="go(\'rx-'+r.id+'\')">فتح</button></td></tr>'}).join('')+'</table>';
 /* 0.36.21: قائمة التداخلات الدوائية (يضبطها الصيدلي) */
 const _ddi=ddiPairs(s);
 h+='<div class=sec><h3>تحذيرات التداخل الدوائي</h3>'
  +'<p class=hint>القائمة دي بيضبطها الصيدلي بنفسه (النظام مش بيخمّن طب). عند صرف روشتة فيها دوائين من القائمة، البرنامج بيوقف ويطلب تأكيد بسبب، والتأكيد بيتسجل في مركز النشاط. وكمان بيحذر لو دوائين لهم نفس المادة الفعالة.</p>';
 h+=_ddi.length?'<table class=ptbl><tr><th>الدواء الأول</th><th>الدواء الثاني</th><th>ملاحظة</th><th></th></tr>'
  +_ddi.map((p2,ix)=>'<tr><td>'+esc(p2.a)+'</td><td>'+esc(p2.b)+'</td><td><small>'+esc(p2.note||'—')+'</small></td>'
   +'<td>'+(canAct('rxDispense')?'<button class="add sm grey" onclick="ddiDel('+ix+')">حذف</button>':'')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>لا توجد تداخلات مسجلة.</p>';
 if(canAct('rxDispense'))h+='<button class="add sm" onclick="ddiAdd()">➕ إضافة تداخل</button>';
 h+='</div>';

 return h}
window.rxSearch=v=>{rxQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};

function VRxForm(pid){const s=store();
 pid=+pid||0;
 if(!pid&&!rxPid){
  const q=rxPickQ.trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  let h='<div class=crumb><a href="#" onclick="go(\'pharmacy\');return false">← الصيدلية</a></div>'
   +'<div class=wlcm>📝 روشتة جديدة</div>'
   +'<div class=filters><input placeholder="🔍 ابحث باسم المريض" value="'+esc(rxPickQ)+'" oninput="rxPickSearch(this.value)"></div>';
  h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="rxStart('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختر</button></div>').join('')
   :'<p class=hint>لا توجد مريض بالاسم ده.</p>'):'<p class=hint>أدخل اسم المريض.</p>';
  return h;
 }
 const p=pat(s,rxPid);if(!p)return '<p class=hint>المريض غير موجود.</p>';
 const docs=s.doctors||[];
 let h='<div class=crumb><a href="#" onclick="go(\'pharmacy\');return false">← الصيدلية</a></div>'
  +'<div class=wlcm>'+(rxEditId?'✏️ تعديل روشتة':'📝 روشتة جديدة')+'</div>'
  +'<p class=selp>'+ICO.users+' <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no||'')+'</small></p>'
  +'<form class=fcard onsubmit="rxSave(event)"><h3>بيانات الروشتة</h3>'
  +'<label>التشخيص<input name=dx value="'+esc(rxDx)+'" placeholder="التشخيص (اختياري)"></label>'
  +'<label>الدكتور<select name=doctor><option value="">—</option>'+docs.map(d=>'<option value="'+esc(d.name)+'">'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<div class=fbtns><button class=add>حفظ الروشتة</button><button class="add grey" type=button onclick="go(\'pharmacy\')">رجوع</button></div></form>';
 h+='<div class=sec><h3>➕ أضف دواء</h3><form class=inl onsubmit="rxAdd(event)">'
  +'<select name=item style="flex:3"><option value=0>— دواء من المخزون —</option>'+s.items.map(i=>'<option value="'+i.id+'">'+esc(i.name)+' — رصيد '+num(stockQty(s,i.id))+'</option>').join('')+'</select>'
  +'<input name=drug placeholder="أو أدخل اسم الدواء" style="flex:2">'
  +'<input name=dose placeholder="الجرعة" style="max-width:110px">'
  +'<input name=freq placeholder="التكرار" style="max-width:120px">'
  +'<input name=days type=number min=0 step=1 placeholder="أيام" style="max-width:80px">'
  +'<input name=qty type=number min=1 step=1 value=1 placeholder="عدد" style="max-width:80px">'
  +'<button class=add>＋</button></form></div>';
 h+='<div class=sec><h3>💊 أدوية الروشتة</h3>'
  +(rxLines.length?'<table class=ptbl><tr><th>الدواء</th><th>الجرعة</th><th>التكرار</th><th>أيام</th><th>العدد</th><th></th></tr>'
   +rxLines.map((l,i)=>'<tr><td>'+esc(l.drug)+(l.item?'':' <small class=hint>(ليس من المخزون)</small>')+'</td><td>'+esc(l.dose||'')+'</td><td>'+esc(l.freq||'')+'</td><td>'+esc(l.days||'')+'</td><td>'+num(l.qty)+'</td><td><button class=x onclick="rxDel('+i+')">✕</button></td></tr>').join('')+'</table>'
   :'<p class=hint>أضف أدوية من فوق.</p>')+'</div>';
 return h}
window.rxPickSearch=v=>{rxPickQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.rxStart=pid=>{rxPid=+pid;rxPickQ='';rxLines=[];rxDx='';rxEditId=0;go('rxnew-'+pid)};
window.rxEdit=id=>{const s=store(),rx=rxObj(s,id);if(!rx)return;rxPid=+rx.patient;rxLines=(rx.lines||[]).map(l=>Object.assign({},l));rxDx=rx.dx||'';rxEditId=+id;go('rxnew-'+rx.patient)};
window.rxAdd=ev=>{ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const it=item(s,+f.item);const nm=String(f.drug||'').trim();
 const drug=nm||(it?it.name:'');if(!drug)return warn('اختر دواء من المخزون أو أدخل اسمه','الدواء');
 rxLines.push({item:it?it.id:0,drug,dose:String(f.dose||'').trim(),freq:String(f.freq||'').trim(),days:+f.days||0,qty:Math.max(1,+f.qty||1)});
 render()};
window.rxDel=i=>{rxLines.splice(i,1);render()};
window.rxSave=ev=>{ev.preventDefault();if(!canAct('rxNew'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 if(!rxLines.length)return warn('أضف دواء واحد على الأقل','الروشتة');
 rxDx=String(f.dx||'').trim();
 let rx=rxEditId?rxObj(s,rxEditId):null;
 if(!rx){rx={id:nid(s,'rxs'),no:rxNoNext(s),patient:+rxPid,date:TODAY(),status:'new',lines:[],by:(curUser()||{}).name||'',created:Date.now()};s.rxs.push(rx)}
 rx.dx=rxDx;rx.doctor=String(f.doctor||'').trim();rx.lines=rxLines.map(l=>Object.assign({},l));
 AUD(rxEditId?'edit':'rxNew','روشتة',rx.id,'روشتة رقم '+rx.no+' — '+((pat(s,rx.patient)||{}).name||''));
 save(s);toast('اتحفظت الروشتة ✅');rxLines=[];rxDx='';rxEditId=0;rxPid=0;go('rx-'+rx.id)};

function VRx(id){const s=store(),rx=rxObj(s,id);
 if(!rx)return '<p class=hint>الروشتة غير موجودة. <a href="#" onclick="go(\'pharmacy\');return false">رجوع</a></p>';
 const p=rxPat(s,rx),inv=rx.invoice?invById(s,rx.invoice):null;
 const canDisp=canAct('rxDispense')&&rx.status==='new';
 let h='<div class=crumb><a href="#" onclick="go(\'pharmacy\');return false">← الصيدلية</a></div>'
  +'<div class=mtop><h3>📝 روشتة رقم '+esc(rx.no||rx.id)+'</h3>'
  +'<button class="add sm grey" onclick="printRx('+rx.id+')">'+ICO.printer+' طباعة الروشتة</button>'
  +(rx.status==='new'&&canAct('rxNew')?'<button class="add sm grey" onclick="rxEdit('+rx.id+')">✏️ تعديل</button>':'')
  +(inv?'<button class="add sm grey" onclick="printDispense('+inv.id+')">'+ICO.printer+' إيصال الصرف</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>المريض</small><b>'+esc(p.name||'—')+'</b></div>'
  +'<div class=card><small>ملف</small><b>'+esc(p.no||'—')+'</b></div>'
  +'<div class=card><small>التاريخ</small><b>'+fdate(rx.date)+'</b></div>'
  +'<div class=card><small>الحالة</small><b>'+esc(rxStTxt(rx.status))+'</b></div></div>';
 if(rx.dx)h+='<p class=hint>التشخيص: '+esc(rx.dx)+'</p>';
 if(rx.doctor)h+='<p class=hint>الدكتور: '+esc(rx.doctor)+'</p>';
 if(inv)h+='<p class=hint>الفاتورة: <b>'+esc(inv.no)+'</b> — الإجمالي '+num(invTotal(inv))+' ج</p>';
 if(canDisp){
  h+='<form class=fcard onsubmit="rxDispenseSave(event,'+rx.id+')"><h3>صرف الروشتة</h3>'
   +'<table class=ptbl><tr><th>صرف</th><th>الدواء</th><th>الجرعة</th><th>التكرار</th><th>المطلوب</th><th>المتاح</th><th>الكمية</th><th>السعر</th></tr>'
   +(rx.lines||[]).map((l,i)=>{const av=l.item?stockQty(s,l.item):0;const it=l.item?item(s,l.item):null;
    return '<tr><td><input type=checkbox name=ln'+i+' checked'+(l.item?'':' disabled')+'></td><td>'+esc(l.drug)+(l.item?'':' <small class=hint>(ليس من المخزون)</small>')+'</td>'
    +'<td>'+esc(l.dose||'')+'</td><td>'+esc(l.freq||'')+'</td><td>'+num(l.qty)+'</td>'
    +'<td'+(l.item&&av<l.qty?' class=over':'')+'>'+(l.item?num(av):'—')+'</td>'
    +'<td><input name=qty'+i+' type=number min=1 step=1 value="'+l.qty+'" style="max-width:80px"'+(l.item?'':' disabled')+'></td>'
    +'<td><input name=pr'+i+' type=number min=0 step=0.01 value="'+(it?(+it.sell||0):0)+'" style="max-width:90px"'+(l.item?'':' disabled')+'></td></tr>'}).join('')+'</table>'
   +'<label class=fl>مدفوع حالاً<input name=paid type=number min=0 step=0.01 value=0></label>'
   +'<div class=fbtns><button class=add>💾 صرف + فاتورة</button></div></form>';
 }else{
  h+='<div class=sec><h3>💊 الأدوية</h3><table class=ptbl><tr><th>الدواء</th><th>الجرعة</th><th>التكرار</th><th>أيام</th><th>العدد</th></tr>'
   +(rx.lines||[]).map(l=>'<tr><td>'+esc(l.drug)+'</td><td>'+esc(l.dose||'')+'</td><td>'+esc(l.freq||'')+'</td><td>'+esc(l.days||'')+'</td><td>'+num(l.qty)+'</td></tr>').join('')+'</table></div>';
 }
 return h}
/* 0.36.21: تحذير التداخل الدوائي والبدائل (قائمة يضبطها الصيدلي + تحذير تكرار نفس المادة الفعالة) */
function ddiPairs(s){if(!s.cfg||typeof s.cfg!=='object')s.cfg={};
 if(!Array.isArray(s.cfg.ddi))s.cfg.ddi=[];return s.cfg.ddi}
function itemIng(s,itemId){const it=(s.items||[]).find(i=>+i.id===+itemId)||{};return String(it.ing||'').trim().toLowerCase()}
function ddiCheck(s,lines){
 const out=[],pairs=ddiPairs(s);
 const names=lines.map(l=>String(l.drug||'').trim().toLowerCase());
 for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
  const a=names[i],b=names[j];
  /* 0.36.49: مطابقة مرنة — اسم التداخل مش لازم يطابق اسم الصنف حرفيًا (جرعة/شكل/إضافة) */
   const _n=t=>String(t||'').toLowerCase().replace(/[0-9٠-٩]/g,' ').replace(/[^\p{L}\s]/gu,' ').replace(/\s+/g,' ').trim();
   const _like=(x,y)=>!!x&&!!y&&(x===y||x.includes(y)||y.includes(x));
   const _ia=_n(itemIng(s,lines[i].item)),_ib=_n(itemIng(s,lines[j].item));
   const hit=pairs.find(p=>{const x=_n(p.a),y=_n(p.b);
    return (_like(a,x)&&_like(b,y))||(_like(a,y)&&_like(b,x))
      ||(_ia&&_like(_ia,x)&&_ib&&_like(_ib,y))||(_ia&&_like(_ia,y)&&_ib&&_like(_ib,x))});
  if(hit)out.push({kind:'ddi',txt:'تداخل بين '+lines[i].drug+' و '+lines[j].drug+(hit.note?' — '+hit.note:'')});
  const ia=itemIng(s,lines[i].item),ib=itemIng(s,lines[j].item);
  if(ia&&ib&&ia===ib)out.push({kind:'dup',txt:'نفس المادة الفعالة في '+lines[i].drug+' و '+lines[j].drug+' ('+ia+')'});
 }
 return out}
window.ddiAdd=async()=>{const s=store();if(!canAct('rxDispense'))return toast('غير مسموح');
 const a=await prompt2('الدواء الأول','');if(a===null||!String(a).trim())return;
 const b=await prompt2('الدواء الثاني','');if(b===null||!String(b).trim())return;
 const note=await prompt2('ملاحظة التداخل (اختياري)','');
 const st=store();ddiPairs(st).push({a:String(a).trim(),b:String(b).trim(),note:String(note||'').trim(),
  by:(curUser()||{}).name||''});
 AUD('cfg','تداخل دوائي',0,String(a).trim()+' + '+String(b).trim());save(st);render();toast('اتضاف التداخل للقائمة')};
window.ddiDel=async i=>{const s=store();if(!canAct('rxDispense'))return toast('غير مسموح');
 const list=ddiPairs(s);const p=list[i];if(!p)return;
 if(!(await ask('هيتشال من قائمة التداخلات.','حذف التداخل؟','شيله')))return;
 list.splice(i,1);AUD('cfg','تداخل دوائي',0,'حذف '+p.a+' + '+p.b);save(s);render();toast('اتشال')};
window.rxDispenseSave=async(ev,id)=>{ev.preventDefault();if(!canAct('rxDispense'))return toast('غير مسموح');
 const s=store(),rx=rxObj(s,id);if(!rx)return;const f=new FormData(ev.target);
 const pick=[];
 (rx.lines||[]).forEach((l,i)=>{if(!l.item)return;if(!f.get('ln'+i))return;
  const q=Math.max(1,+f.get('qty'+i)||l.qty||1),pr=f.get('pr'+i)!==null?(+f.get('pr'+i)||0):0;
  pick.push({item:l.item,drug:l.drug,qty:q,price:pr})});
 if(!pick.length)return warn('اختر دواء واحد على الأقل','الصرف');
 /* 0.36.7: الصرف من الدفعات غير المنتهية فقط */
 const expiredOnly=pick.filter(x=>stockAvail(s,x.item)<=0&&stockExpired(s,x.item)>0);
 if(expiredOnly.length)return warn('كل رصيد '+expiredOnly.map(x=>x.drug).join('، ')+' منتهي الصلاحية — لازم إتلاف أو استلام دفعة جديدة قبل الصرف','صلاحية منتهية');
 /* 0.36.21: تحذير التداخل الدوائي وتكرار المادة الفعالة — بيوقف الصرف لحد ما الصيدلي يأكد ويُسجَّل السبب */
 const _ddi=ddiCheck(s,pick);
 if(_ddi.length){
  const msg='<div style="text-align:right">'+_ddi.map(w=>'• '+esc(w.txt)).join('<br>')+'</div>';
  if(!(await ask(msg+'<br><br>هل تريد الصرف رغم التحذير؟ سيُسجَّل باسمك في سجل النشاط.','تحذير تداخل دوائي','صرف رغم التحذير')))return;
  AUD('dispAllergy','روشتة',rx.id,'صرف رغم تحذير: '+_ddi.map(w=>w.txt).join(' | ').slice(0,240));}
 const short=pick.filter(x=>stockAvail(s,x.item)<x.qty);
 if(short.length){const names=short.map(x=>x.drug+' (المتاح غير المنتهي '+num(stockAvail(s,x.item))+')').join('، ');
  if(!(await ask('المتاح غير المنتهي غير كافٍ في: '+names+'. تحب تصرف أيضًا؟','الرصيد قليل','صرف أيضًا')))return}
 pick.forEach(x=>{x.price=priceFor(s,rx.patient,x.drug,x.price)});
 const tot=pick.reduce((t,x)=>t+x.qty*x.price,0);
 const _lk=countLockFor(s,pick.map(x=>+x.item));if(_lk)return warn(countLockMsg(_lk),'الجرد شغال');
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+rx.patient,date:TODAY(),clinic:0,
  items:pick.map(x=>({name:x.drug,price:x.price,qty:x.qty})),disc:0,
  paid:Math.max(0,+f.get('paid')||0),notes:'صرف من الصيدلية',rx:rx.id,
  by:(curUser()||{}).name||'',created:Date.now()};
 /* 0.36.55: فاتورة الصيدلية بتاخد خصم الاشتراك (نسبة الصيدلية) زي أي فاتورة */
 applyPayer(s,v);ctApplyToInvoice(s,v);recalcVat(s,v);
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);
 for(const x of pick){const fp=fefoPick(s,x.item,x.qty);
  const cost=(()=>{const it=(s.items||[]).find(i=>+i.id===+x.item);return it?(+it.buy||0):0})();
  if(!fp.length)s.moves.push({id:nid(s,'moves'),item:x.item,type:'out',qty:x.qty,date:TODAY(),at:NOWT(),cost,
   note:'صرف روشتة '+(rx.no||rx.id)+' — '+((pat(s,rx.patient)||{}).name||''),patient:+rx.patient,invoice:v.id,rx:rx.id,
   by:(curUser()||{}).name||''});
  else fp.forEach(pt=>s.moves.push({id:nid(s,'moves'),item:x.item,type:'out',qty:pt.qty,date:TODAY(),at:NOWT(),cost,
   batch:pt.batch||'',exp:pt.exp||'',
   note:'صرف روشتة '+(rx.no||rx.id)+' — '+((pat(s,rx.patient)||{}).name||''),patient:+rx.patient,invoice:v.id,rx:rx.id,
   by:(curUser()||{}).name||''}))}
 const all=(rx.lines||[]).filter(l=>l.item).length===pick.length;
 rx.status=all?'dispensed':'partial';rx.invoice=v.id;rx.dispAt=new Date().toISOString();rx.dispBy=(curUser()||{}).name||'';
 AUD('rxDispense','روشتة',rx.id,'صرف روشتة '+rx.no+' — '+num(tot)+' ج');
 save(s);toast('اتصرفت — فاتورة '+v.no);go('inv-'+v.id)};

/* ---------- المرتجع ---------- */
function VPharmRet(){const s=store();
 const invs=(s.invoices||[]).filter(isPharmInv).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id).slice(0,60);
 let h='<div class=crumb><a href="#" onclick="go(\'pharmacy\');return false">← الصيدلية</a></div>'
  +'<div class=wlcm>↩ مرتجع صيدلية</div>';
 if(!invs.length)return h+'<p class=hint>لا توجد فواتير صرف من الصيدلية.</p>';
 h+='<table class=ptbl><tr><th>الفاتورة</th><th>التاريخ</th><th>المريض</th><th>الإجمالي</th><th>مرتجع سابقًا</th><th></th></tr>'
  +invs.map(v=>{const p=pat(s,v.patient)||{};const rq=retOfInv(s,v.id).reduce((t,r)=>t+(+r.amt||0),0);
   return '<tr><td><b>'+esc(v.no)+'</b></td><td>'+fdate(v.date)+'</td><td>'+esc(p.name||'—')+'</td><td>'+num(invTotal(v))+'</td><td>'+num(rq)+'</td>'
   +'<td><button class="add sm" onclick="go(\'pharmret-'+v.id+'\')">مرتجع</button></td></tr>'}).join('')+'</table>';
 const rets=(s.returns||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id).slice(0,40);
 h+='<h3 style="margin-top:18px">آخر المرتجعات</h3>';
 h+=rets.length?'<table class=ptbl><tr><th>التاريخ</th><th>المريض</th><th>البنود</th><th>القيمة</th><th>السبب</th><th></th></tr>'
  +rets.map(r=>{const p=pat(s,r.patient)||{};return '<tr><td>'+fdate(r.date)+'</td><td>'+esc(p.name||'—')+'</td>'
   +'<td><small>'+esc((r.items||[]).map(l=>l.name+' ×'+num(l.qty)).join(' · '))+'</small></td>'
   +'<td>'+num(r.amt)+'</td><td><small>'+esc(r.reason||'—')+'</small></td>'
   +'<td><button class="add sm grey" onclick="printPharmReturn('+r.id+')">'+ICO.printer+' إيصال</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد مرتجعات بعد.</p>';
 return h}
function VPharmRetForm(invId){const s=store(),v=invById(s,invId);
 if(!v)return '<p class=hint>الفاتورة غير موجودة.</p>';
 const p=pat(s,v.patient)||{};
 let h='<div class=crumb><a href="#" onclick="go(\'pharmret\');return false">← المرتجع</a></div>'
  +'<div class=wlcm>↩ مرتجع من فاتورة '+esc(v.no)+'</div>'
  +'<p class=selp>'+ICO.users+' <b>'+esc(p.name||'—')+'</b> <small>'+fdate(v.date)+' — إجمالي '+num(invTotal(v))+' ج</small></p>'
  +'<form class=fcard onsubmit="pharmRetSave(event,'+v.id+')"><h3>البنود المرتجعة</h3>'
  +'<table class=ptbl><tr><th>الصنف</th><th>الكمية المصرّفة</th><th>مرتجع سابقًا</th><th>يرجع</th></tr>'
  +(v.items||[]).map((it,i)=>{const done=retQtyOf(s,v.id,it.name);const max=Math.max(0,(+it.qty||0)-done);
   return '<tr><td>'+esc(it.name)+'</td><td>'+num(it.qty)+'</td><td>'+num(done)+'</td>'
   +'<td><input name=q'+i+' type=number min=0 max="'+max+'" step=1 value=0 style="max-width:90px"'+(max?'':' disabled')+'></td></tr>'}).join('')+'</table>'
  +'<label>سبب المرتجع<input name=reason placeholder="مثال: الدواء غير مناسب / زيادة كمية"></label>'
  +'<div class=fbtns><button class=add>تسجيل المرتجع</button><button class="add grey" type=button onclick="go(\'pharmret\')">رجوع</button></div></form>';
 return h}
window.pharmRetSave=async(ev,invId)=>{ev.preventDefault();if(!canAct('pharmReturn'))return toast('غير مسموح');
 const s=store(),v=invById(s,invId);if(!v)return;
 const f=new FormData(ev.target);const lines=[];
 (v.items||[]).forEach((it,i)=>{const q=Math.max(0,+f.get('q'+i)||0);if(!q)return;
  const done=retQtyOf(s,v.id,it.name);const max=Math.max(0,(+it.qty||0)-done);
  lines.push({name:it.name,qty:Math.min(q,max),price:+it.price||0})});
 const use=lines.filter(l=>l.qty>0);
 if(!use.length)return warn('أدخل كمية في بند واحد على الأقل','المرتجع');
 /* 0.36.30: سعر المرتجع بعد الخصم والضريبة — بنسبة صافي الفاتورة لإجمالي بنودها */
 const _sub=r2((v.items||[]).reduce((t,i)=>t+r2((+i.price||0)*(+i.qty||0)),0));
 const _ratio=_sub>0?r2(invTotal(v)/_sub):1;
 use.forEach(l=>{l.price=r2(l.price*_ratio)});
 const amt=r2(use.reduce((t,l)=>t+r2(l.qty*l.price),0));
 const r={id:nid(s,'returns'),inv:v.id,patient:v.patient,date:TODAY(),at:NOWT(),
  items:use,amt,reason:String(f.get('reason')||'').trim(),by:(curUser()||{}).name||'',created:Date.now()};
 s.returns.push(r);
 const _lkp=countLockFor(s,use.map(l=>{const x=(s.items||[]).find(i=>i.name===l.name);return x?+x.id:0}));if(_lkp)return warn(countLockMsg(_lkp),'الجرد شغال');
 for(const l of use){const itm=(s.items||[]).find(i=>i.name===l.name);
  if(itm)s.moves.push({id:nid(s,'moves'),item:itm.id,type:'in',qty:l.qty,date:TODAY(),at:NOWT(),
   note:'مرتجع صيدلية — فاتورة '+v.no,patient:v.patient,invoice:v.id,by:(curUser()||{}).name||''})}
 AUD('pharmReturn','مرتجع',r.id,'مرتجع فاتورة '+v.no+' — '+num(amt)+' ج');
 applyRetCredit(s,v.patient);
 let _cashBack=0;
 if(canAct('refund')&&amt>0){
  /* 0.36.30: ممنوع رد نقدي أكبر من اللي اتدفع فعلًا على الفاتورة */
  const _paid=r2((s.pays||[]).filter(p=>+p.invoice===+v.id).reduce((t,p)=>t+(+p.amt||0),0));
  const _refd=r2((s.refunds||[]).filter(r=>+r.inv===+v.id).reduce((t,r)=>t+(+r.amt||0),0));
  const _cap=r2(Math.max(0,_paid-_refd));
  if(_cap<0.01){
   save(s);
   AUD('refund','رد نقدي',0,'مرتجع فاتورة '+v.no+' — مفيش مدفوع يترد نقدي؛ اتسجل رصيد دائن '+num(amt)+' ج');
   toast('اتسجل المرتجع كرصيد للمريض — مفيش مدفوع على الفاتورة يترد نقدي');
   go('pharmacy');return}
  const _go=await ask('المرتجع '+num(amt)+' ج — المدفوع على الفاتورة '+num(_paid)+' ج. أعلى مبلغ يترد نقدي '+num(_cap)+' ج. نرجّع النقدي؟','رد نقدي','ارجع نقدي');
  if(_go===true){
   const _rfAmt=r2(Math.min(amt,_cap));
   if(amt>_cap+0.01)warn('الفرق '+num(r2(amt-_cap))+' ج اتحول رصيد للمريض — مينفعش يترد نقدي أكتر من المدفوع.','رد نقدي أقل من المرتجع');
   const _dgr=assertDayOpen(s,TODAY(),'رد نقدي');
   if(!_dgr.ok){AUD('refund','رد نقدي مرفوض',r.id,'مرتجع فاتورة '+v.no+' — رد '+num(_rfAmt)+' ج مرفوض: اليوم مقفول');}
   /* 0.36.83: فصل مهام + كفاية الخزينة قبل أي فلوس تخرج */
   const _gate=_dgr.ok?refundGate(s,_rfAmt):{ok:false,by:'',why:'اليوم مقفول'},_cash=cashOnHand(s);
   if(!_dgr.ok){/* اليوم مقفول — اتسجل في التدقيق فوق */}
   else if(_rfAmt>_cash+0.001){
    warn('الخزينة فيها '+num(_cash)+' ج بس — مينفعش رد '+num(_rfAmt)+' ج. اتسجل المرتجع كرصيد للمريض.','رصيد الخزينة لا يكفي');
    AUD('refund','رد نقدي مرفوض',r.id,'مرتجع فاتورة '+v.no+' — رد '+num(_rfAmt)+' ج مرفوض: رصيد الخزينة '+num(_cash)+' ج');
   }else if(!_gate.ok){
    warn('رد '+num(_rfAmt)+' ج محتاج اعتماد المدير — '+_gate.why+'. المرتجع اتسجل كرصيد للمريض، والمدير يقدر يرده بعد كده.','اعتماد المدير مطلوب');
    AUD('refund','رد نقدي مرفوض',r.id,'مرتجع فاتورة '+v.no+' — رد '+num(_rfAmt)+' ج مرفوض: '+_gate.why);
   }else{
    const rf={id:nid(s,'refunds'),inv:v.id,patient:v.patient,ret:r.id,amt:_rfAmt,date:_dgr.date,at:NOWT(),
     reason:r.reason||'',by:(curUser()||{}).name||(curUser()||{}).u||'',apprBy:_gate.by||''};
    s.refunds.push(rf);_cashBack=_rfAmt;
    AUD('refund','رد نقدي',rf.id,'مرتجع فاتورة '+v.no+' — '+num(_rfAmt)+' ج نقدي'+(_gate.by?' — باعتماد '+_gate.by:'')+' — السبب: '+(r.reason||'—'));
   }
  }
 }
 save(s);toast(_cashBack?('تم التسجيل المرتجع واترد '+num(_cashBack)+' ج نقدي'):'تم التسجيل المرتجع');go(_cashBack?'pharmret':'pharmacy')};

/* ---------- تقرير الصيدلية اليومي ---------- */
window.pharmDaySet=v=>{pharmDay=v||TODAY();render()};
function VRepPharm(){const s=store(),d=pharmDay;
 const all=s.moves||[];
 const isRet=m=>String(m.note||'').indexOf('مرتجع')>=0;
 const isWO=m=>String(m.note||'').indexOf('إتلاف')===0;
 const before=all.filter(m=>String(m.date)<d);
 const openQ=before.reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0);
 const today=all.filter(m=>String(m.date)===d&&!isWO(m));
 const woQ=all.filter(m=>String(m.date)===d&&isWO(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const inQ=today.filter(m=>m.type!=='out'&&!isRet(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const retQ=today.filter(m=>m.type!=='out'&&isRet(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const outQ=today.filter(m=>m.type==='out').reduce((t,m)=>t+(+m.qty||0),0);
 const closeQ=openQ+inQ+retQ-outQ;
 const sales=today.filter(m=>m.type==='out').reduce((t,m)=>t+(+m.qty||0)*(+((item(s,m.item)||{}).sell)||0),0);
 const retVal=today.filter(m=>m.type!=='out'&&isRet(m)).reduce((t,m)=>t+(+m.qty||0)*(+((item(s,m.item)||{}).sell)||0),0);
 const buyVal=closeQ*0; // القيمة بتتحسب بالصنف تحت
 let h='<div class=mtop><h3>📊 تقرير الصيدلية اليومي</h3>'
  +'<input type=date value="'+esc(d)+'" onchange="pharmDaySet(this.value)">'
  +'<button class="add grey" onclick="printPharmDay(\''+esc(d)+'\')">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>رصيد بداية التشغيل (كمية)</small><b>'+num(openQ)+'</b></div>'
  +'<div class=card><small>وارد</small><b>'+num(inQ)+'</b></div>'
  +'<div class=card><small>منصرف</small><b>'+num(outQ)+'</b></div>'
  +'<div class=card><small>مرتجع</small><b>'+num(retQ)+'</b></div>'
  +'<div class=card><small>إتلاف</small><b>'+num(woQ||0)+'</b></div>'
  +'<div class=card><small>رصيد ختامي (كمية)</small><b>'+num(closeQ)+'</b></div></div>';
 h+='<div class=cards><div class=card><small>قيمة الصرف (بيع)</small><b>'+num(sales)+'</b></div>'
  +'<div class=card><small>قيمة المرتجع (بيع)</small><b>'+num(retVal)+'</b></div>'
  +'<div class=card><small>صافي البيع</small><b>'+num(sales-retVal)+'</b></div></div>';
 if(!today.length)h+='<p class=hint>لا توجد حركة مخزون في اليوم ده.</p>';
 else h+='<table class=ptbl><tr><th>الصنف</th><th>النوع</th><th>الكمية</th><th>البيان</th><th>بواسطة</th></tr>'
  +today.slice().sort((a,b)=>String(a.at||'').localeCompare(String(b.at||''))).slice(0,300).map(m=>{
   const it=item(s,m.item)||{};const isR=isRet(m);
   const typ=m.type==='out'?'صرف':(isR?'مرتجع':'وارد');
   return '<tr><td>'+esc(it.name||'—')+'</td><td'+(m.type==='out'?' class=over':'')+'>'+typ+'</td>'
   +'<td>'+(m.type==='out'?'-':'+')+num(m.qty)+'</td><td><small>'+esc(m.note||'')+'</small></td><td><small>'+esc(m.by||'')+'</small></td></tr>'}).join('')+'</table>';
 return h}

/* ---------- الطباعة A4 ---------- */
function printRx(id){const s=store(),rx=rxObj(s,id);if(!rx)return;const p=rxPat(s,rx);
 const rows=(rx.lines||[]).map(l=>[esc(l.drug),esc(l.dose||''),esc(l.freq||''),esc(l.days||''),num(l.qty)]);
 const html=PRINT.doc({title:'روشتة طبية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'روشتة رقم: '+esc(rx.no||rx.id),'التاريخ: '+fdate(rx.date)]
   .concat(rx.dx?['التشخيص: '+esc(rx.dx)]:[]),
  body:PRINT.tbl(['الدواء','الجرعة','التكرار','المدة (أيام)','العدد'],rows),
  signs:['الدكتور',rx.doctor?('د. '+rx.doctor):'']});
 accPrint(html,'روشتة')}
function printDispense(invId){const s=store(),v=invById(s,invId);if(!v)return;const p=pat(s,v.patient)||{};
 const rx=v.rx?rxObj(s,v.rx):null;
 const rows=(v.items||[]).map(it=>[esc(it.name),num(it.qty),num(it.price),num((+it.qty||0)*(+it.price||0))]);
 const tot=invTotal(v),paid=+v.paid||0;
 const html=PRINT.doc({title:'إيصال صرف من الصيدلية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'إيصال رقم: '+esc(v.no),'التاريخ: '+fdate(v.date)]
   .concat(rx?['روشتة رقم: '+esc(rx.no||rx.id)]:[]),
  body:PRINT.tbl(['الصنف','العدد','السعر','الإجمالي'],rows),
  totals:[{k:'الإجمالي',v:tot},{k:'المدفوع',v:paid},{k:'الباقي',v:Math.max(0,tot-paid),grand:true}],
  signs:['الصيدلي',v.by||'']});
 accPrint(html,'إيصال صرف')}
function printPharmReturn(id){const s=store(),r=(s.returns||[]).find(x=>+x.id===+id);if(!r)return;
 const p=pat(s,r.patient)||{};const v=invById(s,r.inv);
 const rows=(r.items||[]).map(l=>[esc(l.name),num(l.qty),num(l.price),num(l.qty*l.price)]);
 const html=PRINT.doc({title:'إشعار مرتجع صيدلية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'فاتورة صرف رقم: '+esc(v?v.no:r.inv),'التاريخ: '+fdate(r.date)]
   .concat(r.reason?['السبب: '+esc(r.reason)]:[]),
  body:PRINT.tbl(['الصنف','الكمية','السعر','القيمة'],rows),
  totals:[{k:'قيمة المرتجع',v:+r.amt||0,grand:true}],
  signs:['الصيدلي',r.by||'']});
 accPrint(html,'إشعار مرتجع')}
function printPharmDay(d){const s=store();d=d||pharmDay;
 const all=s.moves||[],isRet=m=>String(m.note||'').indexOf('مرتجع')>=0;
 const before=all.filter(m=>String(m.date)<d);
 const openQ=before.reduce((t,m)=>t+(m.type==='out'?-(+m.qty||0):(+m.qty||0)),0);
 const today=all.filter(m=>String(m.date)===d&&!isWO(m));
 const woQ=all.filter(m=>String(m.date)===d&&isWO(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const inQ=today.filter(m=>m.type!=='out'&&!isRet(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const retQ=today.filter(m=>m.type!=='out'&&isRet(m)).reduce((t,m)=>t+(+m.qty||0),0);
 const outQ=today.filter(m=>m.type==='out').reduce((t,m)=>t+(+m.qty||0),0);
 const closeQ=openQ+inQ+retQ-outQ;
 const sales=today.filter(m=>m.type==='out').reduce((t,m)=>t+(+m.qty||0)*(+((item(s,m.item)||{}).sell)||0),0);
 const retVal=today.filter(m=>m.type!=='out'&&isRet(m)).reduce((t,m)=>t+(+m.qty||0)*(+((item(s,m.item)||{}).sell)||0),0);
 const rows=today.slice().sort((a,b)=>String(a.at||'').localeCompare(String(b.at||''))).map(m=>{
  const it=item(s,m.item)||{};const isR=isRet(m);
  return [esc(it.name||'—'),m.type==='out'?'صرف':(isR?'مرتجع':'وارد'),(m.type==='out'?'-':'+')+num(m.qty),esc(m.note||''),esc(m.by||'')]});
 const html=PRINT.doc({title:'تقرير الصيدلية اليومي',sub:s.cfg.name,
  meta:['التاريخ: '+fdate(d),'رصيد بداية التشغيل: '+num(openQ),'وارد: '+num(inQ),'منصرف: '+num(outQ),'مرتجع: '+num(retQ),'رصيد ختامي: '+num(closeQ)],
  body:(rows.length?PRINT.tbl(['الصنف','النوع','الكمية','البيان','بواسطة'],rows):'<p>لا توجد حركة في اليوم ده.</p>'),
  totals:[{k:'قيمة الصرف (بيع)',v:sales},{k:'قيمة المرتجع (بيع)',v:retVal},{k:'صافي البيع',v:sales-retVal,grand:true}],
  signs:['الصيدلي','مدير الصيدلية']});
 accPrint(html,'تقرير الصيدلية')}

/* ============================================================
   المرحلة 0.7.4: الموارد البشرية — إجازات، إضافي، جزاءات،
   هيكل تنظيمي، مستندات، تأمينات اجتماعية
   ============================================================ */
const LV_KIND={annual:'سنوي',sick:'مرضي',unpaid:'بدون أجر',other:'أخرى'};
const lvTxt=k=>LV_KIND[k]||'سنوي';
const empOf=(s,id)=>(s.employees||[]).find(e=>+e.id===+id);
const unitOf=(s,id)=>(s.units||[]).find(u=>+u.id===+id);
const unitName=(s,id)=>{const u=unitOf(s,id);return u?u.name:''};
const daysBetween=(a,b)=>{if(!a||!b)return 0;const d1=new Date(a+'T00:00:00'),d2=new Date(b+'T00:00:00');
 const n=Math.floor((d2-d1)/86400000)+1;return n>0?n:0};
const leaveBal=(s,emp)=>{const e=empOf(s,emp)||{};const base=+e.leaveBal||0;
 const used=(s.leaves||[]).filter(l=>+l.emp===+emp&&l.status==='approved'&&l.kind==='annual').reduce((t,l)=>t+(+l.days||0),0);
 return r2(base-used)};
/* 0.36.11: حساب المرتب من الحضور الفعلي (غياب · تأخير · إضافي) */
function payCfg(s){if(!s.cfg||typeof s.cfg!=='object')s.cfg={};
 if(!s.cfg.pay||typeof s.cfg.pay!=='object')s.cfg.pay={};
 const c=s.cfg.pay;
 if(c.dayDiv===undefined)c.dayDiv=30;
 if(c.otFactor===undefined)c.otFactor=1.5;
 if(c.lateGrace===undefined)c.lateGrace=15;
 if(c.absentMode===undefined)c.absentMode='day';
 if(c.absentOn===undefined)c.absentOn=0;
 return c}
/* 0.36.18: بصمة سريعة لسجلات الحضور — لكشف أي تغيير بعد إنشاء الكشف */
function attSig(s,month){
 const rows=(s.att||[]).filter(a=>String(a.date).slice(0,7)===month);
 return rows.length+':'+r2(rows.reduce((t,a)=>t+(+a.late||0)+(+a.ot||0)+(a.out?1:0),0));
}
function attPayCalc(s,emp,month){
 const c=payCfg(s),e=empOf(s,emp)||{};
 const base=+e.salary||0,dayDiv=+c.dayDiv||30;
 const daily=r2(base/dayDiv),hourly=r2(daily/8);
 const y=+String(month).slice(0,4),mo=+String(month).slice(5,7);
 const last=new Date(y,mo,0).getDate();
 let sched=0,abs=0;
 for(let d=1;d<=last;d++){
  const ds=month+'-'+pad2(d);
  if(ds>TODAY())break;
  const pl=shFor(s,emp,ds);
  const a=attOf(s,emp,ds);
  if(pl&&+pl.shift){sched++;if(!a||!a.in)abs++}
 }
 /* 0.36.12: مفيش خصم غياب من غير خطة ورديات — إلا لو المدير فعّل «احتساب الغياب» صراحة */
 const noPlan=(sched===0);
 if(noPlan&&+c.absentOn===1){
  for(let d=1;d<=last;d++){
   const ds=month+'-'+pad2(d);if(ds>TODAY())break;
   const dow=new Date(ds+'T00:00:00').getDay();
   if(dow===5)continue;
   sched++;
   const a=attOf(s,emp,ds);if(!a||!a.in)abs++}}
 const rows=(s.att||[]).filter(a=>+a.emp===+emp&&String(a.date).slice(0,7)===month);
 /* 0.36.17: السماحية بتتخصم مرة واحدة في حساب الحضور — مش تاني هنا */
 const lateMin=rows.reduce((t,a)=>t+(+a.late||0),0);
 const otMin=rows.reduce((t,a)=>t+(+a.ot||0),0);
 const absentDed=r2(abs*daily);
 const lateDed=r2((lateMin/60)*hourly);
 const otAmt=r2((otMin/60)*hourly*(+c.otFactor||1.5));
 return {sched:sched,abs:abs,lateMin:lateMin,otMin:otMin,absentDed:absentDed,lateDed:lateDed,otAmt:otAmt,daily:daily,hourly:hourly,noPlan:noPlan}}
const hrExtraFor=(s,emp,month)=>{
 const ot=(s.ot||[]).filter(o=>+o.emp===+emp&&o.status==='approved'&&String(o.date).slice(0,7)===month).reduce((t,o)=>t+(+o.amt||0),0);
 const bo=(s.pen||[]).filter(p=>+p.emp===+emp&&p.status==='approved'&&p.kind==='bonus'&&String(p.date).slice(0,7)===month).reduce((t,p)=>t+(+p.amt||0),0);
 return r2(ot+bo)};
const hrDedFor=(s,emp,month)=>{
 const pe=(s.pen||[]).filter(p=>+p.emp===+emp&&p.status==='approved'&&p.kind==='penalty'&&String(p.date).slice(0,7)===month).reduce((t,p)=>t+(+p.amt||0),0);
 const e=empOf(s,emp)||{};
 const ins=r2((+e.insBase||0)*(+e.insEmpShare||0)/100);
 return r2(pe+ins)};
const otRate=(e,mult)=>r2(((+e.salary||0)/30/8)*(+mult||1.5));

/* ---------- الإجازات ---------- */
function VLeaves(){const s=store();
 const rows=(s.leaves||[]).slice().sort((a,b)=>String(b.from).localeCompare(String(a.from))||b.id-a.id);
 const pend=rows.filter(l=>l.status==='pending');
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>🌴 الإجازات والأرصدة</h3>'
  +(canAct('leaveApprove')?'<button class="add grey" onclick="printLeaveBalance()">'+ICO.printer+' أرصدة الإجازات</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>طلبات معلقة</small><b class="'+(pend.length?'over':'')+'">'+pend.length+'</b></div>'
  +'<div class=card><small>موظفين</small><b>'+emps.length+'</b></div>'
  +'<div class=card><small>إجمالي أرصدة سنوية</small><b>'+num(emps.reduce((t,e)=>t+leaveBal(s,e.id),0))+'</b></div></div>';
 if(canAct('leaveApprove')){
  h+='<div class=sec><h3>➕ طلب إجازة</h3><form class=inl onsubmit="leaveAdd(event)">'
   +'<select name=emp style="flex:2">'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
   +'<select name=kind><option value=annual>سنوي</option><option value=sick>مرضي</option><option value=unpaid>بدون أجر</option><option value=other>أخرى</option></select>'
   +'<input name=from type=date value="'+TODAY()+'" required>'
   +'<input name=to type=date value="'+TODAY()+'" required>'
   +'<input name=note placeholder="ملاحظة">'
   +'<button class=add>＋ تسجيل</button></form></div>';
 }
 h+='<div class=sec><h3>الطلبات ('+rows.length+')</h3>';
 if(!rows.length)h+='<p class=hint>لا توجد إجازات مسجلة.</p>';
 else h+='<table class=ptbl><tr><th>الموظف</th><th>النوع</th><th>من</th><th>إلى</th><th>أيام</th><th>الحالة</th><th></th></tr>'
  +rows.slice(0,200).map(l=>{const e=empOf(s,l.emp)||{};
   const st=l.status==='approved'?'<b>معتمدة</b>':(l.status==='rejected'?'مرفوضة':'<b class=over>معلقة</b>');
   let acts='';
   if(l.status==='pending'&&canAct('leaveApprove'))acts='<button class="add sm" onclick="leaveApprove('+l.id+',1)">اعتماد</button> <button class="add sm grey" onclick="leaveApprove('+l.id+',0)">رفض</button>';
   else if(l.status==='approved')acts='<button class="add sm grey" onclick="printLeave('+l.id+')">🖨</button>';
   return '<tr><td>'+esc(e.name||'—')+'</td><td>'+esc(lvTxt(l.kind))+'</td><td>'+fdate(l.from)+'</td><td>'+fdate(l.to)+'</td>'
   +'<td>'+num(l.days)+'</td><td>'+st+'</td><td>'+acts+'</td></tr>'}).join('')+'</table>';
 h+='</div>';
 h+='<div class=sec><h3>أرصدة الموظفين</h3><table class=ptbl><tr><th>الموظف</th><th>الرصيد السنوي</th><th>استهلك</th><th>المتبقي</th></tr>'
  +emps.map(e=>{const tot=+e.leaveBal||0,left=leaveBal(s,e.id);
   return '<tr><td>'+esc(e.name)+'</td><td>'+num(tot)+'</td><td>'+num(tot-left)+'</td><td'+(left<=0?' class=over':'')+'><b>'+num(left)+'</b></td></tr>'}).join('')+'</table></div>';
 return h}
window.leaveAdd=(ev)=>{ev.preventDefault();if(!canAct('leaveApprove'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const emp=+f.emp;if(!emp)return warn('اختر الموظف','الموظف');
 const from=String(f.from||''),to=String(f.to||'');
 const days=daysBetween(from,to);if(!days)return warn('التواريخ غير صحيح','التاريخ');
 if(!(s.leaves))s.leaves=[];
 s.leaves.push({id:nid(s,'leaves'),emp,kind:String(f.kind||'annual'),from,to,days,note:String(f.note||'').trim(),
  status:'pending',by:(curUser()||{}).name||'',created:Date.now()});
 AUD('add','إجازة',0,'طلب إجازة '+days+' يوم — '+((empOf(s,emp)||{}).name||''));
 save(s);render();toast('تم التسجيل الطلب')};
window.leaveApprove=async(id,ok)=>{if(!canAct('leaveApprove'))return toast('غير مسموح');
 const s=store(),l=(s.leaves||[]).find(x=>+x.id===+id);if(!l)return;
 if(!(await ask(ok?'اعتماد إجازة '+l.days+' يوم؟':'رفض الطلب؟',ok?'اعتماد إجازة':'رفض طلب',ok?'اعتمد':'ارفض')))return;
 l.status=ok?'approved':'rejected';l.appBy=(curUser()||{}).name||'';l.appAt=NOWT();
 AUD(ok?'lock':'edit','إجازة',l.id,(ok?'اعتماد ':'رفض ')+'إجازة '+((empOf(s,l.emp)||{}).name||''));
 save(s);render();toast(ok?'اتعمدت':'اترفضت')};

/* ---------- الإضافي ---------- */
function VOt(){const s=store();
 const rows=(s.ot||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const m=MONTH();
 const apr=rows.filter(o=>o.status==='approved'&&String(o.date).slice(0,7)===m);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>⏱ الإضافي (أوفر تايم)</h3></div>';
 h+='<div class=cards><div class=card><small>ساعات الشهر المعتمدة</small><b>'+num(apr.reduce((t,o)=>t+(+o.hours||0),0))+'</b></div>'
  +'<div class=card><small>قيمة الشهر المعتمدة</small><b>'+num(apr.reduce((t,o)=>t+(+o.amt||0),0))+'</b></div>'
  +'<div class=card><small>معلقة</small><b class="'+(rows.filter(o=>o.status==='pending').length?'over':'')+'">'+rows.filter(o=>o.status==='pending').length+'</b></div></div>';
 if(canAct('otApprove')){
  h+='<div class=sec><h3>➕ تسجيل إضافي</h3><form class=inl onsubmit="otAdd(event)">'
   +'<select name=emp style="flex:2">'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
   +'<input name=date type=date value="'+TODAY()+'" required>'
   +'<input name=hours type=number min=0 step=0.5 placeholder="الساعات" style="max-width:110px" required>'
   +'<input name=mult type=number min=1 step=0.25 value=1.5 placeholder="المعامل" style="max-width:100px">'
   +'<input name=note placeholder="السبب">'
   +'<button class=add>＋</button></form>'
   +'<p class=hint>المعدل = المرتب الأساسي ÷ 30 ÷ 8 × المعامل. المعتمد بينزل تلقائي في كشف الشهر.</p></div>';
 }
 h+='<div class=sec><h3>السجلات ('+rows.length+')</h3>';
 if(!rows.length)h+='<p class=hint>لا توجد إضافي مسجل.</p>';
 else h+='<table class=ptbl><tr><th>الموظف</th><th>التاريخ</th><th>ساعات</th><th>المعامل</th><th>القيمة</th><th>الحالة</th><th></th></tr>'
  +rows.slice(0,200).map(o=>{const e=empOf(s,o.emp)||{};
   let acts=o.status==='pending'&&canAct('otApprove')?'<button class="add sm" onclick="otApprove('+o.id+',1)">اعتماد</button> <button class="add sm grey" onclick="otApprove('+o.id+',0)">رفض</button>':'';
   return '<tr><td>'+esc(e.name||'—')+'</td><td>'+fdate(o.date)+'</td><td>'+num(o.hours)+'</td><td>'+num(o.mult)+'</td>'
   +'<td><b>'+num(o.amt)+'</b></td><td>'+(o.status==='approved'?'<b>معتمد</b>':(o.status==='rejected'?'مرفوض':'<b class=over>معلق</b>'))+'</td><td>'+acts+'</td></tr>'}).join('')+'</table>';
 h+='</div>';
 return h}
window.otAdd=(ev)=>{ev.preventDefault();if(!canAct('otApprove'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const emp=+f.emp,e=empOf(s,emp);if(!e)return warn('اختر الموظف','الموظف');
 const hours=+f.hours||0;if(!(hours>0))return warn('أدخل عدد الساعات','الساعات');
 const mult=+f.mult||1.5;
 if(!s.ot)s.ot=[];
 s.ot.push({id:nid(s,'ot'),emp,date:String(f.date||TODAY()),hours,mult,amt:r2(otRate(e,mult)*hours),
  note:String(f.note||'').trim(),status:'pending',by:(curUser()||{}).name||'',created:Date.now()});
 AUD('add','إضافي',0,'إضافي '+hours+' ساعة — '+e.name);
 save(s);render();toast('تم التسجيل الإضافي')};
window.otApprove=async(id,ok)=>{if(!canAct('otApprove'))return toast('غير مسموح');
 const s=store(),o=(s.ot||[]).find(x=>+x.id===+id);if(!o)return;
 o.status=ok?'approved':'rejected';o.appBy=(curUser()||{}).name||'';o.appAt=NOWT();
 AUD(ok?'lock':'edit','إضافي',o.id,(ok?'اعتماد ':'رفض ')+'إضافي '+((empOf(s,o.emp)||{}).name||''));
 save(s);render();toast(ok?'اتعمد':'اترفض')};

/* ---------- الجزاءات والمكافآت ---------- */
function VPen(){const s=store();
 const rows=(s.pen||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const m=MONTH(),apr=rows.filter(p=>p.status==='approved'&&String(p.date).slice(0,7)===m);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>⚖️ الجزاءات والمكافآت</h3></div>';
 h+='<div class=cards><div class=card><small>جزاءات الشهر</small><b>'+num(apr.filter(p=>p.kind==='penalty').reduce((t,p)=>t+(+p.amt||0),0))+'</b></div>'
  +'<div class=card><small>مكافآت الشهر</small><b>'+num(apr.filter(p=>p.kind==='bonus').reduce((t,p)=>t+(+p.amt||0),0))+'</b></div>'
  +'<div class=card><small>معلقة</small><b class="'+(rows.filter(p=>p.status==='pending').length?'over':'')+'">'+rows.filter(p=>p.status==='pending').length+'</b></div></div>';
 if(canAct('penApprove')){
  h+='<div class=sec><h3>➕ تسجيل</h3><form class=inl onsubmit="penAdd(event)">'
   +'<select name=emp style="flex:2">'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
   +'<select name=kind><option value=penalty>جزاء</option><option value=bonus>مكافأة</option></select>'
   +'<input name=date type=date value="'+TODAY()+'" required>'
   +'<input name=amt type=number min=0 step=1 placeholder="المبلغ" style="max-width:110px" required>'
   +'<input name=reason placeholder="السبب">'
   +'<button class=add>＋</button></form></div>';
 }
 h+='<div class=sec><h3>السجلات ('+rows.length+')</h3>';
 if(!rows.length)h+='<p class=hint>لا توجد جزاءات أو مكافآت.</p>';
 else h+='<table class=ptbl><tr><th>الموظف</th><th>النوع</th><th>التاريخ</th><th>المبلغ</th><th>السبب</th><th>الحالة</th><th></th></tr>'
  +rows.slice(0,200).map(p=>{const e=empOf(s,p.emp)||{};
   let acts=p.status==='pending'&&canAct('penApprove')?'<button class="add sm" onclick="penApprove('+p.id+',1)">اعتماد</button> <button class="add sm grey" onclick="penApprove('+p.id+',0)">رفض</button>':'';
   return '<tr><td>'+esc(e.name||'—')+'</td><td>'+(p.kind==='bonus'?'مكافأة':'جزاء')+'</td><td>'+fdate(p.date)+'</td>'
   +'<td><b>'+num(p.amt)+'</b></td><td><small>'+esc(p.reason||'')+'</small></td>'
   +'<td>'+(p.status==='approved'?'<b>معتمد</b>':(p.status==='rejected'?'مرفوض':'<b class=over>معلق</b>'))+'</td><td>'+acts+'</td></tr>'}).join('')+'</table>';
 h+='</div>';
 return h}
window.penAdd=(ev)=>{ev.preventDefault();if(!canAct('penApprove'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const emp=+f.emp,e=empOf(s,emp);if(!e)return warn('اختر الموظف','الموظف');
 const amt=+f.amt||0;if(!(amt>0))return warn('أدخل المبلغ','المبلغ');
 if(!s.pen)s.pen=[];
 s.pen.push({id:nid(s,'pen'),emp,kind:String(f.kind||'penalty'),date:String(f.date||TODAY()),amt,
  reason:String(f.reason||'').trim(),status:'pending',by:(curUser()||{}).name||'',created:Date.now()});
 AUD('add',f.kind==='bonus'?'مكافأة':'جزاء',0,(f.kind==='bonus'?'مكافأة ':'جزاء ')+num(amt)+' — '+e.name);
 save(s);render();toast('تم التسجيل')};
window.penApprove=async(id,ok)=>{if(!canAct('penApprove'))return toast('غير مسموح');
 const s=store(),p=(s.pen||[]).find(x=>+x.id===+id);if(!p)return;
 p.status=ok?'approved':'rejected';p.appBy=(curUser()||{}).name||'';p.appAt=NOWT();
 AUD(ok?'lock':'edit','جزاء/مكافأة',p.id,(ok?'اعتماد ':'رفض ')+(p.kind==='bonus'?'مكافأة':'جزاء'));
 save(s);render();toast(ok?'اتعمد':'اترفض')};

/* ---------- الهيكل التنظيمي ---------- */
function VUnits(){const s=store();
 const units=(s.units||[]).slice();
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>🏛 الهيكل التنظيمي</h3></div>';
 if(canAct('unitEdit')){
  h+='<div class=sec><h3>➕ وحدة جديدة</h3><form class=inl onsubmit="unitAdd(event)">'
   +'<input name=name placeholder="اسم الوحدة" style="flex:2" required>'
   +'<select name=parent><option value=0>— بدون تابعية —</option>'+units.map(u=>'<option value="'+u.id+'">'+esc(u.name)+'</option>').join('')+'</select>'
   +'<select name=head><option value=0>— المسؤول —</option>'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
   +'<button class=add>＋</button></form></div>';
 }
 if(!units.length){
  h+='<div class=panel><p class=hint>لا توجد وحدات بعد. اضغط «الهيكل المقترح» لأجل يتحمّل هيكل مستشفى كامل جاهز، وبعدها تعدّل فيه كما تريد.</p>'
   +(canAct('unitEdit')?'<button class=add onclick="unitSeed()">'+ICO.tree+' حمّل الهيكل المقترح</button>':'')+'</div>';
 }else{
  h+='<div class=sec><h3>'+ICO.tree+' الشجرة</h3><p class="hint orgdrag">اسحب الرسمة يمين وشمال لأجل تشوف كل الأقسام.</p><div class=treewrap>'+unitTree(s)+'</div></div>';
  h+='<div class="panel noprint"><button class="add sm" onclick="printUnits(\'A4\')">'+ICO.printer+' طباعة A4</button>'
   +' <button class="add sm" onclick="printUnits(\'A3\')">'+ICO.printer+' طباعة A3 (بوستر)</button>'
   +' <button class="add sm grey" onclick="printUnits(\'fit\')">ملء الصفحة</button>'
   +(canAct('unitEdit')?' <button class="add sm grey" onclick="unitSeed()">استكمال الهيكل المقترح</button>':'')+'</div>';
  h+='<div class=sec><h3>الوحدات ('+units.length+')</h3><p class=hint>● موجود من الافتتاح · ○ مخطط له لاحقًا (الذي عليه ○ لا يظهر في البوستر). اضغط على العلامة لأجل تغيّرها.</p><table class=ptbl><tr><th>الحالة</th><th>الوحدة</th><th>تابعة لـ</th><th>المسؤول</th><th>موظفين</th></tr>'
   +units.map(u=>'<tr><td>'+(canAct('unitEdit')?'<button class="add sm '+(+u.plan?'grey':'')+'" onclick="unitPlan('+u.id+')">'+(+u.plan?'○ مخطط':'● موجود')+'</button>':(+u.plan?'○':'●'))+'</td><td><b>'+esc(u.name)+'</b></td><td><small>'+esc(u.parent?unitName(s,u.parent):'—')+'</small></td>'
   +'<td><small>'+esc(u.head?((empOf(s,u.head)||{}).name||''):'—')+'</small></td>'
   +'<td>'+emps.filter(e=>+e.unit===+u.id).length+'</td></tr>').join('')+'</table></div>';
 }
 h+='<div class=sec><h3>توزيع الموظفين</h3>'
  +(emps.length?'<table class=ptbl><tr><th>الموظف</th><th>الوظيفة</th><th>الوحدة</th><th>المدير</th></tr>'
   +emps.map(e=>'<tr><td>'+esc(e.name)+'</td><td><small>'+esc(e.job||'')+'</small></td>'
   +'<td><small>'+esc(unitName(s,e.unit)||'—')+'</small></td>'
   +'<td><small>'+esc(e.mgr?((empOf(s,e.mgr)||{}).name||''):'—')+'</small></td></tr>').join('')+'</table>'
   :'<p class=hint>لا توجد موظفين.</p>')+'</div>';
 return h}
/* ---------- الهيكل التنظيمي: رسمة شجرة ---------- */
const UNIT_TPL=[
 ['مجلس الإدارة',0],
 ['المدير العام','مجلس الإدارة'],
 ['المدير التنفيذي (نائب المدير العام)','المدير العام'],
 ['مكتب المدير العام','المدير التنفيذي (نائب المدير العام)'],
 ['الشئون القانونية','المدير التنفيذي (نائب المدير العام)'],
 ['العلاقات العامة والتسويق','المدير التنفيذي (نائب المدير العام)'],
 ['مدير طبي','المدير العام'],
 ['العيادات الخارجية','مدير طبي'],
 ['القسم الداخلي','مدير طبي'],
 ['غرفة العمليات','مدير طبي'],
 ['وحدة التعقيم المركزي CSSD','مدير طبي'],
 ['الحضانات','مدير طبي'],
 ['المعمل والأشعة','مدير طبي'],
 ['بنك الدم','مدير طبي'],
 ['وحدة الغسيل الكلوي','مدير طبي'],
 ['العلاج الطبيعي والتأهيل','مدير طبي'],
 ['العلاج النفسي والخدمة الاجتماعية','مدير طبي'],
 ['التغذية العلاجية والمطبخ','مدير طبي'],
 ['الطوارئ','مدير طبي'],
 ['الإسعاف','الطوارئ'],
 ['مدير تمريض','المدير العام'],
 ['تمريض العيادات','مدير تمريض'],
 ['تمريض الداخلي','مدير تمريض'],
 ['تمريض العمليات','مدير تمريض'],
 ['تمريض الحضانات','مدير تمريض'],
 ['مدير إداري ومالي','المدير العام'],
 ['الاستقبال والتسجيل','مدير إداري ومالي'],
 ['الحسابات والخزينة','مدير إداري ومالي'],
 ['الموارد البشرية','مدير إداري ومالي'],
 ['المخازن والمشتريات','مدير إداري ومالي'],
 ['الصيانة العامة','مدير إداري ومالي'],
 ['الهندسة الطبية','مدير إداري ومالي'],
 ['تكنولوجيا المعلومات IT','مدير إداري ومالي'],
 ['التدريب والتعليم الطبي المستمر','مدير إداري ومالي'],
 ['الأمن والنظافة','مدير إداري ومالي'],
 ['المشرحة','مدير إداري ومالي'],
 ['السجلات الطبية','مدير إداري ومالي'],
 ['مسؤول الجودة وسلامة المريض','المدير العام'],
 ['مكافحة العدوى','مسؤول الجودة وسلامة المريض'],
 ['شكاوى المرضى','مسؤول الجودة وسلامة المريض'],
 ['السلامة والصحة المهنية','مسؤول الجودة وسلامة المريض'],
 ['الصيدلية','المدير العام']
];
function unitStaffName(s,u){
 const head=u.head?((empOf(s,u.head)||{}).name||''):'';
 if(head)return head;
 const list=(s.employees||[]).filter(e=>+e.unit===+u.id&&e.active!==false);
 return list.length===1?(list[0].name||''):'';
}
function unitBox(s,u,cls){const nm=unitStaffName(s,u);
 return '<div class="'+(cls||'org-item')+'">'+esc(u.name)+(nm?'<small>'+esc(nm)+'</small>':'')+'</div>'}
function unitMark(u){return (+u.plan? '<span class="org-flag plan">○</span>' : '<span class="org-flag">●</span>')}
function unitTree(s,forPrint){
 const all=(s.units||[]).slice();
 if(!all.length)return '';
 const units=forPrint?all.filter(u=>!+u.plan):all;
 const kids=id=>units.filter(u=>+u.parent===+id);
 const roots=units.filter(u=>!u.parent||!units.some(x=>+x.id===+u.parent));
 const nm=u=>unitStaffName(s,u);
 let h='<div class="orgwrap'+(forPrint?' org-print':'')+'"><div class=org>';
 h+=roots.map(r0=>{
  const chain=[r0];let r=r0;
  while(kids(r.id).length===1){r=kids(r.id)[0];chain.push(r)}
  let x=chain.map((c,i)=>(i?'<div class=org-bus></div>':'')+'<div class="org-root'+(i?' org-lvl'+i:'')+'">'+unitMark(c)+esc(c.name)+(nm(c)?'<small>'+esc(nm(c))+'</small>':'')+'</div>').join('');
  const cols=kids(r.id);
  if(!cols.length)return x;
  x+='<div class=org-bus></div><div class=org-cols>';
  x+=cols.map(c=>{
   const its=kids(c.id);
   return '<div class=org-col><div class=org-head>'+unitMark(c)+esc(c.name)+(nm(c)?'<small>'+esc(nm(c))+'</small>':'')+'</div>'
    +(its.length?'<ul class=org-list>'+its.map(i=>{const sub=kids(i.id);
      return '<li>'+unitMark(i)+esc(i.name)+(nm(i)?'<small>'+esc(nm(i))+'</small>':'')
       +(sub.length?'<ul class=org-sub>'+sub.map(g=>'<li>'+unitMark(g)+esc(g.name)+(nm(g)?' <i>'+esc(nm(g))+'</i>':'')+'</li>').join('')+'</ul>':'')+'</li>'}).join('')+'</ul>':'')
    +'</div>'}).join('');
  return x+'</div>'}).join('');
 return h+'</div></div>'}
window.unitSeed=()=>{if(!canAct('unitEdit'))return toast('غير مسموح');
 const s=store();if(!s.units)s.units=[];
 const byName={};s.units.forEach(u=>{byName[u.name]=u.id});
 let added=0;
 for(const [name,parent] of UNIT_TPL){
  if(byName[name])continue;
  const id=nid(s,'units');
  s.units.push({id,name,parent:parent?(byName[parent]||0):0,head:0,plan:0});
  byName[name]=id;added++}
 if(!added)return toast('الهيكل موجود بالفعل');
 save(s);render();toast('تمت الإضافة '+added+' وحدة للهيكل')};
window.unitPlan=id=>{if(!canAct('unitEdit'))return toast('غير مسموح');
 const s=store(),u=(s.units||[]).find(x=>+x.id===+id);if(!u)return;
 u.plan=+u.plan?0:1;AUD('edit','وحدة',u.id,(u.plan?'مخطط: ':'موجود: ')+u.name);save(s);render();toast(u.plan?'اتعلمت «مخطط له لاحقًا»':'اتعلمت «موجود من الافتتاح»')};
window.unitPrintHTML=(size)=>{const s=store();
 const pg=size==='A3'?'size:A3 landscape':"size:A4 landscape";
 const sz=size==='A3'?'A3':'A4';
 const js="window.addEventListener('load',function(){(function(){var SZ='"+sz+"';"
 +"var mm=3.7795,pg=SZ==='A3'?[420,297]:[297,210];"
 +"var pw=pg[0]*mm-2*17,ph=pg[1]*mm-2*17;"
 +"var doc=document.querySelector('.inv.doc');"
 +"function fit(w){w.style.zoom='1';var inner=w.querySelector('.org')||w;"
 +"var o=doc.getBoundingClientRect().height-inner.getBoundingClientRect().height;"
 +"var avail=ph-o-26;var z=Math.min(pw/(inner.scrollWidth+2),avail/(inner.scrollHeight+2));return z}"
 +"var ws=[].slice.call(document.querySelectorAll('.orgwrap'));var z=fit(ws[0]);"
 +"if(z<0.62&&ws.length===1){"
 +"var w=ws[0],cols=[].slice.call(w.querySelectorAll('.org-col'));"
 +"if(cols.length>2){var half=Math.ceil(cols.length/2);"
 +"var w2=w.cloneNode(true);var c2=[].slice.call(w2.querySelectorAll('.org-col'));"
 +"cols.slice(half).forEach(function(c){c.parentNode.removeChild(c)});"
 +"c2.slice(0,half).forEach(function(c){c.parentNode.removeChild(c)});"
 +"w2.style.pageBreakBefore='always';w.parentNode.insertBefore(w2,w.nextSibling);"
 +"ws=[w,w2];z=Math.min(fit(ws[0]),fit(ws[1]));}}"
 +"ws.forEach(function(w){w.style.zoom=String(z)});"
 +"var w0=ws[0];var used=doc.getBoundingClientRect().height;var slackPx=ph-used-8;"
 +"if(slackPx>10){w0.style.marginTop=Math.round(slackPx/2)+\"px\"}"
+"setTimeout(function(){window.print()},600);})();});";
 return '<html dir=rtl><head><meta charset=utf-8><title>الهيكل التنظيمي</title><link rel=stylesheet href="style.css">'
  +'<style>@page{'+pg+';margin:5mm}body{padding:0;background:#fff;margin:0}'
  +'.orgwrap{border:0;background:#fff;overflow:visible;display:flex;justify-content:center;margin:0 auto}'
  +'.org{min-width:0}.inv.doc{padding:0 0 20px;max-width:none;width:100%;box-sizing:border-box}'
  +'.inv-top{display:flex;justify-content:flex-start;align-items:center;gap:9px;border-bottom:2px solid #14213d;padding-bottom:5px;margin-bottom:5px;overflow:hidden}'
  +'.inv-logo{height:38px;width:38px;flex:none;object-fit:contain}'
  +'.inv-co{flex:1;min-width:0;display:flex;align-items:baseline;justify-content:flex-start;gap:14px;white-space:nowrap;overflow:hidden;font-size:8.6pt;color:#222}'
  +'.inv-co b{font-size:12pt;white-space:nowrap}.inv-co div{font-size:8pt;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.inv-en{display:none}'
  +'.doc-ttl{font-size:13.5pt;margin:3px 0 1px}.doc-sub{font-size:8.6pt;margin:0 0 4px;color:#444}'
  +'.doc-foot{position:fixed;bottom:0;right:0;left:0;font-size:7pt;padding:3px 0 0;margin:0;border-top:1px solid #999;white-space:nowrap;overflow:hidden;justify-content:center}'
  +'</style></head><body>'
  +PRINT.doc({title:'الهيكل التنظيمي — مستشفى النحاس التخصصي',sub:'التسلسل: المدير العام ← المدراء ← الأقسام',body:unitTree(s,true)})
  +'<scr'+'ipt>'+js+'</scr'+'ipt></body></html>'};
window.printUnits=(size)=>{const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write(unitPrintHTML(size)+'\n<scr'+'ipt>window.onload=function(){setTimeout(function(){window.print()},300)}</scr'+'ipt>');
 w.document.close()};
window.unitAdd=(ev)=>{ev.preventDefault();if(!canAct('unitEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم الوحدة','الاسم');
 if(!s.units)s.units=[];
 s.units.push({id:nid(s,'units'),name,parent:+f.parent||0,head:+f.head||0});
 AUD('add','وحدة',0,'إضافة وحدة '+name);
 save(s);render();toast('اتضافت الوحدة')};

/* ---------- المستندات ---------- */
function VEmpDocs(){const s=store();
 const rows=(s.empDocs||[]).slice().sort((a,b)=>String(b.to||'').localeCompare(String(a.to||''))||b.id-a.id);
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const t=TODAY();
 const exp=rows.filter(d=>d.to&&String(d.to)<t);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>📄 مستندات الموظفين</h3>'
  +'<button class="add grey" onclick="printEmpDocs(0)">'+ICO.printer+' كشف المستندات</button></div>';
 const _miss=emps.filter(e=>empDocStatus(s,e.id).some(x=>x.state==='missing'&&x.req.req)).length;
 const _soon=emps.reduce((t,e)=>t+empDocStatus(s,e.id).filter(x=>x.state==='soon'||x.state==='expired').length,0);
 const _avg=emps.length?Math.round(emps.reduce((t,e)=>t+empDocScore(s,e.id).pct,0)/emps.length):100;
 h+='<div class=cards><div class=card><small>مستندات مسجلة</small><b>'+rows.length+'</b></div>'
  +'<div class=card><small>خلص تاريخها</small><b class="'+(exp.length?'over':'')+'">'+exp.length+'</b></div>'
  +'<div class=card><small>موظفين ناقصهم إلزامي</small><b class="'+(_miss?'over':'')+'">'+_miss+'</b></div>'
  +'<div class=card><small>مستندات هتنتهي/منتهية</small><b class="'+(_soon?'over':'')+'">'+_soon+'</b></div>'
  +'<div class=card><small>متوسط اكتمال الملفات</small><b>'+_avg+'%</b></div></div>';
 if(emps.length){
  h+='<div class=sec><h3>اكتمال ملفات الموظفين</h3><table class=ptbl><tr><th>الموظف</th><th>الوظيفة</th><th>الاكتمال</th><th>ناقص</th><th></th></tr>'
   +emps.map(e=>{const sc=empDocScore(s,e.id),ms=empDocStatus(s,e.id).filter(x=>x.state==='missing'&&x.req.req);
    return '<tr><td><b>'+esc(e.name)+'</b></td><td><small>'+esc(e.job||'')+'</small></td>'
    +'<td class="'+(sc.pct>=100?'ok':'over')+'"><b>'+sc.pct+'%</b> ('+sc.ok+'/'+sc.total+')</td>'
    +'<td><small>'+esc(ms.map(x=>x.req.n).join(' · ')||'—')+'</small></td>'
    +'<td><button class="add sm grey" onclick="go(\'empfile-'+e.id+'\')">📁 الملف</button></td></tr>'}).join('')+'</table></div>'}
 if(canAct('empDocEdit')){
  h+='<div class=sec><h3>➕ مستند</h3><form class=inl onsubmit="empDocAdd(event)">'
   +'<select name=emp style="flex:2">'+emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select>'
   +'<select name=kind><option value=contract>عقد</option><option value=qual>مؤهل</option><option value=id>بطاقة</option><option value=ins>شهادة تأمينية</option><option value=other>أخرى</option></select>'
   +'<input name=title placeholder="الوصف" style="flex:2">'
   +'<input name=no placeholder="الرقم" style="max-width:120px">'
   +'<input name=from type=date value="'+TODAY()+'">'
   +'<input name=to type=date>'
   +'<button class=add>＋</button></form></div>';
 }
 h+='<div class=sec><h3>المستندات ('+rows.length+')</h3>';
 if(!rows.length)h+='<p class=hint>لا توجد مستندات مسجلة.</p>';
 else h+='<table class=ptbl><tr><th>الموظف</th><th>النوع</th><th>الوصف</th><th>الرقم</th><th>من</th><th>إلى</th></tr>'
  +rows.slice(0,200).map(d=>{const e=empOf(s,d.emp)||{};const bad=d.to&&String(d.to)<t;
   return '<tr><td>'+esc(e.name||'—')+'</td><td><small>'+esc(docKindTxt(d.kind))+'</small></td><td>'+esc(d.title||'')+'</td>'
   +'<td><small>'+esc(d.no||'')+'</small></td><td>'+fdate(d.from)+'</td>'
   +'<td'+(bad?' class=over':'')+'>'+fdate(d.to)+'</td></tr>'}).join('')+'</table>';
 h+='</div>';
 return h}
const DOC_KIND={contract:'عقد',qual:'مؤهل',id:'بطاقة',ins:'شهادة تأمينية',other:'أخرى'};
const docKindTxt=k=>DOC_KIND[k]||'أخرى';
window.empDocAdd=(ev)=>{ev.preventDefault();if(!canAct('empDocEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const emp=+f.emp;if(!emp)return warn('اختر الموظف','الموظف');
 if(!s.empDocs)s.empDocs=[];
 s.empDocs.push({id:nid(s,'empDocs'),emp,kind:String(f.kind||'other'),title:String(f.title||'').trim(),
  no:String(f.no||'').trim(),from:String(f.from||''),to:String(f.to||''),note:'',by:(curUser()||{}).name||''});
 AUD('add','مستند',0,'مستند '+docKindTxt(f.kind)+' — '+((empOf(s,emp)||{}).name||''));
 save(s);render();toast('تمت الإضافة المستند')};

/* ---------- التأمينات الاجتماعية ---------- */
/* 0.36.84: سداد التأمينات المستحقة (حساب ٢٢٢٠) */
function insPayBal(s){const id=accIdOf(s,'2220');if(!id)return 0;let b=0;
 (ledger(s)||[]).forEach(e=>(e.lines||[]).forEach(l=>{if(+l.acc===id)b+=(+l.cr||0)-(+l.dr||0)}));return r2(b)}
window.insPaySave=async function(ev){ev.preventDefault();if(!canAct('insEdit'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(ev.target));
 const amt=r2(+f.amt||0);if(!(amt>0))return warn('أدخل مبلغ صحيح','سداد التأمينات');
 const mon=String(f.month||'').trim();if(!/^\d{4}-\d{2}$/.test(mon))return warn('اختر شهر السداد','سداد التأمينات');
 const method=String(f.method||'cash');
 const g=assertDayOpen(s,TODAY(),'سداد تأمينات');if(!g.ok)return;
 if(method==='cash'){const csh=cashOnHand(s);if(amt>csh+0.001)return warn('الخزينة فيها '+num(csh)+' ج بس','رصيد الخزينة لا يكفي')}
 const id=nid(s,'insPays');
 s.insPays=s.insPays||[];
 s.insPays.push({id:id,no:'INP-'+id,month:mon,amt:amt,method:method,ref:String(f.ref||'').trim(),
  date:g.date,by:(curUser()||{}).name||(curUser()||{}).u||'',at:NOWT()});
 AUD('add','سداد تأمينات',id,'سداد '+num(amt)+' ج لشهر '+monName(mon)+(method==='bank'?' — بنك':' — نقدي'));
 save(s);render();toast('اتسجل سداد التأمينات '+num(amt)+' ج')};
function VInsPay(){const s=store(),liab=insPayBal(s);
 const list=(s.insPays||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 const rows=list.map(ip=>[esc(ip.no||''),esc(monName(ip.month)),esc(ip.method==='bank'?'بنك / تحويل':'نقدي'),
  esc(ip.ref||'—'),{html:num(ip.amt)},fdate(ip.date),esc(ip.by||'—')]);
 const tot=r2(list.reduce((t,x)=>t+(+x.amt||0),0));
 let h='<div class=crumb><a href="#" onclick="go(\'ins\');return false">← التأمينات الاجتماعية</a></div>'
  +'<div class=mtop><h3>🏦 سداد التأمينات المستحقة</h3>'
  +'<button class="add grey" onclick="printInsPay()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>المستحق المتبقي (٢٢٢٠)</small><b'+(liab>0.01?' class=over':'')+'>'+num(liab)+'</b></div>'
  +'<div class=card><small>إجمالي المسدد</small><b>'+num(tot)+'</b></div>'
  +'<div class=card><small>عدد السدادات</small><b>'+list.length+'</b></div></div>';
 if(canAct('insEdit')){
  h+='<div class=panel><b>تسجيل سداد جديد</b><form onsubmit="insPaySave(event)"><div class=grid>'
   +'<label>الشهر<input type=month name=month value="'+MONTH()+'" required></label>'
   +'<label>المبلغ (ج)<input type=number name=amt min=0 step=0.01 required></label>'
   +'<label>طريقة الدفع<select name=method><option value=cash>نقدي — الخزينة</option><option value=bank>بنك / تحويل</option></select></label>'
   +'<label>مرجع التحويل<input name=ref placeholder="رقم الإيصال أو التحويل"></label>'
   +'</div><button class="add sm">💾 حفظ السداد</button></form>'
   +'<p class=hint>القيد: مدين ٢٢٢٠ «تأمينات مستحقة تدفع» / دائن الخزينة أو البنك — المبلغ بينزل الالتزام من الميزانية.</p></div>'}
 h+='<div class=sec><h3>سجل السداد ('+list.length+')</h3>'
  +(rows.length?'<table class=ptbl><tr><th>رقم</th><th>الشهر</th><th>الطريقة</th><th>المرجع</th><th>المبلغ (ج)</th><th>التاريخ</th><th>بواسطة</th></tr>'
   +rows.map(r=>'<tr>'+r.map(c=>(c&&c.html!=null)?'<td>'+c.html+'</td>':'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table>'
   :'<p class=hint>لا يوجد سداد مسجل لحد الآن.</p>')+'</div>';
 return h}
function printInsPay(){const s=store();
 const rows=(s.insPays||[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id)
  .map(ip=>[fdate(ip.date),esc(ip.no||''),esc(monName(ip.month)),esc(ip.method==='bank'?'بنك / تحويل':'نقدي'),
   esc(ip.ref||'—'),{html:num(ip.amt)}]);
 const tot=r2((s.insPays||[]).reduce((t,x)=>t+(+x.amt||0),0));
 const html=PRINT.doc({title:'كشف سداد التأمينات الاجتماعية',sub:s.cfg.name,
  meta:['التاريخ: '+fdate(TODAY()),'المستحق المتبقي: '+num(insPayBal(s))+' ج','عدد السدادات: '+rows.length],
  body:(rows.length?PRINT.tbl(['التاريخ','رقم السند','الشهر','الطريقة','المرجع','المبلغ (ج)'],rows):'<p>لا يوجد سداد مسجل.</p>'),
  totals:[{k:'إجمالي المسدد',v:tot,grand:true}],signs:['الخزنة','المدير المالي']});
 accPrint(html,'كشف سداد التأمينات')}
function VIns(){const s=store();
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const m=MONTH();
 const totEmp=emps.reduce((t,e)=>t+r2((+e.insBase||0)*(+e.insEmpShare||0)/100),0);
 const totComp=emps.reduce((t,e)=>t+r2((+e.insBase||0)*(+e.insCompShare||0)/100),0);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=mtop><h3>🏦 التأمينات الاجتماعية</h3>'
  +'<button class="add" onclick="go(\'inspay\')">🏦 سداد التأمينات</button> '
  +'<button class="add grey" onclick="printInsReport(\''+m+'\')">'+ICO.printer+' تقرير التأمينات A4</button></div>';
 h+='<div class=cards><div class=card><small>حصة الموظفين / شهر</small><b>'+num(totEmp)+'</b></div>'
  +'<div class=card><small>حصة المستشفى / شهر</small><b>'+num(totComp)+'</b></div>'
  +'<div class=card><small>الإجمالي</small><b>'+num(totEmp+totComp)+'</b></div></div>';
 h+='<div class=sec><h3>بيانات التأمين لكل موظف</h3>';
 h+=emps.length?'<table class=ptbl><tr><th>الموظف</th><th>رقم التأمين</th><th>الأجر التأميني</th><th>حصة الموظف %</th><th>حصة المستشفى %</th><th>الخصم الشهري</th><th></th></tr>'
  +emps.map(e=>{const empS=+e.insEmpShare||0,compS=+e.insCompShare||0;
   return '<tr><td><b>'+esc(e.name)+'</b></td><td><small dir=ltr>'+esc(e.insNo||'—')+'</small></td>'
   +'<td>'+num(e.insBase||0)+'</td><td>'+num(empS)+'</td><td>'+num(compS)+'</td>'
   +'<td>'+num(r2((+e.insBase||0)*empS/100))+'</td>'
   +'<td>'+(canAct('insEdit')?'<button class="add sm" onclick="insEditAsk('+e.id+')">تعديل</button>':'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد موظفين.</p>';
 h+='<p class=hint>حصة الموظف بتتخصم تلقائي في كشف الرواتب. الافتراضي: موظف 11% — مستشفى 18.75%.</p></div>';
 return h}
window.insEditAsk=async(id)=>{if(!canAct('insEdit'))return toast('غير مسموح');
 const s=store(),e=empOf(s,id);if(!e)return;
 const no=await prompt2('رقم التأمين الاجتماعي',e.insNo||'');if(no===null)return;
 const base=await prompt2('الأجر التأميني (جنيه)',String(+e.insBase||(+e.salary||0)));if(base===null)return;
 const es=await prompt2('حصة الموظف %',String(e.insEmpShare!=null?e.insEmpShare:11));if(es===null)return;
 const cs=await prompt2('حصة المستشفى %',String(e.insCompShare!=null?e.insCompShare:18.75));if(cs===null)return;
 e.insNo=String(no).trim();e.insBase=+base||0;e.insEmpShare=+es||0;e.insCompShare=+cs||0;
 AUD('edit','تأمينات',e.id,'تعديل تأمين '+e.name);save(s);render();toast('اتحفظ')};

/* ---------- كشف الرواتب: تحديث من الإضافي والجزاءات ---------- */
window.payRefresh=async(pid)=>{if(!canAct('payrollRun'))return toast('غير مسموح');
 const s=store(),p=(s.payrolls||[]).find(x=>+x.id===+pid);if(!p||p.lock)return toast('الكشف مقفول');
 if(!(await ask('سيتم تحديث الإضافي والخصومات من الحضور الفعلي (غياب وتأخير وإضافي) ومن الإضافي والجزاءات المعتمدة وتأمينات الشهر. تكمل؟','تحديث الكشف','حدّث')))return;
 (p.rows||[]).forEach(r=>{const ap=attPayCalc(s,r.emp,p.month);
  r.extra=r2(hrExtraFor(s,r.emp,p.month)+ap.otAmt);r.ded=hrDedFor(s,r.emp,p.month);
  r.attOt=ap.otAmt;r.absDed=ap.absentDed;r.lateDed=ap.lateDed;r.attAbs=ap.abs;r.attLate=ap.lateMin;r.attOtMin=ap.otMin;r.noPlan=ap.noPlan});
 p.attSig=attSig(s,p.month);
 /* 0.36.5 (إصلاح): مصروف المرتبات يتحدّث مع صافي الكشف بعد أي تحديث، وإلا الحسابات تطلع فرق مستحق */
 expSet(s,'payroll',p.id,payTot(p),'مرتبات '+monName(p.month));
 AUD('edit','كشف رواتب',p.id,'تحديث من الإضافي/الجزاءات '+monName(p.month)+' — صافي '+num(payTot(p)));
 save(s);render();toast('اتحدث الكشف')};

/* ---------- الطباعة A4 ---------- */
function printLeave(id){const s=store(),l=(s.leaves||[]).find(x=>+x.id===+id);if(!l)return;
 const e=empOf(s,l.emp)||{};
 const html=PRINT.doc({title:'نموذج إجازة',sub:s.cfg.name,
  meta:['الموظف: '+esc(e.name||'—'),'الوظيفة: '+esc(e.job||'—'),'الوحدة: '+esc(unitName(s,e.unit)||'—'),
        'نوع الإجازة: '+esc(lvTxt(l.kind)),'من '+fdate(l.from)+' إلى '+fdate(l.to),'عدد الأيام: '+num(l.days)],
  body:(l.note?'<p>ملاحظة: '+esc(l.note)+'</p>':'')+'<p>الرصيد المتبقي بعد الاعتماد: '+num(leaveBal(s,l.emp))+' يوم</p>',
  signs:['الموظف','مدير الموارد البشرية']});
 accPrint(html,'نموذج إجازة')}
function printLeaveBalance(){const s=store();
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const rows=emps.map(e=>{const tot=+e.leaveBal||0,left=leaveBal(s,e.id);
  return [esc(e.name),esc(e.job||''),esc(unitName(s,e.unit)||''),num(tot),num(tot-left),num(left)]});
 const html=PRINT.doc({title:'أرصدة الإجازات',sub:s.cfg.name,
  meta:['التاريخ: '+fdate(TODAY()),'عدد الموظفين: '+emps.length],
  body:PRINT.tbl(['الموظف','الوظيفة','الوحدة','الرصيد السنوي','المستهلك','المتبقي'],rows),
  signs:['الموارد البشرية','المدير']});
 accPrint(html,'أرصدة الإجازات')}
function printEmpDocs(empId){const s=store();
 const list=(s.empDocs||[]).filter(d=>!empId||+d.emp===+empId);
 const e=empId?(empOf(s,empId)||{}):null;
 const rows=list.slice().sort((a,b)=>String(b.from||'').localeCompare(String(a.from||'')))
  .map(d=>[esc((empOf(s,d.emp)||{}).name||''),esc(docKindTxt(d.kind)),esc(d.title||''),esc(d.no||''),fdate(d.from),fdate(d.to)]);
 const html=PRINT.doc({title:'كشف مستندات الموظفين',sub:s.cfg.name,
  meta:['التاريخ: '+fdate(TODAY())].concat(e?['الموظف: '+esc(e.name||'')]:[]),
  body:(rows.length?PRINT.tbl(['الموظف','النوع','الوصف','الرقم','من','إلى'],rows):'<p>لا توجد مستندات.</p>'),
  signs:['الموارد البشرية','المدير']});
 accPrint(html,'كشف المستندات')}
function printInsReport(month){const s=store();month=month||MONTH();
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 const rows=emps.map(e=>{const base=+e.insBase||0,es=+e.insEmpShare||0,cs=+e.insCompShare||0;
  return [esc(e.name),esc(e.insNo||'—'),num(base),num(es)+'%',num(r2(base*es/100)),num(cs)+'%',num(r2(base*cs/100))]});
 const totEmp=r2(emps.reduce((t,e)=>t+(+e.insBase||0)*(+e.insEmpShare||0)/100,0));
 const totComp=r2(emps.reduce((t,e)=>t+(+e.insBase||0)*(+e.insCompShare||0)/100,0));
 const html=PRINT.doc({title:'تقرير التأمينات الاجتماعية',sub:s.cfg.name,
  meta:['الشهر: '+monName(month),'عدد الموظفين: '+emps.length,'التاريخ: '+fdate(TODAY())],
  body:PRINT.tbl(['الموظف','رقم التأمين','الأجر التأميني','حصة الموظف','قيمة حصة الموظف','حصة المستشفى','قيمة حصة المستشفى'],rows),
  totals:[{k:'إجمالي حصة الموظفين',v:totEmp},{k:'إجمالي حصة المستشفى',v:totComp},{k:'الإجمالي',v:r2(totEmp+totComp),grand:true}],
  signs:['الموارد البشرية','المدير المالي']});
 accPrint(html,'تقرير التأمينات')}

/* ===== التقارير والخزنة ===== */
let repMonth=TODAY().slice(0,7),repFrom='',repTo='',closeCash='';
const monthOf=d=>String(d).slice(0,7);
function VReports(){const s=store(),t=TODAY(),m=repMonth;
 const inM=d=>monthOf(d)===m;
 const invM=s.invoices.filter(v=>inM(v.date));
 /* 0.36.8: المبيعات بدون ضريبة القيمة المضافة (نفس أساس الحسابات) */
 const sales=invM.reduce((x,v)=>x+r2(invTotal(v)-(+v.vat||0)),0);
 const collM=cashIn(s,null,m).net;
 const _exM=expSplit(s,e=>inM(e.date)),expM=_exM.cash,expCreditM=_exM.credit;
 const invT=s.invoices.filter(v=>v.date===t),_exT=expSplit(s,e=>e.date===t),expT=_exT.cash;
 const expRowsT=(s.expenses||[]).filter(e=>e.date===t&&isCashExp(e));
 const refT=r2((s.refunds||[]).filter(r=>r.date===t).reduce((x,r)=>x+(+r.amt||0),0));
 const collT=cashIn(s,t).net;
 const creditT=insDue(s);
 const expTSum=r2(expT);
 const dues=patDues(s);
 let h='<div class=mtop><h3>📊 التقارير</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=cards><div class=card><small>مبيعات '+mname(m)+'</small><b>'+num(sales)+'</b><small class=hint>'+invM.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل '+mname(m)+'</small><b>'+num(collM)+'</b></div>'
  +'<div class=card><small>مصاريف نقدية '+mname(m)+'</small><b class="'+(expM?'over':'')+'">'+num(expM)+'</b>'
   +(expCreditM?'<small class=hint>+ مشتريات آجلة '+num(expCreditM)+'</small>':'')+'</div>'
  +'<div class=card><small>صافي '+mname(m)+' (نقدي)</small><b>'+num(collM-expM)+'</b><small class=hint>تحصيل ناقص مصروف — غير صافي الحسابات (استحقاق)</small></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(dues)+'</b></div></div>';
 h+='<div class=quick><button class="add qbtn2" onclick="go(\'rep-month\')">📅 تقرير الشهر</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'rep-exp\')">📂 مصروفات حسب البند</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'rep-pay\')">💰 تقرير المرتبات</button>'
  +(canPage('accounts')?'<button class="add qbtn2" onclick="go(\'accounts\')">🧮 الحسابات والأرباح</button>':'')
  +'<button class="add qbtn2 grey" onclick="window.print()">'+ICO.printer+' طباعة الصفحة</button></div>';
 /* خزنة اليوم */
 h+='<div class=sec><h3>💰 خزنة اليوم — '+fdate(t)+'</h3>'
  +'<div class=cards><div class=card><small>فواتير اليوم</small><b>'+num(invT.reduce((x,v)=>x+invTotal(v),0))+'</b><small class=hint>'+invT.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل اليوم</small><b>'+num(collT)+'</b></div>'
  +(refT?'<div class=card><small>رد نقدي اليوم</small><b class=over>'+num(refT)+'</b></div>':'')
  +'<div class=card><small>مصاريف اليوم</small><b class="'+(expTSum?'over':'')+'">'+num(expTSum)+'</b></div>'
  +'<div class=card><small>صافي الدرج</small><b>'+num(collT-expTSum)+'</b></div>'
  +'<div class=card><small>مستحق على الشركات/التأمين</small><b>'+num(creditT)+'</b></div></div>';
 if(canAct('expense'))h+='<form class=inl onsubmit="expAdd(event)"><input name=amt type=number min=0.01 step=0.01 placeholder="المبلغ" required><input name=t placeholder="البيان (أجرة، كهربا، صيانة…)" required>'
 +'<select name=cat><option value=0>البند</option>'+(s.expCats||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select>'
 +'<select name=cc><option value=0>مركز التكلفة</option>'+(s.costCenters||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select>'
 +'<button class=add>تسجيل مصروف</button></form>';
 if(expRowsT.length)h+='<table class=ptbl><tr><th>البيان</th><th>البند</th><th>المبلغ</th><th></th></tr>'+expRowsT.map(e=>'<tr><td>'+esc(e.t)+(e.src?' <span class=tag>أوتوماتيك</span>':'')+'</td><td>'+esc(expCatName(s,e.cat)||'—')+'</td><td class=over>'+num(e.amt)+'</td><td>'+(canAct('expense')&&!e.src?'<button class=x onclick="expDel('+e.id+')">✕</button>':'')+'</td></tr>').join('')+'</table>';
 if(invT.length)h+='<h4>فواتير اليوم</h4><table class=ptbl><tr><th>رقم</th><th>المريض</th><th>الإجمالي</th><th>الباقي</th></tr>'
  +invT.map(v=>{const p=pat(s,v.patient),due=invDue(s,v);return '<tr><td><a href="#" onclick="go(\'inv-'+v.id+'\');return false">'+esc(v.no)+'</a></td><td>'+esc(p?p.name:'')+'</td><td>'+num(invTotal(v))+'</td><td'+(due>0?' class=over':'')+'>'+(due>0?num(due):'—')+'</td></tr>'}).join('')+'</table>';
 if(canAct('closeDay'))h+='<div class=panel2 style="margin-top:10px"><b>جرد الخزنة قبل التقفيلة</b>'
  +'<p class=hint>المتوقع في الدرج: <b>'+num(collT-expTSum)+'</b> ج. عُدّ النقدية الذي في الدرج واكتبها — الفرق بيتسجل عجز أو زيادة في التقفيلة وفي التسويات المحاسبية.</p>'
  +'<label class=fl>النقدية الفعلية<input type=number min=0 step=0.01 value="'+(closeCash===''?'':closeCash)+'" placeholder="اتساب فاضية = زي المتوقع" oninput="closeCash=this.value"></label>'
  +'</div>'
  +'<button class="add t13big" onclick="closeDay()">🧾 تقفيلة اليوم وطباعة التقرير</button>';
 h+='</div>';
 const cl=(s.closings||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 if(cl.length)h+='<div class=sec><h3>التقفيلات</h3>'+cl.slice(0,12).map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>تحصيل '+num(x.coll)+' ج</b><br><small>'+x.invCount+' فاتورة · مصاريف '+num(x.exp)+' ج</small></span><b>'+num(x.net)+'</b><button class="add sm" onclick="go(\'close-'+x.id+'\')">عرض</button></div>').join('')+'</div>';
 h+=VRepClinicDoc(s,m);
 h+=VRepStock(s,m);
 h+=VRepSup(s);
 return h}
window.repSet=v=>{repMonth=v;render()};
window.expAdd=async e=>{e.preventDefault();if(!need('expense'))return;const f=Object.fromEntries(new FormData(e.target)),s=store();
 const amt=r2(f.amt);if(!(amt>0))return warn('أدخل المبلغ','المصروف');
 const _dg=assertDayOpen(s,TODAY(),'مصروف');if(!_dg.ok)return;
 /* 0.36.5: تحذير لو المصروف أكبر من رصيد الخزنة */
 try{const _cid=ensureAcc(s,ACCC.cash,'الخزينة','asset','مدين');
  /* 0.36.10: الرصيد من خريطة الحسابات (كان بيتقرأ من مصفوفة القيود فبيرجع صفر دايماً) */
  const cash=r2(accBalOf(accMap(s), _cid));
  if(amt>cash){
   const neg=cash<0,balTxt=num(cash)+' ج'+(neg?' (الخزنة بالسالب)':'');
   if(!isAdmin()&&!canAct('jrnlNew'))return warn('رصيد الخزنة الحالي '+balTxt+' — المصروف '+num(amt)+' ج أكبر من الرصيد. لازم موافقة مدير.','رصيد غير كافٍ');
   if(!(await ask('تحذير: رصيد الخزنة '+balTxt+' والمصروف '+num(amt)+' ج. الموافقة تُسجَّل باسمك في سجل التدقيق.','صرف أكبر من الرصيد — موافقة مدير','موافقة وصرف')))return;
   AUD('edit','مصروف',0,'موافقة مدير: صرف '+num(amt)+' ج على رصيد '+num(cash)+' ج')}}catch(_){}
 const ex={id:nid(s,'expenses'),date:_dg.date,at:NOWT(),t:String(f.t||'').trim(),amt,
  cat:+f.cat||0,cc:+f.cc||0,by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.expenses.push(ex);
 AUD('add','مصروف',ex.id,ex.t+' — '+num(ex.amt)+' ج · '+(expCatName(s,ex.cat)||'غير مصنف')+(ex.cc?' · '+ccName(s,ex.cc):''));
 save(s);render();toast('تم التسجيل المصروف')};
window.expDel=async id=>{if(!need('expense'))return;const s=store(),ex=s.expenses.find(e=>e.id===id);
 if(ex&&dayLocked(s,ex.date))return warn(lockedMsg(ex.date),'اليوم مقفول');
 if(!(await ask((ex?'"'+ex.t+'" ':'')+'سيُحذف من سجل حركة الخزينة.','حذف المصروف؟','احذف')))return;
 AUD('del','مصروف',id,ex?(ex.t+' — '+num(ex.amt)+' ج'):'');
 softDel(s,'expenses',id);save(s);render()};
window.closeDay=async()=>{if(!need('closeDay'))return;const s=store(),t=TODAY();
 if((s.closings||[]).some(c=>String(c.date||'').slice(0,10)===t&&!c.canceled))return warn('يوم '+fdate(t)+' اتقفل قبل كده — ممنوع تقفيلة تانية لنفس اليوم.','مقفول بالفعل');
 const invT=s.invoices.filter(v=>v.date===t),expT=s.expenses.filter(e=>e.date===t);
 const _ppT0=r2((s.prepays||[]).filter(p=>String(p.date||'').slice(0,10)===t&&!p.canceled).reduce((x,p)=>x+(+p.amt||0),0));
 if(!invT.length&&!expT.length&&!(s.pays||[]).some(p=>p.date===t)&&!_ppT0)return warn('لا توجد حركة اليوم تُقفل','التقفيلة');
 /* 0.36.5 (إصلاح): تحصيل اليوم = كل التحصيلات المسجلة اليوم + المدفوع مع الفواتير اليوم (نقدي أو تأمين)
    سابقًا كان بيسقط المدفوع على فواتير التأمين والفرق كان بيتحسب «زيادة في الخزنة» ويتسجل إيراد مضاعف */
 /* 0.36.90: الدفعات المقدمة النقدية جزء من تحصيل الدرج (الاسترداد بيتخصم من الردود تحت) */
 const ppT=r2((s.prepays||[]).filter(p=>String(p.date||'').slice(0,10)===t&&!p.canceled&&String(p.method||'cash')!=='bank').reduce((x,p)=>x+(+p.amt||0),0));
 const coll=r2((s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)
  +invT.reduce((x,v)=>x+(+v.paid||0),0)
  /* 0.36.8: تحصيل المطالبات من الشركات يدخل الدرج */
  +(s.compPays||[]).filter(cp=>cp.date===t).reduce((x,cp)=>x+(+cp.amt||0),0)
  +ppT);
 /* 0.36.83: حصة الشركات/التأمين = مجموع compShare مش إجمالي الفواتير غير النقدية */
 const credit=invT.reduce((x,v)=>x+(+v.compShare||0),0);
 const byUser={};
 for(const p of s.pays.filter(p=>p.date===t))byUser[p.by||'—']=r2((byUser[p.by||'—']||0)+(+p.amt||0));
 for(const v of invT)if(+v.paid)byUser[v.by||'—']=r2((byUser[v.by||'—']||0)+(+v.paid||0));
 /* 0.36.8: أمر الشراء مستحق للمورد مش نقدية خارجة من الدرج */
 const exp=expT.filter(isCashExp).reduce((x,e)=>x+(+e.amt||0),0);
 const refT=r2((s.refunds||[]).filter(r=>r.date===t).reduce((x,r)=>x+(+r.amt||0),0));
 const _collNet=r2(coll-refT);
 const _unpaid=r2(invT.reduce((x,v)=>x+Math.max(0,invDue(s,v)),0));
 const _unbilled=r2((s.charges||[]).filter(c=>!c.invId&&!c.canceled&&c.date===t).reduce((x,c)=>x+(+c.net||0),0));
 const _pend=(s.claims||[]).filter(c=>['draft','submitted'].includes(String(c.status||'draft'))).length;
 const _warnTxt=(_unpaid>0.01||_unbilled>0.01||_pend>0)?('\n\n⚠ قبل القفل:\n'+(_unpaid>0.01?'• فواتير غير محصلة: '+num(_unpaid)+' ج\n':'')
   +(_unbilled>0.01?'• خدمات غير مفوترة اليوم: '+num(_unbilled)+' ج\n':'')+(_pend>0?'• مطالبات معلقة: '+_pend+'\n':'')):'';
 if(!(await ask('تحصيل '+num(_collNet)+' ج'+(refT?' (بعد رد نقدي '+num(refT)+' ج)':'')+' · مصاريف '+num(exp)+' ج · صافي '+num(_collNet-exp)+' ج'+_warnTxt,'تقفيلة اليوم؟','اقفل اليوم')))return;
 const byClinic={};for(const v of invT){const k=v.clinic?clinicName(s,v.clinic):'بدون عيادة';byClinic[k]=r2((byClinic[k]||0)+invTotal(v))}
 const svc={};for(const v of invT)for(const it of v.items){svc[it.name]=svc[it.name]||{qty:0,amt:0};svc[it.name].qty+=+it.qty||0;svc[it.name].amt=r2(svc[it.name].amt+(+it.price||0)*(+it.qty||0))}
 const _expected=r2(_collNet-exp);
 const _hasCash=(closeCash!==''&&closeCash!=null&&!isNaN(+closeCash));
 const _actual=_hasCash?r2(+closeCash):_expected;
 const _diff=r2(_actual-_expected);
 const x={id:nid(s,'closings'),date:t,at:NOWT(),invCount:invT.length,cashExpected:_expected,cashActual:_actual,cashDiff:_diff,refund:refT,
  prepay:ppT,
  sales:r2(invT.reduce((a,v)=>a+invTotal(v),0)-r2((s.returns||[]).filter(r=>r.date===t).reduce((a,r)=>a+(+r.amt||0),0))),ret:r2((s.returns||[]).filter(r=>r.date===t).reduce((a,r)=>a+(+r.amt||0),0)),coll:r2(coll),exp:r2(exp),net:r2(coll-refT-exp),
  byClinic,credit:r2(credit),byUser,services:Object.entries(svc).map(([name,v])=>({name,qty:v.qty,amt:v.amt})),
  expList:expT.map(e=>({t:e.t,amt:e.amt})),by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.closings.push(x);closeCash='';save(s);go('close-'+x.id)};
/* 0.36.83: إلغاء تقفيلة (مدير) + كشف الحركات اللي دخلت بعد القفل */
function backPosted(s,x){const d=String(x.date||'').slice(0,10),at=String(x.at||'');
 if(!d)return 0;
 const later=o=>String(o.date||'').slice(0,10)===d&&String(o.at||'')>at;
 return (s.expenses||[]).filter(later).length+(s.pays||[]).filter(later).length
  +(s.refunds||[]).filter(later).length+(s.supPays||[]).filter(later).length}
window.closeCancel=async id=>{
 if(!isAdmin())return toast('غير مسموح');
 const s=store(),x=(s.closings||[]).find(y=>y.id===+id);if(!x||x.canceled)return;
 const newer=(s.closings||[]).filter(y=>!y.canceled&&y.id!==x.id&&String(y.date||'')>String(x.date||''));
 if(newer.length)return warn('فيه تقفيلة أحدث ('+fdate(newer[0].date)+') — لازم تلغيها الأول. الإلغاء بالترتيب.','ترتيب الإلغاء');
 const why=await prompt2('سبب إلغاء تقفيلة '+fdate(x.date)+' (إجباري)','');
 if(why===null)return;if(!String(why).trim())return warn('لازم تكتب السبب','السبب');
 x.canceled=1;x.cancelReason=String(why).trim();x.cancelAt=NOWT();
 x.cancelBy=(curUser()||{}).name||(curUser()||{}).u||'';
 AUD('unlock','تقفيلة',x.id,'إلغاء تقفيلة '+fdate(x.date)+' — السبب: '+x.cancelReason);
 save(s);render();toast('اتلغت التقفيلة — يوم '+fdate(x.date)+' اتفتح')};
function VClose(id){const s=store(),c=s.cfg,x=(s.closings||[]).find(y=>y.id===id);
 if(!x)return '<p class=hint>التقفيلة غير موجودة.</p>';
 const _bp=backPosted(s,x);
 const totals=[
  {k:'عدد الفواتير',v:x.invCount},{k:'إجمالي الفواتير',v:x.sales},
  {k:'تحصيل الخزنة',v:x.coll,grand:true},{k:'حصة الشركات/التأمين في فواتير اليوم',v:(x.credit||0)}];
 if(+x.refund)totals.push({k:'رد نقدي لمرتجعات',v:x.refund});
 totals.push({k:'المصاريف',v:x.exp},{k:'صافي الدرج',v:x.net,grand:true});
 if(x.cashActual!=null){totals.push({k:'النقدية الفعلية (جرد)',v:x.cashActual});
  totals.push({k:(x.cashDiff<0?'عجز في الخزنة':(x.cashDiff>0?'زيادة في الخزنة':'مطابق')),v:Math.abs(x.cashDiff||0),grand:true})}
 let body='';
 if(x.canceled)body+='<div class=panel style="border-color:#B42318"><b style="color:#B42318">⚠ تقفيلة ملغية — اليوم مفتوح</b>'
  +'<p class=hint>السبب: '+esc(x.cancelReason||'—')+(x.cancelBy?' · '+esc(x.cancelBy):'')+(x.cancelAt?' · '+esc(x.cancelAt):'')+'</p></div>';
 if(_bp)body+='<div class=panel style="border-color:#B42318"><b style="color:#B42318">⚠ '+_bp+' حركة اتسجلت بعد القفل على نفس اليوم</b>'
  +'<p class=hint>راجعها واعمل تسوية عكسية، أو ألغِ التقفيلة واعملها من جديد.</p></div>';
 if(Object.keys(x.byUser||{}).length)body+=PRINT.tbl(['الخزنة / المستخدم','تحصيل'],Object.entries(x.byUser).map(([k,v])=>[esc(k),{html:num(v)}]));
 if(Object.keys(x.byClinic||{}).length)body+=PRINT.tbl(['العيادة','الإجمالي'],Object.entries(x.byClinic).map(([k,v])=>[esc(k),{html:num(v)}]));
 if((x.services||[]).length)body+=PRINT.tbl(['الخدمة','العدد','الإجمالي'],x.services.map(v=>[esc(v.name),v.qty,{html:num(v.amt)}]));
 if((x.expList||[]).length)body+=PRINT.tbl(['مصروف','المبلغ'],x.expList.map(e=>[esc(e.t),{html:num(e.amt)}]));
 return PRINT.doc({title:'تقفيلة يوم '+fdate(x.date),sub:esc(c.name||''),
   meta:['التاريخ : '+fdate(x.date)+(x.at?' · '+esc(x.at):''),'بواسطة : '+esc(x.by||'—')],
   body:body,totals:totals,signs:['المحاسب','المدير']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(isAdmin()&&!x.canceled?'<button class="add sm grey" onclick="closeCancel('+x.id+')">↩ إلغاء التقفيلة</button> ':'')
 +'<button class="add sm grey" onclick="go(\'reports\')">رجوع</button></div>'}
function VRepMonth(){const s=store(),m=repMonth;
 if(!repFrom)repFrom=m+'-01';if(!repTo)repTo=TODAY();
 const rF=repFrom,rT=repTo,inR=d=>!!d&&d>=rF&&d<=rT;
 const days={};
 const add=(d,k,v)=>{if(!inR(d))return;days[d]=days[d]||{sales:0,coll:0,exp:0,inv:0,ret:0};days[d][k]=r2((days[d][k]||0)+v)};
 for(const v of s.invoices)add(v.date,'sales',invTotal(v));
 for(const v of s.invoices)add(v.date,'inv',1);
 for(const v of s.invoices)if(+v.paid)add(v.date,'coll',+v.paid);
 for(const p of s.pays)add(p.date,'coll',+p.amt||0);
 for(const e of s.expenses)add(e.date,'exp',+e.amt||0);
 for(const r of (s.returns||[]))add(r.date,'ret',+r.amt||0);
 for(const rf of (s.refunds||[]))add(rf.date,'coll',-(+rf.amt||0));
 const rows=Object.entries(days).sort((a,b)=>b[0].localeCompare(a[0]));
 const T=rows.reduce((t,[,v])=>({sales:r2(t.sales+v.sales),coll:r2(t.coll+v.coll),exp:r2(t.exp+v.exp),ret:r2(t.ret+v.ret),inv:t.inv+v.inv}),{sales:0,coll:0,exp:0,inv:0,ret:0});
 const byClinic={};for(const v of s.invoices){if(!inR(v.date))continue;const k=v.clinic?clinicName(s,v.clinic):'بدون عيادة';byClinic[k]=r2((byClinic[k]||0)+invTotal(v))}
 const svc={};for(const v of s.invoices){if(!inR(v.date))continue;for(const it of v.items){svc[it.name]=svc[it.name]||{qty:0,amt:0};svc[it.name].qty+=+it.qty||0;svc[it.name].amt=r2(svc[it.name].amt+(+it.price||0)*(+it.qty||0))}}
 const c=s.cfg;
 return '<div class=crumb><a href="#" onclick="go(\'reports\');return false">← التقارير</a></div>'
 +'<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div>تقرير من '+fdate(rF)+' إلى '+fdate(rT)+'</div></div></div>'
 +'<table class=inv-tbl><tr><th>اليوم</th><th>فواتير</th><th>المبيعات</th><th>مرتجعات</th><th>التحصيل</th><th>المصاريف</th><th>الصافي</th></tr>'
 +rows.map(([d,v])=>'<tr><td>'+fdate(d)+'</td><td>'+v.inv+'</td><td>'+num(v.sales)+'</td><td>'+num(v.ret||0)+'</td><td>'+num(v.coll)+'</td><td>'+num(v.exp)+'</td><td>'+num(v.coll-v.exp)+'</td></tr>').join('')
 +'<tr class=grandrow><td><b>الإجمالي</b></td><td><b>'+T.inv+'</b></td><td><b>'+num(T.sales)+'</b></td><td><b>'+num(T.ret||0)+'</b></td><td><b>'+num(T.coll)+'</b></td><td><b>'+num(T.exp)+'</b></td><td><b>'+num(T.coll-T.exp)+'</b></td></tr></table>'
 +'<p class=hint>صافي المبيعات بعد المرتجعات: <b>'+num(r2((T.sales||0)-(T.ret||0)))+'</b> ج</p>'
 +((()=>{const _vc=vatCfg(s);if(!_vc.on)return '';const _v=r2(s.invoices.filter(v=>inR(v.date)).reduce((t,v)=>t+(+v.vat||0),0));return _v?'<p class=hint>ضريبة القيمة المضافة في المدى: <b>'+num(_v)+'</b> ج</p>':''})())
 +'<p class=hint>إيراد: <b>'+num(T.sales)+'</b> · تحصيل: <b>'+num(T.coll)+'</b> · مصروف: <b>'+num(T.exp)+'</b> · مرتجعات: <b>'+num(T.ret||0)+'</b> · مستحقات تأمين في المدى: <b>'+num(r2(s.invoices.filter(v=>inR(v.date)).reduce((t,v)=>t+(+v.compShare||0),0)-(s.compPays||[]).filter(x=>inR(x.date)).reduce((t,x)=>t+(+x.amt||0),0)))+'</b></p>'
 +'<div class="panel noprint"><label class=fl>من<input type=date value="'+esc(rF)+'" onchange="repRange(this.value,null)"></label>'
 +'<label class=fl>إلى<input type=date value="'+esc(rT)+'" onchange="repRange(null,this.value)"></label></div>'
 +(Object.keys(byClinic).length?'<table class=inv-tbl><tr><th>العيادة</th><th>المبيعات</th></tr>'+Object.entries(byClinic).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+num(v)+'</td></tr>').join('')+'</table>':'')
 +(Object.keys(svc).length?'<table class=inv-tbl><tr><th>الخدمة</th><th>العدد</th><th>الإجمالي</th></tr>'+Object.entries(svc).sort((a,b)=>b[1].amt-a[1].amt).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v.qty+'</td><td>'+num(v.amt)+'</td></tr>').join('')+'</table>':'')
 +'<div class=inv-sign><span>المحاسب</span><span>المدير</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة</button> <button class="add sm grey" onclick="go(\'reports\')">رجوع</button></div>'}

window.repRange=(f,t)=>{if(f)repFrom=f;if(t)repTo=t;render()};
/* ===== المرحلة 0.7.1: التأمينات والمطالبات ===== */
const CL_TXT={draft:'مسودة',submitted:'مقدَّمة',approved:'معتمدة',partial:'معتمدة جزئيًا',rejected:'مرفوضة',paid:'مسددة'};
const clStTxt=c=>CL_TXT[(c&&c.status)||'draft']||'مسودة';
const clStCls=c=>{const st=(c&&c.status)||'draft';return st==='paid'?'tag ok':st==='rejected'?'over':st==='draft'?'tag':'tag'};
let clPayer='',clSt='open',clMonth='';

const claimList=s=>(s.claims||[]).slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id-a.id);
const claimById=(s,id)=>(s.claims||[]).find(c=>c.id===+id);
function claimInvIds(s,except){const set=new Set();
 (s.claims||[]).forEach(c=>{if(except&&c.id===+except)return;(c.items||[]).forEach(i=>set.add(+i.invId))});return set}
function claimAvail(s,payerId,from,to,except){
 const used=claimInvIds(s,except);
 return (s.invoices||[]).filter(v=>+v.payerId===+payerId&&!(+v.compShare>0?v.cancelled:true)
  &&!used.has(+v.id)&&(!from||String(v.date)>=from)&&(!to||String(v.date)<=to))
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.id-b.id)}
function claimTotals(c){
 const total=r2((c.items||[]).reduce((t,i)=>t+(+i.claimAmt||0),0));
 const approved=c.approvedAmt==null?total:r2(+c.approvedAmt||0);
 const deducted=r2(+c.deducted||0);
 const paid=r2(+c.paidAmt||0);
 return {total:total,approved:approved,deducted:deducted,paid:paid,remain:r2(approved-deducted-paid)}}
function claimNextTxt(c){const st=(c&&c.status)||'draft';
 return st==='draft'?'تقديم المطالبة':st==='submitted'?'تسجيل رد الجهة':st==='approved'||st==='partial'?'تسجيل التحصيل':st==='paid'?'خلصت':'—'}

/* ---------- شاشة المطالبات ---------- */
function VClaims(){const s=store();
 let L=claimList(s);
 if(clPayer)L=L.filter(c=>+c.payer===+clPayer);
 if(clSt==='open')L=L.filter(c=>['draft','submitted','approved','partial'].includes((c.status||'draft')));
 else if(clSt!=='all')L=L.filter(c=>(c.status||'draft')===clSt);
 const cnt=k=>(s.claims||[]).filter(c=>(c.status||'draft')===k).length;
 const dueAll=r2((s.claims||[]).filter(c=>['approved','partial'].includes(c.status)).reduce((t,c)=>t+claimTotals(c).remain,0));
 let h='<div class=mtop><h3>📑 المطالبات</h3>'
  +(canAct('claimNew')?'<button class=add onclick="go(\'claim-new\')">➕ مطالبة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>مسودة</small><b>'+cnt('draft')+'</b></div>'
  +'<div class=card><small>مقدَّمة</small><b>'+cnt('submitted')+'</b></div>'
  +'<div class=card><small>معتمدة</small><b>'+(cnt('approved')+cnt('partial'))+'</b></div>'
  +'<div class=card><small>مسددة</small><b>'+cnt('paid')+'</b></div>'
  +'<div class=card><small>مرفوضة</small><b>'+cnt('rejected')+'</b></div>'
  +'<div class=card><small>مستحق من الجهات</small><b>'+num(dueAll)+'</b></div></div>';
 h+='<div class=quick noprint><select onchange="clPayer=this.value;render()"><option value="">كل الجهات</option>'
  +(s.payers||[]).map(p=>'<option value="'+p.id+'" '+(String(clPayer)===String(p.id)?'selected':'')+'>'+esc(p.name)+'</option>').join('')
  +'</select><select onchange="clSt=this.value;render()">'
  +[['open','المفتوحة'],['draft','مسودة'],['submitted','مقدَّمة'],['approved','معتمدة'],['partial','معتمدة جزئيًا'],
    ['paid','مسددة'],['rejected','مرفوضة'],['all','الكل']]
   .map(([k,v])=>'<option value="'+k+'" '+(clSt===k?'selected':'')+'>'+v+'</option>').join('')
  +'</select><button class="add qbtn2 grey" onclick="go(\'rep-claims\')">📊 تقرير المطالبات</button>'
  +'<button class="add qbtn2 grey" onclick="printClaimsList()">'+ICO.printer+' طباعة كشف المطالبات</button></div>';
 h+='<div class=sec><table class=ptbl><tr><th>رقم</th><th>الجهة</th><th>الفترة</th><th>عدد الفواتير</th><th>المبلغ</th><th>المعتمد</th><th>الحالة</th><th></th></tr>'
  +(L.length?L.slice(0,150).map(c=>{const py=payerObj(s,c.payer)||{},t=claimTotals(c);
   return '<tr><td>'+esc(c.no||c.id)+'</td><td><b>'+esc(py.name||'—')+'</b></td>'
   +'<td><small>'+fdate(c.from)+' → '+fdate(c.to)+'</small></td><td>'+((c.items||[]).length)+'</td>'
   +'<td>'+num(t.total)+'</td><td>'+num(t.approved)+'</td><td><span class="'+clStCls(c)+'">'+esc(clStTxt(c))+'</span></td>'
   +'<td><button class="add sm" onclick="go(\'claim-'+c.id+'\')">فتح</button></td></tr>'}).join('')
   :'<tr><td colspan=8><small class=hint>لا توجد مطالبات في الفلتر ده.</small></td></tr>')
  +'</table></div>';
 return h}

/* ---------- مطالبة جديدة ---------- */
function VClaimNew(){const s=store();
 const payers=(s.payers||[]).filter(p=>(+p.cover||0)>0||(s.invoices||[]).some(v=>+v.payerId===+p.id));
 let h='<div class=crumb><a href="#" onclick="go(\'claims\');return false">← المطالبات</a></div>';
 h+='<form class=fcard onsubmit="claimCreate(event)"><h3>📑 مطالبة جديدة</h3>'
  +'<label>الجهة<select name=payer required><option value="">اختر الجهة</option>'
  +payers.map(p=>'<option value="'+p.id+'">'+esc(p.name)+' — '+(p.kind==='ins'?'تأمين':'شركة')+' ('+(+p.cover||0)+'%)</option>').join('')
  +'</select>'
  +'<button class="add sm" type=button onclick="snStart(\'payer\',\'claimpay\')">➕ جهة جديدة</button></label>'
  +(snOn==='payer'?snForm():'')
  +'<div class=inl><label class=fl>من تاريخ<input name=from type=date value="'+TODAY().slice(0,8)+'01"></label>'
  +'<label class=fl>إلى تاريخ<input name=to type=date value="'+TODAY()+'"></label></div>'
  +'<p class=hint>المطالبة بتتبني من فواتير الجهة في الفترة دي، والفواتير الذي داخلة في مطالبة تانية بتتستثنى تلقائيًا.</p>'
  +'<div class=fbtns><button class=add>بناء المطالبة</button> <button type=button class="add sm grey" onclick="go(\'claims\')">رجوع</button></div></form>';
 return h}
window.claimCreate=async function(ev){
 ev.preventDefault();const f=ev.target,s=store();
 const pid=+f.payer.value,from=f.from.value,to=f.to.value;
 if(!pid)return toast('اختر الجهة');
 const av=claimAvail(s,pid,from,to);
 if(!av.length)return toast('لا توجد فواتير متاحة للجهة في الفترة دي');
 const items=av.map(v=>{const p=pat(s,v.patient)||{};
  return {invId:v.id,invNo:v.no||v.id,date:v.date,patient:p.name||'—',total:invTotal(v),cover:+v.cover||0,claimAmt:r2(+v.compShare||0)}});
 const id=nid(s,'claims');
 s.claims.push({id:id,no:String(id),payer:pid,from:from,to:to,date:TODAY(),status:'draft',
  items:items,total:r2(items.reduce((t,i)=>t+i.claimAmt,0)),approvedAmt:null,deducted:0,paidAmt:0,notes:'',at:NOWT(),by:(curUser()||{}).name||''});
 AUD('claimNew','مطالبة',id,'جهة '+((payerObj(s,pid)||{}).name||'')+' — '+items.length+' فاتورة — '+num(items.reduce((t,i)=>t+i.claimAmt,0))+' ج');
 save(s);go('claim-'+id);toast('اتعملت مطالبة مسودة')};

/* ---------- تفاصيل المطالبة ---------- */
function VClaim(id){const s=store(),c=claimById(s,id);
 if(!c)return '<p class=hint>المطالبة غير موجودة. <a href="#" onclick="go(\'claims\');return false">رجوع</a></p>';
 const py=payerObj(s,c.payer)||{},t=claimTotals(c),st=c.status||'draft';
 let h='<div class=crumb><a href="#" onclick="go(\'claims\');return false">← المطالبات</a></div>';
 h+='<div class=panel><h3>📑 مطالبة '+esc(c.no||c.id)+' — '+esc(py.name||'—')+'</h3>'
  +'<div class=invrow><span class=no>'+fdate(c.from)+' → '+fdate(c.to)+'</span>'
  +'<span class=m><small>اتعملت '+fdate(c.date)+(c.by?' — '+esc(c.by):'')+'</small></span>'
  +'<span class="'+clStCls(c)+'">'+esc(clStTxt(c))+'</span></div>';
 h+='<div class=cards><div class=card><small>إجمالي المطالبة</small><b>'+num(t.total)+'</b></div>'
  +'<div class=card><small>المعتمد</small><b>'+num(t.approved)+'</b></div>'
  +'<div class=card><small>خصم الجهة</small><b>'+num(t.deducted)+'</b></div>'
  +'<div class=card><small>محصّل</small><b>'+num(t.paid)+'</b></div>'
  +'<div class=card><small>الباقي</small><b>'+num(t.remain)+'</b></div></div>';
 h+='<table class=ptbl><tr><th>فاتورة</th><th>التاريخ</th><th>المريض</th><th>كود UHIA</th><th>الفاتورة</th><th>نسبة التغطية</th><th>المطالبة</th><th></th></tr>'
  +(c.items||[]).map(i=>'<tr><td>'+esc(i.invNo)+'</td><td>'+fdate(i.date)+'</td><td>'+esc(i.patient)+'</td>'
   +'<td><small dir=ltr>'+esc(uhiaOfInv(s,i.invId)||'—')+'</small></td>'
   +'<td>'+num(i.total)+'</td><td>'+(+i.cover||0)+'%</td><td><b>'+num(i.claimAmt)+'</b></td>'
   +'<td>'+(st==='draft'&&canAct('claimNew')?'<button class=x onclick="claimRmInv('+c.id+','+i.invId+')">✕</button>':'')+'</td></tr>').join('')
  +'<tr><td colspan=6><b>الإجمالي</b></td><td colspan=2><b>'+num(t.total)+'</b></td></tr></table>';
 if(c.reason)h+='<p class=hint><b>سبب الرفض / الخصم:</b> '+esc(c.reason)+'</p>';
 if(c.notes)h+='<p class=hint><b>ملاحظات:</b> '+esc(c.notes)+'</p>';
 h+='<div class=fbtns>';
 if(st==='draft'&&canAct('claimSubmit'))h+='<button class="add sm" onclick="claimSubmit('+c.id+')">📤 تقديم المطالبة</button> ';
 if(st==='draft'&&canAct('claimNew'))h+='<button class="add sm grey" onclick="go(\'claim-add-'+c.id+'\')">➕ أضف فواتير</button> ';
 if(st==='submitted'&&canAct('claimApprove'))h+='<button class="add sm" onclick="go(\'claimapr-'+c.id+'\')">✔ تسجيل رد الجهة</button> ';
 if(['approved','partial'].includes(st)&&canAct('claimPay'))h+='<button class="add sm" onclick="claimPay('+c.id+')">💵 تسجيل التحصيل</button> ';
 if(['draft','submitted'].includes(st)&&canAct('claimApprove'))h+='<button class="add sm grey" onclick="claimRejectAsk('+c.id+')">✖ رفض</button> ';
 /* 0.36.50: مسار الاستئناف — الشكوى للجنة المركزية قبل أي قضاء، والقرار خلال ٣ أشهر */
 if(['rejected','partial','paid'].includes(st)&&canAct('claimApprove')&&!(c.appeal&&c.appeal.at))h+='<button class="add sm grey" onclick="claimAppealAsk('+c.id+')">⚖ استئناف أمام اللجنة</button> ';
 if(c.appeal&&c.appeal.at&&!c.appeal.decidedAt&&canAct('claimApprove'))h+='<button class="add sm" onclick="claimAppealDecide('+c.id+')">✔ تسجيل قرار الاستئناف</button> ';
 if(c.appeal&&c.appeal.at)h+='<div class=panel style="border-color:#c2410c"><b>استئناف مسجل</b><p class=hint>مرجع الشكوى: '+esc(c.appeal.no||'—')+' · السبب: '+esc(c.appeal.note||'')+' · مهلة القرار: <b>'+fdate(c.appeal.due||'')+'</b>'+(c.appeal.decidedAt?' · القرار: '+(+c.appeal.granted>0?'اعتماد إضافي '+num(c.appeal.granted)+' ج':'مرفوض'):' · <b>لسه مستني قرار</b>')+'</p></div>';
 h+='<button class="add sm grey" onclick="printClaim('+c.id+')">'+ICO.printer+' طباعة المطالبة</button> ';
 if(st==='draft'&&canAct('claimNew'))h+='<button class="add sm grey" onclick="claimDel('+c.id+')">🗑 حذف المسودة</button> ';
 h+='<button class="add sm grey" onclick="go(\'claims\')">رجوع</button></div></div>';
 return h}

/* ---------- إضافة فواتير لمطالبة مسودة ---------- */
function VClaimAdd(id){const s=store(),c=claimById(s,id);
 if(!c)return '<p class=hint>المطالبة غير موجودة.</p>';
 const av=claimAvail(s,c.payer,c.from,c.to,c.id);
 let h='<div class=crumb><a href="#" onclick="go(\'claim-'+c.id+'\');return false">← مطالبة '+esc(c.no||c.id)+'</a></div>';
 h+='<div class=panel><h3>➕ فواتير متاحة للإضافة</h3>'
  +(av.length?'<table class=ptbl><tr><th>فاتورة</th><th>التاريخ</th><th>المريض</th><th>الفاتورة</th><th>المطالبة</th><th></th></tr>'
   +av.map(v=>{const p=pat(s,v.patient)||{};return '<tr><td>'+esc(v.no||v.id)+'</td><td>'+fdate(v.date)+'</td>'
    +'<td>'+esc(p.name||'—')+'</td><td>'+num(invTotal(v))+'</td><td>'+num(v.compShare||0)+'</td>'
    +'<td><button class="add sm" onclick="claimAddInv('+c.id+','+v.id+')">أضف</button></td></tr>'}).join('')+'</table>'
   :'<p class=hint>لا توجد فواتير متاحة للجهة في الفترة دي.</p>')
  +'<div class=fbtns><button class="add sm grey" onclick="go(\'claim-'+c.id+'\')">رجوع</button></div></div>';
 return h}
window.claimAddInv=async function(cid,invId){const s=store(),c=claimById(s,cid);if(!c)return;
 const v=(s.invoices||[]).find(x=>x.id===+invId);if(!v)return;
 if(c.items.some(i=>+i.invId===+invId))return toast('الفاتورة موجودة بالفعل');
 const p=pat(s,v.patient)||{};
 c.items.push({invId:v.id,invNo:v.no||v.id,date:v.date,patient:p.name||'—',total:invTotal(v),cover:+v.cover||0,claimAmt:r2(+v.compShare||0)});
 c.total=r2(c.items.reduce((t,i)=>t+(+i.claimAmt||0),0));
 AUD('claimNew','إضافة فاتورة',c.id,'فاتورة '+esc(v.no||v.id)+' — '+num(v.compShare||0)+' ج');
 save(s);render();toast('اتضافت')};
window.claimRmInv=async function(cid,invId){const s=store(),c=claimById(s,cid);if(!c||c.status!=='draft')return;
 c.items=c.items.filter(i=>+i.invId!==+invId);
 c.total=r2(c.items.reduce((t,i)=>t+(+i.claimAmt||0),0));
 AUD('claimNew','حذف فاتورة من مطالبة',c.id,'فاتورة '+invId);
 save(s);render();toast('اتشالت')};

/* ---------- دورة المطالبة ---------- */
window.claimSubmit=async function(id){const s=store(),c=claimById(s,id);if(!c||c.status!=='draft')return;
 if(!(c.items||[]).length)return toast('المطالبة فاضية');
 if(!(await ask('تقديم مطالبة '+num(claimTotals(c).total)+' ج للجهة؟','تقديم مطالبة','أيوة قدّم')))return;
 c.status='submitted';c.submittedAt=NOWT();
 AUD('claimSubmit','تقديم مطالبة',c.id,'مبلغ '+num(claimTotals(c).total)+' ج');
 save(s);render();toast('اتقدمت')};
window.claimRejectAsk=async function(id){const s=store(),c=claimById(s,id);if(!c)return;
 const r=await ask('أدخل سبب الرفض (اختياري):','رفض مطالبة','رفض');
 if(r===false||r===null)return;
 c.status='rejected';c.reason=(typeof r==='string'&&r.trim())?r.trim():'مرفوضة من الجهة';c.approvedAmt=0;c.deducted=0;
 AUD('claimReject','رفض مطالبة',c.id,c.reason);
 save(s);render();toast('تم التسجيل الرفض')};
window.claimAppealAsk=async function(id){const s=store(),c=claimById(s,id);if(!c||!canAct('claimApprove'))return toast('غير مسموح');
 if(c.appeal&&c.appeal.at)return toast('الاستئناف مسجل بالفعل');
 const no=await prompt2('رقم/مرجع الشكوى لدى الهيئة (اختياري)','');if(no===null)return;
 const why=await prompt2('سبب الاستئناف (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الاستئناف','الاستئناف');
 const d=new Date();const due=new Date(d.getTime()+90*86400000);
 const f=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
 c.appeal={at:NOWT(),no:String(no||'').trim(),why:String(why).trim(),due:f(due),by:(curUser()||{}).name||(curUser()||{}).u||''};
 AUD('edit','مطالبة',c.id,'استئناف مطالبة '+(c.no||c.id)+' — مهلة القرار '+c.appeal.due+' — السبب: '+c.appeal.why.slice(0,120));
 save(s);render();toast('اتسجل الاستئناف — مهلة القرار ٣ أشهر')};
window.claimAppealDecide=async function(id){const s=store(),c=claimById(s,id);if(!c||!c.appeal||!canAct('claimApprove'))return;
 const v=await prompt2('المبلغ الإضافي المعتمد في الاستئناف (اكتب 0 لو اتأكد الرفض)','0');if(v===null)return;
 const amt=r2(+String(v).replace(/[^0-9.]/g,'')||0);
 c.approvedAmt=r2((+c.approvedAmt||0)+amt);
 const t=claimTotals(c);
 c.status=(+c.paidAmt||0)>=t.approved-t.deducted&&(+c.paidAmt||0)>0?'paid':(t.approved>=t.total?'approved':(t.approved>0?'partial':'rejected'));
 c.appeal.decidedAt=NOWT();c.appeal.granted=amt;
 AUD('edit','مطالبة',c.id,'قرار استئناف '+(c.no||c.id)+' — '+(amt>0?'اعتماد إضافي '+num(amt)+' ج':'مرفوض'));
 save(s);render();toast(amt>0?'اتسجل قرار الاستئناف — زاد المعتمد '+num(amt)+' ج':'اتسجل رفض الاستئناف')};
window.claimApproveSave=async function(ev){ev.preventDefault();const f=ev.target,s=store();
 const c=claimById(s,f.cid.value);if(!c)return;
 const t=claimTotals(c);
 const appr=r2(+f.approved.value||0),ded=r2(+f.deducted.value||0),reason=String(f.reason.value||'').trim();
 if(appr<0)return toast('المبلغ غلط');
 c.approvedAmt=appr;c.deducted=ded;c.reason=reason;c.approvedAt=TODAY();c.approvedTime=NOWT();
 c.status=appr>=t.total?'approved':(appr>0?'partial':'rejected');
 AUD('claimApprove','اعتماد مطالبة',c.id,'معتمد '+num(appr)+' ج — خصم '+num(ded)+' ج'+(reason?' — '+reason:''));
 save(s);go('claim-'+c.id);toast('تم التسجيل رد الجهة')};
window.claimPay=async function(id){const s=store(),c=claimById(s,id);if(!c)return;
 const t=claimTotals(c);
 if(t.remain<=0)return toast('لا توجد باقي');
 if(!(await ask('تسجيل تحصيل '+num(t.remain)+' ج من الجهة؟','تحصيل مطالبة','سجّل')))return;
 const pid=nid(s,'compPays');
 s.compPays.push({id:pid,payer:c.payer,amt:t.remain,date:TODAY(),at:NOWT(),claim:c.id,note:'تحصيل مطالبة '+(c.no||c.id)});
 c.paidAmt=r2((+c.paidAmt||0)+t.remain);c.payId=pid;c.paidAt=TODAY();c.paidTime=NOWT();c.status='paid';
 AUD('claimPay','تحصيل مطالبة',c.id,'مبلغ '+num(t.remain)+' ج');
 save(s);render();toast('تم التسجيل التحصيل')};
window.claimDel=async function(id){const s=store(),c=claimById(s,id);if(!c||c.status!=='draft')return;
 if(!(await ask('المطالبة المسودة هتتلغي بسبب وتفضل في السجل.','إلغاء المطالبة؟','كمّل')))return;
 const why=await prompt2('سبب الإلغاء (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإلغاء','السبب');
 c.status='canceled';c.cancelReason=String(why).trim();c.cancelBy=(curUser()||{}).name||'';c.cancelAt=NOWT();
 AUD('cancel','مطالبة',id,'إلغاء مطالبة — السبب: '+c.cancelReason);
 save(s);go('claims');toast('اتلغت المطالبة')};

/* ---------- شاشة رد الجهة ---------- */
function VClaimApprove(id){const s=store(),c=claimById(s,id);
 if(!c)return '<p class=hint>المطالبة غير موجودة.</p>';
 const t=claimTotals(c),py=payerObj(s,c.payer)||{};
 let h='<div class=crumb><a href="#" onclick="go(\'claim-'+c.id+'\');return false">← مطالبة '+esc(c.no||c.id)+'</a></div>';
 h+='<form class=fcard onsubmit="claimApproveSave(event)"><h3>✔ رد الجهة — '+esc(py.name||'')+'</h3>'
  +'<input type=hidden name=cid value="'+c.id+'">'
  +'<p class=hint>إجمالي المطالبة: <b>'+num(t.total)+'</b> ج</p>'
  +'<div class=inl><label class=fl>المبلغ المعتمد<input name=approved type=number step=0.01 min=0 value="'+(+t.total)+'"></label>'
  +'<label class=fl>خصم الجهة<input name=deducted type=number step=0.01 min=0 value="0"></label></div>'
  +'<label>سبب الخصم / ملاحظات<input name=reason placeholder="اختياري"></label>'
  +'<div class=fbtns><button class=add>حفظ</button> <button type=button class="add sm grey" onclick="go(\'claim-'+c.id+'\')">رجوع</button></div></form>';
 return h}

/* ---------- الطباعة ---------- */
function uhiaOfInv(s,invId){const v=(s.invoices||[]).find(x=>x.id===+invId);if(!v)return '';
 return ((v.services||[]).map(l=>{const sv=(s.services||[]).find(x=>String(x.name||'').trim()===String(l.name||'').trim());
  return sv&&String(sv.uhia||'').trim()?String(sv.uhia).trim():''}).filter(Boolean).join(' · '))}
function claimRows(s,c){return (c.items||[]).map(i=>[esc(i.invNo),fdate(i.date),esc(i.patient),esc(uhiaOfInv(s,i.invId)||'—'),num(i.total),(+i.cover||0)+'%',num(i.claimAmt)])}
function printClaim(id){const s=store(),c=claimById(s,id);if(!c)return;
 const py=payerObj(s,c.payer)||{},t=claimTotals(c);
 const body=PRINT.tbl(['فاتورة','التاريخ','المريض','كود UHIA','قيمة الفاتورة','التغطية','المطالبة'],claimRows(s,c))
  +'<div class=sec><table class=ptbl><tr><th>إجمالي المطالبة</th><th>المعتمد</th><th>الخصم</th><th>المحصّل</th><th>الباقي</th></tr>'
  +'<tr><td>'+num(t.total)+'</td><td>'+num(t.approved)+'</td><td>'+num(t.deducted)+'</td><td>'+num(t.paid)+'</td><td>'+num(t.remain)+'</td></tr></table></div>'
  +(c.reason?'<div class=inv-note>ملاحظات الجهة: '+esc(c.reason)+'</div>':'');
 const html=PRINT.doc({title:'مطالبة تأمين / شركة',sub:s.cfg.name,
  meta:['الجهة: '+esc(py.name||'—'),'رقم المطالبة: '+esc(c.no||c.id),
        'الفترة: '+fdate(c.from)+' → '+fdate(c.to),'التاريخ: '+fdate(c.date),'الحالة: '+esc(clStTxt(c))],
  body:body,signs:['المحاسب','مدير المستشفى']});
 accPrint(html,'مطالبة '+ (c.no||c.id))}
function printClaimsList(){const s=store();
 let L=claimList(s);
 if(clPayer)L=L.filter(c=>+c.payer===+clPayer);
 if(clSt!=='all')L=L.filter(c=>clSt==='open'?['draft','submitted','approved','partial'].includes(c.status||'draft'):(c.status||'draft')===clSt);
 const rows=L.map(c=>{const py=payerObj(s,c.payer)||{},t=claimTotals(c);
  return [esc(c.no||c.id),esc(py.name||'—'),fdate(c.from)+' → '+fdate(c.to),String((c.items||[]).length),num(t.total),num(t.approved),num(t.remain),esc(clStTxt(c))]});
 const tot=r2(L.reduce((t,c)=>t+claimTotals(c).total,0)),rem=r2(L.reduce((t,c)=>t+claimTotals(c).remain,0));
 const html=PRINT.doc({title:'كشف المطالبات',sub:s.cfg.name,meta:['التاريخ: '+fdate(TODAY()),'عدد المطالبات: '+L.length],
  body:PRINT.tbl(['رقم','الجهة','الفترة','فواتير','المبلغ','المعتمد','الباقي','الحالة'],rows)
   +'<div class=sec><b>الإجمالي: '+num(tot)+' ج — الباقي: '+num(rem)+' ج</b></div>',
  signs:['المحاسب','المدير المالي']});
 accPrint(html,'كشف المطالبات')}

/* ---------- تقرير المطالبات ---------- */
function VRepClaims(){const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const L=(s.claims||[]).filter(c=>inM(c.date));
 const bySt=k=>L.filter(c=>(c.status||'draft')===k);
 const sum=f=>r2(L.reduce((t,c)=>t+f(c),0));
 const tot=sum(c=>claimTotals(c).total),appr=sum(c=>claimTotals(c).approved),
  ded=sum(c=>claimTotals(c).deducted),paid=sum(c=>claimTotals(c).paid),rem=sum(c=>claimTotals(c).remain);
 const byPayer={};(L).forEach(c=>{const py=payerObj(s,c.payer)||{name:'—'};
  const t=claimTotals(c);const k=py.name;byPayer[k]=byPayer[k]||{n:0,total:0,appr:0,paid:0,rem:0};
  byPayer[k].n++;byPayer[k].total=r2(byPayer[k].total+t.total);byPayer[k].appr=r2(byPayer[k].appr+t.approved);
  byPayer[k].paid=r2(byPayer[k].paid+t.paid);byPayer[k].rem=r2(byPayer[k].rem+t.remain)});
 let h='<div class=mtop><h3>📊 تقرير المطالبات</h3><button class="add sm grey" onclick="go(\'claims\')">رجوع</button></div>';
 h+='<div class=quick noprint><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select>'
  +'<button class="add sm grey" onclick="printClaimReport()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>مطالبات الشهر</small><b>'+L.length+'</b></div>'
  +'<div class=card><small>إجمالي المطالبات</small><b>'+num(tot)+'</b></div>'
  +'<div class=card><small>معتمد</small><b>'+num(appr)+'</b></div>'
  +'<div class=card><small>خصم الجهات</small><b>'+num(ded)+'</b></div>'
  +'<div class=card><small>محصّل</small><b>'+num(paid)+'</b></div>'
  +'<div class=card><small>باقي</small><b>'+num(rem)+'</b></div></div>';
 h+='<div class=sec><h4>حسب الجهة</h4><table class=ptbl><tr><th>الجهة</th><th>عدد</th><th>المبلغ</th><th>المعتمد</th><th>محصّل</th><th>باقي</th></tr>'
  +(Object.keys(byPayer).length?Object.entries(byPayer).map(([k,v])=>'<tr><td><b>'+esc(k)+'</b></td><td>'+v.n+'</td><td>'+num(v.total)+'</td><td>'+num(v.appr)+'</td><td>'+num(v.paid)+'</td><td>'+num(v.rem)+'</td></tr>').join('')
   :'<tr><td colspan=6><small class=hint>لا توجد مطالبات الشهر ده.</small></td></tr>')
  +'</table></div>';
 h+='<div class=sec><h4>حسب الحالة</h4><table class=ptbl><tr><th>الحالة</th><th>عدد</th><th>المبلغ</th></tr>'
  +['draft','submitted','approved','partial','paid','rejected'].map(k=>{const xs=bySt(k);
   return '<tr><td>'+esc(CL_TXT[k])+'</td><td>'+xs.length+'</td><td>'+num(r2(xs.reduce((t,c)=>t+claimTotals(c).total,0)))+'</td></tr>'}).join('')
  +'</table></div>';
 return h}
function printClaimReport(){const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const L=(s.claims||[]).filter(c=>inM(c.date));
 const sum=f=>r2(L.reduce((t,c)=>t+f(c),0));
 const rows=L.map(c=>{const py=payerObj(s,c.payer)||{},t=claimTotals(c);
  return [esc(c.no||c.id),esc(py.name||'—'),num(t.total),num(t.approved),num(t.deducted),num(t.paid),num(t.remain),esc(clStTxt(c))]});
 const html=PRINT.doc({title:'تقرير المطالبات',sub:s.cfg.name,meta:['الشهر: '+m,'التاريخ: '+fdate(TODAY())],
  body:PRINT.tbl(['رقم','الجهة','المبلغ','المعتمد','خصم','محصّل','باقي','الحالة'],rows)
   +'<div class=sec><b>الإجمالي: '+num(sum(c=>claimTotals(c).total))+' ج — المعتمد: '+num(sum(c=>claimTotals(c).approved))
   +' ج — المحصّل: '+num(sum(c=>claimTotals(c).paid))+' ج — الباقي: '+num(sum(c=>claimTotals(c).remain))+' ج</b></div>',
  signs:['المحاسب','المدير المالي']});
 accPrint(html,'تقرير المطالبات')}

/* ===== المرحلة 0.7.2: التنويم والتمريض والعمليات ===== */
const SHIFTS=['صباحي','مسائي','ليلي'];
const VIT_F=['temp','bp','pulse','resp','spo2','sugar'];
const VIT_LBL={temp:'الحرارة',bp:'الضغط',pulse:'النبض',resp:'التنفس',spo2:'الأكسجين',sugar:'السكر'};
const admById=(s,id)=>(s.admissions||[]).find(x=>x.id===+id);
const admDays=a=>{const d1=new Date(String(a.dateIn)+'T00:00:00'),d2=new Date(((a.dateOut||TODAY()))+'T00:00:00');
 return Math.max(1,Math.round((d2-d1)/86400000)+1)};
const lastVital=a=>{const v=(a.vitals||[]).slice().sort((x,y)=>String(y.date+y.at).localeCompare(String(x.date+x.at)));return v[0]||null};
function vitalAgeH(a){const v=lastVital(a);if(!v)return 999;
 const t=new Date(String(v.date)+'T'+(v.at||'00:00')+':00');return (Date.now()-t.getTime())/3600000}
function medDueToday(m){return (m.given||[]).filter(g=>g.date===TODAY()).length}
const medGivenToday=(a)=> (a.meds||[]).filter(m=>m.active!==false).filter(m=>medDueToday(m)===0).length;

/* ---------- شاشة التمريض ---------- */
let nurDept=0;
function VNursing(){const s=store(),act=activeAdm(s);
 const L=act.filter(a=>!nurDept||+a.dept===+nurDept);
 const late=L.filter(a=>vitalAgeH(a)>6),due=L.filter(a=>(a.meds||[]).some(m=>m.active!==false&&medDueToday(m)===0));
 let h='<div class=mtop><h3>🩺 التمريض</h3></div>';
 h+='<div class=cards><div class=card><small>منومين</small><b>'+L.length+'</b></div>'
  +'<div class=card><small>علامات متأخرة (+6 ساعات)</small><b>'+late.length+'</b></div>'
  +'<div class=card><small>أدوية مستحقة اليوم</small><b>'+due.length+'</b></div></div>';
 h+='<div class=quick noprint><select onchange="nurDept=this.value;render()"><option value="0">كل الأقسام</option>'
  +(s.departments||[]).map(d=>'<option value="'+d.id+'" '+(+nurDept===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')
  +'</select><button class="add qbtn2 grey" onclick="go(\'rep-ward\')">📊 تقرير الأقسام</button></div>';
 h+='<div class=sec><table class=ptbl><tr><th>المريض</th><th>القسم / السرير</th><th>الدكتور</th><th>آخر علامات</th><th>أدوية</th><th></th></tr>'
  +(L.length?L.map(a=>{const p=pat(s,a.patient)||{},v=lastVital(a),h2=vitalAgeH(a);
   return '<tr><td><b>'+esc(p.name||'—')+'</b><br><small>ملف '+esc(p.no||'')+'</small></td>'
   +'<td>'+esc(deptName(s,a.dept))+'<br><small>'+esc(bedName(s,a.bed))+'</small></td>'
   +'<td>'+esc(a.doctor||'—')+'</td>'
   +'<td>'+(v?esc(v.at||'')+' <small>('+Math.round(h2)+' ساعة)</small>':'<span class=over>لا توجد</span>')+'</td>'
   +'<td>'+((a.meds||[]).filter(m=>m.active!==false).length)+'</td>'
   +'<td><button class="add sm" onclick="go(\'care-'+a.id+'\')">فتح الملف</button></td></tr>'}).join('')
   :'<tr><td colspan=6><small class=hint>لا توجد منومين في القسم ده.</small></td></tr>')
  +'</table></div>';
 return h}

/* ---------- ملف الرعاية (علامات/أدوية/ملاحظات/تسليم) ---------- */
function VAdmCare(id){const s=store(),a=admById(s,id);
 if(!a)return '<p class=hint>حالة التنويم غير موجودة.</p>';
 const p=pat(s,a.patient)||{},v=lastVital(a);
 let h='<div class=crumb><a href="#" onclick="go(\'nursing\');return false">← التمريض</a></div>';
 h+='<div class=panel><h3>🩺 '+esc(p.name||'—')+' — '+esc(deptName(s,a.dept))+' / '+esc(bedName(s,a.bed))+'</h3>'
  +'<div class=invrow><span class=no>'+esc(a.no||a.id)+'</span><span class=m><small>دخول '+fdate(a.dateIn)
  +' · إقامة '+nightsTxt(admNightsNow(a))+' · '+esc(a.doctor||'—')+'</small></span>'
  +'<span class="'+(a.status==='active'?'tag ok':'tag')+'">'+(a.status==='active'?'منوّم':'خرج '+fdate(a.dateOut))+'</span></div>'
  +'<p class=hint>التشخيص: '+esc(a.dx||'—')+'</p>';
 if(v)h+='<p class=hint>آخر علامات: '+esc(v.at||'')+' — حرارة '+esc(v.temp||'-')+' · ضغط '+esc(v.bp||'-')+' · نبض '+esc(v.pulse||'-')+' · تنفس '+esc(v.resp||'-')+' · أكسجين '+esc(v.spo2||'-')+' · سكر '+esc(v.sugar||'-')+'</p>';
 // علامات حيوية
 h+='<h4>📈 العلامات الحيوية</h4>';
 if(canAct('vitalAdd'))h+='<form class=inl onsubmit="vitalAdd(event,'+a.id+')">'
  +'<input name=temp placeholder="حرارة" style="max-width:90px"><input name=bp placeholder="ضغط" style="max-width:100px">'
  +'<input name=pulse placeholder="نبض" style="max-width:80px"><input name=resp placeholder="تنفس" style="max-width:80px">'
  +'<input name=spo2 placeholder="أكسجين" style="max-width:90px"><input name=sugar placeholder="سكر" style="max-width:90px">'
  +'<button class=add>＋ سجّل</button></form>';
 const vs=(a.vitals||[]).slice().sort((x,y)=>String(y.date+y.at).localeCompare(String(x.date+x.at))).slice(0,10);
 h+='<table class=ptbl><tr><th>التاريخ</th><th>الوقت</th>'+VIT_F.map(f=>'<th>'+VIT_LBL[f]+'</th>').join('')+'<th>بواسطة</th><th></th></tr>'
  +(vs.length?vs.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc(x.at||'')+'</td>'
   +VIT_F.map(f=>'<td>'+esc(x[f]==null?'—':x[f])+'</td>').join('')
   +'<td><small>'+esc(x.by||'')+'</small></td>'
   +'<td>'+(canAct('vitalAdd')?'<button class=x onclick="vitalDel('+a.id+','+x.id+')">✕</button>':'')+'</td></tr>').join('')
   :'<tr><td colspan=9><small class=hint>لا توجد علامات مسجلة.</small></td></tr>')
  +'</table>';
 // أدوية
 h+='<h4>💊 الأدوية</h4>';
 if(canAct('medGive'))h+='<form class=inl onsubmit="medAdd(event,'+a.id+')">'
  +'<input name=drug placeholder="اسم الدواء" required><input name=dose placeholder="الجرعة" style="max-width:110px">'
  +'<input name=route placeholder="الطريقة (فم/وريد)" style="max-width:130px"><input name=freq placeholder="التكرار (كل 8 س)" style="max-width:130px">'
  +'<button class=add>＋ أضف دواء</button></form>';
 h+='<table class=ptbl><tr><th>الدواء</th><th>الجرعة</th><th>الطريقة</th><th>التكرار</th><th>آخر إعطاء</th><th>اليوم</th><th></th></tr>'
  +((a.meds||[]).length?(a.meds||[]).map(m=>{const g=(m.given||[]).slice().sort((x,y)=>String(y.date+y.at).localeCompare(String(x.date+x.at)))[0];
   return '<tr><td><b>'+esc(m.drug)+'</b>'+(m.active===false?' <small class=hint>(موقوف)</small>':'')+'</td>'
   +'<td>'+esc(m.dose||'')+'</td><td>'+esc(m.route||'')+'</td><td>'+esc(m.freq||'')+'</td>'
   +'<td>'+(g?fdate(g.date)+' '+esc(g.at||''):'—')+'</td><td>'+medDueToday(m)+'</td>'
   +'<td>'+(canAct('medGive')&&m.active!==false?'<button class="add sm" onclick="medGive('+a.id+','+m.id+')">إعطاء</button> <button class=x onclick="medStop('+a.id+','+m.id+')">✕</button>':'')+'</td></tr>'}).join('')
   :'<tr><td colspan=7><small class=hint>لا توجد أدوية مسجلة.</small></td></tr>')
  +'</table>';
 // ملاحظات
 h+='<h4>📝 الملاحظات</h4>';
 if(canAct('noteAdd'))h+='<form class=inl onsubmit="noteAdd(event,'+a.id+')">'
  +'<select name=kind style="max-width:130px"><option value=nurse>تمريض</option><option value=doctor>دكتور</option></select>'
  +'<input name=txt placeholder="أدخل الملاحظة" required><button class=add>＋ أضف</button></form>';
 h+='<div class=sec>'+((a.notes2||[]).length?(a.notes2||[]).slice().reverse().slice(0,15).map(n=>'<p class=hint><b>'+fdate(n.date)+' '+esc(n.at||'')+' — '+esc(n.kind==='doctor'?'دكتور':'تمريض')+' ('+esc(n.by||'')+'):</b> '+esc(n.txt)+'</p>').join('')
  :'<p class=hint>لا توجد ملاحظات.</p>')+'</div>';
 // تسليم وردية
 h+='<h4>🔄 تسليم الوردية</h4>';
 if(canAct('handover'))h+='<form class=inl onsubmit="handoverAdd(event,'+a.id+')">'
  +'<select name=shift style="max-width:120px">'+SHIFTS.map(x=>'<option>'+x+'</option>').join('')+'</select>'
  +'<input name=txt placeholder="حالة المريض والتوصيات" required><button class=add>＋ تسليم</button></form>';
 h+='<div class=sec>'+((a.handover||[]).length?(a.handover||[]).slice().reverse().slice(0,10).map(n=>'<p class=hint><b>'+fdate(n.date)+' '+esc(n.at||'')+' — وردية '+esc(n.shift||'')+' ('+esc(n.by||'')+'):</b> '+esc(n.txt)+'</p>').join('')
  :'<p class=hint>لا توجد تسليمات.</p>')+'</div>';
 // أزرار
 h+='<div class=fbtns>';
 h+='<button class="add sm grey" onclick="printVitals('+a.id+')">'+ICO.printer+' العلامات الحيوية</button> '
  +'<button class="add sm grey" onclick="admSumPrint('+a.id+')">'+ICO.printer+' ملخص الخروج</button> ';
 h+='<button class="add sm grey" onclick="printMeds('+a.id+')">'+ICO.printer+' سجل الأدوية</button> ';
 h+='<button class="add sm grey" onclick="printHandover('+a.id+')">'+ICO.printer+' تسليم الوردية</button> ';
 if(a.status==='active'&&canAct('admit'))h+='<button class="add sm" onclick="go(\'admtra-'+a.id+'\')">🔀 نقل سرير</button> ';
 if(a.status==='active'&&canAct('admit'))h+='<button class="add sm" onclick="go(\'admout-'+a.id+'\')">🏠 خروج</button> ';
 if(a.status==='discharged')h+='<button class="add sm" onclick="printDischarge('+a.id+')">'+ICO.printer+' تقرير الخروج</button> ';
 h+='<button class="add sm grey" onclick="go(\'adm-'+a.id+'\')">ورقة التنويم</button> ';
 h+='<button class="add sm grey" onclick="go(\'nursing\')">رجوع</button></div></div>';
 return h}

/* ---------- أفعال التمريض ---------- */
window.vitalAdd=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('vitalAdd'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 const v={id:nid(s,'_v'+id),date:TODAY(),at:NOWT(),by:(curUser()||{}).name||''};
 let any=false;VIT_F.forEach(k=>{const x=String(f[k]||'').trim();v[k]=x;if(x)any=true});
 if(!any)return toast('أدخل علامة واحدة على الأقل');
 if(!Array.isArray(a.vitals))a.vitals=[];
 a.vitals.push(v);
 AUD('vitalAdd','علامات حيوية',a.id,'مريض '+a.no);
 save(s);render();toast('تم تسجيل العلامات')};
window.vitalDel=async function(id,vid){const s=store(),a=admById(s,id);if(!a||!canAct('vitalAdd'))return;
 /* 0.36.39: ممنوع حذف نهائي للعلامات الحيوية — إلغاء بسبب */
 const row=(a.vitals||[]).find(x=>+x.id===+vid);if(!row)return;
 if(!(await ask('قراءة العلامات الحيوية هتتلغي بسبب وتفضل في السجل.','إلغاء القراءة؟','كمّل')))return;
 const why=await prompt2('سبب الإلغاء (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإلغاء','سبب الإلغاء');
 row.canceled=1;row.cancelReason=String(why).trim();row.cancelBy=(curUser()||{}).name||'';row.cancelAt=NOWT();
 AUD('cancel','علامات حيوية',a.id,'إلغاء قراءة '+esc(row.at||'')+' — السبب: '+row.cancelReason);
 save(s);render();toast('اتلغت القراءة — السجل محفوظ')};
window.medAdd=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('medGive'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 if(!Array.isArray(a.meds))a.meds=[];
 a.meds.push({id:nid(s,'_m'+id),drug:String(f.drug||'').trim(),dose:String(f.dose||'').trim(),
  route:String(f.route||'').trim(),freq:String(f.freq||'').trim(),active:true,given:[]});
 AUD('medAdd','إضافة دواء',a.id,String(f.drug||''));
 save(s);render();toast('تمت الإضافة الدواء')};
window.medGive=async function(id,mid){const s=store(),a=admById(s,id);
 if(!a||!canAct('medGive'))return toast('غير مسموح');
 const m=(a.meds||[]).find(x=>x.id===+mid);if(!m)return;
 if(!Array.isArray(m.given))m.given=[];
 m.given.push({date:TODAY(),at:NOWT(),by:(curUser()||{}).name||''});
 AUD('medGive','إعطاء دواء',a.id,esc(m.drug));
 save(s);render();toast('تم التسجيل الإعطاء')};
window.medStop=async function(id,mid){const s=store(),a=admById(s,id);
 if(!a||!canAct('medGive'))return toast('غير مسموح');
 const m=(a.meds||[]).find(x=>x.id===+mid);if(!m)return;
 if(!(await ask('إيقاف الدواء '+m.drug+'؟','إيقاف دواء','أوقف')))return;
 m.active=false;AUD('medAdd','إيقاف دواء',a.id,esc(m.drug));
 save(s);render();toast('اتوقف')};
window.noteAdd=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('noteAdd'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 if(!Array.isArray(a.notes2))a.notes2=[];
 a.notes2.push({id:nid(s,'_n'+id),date:TODAY(),at:NOWT(),kind:String(f.kind||'nurse'),
  txt:String(f.txt||'').trim(),by:(curUser()||{}).name||''});
 AUD('noteAdd','ملاحظة',a.id,String(f.txt||'').slice(0,60));
 save(s);render();toast('اتضافت الملاحظة')};
window.handoverAdd=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('handover'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 if(!Array.isArray(a.handover))a.handover=[];
 a.handover.push({id:nid(s,'_h'+id),date:TODAY(),at:NOWT(),shift:String(f.shift||''),
  txt:String(f.txt||'').trim(),by:(curUser()||{}).name||''});
 AUD('handover','تسليم وردية',a.id,String(f.shift||''));
 save(s);render();toast('تم التسجيل التسليم')};

/* ---------- نقل سرير / خروج ---------- */
function VAdmTransfer(id){const s=store(),a=admById(s,id);if(!a)return '<p class=hint>غير موجود.</p>';
 let h='<div class=crumb><a href="#" onclick="go(\'care-'+a.id+'\');return false">← ملف الرعاية</a></div>';
 h+='<form class=fcard onsubmit="admTransferSave(event,'+a.id+')"><h3>🔀 نقل سرير</h3>'
  +'<p class=hint>السرير الحالي: <b>'+esc(bedName(s,a.bed))+'</b> — '+esc(deptName(s,a.dept))+'</p>'
  +'<label>القسم<select name=dept onchange="admTrDept(this.value,'+a.id+')">'+((s.departments||[]).map(d=>'<option value="'+d.id+'" '+(+a.dept===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join(''))+'</select></label>'
  +'<label>السرير الجديد<select name=bed id=trBed>'+admTrBedOpts(s,a,a.dept)+'</select></label>'
  +'<p class=hint>السراير المشغولة ظاهرة بعلامة «مشغول» ومش قابلة للاختيار.</p>'
  +'<div class=fbtns><button class=add>نقل</button> <button type=button class="add sm grey" onclick="go(\'care-'+a.id+'\')">رجوع</button></div></form>';
 return h}
window.admTransferSave=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('admit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 const bed=+f.bed;if(!bed)return toast('اختر السرير');
 const bd=(s.beds||[]).find(b=>+b.id===bed);
 if(!bd)return toast('السرير غير موجود');
 if(+bd.dept!==+(+f.dept||0))return toast('السرير ليس تابعًا للقسم المختار');
 if(admAtBed(s,bed)&&bed!==a.bed)return toast('السرير مشغول');
 const old=bedName(s,a.bed);
 /* 0.36.34: نقل الغرفة يقفل فترة السعر القديمة ويفتح فترة بسعر الغرفة الجديدة */
 try{const _nr=bedRate(s,bed);
  if(!(_nr.price>0))return warn('نوع غرفة '+(_nr.type||'الجديدة')+' مالهوش سعر — حدده في الإعدادات الأول.','سعر الغرفة غير محدد');
  const iso=new Date().toISOString();
  if(!Array.isArray(a.periods)||!a.periods.length)
   a.periods=[{bed:a.bed,rtype:a.roomType,rtypeName:a.roomTypeName,price:a.nightRate,from:a.atInISO||a.dateIn,to:iso}];
  else{const lp=a.periods[a.periods.length-1];if(lp&&!lp.to)lp.to=iso}
  a.periods.push({bed:bed,rtype:_nr.typeId,rtypeName:_nr.type,price:_nr.price,from:iso,to:null});
 }catch(e){}
 a.bed=bed;a.dept=+f.dept||a.dept;
 if(!Array.isArray(a.moves))a.moves=[];
 a.moves.push({date:TODAY(),at:NOWT(),from:old,to:bedName(s,bed),by:(curUser()||{}).name||''});
 AUD('admTransfer','نقل سرير',a.id,'من '+old+' إلى '+bedName(s,bed));
 save(s);go('care-'+a.id);toast('اتنقل')};

function VAdmOut(id){const s=store(),a=admById(s,id);if(!a)return '<p class=hint>غير موجود.</p>';
 const p=pat(s,a.patient)||{};
 if(a.status==='discharged')return '<div class=crumb><a href="#" onclick="go(\'care-'+a.id+'\');return false">← ملف الرعاية</a></div>'
  +'<p class=hint>المريض خرج بالفعل يوم '+fdate(a.dateOut)+(a.nights?' — إقامة '+nightsTxt(a.nights):'')+' — ممنوع تسجيل خروج تاني.</p>';
 let h='<div class=crumb><a href="#" onclick="go(\'care-'+a.id+'\');return false">← ملف الرعاية</a></div>';
 h+='<form class=fcard onsubmit="admOutSave(event,'+a.id+')"><h3>🏠 خروج المريض</h3>'
  +'<p class=hint>'+esc(p.name||'')+' — إقامة '+nightsTxt(admNightsNow(a))+'</p>'
  +'<label>التشخيص النهائي<input name=dxOut value="'+esc(a.dx||'')+'" required></label>'
  +'<label>ملاحظات وتوصيات بعد الخروج<textarea name=outNote rows=3 placeholder="الأدوية، المتابعة، تعليمات"></textarea></label>'
  +'<label>الدكتور المعالج<input name=outDoctor value="'+esc(a.doctor||'')+'"></label>'
  +'<div class=fbtns><button class=add>تأكيد الخروج</button> <button type=button class="add sm grey" onclick="go(\'care-'+a.id+'\')">رجوع</button></div></form>';
 return h}
window.admOutSave=async function(ev,id){ev.preventDefault();const s=store(),a=admById(s,id);
 if(!a||!canAct('admit'))return toast('غير مسموح');
 if(a.status==='discharged')return warn('المريض خرج بالفعل يوم '+fdate(a.dateOut)+' — ممنوع تسجيل خروج تاني.','خرج بالفعل');
 const f=Object.fromEntries(new FormData(ev.target));
 a.dxOut=String(f.dxOut||'').trim();a.outNote=String(f.outNote||'').trim();
 a.outDoctor=String(f.outDoctor||'').trim();
 /* 0.36.83: نفس حساب admDischarge — ليالي + خدمة إقامة + atOut */
 const st=await admApplyDischarge(s,a,new Date().toISOString());
 if(!st)return;
 AUD('admDischarge','خروج مريض',a.id,'إقامة '+nightsTxt(st.nights)+' / '+st.days+' يوم');
 save(s);go('care-'+a.id);toast('تم تسجيل الخروج — '+nightsTxt(st.nights)+' / '+st.days+' يوم'+_finTxt(s,a))};
/* 0.36.19: ملخص خروج طبي A4 */
window.admSumPrint=function(id){const s=store(),a=admById(s,id);if(!a)return;
 const p=pat(s,a.patient)||{},dept=deptName(s,a.dept)||'';
 const vit=(a.vitals||[]).slice().sort((x,y)=>String(y.date+y.at).localeCompare(String(x.date+x.at))).slice(0,6);
 const dxs=(s.dxs||[]).filter(d=>+d.patient===+a.patient).slice(-5).map(d=>d.dx||d.text||'').filter(Boolean);
 const body='<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:30%">المريض</th><td>'+esc(p.name||'')+(p.no?' — ملف '+esc(p.no):'')+'</td></tr>'
  +'<tr><th>القسم</th><td>'+esc(dept)+'</td></tr>'
  +'<tr><th>تاريخ الدخول</th><td>'+fdate(a.dateIn||a.date)+'</td></tr>'
  +'<tr><th>تاريخ الخروج</th><td>'+fdate(a.dateOut||TODAY())+' — إقامة '+nightsTxt(a.nights||admNightsNow(a))+'</td></tr>'
  +'<tr><th>التشخيص النهائي</th><td>'+esc(a.dxOut||a.dx||'')+'</td></tr>'
  +(dxs.length?'<tr><th>تشخيصات مسجلة</th><td>'+dxs.map(esc).join(' · ')+'</td></tr>':'')
  +'<tr><th>ملاحظات وتوصيات بعد الخروج</th><td>'+esc(a.outNote||'—')+'</td></tr>'
  +'<tr><th>الدكتور المعالج</th><td>'+esc(a.outDoctor||a.doctor||'')+'</td></tr>'
  +'</tbody></table>'
  +(vit.length?'<h4>آخر العلامات الحيوية</h4><table class="inv-tbl"><thead><tr><th>التاريخ</th><th>الوقت</th><th>ضغط</th><th>نبض</th><th>حرارة</th><th>تنفس</th><th>أكسجين</th><th>سكر</th></tr></thead><tbody>'
   +vit.map(v=>'<tr><td>'+fdate(v.date)+'</td><td dir=ltr>'+esc(v.at||'')+'</td><td dir=ltr>'+esc(v.bp||'—')+'</td><td>'+esc(v.pulse||'—')+'</td><td>'+esc(v.temp||'—')+'</td><td>'+esc(v.resp||v.rr||'—')+'</td><td>'+esc(v.spo2||'—')+'</td><td>'+esc(v.sugar||'—')+'</td></tr>').join('')+'</tbody></table>':'')
  /* 0.36.54: الموقف المالي في ملخص الخروج — عشان الطبيب/الإدارة يشوفوا المتبقي قبل التسليم */
  +(()=>{const invs=(s.invoices||[]).filter(v=>!v.deleted&&+v.patient===+a.patient);
    if(!invs.length)return '<h4>الموقف المالي</h4><p class=hint>لا توجد فواتير على المريض.</p>';
    const tot=r2(invs.reduce((t,v)=>t+invTotal(v),0));
    const comp=r2(invs.reduce((t,v)=>t+(+v.compShare||0),0));
    const paid=r2(invs.reduce((t,v)=>t+invPaid(s,v),0));
    const due=r2(invs.reduce((t,v)=>t+invDue(s,v),0));
    return '<h4>الموقف المالي</h4><table class="inv-tbl"><tbody>'
     +'<tr><th style="width:30%">إجمالي الفواتير</th><td>'+num(tot)+' ج</td></tr>'
     +(comp>0?'<tr><th>نصيب جهة التأمين/الشركة</th><td>'+num(comp)+' ج</td></tr>':'')
     +'<tr><th>المدفوع</th><td>'+num(paid)+' ج</td></tr>'
     +'<tr><th>المتبقي</th><td><b>'+num(due)+' ج</b></td></tr>'
     +'</tbody></table>'})();
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح نافذة الطباعة','الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>ملخص خروج</title><link rel=stylesheet href="style.css"></head><body>'
  +PRINT.doc({title:'ملخص خروج طبي',sub:'ملف تنويم '+(a.no||a.id),body:body,signs:['الطبيب المعالج','مدير المستشفى']})
  +'\n<scr'+'ipt>window.onload=function(){window.print()}</scr'+'ipt></body></html>');
 w.document.close()};

/* ---------- طباعة أوراق التمريض ---------- */
function printVitals(id){const s=store(),a=admById(s,id);if(!a)return;
 const p=pat(s,a.patient)||{};
 const rows=(a.vitals||[]).slice().sort((x,y)=>String(x.date+x.at).localeCompare(String(y.date+y.at)))
  .map(v=>[fdate(v.date),esc(v.at||''),esc(v.temp||''),esc(v.bp||''),esc(v.pulse||''),esc(v.resp||''),esc(v.spo2||''),esc(v.sugar||''),esc(v.by||'')]);
 const html=PRINT.doc({title:'ورقة العلامات الحيوية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'تنويم رقم: '+esc(a.no||a.id),
        'القسم: '+esc(deptName(s,a.dept))+' — سرير '+esc(bedName(s,a.bed)),'من '+fdate(a.dateIn)+' إلى '+fdate(a.dateOut||TODAY())],
  body:PRINT.tbl(['التاريخ','الوقت','حرارة','ضغط','نبض','تنفس','أكسجين','سكر','بواسطة'],rows),
  signs:['التمريض','الدكتور المعالج']});
 accPrint(html,'العلامات الحيوية')}
function printMeds(id){const s=store(),a=admById(s,id);if(!a)return;
 const p=pat(s,a.patient)||{};
 const rows=[];(a.meds||[]).forEach(m=>{(m.given||[]).forEach(g=>rows.push([esc(m.drug),esc(m.dose||''),esc(m.route||''),fdate(g.date),esc(g.at||''),esc(g.by||'')]))});
 const html=PRINT.doc({title:'سجل إعطاء الأدوية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'تنويم رقم: '+esc(a.no||a.id),'القسم: '+esc(deptName(s,a.dept))],
  body:(rows.length?PRINT.tbl(['الدواء','الجرعة','الطريقة','التاريخ','الوقت','بواسطة'],rows):'<p>لا توجد إعطاءات مسجلة.</p>')
   +'<div class=sec><h4>الأدوية الحالية</h4>'+PRINT.tbl(['الدواء','الجرعة','الطريقة','التكرار','الحالة'],
     (a.meds||[]).map(m=>[esc(m.drug),esc(m.dose||''),esc(m.route||''),esc(m.freq||''),m.active===false?'موقوف':'ساري']))+'</div>',
  signs:['التمريض','الدكتور المعالج']});
 accPrint(html,'سجل الأدوية')}
function printHandover(id){const s=store(),a=admById(s,id);if(!a)return;
 const p=pat(s,a.patient)||{};
 const rows=(a.handover||[]).slice().sort((x,y)=>String(x.date+x.at).localeCompare(String(y.date+y.at)))
  .map(n=>[fdate(n.date),esc(n.at||''),esc(n.shift||''),esc(n.txt||''),esc(n.by||'')]);
 const html=PRINT.doc({title:'تسليم وردية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'القسم: '+esc(deptName(s,a.dept))+' — سرير '+esc(bedName(s,a.bed)),'التاريخ: '+fdate(TODAY())],
  body:(rows.length?PRINT.tbl(['التاريخ','الوقت','الوردية','التفاصيل','بواسطة'],rows):'<p>لا توجد تسليمات.</p>'),
  signs:['تمريض الوردية السابقة','تمريض الوردية التالية']});
 accPrint(html,'تسليم وردية')}
function printDischarge(id){const s=store(),a=admById(s,id);if(!a)return;
 const p=pat(s,a.patient)||{};
 const html=PRINT.doc({title:'تقرير خروج من المستشفى',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'تنويم رقم: '+esc(a.no||a.id),
        'الدخول: '+fdate(a.dateIn)+' — الخروج: '+fdate(a.dateOut),'عدد الليالي: '+(a.nights||admNightsNow(a)),
        'القسم: '+esc(deptName(s,a.dept))+' — سرير '+esc(bedName(s,a.bed))],
  body:'<div class=sec><h4>التشخيص عند الدخول</h4><p>'+esc(a.dx||'—')+'</p></div>'
   +'<div class=sec><h4>التشخيص النهائي</h4><p>'+esc(a.dxOut||a.dx||'—')+'</p></div>'
   +'<div class=sec><h4>الملاحظات والتوصيات</h4><p>'+esc(a.outNote||'—')+'</p></div>'
   +'<div class=sec><h4>الأدوية أثناء الإقامة</h4>'+PRINT.tbl(['الدواء','الجرعة','الطريقة','التكرار'],
     (a.meds||[]).map(m=>[esc(m.drug),esc(m.dose||''),esc(m.route||''),esc(m.freq||'')]))+'</div>',
  signs:[(a.outDoctor||a.doctor||'الدكتور المعالج'),'التمريض']});
 accPrint(html,'تقرير خروج')}
/* ---------- العمليات (شاشة كاملة) ---------- */
const OR_TXT={scheduled:'محجوز',in_theatre:'داخل العمليات',done:'تمت',cancelled:'ملغي'};
const orStTxt=x=>OR_TXT[(x&&x.status)||'scheduled']||'محجوز';
const WHO_KEYS=[
 {k:'signIn',t:'١) قبل إعطاء التخدير',items:[['id'],['consent'],['site'],['allergy'],['airway'],['bleed']]},
 {k:'timeOut',t:'٢) قبل الشق الجراحي',items:[['team'],['patient'],['abx'],['imaging'],['sterile']]},
 {k:'signOut',t:'٣) بعد الإغلاق',items:[['count'],['specimen'],['equip'],['recovery']]}];
function VOrFull(id){const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x)return '<p class=hint>العملية غير موجودة — الرقم '+esc(String(id))+' مش موجود. <a href="#" onclick="go(\'or\');return false">رجوع للعمليات</a></p>';
 const _orPriceLine='<p class=hint>قيمة العملية: <b>'+num(+x.price||0)+'</b> ج'
  +(x.inv?' — <a href="#" onclick="go(\'inv-'+x.inv+'\');return false"><b>فاتورة رقم '+esc((invById(s,x.inv)||{}).no||x.inv)+'</b></a>':' — لم تُحمَّل على فاتورة')+'</p>';
 const p=pat(s,x.patient)||{},st=x.status||'scheduled';
 const adm=(s.admissions||[]).find(a=>+a.patient===+x.patient&&a.status==='active');
 let h='<div class=crumb><a href="#" onclick="go(\'or\');return false">← العمليات</a></div>';
 h+='<div class=panel><h3>🔪 عملية '+esc(x.no||x.id)+' — '+esc(x.procedure||'—')+'</h3>'
  +'<div class=invrow><span class=no>'+fdate(x.date)+(x.time?' '+esc(x.time):'')+'</span>'
  +'<span class=m><b>'+esc(p.name||'—')+'</b><br><small>'+esc([x.room,x.surgeon,x.anesth].filter(Boolean).join(' · '))+'</small></span>'
  +'<span class="'+(st==='done'?'tag ok':st==='cancelled'?'over':'tag')+'">'+esc(orStTxt(x))+'</span></div>';
 if(p)h+='<p class=hint>ملف المريض: <a href="#" onclick="go(\'patient-'+p.id+'\');return false">'+esc(p.no||p.id)+'</a>'
  +(adm?' · <a href="#" onclick="go(\'care-'+adm.id+'\');return false">ملف التنويم '+esc(adm.no||adm.id)+'</a>':'')+'</p>';
 if(x.team)h+='<p class=hint>الفريق: '+esc(x.team)+'</p>';
 h+=_orPriceLine;
 // تشيك ليست ما قبل العملية
 const po=x.preOp||{};
 h+='<h4>✅ تجهيز ما قبل العملية</h4>';
 if(canAct('orManage'))h+='<form class=inl onsubmit="orPreSave(event,'+x.id+')">'
  +'<label class=fl><input type=checkbox name=consent '+(po.consent?'checked':'')+'> موافقة المريض</label>'
  +'<label class=fl><input type=checkbox name=labs '+(po.labs?'checked':'')+'> تحاليل</label>'
  +'<label class=fl><input type=checkbox name=fasting '+(po.fasting?'checked':'')+'> صيام</label>'
  +'<label class=fl><input type=checkbox name=anesthOk '+(po.anesthOk?'checked':'')+'> موافقة التخدير</label>'
  +'<button class=add>حفظ</button></form>';
 else h+='<p class=hint>'+['consent','labs','fasting','anesthOk'].map(k=>((po[k]?'✅ ':'⬜ ')+({consent:'موافقة المريض',labs:'تحاليل',fasting:'صيام',anesthOk:'موافقة التخدير'})[k])).join(' · ')+'</p>';
 // 0.36.19: قائمة تحقق منظمة الصحة العالمية (WHO) — ٣ مراحل
 const WHO_PH=[
  {k:'signIn',t:'١) قبل إعطاء التخدير',items:[['id','تأكيد هوية المريض والموضع والتدخل'],['consent','الموافقة موقعة'],['site','الموضع مُعلَّم'],['allergy','الحساسية سُئل عنها'],['airway','تقييم مجرى الهواء'],['bleed','خطر النزيف']]},
  {k:'timeOut',t:'٢) قبل الشق الجراحي',items:[['team','كل الفريق عرّف نفسه'],['patient','تأكيد المريض والتدخل والموضع'],['abx','المضاد الحيوي الوقائي'],['imaging','الصور والتحاليل جاهزة'],['sterile','الأدوات معقّمة ومؤكدة']]},
  {k:'signOut',t:'٣) بعد الإغلاق',items:[['count','عدد الأدوات والكمادات مطابق'],['specimen','العينة معلّمة باسم المريض'],['equip','أي مشاكل في الأجهزة'],['recovery','خطة الاستعادة والجرح']]}];
 const wh=x.who||{};
 h+='<h4>🧾 قائمة تحقق سلامة الجراحة (WHO)</h4>';
 if(canAct('orManage'))h+='<form class=fcard onsubmit="orWhoSave(event,'+x.id+')">'
  +WHO_PH.map(ph=>'<div class=sec><b>'+esc(ph.t)+'</b><div class=inl>'
   +ph.items.map(([k,lab])=>'<label class=fl><input type=checkbox name="'+ph.k+'_'+k+'" '+((wh[ph.k]||{})[k]?'checked':'')+'> '+esc(lab)+'</label>').join('')
   +'</div></div>').join('')
  +'<div class=fbtns><button class=add>حفظ القائمة</button></div></form>';
 else h+='<p class=hint>'+WHO_PH.map(ph=>ph.t+': '+ph.items.map(([k,lab])=>((wh[ph.k]||{})[k]?'✅ ':'⬜ ')+lab).join(' · ')).join('<br>')+'</p>';
 if(x.whoAt)h+='<p class=hint>آخر تحديث للقائمة: '+esc(x.whoBy||'')+' — '+esc(String(x.whoAt).slice(0,16).replace('T',' '))+'</p>';
 // تقرير العملية
 const rp=x.report||{};
 h+='<h4>📋 تقرير العملية</h4>';
 if(canAct('orManage'))h+='<form class=fcard onsubmit="orReportSave(event,'+x.id+')">'
  +'<label>ما تم في العملية<textarea name=proc rows=2 placeholder="الخطوات والإجراء">'+esc(rp.proc||'')+'</textarea></label>'
  +'<label>ما وجد بالعملية<textarea name=findings rows=2>'+esc(rp.findings||'')+'</textarea></label>'
  +'<label>المضاعفات<textarea name=complications rows=1>'+esc(rp.complications||'')+'</textarea></label>'
  +'<label>عينة / تحاليل بعد العملية<input name=specimen value="'+esc(rp.specimen||'')+'"></label>'
  +'<div class=fbtns><button class=add>حفظ التقرير</button></div></form>';
 else h+='<p class=hint>'+esc(rp.proc||'لا توجد تقرير بعد')+'</p>';
 // مستهلكات
 h+='<h4>📦 مستهلكات العملية</h4>';
 if(canAct('orManage'))h+='<form class=inl onsubmit="orConsumeAdd(event,'+x.id+')">'
  +'<select name=item>'+(s.items||[]).map(i=>'<option value="'+i.id+'">'+esc(i.name)+'</option>').join('')+'</select>'
  +'<input name=qty type=number min=1 value=1 style="max-width:90px"><button class=add>＋ صرف</button></form>';
 h+='<table class=ptbl><tr><th>الصنف</th><th>الكمية</th><th>التاريخ</th><th></th></tr>'
  +((x.consumes||[]).length?(x.consumes||[]).map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+num(c.qty)+'</td><td>'+fdate(c.date)+'</td>'
   +'<td>'+(canAct('orManage')?'<button class=x onclick="orConsumeDel('+x.id+','+c.id+')">✕</button>':'')+'</td></tr>').join('')
   :'<tr><td colspan=4><small class=hint>لا توجد مستهلكات مسجلة.</small></td></tr>')
  +'</table>';
 // أزرار
 h+='<div class=fbtns>';
 if(canAct('orManage')&&st==='scheduled')h+='<button class="add sm" onclick="orStatus('+x.id+',\'in_theatre\')">▶ دخل العمليات</button> ';
 if(canAct('orManage')&&st==='in_theatre')h+='<button class="add sm" onclick="orStatus('+x.id+',\'done\')">✔ خلصت</button> ';
 if(canAct('orManage')&&['scheduled','in_theatre'].includes(st))h+='<button class="add sm grey" onclick="orStatus('+x.id+',\'cancelled\')">✖ إلغاء</button> ';
 h+='<button class="add sm grey" onclick="printOpReport('+x.id+')">'+ICO.printer+' تقرير العملية</button> ';
 h+='<button class="add sm grey" onclick="go(\'or\')">رجوع</button></div></div>';
 return h}
window.orPreSave=async function(ev,id){ev.preventDefault();const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x||!canAct('orManage'))return toast('غير مسموح');
 const f=ev.target;
 x.preOp={consent:!!f.consent.checked,labs:!!f.labs.checked,fasting:!!f.fasting.checked,anesthOk:!!f.anesthOk.checked};
 AUD('orStatus','تجهيز عملية',x.id,'');
 save(s);render();toast('اتحفظ')};
window.orWhoSave=(ev,id)=>{ev.preventDefault();const s=store(),x=(s.surgeries||[]).find(y=>+y.id===+id);if(!x)return;
 if(!canAct('orManage'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 const who={};
 WHO_KEYS.forEach(function(ph){who[ph.k]={};
  ph.items.forEach(function(it){const k=it[0];who[ph.k][k]=!!f[ph.k+'_'+k]})});
 x.who=who;x.whoAt=new Date().toISOString();x.whoBy=(curUser()||{}).name||'';
 const done=WHO_KEYS.reduce((t,ph)=>t+ph.items.filter(([k])=>who[ph.k][k]).length,0);
 const all=WHO_KEYS.reduce((t,ph)=>t+ph.items.length,0);
 AUD('edit','عملية',x.id,'قائمة تحقق WHO — '+done+' / '+all);
 save(s);render();toast('اتحفظت القائمة ('+done+' / '+all+')')};
window.orReportSave=async function(ev,id){ev.preventDefault();const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x||!canAct('orManage'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 x.report={proc:String(f.proc||'').trim(),findings:String(f.findings||'').trim(),
  complications:String(f.complications||'').trim(),specimen:String(f.specimen||'').trim(),
  by:(curUser()||{}).name||'',at:NOWT(),date:TODAY()};
 AUD('orReport','تقرير عملية',x.id,esc(x.procedure||''));
 save(s);render();toast('اتحفظ التقرير')};
window.orStatus=async function(id,st){const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x||!canAct('orManage'))return toast('غير مسموح');
 x.status=st;
 if(st==='in_theatre')x.inAt=NOWT();
 if(st==='done')x.doneAt=NOWT();
 AUD('orStatus','حالة عملية',x.id,orStTxt(x));
 save(s);render();toast('اتحدثت الحالة')};
window.orConsumeAdd=async function(ev,id){ev.preventDefault();const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x||!canAct('orManage'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target));
 const it=(s.items||[]).find(i=>i.id===+f.item);const qty=+f.qty||0;
 if(!it||qty<=0)return toast('اختر الصنف والكمية');
 if(!Array.isArray(x.consumes))x.consumes=[];
 x.consumes.push({id:nid(s,'_oc'+id),item:it.id,name:it.name,qty:qty,date:TODAY(),at:NOWT()});
 s.moves.push({id:nid(s,'moves'),item:it.id,type:'out',qty:qty,date:TODAY(),at:NOWT(),
  note:'مستهلكات عملية '+(x.no||x.id),by:(curUser()||{}).name||''});
 AUD('orReport','مستهلكات عملية',x.id,esc(it.name)+' × '+qty);
 save(s);render();toast('اتصرف من المخزون')};
window.orConsumeDel=async function(id,cid){const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);
 if(!x||!canAct('orManage'))return toast('غير مسموح');
 const c=(x.consumes||[]).find(y=>y.id===+cid);if(!c)return;
 x.consumes=(x.consumes||[]).filter(y=>y.id!==+cid);
 s.moves.push({id:nid(s,'moves'),item:c.item,type:'in',qty:c.qty,date:TODAY(),at:NOWT(),
  note:'إرجاع مستهلكات عملية '+(x.no||x.id),by:(curUser()||{}).name||''});
 AUD('orReport','إرجاع مستهلكات',x.id,esc(c.name));
 save(s);render();toast('تم الحذف واترجّع للمخزون')};

function printOpReport(id){const s=store(),x=(s.surgeries||[]).find(y=>y.id===+id);if(!x)return;
 const p=pat(s,x.patient)||{},rp=x.report||{};
 const html=PRINT.doc({title:'تقرير عملية جراحية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'ملف: '+esc(p.no||'—'),'عملية رقم: '+esc(x.no||x.id),
        'التاريخ: '+fdate(x.date)+(x.time?' — '+esc(x.time):''),'الغرفة: '+esc(x.room||'—'),
        'الجراح: '+esc(x.surgeon||'—'),'التخدير: '+esc(x.anesth||'—')],
  body:'<div class=sec><h4>نوع العملية</h4><p>'+esc(x.procedure||'—')+'</p></div>'
   +'<div class=sec><h4>ما تم بالعملية</h4><p>'+esc(rp.proc||'—')+'</p></div>'
   +'<div class=sec><h4>ما وجد بالعملية</h4><p>'+esc(rp.findings||'—')+'</p></div>'
   +'<div class=sec><h4>المضاعفات</h4><p>'+esc(rp.complications||'لا يوجد')+'</p></div>'
   +(rp.specimen?'<div class=sec><h4>عينة / تحاليل</h4><p>'+esc(rp.specimen)+'</p></div>':'')
   +((x.consumes||[]).length?'<div class=sec><h4>المستهلكات</h4>'+PRINT.tbl(['الصنف','الكمية'],(x.consumes||[]).map(c=>[esc(c.name),num(c.qty)]))+'</div>':''),
  signs:[(x.surgeon||'الجراح'),(x.anesth||'طبيب التخدير')]});
 accPrint(html,'تقرير عملية')}

/* ---------- تقرير الأقسام والعمليات ---------- */
function VRepWard(){const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const adm=s.admissions||[],beds=s.beds||[];
 const inMonth=adm.filter(a=>inM(a.dateIn)),outMonth=adm.filter(a=>a.dateOut&&inM(a.dateOut));
 const act=activeAdm(s);
 const occ=beds.length?Math.round(act.length*100/beds.length):0;
 const stays=adm.filter(a=>a.dateOut).map(a=>admDays(a));
 const avgStay=stays.length?Math.round(stays.reduce((t,x)=>t+x,0)/stays.length*10)/10:0;
 const ops=(s.surgeries||[]).filter(x=>inM(x.date));
 let h='<div class=mtop><h3>📊 تقرير الأقسام والعمليات</h3><button class="add sm grey" onclick="go(\'inpatient\')">رجوع</button></div>';
 h+='<div class=quick noprint><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select>'
  +'<button class="add sm grey" onclick="printWardReport()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=cards><div class=card><small>منومين الآن</small><b>'+act.length+'</b></div>'
  +'<div class=card><small>إشغال الأسرّة</small><b>'+occ+'%</b></div>'
  +'<div class=card><small>دخول الشهر</small><b>'+inMonth.length+'</b></div>'
  +'<div class=card><small>خروج الشهر</small><b>'+outMonth.length+'</b></div>'
  +'<div class=card><small>متوسط الإقامة</small><b>'+avgStay+' يوم</b></div>'
  +'<div class=card><small>عمليات الشهر</small><b>'+ops.length+'</b></div></div>';
 h+='<div class=sec><h4>إشغال الأقسام</h4><table class=ptbl><tr><th>القسم</th><th>أسرّة</th><th>مشغول</th><th>فاضي</th><th>الإشغال</th></tr>'
  +(s.departments||[]).map(d=>{const db=beds.filter(b=>+b.dept===+d.id);if(!db.length)return '';
   const busy=db.filter(b=>admAtBed(s,b.id)).length;const pct=Math.round(busy*100/db.length);
   return '<tr><td><b>'+esc(d.name)+'</b></td><td>'+db.length+'</td><td>'+busy+'</td><td>'+(db.length-busy)+'</td><td>'+pct+'%</td></tr>'}).join('')
  +'</table></div>';
 h+='<div class=sec><h4>العمليات</h4><table class=ptbl><tr><th>الحالة</th><th>عدد</th></tr>'
  +['scheduled','in_theatre','done','cancelled'].map(k=>'<tr><td>'+esc(OR_TXT[k])+'</td><td>'+ops.filter(x=>(x.status||'scheduled')===k).length+'</td></tr>').join('')
  +'</table></div>';
 return h}
function printWardReport(){const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const adm=s.admissions||[],beds=s.beds||[],act=activeAdm(s);
 const occ=beds.length?Math.round(act.length*100/beds.length):0;
 const stays=adm.filter(a=>a.dateOut).map(a=>admDays(a));
 const avgStay=stays.length?Math.round(stays.reduce((t,x)=>t+x,0)/stays.length*10)/10:0;
 const ops=(s.surgeries||[]).filter(x=>inM(x.date));
 const depRows=(s.departments||[]).map(d=>{const db=beds.filter(b=>+b.dept===+d.id);if(!db.length)return null;
  const busy=db.filter(b=>admAtBed(s,b.id)).length;return [esc(d.name),String(db.length),String(busy),String(db.length-busy),Math.round(busy*100/db.length)+'%']}).filter(Boolean);
 const html=PRINT.doc({title:'تقرير الأقسام الداخلية والعمليات',sub:s.cfg.name,
  meta:['الشهر: '+m,'التاريخ: '+fdate(TODAY()),'منومين الآن: '+act.length+' — إشغال '+occ+'%',
        'دخول الشهر: '+adm.filter(a=>inM(a.dateIn)).length+' — خروج الشهر: '+adm.filter(a=>a.dateOut&&inM(a.dateOut)).length,
        'متوسط الإقامة: '+avgStay+' يوم — عمليات الشهر: '+ops.length],
  body:'<div class=sec><h4>إشغال الأقسام</h4>'+PRINT.tbl(['القسم','أسرّة','مشغول','فاضي','الإشغال'],depRows)+'</div>'
   +'<div class=sec><h4>العمليات</h4>'+PRINT.tbl(['الحالة','عدد'],
     ['scheduled','in_theatre','done','cancelled'].map(k=>[OR_TXT[k],String(ops.filter(x=>(x.status||'scheduled')===k).length)]))+'</div>',
  signs:['مدير التمريض','مدير المستشفى']});
 accPrint(html,'تقرير الأقسام')}

/* ===== الإعدادات ===== */
function quickBkPanel(){return '<div class=panel><b>💾 نسخة احتياطية</b><p class=hint>دوس الزرار ينزّل ملف نسخة كاملة على الجهاز اللي إنت قاعد عليه (مش على السيرفر) — احفظه على فلاشة أو مكان آمن.</p><button class="add sm" onclick="quickBackup()">💾 اعمل نسخة احتياطية دلوقتي</button></div>';}
function VSettingsAll(){const s=store(),c=s.cfg,a=accCfg(s);
 const _quickBk=quickBkPanel();
 const _adminLink=(curUser()&&curUser().role==='dev')?'<div class=panel style="border-color:#B42318"><b>🔐 GAMA SOLUTIONS</b><p class=hint>إعدادات النظام الحساسة (الإيميل، السحابة، السيرفر، التحديث، التشفير) — للمطور فقط.</p><button class="add sm" onclick="go(\'devset\')">افتح إعدادات المطور</button></div>':'';
 /* 0.36.90: الأقسام اللي بتسأل السيرفر بتتحمّل عند فتح الإعدادات، مش مرة واحدة بعد الإقلاع */
 setTimeout(()=>{try{secBootLoads()}catch(e){}},0);
 let h=_adminLink+_quickBk+tickSettingsBox(s);
 h+='<h3>🔄 تحديث البرنامج</h3><div class=panel id=upd-box>'
 +'<div class=hint>النسخة الحالية: <b>v'+APP_VER+'</b> — '+(updIsServer()?'نسخة السيرفر':'نسخة الويب (GitHub Pages)')+'</div>'
 +'<div class=hint>الملف المحمّل: <span dir=ltr id=upd-file>'+esc(updFileTxt())+'</span> · آخر نسخة على السيرفر: <span dir=ltr id=upd-latest>…</span></div>'
 +'<div class=hint>لا توجد أي تحديث أوتوماتيك — البرنامج يتحقق وينزّل فقط عند الضغط على الزر، ولا يعرض غير النسخ المعلّمة «مستقرة».</div>'
 +'<div id=upd-res style="margin-top:8px">'+(canUpd()?'<button class="add sm" onclick="updCheck()">🔍 تحقق من التحديث</button>':'<span class=hint>التحديث للمدير فقط.</span>')+'</div>'
 +'<div id=upd-info style="margin-top:10px"></div>'
 +'<div id=upd-rb style="margin-top:10px"></div>'
 +(updIsServer()&&canUpd()?'<div class=panel2 style="margin-top:10px">'
   +'<b>لا توجد نت؟</b> نزّل ملف النسخة على فلاشة أو موبايل وحدّث من الملف:'
   +'<div style="margin-top:8px"><label class="filebtn" for=upd-file>📁 اختيار ملف النسخة (zip)</label>'
   +'<input type=file accept=".zip" id=upd-file onchange="updFile(this)" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;clip-path:inset(50%);inset-inline-start:0;top:0">'
   +'<span id=upd-fname class=hint style="margin-right:8px">لا توجد ملف مختار</span></div>'
   +'<div class=hint style="margin-top:6px">البرنامج بيتأكد إن الملف سليم ورقم نسخته أحدث، وبعدين بيعمل نسخة احتياطية ويحدّث ويفتح نفسه تاني.</div>'
   +'<button class="add sm grey" style="margin-top:8px" onclick="updBkTest()">🧪 اختبر استرجاع النسخة الاحتياطية</button>'
   +'<div id=upd-bkres style="margin-top:6px"></div></div>':'')+'</div>'
 +'<h3>🖥 تشغيل السيرفر مع الويندوز</h3><div class=panel id=svc-box>'
 +(updIsServer()?'<div id=svc-res class=hint>بيسأل عن حالة التشغيل التلقائي…</div>':'<div class=hint>التشغيل التلقائي بيتظبط من نسخة السيرفر على جهاز المستشفى (نسخة الويب مفيهاش سيرفر تشغله).</div>')
 +'</div>'
 +'<h3>🗄 مكان البيانات على السيرفر</h3><div class=panel id=diag-box>'
 +(updIsServer()?'<div class=hint>بيسأل السيرفر عن مكان قاعدة البيانات وعدد السجلات…</div>':'<div class=hint>هذا يظهر في نسخة السيرفر فقط.</div>')
 +'</div>'
 +'<h3>🧩 الموديولات</h3><div class=panel>'+modsPanel(s)+'</div>'
 +'<h3>🔐 خزنة الملف الطبي</h3><div class=panel>'+vaultPanel(s)+'</div>'
 +(updIsServer()?'<h3>📱 دخول الأجهزة</h3><div class=panel><button class="add sm" onclick="joinQR()">📷 كود دخول الأجهزة (QR)</button><div class=hint>افتح الصفحة على جهاز السيرفر وامسح الكود من الموبايل أو التابلت — البرنامج بيفتح فورًا على عنوان السيرفر.</div></div>':'')
 +'<h3>📲 تثبيت البرنامج</h3><div class=panel>'+pwaPanel()+'</div>'
 +'<div class="quick noprint"><button class="add qbtn2 grey" onclick="go(\'audit\')">🕵 سجل التدقيق</button> <button class="add qbtn2 grey" onclick="go(\'lab-tests\')">📋 كتالوج الفحوصات</button></div>'
 +vatPanel(s)
 +'<h3>🏥 بيانات المستشفى (بتظهر في الفواتير والتقارير)</h3>'
 +'<form class=fcard onsubmit="cfgSave(event)">'
 +'<label>اسم المستشفى<input name=name value="'+esc(c.name||'')+'" required></label>'
 +'<label>العنوان<input name=address value="'+esc(c.address||'')+'"></label>'
 +'<label>تليفون / موبايل<input name=phone value="'+esc(c.phone||'')+'" dir=ltr></label>'
 +'<label>أرضي<input name=landline value="'+esc(c.landline||'')+'" dir=ltr></label>'
 +'<label>السجل التجاري<input name=cr value="'+esc(c.cr||'')+'" dir=ltr placeholder="اختياري"></label>'
 +'<label>البطاقة الضريبية<input name=tax value="'+esc(c.tax||'')+'" dir=ltr placeholder="اختياري"></label>'
 +'<label>جملة آخر الفاتورة<input name=footer value="'+esc(c.footer||'')+'"></label>'
 +'<div class=inl><label class=fl>رقم الفاتورة الجاي<input name=invno type=number min=1 value="'+(+c.invno||1)+'"></label>'
 +'<label class=fl>رقم الملف الجاي<input name=fileno type=number min=1 value="'+(+c.fileno||1)+'"></label></div>'
 +'<div class=fbtns><button class=add>حفظ البيانات</button></div></form>';

 h+='<h3>🩺 العيادات</h3><div class=panel>'
 +(s.clinics||[]).map(cl=>'<div class=invrow><span class=no>'+esc(cl.name)+'</span><span class=m><small>'+s.appts.filter(a=>+a.clinic===cl.id).length+' زيارة مسجلة</small></span>'
  +'<button class="x" onclick="clDel('+cl.id+')">✕</button></div>').join('')
 +'<form class=inl onsubmit="clAdd(event)"><input name=name placeholder="اسم العيادة الجديدة" required><button class=add>＋ أضف عيادة</button></form></div>';

 h+='<h3>👨‍⚕️ الدكاترة</h3><div class=panel>'
 +((s.doctors||[]).length?s.doctors.map(d=>'<div class=invrow><span class=no>'+esc(d.name)+'</span><span class=m><small>'+esc(clinicName(s,d.clinic)||'كل العيادات')+'</small></span>'
  +'<button class="x" onclick="docDel('+d.id+')">✕</button></div>').join(''):'<p class=hint>لا توجد دكاترة مسجلين — تقدر تسجلهم أو تسيبها فاضية.</p>')
 +'<form class=inl onsubmit="docAdd(event)"><input name=name placeholder="اسم الدكتور" required>'
 +'<select name=clinic><option value="">كل العيادات</option>'+s.clinics.map(cl=>'<option value="'+cl.id+'">'+esc(cl.name)+'</option>').join('')+'</select>'
 +'<button class=add>＋ أضف دكتور</button></form></div>';

 h+='<h3>💵 الخدمات والأسعار</h3><div class=panel><p class=hint>الخدمات هذه بتظهر كأزرار جوه الفاتورة. السعر والتصنيف ومركز التكلفة بيتظبطوا من هنا. بند تصنيفه «كشف» مربوط بعيادة هو اللي بيظهر كسعر الكشف في شاشة الحجز ويترحّل للفاتورة.</p>'
 +(()=>{const miss=(s.services||[]).filter(x=>!x.deleted&&!+x.cc);return miss.length?('<div class=warnbox>⚠ <b>'+miss.length+' خدمة بدون مركز تكلفة</b> — إيرادها بيروح «إيرادات أخرى» ومش هتظهر في أرباح الأقسام: '+miss.slice(0,6).map(x=>esc(x.name)).join(' · ')+(miss.length>6?' …':'')+' <button class="add sm" onclick="svcClassify()">تصنيف سريع</button></div>'):''})()
 +'<div class=fbtns style="margin-bottom:8px"><button class="add sm" onclick="go(\'svc-print\')">'+ICO.printer+' طباعة قائمة الأسعار</button></div>'
 +'<table class=ptbl><tr><th>الخدمة</th><th>التصنيف</th><th>العيادة</th><th>مركز التكلفة</th><th>السعر</th><th>ضريبة %</th><th>كود UHIA</th><th></th></tr>'
 +(s.services||[]).map(sv=>'<tr><td>'+esc(sv.name)+'</td>'
  +'<td><input list=svccats value="'+esc(sv.cat||'')+'" onchange="srvEdit('+sv.id+',\'cat\',this.value)" style="max-width:120px"></td>'
  +'<td><select onchange="srvEdit('+sv.id+',\'clinic\',this.value)" style="max-width:120px"><option value=0>كل العيادات</option>'
    +(s.clinics||[]).map(cl=>'<option value="'+cl.id+'"'+(+sv.clinic===+cl.id?' selected':'')+'>'+esc(cl.name)+'</option>').join('')+'</select></td>'
  +'<td><select onchange="srvEdit('+sv.id+',\'cc\',this.value)"><option value=0>—</option>'+(s.costCenters||[]).map(c=>'<option value="'+c.id+'"'+(+sv.cc===c.id?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></td>'
  +'<td><input type=number min=0 step=0.01 value="'+(+sv.price||0)+'" onchange="srvPrice('+sv.id+',this.value)" style="max-width:110px"></td>'
  +'<td><input type=number min=0 max=100 step=0.01 value="'+(sv.vat!=null&&sv.vat!==''?(+sv.vat):'')+'" placeholder="—" onchange="srvEdit('+sv.id+',\'vat\',this.value)" style="max-width:80px"></td>'
  +'<td><input value="'+esc(sv.uhia||'')+'" placeholder="كود الهيئة" dir=ltr onchange="srvEdit('+sv.id+',\'uhia\',this.value)" style="max-width:130px"></td>'
  +'<td><button class=x onclick="srvDel('+sv.id+')">✕</button></td></tr>').join('')+'</table>'
 +'<datalist id=svccats>'+dlOpts((s.services||[]).map(x=>x.cat).concat(['كشف','استشارة','عمليات','أشعة','تحاليل','إجراءات']))+'</datalist>'
 +'<form class=inl onsubmit="srvAdd(event)"><input name=name placeholder="خدمة جديدة" required>'
 +'<input name=cat list=svccats placeholder="التصنيف (عيادات/أشعة…)" style="max-width:150px">'
 +'<select name=clinic style="max-width:130px"><option value=0>كل العيادات</option>'+(s.clinics||[]).map(cl=>'<option value="'+cl.id+'">'+esc(cl.name)+'</option>').join('')+'</select>'
 +'<select name=cc><option value=0>مركز التكلفة</option>'+(s.costCenters||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</select>'
 +'<input name=price type=number min=0 step=0.01 placeholder="السعر" style="max-width:110px">'
 +'<input name=vat type=number min=0 max=100 step=0.01 placeholder="ضريبة %" style="max-width:90px"><button class=add>＋ أضف خدمة</button></form></div>';
 h+='<h3>🛏 أنواع الغرف وأسعارها</h3><div class=panel><p class=hint>التعريف والسعر هنا مرة واحدة: تحدد نوع السرير من شاشة الأسرّة، والفاتورة بتسحب سعر الليلة من نفس السعر ده. تعديل السعر بيسري على الليالي الجديدة، والليالي المسجلة قبل كده تفضل بسعرها.</p>'
 +'<table class=ptbl><tr><th>نوع الغرفة</th><th>سعر الليلة (ج)</th><th>أسرّة بالنوع ده</th><th></th></tr>'
 +roomTypes(s).map(t=>'<tr><td><b>'+esc(t.name)+'</b></td>'
   +'<td><input type=number min=0 step=0.01 value="'+(+t.price||0)+'" onchange="rtPrice('+t.id+',this.value)" style="max-width:110px"></td>'
   +'<td>'+((s.beds||[]).filter(b=>+b.rtype===+t.id).length)+'</td>'
   +'<td><button class=x onclick="roomTypeDel('+t.id+')">✕</button></td></tr>').join('')+'</table>'
 +'<form class=inl onsubmit="roomTypeAdd(event)"><input name=name placeholder="اسم النوع (عادية / فندقية …)" required style="max-width:200px">'
 +'<input name=price type=number min=0 step=0.01 placeholder="سعر الليلة" style="max-width:120px"><button class=add>＋ أضف نوع غرفة</button></form>'
 +'<div class=fbtns style="margin-top:8px"><button class="add sm grey" onclick="go(\'beds\')">🛏 شاشة الأسرّة وتحديد الأنواع</button></div>'
 +'</div>';


 h+='<h3>🏷 مراكز التكلفة</h3><div class=panel><p class=hint>مركز التكلفة بيقول الإيراد والمصروف جاي من فين: عيادات، داخلي، معمل، إدارة… منه بنطلع أرباح كل قسم لوحده.</p>'
 +'<table class=ptbl><tr><th>المركز</th><th>النوع</th><th></th></tr>'
 +(s.costCenters||[]).map(c=>'<tr><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.kind||'—')+'</td>'
  +'<td><button class=x onclick="ccDel('+c.id+')">✕</button></td></tr>').join('')+'</table>'
 +'<form class=inl onsubmit="ccAdd(event)"><input name=name placeholder="مركز تكلفة جديد" required>'
 +'<select name=kind><option>إيراد</option><option>خدمات</option><option>إدارة</option></select><button class=add>＋ أضف مركز</button></form></div>';

 h+='<h3>📂 بنود المصروفات</h3><div class=panel><p class=hint>كل مصروف بيتحسب على بند. البند «الثابت» بيتكرر كل شهر (إيجار، مرتبات، كهربا) والـ«متغير» بيتغير (مستلزمات، صيانة).</p>'
 +'<table class=ptbl><tr><th>البند</th><th>النوع</th><th></th></tr>'
 +(s.expCats||[]).map(c=>'<tr><td><b>'+esc(c.name)+'</b></td>'
  +'<td><button class="add sm '+(c.fixed?'':'grey')+'" onclick="expCatFixed('+c.id+')">'+(c.fixed?'ثابت':'متغير')+'</button></td>'
  +'<td><button class=x onclick="expCatDel('+c.id+')">✕</button></td></tr>').join('')+'</table>'
 +'<form class=inl onsubmit="expCatAdd(event)"><input name=name placeholder="بند جديد (مثال: غازات طبية)" required>'
 +'<label class=chk><input type=checkbox name=fixed> ثابت</label><button class=add>＋ أضف بند</button></form></div>';

 h+=VDeptBeds(s);
 h+=VBkup();
 h+=VApprPerm(s);
 h+='<h3>🎨 شكل البرنامج</h3>'+VLook();
 if(isAdmin())h+=VUsers();
 h+='<div class=panel style="margin-top:14px"><b>الإصدار <span dir=ltr>'+APP_VER+'</span></b>'
  +' <span class=hint>· بناء <span dir=ltr>'+APP_BUILD+'</span></span>'
  +' <button class="add sm grey" onclick="appReload()" style="margin-inline-start:8px">🔄 تحديث البرنامج</button>'
  +'<p class=hint style="margin:8px 0 0">هذا الرقم هو نفسه الموجود في الكود وفي ملف التثبيت و APK. لو الرقم الذي عندك أقدم من آخر إصدار، اضغط «تحديث البرنامج» أو نزّل النسخة الجديدة.</p></div>';
 h+=(window.cloudPanel?cloudPanel():'');
 return h}
window.cfgSave=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 for(const k of['name','address','phone','landline','cr','tax','footer'])s.cfg[k]=String(f[k]||'').trim();
 s.cfg.invno=Math.max(1,+f.invno||1);s.cfg.fileno=Math.max(1,+f.fileno||1);
 save(s);const b=document.getElementById('brand');if(b)b.textContent=s.cfg.name||'مستشفى النحاس التخصصي';toast('اتحفظ ✅');render()};
window.clAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return;
 s.clinics.push({id:nid(s,'clinics'),name});save(s);render();toast('اتضافت العيادة')};
window.clDel=async id=>{const s=store(),cl=s.clinics.find(x=>x.id===id);if(!cl)return;
 const used=s.appts.filter(a=>+a.clinic===id).length;
 if(!(await ask('العيادة "'+cl.name+'" ستُحذف من القائمة.'+(used?' الزيارات القديمة ('+used+') ستبقى كما هي.':''),'حذف العيادة؟','احذف')))return;
 AUD('del','عيادة',id,cl.name);softDel(s,'clinics',id);save(s);render()};
window.docAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return;
 s.doctors.push({id:nid(s,'doctors'),name,clinic:+f.clinic||0});save(s);render();toast('تمت الإضافة الدكتور')};
window.docDel=async id=>{const s=store(),d=s.doctors.find(x=>x.id===id);if(!d)return;
 if(!(await ask('الدكتور "'+d.name+'" سيُحذف من القائمة.','حذف؟','احذف')))return;
 softDel(s,'doctors',id);save(s);render()};
window.srvAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return;
 s.services.push({id:nid(s,'services'),name,price:r2(f.price),cat:String(f.cat||'').trim(),clinic:+f.clinic||0,cc:+f.cc||0,vat:(f.vat===''||f.vat==null)?'':Math.max(0,Math.min(100,+f.vat||0))});
 AUD('add','خدمة',0,name+' — '+num(r2(f.price)));save(s);render();toast('اتضافت الخدمة')};
window.srvPrice=(id,v)=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv)return;sv.price=+v||0;AUD('edit','خدمة',sv.id,'سعر '+sv.name+' = '+num(sv.price));save(s);toast('اتغير السعر')};
function vatPanel(s){const vc=vatCfg(s);
 return '<h3>🧾 ضريبة القيمة المضافة</h3><div class=panel>'
 +'<p class=hint>مقفولة افتراضيًا — لا توجد أي ضريبة بتتحسب على أي فاتورة وهي مقفولة. لو تم تسجيل المستشفى في الضريبة، افتحها وحدد النسبة، وستظهر كسطر في الفاتورة والتقارير. الفواتير القديمة لا تتأثر، ويمكن تحديد نسبة مختلفة لأي صنف أو خدمة.</p>'
 +'<form class=inl onsubmit="vatSave(event)">'
 +'<label class=fl><input type=checkbox name=on '+(vc.on?'checked':'')+'> الضريبة مفعّلة</label>'
 +'<label class=fl>النسبة %<input name=rate type=number min=0 max=100 step=0.01 value="'+vc.rate+'" style="max-width:110px"></label>'
 +'<button class=add>حفظ إعداد الضريبة</button></form></div>'}
window.vatSave=e=>{e.preventDefault();if(!isAdmin())return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target)),s=store();
 s.cfg.vat={on:!!f.on,rate:Math.max(0,Math.min(100,+f.rate||0))};
 AUD('edit','إعداد الضريبة',0,(s.cfg.vat.on?'مفعّلة ':'مقفولة ')+s.cfg.vat.rate+'%');
 save(s);render();toast(s.cfg.vat.on?'الضريبة اتفعلت':'الضريبة مقفولة')};
window.srvEdit=(id,k,v)=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv)return;
 sv[k]=(k==='cc'||k==='vat'||k==='clinic'||k==='doc')?(String(v)===''?null:(+v||0)):String(v||'').trim();AUD('edit','خدمة',sv.id,sv.name+' — '+k+' = '+String(sv[k]));save(s);toast('اتحفظ')};
window.srvDel=async id=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv)return;
 if(!(await ask('الخدمة "'+sv.name+'" ستُحذف من أزرار الفاتورة. الفواتير القديمة لن تتأثر.','حذف الخدمة؟','احذف')))return;
 softDel(s,'services',id);save(s);render()};
window.ccAdd=e=>{e.preventDefault();if(!isAdmin())return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target)),s=store(),name=String(f.name||'').trim();if(!name)return;
 if((s.costCenters||[]).some(c=>c.name===name))return warn('المركز موجود بالفعل','مكرر');
 s.costCenters.push({id:nid(s,'costCenters'),name,kind:String(f.kind||'إيراد')});
 AUD('add','مركز تكلفة',0,name);save(s);render();toast('تمت الإضافة مركز التكلفة')};
window.ccDel=async id=>{if(!isAdmin())return toast('غير مسموح');
 const s=store(),c=(s.costCenters||[]).find(x=>x.id===id);if(!c)return;
 const used=(s.expenses||[]).filter(e=>+e.cc===id).length+(s.services||[]).filter(x=>+x.cc===id).length;
 if(!(await ask('المركز "'+c.name+'" سيُحذف من القائمة'+(used?' — يوجد '+used+' عنصر مسجل عليه وسيبقى كما هو':'')+'.','حذف مركز التكلفة؟','احذف')))return;
 AUD('del','مركز تكلفة',id,c.name);softDel(s,'costCenters',id);save(s);render()};
window.expCatAdd=e=>{e.preventDefault();if(!isAdmin())return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(e.target)),s=store(),name=String(f.name||'').trim();if(!name)return;
 if((s.expCats||[]).some(c=>c.name===name))return warn('البند موجود بالفعل','مكرر');
 s.expCats.push({id:nid(s,'expCats'),name,fixed:!!f.fixed});
 AUD('add','بند مصروف',0,name);save(s);render();toast('تمت الإضافة البند')};
window.expCatFixed=id=>{if(!isAdmin())return toast('غير مسموح');
 const s=store(),c=(s.expCats||[]).find(x=>x.id===id);if(!c)return;
 c.fixed=!c.fixed;AUD('edit','بند مصروف',id,c.name+(c.fixed?' — ثابت':' — متغير'));save(s);render();toast(c.fixed?'بقى ثابت':'بقى متغير')};
window.expCatDel=async id=>{if(!isAdmin())return toast('غير مسموح');
 const s=store(),c=(s.expCats||[]).find(x=>x.id===id);if(!c)return;
 const used=(s.expenses||[]).filter(e=>+e.cat===id).length;
 if(!(await ask('البند "'+c.name+'" سيُحذف من القائمة'+(used?' — يوجد '+used+' مصروف مسجل عليه وسيبقى كما هو':'')+'.','حذف البند؟','احذف')))return;
 AUD('del','بند مصروف',id,c.name);softDel(s,'expCats',id);save(s);render()};

/* قائمة الأسعار — طباعة A4 */
function VPriceList(){const s=store();
 const svs=(s.services||[]).slice().sort((a,b)=>String(a.cat||'').localeCompare(String(b.cat||''),'ar')||String(a.name).localeCompare(String(b.name),'ar'));
 const cats=[...new Set(svs.map(x=>x.cat||'خدمات'))];
 const _rts=roomTypes(s);
 const _rtBlock=_rts.length?('<div class=doc-sub style="margin:12px 0 6px">أنواع الغرف (الإقامة)</div>'
  +PRINT.tbl([{t:'نوع الغرفة',w:'52%'},{t:'عدد الأسرّة',w:'24%'},{t:'سعر الليلة (ج)'}],
    _rts.map(t=>[t.name,String((s.beds||[]).filter(b=>+b.rtype===+t.id).length),{html:'<b>'+num(t.price)+'</b>'}]))):'';
 const body=cats.map(c=>{
   const rows=svs.filter(x=>(x.cat||'خدمات')===c).map(x=>[x.name,ccName(s,x.cc)||'—',{html:'<b>'+num(x.price)+'</b>'}]);
   return '<div class=doc-sub style="margin:12px 0 6px">'+esc(c)+'</div>'
    +PRINT.tbl([{t:'الخدمة',w:'52%'},{t:'مركز التكلفة',w:'26%'},{t:'السعر (ج)'}],rows)}).join('');
 return '<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
 +PRINT.doc({title:'قائمة أسعار الخدمات',sub:'سارية من '+fdate(TODAY()),
   meta:['عدد الخدمات : '+svs.length,'عدد التصنيفات : '+cats.length,'أنواع الغرف : '+_rts.length],
   body:(body+_rtBlock)||'<p class=hint>لا توجد خدمات مسجلة.</p>',
   note:'الأسعار هذه بتتطبق على الفواتير الجديدة. أي تغيير في السعر بيسري من تاريخه.',
   signs:['مدير الحسابات','مدير المستشفى']})
 +PRINT.bar('settings')}

/* تقرير المصروفات حسب البند ومركز التكلفة */
function VRepExp(){const s=store(),m=repMonth;
 const ex=(s.expenses||[]).filter(e=>monthOf(e.date)===m);
 const byCat={},byCC={};let fix=0,vr=0;
 ex.forEach(e=>{const amt=+e.amt||0;
  const ck=e.cat?expCatName(s,e.cat):'غير مصنف';byCat[ck]=r2((byCat[ck]||0)+amt);
  const kk=e.cc?ccName(s,e.cc):'غير محدد';byCC[kk]=r2((byCC[kk]||0)+amt);
  const c=expCat(s,e.cat);if(c&&c.fixed)fix=r2(fix+amt);else vr=r2(vr+amt)});
 const tot=r2(fix+vr);
 const tblOf=(obj,title)=>{const ks=Object.keys(obj);
  if(!ks.length)return '<p class=hint>لا توجد مصروفات الشهر ده.</p>';
  const rows=ks.sort((a,b)=>obj[b]-obj[a]).map(k=>[k,{html:num(obj[k])},{html:(tot?((obj[k]/tot*100).toFixed(1)):'0.0')+'%'}]);
  rows.push([{html:'<b>الإجمالي</b>'},{html:'<b>'+num(tot)+'</b>'},'100%']);
  return '<div class=doc-sub style="margin:12px 0 6px">'+esc(title)+'</div>'
   +PRINT.tbl([{t:'البيان',w:'56%'},{t:'المبلغ (ج)',w:'24%'},{t:'النسبة',w:'20%'}],rows)};
 return '<div class=crumb><a href="#" onclick="go(\'reports\');return false">← التقارير</a></div>'
 +PRINT.doc({title:'تقرير المصروفات',sub:mname(m),
   meta:['عدد المصروفات : '+ex.length,'ثابت : '+num(fix)+' ج','متغير : '+num(vr)+' ج'],
   body:tblOf(byCat,'حسب البند')+tblOf(byCC,'حسب مركز التكلفة'),
   totals:[{k:'إجمالي المصروفات',v:tot,grand:true}],
   note:'المصروفات الأوتوماتيك (مرتبات، مشتريات، سداد موردين) بتدخل على بند «مرتبات وأجور» أو «مستلزمات طبية» حسب مصدرها.'})
 +PRINT.bar('reports')}

/* ===== المظهر ===== */
function VLook(){const u=uiGet();
 return '<div class=lookwrap><div class=look><div>'
 +'<div class=lookcard><h4>الخط</h4>'
 +'<div class=lookrow><label>نوع الخط</label><select onchange="uiSet(\'font\',this.value)">'
  +Object.entries(FONTS).map(([k,v])=>'<option value="'+k+'" '+(u.font===k?'selected':'')+'>'+v.label+'</option>').join('')+'</select></div>'
 +'<div class=lookrow><label>حجم الخط</label><input type=range min=85 max=130 step=5 value="'+(+u.size||100)+'" oninput="uiSize(this.value)"><b id=fslbl style="min-width:48px;text-align:center">'+(+u.size||100)+'%</b></div>'
 +'</div>'
 +'<div class=lookcard><h4>الألوان</h4><div class=swatches>'
  +Object.entries(THEMES).map(([k,v])=>'<button class="sw '+(u.theme===k?'on':'')+'" onclick="uiSet(\'theme\',\''+k+'\')" title="'+v.label+'"><span class=dot style="background:linear-gradient(135deg,'+v.brand+','+v.brand2+')"><u></u><i style="background:'+v.accent+'"></i></span><em>'+v.label+'</em></button>').join('')
  +'</div>'
 +'<div class=lookrow style="margin-top:16px"><label>الوضع</label><label class=switch><input type=checkbox '+(u.dark?'checked':'')+' onchange="uiSet(\'dark\',this.checked)"><span>'+(u.dark?'داكن':'فاتح')+'</span></label></div>'
 +'</div>'
 +'<div class=lookcard><h4>العرض</h4>'
 +'<div class=lookrow><label>الكثافة</label><div class=seg>'
  +'<button class="'+(u.density!=='dense'?'on':'')+'" onclick="uiSet(\'density\',\'comfort\')">مريح</button>'
  +'<button class="'+(u.density==='dense'?'on':'')+'" onclick="uiSet(\'density\',\'dense\')">مضغوط</button></div></div>'
 +'<div class=lookrow><label></label><button class="add grey sm" onclick="uiReset()">رجّع الشكل الافتراضي</button></div>'
 +'</div></div></div></div>';
h+='<h3>🧮 إعدادات الحسابات</h3><div class=panel><p class=hint>الإعدادات هذه بتتحكم في حساب التكلفة والأرباح — بتتغيّر في أي وقت بدون إعادة إدخال أي بيانات.</p>'
 +'<form class=fcard onsubmit="accCfgSave(event)">'
 +'<label>بداية حساب التكلفة من تاريخ<input name=basisFrom type=date value="'+esc(a.basisFrom||'')+'"></label>'
 +'<label>نسبة الدكتور تعتبر تكلفة<select name=doctorCost><option value=0 '+(a.doctorCost?'':'selected')+'>لأ</option><option value=1 '+(a.doctorCost?'selected':'')+'>أيوه</option></select></label>'
 +'<label>تقييم المخزون<select name=valMethod><option value=last '+(a.valMethod==='last'?'selected':'')+'>آخر سعر شراء</option><option value=avg '+(a.valMethod==='avg'?'selected':'')+'>متوسط مرجّح</option></select></label>'
 +'<label>خصم الغياب<select name=absPolicy><option value=day '+(a.absPolicy==='day'?'selected':'')+'>يوم بيوم</option><option value=none '+(a.absPolicy==='none'?'selected':'')+'>لا توجد خصم</option></select></label>'
 +'<div class=fbtns><button class=add>حفظ إعدادات الحسابات</button><button type=button class="add grey" onclick="go(\'accounts\')">فتح شاشة الحسابات</button></div></form></div>';
 return h}
window.appReload=async()=>{try{if('caches' in window){const ks=await caches.keys();for(const k of ks)await caches.delete(k)}}catch(e){}
 const u=new URL(location.href);u.searchParams.set('v',Date.now());location.replace(u.toString())};
window.uiSet=(k,v)=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{[k]:v});save(s);applyUI(s.cfg.ui);render()};
window.uiSize=v=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{size:+v});applyUI(s.cfg.ui);
 const l=document.getElementById('fslbl');if(l)l.textContent=v+'%';
 clearTimeout(window._uit);window._uit=setTimeout(()=>save(s),500)};
window.uiReset=()=>{const s=store();s.cfg.ui=Object.assign({},UI_DEF);save(s);applyUI(s.cfg.ui);render();toast('رجعت الشكل الافتراضي')};

/* ============================================================
   الأساس ٢: الحسابات والأرباح (0.6.6)
   دليل حسابات + قيود أوتوماتيك من كل العمليات + تقارير مالية A4
   القاعدة: كل قيد بيتولد من مصدره (src) — لا توجد قيد مكرر ولا يدوي مكرر
   ============================================================ */
function ACC_SEED(){return[
 {id:1,code:'1100',name:'الخزينة',type:'asset',nature:'مدين'},
 {id:2,code:'1110',name:'البنك',type:'asset',nature:'مدين'},
 {id:3,code:'1200',name:'مدينون مرضى',type:'asset',nature:'مدين'},
 {id:4,code:'1210',name:'مدينون شركات وتأمين',type:'asset',nature:'مدين'},
 {id:5,code:'1300',name:'المخزون (مستلزمات وأدوية)',type:'asset',nature:'مدين'},
 {id:6,code:'1400',name:'سلف موظفين',type:'asset',nature:'مدين'},
 {id:7,code:'2100',name:'موردون',type:'liability',nature:'دائن'},
 {id:8,code:'2200',name:'مستحق مرتبات',type:'liability',nature:'دائن'},
 {id:9,code:'2300',name:'مستحقات أخرى',type:'liability',nature:'دائن'},
 {id:10,code:'3100',name:'رأس المال',type:'equity',nature:'دائن'},
 {id:11,code:'3200',name:'أرباح محتجزة',type:'equity',nature:'دائن'},
 {id:12,code:'4100',name:'إيراد العيادات',type:'revenue',nature:'دائن'},
 {id:13,code:'4110',name:'إيراد الداخلي والعناية',type:'revenue',nature:'دائن'},
 {id:14,code:'4120',name:'إيراد العمليات',type:'revenue',nature:'دائن'},
 {id:15,code:'4130',name:'إيراد الطوارئ',type:'revenue',nature:'دائن'},
 {id:16,code:'4140',name:'إيراد المعمل',type:'revenue',nature:'دائن'},
 {id:17,code:'4150',name:'إيراد الأشعة',type:'revenue',nature:'دائن'},
 {id:18,code:'4160',name:'إيراد الصيدلية',type:'revenue',nature:'دائن'},
 {id:19,code:'4190',name:'إيرادات أخرى',type:'revenue',nature:'دائن'},
 {id:20,code:'5100',name:'مرتبات وأجور',type:'expense',nature:'مدين'},
 {id:21,code:'5200',name:'مستلزمات وأدوية (تكلفة)',type:'expense',nature:'مدين'},
 {id:22,code:'5300',name:'كهرباء ومياه',type:'expense',nature:'مدين'},
 {id:23,code:'5310',name:'إيجار',type:'expense',nature:'مدين'},
 {id:24,code:'5320',name:'صيانة',type:'expense',nature:'مدين'},
 {id:25,code:'5330',name:'نقل وانتقالات',type:'expense',nature:'مدين'},
 {id:26,code:'5340',name:'مصاريف إدارية',type:'expense',nature:'مدين'},
 {id:27,code:'5390',name:'مصاريف أخرى',type:'expense',nature:'مدين'},
 {id:28,code:'2210',name:'ضريبة القيمة المضافة مستحقة',type:'liability',nature:'دائن'},
 {id:29,code:'5350',name:'خصومات شركات وتأمين',type:'expense',nature:'مدين'},
 {id:30,code:'1500',name:'مجمع إهلاك الأصول',type:'asset',nature:'دائن'},
 {id:31,code:'5400',name:'مصروف الإهلاك',type:'expense',nature:'مدين'},
 {id:32,code:'4170',name:'إيراد عضويات وعقود',type:'revenue',nature:'دائن'}]}
const ACCC={cash:'1100',bank:'1110',patAr:'1200',compAr:'1210',stock:'1300',advEmp:'1400',
 supAp:'2100',payAp:'2200',otherAp:'2300',capital:'3100',re:'3200',sal:'5100',mat:'5200'};
const accByCode=(s,c)=>(s.accounts||[]).find(a=>String(a.code)===String(c))||null;
const accIdOf=(s,c)=>{const a=accByCode(s,c);return a?a.id:0};
/* 0.36.5: إنشاء حساب تلقائيًا لو غير موجود (ضريبة، أرصدة افتتاحية) */
const NH_ACCWARN={};
const NHLEDGER_BAD=[];
function ensureAcc(s,code,name,type,nature){
 s.accounts=s.accounts||[];
 const want=String(name||'').trim();
 const newId=()=>(s.accounts.reduce((m,a)=>Math.max(m,+a.id||0),0))+1;
 /* 0.36.26: الاسم المكرر على كود تاني ممنوع — بنرجّع الحساب الموجود بدل ما نعمل توأم */
 const byNameFirst=(s.accounts||[]).find(a=>String(a.name||'').trim()===want);
 if(byNameFirst){
  if(String(byNameFirst.code)!==String(code))NH_ACCWARN['dupname:'+want]=String(byNameFirst.code);
  return byNameFirst.id}
 const byCode=accByCode(s,code);
 if(byCode){
  /* 0.36.25: الكود لوحده مش كفاية — لازم الاسم يطابق كمان */
  if(String(byCode.name||'').trim()===want)return byCode.id;
  const byName2=(s.accounts||[]).find(a=>String(a.name||'').trim()===want);
  if(byName2)return byName2.id;
  const base=String(code).replace(/\D/g,'');
  let free='';
  for(let i=1;i<100&&!free;i++){
   const cand=(base.length===4)?base.slice(0,2)+String(+base.slice(2)+i).padStart(2,'0'):String((+base||0)+i);
   if(!(s.accounts||[]).some(a=>String(a.code)===cand))free=cand}
  if(!free)throw new Error('مش لاقي كود حساب فاضي لـ«'+want+'» — الكود '+code+' مستخدم لحساب تاني');
  const id=newId();
  s.accounts.push({id,code:free,name:want,type:type||'expense',nature:nature||'مدين'});
  return id}
 const id=newId();
 s.accounts.push({id,code:String(code),name:want,type:type||'expense',nature:nature||'مدين'});return id}
const accNm=(s,id)=>{const a=(s.accounts||[]).find(x=>x.id===+id);return a?a.name:''};
const accCodeOf=(s,id)=>{const a=(s.accounts||[]).find(x=>x.id===+id);return a?a.code:''};
const accTypeOf=(s,id)=>{const a=(s.accounts||[]).find(x=>x.id===+id);return a?a.type:''};
const REV_BY_CC={'العيادات':'4100','القسم الداخلي':'4110','العناية المركزة':'4110','غرفة العمليات':'4120',
 'الطوارئ':'4130','المعمل':'4140','الأشعة':'4150','الصيدلية':'4160'};
function revCode(s,cc){return REV_BY_CC[ccName(s,cc)]||'4190'}
/* 0.36.53: خدمة بدون مركز تكلفة تتعرّف من تصنيفها بدل ما كل الإيراد يروح «إيرادات أخرى» */
const REV_BY_CAT={'كشف':'4100','استشارة':'4100','عيادات':'4100','عملية':'4120','عمليات':'4120','أشعة':'4150','تحاليل':'4140','معمل':'4140','صيدلية':'4160','داخلي':'4110','طوارئ':'4130'};
function svcRevCode(s,sv){if(!sv)return revCode(s,0);
 if(+sv.cc)return revCode(s,+sv.cc);
 const c=String(sv.cat||'').trim();
 if(c&&REV_BY_CAT[c])return REV_BY_CAT[c];
 for(const k in REV_BY_CAT){if(c&&(c.indexOf(k)>=0||k.indexOf(c)>=0))return REV_BY_CAT[k]}
 return revCode(s,0)}
const EXP_BY_CAT={'مرتبات وأجور':'5100','مستلزمات طبية':'5200','أدوية':'5200','كهرباء ومياه':'5300',
 'إيجار':'5310','صيانة':'5320','نقل وانتقالات':'5330','مصاريف إدارية':'5340'};
function expCode(s,cat){return EXP_BY_CAT[expCatName(s,cat)]||'5390'}
function accCfg(s){const a=(s.cfg&&s.cfg.acc)||{};
 return {basisFrom:a.basisFrom||'',doctorCost:!!a.doctorCost,valMethod:(a.valMethod||stockValMethod(s)),absPolicy:a.absPolicy||'day'}}

/* ---------- مساعدات الطباعة والحسابات ---------- */
function prevMonth(m){const y=+String(m).slice(0,4),mo=+String(m).slice(5,7);
 return (mo===1?String(y-1)+'-12':String(y)+'-'+String(mo-1).padStart(2,'0'))}
function accPrint(html,title){
 const w=window.open('','_blank');if(!w)return toast('المتصفح منع فتح نافذة الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title'+'>'+title+'</title><link rel=stylesheet href="style.css"></head><body>'+html+'\n<script>window.onload=function(){window.print()}<\/script></body></html>');
 try{w.document.close()}catch(e){}}

/* ---------- محرك القيود ---------- */
function ledger(s){
 const E=[];
 /* 0.36.29: القيد غير المتوازن ممنوع يتسقط بصمت — بيتسجل في سجل الأخطاء ويظهر للمستخدم */
 const bad=[];
 const push=(date,desc,src,lines)=>{
  const L=(lines||[]).map(l=>({acc:+l.acc||0,dr:r2(+l.dr||0),cr:r2(+l.cr||0),cc:+l.cc||0})).filter(l=>l.acc&&(l.dr||l.cr));
  if(L.length<2){bad.push({src:String(src||''),desc:String(desc||''),why:'القيد أقل من سطرين أو فيه حساب غير معروف'});return}
  const dr=r2(L.reduce((t,l)=>t+l.dr,0)),cr=r2(L.reduce((t,l)=>t+l.cr,0));
  if(Math.abs(r2(dr-cr))>0.01){bad.push({src:String(src||''),desc:String(desc||''),why:'مدين '+num(dr)+' ≠ دائن '+num(cr)});return}
  E.push({date:String(date||''),desc:desc||'',src:src||'',dr,cr,lines:L})};
 const _fin=()=>{try{NHLEDGER_BAD.length=0;bad.forEach(x=>NHLEDGER_BAD.push(x))}catch(e){};return E};
 const C=c=>accIdOf(s,c);
 const cash=C(ACCC.cash),patAr=C(ACCC.patAr),compAr=C(ACCC.compAr),advEmp=C(ACCC.advEmp),
  supAp=C(ACCC.supAp),payAp=C(ACCC.payAp),sal=C(ACCC.sal);
 /* ٠) الأرصدة الافتتاحية للخزينة والبنوك: مدين خزينة/بنك مقابل دائن رأس المال */
 (s.banks||[]).filter(b=>b.active!==0&&(+b.opening||0)>0).forEach(b=>{
  const acc=(b.kind==='bank')?C(ACCC.bank):C(ACCC.cash);
  push((s.cfg&&s.cfg.openDate)||'2026-01-01','رصيد بداية التشغيل — '+(b.name||''),'bankopen:'+b.id,
   [{acc:acc,dr:+b.opening||0},{acc:C(ACCC.capital),cr:+b.opening||0}])});
 /* ١) الفواتير: خزينة/مدينون مقابل إيراد موزّع على مراكز التكلفة */
 (s.invoices||[]).forEach(v=>{
  const tot=invTotal(v);if(!(tot>0))return;
  const paid=r2(+v.paid||0);
  /* 0.36.44: تحصيل أكبر من إجمالي الفاتورة مايكسرش القيد — الزيادة بتروح رصيد دائن للمريض */
  const overpay=paid>tot+0.001?r2(paid-tot):0;
  const comp=r2(+v.compShare||0),retu=r2(+v.retUse||0),ar=r2(tot-r2(Math.min(paid,tot))-comp-retu);
  const L=[];
  if(paid>0)L.push({acc:cash,dr:paid});
  if(comp>0)L.push({acc:compAr,dr:comp});
  if(ar>0)L.push({acc:patAr,dr:ar});
  if(retu>0)L.push({acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),dr:retu});
  const grp={};let sub=0;
  (v.items||[]).forEach(it=>{const amt=r2((+it.price||0)*(+it.qty||0));if(!(amt>0))return;
   const sv=(s.services||[]).find(x=>x.name===it.name);
   const code=it.code||svcRevCode(s,sv); /* 0.36.5: كود الإيراد محفوظ مع الفاتورة — تعديل/حذف خدمة ما يغيّرش أرقام الشهور القديمة */
   grp[code]=r2((grp[code]||0)+amt);sub=r2(sub+amt)});
  const vatAmt=r2(+v.vat||0);
  const revTot=r2(tot-vatAmt);
  const codes=Object.keys(grp);
  if(!codes.length)L.push({acc:C(revCode(s,0)),cr:revTot});
  else{const scale=sub>0?revTot/sub:0;let done=0;
   codes.forEach((code,i)=>{const amt=i===codes.length-1?r2(revTot-done):r2(grp[code]*scale);
    done=r2(done+amt);if(amt>0)L.push({acc:C(code),cr:amt})})}
  /* 0.36.5: الضريبة تروح حساب مستحق (التزام) بدل ما تتحسب إيراد */
  if(vatAmt>0){const vatAcc=accByCode(s,'2210');L.push({acc:vatAcc?vatAcc.id:C(ACCC.otherAp),cr:vatAmt});}
  if(overpay>0)L.push({acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),cr:overpay});
  const p=pat(s,v.patient);
  push(v.date,'فاتورة '+(v.no||v.id)+(p?' — '+p.name:''),'inv:'+v.id,L)});
 /* ١.ب) تحصيلات العضويات: إيراد مقدّم (التزام) — والاعتراف الشهري تحت */
 (s.pays||[]).forEach(py=>{if(py.kind!=='contract'||!(+py.amt>0))return;
  if(py.transfer)return; /* 0.36.56: تحويل داخلي بين اشتراكين — مش نقدية ومش قيد جديد */
  const unearned=ensureAcc(s,'2106','إيرادات مقدمة — اشتراكات','liability','دائن');
  push(py.date,'اشتراك مقدّم'+(py.ct?' — '+((s.subs||[]).find(x=>+x.id===+py.ct)||{}).name||'':''),'ctpay:'+py.id,
   [{acc:cash,dr:+py.amt},{acc:unearned,cr:+py.amt}])});
 /* ١.ج) الاعتراف الشهري التلقائي: حصة كل شهر من الاشتراك تتحول إيراد */
 (s.pays||[]).filter(py=>py.kind==='contract'&&(+py.amt>0)).forEach(py=>{
  const sub=(s.subs||[]).find(x=>+x.id===+py.ct)||null;
  const ty=sub?ctType(s,sub.type):null;
  const months=Math.max(1,+((ty&&ty.months)||0)||12);
  const amt=r2(+py.amt||0);if(!(amt>0))return;
  const start=String((sub&&sub.start)||py.date||TODAY()).slice(0,10);
  const per=r2(amt/months);
  const sd=new Date(start);if(isNaN(sd))return;
  const now=new Date();now.setHours(23,59,59,999);
  let done=0;
  for(let i=0;i<months;i++){
   const d=new Date(sd.getFullYear(),sd.getMonth()+i+1,0); /* آخر يوم في الشهر المستحق */
   if(d>now)break;
   /* 0.36.56: بعد الترقية الاعتراف القديم بيقف عند تاريخ الترقية */
   if(py.cutAt&&d>new Date(String(py.cutAt)+'T00:00:00'))break;
   const isLast=(i===months-1);
   const val=isLast?r2(amt-done):per;done=r2(done+val);
   if(!(val>0))continue;
   const dd=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
   push(dd,'اعتراف شهري — اشتراك '+(sub?sub.no||sub.name:''),'ctrec:'+py.id+':'+i,
    [{acc:ensureAcc(s,'2106','إيرادات مقدمة — اشتراكات','liability','دائن'),dr:val},
     {acc:C('4170'),cr:val}])}});
 /* ١.ج) العهد النثرية: تغذية (خزينة → عهدة) ومصروف (عهدة → مصروفات نثرية) */
 (s.pettyTx||[]).forEach(tx=>{if(tx.canceled)return;
  const amt=r2(+tx.amt||0);if(!amt)return;
  const pAcc=ensureAcc(s,'1150','عهد نثرية','asset','مدين');
  const eAcc=ensureAcc(s,'5345','مصروفات نثرية','expense','مدين');
  const pname=((s.petty||[]).find(p=>+p.id===+tx.pot)||{}).name||'عهدة';
  if(tx.kind==='feed')push(tx.date,'تغذية عهدة نثرية — '+pname,'ptyfeed:'+tx.id,[{acc:pAcc,dr:amt},{acc:cash,cr:amt}]);
  else if(tx.kind==='expense')push(tx.date,'مصروف نثري — '+(tx.cat||'')+' — '+pname,'pty:'+tx.id,[{acc:eAcc,dr:amt},{acc:pAcc,cr:amt}]);
  else if(tx.kind==='adjust'&&amt>0)push(tx.date,'زيادة تسوية عهدة — '+pname,'ptyadj:'+tx.id,[{acc:pAcc,dr:amt},{acc:ensureAcc(s,'2300','مستحقات أخرى','liability','دائن'),cr:amt}]);
  else if(tx.kind==='adjust'&&amt<0)push(tx.date,'عجز تسوية عهدة — '+pname,'ptyadj:'+tx.id,[{acc:eAcc,dr:r2(-amt)},{acc:pAcc,cr:r2(-amt)}])});
 /* ٢) تحصيل المرضى */
 (s.pays||[]).forEach(py=>{if(!(+py.amt>0)||py.kind==='contract')return;
  /* 0.36.44: التحصيل مقسوم — الجزء اللي جوّه الفاتورة يقفل مدينون، والزيادة دفعة مقدمة (التزام) */
  const _inv=(s.invoices||[]).find(x=>+x.id===+py.invoice);
  const _tot=_inv?r2(invTotal(_inv)):0;
  const _paidBefore=r2((s.pays||[]).filter(q=>+q.invoice===+py.invoice&&(+q.id<+py.id)).reduce((t,q)=>t+(+q.amt||0),0))+(+((_inv||{}).paid)||0);
  const _room=r2(Math.max(0,_tot-_paidBefore));
  const _inPart=r2(Math.min(+py.amt||0,_room)),_exPart=r2((+py.amt||0)-_inPart);
  const _L=[{acc:cash,dr:+py.amt}];
  if(_inPart>0)_L.push({acc:patAr,cr:_inPart});
  if(_exPart>0)_L.push({acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),cr:_exPart});
  push(py.date,'تحصيل فاتورة','pay:'+py.id,_L)});
 /* ٢.ب) مرتجعات: تخفيض الإيراد مقابل تخفيض مدينون المرضى (أو رصيد للمريض) */
 (s.returns||[]).forEach(r=>{const amt=r2(+r.amt||0);if(!(amt>0))return;
  const v=invById(s,r.inv);const fname=((r.items||[])[0]||{}).name;
  const sv=(s.services||[]).find(x=>x.name===fname);const code=svcRevCode(s,sv);
  /* 0.36.83: رصيد المرتجع التزام على المستشفى (2105) مش مدينون سالب — والرد النقدي بيقفله */
  push(r.date,'مرتجع فاتورة '+(v?(v.no||v.id):'—')+(r.patient?' — '+((pat(s,r.patient)||{}).name||''):''),'ret:'+r.id,
   [{acc:C(code),dr:amt},{acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),cr:amt}])});
 /* ٢.ج) تكلفة صرف المخزون: كل صرف بيتحمل كمصروف بسعر الشراء (استلام المشتريات محسوب في قيد أمر الشراء) */
 const stockAcc=C(ACCC.stock),matAcc=C(ACCC.mat);
 (s.moves||[]).forEach(m=>{const q=+m.qty||0;if(!(q>0))return;
  const nt=String(m.note||'');
  if(m.transfer)return; /* 0.36.20: التحويل بين الأماكن مش تكلفة */
  if(nt.indexOf('استلام أمر شراء')>=0||nt.indexOf('إلغاء استلام')>=0)return;
  const it=(s.items||[]).find(x=>x.id===+m.item);if(!it)return;
  /* 0.36.10: تقييم الصرف بمتوسط التكلفة المرجّح لما يكون هو المختار في الإعدادات */
  const unit=(m.type==='out'&&stockValMethod(s)==='avg')?stockUnitCost(s,m.item):(m.cost!=null?+m.cost:(+it.buy||0));
  const cost=r2(unit*q);if(!(cost>0))return;
  if(m.rev)return; /* 0.36.83: حركة عكس إلغاء استلام — مش استهلاك، والقيود بتتشال من سجل الاستلام نفسه */
  if(m.type==='out')push(m.date,'تكلفة صرف مخزون — '+(it.name||''),'mv:'+m.id,[{acc:matAcc,dr:cost},{acc:stockAcc,cr:cost}]);
  else if(m.type==='in'){
   if(/افتتاح/.test(String(m.note||'')))push(m.date,'رصيد بداية التشغيل مخزون — '+(it.name||''),'mv:'+m.id,[{acc:stockAcc,dr:cost},{acc:C(ACCC.capital),cr:cost}]);
   else push(m.date,'إرجاع للمخزون — '+(it.name||''),'mv:'+m.id,[{acc:stockAcc,dr:cost},{acc:matAcc,cr:cost}])}});
 /* ٢.د) فروق جرد الخزنة: عجز مصروف / زيادة إيراد */
 (s.closings||[]).forEach(cl=>{const d=r2(+cl.cashDiff||0);if(!d)return;
  const _otherExp=C('5390'),_otherAp=C(ACCC.otherAp);
  /* 0.36.8: الزيادة في الخزنة فرق غير مفسّر (التزام) — لا تُسجَّل إيرادًا أبدًا */
  if(d<0)push(cl.date,'عجز خزنة يوم '+fdate(cl.date),'close:'+cl.id,[{acc:_otherExp,dr:r2(-d)},{acc:cash,cr:r2(-d)}]);
  else push(cl.date,'زيادة خزنة غير مفسّرة يوم '+fdate(cl.date),'close:'+cl.id,[{acc:cash,dr:d},{acc:_otherAp,cr:d}])});
 /* ٢.هـ) رد نقدي لمرتجع: بيقلل رصيد المريض وبيطلع من الخزنة */
 /* 0.36.84: دفعات مقدمة — استلام (خزينة/بنك مقابل التزام) واستخدام (التزام مقابل مدينون المرضى) */
 (s.prepays||[]).forEach(pp=>{const amt=r2(+pp.amt||0);if(!(amt>0)||pp.canceled)return;
  const acc=(String(pp.method||'cash')==='bank')?C(ACCC.bank):cash;
  push(pp.date,'دفعة مقدمة — '+((pat(s,pp.patient)||{}).name||''),'pp:'+pp.id,
   [{acc:acc,dr:amt},{acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),cr:amt}]);
  (pp.uses||[]).forEach((u,i)=>{const ua=r2(+u.amt||0);if(!(ua>0)||u.noled)return;
   push(u.date||pp.date,'استخدام دفعة مقدمة — '+((pat(s,pp.patient)||{}).name||''),'ppu:'+pp.id+':'+i,
    [{acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),dr:ua},{acc:patAr,cr:ua}])})});
 (s.refunds||[]).forEach(rf=>{const amt=r2(+rf.amt||0);if(!(amt>0))return;
  /* 0.36.44: الرد النقدي بيقفل «دفعات مقدمة من المرضى» مش مدينون الفواتير */
  push(rf.date,'رد نقدي مرتجع','rf:'+rf.id,[{acc:ensureAcc(s,'2105','دفعات مقدمة من المرضى','liability','دائن'),dr:amt},{acc:cash,cr:amt}])});
 /* ٣) تحصيل الشركات والتأمين */
 (s.compPays||[]).forEach(cp=>{if(!(+cp.amt>0))return;
  push(cp.date,'تحصيل من شركة/تأمين','cpay:'+cp.id,[{acc:cash,dr:+cp.amt},{acc:compAr,cr:+cp.amt}])});
 /* ٣.ب) خصم الجهة في المطالبات: مصروف خصومات مقابل تخفيض مدينون الشركات */
 (s.claims||[]).forEach(c=>{
  /* 0.36.5: فرق المطالبة = (المطلوب − المعتمد) + خصم الجهة — يتسجل خسارة عشان مدينون الشركات يقفل */
  const t=claimTotals(c);
  if(c.approvedAmt==null)return;
  const loss=r2(Math.max(0,t.total-t.approved)+t.deducted);
  if(!(loss>0))return;
  const ac=accByCode(s,'5350');
  const _cd=(()=>{const x=String(c.approvedAt||'');return /^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):(c.date||TODAY())})();
  push(_cd,'فرق اعتماد مطالبة '+(c.no||c.id),'claimloss:'+c.id,
   [{acc:ac?ac.id:C(ACCC.otherAp),dr:loss},{acc:compAr,cr:loss}])});
 /* ٣.ج) إهلاك الأصول الشهري: مصروف إهلاك مقابل مجمع الإهلاك */
 (s.assets||[]).forEach(a=>{const dep=r2(depAnnual(a)/12);if(!(dep>0))return;
  const d0=String(a.date||'').slice(0,7);if(!d0)return;
  const mNow=TODAY().slice(0,7);let m=d0;
  const depAcc=accByCode(s,'1500'),expAcc=accByCode(s,'5400');
  const push2=(mm)=>{const dd=(mm===mNow?TODAY():mm+'-28');
   push(dd,'إهلاك شهر '+mm+' — '+(a.name||''),'dep:'+a.id+':'+mm,
    [{acc:expAcc?expAcc.id:C(ACCC.mat),dr:dep},{acc:depAcc?depAcc.id:C(ACCC.re),cr:dep}])};
  for(let i=0;i<240;i++){push2(m);if(m>=mNow)break;
   const y=+m.slice(0,4),mo=+m.slice(5,7);m=(mo===12?String(y+1)+'-01':String(y)+'-'+String(mo+1).padStart(2,'0'))}});
 /* ٤) المصاريف: اليدوية + سداد الموردين (الباقي بيتقيد من مصدره) */
 (s.expenses||[]).forEach(e=>{
  const amt=r2(+e.amt||0);if(!(amt>0))return;
  if(e.src==='supplierPay'){
   /* 0.36.49: الجزء اللي مالوش مقابل فاتورة يروح «دفعات مقدمة للموردين» (أصل) مش يخلي حساب الموردين مدين */
   const _adv=r2(Math.min(+e.adv||0,amt)),_duePart=r2(amt-_adv);
   const _L=[];if(_duePart>0)_L.push({acc:supAp,dr:_duePart});
   if(_adv>0)_L.push({acc:ensureAcc(s,'1210','دفعات مقدمة للموردين','asset','مدين'),dr:_adv});
   _L.push({acc:cash,cr:amt});
   push(e.date,'سداد مورد'+( _adv>0?' (منها دفعة مقدمة '+num(_adv)+' ج)':''),'spay:'+e.id,_L);return}
  if(e.src==='payroll'){push(e.date,'صرف مرتبات','ppay:'+e.id,[{acc:payAp,dr:amt},{acc:cash,cr:amt}]);return}
  if(e.src)return; /* po بيتقيد من أمر الشراء نفسه */
  const code=expCode(s,e.cat);
  push(e.date,e.t||'مصروف','exp:'+e.id,[{acc:C(code),dr:amt,cc:+e.cc||0},{acc:cash,cr:amt}])});
 /* ٥) المشتريات: مخزون مقابل موردين — من الاستلامات الفعلية فقط (0.36.83) */
 (s.purchases||[]).forEach(o=>{
  if(o.status==='cancelled')return; /* 0.36.83: أمر ملغي = صفر قيود مهما كان */
  const R=poRecvsOf(s,o.id);
  if(R.length){
   R.forEach(r=>{const amt=r2(+r.amount||0);if(!(amt>0))return;
    push(r.date,'استلام أمر شراء '+(o.no||o.id)+(r.invNo?' — فاتورة '+r.invNo:''),'po:'+o.id+':'+r.id,
     [{acc:C(ACCC.stock),dr:amt},{acc:supAp,cr:amt}])});
   return;
  }
  /* بيانات قديمة: أمر مستلم بالكامل قبل نظام الاستلام الجزئي (مفيش سجلات استلام) */
  if(o.status==='received'&&o.dateRecv){
   const amt=r2(poTotal(o));
   if(amt>0)push(o.dateRecv,'أمر شراء '+(o.no||o.id),'po:'+o.id,[{acc:C(ACCC.stock),dr:amt},{acc:supAp,cr:amt}]);
  }
 });
 /* ٦) كشف الرواتب: مصروف المرتب مقابل مستحق + خصم السلف */
 (s.payrolls||[]).forEach(p=>{
  if(p.draft)return; /* 0.36.40: الكشف المسودة مش بيتقيد ومش بيصرف */
  const rows=p.rows||[];if(!rows.length)return;
  /* 0.36.84: الأجر المتحقق مصروف كامل + التأمينات (حصة الموظف والمستشفى) التزام */
  let exp=0,net=0,adv=0,empIns=0,compIns=0;
  rows.forEach(r=>{const e=empObj(s,r.emp)||{};
   const gross=r2((+r.base||0)+(+r.allow||0)+(+r.extra||0));
   const earned=r2(gross-(+r.absDed||0)-(+r.lateDed||0));
   const _ei=(r.insEmp!=null?+r.insEmp:r2((+e.insBase||0)*(+e.insEmpShare||0)/100))||0;
   const _ci=(r.insComp!=null?+r.insComp:r2((+e.insBase||0)*(+e.insCompShare||0)/100))||0;
   const ei=r2(_ei>0?_ei:(+r.ded||0));
   const use=r2((r.advUse||[]).reduce((t,u)=>t+(+u.amt||0),0))||r2(+r.advDed||0);
   const n=r2(earned-ei-(+r.other||0)-use);
   if(n<0)return;
   exp=r2(exp+earned);net=r2(net+n);adv=r2(adv+use);empIns=r2(empIns+ei);compIns=r2(compIns+_ci)});
  if(!(exp>0))return;
  const insPay=ensureAcc(s,'2220','تأمينات مستحقة تدفع','liability','دائن');
  const insExp=ensureAcc(s,'5310','مصروف تأمينات اجتماعية','expense','مدين');
  const L=[{acc:sal,dr:exp,cc:ccByName(s,'الإدارة')}];
  if(net>0)L.push({acc:payAp,cr:net});
  if(adv>0)L.push({acc:advEmp,cr:adv});
  if(empIns>0)L.push({acc:insPay,cr:empIns});
  if(compIns>0){L.push({acc:insExp,dr:compIns});L.push({acc:insPay,cr:compIns})}
  push(p.date||TODAY(),'مرتبات '+(monName(p.month)||''),'pr:'+p.id,L)});
 /* ٦.ب) سداد التأمينات المستحقة: مدين ٢٢٢٠ / دائن خزينة أو بنك */
 (s.insPays||[]).forEach(ip=>{const amt=r2(+ip.amt||0);if(!(amt>0))return;
  const acc=(String(ip.method||'cash')==='bank')?C(ACCC.bank):cash;
  push(ip.date,'سداد تأمينات '+(monName(ip.month)||ip.month),'inp:'+ip.id,
   [{acc:ensureAcc(s,'2220','تأمينات مستحقة تدفع','liability','دائن'),dr:amt},{acc:acc,cr:amt}])});
 /* ٧) السلف */
 (s.advances||[]).forEach(a=>{const amt=r2(+a.amt||0);if(!(amt>0))return;
  push(a.date,'سلفة موظف','adv:'+a.id,[{acc:advEmp,dr:amt},{acc:cash,cr:amt}])});
 /* ٨) القيود اليدوية */
 (s.jrnl||[]).forEach(j=>push(j.date,j.desc,'man:'+j.id,j.lines));
 return _fin().sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.src).localeCompare(String(b.src)))}

/* 0.36.28: فحص آلي للدفاتر — أي فرق بين الحركات والقيود بيظهر هنا */
function auditBooks(s){
 const out=[];
 const push=(k,m)=>out.push({k:k,m:m});
 let M={};try{M=accMap(s)}catch(e){push('ledger','تعذر بناء الدفتر: '+(e&&e.message||e))}
 const ids=[accIdOf(s,ACCC.cash),accIdOf(s,ACCC.bank)].filter(x=>+x>0);
 try{
  const CL=cashLog(s);
  if(CL.gap!==null&&Math.abs(CL.gap)>0.01)
   push('cash','الخزينة والبنوك: الحركات '+num(CL.close)+' ج · الدفتر '+num(CL.ledgerBal)+' ج · الفرق '+num(CL.gap)+' ج');
 }catch(e){push('cash','تعذر فحص الخزينة')}
 try{
  const L=ledger(s);let dr=0,cr=0;L.forEach(e=>(e.lines||[]).forEach(l=>{dr=r2(dr+(+l.dr||0));cr=r2(cr+(+l.cr||0))}));
  if(Math.abs(r2(dr-cr))>0.01)push('balance','الدفتر غير متوازن: مدين '+num(dr)+' · دائن '+num(cr));
 }catch(e){push('balance','تعذر فحص توازن الدفتر')}
 try{
  const bal=accBalOf(M,accIdOf(s,ACCC.stock));
  const mv=r2((s.moves||[]).reduce((t,m)=>t+((+m.qty||0)*(+m.cost||0))*(m.type==='out'?-1:1),0));
  if(Math.abs(r2(bal-mv))>0.5)push('stock','المخزون: حركات '+num(mv)+' ج · حساب المخزون في الدفتر '+num(bal)+' ج');
 }catch(e){push('stock','تعذر فحص المخزون')}
 /* 0.36.29: أي قيد اترفض لازم يظهر — مش يتسقط بصمت */
 try{ledger(s);(NHLEDGER_BAD||[]).forEach(x=>push('entry','قيد مرفوض ('+x.src+') '+(x.desc||'')+' — '+x.why))}catch(e){push('entry','تعذر فحص القيود')}
 /* 0.36.32: مستحق المرضى لازم يطابق حساب المرضى في الدفتر */
 try{const _pd=patDues(s),_pa=accBalOf(M,accIdOf(s,ACCC.patAr));
  if(Math.abs(r2(_pd-_pa))>0.01){
   const _ov=(s.invoices||[]).map(v=>{const t=r2(invTotal(v));const p=r2(invPaid(s,v));
     return p>t+0.01?{no:v.no,amt:r2(p-t)}:null}).filter(Boolean);
   const _rf=(s.refunds||[]).filter(r=>!r.prepay&&!(s.returns||[]).some(x=>+x.id===+r.ret));
   push('ar','مستحق المرضى '+num(_pd)+' ج · حساب المرضى في الدفتر '+num(_pa)+' ج · الفرق '+num(r2(_pd-_pa))+' ج');
   if(_ov.length)push('ar','منها فواتير مدفوعة أكتر من إجماليها: '+_ov.map(x=>'#'+x.no+' ('+num(x.amt)+' ج)').join(' · '));
   if(_rf.length)push('ar','ومنها ردود نقدية بدون مرتجع مقابل: '+num(r2(_rf.reduce((t,r)=>t+(+r.amt||0),0)))+' ج في '+_rf.length+' حركة')}}catch(e){}
 /* كل تحصيل لازم يخص فاتورة موجودة، وكل فاتورة مدفوعة لازم يكون لها قيد */
 try{
  const invIds={};(s.invoices||[]).forEach(v=>invIds[+v.id]=v);
  (s.pays||[]).forEach(py=>{if(!invIds[+py.invoice])push('orphan','تحصيل '+num(py.amt)+' ج على فاتورة مش موجودة #'+py.invoice)});
  (s.invoices||[]).forEach(v=>{const paid=r2((s.pays||[]).filter(x=>+x.invoice===+v.id).reduce((t,x)=>t+(+x.amt||0),0));
   const tot=invTotal(v);
   if(paid>tot+0.01)push('overpay','فاتورة '+v.no+': مدفوع '+num(paid)+' ج أكبر من إجماليها '+num(tot)+' ج')});
 }catch(e){push('invoices','تعذر فحص الفواتير')}
 return out}
function VBooksCheck(){const s=store(),iss=auditBooks(s);
 let h='<div class=mtop><h3>🔍 فحص الدفاتر</h3></div>';
 h+='<p class=hint>فحص آلي: مجموع الخزينة والبنك والمخزون من الحركات لازم يساوي أرصدتهم في الدفتر، والدفتر لازم يكون متوازن. أي فرق بيظهر هنا بالأرقام.</p>';
 h+=iss.length?'<div class="panel" style="border-color:#c00"><b style="color:#c00">'+iss.length+' مشكلة محاسبية</b><ul>'
   +iss.map(x=>'<li>'+esc(x.m)+'</li>').join('')+'</ul></div>'
  :'<div class="panel" style="border-color:#0a0"><b style="color:#0a0">الدفاتر متطابقة — مفيش أي فرق</b><p class=hint>الخزينة والبنك والمخزون مطابقين للدفتر، والدفتر متوازن.</p></div>';
 h+='<div class=quick noprint><button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 return h}
function accMap(s,from,to){
 const M={};
 ledger(s).forEach(e=>{if(from&&e.date<from)return;if(to&&e.date>to)return;
  e.lines.forEach(l=>{const m=M[l.acc]||(M[l.acc]={dr:0,cr:0,cc:{}});
   m.dr=r2(m.dr+l.dr);m.cr=r2(m.cr+l.cr);
   if(l.cc){const c=m.cc[l.cc]||(m.cc[l.cc]={dr:0,cr:0});c.dr=r2(c.dr+l.dr);c.cr=r2(c.cr+l.cr)}})});
 return M}
const accBalOf=(M,id)=>{const x=M[id]||{dr:0,cr:0};return r2(x.dr-x.cr)};
/* 0.36.83: المستحق على الشركات/التأمين من الدفتر نفسه — مصدر واحد لكل الشاشات */
const insDue=s=>{const id=accIdOf(s,ACCC.compAr);if(!id)return 0;let b=0;
 (ledger(s)||[]).forEach(e=>(e.lines||[]).forEach(l=>{if(+l.acc===id)b+=(+l.dr||0)-(+l.cr||0)}));return r2(b)};
function accRange(m){
 const y=+String(m).slice(0,4),mo=+String(m).slice(5,7);
 const from=m+'-01',to=m+'-'+String(new Date(y,mo,0).getDate()).padStart(2,'0');
 return {from,to}}
function accTypeSum(s,from,to,type){
 const M=accMap(s,from,to);let t=0;
 (s.accounts||[]).forEach(a=>{if(a.type!==type)return;
  const b=accBalOf(M,a.id);t=r2(t+(a.type==='revenue'||a.type==='liability'||a.type==='equity'?-b:b))});
 return t}
function accPL(s,from,to){
 const M=accMap(s,from,to);
 const rev=[],exp=[];let tr=0,te=0;
 (s.accounts||[]).forEach(a=>{
  if(a.type==='revenue'){const v=r2(-accBalOf(M,a.id));if(v){rev.push({a,v});tr=r2(tr+v)}}
  if(a.type==='expense'){const v=r2(accBalOf(M,a.id));if(v){exp.push({a,v});te=r2(te+v)}}});
 return {rev,exp,tr,te,net:r2(tr-te),M}}

/* ---------- شاشة الحسابات ---------- */
function VAcc(){const s=store(),m=repMonth,r=accRange(m);
 const {tr,te,net}=accPL(s,r.from,r.to);
 const M=accMap(s,null,r.to);
 const cashB=accBalOf(M,accIdOf(s,ACCC.cash)),bankB=accBalOf(M,accIdOf(s,ACCC.bank));
 const patAr=accBalOf(M,accIdOf(s,ACCC.patAr)),compAr=accBalOf(M,accIdOf(s,ACCC.compAr));
 const supAp=-accBalOf(M,accIdOf(s,ACCC.supAp)),payAp=-accBalOf(M,accIdOf(s,ACCC.payAp));
 const advB=accBalOf(M,accIdOf(s,ACCC.advEmp));
 const L=ledger(s),inM=L.filter(e=>e.date>=r.from&&e.date<=r.to);
 let h='<div class=mtop><h3>🧮 الحسابات والأرباح</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 const _seenNm={},_dupNm=[];
 (s.accounts||[]).forEach(a=>{const k=String(a.name||'').trim();if(!k)return;
  if(_seenNm[k])_dupNm.push(k+' ('+_seenNm[k]+' · '+a.code+')');else _seenNm[k]=a.code});
 if(_dupNm.length)h+='<div class="panel" style="border-color:#c00"><b style="color:#c00">تنبيه: أسماء حسابات مكررة على أكواد مختلفة</b>'
  +'<p class=hint>'+esc(_dupNm.slice(0,10).join(' · '))+' — لازم يتوحدوا في حساب واحد عشان التقارير تطلع صح.</p></div>';
 h+='<div class=cards><div class=card><small>إيرادات '+mname(m)+'</small><b>'+num(tr)+'</b></div>'
  +'<div class=card><small>مصاريف '+mname(m)+'</small><b class="'+(te?'over':'')+'">'+num(te)+'</b></div>'
  +'<div class=card><small>صافي '+mname(m)+' (استحقاق)</small><b class="'+(net<0?'over':'')+'">'+num(net)+'</b><small class=hint>إيراد مستحق ناقص مصروف — غير صافي التقارير (نقدي)</small></div>'
  +'<div class=card><small>الخزينة</small><b>'+num(cashB)+'</b></div>'
  +'<div class=card><small>البنك</small><b>'+num(bankB)+'</b></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(patDues(s))+'</b>'
   +(Math.abs(r2(patDues(s)-patAr))>0.01?'<small class=hint>حساب المرضى في الدفتر: '+num(patAr)+' — الفرق '+num(r2(patDues(s)-patAr))+'</small>':'')+'</div>'
  +'<div class=card><small>مستحق على الشركات</small><b>'+num(compAr)+'</b></div>'
  +'<div class=card><small>مستحق للموردين</small><b>'+num(supAp)+'</b></div>'
  +'<div class=card><small>مستحق مرتبات</small><b>'+num(payAp)+'</b></div>'
  +'<div class=card><small>سلف موظفين</small><b>'+num(advB)+'</b></div></div>';
 h+='<div class=quick><button class="add qbtn2" onclick="go(\'acc-journal\')">📒 دفتر اليومية</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'acc-trial\')">⚖ ميزان الأرصدة</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'acc-income\')">📈 قائمة الدخل</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'acc-sheet\')">🏦 الميزانية العمومية</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'books-check\')">🔍 فحص الدفاتر</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'acc-aging\')">⏳ أعمار الديون</button>'
  +(canAct('jrnlNew')?'<button class="add qbtn2" onclick="go(\'acc-entry\')">＋ تسوية يدوية</button>':'')+'</div>';
 h+='<div class=sec><h3>آخر التسويات المحاسبية — '+fdate(r.from)+' إلى '+fdate(r.to)+'</h3><p class=hint>عدد التسويات في الفترة: '+inM.length+' — كلها مولّدة أوتوماتيك من الفواتير والتحصيل والمصاريف والمرتبات والمشتريات والسلف.</p>';
 h+='<table class=ptbl><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th></th></tr>'
  +inM.slice(-15).reverse().map(e=>'<tr><td>'+fdate(e.date)+'</td><td>'+esc(e.desc)+'</td><td>'+num(e.dr)+'</td><td>'+num(e.cr)+'</td><td>'+(e.src.startsWith('man:')&&canAct('jrnlDel')?'<button class=x onclick="jrnlDel('+e.src.slice(4)+')">✕</button>':'')+'</td></tr>').join('')
  +'</table></div>';
 return h}

function VAccJournal(){const s=store(),m=repMonth,r=accRange(m);
 const q=String(window.jq||'').trim();
 let L=ledger(s).filter(e=>e.date>=r.from&&e.date<=r.to);
 if(q)L=L.filter(e=>e.desc.includes(q)||e.src.includes(q));
 const accSel=String(window.jacc||'');
 if(accSel)L=L.filter(e=>e.lines.some(l=>l.acc===+accSel));
 let h='<div class=mtop><h3>📒 دفتر اليومية</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=quick noprint><input placeholder="🔍 بحث في البيان" value="'+esc(q)+'" oninput="window.jq=this.value;render()">'
  +'<select onchange="window.jacc=this.value;render()"><option value="">كل الحسابات</option>'
  +(s.accounts||[]).map(a=>'<option value="'+a.id+'" '+(accSel==a.id?'selected':'')+'>'+esc(a.code+' — '+a.name)+'</option>').join('')+'</select>'
  +'<button class="add" onclick="printAccJournal()">'+ICO.printer+' طباعة A4</button>'
  +'<button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 const srcTxt=e=>String(e.src||'').startsWith('man:')?'تسوية يدوية':'تلقائي من النظام';
 h+='<div class=sec><table class=ptbl><tr><th>التاريخ</th><th>البيان</th><th>المصدر</th><th>الحساب</th><th>مدين</th><th>دائن</th></tr>'
  +L.map(e=>e.lines.map((l,i)=>'<tr>'+(i?'<td></td><td></td><td></td>':'<td>'+fdate(e.date)+'</td><td>'+esc(e.desc)+'</td><td><small>'+esc(srcTxt(e))+'</small></td>')
   +'<td>'+esc(accNm(s,l.acc))+'</td><td>'+(l.dr?num(l.dr):'')+'</td><td>'+(l.cr?num(l.cr):'')+'</td></tr>').join('')).join('')
  +'</table><p class=hint>عدد التسويات: '+L.length+' — إجمالي مدين '+num(r2(L.reduce((t,e)=>t+e.dr,0)))+' / إجمالي دائن '+num(r2(L.reduce((t,e)=>t+e.cr,0)))+'</p></div>';
 return h}

function VAccTrial(){const s=store(),m=repMonth,r=accRange(m);
 const M=accMap(s,r.from,r.to);
 let tdr=0,tcr=0;
 /* 0.36.32: الأرصدة تراكمية من بداية التشغيل لحد آخر الشهر، وحركة الشهر عمود إضافي */
 const MC=accMap(s,null,r.to);
 const rows=(s.accounts||[]).map(a=>{const x=M[a.id]||{dr:0,cr:0};const c=MC[a.id]||{dr:0,cr:0};
  tdr=r2(tdr+c.dr);tcr=r2(tcr+c.cr);
  const bal=r2(c.dr-c.cr);
  return {a,dr:x.dr,cr:x.cr,bal,mv:r2((x.dr-x.cr)-bal),cb:bal}}).filter(x=>x.dr||x.cr||x.bal);
 let h='<div class=mtop><h3>⚖ ميزان الأرصدة</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=quick noprint><button class="add" onclick="printAccTrial()">'+ICO.printer+' طباعة A4</button><button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 h+='<div class=cards><div class=card><small>إجمالي مدين</small><b>'+num(tdr)+'</b></div>'
  +'<div class=card><small>إجمالي دائن</small><b>'+num(tcr)+'</b></div>'
  +'<div class=card><small>الفرق</small><b class="'+(Math.abs(r2(tdr-tcr))>0.01?'over':'')+'">'+num(r2(tdr-tcr))+'</b></div></div>';
 h+='<div class=sec><h3>الأرصدة التراكمية لحد '+mname(m)+'</h3><table class=ptbl><tr><th>الكود</th><th>الحساب</th><th>مدين (الشهر)</th><th>دائن (الشهر)</th><th>حركة الشهر</th><th>الرصيد التراكمي</th></tr>'
  +rows.map(x=>'<tr><td>'+esc(x.a.code)+'</td><td>'+esc(x.a.name)+'</td><td>'+num(x.dr)+'</td><td>'+num(x.cr)+'</td><td>'+num(x.mv)+'</td><td'+(x.bal<0?' class=over':'')+'>'+num(Math.abs(x.bal))+' '+(x.bal<0?'دائن':'مدين')+'</td></tr>').join('')
  +'</table></div>';
 return h}

function VAccIncome(){const s=store(),m=repMonth,r=accRange(m);
 const p=accPL(s,r.from,r.to);
 const pm=prevMonth(m),pr=accRange(pm),pp=accPL(s,pr.from,pr.to);
 let h='<div class=mtop><h3>📈 قائمة الدخل</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=quick noprint><button class="add" onclick="printAccIncome()">'+ICO.printer+' طباعة A4</button><button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 h+='<div class=cards><div class=card><small>الإيرادات</small><b>'+num(p.tr)+'</b></div>'
  +'<div class=card><small>المصاريف</small><b class=over>'+num(p.te)+'</b></div>'
  +'<div class=card><small>صافي الربح</small><b class="'+(p.net<0?'over':'')+'">'+num(p.net)+'</b></div>'
  +'<div class=card><small>صافي الشهر الذي فات</small><b>'+num(pp.net)+'</b></div></div>';
 h+='<div class=sec><h3>الإيرادات</h3><table class=ptbl><tr><th>الحساب</th><th>المبلغ</th><th>النسبة</th></tr>'
  +p.rev.map(x=>'<tr><td>'+esc(x.a.name)+'</td><td>'+num(x.v)+'</td><td>'+(p.tr?Math.round(x.v/p.tr*100):0)+'%</td></tr>').join('')
  +'<tr><th>الإجمالي</th><th>'+num(p.tr)+'</th><th></th></tr></table>';
 h+='<h3>المصاريف</h3><table class=ptbl><tr><th>الحساب</th><th>المبلغ</th><th>النسبة</th></tr>'
  +p.exp.map(x=>'<tr><td>'+esc(x.a.name)+'</td><td class=over>'+num(x.v)+'</td><td>'+(p.te?Math.round(x.v/p.te*100):0)+'%</td></tr>').join('')
  +'<tr><th>الإجمالي</th><th>'+num(p.te)+'</th><th></th></tr></table>';
 h+='<p class=hint>الصافي = '+num(p.tr)+' − '+num(p.te)+' = <b>'+num(p.net)+'</b> ج</p></div>';
 return h}

/* 0.36.23: الميزانية بتتبني من دليل الحسابات نفسه — أي حساب جديد يظهر تلقائيًا */
function accSheetData(s,to){
 const M=accMap(s,null,to);
 const rows=Object.keys(M).map(id=>{const a=(s.accounts||[]).find(x=>+x.id===+id);
  return a?{a:a,b:accBalOf(M,+id)}:null}).filter(x=>x&&Math.abs(x.b)>0.005);
 const assets=rows.filter(x=>x.a.type==='asset').map(x=>[x.a.name,x.b]);
 const liab=rows.filter(x=>x.a.type==='liability').map(x=>[x.a.name,-x.b]);
 const equity=rows.filter(x=>x.a.type==='equity').map(x=>[x.a.name,-x.b]);
 const p=accPL(s,'',to);
 const unknown=rows.filter(x=>['asset','liability','equity','revenue','expense'].indexOf(x.a.type)<0).map(x=>x.a.name);
 const ta=r2(assets.reduce((t,x)=>t+x[1],0)),tl=r2(liab.reduce((t,x)=>t+x[1],0));
 const teq=r2(equity.reduce((t,x)=>t+x[1],0));
 const eq=r2(teq+p.net);
 return {assets:assets,liab:liab,equity:equity,net:p.net,ta:ta,tl:tl,teq:teq,eq:eq,diff:r2(ta-tl-eq),unknown:unknown,M:M}}
function VAccSheet(){const s=store(),m=repMonth,r=accRange(m);
 const D=accSheetData(s,r.to);
 const assets=D.assets,liab=D.liab,ta=D.ta,tl=D.tl,eq=D.eq,diff=D.diff,cap=D.teq;
 let h='<div class=mtop><h3>🏦 الميزانية العمومية</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=quick noprint><button class="add" onclick="printAccSheet()">'+ICO.printer+' طباعة A4</button><button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 h+='<div class=sec><h3>الأصول</h3><table class=ptbl><tr><th>البند</th><th>المبلغ</th></tr>'
  +assets.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+num(x[1])+'</td></tr>').join('')
  +'<tr><th>إجمالي الأصول</th><th>'+num(ta)+'</th></tr></table>';
 h+='<h3>الخصوم وحقوق الملكية</h3><table class=ptbl><tr><th>البند</th><th>المبلغ</th></tr>'
  +liab.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+num(x[1])+'</td></tr>').join('')
  +D.equity.map(x=>'<tr><td>'+esc(x[0])+'</td><td>'+num(x[1])+'</td></tr>').join('')
  +'<tr><td>أرباح محتجزة (صافي النشاط)</td><td>'+num(D.net)+'</td></tr>'
  +'<tr><th>الإجمالي</th><th>'+num(r2(tl+eq))+'</th></tr></table>';
 h+='<p class="hint'+(Math.abs(diff)>0.01?' over':'')+'">'+(Math.abs(diff)>0.01?'فرق في الميزانية: '+num(diff)+' ج — راجع الأرصدة الناقصة في الميزانية'+(D.unknown.length?' (حسابات غير مصنفة: '+esc(D.unknown.join(' · '))+')':''):'الميزانية متوازنة ✔ (أصول = خصوم + حقوق ملكية)')+'</p></div>';
 return h}

function VAccAging(){const s=store(),t=TODAY();
 const buckets=[0,30,60,90];
 const mk=(items)=>{const out={0:0,30:0,60:0,90:0,total:0,rows:[]};
  items.forEach(x=>{const days=Math.floor((new Date(t)-new Date(x.date))/86400000);
   let k=days<=30?0:days<=60?30:days<=90?60:90;out[k]=r2(out[k]+x.amt);out.total=r2(out.total+x.amt);
   out.rows.push({name:x.name,date:x.date,amt:x.amt,days})});return out};
 const pats=mk((s.invoices||[]).map(v=>({name:(pat(s,v.patient)||{}).name||'—',date:v.date,amt:invDue(s,v)})).filter(x=>x.amt>0));
 const comps=mk((s.payers||[]).map(py=>{const d=compDue(s,py.id);return {name:py.name,date:py.date||t,amt:d.due}}).filter(x=>x.amt>0));
 let h='<div class=mtop><h3>⏳ أعمار الديون</h3></div>';
 h+='<div class=quick noprint><button class="add" onclick="printAccAging()">'+ICO.printer+' طباعة A4</button><button class="add grey" onclick="go(\'accounts\')">رجوع</button></div>';
 const tbl=(ttl,x)=>{let r='<div class=sec><h3>'+ttl+'</h3><div class=cards>'
   +'<div class=card><small>حتى 30 يوم</small><b>'+num(x[0])+'</b></div>'
   +'<div class=card><small>31–60</small><b>'+num(x[30])+'</b></div>'
   +'<div class=card><small>61–90</small><b>'+num(x[60])+'</b></div>'
   +'<div class=card><small>أكثر من 90</small><b class=over>'+num(x[90])+'</b></div>'
   +'<div class=card><small>الإجمالي</small><b>'+num(x.total)+'</b></div></div>';
  r+='<table class=ptbl><tr><th>الاسم</th><th>التاريخ</th><th>المتبقي</th><th>العمر (يوم)</th></tr>'
   +x.rows.sort((a,b)=>b.days-a.days).map(rw=>'<tr><td>'+esc(rw.name)+'</td><td>'+fdate(rw.date)+'</td><td>'+num(rw.amt)+'</td><td'+(rw.days>90?' class=over':'')+'>'+rw.days+'</td></tr>').join('')
   +'</table></div>';return r};
 h+=tbl('مديونية المرضى',pats)+tbl('مديونية الشركات والتأمين',comps);
 return h}

/* ---------- تسوية يدوية ---------- */
function VAccEntry(){const s=store();
 const opts=(s.accounts||[]).map(a=>'<option value="'+a.id+'">'+esc(a.code+' — '+a.name)+'</option>').join('');
 const ccOpts=(s.costCenters||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
 let rows='';
 for(let i=0;i<4;i++)rows+='<tr><td><select name=acc'+i+'><option value="">—</option>'+opts+'</select></td>'
  +'<td><input name=dr'+i+' type=number min=0 step=0.01 placeholder="مدين"></td>'
  +'<td><input name=cr'+i+' type=number min=0 step=0.01 placeholder="دائن"></td>'
  +'<td><select name=cc'+i+'><option value="0">—</option>'+ccOpts+'</select></td></tr>';
 return '<div class=mtop><h3>＋ تسوية يدوية</h3></div>'
  +'<div class=panel><p class=hint>القيد لازم يكون متوازن (مدين = دائن) وإلا لن يُحفظ. استخدمه للتسويات والرصيد الافتتاحي فقط.</p>'
  +'<form onsubmit="jrnlAdd(event)"><label>التاريخ<input name=date type=date value="'+TODAY()+'" required></label>'
  +'<label>البيان<input name=desc placeholder="مثال: رصيد بداية التشغيل / تسوية خزينة" required></label>'
  +'<table class=ptbl><tr><th>الحساب</th><th>مدين</th><th>دائن</th><th>مركز التكلفة</th></tr>'+rows+'</table>'
  +'<div class=fbtns><button class=add>حفظ القيد</button><button type=button class="add grey" onclick="go(\'accounts\')">إلغاء</button></div></form></div>'}

/* ---------- الطباعة A4 ---------- */
function accMeta(s,m){const r=accRange(m);return ['من '+fdate(r.from)+' إلى '+fdate(r.to)]}
function printAccJournal(){
 const s=store(),m=repMonth,r=accRange(m);
 let L=ledger(s).filter(e=>e.date>=r.from&&e.date<=r.to);
 if(window.jq)L=L.filter(e=>e.desc.includes(String(window.jq)));
 if(window.jacc)L=L.filter(e=>e.lines.some(l=>l.acc===+window.jacc));
 const rows=[];L.forEach(e=>e.lines.forEach((l,i)=>rows.push([
  i?'':{html:'<span>'+fdate(e.date)+'</span>'},i?'':esc(e.desc),i?'':esc(String(e.src||'').startsWith('man:')?'تسوية يدوية':'تلقائي من النظام'),esc(accNm(s,l.acc)),l.dr?num(l.dr):'',l.cr?num(l.cr):''])));
 const tot=PRINT.tbl([{t:'التاريخ'},{t:'البيان'},{t:'المصدر'},{t:'الحساب'},{t:'مدين'},{t:'دائن'}],rows);
 const html=PRINT.doc({title:'دفتر اليومية',sub:s.cfg.name,meta:accMeta(s,m),
  body:tot+'<div class=inv-tot><div class=grand><span>إجمالي مدين</span><b>'+num(r2(L.reduce((t,e)=>t+e.dr,0)))+'</b></div>'
   +'<div><span>إجمالي دائن</span><b>'+num(r2(L.reduce((t,e)=>t+e.cr,0)))+'</b></div></div>',
  signs:['المحاسب','المدير المالي','مدير المستشفى']});
 accPrint(html,'دفتر اليومية')}
function printAccTrial(){
 const s=store(),m=repMonth,r=accRange(m),M=accMap(s,r.from,r.to);
 let tdr=0,tcr=0;
 const rows=(s.accounts||[]).filter(a=>M[a.id]).map(a=>{const x=M[a.id];tdr=r2(tdr+x.dr);tcr=r2(tcr+x.cr);
  const bal=r2(x.dr-x.cr);return [esc(a.code),esc(a.name),num(x.dr),num(x.cr),num(Math.abs(bal))+' '+(bal<0?'دائن':'مدين')]});
 const html=PRINT.doc({title:'ميزان الأرصدة',sub:s.cfg.name,meta:accMeta(s,m),
  body:PRINT.tbl([{t:'الكود'},{t:'الحساب'},{t:'مدين'},{t:'دائن'},{t:'الرصيد'}],rows),
  totals:[{k:'إجمالي مدين',v:tdr},{k:'إجمالي دائن',v:tcr},{k:'الفرق',v:r2(tdr-tcr),grand:true}],
  signs:['المحاسب','المدير المالي']});
 accPrint(html,'ميزان الأرصدة')}
function printAccIncome(){
 const s=store(),m=repMonth,r=accRange(m),p=accPL(s,r.from,r.to);
 const body='<h4>الإيرادات</h4>'+PRINT.tbl([{t:'البند'},{t:'المبلغ'}],p.rev.map(x=>[esc(x.a.name),num(x.v)]))
  +'<h4>المصاريف</h4>'+PRINT.tbl([{t:'البند'},{t:'المبلغ'}],p.exp.map(x=>[esc(x.a.name),num(x.v)]));
 const html=PRINT.doc({title:'قائمة الدخل (الأرباح والخسائر)',sub:s.cfg.name,meta:accMeta(s,m),
  body:body,
  totals:[{k:'إجمالي الإيرادات',v:p.tr},{k:'إجمالي المصاريف',v:p.te},
   p.net<0?{k:'صافي الخسارة',v:Math.abs(p.net),grand:true}:{k:'صافي الربح',v:p.net,grand:true}],
  signs:['المحاسب','المدير المالي','مدير المستشفى']});
 accPrint(html,'قائمة الدخل')}
function printAccSheet(){
 const s=store(),m=repMonth,r=accRange(m);
 const D=accSheetData(s,r.to);
 const assets=D.assets,liab=D.liab,ta=D.ta,tl=D.tl;
 const body='<h4>الأصول</h4>'+PRINT.tbl([{t:'البند'},{t:'المبلغ'}],assets.map(x=>[esc(x[0]),num(x[1])]))
  +'<h4>الخصوم وحقوق الملكية</h4>'+PRINT.tbl([{t:'البند'},{t:'المبلغ'}],
   liab.map(x=>[esc(x[0]),num(x[1])]).concat(D.equity.map(x=>[esc(x[0]),num(x[1])])).concat([['أرباح محتجزة',num(D.net)]]));
 const html=PRINT.doc({title:'الميزانية العمومية',sub:s.cfg.name,meta:['كما في '+fdate(r.to)],
  body:body,
  totals:[{k:'إجمالي الأصول',v:ta},{k:'إجمالي الخصوم + حقوق الملكية',v:r2(tl+D.eq),grand:true}],
  signs:['المحاسب','المدير المالي','مدير المستشفى']});
 accPrint(html,'الميزانية العمومية')}
function printAccAging(){
 const s=store(),t=TODAY();
 const rows=(s.invoices||[]).filter(v=>invDue(s,v)>0).map(v=>{
  const days=Math.floor((new Date(t)-new Date(v.date))/86400000);
  return [esc(v.no||v.id),esc((pat(s,v.patient)||{}).name||'—'),fdate(v.date),num(invDue(s,v)),String(days)]})
  .sort((a,b)=>b[4]-a[4]);
 const tot=r2((s.invoices||[]).reduce((x,v)=>x+invDue(s,v),0));
 const html=PRINT.doc({title:'أعمار الديون — المرضى',sub:s.cfg.name,meta:['حتى '+fdate(t)],
  body:PRINT.tbl([{t:'الفاتورة'},{t:'المريض'},{t:'التاريخ'},{t:'المتبقي'},{t:'العمر (يوم)'}],rows),
  totals:[{k:'إجمالي المديونية',v:tot,grand:true}],
  signs:['المحاسب','المدير المالي']});
 accPrint(html,'أعمار الديون')}

window.jrnlAdd=function(ev){ev.preventDefault();
 if(!canAct('jrnlNew'))return toast('غير مسموح');
 const s=store(),f=new FormData(ev.target),lines=[];
 for(let i=0;i<4;i++){const acc=+f.get('acc'+i)||0;if(!acc)continue;
  const dr=r2(+f.get('dr'+i)||0),cr=r2(+f.get('cr'+i)||0);
  if(!dr&&!cr)continue;
  lines.push({acc:acc,dr:dr,cr:cr,cc:+f.get('cc'+i)||0})}
 if(lines.length<2)return warn('القيد لازم سطرين على الأقل','تسوية يدوية');
 const dr=r2(lines.reduce((t,l)=>t+l.dr,0)),cr=r2(lines.reduce((t,l)=>t+l.cr,0));
 if(Math.abs(r2(dr-cr))>0.01)return warn('القيد غير متوازن: مدين '+num(dr)+' / دائن '+num(cr),'تسوية يدوية');
 const _jg=assertDayOpen(s,String(f.get('date')||TODAY()),'تسوية يدوية');if(!_jg.ok)return;
 const j={id:nid(s,'jrnl'),date:_jg.date,desc:String(f.get('desc')||'').trim(),lines:lines,
  by:(curUser()||{}).name||''};
 s.jrnl.push(j);
 AUD('jrnl','تسوية يدوية',j.id,j.desc+' — '+num(dr)+' ج');
 save(s);toast('اتحفظ القيد');go('acc-journal')};
window.jrnlDel=async function(id){if(!canAct('jrnlDel'))return toast('غير مسموح');
 {const _s=store(),_j=(_s.jrnl||[]).find(x=>+x.id===+id);if(_j&&dayLocked(_s,_j.date))return warn(lockedMsg(_j.date),'اليوم مقفول');}
 const s=store(),j=(s.jrnl||[]).find(x=>x.id===+id);if(!j)return;
 if(!(await ask('حذف القيد "'+j.desc+'"؟','تأكيد','احذف')))return;
 s.jrnl=(s.jrnl||[]).filter(x=>x.id!==+id);
 AUD('jrnlDel','حذف تسوية يدوية',id,j.desc);save(s);render();toast('اتحذف')};

window.accCfgSave=function(ev){ev.preventDefault();
 if(!canAct('jrnlNew'))return toast('غير مسموح');
 const s=store(),f=new FormData(ev.target);
 s.cfg.acc={basisFrom:String(f.get('basisFrom')||''),doctorCost:String(f.get('doctorCost'))==='1',
  valMethod:String(f.get('valMethod')||stockValMethod(s)),absPolicy:String(f.get('absPolicy')||'day')};
 AUD('accCfg','إعدادات الحسابات',0,'تحديث إعدادات التكلفة والتقييم');save(s);toast('اتحفظت إعدادات الحسابات');render()};

/* ============================================================
   الأساس ٣: المعمل والأشعة (0.7.0)
   كتالوج فحوصات + دورة طلب كاملة + إدخال نتائج + تقارير A4
   ============================================================ */
const ORD_STEPS=['requested','collected','resulted','verified','delivered'];
const ORD_ST={requested:'مطلوب',collected:'تم سحب العينة',resulted:'نتيجة مسجّلة',verified:'معتمدة',
 delivered:'تم التسليم',done:'تم',ready:'جاهزة'};
const ordStTxt=o=>ORD_ST[(o||{}).status]||'مطلوب';
function ordNextSt(o){const i=ORD_STEPS.indexOf((o||{}).status);return i>=0&&i<ORD_STEPS.length-1?ORD_STEPS[i+1]:''}
const ordKindTxt2=k=>k==='rad'?'أشعة':'تحاليل';
/* 0.36.53: تصنيف سريع للخدمات اللي من غير مركز تكلفة */
window.svcClassify=async()=>{const s=store();if(!canAct('expense'))return toast('غير مسموح');
 const miss=(s.services||[]).filter(x=>!x.deleted&&!+x.cc);
 if(!miss.length)return toast('كل الخدمات عندها مركز تكلفة');
 const opts=(s.costCenters||[]).map(c=>c.name);
 if(!opts.length)return warn('مفيش مراكز تكلفة — أضف مركز الأول','مراكز التكلفة');
 let done=0;
 for(const sv of miss){const pick=await promptSel('مركز تكلفة «'+sv.name+'»',opts,opts[0]);if(pick===null)break;
  const c=(s.costCenters||[]).find(x=>x.name===pick);if(!c)continue;
  sv.cc=+c.id;done++;AUD('edit','خدمة',sv.id,sv.name+' — مركز التكلفة '+c.name)}
 save(s);render();toast('اتصنفت '+done+' خدمة')};
function labSeed(s){
 if(!Array.isArray(s.labTests))s.labTests=[];
 if(!s.labTests.length){let n=0;
  (s.services||[]).filter(x=>x.cat==='تحاليل'||x.cat==='أشعة').forEach(x=>{
   s.labTests.push({id:++n,name:x.name,cat:x.cat,price:+x.price||0,sample:'',tube:'',unit:'',range:'',
    mins:x.cat==='أشعة'?120:60,cc:+x.cc||0,active:1})})}
 labSync(s)}
/* 0.36.53: مزامنة كتالوج المعمل/الأشعة مع الخدمات — أي خدمة جديدة بتصنيف تحاليل/أشعة بتظهر في الطلبات */
function labSync(s){
 if(!Array.isArray(s.labTests))s.labTests=[];
 const isLab=x=>{const c=String(x.cat||'').trim();return c==='تحاليل'||c==='أشعة'||c==='معمل'||c==='راديولوجي'};
 let added=0;
 (s.services||[]).filter(x=>!x.deleted&&isLab(x)).forEach(x=>{
  const nm=String(x.name||'').trim();if(!nm)return;
  if((s.labTests||[]).some(t=>!t.deleted&&String(t.name||'').trim()===nm))return;
  const cat=String(x.cat||'').trim()==='أشعة'?'أشعة':'تحاليل';
  s.labTests.push({id:nid(s,'labTests'),name:nm,cat:cat,price:+x.price||0,sample:'',tube:'',unit:'',range:'',
   mins:cat==='أشعة'?120:60,cc:+x.cc||0,active:1,fromSvc:+x.id||0});
  added++});
 return added}
const labList=s=>s.labTests||[];
const labT=(s,id)=>labList(s).find(x=>x.id===+id);
const ordItemsTxt=o=>(o.items||[]).map(i=>i.name).join('، ');
function ordResultCount(o){return (o.items||[]).filter(i=>i.value||i.note||i.done).length}
function ordHasResult(o){return (o.items||[]).some(i=>i.value!=null&&String(i.value).trim()!=='')||(o.items||[]).some(i=>i.done)}

/* ---------- قوائم العمل ---------- */
function VLab(){const s=store();
 const kind=window.labKind||'';
 const st=window.labSt||'open';
 let L=(s.orders||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 if(kind)L=L.filter(o=>(o.kind||'lab')===kind);
 if(st==='open')L=L.filter(o=>['requested','collected','resulted'].includes(o.status||'requested'));
 else if(st!=='all')L=L.filter(o=>(o.status||'requested')===st);
 const cnt=k=> (s.orders||[]).filter(o=>(!kind||(o.kind||'lab')===kind)&&(o.status||'requested')===k).length;
 let h='<div class=mtop><h3>🧪 المعمل والأشعة</h3>'
  +(canAct('orderAdd')?'<button class=add onclick="PK.ord.pid=0;go(\'order-new\')">➕ طلب جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>مطلوب</small><b>'+cnt('requested')+'</b></div>'
  +'<div class=card><small>تم السحب</small><b>'+cnt('collected')+'</b></div>'
  +'<div class=card><small>نتايج مسجّلة</small><b>'+cnt('resulted')+'</b></div>'
  +'<div class=card><small>معتمدة</small><b>'+cnt('verified')+'</b></div>'
  +'<div class=card><small>اتسلّمت</small><b>'+cnt('delivered')+'</b></div></div>';
 const critOpen=(s.orders||[]).filter(o=>o.crit&&!o.critAck).length;
 if(critOpen)h+='<div class="warnbox noprint" style="margin:8px 0"><b>⚠️ يوجد '+critOpen+' نتيجة حرجة بانتظار إقرار.</b> '
  +'<button class="add sm" onclick="go(\'labcrit\')">عرض النتائج الحرجة</button></div>';
 else h+='<div class="panel noprint" style="margin:8px 0"><button class="add sm grey" onclick="go(\'labcrit\')">⚠️ النتائج الحرجة</button></div>';
 h+='<div class=quick noprint>'
  +'<button class="add qbtn2 '+(kind===''?'':'grey')+'" onclick="labKind=\'\';render()">الكل</button>'
  +'<button class="add qbtn2 '+(kind==='lab'?'':'grey')+'" onclick="labKind=\'lab\';render()">تحاليل</button>'
  +'<button class="add qbtn2 '+(kind==='rad'?'':'grey')+'" onclick="labKind=\'rad\';render()">أشعة</button>'
  +'<button class="add qbtn2 grey" onclick="go(\'rep-lab\')">📊 تقرير المعمل والأشعة</button>'
  +(canPage('settings')?'<button class="add qbtn2 grey" onclick="go(\'lab-tests\')">📋 كتالوج الفحوصات</button>':'')
  +'</div>';
 h+='<div class=quick noprint><select onchange="labSt=this.value;render()">'
  +[['open','الشغل المفتوح'],['requested','مطلوب'],['collected','تم السحب'],['resulted','نتيجة مسجّلة'],
    ['verified','معتمدة'],['delivered','اتسلّمت'],['all','كل الطلبات']]
    .map(([k,v])=>'<option value="'+k+'" '+(st===k?'selected':'')+'>'+v+'</option>').join('')
  +'</select></div>';
 h+='<div class=sec><table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>النوع</th><th>الفحوصات</th><th>الحالة</th><th></th></tr>'
  +(L.length?L.slice(0,120).map(o=>{const p=pat(s,o.patient);
   return '<tr><td>'+esc(o.no||o.id)+'</td><td>'+fdate(o.date)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td>'
   +'<td>'+ordKindTxt2(o.kind)+'</td><td><small>'+esc(ordItemsTxt(o))+'</small></td>'
   +'<td>'+esc(ordStTxt(o))+'</td><td><button class="add sm" onclick="go(\'lab-'+o.id+'\')">فتح</button></td></tr>'}).join('')
   :'<tr><td colspan=7><small class=hint>لا توجد طلبات في الفلتر ده.</small></td></tr>')
  +'</table></div>';
 return h}

/* ---------- شاشة الطلب الكاملة ---------- */
function VLabOrder(id){const s=store(),o=(s.orders||[]).find(x=>x.id===+id);
 if(!o)return '<p class=hint>الطلب غير موجود. <a href="#" onclick="go(\'lab\');return false">رجوع</a></p>';
 const p=pat(s,o.patient),isRad=(o.kind||'lab')==='rad';
 const items=o.items||[];
 let h='<div class=crumb><a href="#" onclick="go(\'lab\');return false">← المعمل والأشعة</a></div>';
 h+='<div class=panel><h3>'+(isRad?'🩻':'🧪')+' طلب '+esc(o.no||o.id)+' — '+esc(ordKindTxt2(o.kind))+'</h3>'
  +'<div class=invrow><span class=no>'+fdate(o.date)+'</span><span class=m><b>'+esc(p?p.name:'—')+'</b><br><small>'
  +esc([p&&p.phone,o.notes].filter(Boolean).join(' · '))+'</small></span><b>'+esc(ordStTxt(o))+'</b></div>';
 if(p)h+='<p class=hint>ملف المريض: <a href="#" onclick="go(\'patient-'+p.id+'\');return false">'+esc(p.no||p.id)+'</a>'
  +(o.invoiced?' · <span class=tag>متحمّل على فاتورة</span>':' · <span class=tag>ليس على فاتورة</span>')+'</p>';
 h+='<table class=ptbl><tr><th>الفحص</th><th>السعر</th><th>النتيجة</th><th>الوحدة</th><th>المعدل</th><th></th></tr>'
  +items.map(i=>'<tr><td><b>'+esc(i.name)+'</b></td><td>'+num(i.price||0)+'</td><td>'+esc(i.value==null?'—':i.value)+'</td>'
   +'<td>'+esc(i.unit||'')+'</td><td>'+esc(i.range||'')+'</td>'
   +'<td>'+(i.flag==='high'?'<span class=over>عالي</span>':(i.flag==='low'?'<span class=over>منخفض</span>':(i.value?'طبيعي':'')))+'</td></tr>').join('')
  +'</table>';
 if(isRad&&(o.findings||o.impression)){
  h+='<h4>تقرير الأشعة</h4><p class=hint><b>الوصف:</b> '+esc(o.findings||'—')+'</p>'
   +(o.impression?'<p class=hint><b>الانطباع:</b> '+esc(o.impression)+'</p>':'')
   +(o.radBy?'<p class=hint>الطبيب: '+esc(o.radBy)+'</p>':'')}
 h+='<div class=fbtns>';
 const st=o.status||'requested';
 if(st==='requested'&&canAct('labDraw'))h+='<button class="add sm" onclick="labDraw('+o.id+')">🧫 تم سحب العينة</button> ';
 if(['requested','collected'].includes(st)&&canAct('labResult'))h+='<button class="add sm" onclick="go(\'labres-'+o.id+'\')">✍ إدخال النتيجة</button> ';
 if(st==='resulted'&&canAct('labVerify'))h+='<button class="add sm" onclick="labVerify('+o.id+')">✔ اعتماد النتيجة</button> ';
 if(st==='verified'&&canAct('labResult'))h+='<button class="add sm" onclick="go(\'labres-'+o.id+'\')">✍ تعديل النتيجة</button> ';
 if(['verified','delivered'].includes(st)&&canAct('labResult'))h+='<button class="add sm grey" onclick="labDeliver('+o.id+')">📤 تم التسليم</button> ';
 if(ordHasResult(o))h+='<button class="add sm grey" onclick="'+(isRad?'printRadReport':'printLabResult')+'('+o.id+')">'+ICO.printer+' طباعة التقرير</button> ';
 h+='<button class="add sm grey" onclick="go(\'lab\')">رجوع</button></div>';
 h+='</div>';
 return h}

/* ---------- إدخال النتائج ---------- */
function VLabResult(id){const s=store(),o=(s.orders||[]).find(x=>x.id===+id);
 if(!o)return '<p class=hint>الطلب غير موجود.</p>';
 if(!canAct('labResult'))return '<p class=hint>غير مسموح لك بإدخال نتايج.</p>';
 const isRad=(o.kind||'lab')==='rad';
 let rows='';
 (o.items||[]).forEach((i,n)=>{
  rows+='<tr><td><b>'+esc(i.name)+'</b></td>'
   +(isRad?'<td colspan=4><input name=note'+n+' value="'+esc(i.note||'')+'" placeholder="ملاحظة"></td>'
    :'<td><input name=val'+n+' value="'+esc(i.value==null?'':i.value)+'" placeholder="القيمة"></td>'
     +'<td><input name=unit'+n+' value="'+esc(i.unit||'')+'" placeholder="الوحدة" style="width:90px"></td>'
     +'<td><input name=range'+n+' value="'+esc(i.range||'')+'" placeholder="المعدل الطبيعي" style="width:120px"></td>'
     +'<td style="text-align:center"><input type=checkbox name=crit'+n+' '+(i.crit?'checked':'')+' title="نتيجة حرجة"></td>')
   +'</tr>'});
 let h='<div class=crumb><a href="#" onclick="go(\'lab-'+o.id+'\');return false">← الطلب</a></div>'
  +'<form class=fcard onsubmit="labSaveResult(event,'+o.id+')"><h3>'+(isRad?'🩻 تقرير أشعة':'🧪 نتيجة تحاليل')+' — طلب '+esc(o.no||o.id)+'</h3>'
  +'<p class=hint>'+esc((pat(s,o.patient)||{}).name||'')+' · '+fdate(o.date)+'</p>';
 if(isRad){
  h+='<label>الوصف (Findings)<textarea name=findings rows=4 placeholder="وصف ما ظهر في الأشعة">'+esc(o.findings||'')+'</textarea></label>'
   +'<label>الانطباع (Impression)<textarea name=impression rows=3 placeholder="الخلاصة">'+esc(o.impression||'')+'</textarea></label>'
   +'<label>الطبيب المُقرِّر<input name=radBy value="'+esc(o.radBy||(curUser()||{}).name||'')+'"></label>'
   +'<table class=ptbl><tr><th>الفحص</th><th>ملاحظة</th></tr>'+rows+'</table>';
 }else{
  h+='<table class=ptbl><tr><th>الفحص</th><th>القيمة</th><th>الوحدة</th><th>المعدل الطبيعي</th><th style="width:70px">⚠️ حرجة</th></tr>'+rows+'</table>'
   +'<p class=hint>علّم «حرجة» على أي نتيجة محتاجة إبلاغ فوري للدكتور — هتظهر في قايمة النتائج الحرجة على شاشة المعمل لحد ما حد يقرّها.</p>'
   +'<label>ملاحظات المعمل<textarea name=labNote rows=2>'+esc(o.labNote||'')+'</textarea></label>';
 }
 h+='<div class=fbtns><button class=add>حفظ النتيجة</button>'
  +'<button class="add grey" type=button onclick="go(\'lab-'+o.id+'\')">رجوع</button></div></form>';
 /* 0.36.21: مرفقات النتيجة (صور/PDF) */
 const ats=(o.files||[]);
 h+='<div class=sec><h3>📎 مرفقات النتيجة ('+ats.length+')</h3>';
 h+=ats.length?ats.map((f2,ix)=>'<div class=invrow><span class=no>'+esc(f2.name||'ملف')+'</span>'
   +'<span class=m><small>'+esc(f2.at||'')+' — '+esc(f2.by||'')+(f2.canceled?' — <b style="color:#b42318">ملغي: '+esc(f2.cancelReason||'')+'</b>':'')+'</small></span>'
   +(f2.canceled?'':('<button class="add sm" onclick="labFileOpen('+o.id+','+ix+')">فتح</button> '
   +(canAct('labResult')?'<button class="add sm grey" onclick="labFileDel('+o.id+','+ix+')">إلغاء</button>':'')))+'</div>').join('')
  :'<p class=hint>لا توجد مرفقات.</p>';
 if(canAct('labResult'))h+='<button class="add sm" onclick="labFileUp('+o.id+')">📎 إضافة مرفق (صورة/PDF)</button>';
 h+='</div>';
 return h}
window.labFileUp=id=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*,application/pdf';
 inp.onchange=()=>{const f=(inp.files||[])[0];if(!f)return;
  if(f.size>700000)return warn('الملف كبير — الحد ٧٠٠ ك.ب. صغّر الصورة أو ارفع PDF مضغوط.','المرفق');
  const rd=new FileReader();rd.onload=()=>{const s=store(),o=(s.orders||[]).find(x=>+x.id===+id);if(!o)return;
   o.files=o.files||[];
   o.files.push({name:f.name,type:f.type,data:String(rd.result||''),at:new Date().toISOString().slice(0,16).replace('T',' '),by:(curUser()||{}).name||''});
   AUD('edit','طلب',o.id,'إضافة مرفق نتيجة — '+f.name);save(s);render();toast('اتضاف المرفق')};
  rd.readAsDataURL(f)};
 inp.click()};
window.labFileOpen=(id,ix)=>{const s=store(),o=(s.orders||[]).find(x=>+x.id===+id);if(!o||!o.files||!o.files[ix])return;
 const f2=o.files[ix];
 const w=window.open('','_blank');if(!w)return warn('المتصفح منع فتح النافذة','المرفق');
 if(String(f2.type||'').indexOf('pdf')>=0)w.document.write('<html dir=rtl><body style="margin:0"><iframe src="'+f2.data+'" style="border:0;width:100%;height:100vh"></iframe></body></html>');
 else w.document.write('<html dir=rtl><body style="margin:0;text-align:center"><img src="'+f2.data+'" style="max-width:100%" alt=""></body></html>');
 w.document.close()};
window.labFileDel=async(id,ix)=>{const s=store(),o=(s.orders||[]).find(x=>+x.id===+id);if(!o||!o.files||!o.files[ix])return;
 if(!canAct('labResult'))return toast('غير مسموح');
 const f2=o.files[ix];if(f2.canceled)return toast('المرفق ملغي بالفعل');
 /* 0.36.58: ممنوع الحذف النهائي — إلغاء بسبب والسطر يفضل في الطلب */
 if(!(await ask('المرفق «'+esc(f2.name||'')+'» هيتلغي بسبب ويفضل مسجل في الطلب (مش هيتفتح تاني).','إلغاء المرفق؟','كمّل')))return;
 const why=await prompt2('سبب إلغاء المرفق (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإلغاء','سبب الإلغاء');
 f2.canceled=1;f2.cancelReason=String(why).trim();f2.cancelBy=(curUser()||{}).name||'';f2.cancelAt=NOWT();
 AUD('cancel','طلب',o.id,'إلغاء مرفق نتيجة '+f2.name+' — السبب: '+f2.cancelReason);
 save(s);render();toast('اتلغى المرفق والسجل محفوظ')};
window.labSaveResult=function(ev,id){ev.preventDefault();
 if(!canAct('labResult'))return toast('غير مسموح');
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 const f=new FormData(ev.target),isRad=(o.kind||'lab')==='rad';
 (o.items||[]).forEach((i,n)=>{
  if(isRad){i.note=String(f.get('note'+n)||'').trim()}
  else{
   const v=String(f.get('val'+n)||'').trim();
   i.value=v;i.unit=String(f.get('unit'+n)||'').trim();i.range=String(f.get('range'+n)||'').trim();
   i.flag=labFlag(v,i.range);i.done=!!v;i.crit=!!f.get('crit'+n);
  }});
 if(isRad){o.findings=String(f.get('findings')||'').trim();o.impression=String(f.get('impression')||'').trim();
  o.radBy=String(f.get('radBy')||'').trim()}
 else{o.labNote=String(f.get('labNote')||'').trim()}
 o.status='resulted';o.resultedAt=NOWT();o.resultedBy=(curUser()||{}).name||'';
 const critNow=!isRad&&(o.items||[]).some(i=>i.crit);
 if(critNow&&!o.crit){o.crit=true;o.critAt=NOWT();o.critBy=(curUser()||{}).name||'';o.critAck=null;
  AUD('critLab','نتيجة حرجة',o.id,'نتيجة حرجة — طلب '+(o.no||o.id)+' — '+((pat(s,o.patient)||{}).name||''))}
 if(!critNow)o.crit=false;
 AUD('labResult','نتيجة',o.id,'نتيجة '+(isRad?'أشعة':'تحاليل')+' — طلب '+(o.no||o.id));
 save(s);toast('اتحفظت النتيجة');go('lab-'+o.id)};
function labFlag(v,range){
 const n=parseFloat(String(v).replace(/[^0-9.\-]/g,''));
 if(isNaN(n))return '';
 const m=String(range||'').match(/([0-9.]+)\s*[-–]\s*([0-9.]+)/);
 if(!m)return '';
 const lo=parseFloat(m[1]),hi=parseFloat(m[2]);
 if(n<lo)return 'low';if(n>hi)return 'high';return 'normal'}
window.labDraw=async function(id){
 if(!canAct('labDraw'))return toast('غير مسموح');
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 if(!(await ask('هيتسجل إن العينة اتسحبت.','تأكيد','اتسحبت')))return;
 o.status='collected';o.collectedAt=NOWT();
 AUD('labDraw','سحب عينة',o.id,'طلب '+(o.no||o.id));save(s);render();toast('تم التسجيل سحب العينة')};
window.labVerify=async function(id){
 if(!canAct('labVerify'))return toast('غير مسموح');
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 if(!(await ask('النتيجة هتتعتمد وتقفل للتعديل بدون اعتماد جديد.','اعتماد النتيجة؟','اعتمد')))return;
 o.status='verified';o.verifiedAt=NOWT();o.verifiedBy=(curUser()||{}).name||'';
 AUD('labVerify','اعتماد نتيجة',o.id,'طلب '+(o.no||o.id));save(s);render();toast('اتعمدت')};
window.labDeliver=async function(id){
 if(!canAct('labResult'))return toast('غير مسموح');
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 o.status='delivered';o.deliveredAt=NOWT();
 AUD('labDeliver','تسليم نتيجة',o.id,'طلب '+(o.no||o.id));save(s);render();toast('تم التسجيل التسليم')};

/* ---------- كتالوج الفحوصات ---------- */
window.labSyncAsk=()=>{const s=store();if(!canAct('labTest')&&!isAdmin())return toast('غير مسموح');
 const n=labSync(s);save(s);render();
 toast(n?('اتضافت '+n+' خدمة لكتالوج الفحوصات'):'مفيش خدمات جديدة محتاجة مزامنة')};
function VLabTests(){const s=store();
 if(!canAct('labTest')&&!isAdmin())return '<p class=hint>كتالوج الفحوصات وأسعارها صلاحية «كتالوج الفحوصات» — مش مسموح.</p>';
 labSeed(s);
 const L=labList(s).slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat))||String(a.name).localeCompare(String(b.name),'ar'));
 let h='<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
  +'<div class=mtop><h3>📋 كتالوج الفحوصات ('+L.length+')</h3>'
  +'<button class="add sm" onclick="labSyncAsk()">🔄 مزامنة من الخدمات</button>'
  +'<button class="add sm grey" onclick="printLabCatalog()">'+ICO.printer+' طباعة قائمة الأسعار</button></div>';
 h+='<div class=panel><table class=ptbl><tr><th>الفحص</th><th>النوع</th><th>السعر</th><th>كود UHIA</th><th>العينة</th><th>الوحدة</th><th>المعدل</th><th>دقايق</th><th></th></tr>'
  +L.map(t=>'<tr><td><b>'+esc(t.name)+'</b></td><td>'+esc(t.cat)+'</td>'
   +'<td><input value="'+(+t.price||0)+'" type=number min=0 step=0.01 style="width:90px" onchange="labTset('+t.id+',\'price\',this.value)"></td>'
   +'<td><input value="'+esc(t.uhia||'')+'" placeholder="كود الهيئة" dir=ltr style="width:120px" onchange="labTset('+t.id+',\'uhia\',this.value)"></td>'
   +'<td><input value="'+esc(t.sample||'')+'" style="width:90px" onchange="labTset('+t.id+',\'sample\',this.value)"></td>'
   +'<td><input value="'+esc(t.unit||'')+'" style="width:80px" onchange="labTset('+t.id+',\'unit\',this.value)"></td>'
   +'<td><input value="'+esc(t.range||'')+'" style="width:110px" onchange="labTset('+t.id+',\'range\',this.value)"></td>'
   +'<td><input value="'+(+t.mins||60)+'" type=number min=5 step=5 style="width:70px" onchange="labTset('+t.id+',\'mins\',this.value)"></td>'
   +'<td><button class=x onclick="labTdel('+t.id+')">✕</button></td></tr>').join('')
  +'</table>'
  +'<form class=inl onsubmit="labTadd(event)"><input name=name placeholder="اسم الفحص" required>'
  +'<select name=cat><option value=تحاليل>تحاليل</option><option value=أشعة>أشعة</option></select>'
  +'<input name=price type=number min=0 step=0.01 placeholder="السعر">'
  +'<input name=sample placeholder="العينة (دم/بول)">'
  +'<input name=unit placeholder="الوحدة">'
  +'<input name=range placeholder="المعدل الطبيعي">'
  +'<button class=add>＋ أضف فحص</button></form></div>';
 return h}
window.labTset=function(id,k,v){
 if(!canAct('orderAdd'))return toast('غير مسموح');
 const s=store();labSeed(s);const t=labT(s,id);if(!t)return;
 t[k]=(k==='price'||k==='mins')?(+v||0):String(v||'').trim();
 AUD('labTest','تعديل فحص',id,t.name+' — '+k);save(s);toast('اتحفظ')};
window.labTadd=function(ev){ev.preventDefault();
 if(!canAct('orderAdd'))return toast('غير مسموح');
 const s=store();labSeed(s);const f=Object.fromEntries(new FormData(ev.target));
 const name=String(f.name||'').trim();if(!name)return warn('أدخل اسم الفحص','الاسم');
 const t={id:nid(s,'labTests'),name,cat:String(f.cat||'تحاليل'),price:+f.price||0,sample:String(f.sample||'').trim(),
  tube:'',unit:String(f.unit||'').trim(),range:String(f.range||'').trim(),mins:60,cc:0,active:1};
 s.labTests.push(t);AUD('labTest','إضافة فحص',t.id,t.name);save(s);render();toast('تمت الإضافة')};
window.labTdel=async function(id){
 if(!canAct('orderAdd'))return toast('غير مسموح');
 const s=store(),t=labT(s,id);if(!t)return;
 if(!(await ask('سيُحذف من الكتالوج (الطلبات القديمة لن تتأثر).','حذف '+t.name+'؟','احذف')))return;
 s.labTests=(s.labTests||[]).filter(x=>x.id!==+id);
 AUD('labTest','حذف فحص',id,t.name);save(s);render();toast('اتحذف')};

/* ---------- الطباعة A4 ---------- */
function printLabResult(id){
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 const p=pat(s,o.patient)||{};
 const rows=(o.items||[]).map(i=>[esc(i.name),esc(i.value==null?'':i.value),esc(i.unit||''),esc(i.range||''),
  i.flag==='high'?{html:'<b>عالي</b>'}:i.flag==='low'?{html:'<b>منخفض</b>'}:i.value?'طبيعي':'']);
 const html=PRINT.doc({title:'تقرير تحاليل طبية',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'رقم الملف: '+esc(p.no||'—'),'التاريخ: '+fdate(o.date),'طلب رقم: '+esc(o.no||o.id)],
  body:PRINT.tbl([{t:'الفحص'},{t:'النتيجة'},{t:'الوحدة'},{t:'المعدل الطبيعي'},{t:'الحالة'}],rows)
   +(o.labNote?'<div class=inv-note>ملاحظات: '+esc(o.labNote)+'</div>':''),
  signs:['فني المعمل',(o.verifiedBy?'اعتماد: '+o.verifiedBy:'المسؤول')]});
 accPrint(html,'تقرير تحاليل')}
function printRadReport(id){
 const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 const p=pat(s,o.patient)||{};
 const body='<div class=sec><h4>الفحص</h4><p>'+esc(ordItemsTxt(o))+'</p></div>'
  +'<div class=sec><h4>الوصف</h4><p>'+esc(o.findings||'—')+'</p></div>'
  +'<div class=sec><h4>الانطباع</h4><p>'+esc(o.impression||'—')+'</p></div>';
 const html=PRINT.doc({title:'تقرير أشعة',sub:s.cfg.name,
  meta:['المريض: '+esc(p.name||'—'),'رقم الملف: '+esc(p.no||'—'),'التاريخ: '+fdate(o.date),'طلب رقم: '+esc(o.no||o.id)],
  body:body,signs:[(o.radBy||'طبيب الأشعة')]});
 accPrint(html,'تقرير أشعة')}
function printLabCatalog(){
 const s=store();labSeed(s);
 const L=labList(s).slice().sort((a,b)=>String(a.cat).localeCompare(String(b.cat))||String(a.name).localeCompare(String(b.name),'ar'));
 const rows=L.map(t=>[esc(t.name),esc(t.cat),esc(t.sample||''),esc(t.unit||''),esc(t.range||''),num(t.price||0)]);
 const html=PRINT.doc({title:'قائمة أسعار التحاليل والأشعة',sub:s.cfg.name,meta:['حتى '+fdate(TODAY())],
  body:PRINT.tbl([{t:'الفحص'},{t:'النوع'},{t:'العينة'},{t:'الوحدة'},{t:'المعدل'},{t:'السعر'}],rows),
  signs:['المعمل','المدير المالي']});
 accPrint(html,'قائمة أسعار الفحوصات')}

/* ---------- تقرير المعمل والأشعة ---------- */
function VRepLab(){const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const O=(s.orders||[]).filter(o=>inM(o.date));
 const lab=O.filter(o=>(o.kind||'lab')==='lab'),rad=O.filter(o=>(o.kind||'lab')==='rad');
 const done=O.filter(o=>['resulted','verified','delivered'].includes(o.status));
 const pend=O.filter(o=>['requested','collected'].includes(o.status));
 const val=o=>r2((o.items||[]).reduce((t,i)=>t+(+i.price||0),0));
 const sum=o=>r2(O.filter(o=>(o.kind||'lab')===o.kind).reduce((t,x)=>t+val(x),0));
 const revLab=r2(lab.reduce((t,o)=>t+val(o),0)),revRad=r2(rad.reduce((t,o)=>t+val(o),0));
 const avgMin=(()=>{const xs=done.filter(o=>o.collectedAt&&o.resultedAt);
  if(!xs.length)return 0;let t=0,n=0;
  xs.forEach(o=>{const a=new Date(o.date+'T'+(o.collectedAt||'00:00'));const b=new Date(o.date+'T'+(o.resultedAt||'00:00'));
   const d=(b-a)/60000;if(isFinite(d)&&d>=0){t+=d;n++}});
  return n?Math.round(t/n):0})();
 let h='<div class=mtop><h3>📊 تقرير المعمل والأشعة</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=quick noprint><button class="add" onclick="printRepLab()">'+ICO.printer+' طباعة A4</button>'
  +'<button class="add grey" onclick="go(\'lab\')">رجوع</button></div>';
 h+='<div class=cards><div class=card><small>طلبات تحاليل</small><b>'+lab.length+'</b></div>'
  +'<div class=card><small>طلبات أشعة</small><b>'+rad.length+'</b></div>'
  +'<div class=card><small>إيراد التحاليل</small><b>'+num(revLab)+'</b></div>'
  +'<div class=card><small>إيراد الأشعة</small><b>'+num(revRad)+'</b></div>'
  +'<div class=card><small>نتايج خلصت</small><b>'+done.length+'</b></div>'
  +'<div class=card><small>غير منفَّذ</small><b class="'+(pend.length?'over':'')+'">'+pend.length+'</b></div>'
  +'<div class=card><small>متوسط زمن النتيجة</small><b>'+(avgMin?avgMin+' دقيقة':'—')+'</b></div></div>';
 if(pend.length){
  h+='<div class=sec><h3>طلبات معلّقة ما خلصتش</h3><table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>النوع</th><th>الحالة</th></tr>'
   +pend.slice(0,40).map(o=>'<tr><td>'+esc(o.no||o.id)+'</td><td>'+fdate(o.date)+'</td>'
    +'<td>'+esc((pat(s,o.patient)||{}).name||'—')+'</td><td>'+ordKindTxt2(o.kind)+'</td><td>'+esc(ordStTxt(o))+'</td></tr>').join('')
   +'</table></div>'}
 return h}
function printRepLab(){
 const s=store(),m=repMonth,r=accRange(m);
 const inM=d=>String(d||'')>=r.from&&String(d||'')<=r.to;
 const O=(s.orders||[]).filter(o=>inM(o.date));
 const lab=O.filter(o=>(o.kind||'lab')==='lab'),rad=O.filter(o=>(o.kind||'lab')==='rad');
 const val=o=>r2((o.items||[]).reduce((t,i)=>t+(+i.price||0),0));
 const revLab=r2(lab.reduce((t,o)=>t+val(o),0)),revRad=r2(rad.reduce((t,o)=>t+val(o),0));
 const rows=O.map(o=>[esc(o.no||o.id),fdate(o.date),esc((pat(s,o.patient)||{}).name||'—'),ordKindTxt2(o.kind),
  esc(ordItemsTxt(o)),esc(ordStTxt(o)),num(val(o))]);
 const html=PRINT.doc({title:'تقرير المعمل والأشعة',sub:s.cfg.name,meta:['من '+fdate(r.from)+' إلى '+fdate(r.to)],
  body:PRINT.tbl([{t:'رقم'},{t:'التاريخ'},{t:'المريض'},{t:'النوع'},{t:'الفحوصات'},{t:'الحالة'},{t:'القيمة'}],rows),
  totals:[{k:'عدد طلبات التحاليل',v:lab.length},{k:'إيراد التحاليل',v:revLab},
   {k:'عدد طلبات الأشعة',v:rad.length},{k:'إيراد الأشعة',v:revRad},
   {k:'إجمالي إيراد المعمل والأشعة',v:r2(revLab+revRad),grand:true}],
  signs:['المعمل','الأشعة','المدير المالي']});
 accPrint(html,'تقرير المعمل والأشعة')}

/* ============================================================
   0.8.0: الجرد (مخزن وصيدلية) + العهدة
   - جرد كامل / تصنيف / أصناف مختارة، ورقة جرد A4 (بدون الرصيد
     الدفتري — عدّ أعمى)، شاشة إدخال الأعداد، اعتماد يعمل تسوية
     وحركة مخزون وقيد محاسبي، وقفل الجرد بعد الاعتماد.
   - تجميد حركة المخزون للأصناف الذي في جرد مفتوح.
   - عهدة: تسليم صنف/جهاز لموظف، ورقة عهدة A4، إرجاع، وتقرير.
   ============================================================ */
const CUST_ST={open:'مفتوحة',closed:'مقفولة'};
function countById(s,id){return (s.counts||[]).find(x=>+x.id===+id)||null}
function countOpenList(s){return (s.counts||[]).filter(c=>c.status==='open')}
function countScopeItems(s,c){
 const all=(s.items||[]).slice();
 if(!c||!c.scope)return all;
 const sc=c.scope;
 if(sc.kind==='cat')return all.filter(i=>String(i.cat||'')===String(sc.cat||''));
 if(sc.kind==='items'){const ids=(sc.items||[]).map(String);return all.filter(i=>ids.includes(String(i.id)))}
 return all}
function countScopeTxt(s,c){
 if(!c||!c.scope)return 'كل الأصناف';
 const sc=c.scope;
 if(sc.kind==='cat')return 'تصنيف: '+(sc.cat||'—');
 if(sc.kind==='items')return 'أصناف مختارة ('+(sc.items||[]).length+')';
 return 'كل الأصناف'}
function countLockFor(s,itemIds){
 const ids=(itemIds||[]).map(Number).filter(x=>x>0);
 if(!ids.length)return null;
 for(const c of countOpenList(s)){
  if(c.freeze===false)continue;
  const inScope=countScopeItems(s,c).map(i=>+i.id);
  if(ids.some(id=>inScope.includes(id)))return c}
 return null}
const countLockMsg=c=>'يوجد جرد قائم ('+(c.no||'')+') والحركة موقفة على أصنافه لحد ما يتم اعتماده أو إلغاؤه';
function countMoved(s,c){
 const out=[];
 for(const l of (c.lines||[])){
  const cur=stockQty(s,l.item);
  if(+cur!==+(+l.book||0))out.push({item:l.item,book:+l.book||0,cur})}
 return out}
function countCatId(s){
 const c=(s.expCats||[]).find(x=>String(x.name||'').indexOf('فروق جرد')===0);
 return c?+c.id:0}
function countLossAccId(s){
 const a=(s.accounts||[]).find(x=>String(x.code)==='5395');
 return a?+a.id:0}
function _ensureCountSetup(s){
 if(!Array.isArray(s.expCats))s.expCats=[];
 if(!(s.expCats||[]).some(x=>String(x.name||'').indexOf('فروق جرد')===0))
  s.expCats.push({id:nid(s,'expCats'),name:'فروق جرد',fixed:false});
 if(!Array.isArray(s.accounts))s.accounts=[];
 if(!(s.accounts||[]).some(x=>String(x.code)==='5395'))
  s.accounts.push({id:nid(s,'accounts'),code:'5395',name:'فروق جرد',type:'expense',nature:'مدين'});
}

/* ---------- شاشة قائمة الجرد ---------- */
let cntQ='';
function VCounts(){const s=store();
 const all=(s.counts||[]).slice().sort((a,b)=>b.id-a.id);
 const open=countOpenList(s);
 const done=all.filter(c=>c.status==='approved');
 const last=done[0];
 let h='<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
  +'<div class=mtop><h3>📋 جرد المخزن والصيدلية ('+all.length+')</h3>'
  +(canAct('countDo')?'<button class=add onclick="go(\'count-new\')">➕ جرد جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>جرد مفتوح</small><b class="'+(open.length?'over':'')+'">'+open.length+'</b></div>'
  +'<div class=card><small>جرد معتمد</small><b>'+done.length+'</b></div>'
  +'<div class=card><small>قيمة فروق آخر جرد</small><b>'+(last?num(last.tot||0):'—')+'</b></div></div>';
 if(!all.length)h+='<p class=hint>لا توجد جرد. اضغط «جرد جديد» تختار النطاق وتطبع ورقة الجرد.</p>';
 else h+='<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>النطاق</th><th>الذي عدّ</th><th>الحالة</th><th>قيمة الفرق</th><th></th></tr>'
  +all.slice(0,200).map(c=>{
   const st=c.status==='approved'?'<span class=ok>معتمد</span>':(c.status==='cancelled'?'<span class=hint>ملغي</span>':'<span class=over>مفتوح</span>');
   return '<tr><td><b>'+esc(c.no||'')+'</b></td><td>'+fdate(c.date)+'</td><td>'+esc(countScopeTxt(s,c))+'</td>'
   +'<td>'+esc(c.by||'')+'</td><td>'+st+'</td><td>'+(c.status==='approved'?num(c.tot||0):'—')+'</td>'
   +'<td><button class="add sm" onclick="go(\'count-'+c.id+'\')">عرض</button></td></tr>'}).join('')+'</table>';
 return h}

/* ---------- جرد جديد ---------- */
function VCountNew(){const s=store();
 const cats=[...new Set((s.items||[]).map(i=>String(i.cat||'').trim()).filter(Boolean))];
 let h='<div class=crumb><a href="#" onclick="go(\'stocktake\');return false">← الجرد</a></div>'
  +'<form class=fcard onsubmit="countNew(event)"><h3>📋 جرد جديد</h3>'
  +'<label>نطاق الجرد<select name=kind onchange="countKind(this.value)">'
  +'<option value=all>كل الأصناف ('+(s.items||[]).length+')</option>'
  +'<option value=cat>تصنيف معين</option>'
  +'<option value=items>أصناف مختارة</option></select></label>'
  +'<div id=kc-cat style="display:none"><label>التصنيف<select name=cat><option value="">— اختر —</option>'
  +cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select></label></div>'
  +'<div id=kc-items style="display:none"><label>الأصناف المختارة</label><div class=chklist>'
  +(s.items||[]).map(i=>'<label class=chk><input type=checkbox name=it value="'+i.id+'"> '+esc(i.name)+(i.unit?' <small class=hint>('+esc(i.unit)+')</small>':'')+'</label>').join('')
  +'</div></div>'
  +'<label class=chk><input type=checkbox name=freeze checked> أوقف حركة المخزون على أصناف الجرد لحد ما يتم اعتماده</label>'
  +'<label>ملاحظات (اختياري)<input name=note placeholder="مثال: جرد نهاية الشهر"></label>'
  +'<div class=fbtns><button class=add>ابدأ الجرد واطبع الورقة</button><button class="add grey" type=button onclick="go(\'stocktake\')">رجوع</button></div></form>';
 return h}
window.countKind=k=>{
 const a=document.getElementById('kc-cat'),b=document.getElementById('kc-items');
 if(a)a.style.display=(k==='cat')?'':'none';
 if(b)b.style.display=(k==='items')?'':'none'};

/* ---------- شاشة الجرد ---------- */
function VCount(id){const s=store(),c=countById(s,id);
 if(!c)return '<p class=hint>الجرد غير موجود. <a href="#" onclick="go(\'stocktake\');return false">رجوع</a></p>';
 const its=countScopeItems(s,c);
 const lines=(c.lines||[]);
 const open=c.status==='open';
 const counted=lines.filter(l=>l.actual!=null&&l.actual!=='').length;
 const moved=open?countMoved(s,c):[];
 const val=lines.reduce((t,l)=>{if(l.actual==null||l.actual==='')return t;const it=item(s,l.item)||{};return t+r2(((+l.actual||0)-stockQty(s,l.item))*(+it.buy||0))},0);
 let h='<div class=crumb><a href="#" onclick="go(\'stocktake\');return false">← الجرد</a></div>'
  +'<div class=mtop><h3>📋 جرد '+(c.no||'')+' — '+esc(countScopeTxt(s,c))+'</h3>'
  +'<button class="add sm grey" onclick="printCountSheet('+c.id+')">'+ICO.printer+' ورقة الجرد</button></div>';
 h+='<div class=cards><div class=card><small>أصناف الجرد</small><b>'+num(lines.length)+'</b></div>'
  +'<div class=card><small>اتعدّت</small><b id=c-cnt>'+num(counted)+'</b></div>'
  +'<div class=card><small>قيد الانتظار</small><b id=c-left>'+num(lines.length-counted)+'</b></div>'
  +'<div class=card><small>قيمة الفرق</small><b id=c-val>'+num(val)+'</b></div></div>';
 if(open&&moved.length)h+='<div class=warnbox>⚠️ يوجد '+moved.length+' صنف تغيّر رصيده بعد بدء الجرد (حركة حصلت). سيُحسب الفرق على الرصيد الحالي وقت الاعتماد.</div>';
 if(c.status==='approved')h+='<div class=okbox>✅ الجرد معتمد بواسطة '+esc(c.approvedBy||'')+' — '+(c.approveDate?fdate(c.approveDate):'')+'. الجرد مقفول ومينفعش يتعدل.</div>';
 if(c.status==='cancelled')h+='<div class=warnbox>الجرد هذا ملغي — لا توجد أي تسوية اتعملت منه.</div>';
 h+='<div class=progress><div id=c-bar class=bar style="width:'+(lines.length?Math.round(counted*100/lines.length):0)+'%"></div></div>';
 if(open)h+='<div class=filters><input placeholder="🔍 بحث بالصنف" value="'+esc(cntQ)+'" oninput="cntFilter(this.value)"></div>';
 const q=cntQ.trim().toLowerCase();
 let rows=lines;
 if(q)rows=rows.filter(l=>{const it=item(s,l.item)||{};return String(it.name||'').toLowerCase().includes(q)||String(it.cat||'').toLowerCase().includes(q)});
 h+='<table class="ptbl cnt-tbl"><tr><th>الصنف</th><th>دفتري</th><th>فعلي</th><th>الفرق</th><th>القيمة</th><th>ملاحظات</th></tr>'
  +rows.slice(0,600).map(l=>{const it=item(s,l.item)||{},cur=stockQty(s,l.item),cost=+it.buy||0;
   const has=(l.actual!=null&&l.actual!=='');
   const diff=has?r2((+l.actual||0)-cur):0;
   const dv=has?r2(diff*cost):0;
   const cls=!has?'':(diff>0?'up':(diff<0?'over':''));
   return '<tr><td><b>'+esc(it.name||'—')+'</b>'+(it.unit?' <small class=hint>'+esc(it.unit)+'</small>':'')+'</td>'
   +'<td>'+num(cur)+'</td>'
   +'<td>'+(open?'<input class=cntin type=number step=1 min=0 value="'+(has?l.actual:'')+'" oninput="countDiff('+c.id+','+l.item+',this.value)" onchange="countSetActual('+c.id+','+l.item+',this.value)">':(has?num(l.actual):'—'))+'</td>'
   +'<td id=df-'+l.item+' class="'+cls+'">'+(has?((diff>0?'+':'')+num(diff)):'—')+'</td>'
   +'<td id=dv-'+l.item+'>'+(has?num(dv):'—')+'</td>'
   +'<td>'+(open?'<input class=cntin type=text value="'+esc(l.note||'')+'" onchange="countSetNote('+c.id+','+l.item+',this.value)">':esc(l.note||''))+'</td></tr>'}).join('')
  +'</table>';
 if(open){
  h+='<div class=panel noprint style="margin-top:12px">'
  +(canAct('countApprove')?'<button class=add onclick="countApprove('+c.id+')">✅ اعتماد الجرد وعمل التسوية</button> ':'<p class=hint>اعتماد الجرد بيتعمل من المدير.</p>')
  +(canAct('countApprove')?'<button class="add grey" onclick="countCancel('+c.id+')">إلغاء الجرد</button>':'')+'</div>'}
 else if(c.status==='approved')h+='<div class=panel noprint style="margin-top:12px"><button class="add sm grey" onclick="printCountAdj('+c.id+')">'+ICO.printer+' إشعار تسوية الجرد</button></div>';
 return h}
window.cntFilter=v=>{cntQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.countDiff=(cid,iid,v)=>{const s=store(),c=countById(s,cid);if(!c||c.status!=='open')return;
 const l=(c.lines||[]).find(x=>+x.item===+iid);if(!l)return;
 const raw=String(v==null?'':v).trim();
 const has=raw!=='';
 const it=item(s,l.item)||{},cur=stockQty(s,l.item),diff=has?r2((+raw||0)-cur):0;
 const d=document.getElementById('df-'+iid);if(d){d.textContent=has?((diff>0?'+':'')+num(diff)):'—';d.className=has?(diff>0?'up':(diff<0?'over':'')):''}
 const w=document.getElementById('dv-'+iid);if(w)w.textContent=has?num(r2(diff*(+it.buy||0))):'—'};
window.countSetActual=(cid,iid,v)=>{const s=store(),c=countById(s,cid);if(!c||c.status!=='open')return;
 const l=(c.lines||[]).find(x=>+x.item===+iid);if(!l)return;
 const raw=String(v==null?'':v).trim();
 l.actual=raw===''?null:r2(+raw||0);
 l.enteredBy=(curUser()||{}).name||'';l.enteredAt=NOWT();
 save(s);countRefresh(c.id)};
window.countSetNote=(cid,iid,v)=>{const s=store(),c=countById(s,cid);if(!c||c.status!=='open')return;
 const l=(c.lines||[]).find(x=>+x.item===+iid);if(!l)return;
 l.note=String(v||'').trim();save(s)};
window.countRefresh=cid=>{const s=store(),c=countById(s,cid);if(!c)return;
 const lines=(c.lines||[]);
 const cnt=lines.filter(l=>l.actual!=null&&l.actual!=='').length;
 const val=lines.reduce((t,l)=>{if(l.actual==null||l.actual==='')return t;const it=item(s,l.item)||{};return t+r2(((+l.actual||0)-stockQty(s,l.item))*(+it.buy||0))},0);
 const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v};
 set('c-cnt',num(cnt));set('c-left',num(lines.length-cnt));set('c-val',num(val));
 const b=document.getElementById('c-bar');if(b)b.style.width=(lines.length?Math.round(cnt*100/lines.length):0)+'%'};

window.countNew=ev=>{ev.preventDefault();if(!canAct('countDo'))return toast('غير مسموح');
 const s=store(),f=new FormData(ev.target);
 const kind=String(f.get('kind')||'all');
 const cat=String(f.get('cat')||'').trim();
 const picked=[...ev.target.querySelectorAll('input[name=it]:checked')].map(x=>+x.value);
 const scope={kind:kind==='cat'?'cat':(kind==='items'?'items':'all'),cat,items:picked};
 if(scope.kind==='cat'&&!cat)return warn('اختر التصنيف الأول','جرد جديد');
 if(scope.kind==='items'&&!picked.length)return warn('اختر صنف واحد على الأقل','جرد جديد');
 const tmp={id:0,scope};
 const its=countScopeItems(s,tmp);
 if(!its.length)return warn('لا توجد أصناف في النطاق ده','جرد جديد');
 const id=nid(s,'counts');
 const c={id,no:'ST-'+id,date:TODAY(),at:NOWT(),by:(curUser()||{}).name||(curUser()||{}).u||'',
  scope,freeze:!!f.get('freeze'),note:String(f.get('note')||'').trim(),status:'open',
  lines:its.map(i=>({item:+i.id,book:stockQty(s,i.id),actual:null,note:''})),created:Date.now()};
 s.counts.push(c);
 AUD('countNew','جرد',id,'بدأ جرد '+c.no+' — '+countScopeTxt(s,c)+' — '+its.length+' صنف');
 save(s);toast('تم الجرد '+c.no+' — اطبع الورقة وابدأ العدّ');
 printCountSheet(id);go('count-'+id)};

window.countApprove=async id=>{if(!canAct('countApprove'))return toast('غير مسموح');
 const s=store(),c=countById(s,id);
 if(!c)return warn('الجرد غير موجود','اعتماد');
 if(c.status!=='open')return toast('الجرد غير مفتوح');
 const lines=c.lines||[];
 const counted=lines.filter(l=>l.actual!=null&&l.actual!=='');
 if(!counted.length)return warn('لا توجد أعداد فعلية مسجلة. أدخل الأعداد الأول.','اعتماد الجرد');
 const left=lines.length-counted.length;
 const moved=countMoved(s,c);
 let msg='سيتم اعتماد '+counted.length+' صنف';
 if(left)msg+=' — وفيه '+left+' صنف لم يُعَدّ بعد (هيفضلوا كما هم)';
 if(moved.length)msg+=' — وفيه '+moved.length+' صنف اتغير رصيده بعد بداية الجرد';
 msg+='. ستُعمل حركة تسوية للأصناف التي بها فرق فقط.';
 if(!(await ask(msg,'اعتماد الجرد '+c.no+'؟','اعتمد')))return;
 const who=(curUser()||{}).name||(curUser()||{}).u||'';
 let tot=0,adjN=0;
 for(const l of counted){
  const cur=stockQty(s,l.item),it=item(s,l.item)||{};
  const diff=r2((+l.actual||0)-cur);
  l.bookAtApprove=cur;l.diff=diff;l.cost=+it.buy||0;l.val=r2(diff*l.cost);
  if(Math.abs(diff)>0.0001){
   s.moves.push({id:nid(s,'moves'),item:+l.item,type:diff>0?'in':'out',qty:Math.abs(diff),date:TODAY(),at:NOWT(),
    note:'تسوية جرد '+c.no,src:'count',count:c.id,by:who});
   adjN++;tot=r2(tot+l.val)}}
 c.status='approved';c.approvedBy=who;c.approvedAt=Date.now();c.approveDate=TODAY();
 c.tot=tot;c.adjN=adjN;c.countedN=counted.length;c.leftN=left;
 if(Math.abs(tot)>0.009){
  const cat=countCatId(s),cc=ccByName(s,'المشتريات والمخازن');
  const e={id:nid(s,'expenses'),date:TODAY(),at:NOWT(),
   t:'فروق جرد '+c.no+(tot>0?' (زيادة)':' (عجز)'),amt:r2(-tot),src:'count',ref:c.id,cat,cc,by:who};
  s.expenses.push(e);
  /* 0.36.28: حركة المخزون هي اللي بتعمل القيد — ممنوع قيد يدوي زيادة (كان بيسجل الفرق مرتين) */
 }
 AUD('countApprove','جرد',c.id,'اعتماد '+c.no+' — '+counted.length+' صنف — قيمة الفرق '+num(tot)+' ج');
 save(s);toast('اتعمد الجرد واتعملت التسوية ('+adjN+' حركة)');go('count-'+c.id)};

window.countCancel=async id=>{if(!canAct('countApprove'))return toast('غير مسموح');
 const s=store(),c=countById(s,id);if(!c||c.status!=='open')return;
 if(!(await ask('الجرد '+c.no+' هيتلغي ومش هيعمل أي تسوية.','إلغاء الجرد؟','الغي')))return;
 c.status='cancelled';c.cancelledBy=(curUser()||{}).name||'';c.cancelledAt=Date.now();
 AUD('countCancel','جرد',c.id,'إلغاء '+c.no);
 save(s);toast('اتلغى الجرد');go('count-'+c.id)};

/* ---------- مطبوعات الجرد ---------- */
window.countSheetHTML=function(id){const s=store(),c=countById(s,id);
 if(!c)return '<p>الجرد غير موجود</p>';
 const its=countScopeItems(s,c);
 const rows=its.map((it,i)=>[String(i+1),esc(it.name),esc(it.unit||''),'','']);
 return PRINT.doc({title:'ورقة جرد — '+(c.no||''),
  sub:'مستشفى النحاس التخصصي — جرد '+(c.scope&&c.scope.kind==='all'?'كامل':'جزئي'),
  meta:['رقم الجرد: '+esc(c.no||''),'التاريخ: '+fdate(c.date),'النطاق: '+esc(countScopeTxt(s,c)),
   'الذي عدّ: '+esc(c.by||'……………'),'عدد الأصناف: '+num(its.length)],
  body:PRINT.tbl([{t:'م',w:'5%'},{t:'الصنف'},{t:'الوحدة',w:'10%'},{t:'العدد الفعلي',w:'15%'},{t:'ملاحظات',w:'22%'}],rows),
  note:'أدخل العدد الفعلي بالقلم لكل صنف. الصنف الذي غير موجود في الرف يتكتب 0. أدخل ملاحظاتك في الخانة الأخيرة، وأي صنف زائد غير موجود في الورقة يُكتب في آخر الصفحة.',
  signs:['الذي عدّ','أمين المخزن','المدير']})};
window.printCountSheet=id=>accPrint(countSheetHTML(id),'ورقة جرد');
window.countAdjHTML=function(id){const s=store(),c=countById(s,id);
 if(!c)return '<p>الجرد غير موجود</p>';
 const lines=(c.lines||[]).filter(l=>l.diff!=null&&Math.abs(+l.diff)>0.0001);
 const rows=lines.map((l,i)=>{const it=item(s,l.item)||{};
  return [String(i+1),esc(it.name),esc(it.unit||''),num(l.bookAtApprove!=null?l.bookAtApprove:l.book),num(l.actual),
   (l.diff>0?'+':'')+num(l.diff),num(l.cost),num(l.val)]});
 const loss=lines.filter(l=>l.diff<0).reduce((t,l)=>t+Math.abs(+l.val||0),0);
 const gain=lines.filter(l=>l.diff>0).reduce((t,l)=>t+(+l.val||0),0);
 return PRINT.doc({title:'إشعار تسوية جرد — '+(c.no||''),
  sub:'مستشفى النحاس التخصصي',
  meta:['رقم الجرد: '+esc(c.no||''),'تاريخ الجرد: '+fdate(c.date),'تاريخ الاعتماد: '+(c.approveDate?fdate(c.approveDate):''),
   'الذي عدّ: '+esc(c.by||''),'اعتمد بواسطة: '+esc(c.approvedBy||'')],
  body:lines.length?PRINT.tbl([{t:'م',w:'5%'},{t:'الصنف'},{t:'الوحدة',w:'8%'},{t:'دفتري',w:'9%'},{t:'فعلي',w:'9%'},{t:'الفرق',w:'9%'},{t:'التكلفة',w:'9%'},{t:'القيمة',w:'11%'}],rows)
   :'<p>لا توجد فروق في الجرد هذا — كل الأعداد طابقت الرصيد الدفتري.</p>',
  totals:[{k:'قيمة العجز',v:loss},{k:'قيمة الزيادة',v:gain},{k:'صافي الفرق',v:r2(gain-loss),grand:true}],
  note:'الأصناف التي بها فرق فقط هي التي تظهر في الإشعار. الفرق محسوب بسعر التكلفة، وعُمل به حركة تسوية على المخزون وقيد محاسبي على حساب فروق الجرد.',
  signs:['الذي عدّ','المدير','المحاسب']})};
window.printCountAdj=id=>accPrint(countAdjHTML(id),'إشعار تسوية جرد');

/* ---------- العهدة ---------- */
function custodyById(s,id){return (s.custody||[]).find(x=>+x.id===+id)||null}
function custodyOpenList(s){return (s.custody||[]).filter(c=>c.status==='open')}
function VWriteOff(){const s=store();
 const items=(s.items||[]).filter(i=>stockQty(s,i.id)>0).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 const log=(s.moves||[]).filter(m=>String(m.note||'').indexOf('إتلاف')===0).slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))).slice(0,30);
 let h='<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
  +'<div class=wlcm>🗑 إتلاف أصناف (منتهية الصلاحية / تالفة)</div>'
  +'<p class=hint>الإتلاف بينزل الكمية من المخزون وبيتحمل كمصروف تكلفة بسعر الشراء، ومش بيتحسب مبيعات ولا مرتجع.</p>';
 if(!items.length)return h+'<p class=hint>لا توجد أصناف برصيد في المخزن.</p>';
 h+='<form class=fcard onsubmit="writeOffSave(event)"><h3>إتلاف جديد</h3>'
  +'<label>الصنف<select name=item required>'+items.map(i=>'<option value="'+i.id+'">'+esc(i.name)+' — رصيد '+num(stockQty(s,i.id))+(i.unit?' '+esc(i.unit):'')+'</option>').join('')+'</select></label>'
  +'<div class=inl><label class=fl>الكمية<input name=qty type=number min=1 step=1 value=1 required></label>'
  +'<label class=fl>السبب<select name=reason><option>انتهاء صلاحية</option><option>تلف</option><option>كسر</option><option>سبب آخر</option></select></label></div>'
  +'<label>ملاحظات<input name=note placeholder="اختياري"></label>'
  +'<div class=fbtns><button class=add>تسجيل الإتلاف</button></div></form>';
 h+='<h3 style="margin-top:16px">آخر عمليات الإتلاف</h3>';
 h+=log.length?'<table class=ptbl><tr><th>التاريخ</th><th>الصنف</th><th>الكمية</th><th>السبب</th><th>بواسطة</th></tr>'
  +log.map(m=>{const it=item(s,m.item)||{};return '<tr><td>'+fdate(m.date)+'</td><td>'+esc(it.name||'—')+'</td><td>'+num(m.qty)+'</td>'
   +'<td><small>'+esc(String(m.note||'').replace('إتلاف — ',''))+'</small></td><td><small>'+esc(m.by||'')+'</small></td></tr>'}).join('')+'</table>'
  :'<p class=hint>لا توجد إتلافات مسجلة.</p>';
 return h}
window.writeOffSave=(ev)=>{ev.preventDefault();if(!canAct('stockEdit'))return toast('غير مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const it=item(s,+f.item);if(!it)return warn('اختر الصنف','الإتلاف');
 const qty=+f.qty||0;if(!(qty>0))return warn('أدخل كمية صح','الإتلاف');
 if(qty>stockQty(s,it.id))return warn('الكمية أكبر من الرصيد ('+num(stockQty(s,it.id))+')','الإتلاف');
 const reason=String(f.reason||'انتهاء صلاحية').trim(),note=String(f.note||'').trim();
 s.moves.push({id:nid(s,'moves'),item:it.id,type:'out',qty,date:TODAY(),at:NOWT(),
  note:'إتلاف — '+reason+(note?' — '+note:''),by:(curUser()||{}).name||(curUser()||{}).u||''});
 AUD('writeOff','إتلاف صنف',it.id,it.name+' × '+qty+' — '+reason);
 save(s);render();toast('تم التسجيل الإتلاف ونزل من المخزون')};
function VStockButtons(s){
 return (canAct('stockEdit')?'<button class="add qbtn2 grey" onclick="go(\'writeoff\')">🗑 إتلاف (منتهي/تالف)</button>':'')
  +(canAct('countDo')?'<button class="add qbtn2 grey" onclick="go(\'stocktake\')">📋 جرد المخزن</button>':'')
  +(canAct('custodyEdit')?'<button class="add qbtn2 grey" onclick="go(\'custody\')">🤝 العهد</button>':'')}
function VCustody(){const s=store();
 const all=(s.custody||[]).slice().sort((a,b)=>b.id-a.id);
 const open=custodyOpenList(s);
 const val=open.reduce((t,c)=>t+(+c.value||0),0);
 const byEmp={};
 open.forEach(c=>{const k=String(c.holderName||'—');byEmp[k]=(byEmp[k]||0)+(+c.value||0)});
 let h='<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
  +'<div class=mtop><h3>🤝 العهد ('+all.length+')</h3>'
  +(canAct('custodyEdit')?'<button class=add onclick="go(\'custody-new\')">➕ عهدة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>عهد مفتوحة</small><b>'+open.length+'</b></div>'
  +'<div class=card><small>قيمتها التقديرية</small><b>'+num(val)+'</b></div>'
  +'<div class=card><small>موظفين مستلمين</small><b>'+Object.keys(byEmp).length+'</b></div></div>';
 if(open.length)h+='<div class=panel noprint><button class="add sm grey" onclick="printCustodyReport()">'+ICO.printer+' تقرير العهد المفتوحة</button></div>';
 if(!all.length)h+='<p class=hint>لا توجد عهد. اضغط «عهدة جديدة» تسلّم جهاز أو صنف لموظف وتطبع ورقة توقيع.</p>';
 else h+='<table class=ptbl><tr><th>رقم</th><th>الصنف / الجهاز</th><th>المستلم</th><th>التاريخ</th><th>القيمة</th><th>الحالة</th><th></th></tr>'
  +all.slice(0,300).map(c=>'<tr><td><b>'+esc(c.no||'')+'</b></td><td>'+esc(c.name||'')+(c.qty>1?' <small class=hint>× '+num(c.qty)+'</small>':'')+'</td>'
   +'<td>'+esc(c.holderName||'')+'</td><td>'+fdate(c.date)+'</td><td>'+num(c.value||0)+'</td>'
   +'<td>'+(c.status==='open'?'<span class=over>مفتوحة</span>':'<span class=ok>مقفولة</span>')+'</td>'
   +'<td><button class="add sm" onclick="go(\'custody-'+c.id+'\')">عرض</button></td></tr>').join('')+'</table>';
 return h}
function VCustodyNew(){const s=store();
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 let h='<div class=crumb><a href="#" onclick="go(\'custody\');return false">← العهد</a></div>'
  +'<form class=fcard onsubmit="custodyNew(event)"><h3>🤝 عهدة جديدة</h3>'
  +'<label>نوع العهدة<select name=kind onchange="custKind(this.value)">'
  +'<option value=stock>صنف من المخزون (هيتخصم من الرصيد)</option>'
  +'<option value=free>جهاز / أداة (ليس من المخزون)</option></select></label>'
  +'<div id=cu-stock><label>الصنف<select name=item><option value=0>— اختر —</option>'
  +(s.items||[]).map(i=>'<option value="'+i.id+'">'+esc(i.name)+(i.unit?' ('+esc(i.unit)+')':'')+' — رصيد '+num(stockQty(s,i.id))+'</option>').join('')
  +'</select></label></div>'
  +'<div id=cu-free style="display:none"><label>اسم الجهاز / الأداة<input name=name placeholder="مثال: جهاز ضغط"></label></div>'
  +'<label>الكمية<input name=qty type=number min=1 step=1 value=1 required></label>'
  +'<label>المستلم (موظف)<select name=emp><option value=0>— ليس في قائمة الموظفين —</option>'
  +emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+(e.job?' — '+esc(e.job):'')+'</option>').join('')+'</select></label>'
  +'<label>أو أدخل اسم المستلم (إن لم يكن موظفًا مسجلًا)<input name=hname placeholder="اسم المستلم"></label>'
  +'<label>القيمة التقديرية (اختياري)<input name=value type=number min=0 step=0.01 value=0></label>'
  +'<label>ملاحظات<input name=note placeholder="حالة الجهاز، رقم مسلسل…"></label>'
  +'<div class=fbtns><button class=add>تسليم العهدة وطبع الورقة</button><button class="add grey" type=button onclick="go(\'custody\')">رجوع</button></div></form>';
 return h}
window.custKind=k=>{const a=document.getElementById('cu-stock'),b=document.getElementById('cu-free');
 if(a)a.style.display=(k==='free')?'none':'';
 if(b)b.style.display=(k==='free')?'':'none'};
window.custodyNew=ev=>{ev.preventDefault();if(!canAct('custodyEdit'))return toast('غير مسموح');
 const s=store(),f=new FormData(ev.target);
 const kind=String(f.get('kind')||'stock');
 const itemId=+f.get('item')||0;
 const freeName=String(f.get('name')||'').trim();
 const qty=Math.max(1,+f.get('qty')||1);
 const empId=+f.get('emp')||0;
 const emp=empId?(s.employees||[]).find(e=>+e.id===empId):null;
 const hname=emp?emp.name:String(f.get('hname')||'').trim();
 if(!hname)return warn('أدخل اسم المستلم','عهدة');
 let name=freeName,it=null;
 if(kind==='stock'){
  if(!itemId)return warn('اختر الصنف','عهدة');
  it=item(s,itemId);
  if(!it)return warn('الصنف غير موجود','عهدة');
  name=it.name;
  const cur=stockQty(s,itemId);
  if(cur<qty)return warn('الرصيد في المخزن '+num(cur)+' فقط','عهدة');
  const lk=countLockFor(s,[itemId]);if(lk)return warn(countLockMsg(lk),'الجرد شغال')}
 if(!name)return warn('أدخل اسم الجهاز','عهدة');
 const id=nid(s,'custody');
 const value=r2(+f.get('value')||0)||(it?r2((+it.buy||0)*qty):0);
 const c={id,no:'CU-'+id,date:TODAY(),at:NOWT(),kind,item:kind==='stock'?itemId:0,name,qty,
  holder:empId||0,holderName:hname,holderJob:emp?(emp.job||''):'',value,note:String(f.get('note')||'').trim(),
  status:'open',by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now(),moveIds:[]};
 if(kind==='stock'){
  const m={id:nid(s,'moves'),item:itemId,type:'out',qty,date:TODAY(),at:NOWT(),
   note:'عهدة '+c.no+' — '+hname,src:'custody',custody:id,by:c.by};
  s.moves.push(m);c.moveIds.push(m.id)}
 s.custody.push(c);
 AUD('custodyNew','عهدة',id,'تسليم عهدة '+c.no+' — '+name+' × '+qty+' — '+hname);
 save(s);toast('اتسلمت العهدة '+c.no);printCustody(id);go('custody-'+id)};
function VCustodyOne(id){const s=store(),c=custodyById(s,id);
 if(!c)return '<p class=hint>العهدة غير موجودة. <a href="#" onclick="go(\'custody\');return false">رجوع</a></p>';
 const open=c.status==='open';
 let h='<div class=crumb><a href="#" onclick="go(\'custody\');return false">← العهد</a></div>'
  +'<div class=mtop><h3>🤝 عهدة '+(c.no||'')+'</h3>'
  +'<button class="add sm grey" onclick="printCustody('+c.id+')">'+ICO.printer+' ورقة العهدة</button></div>';
 h+='<div class=cards><div class=card><small>الحالة</small><b>'+(open?'مفتوحة':'مقفولة')+'</b></div>'
  +'<div class=card><small>الكمية</small><b>'+num(c.qty||1)+'</b></div>'
  +'<div class=card><small>القيمة التقديرية</small><b>'+num(c.value||0)+'</b></div></div>';
 h+='<table class=ptbl><tr><th>البيان</th><th>التفاصيل</th></tr>'
  +'<tr><td>الصنف / الجهاز</td><td><b>'+esc(c.name||'')+'</b></td></tr>'
  +'<tr><td>المستلم</td><td>'+esc(c.holderName||'')+(c.holderJob?' — '+esc(c.holderJob):'')+'</td></tr>'
  +'<tr><td>تاريخ التسليم</td><td>'+fdate(c.date)+' '+(c.at||'')+'</td></tr>'
  +'<tr><td>سلمها</td><td>'+esc(c.by||'')+'</td></tr>'
  +'<tr><td>ملاحظات</td><td>'+esc(c.note||'—')+'</td></tr>'
  +(c.closedDate?'<tr><td>تاريخ الإرجاع</td><td>'+fdate(c.closedDate)+' — '+esc(c.closedBy||'')+'</td></tr>':'')
  +'</table>';
 if(open)h+='<div class=panel noprint>'+(canAct('custodyEdit')?'<button class=add onclick="custodyClose('+c.id+')">✅ إرجاع / إغلاق العهدة</button>':'')+'</div>';
 else h+='<div class=okbox>العهدة اتقفلت'+(c.returnedToStock?' ورجعت للمخزون':'')+'.</div>';
 return h}
window.custodyClose=async id=>{if(!canAct('custodyEdit'))return toast('غير مسموح');
 const s=store(),c=custodyById(s,id);if(!c||c.status!=='open')return;
 if(!(await ask('العهدة '+c.no+' ('+c.name+') هتتقفل.'+(c.item?' وهترجع للمخزون.':''),'إرجاع العهدة؟','أرجّع')))return;
 c.status='closed';c.closedDate=TODAY();c.closedAt=Date.now();c.closedBy=(curUser()||{}).name||'';
 if(c.item){
  const m={id:nid(s,'moves'),item:+c.item,type:'in',qty:+c.qty||1,date:TODAY(),at:NOWT(),
   note:'إرجاع عهدة '+c.no,custody:c.id,src:'custodyRet',by:c.closedBy};
  s.moves.push(m);c.returnedToStock=true}
 AUD('custodyClose','عهدة',c.id,'إغلاق عهدة '+c.no+' — '+c.name);
 save(s);toast('اتقفلت العهدة');go('custody-'+c.id)};
window.custodyHTML=function(id){const s=store(),c=custodyById(s,id);
 if(!c)return '<p>العهدة غير موجودة</p>';
 const body='<table class="inv-tbl"><tbody>'
  +'<tr><th style="width:32%">الصنف / الجهاز</th><td>'+esc(c.name||'')+'</td></tr>'
  +'<tr><th>الكمية</th><td>'+num(c.qty||1)+'</td></tr>'
  +'<tr><th>القيمة التقديرية</th><td>'+num(c.value||0)+' ج</td></tr>'
  +'<tr><th>المستلم</th><td>'+esc(c.holderName||'')+(c.holderJob?' — '+esc(c.holderJob):'')+'</td></tr>'
  +'<tr><th>تاريخ التسليم</th><td>'+fdate(c.date)+' '+(c.at||'')+'</td></tr>'
  +'<tr><th>ملاحظات</th><td>'+esc(c.note||'—')+'</td></tr></tbody></table>';
 return PRINT.doc({title:'ورقة عهدة — '+(c.no||''),sub:'مستشفى النحاس التخصصي',
  meta:['رقم العهدة: '+esc(c.no||''),'التاريخ: '+fdate(c.date),'سلمها: '+esc(c.by||'')],
  body:body,
  note:'أقر أنا الموقع أدناه باستلام العهدة المذكورة أعلاه بحالة جيدة، وأتحمل مسؤوليتها وأرجعها عند الطلب أو عند انتهاء عملي. أي تلف أو فقد بسبب الإهمال يكون على مسؤوليتي.',
  signs:['المستلم','أمين المخزن','المدير']})};
window.printCustody=id=>accPrint(custodyHTML(id),'ورقة عهدة');
window.custodyReportHTML=function(){const s=store();
 const open=custodyOpenList(s);
 const byEmp={};
 open.forEach(c=>{const k=String(c.holderName||'—')+(c.holderJob?' — '+c.holderJob:'');(byEmp[k]=byEmp[k]||[]).push(c)});
 const rows=[];
 Object.keys(byEmp).sort().forEach(k=>{
  const list=byEmp[k],tot=list.reduce((t,c)=>t+(+c.value||0),0);
  list.forEach((c,i)=>rows.push([i===0?esc(k):'',esc(c.name||''),num(c.qty||1),fdate(c.date),num(c.value||0),i===0?num(tot):'']));
 });
 const grand=open.reduce((t,c)=>t+(+c.value||0),0);
 return PRINT.doc({title:'تقرير العهد المفتوحة',sub:'مستشفى النحاس التخصصي',
  meta:['التاريخ: '+fdate(TODAY()),'عدد العهد المفتوحة: '+num(open.length),'عدد الموظفين: '+num(Object.keys(byEmp).length)],
  body:open.length?PRINT.tbl([{t:'الموظف'},{t:'العهدة'},{t:'الكمية',w:'8%'},{t:'التاريخ',w:'12%'},{t:'القيمة',w:'11%'},{t:'إجمالي الموظف',w:'13%'}],rows)
   :'<p>لا توجد عهد مفتوحة.</p>',
  totals:[{k:'إجمالي قيمة العهد المفتوحة',v:grand,grand:true}],
  signs:['أمين المخزن','المدير']})};
window.printCustodyReport=()=>accPrint(custodyReportHTML(),'تقرير العهد');

/* السحابة بتقولنا لما تتوصل/تتفصل لأجل نحدّث */
window.onCloudState=()=>{if(curUser())render()};


/* ================= 0.9.0 — الشات والتعليمات ================= */
/* نموذج البيانات (نفسه في النسختين):
   chatGroups: {id,name,kind:'all'|'dept'|'custom',members:[empId],by,created,updated_at,deleted}
   msgs:       {id,thr,from,fromName,text,at,ts,kind:'msg'|'instr',instr,readBy:[empId],updated_at,deleted}
   instrs:     {id,no,text,toKind:'all'|'group',groupId,by,byName,at,ts,dueH,acked:[{e,at}],nudgedAt,escalatedAt,parent,updated_at,deleted}
   thr: 'd:<a>-<b>' محادثة فردية | 'g:<groupId>' مجموعة | 'i:all' قناة التعليمات العامة */

const CHAT_ME='nh.chatme';
function chatMe(s){s=s||store();
 const raw=+(localStorage.getItem(CHAT_ME)||0);
 const e=(s.employees||[]).find(x=>+x.id===raw&&x.active!==false);
 if(e)return +e.id;
 const u=curUser()||{},nm=String(u.name||'').trim();
 const byName=(s.employees||[]).find(x=>x.active!==false&&String(x.name||'').trim()===nm);
 return byName?+byName.id:0}
window.chatSetMe=id=>{localStorage.setItem(CHAT_ME,String(+id||0));toast('تم التسجيل اسمك في الشات');render()};
function chatEmp(s,id){return (s.employees||[]).find(e=>+e.id===+id)||null}
function chatEmpName(s,id){const e=chatEmp(s,id);return e?e.name:('#'+id)}
function chatThrD(a,b){a=+a;b=+b;return 'd:'+Math.min(a,b)+'-'+Math.max(a,b)}
function chatGroupOf(s,id){return (s.chatGroups||[]).find(g=>+g.id===+id&&!g.deleted)||null}
function chatMembers(s,g){if(!g)return [];const all=(s.employees||[]).filter(e=>e.active!==false).map(e=>+e.id);
 if(g.kind==='all')return all;
 const m=(g.members||[]).map(Number).filter(x=>all.includes(x));
 return m.length?m:(g.kind==='dept'?all.filter(id=>{const e=chatEmp(s,id);return e&&chatDeptMatch(e,g.dept||g.name)}):[])}
function chatDeptMatch(e,dept){const j=String((e&&(e.job||e.dept))||''),d=String(dept||'');
 const K={'استقبال':['استقبال'],'تمريض':['تمريض','ممرض'],'معمل':['معمل','أشعة','فني'],'صيدلية':['صيدل'],'حسابات':['حساب','محاسب'],'إدارة':['مدير','إدارة','سكرتير']};
 const k=Object.keys(K).find(x=>d.includes(x));
 if(!k)return j.includes(d);
 return K[k].some(w=>j.includes(w))}
function _ensureChatSetup(s){
 if(!Array.isArray(s.chatGroups))s.chatGroups=[];
 if(!Array.isArray(s.msgs))s.msgs=[];
 if(!Array.isArray(s.instrs))s.instrs=[];
 if(!s.chatGroups.some(g=>g.kind==='all'&&!g.deleted))
  s.chatGroups.push({id:nid(s,'chatGroups'),name:'كل الموظفين',kind:'all',members:[],by:'النظام',created:TODAY()});
 const defs=[['استقبال','dept'],['تمريض','dept'],['معمل','dept'],['صيدلية','dept'],['حسابات','dept'],['إدارة','dept']];
 for(const [nm,kd] of defs)
  if(!s.chatGroups.some(g=>!g.deleted&&String(g.name)===nm))
   s.chatGroups.push({id:nid(s,'chatGroups'),name:nm,kind:kd,dept:nm,members:[],by:'النظام',created:TODAY()});
}
function chatArch(){try{const a=JSON.parse(localStorage.getItem('nh.chatarch')||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function chatArchSet(a){localStorage.setItem('nh.chatarch',JSON.stringify(a||[]))}
let _archView=false;
window.chatArchToggle=()=>{_archView=!_archView;render()};
window.chatArchAdd=thr=>{const a=chatArch();if(!a.includes(thr))a.push(thr);chatArchSet(a);toast('اتأرشفت المحادثة');go('chat')};
window.chatArchDel=thr=>{chatArchSet(chatArch().filter(x=>x!==thr));toast('رجعت للقائمة');render()};
function chatThreads(s,me){
 const out=[];const seen={};
 const allSee=canAct('chatAdmin');
 for(const g of (s.chatGroups||[])){if(g.deleted)continue;
  const mem=chatMembers(s,g);
  if(g.kind!=='all'&&!allSee&&me&&!mem.includes(+me))continue;
  out.push({thr:'g:'+g.id,name:g.name,kind:g.kind,members:mem})}
 const mine=(s.msgs||[]).filter(m=>!m.deleted&&String(m.thr||'').startsWith('d:'));
 for(const m of mine){const p=String(m.thr).slice(2).split('-').map(Number);
  if(me&&!p.includes(+me))continue;
  const other=p[0]===+me?p[1]:p[0];
  if(seen[m.thr])continue;seen[m.thr]=1;
  out.push({thr:m.thr,name:chatEmpName(s,other),kind:'dm',members:p,other})}
 return out}
function chatMsgs(s,thr){return (s.msgs||[]).filter(m=>!m.deleted&&m.thr===thr).sort((a,b)=>(a.ts||0)-(b.ts||0))}
function chatUnread(s,thr,me){if(!me)return 0;
 return chatMsgs(s,thr).filter(m=>+m.from!==+me&&!(m.readBy||[]).map(Number).includes(+me)).length}
function chatUnreadAll(s,me){let n=0;for(const t of chatThreads(s,me))n+=chatUnread(s,t.thr,me);return n}
function chatMarkRead(s,thr,me){if(!me)return;let ch=false;
 for(const m of chatMsgs(s,thr)){const rb=(m.readBy||[]).map(Number);
  if(+m.from!==+me&&!rb.includes(+me)){m.readBy=rb.concat([+me]);ch=true}}
 if(ch)save(s)}
function chatLast(s,thr){const a=chatMsgs(s,thr);return a.length?a[a.length-1]:null}
function chatFmt(ts){const d=new Date(ts||0);const t=pad2(d.getHours())+':'+pad2(d.getMinutes());
 const td=TODAY();
 const ds=String(d.getFullYear())+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
 return ds===td?t:fdate(ds)+' '+t}

/* ---------- إرسال ---------- */
window.chatSend=ev=>{ev.preventDefault();if(!canAct('chatUse'))return toast('غير مسموح');
 const s=store(),me=chatMe(s);if(!me)return warn('اختر اسمك من قائمة الموظفين الأول','الشات');
 const f=new FormData(ev.target);const text=String(f.get('text')||'').trim();
 const thr=String(ev.target.getAttribute('data-thr')||route.slice(5));
 if(!text)return;
 s.msgs.push({id:nid(s,'msgs'),thr,from:+me,fromName:chatEmpName(s,me),text,at:NOWT(),ts:Date.now(),
  kind:'msg',readBy:[+me]});
 AUD('chatSend','شات',0,'رسالة في '+thr);
 save(s);render();
 const box=document.getElementById('chat-body');if(box)box.scrollTop=box.scrollHeight;
 setTimeout(()=>{const i=document.querySelector('form.chatform input[name=text]');if(i)i.focus()},60)};

/* ---------- شاشات ---------- */
function VChats(){const s=store(),me=chatMe(s);
 let h='<div class=wlcm>💬 الشات والتعليمات</div>';
 if(!me)return h+VChatPickMe(s);
 const un=chatUnreadAll(s,me);
 h+='<div class=cards><div class=card><small>رسائل غير مقروءة</small><b>'+num(un)+'</b></div>'
  +'<div class=card><small>تعليمات مفتوحة</small><b>'+num((s.instrs||[]).filter(i=>!i.deleted&&i.status!=='closed').length)+'</b></div>'
  +'<div class=card><small>أنا</small><b>'+esc(chatEmpName(s,me))+'</b></div></div>';
 h+='<div class=panel><button class="add sm" onclick="go(\'chat-new\')">✉ محادثة جديدة</button> '
  +(canAct('instrSend')?'<button class="add sm" onclick="go(\'instr-new\')">📌 تعليم جديد</button> ':'')
  +(canAct('chatAdmin')?'<button class="add sm grey" onclick="go(\'chatg-new\')">👥 مجموعة جديدة</button> ':'')
  +'<button class="add sm grey" onclick="go(\'instrs\')">📋 التعليمات</button>'
  +'<button class="add sm grey" onclick="chatPickMe()">'+ICO.users+' تغيير اسمي</button>'
  +'<button class="add sm grey" onclick="chatArchToggle()">'+(typeof _archView!=='undefined'&&_archView?'📥 رجوع للمحادثات':'📦 المؤرشفة ('+num(chatArch().length)+')')+'</button></div>';
 const arch=chatArch();
 const ths=chatThreads(s,me).filter(t=>_archView?arch.includes(t.thr):!arch.includes(t.thr))
  .map(t=>{const l=chatLast(s,t.thr);return {t,l,u:chatUnread(s,t.thr,me)}})
  .sort((a,b)=>((b.l&&b.l.ts)||0)-((a.l&&a.l.ts)||0));
 h+='<div class=sec><h3>المحادثات</h3>'+(ths.length?ths.map(x=>
  '<div class=invrow onclick="go(\'chat-'+x.t.thr+'\')" style="cursor:pointer">'
  +'<span class=no>'+(x.u?'<b class=up>'+num(x.u)+'</b>':(x.t.kind==='dm'?'✉':'👥'))+'</span>'
  +'<span class=m><b>'+esc(x.t.name)+'</b><br><small>'+esc(x.l?String(x.l.text||'').slice(0,60):'— محادثة جديدة —')+'</small></span>'
  +'<span class=hint>'+(x.l?chatFmt(x.l.ts):'')+'</span>'
  +(typeof _archView!=='undefined'&&_archView?'<button class="add sm grey" onclick="event.stopPropagation();chatArchDel(\''+x.t.thr+'\')">رجّع</button>':'')
  +'</div>').join('')
  :'<p class=hint>لا توجد محادثات بعد.</p>')+'</div>';
 return h}
function VChatPickMe(s){
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 return '<div class=panel><h3>مين انت؟</h3><p class=hint>اختر اسمك من قائمة الموظفين لأجل الرسايل توصلك باسمك.</p>'
  +'<select onchange="chatSetMe(this.value)"><option value=0>— اختر —</option>'
  +emps.map(e=>'<option value="'+e.id+'">'+esc(e.name)+(e.job?' — '+esc(e.job):'')+'</option>').join('')+'</select></div>'}
window.chatPickMe=()=>{const s=store();
 if(!(s.employees||[]).filter(e=>e.active!==false).length)return warn('أضف الموظفين الأول من شاشة الموظفين','الشات');
 go('chat-me')};
function VChatNew(){const s=store(),me=chatMe(s);
 let h='<div class=crumb><a href="#" onclick="go(\'chat\');return false">← الشات</a></div>'
  +'<div class=sec><h3>✉ محادثة جديدة</h3>';
 const emps=(s.employees||[]).filter(e=>e.active!==false&&+e.id!==+me);
 h+=emps.length?emps.map(e=>'<div class=invrow onclick="go(\'chat-'+chatThrD(me,e.id)+'\')" style="cursor:pointer">'
  +'<span class=no>'+esc(String(e.name||'').slice(0,2))+'</span><span class=m><b>'+esc(e.name)+'</b><br><small>'+esc(e.job||'')+'</small></span>'
  +'<button class="add sm">فتح</button></div>').join(''):'<p class=hint>لا توجد موظفين مسجلين.</p>';
 return h+'</div>'}
function VChatGroupForm(){const s=store(),me=chatMe(s);
 let h='<div class=crumb><a href="#" onclick="go(\'chat\');return false">← الشات</a></div>'
  +'<form class=fcard onsubmit="chatGroupSave(event)"><h3>👥 مجموعة جديدة</h3>'
  +'<label>اسم المجموعة<input name=name required placeholder="مثال: وردية الليل"></label>'
  +'<label>الأعضاء</label><div class=chklist>'
  +(s.employees||[]).filter(e=>e.active!==false).map(e=>'<label class=chk><input type=checkbox name=mem value="'+e.id+'"> '+esc(e.name)+(e.job?' <small>('+esc(e.job)+')</small>':'')+'</label>').join('')
  +'</div><div class=fbtns><button class=add>إنشاء المجموعة</button><button class="add grey" type=button onclick="go(\'chat\')">رجوع</button></div></form>';
 return h}
window.chatGroupSave=ev=>{ev.preventDefault();if(!canAct('chatAdmin'))return toast('غير مسموح');
 const s=store(),f=new FormData(ev.target),me=chatMe(s);
 const name=String(f.get('name')||'').trim();if(!name)return warn('أدخل اسم المجموعة','مجموعة');
 const members=f.getAll('mem').map(Number).filter(x=>x>0);
 if(me&&!members.includes(+me))members.push(+me);
 const id=nid(s,'chatGroups');
 s.chatGroups.push({id,name,kind:'custom',members,by:(curUser()||{}).name||'',created:TODAY()});
 AUD('chatGroupNew','شات',id,'مجموعة '+name+' ('+members.length+' عضو)');
 save(s);toast('اتعملت المجموعة');go('chat-g:'+id)};
function VChat(thr){const s=store(),me=chatMe(s);
 if(!me)return VChatPickMe(s);
 let title='',sub='';
 if(String(thr).startsWith('g:')){const g=chatGroupOf(s,String(thr).slice(2));if(!g)return '<p class=hint>المجموعة غير موجودة. <a href="#" onclick="go(\'chat\');return false">رجوع</a></p>';
  title=g.name;sub='مجموعة — '+chatMembers(s,g).length+' عضو'}
 else{const p=String(thr).slice(2).split('-').map(Number);const other=p[0]===+me?p[1]:p[0];
  title=chatEmpName(s,other);sub='محادثة فردية'}
 chatMarkRead(s,thr,me);
 const ms=chatMsgs(s,thr);
 let h='<div class=crumb><a href="#" onclick="go(\'chat\');return false">← الشات</a></div>'
  +'<div class=mtop><h3>💬 '+esc(title)+'</h3><small class=hint>'+esc(sub)+'</small>'
  +'<button class="add sm grey" onclick="chatArchAdd(\''+esc(thr)+'\')">📦 أرشفة</button></div>';
 h+='<div class=sec id=chat-body style="max-height:56vh;overflow:auto;display:flex;flex-direction:column;gap:8px">'
  +(ms.length?ms.map(m=>{const mine=+m.from===+me;
   let extra='';
   if(m.kind==='instr'){const i=(s.instrs||[]).find(x=>+x.id===+m.instr);
    const done=i&&(i.acked||[]).map(a=>+a.e).includes(+me);
    extra='<div style="margin-top:6px">'+(done?'<span class=okbox style="display:inline-block;padding:2px 8px">✅ تم الاطلاع</span>'
     :'<button class="add sm" onclick="instrAck('+m.instr+')">✅ تم الاطلاع</button>')+'</div>'}
   return '<div style="align-self:'+(mine?'flex-start':'flex-end')+';max-width:78%;background:'+(mine?'#e8f0ff':'#f4f6fa')
    +';border:1px solid #dfe6f3;border-radius:12px;padding:8px 12px">'
    +'<div style="font-weight:700;font-size:12px;color:#2C58B7">'+esc(m.fromName||chatEmpName(s,m.from))+'</div>'
    +'<div style="white-space:pre-wrap">'+esc(m.text)+'</div>'
    +'<div style="font-size:11px;color:#7a869a;margin-top:4px" dir=ltr>'+esc(chatFmt(m.ts))+'</div>'+extra+'</div>'}).join('')
   :'<p class=hint>لا توجد رسايل بعد — أدخل أول رسالة.</p>')+'</div>';
 h+='<form class=chatform data-thr="'+esc(thr)+'" onsubmit="chatSend(event)">'
  +'<input name=text placeholder="أدخل رسالتك…" autocomplete=off required>'
  +'<button class=add>إرسال</button></form>';
 return h}

/* ---------- التعليمات ---------- */
function instrById(s,id){return (s.instrs||[]).find(i=>+i.id===+id&&!i.deleted)||null}
function instrAudience(s,i){if(i.toKind==='group'){const g=chatGroupOf(s,i.groupId);return chatMembers(s,g)}
 return (s.employees||[]).filter(e=>e.active!==false).map(e=>+e.id)}
function instrPending(s,i){const ac=(i.acked||[]).map(a=>+a.e);return instrAudience(s,i).filter(e=>!ac.includes(+e))}
function VInstrs(){const s=store(),me=chatMe(s);
 let h='<div class=crumb><a href="#" onclick="go(\'chat\');return false">← الشات</a></div>'
  +'<div class=mtop><h3>📋 التعليمات</h3>'
  +(canAct('instrSend')?'<button class="add sm" onclick="go(\'instr-new\')">📌 تعليم جديد</button>':'')+'</div>';
 const all=(s.instrs||[]).filter(i=>!i.deleted).sort((a,b)=>(b.ts||0)-(a.ts||0));
 const mine=all.filter(i=>instrAudience(s,i).includes(+me));
 h+='<div class=sec><h3>الذي يخصني</h3>'+(mine.length?mine.map(i=>{
  const done=(i.acked||[]).map(a=>+a.e).includes(+me);
  const pend=instrPending(s,i).length;
  return '<div class=invrow onclick="go(\'instr-'+i.id+'\')" style="cursor:pointer">'
   +'<span class=no>'+(done?'✅':'⏳')+'</span><span class=m><b>'+esc(i.no)+' — '+esc(String(i.text||'').slice(0,70))+'</b>'
   +'<br><small>'+esc(i.byName||'')+' — '+esc(chatFmt(i.ts))+' — قيد الانتظار '+(pend)+' منهموا</small></span>'
   +'<button class="add sm grey">فتح</button></div>'}).join(''):'<p class=hint>لا توجد تعليمات ليك.</p>')+'</div>';
 if(canAct('instrSend')){
  const pendTotal=all.filter(i=>instrPending(s,i).length).length;
  h+='<div class=sec><h3>كل التعليمات (للإدارة)</h3>'
   +(pendTotal?'<div class=warnbox>'+num(pendTotal)+' تعليم به أشخاص لم يؤكدوا — افتح التعليم ونبّه الذي لم يؤكد.</div>':'')
   +(all.length?all.map(i=>{const p=instrPending(s,i);const tot=instrAudience(s,i).length;
    return '<div class=invrow onclick="go(\'instr-'+i.id+'\')" style="cursor:pointer">'
     +'<span class=no>'+(p.length?'⏳':'✅')+'</span><span class=m><b>'+esc(i.no)+' — '+esc(String(i.text||'').slice(0,60))+'</b>'
     +'<br><small>'+num(tot-p.length)+' من '+num(tot)+' أكدوا — '+esc(chatFmt(i.ts))+'</small></span>'
     +'<div class=progress><i style="width:'+(tot?Math.round((tot-p.length)*100/tot):0)+'%"></i></div></div>'}).join('')
    :'<p class=hint>لا توجد تعليمات.</p>')+'</div>'}
 return h}
function VInstrForm(){const s=store();
 const gs=(s.chatGroups||[]).filter(g=>!g.deleted);
 let h='<div class=crumb><a href="#" onclick="go(\'instrs\');return false">← التعليمات</a></div>'
  +'<form class=fcard onsubmit="instrSend(event)"><h3>📌 تعليم جديد</h3>'
  +'<label>نص التعليم<textarea name=text rows=4 required placeholder="أدخل التعليم بالتفصيل…"></textarea></label>'
  +'<label>لمين<select name=toKind onchange="instrToKind(this.value)">'
  +'<option value=all>كل الموظفين</option><option value=group>مجموعة / قسم</option></select></label>'
  +'<div id=instr-grp style="display:none"><label>المجموعة<select name=groupId>'
  +gs.map(g=>'<option value="'+g.id+'">'+esc(g.name)+'</option>').join('')+'</select></label></div>'
  +'<label>مدة التصعيد للمدير (بالساعات)<input name=dueH type=number min=1 max=72 value=4></label>'
  +'<label>مرتبط بتعليم سابق (لو هذا تصحيح)<select name=parent><option value=0>— لا —</option>'
  +(s.instrs||[]).filter(i=>!i.deleted).map(i=>'<option value="'+i.id+'">'+esc(i.no)+' — '+esc(String(i.text||'').slice(0,40))+'</option>').join('')
  +'</select></label>'
  +'<div class=hint>التعليم مينفعش يتعدل أو يتمسح بعد الإرسال — التصحيح بيتعمل بتعليم جديد مرتبط بالأصل.</div>'
  +'<div class=fbtns><button class=add>إرسال التعليم</button><button class="add grey" type=button onclick="go(\'instrs\')">رجوع</button></div></form>';
 return h}
window.instrToKind=v=>{const d=document.getElementById('instr-grp');if(d)d.style.display=(v==='group')?'':'none'};
window.instrSend=ev=>{ev.preventDefault();if(!canAct('instrSend'))return toast('غير مسموح');
 const s=store(),me=chatMe(s),f=new FormData(ev.target);
 const text=String(f.get('text')||'').trim();if(!text)return warn('أدخل نص التعليم','تعليم');
 const toKind=String(f.get('toKind')||'all');
 const groupId=+f.get('groupId')||0;
 const dueH=Math.max(1,+f.get('dueH')||4);
 const parent=+f.get('parent')||0;
 const id=nid(s,'instrs');
 const no='IN-'+id;
 const i={id,no,text,toKind,groupId:toKind==='group'?groupId:0,by:chatMe(s),byName:chatEmpName(s,me),
  at:NOWT(),ts:Date.now(),dueH,acked:[],parent,status:'open'};
 s.instrs.push(i);
 const thr=toKind==='group'?('g:'+groupId):('g:'+((s.chatGroups||[]).find(g=>g.kind==='all'&&!g.deleted)||{}).id);
 s.msgs.push({id:nid(s,'msgs'),thr,from:+me||0,fromName:i.byName,text:'📌 تعليم '+no+': '+text,
  at:NOWT(),ts:Date.now(),kind:'instr',instr:id,readBy:[+me]});
 AUD('instrSend','تعليم',id,no+' — '+(toKind==='all'?'كل الموظفين':'مجموعة '+groupId));
 save(s);toast('اترسل التعليم '+no);go('instr-'+id);printInstr(id)};
window.instrAck=async id=>{const s=store(),me=chatMe(s);if(!me)return warn('اختر اسمك الأول','الشات');
 const i=instrById(s,id);if(!i)return;
 if((i.acked||[]).map(a=>+a.e).includes(+me))return toast('انت أكدت سابقًا');
 if(!instrAudience(s,i).includes(+me))return toast('هذا التعليم غير موجه إليك');
 i.acked=(i.acked||[]).concat([{e:+me,at:new Date().toISOString()}]);
 AUD('instrAck','تعليم',id,i.no+' — '+chatEmpName(s,me));
 save(s);toast('تم التسجيل إنك شفت التعليم ✅');render()};
window.instrNudge=async id=>{const s=store(),me=chatMe(s),i=instrById(s,id);if(!i)return;
 const pend=instrPending(s,i);if(!pend.length)return toast('كل الناس أكدت');
 const ok=await ask('هيتبعت تنبيه لـ'+pend.length+' موظف لم يؤكدوا.','تنبيه الذي لم يؤكد؟','ابعت');if(!ok)return;
 for(const e of pend){if(+e===+me)continue;const thr=chatThrD(me,e);
  s.msgs.push({id:nid(s,'msgs'),thr,from:+me||0,fromName:i.byName,text:'🔔 تذكير: تعليم '+i.no+' محتاج تأكيدك — افتح الشات واضغط «تم الاطلاع».',
   at:NOWT(),ts:Date.now(),kind:'msg',readBy:[+me||0]})}
 i.nudgedAt=new Date().toISOString();
 AUD('instrNudge','تعليم',id,i.no+' — تنبيه '+pend.length);
 save(s);toast('اتبعت التنبيه لـ'+pend.length);render()};
function VInstr(id){const s=store(),me=chatMe(s),i=instrById(s,id);
 if(!i)return '<p class=hint>التعليم غير موجود.</p>';
 const aud=instrAudience(s,i),pend=instrPending(s,i);
 const ac=(i.acked||[]).map(a=>+a.e);
 const done=ac.includes(+me);
 const rows=aud.map(e=>{const a=(i.acked||[]).find(x=>+x.e===+e);const em=chatEmp(s,e)||{};
  return [esc(em.name||('#'+e)),esc(em.job||''),a?'✅ أكد':'⏳ قيد الانتظار',a?esc(chatFmt(Date.parse(a.at)||0)):'']});
 let h='<div class=crumb><a href="#" onclick="go(\'instrs\');return false">← التعليمات</a></div>'
  +'<div class=mtop><h3>📌 '+esc(i.no)+'</h3>'
  +'<button class="add sm grey" onclick="printInstr('+i.id+')">'+ICO.printer+' ورقة التعليمات</button></div>'
  +'<div class=sec><div style="white-space:pre-wrap;font-size:15px;line-height:1.9">'+esc(i.text)+'</div>'
  +'<div class=hint style="margin-top:8px">من: '+esc(i.byName||'')+' — '+esc(chatFmt(i.ts))+' — '
  +(i.toKind==='all'?'كل الموظفين':'مجموعة '+esc((chatGroupOf(s,i.groupId)||{}).name||''))
  +(i.parent?' — تصحيح لتعليم #'+i.parent:'')+'</div></div>';
 h+='<div class=cards><div class=card><small>المطلوب منهم</small><b>'+num(aud.length)+'</b></div>'
  +'<div class=card><small>أكدوا</small><b>'+num(ac.length)+'</b></div>'
  +'<div class=card><small>قيد الانتظار</small><b class="'+(pend.length?'warn':'')+'">'+num(pend.length)+'</b></div></div>';
 if(pend.length)h+='<div class=warnbox>'+num(pend.length)+' لم يؤكدوا'+(i.escalatedAt?' — اتصعّد للمدير '+esc(chatFmt(Date.parse(i.escalatedAt))):'')+'</div>';
 else h+='<div class=okbox>كل الناس أكدت ✅</div>';
 if(done)h+='<div class=okbox>انت أكدت إنك شفت التعليم ✅</div>';
 else if(aud.includes(+me))h+='<div class=panel><button class=add onclick="instrAck('+i.id+')">✅ تم الاطلاع</button></div>';
 h+='<div class=sec><h3>مين أكد</h3>'+PRINT.tbl(['الاسم','الوظيفة','الحالة','وقت التأكيد'],rows)+'</div>';
 if(canAct('instrSend')&&pend.length)h+='<div class=panel><button class="add sm" onclick="instrNudge('+i.id+')">🔔 نبّه الذي قيد الانتظار</button></div>';
 return h}

/* ---------- مطبوعات ---------- */
window.instrHTML=function(id){const s=store(),i=instrById(s,id);if(!i)return '<p>التعليم غير موجود</p>';
 const aud=instrAudience(s,i);
 const rows=aud.map((e,n)=>{const a=(i.acked||[]).find(x=>+x.e===+e);const em=chatEmp(s,e)||{};
  return [String(n+1),esc(em.name||('#'+e)),esc(em.job||''),a?'أكد':'قيد الانتظار',a?esc(chatFmt(Date.parse(a.at)||0)):'']});
 return PRINT.doc({title:'ورقة تعليمات — '+i.no,
  sub:'مستشفى النحاس التخصصي — تعليمات وتأكيد الاطلاع',
  meta:['رقم التعليم: '+esc(i.no),'التاريخ: '+esc(chatFmt(i.ts)),'من: '+esc(i.byName||''),
   'الموجه لـ: '+(i.toKind==='all'?'كل الموظفين':'مجموعة '+esc((chatGroupOf(s,i.groupId)||{}).name||'')),
   'أكدوا: '+num((i.acked||[]).length)+' من '+num(aud.length)],
  body:'<div class=inv-note style="font-size:14px;line-height:1.9;margin:8px 0;white-space:pre-wrap">'+esc(i.text)+'</div>'
   +PRINT.tbl(['م','الاسم','الوظيفة','أكد الاطلاع','وقت التأكيد'],rows),
  note:'التعليم لا يُعدَّل بعد إرساله. أي تصحيح يتم بتعليم جديد مرتبط بهذا الرقم.',
  signs:['الذي أرسل','المدير']})};
window.printInstr=id=>accPrint(instrHTML(id),'ورقة تعليمات');

/* ---------- التصعيد والتنبيهات ---------- */
function chatEscalate(s){
 if(!Array.isArray(s.instrs))return 0;
 let n=0;const now=Date.now();
 const allG=(s.chatGroups||[]).find(g=>g.kind==='all'&&!g.deleted);
 for(const i of s.instrs){
  if(i.deleted||i.escalatedAt)continue;
  const pend=instrPending(s,i);if(!pend.length)continue;
  if(now-(+i.ts||0)<(+i.dueH||4)*3600e3)continue;
  i.escalatedAt=new Date().toISOString();n++;
  const txt='⚠️ تصعيد: تعليم '+i.no+' عدّى '+(+i.dueH||4)+' ساعات و'+pend.length+' لم يؤكدوا: '
   +pend.map(e=>chatEmpName(s,e)).join('، ');
  if(allG)s.msgs.push({id:nid(s,'msgs'),thr:'g:'+allG.id,from:0,fromName:'النظام',text:txt,
   at:NOWT(),ts:Date.now(),kind:'msg',readBy:[]});
  const mgrG=(s.chatGroups||[]).find(g=>!g.deleted&&String(g.name)==='إدارة');
  if(mgrG)s.msgs.push({id:nid(s,'msgs'),thr:'g:'+mgrG.id,from:0,fromName:'النظام',text:txt,at:NOWT(),ts:Date.now(),kind:'msg',readBy:[]});
  AUD('instrEscalate','تعليم',i.id,i.no+' — تصعيد لـ'+pend.length);
 }
 return n}
let _chatTimer=null,_chatSeen=0;
function chatBoot(){
 if(_chatTimer)return;
 _chatTimer=setInterval(()=>{
  try{
   const s=store();if(!s||!s.employees)return;
   const me=chatMe(s);if(!me)return;
   const n=chatUnreadAll(s,me);
   let newest=0,who='';
   for(const t of chatThreads(s,me)){const l=chatLast(s,t.thr);
    if(l&&+l.from!==+me&&(l.ts||0)>newest){newest=l.ts||0;who=t.name}}
   if(newest&&_chatSeen&&newest>_chatSeen&&!document.querySelector('.swal2-popup'))toast('💬 رسالة جديدة من '+who);
   if(newest)_chatSeen=newest;
   const base=String(document.title||'').replace(/^\(\d+\)\s*/,'');
   document.title=n?('('+n+') '+base):base;
   if(chatEscalate(s)){save(s);render()}
  }catch(e){}
 },20000);
}

try{chatBoot()}catch(e){}


/* ================= 0.10.0 — تحديث البرنامج من جوه البرنامج ================= */
function updIsServer(){try{return !!(window.NH&&typeof NH.updateCheck==='function')}catch(e){return false}}
function verCmp(a,b){const x=String(a||'0').split('.').map(n=>+n||0),y=String(b||'0').split('.').map(n=>+n||0);
 for(let i=0;i<3;i++){if((x[i]||0)>(y[i]||0))return 1;if((x[i]||0)<(y[i]||0))return -1}return 0}
let _updInfo=null;
/* 0.36.100: حجم التحديث بالميجا — عشان محمد على نت موبايل محدود */
function fmtSize(b){const n=+b||0;if(!n)return '—';const mb=n/1048576;return (mb>=10?mb.toFixed(1):mb.toFixed(2)).replace(/\.0+$/,'')+' ميجا ('+n.toLocaleString('en-US')+' بايت)'}
window.updCheck=async()=>{
 const box=document.getElementById('upd-res');if(!box)return;
 box.innerHTML='<span class=hint>بيدور على تحديث…</span>';
 let r=null;
 try{
  if(updIsServer())r=await NH.updateCheck();
  else{const res=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
   if(!res.ok)throw new Error('HTTP '+res.status);
   const j=await res.json();
   r={ok:true,current:APP_VER,latest:String(j.ver||''),newer:verCmp(j.ver,APP_VER)>0}}
 }catch(e){r={ok:false,error:(e&&e.message)||'تعذّر الاتصال',detail:String((e&&e.message)||'')}}
 if(!r||r.ok===false){
  /* 0.36.92: رسالة مفهومة بدل كود HTTP في وش المستخدم — التفاصيل تحت */
  const _raw=String((r&&(r.error||r.detail))||'');
  const _busy=/40[13]|rate|limit|403|401/i.test(_raw);
  const _msg=_busy?'خدمة التحديث مشغولة دلوقتي — استنى دقيقة وجرّب تاني.':'تعذّر التحقق من التحديث الآن — اتأكد من الإنترنت وجرّب تاني.';
  box.innerHTML='<div class=warnbox>'+esc(_msg)+(_raw?'<div class=hint style="margin-top:4px">التفاصيل: <span dir=ltr>'+esc(_raw)+'</span></div>':'')+'</div>'
  +'<button class="add sm grey" onclick="updCheck()">جرّب تاني</button>';return}
 _updInfo=r;
 if(r.stable===false){
  box.innerHTML='<div class=updbox>لا توجد نسخة معتمدة (مستقرة) للتنزيل الآن — النسخ الجديدة لا تظهر هنا إلا بعد أن يعلّم المدير عليها «مستقرة».</div>'
   +(r.reason?'<div class=hint>'+esc(String(r.reason))+'</div>':'')
   +'<div class=hint>النسخة الذي عندك: v'+esc(r.current||APP_VER)+'</div>'
   +'<button class="add sm grey" onclick="updCheck()">تحقق تاني</button>';return}
 updLatestSet(r.latest||'');
 if(!r.newer){
  box.innerHTML='<div class=okbox>انت على آخر نسخة معتمدة ✅ (v'+esc(r.current||APP_VER)+')</div>'
   +(r.latest?'<div class=hint>آخر نسخة معتمدة متاحة: v'+esc(r.latest)+'</div>':'')
   +'<div class=hint>الملف المحمّل: <span dir=ltr>'+esc(updFileTxt())+'</span></div>'
   +'<button class="add sm grey" onclick="updCheck()">تحقق تاني</button>';return}
 box.innerHTML='<div class=updbox>⬆ توجد نسخة جديدة: <b>v'+esc(r.latest)+'</b> (انت على v'+esc(r.current||APP_VER)+')</div>'
  +'<div class=hint>حجم التحديث: <b>'+esc(fmtSize(r.size))+'</b>'+(r.kind==='app'?' — ملف الكود بس (المحرك موجود عندك)':'')+'</div>'
  +'<div class=hint>الملف المحمّل: <span dir=ltr>'+esc(updFileTxt())+'</span> · آخر نسخة على السيرفر: <span dir=ltr>'+esc(r.latest||'—')+'</span></div>'
  +(updIsServer()&&canUpd()
    ?'<div class=hint>التحديث بيعمل نسخة احتياطية من البيانات الأول، وبعدها بينزّل النسخة الجديدة ويفتح البرنامج تلقائيًا.</div>'
     +'<button class="add sm" onclick="updApply()">⬇ حدّث الآن</button>'
    :'<div class=hint>اقفل الصفحة وافتحها تاني، أو اضغط:</div><button class="add sm" onclick="updReload()">🔄 حدّث الصفحة</button>')
  +'<button class="add sm grey" onclick="updCheck()">تحقق تاني</button>';
};
/* 0.36.86: إعادة تحميل بمسار جديد — الكاش القديم مش هيقدر يخدم الصفحة */
window.updReload=()=>{
 /* 0.36.115: لو فيه لوب إعادة تحميل، ما نلفّش تاني — نمسح الكاش والـSW ونحمّل مرة واحدة */
 if(window.__nhLoop&&window.NH_HARD_RELOAD)return NH_HARD_RELOAD();
 try{location.replace(location.pathname+'?u='+Date.now())}catch(e){try{if(window.NH_RELOAD)NH_RELOAD();else location.reload()}catch(_){}}};
function updFileTxt(){try{const sc=[...document.scripts].map(x=>x.src).filter(x=>/app\.js/.test(x))[0]||'';
 const m=/app\.js\?v=([^&]+)/.exec(sc);return m?('app.js?v='+m[1]):(sc?sc.split('/').pop():'—')}catch(e){return '—'}}
function updLatestSet(v){const el=document.getElementById('upd-latest');if(el)el.textContent=v||'—'}
/* 0.36.86: لو الصفحة المحمّلة أقدم من النسخة المنشورة — تنبيه ظاهر مش صامت */
window.updStaleWatch=async()=>{
 if(updIsServer())return;
 let j=null;try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;j=await r.json()}catch(e){return}
 const latest=String((j&&j.ver)||'');if(!latest)return;
 updLatestSet(latest);
 if(verCmp(latest,APP_VER)<=0){const b=document.getElementById('nh-stale');if(b)b.remove();return}
 let b=document.getElementById('nh-stale');
 if(!b){b=document.createElement('div');b.id='nh-stale';b.className='noprint';
  b.style.cssText='position:sticky;top:0;z-index:9999;background:#B42318;color:#fff;padding:10px 14px;text-align:center;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.25)';
  document.body.insertBefore(b,document.body.firstChild)}
 b.innerHTML='⚠ لسه على نسخة قديمة (v'+esc(APP_VER)+') — النسخة المنشورة v'+esc(latest)+'. امسح الكاش (Ctrl+Shift+R) أو اقفل التطبيق وافتحه من جديد. '
  +'<button class="add sm" style="margin-inline-start:10px" onclick="updReload()">🔄 حدّث الصفحة</button>';
 /* 0.36.115: نسخة قديمة مخزنة؟ نفصل الـservice worker القديم ونعيد التحميل مرة واحدة بس (بحارس اللوب) */
 try{
  const K='nh.swfix';const tried=sessionStorage.getItem(K);
  if(!tried&&!window.__nhLoop){
   sessionStorage.setItem(K,String(latest));
   if(navigator.serviceWorker&&navigator.serviceWorker.getRegistrations){
    navigator.serviceWorker.getRegistrations().then(rs=>{rs.forEach(r=>{try{r.unregister()}catch(e){}});
     try{if(window.caches&&caches.keys)caches.keys().then(ks=>ks.forEach(k=>{try{caches.delete(k)}catch(e){}}))}catch(e){}
     setTimeout(()=>{try{if(window.NH_RELOAD)NH_RELOAD();else location.reload()}catch(e){}},250);
    }).catch(()=>{});
   }
  }
 }catch(e){}
};
try{window.addEventListener('load',()=>{setTimeout(()=>{try{updStaleWatch()}catch(e){}},1800)})}catch(e){}
window.updApply=async()=>{
 if(!updIsServer())return updReload();
 if(!canUpd())return toast('التحديث للمدير فقط');
 const info=_updInfo||{};
 const ok=await ask('النسخة الذي عندك: v'+esc(APP_VER)+' → النسخة المعتمدة: v'+esc(info.latest||'')+'.\nسيُعمل أولًا نسخة احتياطية كاملة (البيانات + ملفات البرنامج)، وبعدها التنزيل والتأكد من البصمة، وبعدها البرنامج يقفل ويفتح نفسه تاني.\nلو حدثت أي مشكلة فهناك زر «رجوع للنسخة السابقة». لا تغلق البرنامج في النص.','تحديث البرنامج؟','حدّث');
 if(!ok)return;
 const box=document.getElementById('upd-res');
 if(box)box.innerHTML='<div class=updbox>⏳ جاري التحديث… متقفلش البرنامج</div>';
 let r=null;
 try{r=await NH.updateApply()}catch(e){r={ok:false,error:(e&&e.message)||''}}
 if(!r||r.ok===false){if(box)box.innerHTML='<div class=warnbox>التحديث ماحصلش: '+esc(String((r&&r.error)||'خطأ'))+'</div><button class="add sm grey" onclick="updCheck()">جرّب تاني</button>';return}
 const _dl=(()=>{try{const st=(r.steps||[]).find(x=>/^download:/.test(String(x)));if(st)return +String(st).split(':')[1];const f=(r.steps||[]).find(x=>/^file:/.test(String(x)));return f?+String(f).split(':')[1]:0}catch(e){return 0}})();
 if(box)box.innerHTML='<div class=okbox>✅ اتحدّث لـ v'+esc(r.to||'')+'. البرنامج بيعيد التشغيل نفسه…</div>'
  +(_dl?'<div class=hint>اللي اتنزّل فعلًا: <b>'+esc(fmtSize(_dl))+'</b>'+(r.size&&+r.size!==_dl?' (المتوقع '+esc(fmtSize(r.size))+')':'')+'</div>':'')
  +'<div class=hint>نسخة البيانات الاحتياطية: <span dir=ltr>'+esc(r.backup||'')+'</span></div>';
 /* نستنى السيرفر يرجع بالنسخة الجديدة */
 for(let i=0;i<40;i++){
  await new Promise(res=>setTimeout(res,3000));
  try{const h=await NH.hello();if(h&&String(h.ver)===String(r.to)){location.reload();return}}catch(e){}
 }
 toast('البرنامج بيقوم تاني — افتح الصفحة بعد شوية لو مفتحتش لوحدها');
};
/* 0.32.0 — لا توجد أي فحص أو تحديث أوتوماتيك: كل حاجة بضغطة من المستخدم بس */
window.updRollback=async()=>{
 if(!updIsServer())return;
 if(!canUpd())return toast('التحديث للمدير فقط');
 const i=await NH.updateInfo();
 const rb=i&&i.rollback;
 if(!rb||!rb.from)return toast('لا توجد نسخة سابقة مسجلة');
 const ok=await ask('هرجع للنسخة v'+esc(rb.from)+' الذي كانت شغالة قبل التحديث، ومعاها نسخة البيانات الذي كانت قبل التحديث.\nأي بيانات سُجلت بعد التحديث ستُنقل إلى نسخة احتياطية منفصلة (لن تُحذف).\nالبرنامج هيقفل ويفتح نفسه تاني.','رجوع للنسخة السابقة؟','ارجع');
 if(!ok)return;
 const box=document.getElementById('upd-rb');
 if(box)box.innerHTML='<div class=updbox>⏳ بيرجع للنسخة v'+esc(rb.from)+'… متقفلش البرنامج</div>';
 let r=null;
 try{r=await NH.updateRollback()}catch(e){r={ok:false,error:(e&&e.message)||''}}
 if(!r||r.ok===false){if(box)box.innerHTML='<div class=warnbox>الرجوع ماحصلش: '+esc(String((r&&r.error)||'خطأ'))+'</div>';return}
 if(box)box.innerHTML='<div class=okbox>✅ رجع للنسخة v'+esc(r.to||'')+'. البرنامج بيعيد التشغيل نفسه…</div>';
 for(let i2=0;i2<40;i2++){
  await new Promise(res=>setTimeout(res,3000));
  try{const h=await NH.hello();if(h&&String(h.ver)===String(r.to)){location.reload();return}}catch(e){}
 }
 toast('البرنامج بيرجع — افتح الصفحة بعد شوية لو مفتحتش لوحدها');
};



/* ---------- 0.10.0: التشغيل التلقائي مع ويندوز ---------- */
let _svc=null;
/* 0.36.90: أي قسم بيسأل السيرفر بيتنادى لما القسم يتفتح — ومع إعادة محاولة بدل التعليق */
function secBootLoads(){
  try{if(updIsServer()&&curUser()){svcLoad();updLoad();diagLoad();if(typeof updBkInfo==='function')updBkInfo()}}catch(e){}
}
window.svcLoad=async(tries)=>{
 const box=document.getElementById('svc-res');if(!box||!updIsServer())return;
 if(tries==null)tries=2;
 box.innerHTML='<span class=hint>بيسأل عن حالة التشغيل التلقائي…</span>';
 let st=null,_err='';
 try{st=await NH.serviceStatus()}catch(e){_err=(e&&e.message)||''}
 if(!st){
  if(tries>0){setTimeout(()=>{try{svcLoad(tries-1)}catch(e){}},800);return}
  box.innerHTML='<div class=warnbox>تعذّر قراءة حالة التشغيل التلقائي'+(esc(_err)?' — '+esc(_err):'')+'</div>'
   +'<button class="add sm grey" onclick="svcLoad(2)">🔄 حاول تاني</button>';return}
 _svc=st;
 if(st&&st.ok===false&&st.error){box.innerHTML='<div class=warnbox>'+esc(st.error)+'</div><button class="add sm grey" onclick="svcLoad(2)">🔄 حاول تاني</button>';return}
 if(!st||st.supported===false){box.innerHTML='<div class=hint>'+esc((st&&st.note)||'التشغيل التلقائي متاح على ويندوز فقط.')+'</div>';return}
 if(st.installed)box.innerHTML='<div class=okbox>✅ التشغيل التلقائي مفعّل — السيرفر بيقوم لوحده مع الجهاز، ولو وقع بترجع لوحدها.</div>'
  +'<div class=hint>الحالة: '+esc(st.state||'')+(st.next?' — المرة الجاية: '+esc(st.next):'')+'</div>'
  +'<button class="add sm grey" onclick="svcOff()">إلغاء التشغيل التلقائي</button>';
 else box.innerHTML='<div class=warnbox>التشغيل التلقائي غير مفعّل — إذا أُغلق الجهاز لن يقوم السيرفر وحده.</div>'
  +'<button class="add sm" onclick="svcOn()">فعّل التشغيل التلقائي</button>'
  +'<div class=hint>محتاج تفتح البرنامج مرة واحدة بصلاحية مسؤول (Run as administrator).</div>';
};
window.svcOn=async()=>{
 if(!updIsServer())return;if(!canUpd())return toast('للمدير فقط');
 const ok=await ask('ستُعمل مهمة مجدولة في ويندوز تجعل السيرفر يقوم وحده مع الجهاز، ولو توقف يعود وحده. لازم البرنامج يكون مفتوح بصلاحية مسؤول.','تفعيل التشغيل التلقائي؟','فعّل');
 if(!ok)return;
 const r=await NH.serviceInstall();
 const box=document.getElementById('svc-res');
 if(r&&r.ok){toast('اتفعّل التشغيل التلقائي ✅');svcLoad()}
 else if(box)box.innerHTML='<div class=warnbox>'+esc((r&&r.error)||'تعذّر تفعيله')+'</div>';
};
window.svcOff=async()=>{
 if(!updIsServer())return;if(!canUpd())return toast('للمدير فقط');
 const ok=await ask('سيُلغى التشغيل التلقائي — السيرفر لن يقوم وحده مع الجهاز.','إلغاء التشغيل التلقائي؟','الغي');
 if(!ok)return;
 const r=await NH.serviceRemove();
 if(r&&r.ok){toast('اتلغي التشغيل التلقائي');svcLoad()}
};
setTimeout(()=>{try{if(updIsServer()&&curUser())svcLoad()}catch(e){}},6000);



/* ---------- 0.11.0: قسم التحديث الكامل ---------- */
function fmtDT(iso){if(!iso)return '-';const d=new Date(iso);if(isNaN(d))return String(iso);
 const p2=n=>String(n).padStart(2,'0');
 return p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()+' — '+p2(d.getHours())+':'+p2(d.getMinutes())}
window.updLoad=async(tries)=>{
 const box=document.getElementById('upd-info');if(!box)return;
 if(!updIsServer()){box.innerHTML='<div class=hint>نسخة الويب بتحدّث نفسها من الموقع — لا توجد ملفات تتنزّل على الجهاز.</div>';return}
 if(tries==null)tries=2;
 box.innerHTML='<span class=hint>بيسأل السيرفر عن حالة التحديث…</span>';
 let i=null,_err='';
 try{i=await NH.updateInfo()}catch(e){_err=(e&&e.message)||''}
 if(!i||i.ok===false){
  if(tries>0){setTimeout(()=>{try{updLoad(tries-1)}catch(e){}},800);return}
  box.innerHTML='<div class=warnbox>تعذّر قراءة حالة التحديث من السيرفر'+(esc(_err)?' — '+esc(_err):'')+'</div>'
   +'<button class="add sm grey" onclick="updLoad(2)">🔄 حاول تاني</button>';return}
 const ck=i.check, ap=i.apply, bk=i.backup, vr=i.verify, lr=i.lastResult;
 const lrBox=(lr&&lr.ok===false&&lr.rolledBack===true)
  ?'<div class=warnbox style="margin-bottom:8px">⚠ آخر تحديث لـ v'+esc(lr.to||'')+' فشل، والبرنامج رجع تلقائيًا للنسخة السابقة v'+esc(lr.from||'')+' — البيانات كما هي. السبب: '+esc(String(lr.err||'').slice(0,200))+'</div>'
  :(lr&&lr.ok===false&&lr.rolledBack!==true
   ?'<div class=warnbox style="margin-bottom:8px">⚠ آخر تحديث لـ v'+esc(lr.to||'')+' فشل ولم يتمكن من الرجوع وحده. إذا لم يفتح البرنامج: دبل كليك على <b>rollback.cmd</b> جوه فولدر البرنامج. السبب: '+esc(String(lr.err||'').slice(0,200))+'</div>'
   :'');
 box.innerHTML=lrBox+'<table class=ptbl><tr><th style="width:34%">آخر فحص</th><td>'
  +(ck?fmtDT(ck.at)+' — '+(ck.newer?'يوجد جديد v'+esc(ck.latest):'انت على آخر إصدار')+' (v'+esc(ck.cur||'')+')':'لا توجد فحص')+'</td></tr>'
  +'<tr><th>آخر تحديث</th><td>'+(ap?fmtDT(ap.at)+' — من v'+esc(ap.from||'')+' لـ v'+esc(ap.to||'')+(ap.kind==='file'?' (من ملف)':'')+' — '+esc(ap.by||''):'لا توجد تحديث')+'</td></tr>'
  +'<tr><th>آخر نسخة احتياطية</th><td>'+(bk?fmtDT(bk.at)+' — '+num(Math.round((bk.size||0)/1048576*10)/10)+' م.ب':'لا توجد')+'</td></tr>'
  +'<tr><th>اختبار الاسترجاع</th><td>'+(vr?(vr.ok?'<b style="color:#1F7A3F">✅ نجح</b>':'<b style="color:#B42318">❌ فشل</b>')+' — '+fmtDT(vr.at)
    +' — صفوف '+num(((vr.tables||{}).rec)||0)+' / '+num(((vr.live||{}).rec)||0)+(vr.err?' — '+esc(vr.err):''):'قيد الانتظار ميت')+'</td></tr></table>'
  +(i.rollback&&i.rollback.from?'<div class=hint style="margin-top:6px">النسخة السابقة المسجلة: <b>v'+esc(i.rollback.from)+'</b> — رجعت لها في '+fmtDT(i.rollback.at)+'</div>':'');
 const rbBox=document.getElementById('upd-rb');
 if(rbBox)rbBox.innerHTML=(i.rollback&&i.rollback.from)
  ?'<button class="add sm grey" onclick="updRollback()">↩ رجوع للنسخة السابقة (v'+esc(i.rollback.from)+')</button>'
   +'<div class=hint style="margin-top:4px">بيرجّع ملفات النسخة الذي كانت شغالة قبل التحديث، ومعاها نسخة البيانات الذي كانت قبل التحديث. أي بيانات سُجلت بعد التحديث تُنقل إلى نسخة احتياطية منفصلة، ولا تُحذف.</div>'
  :'';
};
window.updFile=async inp=>{
 if(!updIsServer())return;
 const f=inp&&inp.files&&inp.files[0];
 const fn=document.getElementById('upd-fname');if(fn)fn.textContent=f?f.name:'لا توجد ملف مختار';
 if(!f)return;
 if(!canUpd()){toast('التحديث للمدير فقط');inp.value='';return}
 const ok=await ask('الملف: '+esc(f.name)+' ('+num(Math.round(f.size/1048576*10)/10)+' م.ب).\nهذا الملف جلبتَه بنفسك (ليس من النسخ المعتمدة التي يعرضها البرنامج).\nسيُعمل أولًا نسخة احتياطية كاملة (البيانات + ملفات البرنامج)، وبعدها التحديث وفتح البرنامج مرة أخرى. ولو حدثت مشكلة فهناك «رجوع للنسخة السابقة».','تحديث من ملف؟','حدّث');
 if(!ok){inp.value='';return}
 const box=document.getElementById('upd-res');
 if(box)box.innerHTML='<div class=updbox>⏳ بيرفع الملف ويتأكد منه… متقفلش البرنامج</div>';
 let r=null;
 try{r=await NH.updateFromFile(f)}catch(e){r={ok:false,error:(e&&e.message)||''}}
 if(!r||r.ok===false){if(box)box.innerHTML='<div class=warnbox>التحديث ماحصلش: '+esc(String((r&&r.error)||'خطأ'))+'</div>';inp.value='';return}
 if(box)box.innerHTML='<div class=okbox>✅ الملف سليم (v'+esc(r.to||'')+'). البرنامج بيعيد التشغيل نفسه…</div>'
  +'<div class=hint>نسخة البيانات الاحتياطية: <span dir=ltr>'+esc(r.backup||'')+'</span></div>';
 for(let i=0;i<40;i++){
  await new Promise(res=>setTimeout(res,3000));
  try{const h=await NH.hello();if(h&&String(h.ver)===String(r.to)){location.reload();return}}catch(e){}
 }
};
window.updBkTest=async()=>{
 const box=document.getElementById('upd-bkres');if(!box)return;
 box.innerHTML='<span class=hint>بيفتح النسخة الاحتياطية ويقارن…</span>';
 const r=await NH.backupVerify();
 box.innerHTML=(r&&r.ok)?'<div class=okbox>✅ النسخة الاحتياطية سليمة — صفوف '+num(((r.tables||{}).rec)||0)+' من '+num(((r.live||{}).rec)||0)+' في الأصل</div>'
  :'<div class=warnbox>❌ '+esc(String((r&&(r.err||r.error))||'فشل'))+'</div>';
 updLoad();
};
setTimeout(()=>{try{if(updIsServer()&&curUser())updLoad()}catch(e){}},6500);



/* ============ 0.11.0 — البند 2: كل خدمة على حساب المريض ============ */
const CHG_KINDS=['إقامة','عمليات','طوارئ','مستلزمات','عيادة','معمل','أشعة','أخرى'];
const chgOf=(s,pid)=>(s.charges||[]).filter(c=>+c.patient===+pid&&!c.canceled)
 .sort((a,b)=>String(a.date).localeCompare(String(b.date))||(+a.id-+b.id));
/* 0.36.30: كشف الحساب لازم يجمع كل الفواتير (عيادة/تحاليل/عمليات/صيدلية/إقامة) + الخدمات غير المفوترة ناقص كل المدفوع */
const patStmt=(s,pid)=>{
 const invs=(s.invoices||[]).filter(v=>+v.patient===+pid&&!v.canceled&&!v.deleted);
 const rows=invs.map(v=>{
  const tot=r2(invTotal(v));
  const comp=r2(+v.compShare||0);
  /* 0.36.83: المدفوع والمتبقي من نفس دوال الفاتورة (بتحسب حصة التأمين والمرتجع المستخدم) */
  const paid=invPaid(s,v);
  const ret=r2((s.returns||[]).filter(r=>+r.inv===+v.id).reduce((t,r)=>t+(+r.amt||0),0));
  return {v,tot,comp,paid,ret,due:invDue(s,v)}});
 const chg=chgOf(s,pid).filter(c=>!+c.invId);
 const uninv=r2(chg.reduce((t,c)=>t+(+c.net||0),0));
 const totI=r2(rows.reduce((t,x)=>t+x.tot,0)),paidI=r2(rows.reduce((t,x)=>t+x.paid,0));
 const compI=r2(rows.reduce((t,x)=>t+x.comp,0)),dueI=r2(rows.reduce((t,x)=>t+x.due,0));
 const credit=r2(patRetCredit(s,pid)),ppc=r2(patPrepay(s,pid));
 const ppUsed=r2(invs.reduce((t,v)=>t+ppUseOf(v),0));
 return {rows,chg,totI,compI,paidI,dueI,uninv,credit,ppc,ppUsed,grand:r2(totI+uninv),due:r2(dueI+uninv-credit-ppc)}};
const chgSum=(s,pid)=>{const rows=chgOf(s,pid);
 const tot=r2(rows.reduce((t,c)=>t+(+c.net||0),0));
 const inv=r2(rows.filter(c=>+c.invId>0).reduce((t,c)=>t+(+c.net||0),0));
 const st=patStmt(s,pid);
 return {rows,tot,inv,uninv:r2(tot-inv),paid:st.paidI,due:st.due,stmt:st}};
/* 0.36.84: دفعة مقدمة للمريض — استلام · إيصال · استرداد */
function VPrepayForm(pid){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود.</p>';
 return '<div class=crumb><a href="#" onclick="go(\'patient-'+pid+'\');return false">← ملف المريض</a></div>'
 +'<form class=fcard onsubmit="prepaySave(event,'+pid+')"><h3>💳 دفعة مقدمة — '+esc(p.name)+'</h3>'
 +'<p class=hint>الدفعة المقدمة التزام على المستشفى (مش إيراد)، وبتتخصم تلقائيًا من أي فاتورة أو خروج.</p>'
 +'<label>المبلغ (ج)<input name=amt type=number min=0.01 step=0.01 required></label>'
 +'<label>طريقة الدفع<select name=method><option value=cash>نقدي</option><option value=bank>بنك / تحويل</option><option value=wallet>محفظة إلكترونية</option></select></label>'
 +'<label>ملاحظة<input name=note placeholder="مقدم حجز / دفعة دخول"></label>'
 +'<div class=fbtns><button class=add>حفظ وطباعة الإيصال</button>'
 +'<button class="add sm grey" type=button onclick="go(\'patient-'+pid+'\')">رجوع</button></div></form>'}
window.prepaySave=async function(ev,pid){
 ev.preventDefault();if(!canAct('collect'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(ev.target));
 const amt=r2(+f.amt||0);if(!(amt>0))return warn('أدخل مبلغ صحيح','الدفعة المقدمة');
 const g=assertDayOpen(s,TODAY(),'دفعة مقدمة');if(!g.ok)return;
 const id=nid(s,'prepays');
 s.prepays=s.prepays||[];
 s.prepays.push({id,no:'PP-'+id,patient:+pid,amt,date:g.date,method:String(f.method||'cash'),
  note:String(f.note||'').trim(),by:(curUser()||{}).name||(curUser()||{}).u||'',at:NOWT(),uses:[]});
 AUD('add','دفعة مقدمة',id,'دفعة '+num(amt)+' ج — '+((pat(s,pid)||{}).name||''));
 try{settlePrepay(s,+pid,'تسوية على فواتير قائمة')}catch(e){}
 save(s);go('prepay-'+id);toast('اتسجلت الدفعة المقدمة '+num(amt)+' ج')};
window.prepayRefund=async function(id){
 if(!canAct('refund'))return toast('غير مسموح');
 const s=store(),pp=(s.prepays||[]).find(x=>+x.id===+id);if(!pp)return;
 const open=r2(prepayOpen(pp));if(!(open>0.01))return toast('مفيش رصيد متبقي في الدفعة دي');
 const v=await prompt2('المبلغ المطلوب استرداده (المتاح '+num(open)+' ج)',String(open));
 if(v===null)return;const chk=moneyNum(v,'مبلغ الاسترداد');if(!chk.ok)return warn(chk.msg,'الاسترداد');
 if(chk.val>open+0.001)return warn('أكبر من المتاح','الاسترداد');
 const g=assertDayOpen(s,TODAY(),'استرداد دفعة مقدمة');if(!g.ok)return;
 const gate=refundGate(s,chk.val);
 if(!gate.ok){
  /* 0.36.85: مش رفض جاف — طلب اعتماد بيظهر في قائمة المدير */
  s.apprReq=s.apprReq||[];
  s.apprReq.push({id:nid(s,'apprReq'),kind:'prepay',prepay:+pp.id,patient:+pp.patient,amt:chk.val,why:gate.why,
   date:g.date,by:(curUser()||{}).name||(curUser()||{}).u||'',at:NOWT(),status:'pending'});
  AUD('add','طلب اعتماد',pp.id,'طلب رد نقدي '+num(chk.val)+' ج من دفعة مقدمة '+pp.no+' — '+gate.why);
  save(s);render();return toast('اتسجل طلب اعتماد للمدير — رد '+num(chk.val)+' ج')}
 const cash=cashOnHand(s);
 if(chk.val>cash+0.001)return warn('الخزينة فيها '+num(cash)+' ج بس','رصيد الخزينة لا يكفي');
 pp.uses=(pp.uses||[]).concat([{date:g.date,amt:chk.val,ref:'استرداد',noled:1}]);
 s.refunds=s.refunds||[];
 s.refunds.push({id:nid(s,'refunds'),patient:+pp.patient,prepay:pp.id,amt:chk.val,date:g.date,at:NOWT(),
  reason:'استرداد دفعة مقدمة '+pp.no,by:(curUser()||{}).name||'',apprBy:gate.by||''});
 AUD('refund','رد نقدي',pp.id,'استرداد دفعة مقدمة '+pp.no+' — '+num(chk.val)+' ج'+(gate.by?' — باعتماد '+gate.by:''));
 save(s);render();toast('اتسجل استرداد '+num(chk.val)+' ج')};
/* 0.36.85: طلبات اعتماد المدير (رد نقدي لدفعة مقدمة) */
window.apprApprove=async function(id){
 const s=store();if(!isAdmin())return toast('اعتماد الطلبات للمدير بس');
 const q=(s.apprReq||[]).find(x=>+x.id===+id);if(!q||q.status!=='pending')return;
 const dg=assertDayOpen(s,TODAY(),'اعتماد رد نقدي');if(!dg.ok)return;
 if(String(q.kind)==='prepay'){
  const pp=(s.prepays||[]).find(x=>+x.id===+q.prepay);if(!pp)return warn('الدفعة مش موجودة','اعتماد');
  const open=r2(prepayOpen(pp));
  if(q.amt>open+0.001)return warn('المتبقي في الدفعة '+num(open)+' ج بس','اعتماد');
  const csh=cashOnHand(s);if(q.amt>csh+0.001)return warn('الخزينة فيها '+num(csh)+' ج بس','رصيد الخزينة لا يكفي');
  pp.uses=(pp.uses||[]).concat([{date:dg.date,amt:q.amt,ref:'استرداد',noled:1}]);
  s.refunds=s.refunds||[];
  const rf={id:nid(s,'refunds'),patient:+q.patient,prepay:pp.id,amt:q.amt,date:dg.date,at:NOWT(),
   reason:'استرداد دفعة مقدمة '+pp.no,by:q.by||'',apprBy:(curUser()||{}).name||''};
  s.refunds.push(rf);
  AUD('refund','رد نقدي',pp.id,'اعتماد رد نقدي '+num(q.amt)+' ج — دفعة مقدمة '+pp.no+' — باعتماد '+((curUser()||{}).name||''))}
 q.status='approved';q.apprBy=(curUser()||{}).name||'';q.apprAt=NOWT();
 save(s);render();toast('اتعتمد الطلب واتسجل الرد النقدي')};
window.apprReject=async function(id){
 const s=store();if(!isAdmin())return toast('اعتماد الطلبات للمدير بس');
 const q=(s.apprReq||[]).find(x=>+x.id===+id);if(!q||q.status!=='pending')return;
 const why=await prompt2('سبب رفض الطلب (اختياري)','');if(why===null)return;
 q.status='rejected';q.rejBy=(curUser()||{}).name||'';q.rejAt=NOWT();q.rejWhy=String(why||'').trim();
 AUD('edit','طلب اعتماد',q.id,'رفض طلب رد نقدي '+num(q.amt)+' ج'+(q.rejWhy?' — '+q.rejWhy:''));
 save(s);render();toast('اترفض الطلب')};
function VApprQ(){const s=store();
 const list=(s.apprReq||[]).slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
 const pend=list.filter(x=>x.status==='pending');
 const rows=pend.map(q=>'<tr><td>'+fdate(q.date)+'</td><td>'+esc((pat(s,q.patient)||{}).name||'—')+'</td>'
  +'<td>'+esc(q.kind==='prepay'?'دفعة مقدمة':'مرتجع')+'</td><td><b>'+num(q.amt)+'</b></td>'
  +'<td>'+esc(q.why||'')+'</td><td>'+esc(q.by||'—')+'</td>'
  +'<td><button class="add sm" onclick="apprApprove('+q.id+')">✔ اعتماد</button> '
  +'<button class="add sm grey" onclick="apprReject('+q.id+')">✖ رفض</button></td></tr>').join('');
 const done=list.filter(x=>x.status!=='pending').slice(0,20).map(q=>'<tr><td>'+fdate(q.date)+'</td>'
  +'<td>'+esc((pat(s,q.patient)||{}).name||'—')+'</td><td>'+num(q.amt)+'</td>'
  +'<td>'+(q.status==='approved'?'<b style="color:#0a0">معتمد</b>':'<b style="color:#c00">مرفوض</b>')+'</td>'
  +'<td>'+esc(q.apprBy||q.rejBy||'—')+'</td></tr>').join('');
 let h='<div class=mtop><h3>🔔 طلبات اعتماد المدير ('+pend.length+')</h3>'
  +'<button class="add grey" onclick="printApprQ()">'+ICO.printer+' طباعة A4</button></div>';
 h+='<div class=sec><h3>معلقة</h3>'+(pend.length
  ?'<table class=ptbl><tr><th>التاريخ</th><th>المريض</th><th>النوع</th><th>المبلغ (ج)</th><th>السبب</th><th>مقدم الطلب</th><th></th></tr>'+rows+'</table>'
  :'<p class=hint>مفيش طلبات معلقة.</p>')+'</div>';
 h+='<div class=sec><h3>آخر القرارات</h3>'+(done.length
  ?'<table class=ptbl><tr><th>التاريخ</th><th>المريض</th><th>المبلغ</th><th>الحالة</th><th>بواسطة</th></tr>'+done+'</table>'
  :'<p class=hint>لا يوجد.</p>')+'</div>';
 return h}
function printApprQ(){const s=store();
 const list=(s.apprReq||[]).slice().sort((a,b)=>String(a.at||'').localeCompare(String(b.at||'')));
 const rows=list.map(q=>[fdate(q.date),esc((pat(s,q.patient)||{}).name||'—'),esc(q.kind==='prepay'?'دفعة مقدمة':'مرتجع'),
  {html:num(q.amt)},esc(q.status==='pending'?'معلق':(q.status==='approved'?'معتمد':'مرفوض')),esc(q.by||'—'),esc(q.apprBy||q.rejBy||'—')]);
 const html=PRINT.doc({title:'طلبات اعتماد ردود نقدية',sub:s.cfg.name,
  meta:['التاريخ: '+fdate(TODAY()),'عدد الطلبات: '+list.length],
  body:(rows.length?PRINT.tbl(['التاريخ','المريض','النوع','المبلغ (ج)','الحالة','مقدم الطلب','اعتماد'],rows):'<p>لا يوجد طلبات.</p>'),
  signs:['المدير المالي','المدير']});
 accPrint(html,'طلبات الاعتماد')}
function VPrepay(id){const s=store(),pp=(s.prepays||[]).find(x=>+x.id===+id);
 if(!pp)return '<p class=hint>الدفعة غير موجودة.</p>';
 const p=pat(s,pp.patient)||{},open=r2(prepayOpen(pp));
 const uses=(pp.uses||[]).map(u=>[fdate(u.date),esc(u.ref||''),{html:num(u.amt)}]);
 const body=PRINT.tbl(['التاريخ','البيان','المبلغ (ج)'],uses.length?uses:[['—','لا يوجد استخدام','—']])
  +'<p class=hint>المتبقي من الدفعة: <b>'+num(open)+' ج</b></p>';
 return '<div class=crumb><a href="#" onclick="go(\'patient-'+pp.patient+'\');return false">← ملف المريض</a></div>'
 +PRINT.doc({title:'إيصال دفعة مقدمة',sub:esc(p.name||''),
  meta:['رقم الإيصال : <b>'+esc(pp.no)+'</b>','التاريخ : '+fdate(pp.date),'طريقة الدفع : '+esc(pp.method==='bank'?'بنك / تحويل':(pp.method==='wallet'?'محفظة إلكترونية':'نقدي')),
   'بواسطة : '+esc(pp.by||'—')],
  body:body,totals:[{k:'قيمة الدفعة',v:pp.amt},{k:'المستخدم منها',v:r2((+pp.amt||0)-open)},{k:'المتبقي',v:open,grand:true}],
  note:pp.note||'',signs:['المريض','الخزنة']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(open>0.01&&canAct('refund')?'<button class="add sm grey" onclick="prepayRefund('+pp.id+')">استرداد الباقي</button> ':'')
 +'<button class="add sm grey" onclick="go(\'patient-'+pp.patient+'\')">رجوع</button></div>'}
function VPatAcc(pid){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود. <a href="#" onclick="go(\'patients\');return false">رجوع</a></p>';
 const a=chgSum(s,pid),ST=a.stmt;
 const rows=ST.rows.map(x=>[fdate(x.v.date),'فاتورة '+esc(x.v.no),esc(x.v.clinic?clinicName(s,x.v.clinic):'—'),
   {html:num(x.tot)},{html:num(x.comp)},{html:num(x.paid)},{html:num(x.ret)},{html:num(x.due)}]);
 const chgRows=ST.chg.map(c=>[fdate(c.date),esc(c.kind),esc(c.desc),num(c.qty),{html:num(c.price)},{html:num(c.net)},'غير مفوترة']);
 return '<div class=crumb><a href="#" onclick="go(\'patient-'+pid+'\');return false">← ملف المريض</a></div>'
 +PRINT.doc({title:'كشف حساب مريض',sub:esc(p.name)+' — ملف '+(esc(p.no)||'—'),
   meta:['التاريخ : '+fdate(TODAY()),'الهاتف : '+(esc(p.phone)||'—')],
   body:'<div class=doc-sub>الفواتير ('+ST.rows.length+')</div>'
     +(ST.rows.length?PRINT.tbl([{t:'التاريخ'},{t:'الفاتورة'},{t:'العيادة / النوع'},{t:'الإجمالي'},{t:'حصة التأمين'},{t:'المدفوع'},{t:'مرتجع'},{t:'المتبقي'}],rows)
      :'<p class=hint>لا توجد فواتير.</p>')
     +'<div class=doc-sub>خدمات غير مفوترة ('+ST.chg.length+')</div>'
     +(ST.chg.length?PRINT.tbl([{t:'التاريخ'},{t:'النوع'},{t:'البيان'},{t:'عدد'},{t:'السعر'},{t:'الإجمالي'},{t:'الفاتورة'}],chgRows)
      :'<p class=hint>لا توجد خدمات غير مفوترة.</p>'),
   totals:[{k:'إجمالي الفواتير',v:ST.totI},{k:'حصة التأمين/الشركة',v:ST.compI},{k:'المدفوع',v:ST.paidI},
    {k:'المتبقي على المريض من الفواتير',v:ST.dueI,grand:(ST.credit<=0&&ST.ppc<=0)},
    {k:'خدمات لسه ما اتحسبتش على فاتورة',v:ST.uninv}]
    .concat((()=>{const pp=r2((store().prepays||[]).filter(x=>+x.patient===+pid&&!x.canceled).reduce((t,x)=>t+((x.uses||[]).reduce((a,u)=>a+(+u.amt||0),0)),0));
      const op=r2(patPrepay(store(),pid));
      const out=[];if(pp>0)out.push({k:'مستخدم من دفعة مقدمة',v:pp});if(op>0)out.push({k:'رصيد دفعة مقدمة متبقٍ',v:op});
      return out})())
    .concat((ST.credit>0||ST.ppc>0)?[{k:'رصيد دائن للمريض (دفعات مقدمة/مرتجعات)',v:r2(ST.credit+ST.ppc)},{k:'صافي المتبقي بعد الرصيد الدائن',v:ST.due,grand:true}]:[]),
   signs:['الحسابات','المريض']})
 +'<div class="panel noprint">'
 +((a.uninv>0&&canAct('invNew'))?'<div class=panel style="border-color:#B42318"><b style="color:#B42318">⚠ فيه خدمات بـ '+num(a.uninv)+' ج لسه ما اتحسبتش على أي فاتورة</b><p class=hint>لو ما اتحوّلتش لفاتورة، فلوسها مش هتتطالب. استخدم زر «فوترة الخدمات غير المفوترة».</p></div>':'')
 +(canAct('chargeAdd')?'<button class="add sm" onclick="go(\'chg-new-'+pid+'\')">➕ خدمة على الحساب</button> ':'')
 +(canAct('invNew')&&a.uninv>0?'<button class="add sm" onclick="chgToInv('+pid+')">🧾 فوترة الخدمات غير المفوترة ('+num(a.uninv)+' ج)</button> ':'')
 +'<button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +'<button class="add sm grey" onclick="go(\'patient-'+pid+'\')">رجوع</button></div>'
 +'<div class="panel noprint"><h3>تفاصيل الخدمات ('+a.rows.length+')</h3>'
 +(a.rows.length?a.rows.slice().reverse().map(c=>'<div class=invrow><span class=no>'+fdate(c.date)+'</span>'
   +'<span class=m><b>'+esc(chgLabel(c))+'</b><br><small>'+num(c.qty)+' × '+num(c.price)+' = '+num(c.net)+' ج'
   +(c.invId?' · <b style="color:#1F7A3F">مفوترة</b>':' · <b style="color:#B42318">غير مفوترة</b>')+'</small></span>'
   +(canAct('chargeAdd')&&!c.invId?'<button class="add sm grey" onclick="chgDel('+c.id+','+pid+')">حذف</button>':'')
   +'</div>').join(''):'<p class=hint>لا توجد خدمات.</p>')+'</div>'}
function VChgForm(pid){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود.</p>';
 return '<div class=crumb><a href="#" onclick="go(\'patacc-'+pid+'\');return false">← حساب المريض</a></div>'
 +'<form class=fcard onsubmit="chgSave(event,'+pid+')"><h3>خدمة على حساب '+esc(p.name)+'</h3>'
 +'<label>نوع الخدمة<select name=kind>'+CHG_KINDS.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
 +'<label>البيان<input name=desc required placeholder="مثال: يوم إقامة / عملية استئصال المرارة"></label>'
 +'<label>العدد<input name=qty type=number step=0.01 min=0.01 value=1></label>'
 +'<label>سعر الوحدة (ج)<input name=price type=number step=0.01 min=0 value=0></label>'
 +'<label>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
 +'<label>ملاحظات<input name=notes></label>'
 +'<div class=fbtns><button class=add>تحميل على الحساب</button>'
 +'<button class="add grey" type=button onclick="go(\'patacc-'+pid+'\')">رجوع</button></div></form>'}
window.chgSave=(e,pid)=>{e.preventDefault();if(!canAct('chargeAdd'))return toast('غير مسموح');
 if(dayLocked(store(),TODAY()))return warn(lockedMsg(TODAY()),'اليوم مقفول');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 const qty=+f.qty||1,price=+f.price||0;
 const c={id:nid(s,'charges'),patient:+pid,date:f.date||TODAY(),kind:f.kind||'أخرى',
  desc:String(f.desc||'').trim(),qty,price,net:r2(qty*price),invId:0,
  notes:String(f.notes||'').trim(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 /* 0.36.84: بند الإقامة اليدوي بيتعلّم على التنويم النشط عشان مايتحسبش مرتين */
 if(String(c.kind)==='إقامة'){const _ad=(s.admissions||[]).filter(x=>+x.patient===+pid&&x.status==='active')
  .sort((a,b)=>String(b.dateIn||'').localeCompare(String(a.dateIn||'')))[0];if(_ad)c.adm=_ad.id}
 if(!c.desc)return warn('أدخل بيان الخدمة','البيان');
 s.charges.push(c);
 AUD('add','حساب مريض',pid,'خدمة '+c.kind+' — '+c.desc+' — '+num(c.net)+' ج');
 save(s);
 /* 0.36.117: لو فيه فاتورة مفتوحة لنفس المريض الخدمة تدخلها، وإلا نعمل فاتورة جاهزة بيها */
 try{
  if(invDraft&&+invDraft.patient===+pid){
   invDraft.items=(invDraft.items||[]).filter(x=>x&&((+x.price||0)>0||(x.name||'').trim()));
   invDraft.items.push({name:c.desc||c.kind,price:+c.price||0,qty:+c.qty||1,charge:+c.id});
   invBack=+pid;
   toast('اتضافت على الفاتورة المفتوحة');
   go('inv-new');return;
  }
  invDraft={patient:+pid,date:TODAY(),clinic:'',payer:'cash',payerName:'',items:[{name:c.desc||c.kind,price:+c.price||0,qty:+c.qty||1,charge:+c.id}],disc:0,paid:'',notes:''};
  invPid=+pid;invBack=+pid;
  go('inv-new');toast('اتعملت فاتورة بالخدمة');return;
 }catch(e){}
 go('patacc-'+pid);toast('اتحمّلت الخدمة على حساب المريض')};
window.chgDel=async(id,pid)=>{const s=store(),c=(s.charges||[]).find(x=>+x.id===+id);if(!c)return;
 if(!canAct('chargeAdd'))return toast('غير مسموح');
 if(c.invId)return warn('الخدمة هذه متفوترة — تُعالج من الفاتورة','غير ممكن');
 if(dayLocked(s,c.date))return warn(lockedMsg(c.date),'اليوم مقفول');
 /* 0.36.39: ممنوع حذف نهائي — إلغاء بسبب والسطر يفضل في السجل */
 if(!(await ask('الخدمة «'+c.desc+'» هتتلغي بسبب وتفضل في سجل المريض.','إلغاء الخدمة؟','كمّل')))return;
 const why=await prompt2('سبب الإلغاء (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإلغاء','سبب الإلغاء');
 c.canceled=1;c.cancelReason=String(why).trim();c.cancelBy=(curUser()||{}).name||'';c.cancelAt=NOWT();
 AUD('cancel','حساب مريض',pid,'إلغاء خدمة «'+c.desc+'» ('+num(c.net)+' ج) — السبب: '+c.cancelReason);
 save(s);render();toast('اتلغت الخدمة — السجل محفوظ')};
/* 0.36.83: فوترة كل الخدمات غير المفوترة — مصدر واحد لزر الشاشة وللخروج */
const chgLabel=c=>{const k=String(c.kind||''),d=String(c.desc||'');
 if(k==='طوارئ'){const dd=d.replace(/^زيارة\s*طوارئ\s*—\s*/,'');return 'زيارة طوارئ'+(dd?' — '+dd:'')}
 return d.indexOf(k)===0?d:(k?k+' — ':'')+d};
function billUnbilled(s,pid,note,mergeFrom){
 const rows=chgOf(s,pid).filter(c=>!c.invId);
 if(!rows.length)return null;
 const newItems=rows.map(c=>({name:chgLabel(c),price:+c.net||0,qty:1}));
 /* لو فيه فاتورة مفتوحة لنفس المريض من نفس الفترة، الخدمات بتتضاف عليها بدل فاتورة تانية */
 let v=null;
 if(mergeFrom){const cand=(s.invoices||[]).filter(x=>+x.patient===+pid&&!x.canceled&&!x.deleted
   &&String(x.date||'')>=String(mergeFrom)&&invDue(s,x)>0.01);
  cand.sort((a,b)=>String(b.date).localeCompare(String(a.date))||(+b.id-+a.id));v=cand[0]||null}
 if(v){v.items=(v.items||[]).concat(newItems);
  v.notes=String(v.notes||'')+(v.notes?' · ':'')+(note||'خدمات إضافية');
  recalcVat(s,v);applyPayer(s,v)}
 else{v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+pid,date:TODAY(),clinic:0,
   items:newItems,disc:0,paid:0,notes:note||'من حساب المريض',payer:'cash',payerName:'',
   by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
  applyPayer(s,v);
  s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v)}
 rows.forEach(c=>{c.invId=v.id});
 try{settlePrepay(s,pid,'فاتورة '+v.no)}catch(e){}
 AUD('add','فاتورة',v.id,'فاتورة '+v.no+(note?' — '+note:'')+' — '+num(invTotal(v))+' ج');
 return v}
window.chgToInv=pid=>{const s=store();const v=billUnbilled(s,pid,'من حساب المريض');
 if(!v)return toast('لا توجد خدمات غير مفوترة');
 save(s);go('inv-'+v.id);toast('اتعملت الفاتورة رقم '+v.no)};



/* ============ 0.11.0 — البند 3: الملف الطبي ============ */
const ALLER_SEV=['خفيفة','متوسطة','شديدة'];
const HIST_KINDS=['مرض مزمن','عملية سابقة','تاريخ عائلي','ملاحظة'];
const CONSENT_KINDS=['عملية','إجراء طبي','تخدير','دخول مستشفى'];
const medOf=(s,pid,k)=>{const rows=(s[k]||[]).filter(r=>+r.patient===+pid&&!r.canceled);
 const list=(VMEDC.indexOf(k)<0)?rows:rows.map(vRowOpen).filter(Boolean);
 return list.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||(+a.id-+b.id))};
const medAllergies=pid=>medOf(store(),pid,'allergies');
function medBox(pid,title,sub,rows,empty){return '<div class="panel"><h3>'+title+(sub?' <small class=hint>'+sub+'</small>':'')+'</h3>'
 +(rows.length?rows.join(''):'<p class=hint>'+empty+'</p>')+'</div>'}
function VMedFile(pid){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود. <a href="#" onclick="go(\'patients\');return false">رجوع</a></p>';
 if(vIsLocked())return medLockCard(p);
 const can=canAct('medEdit');
 const al=medOf(s,pid,'allergies'),hi=medOf(s,pid,'medHist'),dx=medOf(s,pid,'dxs'),pl=medOf(s,pid,'plans'),cn=medOf(s,pid,'consents');
 const row=(r,m)=>'<div class=invrow><span class=no>'+fdate(r.date)+'</span><span class=m>'+m+'</span></div>';
 let h='<div class=crumb><a href="#" onclick="go(\'patient-'+pid+'\');return false">← ملف المريض</a></div>';
 h+='<div class=phead><div class=pav>🩺</div><div class=pinfo><h2>الملف الطبي — '+esc(p.name)+'</h2>'
  +'<div class=pmata><span>📁 ملف <b>'+esc(p.no)+'</b></span>'+(age(p.birth)?'<span>'+age(p.birth)+' سنة</span>':'')
  +(p.sex?'<span>'+esc(p.sex)+'</span>':'')+(al.length?'<span class=over>⚠️ حساسية: '+al.length+'</span>':'')+'</div></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="medPrint('+pid+')">'+ICO.printer+' طباعة الملف الطبي A4</button> '
  +'<button class="add sm grey" onclick="go(\'patacc-'+pid+'\')">🧾 حساب المريض</button></div>';
 // الحساسية
 h+=medBox(pid,'⚠️ الحساسية',al.length?al.length+' مسجلة':'',al.map(r=>row(r,'<b>'+esc(r.substance)+'</b> — '+esc(r.reaction||'')
   +' <span class="tag '+(r.severity==='شديدة'?'off':'')+'">'+esc(r.severity||'')+'</span>'
   +(can?' <button class="add sm grey" onclick="medDel(\'allergies\','+r.id+','+pid+')">حذف</button>':''))),'لا توجد حساسية مسجلة.');
 if(can)h+='<form class=fcard onsubmit="medSave(event,'+pid+',\'allergies\')"><h3>➕ حساسية جديدة</h3>'
  +'<label>المادة / الدواء<input name=substance required placeholder="مثال: بنسلين"></label>'
  +'<label>رد الفعل<input name=reaction placeholder="مثال: طفح جلدي"></label>'
  +'<label>الشدة<select name=severity>'+ALLER_SEV.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
  +'<div class=fbtns><button class=add>تسجيل الحساسية</button></div></form>';
 // التاريخ المرضي
 h+=medBox(pid,'📜 التاريخ المرضي','',hi.map(r=>row(r,'<b>'+esc(r.kind)+'</b> — '+esc(r.text)
   +(can?' <button class="add sm grey" onclick="medDel(\'medHist\','+r.id+','+pid+')">حذف</button>':''))),'لا توجد تاريخ مسجل.');
 if(can)h+='<form class=fcard onsubmit="medSave(event,'+pid+',\'medHist\')"><h3>➕ إضافة للتاريخ المرضي</h3>'
  +'<label>النوع<select name=kind>'+HIST_KINDS.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
  +'<label>التفاصيل<input name=text required placeholder="مثال: سكر نوع 2 من 2019"></label>'
  +'<div class=fbtns><button class=add>إضافة</button></div></form>';
 // التشخيص
 h+=medBox(pid,'🔎 التشخيص',dx.filter(r=>r.status!=='اتعالج').length+' نشط',dx.map(r=>row(r,'<b>'+esc(r.dx)+'</b>'
   +(r.doctor?' — د. '+esc(r.doctor):'')+' <span class="tag '+(r.status==='اتعالج'?'':'off')+'">'+esc(r.status||'نشط')+'</span>'
   +(r.notes?'<br><small>'+esc(r.notes)+'</small>':'')
   +(can?' <button class="add sm grey" onclick="medDel(\'dxs\','+r.id+','+pid+')">حذف</button>':''))),'لا توجد تشخيص مسجل.');
 if(can)h+='<form class=fcard onsubmit="medSave(event,'+pid+',\'dxs\')"><h3>➕ تشخيص</h3>'
  +'<label>التشخيص<input name=dx required placeholder="مثال: التهاب رئوي حاد"></label>'
  +'<label>الدكتور<input name=doctor list=mddocs1 placeholder="أدخل أو اختر"><datalist id=mddocs1>'+dlOpts((s.doctors||[]).map(d=>d.name))+'</datalist></label>'
  +'<label>الحالة<select name=status><option>نشط</option><option>اتعالج</option></select></label>'
  +'<label>ملاحظات<input name=notes></label>'
  +'<div class=fbtns><button class=add>تسجيل التشخيص</button></div></form>';
 // خطة العلاج
 h+=medBox(pid,'💊 خطة العلاج','',pl.map(r=>row(r,esc(r.plan)+(r.doctor?' <small>— د. '+esc(r.doctor)+'</small>':'')
   +(can?' <button class="add sm grey" onclick="medDel(\'plans\','+r.id+','+pid+')">حذف</button>':''))),'لا توجد خطة مسجلة.');
 if(can)h+='<form class=fcard onsubmit="medSave(event,'+pid+',\'plans\')"><h3>➕ خطة علاج</h3>'
  +'<label>الخطة<textarea name=plan rows=2 required placeholder="مثال: مضاد حيوي وريد 5 أيام + محلول"></textarea></label>'
  +'<label>الدكتور<input name=doctor list=mddocs2 placeholder="أدخل أو اختر"><datalist id=mddocs2>'+dlOpts((s.doctors||[]).map(d=>d.name))+'</datalist></label>'
  +'<div class=fbtns><button class=add>حفظ الخطة</button></div></form>';
 // الموافقة المستنيرة
 h+=medBox(pid,'✍️ الموافقات المستنيرة','',cn.map(r=>row(r,'<b>'+esc(r.kind)+'</b> — '+esc(r.procedure||'')
   +(r.signedBy?' · وقّع: '+esc(r.signedBy)+' ('+esc(r.relation||'المريض')+')':'')
   +(r.witness?' · شاهد: '+esc(r.witness):'')
   +(can?' <button class="add sm grey" onclick="medDel(\'consents\','+r.id+','+pid+')">حذف</button>':''))),'لا توجد موافقات مسجلة.');
 if(can)h+='<form class=fcard onsubmit="medSave(event,'+pid+',\'consents\')"><h3>➕ موافقة مستنيرة</h3>'
  +'<label>النوع<select name=kind>'+CONSENT_KINDS.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
  +'<label>الإجراء<input name=procedure placeholder="مثال: استئصال المرارة بالمنظار"></label>'
  +'<label>الدكتور<input name=doctor list=mddocs3 placeholder="أدخل أو اختر"><datalist id=mddocs3>'+dlOpts((s.doctors||[]).map(d=>d.name))+'</datalist></label>'
  +'<label>الموقّع<input name=signedBy placeholder="اسم المريض أو ولي الأمر"></label>'
  +'<label>صفته<select name=relation><option>المريض</option><option>ولي أمر</option><option>وصي</option></select></label>'
  +'<label>الشاهد<input name=witness></label>'
  +'<label>ملاحظات<input name=notes></label>'
  +'<div class=fbtns><button class=add>تسجيل الموافقة</button></div></form>';
 return h}
window.medSave=async(e,pid,k)=>{e.preventDefault();if(!canAct('medEdit'))return toast('غير مسموح');
 if(VMEDC.indexOf(k)>=0&&!VKEY)return warn('الخزنة الطبية مقفولة — افتحها الأول لأجل تسجل في الملف الطبي.','الملف الطبي');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 const r={id:nid(s,k),patient:+pid,date:TODAY(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 for(const key in f)r[key]=String(f[key]||'').trim();
 if(k==='allergies'&&!r.substance)return warn('أدخل اسم المادة','الحساسية');
 if(k==='medHist'&&!r.text)return warn('أدخل التفاصيل','التاريخ المرضي');
 if(k==='dxs'&&!r.dx)return warn('أدخل التشخيص','التشخيص');
 if(k==='plans'&&!r.plan)return warn('أدخل الخطة','خطة العلاج');
 const row=(VMEDC.indexOf(k)>=0)?await vSealRow(r):r;
 s[k].push(row);
 /* الخزنة الطبية: ممنوع نكتب نص طبي في سجل التدقيق — السجل بيتزامن مع السيرفر */
 AUD('add','ملف طبي',pid,({allergies:'حساسية جديدة',medHist:'تاريخ مرضي',dxs:'تشخيص',plans:'خطة علاج',consents:'موافقة'})[k]||'سطر في الملف الطبي');
 save(s);render();toast('تم التسجيل في الملف الطبي')};
/* 0.36.28: ممنوع حذف نهائي في الملف الطبي — إلغاء بسبب، والسطر يفضل ظاهر */
window.medDel=async(k,id,pid)=>{const s=store(),row=(s[k]||[]).find(r=>+r.id===+id);if(!row)return;
 if(!(await ask('السطر هيتلغى بسبب، ويفضل ظاهر في السجل — مفيش حذف نهائي.','إلغاء السطر؟','كمّل')))return;
 const why=await prompt2('سبب الإلغاء (إجباري)','');if(why===null)return;
 if(!String(why).trim())return warn('لازم تكتب سبب الإلغاء','سبب الإلغاء');
 row.canceled=1;row.cancelReason=String(why).trim();
 row.cancelBy=(curUser()||{}).name||(curUser()||{}).u||'';row.cancelAt=NOWT();row.cancelDate=TODAY();
 AUD('cancel','ملف طبي',pid,'إلغاء سطر من '+k+' — السبب: '+row.cancelReason);
 save(s);toast('اتلغى السطر بسبب — السجل محفوظ');render()};
window.medPrint=pid=>{if(vIsLocked())return warn('الملف الطبي مقفول — افتح الخزنة الأول.','الملف الطبي');const s=store(),p=pat(s,pid);
 const al=medOf(s,pid,'allergies'),hi=medOf(s,pid,'medHist'),dx=medOf(s,pid,'dxs'),pl=medOf(s,pid,'plans'),cn=medOf(s,pid,'consents');
 const T=(head,rows)=>rows.length?PRINT.tbl(head.map(t=>({t})),rows.map(r=>r)):'<p class=hint>لا يوجد.</p>';
 const body='<div class=doc-sub>الحساسية</div>'+T(['المادة','رد الفعل','الشدة'],al.map(r=>[esc(r.substance),esc(r.reaction||''),esc(r.severity||'')]))
  +'<div class=doc-sub>التاريخ المرضي</div>'+T(['التاريخ','النوع','التفاصيل'],hi.map(r=>[fdate(r.date),esc(r.kind),esc(r.text)]))
  +'<div class=doc-sub>التشخيص</div>'+T(['التاريخ','التشخيص','الدكتور','الحالة'],dx.map(r=>[fdate(r.date),esc(r.dx),esc(r.doctor||''),esc(r.status||'')]))
  +'<div class=doc-sub>خطة العلاج</div>'+T(['التاريخ','الخطة','الدكتور'],pl.map(r=>[fdate(r.date),esc(r.plan),esc(r.doctor||'')]))
  +'<div class=doc-sub>الموافقات المستنيرة</div>'+T(['التاريخ','النوع','الإجراء','الموقّع','الشاهد'],cn.map(r=>[fdate(r.date),esc(r.kind),esc(r.procedure||''),esc(r.signedBy||''),esc(r.witness||'')]));
 const html=PRINT.doc({title:'الملف الطبي',sub:esc(p.name)+' — ملف '+(esc(p.no)||'—'),
  meta:['التاريخ : '+fdate(TODAY()),'السن : '+(age(p.birth)?age(p.birth)+' سنة':'—'),'الهاتف : '+(esc(p.phone)||'—')],
  body,signs:['الدكتور المعالج','المريض / ولي الأمر']});
 const w=window.open('','_blank');
 if(!w)return toast('المتصفح منع فتح نافذة الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>الملف الطبي</title><link rel=stylesheet href="style.css"></head><body>'+html+'</body></html>');
 w.document.close();setTimeout(()=>{try{w.print()}catch(e){}},500)};



/* ============ 0.11.0 — البند 6: هوية المريض (سوار + ملصق عينة) ============ */
function bandAdm(s,pid){return (s.admissions||[]).filter(a=>+a.patient===+pid&&a.status==='active').slice(-1)[0]||null}
function bandHTML(pid,forPrint){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود.</p>';
 const a=bandAdm(s,pid);
 const dept=a?((s.departments||[]).find(d=>+d.id===+a.dept)||{}).name||'':'';
 const bed=a?((s.beds||[]).find(b=>+b.id===+a.bed)||{}).name||'':'';
 const c=s.cfg||{};
 const info=[['الاسم',p.name],['رقم الملف',p.no],['السن/النوع',(age(p.birth)?age(p.birth)+' سنة':'—')+' · '+(p.sex||'—')],
  ['القسم/السرير',a?(dept+' · '+bed):'غير منوّم'],['الهاتف',p.phone||'—'],['التاريخ',fdate(TODAY())]];
 const agx=(age(p.birth)?age(p.birth)+' سنة':'')+' · '+esc(p.sex||'')+' · '+fdate(TODAY());
 const band='<div class=wband>'
  +'<div class=wb-l><div class=wb-co>'+esc(c.name||'')+'</div><div class=wb-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
  +'<div class=wb-nm>'+esc(p.name)+'</div>'
  +'<div class=wb-ln>ملف <b>'+esc(p.no||'')+'</b>'+(a?' · '+esc(dept)+' · سرير '+esc(bed):'')+'</div>'
  +'<div class=wb-ln>'+agx+'</div></div>'
  +'<div class=wb-r><img src="img/icon-192.png" alt=""><div class=wb-code>'+esc(String(p.no||''))+'</div></div></div>';
 const labels=[];for(let i=0;i<4;i++)labels.push('<div class=slabel>'
  +'<div class=sl-h>'+esc(c.name||'')+'</div>'
  +'<div class=sl-n>'+esc(p.name)+'</div>'
  +'<div class=sl-l>ملف <b>'+esc(p.no||'')+'</b>'+(a?' · '+esc(bed):'')+' · '+(age(p.birth)?age(p.birth)+' سنة':'')+'</div>'
  +'<div class=sl-f><span>نوع العينة: ..............</span><span>'+fdate(TODAY())+'</span></div>'
  +'<div class=sl-f><span>الفحص: ....................</span><span>التوقيع: ......</span></div></div>');
 return '<div class=sheet><div class=sheet-t>سوار المعصم</div>'+band
  +'<div class=sheet-t>ملصقات العينات (4)</div><div class=labels>'+labels.join('')+'</div>'
  +(forPrint?'':'<div class=sheet-t>بيانات</div><table class=ptbl>'+info.map(([k,v])=>'<tr><th style="width:28%">'+k+'</th><td>'+esc(String(v||''))+'</td></tr>').join('')+'</table>')+'</div>'}
function VBand(pid){const s=store(),p=pat(s,pid);
 if(!p)return '<p class=hint>المريض غير موجود. <a href="#" onclick="go(\'patients\');return false">رجوع</a></p>';
 return '<div class=crumb><a href="#" onclick="go(\'patient-'+pid+'\');return false">← ملف المريض</a></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="bandPrint('+pid+')">'+ICO.printer+' طباعة السوار والملصقات A4</button> '
 +'<button class="add sm grey" onclick="go(\'med-'+pid+'\')">🩺 الملف الطبي</button></div>'
 +'<div class=bandwrap>'+bandHTML(pid,false)+'</div>'}
window.bandPrint=pid=>{const w=window.open('','_blank');
 if(!w)return toast('المتصفح منع فتح نافذة الطباعة');
 w.document.write('<html dir=rtl><head><meta charset=utf-8><title>سوار وملصقات</title><link rel=stylesheet href="style.css"></head><body class=printbody>'+bandHTML(pid,true)+'</body></html>');
 w.document.close();setTimeout(()=>{try{w.print()}catch(e){}},600)};



/* ============ 0.11.0 — البند 7: سجل الحوادث والأمراض المعدية ============ */
const INC_KINDS=['حادثة','مرض معدٍ'];
const INC_TYPES=['سقوط','خطأ دوائي','جرح/إصابة','جسم غريب','حريق','خطأ هوية مريض','تسريب سائل','إصابة عمل','أخرى'];
const INC_SEV=['خفيفة','متوسطة','شديدة','وفاة'];
const INF_TYPES=['حصبة','جدري مائي','نزلة معوية','التهاب كبدي أ','حمى تيفودية','سعال ديكي','التهاب سحائي','كورونا','أخرى'];
function VIncidents(){const s=store(),can=canAct('incEdit');
 const list=(s.incidents||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||(+b.id-+a.id));
 let h='<div class=crumb>🛡 سجل الحوادث والأمراض المعدية</div>';
 h+='<div class=panel><h3>السجل ('+list.length+')</h3>'
  +(list.length?'<table class=ptbl><tr><th>التاريخ</th><th>النوع</th><th>التصنيف</th><th>المريض</th><th>الشدة</th><th>الإبلاغ</th><th></th></tr>'
    +list.slice(0,80).map(r=>{const p=r.patient?pat(s,r.patient):null;
      return '<tr><td>'+fdate(r.date)+'</td><td>'+esc(r.kind)+'</td><td>'+esc(r.type||'')+'</td>'
      +'<td>'+(p?esc(p.name):'—')+'</td><td>'+esc(r.severity||'')+'</td>'
      +'<td>'+(r.kind==='مرض معدٍ'?(r.notified==='تم'?'<b style="color:#1F7A3F">تم</b>':'<b style="color:#B42318">لازم</b>'):'—')+'</td>'
      +'<td><button class="add sm grey" onclick="go(\'incident-'+r.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
   :'<p class=hint>لا توجد حوادث مسجلة.</p>')+'</div>';
 if(can)h+='<form class=fcard onsubmit="incSave(event)"><h3>➕ تسجيل جديد</h3>'
  +'<label>النوع<select name=kind><option>حادثة</option><option>مرض معدٍ</option></select></label>'
  +'<label>التصنيف<select name=type>'+INC_TYPES.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
  +'<label>المريض (لو موجود)<select name=patient><option value=0>—</option>'
   +(s.patients||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).slice(0,300)
     .map(p=>'<option value='+p.id+'>'+esc(p.name)+' — ملف '+esc(p.no||'')+'</option>').join('')+'</select></label>'
  +'<label>المكان<input name=place placeholder="مثال: القسم الداخلي — غرفة 3"></label>'
  +'<label>الشدة<select name=severity>'+INC_SEV.map(k=>'<option>'+k+'</option>').join('')+'</select></label>'
  +'<label>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
  +'<label>الوصف<textarea name=desc rows=2 required placeholder="إيه الذي حصل بالظبط"></textarea></label>'
  +'<label>الإجراءات المتخذة<textarea name=actions rows=2 placeholder="مثال: إسعاف أولي، إبلاغ الدكتور، أشعة"></textarea></label>'
  +'<label>أبلغ مين<input name=reportedTo placeholder="مثال: مدير المستشفى / مكتب الصحة"></label>'
  +'<label>حالة الإبلاغ<select name=notified><option>قيد الانتظار</option><option>تم</option></select></label>'
  +'<div class=fbtns><button class=add>تسجيل</button></div></form>';
 return h}
window.incSave=e=>{e.preventDefault();if(!canAct('incEdit'))return toast('غير مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!String(f.desc||'').trim())return warn('أدخل وصف الحادثة','الوصف');
 const r={id:nid(s,'incidents'),date:f.date||TODAY(),kind:f.kind||'حادثة',type:String(f.type||'').trim(),
  patient:+f.patient||0,place:String(f.place||'').trim(),severity:f.severity||'خفيفة',
  desc:String(f.desc||'').trim(),actions:String(f.actions||'').trim(),
  reportedTo:String(f.reportedTo||'').trim(),notified:f.notified||'قيد الانتظار',
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.incidents.push(r);
 AUD('add','حادثة',r.id,r.kind+' — '+(r.type||'')+' — '+(r.severity||''));
 save(s);go('incident-'+r.id);toast('اتسجلت')};
window.incNotify=id=>{const s=store(),r=(s.incidents||[]).find(x=>+x.id===+id);if(!r)return;
 r.notified='تم';r.notifiedAt=nowISO();AUD('edit','حادثة',r.id,'تم الإبلاغ');save(s);toast('تم التسجيل الإبلاغ');render()};
function VIncident(id){const s=store(),r=(s.incidents||[]).find(x=>+x.id===+id);
 if(!r)return '<p class=hint>السجل غير موجود.</p>';
 const p=r.patient?pat(s,r.patient):null,c=s.cfg||{};
 const body='<table class=ptbl>'
  +'<tr><th style="width:26%">النوع</th><td>'+esc(r.kind)+'</td></tr>'
  +'<tr><th>التصنيف</th><td>'+esc(r.type||'—')+'</td></tr>'
  +'<tr><th>المريض</th><td>'+(p?esc(p.name)+' — ملف '+esc(p.no||''):'—')+'</td></tr>'
  +'<tr><th>المكان</th><td>'+esc(r.place||'—')+'</td></tr>'
  +'<tr><th>الشدة</th><td>'+esc(r.severity||'—')+'</td></tr>'
  +'<tr><th>الوصف</th><td>'+esc(r.desc||'—')+'</td></tr>'
  +'<tr><th>الإجراءات</th><td>'+esc(r.actions||'—')+'</td></tr>'
  +'<tr><th>أُبلغ</th><td>'+esc(r.reportedTo||'—')+'</td></tr>'
  +'<tr><th>حالة الإبلاغ</th><td>'+(r.notified==='تم'?'تم — '+fdate(String(r.notifiedAt||'').slice(0,10)):'قيد الانتظار')+'</td></tr>'
  +'<tr><th>سجّلها</th><td>'+esc(r.by||'')+'</td></tr></table>';
 const jciBtns='<div class="panel noprint" style="margin-bottom:8px">'
  +(canAct('incEdit')?'<button class="add sm" onclick="jciReport('+r.id+')">📤 تبليغ حدث جسيم (جهار)</button> ':'')
  +(r.jci?'<button class="add sm grey" onclick="jciPrint('+r.id+')">'+ICO.printer+' خطاب التبليغ</button> '
    +'<button class="add sm grey" onclick="jciRca('+r.id+')">🔎 تحليل سبب جذري</button> ':'')
  +(r.jci?'<span class="tag">'+(r.jci.status||'')+' — مهلة التحليل '+fdate(r.jci.dueRca)+'</span>':'')+'</div>';
 return '<div class=crumb><a href="#" onclick="go(\'incidents\');return false">← سجل الحوادث</a></div>'+jciBtns
 +PRINT.doc({title:(r.kind==='مرض معدٍ'?'إبلاغ عن مرض معدٍ':'تقرير حادثة'),sub:(c.name||''),
   meta:['رقم السجل : '+r.id,'التاريخ : '+fdate(r.date)],body,signs:['مسؤول الجودة','مدير المستشفى']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +(r.notified!=='تم'&&canAct('incEdit')?'<button class="add sm" onclick="incNotify('+r.id+')">📤 تسجيل الإبلاغ للجهات</button> ':'')
 +'<button class="add sm grey" onclick="go(\'incidents\')">رجوع</button></div>'}



/* ============ 0.11.0 — البند 5: تنبيه النتائج الحرجة ============ */
const critItems=o=>(o.items||[]).filter(i=>i.crit);
function VLabCrit(){const s=store();
 const all=(s.orders||[]).filter(o=>o.crit);
 const open=all.filter(o=>!o.critAck).sort((a,b)=>String(b.critAt||'').localeCompare(String(a.critAt||'')));
 const done=all.filter(o=>o.critAck).sort((a,b)=>String(b.critAt||'').localeCompare(String(a.critAt||''))).slice(0,30);
 const row=(o,ack)=>{const p=pat(s,o.patient)||{};
  return '<tr><td>'+fdate(o.date)+'</td><td>'+esc(o.no||o.id)+'</td><td>'+esc(p.name||'')+'</td>'
   +'<td>'+critItems(o).map(i=>esc(i.name)+': <b>'+esc(i.value||'')+'</b>'+(i.unit?' '+esc(i.unit):'')+(i.range?' <small>('+esc(i.range)+')</small>':'')).join('<br>')+'</td>'
   +'<td>'+esc(o.critBy||o.resultedBy||'')+'<br><small>'+esc(o.critAt||'')+'</small></td>'
   +'<td>'+(ack?(esc((o.critAck||{}).by||'')+'<br><small>'+esc((o.critAck||{}).at||'')+'</small>')
     :(canAct('labResult')?'<button class="add sm" onclick="labCritAck('+o.id+')">✅ إقرار</button>':''))+'</td>'
   +'<td><button class="add sm grey" onclick="go(\'lab-'+o.id+'\')">الطلب</button></td></tr>'};
 const head='<tr><th>التاريخ</th><th>الطلب</th><th>المريض</th><th>النتيجة</th><th>سجّلها</th><th>الإقرار</th><th></th></tr>';
 return '<div class=crumb><a href="#" onclick="go(\'lab\');return false">← المعمل والأشعة</a></div>'
 +PRINT.doc({title:'سجل النتائج الحرجة',sub:(s.cfg||{}).name||'',
   meta:['التاريخ : '+fdate(TODAY()),'مستنية إقرار : '+open.length],
   body:'<div class=doc-sub>مستنية إقرار ('+open.length+')</div>'
   +(open.length?'<table class=ptbl>'+head+open.map(o=>row(o,false)).join('')+'</table>':'<p class=hint>لا توجد نتائج حرجة مستنية.</p>')
   +'<div class=doc-sub>تم الإقرار عليها (آخر 30)</div>'
   +(done.length?'<table class=ptbl>'+head+done.map(o=>row(o,true)).join('')+'</table>':'<p class=hint>لا توجد.</p>'),
   signs:['مسؤول المعمل','الدكتور المعالج']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +'<button class="add sm grey" onclick="go(\'lab\')">رجوع</button></div>'}
window.labCritAck=id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===+id);if(!o)return;
 if(!canAct('labResult'))return toast('غير مسموح');
 ask('تم إبلاغ الدكتور بالنتيجة الحرجة؟','إقرار النتيجة','أيوه تم').then(ok=>{if(!ok)return;
  o.critAck={by:(curUser()||{}).name||'',at:NOWT()};
  AUD('critAck','نتيجة حرجة',o.id,'إقرار نتيجة حرجة — طلب '+(o.no||o.id));
  save(s);toast('تم التسجيل الإقرار');render()})};



/* 0.11.0: مطابقة الحساسية بالعِيلة الدوائية مش بالاسم الحرفي بس */
const ALLER_GROUPS=[
 ['بنسلين','بنسلينات','penicillin','أموكسيسيلين','اموكسيسيلين','أمبيسيلين','امبيسيلين','أوجمنتين','اوجمنتين','كلوكساسيلين','بيبراسيلين'],
 ['سيفالوسبورين','cephalosporin','سيفترياكسون','سيفوتاكسيم','سيفيكسيم','سيفالكسين','سيفالدين','سيفيوروكسيم'],
 ['سلفا','سلفوناميد','sulfa','سلفاميثوكسازول','سولفاميثوكسازول'],
 ['أسبرين','اسبرين','aspirin','nsaid','بروفين','ايبوبروفين','إيبوبروفين','ديكلوفيناك','فولتارين','كتوبروفين','نابروكسين'],
 ['باراسيتامول','سيتامول','paracetamol','بانادول','سيتال','أدول'],
 ['كودايين','codeine','ترامادول','مورفين','بيثيدين'],
 ['يود','iodine','بودون','بيتادين','صبغة يود'],
 ['لاتكس','latex','قفازات لاتكس']
];
function allergyHit(list,name){
 const n=String(name||'').toLowerCase(),out=[];
 for(const a of (list||[])){
  const sub=String(a.substance||'').trim().toLowerCase();
  if(!sub)continue;
  if(n.includes(sub)){out.push(a);continue}
  const g=ALLER_GROUPS.find(grp=>grp.some(k=>{const kk=k.toLowerCase();return kk===sub||(sub.length>=4&&kk.includes(sub))||(kk.length>=4&&sub.includes(kk))}));
  if(g&&g.some(k=>n.includes(k.toLowerCase()))){out.push(a);continue}
 }
 return out}



/* ============ 0.11.0 — البند 4: التشغيلات وتواريخ الانتهاء و FEFO ============ */
function addDays(iso,n){const d=new Date(String(iso)+'T00:00:00');if(isNaN(d))return iso;
 d.setDate(d.getDate()+n);const p=x=>String(x).padStart(2,'0');
 return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function dayDiff(a,b){const x=new Date(String(a)+'T00:00:00'),y=new Date(String(b)+'T00:00:00');
 if(isNaN(x)||isNaN(y))return null;return Math.round((x-y)/86400000)}
/* التشغيلات المتاحة لصنف: حركات الوارد بالصلاحية، مع خصم المنصرف الأقدم انتهاءً أولاً (FEFO) */
const lotsOf=(s,id)=>{
 const mv=(s.moves||[]).filter(m=>+m.item===+id)
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||(+a.id-+b.id));
 let outs=r2(mv.filter(m=>m.type==='out').reduce((t,m)=>t+(+m.qty||0),0));
 const lots=mv.filter(m=>m.type==='in').map(m=>({id:m.id,date:m.date,exp:m.exp||'',batch:m.batch||'',qty:+m.qty||0,note:m.note||''}));
 lots.sort((a,b)=>(a.exp||'9999-99-99').localeCompare(b.exp||'9999-99-99'));
 for(const l of lots){if(outs<=0)break;const take=Math.min(outs,l.qty);l.qty=r2(l.qty-take);outs=r2(outs-take)}
 return lots.filter(l=>l.qty>0)};
/* 0.36.7: المتاح فعليًا = الدفعات غير المنتهية فقط (FEFO) */
/* 0.36.8: تقييم المخزون — آخر سعر أو متوسط مرجّح حسب الإعداد */
function stockValMethod(s){return ((s.cfg&&s.cfg.acc&&s.cfg.acc.valMethod)||'avg')}
function stockUnitCost(s,id){
 const it=(s.items||[]).find(i=>+i.id===+id)||{};
 if(stockValMethod(s)!=='avg')return +it.buy||0;
 const ins=(s.moves||[]).filter(m=>+m.item===+id&&m.type==='in'&&(+m.qty||0)>0);
 if(!ins.length)return +it.buy||0;
 const q=ins.reduce((t,m)=>t+(+m.qty||0),0);
 const c=ins.reduce((t,m)=>t+(+m.qty||0)*((m.cost!=null?+m.cost:(+it.buy||0))),0);
 return q>0?r2(c/q):(+it.buy||0)}
function stockAvail(s,id){return r2(lotsOf(s,id).filter(l=>!l.exp||String(l.exp)>=TODAY()).reduce((t,l)=>t+(+l.qty||0),0))}
function stockExpired(s,id){return r2(lotsOf(s,id).filter(l=>l.exp&&String(l.exp)<TODAY()).reduce((t,l)=>t+(+l.qty||0),0))}
function fefoPick(s,id,qty){
 const lots=lotsOf(s,id).filter(l=>!l.exp||String(l.exp)>=TODAY());
 const out=[];let need=r2(+qty||0);
 for(const l of lots){if(need<=0)break;const take=Math.min(need,l.qty);out.push({batch:l.batch,exp:l.exp,qty:r2(take)});need=r2(need-take)}
 return out}
const lotStatus=exp=>{if(!exp)return {k:'',txt:'بدون صلاحية',cls:''};
 const d=dayDiff(exp,TODAY());
 if(d===null)return {k:'',txt:'—',cls:''};
 if(d<0)return {k:'exp',txt:'منتهي ('+Math.abs(d)+' يوم)',cls:'over'};
 if(d<=90)return {k:'soon',txt:'باقي '+d+' يوم',cls:'over'};
 return {k:'ok',txt:'باقي '+d+' يوم',cls:''}};
function expSoon(s){const out=[];
 for(const i of (s.items||[]))for(const l of lotsOf(s,i.id)){
  if(!l.exp)continue;const st=lotStatus(l.exp);
  if(st.k==='exp'||st.k==='soon')out.push({item:i,l,st})}
 return out.sort((a,b)=>a.l.exp.localeCompare(b.l.exp))}
function VExpiring(){const s=store();
 const rows=[];for(const i of (s.items||[]))for(const l of lotsOf(s,i.id))if(l.exp)rows.push({i,l});
 rows.sort((a,b)=>a.l.exp.localeCompare(b.l.exp));
 const bad=rows.filter(r=>lotStatus(r.l.exp).k==='exp'),soon=rows.filter(r=>lotStatus(r.l.exp).k==='soon');
 const tr=r=>{const st=lotStatus(r.l.exp);
  return '<tr><td><b>'+esc(r.i.name)+'</b>'+(r.i.unit?' <small>'+esc(r.i.unit)+'</small>':'')+'</td>'
  +'<td>'+esc(r.l.batch||'—')+'</td><td>'+fdate(r.l.exp)+'</td>'
  +'<td class="'+st.cls+'">'+esc(st.txt)+'</td><td>'+num(r.l.qty)+'</td>'
  +'<td>'+num(r2((+r.i.buy||0)*r.l.qty))+'</td></tr>'};
 const head='<tr><th>الصنف</th><th>التشغيلة</th><th>الانتهاء</th><th>الباقي</th><th>الكمية</th><th>القيمة (شراء)</th></tr>';
 return '<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
 +PRINT.doc({title:'صلاحية الأدوية والمستلزمات',sub:(s.cfg||{}).name||'',
   meta:['التاريخ : '+fdate(TODAY()),'منتهي : '+bad.length,'قرب ينتهي (90 يوم) : '+soon.length],
   body:'<div class=doc-sub>منتهي الصلاحية ('+bad.length+')</div>'
   +(bad.length?'<table class=ptbl>'+head+bad.map(tr).join('')+'</table>':'<p class=hint>لا توجد.</p>')
   +'<div class=doc-sub>قرب ينتهي خلال 90 يوم ('+soon.length+')</div>'
   +(soon.length?'<table class=ptbl>'+head+soon.map(tr).join('')+'</table>':'<p class=hint>لا توجد.</p>')
   +'<div class=doc-sub>كل التشغيلات المسجلة ('+rows.length+')</div>'
   +(rows.length?'<table class=ptbl>'+head+rows.map(tr).join('')+'</table>':'<p class=hint>لا توجد تشغيلات مسجلة — سجّل تاريخ الانتهاء من شاشة الصنف (تسوية وارد) أو من المشتريات.</p>'),
   signs:['الصيدلي','مدير المستشفى']})
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">'+ICO.printer+' طباعة A4</button> '
 +'<button class="add sm grey" onclick="go(\'stock\')">رجوع</button></div>'}



/* ============ 0.12.0: أيقونات SVG محلية (أوفلاين، لا توجد CDN) ============ */
const SV=(d,extra)=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+(extra||'')+'</svg>';
const ICO={
 home:SV('<path d="M3 11l9-7 9 7v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-6h6v6"/>'),
 chat:SV('<path d="M21 12a8 8 0 0 1-8 8H8l-4 3v-6a8 8 0 0 1 8-8h1a8 8 0 0 1 8 3z"/>'),
 users:SV('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.6c2.8.2 5 2.2 5 5.4"/>'),
 queue:SV('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>'),
 bed:SV('<path d="M3 19v-7h18v7"/><path d="M3 12V7"/><circle cx="8" cy="10" r="2"/><path d="M3 19h18"/>'),
 er:SV('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
 or:SV('<path d="M4 4l7 7"/><path d="M20 4l-7 7"/><circle cx="7" cy="18" r="3"/><circle cx="17" cy="18" r="3"/>'),
 orders:SV('<path d="M8 4h8l2 3v13H6V7z"/><path d="M9 11h6M9 15h6"/>'),
 lab:SV('<path d="M9 3h6"/><path d="M10 3v6l-4.5 9A2 2 0 0 0 7.3 21h9.4a2 2 0 0 0 1.8-3L14 9V3"/>'),
 box:SV('<path d="M3 8l9-4 9 4-9 4z"/><path d="M3 8v8l9 4 9-4V8"/><path d="M12 12v8"/>'),
 shield:SV('<path d="M12 3l8 3v6c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V6z"/>'),
 claims:SV('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>'),
 hr:SV('<circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>'),
 cash:SV('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/>'),
 inv:SV('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
 stock:SV('<path d="M4 7h16v13H4z"/><path d="M4 7l2-4h12l2 4"/><path d="M9 12h6"/>'),
 pill:SV('<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9 9l6 6"/>'),
 acc:SV('<path d="M4 20V6"/><path d="M4 20h16"/><rect x="7" y="11" width="3" height="6"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="13" width="3" height="4"/>'),
 rep:SV('<path d="M4 19V5"/><path d="M4 19h16"/><path d="M7 15l3-4 3 2 4-6"/>'),
 inc:SV('<path d="M12 3l9 17H3z"/><path d="M12 9v5M12 17h.01"/>'),
 gear:SV('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>'),
 tree:SV('<rect x="9" y="2.5" width="6" height="4" rx="1"/><rect x="3" y="15.5" width="6" height="4" rx="1"/><rect x="15" y="15.5" width="6" height="4" rx="1"/><path d="M12 6.5v4M6 15.5v-3h12v3"/>'),
 doc:SV('<path d="M7 3h7l4 4v14H7z"/><path d="M10 12h6M10 16h4"/>'),
 cal:SV('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>'),
 clock:SV('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5l3 1.8"/>'),
 gavel:SV('<path d="M4 20h9"/><path d="M8.5 4.5l6 6-3 3-6-6z"/><path d="M14 3l3 3"/>'),
 bag:SV('<path d="M5 8h14v12H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
 bank:SV('<path d="M3 10l9-6 9 6"/><path d="M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18"/>'),
 heart:SV('<path d="M12 20s-7-4.6-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.4-7 9-7 9z"/>'),
 printer:SV('<path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M8 17h8v4H8z"/>'),
 more:SV('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
 menu:SV('<path d="M4 7h16M4 12h16M4 17h16"/>'),
 close:SV('<path d="M6 6l12 12M18 6L6 18"/>'),
 out:SV('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 12h9"/><path d="M12 8l-4 4 4 4"/>'),
 bell:SV('<path d="M18 16H6l1.6-2.4V10a4.4 4.4 0 0 1 8.8 0v3.6z"/><path d="M10 19a2 2 0 0 0 4 0"/>'),
 lock:SV('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
 unlock:SV('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
 star:SV('<path d="M12 4l2.4 5 5.6.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.6-.8z"/>')
};
const ICO_OF={today:'home',chat:'chat',patients:'users',queue:'queue',inpatient:'bed',nursing:'bed',er:'er',or:'or',orders:'orders',lab:'lab',materials:'box',insurance:'shield',claims:'claims',hr:'hr',honor:'hr',payroll:'cash',invoices:'inv',stock:'stock',stkloc:'stock',pharmacy:'pill',accounts:'acc',reports:'rep',kpi:'rep',activity:'rep',incidents:'inc',settings:'gear',units:'tree',empdocs:'doc',ins:'heart',leaves:'cal',ot:'clock',pen:'gavel',custody:'bag',banks:'bank',petty:'cash',petty:'cash',att:'clock',attimp:'doc',attmobile:'clock',attdev:'gear',attset:'gear',attunmatched:'inc',shifts:'clock',shiftgrid:'clock',shiftswap:'clock',assets:'stock',maintenance:'gear',quality:'shield',calibration:'gear',infection:'shield',incubators:'bed',morgue:'doc',ambulance:'er'};
const icOf=k=>ICO[ICO_OF[k]]||ICO.more;
/* الأقسام على الرئيسية */
function homeSections(u){
 const gs=groupsOn();
 let h='<div class=seccards>'+gs.map(x=>
  '<button class=seccard onclick="go(\'g-'+x.g.k+'\')"><span class=sci>'+ICO[x.g.ic]+'</span><span class=scl>'+esc(x.g.t)+'</span><span class=scn>'+x.items.length+'</span></button>').join('')
  +(canPage('settings')?'<button class=seccard onclick="go(\'settings\')"><span class=sci>'+ICO.gear+'</span><span class=scl>الإعدادات</span></button>':'')+'</div>';
 return h}



/* ============ 0.12.0: الدراور والشريط السفلي ============ */
window.drOpen=()=>{document.body.classList.add('drawer-open');const d=document.getElementById('drawer');if(d)d.setAttribute('aria-hidden','false')};
window.drClose=()=>{document.body.classList.remove('drawer-open');const d=document.getElementById('drawer');if(d)d.setAttribute('aria-hidden','true')};
window.drGo=k=>{drClose();setTimeout(()=>go(k),60)};
document.addEventListener('keydown',e=>{if(e.key==='Escape')drClose()});



/* ============ 0.13.0: شريط الإشعارات المتحرك ============ */
const TICK_DEF={on:true,speed:70,msgs:[],auto:{patients:true,invoices:true,dispense:true,crit:true,login:false},kind:'عام'};
const tickCfg=s=>{const c=(s.cfg&&s.cfg.ticker)||{};return Object.assign({},TICK_DEF,c,{auto:Object.assign({},TICK_DEF.auto,c.auto||{})})};
function tickAgo(ts){const d=new Date(ts||0);if(isNaN(d)||!ts)return '';const p=n=>String(n).padStart(2,'0');
 return p(d.getHours())+':'+p(d.getMinutes())}
const TICK_ICO={patient:'users',invoice:'inv',dispense:'pill',crit:'inc',login:'unlock',logout:'lock',msg:'bell'};
const tickIcon=k=>'<i class="tick-ic">'+(ICO[TICK_ICO[k]]||ICO.bell)+'</i>';
function tickMs(v){if(!v)return 0;if(typeof v==='number')return v;
 const t=String(v);if(/^\d{4}-\d{2}-\d{2}$/.test(t))return 0; /* تاريخ فقط: من غير وقت */
 const d=new Date(t);return isNaN(d)?0:d.getTime()}
function tickAuto(s,u){
 const c=tickCfg(s);if(!isAdmin())return [];
 const out=[],lim=Date.now()-24*3600*1000;
 const push=(k,t,at)=>{if(at&&at<lim)return;out.push({k:k,t:t,at:at||0})};
 if(c.auto.patients)(s.patients||[]).slice(-8).forEach(p=>push('patient','تسجيل مريض: '+(p.name||'')+(p.no?' — ملف '+p.no:''),tickMs(p.created)));
 if(c.auto.invoices)(s.invoices||[]).slice(-8).forEach(v=>{
  const p=pat(s,v.patient)||{};push('invoice','فاتورة '+(v.no||'')+' — '+(p.name||'')+' — '+num(invTotal(v))+' ج',tickMs(v.created))});
 if(c.auto.dispense)(s.moves||[]).filter(m=>m.type==='out'&&m.patient).slice(-8).forEach(m=>{
  const p=pat(s,m.patient)||{},it=item(s,m.item)||{};
  const at=m.at?new Date(TODAY()+'T'+String(m.at).slice(0,5)+':00').getTime():tickMs(m.date);
  push('dispense','صرف دواء: '+(it.name||'')+' × '+num(m.qty)+' — '+(p.name||''),at)});
 if(c.auto.crit)(s.orders||[]).filter(o=>o.crit&&!o.critAck).slice(-6).forEach(o=>{
  const p=pat(s,o.patient)||{};
  push('crit','نتيجة حرجة — '+(p.name||'')+' — طلب '+(o.no||o.id),o.critAt?Date.now():0)});
 if(c.auto.login)(s.audit||[]).filter(a=>a.action==='login'||a.action==='logout').slice(-6).forEach(a=>{
  push(a.action==='login'?'login':'logout',(a.action==='login'?'دخول ':'خروج ')+(a.name||a.u||''),a.at?new Date(a.at).getTime():0)});
 return out.sort((a,b)=>b.at-a.at).slice(0,12).map(x=>({k:x.k,t:x.t+(x.at?' ('+tickAgo(x.at)+')':''),at:x.at}))}
function tickLines(s){
 const c=tickCfg(s),out=[];
 if(isAdmin())tickAuto(s).forEach(t=>out.push(t));
 (c.msgs||[]).forEach(m=>{const t=typeof m==='string'?m:(m&&m.t)||'';if(String(t).trim())out.push({k:'msg',t:String(t).trim(),at:0})});
 return out}
function renderTick(){
 const s=store(),c=tickCfg(s),el=document.getElementById('tick'),tr=document.getElementById('tick-track');
 if(!el||!tr)return;
 const lines=tickLines(s);
 if(!c.on||!lines.length){el.style.display='none';return}
 el.style.display='block';
 const one=lines.map(l=>'<span class="tick-i">'+tickIcon(l.k)+'<span>'+esc(l.t)+'</span></span>').join('<span class="tick-d"></span>');
 tr.innerHTML=one+one;
 const chars=lines.map(l=>l.t).join(' • ').length;
 const dur=Math.max(16,Math.min(120,Math.round(chars/Math.max(20,c.speed)*10)));
 tr.style.animationDuration=dur+'s';
 el.title=lines.map(l=>l.t).join(' — ');
}




/* إعدادات شريط الإشعارات (المدير بس) */
function tickSettingsBox(s){
 const c=tickCfg(s),can=canAct('cfgEdit')||isAdmin();
 const auto=[['patients','تسجيل مرضى'],['invoices','فواتير'],['dispense','صرف أدوية'],['crit','نتائج حرجة'],['login','دخول وخروج']];
 const msgTxt=(c.msgs||[]).map(m=>typeof m==='string'?m:(m&&m.t)||'').join('\n');
 return '<h3><i class="tick-ic">'+ICO.bell+'</i> شريط الإشعارات</h3><div class="panel">'
 +'<div class=hint>الشريط بيمشي تحت الهيدر من الشمال لليمين، وبيقف لما تحط الماوس عليه. الذي بيكتبه هنا بيظهر على كل الأجهزة.</div>'
 +(can?'<form class=fcard onsubmit="tickSave(event)" style="margin-top:8px">'
   +'<label style="flex-direction:row;align-items:center;gap:8px"><input type=checkbox name=on '+(c.on?'checked':'')+'> شريط الإشعارات شغال</label>'
   +'<label>سرعة المشي (أعلى = أسرع)<input name=speed type=number min=20 max=200 step=5 value="'+(+c.speed||70)+'"></label>'
   +'<label>نوع الرسائل<select name=kind>'+['عام','تعليمات','شكر','قائمة شرف'].map(k=>'<option '+(c.kind===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label>'
   +'<label>رسايل الشريط (كل سطر رسالة)<textarea name=msgs rows=4 placeholder="مثال: شكرًا لفريق التمريض على الوردية الصعبة\\nقائمة الشرف: أ. سعيد — أ. منى">'+esc(msgTxt)+'</textarea></label>'
   +'<div style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0">'
    +auto.map(([k,l])=>'<label style="flex-direction:row;align-items:center;gap:6px"><input type=checkbox name=auto_'+k+' '+(c.auto[k]?'checked':'')+'> '+l+'</label>').join('')
   +'</div>'
   +'<div class=hint>مصادر «الحركة التلقائية من النظام» تظهر للمدير فقط. باقي المستخدمين يرون الرسائل المكتوبة هنا.</div>'
   +'<div class=fbtns><button class=add>حفظ الشريط</button></div></form>'
   :'<div class=hint>تعديل الشريط للمدير فقط. الظاهر لك الآن: '+(tickLines(s).map(l=>l.t).join(' • ')||'لا توجد رسايل')+'</div>')
 +'</div>'}
window.tickSave=e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const c=tickCfg(s);
 c.on=!!f.on;c.speed=Math.max(20,Math.min(200,+f.speed||70));c.kind=f.kind||'عام';
 c.msgs=String(f.msgs||'').split('\n').map(x=>x.trim()).filter(Boolean).map(t=>({t}));
 c.auto={patients:!!f.auto_patients,invoices:!!f.auto_invoices,dispense:!!f.auto_dispense,crit:!!f.auto_crit,login:!!f.auto_login};
 s.cfg.ticker=c;AUD('edit','شريط الإشعارات',0,'تحديث شريط الإشعارات — '+c.msgs.length+' رسالة');
 save(s);toast('اتحفظ شريط الإشعارات');render()};

/* 0.21.0: الإقلاع في آخر الملف بعد تعريف كل الدوال والثوابت (كان بيكسر إعادة التحميل) */


/* ================= 0.34.0 — بوابة الموديولات · خزنة الملف الطبي · دخول الأجهزة بالـQR · تثبيت على الموبايل =================
   كل شيء هنا مضاف دون تغيير أي بيانات موجودة:
   · الموديولات: تخفي الشاشات فقط. البيانات تبقى في القاعدة وترجع أول ما يُفتح الموديول.
   · الخزنة: الملف الطبي (حساسية/تاريخ مرضي/تشخيص/خطة/موافقة) بيتخزن مشفّر على السيرفر،
     وبيتفتح برقم سري. السيرفر والنسخ الاحتياطية لا ترى النص الأصلي.
   · الـQR والتثبيت: للنسخة الذي على السيرفر. */

/* ---------- 1) الموديولات ---------- */
const MODS = {
  core:      { label: 'الأساسيات: المرضى · العيادات · الفواتير · الإعدادات', pages: ['today', 'chat', 'patients', 'queue', 'invoices', 'settings'], always: true },
  inpatient: { label: 'الداخلي والأسرّة والتمريض', pages: ['inpatient', 'nursing', 'board'] },
  er:        { label: 'الطوارئ', pages: ['er'] },
  or:        { label: 'غرفة العمليات', pages: ['or'] },
  orders:    { label: 'الطلبات والمعمل والأشعة', pages: ['orders', 'lab'] },
  store:     { label: 'المخزون والمشتريات', pages: ['stock', 'materials', 'custody'] },
  pharmacy:  { label: 'الصيدلية', pages: ['pharmacy'] },
  insurance: { label: 'الشركات والمطالبات', pages: ['insurance', 'claims'] },
  hr:        { label: 'الموظفين والمرتبات والورديات', pages: ['hr', 'payroll', 'att', 'shifts', 'shiftgrid', 'shiftswap', 'attimp', 'attmobile', 'attdev', 'attset', 'attunmatched', 'leaves', 'ot', 'pen', 'empdocs', 'ins', 'units'] },
  accounts:  { label: 'الحسابات', pages: ['accounts'] },
  reports:   { label: 'التقارير', pages: ['reports'] },
  incidents: { label: 'الحوادث والأمراض المعدية', pages: ['incidents'] }
};
function modsOf(s) { const m = (s && s.cfg && s.cfg.mods) || null; return (m && typeof m === 'object') ? m : null; }
function modOn(k) { const m = modsOf(store()); if (!m) return true; return m[k] !== 0; }
function modPageOn(p) {
  for (const k in MODS) { const d = MODS[k]; if (d.always) continue; if (d.pages.indexOf(p) >= 0) return modOn(k); }
  return true;
}
function modsPanel(s) {
  const m = modsOf(s) || {};
  let h = '<div class=hint>الموديولات هذه بتحدد الذي يظهر في النسخة دي. قفل موديول يخفي شاشته فقط — بياناته تبقى محفوظة، ولو فتحته مرة أخرى ترجع كما هي.</div><div class=vmods>';
  for (const k in MODS) {
    const d = MODS[k], on = d.always ? true : (m[k] !== 0);
    h += '<div class=vmod><span>' + esc(d.label) + '</span>'
      + (d.always ? '<b class=tag>أساسي</b>'
        : '<button class="add sm ' + (on ? '' : 'grey') + '" onclick="modToggle(\'' + k + '\')">' + (on ? '✅ مفعّل' : '⛔ مقفول') + '</button>')
      + '</div>';
  }
  return h + '</div>';
}
window.modToggle = k => {
  if (!canUpd()) return toast('للمدير فقط');
  const s = store(); if (!s.cfg.mods) s.cfg.mods = {};
  s.cfg.mods[k] = (s.cfg.mods[k] === 0) ? 1 : 0;
  AUD('edit', 'إعدادات', 'موديول', k + (s.cfg.mods[k] === 0 ? ' مقفول' : ' مفتوح'));
  save(s); render();
  toast(s.cfg.mods[k] === 0 ? 'تم الإغلاق — الشاشة اتخفت والبيانات كما هي' : 'تم الفتح');
};

/* ---------- 1.5) مكان البيانات: مسار قاعدة البيانات وعدد السجلات ---------- */
window.diagLoad = async function (tries) {
  const box = document.getElementById('diag-box');
  if (!box || !updIsServer()) return;
  if (!canUpd()) { box.innerHTML = '<div class=hint>للمدير فقط.</div>'; return; }
  if (tries == null) tries = 2;
  box.innerHTML = '<span class=hint>بيسأل السيرفر عن مكان قاعدة البيانات وعدد السجلات…</span>';
  let d = null, _err = '';
  try { d = await NH.diag(); } catch (e) { _err = (e && e.message) || ''; }
  if (!d || d.ok === false) {
    if (tries > 0) { setTimeout(() => { try { diagLoad(tries - 1); } catch (e) { } }, 800); return; }
    box.innerHTML = '<div class=warnbox>' + esc((d && d.error) || ('تعذّر قراءة حالة السيرفر' + (_err ? ' — ' + _err : ''))) + '</div>'
      + '<button class="add sm grey" onclick="diagLoad(2)">🔄 حاول تاني</button>';
    return;
  }
  const names = { patients: 'مرضى', appts: 'حجوزات', invoices: 'فواتير', pays: 'مدفوعات', items: 'أصناف', moves: 'حركات مخزون',
    admissions: 'تنويم', employees: 'موظفين', users: 'مستخدمين', audit: 'سجل تدقيق', orders: 'طلبات', rxs: 'روشتات',
    expenses: 'مصروفات', closings: 'تقفيلات', clinics: 'عيادات', doctors: 'دكاترة', services: 'خدمات وأسعار',
    beds: 'أسرّة', departments: 'أقسام', suppliers: 'موردين', purchases: 'مشتريات', claims: 'مطالبات',
    allergies: 'ملف طبي', medHist: 'ملف طبي', dxs: 'ملف طبي', plans: 'ملف طبي', consents: 'ملف طبي',
    accounts: 'حسابات', costCenters: 'مراكز تكلفة', expCats: 'بنود مصروفات', banks: 'خزائن', jrnl: 'قيود',
    chatGroups: 'مجموعات شات', msgs: 'رسائل', govs: 'محافظات', payrolls: 'مرتبات', att: 'حضور' };
  const PRIOR = ['patients', 'invoices', 'pays', 'appts', 'admissions', 'items', 'moves', 'employees', 'allergies', 'audit'];
  const all = Object.keys(d.counts || {});
  const head = PRIOR.filter(k => all.indexOf(k) >= 0);
  const rest = all.filter(k => head.indexOf(k) < 0).sort((a, b) => d.counts[b] - d.counts[a]).slice(0, 6);
  const rows = head.concat(rest)
    .map(k => '<tr><th style="text-align:right">' + esc(names[k] || k) + '</th><td>' + num(d.counts[k]) + '</td></tr>').join('');
  box.innerHTML = '<table class=ptbl style="width:100%">'
    + '<tr><th style="width:36%">ملف البيانات</th><td style="direction:ltr;text-align:left;font-family:monospace;font-size:12px">' + esc(d.dbPath || '') + '</td></tr>'
    + '<tr><th>حجم الملف</th><td>' + num(Math.round((d.dbSize || 0) / 1048576 * 10) / 10) + ' م.ب</td></tr>'
    + '<tr><th>إجمالي السجلات</th><td><b>' + num(d.total || 0) + '</b></td></tr>'
    + '<tr><th>آخر حفظ</th><td>' + (d.lastSave ? fmtDT(d.lastSave) : 'لا توجد') + '</td></tr>'
    + '<tr><th>نسخة السيرفر</th><td>v' + esc(String(d.appVer || '')) + ' — شغال من ' + num(Math.round((d.up || 0) / 60)) + ' دقيقة</td></tr>'
    + rows + '</table>'
    + '<div class=hint style="margin-top:6px">هذا مكان البيانات الحقيقي. لو الرقم هذا صفر بعد ما تكون دخّلت بيانات، يبقى البرنامج بيتشغّل من فولدر تاني — قولّي المسار الذي هنا.</div>'
    + (d.total === 0 && (d.backups || []).length
      ? '<div class=warnbox style="margin-top:8px">⚠ قاعدة البيانات الذي السيرفر شغال عليها <b>فاضية</b>، وفيه نسخ احتياطية على القرص (' + esc(String((d.backups || []).slice(-1)[0] || '')) + ').<br>إذا كان هذا غير متوقع: البرنامج يعمل من مجلد آخر، أو القاعدة مُسحت. ارجع للنسخة من الإعدادات ← النسخة الاحتياطية، ومتكتبش بيانات جديدة قبل ما تتأكد.</div>'
      : '')
    + '<button class="add sm grey" style="margin-top:8px" onclick="diagLoad()">🔄 تحديث</button>';
};
setTimeout(() => { try { if (updIsServer() && curUser()) diagLoad(); } catch (e) { } }, 7000);

/* ---------- 2) خزنة الملف الطبي (AES-GCM + رقم سري) ---------- */
const VMEDC = ['allergies', 'medHist', 'dxs', 'plans', 'consents'];
let VKEY = null;
const VCACHE = {};
const vte = new TextEncoder(), vtd = new TextDecoder();
const vb64 = b => btoa(String.fromCharCode.apply(null, new Uint8Array(b)));
const vub64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
function vRnd(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
function vCfg() { const s = store(); return (s.cfg && s.cfg.vault) || null; }
function vIsLocked() { const v = vCfg(); return !!(v && v.k && !VKEY); }
function vSalt(v) { return vub64(v.salt); }
async function vKek(pin, v) {
  const km = await crypto.subtle.importKey('raw', vte.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: vSalt(v), iterations: 120000, hash: 'SHA-256' }, km,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function vEnc(txt, key) {
  const k = key || VKEY; if (!k) throw new Error('مقفولة');
  const iv = vRnd(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, vte.encode(String(txt)));
  return 'v1:' + vb64(iv) + ':' + vb64(ct);
}
async function vDec(str, key) {
  const k = key || VKEY; if (!k) throw new Error('مقفولة');
  const p = String(str || '').split(':'); if (p[0] !== 'v1') return '';
  const ct = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: vub64(p[1]) }, k, vub64(p[2]));
  return vtd.decode(ct);
}
async function vAskPin(title, okText) {
  try {
    if (window.Swal) {
      const r = await Swal.fire({ title: title, input: 'password', inputLabel: 'الرقم السري', showCancelButton: true, confirmButtonText: okText || 'موافق', cancelButtonText: 'إلغاء' });
      return r.isConfirmed ? String(r.value || '') : null;
    }
  } catch (e) { }
  const v = window.prompt(title);
  return (v === null) ? null : String(v);
}
async function vSealRow(r) {
  const keep = { id: r.id, patient: r.patient, date: r.date, by: r.by };
  const rest = {}; for (const k in r) if (!(k in keep)) rest[k] = r[k];
  const ct = await vEnc(JSON.stringify(rest));
  VCACHE[ct] = rest;
  return { id: r.id, patient: r.patient, date: r.date, by: r.by, _v: 1, _ct: ct };
}
function vRowOpen(r) {
  if (!r) return null;
  if (!r._ct) return r;                       /* سطر قديم مش مشفّر (بيتشفّر أول فتح للخزنة) */
  if (!VKEY) return null;                     /* مقفولة: لا توجد بيانات طبية في الذاكرة */
  const c = VCACHE[r._ct]; if (!c) return null;
  const o = { id: r.id, patient: r.patient, date: r.date, by: r.by };
  for (const k in c) o[k] = c[k];
  return o;
}
async function vLoad() {
  const s = store();
  for (const k in VCACHE) delete VCACHE[k];
  for (const coll of VMEDC) for (const r of (s[coll] || [])) {
    if (!r || !r._ct || VCACHE[r._ct]) continue;
    try { VCACHE[r._ct] = JSON.parse(await vDec(r._ct)); } catch (e) { }
  }
}
async function vMigrate() {
  const s = store(); let n = 0;
  for (const coll of VMEDC) {
    const rows = s[coll] || [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r || r._ct) continue;
      rows[i] = await vSealRow(r); n++;
    }
  }
  if (n) { save(s); toast('اتشفّر ' + n + ' سطر في الملف الطبي'); }
  return n;
}
window.vaultSetup = async () => {
  if (!canUpd()) return toast('للمدير فقط');
  const v = vCfg();
  if (v && v.k) return warn('الخزنة معمولة سابقًا. لو نسيت الرقم السري، لازم نسخة احتياطية أو مسح الخزنة.', 'الخزنة الطبية');
  const p1 = await vAskPin('أدخل رقم سري للخزنة الطبية (٤ أرقام أو أكتر)', 'التالي');
  if (!p1) return;
  if (String(p1).length < 4) return warn('الرقم السري لازم ٤ خانات على الأقل', 'الخزنة الطبية');
  const p2 = await vAskPin('أدخل نفس الرقم السري تاني للتأكيد', 'إنشاء الخزنة');
  if (p2 !== p1) return warn('الرقمان غير متطابقين', 'الخزنة الطبية');
  try {
    const s = store();
    s.cfg.vault = { salt: vb64(vRnd(16)) };
    const mk = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const raw = await crypto.subtle.exportKey('raw', mk);
    const kek = await vKek(p1, s.cfg.vault);
    const iv = vRnd(12);
    const kct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw);
    s.cfg.vault = { salt: s.cfg.vault.salt, iv: vb64(iv), k: vb64(kct), at: new Date().toISOString(), by: (curUser() || {}).u || '' };
    save(s);
    VKEY = mk;
    await vLoad(); await vMigrate();
    AUD('edit', 'خزنة طبية', 'إنشاء', 'vault created');
    render(); toast('الخزنة الطبية اتفعلت ✅');
  } catch (e) { warn('تعذّر إنشاء الخزنة: ' + ((e && e.message) || ''), 'الخزنة الطبية'); }
};
window.vaultUnlock = async () => {
  const v = vCfg(); if (!v || !v.k) return warn('لا توجد خزنة معملولة', 'الخزنة الطبية');
  const pin = await vAskPin('أدخل الرقم السري لفتح الملف الطبي', 'افتح');
  if (!pin) return;
  try {
    const kek = await vKek(pin, v);
    let raw; try { raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: vub64(v.iv) }, kek, vub64(v.k)); }
    catch (e) { return warn('الرقم السري غلط', 'الخزنة الطبية'); }
    VKEY = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    await vLoad(); await vMigrate();
    render(); toast('الخزنة اتفتحت — الملف الطبي ظاهر');
  } catch (e) { warn('تعذّر فتح الخزنة', 'الخزنة الطبية'); }
};
window.vaultLock = () => {
  VKEY = null; for (const k in VCACHE) delete VCACHE[k];
  render(); toast('الخزنة اتقفلت');
};
function vaultPanel(s) {
  const v = vCfg();
  if (!v || !v.k) return '<div class=hint>الخزنة الطبية بتحفظ الملف الطبي (حساسية، تاريخ مرضي، تشخيص، خطة علاج، موافقات) <b>مشفّر</b> على السيرفر. بدون الخزنة البيانات هذه بتتخزن عادية.</div>'
    + '<button class="add sm" onclick="vaultSetup()">🔐 إنشاء الخزنة الطبية</button>';
  const on = !!VKEY;
  return '<div class=hint>الحالة: ' + (on ? '<b style="color:#1F7A3F">مفتوحة</b> — الملف الطبي ظاهر للمستخدم الحالي' : '<b style="color:#B42318">مقفولة</b> — الملف الطبي غير ظاهر لأحد')
    + (v.at ? ' · اتعملت ' + fdate(String(v.at).slice(0, 10)) : '') + '</div>'
    + '<div class=hint>البيانات الطبية متخزنة مشفّرة (AES-256) — السيرفر والنسخ الاحتياطية لا ترى النص الأصلي.</div>'
    + (on ? '<button class="add sm grey" onclick="vaultLock()">🔒 اقفل الخزنة</button>'
      : '<button class="add sm" onclick="vaultUnlock()">🔓 افتح الخزنة</button>');
}
function medLockCard(p) {
  return '<div class=crumb><a href="#" onclick="go(\'patient-' + p.id + '\');return false">← ملف المريض</a></div>'
    + '<div class="panel"><h3>🔒 الملف الطبي مقفول</h3>'
    + '<p class=hint>الملف الطبي لمريض <b>' + esc(p.name) + '</b> متخزن مشفّر. افتح الخزنة بالرقم السري لعرضه أو الإضافة إليه.</p>'
    + '<button class="add sm" onclick="vaultUnlock()">🔓 افتح الخزنة الطبية</button></div>';
}

/* ---------- 3) دخول الأجهزة بالـQR + التثبيت على الموبايل ---------- */
window.joinQR = () => {
  if (!updIsServer()) return warn('كود الدخول يظهر في نسخة السيرفر فقط.', 'دخول الأجهزة');
  window.open('/join', '_blank');
};
let _bip = null;
window.addEventListener('beforeinstallprompt', e => { try { e.preventDefault(); } catch (_) { } _bip = e; try { render(); } catch (_) { } });
window.addEventListener('appinstalled', () => { _bip = null; try { toast('البرنامج اتثبت على الجهاز ✅'); } catch (_) { } });
window.pwaInstall = async () => {
  if (!_bip) return toast('التثبيت من قائمة المتصفح: «إضافة إلى الشاشة الرئيسية» أو «تثبيت»');
  try { _bip.prompt(); const r = await _bip.userChoice; _bip = null; if (r && r.outcome === 'accepted') toast('اتثبت ✅'); } catch (e) { }
};
function pwaPanel() {
  return '<div class=hint>تثبيت البرنامج بيخليه يفتح من أيقونة زي أي تطبيق، والشاشة تبقى كاملة بدون شريط المتصفح.</div>'
    + (_bip ? '<button class="add sm" onclick="pwaInstall()">📲 ثبّت البرنامج على الجهاز ده</button>'
      : '<div class=hint>إن لم يظهر الزر: من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية».</div>');
}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { try { navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{try{r.update()}catch(e){}}).catch(() => { }); } catch (e) { } });
}

/* ================= الإعدادات مقسّمة أقسام (0.35.3) =================
   الصفحة القديمة كانت بتعرض ٢٨ قسم ورا بعض في صفحة واحدة طويلة (أكتر من ١١ ألف بكسل).
   الآن: فهرس كروت + بحث، وكل قسم في شاشته لوحده مع زر رجوع.
   المحتوى نفسه ما اتغيرش — بنقسّم نفس الـHTML الذي بترجّعه VSettingsAll على الأقسام. */
const SET_CATS=[
 {k:'org',   i:'🏥', t:'المنشأة والهوية',      d:'اسم المستشفى، العنوان، بيانات الفاتورة، وشكل البرنامج'},
 {k:'users', i:'👥', t:'المستخدمون والصلاحيات', d:'الحسابات، الأدوار، وصلاحيات مخصّصة'},
 {k:'dept',  i:'🏢', t:'الأقسام والعيادات',     d:'العيادات، الدكاترة، الأقسام والأسرّة، غرف العمليات'},
 {k:'price', i:'💵', t:'الأسعار والخدمات',      d:'الخدمات، مراكز التكلفة، بنود المصروفات، الضريبة، الحسابات'},
 {k:'backup',i:'💾', t:'النسخ الاحتياطي والسيرفر', d:'النسخة اليومية، الفلاشة، الإيميل، التشفير، الاسترجاع'},
 {k:'dev',   i:'🛠', t:'المطور والبرنامج',       d:'التحديث، التشغيل مع الويندوز، مكان البيانات، الموديولات، الأجهزة'},
 {k:'more',  i:'⚙️', t:'إعدادات تانية',          d:'التنبيهات وباقي الإعدادات'}
];
const SET_MAP=[
 ['بيانات المستشفى','org'],['شكل البرنامج','org'],
 ['المستخدمين','users'],
 ['العيادات','dept'],['الدكاترة','dept'],['الأقسام والأسرّة','dept'],['غرف العمليات','dept'],
 ['الخدمات والأسعار','price'],['أنواع الغرف وأسعارها','price'],['مراكز التكلفة','price'],['بنود المصروفات','price'],['ضريبة القيمة المضافة','price'],['إعدادات الحسابات','price'],
 ['نسخة احتياطية','backup'],['حالة النسخ الاحتياطي','backup'],['النسخة المحلية اليومية','backup'],['عند إغلاق السيرفر','backup'],
 ['النسخة اليومية على الإيميل','backup'],['تشفير النسخ','backup'],['الرجوع من نسخة','backup'],['النسخة اليومية على السحابة','backup'],['السيرفر','backup'],
['تشغيل السيرفر مع الويندوز','dev'],['مكان البيانات على السيرفر','dev'],['الموديولات','dev'],
 ['خزنة الملف الطبي','dev'],['دخول الأجهزة','dev'],['تثبيت البرنامج','dev']
];
function setTitleOf(chunk){
  const m=/<h3>([\s\S]*?)<\/h3>/.exec(chunk);
  if(!m)return '';
  return m[1].replace(/^[^\p{L}]+/u,'').replace(/\s*\(.*$/,'').trim();
}
/* 0.36.92: الأقسام الحساسة (إيميل/سحابة/سيرفر/تحديث/تشفير/خزنة الملف الطبي) بتظهر في صفحة «إعدادات المدير» للمدير بس */
const SET_SENSITIVE=['النسخة اليومية على الإيميل','النسخة اليومية على السحابة','السيرفر','تحديث البرنامج','تشغيل السيرفر مع الويندوز',
 'مكان البيانات على السيرفر','النسخة المحلية اليومية','تشفير النسخ','دخول الأجهزة','الرجوع من نسخة','حالة النسخ الاحتياطي'];
/* 0.36.93: كل إعدادات النسخ والسيرفر والإيميل على صفحة المطور — والمستخدم العادي معاه زرار نسخة واحدة بس */
function isSensitiveTitle(t){return !!t&&SET_SENSITIVE.some(x=>t.indexOf(x)===0)}
function setChunks(){
  /* مش بنعمل كاش للـHTML — الإعدادات بتعرض بيانات حيّة (مستخدمين، خدمات…)، فبنقسّم كل مرة */
  let html='';
  try{html=VSettingsAll();}catch(e){html='<div class=panel><p class=hint>تعذّر قراءة الإعدادات: '+esc(e.message)+'</p></div>';}
  const raw=String(html||'').split(/(?=<h3>)/);
  const out={};
  SET_CATS.forEach(c=>{out[c.k]=[]});
  for(const ch of raw){
    if(!ch||!ch.trim())continue;
    const t=setTitleOf(ch);
    if(isSensitiveTitle(t))continue;   /* مكانها صفحة إعدادات المدير */
    let k='more';
    if(t){ for(const [name,cat] of SET_MAP){ if(t.indexOf(name)===0){k=cat;break} } }
    (out[k]=out[k]||[]).push(ch);
  }
  return out;
}
function setCount(k){const p=setChunks()[k];return (p||[]).length}
/* 0.36.93: صفحة إعدادات المطور — GAMA SOLUTIONS — لحساب المطور بس، ومحجوبة عن مدير المستشفى وكل الأدوار */
const GAMA_LOGO='img/gama-logo-white.svg';
const DEV_ALSO=['تحديث البرنامج'];   /* 0.36.97: التحديث متاح للمدير كمان، وبيظهر في صفحة المطور */
const GAMA_NAME='GAMA SOLUTIONS';
/* 0.36.105: كلمة سر حساب المطور — بتتغير من هنا بس، وكل الجلسات بتتقفل بعدها */
function devPassPanel(){
 return '<div class=panel><b>\u{1F511} كلمة سر حساب المطور</b>'
  +'<p class=hint>حساب GAMA مايتعدلش من شاشة المستخدمين — لا مدير المستشفى ولا المحاسب يقدر يشوفه أو يغيّر كلمة سره أو يعطّله. التغيير من هنا بس، وبعد التغيير كل الأجهزة اللي داخلة بالحساب بتخرج وتدخل من جديد.</p>'
  +'<form onsubmit="devPassSave(event)">'
  +'<label>كلمة السر الحالية<input name=old type=password dir=ltr autocomplete=current-password required></label>'
  +'<label>كلمة السر الجديدة<input name=nw type=password dir=ltr autocomplete=new-password required></label>'
  +'<label>تأكيد الجديدة<input name=nw2 type=password dir=ltr autocomplete=new-password required></label>'
  +'<p class=hint>8 حروف/أرقام على الأقل، ولازم حروف وأرقام مع بعض.</p>'
  +'<div class=fbtns><button class=add>غيّر كلمة السر</button></div></form></div>';
}
window.devPassSave=async ev=>{ev.preventDefault();
 const f=ev.target,o=String((f.old||{}).value||''),n=String((f.nw||{}).value||''),n2=String((f.nw2||{}).value||'');
 if(!o)return warn('اكتب كلمة السر الحالية','كلمة السر');
 if(n.length<8)return warn('كلمة السر الجديدة 8 حروف/أرقام على الأقل','كلمة السر');
 if(!/[A-Za-z]/.test(n)||!/[0-9]/.test(n))return warn('لازم حروف وأرقام مع بعض','كلمة السر');
 if(n!==n2)return warn('كلمتا السر غير متطابقتين','كلمة السر');
 if(n===o)return warn('الجديدة لازم تختلف عن الحالية','كلمة السر');
 let r={ok:false,msg:'مش عارف أغيّر كلمة السر'};
 try{
  if(window.NH&&NH.devPass){r=await NH.devPass(o,n)}
  else{
   const us=usersStore(),cu=curUser()||{},u=us.users.find(x=>String(x.u||'').toLowerCase()===String(cu.u||'').toLowerCase());
   if(!u)return warn('الحساب مش موجود','كلمة السر');
   if((await pbk(o,u.salt))!==u.hash)return warn('كلمة السر الحالية غلط','كلمة السر');
   u.salt=rnd(16);u.hash=await pbk(n,u.salt);u.passAt=new Date().toISOString();saveUsers(us);r={ok:true};
  }
 }catch(e){r={ok:false,msg:'مش عارف أغيّر كلمة السر'}}
 if(!r.ok)return warn(r.msg||'كلمة السر الحالية غلط','كلمة السر');
 toast('اتغيرت كلمة السر ✅');
 setTimeout(()=>{try{clearSession()}catch(e){}setTimeout(()=>{try{location.reload()}catch(e){}},200)},900);
};
/* 0.36.112: جدول النسخ الاحتياطي — كل ساعة (محلي + فلاشة) · كل 6 ساعات إيميل · يومية */
function bkSchedPanel(){
 if(!(window.NH&&NH.bkSched))return '';
 return '<div class=panel><b>\u{1F5D3} جدول النسخ الاحتياطي</b>'
  +'<p class=hint>نسخة ساعية على الجهاز/الفلاشة (آخر 24) · نسخة على الإيميل كل 6 ساعات · نسخة يومية كاملة (آخر 30).</p>'
  +'<div id=bkschedbox><p class=hint>بيحمّل…</p></div></div>';
}
window.loadBkSched=async()=>{
 const box=document.getElementById('bkschedbox');if(!box)return;
 if(!(window.NH&&NH.bkSched)){box.innerHTML='<p class=hint>الجدول بيشتغل في نسخة السيرفر بس.</p>';return}
 const r=await NH.bkSched();
 if(!r||!r.ok){box.innerHTML='<p class=hint>مش عارف أقرأ الجدول دلوقتي.</p>';return}
 const c=r.sched||{},h=r.hourly||{},m=r.mail||{},d=r.daily||{},dir=r.dir||{};
 const t=x=>x?String(x).slice(0,16).replace('T',' '):'—';
 const bad=dir.ok===false;
 box.innerHTML=(bad?'<div class=warnbox style="margin-bottom:8px">⚠ '+esc(dir.err||'المسار مش موجود')+'</div>':'')
  +'<table class=ptbl><tr><th>النوع</th><th>آخر نسخة</th><th>الحالة</th></tr>'
  +'<tr><td>ساعية (آخر '+esc(c.hKeep||24)+')</td><td><small>'+esc(t(h.at))+'</small></td><td>'+esc(h.ok===false?('فشل: '+(h.err||'')):(h.file?'✓ '+h.file:'لسه'))+'</td></tr>'
  +'<tr><td>إيميل (كل '+esc(Math.round((c.mMin||360)/60))+' ساعة)</td><td><small>'+esc(t(m.at))+'</small></td><td>'+esc(m.ok?'✓ اتبعتت':(m.err||'لسه'))+'</td></tr>'
  +'<tr><td>يومية (آخر '+esc(c.dKeep||30)+')</td><td><small>'+esc(t(d.at))+'</small></td><td>'+esc(d.name||'—')+'</td></tr>'
  +'<tr><td>المساحة على الفلاشة</td><td><small>'+esc(dir.usedMb!=null?dir.usedMb+' ميجا':'—')+'</small></td><td>'+esc(dir.files!=null?dir.files+' نسخة':'—')+'</td></tr>'
  +'</table>'
  +'<div class=fbtns style="margin-top:10px">'
  +'<label class=chk><input type=checkbox id=schH '+(c.hOn?'checked':'')+'> ساعية</label>'
  +'<label class=chk>كل <input id=schHm type=number value="'+esc(c.hMin||60)+'" style="width:70px" min=5> دقيقة · نحتفظ <input id=schHk type=number value="'+esc(c.hKeep||24)+'" style="width:60px" min=2></label>'
  +'<label class=chk><input type=checkbox id=schM '+(c.mOn?'checked':'')+'> إيميل كل <input id=schMm type=number value="'+esc(c.mMin||360)+'" style="width:70px" min=30> دقيقة</label>'
  +'<label class=chk><input type=checkbox id=schD '+(c.dOn?'checked':'')+'> يومية نحتفظ <input id=schDk type=number value="'+esc(c.dKeep||30)+'" style="width:60px" min=2></label>'
  +'</div><div class=fbtns><button class="add sm" onclick="bkSchedSave()">حفظ الجدول</button>'
  +'<button class="add sm grey" onclick="bkRunNow(\'hourly\')">نسخة ساعية دلوقتي</button>'
  +'<button class="add sm grey" onclick="bkRunNow(\'daily\')">نسخة يومية دلوقتي</button></div>';
};
window.bkSchedSave=async()=>{
 const v=id=>{const e=document.getElementById(id);return e?e.value:''};
 const on=id=>{const e=document.getElementById(id);return e?!!e.checked:true};
 const r=await NH.bkSchedSave({hOn:on('schH'),hMin:+v('schHm')||60,hKeep:+v('schHk')||24,mOn:on('schM'),mMin:+v('schMm')||360,dOn:on('schD'),dKeep:+v('schDk')||30});
 if(!r||!r.ok)return warn((r&&r.error)||'مش عارف أحفظ','الجدول');
 toast('اتحفظ الجدول ✅');loadBkSched();
};
window.bkRunNow=async(what)=>{
 const r=await NH.bkRun(what);
 if(!r||!r.ok)return warn((r&&r.error)||'مش عارف أعمل النسخة','النسخة');
 toast('تمت النسخة ✅');loadBkSched();
};
setTimeout(()=>{try{loadBkSched()}catch(e){}},60);
/* 0.36.107: مفتاح الاسترجاع — بيتعرض مرة واحدة بس، وبعدها يتولّد جديد لو ضاع */
function bkKeyPanel(){
 const web=!(window.NH&&NH.bkKeyStatus);
 return '<div class=panel><b>\u{1F511} مفتاح الاسترجاع (تشفير النسخ الاحتياطية)</b>'
  +'<p class=hint>كل نسخة احتياطية بتطلع من البرنامج (محلية · فلاشة · إيميل · تنزيل) بتتكتب مشفرة بمفتاح على السيرفر. '
  +'الاسترجاع من جوه البرنامج بيفك التشفير لوحده — مفيش باسورد على حد.</p>'
  +'<p class=hint>مفتاح الاسترجاع ده بيفتح أي نسخة على أي جهاز لو الجهاز أو البرنامج ضاع. بيتعرض <b>مرة واحدة بس</b> — اطبعه أو احفظه على ورق في مكان آمن.</p>'
  +'<div id=bkkeybox><p class=hint>بيحمّل…</p></div></div>';
}
window.loadBkKey=async()=>{
 const box=document.getElementById('bkkeybox');if(!box)return;
 if(!(window.NH&&NH.bkKeyStatus)){box.innerHTML='<button class="add sm" onclick="bkKeyWeb()">اعرض مفتاح الاسترجاع</button>';return}
 const st=await NH.bkKeyStatus();
 if(!st||!st.ok){box.innerHTML='<p class=hint>مش عارف أقرأ حالة المفتاح دلوقتي.</p>';return}
 box.innerHTML=(st.shown
   ?'<p class=hint>✅ المفتاح الأساسي اتعرض قبل كده ('+esc(String(st.createdAt||'').slice(0,10))+') ومش بيتعرض تاني. لو ضاع، ولّد مفتاح جديد — النسخ القديمة هتفضل تتفتح بالمفتاح القديم.</p>'
   :'<p class=hint>المفتاح لسه مااتعرضش. اعرضه دلوقتي مرة واحدة.</p>')
  +'<div class=fbtns>'
  +(st.shown?'':'<button class="add sm" onclick="bkKeyShow()">🔑 اعرض مفتاح الاسترجاع</button>')
  +'<button class="add sm grey" onclick="bkKeyRegen()">♻ توليد مفتاح جديد</button></div>';
};
window.bkKeyShow=async()=>{
 const r=await NH.bkKeyShow();
 if(!r||!r.ok)return warn((r&&r.error)||'مش عارف أعرض المفتاح','مفتاح الاسترجاع');
 bkKeyPresent(r.key,'مفتاح الاسترجاع — اتعرض مرة واحدة ومش هيتعرض تاني');
};
window.bkKeyRegen=async()=>{
 const ok=await ask('توليد مفتاح جديد: المفتاح القديم بيتحفظ في السلسلة فالنسخ القديمة تفضل تتفتح، بس أي حد معاه المفتاح القديم يفضل يقدر يفتح النسخ القديمة.\n\nالنسخ الجديدة هتتشفّر بالمفتاح الجديد. تكمل؟','مفتاح استرجاع جديد','ولّد');
 if(!ok)return;
 const w=await prompt2('اكتب كلمة: جديد');
 if(w===null)return;
 const r=await NH.bkKeyRegen(String(w).trim());
 if(!r||!r.ok)return warn((r&&r.error)||'مش عارف أولّد مفتاح','مفتاح الاسترجاع');
 bkKeyPresent(r.key,'مفتاح استرجاع جديد — اتعرض مرة واحدة ومش هيتعرض تاني');
};
window.bkKeyWeb=async()=>{
 if(!bkHasCrypto())return warn('التشفير محتاج البرنامج يفتح من https أو localhost','مفتاح الاسترجاع');
 if(localStorage.getItem('nahhas.bkshown')==='1'&&!confirm('المفتاح اتعرض قبل كده. تعرضه تاني؟ (لو حد شافه، ولّد مفتاح جديد من نسخة السيرفر)'))return;
 bkAutoKey();
 const code=localStorage.getItem(BKC)||bkEnc(bkKeyLocal());
 localStorage.setItem('nahhas.bkshown','1');
 bkKeyPresent(bkFmt(code),'مفتاح الاسترجاع (نسخة الويب)');
};
window.bkKeyPresent=(key,title)=>{
 const k=String(key||'');
 const body='<div dir=ltr style="font:700 18px/2 monospace;letter-spacing:1px;background:#f6f7fb;border:1px solid #dde2ee;border-radius:10px;padding:14px;word-break:break-all">'+esc(k)+'</div>'
  +'<p class=hint style="margin-top:10px">اكتبه على ورق أو اطبعه وحطه في مكان آمن — بيه تنفتح أي نسخة احتياطية على أي جهاز.</p>'
  +'<div class=fbtns><button class="add sm" onclick="bkKeyTxt()">⬇ نزّل ملف نصي</button>'
  +'<button class="add sm grey" onclick="bkKeyPrint()">🖨 اطبع</button></div>';
 window._bkKey=k;window._bkTitle=title||'مفتاح الاسترجاع';
 try{Swal.fire({title:esc(window._bkTitle),html:body,width:640,confirmButtonText:'تمام'})}catch(e){warn(k,window._bkTitle)};
};
window.bkKeyTxt=()=>{
 const k=window._bkKey||'';
 const txt='مستشفى النحاس التخصصي — مفتاح استرجاع النسخ الاحتياطية\n\n'+k+'\n\nتاريخ الطباعة: '+new Date().toLocaleString('ar-EG')+'\n\nبيه تنفتح أي نسخة احتياطية مشفرة على أي جهاز. احفظه في مكان آمن.\n';
 bkSave(new Blob([txt],{type:'text/plain;charset=utf-8'}),'nahhas-recovery-key.txt');
};
window.bkKeyPrint=()=>{
 const k=window._bkKey||'';
 const html=PRINT.doc({title:'مفتاح استرجاع النسخ الاحتياطية',sub:(store().cfg||{}).name||'',
  meta:['التاريخ: '+fdate(TODAY())],
  body:'<div class=sec><h4>المفتاح</h4><p dir=ltr style="font:700 20px/2 monospace;letter-spacing:2px;word-break:break-all">'+esc(k)+'</p></div>'
   +'<div class=sec><h4>تعليمات</h4><p>المفتاح ده بيفتح أي نسخة احتياطية مشفرة على أي جهاز. يُحفظ في مكان آمن بعيد عن جهاز السيرفر.</p>'
   +'<p>الاسترجاع العادي من جوه البرنامج مش محتاج المفتاح — المفتاح للطوارئ فقط.</p></div>'});
 accPrint(html,'مفتاح الاسترجاع');
};
setTimeout(()=>{try{loadBkKey()}catch(e){}},60);
function VDevSet(){
 setTimeout(()=>{try{secBootLoads()}catch(e){}},0);
 const u=curUser();
 if(!u||u.role!=='dev')return '<div class=panel><p class=hint>الصفحة دي مش موجودة.</p></div>';
 let html='';try{html=VSettingsAll();}catch(e){html='';}
 const parts=String(html||'').split(/(?=<h3>)/).filter(ch=>{const t=setTitleOf(ch);return ch.trim()&&(isSensitiveTitle(t)||DEV_ALSO.some(x=>t.indexOf(x)===0))});
 let h='<div class=gama-head>'
  +'<div class=gama-sub>كل الإعدادات الحساسة في مكان واحد — للمطور فقط</div></div>';
 h+='<div class=panel style="border-color:#B42318"><b>🔒 إعدادات حساسة — للمطور فقط</b>'
  +'<p class=hint>الإيميل والنسخ على السحابة والسيرفر والتحديث والتشفير ودخول الأجهزة. الصفحة دي مش ظاهرة لمدير المستشفى ولا لأي مستخدم تاني، والسيرفر بيرفض أي قراءة أو حفظ ليها من غير حساب المطور — حتى لو حد ناداها على طول.</p></div>';
 h+=bkSchedPanel();
 setTimeout(()=>{try{loadBkSched()}catch(e){}},40);
 h+=bkKeyPanel();
 setTimeout(()=>{try{loadBkKey()}catch(e){}},40);
 h+=devPassPanel();
 h+=parts.length?parts.join(''):'<div class=panel><p class=hint>لا توجد أقسام حساسة معروضة الآن.</p></div>';
 return h}
function VSettings(){
  const counts={};SET_CATS.forEach(c=>counts[c.k]=setCount(c.k));
  const cards=SET_CATS.filter(c=>counts[c.k]&&(isDevU()||(c.k!=='backup'&&c.k!=='dev'))).map(c=>
    '<button class=setcard data-k="'+c.k+'" data-txt="'+esc((c.t+' '+c.d+' '+(setChunks()[c.k]||[]).map(setTitleOf).join(' ')).toLowerCase())+'" onclick="go(\'settings-'+c.k+'\')">'
    +'<span class=setico>'+c.i+'</span>'
    +'<span class=settxt><b>'+esc(c.t)+'</b><em>'+esc(c.d)+'</em></span>'
    +'<span class=setn>'+counts[c.k]+'</span>'
    +'<span class=setar>‹</span></button>').join('');
  const _devLink=(curUser()&&curUser().role==='dev')?('<div class=panel style="border-color:#B42318"><b>🔐 GAMA SOLUTIONS</b><p class=hint>إعدادات النظام الحساسة: الإيميل والسحابة والسيرفر والتحديث والتشفير والنسخ — في صفحة واحدة.</p><button class="add sm" onclick="go(\'devset\')">افتح إعدادات المطور</button></div>'):'';
  return _devLink+quickBkPanel()+'<div class=sethead><h2>⚙ الإعدادات</h2><p class=hint>اختر القسم الذي محتاجه — كل قسم في شاشته لوحده.</p></div>'
   +'<div class=setsearch><input id=setq placeholder="🔍 دوّر على إعداد… (مثال: نسخة، مستخدمين، ضريبة، طباعة)" oninput="setFilter(this.value)" autocomplete=off></div>'
   +'<div class=setgrid id=setgrid>'+cards+'</div>'
   +'<div id=setqres class=setqres></div>'
   +'<p class=hint style="margin-top:14px"><button class="add sm grey" onclick="go(\'settings-all\')">عرض كل الإعدادات في صفحة واحدة</button></p>';
}
window.setFilter=function(v){
  const q=String(v||'').trim().toLowerCase();
  const grid=document.getElementById('setgrid'),res=document.getElementById('setqres');
  if(!q){ if(grid)grid.style.display=''; if(res)res.innerHTML=''; return }
  const parts=setChunks();
  let hits='';
  SET_CATS.forEach(c=>{
    const secs=(parts[c.k]||[]).map(setTitleOf).filter(t=>t&&t.toLowerCase().indexOf(q)>=0);
    const catHit=(c.t+' '+c.d).toLowerCase().indexOf(q)>=0;
    if(secs.length||catHit){
      hits+='<button class=setcard onclick="go(\'settings-'+c.k+'\')"><span class=setico>'+c.i+'</span>'
        +'<span class=settxt><b>'+esc(c.t)+'</b><em>'+esc(secs.length?secs.join(' · '):c.d)+'</em></span><span class=setar>‹</span></button>';
    }
  });
  if(grid)grid.style.display='none';
  if(res)res.innerHTML=hits||'<div class=panel><p class=hint>لا توجد إعداد بالاسم ده. جرّب كلمة تانية.</p></div>';
};
function VSettingsSection(key){
  setTimeout(()=>{try{secBootLoads()}catch(e){}},0);
  const cat=SET_CATS.find(c=>c.k===key);
  const bar='<div class=setbar><button class="add sm grey" onclick="go(\'settings\')">‹ كل الإعدادات</button>'
    +'<span class=setcrumb>'+(cat?cat.i+' '+esc(cat.t):'⚙ إعدادات')+'</span></div>';
  if(key==='all'){
   /* 0.36.102: صفحة «كل الإعدادات» كمان بتخفي الأقسام الحساسة عن غير المطور */
   let _all='';try{_all=VSettingsAll()}catch(e){_all='';}
   if(!isDevU()){_all=String(_all).split(/(?=<h3>)/).filter(ch=>{const t=setTitleOf(ch);return !(ch.trim()&&isSensitiveTitle(t))}).join('')}
   return bar+'<div class=setall>'+_all+'</div>'}
  const parts=(setChunks()[key]||[]);
  return bar+(parts.length?parts.join(''):'<div class=panel><p class=hint>لا توجد إعدادات في القسم ده.</p></div>');
}

/* الإقلاع في آخر الملف بعد تعريف كل الدوال والثوابت (بوابة الموديولات MODS كانت بتتقرأ قبل تعريفها) */
applyUI();bootAuth();

/* ============================================================
   0.36.113: تلميع الجداول — يُطبّق على كل جدول في أي شاشة تلقائيًا
   (رأس ثابت، أعمدة أرقام LTR، قص النصوص مع tooltip، سكرول للجدول فقط)
   ============================================================ */
const TBL_NUM=/^[\s\-+]?[\d٠-٩.,:٪%\/]+\s*(ج|جم|جنيه|م\.?ب|ك|كجم|يوم|ساعة|دقيقة|ث)?\s*$/;
function tblPolishOne(t){
 if(!t||t.dataset.pol==='1')return;
 t.dataset.pol='1';
 t.classList.add('utbl');
 const _p=t.parentElement;
 const _hasWrap=_p&&(_p.classList.contains('tblwrap')||_p.classList.contains('tscroll'));
 if(!_hasWrap){
  const w=document.createElement('div');w.className='tblwrap';
  t.parentNode.insertBefore(w,t);w.appendChild(t);
 }
 const rows=t.rows||[];
 if(!rows.length)return;
 const head=rows[0];
 const isHead=!!(head&&head.cells&&head.cells.length&&/^TH$/i.test(head.cells[0].tagName));
 const hcells=isHead?head.cells:[];
 for(let c=0;c<hcells.length;c++){
  const txt=(hcells[c].textContent||'').trim();
  if(/مبلغ|سعر|قيمة|إجمالي|اجمالى|خصم|مدفوع|متبقي|رصيد|كمية|عدد|تاريخ|وقت|ساعة|رقم|كود|هاتف|تليفون|سن|عمر|نسبة|٪|%/.test(txt))hcells[c].classList.add('num');
 }
 for(let r=(isHead?1:0);r<rows.length;r++){
  const cells=rows[r].cells||[];
  for(let c=0;c<cells.length;c++){
   const td=cells[c];
   if(!td||td.dataset.pol==='1')continue;
   td.dataset.pol='1';
   const txt=(td.textContent||'').trim();
   if(!txt)continue;
   if(c>0&&TBL_NUM.test(txt)&&txt.length<=18){td.classList.add('num');continue}
   if(txt.length>32){
    td.classList.add('cut');
    if(!td.getAttribute('title'))td.setAttribute('title',txt);
   }
  }
 }
 /* صفوف فاضية/رسائل داخل الجدول */
 if(rows.length===1&&isHead){const tr=document.createElement('tr');tr.className='tbl-empty';
  const td=document.createElement('td');td.colSpan=Math.max(1,hcells.length);td.textContent='لا توجد بيانات';
  tr.appendChild(td);t.appendChild(tr)}
}
function tblPolish(){
 try{
  const root=document.getElementById('app')||document.body;
  root.querySelectorAll('table:not(.utbl)').forEach(tblPolishOne);
 }catch(e){}
}
let _tblT=null;
function tblPolishSoon(){clearTimeout(_tblT);_tblT=setTimeout(tblPolish,60)}
try{
 const root=document.getElementById('app');
 if(root&&window.MutationObserver){
  new MutationObserver(tblPolishSoon).observe(root,{childList:true,subtree:true});
 }
 window.addEventListener('load',()=>setTimeout(tblPolish,300));
 document.addEventListener('click',()=>setTimeout(tblPolish,150),true);
}catch(e){}
