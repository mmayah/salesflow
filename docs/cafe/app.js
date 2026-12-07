/* الكافيه — كاشير وإدارة: كاشير + طاولات/تيك أواي + يومية وتقفيلة + منيو */
const KEY='cafe.v1';
/* رقم النسخة اللي بيظهر في الإعدادات — لازم يطابق desktop/package.json (الـworkflow بيتأكد) */
const APP_VER='1.1.0';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=x=>Number(x||0).toLocaleString('en-US');
const TODAY=()=>new Date().toISOString().slice(0,10);
const NOWT=()=>new Date().toTimeString().slice(0,5);
const fdate=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
/* أرقام جديدة: بتاخد أكبر رقم موجود + 1 (مش عدّاد ممكن يتعارض مع أصناف مضافة قبل كده) */
function nid(s,k){let v=+(s._id&&s._id[k])||0;
 for(const it of (s[k]||[])){const x=+it.id;if(x>v)v=x}
 v++;if(!s._id)s._id={};s._id[k]=v;return v}
function emptyState(){return{_id:{menu:7},
 menu:[
  {id:1,name:'شاي',price:10,cat:'مشروبات ساخنة'},{id:2,name:'قهوة تركي',price:20,cat:'مشروبات ساخنة'},
  {id:3,name:'نسكافيه',price:25,cat:'مشروبات ساخنة'},{id:4,name:'كابتشينو',price:35,cat:'مشروبات ساخنة'},
  {id:5,name:'عصير',price:25,cat:'مشروبات باردة'},{id:6,name:'مياه معدنية',price:10,cat:'مشروبات باردة'},
  {id:7,name:'حلويات',price:30,cat:'حاجة حلوة'}],
 orders:[],expenses:[],closings:[],
 cfg:{name:'الكافيه',address:'',phone:'',tables:10,footer:'شكراً لزيارتكم',orderno:1},
 _seed:{menu:7}}}

/* تصليح الأرقام: كل صنف لازم يكون له id فريد.
   المشكلة اللي كانت: الأصناف المضافة كانت بتاخد أرقام مكررة (1، 2، …) فزرار "شيشه" كان
   بيتحوّل لـ"شاي" لأن الاتنين كانوا بنفس الـid. التصليح ده بيمشي على الداتا القديمة كمان. */
function fixIds(s){
 let max=+(s._id.menu||0);
 for(const m of s.menu){const x=+m.id;if(x>max)max=x}
 const seen=new Set();
 for(const m of s.menu){
  let id=+m.id;
  if(!id||seen.has(id))id=++max;
  m.id=id;seen.add(id);
 }
 s._id.menu=max;
 for(const k of['orders','expenses','closings']){
  let mx=+(s._id[k]||0),sn=new Set();
  for(const it of s[k]){const x=+it.id;if(x>mx)mx=x}
  for(const it of s[k]){let id=+it.id;if(!id||sn.has(id))id=++mx;it.id=id;sn.add(id)}
  s._id[k]=mx;
 }
 return s}

function store(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s||typeof s!=='object'){s=emptyState();localStorage.setItem(KEY,JSON.stringify(s))}
 for(const t of['menu','orders','expenses','closings'])if(!Array.isArray(s[t]))s[t]=[];
 if(!s._id||typeof s._id!=='object')s._id={};
 if(!s.cfg)s.cfg=emptyState().cfg;
 return fixIds(s)}
const save=s=>{localStorage.setItem(KEY,JSON.stringify(s));localStorage.setItem('cafe.v1.mt',String(Date.now()));localStorage.setItem('cafe.v1.dirty','1');if(window.cloudPush)cloudPush()};
const oTotal=o=>o.items.reduce((t,i)=>t+i.price*i.qty,0);
/* الطاولة قعدة قد إيه؟ بنحسب من وقت ما الطلب اتفتح */
function minsOpen(o){const m=/^(\d{1,2}):(\d{2})/.exec(String(o&&o.t||''));if(!m)return null;
 const now=new Date(),t0=new Date();t0.setHours(+m[1],+m[2],0,0);
 let d=Math.round((now-t0)/60000);if(!isFinite(d))return null;if(d<0)d+=1440;return d}
function ago(o){const d=minsOpen(o);if(d==null)return '';
 if(d<1)return 'لسه فاتح';
 if(d<60)return 'فاتح '+d+' د';
 const h=Math.floor(d/60),mm=d%60;return 'فاتح '+h+' س'+(mm?' '+mm+' د':'')}
const paidToday=s=>(s.orders||[]).filter(o=>o.status==='paid'&&o.d===TODAY());
const expToday=s=>(s.expenses||[]).filter(e=>e.d===TODAY());

