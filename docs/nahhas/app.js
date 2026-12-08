/* مستشفى النحاس التخصصي — نظام إدارة (المرحلة الأولى: المرضى + العيادات + الفواتير والخزنة + المخزون + التقارير)
   نفس أسلوب برامج المستخدم التانية: يشتغل أوفلاين، بيانات على الجهاز، ومستخدمين وصلاحيات محلية. */
const KEY='nahhas.v1';
const APP_VER='0.5.0';
const APP_BUILD='2026-12-08';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>{x=Math.round((+x||0)*100)/100;return x.toLocaleString('en-US',{maximumFractionDigits:2})};
const r2=x=>Math.round((+x||0)*100)/100;
const pad2=x=>String(x).padStart(2,'0');
const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};
const NOWT=()=>{const d=new Date();return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const mkey=d=>String(d).slice(0,7);
const MONARR=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const mname=k=>MONTHS[+String(k).slice(5,7)-1]+' '+String(k).slice(0,4);
const age=bd=>{if(!bd)return '';const b=new Date(bd);if(isNaN(b))return '';const n=new Date();
 let a=n.getFullYear()-b.getFullYear();const m=n.getMonth()-b.getMonth();if(m<0||(m===0&&n.getDate()<b.getDate()))a--;return a>=0?a:''};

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
function tafqeet(v){v=r2(v);const i=Math.floor(v),f=Math.round((v-i)*100);
 let t=wordsInt(i)+' جنيهاً';if(f)t+=' و'+wordsInt(f)+' قرشاً';return t+' فقط لا غير'}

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
 ors:[{id:1,name:'غرفة عمليات 1'}],
 beds:[{id:1,dept:1,name:'101-أ'},{id:2,dept:1,name:'101-ب'},{id:3,dept:1,name:'102-أ'},{id:4,dept:1,name:'102-ب'},
  {id:5,dept:2,name:'ICU-1'},{id:6,dept:2,name:'ICU-2'}],
 patients:[],appts:[],invoices:[],pays:[],items:[],moves:[],expenses:[],closings:[],admissions:[],er:[],surgeries:[],orders:[],suppliers:[],purchases:[],employees:[],att:[],payrolls:[],payers:[],compPays:[]}}
const ARR=['patients','appts','invoices','pays','items','moves','expenses','closings','clinics','doctors','services','govs','departments','ors','beds','admissions','er','surgeries','orders','suppliers','purchases','employees','att','payrolls','payers','compPays'];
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
 if(!(s.beds||[]).length)s.beds=d.beds;
 if(!(s.ors||[]).length)s.ors=d.ors;
 // تصليح الأرقام: أي عنصر من غير id أو مكرر بياخد رقم جديد (مفيش بيانات بتتمسح)
 for(const t of ARR){let mx=+(s._id[t]||0);const seen=new Set();
  for(const it of s[t]){const x=+it.id;if(x>mx)mx=x}
  for(const it of s[t]){let id=+it.id;if(!id||seen.has(id))id=++mx;it.id=id;seen.add(id)}
  s._id[t]=mx}
 s.patients.forEach(p=>{if(!Array.isArray(p.docs))p.docs=[]});
 return s}
const save=s=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem(KEY+'.mt',String(Date.now()));localStorage.setItem(KEY+'.dirty','1');if(window.cloudPush)cloudPush()};

/* ===== مساعدات البيانات ===== */
const pat=(s,id)=>s.patients.find(p=>p.id===+id);
const clinicName=(s,id)=>{const c=(s.clinics||[]).find(x=>x.id===+id);return c?c.name:''};
const docName=(s,id)=>{const d=(s.doctors||[]).find(x=>x.id===+id);return d?d.name:''};
const invSub=o=>r2((o.items||[]).reduce((t,i)=>t+(+i.price||0)*(+i.qty||0),0));
const invTotal=o=>Math.max(0,r2(invSub(o)-(+o.disc||0)));
const invPaid=(s,o)=>{const base=+o.paid||0;const p=(s.pays||[]).filter(x=>x.invoice===o.id).reduce((t,x)=>t+(+x.amt||0),0);return r2(base+p)};
const invDue=(s,o)=>r2(invTotal(o)-invPaid(s,o));
const isCash=v=>!v.payer||v.payer==='cash';
const PAYERS={cash:'نقدي',company:'شركة',insurance:'تأمين'};
const payerTxt=v=>v&&v.payer&&v.payer!=='cash'?(PAYERS[v.payer]||'')+(v.payerName?' — '+v.payerName:''):'نقدي';
const invStatus=(s,o)=>{const t=invTotal(o),p=invPaid(s,o);if(p>=t&&t>0)return 'paid';if(p>0)return 'part';return 'unpaid'};
const patBalance=(s,pid)=>{const invs=(s.invoices||[]).filter(v=>v.patient===+pid);return r2(invs.reduce((t,v)=>t+invDue(s,v),0))};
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
 return window.Swal.mixin({confirmButtonText:'تمام',cancelButtonText:'إلغاء',reverseButtons:true,buttonsStyling:true,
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
const PAGE_DEF=[['today','الرئيسية'],['patients','المرضى'],['queue','العيادات'],['inpatient','الداخلي'],['er','الطوارئ'],['or','العمليات'],['orders','الطلبات'],['materials','المشتريات'],['insurance','الشركات'],['hr','الموظفين'],['payroll','المرتبات'],['invoices','الفواتير'],['stock','المخزون'],['reports','التقارير'],['settings','الإعدادات']];
const ACT_DEF=[['patientEdit','إضافة / تعديل مريض'],['invNew','إنشاء فاتورة'],['discount','عمل خصم'],['delInv','حذف فاتورة'],['collect','تحصيل مبلغ'],['stockEdit','تعديل المخزون'],['expense','تسجيل مصروف'],['closeDay','تقفيلة اليوم'],['admit','تنويم / إخلاء مريض'],['erIntake','استقبال طوارئ'],['orBook','حجز عملية'],['orderAdd','طلبات معمل وأشعة'],['supplierEdit','الموردين'],['poNew','أمر شراء'],['poRecv','استلام مشتريات'],['issueDept','صرف للمخزن بالأقسام'],['empEdit','ملفات الموظفين'],['attMark','تسجيل حضور'],['payrollRun','مسير المرتبات'],['payerEdit','الشركات والتأمين']];
const ROLES={
 reception:{label:'استقبال',pages:['today','patients','queue','er','orders','invoices'],acts:['patientEdit','invNew','collect','erIntake','orderAdd']},
 doctor:{label:'دكتور',pages:['today','patients','queue','inpatient','er','or','orders'],acts:['patientEdit','admit','erIntake','orBook','orderAdd']},
 nurse:{label:'تمريض',pages:['today','patients','queue','inpatient','er','orders','stock','materials'],acts:['patientEdit','orderAdd','issueDept']},
 accountant:{label:'حسابات',pages:['today','materials','insurance','stock','hr','payroll','invoices','reports'],acts:['supplierEdit','poNew','poRecv','issueDept','stockEdit','empEdit','attMark','payrollRun','payerEdit','expense','closeDay']},
 pharmacist:{label:'صيدلي',pages:['today','patients','stock'],acts:['stockEdit']},
 accountant:{label:'محاسب',pages:['today','patients','invoices','reports'],acts:['invNew','collect','expense','closeDay']},
 user:{label:'مخصص',pages:['today'],acts:[]}};
const hex=b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a)};
async function pbk(pass,salt){const enc=new TextEncoder();
 const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:HITER,hash:'SHA-256'},k,256);
 return hex(b)}
const usersStore=()=>{let x;try{x=JSON.parse(localStorage.getItem(UKEY))}catch(e){}
 if(!x||!Array.isArray(x.users))x={ver:1,users:[]};
 for(const u of x.users){if(!u.perm||typeof u.perm!=='object')u.perm={pages:[],acts:[]};
  if(!Array.isArray(u.perm.pages))u.perm.pages=[];if(!Array.isArray(u.perm.acts))u.perm.acts=[]}
 return x};
const saveUsers=x=>localStorage.setItem(UKEY,JSON.stringify(x));
const session=()=>{try{return JSON.parse(localStorage.getItem(SKEY))}catch(e){return null}};
const setSession=u=>localStorage.setItem(SKEY,JSON.stringify({u,t:Date.now()}));
const clearSession=()=>localStorage.removeItem(SKEY);
function curUser(){const s=session();if(!s)return null;const us=usersStore();
 const u=us.users.find(x=>x.u===s.u);if(!u||u.disabled)return null;return u}
const isAdmin=()=>{const u=curUser();return !!(u&&u.role==='admin')};
function canPage(p){const u=curUser();if(!u)return false;if(u.role==='admin')return true;return u.perm.pages.includes(p)}
function canAct(a){const u=curUser();if(!u)return false;if(u.role==='admin')return true;return u.perm.acts.includes(a)}
function need(a){if(canAct(a))return true;toast('مش مسموح لك بالإجراء ده');return false}
async function verifyPass(pass,acc){try{return (await pbk(pass,acc.salt))===acc.hash}catch(e){return false}}

/* ===== الدخول ===== */
window.logout=async()=>{if(!(await ask('هترجع لشاشة الدخول.','تسجيل خروج؟','اخرج')))return;
 clearSession();renderLogin()};
window.switchUser=()=>logout();

function renderLogin(msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 const hb=document.querySelector('.hbtns');if(hb)hb.innerHTML='<span class=who>v'+APP_VER+'</span>';
 document.getElementById('app').innerHTML='<div class=gate><img src="img/logo.png" alt="" class=gate-logo>'
  +'<h2>مستشفى النحاس التخصصي <small>دخول</small></h2><p class=gate-en>EL NAHAS SPECIALIZED HOSPITAL</p>'
  +'<form id=lg-form><input name=u placeholder="اسم المستخدم" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=current-password required dir=ltr>'
  +'<button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc(msg)+'</p>':'')
  +'<p class=hint>الإصدار '+APP_VER+'</p></div>';
 const f=document.getElementById('lg-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const un=String(d.get('u')||'').trim(),pw=String(d.get('p')||'');
  const us=usersStore(),acc=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase());
  if(!acc)return renderLogin('مفيش مستخدم بالاسم ده');
  if(acc.disabled)return renderLogin('المستخدم متوقف — كلم مدير المستشفى');
  if(!(await verifyPass(pw,acc)))return renderLogin('كلمة السر غلط');
  setSession(acc.u);route='today';render()}}

function renderSetup(msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 document.getElementById('app').innerHTML='<div class=gate><img src="img/logo.png" alt="" class=gate-logo>'
  +'<h2>أول مرة</h2><p class=gate-en>EL NAHAS SPECIALIZED HOSPITAL</p><p class=hint>اعمل حساب المدير (صاحب المستشفى). منه هتضيف الموظفين وتحدد كل واحد يشوف إيه.</p>'
  +'<form id=st-form><input name=name placeholder="اسمك (بيظهر فوق)" required>'
  +'<input name=u placeholder="اسم المستخدم للدخول" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=new-password required dir=ltr>'
  +'<input name=p2 type=password placeholder="كلمة السر تاني" autocomplete=new-password required dir=ltr>'
  +'<button class=add>إنشاء الحساب</button></form>'+(msg?'<p class=over>'+esc(msg)+'</p>':'')
  +'<p class=hint>الإصدار '+APP_VER+' — بياناتك بتتحفظ على الجهاز.</p></div>';
 const f=document.getElementById('st-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const name=String(d.get('name')||'').trim(),un=String(d.get('u')||'').trim(),p1=String(d.get('p')||''),p2=String(d.get('p2')||'');
  if(un.length<3)return renderSetup('اسم المستخدم 3 حروف على الأقل');
  if(p1.length<4)return renderSetup('كلمة السر 4 حروف/أرقام على الأقل');
  if(p1!==p2)return renderSetup('كلمتين السر مش زي بعض');
  const us=usersStore();if(us.users.some(x=>x.u.toLowerCase()===un.toLowerCase()))return renderSetup('الاسم ده مستخدم');
  const salt=rnd(16);
  us.users.push({u:un,name:name||un,role:'admin',salt,hash:await pbk(p1,salt),disabled:false,
   perm:{pages:PAGE_DEF.map(x=>x[0]),acts:ACT_DEF.map(x=>x[0])},created:Date.now()});
  saveUsers(us);setSession(un);route='today';render();toast('اتعمل حساب المدير')}}

function bootAuth(){const us=usersStore();if(!us.users.length)return renderSetup();
 const u=curUser();if(!u){clearSession();return renderLogin()}
 const h=decodeURIComponent(String(location.hash||'').replace(/^#/,''));
 route=(h&&canPage(pageOf(h)))?h:homePage();render()}

/* ===== إدارة المستخدمين ===== */
function VUsers(){const us=usersStore();
 let h='<h3>المستخدمين</h3><div class=panel><p class=hint>كل مستخدم بيشوف الصفحات والأزرار اللي تحددها له. المدير بيشوف كل حاجة.</p>';
 h+=us.users.map(u=>'<div class=invrow><span class=no>'+esc(u.u)+'</span><span class=m><b>'+esc(u.name||u.u)+'</b><br><small>'
  +(u.role==='admin'?'مدير':(ROLES[u.role]?ROLES[u.role].label:'موظف'))+(u.disabled?' · متوقف':'')+' · '
  +(u.role==='admin'?'كل الصلاحيات':(u.perm.pages.length+' صفحة'))+'</small></span>'
  +'<button class="add sm" onclick="go(\'user-'+encodeURIComponent(u.u)+'\')">تعديل</button></div>').join('');
 h+='<button class="add sm" onclick="go(\'user-new\')">➕ مستخدم جديد</button></div>';
 return h}

function VUser(key){const us=usersStore();const isNew=key==='new';
 const u=isNew?{u:'',name:'',role:'reception',perm:{pages:ROLES.reception.pages.slice(),acts:ROLES.reception.acts.slice()},disabled:false}:us.users.find(x=>x.u===key);
 if(!u)return '<p class=hint>المستخدم مش موجود.</p>';
 const dis=isNew?'':' readonly';
 let h='<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
 +'<form class=fcard onsubmit="userSave(event,\''+encodeURIComponent(isNew?'':u.u)+'\')"><h3>'+(isNew?'مستخدم جديد':'تعديل '+esc(u.name||u.u))+'</h3>'
 +'<label>الاسم<input name=name value="'+esc(u.name||'')+'" placeholder="اسم الموظف" required></label>'
 +'<label>اسم المستخدم<input name=u value="'+esc(u.u)+'" dir=ltr required'+dis+'></label>'
 +'<label>'+(isNew?'كلمة السر':'كلمة سر جديدة (سيبها فاضية لو مش عايز تغيّرها)')+'<input name=p type=password dir=ltr autocomplete=new-password'+(isNew?' required':'')+'></label>';
 if(!isNew&&u.role==='admin')h+='<p class=hint>ده حساب المدير — بيشوف كل حاجة وبيضيف المستخدمين.</p>';
 else{
  h+='<label>الوظيفة<select name=role onchange="rolePre(this.value)">'+Object.entries(ROLES).map(([k,v])=>'<option value="'+k+'" '+(u.role===k?'selected':'')+'>'+v.label+'</option>').join('')+'</select></label>';
  h+='<h4>الصفحات المسموحة</h4><div class=permgrid>'+PAGE_DEF.map(([k,l])=>'<label class=chk><input type=checkbox name=pg value="'+k+'"'+(u.perm.pages.includes(k)?' checked':'')+'> '+l+'</label>').join('')+'</div>';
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
 if(!un)return warn('اكتب اسم المستخدم','الاسم');
 const dup=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase()&&x.u!==key);
 if(dup)return warn('الاسم ده مستخدم بالفعل','اسم المستخدم');
 let u=key?us.users.find(x=>x.u===key):null;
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
 const np=await prompt2('اكتب كلمة السر الجديدة للمستخدم '+u.u);
 if(!np)return;if(String(np).length<4)return warn('كلمة السر 4 حروف/أرقام على الأقل','كلمة السر');
 u.salt=rnd(16);u.hash=await pbk(String(np),u.salt);saveUsers(us);toast('اتغيرت كلمة السر')};
window.userDel=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 if(!(await ask('المستخدم '+u.u+' هيتشال خالص. الفواتير والبيانات بتاعته مش هتتمسح.','حذف المستخدم؟','احذف')))return;
 us.users=us.users.filter(x=>x.u!==key);saveUsers(us);toast('اتحذف');go('settings')};

/* prompt2: إدخال نص جوه الصفحة (prompt() مش شغال في برنامج الكمبيوتر) */
function prompt2(title,val){return new Promise(res=>{const d=document.createElement('div');d.className='p2wrap';
  d.innerHTML='<div class=p2box><h4>'+esc(title)+'</h4><input id=p2in type=text value="'+esc(val||'')+'" dir=ltr><div class=fbtns><button class=add id=p2ok>موافق</button><button class="add sm grey" id=p2no>إلغاء</button></div></div>';
  document.body.appendChild(d);
  const inp=d.querySelector('#p2in');inp.focus();
  d.querySelector('#p2ok').onclick=()=>{const x=inp.value;d.remove();res(x)};
  d.querySelector('#p2no').onclick=()=>{d.remove();res(null)};
  inp.onkeydown=e=>{if(e.key==='Enter'){const x=inp.value;d.remove();res(x)}}})}

window.deptAdd=e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.departments.push({id:nid(s,'departments'),name});save(s);render();toast('اتضاف القسم')};
window.deptDel=async id=>{const s=store(),d=(s.departments||[]).find(x=>x.id===id);if(!d)return;
 if((s.beds||[]).some(b=>+b.dept===id))return warn('القسم فيه أسرّة — شيل الأسرّة الأول','مش هينفع');
 if((s.moves||[]).some(m=>+m.dept===id))return warn('القسم ده فيه حركات صرف من المخزن — مينفعش يتشال','مش هينفع');
 if(!(await ask('القسم "'+d.name+'" هيتشال.','حذف القسم؟','احذف')))return;
 s.departments=s.departments.filter(x=>x.id!==id);save(s);render()};
window.bedAdd=(e,dept)=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.beds.push({id:nid(s,'beds'),dept:+dept,name});save(s);render();toast('اتضاف السرير')};
window.bedDel=async id=>{const s=store();if(admAtBed(s,id))return warn('السرير مشغول','مش هينفع');
 if(!(await ask('السرير هيتشال من القسم.','حذف السرير؟','احذف')))return;
 s.beds=s.beds.filter(x=>x.id!==id);save(s);render()};
window.orRoomAdd=e=>{e.preventDefault();const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return;
 s.ors.push({id:nid(s,'ors'),name});save(s);render();toast('اتضافت الغرفة')};
window.orRoomDel=async id=>{const s=store();
 if(!(await ask('الغرفة هتتشال من القائمة.','حذف الغرفة؟','احذف')))return;
 s.ors=s.ors.filter(x=>x.id!==id);save(s);render()};

/* ===== المرحلة التانية: الأقسام الداخلية، الطوارئ، العمليات، طلبات المعمل والأشعة ===== */
const deptName=(s,id)=>{const d=(s.departments||[]).find(x=>x.id===+id);return d?d.name:''};
const bedName=(s,id)=>{const b=(s.beds||[]).find(x=>x.id===+id);return b?b.name:''};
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
const PK={adm:{pid:0,q:''},or:{pid:0,q:''},ord:{pid:0,q:''}};
window.pkSet=(k,v)=>{PK[k].q=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.pkPick=(k,id)=>{PK[k].pid=+id;PK[k].q='';render()};
window.pkClear=k=>{PK[k].pid=0;PK[k].q='';render()};
function picker(k,title){
 const s=store(),q=PK[k].q.trim().toLowerCase();
 const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
 let h='<div class=wlcm>'+esc(title)+'</div><div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون أو رقم الملف" value="'+esc(PK[k].q)+'" oninput="pkSet(\''+k+'\',this.value)"></div>';
 h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="pkPick(\''+k+'\','+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختار</button></div>').join('')
   :'<p class=hint>مفيش مريض بالاسم ده.</p>'):'<p class=hint>اكتب اسم المريض.</p>';
 return h}
function selPat(k){const s=store(),p=pat(s,PK[k].pid);
 return '<p class=selp>👤 <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class=x onclick="pkClear(\''+k+'\')">✕</button></p>'}

