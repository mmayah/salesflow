/* مستشفى النحاس التخصصي — نظام إدارة (المرحلة الأولى: المرضى + العيادات + الفواتير والخزنة + المخزون + التقارير)
   نفس أسلوب برامج المستخدم التانية: يشتغل أوفلاين، بيانات على الجهاز، ومستخدمين وصلاحيات محلية. */
const KEY='nahhas.v1';
const APP_VER='0.1.5';
const APP_BUILD='2026-12-08';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>{x=Math.round((+x||0)*100)/100;return x.toLocaleString('en-US',{maximumFractionDigits:2})};
const r2=x=>Math.round((+x||0)*100)/100;
const pad2=x=>String(x).padStart(2,'0');
const TODAY=()=>{const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};
const NOWT=()=>{const d=new Date();return pad2(d.getHours())+':'+pad2(d.getMinutes())};
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const mkey=d=>String(d).slice(0,7);
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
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
 patients:[],appts:[],invoices:[],pays:[],items:[],moves:[],expenses:[],closings:[]}}
const ARR=['patients','appts','invoices','pays','items','moves','expenses','closings','clinics','doctors','services','govs'];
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
const PAGE_DEF=[['today','الرئيسية'],['patients','المرضى'],['queue','العيادات'],['invoices','الفواتير'],['stock','المخزون'],['reports','التقارير'],['settings','الإعدادات']];
const ACT_DEF=[['patientEdit','إضافة / تعديل مريض'],['invNew','إنشاء فاتورة'],['discount','عمل خصم'],['delInv','حذف فاتورة'],['collect','تحصيل مبلغ'],['stockEdit','تعديل المخزون'],['expense','تسجيل مصروف'],['closeDay','تقفيلة اليوم']];
const ROLES={
 reception:{label:'استقبال',pages:['today','patients','queue','invoices'],acts:['patientEdit','invNew','collect']},
 doctor:{label:'دكتور',pages:['today','patients','queue'],acts:['patientEdit']},
 nurse:{label:'تمريض',pages:['today','patients','queue','stock'],acts:['patientEdit']},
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

/* ===== التوجيه ===== */
const TABS={today:'الرئيسية',patients:'المرضى',queue:'العيادات',invoices:'الفواتير',stock:'المخزون',reports:'التقارير',settings:'الإعدادات'};
let route='today',lastRoute=null;
function pageOf(r){if(!r)return 'today';
 if(r==='user-new'||r.startsWith('user-'))return 'settings';
 if(r==='today')return 'today';
 if(r==='patients'||r==='patient-new'||r.startsWith('patient-'))return 'patients';
 if(r==='queue'||r.startsWith('appt-'))return 'queue';
 if(r==='invoices'||r==='inv-new'||r.startsWith('inv-'))return 'invoices';
 if(r==='stock'||r==='item-new'||r.startsWith('item-')||r==='dispense')return 'stock';
 if(r==='reports'||r.startsWith('rep-')||r.startsWith('close-'))return 'reports';
 return 'settings'}
function homePage(){const p=PAGE_DEF.find(([k])=>canPage(k));return p?p[0]:'today'}
function go(r){if(!canPage(pageOf(r))){toast('مش مسموح لك بالصفحة دي');r=homePage()}route=r;render();window.scrollTo(0,0)}
function render(){applyUI();
 const u=curUser();if(!u)return;
 const nav=document.getElementById('nav'),hb=document.querySelector('.hbtns');
 if(hb)hb.innerHTML='<span class=who>👤 '+esc(u.name||u.u)+' <small>v'+APP_VER+'</small></span><button class=bell onclick="logout()" title="خروج / تبديل مستخدم">⏏</button>';
 if(!canPage(pageOf(route)))route=homePage();
 nav.innerHTML=Object.entries(TABS).filter(([k])=>canPage(k)).map(([k,v])=>'<button class="'+(pageOf(route)===k?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 const V={today:VToday,patients:VPatients,queue:VQueue,invoices:VInvoices,stock:VStock,reports:VReports,settings:VSettings};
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
 const coll=(s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)+invToday.filter(isCash).reduce((x,v)=>x+(+v.paid||0),0);
 const credit=invToday.filter(v=>!isCash(v)).reduce((x,v)=>x+invTotal(v),0);
 const exp=(s.expenses||[]).filter(e=>e.date===t).reduce((x,e)=>x+(+e.amt||0),0);
 const dues=s.invoices.reduce((x,v)=>x+invDue(s,v),0);
 const low=s.items.filter(i=>stockQty(s,i.id)<=(+i.min||0));
 let h='<div class=wlcm>🏥 أهلاً '+esc(u.name||u.u)+' <small>· '+fdate(t)+'</small></div>';
 h+='<div class=cards>'
  +'<div class=card><small>مرضى النهاردة</small><b>'+todays.length+'</b></div>'
  +'<div class=card><small>في الانتظار</small><b>'+waiting.length+'</b></div>'
  +'<div class=card><small>فواتير النهاردة</small><b>'+num(sales)+'</b><small class=hint>'+invToday.length+' فاتورة</small></div>'
  +'<div class=card><small>تحصيل النهاردة</small><b>'+num(coll)+'</b></div>'
  +'<div class=card><small>مصاريف النهاردة</small><b class="'+(exp?'over':'')+'">'+num(exp)+'</b></div>'
  +'<div class=card><small>صافي الدرج</small><b>'+num(coll-exp)+'</b></div>'
  +'<div class=card><small>مستحق على المرضى</small><b>'+num(dues)+'</b></div>'
  +'<div class=card><small>على الحساب (شركات/تأمين) النهاردة</small><b>'+num(credit)+'</b></div></div>';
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
   if(d.paid!=='')ex.paid=Math.max(0,+d.paid||0);
   save(s);invDraft=null;invPid=null;go('inv-'+ex.id);toast('اتعدلت الفاتورة رقم '+ex.no);return}}
 const v={id:nid(s,'invoices'),no:String(+s.cfg.invno||1),patient:+d.patient,date:d.date||TODAY(),clinic:+d.clinic||0,
  items,disc:canAct('discount')?(+d.disc||0):0,paid:Math.max(0,+d.paid||0),notes:String(d.notes||'').trim(),
  payer:d.payer||'cash',payerName:String(d.payerName||'').trim(),
  by:(curUser()||{}).name||(curUser()||{}).u||'',created:Date.now()};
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
 +'<div>جهة الدفع : <b>'+esc(payerTxt(v))+'</b></div></div>'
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
   +'<select name=type><option value=in>وارد (شراء / إضافة)</option><option value=out>منصرف (سحب / تلف)</option></select>'
   +'<input name=qty type=number min=0 step=1 placeholder="الكمية" required><input name=note placeholder="البيان (مورد، فاتورة شراء، تلف…)">'
   +'<button class=add>تسجيل الحركة</button></form>';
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
window.disSave=()=>{const s=store();if(!disPid||!disLines.length)return;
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
 const collM=(s.pays||[]).filter(p=>inM(p.date)).reduce((x,p)=>x+(+p.amt||0),0)+invM.reduce((x,v)=>x+(+v.paid||0),0);
 const expM=(s.expenses||[]).filter(e=>inM(e.date)).reduce((x,e)=>x+(+e.amt||0),0);
 const invT=s.invoices.filter(v=>v.date===t),expT=(s.expenses||[]).filter(e=>e.date===t);
 const collT=(s.pays||[]).filter(p=>p.date===t).reduce((x,p)=>x+(+p.amt||0),0)+invT.filter(isCash).reduce((x,v)=>x+(+v.paid||0),0);
 const creditT=invT.filter(v=>!isCash(v)).reduce((x,v)=>x+invTotal(v),0);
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
 if(canAct('expense'))h+='<form class=inl onsubmit="expAdd(event)"><input name=amt type=number min=0.01 step=0.01 placeholder="المبلغ" required><input name=t placeholder="البيان (مشتريات، أجرة، كهربا…)" required><button class=add>تسجيل مصروف</button></form>';
 if(expT.length)h+='<table class=ptbl><tr><th>البيان</th><th>المبلغ</th><th></th></tr>'+expT.map(e=>'<tr><td>'+esc(e.t)+'</td><td class=over>'+num(e.amt)+'</td><td>'+(canAct('expense')?'<button class=x onclick="expDel('+e.id+')">✕</button>':'')+'</td></tr>').join('')+'</table>';
 if(invT.length)h+='<h4>فواتير النهاردة</h4><table class=ptbl><tr><th>رقم</th><th>المريض</th><th>الإجمالي</th><th>الباقي</th></tr>'
  +invT.map(v=>{const p=pat(s,v.patient),due=invDue(s,v);return '<tr><td><a href="#" onclick="go(\'inv-'+v.id+'\');return false">'+esc(v.no)+'</a></td><td>'+esc(p?p.name:'')+'</td><td>'+num(invTotal(v))+'</td><td'+(due>0?' class=over':'')+'>'+(due>0?num(due):'—')+'</td></tr>'}).join('')+'</table>';
 if(canAct('closeDay'))h+='<button class="add t13big" onclick="closeDay()">🧾 تقفيلة اليوم وطباعة التقرير</button>';
 h+='</div>';
 const cl=(s.closings||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 if(cl.length)h+='<div class=sec><h3>التقفيلات</h3>'+cl.slice(0,12).map(x=>'<div class=invrow><span class=no>'+fdate(x.date)+'</span><span class=m><b>تحصيل '+num(x.coll)+' ج</b><br><small>'+x.invCount+' فاتورة · مصاريف '+num(x.exp)+' ج</small></span><b>'+num(x.net)+'</b><button class="add sm" onclick="go(\'close-'+x.id+'\')">عرض</button></div>').join('')+'</div>';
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