/* ===== الشكل: خطوط وألوان وكثافة (بتتحفظ في cfg.ui) ===== */
const UI_DEF={font:'cairo',size:100,theme:'navy',dark:false,density:'comfort'};
const FONTS={
 cairo:{label:'كايرو (Cairo)',stack:"'Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 tajawal:{label:'تجوال (Tajawal)',stack:"'Tajawal','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 almarai:{label:'المراعي (Almarai)',stack:"'Almarai','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 plex:{label:'IBM Plex عربي',stack:"'IBM Plex Sans Arabic','Cairo',system-ui,'Segoe UI',Tahoma,Arial,sans-serif"},
 system:{label:'خط الجهاز',stack:"system-ui,'Segoe UI',Tahoma,Arial,sans-serif"}};
const THEMES={
 navy:{label:'كحلي',brand:'#14213d',brand2:'#27407a',accent:'#fca311',ink:'#14213d',bg:'#eef1f7',surface2:'#f6f8fc',text:'#1c2333',muted:'#5a6478',line:'#d5dbe8',darkBg:'#0f1729',darkSurface:'#17233a',darkSurface2:'#1e2c47'},
 coffee:{label:'قهوة',brand:'#4a2c1d',brand2:'#6b4226',accent:'#d9a05b',ink:'#2b1a10',bg:'#f7f1e8',surface2:'#fbf6ef',text:'#2b2118',muted:'#6f6257',line:'#e2d6c5',darkBg:'#1a1310',darkSurface:'#241a15',darkSurface2:'#2e211a'},
 emerald:{label:'أخضر',brand:'#0e3b34',brand2:'#17594e',accent:'#7fd1ae',ink:'#0e3b34',bg:'#edf6f1',surface2:'#f5fbf8',text:'#16281f',muted:'#55705f',line:'#cfe3d8',darkBg:'#0b1a16',darkSurface:'#12261f',darkSurface2:'#183328'},
 plum:{label:'بنفسجي',brand:'#2f1b46',brand2:'#4a2b6b',accent:'#e0b64a',ink:'#2f1b46',bg:'#f4eff9',surface2:'#faf7fd',text:'#241a33',muted:'#6b5c80',line:'#ded3ec',darkBg:'#150f1f',darkSurface:'#1f1729',darkSurface2:'#2a2036'},
 sunset:{label:'غروب',brand:'#5b1f2e',brand2:'#8a3045',accent:'#f4a261',ink:'#3b1420',bg:'#fdf1ea',surface2:'#fff8f4',text:'#2c1a1f',muted:'#7a5c62',line:'#f0d9cf',darkBg:'#1a0f13',darkSurface:'#26161b',darkSurface2:'#331f26'}};
function uiGet(){let s;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 const u=(s&&s.cfg&&s.cfg.ui)||{};return Object.assign({},UI_DEF,u)}
function applyUI(u){u=u||uiGet();
 const t=THEMES[u.theme]||THEMES.navy,r=document.documentElement.style,dark=!!u.dark;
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

/* ===== رسائل SweetAlert2 (ولو السويت ألرت مش محمّل بنرجع للمتصفح) ===== */
const hasSwal=()=>typeof window.Swal!=='undefined';
function SA(){const cs=getComputedStyle(document.documentElement);
 return window.Swal.mixin({confirmButtonText:'تمام',cancelButtonText:'إلغاء',reverseButtons:true,buttonsStyling:true,
  confirmButtonColor:(cs.getPropertyValue('--brand')||'#14213d').trim(),
  cancelButtonColor:(cs.getPropertyValue('--btn2')||'#5b6472').trim()})}
function toast(msg){if(!hasSwal())return alert(msg);
 SA().fire({toast:true,position:'top',timer:2000,timerProgressBar:true,showConfirmButton:false,text:msg})}
function warn(msg,title){if(!hasSwal())return alert(msg);
 return SA().fire({icon:'warning',title:title||'لاحظ',text:msg})}
async function ask(text,title,okText){if(!hasSwal())return confirm(text);
 const r=await SA().fire({icon:'question',title:title||'تأكيد',text,showCancelButton:true,
  confirmButtonText:okText||'أيوه',cancelButtonText:'إلغاء'});
 return !!r.isConfirmed}

/* ===== القوالب ===== */
/* ===== المستخدمين والصلاحيات (محلي على الجهاز، من غير إيميل) ===== */
const UKEY='cafe.users', SKEY='cafe.session', HITER=150000;
const PAGE_DEF=[['cashier','الكاشير'],['day','اليومية'],['menu','المنيو'],['look','المظهر'],['settings','الإعدادات']];
const ACT_DEF=[['menuEdit','تعديل المنيو والأسعار'],['delOrder','حذف فاتورة'],['closeDay','تقفيلة اليوم'],['expense','تسجيل/حذف مصروف']];
const hex=b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return hex(a)};
async function pbk(pass,salt){const enc=new TextEncoder();
 const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:HITER,hash:'SHA-256'},k,256);
 return hex(b)}
const usersStore=()=>{let x;try{x=JSON.parse(localStorage.getItem(UKEY))}catch(e){}
 if(!x||!Array.isArray(x.users))x={ver:1,users:[]};
 for(const u of x.users){if(!u.perm||typeof u.perm!=='object')u.perm={pages:[],acts:[]};if(!Array.isArray(u.perm.pages))u.perm.pages=[];if(!Array.isArray(u.perm.acts))u.perm.acts=[]}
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
function pageOf(r){if(!r)return 'cashier';
 if(r==='day'||r.startsWith('close-'))return 'day';
 if(r==='menu'||r==='item')return 'menu';
 if(r==='look')return 'look';
 if(r==='settings'||r==='user-new'||r.startsWith('user-'))return 'settings';
 return 'cashier'}
async function verifyPass(pass,acc){try{return (await pbk(pass,acc.salt))===acc.hash}catch(e){return false}}
window.logout=async()=>{if(!(await ask('هترجع لشاشة الدخول. أي حاجة لسه متحفظتش هتضيع.','تسجيل خروج؟','اخرج')))return;
 clearSession();draft=null;editId=null;renderLogin()};
window.switchUser=()=>logout();

function renderLogin(msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 const hb=document.querySelector('.hbtns');if(hb)hb.innerHTML='<span class=who>v'+APP_VER+'</span>';
 document.getElementById('app').innerHTML='<div class=gate><h2>🔒 الكافيه <small>دخول</small></h2>'
  +'<form id=lg-form><input name=u placeholder="اسم المستخدم" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=current-password required dir=ltr>'
  +'<button class=add>دخول</button></form>'+(msg?'<p class=over>'+esc(msg)+'</p>':'')
  +'<p class=hint>الإصدار '+APP_VER+'</p></div>';
 const f=document.getElementById('lg-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const un=String(d.get('u')||'').trim(),pw=String(d.get('p')||'');
  const us=usersStore(),acc=us.users.find(x=>x.u.toLowerCase()===un.toLowerCase());
  if(!acc)return renderLogin('مفيش مستخدم بالاسم ده');
  if(acc.disabled)return renderLogin('المستخدم متوقف — كلم صاحب الكافيه');
  if(!(await verifyPass(pw,acc)))return renderLogin('كلمة السر غلط');
  setSession(acc.u);draft=null;editId=null;route='cashier';render()}}

function renderSetup(msg){const nav=document.getElementById('nav');if(nav)nav.innerHTML='';
 document.getElementById('app').innerHTML='<div class=gate><h2>☕ أول مرة</h2><p class=hint>اعمل حساب صاحب الكافيه (أدمن). منه هتضيف الموظفين وتحدد كل واحد يشوف إيه.</p>'
  +'<form id=st-form><input name=name placeholder="اسمك (بيظهر فوق)" required>'
  +'<input name=u placeholder="اسم المستخدم للدخول" autocomplete=username required dir=ltr>'
  +'<input name=p type=password placeholder="كلمة السر" autocomplete=new-password required dir=ltr>'
  +'<input name=p2 type=password placeholder="كلمة السر تاني" autocomplete=new-password required dir=ltr>'
  +'<button class=add>إنشاء الحساب</button></form>'+(msg?'<p class=over>'+esc(msg)+'</p>':'')
  +'<p class=hint>الإصدار '+APP_VER+' — بياناتك الحالية زي ما هي، مفيش حاجة بتتمسح.</p></div>';
 const f=document.getElementById('st-form');
 f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);
  const name=String(d.get('name')||'').trim(),un=String(d.get('u')||'').trim(),p1=String(d.get('p')||''),p2=String(d.get('p2')||'');
  if(un.length<3)return renderSetup('اسم المستخدم 3 حروف على الأقل');
  if(p1.length<4)return renderSetup('كلمة السر 4 حروف/أرقام على الأقل');
  if(p1!==p2)return renderSetup('كلمتين السر مش زي بعض');
  const us=usersStore();if(us.users.some(x=>x.u.toLowerCase()===un.toLowerCase()))return renderSetup('الاسم ده مستخدم');
  const salt=rnd(16);us.users.push({u:un,name:name||un,role:'admin',salt,hash:await pbk(p1,salt),disabled:false,perm:{pages:PAGE_DEF.map(x=>x[0]),acts:ACT_DEF.map(x=>x[0])},created:Date.now()});
  saveUsers(us);setSession(un);route='cashier';render();toast('اتعمل حساب الأدمن')}}