/* ===== الأقسام الداخلية ===== */
let admDept=0;
function VInpatient(){const s=store(),act=activeAdm(s),beds=s.beds||[],free=beds.filter(b=>!admAtBed(s,b.id));
 let h='<div class=mtop><h3>🛏 الأقسام الداخلية</h3>'+(canAct('admit')?'<button class=add onclick="PK.adm.pid=0;go(\'adm-new\')">➕ تنويم جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>منومين دلوقتي</small><b>'+act.length+'</b></div>'
  +'<div class=card><small>أسرّة فاضية</small><b>'+free.length+'</b></div>'
  +'<div class=card><small>إجمالي الأسرّة</small><b>'+beds.length+'</b></div></div>';
 (s.departments||[]).forEach(d=>{const db=beds.filter(b=>+b.dept===d.id);if(!db.length)return;
  h+='<div class=sec><h3>'+esc(d.name)+'</h3><div class=beds>'+db.map(b=>{const a=admAtBed(s,b.id),p=a?pat(s,a.patient):null;
   return '<div class="bed'+(a?' on':'')+'"'+(a?' onclick="go(\'adm-'+a.id+'\')" style="cursor:pointer"':'')+'><b>'+esc(b.name)+'</b><small>'+(p?esc(p.name):'فاضي')+'</small></div>'}).join('')+'</div></div>'});
 h+='<div class=sec><h3>المنومين حالياً ('+act.length+')</h3>';
 h+=act.length?'<table class=ptbl><tr><th>رقم</th><th>المريض</th><th>القسم</th><th>السرير</th><th>الدكتور</th><th>تاريخ الدخول</th><th></th></tr>'
  +act.map(a=>{const p=pat(s,a.patient);return '<tr><td>'+esc(a.no)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td><td>'+esc(deptName(s,a.dept))+'</td><td>'+esc(bedName(s,a.bed))+'</td><td>'+esc(a.doctor||'—')+'</td><td>'+fdate(a.dateIn)+'</td><td><button class="add sm" onclick="go(\'adm-'+a.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>مفيش حالات تنويم دلوقتي.</p>';
 h+='</div>';
 return h}

function VAdmForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'inpatient\');return false">← الداخلي</a></div>';
 if(!PK.adm.pid)return h+picker('adm','تنويم مريض جديد');
 const deps=s.departments||[];if(!admDept&&deps.length)admDept=deps[0].id;
 const db=(s.beds||[]).filter(b=>+b.dept===+admDept);
 h+=selPat('adm');
 h+='<form class=fcard onsubmit="admSave(event)"><h3>بيانات التنويم</h3>'
  +'<label>القسم<select name=dept onchange="admSetDept(this.value)">'+deps.map(d=>'<option value="'+d.id+'" '+(+admDept===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<label>السرير<select name=bed>'+db.map(b=>{const a=admAtBed(s,b.id);return '<option value="'+b.id+'"'+(a?' disabled':'')+'>'+esc(b.name)+(a?' — مشغول':'')+'</option>'}).join('')+'</select></label>'
  +'<label>الدكتور المسؤول<input name=doctor list=docsdl placeholder="اسم الدكتور"><datalist id=docsdl>'+(s.doctors||[]).map(d=>'<option>'+esc(d.name)+'</option>').join('')+'</datalist></label>'
  +'<label>التشخيص المبدئي<input name=dx placeholder="مثال: التهاب رئوي"></label>'
  +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>تنويم المريض</button><button class="add grey" type=button onclick="go(\'inpatient\')">رجوع</button></div></form>';
 return h}
window.admSetDept=v=>{admDept=+v;render()};
window.admSave=e=>{e.preventDefault();if(!canAct('admit'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.adm.pid)return warn('اختار المريض','المريض');
 const bed=+f.bed;if(!bed)return warn('اختار السرير','السرير');
 if(admAtBed(s,bed))return warn('السرير ده مشغول','السرير');
 const a={id:nid(s,'admissions'),no:'',patient:+PK.adm.pid,dept:+f.dept||0,bed,
  doctor:String(f.doctor||'').trim(),dx:String(f.dx||'').trim(),notes:String(f.notes||'').trim(),
  dateIn:TODAY(),dateOut:'',status:'active',by:(curUser()||{}).name||(curUser()||{}).u||''};
 a.no=String(a.id);
 s.admissions.push(a);save(s);PK.adm.pid=0;go('adm-'+a.id);toast('اتنوم المريض')};

function VAdm(id){const s=store(),a=(s.admissions||[]).find(x=>x.id===id);
 if(!a)return '<p class=hint>حالة التنويم مش موجودة. <a href="#" onclick="go(\'inpatient\');return false">رجوع</a></p>';
 const p=pat(s,a.patient),c=s.cfg;
 return '<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
 +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div></div></div>'
 +'<div class=inv-line><div>ورقة تنويم رقم : <b>'+esc(a.no)+'</b></div><div>تاريخ الدخول : '+fdate(a.dateIn)+'</div>'
 +(a.status==='discharged'?'<div>تاريخ الخروج : '+fdate(a.dateOut)+'</div>':'')+'</div>'
 +'<div class=inv-pt><div>المريض : <b>'+esc(p?p.name:'—')+'</b></div>'+(p?'<div>ملف : <b>'+esc(p.no)+'</b></div>':'')
 +'<div>القسم : <b>'+esc(deptName(s,a.dept))+'</b></div><div>السرير : <b>'+esc(bedName(s,a.bed))+'</b></div>'
 +(a.doctor?'<div>الدكتور : <b>'+esc(a.doctor)+'</b></div>':'')+'</div>'
 +'<table class=inv-tbl><tr><th>التشخيص</th><th>ملاحظات</th></tr><tr><td>'+esc(a.dx||'—')+'</td><td>'+esc(a.notes||'—')+'</td></tr></table>'
 +'<div class=inv-sign><span>التمريض</span><span>الدكتور</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +(p?'<button class="add sm grey" onclick="go(\'patient-'+p.id+'\')">ملف المريض</button> ':'')
 +(a.status==='active'&&canAct('admit')?'<button class="add sm" onclick="admDischarge('+a.id+')">🏠 إخلاء</button> ':'')
 +(a.status==='discharged'?'<span class=hint>✅ تم الخروج '+fdate(a.dateOut)+'</span> ':'')
 +'<button class="add sm grey" onclick="go(\'inpatient\')">رجوع</button></div>'}
window.admDischarge=async id=>{const s=store(),a=(s.admissions||[]).find(x=>x.id===id);if(!a)return;
 if(!canAct('admit'))return toast('مش مسموح');
 if(!(await ask('المريض هيخرج والسرير هيفضل فاضي.','إخلاء المريض؟','إخلاء')))return;
 a.status='discharged';a.dateOut=TODAY();save(s);render();toast('تم الإخلاء')};

/* ===== الطوارئ ===== */
function VER(){const s=store(),list=(s.er||[]).slice().sort((a,b)=>String(b.arrived).localeCompare(String(a.arrived)));
 const open=openEr(s);
 let h='<div class=mtop><h3>🚑 الطوارئ</h3>'+(canAct('erIntake')?'<button class=add onclick="go(\'er-new\')">➕ حالة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>حالات مفتوحة</small><b>'+open.length+'</b></div>'
  +'<div class=card><small>حالات النهاردة</small><b>'+list.filter(x=>x.date===TODAY()).length+'</b></div></div>';
 h+='<div class=sec><h3>الحالات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>رقم</th><th>الاسم</th><th>الشكوى</th><th>التصنيف</th><th>الوقت</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,60).map(c=>'<tr><td>'+esc(c.no)+'</td><td><b>'+esc(c.name)+'</b>'+(c.patient?' <small class=hint>ملف</small>':'')+'</td>'
   +'<td><small>'+esc(c.complaint||'—')+'</small></td><td class='+triageCls(c.triage)+'>'+esc((TRIAGE[c.triage]||'').split(' ')[0])+'</td>'
   +'<td>'+esc(c.arrived||'')+'</td><td>'+(c.status==='waiting'?'منتظر':(c.status==='to_clinic'?'اتحول لعيادة':(c.status==='admitted'?'اتنوم':'خلص')))+'</td>'
   +'<td><button class="add sm" onclick="go(\'er-'+c.id+'\')">عرض</button></td></tr>').join('')+'</table>'
  :'<p class=hint>مفيش حالات طوارئ مسجلة.</p>';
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
window.erSave=e=>{e.preventDefault();if(!canAct('erIntake'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 const name=String(f.name||'').trim();if(!name)return warn('اكتب اسم الحالة','الاسم');
 const c={id:nid(s,'er'),no:'',name,age:+f.age||0,sex:String(f.sex||'ذكر'),phone:String(f.phone||'').trim(),
  complaint:String(f.complaint||'').trim(),triage:String(f.triage||'yellow'),date:TODAY(),arrived:NOWT(),
  status:'waiting',patient:0,outcome:'',by:(curUser()||{}).name||(curUser()||{}).u||''};
 c.no=String(c.id);s.er.push(c);save(s);go('er-'+c.id);toast('اتسجلت الحالة')};

function VErCase(id){const s=store(),c=(s.er||[]).find(x=>x.id===id);
 if(!c)return '<p class=hint>الحالة مش موجودة. <a href="#" onclick="go(\'er\');return false">رجوع</a></p>';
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
 if(v===null)return;c.status='closed';c.outcome=v;save(s);render();toast('اتقفلت الحالة')};

/* ===== غرفة العمليات ===== */
function VOR(){const s=store(),list=(s.surgeries||[]).slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 let h='<div class=mtop><h3>🔪 غرفة العمليات</h3>'+(canAct('orBook')?'<button class=add onclick="PK.or.pid=0;go(\'or-new\')">➕ حجز عملية</button>':'')+'</div>';
 const t=list.filter(x=>x.date===TODAY()&&x.status==='scheduled');
 const soon=list.filter(x=>x.status==='scheduled'&&x.date>=TODAY());
 h+='<div class=cards><div class=card><small>عمليات النهاردة</small><b>'+t.length+'</b></div>'
  +'<div class=card><small>محجوز جاي</small><b>'+soon.length+'</b></div>'
  +'<div class=card><small>غرف العمليات</small><b>'+((s.ors||[]).length)+'</b></div></div>';
 h+='<div class=sec><h3>جدول العمليات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>الوقت</th><th>المريض</th><th>العملية</th><th>الجراح</th><th>الغرفة</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,80).map(x=>{const p=pat(s,x.patient);return '<tr><td>'+esc(x.no)+'</td><td>'+fdate(x.date)+'</td><td>'+esc(x.time||'')+'</td>'
   +'<td><b>'+esc(p?p.name:'—')+'</b></td><td><small>'+esc(x.procedure||'')+'</small></td><td>'+esc(x.surgeon||'—')+'</td>'
   +'<td>'+esc(x.room||'—')+'</td><td>'+(x.status==='scheduled'?'محجوز':(x.status==='done'?'تم':'ملغي'))+'</td>'
   +'<td><button class="add sm" onclick="go(\'or-'+x.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>مفيش عمليات محجوزة.</p>';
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
 +'<label>طبيب التخدير<input name=anesth placeholder="اسم طبيب التخدير"></label>'
 +'<label>غرفة العمليات<select name=room>'+(s.ors||[]).map(r=>'<option value="'+esc(r.name)+'">'+esc(r.name)+'</option>').join('')+'</select></label>'
 +'<label>فريق العمليات<input name=team placeholder="تمريض / مساعدين"></label>'
 +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
 +'<div class=fbtns><button class=add>حجز العملية</button><button class="add grey" type=button onclick="go(\'or\')">رجوع</button></div></form>';
 return h}
window.orSave=e=>{e.preventDefault();if(!canAct('orBook'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.or.pid)return warn('اختار المريض','المريض');
 const x={id:nid(s,'surgeries'),no:'',patient:+PK.or.pid,date:String(f.date||TODAY()),time:String(f.time||''),
  procedure:String(f.procedure||'').trim(),surgeon:String(f.surgeon||'').trim(),anesth:String(f.anesth||'').trim(),
  room:String(f.room||''),team:String(f.team||'').trim(),notes:String(f.notes||'').trim(),status:'scheduled',
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 x.no=String(x.id);s.surgeries.push(x);save(s);PK.or.pid=0;go('or-'+x.id);toast('اتحجزت العملية')};

function VOr(id){const s=store(),x=(s.surgeries||[]).find(y=>y.id===id);
 if(!x)return '<p class=hint>العملية مش موجودة. <a href="#" onclick="go(\'or\');return false">رجوع</a></p>';
 const p=pat(s,x.patient);
 return '<div class=crumb><a href="#" onclick="go(\'or\');return false">← العمليات</a></div>'
 +'<div class="panel"><h3>🔪 عملية رقم '+esc(x.no)+'</h3>'
 +'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>'+esc(x.procedure||'—')+'</b><br><small>'
 +esc([x.time,x.room,x.surgeon].filter(Boolean).join(' · '))+'</small></span><b>'+(x.status==='scheduled'?'محجوز':(x.status==='done'?'تم':'ملغي'))+'</b></div>'
 +'<p class=hint>المريض: <b>'+esc(p?p.name:'—')+'</b>'+(p?' — <a href="#" onclick="go(\'patient-'+p.id+'\');return false">ملف '+esc(p.no)+'</a>':'')+'</p>'
 +(x.anesth?'<p class=hint>التخدير: '+esc(x.anesth)+'</p>':'')
 +(x.team?'<p class=hint>الفريق: '+esc(x.team)+'</p>':'')
 +(x.notes?'<p class=hint>ملاحظات: '+esc(x.notes)+'</p>':'')
 +'<div class=fbtns>'
 +(x.status==='scheduled'&&canAct('orBook')?'<button class="add sm" onclick="orDone('+x.id+')">✔ تمت العملية</button> ':'')
 +(x.status==='scheduled'&&canAct('orBook')?'<button class="add sm grey" onclick="orCancel('+x.id+')">إلغاء</button> ':'')
 +'<button class="add sm grey" onclick="go(\'or\')">رجوع</button></div></div>'}
window.orDone=async id=>{const s=store(),x=(s.surgeries||[]).find(y=>y.id===id);if(!x)return;
 if(!(await ask('العملية هتتسجل كـ«تمت».','تأكيد','تمت')))return;x.status='done';save(s);render();toast('اتسجلت')};
window.orCancel=async id=>{const s=store(),x=(s.surgeries||[]).find(y=>y.id===id);if(!x)return;
 if(!(await ask('الحجز هيتلغي.','إلغاء العملية؟','الغِ')))return;x.status='cancelled';save(s);render();toast('اتلغت')};

/* ===== طلبات المعمل والأشعة ===== */
const ordCats=['تحاليل','أشعة'];
function VOrders(){const s=store(),list=(s.orders||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 let h='<div class=mtop><h3>🧪 طلبات المعمل والأشعة</h3>'+(canAct('orderAdd')?'<button class=add onclick="PK.ord.pid=0;go(\'order-new\')">➕ طلب جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>طلبات النهاردة</small><b>'+list.filter(x=>x.date===TODAY()).length+'</b></div>'
  +'<div class=card><small>مطلوب (لسه)</small><b>'+list.filter(x=>x.status==='requested').length+'</b></div>'
  +'<div class=card><small>تم تنفيذها</small><b>'+list.filter(x=>x.status==='done').length+'</b></div>'
  +'<div class=card><small>نتيجة جاهزة</small><b>'+list.filter(x=>x.status==='ready').length+'</b></div></div>';
 h+='<div class=sec><h3>الطلبات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>النوع</th><th>الفحوصات</th><th>الحالة</th><th></th></tr>'
  +list.slice(0,80).map(o=>{const p=pat(s,o.patient);return '<tr><td>'+esc(o.no)+'</td><td>'+fdate(o.date)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td>'
   +'<td>'+ordKindTxt(o.kind)+'</td><td><small>'+esc(ordItems(o))+'</small></td><td>'+ordStatusTxt(o)+(o.invoiced?' · فاتورة':'')+'</td>'
   +'<td><button class="add sm" onclick="go(\'order-'+o.id+'\')">عرض</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>مفيش طلبات لسه.</p>';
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
 +'<label>فحص إضافي (اختياري)<input name=extra placeholder="اسم الفحص — لو مش في القائمة"></label>'
 +'<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
 +'<div class=fbtns><button class=add>حفظ الطلب</button><button class="add grey" type=button onclick="go(\'orders\')">رجوع</button></div></form>';
 return h}
window.orderSave=e=>{e.preventDefault();if(!canAct('orderAdd'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target));
 if(!PK.ord.pid)return warn('اختار المريض','المريض');
 const ids=Array.from(e.target.querySelectorAll('input[name=sv]:checked')).map(x=>+x.value);
 const items=ids.map(id=>{const sv=(s.services||[]).find(x=>x.id===id);return{name:sv?sv.name:'فحص',price:+(sv&&sv.price)||0,done:false}});
 const extra=String(f.extra||'').trim();
 if(extra)items.push({name:extra,price:0,done:false});
 if(!items.length)return warn('اختار فحص واحد على الأقل','الفحوصات');
 const radSel=ids.some(id=>{const sv=(s.services||[]).find(x=>x.id===id);return sv&&sv.cat==='أشعة'});
 const labSel=ids.some(id=>{const sv=(s.services||[]).find(x=>x.id===id);return sv&&sv.cat==='تحاليل'});
 const kind=(radSel&&!labSel)?'rad':'lab';
 const o={id:nid(s,'orders'),no:'',patient:+PK.ord.pid,kind,items,date:TODAY(),
  status:'requested',invoiced:0,notes:String(f.notes||'').trim(),by:(curUser()||{}).name||(curUser()||{}).u||''};
 o.no=String(o.id);s.orders.push(o);save(s);PK.ord.pid=0;go('order-'+o.id);toast('اتحفظ الطلب')};

function VOrder(id){const s=store(),o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب مش موجود. <a href="#" onclick="go(\'orders\');return false">رجوع</a></p>';
 const p=pat(s,o.patient),tot=(o.items||[]).reduce((t,i)=>t+(+i.price||0),0);
 const can=canAct('orderAdd');
 let h='<div class=crumb><a href="#" onclick="go(\'orders\');return false">← الطلبات</a></div>'
 +'<div class="panel"><h3>🧪 طلب '+ordKindTxt(o)+' رقم '+esc(o.no)+'</h3>'
 +'<div class=invrow><span class=no>'+fdate(o.date)+'</span><span class=m><b>'+esc(p?p.name:'—')+'</b><br><small>'+esc(p?('ملف '+p.no):'')+'</small></span><b>'+ordStatusTxt(o)+'</b></div>'
 +'<table class=ptbl><tr><th>الفحص</th><th>السعر</th><th>النتيجة</th></tr>'
 +(o.items||[]).map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+num(i.price)+'</td><td>'+(String(i.result||'').trim()?'<span class=ok>مكتوبة</span>':(i.done?'تم':'لسه'))+'</td></tr>').join('')+'</table>';
 if(can)h+='<div class=sec><h3>✍ نتائج الفحوصات</h3>'
  +(o.items||[]).map((i,ix)=>'<label>'+esc(i.name)+'<textarea data-ri="'+ix+'" rows=2 placeholder="اكتب النتيجة">'+esc(i.result||'')+'</textarea></label>').join('')
  +'<label>ملاحظات على النتيجة<textarea id=ordresnote rows=2>'+esc(o.resultNote||'')+'</textarea></label>'
  +'<div class=fbtns><button class="add sm" onclick="orderResultSave('+o.id+')">💾 حفظ النتائج</button></div></div>';
 h+=(tot?'<p class=hint>الإجمالي: <b>'+num(tot)+' ج</b></p>':'')
 +(o.notes?'<p class=hint>ملاحظات: '+esc(o.notes)+'</p>':'')
 +'<div class=fbtns>'
 +(o.status==='requested'&&can?'<button class="add sm" onclick="orderDone('+o.id+')">✔ تم التنفيذ</button> ':'')
 +(o.status!=='ready'&&can?'<button class="add sm" onclick="orderReady('+o.id+')">📋 النتيجة جاهزة</button> ':'')
 +(tot>0&&!o.invoiced&&canAct('invNew')?'<button class="add sm" onclick="orderInvoice('+o.id+')">🧾 اعمل فاتورة</button> ':'')
 +(o.invoiced?'<button class="add sm grey" onclick="go(\'inv-'+o.invoiced+'\')">الفاتورة</button> ':'')
 +'<button class="add sm grey" onclick="go(\'res-'+o.id+'\')">🖨 نتيجة للطباعة</button> '
 +'<button class="add sm grey" onclick="go(\'orders\')">رجوع</button></div></div>';
 return h}
window.orderDone=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 o.status='done';o.items.forEach(i=>i.done=true);save(s);render();toast('اتسجل التنفيذ')};
window.orderInvoice=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o||o.invoiced)return;
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+o.patient,date:TODAY(),clinic:0,
  items:(o.items||[]).map(i=>({name:i.name,price:+i.price||0,qty:1})),disc:0,paid:0,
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
  +'<button class="add sm" onclick="go(\'adm-'+a.id+'\')">عرض</button></div>').join(''):'<p class=hint>مفيش تنويم.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🚑 الطوارئ ('+er.length+')</h3>';
 h+=er.length?er.map(c=>'<div class=invrow><span class=no>'+esc(c.arrived||'')+'</span><span class=m><b>'+esc(c.complaint||'طوارئ')+'</b><br><small>'+fdate(c.date)+'</small></span>'
  +'<button class="add sm" onclick="go(\'er-'+c.id+'\')">عرض</button></div>').join(''):'<p class=hint>مفيش زيارات طوارئ.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🔪 العمليات ('+ors.length+')</h3>';
 h+=ors.length?ors.map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>'+esc(x.procedure||'عملية')+'</b><br><small>'+esc(x.surgeon||'')+'</small></span>'
  +'<b>'+(x.status==='scheduled'?'محجوز':(x.status==='done'?'تم':'ملغي'))+'</b><button class="add sm" onclick="go(\'or-'+x.id+'\')">عرض</button></div>').join(''):'<p class=hint>مفيش عمليات.</p>';
 h+='</div>';
 h+='<div class=sec><h3>🧪 طلبات المعمل والأشعة ('+ords.length+')</h3>';
 h+=ords.length?ords.map(o=>'<div class=invrow><span class=no>'+fdate(o.date)+'</span><span class=m><b>'+ordKindTxt(o)+'</b><br><small>'+esc(ordItems(o))+'</small></span>'
  +'<b>'+(o.status==='done'?'تم':'مطلوب')+'</b><button class="add sm" onclick="go(\'order-'+o.id+'\')">عرض</button></div>').join(''):'<p class=hint>مفيش طلبات.</p>';
 h+='</div>';
 return h}

/* إعدادات الأقسام والأسرّة وغرف العمليات */
function VDeptBeds(s){
 let h='<h3>🛏 الأقسام والأسرّة</h3><div class=panel>'
 +'<p class=hint>ضيف الأقسام والأسرّة اللي عندك. الأسرّة المشغولة مش بتتشال غير لما المريض يخرج.</p>';
 (s.departments||[]).forEach(d=>{
  const db=(s.beds||[]).filter(b=>+b.dept===d.id);
  h+='<div class=invrow><span class=no>'+esc(d.name)+'</span><span class=m><small>'+db.length+' سرير · '
   +db.filter(b=>admAtBed(s,b.id)).length+' مشغول</small></span>'
   +'<button class="x" onclick="deptDel('+d.id+')">✕</button></div>';
  h+='<div class=bedrow>'+db.map(b=>{const a=admAtBed(s,b.id);
   return '<span class="bedchip'+(a?' on':'')+'">'+esc(b.name)+(a?' · '+esc((pat(s,a.patient)||{}).name||''):'')
   +(a?'':' <button class=x onclick="bedDel('+b.id+')">✕</button>')+'</span>'}).join('')
   +'<form class=inl style="margin-top:8px" onsubmit="bedAdd(event,'+d.id+')"><input name=name placeholder="اسم/رقم السرير" required style="max-width:150px"><button class="add sm">＋ سرير</button></form></div>';
 });
 h+='<form class=inl onsubmit="deptAdd(event)"><input name=name placeholder="اسم القسم الجديد" required><button class=add>＋ ضيف قسم</button></form></div>';
 h+='<h3>🔪 غرف العمليات</h3><div class=panel>'
 +((s.ors||[]).length?(s.ors||[]).map(r=>'<div class=invrow><span class=no>'+esc(r.name)+'</span><span class=m></span><button class="x" onclick="orRoomDel('+r.id+')">✕</button></div>').join(''):'<p class=hint>مفيش غرف مسجلة.</p>')
 +'<form class=inl onsubmit="orRoomAdd(event)"><input name=name placeholder="اسم الغرفة" required><button class=add>＋ ضيف غرفة</button></form></div>';
 return h}

/* الرئيسية: نظرة على الداخلي والطوارئ */
function VTodayInpatient(s){
 const adm=activeAdm(s).length, er=openEr(s).length, ops=(s.surgeries||[]).filter(x=>x.date===TODAY()&&x.status==='scheduled').length;
 const req=(s.orders||[]).filter(x=>x.status==='requested').length;
 if(!adm&&!er&&!ops&&!req)return '';
 let h='<div class=cards style="margin-top:6px">';
 h+='<div class=card><small>منومين</small><b>'+adm+'</b></div>';
 h+='<div class=card><small>طوارئ منتظرة</small><b class="'+(er?'over':'')+'">'+er+'</b></div>';
 h+='<div class=card><small>عمليات النهاردة</small><b>'+ops+'</b></div>';
 h+='<div class=card><small>طلبات لسه</small><b>'+req+'</b></div></div>';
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

/* ---------- المشتريات والمخازن ---------- */
function VMaterials(){const s=store();
 const pos=(s.purchases||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const open=poOpen(s),low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=mtop><h3>🧾 المشتريات والمخازن</h3>'
  +(canAct('poNew')?'<button class=add onclick="go(\'po-new\')">➕ أمر شراء</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>موردين</small><b>'+(s.suppliers||[]).length+'</b></div>'
  +'<div class=card><small>أوامر شراء لسه</small><b class="'+(open.length?'over':'')+'">'+open.length+'</b></div>'
  +'<div class=card><small>أصناف تحت الحد الأدنى</small><b class="'+(low.length?'over':'')+'">'+low.length+'</b></div></div>';
 h+='<div class=quick>'
  +(canAct('issueDept')?'<button class="add qbtn2" onclick="go(\'issue-new\')">📤 صرف للمخزن بالأقسام</button>':'')
  +'<button class="add qbtn2 grey" onclick="go(\'stock\')">💊 المخزون</button></div>';
 if(low.length)h+='<div class=sec><h3>⚠ أصناف قربت تخلص</h3><div class=panel>'
  +low.slice(0,12).map(i=>'<div class=invrow><span class=no>'+num(stockQty(s,i.id))+'</span><span class=m><b>'+esc(i.name)+'</b><br><small>الحد الأدنى '+num(i.min)+' '+(i.unit||'')+'</small></span>'
   +(canAct('poNew')?'<button class="add sm" onclick="go(\'po-new\')">اطلب</button>':'')+'</div>').join('')+'</div></div>';
 h+='<div class=sec><h3>أوامر الشراء ('+pos.length+')</h3>';
 h+=pos.length?'<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المورد</th><th>القيمة</th><th>الحالة</th><th></th></tr>'
  +pos.slice(0,60).map(o=>'<tr><td>'+esc(o.no)+'</td><td>'+fdate(o.date)+'</td><td>'+esc(supName(s,o.supplier)||'—')+'</td>'
   +'<td>'+num(poTotal(o))+'</td><td>'+(o.status==='received'?'<span class=ok>مستلم '+fdate(o.dateRecv)+'</span>':'<span class=warn>مفتوح</span>')+'</td>'
   +'<td><button class="add sm" onclick="go(\'po-'+o.id+'\')">عرض</button></td></tr>').join('')+'</table>'
  :'<p class=hint>مفيش أوامر شراء.</p>';
 h+='</div>';
 h+='<div class=sec><h3>الموردين ('+(s.suppliers||[]).length+')</h3><div class=panel>';
 h+=(s.suppliers||[]).length?(s.suppliers||[]).map(x=>'<div class=invrow><span class=no>'+esc(x.name)+'</span><span class=m><small dir=ltr>'+esc(x.phone||'')+'</small></span>'
   +(canAct('supplierEdit')?'<button class="x" onclick="supDel('+x.id+')">✕</button>':'')+'</div>').join(''):'<p class=hint>مفيش موردين — ضيف مورد من تحت.</p>';
 if(canAct('supplierEdit'))h+='<form class=inl onsubmit="supAdd(event)"><input name=name placeholder="اسم المورد" required><input name=phone placeholder="التليفون" dir=ltr style="max-width:150px"><button class=add>＋ ضيف مورد</button></form>';
 h+='</div></div>';
 return h}
window.supAdd=e=>{e.preventDefault();if(!canAct('supplierEdit'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target)),name=String(f.name||'').trim();if(!name)return;
 s.suppliers.push({id:nid(s,'suppliers'),name,phone:String(f.phone||'').trim()});save(s);render();toast('اتضاف المورد')};
window.supDel=async id=>{const s=store(),x=(s.suppliers||[]).find(y=>y.id===id);if(!x)return;
 if(!(await ask('المورد "'+x.name+'" هيتشال من القائمة.','حذف المورد؟','احذف')))return;
 s.suppliers=s.suppliers.filter(y=>y.id!==id);save(s);render()};

function VPoForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>';
 const sups=s.suppliers||[];
 if(!sups.length)return h+'<div class=panel><p class=hint>لازم تضيف مورد الأول.</p><button class=add onclick="go(\'materials\')">رجوع للموردين</button></div>';
 const items=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 h+='<form class=fcard onsubmit="poSave(event)"><h3>أمر شراء جديد</h3>'
  +'<label>المورد<select name=supplier>'+sups.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select></label>'
  +'<label>التاريخ<input name=date type=date value="'+TODAY()+'"></label>'
  +'<h4 class=ogroup>الأصناف — اكتب الكمية المطلوبة</h4>';
 h+=items.length?'<div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+' <small class=hint>رصيد '+num(stockQty(s,i.id))+'</small></span>'
   +'<input type=number name=q_'+i.id+' min=0 step=1 value=0 inputmode=numeric>'
   +'<input type=number name=p_'+i.id+' min=0 step=0.01 value="'+(+i.buy||0)+'" inputmode=decimal title="سعر الشراء"></label>').join('')+'</div>'
  :'<p class=hint>مفيش أصناف في المخزن — ضيف أصناف الأول من شاشة المخزون.</p>';
 h+='<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>حفظ أمر الشراء</button><button class="add grey" type=button onclick="go(\'materials\')">رجوع</button></div></form>';
 return h}
window.poSave=e=>{e.preventDefault();if(!canAct('poNew'))return toast('مش مسموح');
 const s=store(),f=new FormData(e.target),items=[];
 s.items.forEach(i=>{const q=+(f.get('q_'+i.id)||0),p=+(f.get('p_'+i.id)||0);
  if(q>0)items.push({item:i.id,name:i.name,qty:q,price:p})});
 if(!items.length)return warn('اكتب كمية لصنف واحد على الأقل','الأصناف');
 const o={id:nid(s,'purchases'),no:'',supplier:+f.get('supplier')||0,date:String(f.get('date')||TODAY()),
  items,status:'ordered',dateRecv:'',notes:String(f.get('notes')||'').trim(),
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 o.no=String(o.id);s.purchases.push(o);save(s);go('po-'+o.id);toast('اتحفظ أمر الشراء')};
function VPo(id){const s=store(),o=(s.purchases||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>أمر الشراء مش موجود. <a href="#" onclick="go(\'materials\');return false">رجوع</a></p>';
 const c=s.cfg;
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>';
 h+='<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
  +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div></div></div>'
  +'<div class=inv-line><div>أمر شراء رقم : <b>'+esc(o.no)+'</b></div><div>التاريخ : '+fdate(o.date)+'</div>'
  +(o.status==='received'?'<div>تاريخ الاستلام : '+fdate(o.dateRecv)+'</div>':'')+'</div>'
  +'<div class=inv-pt><div>المورد : <b>'+esc(supName(s,o.supplier)||'—')+'</b></div><div>الحالة : <b>'+(o.status==='received'?'مستلم':(o.status==='cancelled'?'ملغي':'مفتوح'))+'</b></div></div>'
 +(o.status==='cancelled'?'<div class=inv-line><div>سبب الإلغاء : '+esc(o.cancelReason||'')+' ('+fdate(o.cancelAt)+')</div></div>':'')
  +'<table class=inv-tbl><tr><th style="width:46%">الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>'
  +(o.items||[]).map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+num(i.qty)+'</td><td>'+num(i.price)+'</td><td>'+num((+i.qty||0)*(+i.price||0))+'</td></tr>').join('')
  +'<tr><td colspan=3><b>الإجمالي</b></td><td><b>'+num(poTotal(o))+' ج</b></td></tr></table>'
  +(o.notes?'<div class=inv-line><div>ملاحظات : '+esc(o.notes)+'</div></div>':'')
  +'<div class=inv-sign><span>المشتريات</span><span>المخزن</span></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
  +(o.status==='ordered'&&canAct('poRecv')?'<button class="add sm" onclick="poReceive('+o.id+')">📥 استلام يدخل المخزن</button> ':'')
  +(o.status==='received'?'<span class=hint>✅ اتستلم واتضاف للمخزن واتسجل مصروف '+num(poTotal(o))+' ج</span> '
  +(o.status==='received'&&canAct('poRecv')?'<button class="add sm grey" onclick="poCancel('+o.id+')">↩ إلغاء الاستلام</button> ':'')
  :(o.status==='cancelled'?'<span class=hint>↩ اتلغى الاستلام واتعكس المصروف</span> ':''))
  +'<button class="add sm grey" onclick="go(\'materials\')">رجوع</button></div>';
 return h}
window.poReceive=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poRecv'))return toast('مش مسموح');
 if(o.status==='received')return toast('اتستلم قبل كده');
 if(!(await ask('الأصناف هتتضاف لرصيد المخزن.','تأكيد الاستلام؟','استلم')))return;
 (o.items||[]).forEach(i=>{s.moves.push({id:nid(s,'moves'),item:+i.item,type:'in',qty:+i.qty||0,date:TODAY(),at:NOWT(),
  note:'استلام أمر شراء '+o.no+(supName(s,o.supplier)?' — '+supName(s,o.supplier):''),by:(curUser()||{}).name||''});
  const it=item(s,i.item);if(it&&+i.price>0)it.buy=+i.price});
 o.status='received';o.dateRecv=TODAY();
 expSet(s,'po',o.id,poTotal(o),'مشتريات — أمر شراء '+o.no+(supName(s,o.supplier)?' — '+supName(s,o.supplier):''));
 save(s);render();toast('اتستلم واتضاف للمخزن واتسجل مصروف')};

function VIssueForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'materials\');return false">← المشتريات</a></div>';
 const deps=s.departments||[];
 if(!deps.length)return h+'<div class=panel><p class=hint>لازم تضيف قسم الأول من الإعدادات.</p></div>';
 const items=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 h+='<form class=fcard onsubmit="issueSave(event)"><h3>صرف من المخزن لقسم</h3>'
  +'<label>القسم<select name=dept>'+deps.map(d=>'<option value="'+d.id+'">'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<h4 class=ogroup>الأصناف — اكتب الكمية المصروفة</h4>';
 h+=items.length?'<div class=pogrid>'+items.map(i=>'<label class=porow><span>'+esc(i.name)+' <small class=hint>رصيد '+num(stockQty(s,i.id))+'</small></span>'
   +'<input type=number name=q_'+i.id+' min=0 step=1 value=0 inputmode=numeric></label>').join('')+'</div>'
  :'<p class=hint>مفيش أصناف في المخزن.</p>';
 h+='<label>ملاحظات<textarea name=notes rows=2></textarea></label>'
  +'<div class=fbtns><button class=add>صرف</button><button class="add grey" type=button onclick="go(\'materials\')">رجوع</button></div></form>';
 return h}
window.issueSave=async e=>{e.preventDefault();if(!canAct('issueDept'))return toast('مش مسموح');
 const s=store(),f=new FormData(e.target),dept=+f.get('dept')||0,lines=[];
 s.items.forEach(i=>{const q=+(f.get('q_'+i.id)||0);if(q>0)lines.push({item:i.id,qty:q})});
 if(!lines.length)return warn('اكتب كمية لصنف واحد على الأقل','الأصناف');
 const short=lines.filter(l=>stockQty(s,l.item)<l.qty);
 if(short.length){const names=short.map(l=>(item(s,l.item)||{}).name).join('، ');
  if(!(await ask('الرصيد أقل من الكمية المطلوبة في: '+names+'. تحب تصرف برضه؟','الرصيد قليل','صرف برضه')))return}
 const dep=(s.departments||[]).find(d=>d.id===dept);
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
  +'<div class=card><small>حاضر النهاردة</small><b>'+here+'</b></div>'
  +'<div class=card><small>غياب النهاردة</small><b class="'+((emps.length-here)?'over':'')+'">'+Math.max(0,emps.length-here)+'</b></div></div>';
 h+='<div class=sec><h3>حضور النهاردة ('+fdate(t)+')</h3>';
 h+=emps.length?'<table class=ptbl><tr><th>الموظف</th><th>الوظيفة</th><th>الحضور</th><th>الانصراف</th><th></th></tr>'
  +emps.map(x=>{const a=attOf(s,x.id,t);
   return '<tr><td><b>'+esc(x.name)+'</b></td><td><small>'+esc(x.job||'—')+'</small></td><td>'+esc(a?(a.in||'—'):'—')+'</td><td>'+esc(a?(a.out||'—'):'—')+'</td>'
   +'<td>'+(canAct('attMark')?(a?'<button class="add sm grey" onclick="attOut('+x.id+')">انصراف</button>':'<button class="add sm" onclick="attIn('+x.id+')">حاضر</button>'):'')+'</td></tr>'}).join('')+'</table>'
  :'<p class=hint>مفيش موظفين — ضيف موظف.</p>';
 h+='</div>';
 h+='<div class=sec><h3>كل الموظفين ('+emps.length+')</h3>';
 h+=emps.length?emps.map(x=>'<div class=invrow><span class=no>'+esc(x.name)+'</span><span class=m><b>'+esc(x.job||'')+'</b><br><small>'+esc(x.dept?deptName(s,x.dept):'')+' · مرتب '+num(x.salary)+'</small></span>'
   +'<button class="add sm" onclick="go(\'emp-'+x.id+'\')">ملف</button></div>').join(''):'<p class=hint>مفيش موظفين.</p>';
 h+='</div>';
 return h}
window.attIn=id=>{const s=store(),t=TODAY();if(attOf(s,id,t))return;
 s.att.push({id:nid(s,'att'),emp:+id,date:t,in:NOWT(),out:'',status:'present',by:(curUser()||{}).name||''});save(s);render();toast('اتسجل الحضور')};
window.attOut=id=>{const s=store(),t=TODAY(),a=attOf(s,id,t);if(!a)return;
 a.out=NOWT();save(s);render();toast('اتسجل الانصراف')};

function VEmpForm(){const s=store();
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>';
 h+='<form class=fcard onsubmit="empSave(event)"><h3>موظف جديد</h3>'
  +'<label>الاسم<input name=name required></label>'
  +'<label>الوظيفة<input name=job placeholder="مثال: ممرض / محاسب"></label>'
  +'<label>القسم<select name=dept><option value=0>—</option>'+(s.departments||[]).map(d=>'<option value="'+d.id+'">'+esc(d.name)+'</option>').join('')+'</select></label>'
  +'<label>التليفون<input name=phone dir=ltr inputmode=tel></label>'
  +'<div class=inl><label class=fl>المرتب الأساسي<input name=salary type=number min=0 step=1 inputmode=numeric></label>'
  +'<label class=fl>بدلات<input name=allow type=number min=0 step=1 inputmode=numeric value=0></label></div>'
  +'<label>تاريخ التعيين<input name=hired type=date value="'+TODAY()+'"></label>'
  +'<div class=fbtns><button class=add>حفظ</button><button class="add grey" type=button onclick="go(\'hr\')">رجوع</button></div></form>';
 return h}
window.empSave=e=>{e.preventDefault();if(!canAct('empEdit'))return toast('مش مسموح');
 const s=store(),f=Object.fromEntries(new FormData(e.target)),name=String(f.name||'').trim();if(!name)return warn('اكتب اسم الموظف','الاسم');
 s.employees.push({id:nid(s,'employees'),name,job:String(f.job||'').trim(),dept:+f.dept||0,phone:String(f.phone||'').trim(),
  salary:+f.salary||0,allow:+f.allow||0,hired:String(f.hired||TODAY()),active:true,
  by:(curUser()||{}).name||''});save(s);go('hr');toast('اتضاف الموظف')};

function VEmp(id){const s=store(),x=empObj(s,id);
 if(!x)return '<p class=hint>الموظف مش موجود. <a href="#" onclick="go(\'hr\');return false">رجوع</a></p>';
 const t=TODAY(),m=MONTH(),days=attInMonth(s,x.id,m);
 const hist=(s.att||[]).filter(a=>+a.emp===+x.id).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,30);
 let h='<div class=crumb><a href="#" onclick="go(\'hr\');return false">← الموظفين</a></div>'
  +'<div class=panel><h3>👤 '+esc(x.name)+'</h3>'
  +'<p class=hint>'+esc([x.job,x.dept?deptName(s,x.dept):'',x.phone].filter(Boolean).join(' · '))+'</p>'
  +'<div class=cards><div class=card><small>المرتب الأساسي</small><b>'+num(x.salary)+'</b></div>'
  +'<div class=card><small>بدلات</small><b>'+num(x.allow)+'</b></div>'
  +'<div class=card><small>حضور '+monName(m)+'</small><b>'+days+' يوم</b></div></div>'
  +'<p class=hint>اتعين في '+fdate(x.hired)+'</p>'
  +'<div class=fbtns><button class="add sm grey" onclick="go(\'payroll\')">مسير المرتبات</button>'
  +'<button class="add sm grey" onclick="go(\'hr\')">رجوع</button></div></div>';
 h+='<div class=sec><h3>الحضور والانصراف ('+hist.length+')</h3>';
 h+=hist.length?'<table class=ptbl><tr><th>التاريخ</th><th>حضور</th><th>انصراف</th></tr>'
  +hist.map(a=>'<tr><td>'+fdate(a.date)+'</td><td>'+esc(a.in||'—')+'</td><td>'+esc(a.out||'—')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>مفيش حضور مسجل.</p>';
 h+='</div>';
 return h}

/* ---------- المرتبات ---------- */
function VPayroll(){const s=store(),m=payMonth;
 const pay=(s.payrolls||[]).slice().sort((a,b)=>String(b.month).localeCompare(String(a.month)));
 const cur=pay.find(p=>p.month===m);
 let h='<div class=mtop><h3>💰 المرتبات</h3>'
  +(canAct('payrollRun')?'<button class=add onclick="payrollMake()">➕ مسير الشهر</button>':'')+'</div>';
 h+='<div class=filters><label style="display:flex;gap:8px;align-items:center">الشهر <input type=month value="'+esc(m)+'" onchange="paySetMonth(this.value)" style="max-width:170px"></label></div>';
 if(cur){
  const tot=cur.rows.reduce((t,r)=>t+(+r.net||0),0);
  h+='<div class=cards><div class=card><small>عدد الموظفين</small><b>'+cur.rows.length+'</b></div>'
   +'<div class=card><small>إجمالي المرتبات</small><b>'+num(tot)+'</b></div></div>';
  h+='<div class=sec><h3>مسير '+monName(m)+'</h3><table class=ptbl><tr><th>الموظف</th><th>الأساسي</th><th>بدلات</th><th>إضافي</th><th>خصم</th><th>الصافي</th></tr>'
   +cur.rows.map(r=>'<tr><td><b>'+esc(r.name)+'</b></td><td>'+num(r.base)+'</td><td>'+num(r.allow)+'</td>'
    +'<td>'+(canAct('payrollRun')?'<input type=number value="'+(+r.extra||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'extra\',this.value)">':num(r.extra))+'</td>'
    +'<td>'+(canAct('payrollRun')?'<input type=number value="'+(+r.ded||0)+'" min=0 step=1 style="max-width:90px" onchange="payRow('+cur.id+','+r.emp+',\'ded\',this.value)">':num(r.ded))+'</td>'
    +'<td><b>'+num(r.net)+'</b></td></tr>').join('')
   +'<tr><td colspan=5><b>الإجمالي</b></td><td><b>'+num(tot)+' ج</b></td></tr></table>'
   +'<div class=fbtns><button class="add sm" onclick="go(\'pay-'+cur.id+'\')">🖨 مسير للطباعة</button></div></div>';
 }else h+='<p class=hint>مفيش مسير لشهر '+monName(m)+' — اضغط «مسير الشهر».</p>';
 h+='<div class=sec><h3>المسيرات السابقة ('+pay.length+')</h3>';
 h+=pay.length?pay.map(p=>'<div class=invrow><span class=no>'+esc(monName(p.month))+'</span><span class=m><b>'+num(p.rows.reduce((t,r)=>t+(+r.net||0),0))+' ج</b><br><small>'+p.rows.length+' موظف</small></span>'
   +'<button class="add sm" onclick="go(\'pay-'+p.id+'\')">عرض</button></div>').join(''):'<p class=hint>مفيش مسيرات.</p>';
 h+='</div>';
 return h}
window.paySetMonth=v=>{payMonth=v||MONTH();render()};
window.payrollMake=async()=>{const s=store();if(!canAct('payrollRun'))return toast('مش مسموح');
 const m=payMonth||MONTH();
 if((s.payrolls||[]).some(p=>p.month===m))return warn('فيه مسير للشهر ده بالفعل','موجود');
 const emps=(s.employees||[]).filter(e=>e.active!==false);
 if(!emps.length)return warn('مفيش موظفين','الموظفين');
 const rows=emps.map(e=>({emp:e.id,name:e.name,base:+e.salary||0,allow:+e.allow||0,extra:0,ded:0,net:r2((+e.salary||0)+(+e.allow||0))}));
 const p={id:nid(s,'payrolls'),month:m,date:TODAY(),rows,by:(curUser()||{}).name||''};
 s.payrolls.push(p);
 expSet(s,'payroll',p.id,rows.reduce((t,r)=>t+(+r.net||0),0),'مرتبات '+monName(m));
 save(s);render();toast('اتعمل مسير '+monName(m)+' واتسجل مصروف')};
window.payRow=(pid,emp,k,v)=>{const s=store(),p=(s.payrolls||[]).find(x=>x.id===pid);if(!p)return;
 const r=p.rows.find(x=>+x.emp===+emp);if(!r)return;
 r[k]=+v||0;r.net=r2((+r.base||0)+(+r.allow||0)+(+r.extra||0)-(+r.ded||0));
 expSet(s,'payroll',pid,p.rows.reduce((t,x)=>t+(+x.net||0),0),'مرتبات '+monName(p.month));
 save(s);render()};
function VPaySheet(id){const s=store(),p=(s.payrolls||[]).find(x=>x.id===id);
 if(!p)return '<p class=hint>المسير مش موجود.</p>';
 const c=s.cfg,tot=p.rows.reduce((t,r)=>t+(+r.net||0),0);
 return '<div class=crumb><a href="#" onclick="go(\'payroll\');return false">← المرتبات</a></div>'
 +'<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
 +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div></div></div>'
 +'<div class=inv-line><div>مسير مرتبات شهر : <b>'+esc(monName(p.month))+'</b></div><div>التاريخ : '+fdate(p.date)+'</div></div>'
 +'<table class="inv-tbl paysheet"><tr><th style="width:30%">الموظف</th><th>أساسي</th><th>بدل</th><th>إضافي</th><th>خصم</th><th>صافي</th><th style="width:13%">توقيع</th></tr>'
 +p.rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+num(r.base)+'</td><td>'+num(r.allow)+'</td><td>'+num(r.extra)+'</td><td>'+num(r.ded)+'</td><td><b>'+num(r.net)+'</b></td><td></td></tr>').join('')
 +'<tr><td><b>الإجمالي</b></td><td colspan=4></td><td><b>'+num(tot)+' ج</b></td><td></td></tr></table>'
 +'<div class=inv-sign><span>المحاسب</span><span>المدير</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +'<button class="add sm grey" onclick="go(\'payroll\')">رجوع</button></div>'}

/* ===== المرحلة الرابعة: مصاريف أوتوماتيك، نسخة احتياطية، تقارير المخزن والموردين ===== */
const BKAT='nahhas.backup.at';
const bkLast=()=>+(localStorage.getItem(BKAT)||0);
const expAuto=(s,kind,ref)=>(s.expenses||[]).find(e=>e.src===kind&&+e.ref===+ref);
function expSet(s,kind,ref,amt,text,date){
 const ex=expAuto(s,kind,ref);
 if(ex){ex.amt=r2(+amt||0);ex.t=text;if(date)ex.date=date;return ex}
 const e={id:nid(s,'expenses'),date:date||TODAY(),at:NOWT(),t:text,amt:r2(+amt||0),src:kind,ref:+ref,
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.expenses.push(e);return e}

/* ---------- نسخة احتياطية ---------- */
window.backupNow=()=>{
 const s=store(),u=localStorage.getItem('nahhas.users')||'';
 let users=null;try{users=u?JSON.parse(u):null}catch(e){}
 const payload={app:'el-nahas-hmis',ver:APP_VER,at:new Date().toISOString(),data:s,users};
 const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
 const d=new Date(),pad=n=>String(n).padStart(2,'0');
 const name='nahhas-backup-'+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'-'+pad(d.getHours())+pad(d.getMinutes())+'.json';
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();
 setTimeout(()=>{try{URL.revokeObjectURL(a.href);a.remove()}catch(e){}},2500);
 localStorage.setItem(BKAT,String(Date.now()));
 toast('اتنزلت النسخة: '+name);render()};
window.backupRestore=async ev=>{
 const f=ev.target&&ev.target.files&&ev.target.files[0];if(!f)return;
 let p=null;try{p=JSON.parse(await f.text())}catch(e){}
 if(!p||!p.data||!Array.isArray(p.data.patients))return warn('الملف ده مش نسخة من البرنامج','النسخة');
 const d=p.data,cnt=(d.patients||[]).length+' مريض · '+(d.invoices||[]).length+' فاتورة · '+(d.items||[]).length+' صنف';
 const ok=await ask('النسخة دي فيها '+cnt+' (نسخة '+String(p.ver||'؟')+' بتاريخ '+String(p.at||'').slice(0,10)+'). كل البيانات اللي على الجهاز دلوقتي هتتبدل بالنسخة دي.','رجّع النسخة؟','رجّع النسخة');
 if(!ok)return;
 localStorage.setItem('nahhas.v1',JSON.stringify(d));
 if(p.users&&Array.isArray(p.users.users))localStorage.setItem('nahhas.users',JSON.stringify(p.users));
 localStorage.setItem(BKAT,String(Date.now()));
 save(store());toast('اترجعت النسخة ✅');render()};
function VBkup(){const at=bkLast();
 const when=at?(fdate(new Date(at).toISOString().slice(0,10))+' · '+new Date(at).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'})):'لسه معملتش نسخة';
 return '<h3>💾 نسخة احتياطية</h3><div class=panel>'
 +'<p class=hint>نزّل نسخة كل يوم أو كل أسبوع واحفظها على فلاشة أو ابعتها لنفسك. النسخة فيها كل حاجة: المرضى والفواتير والمخزون والمشتريات والموظفين والمرتبات والمستخدمين.</p>'
 +'<p class=hint>آخر نسخة: <b>'+when+'</b></p>'
 +'<div class=fbtns"><button class="add" onclick="backupNow()">⬇ نزّل نسخة</button>'
 +'<label class="add grey" style="cursor:pointer;display:inline-block">⬆ رجّع من نسخة<input type=file accept=".json,application/json" onchange="backupRestore(event)" style="display:none"></label></div>'
 +'<p class=hint>«رجّع من نسخة» بيبدّل كل البيانات الحالية — خد نسخة الأول لو مش متأكد.</p></div>'}
function VTodayBackup(){const at=bkLast();
 if(at&&Date.now()-at<7*864e5)return '';
 const s=store();
 if(!(s.patients||[]).length&&!(s.invoices||[]).length)return '';
 return '<div class=panel style="border-color:#B7791F;background:rgba(183,121,31,.08)">'
 +'<b>⚠ مفيش نسخة احتياطية حديثة</b>'
 +'<p class=hint>'+(at?'آخر نسخة كانت '+fdate(new Date(at).toISOString().slice(0,10)):'لسه معملتش نسخة من بياناتك')+' — نزّل نسخة عشان بياناتك متضيعش لو الجهاز باظ.</p>'
 +'<button class="add sm" onclick="go(\'settings\')">افتح الإعدادات واعمل نسخة</button></div>'}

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
  :'<p class=hint>مفيش صرف أقسام الشهر ده.</p>';
 h+='</div>';
 return h}
function supBal(s,id){
 const recv=(s.purchases||[]).filter(p=>+p.supplier===+id&&p.status==='received').reduce((t,p)=>t+poTotal(p),0);
 const paid=(s.expenses||[]).filter(e=>e.src==='supplierPay'&&+e.ref===+id).reduce((t,e)=>t+(+e.amt||0),0);
 return {recv:r2(recv),paid:r2(paid),due:r2(recv-paid)}}
function VRepSup(s){
 const sups=s.suppliers||[];
 let h='<div class=sec><h3>🚚 أرصدة الموردين</h3>';
 if(!sups.length)return h+'<p class=hint>مفيش موردين.</p></div>';
 h+='<table class=ptbl><tr><th>المورد</th><th>مشتريات مستلمة</th><th>مسدد</th><th>الباقي</th><th></th></tr>'
  +sups.map(x=>{const b=supBal(s,x.id);
   return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+num(b.recv)+'</td><td>'+num(b.paid)+'</td>'
   +'<td'+(b.due>0?' class=over':'')+'><b>'+num(b.due)+'</b></td>'
   +'<td>'+(b.due>0&&canAct('expense')?'<button class="add sm" onclick="supPayAsk('+x.id+')">سداد</button>':'')+'</td></tr>'}).join('')
  +'</table>';
 h+='<p class=hint>الباقي = قيمة أوامر الشراء المستلمة ناقص اللي اتصرف للمورد من هنا. السداد بيتسجل مصروف في يومية الخزنة.</p></div>';
 return h}
window.supPayAsk=async id=>{const s=store(),x=(s.suppliers||[]).find(y=>y.id===id);if(!x)return;
 const b=supBal(s,id);
 const v=await prompt2('المبلغ المسدد لـ '+x.name+' (الباقي '+num(b.due)+' ج)','');
 if(v===null)return;
 const amt=+String(v).replace(/[^0-9.]/g,'');
 if(!(amt>0))return warn('اكتب مبلغ صح','السداد');
 const e={id:nid(s,'expenses'),date:TODAY(),at:NOWT(),t:'سداد لمورد — '+x.name,amt:r2(amt),src:'supplierPay',ref:id,
  by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.expenses.push(e);save(s);render();toast('اتسجل السداد')};

/* ===== المرحلة الخامسة (أ): إلغاء استلام، نتائج الفحوصات، تقارير، بحث سريع ===== */
const ordStatusTxt=o=>o&&o.status==='ready'?'النتيجة جاهزة':(o&&o.status==='done'?'تم التنفيذ':'مطلوب');

/* 1) إلغاء استلام أمر شراء (قيد عكسي) */
window.poCancel=async id=>{const s=store(),o=(s.purchases||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('poRecv'))return toast('مش مسموح');
 if(o.status!=='received')return warn('الأمر ده مش مستلم أصلاً','مش هينفع');
 const short=(o.items||[]).filter(i=>stockQty(s,i.item)<(+i.qty||0));
 if(short.length)return warn('مينفعش نلغي: الرصيد مش كفاية في '+short.map(i=>i.name+' (المتاح '+num(stockQty(s,i.item))+')').join('، ')+' — غالباً اتصرف بعد الاستلام.','مش هينفع');
 const v=await prompt2('سبب إلغاء الاستلام (مطلوب)','');
 if(v===null)return;
 const reason=String(v).trim();
 if(!reason)return warn('لازم تكتب السبب','السبب');
 (o.items||[]).forEach(i=>{s.moves.push({id:nid(s,'moves'),item:+i.item,type:'out',qty:+i.qty||0,date:TODAY(),at:NOWT(),
  note:'إلغاء استلام أمر شراء '+o.no+' — '+reason,by:(curUser()||{}).name||''})});
 const ex=expAuto(s,'po',o.id);
 if(ex)s.expenses=s.expenses.filter(e=>e.id!==ex.id);
 o.status='cancelled';o.cancelReason=reason;o.cancelAt=TODAY();
 save(s);render();toast('اتلغى الاستلام ورجع المخزون والمصروف اتعكس')};

/* 2) نتائج التحاليل والأشعة */
window.orderResultSave=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('orderAdd'))return toast('مش مسموح');
 const tas=[...document.querySelectorAll('textarea[data-ri]')];
 tas.forEach(t=>{const i=+t.getAttribute('data-ri');if(o.items[i])o.items[i].result=t.value.trim()});
 const notes=document.querySelector('#ordresnote');
 if(notes)o.resultNote=notes.value.trim();
 save(s);render();toast('اتحفظت النتائج')};
window.orderReady=async id=>{const s=store(),o=(s.orders||[]).find(x=>x.id===id);if(!o)return;
 if(!canAct('orderAdd'))return toast('مش مسموح');
 const missing=(o.items||[]).filter(i=>!String(i.result||'').trim());
 if(missing.length)return warn('لسه فيه فحوصات من غير نتيجة: '+missing.map(i=>i.name).join('، '),'النتائج');
 o.status='ready';o.items.forEach(i=>i.done=true);save(s);render();toast('النتيجة جاهزة')};
function VOrderResult(id){const s=store(),o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب مش موجود.</p>';
 const p=pat(s,o.patient),c=s.cfg;
 const rows=(o.items||[]).map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+(String(i.result||'').trim()?esc(i.result):'—')+'</td></tr>').join('');
 return '<div class=crumb><a href="#" onclick="go(\'order-'+o.id+'\');return false">← الطلب</a></div>'
 +'<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
 +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div></div></div>'
 +'<div class=inv-line><div>نتيجة '+ordKindTxt(o)+' رقم : <b>'+esc(o.no)+'</b></div><div>التاريخ : '+fdate(o.date)+'</div></div>'
 +'<div class=inv-pt><div>المريض : <b>'+esc(p?p.name:'—')+'</b></div>'+(p?'<div>ملف : <b>'+esc(p.no)+'</b></div>':'')
 +(p&&p.phone?'<div dir=ltr>'+esc(p.phone)+'</div>':'')+'</div>'
 +'<table class=inv-tbl><tr><th style="width:38%">الفحص</th><th>النتيجة</th></tr>'+rows+'</table>'
 +(o.resultNote?'<div class=inv-line><div>ملاحظات : '+esc(o.resultNote)+'</div></div>':'')
 +'<div class=inv-sign><span>المعمل / الأشعة</span><span>الدكتور</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +'<button class="add sm grey" onclick="go(\'order-'+o.id+'\')">رجوع</button></div>'}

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
  const ks=Object.keys(obj);if(!ks.length)return '<p class=hint>مفيش بيانات الشهر ده.</p>';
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
 if(!p)return '<p class=hint>المريض مش موجود.</p>';
 const rows=patTimeline(s,id);
 let h='<div class=crumb><a href="#" onclick="go(\'patient-'+p.id+'\');return false">← ملف المريض</a></div>';
 h+='<div class=panel><h3>📋 حركة المريض — '+esc(p.name)+'</h3><p class=hint>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</p>';
 h+=rows.length?'<table class=ptbl><tr><th>التاريخ</th><th>الوقت</th><th>النوع</th><th>التفاصيل</th><th></th></tr>'
  +rows.map(r=>'<tr><td>'+fdate(r.d)+'</td><td>'+esc(r.t||'—')+'</td><td>'+r.k+'</td><td><small>'+esc(r.x)+'</small></td>'
   +'<td>'+(r.go?'<button class="add sm" onclick="go(\''+r.go+'\')">عرض</button>':'')+'</td></tr>').join('')+'</table>'
  :'<p class=hint>مفيش حركة مسجلة.</p>';
 h+='<div class=fbtns noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button>'
  +'<button class="add sm grey" onclick="go(\'patient-'+p.id+'\')">رجوع</button></div></div>';
 return h}

/* 5) بحث سريع عن مريض من الهيدر */
window.hqSet=v=>{const box=document.getElementById('hqr');if(!box)return;
 const q=String(v||'').trim().toLowerCase();
 if(q.length<2){box.innerHTML='';box.classList.remove('on');return}
 const s=store();
 const hits=(s.patients||[]).filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,7);
 box.innerHTML=hits.length?hits.map(x=>'<div class=hqrow onclick="hqPick('+x.id+')"><b>'+esc(x.name)+'</b> <small dir=ltr>'+esc(x.phone||'')+'</small> <small class=hint>ملف '+esc(x.no)+'</small></div>').join('')
  :'<div class=hqrow><small>مفيش مريض بالاسم أو الرقم ده</small></div>';
 box.classList.add('on')};
window.hqPick=id=>{const i=document.getElementById('hq');if(i)i.value='';
 const b=document.getElementById('hqr');if(b){b.innerHTML='';b.classList.remove('on')}
 go('patient-'+id)};

/* ===== المرحلة الخامسة (ب): الشركات والتأمين ===== */
const payerObj=(s,id)=>(s.payers||[]).find(x=>x.id===+id);
const payerKindTxt=k=>k==='ins'?'تأمين':'شركة';
function applyPayer(s,v){
 const p=pat(s,v.patient),pid=+((v.payerId)||(p&&p.payerId)||0);
 if(!pid){v.payerId=0;v.payer='cash';v.payerName='';v.cover=0;v.compShare=0;return v}
 const py=payerObj(s,pid);if(!py){v.payerId=0;v.compShare=0;return v}
 v.payerId=pid;v.payer=py.kind||'company';v.payerName=py.name;
 const c=(p&&p.cover!=null&&p.cover!=='')?+p.cover:(+py.cover||0);
 v.cover=Math.max(0,Math.min(100,c));
 v.compShare=r2(invTotal(v)*v.cover/100);
 return v}
const compDue=(s,pid)=>{
 const inv=(s.invoices||[]).filter(v=>+v.payerId===+pid).reduce((t,v)=>t+(+v.compShare||0),0);
 const paid=(s.compPays||[]).filter(x=>+x.payer===+pid).reduce((t,x)=>t+(+x.amt||0),0);
 return {inv:r2(inv),paid:r2(paid),due:r2(inv-paid)}};
const compPaySum=(s,date,month)=>{
 return (s.compPays||[]).filter(x=>month?String(x.date).slice(0,7)===month:x.date===date).reduce((t,x)=>t+(+x.amt||0),0)};

function VInsurance(){const s=store(),list=s.payers||[];
 let h='<div class=mtop><h3>🏢 الشركات والتأمين</h3>'
  +(canAct('payerEdit')?'<button class=add onclick="payerAddAsk()">➕ جهة جديدة</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>جهات</small><b>'+list.length+'</b></div>'
  +'<div class=card><small>إجمالي مستحق عليهم</small><b>'+num(list.reduce((t,x)=>t+compDue(s,x.id).due,0))+'</b></div></div>';
 h+='<div class=sec><h3>الجهات</h3>';
 h+=list.length?'<table class=ptbl><tr><th>الجهة</th><th>النوع</th><th>نسبة التحمل</th><th>مستحق</th><th></th></tr>'
  +list.map(x=>{const d=compDue(s,x.id);
   return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+payerKindTxt(x.kind)+'</td><td>'+num(x.cover)+'%</td>'
   +'<td'+(d.due>0?' class=over':'')+'><b>'+num(d.due)+'</b></td>'
   +'<td><button class="add sm" onclick="go(\'stmt-'+x.id+'\')">كشف حساب</button></td></tr>'}).join('')+'</table>'
  :'<p class=hint>مفيش جهات — ضيف شركة أو تأمين.</p>';
 h+='</div>';
 h+='<div class=sec><h3>تحصيلات الشهر</h3>';
 const m=MONTH();
 const cps=(s.compPays||[]).filter(x=>String(x.date).slice(0,7)===m).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 h+='<p class=hint>إجمالي تحصيل الشركات والتأمين في '+mname(m)+': <b>'+num(compPaySum(s,null,m))+' ج</b></p>';
 h+=cps.length?'<table class=ptbl><tr><th>التاريخ</th><th>الجهة</th><th>المبلغ</th></tr>'
  +cps.map(x=>'<tr><td>'+fdate(x.date)+'</td><td>'+esc((payerObj(s,x.payer)||{}).name||'—')+'</td><td>'+num(x.amt)+'</td></tr>').join('')+'</table>':'';
 h+='</div>';
 return h}
window.payerAddAsk=async()=>{if(!canAct('payerEdit'))return toast('مش مسموح');
 const name=await prompt2('اسم الشركة أو جهة التأمين','');if(name===null)return;
 const nm=String(name).trim();if(!nm)return warn('اكتب الاسم','الاسم');
 const cover=await prompt2('نسبة تحمل الجهة من الفاتورة (مثال: 80)','80');
 if(cover===null)return;
 const cv=Math.max(0,Math.min(100,+String(cover).replace(/[^0-9.]/g,'')||0));
 const s=store();
 s.payers.push({id:nid(s,'payers'),name:nm,kind:/تأمين/.test(nm)?'ins':'company',cover:cv,phone:''});
 save(s);render();toast('اتضافت الجهة')};
window.payerDel=async id=>{const s=store();
 if((s.invoices||[]).some(v=>+v.payerId===id))return warn('فيه فواتير على الجهة دي — مينفعش تتشال','مش هينفع');
 if(!(await ask('الجهة هتتشال من القائمة.','حذف الجهة؟','احذف')))return;
 s.payers=s.payers.filter(x=>x.id!==id);save(s);render()};
window.payerCover=async(id,val)=>{const s=store(),x=payerObj(s,id);if(!x)return;
 const v=Math.max(0,Math.min(100,+val||0));if(v===+x.cover)return;
 x.cover=v;save(s);render();toast('اتحدثت النسبة')};
window.payerPayAsk=async id=>{const s=store(),x=payerObj(s,id);if(!x)return;
 const d=compDue(s,id);
 const v=await prompt2('المبلغ المحصل من '+x.name+' (المستحق '+num(d.due)+' ج)','');
 if(v===null)return;
 const amt=+String(v).replace(/[^0-9.]/g,'');
 if(!(amt>0))return warn('اكتب مبلغ صح','التحصيل');
 s.compPays.push({id:nid(s,'compPays'),payer:id,amt:r2(amt),date:TODAY(),at:NOWT(),
  by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);render();toast('اتسجل التحصيل')};
function VStmt(id){const s=store(),x=payerObj(s,id);
 if(!x)return '<p class=hint>الجهة مش موجودة. <a href="#" onclick="go(\'insurance\');return false">رجوع</a></p>';
 const c=s.cfg,d=compDue(s,id);
 const invs=(s.invoices||[]).filter(v=>+v.payerId===id).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const pays=(s.compPays||[]).filter(p=>+p.payer===id).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 let h='<div class=crumb><a href="#" onclick="go(\'insurance\');return false">← الشركات والتأمين</a></div>';
 h+='<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
 +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div></div></div>'
 +'<div class=inv-line><div>كشف حساب : <b>'+esc(x.name)+'</b></div><div>التاريخ : '+fdate(TODAY())+'</div></div>'
 +'<div class=inv-pt><div>النوع : <b>'+payerKindTxt(x.kind)+'</b></div><div>نسبة التحمل : <b>'+num(x.cover)+'%</b></div></div>'
 +'<table class="inv-tbl stmt"><tr><th>التاريخ</th><th>فاتورة</th><th>المريض</th><th>الإجمالي</th><th>تحمل الجهة</th></tr>'
 +(invs.length?invs.map(v=>{const p=pat(s,v.patient);return '<tr><td>'+fdate(v.date)+'</td><td>'+esc(v.no)+'</td><td>'+esc(p?p.name:'—')+'</td><td>'+num(invTotal(v))+'</td><td>'+num(v.compShare)+'</td></tr>'}).join(''):'<tr><td colspan=5>مفيش فواتير</td></tr>')
 +'<tr><td colspan=4><b>إجمالي المستحق</b></td><td><b>'+num(d.inv)+' ج</b></td></tr></table>'
 +'<table class="inv-tbl stmt"><tr><th>التاريخ</th><th>تحصيل</th></tr>'
 +(pays.length?pays.map(p=>'<tr><td>'+fdate(p.date)+'</td><td>'+num(p.amt)+'</td></tr>').join(''):'<tr><td colspan=2>مفيش تحصيلات</td></tr>')
 +'<tr><td><b>إجمالي المحصل</b></td><td><b>'+num(d.paid)+' ج</b></td></tr>'
 +'<tr><td><b>الباقي</b></td><td><b>'+num(d.due)+' ج</b></td></tr></table>'
 +'<div class=inv-sign><span>الحسابات</span><span>الجهة</span></div></div>';
 h+='<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +(d.due>0&&canAct('payerEdit')?'<button class="add sm" onclick="payerPayAsk('+x.id+')">💰 تسجيل تحصيل</button> ':'')
 +'<button class="add sm grey" onclick="go(\'insurance\')">رجوع</button></div>';
 return h}
function VPatientPayer(s,p){
 if(!(s.payers||[]).length)return '';
 const cur=+((p.payerId)||0),py=payerObj(s,cur);
 return '<div class=sec><h3>🏢 جهة الدفع</h3><div class=panel>'
 +'<label>الجهة<select onchange="patPayerSet('+p.id+',this.value)"><option value=0 '+(cur?'':'selected')+'>نقدي (المريض)</option>'
 +(s.payers||[]).map(x=>'<option value="'+x.id+'" '+(cur===x.id?'selected':'')+'>'+esc(x.name)+' — '+payerKindTxt(x.kind)+'</option>').join('')+'</select></label>'
 +(cur?'<label>نسبة تحمل الجهة % (المريض بيدفع الباقي)<input type=number min=0 max=100 value="'+(p.cover!=null&&p.cover!==''?p.cover:(py?py.cover:0))+'" onchange="patCoverSet('+p.id+',this.value)"></label>':'')
 +'<p class=hint>لو المريض على شركة أو تأمين، الفواتير الجديدة بتتحسب عليه بنسبة التحمل أوتوماتيك.</p></div></div>'}
window.patPayerSet=(pid,v)=>{const s=store(),p=pat(s,pid);if(!p)return;
 p.payerId=+v||0;
 if(!p.payerId){p.cover=''}else{const py=payerObj(s,p.payerId);if(py&&(p.cover==null||p.cover===''))p.cover=py.cover}
 save(s);render()};
window.patCoverSet=(pid,v)=>{const s=store(),p=pat(s,pid);if(!p)return;
 p.cover=Math.max(0,Math.min(100,+v||0));save(s);render()};

/* ===== التوجيه ===== */
const TABS={today:'الرئيسية',patients:'المرضى',queue:'العيادات',inpatient:'الداخلي',er:'الطوارئ',or:'العمليات',orders:'الطلبات',materials:'المشتريات',insurance:'الشركات',hr:'الموظفين',payroll:'المرتبات',invoices:'الفواتير',stock:'المخزون',reports:'التقارير',settings:'الإعدادات'};
let route='today',lastRoute=null;
function pageOf(r){if(!r)return 'today';
 if(r==='user-new'||r.startsWith('user-'))return 'settings';
 if(r==='today')return 'today';
 if(r==='patients'||r==='patient-new'||r.startsWith('patient-'))return 'patients';
 if(r==='queue'||r.startsWith('appt-'))return 'queue';
 if(r==='inpatient'||r==='adm-new'||r.startsWith('adm-'))return 'inpatient';
 if(r==='er'||r==='er-new'||r.startsWith('er-'))return 'er';
 if(r==='or'||r==='or-new'||r.startsWith('or-'))return 'or';
 if(r==='orders'||r==='order-new'||r.startsWith('order-'))return 'orders';
 if(r==='materials'||r==='po-new'||r.startsWith('po-')||r==='issue-new')return 'materials';
 if(r==='insurance'||r.startsWith('stmt-'))return 'insurance';
 if(r.startsWith('res-'))return 'orders';
 if(r.startsWith('tl-'))return 'patients';
 if(r==='hr'||r==='emp-new'||r.startsWith('emp-'))return 'hr';
 if(r==='payroll'||r.startsWith('pay-'))return 'payroll';
 if(r==='invoices'||r==='inv-new'||r.startsWith('inv-'))return 'invoices';
 if(r==='stock'||r==='item-new'||r.startsWith('item-')||r==='dispense')return 'stock';
 if(r==='reports'||r.startsWith('rep-')||r.startsWith('close-'))return 'reports';
 return 'settings'}
function homePage(){const p=PAGE_DEF.find(([k])=>canPage(k));return p?p[0]:'today'}
function go(r){if(!canPage(pageOf(r))){toast('مش مسموح لك بالصفحة دي');r=homePage()}route=r;render();window.scrollTo(0,0)}
function render(){applyUI();
 const u=curUser();if(!u)return;
 const nav=document.getElementById('nav'),hb=document.querySelector('.hbtns');
 if(hb)hb.innerHTML='<span class=hsearch><input id=hq placeholder="🔍 بحث مريض" autocomplete=off oninput="hqSet(this.value)"><div id=hqr class=hqres></div></span>'
  +'<span class=who>👤 '+esc(u.name||u.u)+' <small>v'+APP_VER+'</small></span><button class=bell onclick="logout()" title="خروج / تبديل مستخدم">⏏</button>';
 if(!canPage(pageOf(route)))route=homePage();
 nav.innerHTML=Object.entries(TABS).filter(([k])=>canPage(k)).map(([k,v])=>'<button class="'+(pageOf(route)===k?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 const onb=nav.querySelector('button.on');if(onb&&nav.scrollWidth>nav.clientWidth+4){try{onb.scrollIntoView({inline:'center',block:'nearest'})}catch(e){}}
 const V={today:VToday,patients:VPatients,queue:VQueue,inpatient:VInpatient,er:VER,or:VOR,orders:VOrders,materials:VMaterials,insurance:VInsurance,hr:VHr,payroll:VPayroll,invoices:VInvoices,stock:VStock,reports:VReports,settings:VSettings};
 let h;
 if(route==='user-new')h=VUser('new');
 else if(route.startsWith('user-'))h=VUser(decodeURIComponent(route.slice(5)));
 else if(route==='patient-new')h=VPatient(0);
 else if(route.startsWith('patient-'))h=VPatient(+route.slice(8));
 else if(route==='inv-new')h=VInvNew();
 else if(route.startsWith('inv-'))h=VInv(+route.slice(4));
 else if(route==='item-new')h=VItem(0);
 else if(route.startsWith('item-'))h=VItem(+route.slice(5));
 else if(route==='dispense')h=VDispense();
 else if(route.startsWith('close-'))h=VClose(+route.slice(6));
 else if(route==='rep-month')h=VRepMonth();
 else if(route==='adm-new')h=VAdmForm();
 else if(route.startsWith('adm-'))h=VAdm(+route.slice(4));
 else if(route==='er-new')h=VErForm();
 else if(route.startsWith('er-'))h=VErCase(+route.slice(3));
 else if(route==='or-new')h=VOrForm();
 else if(route.startsWith('or-'))h=VOr(+route.slice(3));
 else if(route==='order-new')h=VOrderForm();
 else if(route.startsWith('order-'))h=VOrder(+route.slice(6));
 else if(route==='po-new')h=VPoForm();
 else if(route.startsWith('po-'))h=VPo(+route.slice(3));
 else if(route==='issue-new')h=VIssueForm();
 else if(route.startsWith('stmt-'))h=VStmt(+route.slice(5));
 else if(route==='emp-new')h=VEmpForm();
 else if(route.startsWith('emp-'))h=VEmp(+route.slice(4));
 else if(route.startsWith('pay-'))h=VPaySheet(+route.slice(4));
 else if(route.startsWith('res-'))h=VOrderResult(+route.slice(4));
 else if(route.startsWith('tl-'))h=VTimeline(+route.slice(3));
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
 const coll=(s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)+invToday.filter(isCash).reduce((x,v)=>x+(+v.paid||0),0)+compPaySum(s,t);
 const credit=invToday.reduce((x,v)=>x+(+v.compShare||0),0);
 const exp=(s.expenses||[]).filter(e=>e.date===t).reduce((x,e)=>x+(+e.amt||0),0);
 const dues=s.invoices.reduce((x,v)=>x+invDue(s,v),0);
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=wlcm>🏥 أهلاً '+esc(u.name||u.u)+' <small>· '+fdate(t)+'</small></div>';
 h+=VTodayBackup();
 h+='<div class=cards>'
  +'<div class=card><small>مرضى النهاردة</small><b>'+todays.length+'</b></div>'
  +'<div class=card><small>في الانتظار</small><b>'+waiting.length+'</b></div>'
  +'<div class=card><small>فواتير النهاردة</small><b>'+num(sales)+'</b><small class=hint>'+invToday.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل النهاردة</small><b>'+num(coll)+'</b></div>'
  +'<div class=card><small>مصاريف النهاردة</small><b class="'+(exp?'over':'')+'">'+num(exp)+'</b></div>'
  +'<div class=card><small>صافي الدرج</small><b>'+num(coll-exp)+'</b></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(dues)+'</b></div>'
  +'<div class=card><small>على الحساب (شركات/تأمين) النهاردة</small><b>'+num(credit)+'</b></div></div>';
 h+=VTodayInpatient(s);
 h+='<div class=quick>'
  +(canAct('patientEdit')?'<button class="add qbtn2" onclick="go(\'patient-new\')">👤 مريض جديد</button>':'')
  +'<button class="add qbtn2" onclick="go(\'queue\')">📋 حجز في عيادة</button>'
  +(canAct('invNew')?'<button class="add qbtn2" onclick="go(\'inv-new\')">🧾 فاتورة جديدة</button>':'')
  +(canAct('stockEdit')?'<button class="add qbtn2 grey" onclick="go(\'dispense\')">💊 صرف دواء</button>':'')+'</div>';
 /* طابور العيادات النهاردة */
 const clinics=(s.clinics||[]).filter(c=>todays.some(a=>+a.clinic===c.id));
 h+='<div class=sec><h3>📋 طابور العيادات النهاردة</h3>';
 h+=clinics.length?clinics.map(c=>{const w=waitingList(s,c.id),cl=calledList(s,c.id);
  return '<div class=qclinic><div class=qch><b>'+esc(c.name)+'</b><span class=hint>'+w.length+' منتظر · '+cl.length+' بينادي</span></div>'
   +(cl.length?'<div class=qcalled>🔔 بينادي: <b>'+esc(pat(s,cl[0].patient)?pat(s,cl[0].patient).name:'')+'</b> <small>#'+esc(cl[0].no)+'</small></div>':'')
   +(w.length?'<div class=qwait>'+w.slice(0,6).map(a=>'<span class=qpill>#'+esc(a.no)+' '+esc(pat(s,a.patient)?pat(s,a.patient).name:'')+'</span>').join('')+(w.length>6?'<span class=qpill>+'+(w.length-6)+'</span>':'')+'</div>':'<p class=hint>مفيش حد مستني</p>')
   +'<button class="add sm" onclick="go(\'queue\')">افتح الطابور</button></div>'}).join('')
  :'<p class=hint>مفيش حجوزات النهاردة. اضغط «حجز في عيادة».</p>';
 h+='</div>';
 if(low.length)h+='<div class=sec><h3>⚠ أصناف قربت تخلص</h3>'+low.slice(0,8).map(i=>'<div class=invrow><span class=no>'+esc(i.name)+'</span><span class=m><small>الحد الأدنى '+num(i.min)+' '+esc(i.unit||'')+'</small></span><b class=over>'+num(stockQty(s,i.id))+'</b><button class="add sm" onclick="go(\'item-'+i.id+'\')">عرض</button></div>').join('')+'</div>';
 return h}

/* ===== المرضى ===== */
let patQ='',patGov='',patMarkaz='';
function VPatients(){const s=store();
 const q=patQ.trim().toLowerCase();
 let list=s.patients.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 if(patGov)list=list.filter(p=>p.gov===patGov);
 if(patMarkaz)list=list.filter(p=>p.markaz===patMarkaz);
 if(q)list=list.filter(p=>[p.name,p.phone,p.nid,p.no].some(x=>String(x||'').toLowerCase().includes(q)));
 const centers=patGov?((s.govs.find(g=>g.name===patGov)||{}).centers||[]):[];
 let h='<div class=mtop><h3>👥 المرضى ('+s.patients.length+')</h3>'
  +(canAct('patientEdit')?'<button class=add onclick="go(\'patient-new\')">➕ مريض جديد</button>':'')+'</div>';
 h+='<div class=filters><input placeholder="🔍 بحث بالاسم أو التليفون أو الرقم القومي أو رقم الملف" value="'+esc(patQ)+'" oninput="patSearch(this.value)">'
  +'<select onchange="patSetGov(this.value)"><option value="">كل المحافظات</option>'+s.govs.map(g=>'<option value="'+esc(g.name)+'" '+(patGov===g.name?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select>'
  +(patGov?'<select onchange="patSetMarkaz(this.value)"><option value="">كل المراكز</option>'+centers.map(c=>'<option value="'+esc(c)+'" '+(patMarkaz===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select>':'')+'</div>';
 if(!list.length)h+='<p class=hint>'+(s.patients.length?'مفيش نتايج للبحث ده.':'لسه مفيش مرضى مسجلين — اضغط «مريض جديد».')+'</p>';
 else h+='<table class=ptbl><tr><th>رقم الملف</th><th>الاسم</th><th>التليفون</th><th>السن</th><th>المنطقة</th><th>عليه</th><th></th></tr>'
  +list.slice(0,300).map(p=>{const bal=patBalance(s,p.id);
   return '<tr><td>'+esc(p.no)+'</td><td><b>'+esc(p.name)+'</b>'+(p.sex==='أنثى'?' <small class=hint>أنثى</small>':'')+'</td>'
   +'<td dir=ltr>'+esc(p.phone||'')+'</td><td>'+(age(p.birth)||'')+'</td><td><small>'+esc(locTxt(p))+'</small></td>'
   +'<td'+(bal>0?' class=over':'')+'>'+(bal?num(bal):'—')+'</td>'
   +'<td><button class="add sm" onclick="go(\'patient-'+p.id+'\')">الملف</button></td></tr>'}).join('')+'</table>'
  +(list.length>300?'<p class=hint>بيظهر أول 300 — استخدم البحث.</p>':'');
 return h}
window.patSearch=v=>{patQ=v;const s=store();render();
 const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.patSetGov=v=>{patGov=v;patMarkaz='';render()};
window.patSetMarkaz=v=>{patMarkaz=v;render()};

/* مريض جديد / ملف المريض */
let pDraft=null;
function VPatient(id){const s=store();const isNew=!id;
 const p=isNew?null:pat(s,id);
 if(!isNew&&!p)return '<p class=hint>المريض مش موجود. <a href="#" onclick="go(\'patients\');return false">رجوع</a></p>';
 if(isNew&&(!pDraft||pDraft.id!==0))pDraft={id:0,name:'',phone:'',nid:'',sex:'ذكر',birth:'',gov:'المنوفية',markaz:'الشهداء',addr:'',notes:''};
 const d=isNew?pDraft:Object.assign({},p);
 const centers=((s.govs.find(g=>g.name===d.gov)||{}).centers||[]);
 let h='<div class=crumb><a href="#" onclick="go(\'patients\');return false">← المرضى</a></div>';
 if(!isNew){
  const bal=patBalance(s,p.id),invs=patInvs(s,p.id),appts=patAppts(s,p.id),moves=(s.moves||[]).filter(m=>m.patient===p.id);
  h+='<div class=phead><div class=pav>'+esc(String(p.name||'?').trim().charAt(0))+'</div><div class=pinfo>'
   +'<h2>'+esc(p.name)+'</h2>'
   +'<div class=pmata><span>📁 ملف <b>'+esc(p.no)+'</b></span>'+(p.phone?'<span dir=ltr>📞 '+esc(p.phone)+'</span>':'')
   +(p.sex?'<span>'+esc(p.sex)+'</span>':'')+(age(p.birth)?'<span>'+age(p.birth)+' سنة</span>':'')
   +(locTxt(p)?'<span>📍 '+esc(locTxt(p))+'</span>':'')+(bal>0?'<span class=over>عليه <b>'+num(bal)+'</b> ج</span>':'')+'</div></div></div>';
  h+='<div class=quick>'
   +'<button class="add" onclick="bookFor('+p.id+')">📋 حجز في عيادة</button>'
   +(canAct('invNew')?'<button class="add" onclick="newInvFor('+p.id+')">🧾 فاتورة جديدة</button>':'')
   +(canAct('stockEdit')?'<button class="add grey" onclick="go(\'dispense\')">💊 صرف دواء</button>':'')
   +'<button class="add grey" onclick="go(\'tl-'+p.id+'\')">📋 حركة المريض</button>'
   +'<button class="add sm grey" onclick="window.print()">🖨 طباعة الملف</button></div>';
  h+='<div class=sec><h3>🩺 الزيارات والمواعيد ('+appts.length+')</h3>'
   +(appts.length?appts.slice(0,20).map(a=>'<div class=invrow><span class=no>'+fdate(a.date)+'</span><span class=m><b>'+esc(clinicName(s,a.clinic))+'</b>'
     +(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'<br><small>'+esc(a.time||'')+' · '+esc(stName(a.status))+'</small></span>'
     +'<button class="add sm grey" onclick="go(\'queue\')">الطابور</button></div>').join(''):'<p class=hint>مفيش زيارات.</p>')+'</div>';
  h+='<div class=sec><h3>🧾 الفواتير ('+invs.length+')</h3>'
   +(invs.length?invs.slice(0,20).map(v=>{const due=invDue(s,v);
     return '<div class=invrow><span class=no>'+esc(v.no)+'</span><span class=m><b>'+num(invTotal(v))+' ج</b><br><small>'+fdate(v.date)+' · '+esc(v.by||'')+'</small></span>'
     +'<span class="tag '+(due<=0?'':'off')+'">'+(due<=0?'مدفوعة':'عليه '+num(due))+'</span>'
     +'<button class="add sm" onclick="go(\'inv-'+v.id+'\')">عرض</button></div>'}).join(''):'<p class=hint>مفيش فواتير.</p>')+'</div>';
  if(moves.length)h+='<div class=sec><h3>💊 صرف دواء ('+moves.length+')</h3>'
   +moves.slice(-15).reverse().map(m=>'<div class=invrow><span class=no>'+fdate(m.date)+'</span><span class=m><b>'+esc((item(s,m.item)||{}).name||'')+'</b><br><small>'+esc(m.note||'')+'</small></span><b>'+num(m.qty)+'</b></div>').join('')+'</div>';
  h+=VPatientPayer(s,p);
 h+=patAdmSections(s,p);
 h+='<div class=sec><h3>✏ تعديل البيانات</h3>';
 }
 h+='<form class=fcard onsubmit="patSave(event,'+(isNew?0:p.id)+')"><h3>'+(isNew?'👤 مريض جديد':'تعديل بيانات '+esc(p.name))+'</h3>'
  +'<label>الاسم بالكامل<input name=name value="'+esc(d.name||'')+'" required autofocus></label>'
  +'<label>التليفون<input name=phone value="'+esc(d.phone||'')+'" inputmode=tel dir=ltr></label>'
  +'<label>الرقم القومي (اختياري)<input name=nid value="'+esc(d.nid||'')+'" inputmode=numeric dir=ltr maxlength=14></label>'
  +'<label>النوع<select name=sex><option '+(d.sex!=='أنثى'?'selected':'')+'>ذكر</option><option '+(d.sex==='أنثى'?'selected':'')+'>أنثى</option></select></label>'
  +'<label>تاريخ الميلاد<input name=birth type=date value="'+esc(d.birth||'')+'"></label>'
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
window.patSave=(ev,id)=>{ev.preventDefault();if(!canAct('patientEdit'))return toast('مش مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return warn('اكتب اسم المريض','الاسم');
 let markaz=String(f.markaz||'').trim();
 if(markaz==='__new')markaz=String(f.newmark||'').trim();
 if(markaz){const g=s.govs.find(x=>x.name===f.gov);if(g&&!g.centers.includes(markaz))g.centers.push(markaz)}
 const nidv=String(f.nid||'').replace(/\D/g,'');
 let p=id?pat(s,id):null;
 if(!p){p={id:nid(s,'patients'),no:'',created:TODAY(),createdAt:Date.now(),by:(curUser()||{}).u||''};
  p.no=String(+s.cfg.fileno||1);s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p)}
 p.name=name;p.phone=String(f.phone||'').trim();p.nid=nidv;p.sex=f.sex||'ذكر';p.birth=f.birth||'';
 p.gov=f.gov||'';p.markaz=markaz;p.addr=String(f.addr||'').trim();p.notes=String(f.notes||'').trim();
 save(s);toast(id?'اتحفظت البيانات ✅':'اتسجل المريض — ملف '+p.no);pDraft=null;go('patient-'+p.id)};
window.bookFor=pid=>{bookPid=+pid;bookMode=true;go('queue')};
window.newInvFor=pid=>{invDraft=null;invPid=+pid;go('inv-new')};

/* ===== العيادات والطابور ===== */
let qClinic=null, bookPid=null, bookMode=false, bookQ='', bookTime='', bookDoc='', bookNote='';
function VQueue(){const s=store();
 if(!qClinic||!s.clinics.some(c=>c.id===+qClinic))qClinic=(s.clinics[0]||{}).id||0;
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
 h+='<div class=sec><h3>📋 حجز في '+esc(clinicName(s,cl)||'عيادة')+'</h3>';
 if(p){
  h+='<form class=fcard onsubmit="bookSave(event)"><p class=selp>👤 <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class="x" onclick="bookPid=null;render()">✕</button></p>'
   +'<label>الميعاد<input name=time type=time value="'+esc(bookTime||NOWT())+'"></label>'
   +'<label>الدكتور<select name=doctor><option value="">— اختياري —</option>'+s.doctors.filter(d=>!d.clinic||+d.clinic===cl).map(d=>'<option value="'+d.id+'" '+(+bookDoc===d.id?'selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></label>'
   +'<label>ملاحظة<input name=notes value="'+esc(bookNote)+'" placeholder="شكوى / سبب الزيارة"></label>'
   +'<div class=fbtns><button class=add>حجز في الطابور</button><button class="add grey" type=button onclick="bookPid=null;render()">إلغاء</button></div></form>';
 }else{
  const q=bookQ.trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no,x.nid].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون" value="'+esc(bookQ)+'" oninput="bookSearch(this.value)"></div>';
  if(q)h+=hits.length?hits.map(x=>'<div class=invrow onclick="pickBook('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختار</button></div>').join('')
   :'<p class=hint>مفيش مريض بالاسم ده. <button class="add sm" onclick="quickPatient()">➕ سجّله كمريض جديد</button></p>';
  else h+='<p class=hint>اكتب اسم المريض للبحث، أو سجّل مريض جديد من تبويب «المرضى».</p>';
 }
 h+='<div class=fbtns><button class="add grey" type=button onclick="bookClose()">إلغاء</button></div></div>';
 }
 /* الطابور */
 h+='<div class=sec><h3>🔔 بينادي ('+called.length+')</h3>'
  +(called.length?called.map(a=>{const pp=pat(s,a.patient);
   return '<div class="qrow called"><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b><br><small>'+esc(a.time||'')+(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'</small></span>'
   +'<button class="add sm" onclick="apptDone('+a.id+')">✅ تم الكشف</button><button class="x" onclick="apptCancel('+a.id+')">✕</button></div>'}).join('')
  :'<p class=hint>مفيش حد بينادي دلوقتي.</p>')+'</div>';
 h+='<div class=sec><h3>⏳ مستنيين ('+waiting.length+')</h3>'
  +(waiting.length?'<button class="add qnext" onclick="callNext()">🔔 استدعاء اللي بعده</button>'
   +waiting.map((a,i)=>{const pp=pat(s,a.patient);
    return '<div class=qrow><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b>'
    +(a.notes?'<br><small>'+esc(a.notes)+'</small>':'')+'<br><small>'+esc(a.time||'')+(a.doctor?' · '+esc(docName(s,a.doctor)):'')+'</small></span>'
    +'<button class="add sm" onclick="apptCall('+a.id+')">استدعاء</button>'
    +'<button class="add sm grey" onclick="go(\'patient-'+a.patient+'\')">الملف</button>'
    +'<button class="x" onclick="apptCancel('+a.id+')">✕</button></div>'}).join('')
   :'<p class=hint>مفيش حد مستني.</p>')+'</div>';
 if(done.length)h+='<div class=sec><h3>✅ تم الكشف ('+done.length+')</h3>'
  +done.map(a=>{const pp=pat(s,a.patient);return '<div class="qrow done"><span class=qno>#'+esc(a.no)+'</span><span class=m><b>'+esc(pp?pp.name:'')+'</b><br><small>'+esc(a.time||'')+'</small></span>'
   +(canAct('invNew')?'<button class="add sm" onclick="newInvFor('+a.patient+')">فاتورة</button>':'')+'</div>'}).join('')+'</div>';
 if(canc.length)h+='<p class=hint>ملغي النهاردة: '+canc.length+'</p>';
 return h}
window.qSet=id=>{qClinic=+id;bookPid=null;bookQ='';render()};
window.bookNew=()=>{bookMode=true;bookPid=null;bookQ='';render()};
window.bookClose=()=>{bookMode=false;bookPid=null;bookQ='';render()};
window.bookSearch=v=>{bookQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
window.pickBook=id=>{bookMode=true;bookPid=+id;bookQ='';render()};
window.quickPatient=async()=>{const nm=await prompt2('اسم المريض الجديد');if(!nm)return;
 const ph=await prompt2('تليفون المريض (اختياري)');
 const s=store();const p={id:nid(s,'patients'),no:String(+s.cfg.fileno||1),name:String(nm).trim(),phone:String(ph||'').trim(),
  nid:'',sex:'ذكر',birth:'',gov:'المنوفية',markaz:'الشهداء',addr:'',notes:'',created:TODAY(),createdAt:Date.now(),by:(curUser()||{}).u||''};
 s.cfg.fileno=(+s.cfg.fileno||1)+1;s.patients.push(p);save(s);bookPid=p.id;bookMode=true;toast('اتسجل المريض — ملف '+p.no);render()};
window.bookSave=ev=>{ev.preventDefault();if(!bookPid)return;
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const cl=+qClinic,date=TODAY();
 const no=todayAppts(s,cl).reduce((mx,a)=>Math.max(mx,+a.no||0),0)+1;
 const a={id:nid(s,'appts'),no:String(no),patient:+bookPid,clinic:cl,doctor:+f.doctor||0,date,time:f.time||NOWT(),
  status:'waiting',notes:String(f.notes||'').trim(),by:(curUser()||{}).u||'',created:Date.now()};
 s.appts.push(a);save(s);bookPid=null;bookMode=false;bookTime='';bookNote='';bookDoc='';toast('اتحجز — رقم الدور '+a.no);render()};
window.apptCall=id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;
 s.appts.forEach(x=>{if(x.date===a.date&&+x.clinic===+a.clinic&&x.status==='called'&&x.id!==a.id)x.status='done'});
 a.status='called';a.calledAt=NOWT();save(s);render()};
window.callNext=()=>{const s=store(),cl=+qClinic,w=waitingList(s,cl);if(!w.length)return toast('مفيش حد مستني');
 apptCall(w[0].id)};
window.apptDone=id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;a.status='done';a.doneAt=NOWT();save(s);render()};
window.apptCancel=async id=>{const s=store(),a=s.appts.find(x=>x.id===id);if(!a)return;
 if(!(await ask('الحجز هيتم إلغاؤه.','إلغاء الحجز؟','الغي')))return;
 a.status='cancelled';a.cancelledAt=NOWT();save(s);render()};

/* ===== الفواتير ===== */
let invMonth=TODAY().slice(0,7), invQ='', invSt='', invDraft=null, invPid=null;
function VInvoices(){const s=store();
 const q=invQ.trim().toLowerCase();
 let list=s.invoices.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 if(invMonth)list=list.filter(v=>mkey(v.date)===invMonth);
 if(q)list=list.filter(v=>{const p=pat(s,v.patient);return String(v.no||'').includes(q)||(p&&String(p.name||'').toLowerCase().includes(q))});
 if(invSt==='due')list=list.filter(v=>invDue(s,v)>0);
 if(invSt==='paid')list=list.filter(v=>invDue(s,v)<=0);
 const tot=list.reduce((t,v)=>t+invTotal(v),0),due=list.reduce((t,v)=>t+invDue(s,v),0);
 let h='<div class=mtop><h3>🧾 الفواتير</h3>'+(canAct('invNew')?'<button class=add onclick="invDraft=null;invPid=null;go(\'inv-new\')">➕ فاتورة جديدة</button>':'')+'</div>';
 h+='<div class=filters><input placeholder="🔍 رقم الفاتورة أو اسم المريض" value="'+esc(invQ)+'" oninput="invSearch(this.value)">'
  +'<select onchange="invSetMonth(this.value)">'+monthOpts(s,invMonth)+'</select>'
  +'<select onchange="invSetSt(this.value)"><option value="">الكل</option><option value="due" '+(invSt==='due'?'selected':'')+'>عليها باقي</option><option value="paid" '+(invSt==='paid'?'selected':'')+'>مدفوعة</option></select></div>';
 h+='<div class=cards><div class=card><small>عدد الفواتير</small><b>'+list.length+'</b></div>'
  +'<div class=card><small>الإجمالي</small><b>'+num(tot)+'</b></div>'
  +'<div class=card><small>الباقي على المرضى</small><b class="'+(due?'over':'')+'">'+num(due)+'</b></div></div>';
 if(!list.length)h+='<p class=hint>مفيش فواتير في الفترة دي.</p>';
 else h+='<table class=ptbl><tr><th>رقم</th><th>التاريخ</th><th>المريض</th><th>الإجمالي</th><th>المدفوع</th><th>الباقي</th><th></th></tr>'
  +list.slice(0,300).map(v=>{const p=pat(s,v.patient),due=invDue(s,v),paid=invPaid(s,v);
   return '<tr><td>'+esc(v.no)+'</td><td>'+fdate(v.date)+'</td><td><b>'+esc(p?p.name:'—')+'</b></td>'
   +'<td>'+num(invTotal(v))+'</td><td>'+num(paid)+'</td><td'+(due>0?' class=over':'')+'>'+(due>0?num(due):'—')+'</td>'
   +'<td><button class="add sm" onclick="go(\'inv-'+v.id+'\')">عرض</button></td></tr>'}).join('')+'</table>';
 return h}
function monthOpts(s,cur){const set=new Set(s.invoices.map(v=>mkey(v.date)));set.add(TODAY().slice(0,7));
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
 let h='<div class=crumb><a href="#" onclick="invDraft=null;invPid=null;go(\'invoices\');return false">← الفواتير</a></div>'
  +'<div class=wlcm>🧾 فاتورة جديدة <small>· رقم '+esc(+c.invno||1)+'</small></div>';
 /* اختيار المريض */
 if(!p){
  const q=(d.q||'').trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=sec><h3>👤 المريض</h3><div class=filters><input placeholder="🔍 ابحث باسم المريض أو التليفون" value="'+esc(d.q||'')+'" oninput="invPatSearch(this.value)"></div>';
  h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="invPick('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختار</button></div>').join('')
    :'<p class=hint>مفيش مريض بالاسم ده — سجّله من تبويب «المرضى» الأول.</p>')
   :'<p class=hint>اكتب اسم المريض، أو <button class="add sm grey" onclick="go(\'patient-new\')">➕ مريض جديد</button></p>';
  h+='</div>';
 }else{
  h+='<div class=sec><p class=selp>👤 <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+(p.phone?' · '+esc(p.phone):'')+'</small> <button type=button class="x" onclick="invDraft.patient=\'\';invDraft.q=\'\';render()">✕</button></p>'
   +'<div class=inl><label class=fl>التاريخ<input type=date value="'+esc(d.date)+'" onchange="invSet(\'date\',this.value)"></label>'
   +'<label class=fl>العيادة<select onchange="invSet(\'clinic\',this.value)"><option value="">—</option>'+s.clinics.map(cl=>'<option value="'+cl.id+'" '+(+d.clinic===cl.id?'selected':'')+'>'+esc(cl.name)+'</option>').join('')+'</select></label>'
   +'<label class=fl>جهة الدفع<select onchange="invSet(\'payer\',this.value)">'
   +Object.entries(PAYERS).map(([k,v])=>'<option value="'+k+'" '+(d.payer===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'
   +((d.payer&&d.payer!=='cash')?'<label class=fl>اسم '+(d.payer==='company'?'الشركة':'جهة التأمين')+'<input value="'+esc(d.payerName||'')+'" oninput="invSet(\'payerName\',this.value,0,1)" placeholder="مثال: شركة … / تأمين …"></label>':'')
   +'</div>';
  /* البنود */
  h+='<div class=sec><h3>💵 الخدمات</h3>';
  h+='<div class=srvbar>'+(s.services||[]).slice(0,12).map(sv=>'<button class=srv onclick="invAddService('+sv.id+')">'+esc(sv.name)+(sv.price?' · '+num(sv.price):'')+'</button>').join('')+'</div>';
  h+='<div id=lines>'+d.items.map((l,i)=>lineHtml(l,i)).join('')+'</div>'
   +'<button class="add grey sm" onclick="invAddLine()">＋ بند جديد</button></div>';
  h+='<div class=sec><label class=fl>خصم (جنيه)'+(canAct('discount')?'':' (مش مسموح)')+'<input type=number min=0 step=0.01 value="'+(+d.disc||0)+'" onchange="invSet(\'disc\',this.value,1)"'+(canAct('discount')?'':' disabled')+'></label>'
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
window.invSet=(k,v,n,txt)=>{if(!invDraft)return;invDraft[k]=(n&&!txt)?+v:v;render()};
window.invLine=(i,k,v,n)=>{if(!invDraft)return;invDraft.items[i][k]=n?+v:v;
 if(k==='name'){const sv=store().services.find(x=>x.name===v);if(sv&&!+invDraft.items[i].price)invDraft.items[i].price=sv.price}
 render()};
window.invDelLine=i=>{invDraft.items.splice(i,1);if(!invDraft.items.length)invDraft.items.push(newLine());render()};
window.invAddLine=()=>{invDraft.items.push(newLine());render()};
window.invAddService=id=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv||!invDraft)return;
 const ex=invDraft.items.find(l=>l.name===sv.name&&+l.price===+sv.price);
 if(ex)ex.qty=(+ex.qty||0)+1;
 else{const empty=invDraft.items.find(l=>!l.name);if(empty){empty.name=sv.name;empty.price=sv.price;empty.qty=1}else invDraft.items.push({name:sv.name,price:sv.price,qty:1})}
 render()};
window.invSave=()=>{const s=store(),d=invDraft;if(!d||!d.patient)return warn('اختار المريض الأول','المريض');
 const items=d.items.filter(l=>l.name&&+l.qty>0).map(l=>({name:String(l.name).trim(),price:+l.price||0,qty:+l.qty||1}));
 if(!items.length)return warn('ضيف خدمة واحدة على الأقل','الفاتورة');
 if(d.editing){const ex=s.invoices.find(x=>x.id===+d.editing);
  if(ex){ex.patient=+d.patient;ex.date=d.date||ex.date;ex.clinic=+d.clinic||0;ex.items=items;
   ex.disc=canAct('discount')?(+d.disc||0):ex.disc;ex.notes=String(d.notes||'').trim();
   ex.payer=d.payer||'cash';ex.payerName=String(d.payerName||'').trim();
   applyPayer(s,ex);
   if(d.paid!=='')ex.paid=Math.max(0,+d.paid||0);
   save(s);invDraft=null;invPid=null;go('inv-'+ex.id);toast('اتعدلت الفاتورة رقم '+ex.no);return}}
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+d.patient,date:d.date||TODAY(),clinic:+d.clinic||0,
  items,disc:canAct('discount')?(+d.disc||0):0,paid:Math.max(0,+d.paid||0),notes:String(d.notes||'').trim(),
  payer:d.payer||'cash',payerName:String(d.payerName||'').trim(),
  by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
 applyPayer(s,v);
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);save(s);invDraft=null;invPid=null;go('inv-'+v.id);toast('اتحفظت الفاتورة رقم '+v.no)};

/* عرض/طباعة الفاتورة */
function VInv(id){const s=store(),c=s.cfg,v=s.invoices.find(x=>x.id===id);
 if(!v)return '<p class=hint>الفاتورة مش موجودة. <a href="#" onclick="go(\'invoices\');return false">رجوع</a></p>';
 const p=pat(s,v.patient),due=invDue(s,v),paid=invPaid(s,v),sub=invSub(v);
 const pays=(s.pays||[]).filter(x=>x.invoice===v.id);
 return '<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div class=inv-en>EL NAHAS SPECIALIZED HOSPITAL</div>'
 +(c.address?'<div>'+esc(c.address)+'</div>':'')
 +'<div dir=ltr>'+esc([c.phone,c.landline].filter(Boolean).join(' — '))+'</div>'
 +((c.cr||c.tax)?'<div class=inv-cr>'+(c.cr?'س.ت <b dir=ltr>'+esc(c.cr)+'</b> ':'')+(c.tax?'· ب.ض <b dir=ltr>'+esc(c.tax)+'</b>':'')+'</div>':'')+'</div></div>'
 +'<div class=inv-line><div>فاتورة رقم : <b>'+esc(v.no)+'</b></div><div>التاريخ : '+fdate(v.date)+'</div>'
 +(v.clinic?'<div>'+esc(clinicName(s,v.clinic))+'</div>':'')+'</div>'
 +'<div class=inv-pt><div>المريض : <b>'+esc(p?p.name:'—')+'</b></div>'
 +(p&&p.no?'<div>ملف : <b>'+esc(p.no)+'</b></div>':'')
 +(p&&p.phone?'<div dir=ltr>'+esc(p.phone)+'</div>':'')
 +'<div>جهة الدفع : <b>'+esc(payerTxt(v))+'</b></div>'
 +(+v.compShare>0?'<div>تحمل الجهة : <b>'+num(v.compShare)+' ج</b> — على المريض : <b>'+num(invTotal(v)-v.compShare)+' ج</b></div>':'')+'</div>'
 +'<table class=inv-tbl><tr><th>م</th><th>البيان</th><th>العدد</th><th>السعر</th><th>الإجمالي</th></tr>'
 +v.items.map((it,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(it.name)+'</td><td>'+esc(it.qty)+'</td><td>'+num(it.price)+'</td><td>'+num((+it.price||0)*(+it.qty||0))+'</td></tr>').join('')+'</table>'
 +'<div class=inv-tot>'
 +((+v.disc||0)?'<div><span>الإجمالي</span><b>'+num(sub)+'</b></div><div><span>الخصم</span><b>'+num(v.disc)+'</b></div>':'')
 +'<div class=grand><span>الإجمالي</span><b>'+num(invTotal(v))+' جنيه</b></div>'
 +'<div><span>المدفوع</span><b>'+num(paid)+'</b></div>'
 +(due>0?'<div><span>الباقي</span><b>'+num(due)+'</b></div>':'')+'</div>'
 +'<div class=inv-words><b>المبلغ بالحروف :</b> '+esc(tafqeet(invTotal(v)))+'</div>'
 +(v.notes?'<div class=inv-note>'+esc(v.notes)+'</div>':'')
 +(c.footer?'<div class=inv-note style="text-align:center">'+esc(c.footer)+'</div>':'')
 +'<div class=inv-sign><span>الخزنة</span><span>المريض</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +(due>0&&canAct('collect')?'<button class="add sm" onclick="collect('+v.id+')">💵 تحصيل '+num(due)+'</button> ':'')
 +(canAct('invNew')?'<button class="add sm grey" onclick="invEdit('+v.id+')">✏ تعديل</button> ':'')
 +(canAct('delInv')?'<button class=x onclick="invDel('+v.id+')">حذف</button> ':'')
 +'<button class="add sm grey" onclick="go(\'invoices\')">رجوع</button> <span class=hint>'+(due<=0?'✅ مدفوعة':'⏳ باقي '+num(due))+'</span></div>'
 +(pays.length?'<div class="panel noprint"><h4>التحصيلات</h4>'+pays.map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><small>'+esc(x.by||'')+'</small></span><b>'+num(x.amt)+'</b></div>').join('')+'</div>':'')}
window.invEdit=id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 invDraft={patient:v.patient,date:v.date,clinic:v.clinic||'',items:v.items.map(i=>({name:i.name,price:i.price,qty:i.qty})),disc:v.disc||0,paid:'',notes:v.notes||'',editing:id};
 go('inv-new')};
window.collect=async id=>{const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 const due=invDue(s,v);
 const val=await prompt2('المبلغ المحصّل (الباقي '+num(due)+')',String(due));
 if(val===null)return;const amt=+val;
 if(!(amt>0))return warn('اكتب مبلغ صح','التحصيل');
 if(amt>due&&!(await ask('المبلغ أكبر من الباقي ('+num(due)+' ج). أسجله زي ما هو؟','تأكيد','سجّل')))return;
 s.pays.push({id:nid(s,'pays'),invoice:+id,amt:r2(amt),date:TODAY(),at:NOWT(),by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);toast('اتسجل التحصيل');render()};
window.invDel=async id=>{if(!canAct('delInv'))return toast('مش مسموح');
 const s=store(),v=s.invoices.find(x=>x.id===id);if(!v)return;
 if(!(await ask('الفاتورة رقم '+v.no+' هتتشال. التحصيلات المرتبطة بيها كمان.','حذف الفاتورة؟','احذف')))return;
 s.invoices=s.invoices.filter(x=>x.id!==id);s.pays=s.pays.filter(p=>p.invoice!==id);save(s);go('invoices');toast('اتحذفت')};

/* ===== المخزون والصيدلية ===== */
let stkQ='';
function VStock(){const s=store();
 const q=stkQ.trim().toLowerCase();
 let list=s.items.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'));
 if(q)list=list.filter(i=>String(i.name||'').toLowerCase().includes(q)||String(i.cat||'').toLowerCase().includes(q));
 const val=s.items.reduce((t,i)=>t+stockQty(s,i.id)*(+i.buy||0),0);
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=mtop><h3>💊 المخزون والصيدلية ('+s.items.length+')</h3>'
  +(canAct('stockEdit')?'<button class=add onclick="go(\'item-new\')">➕ صنف جديد</button>':'')+'</div>';
 h+='<div class=cards><div class=card><small>قيمة المخزون (بسعر الشراء)</small><b>'+num(val)+'</b></div>'
  +'<div class=card><small>أصناف</small><b>'+s.items.length+'</b></div>'
  +'<div class=card><small>قربت تخلص</small><b class="'+(low.length?'over':'')+'">'+low.length+'</b></div></div>';
 h+='<div class=quick>'+(canAct('stockEdit')?'<button class="add qbtn2" onclick="go(\'dispense\')">💊 صرف دواء لمريض</button>':'')+'</div>';
 h+='<div class=filters><input placeholder="🔍 بحث بالصنف" value="'+esc(stkQ)+'" oninput="stkSearch(this.value)"></div>';
 if(!list.length)h+='<p class=hint>'+(s.items.length?'مفيش نتايج.':'لسه مفيش أصناف — اضغط «صنف جديد».')+'</p>';
 else h+='<table class=ptbl><tr><th>الصنف</th><th>الرصيد</th><th>الوحدة</th><th>سعر البيع</th><th>الحد الأدنى</th><th></th></tr>'
  +list.slice(0,300).map(i=>{const qy=stockQty(s,i.id),lo=qy<=(+i.min||0);
   return '<tr><td><b>'+esc(i.name)+'</b>'+(i.cat?' <small class=hint>'+esc(i.cat)+'</small>':'')+'</td>'
   +'<td'+(lo?' class=over':'')+'><b>'+num(qy)+'</b></td><td>'+esc(i.unit||'')+'</td><td>'+num(i.sell)+'</td><td>'+num(i.min)+'</td>'
   +'<td><button class="add sm" onclick="go(\'item-'+i.id+'\')">عرض</button></td></tr>'}).join('')+'</table>';
 return h}
window.stkSearch=v=>{stkQ=v;render();const i=document.querySelector('.filters input');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}};

function VItem(id){const s=store();const isNew=!id;const it=isNew?null:item(s,id);
 if(!isNew&&!it)return '<p class=hint>الصنف مش موجود. <a href="#" onclick="go(\'stock\');return false">رجوع</a></p>';
 const qy=isNew?0:stockQty(s,it.id);
 const mv=isNew?[]:(s.moves||[]).filter(m=>m.item===it.id).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id-a.id);
 let h='<div class=crumb><a href="#" onclick="go(\'stock\');return false">← المخزون</a></div>'
 +'<form class=fcard onsubmit="itemSave(event,'+(isNew?0:it.id)+')"><h3>'+(isNew?'➕ صنف جديد':'💊 '+esc(it.name))+'</h3>'
 +'<label>اسم الصنف<input name=name value="'+esc(isNew?'':it.name)+'" required autofocus></label>'
 +'<label>الوحدة (علبة / شريط / أمبول)<input name=unit value="'+esc(isNew?'علبة':(it.unit||''))+'"></label>'
 +'<label>التصنيف (اختياري)<input name=cat value="'+esc(isNew?'':(it.cat||''))+'" placeholder="مضاد حيوي، مسكن…"></label>'
 +'<label>سعر الشراء<input name=buy type=number min=0 step=0.01 value="'+(isNew?'':(+it.buy||0))+'"></label>'
 +'<label>سعر البيع<input name=sell type=number min=0 step=0.01 value="'+(isNew?'':(+it.sell||0))+'"></label>'
 +'<label>الحد الأدنى (ينبهك لما يقل)<input name=min type=number min=0 step=1 value="'+(isNew?0:(+it.min||0))+'"></label>'
 +'<div class=fbtns><button class=add>حفظ الصنف</button><button class="add grey" type=button onclick="go(\'stock\')">رجوع</button></div></form>';
 if(!isNew){
  h+='<div class=sec><h3>📦 حركة المخزون — الرصيد الحالي <b>'+num(qy)+'</b> '+esc(it.unit||'')+'</h3>';
  if(canAct('stockEdit'))h+='<form class=inl onsubmit="moveSave(event,'+it.id+')">'
   +'<select name=type><option value=in>تسوية وارد (رصيد افتتاحي / تصحيح)</option><option value=out>تسوية منصرف (تلف / تصحيح)</option></select>'
   +'<input name=qty type=number min=0 step=1 placeholder="الكمية" required><input name=note placeholder="البيان (مورد، فاتورة شراء، تلف…)">'
   +'<button class=add>تسجيل الحركة</button></form>'
   +'<p class=hint>الشراء من مورد بيتسجل من شاشة «المشتريات» — هنا للتسويات والرصيد الافتتاحي بس.</p>';
  h+=mv.length?'<table class=ptbl><tr><th>التاريخ</th><th>النوع</th><th>الكمية</th><th>البيان</th><th>بواسطة</th></tr>'
   +mv.slice(0,60).map(m=>'<tr><td>'+fdate(m.date)+'</td><td>'+(m.type==='in'?'وارد':(m.patient?'صرف لمريض':'منصرف'))+'</td>'
   +'<td'+(m.type==='out'?' class=over':'')+'>'+(m.type==='out'?'-':'+')+num(m.qty)+'</td><td><small>'+esc(m.note||'')+'</small></td><td><small>'+esc(m.by||'')+'</small></td></tr>').join('')+'</table>'
   :'<p class=hint>مفيش حركات لسه.</p>';
  h+='</div>';
 }
 return h}
window.itemSave=(ev,id)=>{ev.preventDefault();if(!canAct('stockEdit'))return toast('مش مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return warn('اكتب اسم الصنف','الاسم');
 let it=id?item(s,id):null;
 if(!it){it={id:nid(s,'items'),name,unit:'',cat:'',buy:0,sell:0,min:0,created:TODAY()};s.items.push(it)}
 it.name=name;it.unit=String(f.unit||'').trim();it.cat=String(f.cat||'').trim();
 it.buy=+f.buy||0;it.sell=+f.sell||0;it.min=+f.min||0;
 save(s);toast('اتحفظ ✅');go('item-'+it.id)};
window.moveSave=(ev,id)=>{ev.preventDefault();if(!canAct('stockEdit'))return toast('مش مسموح');
 const f=Object.fromEntries(new FormData(ev.target)),s=store();
 const qty=+f.qty||0;if(!(qty>0))return warn('اكتب كمية صح','الكمية');
 s.moves.push({id:nid(s,'moves'),item:+id,type:f.type==='out'?'out':'in',qty,date:TODAY(),at:NOWT(),
  note:String(f.note||'').trim(),by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);toast('اتسجلت الحركة');render()};

/* صرف دواء لمريض + فاتورة */
let disPid=null,disQ='',disLines=[],disPaid='';
function VDispense(){const s=store();
 let h='<div class=crumb><a href="#" onclick="disPid=null;disLines=[];go(\'stock\');return false">← المخزون</a></div>'
  +'<div class=wlcm>💊 صرف دواء لمريض</div>';
 if(!disPid){
  const q=disQ.trim().toLowerCase();
  const hits=q?s.patients.filter(x=>[x.name,x.phone,x.no].some(y=>String(y||'').toLowerCase().includes(q))).slice(0,8):[];
  h+='<div class=filters><input placeholder="🔍 ابحث باسم المريض" value="'+esc(disQ)+'" oninput="disSearch(this.value)"></div>';
  h+=q?(hits.length?hits.map(x=>'<div class=invrow onclick="disPick('+x.id+')" style="cursor:pointer"><span class=no>'+esc(x.no)+'</span><span class=m><b>'+esc(x.name)+'</b><br><small dir=ltr>'+esc(x.phone||'')+'</small></span><button class="add sm">اختار</button></div>').join('')
   :'<p class=hint>مفيش مريض بالاسم ده.</p>'):'<p class=hint>اكتب اسم المريض.</p>';
  return h;
 }
 const p=pat(s,disPid);
 h+='<p class=selp>👤 <b>'+esc(p.name)+'</b> <small>ملف '+esc(p.no)+'</small> <button type=button class="x" onclick="disPid=null;render()">✕</button></p>';
 h+='<div class=sec><h3>➕ ضيف صنف</h3><form class=inl onsubmit="disAdd(event)">'
  +'<select name=item style="flex:3">'+s.items.map(i=>'<option value="'+i.id+'">'+esc(i.name)+' — رصيد '+num(stockQty(s,i.id))+'</option>').join('')+'</select>'
  +'<input name=qty type=number min=1 step=1 value=1 style="max-width:90px">'
  +'<input name=price type=number min=0 step=0.01 placeholder="السعر" style="max-width:110px">'
  +'<button class=add>＋</button></form></div>';
 const tot=disLines.reduce((t,l)=>t+l.qty*l.price,0);
 h+='<div class=sec><h3>🛒 اللي هيتصرف</h3>'
  +(disLines.length?'<table class=ptbl><tr><th>الصنف</th><th>العدد</th><th>السعر</th><th>الإجمالي</th><th></th></tr>'
   +disLines.map((l,i)=>'<tr><td>'+esc(l.name)+'</td><td>'+l.qty+'</td><td>'+num(l.price)+'</td><td>'+num(l.qty*l.price)+'</td><td><button class=x onclick="disDel('+i+')">✕</button></td></tr>').join('')+'</table>'
   +'<div class=invsum><div class=grand><span>الإجمالي</span><b>'+num(tot)+' جنيه</b></div></div>'
   +'<label class=fl>مدفوع حالاً<input type=number min=0 step=0.01 value="'+esc(disPaid)+'" oninput="disSetPaid(this.value)"></label>'
   +'<button class="add t13big" onclick="disSave()">💾 صرف + فاتورة</button>'
   :'<p class=hint>ضيف أصناف من فوق.</p>')+'</div>';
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
 const short=disLines.filter(l=>stockQty(s,l.item)<l.qty);
 if(short.length){const names=short.map(l=>l.name+' (المتاح '+num(stockQty(s,l.item))+')').join('، ');
  if(!(await ask('الرصيد مش كفاية في: '+names+'. تحب تصرف برضه؟','الرصيد قليل','صرف برضه')))return}
 const tot=disLines.reduce((t,l)=>t+l.qty*l.price,0);
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+disPid,date:TODAY(),clinic:0,
  items:disLines.map(l=>({name:l.name,price:l.price,qty:l.qty})),disc:0,
  paid:Math.max(0,+disPaid||0),notes:'صرف من الصيدلية',by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
 s.cfg.invno=(+s.cfg.invno||1)+1;s.invoices.push(v);
 for(const l of disLines)s.moves.push({id:nid(s,'moves'),item:l.item,type:'out',qty:l.qty,date:TODAY(),at:NOWT(),
  note:'صرف لمريض: '+(pat(s,disPid)||{}).name,patient:+disPid,invoice:v.id,by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);disPid=null;disLines=[];disPaid='';go('inv-'+v.id);toast('اتصرف — فاتورة '+v.no)};

/* ===== التقارير والخزنة ===== */
let repMonth=TODAY().slice(0,7);
const monthOf=d=>String(d).slice(0,7);
function VReports(){const s=store(),t=TODAY(),m=repMonth;
 const inM=d=>monthOf(d)===m;
 const invM=s.invoices.filter(v=>inM(v.date));
 const sales=invM.reduce((x,v)=>x+invTotal(v),0);
 const collM=(s.pays||[]).filter(p=>inM(p.date)).reduce((x,p)=>x+(+p.amt||0),0)+invM.reduce((x,v)=>x+(+v.paid||0),0)+compPaySum(s,null,m);
 const expM=(s.expenses||[]).filter(e=>inM(e.date)).reduce((x,e)=>x+(+e.amt||0),0);
 const invT=s.invoices.filter(v=>v.date===t),expT=(s.expenses||[]).filter(e=>e.date===t);
 const collT=(s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)+invT.filter(isCash).reduce((x,v)=>x+(+v.paid||0),0)+compPaySum(s,t);
 const creditT=invT.reduce((x,v)=>x+(+v.compShare||0),0);
 const expTSum=expT.reduce((x,e)=>x+(+e.amt||0),0);
 const dues=s.invoices.reduce((x,v)=>x+invDue(s,v),0);
 let h='<div class=mtop><h3>📊 التقارير</h3><select onchange="repSet(this.value)">'+monthOpts(s,m)+'</select></div>';
 h+='<div class=cards><div class=card><small>مبيعات '+mname(m)+'</small><b>'+num(sales)+'</b><small class=hint>'+invM.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل '+mname(m)+'</small><b>'+num(collM)+'</b></div>'
  +'<div class=card><small>مصاريف '+mname(m)+'</small><b class="'+(expM?'over':'')+'">'+num(expM)+'</b></div>'
  +'<div class=card><small>صافي '+mname(m)+'</small><b>'+num(collM-expM)+'</b></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(dues)+'</b></div></div>';
 h+='<div class=quick><button class="add qbtn2" onclick="go(\'rep-month\')">📅 تقرير الشهر</button>'
  +'<button class="add qbtn2 grey" onclick="window.print()">🖨 طباعة الصفحة</button></div>';
 /* خزنة اليوم */
 h+='<div class=sec><h3>💰 خزنة النهاردة — '+fdate(t)+'</h3>'
  +'<div class=cards><div class=card><small>فواتير النهاردة</small><b>'+num(invT.reduce((x,v)=>x+invTotal(v),0))+'</b><small class=hint>'+invT.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل النهاردة</small><b>'+num(collT)+'</b></div>'
  +'<div class=card><small>مصاريف النهاردة</small><b class="'+(expTSum?'over':'')+'">'+num(expTSum)+'</b></div>'
  +'<div class=card><small>صافي الدرج</small><b>'+num(collT-expTSum)+'</b></div>'
  +'<div class=card><small>على الحساب (شركات/تأمين)</small><b>'+num(creditT)+'</b></div></div>';
 if(canAct('expense'))h+='<form class=inl onsubmit="expAdd(event)"><input name=amt type=number min=0.01 step=0.01 placeholder="المبلغ" required><input name=t placeholder="البيان (أجرة، كهربا، صيانة…)" required><button class=add>تسجيل مصروف</button></form>';
 if(expT.length)h+='<table class=ptbl><tr><th>البيان</th><th>المبلغ</th><th></th></tr>'+expT.map(e=>'<tr><td>'+esc(e.t)+(e.src?' <span class=tag>أوتوماتيك</span>':'')+'</td><td class=over>'+num(e.amt)+'</td><td>'+(canAct('expense')&&!e.src?'<button class=x onclick="expDel('+e.id+')">✕</button>':'')+'</td></tr>').join('')+'</table>';
 if(invT.length)h+='<h4>فواتير النهاردة</h4><table class=ptbl><tr><th>رقم</th><th>المريض</th><th>الإجمالي</th><th>الباقي</th></tr>'
  +invT.map(v=>{const p=pat(s,v.patient),due=invDue(s,v);return '<tr><td><a href="#" onclick="go(\'inv-'+v.id+'\');return false">'+esc(v.no)+'</a></td><td>'+esc(p?p.name:'')+'</td><td>'+num(invTotal(v))+'</td><td'+(due>0?' class=over':'')+'>'+(due>0?num(due):'—')+'</td></tr>'}).join('')+'</table>';
 if(canAct('closeDay'))h+='<button class="add t13big" onclick="closeDay()">🧾 تقفيلة اليوم وطباعة التقرير</button>';
 h+='</div>';
 const cl=(s.closings||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 if(cl.length)h+='<div class=sec><h3>التقفيلات</h3>'+cl.slice(0,12).map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>تحصيل '+num(x.coll)+' ج</b><br><small>'+x.invCount+' فاتورة · مصاريف '+num(x.exp)+' ج</small></span><b>'+num(x.net)+'</b><button class="add sm" onclick="go(\'close-'+x.id+'\')">عرض</button></div>').join('')+'</div>';
 h+=VRepClinicDoc(s,m);
 h+=VRepStock(s,m);
 h+=VRepSup(s);
 return h}
window.repSet=v=>{repMonth=v;render()};
window.expAdd=e=>{e.preventDefault();if(!need('expense'))return;const f=Object.fromEntries(new FormData(e.target)),s=store();
 const amt=+f.amt;if(!(amt>0))return warn('اكتب المبلغ','المصروف');
 s.expenses.push({id:nid(s,'expenses'),date:TODAY(),at:NOWT(),t:String(f.t||'').trim(),amt,
  by:(curUser()||{}).name||(curUser()||{}).u||''});
 save(s);render();toast('اتسجل المصروف')};
window.expDel=async id=>{if(!need('expense'))return;const s=store(),ex=s.expenses.find(e=>e.id===id);
 if(!(await ask((ex?'"'+ex.t+'" ':'')+'هيتشال من يومية الخزنة.','حذف المصروف؟','احذف')))return;
 s.expenses=s.expenses.filter(e=>e.id!==id);save(s);render()};
window.closeDay=async()=>{if(!need('closeDay'))return;const s=store(),t=TODAY();
 const invT=s.invoices.filter(v=>v.date===t),expT=s.expenses.filter(e=>e.date===t);
 if(!invT.length&&!expT.length&&!(s.pays||[]).some(p=>p.date===t))return warn('مفيش حاجة النهاردة تتقفل','التقفيلة');
 const coll=(s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)+invT.filter(isCash).reduce((x,v)=>x+(+v.paid||0),0);
 const credit=invT.filter(v=>!isCash(v)).reduce((x,v)=>x+invTotal(v),0);
 const byUser={};
 for(const p of s.pays.filter(p=>p.date===t))byUser[p.by||'—']=r2((byUser[p.by||'—']||0)+(+p.amt||0));
 for(const v of invT.filter(isCash))if(+v.paid)byUser[v.by||'—']=r2((byUser[v.by||'—']||0)+(+v.paid||0));
 const exp=expT.reduce((x,e)=>x+(+e.amt||0),0);
 if(!(await ask('تحصيل '+num(coll)+' ج · مصاريف '+num(exp)+' ج · صافي '+num(coll-exp)+' ج','تقفيلة النهاردة؟','اقفل اليوم')))return;
 const byClinic={};for(const v of invT){const k=v.clinic?clinicName(s,v.clinic):'بدون عيادة';byClinic[k]=r2((byClinic[k]||0)+invTotal(v))}
 const svc={};for(const v of invT)for(const it of v.items){svc[it.name]=svc[it.name]||{qty:0,amt:0};svc[it.name].qty+=+it.qty||0;svc[it.name].amt=r2(svc[it.name].amt+(+it.price||0)*(+it.qty||0))}
 const x={id:nid(s,'closings'),date:t,at:NOWT(),invCount:invT.length,sales:r2(invT.reduce((a,v)=>a+invTotal(v),0)),coll:r2(coll),exp:r2(exp),net:r2(coll-exp),
  byClinic,credit:r2(credit),byUser,services:Object.entries(svc).map(([name,v])=>({name,qty:v.qty,amt:v.amt})),
  expList:expT.map(e=>({t:e.t,amt:e.amt})),by:(curUser()||{}).name||(curUser()||{}).u||''};
 s.closings.push(x);save(s);go('close-'+x.id)};
function VClose(id){const s=store(),c=s.cfg,x=(s.closings||[]).find(y=>y.id===id);
 if(!x)return '<p class=hint>التقفيلة مش موجودة.</p>';
 return '<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div>تقفيلة يوم '+fdate(x.date)+(x.at?' · '+esc(x.at):'')+'</div>'
 +(x.by?'<div>بواسطة: '+esc(x.by)+'</div>':'')+'</div></div>'
 +'<div class=inv-tot><div><span>عدد الفواتير</span><b>'+x.invCount+'</b></div>'
 +'<div><span>إجمالي الفواتير</span><b>'+num(x.sales)+'</b></div>'
 +'<div class=grand><span>تحصيل الخزنة</span><b>'+num(x.coll)+' جنيه</b></div>'
 +'<div><span>على الحساب (شركات/تأمين)</span><b>'+num(x.credit||0)+'</b></div>'
 +'<div><span>المصاريف</span><b>'+num(x.exp)+'</b></div>'
 +'<div class=grand><span>صافي الدرج</span><b>'+num(x.net)+' جنيه</b></div></div>'
 +(Object.keys(x.byUser||{}).length?'<table class=inv-tbl><tr><th>الخزنة / المستخدم</th><th>تحصيل</th></tr>'
  +Object.entries(x.byUser).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+num(v)+'</td></tr>').join('')+'</table>':'')
 +(Object.keys(x.byClinic||{}).length?'<table class=inv-tbl><tr><th>العيادة</th><th>الإجمالي</th></tr>'
  +Object.entries(x.byClinic).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+num(v)+'</td></tr>').join('')+'</table>':'')
 +((x.services||[]).length?'<table class=inv-tbl><tr><th>الخدمة</th><th>العدد</th><th>الإجمالي</th></tr>'
  +x.services.map(v=>'<tr><td>'+esc(v.name)+'</td><td>'+v.qty+'</td><td>'+num(v.amt)+'</td></tr>').join('')+'</table>':'')
 +((x.expList||[]).length?'<table class=inv-tbl><tr><th>مصروف</th><th>المبلغ</th></tr>'+x.expList.map(e=>'<tr><td>'+esc(e.t)+'</td><td>'+num(e.amt)+'</td></tr>').join('')+'</table>':'')
 +'<div class=inv-sign><span>المحاسب</span><span>المدير</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> <button class="add sm grey" onclick="go(\'reports\')">رجوع</button></div>'}

function VRepMonth(){const s=store(),m=repMonth;
 const days={};
 const add=(d,k,v)=>{if(!monthOf(d)===true)return;if(monthOf(d)!==m)return;days[d]=days[d]||{sales:0,coll:0,exp:0,inv:0};days[d][k]=r2((days[d][k]||0)+v)};
 for(const v of s.invoices)add(v.date,'sales',invTotal(v));
 for(const v of s.invoices)add(v.date,'inv',1);
 for(const v of s.invoices)if(+v.paid)add(v.date,'coll',+v.paid);
 for(const p of s.pays)add(p.date,'coll',+p.amt||0);
 for(const e of s.expenses)add(e.date,'exp',+e.amt||0);
 const rows=Object.entries(days).sort((a,b)=>b[0].localeCompare(a[0]));
 const T=rows.reduce((t,[,v])=>({sales:r2(t.sales+v.sales),coll:r2(t.coll+v.coll),exp:r2(t.exp+v.exp),inv:t.inv+v.inv}),{sales:0,coll:0,exp:0,inv:0});
 const byClinic={};for(const v of s.invoices){if(monthOf(v.date)!==m)continue;const k=v.clinic?clinicName(s,v.clinic):'بدون عيادة';byClinic[k]=r2((byClinic[k]||0)+invTotal(v))}
 const svc={};for(const v of s.invoices){if(monthOf(v.date)!==m)continue;for(const it of v.items){svc[it.name]=svc[it.name]||{qty:0,amt:0};svc[it.name].qty+=+it.qty||0;svc[it.name].amt=r2(svc[it.name].amt+(+it.price||0)*(+it.qty||0))}}
 const c=s.cfg;
 return '<div class=crumb><a href="#" onclick="go(\'reports\');return false">← التقارير</a></div>'
 +'<div class=inv><div class=inv-top><img src="img/icon-192.png" alt="" class=inv-logo><div class=inv-co><b>'+esc(c.name||'')+'</b><div>تقرير شهر '+mname(m)+'</div></div></div>'
 +'<table class=inv-tbl><tr><th>اليوم</th><th>فواتير</th><th>المبيعات</th><th>التحصيل</th><th>المصاريف</th><th>الصافي</th></tr>'
 +rows.map(([d,v])=>'<tr><td>'+fdate(d)+'</td><td>'+v.inv+'</td><td>'+num(v.sales)+'</td><td>'+num(v.coll)+'</td><td>'+num(v.exp)+'</td><td>'+num(v.coll-v.exp)+'</td></tr>').join('')
 +'<tr class=grandrow><td><b>الإجمالي</b></td><td><b>'+T.inv+'</b></td><td><b>'+num(T.sales)+'</b></td><td><b>'+num(T.coll)+'</b></td><td><b>'+num(T.exp)+'</b></td><td><b>'+num(T.coll-T.exp)+'</b></td></tr></table>'
 +(Object.keys(byClinic).length?'<table class=inv-tbl><tr><th>العيادة</th><th>المبيعات</th></tr>'+Object.entries(byClinic).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+num(v)+'</td></tr>').join('')+'</table>':'')
 +(Object.keys(svc).length?'<table class=inv-tbl><tr><th>الخدمة</th><th>العدد</th><th>الإجمالي</th></tr>'+Object.entries(svc).sort((a,b)=>b[1].amt-a[1].amt).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v.qty+'</td><td>'+num(v.amt)+'</td></tr>').join('')+'</table>':'')
 +'<div class=inv-sign><span>المحاسب</span><span>المدير</span></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> <button class="add sm grey" onclick="go(\'reports\')">رجوع</button></div>'}

/* ===== الإعدادات ===== */
function VSettings(){const s=store(),c=s.cfg;
 let h='<h3>🏥 بيانات المستشفى (بتظهر في الفواتير والتقارير)</h3>'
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
 +'<form class=inl onsubmit="clAdd(event)"><input name=name placeholder="اسم العيادة الجديدة" required><button class=add>＋ ضيف عيادة</button></form></div>';

 h+='<h3>👨‍⚕️ الدكاترة</h3><div class=panel>'
 +((s.doctors||[]).length?s.doctors.map(d=>'<div class=invrow><span class=no>'+esc(d.name)+'</span><span class=m><small>'+esc(clinicName(s,d.clinic)||'كل العيادات')+'</small></span>'
  +'<button class="x" onclick="docDel('+d.id+')">✕</button></div>').join(''):'<p class=hint>مفيش دكاترة مسجلين — تقدر تسجلهم أو تسيبها فاضية.</p>')
 +'<form class=inl onsubmit="docAdd(event)"><input name=name placeholder="اسم الدكتور" required>'
 +'<select name=clinic><option value="">كل العيادات</option>'+s.clinics.map(cl=>'<option value="'+cl.id+'">'+esc(cl.name)+'</option>').join('')+'</select>'
 +'<button class=add>＋ ضيف دكتور</button></form></div>';

 h+='<h3>💵 الخدمات والأسعار</h3><div class=panel><p class=hint>الأسعار دي بتظهر كأزرار جوه الفاتورة. عدّل السعر اللي جنب كل خدمة.</p>'
 +'<table class=ptbl><tr><th>الخدمة</th><th>السعر</th><th></th></tr>'
 +(s.services||[]).map(sv=>'<tr><td>'+esc(sv.name)+'</td>'
  +'<td><input type=number min=0 step=0.01 value="'+(+sv.price||0)+'" onchange="srvPrice('+sv.id+',this.value)" style="max-width:110px"></td>'
  +'<td><button class=x onclick="srvDel('+sv.id+')">✕</button></td></tr>').join('')+'</table>'
 +'<form class=inl onsubmit="srvAdd(event)"><input name=name placeholder="خدمة جديدة" required><input name=price type=number min=0 step=0.01 placeholder="السعر" style="max-width:110px"><button class=add>＋ ضيف خدمة</button></form></div>';

 h+=VDeptBeds(s);
 h+=VBkup();
 h+='<h3>🎨 شكل البرنامج</h3>'+VLook();
 if(isAdmin())h+=VUsers();
 h+='<div class=panel style="margin-top:14px"><b>الإصدار <span dir=ltr>'+APP_VER+'</span></b>'
  +' <span class=hint>· بناء <span dir=ltr>'+APP_BUILD+'</span></span>'
  +' <button class="add sm grey" onclick="appReload()" style="margin-inline-start:8px">🔄 تحديث البرنامج</button>'
  +'<p class=hint style="margin:8px 0 0">الرقم ده هو نفسه اللي في الكود واللي في ملف التثبيت و APK. لو الرقم اللي عندك أقدم من آخر إصدار، اضغط «تحديث البرنامج» أو نزّل النسخة الجديدة.</p></div>';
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
 if(!(await ask('العيادة "'+cl.name+'" هتتشال من القائمة.'+(used?' الزيارات القديمة ('+used+') هتفضل زي ما هي.':''),'حذف العيادة؟','احذف')))return;
 s.clinics=s.clinics.filter(x=>x.id!==id);save(s);render()};
window.docAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return;
 s.doctors.push({id:nid(s,'doctors'),name,clinic:+f.clinic||0});save(s);render();toast('اتضاف الدكتور')};
window.docDel=async id=>{const s=store(),d=s.doctors.find(x=>x.id===id);if(!d)return;
 if(!(await ask('الدكتور "'+d.name+'" هيتشال من القائمة.','حذف؟','احذف')))return;
 s.doctors=s.doctors.filter(x=>x.id!==id);save(s);render()};
window.srvAdd=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),s=store();
 const name=String(f.name||'').trim();if(!name)return;
 s.services.push({id:nid(s,'services'),name,price:+f.price||0,cat:''});save(s);render();toast('اتضافت الخدمة')};
window.srvPrice=(id,v)=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv)return;sv.price=+v||0;save(s);toast('اتغير السعر')};
window.srvDel=async id=>{const s=store(),sv=s.services.find(x=>x.id===id);if(!sv)return;
 if(!(await ask('الخدمة "'+sv.name+'" هتتشال من أزرار الفاتورة. الفواتير القديمة مش هتتأثر.','حذف الخدمة؟','احذف')))return;
 s.services=s.services.filter(x=>x.id!==id);save(s);render()};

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
 +'</div></div></div></div>'}
window.appReload=async()=>{try{if('caches' in window){const ks=await caches.keys();for(const k of ks)await caches.delete(k)}}catch(e){}
 const u=new URL(location.href);u.searchParams.set('v',Date.now());location.replace(u.toString())};
window.uiSet=(k,v)=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{[k]:v});save(s);applyUI(s.cfg.ui);render()};
window.uiSize=v=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{size:+v});applyUI(s.cfg.ui);
 const l=document.getElementById('fslbl');if(l)l.textContent=v+'%';
 clearTimeout(window._uit);window._uit=setTimeout(()=>save(s),500)};
window.uiReset=()=>{const s=store();s.cfg.ui=Object.assign({},UI_DEF);save(s);applyUI(s.cfg.ui);render();toast('رجعت الشكل الافتراضي')};

/* السحابة بتقولنا لما تتوصل/تتفصل عشان نحدّث */
window.onCloudState=()=>{if(curUser())render()};
applyUI();bootAuth();