function bootAuth(){const us=usersStore();if(!us.users.length)return renderSetup();
 const u=curUser();if(!u){clearSession();return renderLogin()}route='cashier';render()}

/* ===== إدارة المستخدمين (أدمن) ===== */
function VUsers(){const us=usersStore();
 let h='<h3>المستخدمين</h3><div class=panel><p class=hint>كل مستخدم بيشوف الصفحات والأزرار اللي تحددها له. الأدمن بيشوف كل حاجة.</p>';
 h+=us.users.map(u=>'<div class=invrow><span class=no>'+esc(u.u)+'</span><span class=m><b>'+esc(u.name||u.u)+'</b><br><small>'+(u.role==='admin'?'أدمن':'موظف')+(u.disabled?' · متوقف':'')+' · '+(u.role==='admin'?'كل الصلاحيات':(u.perm.pages.length+' صفحة'))+'</small></span>'
  +'<button class="add sm" onclick="go(\'user-'+encodeURIComponent(u.u)+'\')">تعديل</button></div>').join('');
 h+='<button class="add sm" onclick="go(\'user-new\')">➕ مستخدم جديد</button></div>';
 return h}

function VUser(key){const us=usersStore();const isNew=key==='new';
 const u=isNew?{u:'',name:'',role:'user',perm:{pages:['cashier'],acts:[]},disabled:false}:us.users.find(x=>x.u===key);
 if(!u)return '<p class=hint>المستخدم مش موجود.</p>';
 const dis=isNew?'':' readonly';
 let h='<div class=crumb><a href="#" onclick="go(\'settings\');return false">← الإعدادات</a></div>'
 +'<form class=fcard onsubmit="userSave(event,\''+encodeURIComponent(isNew?'':u.u)+'\')"><h3>'+(isNew?'مستخدم جديد':'تعديل '+esc(u.name||u.u))+'</h3>'
 +'<label>الاسم<input name=name value="'+esc(u.name||'')+'" placeholder="اسم الموظف" required></label>'
 +'<label>اسم المستخدم<input name=u value="'+esc(u.u)+'" dir=ltr required'+dis+'></label>'
 +'<label>'+(isNew?'كلمة السر':'كلمة سر جديدة (سيبها فاضية لو مش عايز تغيّرها)')+'<input name=p type=password dir=ltr autocomplete=new-password'+(isNew?' required':'')+'></label>';
 if(!isNew&&u.role==='admin')h+='<p class=hint>ده حساب الأدمن — بيشوف كل حاجة وبيضيف المستخدمين.</p>';
 else{
  h+='<h4>الصفحات المسموحة</h4><div class=permgrid>'+PAGE_DEF.map(([k,l])=>'<label class=chk><input type=checkbox name=pg value="'+k+'"'+(u.perm.pages.includes(k)?' checked':'')+'> '+l+'</label>').join('')+'</div>';
  h+='<h4>أزرار حساسة</h4><div class=permgrid>'+ACT_DEF.map(([k,l])=>'<label class=chk><input type=checkbox name=ac value="'+k+'"'+(u.perm.acts.includes(k)?' checked':'')+'> '+l+'</label>').join('')+'</div>';
  h+='<label class=chk><input type=checkbox name=dis'+(u.disabled?' checked':'')+'> حساب متوقف (مايقدرش يدخل)</label>';
 }
 h+='<div class=fbtns><button class=add>حفظ</button>';
 if(!isNew)h+='<button type=button class="add sm grey" onclick="userReset(\''+encodeURIComponent(u.u)+'\')">إعادة تعيين كلمة السر</button>';
 if(!isNew&&u.role!=='admin')h+='<button type=button class=delbtn onclick="userDel(\''+encodeURIComponent(u.u)+'\')">حذف المستخدم</button>';
 h+='</div></form>';
 return h}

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
  const pg=[...ev.target.querySelectorAll('input[name=pg]:checked')].map(x=>x.value);
  const ac=[...ev.target.querySelectorAll('input[name=ac]:checked')].map(x=>x.value);
  u.perm={pages:pg,acts:ac};u.disabled=!!(ev.target.querySelector('input[name=dis]')||{}).checked;
 }
 saveUsers(us);toast('اتحفظ ✅');go('settings')};

window.userReset=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 const np=prompt2('اكتب كلمة السر الجديدة للمستخدم '+u.u);
 const pw=np===null?null:np;if(!pw)return;
 if(String(pw).length<4)return warn('كلمة السر 4 حروف/أرقام على الأقل','كلمة السر');
 u.salt=rnd(16);u.hash=await pbk(String(pw),u.salt);saveUsers(us);toast('اتغيرت كلمة السر')};

window.userDel=async key=>{const us=usersStore(),u=us.users.find(x=>x.u===key);if(!u)return;
 if(!(await ask('المستخدم '+u.u+' هيتشال خالص. الفواتير بتاعته مش هتتمسح.','حذف المستخدم؟','احذف')))return;
 us.users=us.users.filter(x=>x.u!==key);saveUsers(us);toast('اتحذف');go('settings')};

/* prompt2: إدخال نص جوه الصفحة (prompt() مش شغال في Electron) */
function prompt2(title,val){const v=window.prompt&&false?null:null;
 return new Promise(res=>{const d=document.createElement('div');d.className='p2wrap';
  d.innerHTML='<div class=p2box><h4>'+esc(title)+'</h4><input id=p2in type=text value="'+esc(val||'')+'" dir=ltr><div class=fbtns><button class=add id=p2ok>موافق</button><button class="add sm grey" id=p2no>إلغاء</button></div></div>';
  document.body.appendChild(d);
  const inp=d.querySelector('#p2in');inp.focus();
  d.querySelector('#p2ok').onclick=()=>{const x=inp.value;d.remove();res(x)};
  d.querySelector('#p2no').onclick=()=>{d.remove();res(null)};
  inp.onkeydown=e=>{if(e.key==='Enter'){const x=inp.value;d.remove();res(x)}}})}

const TABS={cashier:'الكاشير',day:'اليومية',menu:'المنيو',look:'المظهر',settings:'الإعدادات'};
let route='cashier',draft=null,editId=null,itemId=null,lastRoute=null;
function go(r){if(!canPage(pageOf(r))){toast('مش مسموح لك بالصفحة دي');r='cashier'}route=r;render()}
function render(){applyUI();
 const u=curUser();if(!u)return;
 const nav=document.getElementById('nav'),hb=document.querySelector('.hbtns');
 if(hb)hb.innerHTML='<span class=who>👤 '+esc(u.name||u.u)+' <small>v'+APP_VER+'</small></span><button class=bell onclick="logout()" title="خروج / تبديل مستخدم">⏏</button>';
 if(!canPage(pageOf(route)))route='cashier';
 nav.innerHTML=Object.entries(TABS).filter(([k])=>canPage(k)).map(([k,v])=>'<button class="'+(route===k?'on':'')+'" onclick="go(\''+k+'\')">'+v+'</button>').join('');
 const V={cashier:VCashier,day:VDay,menu:VMenu,look:VLook,settings:VSettings};
 let h;
 if(route==='item')h=VItem();
 else if(route==='user-new'||route.startsWith('user-'))h=VUser(route==='user-new'?'new':decodeURIComponent(route.slice(5)));
 else if(route.startsWith('ord-'))h=VOrd(+route.slice(4));
 else if(route.startsWith('close-'))h=VClose(+route.slice(6));
 else h=(V[route]||VCashier)();
 const app=document.getElementById('app');app.innerHTML=h;
 if(route!==lastRoute){app.classList.remove('enter');void app.offsetWidth;app.classList.add('enter');lastRoute=route}
 window.scrollTo(0,0)}

/* ===== الكاشير ===== */
function draftLines(s,d){const out=[];
 for(const [k,q] of Object.entries(d.items||{})){if(!(q>0))continue;
  const m=(s.menu||[]).find(x=>x.id===+k.slice(1));
  if(m)out.push({key:k,name:m.name,price:m.price,qty:q});}
 (d.orph||[]).forEach((o,i)=>{if(o.qty>0)out.push({key:'x'+i,name:o.name,price:o.price,qty:o.qty,orph:i})});
 return out}
const linesTotal=ls=>ls.reduce((t,l)=>t+l.price*l.qty,0);

function VCashier(){const s=store(),c=s.cfg;
 if(!draft)draft={type:'table',table:'',items:{},orph:[]};
 const d=draft,lines=draftLines(s,d),tot=linesTotal(lines),open=(s.orders||[]).filter(o=>o.status==='open');
 /* اليمين: المنيو والاختيارات */
 let m='<div class=wlcm>☕ الكاشير <small>· '+esc(c.name)+'</small></div>';
 const away=(s.orders||[]).filter(o=>o.status==='open'&&o.type==='away');
 if(away.length)m+='<div class=chips>'+away.map(o=>'<button class=chip onclick="loadOrder('+o.id+')">🥡 تيك أواي #'+o.n+' <small>· '+n(oTotal(o))+' ج · '+ago(o)+'</small></button>').join('')+'</div>';
 if(editId)m+='<p class=hint>بتعدّل طلب مفتوح #'+((s.orders.find(o=>o.id===editId)||{}).n)+' — <a href="#" onclick="cancelEdit();return false">إلغاء التعديل</a></p>';
 m+='<div class=tseg><button class="'+(d.type==='table'?'on':'')+'" onclick="setType(\'table\')">🪑 طاولة</button><button class="'+(d.type==='away'?'on':'')+'" onclick="setType(\'away\')">🥡 تيك أواي</button></div>';
 if(d.type==='table'){
  const occ={};(s.orders||[]).filter(o=>o.status==='open'&&o.type==='table').forEach(o=>{const k=String(o.table);(occ[k]=occ[k]||[]).push(o)});
  const nt=Math.max(1,Math.min(99,+c.tables||10));
  m+='<div class=tgrid>'+Array.from({length:nt},(_,i)=>{const tn=i+1,oo=occ[String(tn)]||[],sum=oo.reduce((t,o)=>t+oTotal(o),0);
   const first=oo.slice().sort((a,b)=>String(a.t||'').localeCompare(String(b.t||'')))[0];
   return '<button class="tt '+(oo.length?'busy ':'')+(+d.table===tn?'on':'')+'" data-n="'+tn+'" onclick="tableTap('+tn+')">'
    +'<b>طاولة '+tn+'</b><small class=ttamt>'+(oo.length?n(sum)+' ج':'فاضية')+'</small>'
    +(oo.length?'<small class=ttago>'+ago(first)+(oo.length>1?' · '+oo.length+' فواتير':'')+'</small>':'')+'</button>'}).join('')+'</div>';
 }
 const cats=[...new Set((s.menu||[]).map(x=>x.cat||'عام'))];
 for(const cat of cats)m+='<div class=mcat>'+esc(cat)+'</div><div class=mgrid>'+(s.menu||[]).filter(x=>(x.cat||'عام')===cat).map(x=>'<button class=mitem data-id="'+x.id+'" onclick="addItem('+x.id+')"><b>'+esc(x.name)+'</b><span>'+n(x.price)+' ج</span></button>').join('')+'</div>';
 if(!(s.menu||[]).length)m+='<p class=hint>المنيو فاضي — ضيف أصناف من تبويب المنيو.</p>';
 /* الشمال: الطلب والإجمالي */
 const addOn=(d.type==='table'&&d.table&&!editId)?findOpenFor(s,'table',d.table):null;
 const editO=editId?(s.orders||[]).find(o=>o.id===editId):null;
 const billTotal=tot+(addOn?oTotal(addOn):0);
 const where=(d.type==='table'?(d.table?'طاولة '+esc(d.table):'اختار الطاولة'):'تيك أواي')
  +(editO?' · بتعدّل فاتورة #'+editO.n:'')+(addOn?' · على فاتورة #'+addOn.n:'');
 let o='<div class=ohead><span>🧾 الطلب الحالي</span><span class=obadge>'+where+'</span></div>';
 if(editO)o+='<div class=onote>فاتورة #'+editO.n+' مفتوحة'+(editO.t?' من '+esc(editO.t)+' ('+ago(editO)+')':'')+' — كل أصنافها تحت، زوّد أو شيل زي ما تحب.</div>';
 o+='<div class=olines>'+(lines.length?lines.map(l=>'<div class=oline><span class=nm><b>'+esc(l.name)+'</b> <small>'+n(l.price)+' ج</small></span>'
  +'<button class=qbtn onclick="decItem(\''+l.key+'\')">−</button><b>×'+l.qty+'</b><button class=qbtn onclick="incItem(\''+l.key+'\')">+</button><b>'+n(l.price*l.qty)+'</b></div>').join('')
  :'<div class=oempty>لسه مفيش أصناف<br><small>دوس على الأصناف اللي في المنيو</small></div>')+'</div>';
 if(addOn)o+='<div class=onote>فاتورة #'+addOn.n+' فيها '+n(oTotal(addOn))+' ج — الأصناف اللي هتضيفها بتتحسب عليها.</div>';
 o+='<div class=ototal><span>الإجمالي</span><b>'+n(billTotal)+' جنيه</b></div>';
 o+='<button class="add t13big" onclick="payOrder()" '+(lines.length?'':'disabled')+'>💵 دفع '+n(billTotal)+((addOn||editO)?' وقفل فاتورة #'+((addOn||editO).n):'')+'</button>';
 o+='<button class="add t13big grey" onclick="parkOrder()" '+(lines.length?'':'disabled')+'>⏸ '+(editO?'حفظ التعديل على فاتورة #'+editO.n:'حفظ الطلب مفتوح (هيدفع بعدين)')+'</button>';
 return '<div class=cashier><section class=cmain>'+m+'</section><aside class=corder>'+o+'</aside></div>'}
window.setType=t=>{draft.type=t;render()};
window.setTable=v=>{draft.table=+v;render()};
/* دوس على طاولة: لو عليها فاتورة مفتوحة نسأله الأول */
window.tableTap=async tn=>{
 const s=store();
 const open=(s.orders||[]).filter(o=>o.status==='open'&&o.type==='table'&&String(o.table)===String(tn));
 /* لو بنعدّل فاتورة على طاولة تانية: ماننقلهاش بالساهل */
 if(editId&&draft&&String(draft.table)!==String(tn)){
  const eo=s.orders.find(o=>o.id===editId);
  if(eo){
   if(!hasSwal())return setTable(tn);
   if(open.length){await SA().fire({icon:'info',title:'طاولة '+tn+' عليها فاتورة',
     text:'إنت لسه بتعدّل فاتورة #'+eo.n+' على طاولة '+eo.table+'. اقفل التعديل الأول (إلغاء التعديل) بعدين اختار الطاولة.'});return}
   const m=await SA().fire({icon:'question',title:'بتعدّل فاتورة #'+eo.n,
    text:'الفاتورة #'+eo.n+' مفتوحة على طاولة '+eo.table+'. تنقلها لطاولة '+tn+'؟',
    showCancelButton:true,confirmButtonText:'انقلها لطاولة '+tn,cancelButtonText:'سيبها زي ما هي'});
   if(m.isConfirmed)setTable(tn);
   return;
  }
 }
 if(!open.length)return setTable(tn);
 const tot=open.reduce((t,o)=>t+oTotal(o),0);
 if(!hasSwal())return setTable(tn);
 const latest=open[open.length-1];
 const r=await SA().fire({icon:'warning',title:'طاولة '+tn+' عليها فاتورة مفتوحة',
  html:'<div class=ttsum>'+open.map(o=>'<div class="ttrow'+(o===latest?' new':'')+'"><b>#'+o.n+'</b><small>'+esc(o.t||'')+' · '+ago(o)+'</small><span>'+n(oTotal(o))+' ج</span></div>').join('')+'</div>'
   +'<p class=hint>'+(open.length>1?'عليها '+open.length+' فواتير بإجمالي '+n(tot)+' ج. ':'إجمالي الفاتورة '+n(tot)+' ج. ')
   +'هتفتح فاتورة #'+latest.n+' بأصنافها اللي عليها، وأي صنف تضيفه بيتحسب عليها.</p>',
  confirmButtonText:'افتح الفاتورة',showDenyButton:true,denyButtonText:'➕ أضف أصناف',
  showCancelButton:true,cancelButtonText:'رجوع',denyButtonColor:'#2a9d8f'});
 if(r.isConfirmed||r.isDenied)loadOrder(latest.id,true);
};
window.addItem=id=>{draft.items['m'+id]=(draft.items['m'+id]||0)+1;render()};
window.incItem=k=>{if(k[0]==='x'){const o=draft.orph[+k.slice(1)];if(o)o.qty++;}else draft.items[k]=(draft.items[k]||0)+1;render()};
window.decItem=k=>{if(k[0]==='x'){const o=draft.orph[+k.slice(1)];if(o){o.qty--;if(!o.qty)draft.orph.splice(+k.slice(1),1)}}else{draft.items[k]=Math.max(0,(draft.items[k]||0)-1);if(!draft.items[k])delete draft.items[k]}render()};
/* فتح فاتورة معلقة: بنحمّل أصنافها كلها في اللوحة.
   لو في أصناف متضافة في اللوحة ولسه ماتحفظتش بنضمها فوق الفاتورة بدل ما تضيع. */
window.loadOrder=(id,mergeDraft)=>{const s=store(),o=s.orders.find(x=>x.id===id);if(!o)return;
 const keep=(mergeDraft&&draft)?draftLines(s,draft):[];
 editId=id;draft={type:o.type,table:o.table||'',items:{},orph:[]};
 const put=(name,price,qty)=>{const m=(s.menu||[]).find(x=>x.name===name&&x.price===price);
  if(m)draft.items['m'+m.id]=(draft.items['m'+m.id]||0)+qty;
  else{const ex=draft.orph.find(x=>x.name===name&&x.price===price);if(ex)ex.qty+=qty;else draft.orph.push({name,price,qty})}};
 for(const it of o.items)put(it.name,it.price,it.qty);
 for(const l of keep)put(l.name,l.price,l.qty);
 render()};
window.cancelEdit=()=>{editId=null;draft=null;render()};
function findOpenFor(s,type,table){if(type!=='table')return null;
 const a=(s.orders||[]).filter(o=>o.status==='open'&&o.type==='table'&&String(o.table)===String(table));
 return a.length?a[a.length-1]:null}
function mergeItems(o,items){for(const it of items){const ex=o.items.find(x=>x.name===it.name&&x.price===it.price);if(ex)ex.qty+=it.qty;else o.items.push(it)}}
function buildItems(s,d){return draftLines(s,d).map(l=>({name:l.name,price:l.price,qty:l.qty}))}
window.parkOrder=()=>{const s=store(),d=draft;const items=buildItems(s,d);
 if(!items.length)return warn('الطلب فاضي','مفيش أصناف');
 if(d.type==='table'&&!d.table)return warn('اختار رقم الطاولة الأول (أو حوّل لتيك أواي)','الطاولة');
 if(editId){const o=s.orders.find(x=>x.id===editId);if(o){o.items=items;o.type=d.type;o.table=d.type==='table'?d.table:''}}
 else{const ex=findOpenFor(s,d.type,d.table);
  if(ex)mergeItems(ex,items);
  else{s.orders.push({id:nid(s,'orders'),n:+s.cfg.orderno||1,type:d.type,table:d.type==='table'?d.table:'',items,status:'open',d:TODAY(),t:NOWT()});s.cfg.orderno=(+s.cfg.orderno||1)+1}}
 save(s);editId=null;draft=null;render();toast('اتحفظ الطلب مفتوح')};
window.payOrder=()=>{const s=store(),d=draft;const items=buildItems(s,d);
 if(!items.length)return warn('الطلب فاضي','مفيش أصناف');
 if(d.type==='table'&&!d.table)return warn('اختار رقم الطاولة الأول (أو حوّل لتيك أواي)','الطاولة');
 let o;
 if(editId){o=s.orders.find(x=>x.id===editId);if(!o){editId=null;draft=null;return render()}o.items=items;o.type=d.type;o.table=d.type==='table'?d.table:'';o.status='paid';o.paidAt=NOWT()}
 else{const ex=findOpenFor(s,d.type,d.table);
  if(ex){mergeItems(ex,items);ex.status='paid';ex.paidAt=NOWT();o=ex}
  else{o={id:nid(s,'orders'),n:+s.cfg.orderno||1,type:d.type,table:d.type==='table'?d.table:'',items,status:'paid',d:TODAY(),t:NOWT(),paidAt:NOWT()};s.orders.push(o);s.cfg.orderno=(+s.cfg.orderno||1)+1}}
 save(s);const oid=o.id;editId=null;draft=null;go('ord-'+oid)};
window.payOpen=async id=>{const s=store(),o=s.orders.find(x=>x.id===id);if(!o)return;
 if(!(await ask('الطلب #'+o.n+' هيبقى مدفوع ويتقفل.','تدفع الطلب؟','اتدفع')))return;
 o.status='paid';o.paidAt=NOWT();save(s);render()};
window.delOrder=async id=>{if(!need('delOrder'))return;const s=store(),o=s.orders.find(x=>x.id===id);
 if(!(await ask((o?'الطلب #'+o.n+' ':'')+'هيتحذف خالص من اليومية.','حذف الطلب؟','احذف')))return;
 s.orders=s.orders.filter(x=>x.id!==id);save(s);
 if(editId===id){editId=null;draft=null}
 if(route==='ord-'+id)return go('cashier');
 render()};

/* ===== إيصال الطلب ===== */
function VOrd(id){const s=store(),c=s.cfg,o=(s.orders||[]).find(x=>x.id===id);
 if(!o)return '<p class=hint>الطلب مش موجود.</p>';
 return '<div class=inv><div class=inv-top><div class=inv-co><b>'+esc(c.name||'الكافيه')+'</b>'
 +(c.address?'<div>'+esc(c.address)+'</div>':'')+(c.phone?'<div dir=ltr>'+esc(c.phone)+'</div>':'')+'</div></div>'
 +'<div class=inv-line><div>إيصال رقم : <b>'+o.n+'</b></div><div>التاريخ : '+fdate(o.d)+' '+esc(o.t||'')+'</div><div>'+(o.type==='table'?'طاولة : <b>'+esc(o.table)+'</b>':'<b>تيك أواي</b>')+'</div></div>'
 +'<table class=inv-tbl><tr><th>م</th><th>الصنف</th><th>العدد</th><th>السعر</th><th>الإجمالي</th></tr>'
 +o.items.map((it,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(it.name)+'</td><td>'+it.qty+'</td><td>'+n(it.price)+'</td><td>'+n(it.price*it.qty)+'</td></tr>').join('')+'</table>'
 +'<div class=inv-tot><div class=grand><span>الإجمالي</span><b>'+n(oTotal(o))+' جنيه</b></div></div>'
 +(c.footer?'<div class=inv-note style="text-align:center">'+esc(c.footer)+'</div>':'')+'</div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> '
 +(o.status==='open'?'<button class="add sm" onclick="payOpen('+o.id+')">💵 اتدفع — قفّله</button> ':'')
 +'<button class="add sm grey" onclick="go(\'cashier\')">رجوع للكاشير</button> <button class=x onclick="delOrder('+o.id+')">حذف</button> '
 +'<span class=hint>'+(o.status==='paid'?'✅ مدفوع':'⏸ مفتوح')+'</span></div>'}

/* ===== اليومية ===== */
function VDay(){const s=store();const paid=paidToday(s),exp=expToday(s);
 const sales=paid.reduce((t,o)=>t+oTotal(o),0),expSum=exp.reduce((t,e)=>t+e.amt,0);
 let h='<div class=cards><div class=card>مبيعات النهاردة<b>'+n(sales)+'</b></div><div class=card>عدد الطلبات<b>'+paid.length+'</b></div><div class=card>المصاريف<b class="'+(expSum?'over':'')+'">'+n(expSum)+'</b></div><div class=card>صافي الدرج<b>'+n(sales-expSum)+'</b></div></div>';
 h+='<h3>➕ تسجيل مصروف</h3><form onsubmit="expAdd(event)"><input name=amt type=number step=0.01 min=0.01 placeholder="المبلغ" required><input name=t placeholder="البيان (مشتريات، أجرة..)" required><button class=add>تسجيل</button></form>';
 if(exp.length)h+='<table><tr><th>البيان</th><th>المبلغ</th><th></th></tr>'+exp.map(e=>'<tr><td>'+esc(e.t)+'</td><td class=over>'+n(e.amt)+'</td><td><button class=x onclick="expDel('+e.id+')">×</button></td></tr>').join('')+'</table>';
 const todays=(s.orders||[]).filter(o=>o.d===TODAY()).sort((a,b)=>b.id-a.id);
 h+='<h3>طلبات النهاردة ('+todays.length+')</h3>'+(todays.map(o=>'<div class=invrow><span class=no>#'+o.n+'</span><span class=m><b>'+(o.type==='table'?'🪑 طاولة '+esc(o.table):'🥡 تيك أواي')+'</b><br><small>'+esc(o.t||'')+' · '+o.items.reduce((t,i)=>t+i.qty,0)+' صنف</small></span><b>'+n(oTotal(o))+'</b><span class="tag'+(o.status==='paid'?'':' off')+'">'+(o.status==='paid'?'مدفوع':'مفتوح')+'</span><button class="add sm" onclick="go(\'ord-'+o.id+'\')">عرض</button><button class=x onclick="delOrder('+o.id+')">×</button></div>').join('')||'<p class=hint>لسه مفيش طلبات النهاردة</p>');
 h+='<button class="add t13big" onclick="closeDay()">🧾 تقفيلة اليوم وطباعة التقرير</button>';
 const cl=(s.closings||[]).slice().sort((a,b)=>String(b.d).localeCompare(String(a.d)));
 if(cl.length)h+='<h3>التقفيلات السابقة</h3>'+cl.map(x=>'<div class=invrow><span class=no>'+fdate(x.d)+'</span><span class=m><b>مبيعات '+n(x.sales)+' ج</b><br><small>'+x.orders+' طلب · مصاريف '+n(x.expenses)+' ج</small></span><b>'+n(x.net)+'</b><button class="add sm" onclick="go(\'close-'+x.id+'\')">عرض</button><button class=x onclick="closeDel('+x.id+')">×</button></div>').join('');
 return h}
window.expAdd=e=>{e.preventDefault();if(!need('expense'))return;const f=Object.fromEntries(new FormData(e.target));const s=store();
 const amt=+f.amt;if(!(amt>0))return warn('اكتب المبلغ','المصروف');
 s.expenses.push({id:nid(s,'expenses'),d:TODAY(),t:String(f.t||'').trim(),amt});save(s);render();toast('اتسجل المصروف')};
window.expDel=async id=>{if(!need('expense'))return;const s=store(),ex=s.expenses.find(e=>e.id===id);
 if(!(await ask((ex?'"'+ex.t+'" ':'')+'هيتشال من اليومية.','حذف المصروف؟','احذف')))return;
 s.expenses=s.expenses.filter(e=>e.id!==id);save(s);render()};
window.closeDay=async()=>{if(!need('closeDay'))return;const s=store();const paid=paidToday(s),exp=expToday(s);
 if(!paid.length&&!exp.length)return warn('مفيش حاجة النهاردة تتقفل','التقفيلة');
 const sales=paid.reduce((t,o)=>t+oTotal(o),0),expSum=exp.reduce((t,e)=>t+e.amt,0);
 if(!(await ask('مبيعات '+n(sales)+' ج · مصاريف '+n(expSum)+' ج · صافي '+n(sales-expSum)+' ج','تقفيلة النهاردة؟','اقفل اليوم')))return;
 const items={};for(const o of paid)for(const it of o.items){items[it.name]=items[it.name]||{qty:0,amt:0};items[it.name].qty+=it.qty;items[it.name].amt+=it.qty*it.price}
 const x={id:nid(s,'closings'),d:TODAY(),at:NOWT(),orders:paid.length,sales,expenses:expSum,net:sales-expSum,
  items:Object.entries(items).map(([name,v])=>({name,qty:v.qty,amt:v.amt})),expList:exp.map(e=>({t:e.t,amt:e.amt}))};
 s.closings.push(x);save(s);go('close-'+x.id)};
window.closeDel=async id=>{if(!need('closeDay'))return;const s=store();
 if(!(await ask('الطلبات والمصاريف نفسها مش هتتمسح.','حذف التقفيلة؟','احذف')))return;
 s.closings=s.closings.filter(x=>x.id!==id);save(s);render()};
function VClose(id){const s=store(),c=s.cfg,x=(s.closings||[]).find(y=>y.id===id);
 if(!x)return '<p class=hint>التقفيلة مش موجودة.</p>';
 return '<div class=inv><div class=inv-top><div class=inv-co><b>'+esc(c.name||'الكافيه')+'</b><div>تقفيلة يوم '+fdate(x.d)+(x.at?' · '+esc(x.at):'')+'</div></div></div>'
 +'<table class=inv-tbl><tr><th>الصنف</th><th>العدد المباع</th><th>الإجمالي</th></tr>'
 +x.items.map(it=>'<tr><td>'+esc(it.name)+'</td><td>'+it.qty+'</td><td>'+n(it.amt)+'</td></tr>').join('')+'</table>'
 +(x.expList&&x.expList.length?'<table class=inv-tbl><tr><th>مصروف</th><th>المبلغ</th></tr>'+x.expList.map(e=>'<tr><td>'+esc(e.t)+'</td><td>'+n(e.amt)+'</td></tr>').join('')+'</table>':'')
 +'<div class=inv-tot><div><span>عدد الطلبات</span><b>'+x.orders+'</b></div><div><span>إجمالي المبيعات</span><b>'+n(x.sales)+'</b></div><div><span>المصاريف</span><b>'+n(x.expenses)+'</b></div><div class=grand><span>صافي الدرج</span><b>'+n(x.net)+' جنيه</b></div></div></div>'
 +'<div class="panel noprint"><button class="add sm" onclick="window.print()">🖨 طباعة</button> <button class="add sm grey" onclick="go(\'day\')">رجوع</button></div>'}

/* ===== المنيو ===== */
function VMenu(){const s=store();
 let h='<div class=mtop><h3>المنيو ('+(s.menu||[]).length+' صنف)</h3>'+(canAct('menuEdit')?'<button class="add" onclick="menuNew()">➕ صنف جديد</button>':'')+'</div>';
 h+='<table><tr><th>الصنف</th><th>القسم</th><th>السعر</th><th></th></tr>'+(s.menu||[]).map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+esc(m.cat||'')+'</td><td>'+n(m.price)+'</td><td>'+(canAct('menuEdit')?'<button class="add sm grey" onclick="menuEdit('+m.id+')">✎ تعديل</button>':'')+'</td></tr>').join('')+'</table>';
 if(!(s.menu||[]).length)h+='<p class=hint>المنيو فاضي — ضيف أول صنف.</p>';
 return h}
window.menuNew=()=>{if(!need('menuEdit'))return;itemId=0;go('item')};
window.menuEdit=id=>{if(!need('menuEdit'))return;itemId=+id;go('item')};

/* صفحة تعديل/إضافة صنف (صفحة كاملة بدل النافذة الصغيرة) */
function VItem(){const s=store(),id=+itemId||0,m=id?(s.menu||[]).find(x=>x.id===id):null;
 if(id&&!m)return '<p class=hint>الصنف مش موجود. <a href="#" onclick="go(\'menu\');return false">رجوع للمنيو</a></p>';
 const cats=[...new Set((s.menu||[]).map(x=>x.cat||'عام'))];
 const cur=m?(m.cat||'عام'):(cats[0]||'عام');
 if(!cats.includes(cur))cats.unshift(cur);
 let h='<div class=crumb><a href="#" onclick="go(\'menu\');return false">← المنيو</a></div>'
 +'<form class=fcard onsubmit="itemSave(event)">'
 +'<h3>'+(m?'✎ تعديل صنف':'➕ صنف جديد')+'</h3>'
 +'<label>اسم الصنف<input name=name value="'+esc(m?m.name:'')+'" required autofocus></label>'
 +'<label>السعر (جنيه)<input name=price type=number step=0.01 min=0 inputmode=decimal value="'+(m?m.price:'')+'" required></label>'
 +'<label>القسم<select name=cat onchange="catSel(this)">'+cats.map(c=>'<option value="'+esc(c)+'" '+(c===cur?'selected':'')+'>'+esc(c)+'</option>').join('')+'<option value="__new">➕ قسم جديد…</option></select></label>'
 +'<label id=newcatw style="display:none">اسم القسم الجديد<input name=newcat placeholder="مثال: شيشه"></label>'
 +'<div class=fbtns><button class=add type=submit>حفظ الصنف</button>'
 +'<button class="add grey" type=button onclick="go(\'menu\')">رجوع</button>'
 +(m?'<button class="x delbtn" type=button onclick="menuDel('+m.id+')">🗑 حذف الصنف</button>':'')+'</div>'
 +'</form>';
 return h}
window.catSel=sel=>{const w=document.getElementById('newcatw');if(!w)return;
 const isNew=sel.value==='__new';w.style.display=isNew?'':'none';
 if(isNew){const i=w.querySelector('input');if(i)i.focus()}};
window.itemSave=e=>{e.preventDefault();if(!need('menuEdit'))return;const f=new FormData(e.target),s=store();
 const name=String(f.get('name')||'').trim(),price=+f.get('price');
 if(!name)return warn('اكتب اسم الصنف','الاسم');
 if(!(price>=0))return warn('اكتب سعر صح','السعر');
 let cat=String(f.get('cat')||'').trim();
 if(cat==='__new')cat=String(f.get('newcat')||'').trim();
 cat=cat||'عام';
 const m=(+itemId)?(s.menu||[]).find(x=>x.id===+itemId):null;
 if(m){m.name=name;m.price=price;m.cat=cat}
 else s.menu.push({id:nid(s,'menu'),name,price,cat});
 save(s);itemId=null;go('menu');toast(m?'اتعدّل الصنف ✅':'اتضاف الصنف ✅')};
window.menuDel=async id=>{if(!need('menuEdit'))return;const s=store(),m=(s.menu||[]).find(x=>x.id===id);if(!m)return;
 if(!(await ask('"'+m.name+'" هيتشال من المنيو. الطلبات القديمة مش هتتأثر.','حذف الصنف؟','احذف')))return;
 s.menu=s.menu.filter(x=>x.id!==id);save(s);itemId=null;go('menu')};

/* ===== المظهر ===== */
function VLook(){const u=uiGet();
 let h='<div class=lookwrap><h3>شكل التطبيق</h3><div class=look><div>'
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
 +'</div></div>'
 +'<aside class=preview><div class=pv><h4>معاينة</h4>'
 +'<div class=pvline><span>شيشه</span><b>10 ج</b></div><div class=pvline><span>شاي</span><b>10 ج</b></div>'
 +'<div class=pvbtn>دفع 20 وطباعة الإيصال</div><div class=pvacc>➕ صنف جديد</div>'
 +'<p class=hint>الشكل ده بيتطبق على الكاشير والإيصال والتقفيلة، وبيتحفظ مع بياناتك.</p></div></aside></div></div>';
 return h}
window.uiSet=(k,v)=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{[k]:v});save(s);applyUI(s.cfg.ui);render()};
window.uiSize=v=>{const s=store();s.cfg.ui=Object.assign({},uiGet(),{size:+v});applyUI(s.cfg.ui);
 const l=document.getElementById('fslbl');if(l)l.textContent=v+'%';
 clearTimeout(window._uit);window._uit=setTimeout(()=>save(s),500)};
window.uiReset=()=>{const s=store();s.cfg.ui=Object.assign({},UI_DEF);save(s);applyUI(s.cfg.ui);render();toast('رجعت الشكل الافتراضي')};

/* ===== الإعدادات ===== */
function VSettings(){const s=store(),c=s.cfg;
 let h='<h3>بيانات الكافيه (هيدر الإيصال والتقفيلة)</h3><form onsubmit="cfgSave(event)">'
 +'<input name=name placeholder="اسم الكافيه" value="'+esc(c.name||'')+'"><input name=address placeholder="العنوان" value="'+esc(c.address||'')+'"><input name=phone placeholder="التليفون" value="'+esc(c.phone||'')+'">'
 +'<input name=footer placeholder="جملة آخر الإيصال" value="'+esc(c.footer||'')+'">'
 +'<label class=fl>عدد الطاولات<input name=tables type=number min=1 max=99 value="'+(+c.tables||10)+'"></label>'
 +'<label class=fl>رقم الطلب التالي<input name=orderno type=number min=1 value="'+(+c.orderno||1)+'"></label>'
 +'<button class=add>حفظ</button></form>';
 if(isAdmin())h+=VUsers();
 h+='<p class=hint style="margin-top:14px">الإصدار <b dir=ltr>'+APP_VER+'</b> — لو الرقم ده قديم يبقى لسه فيه نسخة قديمة متثبتة.</p>';
 h+=(window.cloudPanel?cloudPanel():'');
 return h}
window.cfgSave=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));const s=store();
 for(const k of['name','address','phone','footer'])s.cfg[k]=String(f[k]||'').trim();
 for(const k of['tables','orderno'])s.cfg[k]=+f[k]||0;
 save(s);const b=document.getElementById('brand');if(b)b.textContent=s.cfg.name||'الكافيه';toast('اتحفظ ✅');render()};

/* السحابة بتقولنا لما تتوصل/تتفصل عشان نحدّث شريط الحالة */
window.onCloudState=()=>{if(curUser())render()};
applyUI();bootAuth();
